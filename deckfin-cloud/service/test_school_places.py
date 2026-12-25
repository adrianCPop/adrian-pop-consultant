"""School trips, stage 2: boats, places, sign-ups and recorded payments.

Deckfin records what a school says it received. It takes no money. Checked over
HTTP with separate synthetic accounts.
"""
import unittest

from test_school import AHEAD, GONE, LATER, PLAN, SECOND, SchoolBase
import adventures  # noqa: F401

BOATS = [{'name': 'Pelican', 'model': 'Bavaria 46', 'berths': 2, 'lead': ''}, {'name': '', 'model': 'Oceanis 40', 'berths': 1, 'lead': ''}]


class PlacesBase(SchoolBase):
    def setUp(self):
        super().setUp()
        with self.app.db() as c:
            self.second = self.user(c, 'second')
            self.third = self.user(c, 'third')
            self.outsider = self.user(c, 'outsider')

    def ready(self, **offer):
        """A school with a trip of its instructor in the season, and three students."""
        school = self.staffed()
        self.add(school, 'second', 'Ana Second', ['student'])
        self.add(school, 'third', 'Dan Third', ['student'])
        self.plan('teacher')
        self.assertEqual(self.give(school)[0], 200)
        self.offer(school, **offer)
        return school

    def trip(self, school, who='admin', ident=PLAN):
        return next((t for t in self.school(who, school)['trips'] if t['id'] == ident), None)

    def offer(self, school, who='teacher', ident=PLAN, expect=200, **changes):
        seen = self.trip(school, who, ident)
        body = {'open': True, 'price': 790, 'deposit': 200, 'currency': 'EUR', 'boats': BOATS, 'version': (seen or {}).get('offer', {}).get('version', 0) if seen and seen.get('offer') else 0, **changes}
        status, data = self.post('school-offer', who, school=school, host=self.teacher, id=ident, **body)
        self.assertEqual(status, expect, data)
        return data

    def ask(self, school, who='student', on=True, ident=PLAN):
        return self.post('school-ask', who, school=school, host=self.teacher, id=ident, on=on)

    def place(self, school, name, state='in', boat=0, who='admin', ident=PLAN):
        fleet = self.trip(school, 'admin', ident)['offer']['fleet']
        member = self.person_of(school, name)['id']
        return self.post('school-place', who, school=school, host=self.teacher, id=ident, member=member, state=state, boat=fleet[boat]['id'] if state == 'in' else '')

    def paid(self, school, name, deposit, rest, who='admin', ident=PLAN):
        return self.post('school-paid', who, school=school, host=self.teacher, id=ident, member=self.person_of(school, name)['id'], deposit=deposit, rest=rest)

    def signups(self, school, who='admin'):
        return {x['name']: x for x in self.trip(school, who)['offer']['signups']}


