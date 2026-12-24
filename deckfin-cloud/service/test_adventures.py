"""Adventure-level access, exercised over HTTP with separate synthetic accounts."""
import importlib.util
import json
import os
import sys
import tempfile
import threading
import time
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
ADV = '123e4567-e89b-42d3-a456-426614174000'
OTHER = '223e4567-e89b-42d3-a456-426614174000'
PASSWORD = 'synthetic password'


def key(source, trip):
    return json.dumps([source, trip], separators=(',', ':'))


class Base(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        os.environ['DECKFIN_DB'] = str(Path(cls.temp.name) / 'test.sqlite3')
        spec = importlib.util.spec_from_file_location('deckfin_adventure_server', HERE / 'server.py')
        cls.app = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = cls.app
        spec.loader.exec_module(cls.app)
        cls.app.init()
        cls.app.init()
        cls.http = ThreadingHTTPServer(('127.0.0.1', 0), cls.app.H)
        threading.Thread(target=cls.http.serve_forever, daemon=True).start()
        cls.base = f'http://127.0.0.1:{cls.http.server_port}/deckfin/cloud/api/'

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown()
        cls.http.server_close()
        cls.temp.cleanup()

    def setUp(self):
        self.app.rates.clear()
        self.app.photos.KEEP_FREE = 0
        with self.app.db() as c:
            for (name,) in c.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'service_keys'").fetchall():
                c.execute(f'DELETE FROM {name}')
            self.admin = self.user(c, 'admin', 'admin')
            self.member = self.user(c, 'member')
            self.viewer = self.user(c, 'viewer')
            self.stranger = self.user(c, 'stranger')
            for uid, trip, source in [(self.admin, 'Leg A', 'simulation'), (self.admin, 'Leg B', 'device:9'), (self.admin, 'Private leg', 'simulation'), (self.admin, 'Other leg', 'simulation'), (self.member, 'Own leg', 'simulation')]:
                for ts in (1000, 2000):
                    c.execute('INSERT INTO points VALUES(?,?,?,?,?,?,?,?,?,?)', (uid, trip, ts, 1, 2, 3, 4, 5, 6, source))
        self.log('admin', [('simulation', 'Leg A', ADV), ('device:9', 'Leg B', ADV), ('simulation', 'Private leg', None), ('simulation', 'Other leg', OTHER)])

    def user(self, c, name, role='member'):
        uid = c.execute('INSERT INTO users(email,salt,pw,role,active) VALUES(?,?,?,?,1)', (name + '@test.invalid', '00' * 16, 'unused', role)).lastrowid
        c.execute('INSERT INTO sessions VALUES(?,?,?)', (self.app.digest(name), uid, 9999999999))
        return uid

    def row(self, adventure, crew=None):
        return {'date': '2026-01-02', 'boat': 'Skiff', 'from': 'A', 'to': 'B', 'notes': 'SECRET NOTES', 'role': 'Skipper', 'days': 1, 'miles': 12, 'planned': 0, 'tidal': False, 'small': False, 'overnight': False, 'confirmed': True, 'boatModel': 'Wayfarer', 'boatLength': 4.8, 'registration': 'SECRET-REG', 'crew': crew or [{'name': 'Adi', 'role': 'Skipper'}, {'name': 'Ana', 'role': 'Crew'}], 'crewMood': 'In awe', 'crewMoment': 'Whales',
                'sailingTrip': {'id': adventure, 'name': 'Winter' if adventure == ADV else 'Hidden trip'} if adventure else None}

    def log(self, who, legs):
        status, data = self.post('logbook', who, entries=[{'key': key(s, t), 'row': self.row(a), 'version': 0} for s, t, a in legs])
        self.assertEqual(status, 200, data)

    def call(self, method, path, who=None, body=None, headers=None, raw=False, **query):
        head = {'Origin': self.app.ORIGIN, 'X-Deckfin': '1', 'Cookie': 'df_session=' + (who or '')}
        data = None
        if body is not None:
            head['Content-Type'] = 'application/json'
            data = body if isinstance(body, bytes) else json.dumps(body).encode()
        head.update(headers or {})
        url = self.base + path + ('?' + urlencode(query) if query else '')
        try:
            with urlopen(Request(url, data=data, headers=head, method=method)) as res:
                self.response = res.headers
                content = res.read()
                return res.status, content if raw else json.loads(content)
        except HTTPError as e:
            with e:
                return e.code, json.loads(e.read() or b'null')

    def get(self, path, who=None, **query):
        return self.call('GET', path, who, **query)

    def post(self, path, who=None, **body):
        return self.call('POST', path, who, {'account': (who or '') + '@test.invalid', **body})

    def invite(self, who='admin', name='Ana', access='crew', adventure=ADV, **extra):
        return self.post('adventure-invite', who, id=adventure, name=name, access=access, ownerName='Adrian', **extra)

    def token(self, data):
        return data['link'].split('=', 1)[1]

    def test_an_invitation_says_who_invites_and_to_what_and_nothing_else(self):
        token = self.token(self.invite()[1])
        ask = lambda value, **head: self.call('POST', 'invitation', None, {'invite': value}, headers=head)
        self.assertEqual(ask(token), (200, {'trip': 'Winter', 'owner': 'Adrian'}))
        self.assertEqual(ask(token)[0], 200, 'Looking does not use it up')
        for bad in ('x' * 43, '', None, 7, [token]):
            self.assertEqual(ask(bad), (403, {'error': 'Expired or invalid invite'}), bad)
        self.assertEqual(ask(token, Origin='https://evil.invalid')[0], 403)
        self.assertEqual(self.call('POST', 'invitation', None, {'invite': 'x' * 5000})[0], 413)
        self.assertEqual(self.post('adventure-join', 'member', invite=token)[0], 200)
        self.assertEqual(ask(token)[0], 403, 'Used')
        ref = self.invite(name='Bob')[1]
        self.assertEqual(self.post('adventure-revoke', 'admin', id=ADV, ref=ref['ref'])[0], 200)
        self.assertEqual(ask(self.token(ref))[0], 403, 'Revoked')
        late = self.token(self.invite(name='Cara')[1])
        with self.app.db() as c:
            c.execute('UPDATE adventure_links SET expires=1 WHERE hash=?', (self.app.digest(late),))
        self.assertEqual(ask(late)[0], 403, 'Expired')
        self.app.rates.clear()
        self.assertEqual([ask('no')[0] for _ in range(61)].count(429), 1)

    def test_a_shared_trip_says_when_it_is_and_if_it_is_still_ahead(self):
        self.grant()
        shared = self.get('me', 'member')[1]['adventures'][0]
        self.assertEqual((shared['planned'], shared['start'], shared['end']), (False, '2026-01-02', '2026-01-02'))

    def grant(self, name='Ana', access='crew', who='member'):
        status, data = self.invite(name=name, access=access)
        self.assertEqual(status, 200, data)
        self.assertEqual(self.post('adventure-join', who, invite=self.token(data))[0], 200)
        return data['ref']

    def seen(self, who='member', adventure=ADV):
        return self.get('adventure', who, owner=self.admin, id=adventure)

    def note(self, who='member', body='Dolphins at dawn', **extra):
        target = {} if who == 'admin' else {'host': self.admin}
        return self.post('memory-save', who, id=ADV, memory={'id': None, 'version': 0, 'leg': None, 'body': body, **extra}, **target)


class AccessTests(Base):
    def test_registration_through_link_joins_crew_and_adventure(self):
        status, data = self.invite(name='Mihai')
        self.assertEqual(status, 200, data)
        log = self.get('logbook', 'admin')[1]['entries']
        crews = [e['row']['crew'] for e in log if (e['row']['sailingTrip'] or {}).get('id') == ADV]
        self.assertEqual(len(crews), 2)
        self.assertEqual(crews[0], crews[1])
        self.assertEqual([m['name'] for m in crews[0]], ['Adi', 'Ana', 'Mihai'])
        self.assertTrue(crews[0][2]['crewRef'])
        for entry in log:
            if (entry['row']['sailingTrip'] or {}).get('id') != ADV:
                self.assertEqual(len(entry['row']['crew']), 2)
                self.assertEqual(entry['version'], 1)
        self.assertEqual(self.get('adventure', 'admin', id=ADV)[1]['members'][0]['status'], 'pending')
        body = {'email': 'mihai@test.invalid', 'password': PASSWORD, 'invite': self.token(data)}
        self.assertEqual(self.call('POST', 'register', None, body)[0], 200)
        session = self.response['Set-Cookie'].split('=', 1)[1].split(';')[0]
        me = self.get('me', session)[1]
        self.assertEqual(me['sharedBy'], [])
        self.assertEqual([(a['id'], a['name'], a['access']) for a in me['adventures']], [(ADV, 'Winter', 'crew')])
        self.assertEqual(self.seen(session)[0], 200)
        self.assertEqual(self.get('trips', session, owner=self.admin)[0], 403)
        member = self.get('adventure', 'admin', id=ADV)[1]['members'][0]
        self.assertEqual((member['status'], member['email'], member['name']), ('active', 'mihai@test.invalid', 'Mihai'))
        person = next(i for i in self.get('admin', 'admin')[1]['invites'] if i['name'] == 'Mihai')
        self.assertEqual(person['status'], 'accepted')
        self.assertEqual(self.call('POST', 'register', None, {**body, 'email': 'again@test.invalid'})[0], 403)

    def test_existing_account_joins_and_link_is_single_use(self):
        token = self.token(self.invite()[1])
        self.assertEqual(self.post('adventure-join', None, invite=token)[0], 401)
        self.assertEqual(self.post('adventure-join', 'admin', invite=token)[0], 409)
        self.assertEqual(self.post('adventure-join', 'member', invite=token)[1], {'owner': self.admin, 'id': ADV})
        self.assertEqual(self.post('adventure-join', 'stranger', invite=token)[0], 403)
        self.assertEqual(self.call('POST', 'register', None, {'email': 'x@test.invalid', 'password': PASSWORD, 'invite': token})[0], 403)
        self.assertEqual(self.seen('stranger')[0], 404)
        crew = self.get('logbook', 'admin')[1]['entries'][0]['row']['crew']
        self.assertEqual([m['name'] for m in crew], ['Adi', 'Ana'], 'The existing crew entry is linked, not duplicated')
        self.assertTrue(crew[1]['crewRef'])

    def test_plain_account_invitation_gives_no_adventure_access(self):
        link = self.post('invite', 'admin', name='Plain')[1]['link']
        self.assertEqual(self.post('adventure-join', 'member', invite=link.split('=')[1])[0], 403)
        self.assertEqual(self.get('me', 'member')[1]['adventures'], [])

    def test_member_sees_only_safe_fields_of_the_adventure(self):
        self.grant()
        status, data = self.seen()
        self.assertEqual(status, 200)
        text = json.dumps(data)
        for secret in ('SECRET', 'Private leg', 'Other leg', 'Hidden trip', 'crewRef', '@test.invalid', '"device:9"', 'confirmed', 'miles', 'Skipper', OTHER):
            self.assertNotIn(secret, text)
        self.assertNotIn('members', data)
        self.assertEqual({leg['trip'] for leg in data['legs']}, {'Leg A', 'Leg B'})
        self.assertEqual((data['access'], data['ownerName'], data['crew']), ('crew', 'Adrian', ['Adi', 'Ana']))
        for leg in data['legs']:
            status, points = self.get('adventure-track', 'member', owner=self.admin, id=ADV, leg=leg['leg'])
            self.assertEqual((status, len(points)), (200, 2))
        for path in ('trips', 'logbook', 'devices'):
            self.assertEqual(self.get(path, 'member', owner=self.admin)[0], 403)
        self.assertEqual(self.get('track', 'member', owner=self.admin, trip='Leg A', source='simulation')[0], 403)
        self.assertEqual(self.get('admin', 'member')[0], 404)
        self.assertEqual(self.seen(adventure=OTHER)[0], 404)

    def test_tracks_outside_the_adventure_are_refused(self):
        self.grant()
        private = self.app.adventures.leg_id(self.admin, key('simulation', 'Private leg'))
        self.assertEqual(self.get('adventure-track', 'member', owner=self.admin, id=ADV, leg=private)[0], 404)
        leg = self.seen()[1]['legs'][0]['leg']
        self.assertEqual(self.get('adventure-track', 'stranger', owner=self.admin, id=ADV, leg=leg)[0], 404)
        self.assertEqual(self.get('adventure-track', 'member', owner=self.admin, id=OTHER, leg=leg)[0], 404)

    def test_removing_a_leg_removes_access_to_it(self):
        self.grant()
        entry = next(e for e in self.get('logbook', 'admin')[1]['entries'] if e['key'] == key('simulation', 'Leg A'))
        leg = next(x['leg'] for x in self.seen()[1]['legs'] if x['trip'] == 'Leg A')
        entry['row']['sailingTrip'] = None
        self.assertEqual(self.post('logbook', 'admin', entries=[entry])[0], 200)
        self.assertEqual([x['trip'] for x in self.seen()[1]['legs']], ['Leg B'])
        self.assertEqual(self.get('adventure-track', 'member', owner=self.admin, id=ADV, leg=leg)[0], 404)

    def test_anonymous_and_unrelated_accounts_are_refused(self):
        self.grant()
        for who, code in ((None, 401), ('stranger', 404)):
            self.assertEqual(self.seen(who)[0], code)
            for action, extra in (('memory-save', {'memory': {'id': None, 'version': 0, 'leg': None, 'body': 'x'}}), ('memory-delete', {'memory': ADV}), ('adventure-revoke', {'ref': ADV}), ('adventure-access', {'ref': ADV, 'access': 'crew'}), ('adventure-invite', {'name': 'x', 'access': 'crew', 'ownerName': 'x'})):
                self.assertEqual(self.post(action, who, id=ADV, **extra)[0], code, action)
        self.assertEqual(self.post('memory-save', 'stranger', host=self.admin, id=ADV, memory={'id': None, 'version': 0, 'leg': None, 'body': 'x'})[0], 404)

    def test_members_cannot_manage_access(self):
        ref = self.grant()
        for action, extra in (('adventure-revoke', {'ref': ref}), ('adventure-access', {'ref': ref, 'access': 'crew'}), ('adventure-invite', {'name': 'Friend', 'access': 'crew', 'ownerName': 'x'})):
            self.assertEqual(self.post(action, 'member', id=ADV, **extra)[0], 404)
            self.assertIn(self.post(action, 'member', id=ADV, host=self.admin, **extra)[0], (400, 404))
            self.assertEqual(self.post(action, 'member', id=ADV, owner=self.admin, **extra)[0], 403)
        self.assertEqual(self.get('adventure', 'admin', id=ADV)[1]['members'][0]['status'], 'active')

    def test_revoked_membership_stops_reads_and_writes_at_once(self):
        ref = self.grant()
        memory = self.note()[1]['memories'][0]
        self.assertEqual(self.post('adventure-revoke', 'admin', id=ADV, ref=ref)[0], 200)
        self.assertEqual(self.seen()[0], 404)
        self.assertEqual(self.get('me', 'member')[1]['adventures'], [])
        self.assertEqual(self.note()[0], 404)
        self.assertEqual(self.note(id=memory['id'], version=1)[0], 404)
        kept = self.get('adventure', 'admin', id=ADV)[1]
        self.assertEqual([(m['body'], m['author']) for m in kept['memories']], [('Dolphins at dawn', 'Ana')])
        self.assertEqual(kept['members'], [])
        self.assertIn('Ana', kept['crew'])

    def test_revoked_pending_invitation_cannot_be_used(self):
        data = self.invite()[1]
        self.assertEqual(self.post('adventure-revoke', 'admin', id=ADV, ref=data['ref'])[0], 200)
        self.assertEqual(self.post('adventure-join', 'member', invite=self.token(data))[0], 403)
        self.assertEqual(self.call('POST', 'register', None, {'email': 'x@test.invalid', 'password': PASSWORD, 'invite': self.token(data)})[0], 403)

    def test_revoking_one_adventure_keeps_the_other(self):
        first = self.invite()[1]
        crew = next(e for e in self.get('logbook', 'admin')[1]['entries'] if e['key'] == key('simulation', 'Leg A'))['row']['crew'][1]
        entry = next(e for e in self.get('logbook', 'admin')[1]['entries'] if e['key'] == key('simulation', 'Other leg'))
        entry['row']['crew'] = [crew]
        self.assertEqual(self.post('logbook', 'admin', entries=[entry])[0], 200)
        second = self.invite(adventure=OTHER, crewRef=crew['crewRef'])[1]
        self.assertEqual(self.post('adventure-join', 'member', invite=self.token(first))[0], 403, 'A newer link replaces the first')
        self.post('adventure-revoke', 'admin', id=ADV, ref=first['ref'])
        self.assertEqual(self.post('adventure-join', 'member', invite=self.token(second))[0], 200)
        self.assertEqual([a['id'] for a in self.get('me', 'member')[1]['adventures']], [OTHER])

    def test_expired_link_is_refused_and_can_be_renewed(self):
        data = self.invite()[1]
        with self.app.db() as c:
            for table in ('invites', 'adventure_links'):
                c.execute(f'UPDATE {table} SET expires=?', (int(time.time()) - 1,))
        self.assertEqual(self.post('adventure-join', 'member', invite=self.token(data))[0], 403)
        person = self.get('adventure', 'admin', id=ADV)[1]['members'][0]
        self.assertEqual(person['status'], 'expired')
        status, again = self.invite(ref=person['ref'])
        self.assertEqual((status, again['ref']), (200, data['ref']))
        self.assertEqual(self.post('adventure-join', 'member', invite=self.token(again))[0], 200)

    def test_admin_invitation_list_revokes_the_adventure_link(self):
        data = self.invite()[1]
        pending = next(i for i in self.get('admin', 'admin')[1]['invites'] if i['name'] == 'Ana')
        self.assertEqual(self.post('revoke-invite', 'admin', id=pending['id'])[0], 200)
        self.assertEqual(self.post('adventure-join', 'member', invite=self.token(data))[0], 403)

    def test_known_crew_account_gets_access_without_a_second_link(self):
        ref = self.grant()
        self.post('adventure-revoke', 'admin', id=ADV, ref=ref)
        crew = self.get('logbook', 'admin')[1]['entries'][0]['row']['crew'][1]
        status, data = self.invite(crewRef=crew['crewRef'])
        self.assertEqual((status, data['link']), (200, None))
        self.assertEqual(self.seen()[0], 200)
        self.assertEqual(self.invite(crewRef=crew['crewRef'])[0], 409)

    def test_link_opened_by_the_wrong_account_can_be_replaced(self):
        ref = self.grant(who='stranger')
        self.post('adventure-revoke', 'admin', id=ADV, ref=ref)
        ana = next(p for p in self.get('adventure', 'admin', id=ADV)[1]['people'] if p['name'] == 'Ana')
        self.assertEqual((ana['email'], ana['joined']), ('stranger@test.invalid', False))
        status, data = self.invite(crewRef=ana['crewRef'], relink=True)
        self.assertEqual(status, 200, data)
        self.assertEqual(self.post('adventure-join', 'member', invite=self.token(data))[0], 200)
        self.assertEqual(self.seen('stranger')[0], 404)
        ana = next(p for p in self.get('adventure', 'admin', id=ADV)[1]['people'] if p['name'] == 'Ana')
        self.assertEqual((ana['email'], ana['joined']), ('member@test.invalid', True))
        self.assertNotIn('people', self.seen()[1])

    def test_admin_can_pick_an_account_but_a_member_owner_cannot(self):
        status, data = self.invite(uid=self.member)
        self.assertEqual((status, data['link']), (200, None))
        self.assertEqual(self.seen()[0], 200)
        self.log('member', [('simulation', 'Own leg', ADV)])
        self.assertEqual(self.invite('member', name='Bob', uid=self.stranger)[0], 403)

    def test_member_owner_invites_accounts_but_opens_no_registrations(self):
        self.log('member', [('simulation', 'Own leg', ADV)])
        status, data = self.invite('member', name='Bob')
        self.assertEqual(status, 200, data)
        self.assertEqual(self.call('POST', 'register', None, {'email': 'x@test.invalid', 'password': PASSWORD, 'invite': self.token(data)})[0], 403)
        self.assertEqual(self.post('adventure-join', 'stranger', invite=self.token(data))[0], 200)
        status, seen = self.get('adventure', 'stranger', owner=self.member, id=ADV)
        self.assertEqual((status, [x['trip'] for x in seen['legs']]), (200, ['Own leg']), 'Equal IDs of two owners stay apart')
        self.assertEqual(self.seen('stranger')[0], 404)
        log = self.get('logbook', 'member')[1]['entries']
        self.assertEqual(self.post('logbook', 'member', entries=log)[0], 200, 'The linked crew entry stays valid on later saves')

    def test_guest_is_read_only_and_not_added_to_the_crew(self):
        ref = self.grant(name='Mum', access='guest')
        self.assertEqual(len(self.get('logbook', 'admin')[1]['entries'][0]['row']['crew']), 2)
        self.assertEqual(self.seen()[1]['access'], 'guest')
        self.assertEqual(self.note()[0], 403)
        self.assertEqual(self.post('adventure-access', 'admin', id=ADV, ref=ref, access='crew')[0], 200)
        self.assertEqual(self.note()[0], 200)
        memory = self.seen()[1]['memories'][0]
        self.post('adventure-access', 'admin', id=ADV, ref=ref, access='guest')
        self.assertEqual(self.note(id=memory['id'], version=1)[0], 403)

    def test_a_guest_can_accept_a_crew_invitation(self):
        self.grant(name='Mum', access='guest')
        self.assertEqual(self.post('adventure-join', 'member', invite=self.token(self.invite()[1]))[0], 200)
        self.assertEqual(self.seen()[1]['access'], 'crew')
        data = self.get('adventure', 'admin', id=ADV)[1]
        self.assertEqual(len(data['members']), 1)
        self.assertTrue(next(p for p in data['people'] if p['name'] == 'Ana')['joined'])

    def test_crew_references_stay_readable_for_the_previous_release(self):
        self.assertEqual(self.invite(name='Picked', uid=self.member)[0], 200)
        self.log('member', [('simulation', 'Own leg', ADV)])
        self.assertEqual(self.invite('member', name='Bob')[0], 200)
        with self.app.db() as c:
            for x in c.execute('SELECT uid,row FROM logbook').fetchall():
                for person in json.loads(x['row'])['crew']:
                    if 'crewRef' in person:
                        self.assertTrue(c.execute('SELECT 1 FROM invite_crew WHERE owner=? AND crew_ref=?', (x['uid'], person['crewRef'])).fetchone())

    def test_leg_ids_do_not_reveal_device_numbers(self):
        self.grant()
        leg = next(x['leg'] for x in self.seen()[1]['legs'] if x['trip'] == 'Leg B')
        self.assertNotEqual(leg, self.app.digest(f"leg:{self.admin}:{key('device:9', 'Leg B')}")[:24])
        before = self.app.adventures.LEG_KEY
        self.app.init()
        self.assertEqual((len(before), self.app.adventures.LEG_KEY), (32, before))

    def test_account_sharing_is_unchanged_and_separate(self):
        self.post('share', 'admin', id=self.viewer, enabled=True)
        self.assertEqual(len(self.get('trips', 'viewer', owner=self.admin)[1]), 4)
        self.assertEqual(self.seen('viewer')[0], 404)
        self.grant(who='viewer')
        self.post('share', 'admin', id=self.viewer, enabled=False)
        self.assertEqual(self.get('trips', 'viewer', owner=self.admin)[0], 403)
        self.assertEqual(self.seen('viewer')[0], 200)

    def test_disabled_accounts_lose_access(self):
        self.grant()
        with self.app.db() as c:
            c.execute('UPDATE users SET active=0 WHERE id=?', (self.admin,))
        self.assertEqual(self.seen()[0], 404)
        with self.app.db() as c:
            c.execute('UPDATE users SET active=1 WHERE id=?', (self.admin,))
        self.post('disable-user', 'admin', id=self.member)
        self.assertEqual(self.seen()[0], 401)
        self.assertEqual(self.get('adventure', 'admin', id=ADV)[1]['members'][0]['status'], 'disabled')

    def test_plans_stay_private_until_someone_is_invited(self):
        plan = '323e4567-e89b-42d3-a456-426614174000'
        row = {'name': 'Next year', 'start': '2027-06-01', 'end': '2027-06-08', 'from': 'Lagos', 'to': 'Madeira', 'boat': 'Little Mia', 'registration': 'SECRET-REG', 'crew': [{'name': 'Adi', 'role': 'Skipper'}]}
        self.assertEqual(self.post('logbook', 'admin', entries=[], plan={'id': plan, 'version': 0, 'row': row})[0], 200)
        self.grant()
        self.assertNotIn('Next year', json.dumps([self.seen()[1], self.get('me', 'member')[1]]))
        self.assertEqual(self.seen(adventure=plan)[0], 404)
        status, data = self.invite(adventure=plan, name='Bogdan')
        self.assertEqual(status, 200, data)
        self.assertEqual(self.post('adventure-join', 'viewer', invite=self.token(data))[0], 200)
        status, seen = self.seen('viewer', plan)
        self.assertEqual(status, 200, seen)
        self.assertEqual((seen['name'], seen['legs'], seen['planned'], seen['crew']), ('Next year', [], {'start': '2027-06-01', 'end': '2027-06-08', 'from': 'Lagos', 'to': 'Madeira'}, ['Adi', 'Bogdan']))
        self.assertNotIn('SECRET', json.dumps(seen))
        self.assertIn('Next year', json.dumps(self.get('me', 'viewer')[1]['adventures']))
        mine = self.get('logbook', 'admin')[1]['plans'][0]
        self.assertEqual((mine['version'], [p.get('crewRef') is not None for p in mine['row']['crew']]), (2, [False, True]))
        # Memories, photos and typed legs wait for the voyage itself.
        self.assertEqual(self.post('memory-save', 'viewer', host=self.admin, id=plan, memory={'id': None, 'version': 0, 'leg': None, 'body': 'Soon'})[0], 404)
        self.assertEqual(self.get('adventure-track', 'viewer', owner=self.admin, id=plan, leg='x')[0], 404)
        self.post('adventure-revoke', 'admin', id=plan, ref=data['ref'])
        self.assertEqual(self.seen('viewer', plan)[0], 404)
        self.assertNotIn('Next year', json.dumps(self.get('me', 'viewer')[1]))

    def test_invalid_input(self):
        for extra in ({'name': ' '}, {'name': 'x' * 101}, {'access': 'admin'}, {'access': 'owner'}, {'adventure': 'nope'}, {'crewRef': ADV}, {'uid': True}):
            self.assertIn(self.invite(**extra)[0], (400, 404), extra)
        self.assertEqual(self.call('POST', 'adventure-invite', 'admin', {'account': 'member@test.invalid', 'id': ADV, 'name': 'x', 'access': 'crew', 'ownerName': 'x'})[0], 403)
        self.assertEqual(self.call('POST', 'adventure-invite', 'admin', {}, headers={'Origin': 'https://evil.invalid'})[0], 403)
        self.assertEqual(self.get('adventure', 'admin', id=ADV, extra='1')[0], 400)


class MemoryTests(Base):
    def test_several_crew_members_contribute_their_own_memories(self):
        self.grant()
        self.grant(name='Mihai', who='stranger')
        leg = self.seen()[1]['legs'][0]['leg']
        self.assertEqual(self.note(leg=leg)[0], 200)
        self.assertEqual(self.note('stranger', 'Coffee on watch')[0], 200)
        self.assertEqual(self.note('admin', 'Welcome aboard')[0], 200)
        data = self.seen()[1]
        self.assertEqual({(m['author'], m['body'], m['mine']) for m in data['memories']}, {('Ana', 'Dolphins at dawn', True), ('Mihai', 'Coffee on watch', False), ('Adrian', 'Welcome aboard', False)})
        self.assertEqual(next(m for m in data['memories'] if m['mine'])['leg'], leg)

    def test_only_the_author_edits_and_stale_edits_conflict(self):
        self.grant()
        self.grant(name='Mihai', who='stranger')
        memory = self.note()[1]['memories'][0]
        edit = {'id': memory['id'], 'version': 1}
        self.assertEqual(self.note('stranger', 'Changed', **edit)[0], 404)
        self.assertEqual(self.note('admin', 'Changed', **edit)[0], 404)
        self.assertEqual(self.note('member', 'Two dolphins', **edit)[0], 200)
        self.assertEqual(self.note('member', 'Stale', **edit)[0], 409)
        self.assertEqual([m['body'] for m in self.seen()[1]['memories']], ['Two dolphins'])

    def test_author_and_owner_can_remove_but_others_cannot(self):
        self.grant()
        self.grant(name='Mihai', who='stranger')
        first = self.note()[1]['memories'][0]['id']
        second = next(m['id'] for m in self.note(body='Second')[1]['memories'] if m['body'] == 'Second')
        self.assertEqual(self.post('memory-delete', 'stranger', host=self.admin, id=ADV, memory=first)[0], 404)
        self.assertEqual(self.post('memory-delete', 'member', host=self.admin, id=ADV, memory=first)[0], 200)
        self.assertEqual(self.post('memory-delete', 'admin', id=ADV, memory=second)[0], 200)
        self.assertEqual(self.seen()[1]['memories'], [])

    def test_memory_cannot_move_between_adventures_or_legs_outside(self):
        self.grant()
        memory = self.note()[1]['memories'][0]
        private = self.app.adventures.leg_id(self.admin, key('simulation', 'Private leg'))
        self.assertEqual(self.note(leg=private)[0], 400)
        self.assertEqual(self.post('memory-save', 'admin', id=OTHER, memory={'id': memory['id'], 'version': 1, 'leg': None, 'body': 'x'})[0], 404)
        self.assertEqual(self.post('memory-delete', 'admin', id=OTHER, memory=memory['id'])[0], 404)
        for body in ('', '   ', 'x' * 2001, 5, None):
            self.assertEqual(self.note(body=body)[0], 400)


class OtherCrewTests(Base):
    PLAN = '423e4567-e89b-42d3-a456-426614174000'

    def test_people_from_other_trips_can_be_invited_to_a_new_one(self):
        self.grant(name='Mara')
        self.post('logbook', 'admin', entries=[], plan={'id': self.PLAN, 'version': 0, 'row': {'name': 'Atlantic', 'crew': [{'name': 'Jesus', 'role': 'Crew'}]}})
        see = lambda: self.get('adventure', 'admin', id=self.PLAN)[1]
        others = {p['name']: p for p in see()['others']}
        self.assertEqual(sorted(others), ['Adi', 'Ana', 'Mara'])
        self.assertEqual((others['Mara']['email'], others['Ana']['crewRef']), ('member@test.invalid', None))
        status, data = self.invite(name='Mara', adventure=self.PLAN, crewRef=others['Mara']['crewRef'])
        self.assertEqual((status, data['link']), (200, None), 'Her account is known, so no link is needed')
        plan = see()
        self.assertEqual((plan['crew'], [p['name'] for p in plan['others']]), (['Jesus', 'Mara'], ['Adi', 'Ana']))
        seen = self.get('adventure', 'member', owner=self.admin, id=self.PLAN)
        self.assertEqual((seen[0], 'others' in seen[1]), (200, False), 'The crew does not see who else the owner sails with')
        self.post('adventure-revoke', 'admin', id=self.PLAN, ref=self.get('adventure', 'admin', id=self.PLAN)[1]['members'][0]['ref'])
        self.assertEqual(self.invite(name='Eve', adventure=self.PLAN, crewRef='923e4567-e89b-42d3-a456-426614174000')[0], 400)


    def test_a_name_already_typed_into_the_trip_becomes_the_person_known(self):
        self.grant(name='Mara')
        self.post('logbook', 'admin', entries=[], plan={'id': self.PLAN, 'version': 0, 'row': {'name': 'Atlantic', 'crew': [{'name': 'Mara', 'role': 'Crew'}]}})
        mara = next(p for p in self.get('adventure', 'admin', id=self.PLAN)[1]['others'] if p['name'] == 'Mara')
        self.assertEqual(self.invite(name='Mara', adventure=self.PLAN, crewRef=mara['crewRef'])[1]['link'], None)
        plan = self.get('adventure', 'member', owner=self.admin, id=self.PLAN)
        self.assertEqual((plan[0], plan[1]['crew']), (200, ['Mara']), 'One line, not two')

    def test_two_people_with_one_name_can_both_be_invited(self):
        self.grant(name='Zoe')
        first = next(p for p in self.get('adventure', 'admin', id=ADV)[1]['people'] if p['name'] == 'Zoe')
        self.post('logbook', 'admin', entries=[], plan={'id': self.PLAN, 'version': 0, 'row': {'name': 'Atlantic', 'crew': []}})
        self.invite(name='Zoe', adventure=self.PLAN)
        self.assertEqual(self.invite(name='Zoe', adventure=self.PLAN, crewRef=first['crewRef'])[0], 200)
        self.assertEqual(self.get('adventure', 'admin', id=self.PLAN)[1]['crew'], ['Zoe', 'Zoe'])


class MoneyTests(Base):
    """People are given by name in these tests and sent as the keys the service handed out."""
    def money(self, who='admin'):
        return self.get('adventure', who, id=ADV, **({} if who == 'admin' else {'owner': self.admin}))[1]['expenses']

    def key(self, name):
        return next((p['id'] for p in self.money()['people'] if p['name'] == name), name)

    def spend(self, who='admin', state=None, **row):
        row = {'kind': 'expense', 'title': 'Marina', 'amount': 9000, 'currency': 'EUR', 'payer': 'Adi', 'shared': ['Adi', 'Ana'], 'day': '2027-07-03', **row}
        if isinstance(row['payer'], str):
            row['payer'] = self.key(row['payer'])
        if isinstance(row['shared'], list):
            row['shared'] = [self.key(x) if isinstance(x, str) else x for x in row['shared']]
        return self.post('expense-save', who, id=ADV, expense={'id': None, 'version': 0, 'row': row}, state=state, **({} if who == 'admin' else {'host': self.admin}))

    def change(self, who, item, **patch):
        row = {k: item[k] for k in ('kind', 'title', 'amount', 'currency', 'payer', 'shared', 'day')}
        return self.post('expense-save', who, id=ADV, expense={'id': item['id'], 'version': item['version'], 'row': {**row, **patch}}, state=None, **({} if who == 'admin' else {'host': self.admin}))

    def names(self, money):
        by = {p['id']: p['name'] for p in money['people']}
        return [(by[x['payer']], [by[k] for k in x['shared']]) for x in money['items']]

    def crew(self, change):
        with self.app.db() as c:
            for x in c.execute("SELECT key,row FROM logbook WHERE uid=? AND json_extract(row,'$.sailingTrip.id')=?", (self.admin, ADV)).fetchall():
                row = json.loads(x['row'])
                row['crew'] = change(row['crew'])
                c.execute('UPDATE logbook SET row=? WHERE uid=? AND key=?', (json.dumps(row), self.admin, x['key']))

    def line(self, name):
        return next((x['id'] for x in self.money()['self']['choices'] if x['name'] == name), 'unknown')

    def balance(self, who='admin'):
        """Cents each person is owed, as the page works them out."""
        money, total = self.money(who), {}
        by = {p['id']: p['name'] for p in money['people']}
        for x in money['items']:
            total[by[x['payer']]] = total.get(by[x['payer']], 0) + x['amount']
            for i, k in enumerate(x['shared']):
                total[by[k]] = total.get(by[k], 0) - x['amount'] // len(x['shared']) - (i < x['amount'] % len(x['shared']))
        return total

    def owner_is(self, name):
        return self.post('expense-self', 'admin', id=ADV, person=self.line(name) if name else '')

    def test_the_crew_shares_expenses_and_guests_see_none(self):
        self.grant()
        self.grant(name='Mum', access='guest', who='viewer')
        status, data = self.spend('member', payer='Ana', title='  Fuel   dock ')
        self.assertEqual(status, 200, data)
        money = data['expenses']
        self.assertEqual([p['name'] for p in money['people']], ['Adi', 'Ana'])
        self.assertEqual(money['me'], self.key('Ana'))
        self.assertNotIn('self', money)
        self.assertEqual([(x['title'], x['amount'], x['mine'], x['author']) for x in money['items']], [('Fuel dock', 9000, True, 'Ana')])
        self.assertEqual(self.names(money), [('Ana', ['Adi', 'Ana'])])
        seen = self.seen('viewer')[1]
        self.assertNotIn('expenses', seen)
        self.assertNotIn('Fuel', json.dumps(seen))
        self.assertEqual(self.spend('viewer')[0], 403)
        self.assertEqual(self.spend('stranger')[0], 404)
        self.assertEqual(self.post('expense-self', 'member', id=ADV, person='')[0], 404)

    def test_the_owner_says_who_they_are_and_costs_follow(self):
        self.grant()
        self.spend()
        adi = self.key('Adi')
        money = self.money()
        self.assertEqual((money['me'], money['self']['ask'], [x['name'] for x in money['self']['choices']]), (None, True, ['Adi']))
        status, data = self.owner_is('Adi')
        self.assertEqual(status, 200, data)
        money = data['expenses']
        self.assertEqual((money['me'], money['self']['ask'], [p['name'] for p in money['people']]), ('o', False, ['Adi', 'Ana']))
        self.assertEqual(money['items'][0]['payer'], 'o', 'What was written for Adi is the owner\'s')
        self.assertEqual([p['name'] for p in self.owner_is('')[1]['expenses']['people']], ['Adi', 'Ana', 'Adrian'], 'A wrong answer can be taken back')
        self.assertEqual(self.money()['items'][0]['payer'], adi)
        self.assertEqual(self.owner_is('Ana')[0], 400, 'Ana has her own account')

    def test_the_owners_money_stays_theirs_when_a_namesake_joins(self):
        self.crew(lambda crew: [{'name': 'Adrian Ionescu', 'role': 'Crew'}, {'name': 'Ana', 'role': 'Crew'}])
        self.grant()
        self.owner_is('')
        self.spend(payer='Adrian', shared=['Adrian', 'Adrian Ionescu', 'Ana'])
        self.grant(name='Adrian Ionescu', who='viewer')
        money = self.money()
        self.assertEqual((money['me'], money['items'][0]['payer']), ('o', 'o'))
        self.assertEqual(self.names(money), [('Adrian', ['Adrian', 'Adrian Ionescu', 'Ana'])])
        self.assertEqual(self.money('viewer')['me'], money['items'][0]['shared'][1], 'His share moved to his account')

    def test_two_people_with_one_name_stay_two(self):
        self.crew(lambda crew: [{'name': 'Ana', 'role': 'Crew'}])
        self.grant(name='Ana')
        self.assertEqual([p['name'] for p in self.money()['people']], ['Ana', 'Adrian'])
        ref = self.invite(name='Adrian', access='guest')[1]
        self.assertEqual(self.post('adventure-join', 'viewer', invite=self.token(ref))[0], 200)
        self.post('adventure-access', 'admin', id=ADV, ref=ref['ref'], access='crew')
        money = self.money()
        self.assertEqual([p['name'] for p in money['people']], ['Ana', 'Adrian', 'Adrian (2)'])
        self.assertEqual(len({money['me'], self.money('member')['me'], self.money('viewer')['me']}), 3)

    def test_an_invitation_and_a_new_name_keep_the_costs(self):
        self.crew(lambda crew: [*crew, {'name': 'Zoe', 'role': 'Crew'}])
        self.spend(payer='Zoe', shared=['Zoe', 'Adi'])
        self.grant(name='Zoe')
        self.assertEqual(self.money('member')['me'], self.money()['items'][0]['payer'])
        self.crew(lambda crew: [{**p, 'name': 'Zoe Marin'} if p['name'] == 'Zoe' else p for p in crew])
        self.assertEqual(self.names(self.money()), [('Zoe Marin', ['Zoe Marin', 'Adi'])])

    def test_renaming_the_owners_line_keeps_one_owner_with_one_share(self):
        self.grant()
        self.spend()
        self.owner_is('Adi')
        self.crew(lambda crew: [{**p, 'name': 'Adrian Pop'} if p['name'] == 'Adi' else p for p in crew])
        money = self.money()
        self.assertTrue(money['self']['ask'])
        everyone = [p['id'] for p in money['people']]
        self.spend('member', payer='Ana', shared=everyone)
        self.owner_is('Adrian Pop')
        self.assertEqual(self.balance(), {'Adrian Pop': 0, 'Ana': 0}, 'Each paid 90 for two')
        self.assertEqual([p['aboard'] for p in self.money()['people']], [True, True])

    def test_choosing_a_line_later_heals_a_double_share(self):
        self.owner_is('')
        self.spend(payer='Ana', shared=['Adi', 'Ana', self.key('Trip owner')])
        self.owner_is('Adi')
        self.assertEqual(self.balance(), {'Adi': -4500, 'Ana': 4500})

    def test_a_wrong_answer_takes_back_what_was_added_meanwhile(self):
        self.grant()
        self.owner_is('Adi')
        self.spend('member', payer='Adi')
        self.owner_is('')
        self.assertEqual(self.balance(), {'Adi': 4500, 'Ana': -4500})
        self.assertEqual(self.names(self.money())[0][0], 'Adi')

    def test_a_second_person_with_the_name_gets_nothing_of_the_first(self):
        self.crew(lambda crew: [*crew, {'name': 'Zoe', 'role': 'Crew'}])
        self.spend(payer='Zoe', shared=['Zoe', 'Adi'])
        self.grant(name='Zoe')
        self.crew(lambda crew: [{'name': 'Zoe', 'role': 'Crew'}, *crew])
        money = self.money('member')
        self.assertEqual(money['items'][0]['payer'], money['me'])
        self.assertEqual(sum(p['name'].startswith('Zoe') for p in money['people']), 2)

    def test_the_owner_stays_aboard_when_the_list_grows(self):
        self.crew(lambda crew: [{'name': 'Ana', 'role': 'Crew'}])
        self.grant()
        self.spend(payer='Adrian', shared=['Adrian', 'Ana'])
        self.crew(lambda crew: [*crew, {'name': 'Zed', 'role': 'Crew'}])
        money = self.money()
        self.assertEqual((money['me'], [(p['name'], p['aboard']) for p in money['people']]), ('o', [('Ana', True), ('Zed', True), ('Adrian', True)]))

    def test_a_guest_made_crew_keeps_the_costs_of_their_line(self):
        self.crew(lambda crew: [*crew, {'name': 'Zoe', 'role': 'Crew'}])
        self.spend(payer='Zoe', shared=['Zoe', 'Adi'])
        ref = self.invite(name='Zoe', access='guest')[1]
        self.assertEqual(self.post('adventure-join', 'member', invite=self.token(ref))[0], 200)
        self.post('adventure-access', 'admin', id=ADV, ref=ref['ref'], access='crew')
        money = self.money('member')
        self.assertEqual((money['me'], [p['name'] for p in money['people']]), (money['items'][0]['payer'], ['Adi', 'Ana', 'Zoe']))

    def test_a_second_invitation_brings_the_costs_along(self):
        self.grant()
        self.spend('member', payer='Ana')
        again = self.invite(name='Ana Marin')[1]
        self.assertEqual(self.post('adventure-join', 'member', invite=self.token(again))[0], 200)
        money = self.money('member')
        self.assertEqual(money['items'][0]['payer'], money['me'])

    def test_opening_someone_elses_link_can_be_undone(self):
        for read_first in (True, False):
            with self.subTest(read_first=read_first):
                self.setUp()
                mine = self.grant()
                self.spend('member', payer='Ana')
                bob = self.invite(name='Bob')[1]
                if read_first:
                    self.money()
                self.assertEqual(self.post('adventure-join', 'member', invite=self.token(bob))[0], 200)
                self.assertEqual(self.money('member')['items'][0]['payer'], self.money('member')['me'])
                members = self.get('adventure', 'admin', id=ADV)[1]['members']
                for m in members:
                    self.post('adventure-revoke', 'admin', id=ADV, ref=m['ref'])
                refs = {p['name']: p['crewRef'] for p in self.get('adventure', 'admin', id=ADV)[1]['people']}
                link = self.invite(name='Bob', crewRef=refs['Bob'], relink=True)[1]
                self.assertEqual(self.post('adventure-join', 'viewer', invite=self.token(link))[0], 200)
                status, back = self.invite(name='Ana', crewRef=refs['Ana'])
                self.assertEqual(status, 200, back)
                if back['link']:
                    self.assertEqual(self.post('adventure-join', 'member', invite=self.token(back))[0], 200)
                ana, bob = self.money('member'), self.money('viewer')
                self.assertNotEqual(ana['me'], bob['me'])
                self.assertEqual(ana['items'][0]['payer'], ana['me'])
                self.assertEqual({p['name'] for p in bob['people']} & {'Ana', 'Bob'}, {'Ana', 'Bob'})

    def test_a_form_filled_in_before_the_answer_still_names_the_right_payer(self):
        self.grant()
        adi, ana = self.key('Adi'), self.key('Ana')
        self.owner_is('Adi')
        self.assertIn(adi, self.money('member')['people'][0]['also'])
        self.assertEqual(self.spend('member', payer=adi, shared=[adi, ana])[1]['expenses']['items'][0]['payer'], 'o')

    def test_a_broken_character_in_a_name_does_not_close_the_trip(self):
        self.crew(lambda crew: [*crew, {'name': 'Zoe \ud83d', 'role': 'Crew'}])
        self.assertEqual(self.get('adventure', 'admin', id=ADV)[0], 200)
        self.assertEqual(self.spend()[0], 200)

    def test_a_trip_with_expenses_is_not_taken_apart(self):
        item = self.spend()[1]['expenses']['items'][0]
        with self.app.db() as c:
            found = [(x['key'], json.loads(x['row']), x['version']) for x in c.execute("SELECT key,row,version FROM logbook WHERE uid=? AND json_extract(row,'$.sailingTrip.id')=?", (self.admin, ADV))]
        apart = lambda: self.post('logbook', 'admin', entries=[{'key': k, 'row': {**row, 'sailingTrip': None}, 'version': v} for k, row, v in found])
        status, data = apart()
        self.assertEqual((status, 'shared expenses' in data['error']), (409, True))
        self.post('expense-delete', 'admin', id=ADV, expense=item['id'])
        self.assertEqual(apart()[0], 200)

    def test_only_the_author_or_owner_changes_an_expense(self):
        self.grant()
        self.grant(name='Bogdan', who='viewer')
        item = self.spend('member')[1]['expenses']['items'][0]
        self.assertEqual(self.change('viewer', item, amount=1)[0], 404)
        self.assertEqual(self.change('admin', item, amount=100)[1]['expenses']['items'][0]['amount'], 100)
        self.assertEqual(self.change('member', item, amount=200)[0], 409, 'A stale form does not overwrite a newer amount')
        remove = lambda who: self.post('expense-delete', who, id=ADV, expense=item['id'], **({} if who == 'admin' else {'host': self.admin}))
        self.assertEqual(remove('viewer')[0], 404)
        self.assertEqual(remove('member')[0], 200)
        self.assertEqual(self.money()['items'], [])

    def test_a_payment_is_recorded_once_and_only_on_the_balance_it_answers(self):
        self.grant()
        before = self.spend()[1]['expenses']['state']
        paid = {'kind': 'payment', 'title': '', 'amount': 4500, 'payer': 'Ana', 'shared': ['Adi']}
        status, data = self.spend('member', state=before, **paid)
        self.assertEqual(status, 200, data)
        self.assertEqual(self.spend('admin', state=before, **paid)[0], 409, 'Two people tick the same debt')
        self.assertEqual(self.spend('admin', state=None, **paid)[0], 409)
        self.assertEqual(len(self.money()['items']), 2)
        self.assertEqual(self.spend(state=data['expenses']['state'], **{**paid, 'shared': ['Ana']})[0], 400, 'Nobody pays themselves')
        self.owner_is('Adi')
        self.assertEqual(self.spend(state=data['expenses']['state'], **paid)[0], 409, 'Another owner line is another balance')
        payment = self.money()['items'][-1]
        self.assertEqual(self.change('member', payment, amount=1)[0], 400, 'A payment is removed, not edited')

    def test_invalid_expenses_are_refused(self):
        self.grant()
        for bad in ({'amount': 0}, {'amount': 12.5}, {'amount': True}, {'amount': 10**10}, {'currency': 'BTC'}, {'currency': []}, {'payer': None}, {'payer': {}}, {'shared': []}, {'shared': ['Ana', 'Ana']}, {'title': ' '}, {'day': '2027-02-30'}, {'kind': 'loan'}, {'kind': []}, {'shared': 'Ana'}, {'shared': [['Ana']]}):
            self.assertEqual(self.spend(**bad)[0], 400, bad)
        for bad in ({'payer': 'Nobody'}, {'shared': ['Ana', 'Zed']}):
            self.assertEqual(self.spend(**bad)[0], 409, bad)
        for person in (None, 7, 'n:zed', 'o'):
            self.assertEqual(self.post('expense-self', 'admin', id=ADV, person=person)[0], 400, person)

    def test_a_person_who_left_keeps_their_share_in_old_expenses(self):
        ref = self.grant(name='Zoe')
        item = self.spend(payer='Zoe', shared=['Adi', 'Zoe'])[1]['expenses']['items'][0]
        zoe = item['payer']
        self.post('adventure-revoke', 'admin', id=ADV, ref=ref)
        self.crew(lambda crew: [p for p in crew if p['name'] != 'Zoe'])
        self.assertEqual([(p['name'], p['aboard']) for p in self.money()['people']], [('Adi', True), ('Ana', True), ('Zoe', False)])
        status, data = self.change('admin', item, amount=5000)
        self.assertEqual((status, self.names(data['expenses'])), (200, [('Zoe', ['Adi', 'Zoe'])]))
        self.assertEqual(self.spend(payer=zoe)[0], 409)
        state = self.money()['state']
        self.assertEqual(self.spend(kind='payment', title='', payer='Adi', shared=[zoe], amount=2500, state=state)[0], 200, 'What is owed can still be settled')


class RouteTests(Base):
    POINTS = [{'name': 'Horta', 'lat': 38.53, 'lon': -28.62}, {'name': '', 'lat': 38.6, 'lon': -28.2}]

    def test_only_the_owner_plans_the_route_and_all_read_it(self):
        self.grant()
        self.grant(name='Mum', access='guest', who='viewer')
        route = {'points': self.POINTS, 'speed': 5.5}
        self.assertEqual(self.post('route-save', 'member', id=ADV, route=route, version=0)[0], 404)
        status, data = self.post('route-save', 'admin', id=ADV, route=route, version=0)
        self.assertEqual((status, data['route'], data['routeVersion']), (200, route, 1))
        self.assertEqual(self.seen('viewer')[1]['route'], route)
        self.assertEqual(self.post('route-save', 'admin', id=ADV, route=route, version=0)[0], 409)
        self.assertEqual(self.post('route-save', 'admin', id=ADV, route=None, version=1)[1]['route'], None)
        self.assertEqual(self.post('route-save', 'admin', id=ADV, route=route, version=1)[0], 409, 'An older tab does not bring it back')

    def test_a_route_moves_with_the_plan_into_the_voyage(self):
        plan = '423e4567-e89b-42d3-a456-426614174000'
        self.post('logbook', 'admin', entries=[], plan={'id': plan, 'version': 0, 'row': {'name': 'Summer'}})
        self.assertEqual(self.post('route-save', 'admin', id=plan, route={'points': self.POINTS, 'speed': 5}, version=0)[0], 200)
        row = {**self.row(None), 'sailingTrip': {'id': plan, 'name': 'Summer'}}
        self.post('logbook', 'admin', entries=[{'key': key('simulation', 'Private leg'), 'row': row, 'version': 1}], plan={'id': plan, 'version': 1, 'finish': True})
        data = self.get('adventure', 'admin', id=plan)[1]
        self.assertEqual((len(data['legs']), data['route']['points']), (1, self.POINTS))

    def test_invalid_routes_are_refused(self):
        p = self.POINTS[0]
        for points, speed in [([], 5), ([{**p, 'lat': 86}], 5), ([{**p, 'lon': 181}], 5), ([{**p, 'lat': True}], 5), ([{**p, 'lat': '38'}], 5), ([{'lat': 1, 'lon': 1}], 5), ([p] * 101, 5), ([p], 0), ([p], 41), ([p], '5'), ([{**p, 'name': 'x' * 61}], 5)]:
            self.assertEqual(self.post('route-save', 'admin', id=ADV, route={'points': points, 'speed': speed}, version=0)[0], 400, (points[:1], speed))



class PrepareTests(Base):
    def add(self, who='member', items=None, lst='tasks', adventure=ADV):
        target = {} if who == 'admin' else {'host': self.admin}
        return self.post('prepare-add', who, id=adventure, list=lst, items=[{'text': 'Check the  rig', 'who': 'Ana'}] if items is None else items, **target)

    def save(self, by, item, **change):
        target = {} if by == 'admin' else {'host': self.admin}
        return self.post('prepare-save', by, id=ADV, item={**{k: item[k] for k in ('id', 'version', 'text', 'who', 'done')}, **change}, **target)

    def test_crew_share_one_list_and_guests_only_read_it(self):
        self.grant()
        status, data = self.add(items=[{'text': 'Check the  rig', 'who': 'Ana'}, {'text': 'Water 60 l', 'who': ''}])
        self.assertEqual(status, 200, data)
        self.assertEqual([(x['text'], x['who'], x['done'], x['mine']) for x in data['prepare']], [('Check the rig', 'Ana', False, True), ('Water 60 l', '', False, True)])
        item = data['prepare'][0]
        status, data = self.save('admin', item, done=True)
        self.assertEqual(status, 200, data)
        self.assertEqual((data['prepare'][0]['done'], data['prepare'][0]['doneBy']), (True, 'Adrian'))
        self.assertEqual(self.save('member', item, who='Adi')[0], 409, 'A stale line does not overwrite a newer one')
        self.assertEqual(self.save('member', data['prepare'][0], who='Adi')[1]['prepare'][0]['doneBy'], 'Adrian')
        self.grant(name='Mum', access='guest', who='viewer')
        seen = self.seen('viewer')[1]
        self.assertEqual(len(seen['prepare']), 2)
        self.assertEqual(self.add('viewer')[0], 403)
        self.assertEqual(self.save('viewer', seen['prepare'][1], done=True)[0], 403)
        self.assertEqual(self.add('stranger')[0], 404)

    def test_only_the_author_or_owner_removes_a_line(self):
        self.grant()
        self.grant(name='Bogdan', who='viewer')
        line = self.add('member')[1]['prepare'][0]['id']
        remove = lambda who: self.post('prepare-delete', who, id=ADV, item=line, **({} if who == 'admin' else {'host': self.admin}))
        self.assertEqual(remove('viewer')[0], 404)
        self.assertEqual(remove('admin')[0], 200)
        self.assertEqual(self.seen()[1]['prepare'], [])

    def test_lists_move_with_the_plan_into_the_voyage(self):
        plan = '423e4567-e89b-42d3-a456-426614174000'
        self.post('logbook', 'admin', entries=[], plan={'id': plan, 'version': 0, 'row': {'name': 'Summer'}})
        self.assertEqual(self.add('admin', [{'text': 'Life jackets', 'who': ''}], 'safety', plan)[0], 200)
        row = {**self.row(None), 'sailingTrip': {'id': plan, 'name': 'Summer'}}
        self.assertEqual(self.post('logbook', 'admin', entries=[{'key': key('simulation', 'Private leg'), 'row': row, 'version': 1}], plan={'id': plan, 'version': 1, 'finish': True})[0], 200)
        self.assertEqual([x['text'] for x in self.get('adventure', 'admin', id=plan)[1]['prepare']], ['Life jackets'])

    def test_invalid_lines_are_refused(self):
        for items, lst in [([], 'tasks'), ([{'text': ' ', 'who': ''}], 'tasks'), ([{'text': 'x' * 201, 'who': ''}], 'tasks'), ([{'text': 'Ok', 'who': ''}], 'weather'), ([{'text': 'Ok'}], 'tasks'), ([{'text': 'Ok', 'who': ''}] * 61, 'tasks')]:
            self.assertEqual(self.add('admin', items, lst)[0], 400, (items[:1], lst))


class ReadyTests(Base):
    def target(self, who):
        return {} if who == 'admin' else {'host': self.admin}

    def test_everyone_marks_their_own_days_and_sees_the_others(self):
        self.grant()
        self.grant(name='Mum', access='guest', who='viewer')
        self.assertEqual(self.post('prepare-days', 'member', id=ADV, days={'2027-07-03': 'yes', '2027-07-04': 'maybe'}, host=self.admin)[0], 200)
        status, data = self.post('prepare-days', 'admin', id=ADV, days={'2027-07-03': 'no'})
        self.assertEqual(status, 200, data)
        self.assertEqual([(x['name'], x['mine'], x['days']) for x in data['availability']], [('Adrian', True, {'2027-07-03': 'no'}), ('Ana', False, {'2027-07-03': 'yes', '2027-07-04': 'maybe'}), ('Mum', False, {})])
        self.assertEqual(self.post('prepare-days', 'member', id=ADV, days={'2027-07-04': None}, host=self.admin)[1]['availability'][1]['days'], {'2027-07-03': 'yes'})
        self.assertEqual(self.post('prepare-days', 'viewer', id=ADV, days={'2027-07-03': 'yes'}, host=self.admin)[0], 403)
        for days in ({}, {'2027-02-30': 'yes'}, {'2027-07-03': 'sure'}, {'x': 'yes'}):
            self.assertEqual(self.post('prepare-days', 'admin', id=ADV, days=days)[0], 400, days)

    def test_only_the_owner_sets_the_watches_and_all_read_them(self):
        self.grant()
        watch = {'start': '2027-07-03T20:00', 'hours': 3, 'days': 2, 'teams': [['Adrian'], ['Ana', 'Bogdan']]}
        self.assertEqual(self.post('watch-save', 'member', id=ADV, watch=watch, version=0)[0], 404)
        status, data = self.post('watch-save', 'admin', id=ADV, watch=watch, version=0)
        self.assertEqual(status, 200, data)
        self.assertEqual(self.seen()[1]['watch'], {**watch, 'version': 1})
        self.assertEqual(self.post('watch-save', 'admin', id=ADV, watch=watch, version=0)[0], 409)
        for bad in ({**watch, 'hours': 5}, {**watch, 'teams': [['Adrian']]}, {**watch, 'start': '2027-07-03T20:30'}, {**watch, 'days': 31}, {**watch, 'teams': [['Adrian'], [' ']]}):
            self.assertEqual(self.post('watch-save', 'admin', id=ADV, watch=bad, version=1)[0], 400, bad)
        self.assertIsNone(self.post('watch-save', 'admin', id=ADV, watch=None, version=1)[1]['watch'])

    def test_emergency_details_reach_only_their_author_and_the_owner(self):
        self.grant()
        self.grant(name='Bogdan', who='viewer')
        contact = {'contact': 'Maria Pop', 'relation': 'Mother', 'phone': '+40 721 000 000', 'medical': 'Allergic to penicillin'}
        status, data = self.post('emergency-save', 'member', id=ADV, contact=contact, host=self.admin)
        self.assertEqual(status, 200, data)
        self.assertEqual([(x['name'], x['phone'], x['mine']) for x in data['emergency']], [('Ana', '+40 721 000 000', True)])
        self.assertEqual(self.seen('viewer')[1]['emergency'], [])
        self.assertNotIn('penicillin', json.dumps(self.seen('viewer')[1]))
        self.assertEqual([x['medical'] for x in self.get('adventure', 'admin', id=ADV)[1]['emergency']], ['Allergic to penicillin'])
        self.assertEqual(self.post('emergency-save', 'member', id=ADV, contact={**contact, 'phone': 'call me'}, host=self.admin)[0], 400)
        self.assertEqual(self.post('emergency-save', 'member', id=ADV, contact=None, host=self.admin)[1]['emergency'], [])

    def test_a_revoked_member_disappears_from_days_and_contacts(self):
        ref = self.grant()
        self.post('prepare-days', 'member', id=ADV, days={'2027-07-03': 'yes'}, host=self.admin)
        self.post('emergency-save', 'member', id=ADV, contact={'contact': 'Maria', 'relation': '', 'phone': '+40 721', 'medical': ''}, host=self.admin)
        self.post('adventure-revoke', 'admin', id=ADV, ref=ref)
        data = self.get('adventure', 'admin', id=ADV)[1]
        self.assertEqual(([x['name'] for x in data['availability']], data['emergency']), (['Adrian'], []))

    def test_leaving_or_becoming_a_guest_removes_emergency_details(self):
        ref = self.grant()
        contact = {'contact': 'Maria', 'relation': '', 'phone': '+40 721 000', 'medical': 'Insulin\n  twice a day'}
        self.assertEqual(self.post('emergency-save', 'member', id=ADV, contact=contact, host=self.admin)[1]['emergency'][0]['medical'], 'Insulin\ntwice a day')
        self.assertEqual(self.get('adventure', 'admin', id=ADV)[1]['emergencyMissing'], [])
        self.post('prepare-days', 'member', id=ADV, days={'2027-07-03': 'yes'}, host=self.admin)
        self.post('adventure-access', 'admin', id=ADV, ref=ref, access='guest')
        data = self.get('adventure', 'admin', id=ADV)[1]
        self.assertEqual((data['emergency'], data['emergencyMissing']), ([], []))
        self.assertEqual([(x['name'], x['sailing'], x['days']) for x in data['availability']], [('Adrian', True, {}), ('Ana', False, {})])
        self.post('adventure-access', 'admin', id=ADV, ref=ref, access='crew')
        self.assertEqual(self.get('adventure', 'admin', id=ADV)[1]['emergencyMissing'], ['Ana'])
        self.post('prepare-days', 'member', id=ADV, days={'2027-07-03': 'yes'}, host=self.admin)
        self.post('emergency-save', 'member', id=ADV, contact=contact, host=self.admin)
        self.post('adventure-revoke', 'admin', id=ADV, ref=ref)
        with self.app.db() as c:
            self.assertEqual([c.execute(f'SELECT count(*) FROM {t}').fetchone()[0] for t in ('emergency_contacts', 'prepare_days')], [0, 0])
        self.assertEqual(self.post('emergency-save', 'member', id=ADV, contact={**contact, 'phone': '(((((('}, host=self.admin)[0], 404)

    def test_a_cleared_rota_is_not_brought_back_by_an_older_tab(self):
        watch = {'start': '2027-07-03T20:00', 'hours': 3, 'days': 2, 'teams': [['A'], ['B']]}
        self.post('watch-save', 'admin', id=ADV, watch=watch, version=0)
        data = self.post('watch-save', 'admin', id=ADV, watch=None, version=1)[1]
        self.assertEqual((data['watch'], data['watchVersion']), (None, 2))
        self.assertEqual(self.post('watch-save', 'admin', id=ADV, watch=watch, version=1)[0], 409)
        self.assertEqual(self.post('watch-save', 'admin', id=ADV, watch={**watch, 'hours': 3.0}, version=2)[0], 400)
        self.assertEqual(self.post('emergency-save', 'admin', id=ADV, contact={'contact': 'M', 'relation': '', 'phone': '.....', 'medical': ''})[0], 400)


if __name__ == '__main__':
    unittest.main()
