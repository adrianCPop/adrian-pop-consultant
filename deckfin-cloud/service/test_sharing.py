import importlib.util
import json
import os
import sqlite3
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from pathlib import Path

HERE = Path(__file__).parent


class SharingHTTPTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        os.environ['DECKFIN_DB'] = str(Path(cls.temp.name) / 'test.sqlite3')
        spec = importlib.util.spec_from_file_location('deckfin_server_test', HERE / 'server.py')
        cls.app = importlib.util.module_from_spec(spec)
        import sys
        sys.modules[spec.name] = cls.app
        spec.loader.exec_module(cls.app)
        cls.app.init()
        cls.http = ThreadingHTTPServer(('127.0.0.1', 0), cls.app.H)
        cls.thread = threading.Thread(target=cls.http.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f'http://127.0.0.1:{cls.http.server_port}/deckfin/cloud/api/'

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown()
        cls.http.server_close()
        cls.temp.cleanup()

    def setUp(self):
        with self.app.db() as c:
            c.execute('DELETE FROM logbook') if c.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='logbook'").fetchone() else None
            c.execute('DELETE FROM shares') if c.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='shares'").fetchone() else None
            c.execute('DELETE FROM points')
            c.execute('DELETE FROM sessions')
            c.execute('DELETE FROM users')
            self.admin = self._user(c, 'admin@test.invalid', 'admin')
            self.member = self._user(c, 'member@test.invalid', 'member')
            self.viewer = self._user(c, 'viewer@test.invalid', 'member')
            self._point(c, self.admin, 'Boat A', 'simulation', 1000)
            self._point(c, self.admin, 'Boat B', 'device:9', 2000)
        self.admin_cookie = self._session(self.admin)
        self.member_cookie = self._session(self.member)
        self.viewer_cookie = self._session(self.viewer)

    def _user(self, c, email, role):
        return c.execute('INSERT INTO users(email,salt,pw,role,active) VALUES(?,?,?,?,1)', (email, '00'*16, 'unused', role)).lastrowid

    def _session(self, uid):
        value = f'test-session-{uid}'
        with self.app.db() as c:
            c.execute('INSERT INTO sessions(hash,uid,expires) VALUES(?,?,?)', (self.app.digest(value), uid, 9999999999))
        return value

    def _point(self, c, uid, trip, source, ts):
        c.execute('INSERT INTO points VALUES(?,?,?,?,?,?,?,?,?,?)', (uid, trip, ts, 1, 2, 3, 4, 5, 6, source))

    def call(self, method, path, cookie=None, body=None, query=''):
        headers = {'Origin': self.app.ORIGIN, 'X-Deckfin': '1'}
        if cookie: headers['Cookie'] = 'df_session=' + cookie
        data = None
        if body is not None:
            headers['Content-Type'] = 'application/json'
            data = json.dumps(body).encode()
        req = Request(self.base + path + query, data=data, headers=headers, method=method)
        try:
            with urlopen(req) as res: return res.status, json.loads(res.read())
        except HTTPError as e:
            return e.code, json.loads(e.read()) if e.readable() else {}

    def share(self, enabled=True):
        return self.call('POST', 'share', self.admin_cookie, {'id': self.viewer, 'enabled': enabled, 'account': 'admin@test.invalid'})

    def test_admin_can_enable_disable_read_only_share(self):
        self.assertEqual(self.share()[0], 200)
        status, me = self.call('GET', 'me', self.viewer_cookie)
        self.assertEqual(status, 200)
        self.assertEqual(me['sharedBy'], [{'id': self.admin, 'email': 'admin@test.invalid'}])
        status, trips = self.call('GET', 'trips', self.viewer_cookie, query=f'?owner={self.admin}')
        self.assertEqual(status, 200)
        self.assertEqual({(t['trip'], t['source']) for t in trips}, {('Boat A', 'simulation'), ('Boat B', 'device:9')})
        self.assertEqual(self.call('POST', 'share', self.member_cookie, {'id': self.viewer, 'enabled': True, 'account':'member@test.invalid'})[0], 403)
        self.assertEqual(self.share(False)[0], 200)
        self.assertEqual(self.call('GET', 'trips', self.viewer_cookie, query=f'?owner={self.admin}')[0], 403)

    def test_admin_users_report_shares(self):
        self.share()
        status, data = self.call('GET', 'admin', self.admin_cookie)
        self.assertEqual(status, 200)
        self.assertTrue(next(u for u in data['users'] if u['id'] == self.viewer)['shared'])

    def test_shared_track_and_logbook_access_and_atomic_versions(self):
        self.share()
        status, rows = self.call('GET', 'track', self.viewer_cookie, query=f'?owner={self.admin}&trip=Boat%20A&source=simulation')
        self.assertEqual(status, 200)
        self.assertEqual(len(rows), 1)
        self.assertEqual(self.call('GET', 'track', self.viewer_cookie, query=f'?owner={self.admin}&trip=missing&source=simulation')[1], [])
        entry = {'key': json.dumps(['simulation', 'Boat A'], separators=(',', ':')), 'row': {'date':'2026-01-02','boat':'Skiff','from':'A','to':'B','notes':'N','role':'Crew','days':1,'miles':12,'planned':0,'tidal':False,'small':False,'overnight':False,'confirmed':False,'boatModel':'Wayfarer','boatLength':4.8,'registration':'AB-12','crew':[{'name':'Adi','role':'Skipper'}]}, 'version':0}
        status, snapshot = self.call('POST', 'logbook', self.admin_cookie, {'account':'admin@test.invalid','entries':[entry]})
        self.assertEqual(status, 200)
        self.assertEqual(snapshot['entries'][0]['version'], 1)
        self.assertEqual(snapshot['entries'][0]['row']['crew'], [{'name':'Adi','role':'Skipper'}])
        self.assertEqual(self.call('POST', 'logbook', self.admin_cookie, {'account':'admin@test.invalid','entries':[entry]})[0], 409)
        self.assertEqual(self.call('GET', 'logbook', self.viewer_cookie, query=f'?owner={self.admin}')[1], snapshot)
        extra = dict(entry, key=json.dumps(['device:9','Boat B'], separators=(',', ':')))
        self.assertEqual(self.call('POST', 'logbook', self.admin_cookie, {'account':'admin@test.invalid','entries':[extra, entry]})[0], 409)
        self.assertEqual(self.call('GET', 'logbook', self.viewer_cookie, query=f'?owner={self.admin}')[1], snapshot)
        self.assertEqual(self.call('POST', 'logbook', self.viewer_cookie, {'account':'viewer@test.invalid','entries':[entry]}, query=f'?owner={self.admin}')[0], 403)
        self.assertEqual(self.call('POST', 'logbook', self.admin_cookie, {'account':'wrong@test.invalid','entries':[entry]})[0], 403)

    def test_owner_parameter_requires_active_grant_and_cannot_be_spoofed(self):
        self.assertEqual(self.call('GET', 'trips', self.viewer_cookie, query=f'?owner={self.admin}')[0], 403)
        self.share()
        self.assertEqual(self.call('GET', 'trips', self.viewer_cookie, query=f'?owner={self.admin}')[0], 200)

    def test_only_named_viewer_and_no_delegation(self):
        self.share()
        for resource in ('devices','logbook','trips','track'):
            self.assertEqual(self.call('GET', resource, self.member_cookie, query=f'?owner={self.admin}')[0], 403)
        self.assertEqual(self.call('GET','me',self.member_cookie)[1]['sharedBy'], [])
        self.assertEqual(self.call('POST','logbook',self.viewer_cookie,{'owner':self.admin,'account':'viewer@test.invalid','entries':[]})[0],403)
        self.assertEqual(self.call('POST','share',self.admin_cookie,{'id':self.viewer,'enabled':False,'account':'admin@test.invalid'},query='?owner=1')[0],403)
        self.assertEqual(self.call('POST','disable-user',self.admin_cookie,{'id':self.viewer})[0],200)
        self.assertEqual(self.call('GET','logbook',self.viewer_cookie,query=f'?owner={self.admin}')[0],401)
        with self.app.db() as c:
            self.assertEqual(c.execute('SELECT COUNT(*) FROM shares WHERE enabled=1').fetchone()[0],0)

    def test_invalid_queries(self):
        for resource, query in [('track','?trip=a&trip=b'),('logbook','?owner='+'9'*30),('devices','?owner=0')]:
            self.assertEqual(self.call('GET', resource, self.member_cookie, query=query)[0],400)

    def test_shared_devices_hide_ids_and_credentials(self):
        with self.app.db() as c:
            c.execute('INSERT INTO devices(uid,name,hash,active) VALUES(?,?,?,1)', (self.admin,'Chartplotter','not-a-returned-token'))
        self.share()
        status, devices = self.call('GET', 'devices', self.viewer_cookie, query=f'?owner={self.admin}')
        self.assertEqual(status, 200)
        self.assertEqual(devices, [{'name':'Chartplotter','active':1}])
        self.assertEqual(self.call('GET', 'trips', self.viewer_cookie, query=f'?owner={self.admin}&id={self.viewer}')[0], 400)
        self.assertEqual(self.call('GET', 'trips', self.viewer_cookie, query=f'?owner={self.admin}')[0], 200)


if __name__ == '__main__':
    unittest.main()