class PlacesTests(PlacesBase):
    def test_the_admin_or_the_owner_sets_boats_places_and_price(self):
        school = self.staffed()
        self.plan('teacher')
        self.give(school)
        self.assertIsNone(self.trip(school)['offer'], 'Nothing is offered until someone says so')
        lead = self.person_of(school, 'Maria Coach')['id']
        made = self.offer(school, boats=[{**BOATS[0], 'lead': lead}, BOATS[1]])
        self.assertIn('schools', made)
        seen = self.trip(school)['offer']
        self.assertEqual((seen['open'], seen['price'], seen['deposit'], seen['currency'], seen['places'], seen['taken'], seen['boats'], seen['version'], seen['manage']), (True, 790, 200, 'EUR', 3, 0, 2, 1, True))
        self.assertEqual([(b['name'], b['model'], b['berths'], b['lead'], b['leadName'], b['taken']) for b in seen['fleet']], [('Pelican', 'Bavaria 46', 2, lead, 'Maria Coach', 0), ('', 'Oceanis 40', 1, '', '', 0)])
        self.assertTrue(all(len(b['id']) == 36 for b in seen['fleet']))
        # The admin changes it too; a student and someone outside the school do not.
        again = self.offer(school, 'admin', price=800, boats=[{**b, 'berths': 3} for b in seen['fleet'][:1]])
        self.assertEqual(self.trip(school)['offer']['places'], 3)
        self.assertEqual(self.trip(school)['offer']['fleet'][0]['id'], seen['fleet'][0]['id'], 'A boat keeps its id')
        self.assertTrue(again)
        body = {'school': school, 'host': self.teacher, 'id': PLAN, 'open': True, 'price': 1, 'deposit': 0, 'currency': 'EUR', 'boats': [], 'version': 2}
        self.assertEqual(self.post('school-offer', 'student', **body), (403, {'error': 'Only an admin of the school or the owner of the trip can do this'}))
        self.assertEqual(self.post('school-offer', 'outsider', **body), (404, {'error': 'School not found'}))
        # An instructor who does not own the trip reads it, and does not change it.
        self.add(school, 'second', 'Ion Other', ['instructor'])
        self.assertEqual(self.post('school-offer', 'second', **body)[0], 403)
        other = self.trip(school, 'second')['offer']
        self.assertEqual((other['manage'], [b['name'] for b in other['fleet']]), (False, ['Pelican']))
        # A change made on an old reading is refused.
        self.assertEqual(self.post('school-offer', 'admin', **{**body, 'version': 1}), (409, {'error': 'Someone else changed this trip. Read it again.'}))
        self.assertEqual(self.trip(school)['offer']['price'], 800)

    def test_what_is_offered_is_checked(self):
        school = self.ready()
        lead = self.person_of(school, 'Sam Student')['id']
        base = {'school': school, 'host': self.teacher, 'id': PLAN, 'open': True, 'price': 790, 'deposit': 200, 'currency': 'EUR', 'boats': BOATS, 'version': 1}
        for bad in ({'price': -1}, {'price': 1.5}, {'price': 10**7}, {'price': True}, {'deposit': 800}, {'deposit': -1}, {'currency': 'eur'}, {'currency': 'EURO'}, {'currency': 7}, {'open': 1},
                    {'boats': 'x'}, {'boats': [BOATS[0]] * 13}, {'boats': [{**BOATS[0], 'berths': 0}]}, {'boats': [{**BOATS[0], 'berths': 21}]}, {'boats': [{**BOATS[0], 'berths': '2'}]},
                    {'boats': [{**BOATS[0], 'name': 'x' * 61}]}, {'boats': [{**BOATS[0], 'model': 7}]}, {'boats': [{**BOATS[0], 'extra': 1}]}, {'boats': [{'name': 'A'}]}, {'boats': [{**BOATS[0], 'id': 'x'}]},
                    {'version': '1'}, {'extra': 1}, {'host': 'x'}, {'id': 'x'}):
            self.assertEqual(self.post('school-offer', 'admin', **{**base, **bad})[0], 400, bad)
        self.assertEqual(self.post('school-offer', 'admin', **{**base, 'boats': [{**BOATS[0], 'lead': lead}]}), (409, {'error': 'A boat is led by an admin or an instructor of the school'}))
        self.assertEqual(self.post('school-offer', 'admin', **{**base, 'boats': [{**BOATS[0], 'lead': 'nobody'}]})[0], 409)
        self.assertEqual(self.post('school-offer', 'admin', **{**base, 'open': True, 'boats': []}), (409, {'error': 'Add a boat with places before opening the sign-ups'}))
        self.assertEqual(self.post('school-offer', 'admin', **{**base, 'id': SECOND}), (404, {'error': 'Trip not found'}))
        self.assertEqual(self.trip(school)['offer']['version'], 1, 'Nothing was changed by a refusal')

    def test_a_student_sees_an_open_trip_and_asks_for_a_place(self):
        school = self.staffed()
        self.plan('teacher')
        self.give(school)
        self.assertEqual(self.school('student', school)['trips'], [], 'A trip without open sign-ups is seen by its crew only')
        self.assertEqual(self.ask(school), (404, {'error': 'Trip not found'}))
        self.offer(school, open=False)
        self.assertEqual(self.school('student', school)['trips'], [])
        self.assertEqual(self.ask(school)[0], 404)
        self.offer(school, open=True)
        seen = self.trip(school, 'student')
        self.assertEqual((seen['name'], seen['owner'], seen['open']), ('Saronic week', self.teacher, False))
        self.assertEqual(seen['offer'], {'open': True, 'price': 790, 'deposit': 200, 'currency': 'EUR', 'places': 3, 'taken': 0, 'boats': 2, 'manage': False, 'mine': None})
        self.assertNotIn('SECRET', str(seen))
        status, data = self.ask(school)
        self.assertEqual(status, 200, data)
        self.assertEqual(self.trip(school, 'student')['offer']['mine'], {'state': 'asked', 'boat': '', 'lead': '', 'deposit': False, 'rest': False, 'confirmed': None})
        self.assertEqual(self.ask(school)[0], 200, 'Asking twice changes nothing')
        mine = self.signups(school)
        self.assertEqual([(x['name'], x['state'], x['boat'], x['deposit'], x['rest']) for x in mine.values()], [('Sam Student', 'asked', '', False, False)])
        self.assertEqual(mine['Sam Student']['member'], self.person_of(school, 'Sam Student')['id'])
        # The student takes the question back.
        self.assertEqual(self.ask(school, on=False)[0], 200)
        self.assertEqual((self.trip(school, 'student')['offer']['mine'], self.signups(school)), (None, {}))
        # Who is not a student of this school does not ask: staff, the owner, an outsider.
        self.assertEqual(self.ask(school, 'outsider'), (404, {'error': 'School not found'}))
        self.assertEqual(self.ask(school, 'teacher')[0], 409)
        self.assertEqual(self.ask(school, 'admin'), (403, {'error': 'Only a student of the school asks for a place'}))
        for bad in ({'on': 1}, {'host': 'x'}, {'id': 'x'}, {'extra': 1}):
            self.assertEqual(self.post('school-ask', 'student', **{'school': school, 'host': self.teacher, 'id': PLAN, 'on': True, **bad})[0], 400, bad)

    def test_a_place_is_given_on_a_boat_while_it_has_room(self):
        school = self.ready()
        for who in ('student', 'second', 'third'):
            self.assertEqual(self.ask(school, who)[0], 200)
        self.assertEqual(self.place(school, 'Sam Student', boat=1)[0], 200)
        self.assertEqual(self.place(school, 'Ana Second', boat=1), (409, {'error': 'That boat is full'}))
        self.assertEqual(self.place(school, 'Ana Second', boat=0, who='teacher')[0], 200, 'The owner of the trip gives places too')
        self.assertEqual(self.place(school, 'Dan Third', state='waiting')[0], 200)
        seen = self.trip(school)['offer']
        self.assertEqual((seen['places'], seen['taken'], [b['taken'] for b in seen['fleet']]), (3, 2, [1, 1]))
        self.assertEqual({k: (v['state'], v['boat']) for k, v in self.signups(school).items()}, {'Sam Student': ('in', seen['fleet'][1]['id']), 'Ana Second': ('in', seen['fleet'][0]['id']), 'Dan Third': ('waiting', '')})
        # The student reads their own place: the boat and who leads it. Never the other students.
        lead = self.person_of(school, 'Maria Coach')['id']
        self.offer(school, boats=[{**seen['fleet'][0], 'lead': lead}, seen['fleet'][1]])
        mine = self.trip(school, 'second')['offer']
        self.assertEqual(mine['mine'], {'state': 'in', 'boat': 'Pelican', 'lead': 'Maria Coach', 'deposit': False, 'rest': False, 'confirmed': None})
        self.assertEqual(self.trip(school, 'student')['offer']['mine']['boat'], 'Boat to be named')
        self.assertNotIn('signups', mine)
        self.assertNotIn('fleet', mine)
        self.assertNotIn('Sam', str(self.school('second', school)))
        # Moving to the other boat frees the first; a boat that people hold is not made smaller or taken away.
        self.assertEqual(self.place(school, 'Sam Student', boat=0)[0], 200)
        self.assertEqual([b['taken'] for b in self.trip(school)['offer']['fleet']], [2, 0])
        fleet = self.trip(school)['offer']['fleet']
        self.assertEqual(self.offer(school, expect=409, boats=[{**fleet[0], 'berths': 1}, fleet[1]]), {'error': 'Pelican holds 2 people. Move them before taking places away.'})
        self.assertEqual(self.offer(school, expect=409, boats=[fleet[1]])['error'], 'Pelican holds 2 people. Move them before taking places away.')
        # A person with a place does not withdraw on their own; the school takes them off.
        self.assertEqual(self.ask(school, 'student', on=False), (409, {'error': 'You have a place on this trip. Ask the school to take you off.'}))
        self.assertEqual(self.place(school, 'Sam Student', state='out')[0], 200)
        self.assertNotIn('Sam Student', self.signups(school))
        # The school can also place a member who never asked, and not the owner of the trip or a stranger.
        self.assertEqual(self.place(school, 'Sam Student', boat=1)[0], 200)
        self.assertEqual(self.place(school, 'Maria Coach', boat=1), (409, {'error': 'The owner of the trip is aboard already'}))
        self.assertEqual(self.place(school, 'Sam Student', boat=1)[0], 200, 'A person does not stand in their own way on a full boat')
        base = {'school': school, 'host': self.teacher, 'id': PLAN, 'member': self.person_of(school, 'Dan Third')['id'], 'state': 'in', 'boat': fleet[1]['id']}
        self.assertEqual(self.post('school-place', 'student', **base)[0], 403)
        self.assertEqual(self.post('school-place', 'outsider', **base)[0], 404)
        self.assertEqual(self.post('school-place', 'admin', **{**base, 'member': 'nobody'})[0], 404)
        self.assertEqual(self.post('school-place', 'admin', **{**base, 'boat': 'none'}), (409, {'error': 'Choose a boat of this trip'}))
        for bad in ({'state': 'asked'}, {'state': 'x'}, {'boat': 7}, {'extra': 1}, {'state': 'waiting'}):
            self.assertEqual(self.post('school-place', 'admin', **{**base, **bad})[0], 400, bad)

    def test_payments_are_recorded_by_who_runs_the_trip_and_read_by_the_person(self):
        school = self.ready()
        self.ask(school)
        self.assertEqual(self.paid(school, 'Sam Student', True, False), (409, {'error': 'Give this person a place first'}))
        self.place(school, 'Sam Student')
        self.assertEqual(self.paid(school, 'Sam Student', False, True), (409, {'error': 'Record the deposit first'}))
        self.assertEqual(self.paid(school, 'Sam Student', True, False)[0], 200)
        self.assertEqual(self.trip(school, 'student')['offer']['mine'], {'state': 'in', 'boat': 'Pelican', 'lead': '', 'deposit': True, 'rest': False, 'confirmed': None})
        self.assertEqual(self.paid(school, 'Sam Student', True, True, who='teacher')[0], 200)
        self.assertEqual((self.signups(school)['Sam Student']['deposit'], self.signups(school)['Sam Student']['rest']), (True, True))
        # Another instructor sees who is aboard, never who paid. A student and an outsider record nothing.
        self.add(school, 'outsider', 'Ion Other', ['instructor'])
        other = self.trip(school, 'outsider')['offer']
        self.assertEqual([(x['name'], x['state']) for x in other['signups']], [('Sam Student', 'in')])
        self.assertTrue(all('deposit' not in x and 'rest' not in x for x in other['signups']))
        self.assertEqual(self.paid(school, 'Sam Student', False, False, who='outsider')[0], 403)
        self.assertEqual(self.paid(school, 'Sam Student', False, False, who='student')[0], 403)
        self.assertEqual(self.paid(school, 'Sam Student', False, False, who='second')[0], 403)
        # A person with a recorded payment is not taken off by a slip.
        self.assertEqual(self.place(school, 'Sam Student', state='out'), (409, {'error': 'A payment is recorded for this person. Clear it first.'}))
        self.assertEqual(self.paid(school, 'Sam Student', False, False)[0], 200)
        self.assertEqual(self.place(school, 'Sam Student', state='out')[0], 200)
        base = {'school': school, 'host': self.teacher, 'id': PLAN, 'member': self.person_of(school, 'Sam Student')['id'], 'deposit': True, 'rest': False}
        for bad in ({'deposit': 1}, {'rest': 'yes'}, {'extra': 1}, {'member': 7}):
            self.assertEqual(self.post('school-paid', 'admin', **{**base, **bad})[0], 400, bad)
        # Without a deposit in the price, the whole sum is one payment.
        self.offer(school, deposit=0)
        self.place(school, 'Sam Student')
        self.assertEqual(self.paid(school, 'Sam Student', False, True)[0], 200)

    def test_sign_ups_close_when_the_trip_leaves_or_someone_says_so(self):
        school = self.ready()
        self.assertEqual(self.ask(school)[0], 200)
        self.offer(school, open=False)
        self.assertEqual(self.ask(school, 'second'), (404, {'error': 'Trip not found'}))
        self.assertEqual(self.trip(school, 'student')['offer']['open'], False, 'Who asked still sees the trip')
        self.assertIsNone(self.trip(school, 'second'))
        self.offer(school, open=True)
        self.plan('teacher', start=GONE, end=LATER, version=1)
        self.assertEqual(self.trip(school)['offer']['open'], False, 'A trip that left takes no more sign-ups')
        self.assertIsNone(self.trip(school, 'second'))
        self.assertEqual(self.ask(school, 'second')[0], 404)
        self.assertEqual(self.offer(school, expect=409, open=True), {'error': 'This trip has already left. Its sign-ups are closed.'})
        # What is recorded can still be corrected after departure.
        self.assertEqual(self.place(school, 'Sam Student')[0], 200)
        self.assertEqual(self.paid(school, 'Sam Student', True, False)[0], 200)

    def test_a_trip_with_people_stays_in_the_school(self):
        school = self.ready()
        self.ask(school)
        self.assertEqual(self.give(school, on=False), (409, {'error': 'People are signed up for this trip. Take them off first.'}))
        self.assertEqual(self.post('school-untrip', 'admin', school=school, host=self.teacher, id=PLAN)[0], 409)
        self.assertEqual(self.ask(school, on=False)[0], 200)
        self.assertEqual(self.give(school, on=False)[0], 200)
        with self.app.db() as c:
            self.assertEqual(c.execute('SELECT count(*) FROM school_offers').fetchone()[0], 0, 'The offer goes with the trip')
        # Given again, it starts with nothing offered.
        self.assertEqual(self.give(school)[0], 200)
        self.assertIsNone(self.trip(school)['offer'])

    def test_who_leaves_takes_their_sign_ups_along(self):
        school = self.ready()
        self.ask(school)
        self.ask(school, 'second')
        self.place(school, 'Ana Second')
        self.assertEqual(self.post('school-leave', 'student', school=school)[0], 200)
        self.assertEqual(list(self.signups(school)), ['Ana Second'])
        self.assertEqual(self.post('school-remove', 'admin', school=school, member=self.person_of(school, 'Ana Second')['id'])[0], 200)
        self.assertEqual(self.signups(school), {})
        # The owner of a trip with people on its list does not take it out of the school by leaving, by being removed,
        # or by a change of role: the list and what was recorded as paid would go with it.
        self.ask(school, 'third')
        self.place(school, 'Dan Third')
        self.paid(school, 'Dan Third', True, False)
        refusal = (409, {'error': 'People are signed up for a trip this person planned. Take them off that trip first.'})
        coach = self.person_of(school, 'Maria Coach')['id']
        self.assertEqual(self.post('school-leave', 'teacher', school=school), refusal)
        self.assertEqual(self.post('school-remove', 'admin', school=school, member=coach), refusal)
        self.assertEqual(self.post('school-roles', 'admin', school=school, member=coach, roles=['student']), refusal)
        self.assertEqual((self.person_of(school, 'Maria Coach')['roles'], self.signups(school)['Dan Third']['deposit']), (['instructor'], True), 'Nothing was changed')
        self.paid(school, 'Dan Third', False, False)
        self.place(school, 'Dan Third', state='out')
        self.assertEqual(self.post('school-leave', 'teacher', school=school)[0], 200)
        self.assertEqual(self.school('admin', school)['trips'], [])
        with self.app.db() as c:
            self.assertEqual([c.execute('SELECT count(*) FROM ' + t).fetchone()[0] for t in ('school_offers', 'school_signups')], [0, 0])

    def test_what_was_sailed_keeps_its_list(self):
        school = self.ready()
        self.ask(school)
        self.place(school, 'Sam Student')
        self.paid(school, 'Sam Student', True, True)
        self.sail()
        self.assertEqual(self.post('school-leave', 'student', school=school)[0], 200)
        kept = self.signups(school)['Sam Student']
        self.assertEqual((kept['state'], kept['deposit'], kept['rest'], kept['member']), ('in', True, True, None), 'The record of a sailed trip stays, without a way to the person')
        self.assertEqual(self.seen('student')['schools'], [])

    def test_schools_and_trips_are_apart(self):
        school = self.ready()
        other = self.make('Second School', 'Adrian')
        self.add(other, 'outsider', 'Out Sider', ['student'])
        # A student of another school neither sees nor asks, even with the right numbers.
        self.assertEqual(self.post('school-ask', 'outsider', school=other, host=self.teacher, id=PLAN, on=True), (404, {'error': 'Trip not found'}))
        self.assertEqual(self.post('school-ask', 'outsider', school=school, host=self.teacher, id=PLAN, on=True), (404, {'error': 'School not found'}))
        base = {'host': self.teacher, 'id': PLAN, 'open': True, 'price': 1, 'deposit': 0, 'currency': 'EUR', 'boats': BOATS, 'version': 1}
        self.assertEqual(self.post('school-offer', 'admin', school=other, **base), (404, {'error': 'Trip not found'}))
        self.assertEqual(self.trip(school)['offer']['price'], 790)
        # A member of this school cannot be placed through the other one.
        self.assertEqual(self.post('school-place', 'admin', school=other, host=self.teacher, id=PLAN, member=self.person_of(school, 'Sam Student')['id'], state='waiting', boat='')[0], 404)
        # Deleting a school takes its offers and lists, and nothing else.
        self.ask(school)
        for name in ('Sam Student', 'Ana Second', 'Dan Third', 'Maria Coach'):
            self.assertEqual(self.post('school-remove', 'admin', school=school, member=self.person_of(school, name)['id'])[0], 200, name)
        self.assertEqual(self.post('school-delete', 'admin', school=school)[0], 200)
        with self.app.db() as c:
            self.assertEqual([c.execute('SELECT count(*) FROM ' + t).fetchone()[0] for t in ('school_offers', 'school_signups')], [0, 0])
            self.assertEqual(c.execute('SELECT count(*) FROM plans WHERE uid=?', (self.teacher,)).fetchone()[0], 1, 'The plan stays with its owner')

    def test_a_student_reads_no_name_from_the_crew_list_of_a_trip(self):
        school = self.staffed()
        self.add(school, 'second', 'Ana Second', ['student'])
        self.add(school, 'third', 'Ion Other', ['instructor'])
        self.plan('teacher', crew=[{'name': 'Private Guest', 'role': 'Skipper'}, {'name': 'Sam Student', 'role': 'Skipper'}, {'name': 'Maria Coach', 'role': 'Skipper'}])
        self.give(school)
        other = self.person_of(school, 'Ion Other')['id']
        self.offer(school, boats=[{**BOATS[0], 'lead': other}, {**BOATS[1], 'lead': other}])
        seen = self.trip(school, 'second')
        self.assertEqual((seen['lead'], seen['people']), (['Ion Other'], 0), 'Who of the staff leads a boat, and nothing from the crew list')
        self.assertNotIn('Private Guest', str(self.school('second', school)))
        self.assertNotIn('Sam Student', str(self.school('second', school)))
        self.assertEqual(self.trip(school, 'admin')['lead'], ['Private Guest', 'Sam Student', 'Maria Coach'], 'Staff read the card as before')
        # Someone who no longer teaches is no longer named as leading a boat, to anyone, and the boats can be saved as read.
        self.ask(school, 'second')
        self.place(school, 'Ana Second')
        self.assertEqual(self.trip(school, 'second')['offer']['mine']['lead'], 'Ion Other')
        self.assertEqual(self.post('school-roles', 'admin', school=school, member=other, roles=['student'])[0], 200)
        self.assertEqual((self.trip(school, 'second')['offer']['mine']['lead'], self.trip(school, 'second')['lead']), ('', []))
        fleet = self.trip(school)['offer']['fleet']
        self.assertEqual([(b['lead'], b['leadName']) for b in fleet], [('', ''), ('', '')])
        self.offer(school, boats=fleet)

    def test_who_runs_a_trip_is_staff_today(self):
        school = self.ready()
        self.ask(school)
        self.place(school, 'Sam Student')
        self.paid(school, 'Sam Student', True, False)
        self.sail()
        coach = self.person_of(school, 'Maria Coach')['id']
        self.assertEqual(self.post('school-roles', 'admin', school=school, member=coach, roles=['student'])[0], 200, 'A sailed trip stays in the season')
        mine = self.trip(school, 'teacher')['offer']
        self.assertEqual((mine['manage'], 'signups' in mine, 'fleet' in mine, 'version' in mine), (False, False, False, False), 'The owner who no longer teaches reads no list and no payment')
        self.assertEqual(self.paid(school, 'Sam Student', True, True, who='teacher')[0], 403)
        self.assertEqual(self.place(school, 'Sam Student', state='waiting', who='teacher')[0], 403)
        self.assertEqual(self.offer(school, 'admin', expect=409, open=True, boats=self.trip(school)['offer']['fleet'])['error'], 'This trip has already left. Its sign-ups are closed.')
        self.assertEqual(self.trip(school)['offer']['ownerMember'], coach)

    def test_a_full_trip_takes_names_for_the_waiting_list(self):
        school = self.ready(boats=[{**BOATS[0], 'berths': 1}])
        self.ask(school)
        self.place(school, 'Sam Student')
        self.assertEqual(self.ask(school, 'second')[0], 200)
        self.assertEqual(self.trip(school, 'second')['offer']['mine']['state'], 'waiting')
        # A recorded payment is cleared before the person leaves their place, in every way out of it.
        self.paid(school, 'Sam Student', True, False)
        refusal = (409, {'error': 'A payment is recorded for this person. Clear it first.'})
        self.assertEqual(self.place(school, 'Sam Student', state='waiting'), refusal)
        self.assertEqual(self.place(school, 'Sam Student', state='out'), refusal)
        # A price taken away afterwards does not lock the record in: it can still be cleared.
        self.offer(school, price=0, deposit=0, boats=self.trip(school)['offer']['fleet'])
        self.assertEqual(self.paid(school, 'Sam Student', False, False)[0], 200)
        self.assertEqual(self.place(school, 'Sam Student', state='waiting')[0], 200)
        self.assertEqual(self.paid(school, 'Sam Student', False, False)[0], 200, 'Clearing is always possible')
        self.assertEqual(self.paid(school, 'Sam Student', True, False), (409, {'error': 'Give this person a place first'}))

    def test_boat_ids_come_from_the_service(self):
        school = self.ready()
        fleet = self.trip(school)['offer']['fleet']
        forged = '923e4567-e89b-42d3-a456-426614174000'
        self.offer(school, boats=[fleet[0], {**fleet[0], 'name': 'Twin'}, {**BOATS[1], 'id': forged}])
        after = self.trip(school)['offer']['fleet']
        self.assertEqual(after[0]['id'], fleet[0]['id'])
        self.assertEqual(len({b['id'] for b in after}), 3, 'Two boats never share an id')
        self.assertNotIn(forged, [b['id'] for b in after], 'An id the service did not give is not kept')

    def test_a_trip_that_is_gone_takes_no_sign_up_and_a_closed_school_keeps_nothing(self):
        school = self.ready()
        with self.app.db() as c:
            c.execute('UPDATE users SET active=0 WHERE id=?', (self.teacher,))
        self.assertEqual(self.ask(school), (404, {'error': 'Trip not found'}), 'The plan of a disabled account is not shown, and takes no question')
        with self.app.db() as c:
            c.execute('UPDATE users SET active=1 WHERE id=?', (self.teacher,))
            c.execute('DELETE FROM plans WHERE uid=? AND id=?', (self.teacher, PLAN))
        self.assertEqual(self.ask(school), (404, {'error': 'Trip not found'}))
        with self.app.db() as c:
            self.assertEqual(c.execute('SELECT count(*) FROM school_signups').fetchone()[0], 0)
        # An admin alone in a school, with a trip of their own on offer, closes it: nothing of the offer stays.
        own = self.make('Solo School')
        self.plan('admin', SECOND, name='Solo week')
        self.assertEqual(self.post('school-trip', 'admin', school=own, id=SECOND, on=True)[0], 200)
        self.assertEqual(self.post('school-offer', 'admin', school=own, host=self.admin, id=SECOND, open=True, price=10, deposit=0, currency='EUR', boats=BOATS, version=0)[0], 200)
        self.assertEqual(self.post('school-delete', 'admin', school=own)[0], 200)
        with self.app.db() as c:
            self.assertEqual(c.execute('SELECT count(*) FROM school_offers WHERE school=?', (own,)).fetchone()[0], 0)

    def test_a_member_with_no_role_the_school_knows_asks_for_nothing(self):
        """No request writes such a line. A trip that takes sign-ups is not in their list, so it is not there when they
        ask about a place either: the list and the question go by one rule."""
        school = self.ready()
        with self.app.db() as c:
            c.execute("UPDATE school_members SET roles='captain' WHERE school=? AND uid=?", (school, self.second))
        self.assertEqual(self.school('second', school)['trips'], [])
        self.assertEqual(self.ask(school, 'second'), (404, {'error': 'Trip not found'}))
        self.assertEqual(self.ask(school, 'second', on=False), (404, {'error': 'Trip not found'}))
        # Staff and students are answered as before.
        self.assertEqual(self.ask(school, 'admin')[1], {'error': 'Only a student of the school asks for a place'})
        self.assertEqual(self.ask(school, 'third')[0], 200)

    def test_limits_and_tables(self):
        import school_places as module
        with self.app.db() as c:
            names = {r['name'] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        self.assertTrue({'school_offers', 'school_signups'} <= names)
        school = self.ready()
        most, module.MOST_SIGNUPS = module.MOST_SIGNUPS, 1
        try:
            self.assertEqual(self.ask(school)[0], 200)
            self.assertEqual(self.ask(school, 'second'), (409, {'error': 'The list of this trip is full'}))
        finally:
            module.MOST_SIGNUPS = most
        self.app.init()
        self.assertEqual(list(self.signups(school)), ['Sam Student'], 'Starting again keeps everything')
        # A trip deleted by its owner leaves no list behind once the season is tidied.
        with self.app.db() as c:
            c.execute('DELETE FROM plans WHERE uid=? AND id=?', (self.teacher, PLAN))
        self.assertEqual(self.school('student', school)['trips'], [])
        self.plan('teacher', SECOND, name='Second week')
        self.assertEqual(self.give(school, ident=SECOND)[0], 200)
        with self.app.db() as c:
            self.assertEqual([c.execute('SELECT count(*) FROM ' + t).fetchone()[0] for t in ('school_offers', 'school_signups')], [0, 0])


if __name__ == '__main__':
    unittest.main()
