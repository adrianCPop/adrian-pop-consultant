"""Debrief markers, private notes, past experience and logbook pages over HTTP."""
import hashlib
import json
import struct
import unittest

from test_adventures import ADV, OTHER
from test_passport import DAY, Sailed
from test_photos import jpeg


class JournalTests(Sailed):
    def setUp(self):
        super().setUp()
        for f in self.app.journal.folder(self.app).iterdir():
            f.unlink()

    def legs(self, who='admin'):
        return (self.get('adventure', 'admin', id=ADV) if who == 'admin' else self.seen(who))[1]['legs']

    def mark(self, who='admin', adventure=ADV, **changes):
        item = {'id': None, 'version': 0, 'leg': self.legs()[0]['leg'], 'ts': DAY + 600000, 'title': 'Reef one', 'note': 'Early enough?', **changes}
        return self.post('marker-save', who, id=adventure, marker=item)

    def past(self, **changes):
        return {'start': '2019-07-06', 'end': '2019-07-13', 'boat': 'Wild Rose', 'boatModel': 'Bavaria 40', 'boatLength': 12.2, 'from': 'Split', 'to': 'Vis', 'role': 'Crew', 'days': 7, 'miles': 145, 'planned': 0, 'night': 4.5, 'tidal': False, 'small': True, 'overnight': False, 'notes': 'First week aboard', 'separate': False, 'page': None, **changes}

    def add(self, *rows, who='admin'):
        return self.post('experience-save', who, entries=[{'id': None, 'version': 0, 'row': r} for r in rows])

    def page(self, who='admin', seed='a', leg=None, account=None):
        meta = json.dumps({'account': account or who + '@test.invalid', 'digest': hashlib.sha256(seed.encode()).hexdigest(), 'leg': leg}).encode()
        thumb = jpeg(20, 15)
        return self.call('POST', 'page-upload', who, struct.pack('>I', len(meta)) + meta + struct.pack('>I', len(thumb)) + thumb + jpeg(), headers={'Content-Type': 'application/x-deckfin-photo'})

    def test_owner_marks_a_moment_and_the_crew_reads_it(self):
        status, data = self.mark()
        self.assertEqual(status, 200, data)
        marker = data['markers'][0]
        self.grant()
        self.grant(name='Mum', access='guest', who='viewer')
        for who in ('member', 'viewer'):
            self.assertEqual(self.seen(who)[1]['markers'], [marker])
            self.assertEqual(self.mark(who)[0], 404)
            self.assertEqual(self.post('marker-save', who, id=ADV, host=self.admin, marker={**marker, 'title': 'x'})[0], 400)
            self.assertEqual(self.post('marker-delete', who, id=ADV, marker=marker['id'])[0], 404)
        self.assertEqual(self.seen('stranger')[0], 404)
        self.assertEqual(self.mark(id=marker['id'], version=1, title='Second reef', ts=DAY + 660000)[1]['markers'][0]['ts'], DAY + 660000)
        self.assertEqual(self.mark(id=marker['id'], version=1)[0], 409)
        self.assertEqual(self.post('marker-delete', 'admin', id=ADV, marker=marker['id'])[1]['markers'], [])

    def test_markers_sit_on_a_recorded_moment_of_this_adventure(self):
        self.sail_private()
        for bad in ({'ts': DAY + 600001}, {'ts': DAY - 60000}):
            self.assertEqual(self.mark(**bad)[0], 409)
        for bad in ({'title': ' '}, {'title': 'x' * 101}, {'note': 'x' * 1001}, {'note': None}, {'ts': True}):
            self.assertEqual(self.mark(**bad)[0], 400, bad)
        self.assertEqual(self.mark(leg='a' * 24)[0], 404)
        self.assertEqual(self.mark(adventure=OTHER)[0], 404)
        self.mark()
        entry = next(e for e in self.get('logbook', 'admin')[1]['entries'] if 'Morning' in e['key'])
        entry['row']['sailingTrip'] = None
        self.post('logbook', 'admin', entries=[entry])
        self.assertEqual(self.get('adventure', 'admin', id=ADV)[1]['markers'], [], 'A removed leg takes its markers along')

    def sail_private(self):
        with self.app.db() as c:
            self.sail(c, self.admin, 'Private', DAY + 3 * 86400000)

    def test_private_notes_never_reach_the_skipper(self):
        self.grant()
        self.post('share', 'admin', id=self.viewer, enabled=True)
        leg = self.passport('member')['legs'][0]['leg']
        mine = {'night': 2.5, 'notes': 'HELMED BADLY'}
        status, data = self.claim(leg, journal=mine)
        self.assertEqual((status, data['legs'][0]['journal'], data['legs'][0]['nightMs']), (200, mine, 9000000))
        self.assertEqual(self.claim(leg, journal=mine)[0], 409, 'A second click adds nothing')
        self.assertEqual(len(self.passport('member')['legs']), 2)
        for who, path, query in (('admin', 'adventure', {'id': ADV}), ('admin', 'passport', {}), ('admin', 'logbook', {}), ('admin', 'admin', {}), ('viewer', 'logbook', {'owner': self.admin}), ('member', 'adventure', {'owner': self.admin, 'id': ADV})):
            self.assertNotIn('HELMED', json.dumps(self.get(path, who, **query)))
        own = self.passport()['legs'][0]['leg']
        self.claim(own, 'admin', log=False, journal={'night': None, 'notes': 'SKIPPER DOUBTS'})
        for who, path, query in (('viewer', 'logbook', {'owner': self.admin}), ('member', 'passport', {}), ('member', 'adventure', {'owner': self.admin, 'id': ADV})):
            self.assertNotIn('DOUBTS', json.dumps(self.get(path, who, **query)))
        for bad in ({'night': -1, 'notes': ''}, {'night': 1, 'notes': 'x' * 4001}, {'notes': ''}, {'night': True, 'notes': ''}):
            self.assertEqual(self.claim(leg, version=1, journal=bad)[0], 400)

    def test_passage_only(self):
        for changes in ({'passageOnly': 1}, {'passageOnly': True, 'planned': 0, 'miles': 0}):
            self.assertEqual(self.add(self.past(**changes))[0], 400)
        single = self.past(passageOnly=True, planned=67, overnight=True, separate=True)
        status, data = self.add(single)
        self.assertEqual(status, 200)
        l = next(x for x in data['legs'] if x['past'])
        self.assertEqual((l['confirmed'], l['counts'], l['nightMs'], l['log']['planned']), (0, False, 0, 67))
        self.assertEqual(self.add({**single, 'miles': 0, 'days': 0})[1]['skipped'], 1)
        self.assertEqual(self.post('experience-move', 'admin', id=l['leg'], adventure=ADV)[0], 409)

    def test_past_experience_counts_as_confirmed_not_gps(self):
        before = self.passport()
        status, data = self.add(self.past(), self.past(start='2021-05-01', end='2021-05-02', miles=30, days=2))
        self.assertEqual((status, data['skipped'], self.total(data, 'confirmed')), (200, 0, 175))
        self.assertEqual(self.total(data), self.total(before))
        self.assertEqual(self.add(self.past(boat=' wild rose '))[1]['skipped'], 1)
        item = next(x for x in data['legs'] if x['date'] == '2019-07-06')
        self.assertEqual((item['past'], item['title'], item['nightMs']), (True, 'Split – Vis', 16200000))
        edit = {'id': item['leg'], 'version': 1, 'row': self.past(miles=150)}
        self.assertEqual(self.post('experience-save', 'member', entries=[edit])[0], 404)
        self.assertEqual(self.total(self.post('experience-save', 'admin', entries=[edit])[1], 'confirmed'), 180)
        self.assertEqual(self.post('experience-save', 'admin', entries=[edit])[0], 409)
        self.assertEqual(self.passport('member')['legs'], [])
        self.assertEqual(self.post('experience-delete', 'member', id=item['leg'])[0], 404)
        self.assertEqual(self.total(self.post('experience-delete', 'admin', id=item['leg'])[1], 'confirmed'), 30)

    def test_past_entry_on_recorded_days_waits_for_a_decision(self):
        same = self.past(start='2026-12-04', end='2026-12-06', miles=40)
        data = self.add(same)[1]
        item = next(x for x in data['legs'] if x['past'])
        self.assertEqual((item['sameDays'], item['counts'], item['confirmed'], item['nightMs']), (True, False, 0, 0))
        data = self.post('experience-save', 'admin', entries=[{'id': item['leg'], 'version': 1, 'row': {**same, 'separate': True}}])[1]
        self.assertEqual(self.total(data, 'confirmed'), 40)

    def test_a_bad_row_imports_nothing(self):
        for bad in ({'start': '06/07/2019'}, {'end': '2019-07-01'}, {'role': 'Captain'}, {'days': 1.5}, {'miles': -1}, {'notes': 'x' * 1501}, {'page': ADV}, {'start': '2019-02-30'}):
            self.assertEqual(self.add(self.past(), self.past(**bad))[0], 400, bad)
        self.assertEqual([x for x in self.passport()['legs'] if x['past']], [])

    def test_reimport_after_a_correction_adds_nothing(self):
        item = next(x for x in self.add(self.past())[1]['legs'] if x['past'])
        self.post('experience-save', 'admin', entries=[{'id': item['leg'], 'version': 1, 'row': self.past(miles=154)}])
        status, data = self.add(self.past())
        self.assertEqual((data['skipped'], self.total(data, 'confirmed')), (1, 154))

    def test_notes_without_a_log_stay_readable_after_access_ends(self):
        ref = self.grant()
        leg = self.passport('member')['legs'][0]['leg']
        self.claim(leg, log=False, journal={'night': None, 'notes': 'MINE'})
        self.post('adventure-revoke', 'admin', id=ADV, ref=ref)
        data = self.passport('member')
        self.assertEqual([(x['journal']['notes'], x['kept'], x['counts']) for x in data['legs']], [('MINE', True, False)])
        self.assertEqual((self.total(data), self.total(data, 'confirmed')), (0, 0))

    def typed(self, **changes):
        return {'date': '2026-12-05', 'end': '2026-12-05', 'from': 'Masca', 'to': 'Las Galletas', 'miles': 25, 'hours': None, 'night': None, 'note': 'Phone off', **changes}

    def leg(self, who='admin', ident=None, version=0, adventure=ADV, **changes):
        return self.post('manual-save', who, id=adventure, leg={'id': ident, 'version': version, 'row': self.typed(**changes)})

    def test_a_leg_without_gps_joins_the_adventure(self):
        status, data = self.leg()
        self.assertEqual(status, 200, data)
        leg = data['manual'][0]
        self.assertEqual((leg['from'], leg['miles'], leg['hours'], len(data['legs'])), ('Masca', 25, None, 2))
        self.grant()
        self.grant(name='Mum', access='guest', who='viewer')
        self.assertEqual(self.seen()[1]['manual'], [leg])
        self.assertEqual(self.seen('stranger')[0], 404)
        for who in ('member', 'viewer', 'stranger'):
            self.assertEqual(self.leg(who)[0], 404)
            self.assertEqual(self.post('manual-remove', who, id=ADV, leg=leg['id'], recorded=None)[0], 404)
        gps = self.total(self.passport('member'))
        mine = next(x for x in self.passport('member')['legs'] if x['manual'])
        self.assertEqual((mine['leg'], mine['title'], mine['confirmed'], mine['distance'], mine['line'], mine['startAt']), (leg['id'], 'Masca – Las Galletas', 0, 0, [], None))
        data = self.claim(leg['id'], miles=25, journal={'night': 1, 'notes': 'PRIVATE'})[1]
        self.assertEqual((self.total(data), self.total(data, 'confirmed')), (gps, 25))
        self.assertEqual(self.total(self.passport(), 'confirmed'), 0, 'Nobody confirms for someone else')
        status, data = self.claim(leg['id'], 'admin', miles=25)
        self.assertEqual((status, self.total(data, 'confirmed')), (200, 25), 'It counts next to a recorded leg of the same day')
        self.assertEqual(next(x for x in self.passport('viewer')['legs'] + [None]), None)
        self.assertEqual(self.leg(ident=leg['id'], version=1, miles=26)[1]['manual'][0]['miles'], 26)
        self.assertEqual(self.leg(ident=leg['id'], version=1)[0], 409)

    def test_a_recording_found_later_takes_the_place(self):
        leg = self.leg()[1]['manual'][0]['id']
        self.grant()
        self.claim(leg, miles=25, journal={'night': None, 'notes': 'PRIVATE'})
        self.claim(leg, 'admin', miles=25, journal={'night': None, 'notes': 'SKIPPER'})
        recorded = next(x['leg'] for x in self.legs() if 'Second' in x['trip'])
        self.assertEqual(self.post('manual-remove', 'admin', id=ADV, leg=leg, recorded='a' * 24)[0], 404)
        self.assertEqual(self.post('manual-remove', 'admin', id=ADV, leg=leg, recorded=recorded)[1]['manual'], [])
        mine = {x['leg']: x for x in self.passport('member')['legs']}
        self.assertEqual((len(mine), mine[recorded]['journal']['notes'], mine[recorded]['confirmed']), (2, 'PRIVATE', 25))
        own = {x['leg']: x for x in self.passport()['legs']}
        self.assertEqual((len(own), own[recorded]['journal']['notes'], own[recorded]['confirmed']), (2, 'SKIPPER', 0))

    def test_a_past_entry_moves_into_an_adventure(self):
        item = next(x for x in self.add(self.past(start='2026-12-06', end='2026-12-06', miles=25, night=0, notes='MINE', **{'from': 'Masca', 'to': 'Las Galletas'}))[1]['legs'] if x['past'])
        self.assertFalse(item['counts'])
        self.assertEqual(self.post('experience-move', 'member', id=item['leg'], adventure=ADV)[0], 404)
        status, data = self.post('experience-move', 'admin', id=item['leg'], adventure=ADV)
        self.assertEqual((status, self.total(data, 'confirmed')), (200, 25))
        self.assertEqual([(x['title'], x['journal']['notes']) for x in data['legs'] if x['manual']], [('Masca – Las Galletas', 'MINE')])
        self.assertEqual([x for x in data['legs'] if x['past']], [])
        self.grant()
        self.assertNotIn('MINE', json.dumps([self.seen()[1], self.passport('member')]))

    def test_a_moved_voyage_survives_its_leg(self):
        row = self.past(start='2026-12-11', end='2026-12-11', miles=25, night=0, notes='MINE', **{'from': 'Masca', 'to': 'Las Galletas'})
        other = self.past(start='2026-12-11', end='2026-12-11', miles=10, days=1, **{'from': 'A', 'to': 'B'})
        data = self.add(row, other)[1]
        self.assertEqual(self.total(data, 'confirmed'), 35)
        item = next(x for x in data['legs'] if x['title'] == 'Masca – Las Galletas')
        data = self.post('experience-move', 'admin', id=item['leg'], adventure=ADV)[1]
        self.assertEqual(self.total(data, 'confirmed'), 35, 'Another sail of that day still counts')
        self.assertEqual(self.add(row)[1]['skipped'], 1, 'The same file again')
        twin = self.add({**row, 'days': 6})[1]
        self.assertEqual(self.total(twin, 'confirmed'), 35, 'A lookalike waits for a decision')
        log = self.get('logbook', 'admin')[1]['entries']
        for e in log:
            e['row']['sailingTrip'] = None
        self.assertEqual(self.post('logbook', 'admin', entries=log)[0], 409)
        leg = next(x['leg'] for x in twin['legs'] if x['manual'])
        self.assertEqual(self.post('manual-remove', 'admin', id=ADV, leg=leg, recorded=None)[0], 200)
        kept = next(x for x in self.passport()['legs'] if x['kept'])
        self.assertEqual((kept['confirmed'], kept['journal']['notes'], kept['title']), (25, 'MINE', 'Masca – Las Galletas'))
        self.assertEqual(self.post('logbook', 'admin', entries=log)[0], 200)

    def test_replacing_merges_with_an_entry_on_the_recording(self):
        leg = self.leg()[1]['manual'][0]['id']
        ref = self.grant()
        recorded = next(x['leg'] for x in self.legs() if 'Second' in x['trip'])
        for target, text in ((recorded, 'ON TRACK'), (leg, 'ON PAPER')):
            self.claim(target, miles=25, journal={'night': None, 'notes': text})
        self.claim(recorded, 'admin', log=False, journal={'night': None, 'notes': 'OWN TRACK'})
        self.claim(leg, 'admin', miles=25, journal={'night': 2, 'notes': 'OWN PAPER'})
        page = self.page('member', leg=leg)[1]['id']
        self.post('manual-remove', 'admin', id=ADV, leg=leg, recorded=recorded)
        entry = next(e for e in self.get('logbook', 'admin')[1]['entries'] if 'Second' in e['key'])
        entry['row'].update(confirmed=True, miles=25)
        self.assertEqual(self.post('logbook', 'admin', entries=[entry])[0], 200)
        for who, notes in (('member', 'ON TRACK\n\nON PAPER'), ('admin', 'OWN TRACK\n\nOWN PAPER')):
            data = self.passport(who)
            self.assertEqual((self.total(data, 'confirmed'), len(data['legs'])), (25, 2))
            self.assertEqual(next(x for x in data['legs'] if x['leg'] == recorded)['journal']['notes'], notes)
        self.assertEqual([(x['id'], x['leg']) for x in self.passport('member')['pages']], [(page, recorded)])
        self.post('adventure-revoke', 'admin', id=ADV, ref=ref)
        self.assertEqual(self.total(self.passport('member'), 'confirmed'), 25)

    def test_people_and_roles_on_past_voyages(self):
        people = [{'name': 'John Smith', 'role': 'Instructor'}, {'name': ' Ana ', 'role': 'Skipper'}, {'name': 'ana', 'role': 'Crew'}, {'name': 'Adi', 'role': 'Crew'}]
        self.post('passport-name', 'admin', name='Adi')
        data = self.add(self.past(crew=people))[1]
        item = next(x for x in data['legs'] if x['past'])
        self.assertEqual([(p['name'], p['role']) for p in item['crew']], [('John Smith', 'Instructor'), ('Ana', 'Skipper')])
        on_gps = next(p['id'] for x in data['legs'] if not x['past'] for p in x['crew'] if p['name'] == 'Ana')
        self.assertEqual(item['crew'][1]['id'], on_gps, 'One person across paper and GPS')
        for who, path, query in (('member', 'passport', {}), ('viewer', 'passport', {})):
            self.assertNotIn('John Smith', json.dumps(self.get(path, who, **query)))
        for bad in ([{'name': 'x', 'role': 'Captain'}], [{'name': ' ', 'role': 'Crew'}], [{'name': 'x'}], 'x', [{'name': 'x', 'role': 'Crew', 'a': 1}], [{'name': str(n), 'role': 'Crew'} for n in range(31)]):
            self.assertEqual(self.add(self.past(miles=1, crew=bad))[0], 400, bad)
        old_page = {'id': item['leg'], 'version': 1, 'row': self.past(miles=150)}
        self.assertEqual(self.post('experience-save', 'admin', entries=[old_page])[0], 409, 'A stale page must not erase people')
        self.assertEqual(self.post('experience-save', 'admin', entries=[{**old_page, 'row': self.past(crew=[])}])[0], 200)

    def test_importing_again_with_names_fills_them_in_once(self):
        self.add(self.past())
        people = [{'name': 'John', 'role': 'Skipper'}]
        self.assertEqual(self.add(self.past(crew=people, notes='TYPED AGAIN'))[1]['skipped'], 1, 'Only a CSV import fills in')
        data = self.post('experience-save', 'admin', entries=[{'id': None, 'version': 0, 'row': self.past(crew=people)}], fill=True)[1]
        self.assertEqual((data['skipped'], data['updated']), (0, 1))
        item = next(x for x in data['legs'] if x['past'])
        self.assertEqual((item['version'], item['row']['notes'], len(item['crew'])), (2, 'First week aboard', 1))
        data = self.post('experience-save', 'admin', entries=[{'id': None, 'version': 0, 'row': self.past(crew=[{'name': 'Other', 'role': 'Skipper'}])}], fill=True)[1]
        self.assertEqual((data['skipped'], data['updated'], [p['name'] for x in data['legs'] if x['past'] for p in x['crew']]), (1, 0, ['John']))

    def test_an_entry_can_be_marked_as_part_of_a_recorded_trip(self):
        row = self.past(start='2026-12-04', end='2026-12-06', miles=40, included=True)
        item = next(x for x in self.add(row)[1]['legs'] if x['past'])
        self.assertEqual((item['row']['included'], item['counts'], item['confirmed']), (True, False, 0))
        self.assertEqual(self.post('experience-move', 'admin', id=item['leg'], adventure=ADV)[0], 409)
        data = self.post('experience-save', 'admin', entries=[{'id': item['leg'], 'version': 1, 'row': {**row, 'separate': True}}])[1]
        item = next(x for x in data['legs'] if x['past'])
        self.assertEqual((item['row'].get('included'), item['confirmed']), (None, 40))

    def test_a_logged_trip_keeps_its_figures_and_its_recordings_only_draw_the_route(self):
        first = self.passport()
        gps, routes = self.total(first), {x['title']: (x['line'], x['startAt'], x['endAt']) for x in first['legs']}
        self.assertGreater(gps, 0)
        self.assertTrue(routes['Morning'][0] and routes['Morning'][1])
        with self.app.db() as c:
            self.sail(c, self.admin, 'Later', DAY + 20 * 86400000)
        apart = round(self.total(self.passport()) - gps, 3)
        self.assertGreater(apart, 0)
        row = self.past(start='2026-12-04', end='2026-12-06', miles=40, night=3, leads=True)
        data = self.add(row)[1]
        item = next(x for x in data['legs'] if x['past'])
        self.assertEqual((item['row']['leads'], item['counts'], item['confirmed'], item['sameDays'], item['nightMs']), (True, True, 40, False, 3 * 3600000))
        inside = [x for x in data['legs'] if x.get('covered')]
        self.assertEqual([x['title'] for x in inside], ['Morning', 'Second'])
        for x in inside:
            self.assertEqual((x['covered'], x['counts'], x['distance'], x['confirmed'], x['elapsed'], x['nightMs'], x['days']), (item['leg'], False, 0, 0, 0, 0, {}), x['title'])
            self.assertGreater(x['gps'], 0, 'What the watch measured is still shown')
            self.assertEqual((x['line'], x['startAt'], x['endAt']), routes[x['title']], 'The route is still drawn')
        self.assertEqual(self.total(data), apart, 'A recording outside those days counts as before')
        self.assertEqual(self.total(data, 'confirmed'), 40)
        # Confirming a leg inside changes nothing: the logged line speaks for those days.
        self.save('admin', 'Morning', version=1, confirmed=True, miles=11, days=1)
        again = self.passport()
        self.assertEqual((self.total(again), self.total(again, 'confirmed')), (apart, 40))
        # The other answers to the same question are switched off by this one.
        edit = lambda version, **changes: self.post('experience-save', 'admin', entries=[{'id': item['leg'], 'version': version, 'row': {**row, **changes}}])
        status, data = edit(1, separate=True, included=True)
        kept = next(x for x in data['legs'] if x['past'])['row']
        self.assertEqual((status, kept['leads'], kept['separate'], kept.get('included')), (200, True, False, None))
        self.assertEqual(edit(2, passageOnly=True)[0], 400, 'A passage is a detail of a trip, it has no days of its own')
        self.assertEqual(edit(2, leads='yes')[0], 400)
        # A page from before this release does not know the mark and must not drop it.
        old = {k: v for k, v in row.items() if k != 'leads'}
        self.assertEqual(self.post('experience-save', 'admin', entries=[{'id': item['leg'], 'version': 2, 'row': old}])[0], 409)
        # Taking the mark off puts the question back.
        data = edit(2, leads=False)[1]
        item = next(x for x in data['legs'] if x['past'])
        self.assertEqual((item['row'].get('leads'), item['counts'], item['sameDays']), (None, False, True))
        self.assertEqual([x for x in data['legs'] if x.get('covered')], [])
        self.assertEqual(self.total(data), round(gps + apart, 3))

    def test_a_leg_belongs_to_the_logged_trip_that_holds_most_of_its_hours(self):
        midnight = DAY + 15 * 3600000  # 6 December 00:00 UTC. 'Morning' is on the 5th, 'Second' on the 6th.
        with self.app.db() as c:
            self.sail(c, self.admin, 'Late arrival', midnight - 30 * 60000)  # 23:30 to 01:30: most of it on the 6th
            self.sail(c, self.admin, 'Long way out', midnight + 47 * 3600000, minutes=600)  # The last hour of the 7th, then nine hours of the 8th
        alone = {x['title']: x for x in self.passport()['legs']}
        data = self.add(self.past(start='2026-12-06', end='2026-12-07', miles=30, leads=True))[1]
        legs = {x['title']: x for x in data['legs']}
        self.assertEqual(sorted(k for k, x in legs.items() if x.get('covered')), ['Late arrival', 'Second'])
        self.assertEqual((legs['Late arrival']['distance'], legs['Late arrival']['counts']), (0, False), 'The logged trip speaks for the whole leg')
        self.assertFalse(legs['Morning'].get('covered'), 'It ended before the logged days')
        # A leg that only starts inside keeps what it sailed outside those days.
        out = legs['Long way out']
        self.assertEqual((out.get('covered'), out['counts'], out['overlap']), (None, True, None))
        self.assertAlmostEqual(out['distance'] / alone['Long way out']['distance'], .9, delta=.02)
        self.assertEqual(list(out['days']), ['2026-12-08'])
        self.assertEqual(self.total(data, 'confirmed'), 30)

    def test_other_lines_on_the_days_of_a_leading_trip_still_wait(self):
        # One line was answered "same trip" and one was never answered. Neither may start to count when the
        # recordings of those days stop counting.
        answered = self.past(start='2026-12-05', end='2026-12-05', miles=30, days=1, included=True, **{'from': 'A', 'to': 'B'})
        open_ = self.past(start='2026-12-06', end='2026-12-06', miles=20, days=1, **{'from': 'C', 'to': 'D'})
        before = self.add(answered, open_)[1]
        self.assertEqual(self.total(before, 'confirmed'), 0)
        data = self.add(self.past(start='2026-12-04', end='2026-12-07', miles=270, leads=True))[1]
        lines = {x['title']: x for x in data['legs'] if x['past']}
        self.assertEqual(self.total(data, 'confirmed'), 270)
        self.assertEqual((lines['A – B']['counts'], lines['C – D']['counts'], lines['C – D']['sameDays']), (False, False, True))

    def test_a_typed_leg_is_covered_only_when_it_is_the_same_passage(self):
        row = self.past(start='2026-12-11', end='2026-12-11', miles=25, night=0, **{'from': 'Masca', 'to': 'Las Galletas'})
        item = next(x for x in self.add(row)[1]['legs'] if x['past'])
        self.post('experience-move', 'admin', id=item['leg'], adventure=ADV)
        # Another sail of that day, logged as a trip that keeps its figures: both count, as they did before.
        other = self.add(self.past(start='2026-12-11', end='2026-12-11', miles=145, days=1, leads=True))[1]
        self.assertEqual(self.total(other, 'confirmed'), 170)
        self.assertEqual([x for x in other['legs'] if x.get('covered')], [])
        # The same passage logged again as a trip that keeps its figures: the typed leg is its detail.
        twin = self.add({**row, 'days': 1, 'miles': 26, 'leads': True})[1]
        typed = next(x for x in twin['legs'] if x['manual'])
        entry = next(x for x in twin['legs'] if x['past'] and x['row']['miles'] == 26)
        self.assertEqual((typed['covered'], typed['confirmed'], typed['counts']), (entry['leg'], 0, False))
        self.assertEqual(self.total(twin, 'confirmed'), 171)

    def test_a_trip_longer_than_three_months_cannot_speak_for_its_recordings(self):
        self.assertEqual(self.add(self.past(start='2026-12-04', end='2036-12-06', leads=True))[0], 400)
        self.assertEqual(self.add(self.past(start='2026-12-04', end='2027-03-05', leads=True))[0], 200)
        self.assertEqual(self.add(self.past(start='2026-12-04', end='2027-03-07', leads=True, miles=7))[0], 400)

    def test_a_leading_trip_covers_only_its_own_account(self):
        # The member sailed the same legs and confirmed one. The owner's logged trip changes nothing for them.
        self.grant()
        mine = {x['title']: x for x in self.passport('member')['legs']}
        self.assertEqual(self.claim(mine['Morning']['leg'])[0], 200)
        before = self.passport('member')
        self.assertGreater(self.total(before), 0)
        self.add(self.past(start='2026-12-04', end='2026-12-06', miles=40, leads=True))
        self.assertTrue(any(x.get('covered') for x in self.passport()['legs']))
        after = self.passport('member')
        self.assertEqual([x.get('covered') for x in after['legs']], [None] * len(after['legs']))
        self.assertEqual((self.total(after), self.total(after, 'confirmed')), (self.total(before), self.total(before, 'confirmed')))
        # And the member's own logged trip covers the legs they crewed on, in their passport alone.
        theirs = self.add(self.past(start='2026-12-05', end='2026-12-05', miles=9, days=1, leads=True), who='member')[1]
        self.assertEqual(sorted(x['title'] for x in theirs['legs'] if x.get('covered')), ['Morning'])
        self.assertEqual(self.total(theirs, 'confirmed'), 9)

    def test_entries_without_new_fields_stay_as_the_previous_release_wrote_them(self):
        item = next(x for x in self.add(self.past())[1]['legs'] if x['past'])
        self.assertEqual(set(item['row']) - journal_fields(), set())

    def test_people_move_with_a_voyage(self):
        item = next(x for x in self.add(self.past(crew=[{'name': 'John', 'role': 'Instructor'}]))[1]['legs'] if x['past'])
        data = self.post('experience-move', 'admin', id=item['leg'], adventure=ADV)[1]
        self.assertIn('Aboard: John (Instructor)', next(x for x in data['legs'] if x['manual'])['journal']['notes'])

    def test_invalid_typed_legs(self):
        for bad in ({'miles': None}, {'miles': -1}, {'date': '2026-02-30'}, {'end': '2026-12-01'}, {'from': ' '}, {'hours': 'x'}, {'note': 'x' * 1001}, {'extra': 1}):
            self.assertEqual(self.leg(**bad)[0], 400, bad)

    def test_logbook_pages_are_for_their_owner_only(self):
        self.grant()
        self.post('share', 'admin', id=self.viewer, enabled=True)
        page = self.page()[1]['id']
        self.assertEqual(self.page()[0], 409)
        self.assertEqual(self.page('member', account='admin@test.invalid')[0], 403)
        for who, code in (('admin', 200), ('member', 404), ('viewer', 404), (None, 401)):
            self.assertEqual(self.call('GET', 'log-photo', who, raw=True, id=page, size='full')[0], code, who)
        self.assertEqual(self.get('photo', 'admin', id=page, size='full')[0], 404)
        data = self.add(self.past(page=page))[1]
        self.assertEqual([x['id'] for x in data['pages']], [page])
        self.assertEqual(self.add(self.past(miles=1, page=page), who='member')[0], 400)
        self.assertEqual(self.post('page-delete', 'member', id=page)[0], 404)
        data = self.post('page-delete', 'admin', id=page)[1]
        self.assertEqual((data['pages'], next(x for x in data['legs'] if x['past'])['row']['page']), ([], None))
        self.assertEqual(list(self.app.journal.folder(self.app).iterdir()), [])
        leg = self.passport('member')['legs'][0]['leg']
        self.assertEqual(self.page('member', leg=leg)[0], 200)
        self.assertEqual(self.page('stranger', leg=leg)[0], 404)


def journal_fields():
    import journal
    return journal.FIELDS


del Sailed
if __name__ == '__main__':
    unittest.main()
