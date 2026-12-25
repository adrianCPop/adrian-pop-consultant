"""Sailing Passport over HTTP with separate synthetic accounts."""
import json
import unittest
from pathlib import Path

from test_adventures import ADV, Base, key
import adventures  # noqa: F401  First: it registers the passport routes.
import passport

DAY = 1796461200000  # 2026-12-05 09:00 UTC
GPX = 'GPX 2026-12-05 09:00 UTC {} 0123456789abcdef'


class Sailed(Base):
    def setUp(self):
        super().setUp()
        with self.app.db() as c:
            for table in ('points', 'logbook'):
                c.execute(f'DELETE FROM {table}')
            self.sail(c, self.admin, 'Morning', DAY)
            self.sail(c, self.admin, 'Second', DAY + 86400000)
            self.sail(c, self.admin, 'Canary demo 1', DAY + 5 * 86400000, raw=True)
        self.save('admin', 'Morning')
        self.save('admin', 'Second')

    def sail(self, c, uid, name, start, minutes=120, raw=False, lat=28.0, source='simulation'):
        for i in range(minutes + 1):
            c.execute('INSERT INTO points VALUES(?,?,?,?,?,?,?,?,?,?)', (uid, name if raw else GPX.format(name), start + i * 60000, lat, -16 - i * .002, 6, 270, None, None, source))

    def save(self, who, name, adventure=ADV, **changes):
        status, data = self.post('logbook', who, entries=[{'key': key('simulation', GPX.format(name)), 'version': changes.pop('version', 0), 'row': {**self.row(adventure), 'confirmed': False, **changes}}])
        self.assertEqual(status, 200, data)

    def passport(self, who='admin'):
        status, data = self.get('passport', who)
        self.assertEqual(status, 200, data)
        return data

    def total(self, data, field='distance'):
        return round(sum(x[field] for x in data['legs']), 3)

    def claim(self, leg, who='member', version=0, aboard=True, log=True, journal=None, **changes):
        entry = {'role': 'Crew', 'days': 1, 'miles': 12.5, 'planned': 0, 'tidal': True, 'small': True, 'overnight': False, **changes}
        return self.post('passport-leg', who, leg=leg, version=version, aboard=aboard, log=entry if log else None, journal=journal)


