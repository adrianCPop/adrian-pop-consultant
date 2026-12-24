"""Sign-in limits, request sizes and malformed input. Synthetic accounts only."""
import importlib.util
import json
import os
import sys
import tempfile
import threading
import time
import unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).parent
PASSWORD = 'synthetic password'


class SecurityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        os.environ['DECKFIN_DB'] = str(Path(cls.temp.name) / 'test.sqlite3')
        spec = importlib.util.spec_from_file_location('deckfin_server_security', HERE / 'server.py')
        cls.app = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = cls.app
        spec.loader.exec_module(cls.app)
        cls.app.init()
        cls.http = ThreadingHTTPServer(('127.0.0.1', 0), cls.app.H)
        threading.Thread(target=cls.http.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown()
        cls.http.server_close()
        cls.temp.cleanup()

    def setUp(self):
        self.app.rates.clear()
        with self.app.db() as c:
            c.execute('DELETE FROM sessions')
            c.execute('DELETE FROM users')
            for email in ('owner@test.invalid', 'crew@test.invalid'):
                salt = '11' * 16
                c.execute('INSERT INTO users(email,salt,pw,role) VALUES(?,?,?,?)',
                          (email, salt, self.app.pw(PASSWORD, salt), 'member'))

    def post(self, action, body, headers=None, raw=None):
        conn = HTTPConnection('127.0.0.1', self.http.server_port, timeout=10)
        data = raw if raw is not None else json.dumps(body).encode()
        h = {'Origin': self.app.ORIGIN, 'X-Deckfin': '1', 'Content-Type': 'application/json',
             'Content-Length': str(len(data))}
        h.update(headers or {})
        conn.request('POST', '/deckfin/cloud/api/' + action, body=data, headers=h)
        res = conn.getresponse()
        status = res.status
        res.read()
        conn.close()
        return status

    def login(self, email, password, ip=None):
        return self.post('login', {'email': email, 'password': password},
                         {'X-Real-IP': ip} if ip else None)

    def test_wrong_passwords_for_one_account_do_not_lock_out_others(self):
        for _ in range(40):
            self.assertIn(self.login('crew@test.invalid', 'wrong password!!', ip=f'10.0.0.{_}'), (401, 429))
        self.assertEqual(self.login('owner@test.invalid', PASSWORD), 200)

    def test_successful_sign_ins_do_not_use_up_the_limit(self):
        for _ in range(35):
            self.assertEqual(self.login('owner@test.invalid', PASSWORD), 200)

    def test_one_account_is_slowed_after_repeated_failures(self):
        for _ in range(10):
            self.assertEqual(self.login('crew@test.invalid', 'wrong password!!'), 401)
        self.assertEqual(self.login('crew@test.invalid', PASSWORD), 429)
        self.assertEqual(self.login('owner@test.invalid', PASSWORD), 200)

    def test_one_client_is_slowed_after_failures_across_accounts(self):
        for n in range(30):
            self.login(f'nobody{n}@test.invalid', 'wrong password!!', ip='203.0.113.9')
        self.assertEqual(self.login('owner@test.invalid', PASSWORD, ip='203.0.113.9'), 429)
        self.assertEqual(self.login('owner@test.invalid', PASSWORD, ip='203.0.113.10'), 200)

    def test_many_unknown_emails_cannot_flush_an_account_limit(self):
        for _ in range(10):
            self.login('crew@test.invalid', 'wrong password!!')
        for n in range(10050):
            self.app.rate('noise:%d' % n, 1, 300)
        self.assertEqual(self.login('crew@test.invalid', PASSWORD), 429)

    def test_sign_in_body_is_small(self):
        big = {'email': 'owner@test.invalid', 'password': PASSWORD, 'pad': 'x' * 8000}
        self.assertEqual(self.post('login', big), 413)

    def test_anonymous_large_body_is_refused_before_reading(self):
        self.assertEqual(self.post('memory', {'pad': 'x' * 500_000}), 401)

    def test_malformed_values_return_400(self):
        self.assertEqual(self.post('login', {'email': 5, 'password': PASSWORD}), 400)
        self.assertEqual(self.post('login', {'email': 'owner@test.invalid', 'password': 5}), 400)
        deep = b'[' * 50000 + b']' * 50000
        self.assertEqual(self.post('login', None, raw=b'{"a":' + deep + b'}'), 413)
        with self.app.db() as c:
            uid = c.execute("SELECT id FROM users WHERE email='owner@test.invalid'").fetchone()[0]
            c.execute('INSERT INTO sessions VALUES(?,?,?)', (self.app.digest('deep'), uid, 9999999999))
        nested = b'{"a":' + b'[' * 200000 + b']' * 200000 + b'}'
        self.assertEqual(self.post('device', None, {'Cookie': 'df_session=deep'}, raw=nested), 400)

    def signed_in(self, name, email='owner@test.invalid'):
        with self.app.db() as c:
            uid = c.execute('SELECT id FROM users WHERE email=?', (email,)).fetchone()[0]
            c.execute('INSERT INTO sessions VALUES(?,?,?)', (self.app.digest(name), uid, 9999999999))
        return {'Cookie': 'df_session=' + name}

    def test_changing_the_password_needs_the_old_one_and_ends_other_sessions(self):
        here, there, other = self.signed_in('here'), self.signed_in('there'), self.signed_in('crew', 'crew@test.invalid')
        fresh = 'another synthetic one'
        self.assertEqual(self.post('password', {'current': 'wrong password!!', 'password': fresh}, here), 403)
        self.assertEqual(self.post('password', {'current': PASSWORD, 'password': 'short'}, here), 400)
        self.assertEqual(self.post('password', {'current': PASSWORD, 'password': fresh}), 401)
        self.assertEqual(self.post('password', {'current': PASSWORD, 'password': fresh}, here), 200)
        self.assertEqual(self.post('device', {'name': 'x'}, there), 401)
        self.assertEqual(self.post('device', {'name': 'x'}, other), 200)
        self.assertEqual(self.login('owner@test.invalid', PASSWORD), 401)
        self.assertEqual(self.login('owner@test.invalid', fresh), 200)

    def test_sign_out_everywhere_keeps_the_password(self):
        here, there = self.signed_in('here'), self.signed_in('there')
        self.assertEqual(self.post('sign-out-everywhere', {'current': PASSWORD}, here), 200)
        self.assertEqual(self.post('device', {'name': 'x'}, there), 401)
        self.assertEqual(self.login('owner@test.invalid', PASSWORD), 200)

    def test_password_hashing_is_bounded(self):
        self.assertGreaterEqual(self.app.HASHING._value, 1)
        self.assertLessEqual(self.app.HASHING._value, 8)


if __name__ == '__main__':
    unittest.main()
