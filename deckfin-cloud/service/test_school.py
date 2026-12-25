"""Sailing schools over HTTP, with separate synthetic accounts.

A school is a link between accounts. It never owns a logbook, and it sees only
the trips its people gave to it.
"""
import json
import unittest
from datetime import date, timedelta

from test_adventures import ADV, Base, key
import adventures  # noqa: F401  First: it registers the school routes.

PLAN = '323e4567-e89b-42d3-a456-426614174000'
SECOND = '423e4567-e89b-42d3-a456-426614174000'
AHEAD = (date.today() + timedelta(days=40)).isoformat()
LATER = (date.today() + timedelta(days=47)).isoformat()
GONE = (date.today() - timedelta(days=3)).isoformat()


class SchoolBase(Base):
    def setUp(self):
        super().setUp()
        with self.app.db() as c:
            self.teacher = self.user(c, 'teacher')
            self.student = self.user(c, 'student')

    def make(self, name='Blue Water School', me='Adrian', who='admin'):
        status, data = self.post('school-create', who, name=name, me=me)
        self.assertEqual(status, 200, data)
        return data['schools'][0]['id']

    def seen(self, who):
        status, data = self.get('schools', who)
        self.assertEqual(status, 200, data)
        return data

    def school(self, who, ident=None):
        found = [s for s in self.seen(who)['schools'] if ident in (None, s['id'])]
        return found[0] if found else None

    def link(self, school, name, roles, who='admin'):
        status, data = self.post('school-invite', who, school=school, name=name, roles=roles)
        self.assertEqual(status, 200, data)
        return data['link'].split('=', 1)[1]

    def add(self, school, who, name, roles):
        status, data = self.post('school-join', who, invite=self.link(school, name, roles))
        self.assertEqual(status, 200, data)

    def staffed(self):
        """A school with an admin, an instructor and a student."""
        school = self.make()
        self.add(school, 'teacher', 'Maria Coach', ['instructor'])
        self.add(school, 'student', 'Sam Student', ['student'])
        return school

    def plan(self, who, ident=PLAN, start=AHEAD, end=LATER, name='Saronic week', version=0, **more):
        row = {'name': name, 'start': start, 'end': end, 'from': 'Athens', 'to': 'Hydra', 'boat': 'Pelican', 'registration': 'SECRET-REG',
               'crew': [{'name': 'Maria Coach', 'role': 'Skipper'}, {'name': 'Sam Student', 'role': 'Crew'}], **more}
        status, data = self.post('logbook', who, entries=[], plan={'id': ident, 'version': version, 'row': row})
        self.assertEqual(status, 200, data)

    def give(self, school, who='teacher', ident=PLAN, on=True, **more):
        return self.post('school-trip', who, school=school, id=ident, on=on, **more)

    def sail(self, who='teacher', ident=PLAN, name='Saronic week', to='Hydra'):
        """The plan is sailed: it becomes a logbook entry with the same id."""
        uid = getattr(self, who)
        with self.app.db() as c:
            for ts in (1000, 2000):
                c.execute('INSERT OR IGNORE INTO points VALUES(?,?,?,?,?,?,?,?,?,?)', (uid, 'School leg', ts, 1, 2, 3, 4, 5, 6, 'simulation'))
        row = {**self.row(None), 'sailingTrip': {'id': ident, 'name': name}, 'boat': 'Pelican', 'to': to, 'crew': [{'name': 'Maria Coach', 'role': 'Skipper'}]}
        book = self.get('logbook', who)[1]
        plan = next((p for p in book['plans'] if p['id'] == ident), None)
        old = next((e['version'] for e in book['entries'] if e['key'] == key('simulation', 'School leg')), 0)
        status, data = self.post('logbook', who, entries=[{'key': key('simulation', 'School leg'), 'row': row, 'version': old}], **({'plan': {'id': ident, 'version': plan['version'], 'finish': True}} if plan else {}))
        self.assertEqual(status, 200, data)

    def person_of(self, school, name, who='admin'):
        return next(p for p in self.school(who, school)['people'] if p['name'] == name)


