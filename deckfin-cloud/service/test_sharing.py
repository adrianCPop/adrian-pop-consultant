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
            c.execute('DELETE FROM plans') if c.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='plans'").fetchone() else None
            c.execute('DELETE FROM shares') if c.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='shares'").fetchone() else None
            c.execute('DELETE FROM points')
            c.execute('DELETE FROM invite_crew')
            c.execute('DELETE FROM invites')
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

    def test_owner_plans_save_share_redaction_and_finish_atomically(self):
        plan_id='123e4567-e89b-42d3-a456-426614174000'
        planrow={'name':'  Summer  ','start':'2026-06-01','end':'2026-06-10','boat':'Skiff','boatModel':'Wayfarer','boatLength':4.8,'registration':'AB','crew':[{'name':'Adi','role':'Skipper'}],'from':'A','to':'B'}
        body={'account':'admin@test.invalid','entries':[],'plan':{'id':plan_id,'version':0,'row':planrow}}
        status,saved=self.call('POST','logbook',self.admin_cookie,body)
        self.assertEqual(status,200)
        self.assertEqual(saved,{'entries':[],'plans':[{'id':plan_id,'version':1,'row':dict(planrow,name='Summer')}]})
        self.share()
        self.assertEqual(self.call('GET','logbook',self.viewer_cookie,query=f'?owner={self.admin}')[1]['plans'],[])
        self.assertEqual(self.call('GET','logbook',self.admin_cookie)[1]['plans'],saved['plans'])
        stale_entry={'key':'["simulation","Boat A"]','row':{'date':'2026-01-02','boat':'X','from':'A','to':'B','notes':'N','role':'Crew','days':1,'miles':1,'planned':0,'tidal':False,'small':False,'overnight':False,'confirmed':False,'sailingTrip':{'id':plan_id,'name':'Summer'}},'version':0}
        stale={'account':'admin@test.invalid','entries':[stale_entry],'plan':{'id':plan_id,'version':0,'finish':True}}
        self.assertEqual(self.call('POST','logbook',self.admin_cookie,stale)[0],409)
        self.assertEqual(self.call('GET','logbook',self.admin_cookie)[1]['entries'],[])
        self.assertEqual(self.call('GET','logbook',self.admin_cookie)[1]['plans'][0]['version'],1)
        row={'date':'2026-06-01','boat':'Skiff','from':'A','to':'B','notes':'N','role':'Crew','days':1,'miles':12,'planned':0,'tidal':False,'small':False,'overnight':False,'confirmed':False,'sailingTrip':{'id':plan_id,'name':'Summer'}}
        entry={'key':'["simulation","Boat A"]','row':row,'version':0}
        finish={'account':'admin@test.invalid','entries':[entry],'plan':{'id':plan_id,'version':1,'finish':True}}
        status,done=self.call('POST','logbook',self.admin_cookie,finish)
        self.assertEqual(status,200)
        self.assertEqual(done['plans'],[])
        self.assertEqual(done['entries'][0]['row']['sailingTrip']['id'],plan_id)

    def test_crew_moments_are_per_leg_and_survive_legacy_saves(self):
        row={'date':'2026-01-02','boat':'Skiff','from':'A','to':'B','notes':'N','role':'Crew','days':1,'miles':12,'planned':0,'tidal':False,'small':False,'overnight':False,'confirmed':False}
        def put(version,**changes):
            e={'key':'["simulation","Boat A"]','row':dict(row,**changes),'version':version}
            return self.call('POST','logbook',self.admin_cookie,{'account':'admin@test.invalid','entries':[e]})
        status,snapshot=put(0,crewMood='All smiles',crewMoment='Whales!')
        self.assertEqual(status,200)
        self.assertEqual(put(1,notes='Private')[1]['entries'][0]['row']['crewMoment'],'Whales!')
        self.assertEqual(put(2,crewMoment='x'*281)[0],400)
        self.assertEqual(put(2,crewMood='other')[0],400)
        self.assertEqual(put(2,crewMood='',crewMoment='')[1]['entries'][0]['row']['crewMoment'],'')

    def test_sailing_trip_validation_and_preservation(self):
        entry = {'key': json.dumps(['simulation', 'Boat A'], separators=(',', ':')), 'row': {'date':'2026-01-02','boat':'Skiff','from':'A','to':'B','notes':'N','role':'Crew','days':1,'miles':12,'planned':0,'tidal':False,'small':False,'overnight':False,'confirmed':False}, 'version':0}
        trip_id = '123e4567-e89b-42d3-a456-426614174000'
        entry['row']['sailingTrip'] = {'id':trip_id,'name':'  Summer trip  '}
        status, saved = self.call('POST','logbook',self.admin_cookie,{'account':'admin@test.invalid','entries':[entry]})
        self.assertEqual(status,200)
        self.assertEqual(saved['entries'][0]['row']['sailingTrip'],{'id':trip_id,'name':'Summer trip'})
        update = dict(entry, version=1, row=dict(entry['row'],notes='new notes',miles=15))
        update['row'].pop('sailingTrip')
        self.assertEqual(self.call('POST','logbook',self.admin_cookie,{'account':'admin@test.invalid','entries':[update]})[0],409)
        update['row']['sailingTrip'] = entry['row']['sailingTrip']
        self.assertEqual(self.call('POST','logbook',self.admin_cookie,{'account':'admin@test.invalid','entries':[update]})[0],200)
        for value in ({'id':trip_id.upper(),'name':'Name'}, {'id':'not-a-uuid','name':'Name'}, {'id':trip_id,'name':'  '}, {'id':trip_id,'name':'x'*101}, {'id':trip_id,'name':3}, {'id':trip_id,'name':'Name','extra':1}):
            bad = dict(entry, version=2, row=dict(update['row'],sailingTrip=value))
            self.assertEqual(self.call('POST','logbook',self.admin_cookie,{'account':'admin@test.invalid','entries':[bad]})[0],400, value)

    def test_group_consistency_is_atomic_and_allows_leg_edits_and_disband(self):
        keys = [json.dumps(['simulation','Boat A'],separators=(',',':')), json.dumps(['device:9','Boat B'],separators=(',',':'))]
        group = {'id':'123e4567-e89b-42d3-a456-426614174000','name':'Trip'}
        def row(boat='Skiff', notes='N'):
            return {'date':'2026-01-02','boat':boat,'from':'A','to':'B','notes':notes,'role':'Crew','days':1,'miles':12,'planned':0,'tidal':False,'small':False,'overnight':False,'confirmed':False,'boatModel':'Wayfarer','boatLength':4.8,'registration':'AB-12','crew':[{'name':'Adi','role':'Skipper'}],'sailingTrip':group}
        entries=[{'key':keys[i],'row':row(),'version':0} for i in range(2)]
        self.assertEqual(self.call('POST','logbook',self.admin_cookie,{'account':'admin@test.invalid','entries':entries})[0],200)
        bad=[dict(entries[0],version=1,row=row(notes='edited')),dict(entries[1],version=1,row=row(boat='Other'))]
        self.assertEqual(self.call('POST','logbook',self.admin_cookie,{'account':'admin@test.invalid','entries':bad})[0],409)
        status, snapshot=self.call('GET','logbook',self.admin_cookie)
        self.assertEqual(status,200)
        self.assertEqual({x['version'] for x in snapshot['entries']},{1})
        good=[dict(entries[0],version=1,row=row(notes='edited'))]
        self.assertEqual(self.call('POST','logbook',self.admin_cookie,{'account':'admin@test.invalid','entries':good})[0],200)
        apart=[dict(entries[0],version=2,row=dict(row(notes='edited'),sailingTrip=None)),dict(entries[1],version=1,row=dict(row(),sailingTrip=None))]
        with self.app.db() as c:
            c.execute('INSERT INTO memories VALUES(?,?,?,?,NULL,?,1,1,1)',('m1',self.admin,group['id'],self.admin,'Dolphins'))
            c.execute("INSERT INTO photos VALUES('p1',?,?,?,'d',NULL,'none',NULL,NULL,'',1,1,1,1,1,1)",(self.admin,group['id'],self.member))
        status,data=self.call('POST','logbook',self.admin_cookie,{'account':'admin@test.invalid','entries':apart})
        self.assertEqual(status,409)
        self.assertIn('1 photo and 1 memory',data['error'])
        with self.app.db() as c:
            self.assertEqual(c.execute("SELECT count(*) FROM logbook WHERE json_extract(row,'$.sailingTrip.id')=?",(group['id'],)).fetchone()[0],2)
            c.execute('DELETE FROM memories');c.execute('DELETE FROM photos')
        disband=[dict(entries[0],version=2,row=row(notes='edited')),dict(entries[1],version=1,row=dict(row(),sailingTrip=None))]
        self.assertEqual(self.call('POST','logbook',self.admin_cookie,{'account':'admin@test.invalid','entries':disband})[0],200)

    def test_pending_crew_persists_before_acceptance(self):
        _,payload=self.call('POST','invite',self.admin_cookie,{})
        ref=payload['crewRef']
        key=json.dumps(['simulation','Boat A'],separators=(',',':'))
        row={'date':'2026-01-02','boat':'Skiff','from':'A','to':'B','notes':'N','role':'Crew','days':1,'miles':12,'planned':0,'tidal':False,'small':False,'overnight':False,'confirmed':False,'crew':[{'name':'Pending sailor','role':'Crew','crewRef':ref}]}
        self.assertEqual(self.call('POST','logbook',self.admin_cookie,{'account':'admin@test.invalid','entries':[{'key':key,'row':row,'version':0}]})[0],200)
        self.app.init()
        pending=next(i for i in self.call('GET','admin',self.admin_cookie)[1]['invites'] if i['crewRef']==ref)
        self.assertEqual((pending['name'],pending['status']),('Pending sailor','pending'))
        with self.app.db() as c:
            other=self._user(c,'second-admin@test.invalid','admin')
        other_cookie=self._session(other)
        self.assertNotIn(pending['id'],[i['id'] for i in self.call('GET','admin',other_cookie)[1]['invites']])
        self.assertEqual(self.call('POST','revoke-invite',other_cookie,{'id':pending['id']})[0],404)
        self.assertEqual(self.call('POST','register',None,{'invite':payload['link'].split('#invite=')[1],'email':'sailor@test.invalid','password':'long-enough-password'})[0],200)
        self.assertEqual(self.call('GET','logbook',self.admin_cookie)[1]['entries'][0]['row']['crew'],row['crew'])
        self.assertFalse(any(u['shared'] for u in self.call('GET','admin',self.admin_cookie)[1]['users']))

    def test_invite_crew_reference_lifecycle_and_shared_redaction(self):
        legacy_token='legacy-secret-token'
        with self.app.db() as c:
            c.execute('INSERT INTO invites(hash,role,expires,used) VALUES(?,?,?,0)',(self.app.digest(legacy_token),'member',9999999999))
        self.app.init()
        status, admin=self.call('GET','admin',self.admin_cookie)
        self.assertEqual(status,200)
        legacy=next(x for x in admin['invites'] if x['id']==self.app.digest(legacy_token)[:16])
        self.assertEqual(legacy['status'],'pending')
        self.assertRegex(legacy['crewRef'],r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')
        status, created=self.call('POST','invite',self.admin_cookie,{'name':'  Jo Crew  ','account':'admin@test.invalid'})
        self.assertEqual(status,200)
        self.assertRegex(created['crewRef'],r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')
        invite_token=created['link'].split('#invite=')[1]
        self.assertNotIn(invite_token,json.dumps(self.call('GET','admin',self.admin_cookie)[1]))
        self.assertEqual(self.call('POST','register',None,{'invite':invite_token,'email':'newcrew@test.invalid','password':'long-enough-password'})[0],200)
        status, admin=self.call('GET','admin',self.admin_cookie)
        record=next(x for x in admin['invites'] if x['crewRef']==created['crewRef'])
        self.assertEqual((record['status'],record['memberId']),('accepted',next(x['id'] for x in admin['users'] if x['email']=='newcrew@test.invalid')))
        entry={'key':json.dumps(['simulation','Boat A'],separators=(',',':')),'version':0,'row':{'date':'2026-01-02','boat':'Skiff','from':'A','to':'B','notes':'N','role':'Crew','days':1,'miles':12,'planned':0,'tidal':False,'small':False,'overnight':False,'confirmed':False,'crew':[{'name':'Jo Crew','role':'Crew','crewRef':created['crewRef']}]}}
        self.assertEqual(self.call('POST','logbook',self.admin_cookie,{'account':'admin@test.invalid','entries':[entry]})[0],200)
        invalid=dict(entry,version=1,row=dict(entry['row'],crew=[{'name':'Jo Crew','role':'Crew','crewRef':'123e4567-e89b-42d3-a456-426614174099'}]))
        self.assertEqual(self.call('POST','logbook',self.admin_cookie,{'account':'admin@test.invalid','entries':[invalid]})[0],400)
        self.share()
        shared=self.call('GET','logbook',self.viewer_cookie,query=f'?owner={self.admin}')[1]
        self.assertEqual(shared['entries'][0]['row']['crew'],[{'name':'Jo Crew','role':'Crew'}])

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
