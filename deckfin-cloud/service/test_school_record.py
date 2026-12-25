"""School trips, stage 3: miles confirmed by an instructor.

A confirmation is the school's word about one person on one trip. It stays
with the person when they leave. It writes nothing into anyone's logbook: the
person adds it themselves. It is not an RYA certificate. Checked over HTTP
with separate synthetic accounts.
"""
import json
import unittest

from test_school import GONE, LATER, PLAN
from test_school_places import BOATS, PlacesBase
import adventures  # noqa: F401

MILES = {'miles': 126.5, 'days': 6, 'night': 4, 'role': 'Crew', 'tidal': True}
PAST = {'start': '2026-08-03', 'end': '2026-08-09', 'boat': 'Pelican', 'boatModel': '', 'boatLength': 0, 'from': 'Athens', 'to': 'Hydra', 'role': 'Crew', 'days': 6, 'miles': 126.5,
        'planned': 0, 'night': 4, 'tidal': True, 'small': True, 'overnight': False, 'separate': False, 'notes': '', 'page': None}


class RecordBase(PlacesBase):
    def leave_port(self, version=1):
        self.plan('teacher', start=GONE, end=LATER, version=version)

    def sailed(self, **offer):
        """A school trip that has left, with Sam Student aboard the first boat."""
        school = self.ready(**offer)
        self.assertEqual(self.ask(school)[0], 200)
        self.assertEqual(self.place(school, 'Sam Student')[0], 200)
        self.leave_port()
        return school

    def confirm(self, school, name, who='teacher', ident=PLAN, **changes):
        return self.post('school-miles', who, school=school, host=self.teacher, id=ident, member=self.person_of(school, name)['id'], **{**MILES, **changes})

    def clear(self, school, name, who='teacher'):
        return self.post('school-miles-clear', who, school=school, host=self.teacher, id=PLAN, member=self.person_of(school, name)['id'])

    def passport(self, who):
        status, data = self.get('passport', who)
        self.assertEqual(status, 200, data)
        return data

    def typed(self, who, ident=None, version=0, **changes):
        return self.post('experience-save', who, entries=[{'id': ident, 'version': version, 'row': {**PAST, **changes}}])


