"""School trips, stage 3: the competence record.

An instructor who sailed with a person marks what they saw on the water:
practised, or done on their own. The record is the person's. It stays with
them when they leave the school. It is not an RYA certificate. Checked over
HTTP with separate synthetic accounts.
"""
import json
import unittest

from test_school import PLAN
from test_school_places import BOATS
from test_school_record import RecordBase
import adventures  # noqa: F401

SEEN = {'tacking': 1, 'reefing': 2}
ONCE = 'Skills are marked once the trip has left'


class SkillsBase(RecordBase):
    def mark(self, school, name, who='teacher', skills=SEEN, ident=PLAN, **more):
        return self.post('school-skills', who, school=school, host=self.teacher, id=ident, member=self.person_of(school, name)['id'], skills=skills, **more)

    def record(self, who):
        return self.passport(who)['skills']

    def levels(self, who):
        return [{x['id']: x['level'] for x in part['skills']} for part in self.record(who)]


class SkillsTests(SkillsBase):
    def test_the_list_of_skills_is_said_by_the_service(self):
        school = self.sailed()
        status, data = self.get('schools', 'student')
        self.assertEqual(status, 200)
        self.assertEqual(len(data['skills']), 10)
        self.assertEqual(data['skills'][0], {'id': 'safety', 'name': 'Safety briefing'})
        self.assertIn({'id': 'tacking', 'name': 'Tacking'}, data['skills'])
        self.assertEqual(len({x['id'] for x in data['skills']}), 10)
        self.assertTrue(school)

    def test_skills_are_marked_after_the_trip_has_left_by_who_sailed_with_the_person(self):
        school = self.ready()
        self.ask(school)
        self.place(school, 'Sam Student')
        self.assertEqual(self.mark(school, 'Sam Student'), (409, {'error': ONCE}))
        self.assertIsNone(self.signups(school)['Sam Student']['skills'], 'No sheet is read before the trip has left')
        self.leave_port()
        self.assertEqual(self.signups(school)['Sam Student']['skills'], {})
        self.assertEqual(self.record('student'), [])
        status, data = self.mark(school, 'Sam Student')
        self.assertEqual(status, 200, data)
        self.assertIn('schools', data)
        self.assertEqual(self.signups(school, 'teacher')['Sam Student']['skills'], SEEN)
        # The person reads it in their own record, with who saw it and on which trip.
        mine = self.record('student')
        self.assertEqual([x['school'] for x in mine], ['Blue Water School'])
        seen = {x['id']: x for x in mine[0]['skills']}
        self.assertEqual(set(seen), set(SEEN))
        self.assertEqual({k: seen['reefing'][k] for k in ('name', 'level', 'by', 'trip')}, {'name': 'Reefing', 'level': 2, 'by': 'Maria Coach', 'trip': 'Saronic week'})
        self.assertIsInstance(seen['reefing']['at'], int)
        self.assertEqual([x['id'] for x in mine[0]['skills']], ['tacking', 'reefing'], 'In the order of the list')
        self.assertNotIn('uid', json.dumps(mine))

    def test_who_may_mark_skills_and_for_whom(self):
        school = self.sailed()
        self.assertEqual(self.mark(school, 'Sam Student', 'student')[0], 403)
        self.assertEqual(self.mark(school, 'Sam Student', 'second')[0], 403, 'Another student')
        self.assertEqual(self.mark(school, 'Sam Student', 'outsider')[0], 404, 'Not in the school')
        self.assertEqual(self.mark(school, 'Ana Second'), (409, {'error': 'Only someone with a place on this trip gets skills marked'}))
        self.assertEqual(self.mark(school, 'Sam Student', 'admin')[0], 200)
        # Nobody marks their own sheet, whatever their role.
        self.assertEqual(self.place(school, 'Adrian')[0], 200)
        self.assertEqual(self.mark(school, 'Adrian', 'admin'), (409, {'error': 'Someone else marks your own skills'}))
        self.assertEqual(self.mark(school, 'Adrian', 'teacher', {'pilotage': 2})[0], 200)
        self.assertIsNone(self.signups(school)['Adrian']['skills'], 'On the list they run, they read their own sheet in their passport, not here')
        self.assertEqual(self.levels('admin'), [{'pilotage': 2}])
        self.assertEqual(self.levels('student'), [SEEN])
        self.assertEqual(self.record('second'), [], 'Nobody else got anything')
        # Someone waiting for a place sailed with nobody: their sheet is not read from this list.
        self.assertEqual(self.place(school, 'Ana Second', state='waiting')[0], 200)
        with self.app.db() as c:
            c.execute("INSERT INTO school_skills SELECT ?,school,school_name,skill,level,trip,by_uid,by_name,at FROM school_skills WHERE uid=?", (self.second, self.student))
        waits = [x for x in self.trip(school)['offer']['signups'] if x['state'] != 'in']
        self.assertTrue(waits)
        self.assertEqual([x['skills'] for x in waits], [None] * len(waits))

    def test_only_a_known_skill_and_a_known_level_are_taken(self):
        school = self.sailed()
        for bad in ({}, {'juggling': 1}, {'tacking': 3}, {'tacking': -1}, {'tacking': True}, {'tacking': 1.0}, {'tacking': '1'}, [], None, 'tacking', {'tacking': 1, 'juggling': 0}):
            self.assertEqual(self.mark(school, 'Sam Student', skills=bad)[0], 400, bad)
        self.assertEqual(self.mark(school, 'Sam Student', extra=1)[0], 400)
        self.assertEqual(self.record('student'), [])

    def test_a_level_is_changed_or_taken_away_and_the_rest_keeps_its_name(self):
        school = self.sailed()
        self.assertEqual(self.mark(school, 'Sam Student')[0], 200)
        first = {x['id']: x for x in self.record('student')[0]['skills']}
        # The admin sends the whole sheet again with one change: only that line gets a new name.
        self.assertEqual(self.mark(school, 'Sam Student', 'admin', {'tacking': 2, 'reefing': 2})[0], 200)
        now = {x['id']: x for x in self.record('student')[0]['skills']}
        self.assertEqual((now['tacking']['level'], now['tacking']['by']), (2, 'Adrian'))
        self.assertEqual(now['reefing'], first['reefing'], 'Unchanged: who saw it first stays named')
        # Not yet again: the line goes.
        self.assertEqual(self.mark(school, 'Sam Student', 'admin', {'tacking': 0})[0], 200)
        self.assertEqual(self.levels('student'), [{'reefing': 2}])
        self.assertEqual(self.mark(school, 'Sam Student', skills={'reefing': 0})[0], 200)
        self.assertEqual(self.record('student'), [], 'A school with nothing marked is not listed')

    def test_the_instructor_of_a_boat_marks_for_that_boat_only_and_others_read_nothing(self):
        school = self.staffed()
        self.add(school, 'second', 'Ana Lead', ['instructor'])
        self.add(school, 'third', 'Dan Third', ['student'])
        self.plan('teacher')
        self.give(school)
        lead = self.person_of(school, 'Ana Lead')['id']
        self.offer(school, boats=[{**BOATS[0], 'berths': 3}, {**BOATS[1], 'lead': lead}])
        self.assertEqual(self.place(school, 'Sam Student', boat=1)[0], 200)
        self.assertEqual(self.place(school, 'Dan Third', boat=0)[0], 200)
        self.leave_port()
        self.assertEqual(self.mark(school, 'Sam Student', 'second')[0], 200)
        self.assertEqual(self.mark(school, 'Dan Third', 'second')[0], 403)
        self.assertEqual(self.mark(school, 'Dan Third', 'teacher', {'anchoring': 1})[0], 200)
        seen = self.signups(school, 'second')
        self.assertEqual((seen['Sam Student']['skills'], seen['Dan Third']['skills']), (SEEN, None), 'She reads the sheet of her own crew only')
        self.assertEqual(self.record('student')[0]['skills'][0]['by'], 'Ana Lead')
        # What one instructor marked, another neither lowers nor removes: they add what they saw themselves. An admin of the school corrects.
        theirs = (409, {'error': 'Ana Lead marked Tacking. Only they or an admin of the school change it.'})
        self.assertEqual(self.mark(school, 'Sam Student', 'teacher', {'tacking': 0}), theirs)
        self.assertEqual(self.mark(school, 'Sam Student', 'teacher', {'anchoring': 1, 'tacking': 2}), theirs)
        self.assertEqual(self.levels('student'), [SEEN], 'A refused sheet changes nothing')
        self.assertEqual(self.signups(school, 'teacher')['Sam Student']['fixed'], ['tacking', 'reefing'])
        self.assertEqual(self.signups(school, 'second')['Sam Student']['fixed'], [])
        self.assertEqual(self.signups(school)['Sam Student']['fixed'], [], 'An admin changes any line')
        self.assertEqual(self.mark(school, 'Sam Student', 'teacher', {'anchoring': 1, 'tacking': 1})[0], 200, 'The same level again is no change')
        self.assertEqual(self.mark(school, 'Sam Student', 'second', {'tacking': 2})[0], 200)
        self.assertEqual(self.mark(school, 'Sam Student', 'admin', {'reefing': 0})[0], 200)
        self.assertEqual(self.levels('student'), [{'tacking': 2, 'anchoring': 1}])
        # A student reads no list at all, so no sheet of anyone.
        self.assertNotIn('signups', self.trip(school, 'student')['offer'])
        self.assertNotIn('anchoring', json.dumps(self.get('schools', 'student')[1]['schools']))

    def test_the_record_stays_with_the_person(self):
        school = self.sailed()
        self.sail()
        self.assertEqual(self.mark(school, 'Sam Student')[0], 200)
        kept = self.record('student')
        self.assertEqual(self.post('school-leave', 'student', school=school)[0], 200)
        self.assertEqual(self.record('student'), kept)
        line = self.signups(school)['Sam Student']
        self.assertEqual((line['member'], line['can']), (None, False))
        self.assertEqual(self.post('school-skills', 'teacher', school=school, host=self.teacher, id=PLAN, member='gone', skills=SEEN)[0], 404, 'Nobody marks for someone who left')
        self.assertEqual(self.post('school-rename', 'admin', school=school, name='Other name')[0], 200)
        for name in ('Maria Coach', 'Ana Second', 'Dan Third'):
            self.assertEqual(self.post('school-remove', 'admin', school=school, member=self.person_of(school, name)['id'])[0], 200)
        self.assertEqual(self.post('school-delete', 'admin', school=school)[0], 200)
        self.assertEqual(self.record('student'), kept, 'The names stand as they were when it was marked')

    def test_a_sheet_belongs_to_one_school_and_holds_only_known_skills(self):
        school = self.sailed()
        self.assertEqual(self.mark(school, 'Sam Student')[0], 200)
        with self.app.db() as c:
            c.execute("INSERT INTO school_skills SELECT uid,'another-school','Another School',skill,level,trip,by_uid,by_name,at+5 FROM school_skills")
            c.execute("INSERT INTO school_skills SELECT uid,'another-school','Another School','gybing',2,trip,by_uid,by_name,at+5 FROM school_skills WHERE skill='tacking' AND school<>'another-school'")
            c.execute("INSERT INTO school_skills SELECT uid,school,school_name,'juggling',2,trip,by_uid,by_name,at FROM school_skills WHERE skill='tacking' AND school<>'another-school'")
        self.assertEqual(self.signups(school)['Sam Student']['skills'], SEEN, 'Neither the sheet of another school nor a skill that is no longer on the list')
        mine = self.record('student')
        self.assertEqual([(x['school'], [k['id'] for k in x['skills']]) for x in mine], [('Another School', ['tacking', 'gybing', 'reefing']), ('Blue Water School', ['tacking', 'reefing'])])
        self.assertEqual(len({x['key'] for x in mine}), 2, 'Each school has its own key, so the page tells two schools of one name apart')
        # Taking a line away here leaves the other school's sheet as it was.
        self.assertEqual(self.mark(school, 'Sam Student', 'admin', {'tacking': 0, 'reefing': 0})[0], 200)
        self.assertEqual([(x['school'], len(x['skills'])) for x in self.record('student')], [('Another School', 3)])
        # The key is the same on the miles the school confirmed, also after the school changed its name.
        self.assertEqual(self.confirm(school, 'Sam Student')[0], 200)
        self.assertEqual(self.post('school-rename', 'admin', school=school, name='Atlantic Sailing')[0], 200)
        self.assertEqual(self.mark(school, 'Sam Student', skills={'pilotage': 1})[0], 200)
        sheet = next(x for x in self.record('student') if x['school'] == 'Atlantic Sailing')
        self.assertEqual(self.passport('student')['confirmations'][0]['key'], sheet['key'])

    def test_the_table_is_only_added(self):
        with self.app.db() as c:
            columns = [x['name'] for x in c.execute('PRAGMA table_info(school_skills)')]
        self.assertEqual(columns, ['uid', 'school', 'school_name', 'skill', 'level', 'trip', 'by_uid', 'by_name', 'at'])


if __name__ == '__main__':
    unittest.main()