class SchoolTests(SchoolBase):
    def test_only_the_administrator_of_deckfin_creates_a_school(self):
        self.assertEqual(self.seen('admin'), {'schools': [], 'create': True, 'stranded': []})
        self.assertEqual(self.seen('member'), {'schools': [], 'create': False})
        self.assertEqual(self.post('school-create', 'member', name='Mine', me='Mem'), (403, {'error': 'Only the administrator of Deckfin can create a school'}))
        school = self.make()
        mine = self.school('admin')
        self.assertEqual((mine['id'], mine['name'], mine['roles']), (school, 'Blue Water School', ['admin']))
        self.assertEqual([(p['name'], p['roles'], p['me'], p['email']) for p in mine['people']], [('Adrian', ['admin'], True, 'admin@test.invalid')])
        self.assertEqual((mine['trips'], mine['links']), ([], []))
        self.assertEqual(self.seen('member')['schools'], [], 'Nobody else sees it')
        for bad in ({'name': '', 'me': 'A'}, {'name': 'x' * 81, 'me': 'A'}, {'name': 'S', 'me': ''}, {'name': 7, 'me': 'A'}, {'name': 'S'}, {'name': 'S', 'me': 'A', 'extra': 1}):
            self.assertEqual(self.post('school-create', 'admin', **bad)[0], 400, bad)
        self.assertEqual(self.get('schools')[0], 401)
        self.assertEqual(self.call('GET', 'schools', 'admin', school=school)[0], 400, 'No query is read')

    def test_a_person_joins_by_a_link_that_works_once(self):
        school = self.make()
        self.assertEqual(self.post('school-invite', 'member', school=school, name='Me', roles=['admin'])[0], 404, 'A stranger learns nothing')
        token = self.link(school, 'Maria Coach', ['instructor'])
        pending = self.school('admin')['links']
        self.assertEqual([(x['name'], x['roles']) for x in pending], [('Maria Coach', ['instructor'])])
        self.assertNotIn(token, json.dumps(self.seen('admin')), 'The link is shown once')
        self.assertEqual(self.post('school-join', 'admin', invite=token), (409, {'error': 'You are already in this school'}))
        status, data = self.post('school-join', 'teacher', invite=token)
        self.assertEqual(status, 200, data)
        joined = data['schools'][0]
        self.assertEqual((joined['name'], joined['roles']), ('Blue Water School', ['instructor']))
        self.assertEqual(self.post('school-join', 'member', invite=token), (403, {'error': 'Expired or invalid invite'}), 'Used')
        self.assertEqual(self.school('admin')['links'], [])
        late = self.link(school, 'Late', ['student'])
        with self.app.db() as c:
            c.execute('UPDATE school_links SET expires=1')
        self.assertEqual(self.post('school-join', 'member', invite=late)[0], 403, 'Expired')
        cancelled = self.link(school, 'Sam Student', ['student'])
        ident = self.school('admin')['links'][0]['id']
        self.assertEqual(self.post('school-uninvite', 'teacher', school=school, link=ident)[0], 403, 'An instructor does not manage people')
        self.assertEqual(self.post('school-uninvite', 'admin', school=school, link=ident)[0], 200)
        self.assertEqual(self.post('school-join', 'student', invite=cancelled)[0], 403, 'Cancelled')
        for bad in ('', None, 7, 'x' * 43):
            self.assertEqual(self.post('school-join', 'member', invite=bad)[0], 403, bad)
        for bad in ({'name': '', 'roles': ['student']}, {'name': 'A', 'roles': []}, {'name': 'A', 'roles': ['owner']}, {'name': 'A', 'roles': 'student'}, {'name': 'A', 'roles': ['student', 'student']}):
            self.assertEqual(self.post('school-invite', 'admin', school=school, **bad)[0], 400, bad)

    def test_a_link_from_the_administrator_of_deckfin_also_opens_an_account(self):
        school = self.make()
        token = self.link(school, 'New Nina', ['student'])
        ask = lambda value: self.call('POST', 'invitation', None, {'invite': value})
        new = lambda email, value: self.call('POST', 'register', None, {'email': email, 'password': 'a long password 1', 'invite': value})
        self.assertEqual(ask(token), (200, {'school': 'Blue Water School', 'opens': True}), 'The page says which school invites, and no more')
        self.assertEqual(new('nina@test.invalid', token)[0], 200)
        self.assertEqual([(p['name'], p['roles'], p['email']) for p in self.school('admin')['people']][1:], [('New Nina', ['student'], 'nina@test.invalid')])
        with self.app.db() as c:
            self.assertEqual(c.execute("SELECT role FROM users WHERE email='nina@test.invalid'").fetchone()['role'], 'member')
        self.assertEqual(ask(token)[0], 403, 'Used')
        self.assertEqual(new('twice@test.invalid', token)[0], 403)
        self.assertEqual(self.post('school-join', 'member', invite=token)[0], 403)
        # Used by someone with an account, it opens no account after.
        token = self.link(school, 'Maria Coach', ['admin', 'instructor'])
        self.assertEqual(self.post('school-join', 'teacher', invite=token)[0], 200)
        self.assertEqual(new('late@test.invalid', token)[0], 403)
        # Cancelled, it opens nothing.
        token = self.link(school, 'Gone', ['student'])
        self.assertEqual(self.post('school-uninvite', 'admin', school=school, link=self.school('admin')['links'][0]['id'])[0], 200)
        self.assertEqual(ask(token)[0], 403)
        self.assertEqual(new('gone@test.invalid', token)[0], 403)
        # An admin of the school who does not run Deckfin invites people who have an account.
        status, data = self.post('school-invite', 'teacher', school=school, name='Otto', roles=['student'])
        self.assertEqual((status, data['opens']), (200, False))
        plain = data['link'].split('=', 1)[1]
        self.assertEqual(ask(plain), (200, {'school': 'Blue Water School', 'opens': False}), 'The door knows an account is needed')
        self.assertEqual(new('otto@test.invalid', plain)[0], 403)
        self.assertEqual(self.post('school-join', 'member', invite=plain)[0], 200)
        self.assertEqual(self.post('school-invite', 'admin', school=school, name='Pia', roles=['student'])[1]['opens'], True)
        for bad in ('', None, 7, 'x' * 43):
            self.assertEqual(ask(bad)[0], 403, bad)

    def test_each_role_sees_what_it_needs_and_no_more(self):
        school = self.staffed()
        admin, teacher, student = self.school('admin'), self.school('teacher'), self.school('student')
        self.assertEqual([(p['name'], p['roles']) for p in admin['people']], [('Adrian', ['admin']), ('Maria Coach', ['instructor']), ('Sam Student', ['student'])])
        self.assertTrue(all(p['email'] for p in admin['people']), 'The admin can reach everyone')
        self.assertEqual([p['name'] for p in teacher['people']], ['Adrian', 'Maria Coach', 'Sam Student'])
        self.assertNotIn('@', json.dumps(teacher), 'An instructor sees names, not addresses')
        self.assertEqual([p['name'] for p in student['people']], ['Adrian', 'Maria Coach', 'Sam Student'][:2] + ['Sam Student'])
        self.assertEqual([p['name'] for p in student['people'] if not p['me']], ['Adrian', 'Maria Coach'], 'A student sees the staff and themselves')
        self.assertNotIn('@', json.dumps(student))
        self.assertNotIn('links', teacher)
        self.assertNotIn('links', student)
        self.assertEqual(self.seen('stranger'), {'schools': [], 'create': False})
        self.assertEqual(self.seen('teacher')['create'], False, 'A role in a school is not a role in Deckfin')
        with self.app.db() as c:
            self.assertEqual([r['role'] for r in c.execute('SELECT role FROM users WHERE id IN (?,?)', (self.teacher, self.student))], ['member', 'member'])
        self.assertEqual(self.post('share', 'teacher', id=self.student, enabled=True)[0], 403)

    def test_roles_change_and_one_admin_always_stays(self):
        school = self.staffed()
        maria, adrian = self.person_of(school, 'Maria Coach')['id'], self.person_of(school, 'Adrian')['id']
        self.assertEqual(self.post('school-roles', 'teacher', school=school, member=maria, roles=['admin'])[0], 403, 'Nobody promotes themselves')
        self.assertEqual(self.post('school-roles', 'admin', school=school, member=maria, roles=['instructor', 'student'])[0], 200)
        self.assertEqual(self.person_of(school, 'Maria Coach')['roles'], ['instructor', 'student'], 'A person can hold two roles')
        self.assertEqual(self.post('school-roles', 'admin', school=school, member=adrian, roles=['instructor']), (409, {'error': 'Keep at least one admin in the school'}))
        self.assertEqual(self.post('school-leave', 'admin', school=school), (409, {'error': 'Keep at least one admin in the school'}))
        self.assertEqual(self.post('school-roles', 'admin', school=school, member=maria, roles=['admin', 'instructor'])[0], 200)
        self.assertEqual(self.post('school-roles', 'admin', school=school, member=adrian, roles=['instructor'])[0], 200, 'With a second admin, the first can step down')
        self.assertEqual(self.post('school-roles', 'admin', school=school, member=maria, roles=['student'])[0], 403, 'No longer an admin')
        for bad in ([], ['captain'], 'admin', ['admin', 'admin'], None):
            self.assertEqual(self.post('school-roles', 'teacher', school=school, member=adrian, roles=bad)[0], 400, bad)
        self.assertEqual(self.post('school-roles', 'teacher', school=school, member='nobody', roles=['student'])[0], 404)
        self.assertEqual(self.post('school-rename', 'teacher', school=school, name='Aegean Sail')[0], 200)
        self.assertEqual(self.school('student')['name'], 'Aegean Sail')
        self.assertEqual(self.post('school-rename', 'student', school=school, name='Mine')[0], 403)

    def test_leaving_and_removing(self):
        school = self.staffed()
        sam = self.person_of(school, 'Sam Student')['id']
        self.assertEqual(self.post('school-remove', 'teacher', school=school, member=sam)[0], 403)
        self.assertEqual(self.post('school-remove', 'admin', school=school, member=sam)[0], 200)
        self.assertEqual(self.seen('student')['schools'], [])
        self.assertEqual(self.post('school-leave', 'student', school=school)[0], 404, 'Not in it any more')
        self.assertEqual(self.post('school-remove', 'admin', school=school, member=self.person_of(school, 'Adrian')['id']), (409, {'error': 'Keep at least one admin in the school'}))
        self.assertEqual(self.post('school-leave', 'teacher', school=school)[0], 200)
        self.assertEqual([p['name'] for p in self.school('admin')['people']], ['Adrian'])
        self.add(school, 'teacher', 'Maria Coach', ['instructor'])
        self.assertEqual(len(self.school('admin')['people']), 2, 'Someone who left can be invited again')

    def test_a_school_sees_the_trips_given_to_it_and_no_other(self):
        school = self.staffed()
        self.plan('teacher')
        self.plan('teacher', SECOND, name='Private weekend')
        self.assertEqual(self.school('admin')['trips'], [], 'A plan is personal until its owner says otherwise')
        status, data = self.give(school)
        self.assertEqual(status, 200, data)
        trip = self.school('admin')['trips'][0]
        self.assertEqual(trip, {'owner': self.teacher, 'id': PLAN, 'name': 'Saronic week', 'start': AHEAD, 'end': LATER, 'from': 'Athens', 'to': 'Hydra', 'boat': 'Pelican',
                                'lead': ['Maria Coach'], 'people': 2, 'planned': True, 'by': 'Maria Coach', 'mine': False, 'open': False, 'left': False, 'offer': None})
        mine = self.school('teacher')['trips'][0]
        self.assertEqual((mine['mine'], mine['open']), (True, True))
        everything = json.dumps([self.seen(w) for w in ('admin', 'teacher', 'student')])
        self.assertNotIn('SECRET', everything)
        self.assertNotIn('Private weekend', everything, 'Personal trips stay out of the school')
        self.assertNotIn('Winter', everything, 'So do the trips of the admin')
        self.assertEqual(self.school('student')['trips'], [], 'A student sees a trip once they are on it')
        # The owner invites the student to the trip, as on any trip. Then it is theirs to see and to open.
        status, invite = self.post('adventure-invite', 'teacher', id=PLAN, name='Sam Student', access='crew', ownerName='Maria')
        self.assertEqual(status, 200, invite)
        self.assertEqual(self.post('adventure-join', 'student', invite=invite['link'].split('=', 1)[1])[0], 200)
        theirs = self.school('student')['trips']
        self.assertEqual([(t['name'], t['open'], t['mine']) for t in theirs], [('Saronic week', True, False)])
        # Being in the school opens no trip by itself.
        self.assertEqual(self.get('adventure', 'admin', owner=self.teacher, id=PLAN)[0], 404)
        self.assertEqual(self.seen('stranger')['schools'], [])

    def test_only_staff_give_their_own_trip_and_only_before_it_leaves(self):
        school = self.staffed()
        self.plan('student', SECOND)
        self.assertEqual(self.give(school, 'student', SECOND), (403, {'error': 'Only an admin or an instructor adds a trip to the school'}))
        self.assertEqual(self.give(school, 'stranger', SECOND)[0], 404)
        self.assertEqual(self.give(school, 'teacher', SECOND), (404, {'error': 'Trip not found'}), 'Someone else\'s trip')
        self.plan('teacher', start=GONE, end=AHEAD)
        self.assertEqual(self.give(school), (409, {'error': 'This trip has already left. It stays personal.'}))
        self.assertEqual(self.give(school, 'admin', ADV), (409, {'error': 'This trip has already left. It stays personal.'}), 'A sailed trip')
        self.plan('teacher', version=1)
        self.assertEqual(self.give(school)[0], 200)
        self.assertEqual(self.give(school)[0], 200, 'Twice is once')
        self.assertEqual(len(self.school('admin')['trips']), 1)
        other = self.make('Other School', 'Adrian')
        self.assertEqual(self.give(other, 'admin', PLAN, host=self.teacher)[0], 400)
        for bad in ({'id': 'x'}, {'id': PLAN, 'on': 'yes'}, {'id': PLAN, 'on': True, 'extra': 1}):
            self.assertEqual(self.post('school-trip', 'teacher', school=school, **bad)[0], 400, bad)

    def test_a_trip_goes_back_before_it_leaves_and_stays_once_sailed(self):
        school = self.staffed()
        self.plan('teacher')
        self.give(school)
        self.assertEqual(self.post('school-trip', 'student', school=school, id=PLAN, on=False)[0], 404, 'Not theirs')
        self.assertEqual(self.give(school, on=False)[0], 200)
        self.assertEqual(self.school('admin')['trips'], [])
        self.give(school)
        self.assertEqual(self.post('school-untrip', 'teacher', school=school, host=self.teacher, id=PLAN)[0], 403, 'Only an admin takes another person\'s trip off')
        self.assertEqual(self.post('school-untrip', 'admin', school=school, host=self.teacher, id=PLAN)[0], 200)
        self.assertEqual(self.school('teacher')['trips'], [])
        self.give(school)
        self.sail()
        trip = self.school('admin')['trips'][0]
        self.assertEqual((trip['name'], trip['planned'], trip['start'], trip['boat'], trip['lead']), ('Saronic week', False, '2026-01-02', 'Pelican', ['Maria Coach']))
        self.assertNotIn('SECRET', json.dumps(self.seen('admin')))
        self.assertEqual(self.give(school, on=False), (409, {'error': 'This trip has sailed with the school. It stays in its season.'}))
        self.assertEqual(self.post('school-untrip', 'admin', school=school, host=self.teacher, id=PLAN)[0], 409)

    def test_who_leaves_takes_their_plans_and_leaves_what_was_sailed(self):
        school = self.staffed()
        self.plan('teacher')
        self.give(school)
        self.assertEqual(self.post('school-leave', 'teacher', school=school)[0], 200)
        self.assertEqual(self.school('admin')['trips'], [], 'A plan goes with its owner')
        self.assertEqual([p['id'] for p in self.get('logbook', 'teacher')[1]['plans']], [PLAN], 'And stays theirs')

    def test_schools_are_apart(self):
        first = self.staffed()
        with self.app.db() as c:
            c.execute("UPDATE users SET role='admin' WHERE id=?", (self.member,))
        second = self.make('Second School', 'Mem', who='member')
        self.assertEqual([s['name'] for s in self.seen('member')['schools']], ['Second School'])
        maria = self.person_of(first, 'Maria Coach')['id']
        self.assertEqual(self.post('school-roles', 'member', school=first, member=maria, roles=['student'])[0], 404)
        self.assertEqual(self.post('school-roles', 'member', school=second, member=maria, roles=['student'])[0], 404, 'A person of another school')
        self.assertEqual(self.post('school-invite', 'member', school=first, name='X', roles=['student'])[0], 404)
        self.plan('teacher')
        self.assertEqual(self.give(second)[0], 404)
        self.give(first)
        self.assertEqual(self.school('member')['trips'], [])
        self.assertEqual(self.post('school-untrip', 'member', school=second, host=self.teacher, id=PLAN)[0], 404)

    def test_a_link_is_one_record_and_dies_with_whoever_issued_it(self):
        school = self.make()
        self.add(school, 'teacher', 'Maria Coach', ['admin'])
        token = self.link(school, 'New Nina', ['student'])
        new = lambda email, value: self.call('POST', 'register', None, {'email': email, 'password': 'a long password 1', 'invite': value})
        with self.app.db() as c:
            self.assertEqual(c.execute('SELECT COUNT(*) FROM invites').fetchone()[0], 0, 'Nothing for the account page to list or to revoke by halves')
        self.app.init()
        with self.app.db() as c:
            self.assertEqual(c.execute('SELECT COUNT(*) FROM invite_crew').fetchone()[0], 0, 'A restart does not turn it into a crew invitation')
        adrian = self.person_of(school, 'Adrian')['id']
        self.assertEqual(self.post('school-roles', 'teacher', school=school, member=adrian, roles=['instructor'])[0], 200)
        self.assertEqual(new('nina@test.invalid', token)[0], 403, 'Whoever issued it no longer runs the school')
        self.assertEqual(self.post('school-join', 'member', invite=token)[0], 403)
        self.assertEqual(self.call('POST', 'invitation', None, {'invite': token})[0], 403)
        self.assertEqual(self.school('teacher')['links'], [], 'A dead link is not listed as waiting')
        self.assertEqual(self.post('school-roles', 'teacher', school=school, member=adrian, roles=['admin'])[0], 200)
        self.assertEqual(new('nina@test.invalid', token)[0], 200, 'Admin again: the link lives, once')
        self.assertEqual(self.post('school-join', 'member', invite=token)[0], 403, 'One link, one person')
        self.assertEqual(new('other@test.invalid', token)[0], 403)
        self.assertEqual([p['name'] for p in self.school('admin')['people']], ['Adrian', 'Maria Coach', 'New Nina'])
        # A link from the administrator of Deckfin opens an account only while they still are that.
        token = self.link(school, 'Late Leo', ['student'])
        with self.app.db() as c:
            c.execute("UPDATE users SET role='member' WHERE id=?", (self.admin,))
        self.assertEqual(new('leo@test.invalid', token)[0], 403)
        self.assertEqual(self.call('POST', 'invitation', None, {'invite': token})[1], {'school': 'Blue Water School', 'opens': False})
        self.assertEqual(self.post('school-join', 'member', invite=token)[0], 200, 'With an account it still joins')

    def test_a_disabled_account_is_out(self):
        school = self.staffed()
        self.add(school, 'member', 'Second Admin', ['admin'])
        token = self.link(school, 'X', ['student'], who='member')
        self.plan('teacher')
        self.give(school)
        with self.app.db() as c:
            c.execute('UPDATE users SET active=0 WHERE id IN (?,?)', (self.member, self.teacher))
        self.assertEqual(self.get('schools', 'member')[0], 401)
        self.assertEqual(self.post('school-join', 'stranger', invite=token)[0], 403, 'A link from a disabled account')
        self.assertEqual(self.call('POST', 'invitation', None, {'invite': token})[0], 403)
        self.assertEqual(self.post('school-leave', 'admin', school=school), (409, {'error': 'Keep at least one admin in the school'}), 'A disabled admin runs nothing')
        mine = self.school('admin')
        self.assertEqual([(p['name'], p['active']) for p in mine['people']], [('Adrian', True), ('Maria Coach', False), ('Sam Student', True), ('Second Admin', False)])
        self.assertEqual(mine['links'], [])
        self.assertEqual(mine['trips'], [], 'The plan of a disabled account is not shown')

    def test_a_school_without_an_admin_is_taken_over_and_an_empty_one_is_deleted(self):
        school = self.staffed()
        self.assertEqual(self.post('school-roles', 'admin', school=school, member=self.person_of(school, 'Maria Coach')['id'], roles=['admin'])[0], 200)
        self.assertEqual(self.post('school-rescue', 'admin', school=school, me='Adrian'), (409, {'error': 'This school has an admin'}))
        self.assertEqual(self.post('school-leave', 'admin', school=school)[0], 200)
        with self.app.db() as c:
            c.execute('UPDATE users SET active=0 WHERE id=?', (self.teacher,))
        self.assertEqual(self.seen('admin'), {'schools': [], 'create': True, 'stranded': [{'id': school, 'name': 'Blue Water School'}]})
        self.assertNotIn('stranded', self.seen('student'))
        self.assertEqual(self.post('school-rescue', 'student', school=school, me='Sam')[0], 403)
        self.assertEqual(self.post('school-rescue', 'admin', school='nope', me='Adrian')[0], 404)
        status, data = self.post('school-rescue', 'admin', school=school, me='Adrian')
        self.assertEqual((status, data['schools'][0]['roles'], data['stranded']), (200, ['admin'], []))
        self.assertEqual(self.post('school-delete', 'student', school=school)[0], 403)
        self.assertEqual(self.post('school-delete', 'admin', school=school), (409, {'error': 'Remove the other people first'}))
        for name in ('Maria Coach', 'Sam Student'):
            self.assertEqual(self.post('school-remove', 'admin', school=school, member=self.person_of(school, name)['id'])[0], 200)
        self.link(school, 'Waiting', ['student'])
        self.assertEqual(self.post('school-delete', 'admin', school=school)[0], 200)
        self.assertEqual(self.seen('admin'), {'schools': [], 'create': True, 'stranded': []})
        with self.app.db() as c:
            for table in ('schools', 'school_members', 'school_links', 'school_trips'):
                self.assertEqual(c.execute('SELECT COUNT(*) FROM ' + table).fetchone()[0], 0, table)
        self.assertEqual(self.post('school-delete', 'admin', school=school)[0], 404)

    def test_what_was_sailed_stays_as_it_was_when_its_owner_left(self):
        school = self.staffed()
        self.plan('teacher')
        self.give(school)
        self.sail()
        self.assertEqual(self.post('school-leave', 'teacher', school=school)[0], 200)
        trip = self.school('admin')['trips'][0]
        self.assertEqual((trip['name'], trip['to'], trip['by'], trip['planned']), ('Saronic week', 'Hydra', 'Maria Coach', False))
        # The trip is theirs alone again: what they write in it later is not the school's to see.
        self.sail(name='Private rename', to='Secret cove')
        seen = json.dumps(self.seen('admin'))
        self.assertNotIn('Secret', seen)
        self.assertNotIn('Private rename', seen)
        self.assertEqual(self.school('admin')['trips'][0]['name'], 'Saronic week')

    def test_a_card_names_its_owner_only_to_who_needs_it(self):
        school = self.staffed()
        self.add(school, 'member', 'Other Coach', ['instructor'])
        self.plan('teacher')
        self.give(school)
        self.assertEqual(self.school('admin')['trips'][0]['owner'], self.teacher, 'An admin can take it off the season')
        self.assertEqual(self.school('teacher')['trips'][0]['owner'], self.teacher)
        other = self.school('member')['trips'][0]
        self.assertEqual((other['name'], other['open']), ('Saronic week', False))
        self.assertNotIn('owner', other, 'An instructor who is not aboard gets no account number')

    def test_limits_and_leftovers(self):
        import school as module
        school = self.staffed()
        self.plan('teacher')
        self.plan('teacher', SECOND, name='Second week')
        self.give(school)
        with self.app.db() as c:
            c.execute('DELETE FROM plans WHERE uid=? AND id=?', (self.teacher, PLAN))
        self.assertEqual(self.school('admin')['trips'], [], 'A trip that is gone is not shown')
        most, module.MOST_TRIPS = module.MOST_TRIPS, 1
        try:
            self.assertEqual(self.give(school, ident=SECOND)[0], 200, 'What is gone does not count, and is cleared away')
            with self.app.db() as c:
                self.assertEqual([r['adventure'] for r in c.execute('SELECT adventure FROM school_trips')], [SECOND])
            self.plan('teacher', PLAN)
            self.assertEqual(self.give(school), (409, {'error': 'This school holds as many trips as fit'}))
        finally:
            module.MOST_TRIPS = most

    def test_tables_are_only_added(self):
        with self.app.db() as c:
            names = {r['name'] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        self.assertTrue({'schools', 'school_members', 'school_links', 'school_trips'} <= names)
        self.staffed()
        self.app.init()
        self.assertEqual(len(self.school('admin')['people']), 3, 'Starting again keeps everything')


if __name__ == '__main__':
    unittest.main()