class RecordTests(RecordBase):
    def test_miles_are_confirmed_after_the_trip_has_left_by_who_runs_it(self):
        school = self.ready()
        self.ask(school)
        self.place(school, 'Sam Student')
        self.assertFalse(self.trip(school)['left'])
        self.assertEqual(self.confirm(school, 'Sam Student'), (409, {'error': 'Miles are confirmed once the trip has left'}))
        self.leave_port()
        self.assertTrue(self.trip(school)['left'])
        before = self.signups(school)['Sam Student']
        self.assertEqual((before['can'], before['confirmed'], before['miles']), (True, False, None))
        status, data = self.confirm(school, 'Sam Student')
        self.assertEqual(status, 200, data)
        self.assertIn('schools', data)
        seen = self.signups(school)['Sam Student']
        self.assertEqual((seen['can'], seen['confirmed']), (True, True))
        self.assertEqual({k: seen['miles'][k] for k in ('miles', 'days', 'night', 'role', 'tidal', 'by')}, {**MILES, 'by': 'Maria Coach'})
        self.assertIsInstance(seen['miles']['at'], int)
        # The person reads their own confirmation on the card of the trip.
        mine = self.trip(school, 'student')['offer']['mine']['confirmed']
        self.assertEqual({k: mine[k] for k in ('miles', 'days', 'night', 'role', 'tidal', 'by')}, {**MILES, 'by': 'Maria Coach'})
        # An admin corrects it: the last word and its name stand.
        self.assertEqual(self.confirm(school, 'Sam Student', 'admin', miles=130)[0], 200)
        again = self.signups(school)['Sam Student']['miles']
        self.assertEqual((again['miles'], again['by']), (130, 'Adrian'))
        with self.app.db() as c:
            self.assertEqual(c.execute('SELECT count(*) FROM school_miles').fetchone()[0], 1, 'One confirmation for one person on one trip')
        # Taken back: nothing is left of it.
        self.assertEqual(self.clear(school, 'Sam Student')[0], 200)
        self.assertEqual((self.signups(school)['Sam Student']['confirmed'], self.trip(school, 'student')['offer']['mine']['confirmed']), (False, None))
        self.assertEqual(self.clear(school, 'Sam Student')[0], 200, 'Clearing twice is no error')

    def test_who_may_confirm_and_for_whom(self):
        school = self.sailed()
        self.ask(school, 'second')
        self.assertEqual(self.place(school, 'Ana Second', 'waiting')[0], 200)
        refused = (403, {'error': 'Only an admin of the school, the owner of the trip or the instructor of that boat can confirm miles'})
        self.assertEqual(self.confirm(school, 'Sam Student', 'student'), refused, 'Nobody confirms as a student, their own miles least of all')
        self.assertEqual(self.confirm(school, 'Sam Student', 'second'), refused)
        self.assertEqual(self.post('school-miles', 'outsider', school=school, host=self.teacher, id=PLAN, member='x', **MILES), (404, {'error': 'School not found'}))
        self.assertEqual(self.post('school-miles-clear', 'second', school=school, host=self.teacher, id=PLAN, member=self.person_of(school, 'Sam Student')['id']), refused)
        nobody = (409, {'error': 'Only someone with a place on this trip gets miles confirmed'})
        self.assertEqual(self.confirm(school, 'Ana Second'), nobody, 'The waiting list did not sail')
        self.assertEqual(self.confirm(school, 'Dan Third'), nobody)
        self.assertEqual(self.confirm(school, 'Maria Coach', 'admin'), nobody, 'The owner of the trip is not on its list')
        self.assertEqual(self.post('school-miles', 'teacher', school=school, host=self.teacher, id=PLAN, member='nobody', **MILES), (404, {'error': 'Person not found'}))
        self.assertEqual(self.post('school-miles', 'teacher', school=school, host=self.teacher, id='923e4567-e89b-42d3-a456-426614174000', member=self.person_of(school, 'Sam Student')['id'], **MILES), (404, {'error': 'Trip not found'}))
        # Nobody signs their own miles, whatever their role.
        self.assertEqual(self.place(school, 'Adrian')[0], 200)
        self.assertEqual(self.confirm(school, 'Adrian', 'admin'), (409, {'error': 'Someone else confirms your own miles'}))
        self.assertEqual(self.signups(school)['Adrian']['can'], False)
        self.assertEqual(self.confirm(school, 'Adrian', 'teacher')[0], 200)
        with self.app.db() as c:
            self.assertEqual(c.execute('SELECT count(*) FROM school_miles').fetchone()[0], 1)

    def test_what_is_confirmed_is_checked(self):
        school = self.sailed()
        sam = self.person_of(school, 'Sam Student')['id']
        base = {'school': school, 'host': self.teacher, 'id': PLAN, 'member': sam, **MILES}
        for bad in ({'miles': 0}, {'miles': -1}, {'miles': '12'}, {'miles': True}, {'miles': 50001}, {'miles': float('1e999')}, {'days': -1}, {'days': 367}, {'days': 1.5}, {'days': True},
                    {'night': -1}, {'night': 8785}, {'night': None}, {'role': 'Captain'}, {'role': 7}, {'tidal': 1}, {'member': 7}, {'extra': 1}):
            self.assertEqual(self.post('school-miles', 'teacher', **{**base, **bad})[0], 400, bad)
        for missing in MILES:
            self.assertEqual(self.post('school-miles', 'teacher', **{k: v for k, v in base.items() if k != missing})[0], 400, missing)
        self.assertEqual(self.post('school-miles-clear', 'teacher', **base)[0], 400)
        self.assertEqual(self.post('school-miles', None, **base)[0], 401)
        with self.app.db() as c:
            self.assertEqual(c.execute('SELECT count(*) FROM school_miles').fetchone()[0], 0)
        self.assertEqual(self.confirm(school, 'Sam Student', miles=0.5, days=0, night=0, role='Watch leader', tidal=False)[0], 200)

    def test_the_instructor_of_a_boat_confirms_for_that_boat_only(self):
        school = self.staffed()
        self.add(school, 'second', 'Ana Lead', ['instructor'])
        self.add(school, 'third', 'Dan Third', ['student'])
        self.plan('teacher')
        self.give(school)
        lead = self.person_of(school, 'Ana Lead')['id']
        self.offer(school, boats=[{**BOATS[0], 'berths': 3}, {**BOATS[1], 'lead': lead}])
        self.assertEqual(self.place(school, 'Sam Student', boat=1)[0], 200)
        self.assertEqual(self.place(school, 'Dan Third', boat=0)[0], 200)
        self.assertEqual(self.paid(school, 'Sam Student', True, False)[0], 200)
        self.leave_port()
        seen = self.signups(school, 'second')
        self.assertEqual((seen['Sam Student']['can'], seen['Dan Third']['can']), (True, False))
        self.assertNotIn('deposit', seen['Sam Student'], 'Leading a boat opens no payments')
        self.assertEqual(self.confirm(school, 'Sam Student', 'second')[0], 200)
        self.assertEqual(self.confirm(school, 'Dan Third', 'second')[0], 403)
        self.assertEqual(self.confirm(school, 'Dan Third', 'teacher', miles=90)[0], 200)
        seen = self.signups(school, 'second')
        self.assertEqual(seen['Sam Student']['miles']['by'], 'Ana Lead')
        # In a flotilla the record names the boat the person sailed on, not the boat of the plan.
        trip = lambda who: self.passport(who)['confirmations'][0]['trip']
        self.assertEqual(((trip('student')['boat'], trip('student')['model']), (trip('third')['boat'], trip('third')['model'])), (('', 'Oceanis 40'), ('Pelican', 'Bavaria 46')))
        self.assertEqual((seen['Dan Third']['confirmed'], seen['Dan Third']['miles']), (True, None), 'Another instructor reads that it is confirmed, not the figures')
        # Moved to the other boat, the person is no longer hers to confirm, and what she wrote is no longer hers to change.
        self.assertEqual(self.place(school, 'Sam Student', boat=0)[0], 200)
        self.assertEqual(self.confirm(school, 'Sam Student', 'second')[0], 403)
        self.assertEqual(self.post('school-miles-clear', 'second', school=school, host=self.teacher, id=PLAN, member=self.person_of(school, 'Sam Student')['id'])[0], 403)
        # No longer staff: leading a boat on paper is not enough.
        self.assertEqual(self.place(school, 'Sam Student', boat=1)[0], 200)
        self.assertEqual(self.post('school-roles', 'admin', school=school, member=lead, roles=['student'])[0], 200)
        self.assertEqual(self.confirm(school, 'Sam Student', 'second')[0], 403)

    def test_a_student_reads_only_their_own_confirmation(self):
        school = self.sailed()
        self.assertEqual(self.confirm(school, 'Sam Student')[0], 200)
        told = json.dumps(self.seen('second')) + json.dumps(self.seen('third')) + json.dumps(self.passport('second'))
        self.assertNotIn('126.5', told)
        self.assertNotIn('Sam Student', told)
        self.assertEqual(self.passport('second')['confirmations'], [])
        self.assertEqual(self.passport('teacher')['confirmations'], [], 'It belongs to the person, not to who wrote it')
        mine = self.trip(school, 'student')['offer']
        self.assertNotIn('signups', mine)
        self.assertEqual(self.get('passport')[0], 401)

    def test_a_confirmation_stays_with_the_person(self):
        school = self.sailed()
        self.sail()
        self.assertEqual(self.confirm(school, 'Sam Student')[0], 200)
        kept = self.passport('student')['confirmations']
        self.assertEqual(len(kept), 1)
        one = kept[0]
        self.assertEqual((one['school'], one['by'], one['miles'], one['days'], one['night'], one['role'], one['tidal']), ('Blue Water School', 'Maria Coach', 126.5, 6, 4, 'Crew', True))
        self.assertEqual({k: one['trip'][k] for k in ('name', 'from', 'to', 'boat')}, {'name': 'Saronic week', 'from': 'A', 'to': 'Hydra', 'boat': 'Pelican'})
        self.assertEqual(len(one['id']), 36)
        self.assertNotIn('uid', json.dumps(one))
        self.assertNotIn('SECRET-REG', json.dumps(one))
        # They leave: the school keeps the name on the list of the sailed trip and what it confirmed, and can change neither.
        self.assertEqual(self.post('school-leave', 'student', school=school)[0], 200)
        self.assertEqual(self.passport('student')['confirmations'], kept)
        line = self.signups(school)['Sam Student']
        self.assertEqual((line['member'], line['can'], line['confirmed'], line['miles']['miles']), (None, False, True, 126.5))
        # The instructor leaves, the school is renamed, then closed: the person's record says what it said.
        self.assertEqual(self.post('school-rename', 'admin', school=school, name='Other name')[0], 200)
        self.assertEqual(self.post('school-remove', 'admin', school=school, member=self.person_of(school, 'Maria Coach')['id'])[0], 200)
        for name in ('Ana Second', 'Dan Third'):
            self.assertEqual(self.post('school-remove', 'admin', school=school, member=self.person_of(school, name)['id'])[0], 200)
        self.assertEqual(self.post('school-delete', 'admin', school=school)[0], 200)
        self.assertEqual(self.passport('student')['confirmations'], kept)
        with self.app.db() as c:
            self.assertEqual(c.execute('SELECT count(*) FROM school_miles').fetchone()[0], 1)

    def test_the_person_adds_confirmed_miles_to_their_own_logbook(self):
        school = self.sailed()
        self.assertEqual(self.confirm(school, 'Sam Student')[0], 200)
        self.assertEqual([x for x in self.passport('student')['legs'] if x['past']], [], 'A confirmation writes nothing into a logbook')
        one = self.passport('student')['confirmations'][0]['id']
        told = lambda: self.trip(school, 'student')['offer']['mine']['confirmed']
        self.assertEqual((told()['id'], told()['logged']), (one, False), 'The card of the trip knows that the logbook has no line for it yet')
        status, data = self.typed('student', confirmation=one)
        self.assertEqual(status, 200, data)
        self.assertIs(told()['logged'], True)
        line = next(x for x in data['legs'] if x['past'])
        self.assertEqual((line['confirmation'], line['confirmed'], line['row']['confirmation']), (one, 126.5, one))
        # The same confirmation stands on one line only.
        self.assertEqual(self.typed('student', start='2026-09-01', end='2026-09-02', confirmation=one), (409, {'error': 'These confirmed miles are already on another trip in your logbook'}))
        # Someone else's confirmation, or one that never was, is not kept on a line.
        status, data = self.typed('second', confirmation=one)
        self.assertEqual(status, 200, data)
        other = next(x for x in data['legs'] if x['past'])
        self.assertEqual(other['confirmation'], None)
        self.assertNotIn('confirmation', other['row'])
        self.assertEqual(self.typed('third', confirmation=7)[0], 400)
        # The person changes their own line: it stays theirs, and still says what was confirmed.
        status, data = self.typed('student', line['leg'], line['version'], miles=140, confirmation=one)
        self.assertEqual(status, 200, data)
        line = next(x for x in data['legs'] if x['past'])
        self.assertEqual((line['confirmed'], line['confirmation']), (140, one))
        # A page that does not know about confirmations cannot drop it by saving.
        self.assertEqual(self.typed('student', line['leg'], line['version'], miles=141)[0], 409)
        # Taken back by the school: the line and its miles stay, the mark goes, and the line can still be edited.
        self.assertEqual(self.clear(school, 'Sam Student')[0], 200)
        after = self.passport('student')
        line = next(x for x in after['legs'] if x['past'])
        self.assertEqual((after['confirmations'], line['confirmation'], line['confirmed']), ([], None, 140))
        status, data = self.typed('student', line['leg'], line['version'], miles=142, confirmation=one)
        self.assertEqual(status, 200, data)
        self.assertNotIn('confirmation', next(x for x in data['legs'] if x['past'])['row'])

    def test_a_trip_that_leaves_the_season_keeps_what_was_confirmed(self):
        school = self.sailed()
        self.assertEqual(self.confirm(school, 'Sam Student')[0], 200)
        # The plan is deleted by its owner: the school no longer lists the trip, the person keeps the record.
        with self.app.db() as c:
            c.execute('DELETE FROM plans WHERE uid=? AND id=?', (self.teacher, PLAN))
        self.assertIsNone(self.trip(school))
        self.assertEqual(len(self.passport('student')['confirmations']), 1)
        self.assertEqual(self.confirm(school, 'Sam Student')[0], 404)

    def test_a_confirmation_holds_the_place_and_belongs_to_one_school(self):
        school = self.sailed()
        self.assertEqual(self.confirm(school, 'Sam Student')[0], 200)
        held = (409, {'error': 'Take back the confirmed miles of this person first'})
        self.assertEqual(self.place(school, 'Sam Student', state='out'), held)
        self.assertEqual(self.place(school, 'Sam Student', state='waiting'), held)
        self.assertEqual(self.place(school, 'Sam Student', boat=1)[0], 200, 'Another boat of the same trip is the same trip')
        # What staff read is the figures and the name, never the id of the record or whether the person logged it.
        line = self.signups(school)['Sam Student']
        self.assertEqual(set(line['miles']), {'miles', 'days', 'night', 'role', 'tidal', 'by', 'at'})
        self.assertFalse({'id', 'logged'} & set(line))
        # A correction keeps the record, so a line of the logbook that carries it keeps its mark.
        one = self.passport('student')['confirmations'][0]['id']
        self.assertEqual(self.confirm(school, 'Sam Student', 'admin', miles=130)[0], 200)
        self.assertEqual([x['id'] for x in self.passport('student')['confirmations']], [one])
        # The same trip in another school is another record: this school neither reads nor clears that one.
        with self.app.db() as c:
            c.execute("UPDATE school_miles SET school='another-school',school_name='Another School'")
        line = self.signups(school)['Sam Student']
        self.assertEqual((line['confirmed'], line['miles']), (False, None))
        self.assertIsNone(self.trip(school, 'student')['offer']['mine']['confirmed'])
        self.assertEqual(self.clear(school, 'Sam Student')[0], 200)
        self.assertEqual(self.confirm(school, 'Sam Student')[0], 200)
        self.assertEqual(sorted(x['school'] for x in self.passport('student')['confirmations']), ['Another School', 'Blue Water School'])
        self.assertEqual(self.clear(school, 'Sam Student')[0], 200)
        self.assertEqual([x['school'] for x in self.passport('student')['confirmations']], ['Another School'])
        self.assertEqual(self.place(school, 'Sam Student', state='out')[0], 200, 'With nothing confirmed here, the place is free to change')

    def test_figures_that_cannot_be_are_refused(self):
        school = self.sailed()
        for bad in ({'miles': 0.04}, {'miles': 1e-9}, {'days': 0, 'night': 30}, {'days': 2, 'night': 73}):
            self.assertEqual(self.confirm(school, 'Sam Student', **bad)[0], 400, bad)
        self.assertEqual(self.confirm(school, 'Sam Student', days=2, night=72)[0], 200)
        self.assertEqual(self.confirm(school, 'Sam Student', days=0, night=0, miles=0.1)[0], 200)

    def test_the_trip_of_a_disabled_account_takes_no_confirmation(self):
        school = self.sailed()
        with self.app.db() as c:
            c.execute('UPDATE users SET active=0 WHERE id=?', (self.teacher,))
        self.assertEqual(self.confirm(school, 'Sam Student', 'admin'), (404, {'error': 'Trip not found'}))
        self.assertEqual(self.clear(school, 'Sam Student', 'admin'), (404, {'error': 'Trip not found'}))

    def test_confirmed_miles_are_not_counted_twice(self):
        school = self.sailed()
        self.assertEqual(self.confirm(school, 'Sam Student')[0], 200)
        one = self.passport('student')['confirmations'][0]['id']
        lines = lambda: [x for x in self.passport('student')['legs'] if x['past']]
        # The person had typed the trip already, with their own figures: the mark goes on that line.
        self.assertEqual(self.typed('student', miles=120, notes='Mine.')[0], 200)
        mine = lines()[0]
        status, data = self.post('experience-save', 'student', entries=[{'id': mine['leg'], 'version': mine['version'], 'row': {**mine['row'], 'confirmation': one}}])
        self.assertEqual(status, 200, data)
        self.assertEqual([(x['confirmation'], x['confirmed']) for x in lines()], [(one, 120)])
        # Taken back and confirmed again, it is a new word of the school. Added again with the figures of the line that stands, it marks that line.
        self.assertEqual(self.clear(school, 'Sam Student')[0], 200)
        self.assertEqual(self.confirm(school, 'Sam Student')[0], 200)
        two = self.passport('student')['confirmations'][0]['id']
        self.assertNotEqual(one, two)
        self.assertEqual([x['confirmation'] for x in lines()], [None])
        status, data = self.typed('student', miles=120, confirmation=two)
        self.assertEqual(status, 200, data)
        self.assertEqual([(x['confirmation'], x['confirmed']) for x in lines()], [(two, 120)], 'One line, marked: nothing was added a second time')
        self.assertEqual((lines()[0]['row']['notes'], lines()[0]['version']), ('Mine.', mine['version'] + 2), 'The line keeps what the person wrote; only the mark is new')
        # A line that carries what a school confirmed stays a line of the logbook: it is not turned into a leg of a recorded trip.
        self.assertEqual(self.post('experience-move', 'student', id=lines()[0]['leg'], adventure='a23e4567-e89b-42d3-a456-426614174000'),
                         (409, {'error': 'This line carries miles a school confirmed. It stays in your logbook as it is.'}))
        self.assertIs(self.trip(school, 'student')['offer']['mine']['confirmed']['logged'], True)
        # A line that carries a standing confirmation of another trip keeps it.
        with self.app.db() as c:
            c.execute("INSERT INTO school_miles SELECT 'other-record',uid,school,school_name,owner,'other-trip',trip,miles,days,night,role,tidal,by_uid,by_name,at FROM school_miles")
        self.assertEqual(self.typed('student', miles=120, confirmation='other-record')[0], 200)
        self.assertEqual([x['confirmation'] for x in lines()], [two])

    def test_confirmed_miles_are_added_beside_a_line_that_became_another_trip(self):
        school = self.sailed()
        self.assertEqual(self.confirm(school, 'Sam Student')[0], 200)
        one = self.passport('student')['confirmations'][0]['id']
        lines = lambda: sorted((x for x in self.passport('student')['legs'] if x['past']), key=lambda x: x['row']['start'])
        # A line first typed with these very figures, then corrected into another trip, is not this trip any more.
        self.assertEqual(self.typed('student')[0], 200)
        first = lines()[0]
        self.assertEqual(self.typed('student', first['leg'], first['version'], start='2024-05-01', end='2024-05-02', miles=40, days=2, boat='Other')[0], 200)
        status, data = self.typed('student', confirmation=one)
        self.assertEqual(status, 200, data)
        self.assertEqual([(x['row']['miles'], x['confirmation']) for x in lines()], [(40, None), (126.5, one)])

    def test_tables_are_only_added(self):
        with self.app.db() as c:
            cols = [x[1] for x in c.execute('PRAGMA table_info(school_miles)')]
        self.assertEqual(cols, ['id', 'uid', 'school', 'school_name', 'owner', 'adventure', 'trip', 'miles', 'days', 'night', 'role', 'tidal', 'by_uid', 'by_name', 'at'])


if __name__ == '__main__':
    unittest.main()
