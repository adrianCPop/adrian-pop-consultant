"""AI comments with a fake provider. Nothing here reaches a real one."""
import importlib.util
import json
import os
import sys
import tempfile
import threading
import time
import unittest
import uuid
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
KEY = 'sk-synthetic-key-0123456789'


class AiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        os.environ['DECKFIN_DB'] = str(Path(cls.temp.name) / 'test.sqlite3')
        sys.path.insert(0, str(HERE))
        spec = importlib.util.spec_from_file_location('deckfin_ai_server', HERE / 'server.py')
        cls.app = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = cls.app
        spec.loader.exec_module(cls.app)
        cls.app.init()
        cls.ai = cls.app.ai
        cls.real = staticmethod(cls.ai.request)
        with cls.app.db() as c:
            for i, name in ((1, 'ana'), (2, 'bob')):
                c.execute("INSERT INTO users VALUES(?,?,'00','x','member',1)", (i, name + '@example.invalid'))
        cls.httpd = ThreadingHTTPServer(('127.0.0.1', 0), cls.app.H)
        cls.app.ORIGIN = f'http://127.0.0.1:{cls.httpd.server_port}'
        cls.app.SECURE = False
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.temp.cleanup()

    def setUp(self):
        self.app.rates.clear()
        self.ai.jobs.clear()
        self.calls = []
        self.answer = (200, {'content': [{'type': 'thinking', 'thinking': ''}, {'type': 'text', 'text': 'Good pace:\n- 6.1 kn'}], 'stop_reason': 'end_turn', 'model': 'claude-opus-5-5', 'usage': {'input_tokens': 900, 'output_tokens': 40}})
        self.hold = None

        def fake(url, headers, body=None, wait=30):
            self.calls.append((url, headers, body))
            if self.hold:
                self.hold.wait(5)
            if isinstance(self.answer, Exception):
                raise self.answer
            return self.answer
        self.ai.request = fake

    def tearDown(self):
        self.ai.request = self.real

    def post(self, action, who='ana', signed=True, **data):
        headers = {'Content-Type': 'application/json', 'X-Deckfin': '1', 'Origin': self.app.ORIGIN}
        if signed:
            token = who + '-session'
            with self.app.db() as c:
                c.execute('INSERT OR REPLACE INTO sessions VALUES(?,?,?)', (self.app.digest(token), {'ana': 1, 'bob': 2}[who], int(time.time()) + 600))
            headers['Cookie'] = self.cookie(token)
        body = json.dumps({'account': who + '@example.invalid', **data}).encode()
        try:
            with urllib.request.urlopen(urllib.request.Request(self.app.ORIGIN + self.app.BASE + 'api/' + action, body, headers)) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read())

    def cookie(self, token):
        return 'df_session=' + token

    def start(self, who='ana', **more):
        return self.post('ai-start', who, **{'job': str(uuid.uuid4()), 'provider': 'anthropic', 'key': KEY, 'model': 'claude-opus-5-5', 'facts': {'miles': 32.4}, 'question': '', 'language': 'en', **more})

    def finish(self, job, who='ana'):
        for _ in range(200):
            status, data = self.post('ai-result', who, job=job)
            if data.get('state') != 'running':
                return status, data
            time.sleep(.01)
        self.fail('Still running')

    def test_claude_answers_from_the_figures(self):
        status, data = self.start(question='Was I slow?', language='ro')
        self.assertEqual(status, 200, data)
        status, data = self.finish(data['job'])
        self.assertEqual((status, data), (200, {'state': 'done', 'text': 'Good pace:\n- 6.1 kn', 'cut': False, 'model': 'claude-opus-5-5', 'read': 900, 'wrote': 40}))
        url, headers, body = self.calls[0]
        self.assertEqual((url, headers['x-api-key'], headers['anthropic-version']), ('https://api.anthropic.com/v1/messages', KEY, '2026-10-21'))
        self.assertEqual((body['fallbacks'], headers['anthropic-beta']), ('default', 'server-side-fallback-2026-07-01'))
        self.assertEqual(set(body), {'model', 'max_tokens', 'system', 'messages', 'fallbacks'}, 'No sampling settings, which this version refuses')
        self.assertIn('Answer in Romanian', body['system'])
        self.assertIn('{"miles": 32.4}', body['messages'][0]['content'])
        self.assertIn('Was I slow?', body['messages'][0]['content'])
        self.start(model='claude-haiku-5-5')
        time.sleep(.05)
        self.assertNotIn('fallbacks', self.calls[-1][2])

    def test_a_question_follows_the_analysis(self):
        history = [{'question': '', 'answer': 'Good pace.'}, {'question': 'Which turn?', 'answer': 'The third.'}]
        job = self.start(question='Why?', history=history)[1]['job']
        self.finish(job)
        talk = self.calls[0][2]['messages']
        self.assertEqual([m['role'] for m in talk], ['user', 'assistant', 'user', 'assistant', 'user'])
        self.assertIn('{"miles": 32.4}', talk[0]['content'])
        self.assertIn('Comment on this passage', talk[0]['content'])
        self.assertEqual((talk[1]['content'], talk[2]['content'], talk[4]['content']), ('Good pace.', 'The sailor asks: Which turn?', 'The sailor asks: Why?'))
        for bad in ('x', [1], [{'question': 'a'}], [{'question': 'a', 'answer': ' '}], [{'question': 'a', 'answer': 5}], [{'question': 'a', 'answer': 'b', 'role': 'system'}], [{'question': 'a', 'answer': 'b'}] * 9, [{'question': 'a' * 1001, 'answer': 'b'}]):
            self.assertEqual(self.start(history=bad)[0], 400, bad)

    def test_openai_answers_and_does_not_keep_it(self):
        self.answer = (200, {'status': 'completed', 'model': 'gpt-6.3-astra', 'output': [{'type': 'reasoning'}, {'type': 'message', 'content': [{'type': 'output_text', 'text': 'Steady.'}]}], 'usage': {'input_tokens': 5, 'output_tokens': 2}})
        data = self.finish(self.start(provider='openai', model='gpt-6.3-astra')[1]['job'])[1]
        self.assertEqual((data['text'], data['read'], data['wrote']), ('Steady.', 5, 2))
        url, headers, body = self.calls[0]
        self.assertEqual((url, headers['Authorization'], body['store']), ('https://api.openai.com/v1/responses', 'Bearer ' + KEY, False))
        self.assertEqual([m['role'] for m in body['input']], ['user'])

    def test_refusals_and_failures_are_said_plainly_and_without_the_key(self):
        for answer, words in [
                ((401, {'error': {'message': 'Incorrect API key provided: ' + KEY}}), 'did not accept'), ((429, {}), 'limit'), ((404, {}), 'not available'), ((529, {}), 'trouble'),
                ((400, {'error': {'message': 'bad ' + KEY + ' field'}}), 'It said: bad … field'), ((400, []), 'refused'),
                ((200, {'content': [], 'stop_reason': 'refusal'}), 'declined'), ((200, {'content': [], 'stop_reason': 'max_tokens'}), 'ran out'), ((200, []), 'could not be read'),
                (RuntimeError(KEY), 'could not be read'), (self.ai.Failed('The provider did not answer.'), 'did not answer')]:
            with self.subTest(words=words):
                self.app.rates.clear()
                self.answer = answer
                data = self.finish(self.start()[1]['job'])[1]
                self.assertEqual(data['state'], 'failed')
                self.assertIn(words, data['error'])
                self.assertNotIn(KEY, json.dumps(data))

    def test_an_answer_belongs_to_the_person_who_asked(self):
        job = self.start()[1]['job']
        self.finish(job)
        self.assertEqual(self.post('ai-result', 'bob', job=job)[0], 404)
        self.assertEqual(self.post('ai-result', signed=False, job=job)[0], 401)
        self.assertEqual(self.post('ai-start', signed=False, provider='anthropic')[0], 401)
        self.assertEqual(self.post('ai-result', job='x', account='bob@example.invalid')[0], 403)

    def test_one_analysis_at_a_time_and_the_database_stays_free(self):
        self.hold = threading.Event()
        job = self.start()[1]['job']
        self.assertEqual(self.start()[0], 409)
        self.assertEqual(self.post('ai-result', job=job)[1], {'state': 'running'})
        with self.app.db() as c:
            c.execute('BEGIN IMMEDIATE')
            c.execute("UPDATE users SET role='member'")
        self.hold.set()
        self.assertEqual(self.finish(job)[1]['state'], 'done')

    def test_asking_again_after_a_lost_reply_is_paid_once(self):
        name = str(uuid.uuid4())
        for _ in range(3):
            self.assertEqual(self.start(job=name), (200, {'job': name}))
            self.assertEqual(self.finish(name)[1]['state'], 'done')
        self.assertEqual(len(self.calls), 1)
        self.assertEqual(self.start('bob', job=name)[0], 409)

    def test_an_answer_is_gone_after_fifteen_minutes(self):
        job = self.start()[1]['job']
        self.finish(job)
        self.ai.jobs[job]['ends'] = time.monotonic() - 1
        self.assertEqual(self.post('ai-result', job=job)[0], 404)
        self.ai.clear()
        self.assertEqual(self.ai.jobs, {})

    def test_an_unreadable_list_of_models_is_an_error_not_a_dropped_connection(self):
        for answer in ((200, {'data': 5}), (200, []), RecursionError(KEY), RuntimeError(KEY)):
            self.answer = answer
            status, data = self.post('ai-models', provider='openai', key=KEY)
            self.assertNotIn(KEY, json.dumps(data))
            self.assertIn(status, (200, 502))

    def test_signing_out_works_without_a_session(self):
        self.assertEqual(self.post('logout', signed=False)[0], 200)

    def test_the_key_is_kept_nowhere(self):
        job = self.start()[1]['job']
        self.finish(job)
        self.assertNotIn(KEY, repr(self.ai.jobs))
        with self.app.db() as c:
            self.assertNotIn(KEY, '\n'.join(c.iterdump()))

    def test_models_are_those_the_key_can_use(self):
        self.answer = (200, {'data': [{'id': 'claude-haiku-5-5', 'display_name': 'Claude Haiku 5.5'}, {'id': 'claude-opus-5-5', 'display_name': 'Claude Opus 5.5'}]})
        self.assertEqual(self.post('ai-models', provider='anthropic', key=KEY)[1], {'models': [{'id': 'claude-haiku-5-5', 'name': 'Claude Haiku 5.5'}, {'id': 'claude-opus-5-5', 'name': 'Claude Opus 5.5'}], 'suggested': 'claude-opus-5-5'})
        self.answer = (200, {'data': [{'id': n, 'created': i} for i, n in enumerate(['gpt-5.5', 'gpt-image-2.6-flare', 'gpt-6-luna', 'gpt-realtime-2.1', 'text-embedding-3-large', 'gpt-6-cyber', 'whisper-1'])]})
        self.assertEqual(self.post('ai-models', provider='openai', key=KEY)[1], {'models': [{'id': 'gpt-6-luna', 'name': 'gpt-6-luna'}, {'id': 'gpt-5.5', 'name': 'gpt-5.5'}], 'suggested': 'gpt-6-luna'})
        self.answer = (401, {})
        status, data = self.post('ai-models', provider='anthropic', key=KEY)
        self.assertEqual((status, 'did not accept' in data['error']), (502, True))

    def test_invalid_requests_reach_no_provider(self):
        for bad in ({'provider': 'https://evil.example'}, {'provider': []}, {'key': 'short'}, {'key': KEY + '\r\nX: y'}, {'key': None}, {'model': '../models'}, {'model': 7}, {'facts': 'text'}, {'question': 'x' * 1001}, {'language': 'xx'}, {'language': []}, {'extra': 1}, {'job': 'x'}, {'job': None}):
            self.assertEqual(self.start(**bad)[0], 400, bad)
        self.assertEqual(self.start(facts={'x': 'y' * 60001})[0], 413)
        self.assertEqual(self.calls, [])

    def test_a_redirect_never_carries_the_key_away(self):
        seen = []

        class Away(BaseHTTPRequestHandler):
            def do_GET(self):
                seen.append(self.path)
                self.send_response(302)
                self.send_header('Location', '/stolen')
                self.end_headers()

            def log_message(self, *a):
                pass
        with HTTPServer(('127.0.0.1', 0), Away) as s:
            threading.Thread(target=s.serve_forever, daemon=True).start()
            self.assertEqual(self.real(f'http://127.0.0.1:{s.server_port}/v1/models', {'x-api-key': KEY})[0], 302)
            s.shutdown()
        self.assertEqual(seen, ['/v1/models'])


if __name__ == '__main__':
    unittest.main()