class PassportTests(Sailed):
    def test_one_stray_position_adds_no_miles(self):
        track = json.loads((Path(__file__).resolve().parents[2] / 'tests/fixtures/deckfin-stray.json').read_text())
        low, high = track['miles']
        out = passport.measure(iter(map(tuple, track['points'])), len(track['points']))
        self.assertTrue(low < out['distance'] < high, out['distance'])
        self.assertAlmostEqual(sum(out['days'].values()), out['distance'])
        self.assertEqual(out['elapsed'], 7200000)
        self.assertFalse(any(lat for piece in out['line'] for lat, _ in piece))

    def test_miles_stored_under_an_earlier_rule_are_measured_again(self):
        before = self.total(self.passport())
        with self.app.db() as c:
            for row in c.execute('SELECT owner,key,data FROM leg_stats').fetchall():
                data = json.loads(row['data'])
                data.pop('rule')
                data['distance'] = 999
                c.execute('UPDATE leg_stats SET data=? WHERE owner=? AND key=?', (json.dumps(data), row['owner'], row['key']))
        self.assertEqual(self.total(self.passport()), before)

    def test_own_voyages_count_and_demos_do_not(self):
        data = self.passport()
        self.assertEqual([x['title'] for x in data['legs']], ['Morning', 'Second'])
        one = data['legs'][0]
        self.assertAlmostEqual(one['distance'], 120 * .002 * 60.0405 * .88295, delta=.03)
        self.assertEqual((one['elapsed'], one['nightMs'], one['peak'], one['log'], one['confirmed']), (7200000, 0, 6, None, 0))
        self.assertEqual(list(one['days']), ['2026-12-05'])
        self.assertNotIn('SECRET', json.dumps(data))

    def test_the_same_hours_count_once(self):
        before = self.total(self.passport())
        with self.app.db() as c:
            self.sail(c, self.admin, 'Copy', DAY)
            self.sail(c, self.admin, 'Half', DAY + 60 * 60000, lat=28.001)
        data = self.passport()
        legs = {x['title']: x for x in data['legs']}
        self.assertAlmostEqual(legs['Morning']['distance'] + legs['Copy']['distance'] + legs['Half']['distance'], before / 2 * 1.5, delta=.15)
        self.assertEqual(sorted(x['distance'] == 0 for x in (legs['Morning'], legs['Copy'])), [False, True])
        self.assertTrue(legs['Half']['overlap'])
        self.assertLess(self.total(data, 'elapsed'), 2 * 7200000 + 3600000 + 1)

    def test_shared_adventure_counts_once_for_each_person(self):
        self.grant()
        mine, theirs = self.passport(), self.passport('member')
        self.assertEqual(self.total(mine), self.total(theirs))
        with self.app.db() as c:
            self.sail(c, self.member, 'My own recording', DAY)
        again = self.passport('member')
        self.assertEqual(self.total(again), self.total(theirs))
        self.assertTrue(next(x for x in again['legs'] if x['title'] == 'Morning')['overlap'])
        text = json.dumps(theirs)
        for secret in ('SECRET', '@test.invalid', 'crewRef', '"key"', '"source"'):
            self.assertNotIn(secret, text)

    def test_guests_and_strangers_get_no_miles(self):
        self.grant(name='Mum', access='guest', who='viewer')
        self.assertEqual(self.passport('viewer')['legs'], [])
        self.assertEqual(self.passport('stranger')['legs'], [])
        self.assertEqual(self.get('passport')[0], 401)
        self.assertEqual(self.get('passport', 'stranger', owner=self.admin)[0], 400)

    def test_confirmed_experience_is_separate_from_gps(self):
        self.save('admin', 'Morning', version=1, confirmed=True, miles=11, role='Skipper')
        data = self.passport()
        self.assertEqual((self.total(data, 'confirmed'), data['legs'][0]['role']), (11, 'Skipper'))
        self.grant()
        leg = self.passport('member')['legs'][0]
        self.assertEqual((leg['log'], leg['confirmed'], leg['role']), (None, 0, 'Crew'), "The owner's confirmation is not the crew's")
        status, data = self.claim(leg['leg'])
        self.assertEqual((status, self.total(data, 'confirmed')), (200, 12.5))
        self.assertEqual(self.total(self.passport(), 'confirmed'), 11)
        self.assertEqual(self.claim(leg['leg'])[0], 409)
        with self.app.db() as c:
            self.sail(c, self.member, 'Copy', DAY)
        self.assertEqual(self.total(self.passport('member'), 'confirmed'), 12.5)

    def test_two_confirmed_copies_count_once(self):
        with self.app.db() as c:
            self.sail(c, self.admin, 'Copy', DAY)
        self.save('admin', 'Morning', version=1, confirmed=True, miles=11)
        self.save('admin', 'Copy', confirmed=True, miles=11)
        self.assertEqual(self.total(self.passport(), 'confirmed'), 11)

    def test_not_aboard(self):
        leg = self.passport()['legs'][0]['leg']
        status, data = self.claim(leg, 'admin', aboard=False, log=False)
        self.assertEqual((status, data['legs'][0]['distance'], data['legs'][0]['aboard']), (200, 0, False))
        self.assertEqual(self.claim(leg, 'admin', version=1)[0], 400, 'Own voyages are confirmed in the logbook')
        self.assertGreater(self.claim(leg, 'admin', version=1, log=False)[1]['legs'][0]['distance'], 0)

    def test_confirmed_entry_survives_lost_access_without_the_track(self):
        ref = self.grant()
        legs = self.passport('member')['legs']
        self.claim(legs[0]['leg'])
        self.post('adventure-revoke', 'admin', id=ADV, ref=ref)
        data = self.passport('member')
        self.assertEqual([(x['title'], x['kept'], x['line'], x['startAt'], x['confirmed'], x['adventure'], x['crew']) for x in data['legs']], [('Morning', True, [], None, 12.5, None, [])])
        self.assertEqual(self.claim(legs[1]['leg'])[0], 404)
        self.assertEqual(self.claim(legs[0]['leg'], version=1, log=False)[1]['legs'], [])

    def test_people_are_matched_across_adventures_and_never_include_me(self):
        self.grant()
        self.assertEqual([p['name'] for p in self.passport()['legs'][0]['crew']], ['Adi', 'Ana'])
        self.post('passport-name', 'admin', name='adi')
        data = self.passport()
        self.assertEqual([[p['name'] for p in x['crew']] for x in data['legs']], [['Ana'], ['Ana']])
        self.assertEqual(data['legs'][0]['crew'][0]['id'], data['legs'][1]['crew'][0]['id'])
        self.assertEqual([p['name'] for p in self.passport('member')['legs'][0]['crew']], ['Adi'])

    def test_a_goal_is_one_of_the_levels_and_belongs_to_one_person(self):
        self.assertIsNone(self.passport()['goal'])
        code, data = self.post('passport-goal', 'admin', goal='coastal-skipper', course=False)
        self.assertEqual((code, data['goal']), (200, {'level': 'coastal-skipper', 'course': False}))
        self.assertEqual(self.post('passport-goal', 'admin', goal='yachtmaster-coastal', course=True)[1]['goal'], {'level': 'yachtmaster-coastal', 'course': True})
        self.assertIsNone(self.passport('member')['goal'], 'The goal of one person says nothing about another')
        for bad in ({'goal': 'admiral', 'course': False}, {'goal': 'day-skipper', 'course': 1}, {'goal': 'day-skipper'}, {'goal': ['day-skipper'], 'course': False}, {'goal': 'day-skipper', 'course': False, 'uid': 1}):
            self.assertEqual(self.post('passport-goal', 'admin', **bad)[0], 400, bad)
        self.assertEqual(self.passport()['goal'], {'level': 'yachtmaster-coastal', 'course': True})

    def test_many_places_are_named_at_once_or_not_at_all(self):
        one = {'id': None, 'lat': 37.913, 'lon': 23.701, 'name': 'Alimos Marina', 'island': '', 'country': 'GR'}
        two = {**one, 'lat': 37.498, 'lon': 23.455, 'name': 'Poros', 'island': 'Poros'}
        status, data = self.post('places-save', 'admin', places=[one, two])
        self.assertEqual((status, sorted(p['name'] for p in data['places'])), (200, ['Alimos Marina', 'Poros']))
        self.assertEqual(self.passport('member')['places'], [])
        for bad in ([], [one, {**two, 'name': ''}], [one, {**two, 'country': 'gr'}], [{**one, 'id': data['places'][0]['id']}], [one] * 201, 'x', [one, 'x']):
            self.assertEqual(self.post('places-save', 'admin', places=bad)[0], 400, bad if not isinstance(bad, list) else len(bad))
        self.assertEqual(len(self.passport()['places']), 2, 'A list with one bad line saves nothing')
        self.assertEqual(self.post('places-save', None, places=[one])[0], 401)

    def test_one_position_holds_one_place(self):
        one = {'id': None, 'lat': 37.913, 'lon': 23.701, 'name': 'Alimos Marina', 'island': '', 'country': 'GR'}
        two = {**one, 'lat': 37.498, 'lon': 23.455, 'name': 'Poros'}
        self.post('place-save', 'admin', place=one)
        status, data = self.post('place-save', 'admin', place={**one, 'name': 'Kalamaki'})
        self.assertEqual((status, [p['name'] for p in data['places']]), (200, ['Kalamaki']), 'A second press names the same place, it does not add one')
        status, data = self.post('places-save', 'admin', places=[{**one, 'name': 'From the map'}, two, two, {**two, 'name': 'Again'}])
        self.assertEqual((status, sorted(p['name'] for p in data['places'])), (200, ['Kalamaki', 'Poros']), 'A name the person gave stays, and a line said twice is one place')
        self.assertEqual(self.post('place-save', 'member', place=one)[1]['places'][0]['name'], 'Alimos Marina', 'Another account has its own places')
        self.assertEqual(len(self.passport()['places']), 2)

    def test_the_limit_of_places_holds_for_a_list_too(self):
        row = lambda i: {'id': None, 'lat': i / 100, 'lon': 1.0, 'name': 'P%d' % i, 'island': '', 'country': ''}
        for start in range(0, 1999, 200):
            self.assertEqual(self.post('places-save', 'admin', places=[row(i) for i in range(start, min(start + 200, 1999))])[0], 200)
        self.assertEqual(self.post('places-save', 'admin', places=[row(3000), row(3001)])[0], 409)
        self.assertEqual(len(self.passport()['places']), 1999)
        self.assertEqual(self.post('places-save', 'admin', places=[row(3000), row(5), row(7)])[0], 200, 'Lines already there take no room')
        self.assertEqual(len(self.passport()['places']), 2000)

    def test_places_belong_to_one_person(self):
        place = {'id': None, 'lat': 28.0, 'lon': -16.0, 'name': 'San Miguel', 'island': 'Tenerife', 'country': 'ES'}
        status, data = self.post('place-save', 'admin', place=place)
        self.assertEqual(status, 200, data)
        saved = data['places'][0]
        self.assertEqual({**saved, 'id': None}, place)
        self.assertEqual(self.passport('member')['places'], [])
        self.assertEqual(self.post('place-save', 'member', place={**saved, 'name': 'x'})[0], 404)
        self.assertEqual(self.post('place-delete', 'member', id=saved['id'])[0], 404)
        for bad in ({'country': 'Spain'}, {'name': ' '}, {'lat': 99}, {'island': 'x' * 101}):
            self.assertEqual(self.post('place-save', 'admin', place={**place, **bad})[0], 400)
        self.assertEqual(self.post('place-delete', 'admin', id=saved['id'])[1]['places'], [])

    def test_a_kept_claim_loses_only_the_shared_minutes(self):
        ref = self.grant()
        leg = self.passport('member')['legs'][0]['leg']
        self.claim(leg, miles=12)
        with self.app.db() as c:
            self.sail(c, self.member, 'Next', DAY + 119 * 60000)
        self.save('member', 'Next', adventure=None, confirmed=True, miles=20)
        shared = next(x for x in self.passport('member')['legs'] if x['leg'] == leg)
        self.post('adventure-revoke', 'admin', id=ADV, ref=ref)
        kept = next(x for x in self.passport('member')['legs'] if x['leg'] == leg)
        self.assertAlmostEqual(kept['confirmed'], 11.9, delta=.01)
        self.assertEqual((kept['confirmed'], kept['counts']), (shared['confirmed'], True))

    def test_two_phones_make_one_voyage(self):
        with self.app.db() as c:
            self.sail(c, self.admin, 'Phone', DAY + 2 * 60000)
        self.save('admin', 'Morning', version=1, confirmed=True, miles=70, planned=65, overnight=True)
        self.save('admin', 'Phone', confirmed=True, miles=70, planned=65, overnight=True)
        legs = [x for x in self.passport()['legs'] if x['date'] != '2026-12-06' and x['title'] != 'Second']
        self.assertEqual(sorted(x['counts'] for x in legs), [False, True])
        self.assertLess(sum(x['confirmed'] for x in legs), 71.3)

    def test_sparse_fixes_keep_a_confirmed_voyage_once(self):
        with self.app.db() as c:
            for name in ('Sparse', 'Sparse copy'):
                for i in range(13):
                    c.execute('INSERT INTO points VALUES(?,?,?,?,?,?,?,?,?,?)', (self.admin, GPX.format(name), DAY + 9 * 86400000 + i * 600000, 28, -16 - i * .02, 6, 270, None, None, 'simulation'))
        self.save('admin', 'Sparse', confirmed=True, miles=41)
        self.save('admin', 'Sparse copy', confirmed=True, miles=41)
        self.assertEqual(self.total(self.passport(), 'confirmed'), 41)

    def test_a_long_pause_is_not_time_at_sea(self):
        with self.app.db() as c:
            for start in (20 * 86400000, 22 * 86400000):
                self.sail(c, self.admin, 'Pocket', DAY + start, raw=True, source='device:4')
            self.sail(c, self.admin, 'Between', DAY + 21 * 86400000)
        legs = {x['title']: x for x in self.passport()['legs']}
        self.assertEqual((legs['Pocket']['elapsed'], legs['Between']['elapsed'], legs['Between']['overlap']), (4 * 3600000, 2 * 3600000, None))

    def test_a_namesake_stays_and_i_do_not(self):
        ref = self.grant()
        with self.app.db() as c:
            self.sail(c, self.member, 'Mine', DAY + 30 * 86400000)
        self.save('member', 'Mine', adventure=None, crew=[{'name': 'Ana', 'role': 'Crew'}])
        crew = lambda: [p['name'] for p in next(x for x in self.passport('member')['legs'] if x['title'] == 'Mine')['crew']]
        self.assertEqual(crew(), ['Ana'], 'Another Ana on my own voyage')
        self.post('passport-name', 'member', name='Ana')
        self.assertEqual(crew(), [])
        self.post('adventure-revoke', 'admin', id=ADV, ref=ref)
        self.assertEqual(crew(), [])

    def test_stored_measurements_follow_new_points(self):
        first = self.passport()['legs'][0]['distance']
        self.assertEqual(self.passport()['legs'][0]['distance'], first)
        with self.app.db() as c:
            self.assertEqual(c.execute('SELECT count(*) FROM leg_stats').fetchone()[0], 2)
            c.execute('INSERT INTO points VALUES(?,?,?,?,?,?,?,?,?,?)', (self.admin, GPX.format('Morning'), DAY + 121 * 60000, 28, -16.242, 6, 270, None, None, 'simulation'))
        self.assertGreater(self.passport()['legs'][0]['distance'], first)

    def test_invalid_claims(self):
        self.grant()
        leg = self.passport('member')['legs'][0]['leg']
        for bad in ({'role': 'Admiral'}, {'days': -1}, {'days': 1.5}, {'miles': 1e9}, {'tidal': 1}, {'extra': 1}):
            self.assertEqual(self.claim(leg, **bad)[0], 400, bad)
        self.assertEqual(self.claim('a' * 24)[0], 404)
        self.assertEqual(self.claim(leg, 'stranger')[0], 404)


del Base
if __name__ == '__main__':
    del Sailed
    unittest.main()
