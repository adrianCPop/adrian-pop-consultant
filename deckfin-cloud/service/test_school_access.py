"""Sailing schools: who may read and do what, in one place.

What the roles of who asks let them do is a small function in school_access.py
that reads no database. This file is the table of those rules, the lookups
that stand beside them, and a search of the other school files for the usual
ways of deciding on a role there. The search is a net, not a proof: it knows
the ways listed in FOOLS below and whatever looks like them.
"""
import json
import pathlib
import re
import sqlite3
import unittest
from datetime import date, timedelta
from unittest import mock

import adventures  # noqa: F401  First: it loads the school code in its order.
import school
import school_access as access
import school_places
import school_record

OWNER, LEAD_MEMBER = 20, 'member-lead'


def me(uid, *roles, member=None):
    return access.reach({'uid': uid, 'id': member or f'member-{uid}', 'school': 'school-1', 'roles': ','.join(roles)})


ADMIN = me(10, 'admin')
OWNS = me(OWNER, 'instructor')
LEADS = me(30, 'instructor', member=LEAD_MEMBER)
TEACHES = me(40, 'instructor')
STUDENT = me(50, 'student')
BOTH = me(60, 'admin', 'student')
ONCE_OWNER = me(OWNER, 'student')
ONCE_LEAD = me(30, 'student', member=LEAD_MEMBER)
EVERYONE = {'admin': ADMIN, 'owns': OWNS, 'leads': LEADS, 'teaches': TEACHES, 'student': STUDENT, 'both': BOTH, 'once owner': ONCE_OWNER, 'once lead': ONCE_LEAD}


class AccessTests(unittest.TestCase):
    def who(self, rule):
        return {name for name, x in EVERYONE.items() if rule(x)}

    def test_what_a_person_is_in_a_school(self):
        self.assertEqual((ADMIN['admin'], ADMIN['staff'], ADMIN['student']), (True, True, False))
        self.assertEqual((TEACHES['admin'], TEACHES['staff'], TEACHES['student']), (False, True, False))
        self.assertEqual((STUDENT['admin'], STUDENT['staff'], STUDENT['student']), (False, False, True))
        self.assertEqual((BOTH['admin'], BOTH['staff'], BOTH['student']), (True, True, True))
        self.assertEqual((LEADS['uid'], LEADS['member'], LEADS['school']), (30, LEAD_MEMBER, 'school-1'))

    def test_who_runs_a_trip(self):
        """Its boats, places, price and payments: an admin of the school, or the owner while they are staff."""
        self.assertEqual(self.who(lambda x: access.runs(x, OWNER)), {'admin', 'owns', 'both'})

    def test_who_leads_a_boat(self):
        """Whoever is named on it, while they are staff."""
        self.assertEqual(self.who(lambda x: access.leads(x, LEAD_MEMBER)), {'leads'})
        self.assertEqual(self.who(lambda x: access.leads(x, '')), set(), 'A boat nobody leads is led by nobody')

    def test_who_speaks_for_the_school_about_a_person(self):
        """Miles and skills: who runs the trip or leads the boat of that person, after the trip left, for someone
        with a place who is still in the school. Never about themselves."""
        said = lambda x, them=50, **facts: access.on_record(x, OWNER, LEAD_MEMBER, them, **{'gone': True, 'placed': True, 'member': True, **facts})
        self.assertEqual(self.who(lambda x: said(x)['signs']), {'admin', 'owns', 'leads', 'both'})
        self.assertEqual(self.who(lambda x: said(x)['reads']), {'admin', 'owns', 'leads', 'both'})
        for fact in ('gone', 'placed', 'member'):
            self.assertEqual(self.who(lambda x: said(x, **{fact: False})['signs']), set(), fact)
            # Who runs the trip still reads what stands; the lead of a boat reads only where they may speak.
            self.assertEqual(self.who(lambda x: said(x, **{fact: False})['reads']), {'admin', 'owns', 'both'}, fact)
        for x in (ADMIN, OWNS, LEADS, BOTH):
            self.assertEqual(said(x, them=x['uid']), {'signs': False, 'reads': False, 'sheet': False}, 'Nobody signs or reads their own line on the list')
        # The sheet of skills: a trip that has left and a person who had a place, for who reads the figures.
        self.assertEqual(self.who(lambda x: said(x)['sheet']), {'admin', 'owns', 'leads', 'both'})
        self.assertEqual(self.who(lambda x: said(x, gone=False)['sheet']), set())
        self.assertEqual(self.who(lambda x: said(x, placed=False)['sheet']), set())
        self.assertEqual(self.who(lambda x: said(x, member=False)['sheet']), {'admin', 'owns', 'both'}, 'Who runs the trip still reads the sheet of someone who left the school')
        self.assertEqual(self.who(access.speaks), {'admin', 'owns', 'leads', 'teaches', 'both'})
        self.assertEqual(self.who(lambda x: access.vouches(x, OWNER, LEAD_MEMBER)), {'admin', 'owns', 'leads', 'both'})
        self.assertEqual(self.who(lambda x: access.vouches(x, OWNER, '')), {'admin', 'owns', 'both'})

    def test_who_changes_a_line_someone_marked(self):
        self.assertEqual(self.who(lambda x: access.corrects(x, 40)), {'admin', 'teaches', 'both'})

    def test_who_reads_the_card_of_a_trip(self):
        facts = lambda **f: {'aboard': False, 'listed': False, 'taking': False, **f}
        self.assertEqual(self.who(lambda x: access.sees_trip(x, **facts())), {'admin', 'owns', 'leads', 'teaches', 'both'})
        self.assertEqual(self.who(lambda x: access.sees_trip(x, **facts(taking=True))), set(EVERYONE), 'Open sign-ups show the card to every student')
        self.assertEqual(self.who(lambda x: access.sees_trip(x, **facts(listed=True))), set(EVERYONE))
        self.assertEqual(self.who(lambda x: access.sees_trip(x, **facts(aboard=True))), set(EVERYONE))
        # The account that owns it is said only to who can act with it.
        self.assertEqual(self.who(lambda x: access.knows_owner(x, **facts())), {'admin', 'both'})
        self.assertEqual(self.who(lambda x: access.knows_owner(x, **facts(taking=True))), set(EVERYONE))
        self.assertEqual(self.who(lambda x: access.knows_owner(x, **facts(listed=True))), set(EVERYONE), 'Someone on the list withdraws after the sign-ups closed')
        self.assertEqual(self.who(lambda x: access.knows_owner(x, **facts(aboard=True))), set(EVERYONE))
        # The crew list of the trip is its crew's and the staff's.
        self.assertEqual(self.who(lambda x: access.reads_crew(x, False)), {'admin', 'owns', 'leads', 'teaches', 'both'})
        self.assertEqual(self.who(lambda x: access.reads_crew(x, True)), set(EVERYONE))

    def test_a_member_with_no_role_the_school_knows(self):
        """No request writes such a line. If one is ever kept, it reads and asks nothing: a trip that takes sign-ups
        is not there for them, in the list of the school and when they ask about a place alike."""
        nobody = me(80, 'captain')
        self.assertEqual((nobody['roles'], nobody['admin'], nobody['staff'], nobody['student']), ([], False, False, False))
        self.assertFalse(access.sees_trip(nobody, aboard=False, listed=False, taking=True))
        self.assertTrue(access.sees_trip(nobody, aboard=False, listed=True, taking=False), 'Their own line on a list is still theirs')
        self.assertFalse(access.asks(nobody) or access.speaks(nobody) or access.gives(nobody) or access.runs(nobody, 80))

    def test_who_reads_the_people_of_a_school(self):
        self.assertEqual(self.who(lambda x: access.sees_person(x, False, ['student'])), {'admin', 'owns', 'leads', 'teaches', 'both'}, 'A student does not read the other students')
        self.assertEqual(self.who(lambda x: access.sees_person(x, False, ['instructor'])), set(EVERYONE))
        self.assertEqual(self.who(lambda x: access.sees_person(x, True, ['student'])), set(EVERYONE))
        self.assertEqual(self.who(access.reads_contacts), {'admin', 'both'})
        self.assertEqual(self.who(access.reads_lists), {'admin', 'owns', 'leads', 'teaches', 'both'})
        self.assertEqual(self.who(access.gives), {'admin', 'owns', 'leads', 'teaches', 'both'})
        self.assertEqual(self.who(access.asks), {'student', 'both', 'once owner', 'once lead'})

    def test_roles_of_someone_else(self):
        self.assertEqual(access.split('student,admin,captain'), ['admin', 'student'], 'In the order of the list, and nothing unknown')
        self.assertEqual(access.role_list(['student', 'instructor']), ['instructor', 'student'])
        for bad in ([], ['captain'], ['admin', 'admin'], 'admin', None):
            with self.assertRaises(ValueError):
                access.role_list(bad)
        self.assertEqual((access.admin_in(['instructor']), access.staff_in(['instructor']), access.student_in(['instructor'])), (False, True, False))
        self.assertEqual(access.with_admin(['student']), ['admin', 'student'])
        self.assertEqual(access.with_admin(['admin', 'instructor']), ['admin', 'instructor'])
        self.assertEqual(access.split(access.FOUNDER), ['admin'], 'Who creates a school runs it')

    def test_the_administrator_of_deckfin_is_not_a_role_in_a_school(self):
        self.assertTrue(access.administrator({'role': 'admin'}))
        self.assertFalse(access.administrator({'role': 'member'}))

    def test_every_rule_is_asked_from_one_place(self):
        """No other file of the school code decides on a role of who asks."""
        files = sorted(p for p in HERE.glob('school*.py') if p.name != 'school_access.py')
        self.assertEqual([p.name for p in files], ['school.py', 'school_places.py', 'school_record.py'], 'A new school file is searched too: name it here')
        for path in files:
            code = path.read_text()
            # The text of a module, without its opening description.
            code = code[code.index('"""', 3) + 3:]
            lines = code.split('\n')
            found = [line.strip()[:120] for line in lines if ALONE.search(line)]
            self.assertEqual(found, [], f'{path.name} decides on a role by itself')
            # Where the roles of someone else are weighed: whether the school keeps an admin, and who may lead a boat.
            self.assertEqual(sum(bool(OTHERS.search(line)) for line in lines), WEIGHED.get(path.name, 0), f'{path.name} weighs the roles of other people in a new place')
        for fool in FOOLS:
            self.assertTrue(ALONE.search(fool), fool)
        for fine in FINE:
            self.assertFalse(ALONE.search(fine), fine)

    def test_the_page_asks_one_place_too(self):
        """What the page offers to whom is said once, in ui/school.js. The other two files of the school take it from there.
        It only spares a refused press: the rules above are what holds."""
        ui = HERE.parent / 'ui'
        names = sorted(p.name for p in ui.glob('school*.js'))
        self.assertEqual(names, ['school.js', 'schoolplaces.js', 'schoolrecord.js'], 'A new school file of the page is searched too: name it here')
        for name in names:
            found = [line.strip() for line in (ui / name).read_text().split('\n') if PAGE.search(line)]
            # In school.js: the line that says what a role offers, the count of people by role, and the role ticked for a new invitation.
            allowed = PAGE_LINES if name == 'school.js' else ()
            self.assertEqual([line[:90] for line in found if not any(line.startswith(start) for start in allowed)], [], f'{name} looks at a role by itself')
            self.assertEqual(len(found), len(allowed), name)
        core = (ui / 'school.js').read_text()
        for rule in ('teaches=', 'staff=', 'adminOf=', 'studentOf=', 'leadersOf=', 'runs='):
            self.assertEqual(core.count(rule), 1, rule)
        for fool in ("if(s.roles.includes('admin'))", 's.roles?.includes(`student`)', "s.roles[0]==='x'", 'p.roles .some(r=>r)'):
            self.assertTrue(PAGE.search(fool), fool)
        self.assertFalse(PAGE.search("who.append(...free.map(p=>new Option(p.name+' · '+roleNames(p.roles),p.id)))"))


HERE = pathlib.Path(__file__).resolve().parent
# The usual ways of deciding on a role outside school_access.py.
ALONE = re.compile(r"""
      ['"](admin|instructor|student|staff)['"]                      # a role by its name
    | \b(STAFF|ROLES)\b                                             # the lists of roles
    | \bme\.get\( | reach\([^()]*\)\s*(\[|\.)                       # what reach() found, read apart from a rule
    | \bu\.get\(\s*['"]role | \bu\[['"]role['"]\]                   # the role of the account in Deckfin
    | (?i:\broles?\s+(NOT\s+)?(LIKE|GLOB)\b) | \brole\s*=\s*'       # roles weighed in a query
    | \[['"]roles['"]\]\s*(\.|==|!=|\bin\b|\bnot\b)                 # the kept roles, compared or cut by hand
    | \b(admin|staff|student)_in\([^)]*\b(me|mine)\b                # the roles of who asks, weighed apart from a rule
""", re.X)
OTHERS = re.compile(r'\b(admin|staff|student)_in\(')
WEIGHED = {'school.py': 4, 'school_places.py': 2}
FOOLS = ("if 'admin' not in roles:", "me['staff']", "u['role'] != 'admin'", 'any(r in STAFF for r in roles)', "reach(mine).get('admin')", "reach(mine)['admin']",
         "mine['roles'] == 'student'", "staff_in(me['roles'])", "admin_in(split(mine['roles']))", "WHERE roles LIKE '%instructor%'", "u.get('role')",
         "any(r == 'instructor' for r in me['roles'])", "{'instructor'} & set(me['roles'])", "mine['roles'].split(',')", "x.active=1 AND role='admin'", 'me.get(key)')
FINE = ("theirs = split(p['roles'])", "school = {'id': mine['school'], 'roles': me['roles'], 'people': people}", "if admin_in(split(them['roles'])) and not admin_in(roles):",
        "c.execute('UPDATE school_members SET roles=? WHERE id=?', (','.join(roles), them['id']))", "if data['role'] not in SAILING:", "raise Refused(403, 'Only a student of the school asks for a place')",
        "role=excluded.role,tidal=excluded.tidal", "if not runs(reach(mine), owner):")
PAGE = re.compile(r"""\.roles\s*(\?\.|\.|\[)|['"`](admin|instructor|student)['"`]""")
PAGE_LINES = ('const teaches=p=>p.roles.some(', 'const count=r=>s.people.filter(p=>p.roles.includes(r)).length', "nodes.push(adder(s),el('p',[many(s.people.length,'person')", "const form=el('form',''),name=el('input',''),set=boxes(['student'])")


class LookupTests(unittest.TestCase):
    """The lookups that stand beside the rules: who asks, and the facts of a trip."""

    def db(self):
        c = sqlite3.connect(':memory:')
        c.row_factory = sqlite3.Row
        c.executescript("""
            CREATE TABLE users(id INTEGER PRIMARY KEY,active INTEGER NOT NULL,role TEXT NOT NULL);
            CREATE TABLE school_members(id TEXT PRIMARY KEY,school TEXT NOT NULL,uid INTEGER NOT NULL,name TEXT NOT NULL,roles TEXT NOT NULL);
            CREATE TABLE adventure_members(owner INTEGER NOT NULL,adventure TEXT NOT NULL,uid INTEGER NOT NULL,revoked INTEGER NOT NULL);
            INSERT INTO users VALUES(1,1,'admin'),(2,1,'member'),(3,0,'admin'),(4,1,'member'),(5,0,'member');
            INSERT INTO school_members VALUES('m1','s',1,'Ann','admin'),('m2','s',2,'Ben','student'),('m5','s',5,'Eve','admin');
            INSERT INTO adventure_members VALUES(1,'trip',2,0),(1,'trip',4,1);
        """)
        self.addCleanup(c.close)
        return c

    def refused(self, status, message, call, *args):
        with self.assertRaises(adventures.Refused) as raised:
            call(*args)
        self.assertEqual((raised.exception.status, str(raised.exception)), (status, message))

    def test_who_asks(self):
        c = self.db()
        self.assertEqual(access.membership(c, {'id': 2}, 's')['name'], 'Ben')
        self.refused(404, 'School not found', access.membership, c, {'id': 4}, 's')
        self.refused(404, 'School not found', access.membership, c, {'id': 2}, 'other')
        self.refused(404, 'School not found', access.membership, c, {'id': 5}, 's')  # An account that is no longer in use.
        with self.assertRaises(ValueError):
            access.membership(c, {'id': 2}, 7)
        self.assertEqual(access.admin_of(c, {'id': 1}, 's')['name'], 'Ann')
        self.refused(403, 'Only an admin of the school can do this', access.admin_of, c, {'id': 2}, 's')
        self.assertEqual(access.person(c, 's', 'm2')['name'], 'Ben')
        self.refused(404, 'Person not found', access.person, c, 's', 'nobody')
        self.refused(404, 'Person not found', access.person, c, 's', 2)

    def test_a_school_keeps_someone_who_runs_it(self):
        c = self.db()
        self.assertTrue(access.run_by(c, 's'))
        self.assertFalse(access.run_by(c, 's', 'm1'), 'An admin whose account is no longer in use runs nothing')
        access.keep_an_admin(c, 's', 'm2')
        self.refused(409, 'Keep at least one admin in the school', access.keep_an_admin, c, 's', 'm1')

    def test_what_the_refusals_say(self):
        self.assertEqual(access.RUNS, 'Only an admin of the school or the owner of the trip can do this')
        self.assertEqual(access.CONFIRMS, 'Only an admin of the school, the owner of the trip or the instructor of that boat can confirm miles')

    def test_an_invitation_opens_an_account_only_from_the_administrator_of_deckfin(self):
        c = self.db()
        self.assertTrue(access.opens(c, {'issuer': 1}))
        self.assertFalse(access.opens(c, {'issuer': 2}), 'An admin of a school is not the administrator of Deckfin')
        self.assertFalse(access.opens(c, {'issuer': 3}), 'An administrator whose account is no longer in use opens nothing')

    def test_who_is_aboard(self):
        c = self.db()
        self.assertTrue(access.aboard(c, 1, 1, 'trip'), 'Its owner')
        self.assertTrue(access.aboard(c, 2, 1, 'trip'))
        self.assertFalse(access.aboard(c, 4, 1, 'trip'), 'Someone taken off the crew is not aboard')
        self.assertFalse(access.aboard(c, 2, 1, 'other'))

    def test_what_a_request_holds(self):
        access.exactly({'account': 'a', 'school': 1, 'on': True}, 'school', 'on')
        for bad in ({'school': 1}, {'school': 1, 'on': True, 'more': 1}, {}):
            with self.assertRaises(ValueError):
                access.exactly(bad, 'school', 'on')
        access.only({'account': 'a', 'school': 1}, 'school', 'name')
        with self.assertRaises(ValueError):
            access.only({'school': 1, 'more': 1}, 'school', 'name')

    def test_who_skippers(self):
        crew = [{'name': 'Ana', 'role': 'Co-Skipper'}, {'name': 'Bo', 'role': 'Crew'}, {'name': '', 'role': 'Skipper'}, {'name': 'Cy', 'role': 'Skipper'}, {'name': 'Di'}, 'someone']
        self.assertEqual(access.skippers(crew), ['Ana', 'Cy'])

    def test_when_a_trip_has_left(self):
        day = lambda n: (date.today() + timedelta(days=n)).isoformat()
        with mock.patch.object(adventures, 'entries', return_value=[]), mock.patch.object(adventures, 'planned') as planned:
            for start, gone in ((day(-1), True), (day(0), True), (day(1), False), ('', False)):
                planned.return_value = {'start': start}
                self.assertEqual(access.left(None, 1, 'trip'), gone, start)
            planned.return_value = None
            self.assertFalse(access.left(None, 1, 'trip'))
        with mock.patch.object(adventures, 'entries', return_value=[object()]), mock.patch.object(adventures, 'planned', return_value={'start': day(5)}):
            self.assertTrue(access.left(None, 1, 'trip'), 'A recorded leg says it sailed')

    def test_a_trip_kept_after_its_owner_left(self):
        """Its card is the one kept that day, and it has sailed: nothing is read from an account that is gone."""
        kept = {'name': 'Round the island', 'start': '2030-01-01'}
        t = {'card': json.dumps(kept), 'owner': 1, 'adventure': 'trip'}
        with mock.patch.object(access, 'card', side_effect=AssertionError), mock.patch.object(access, 'left', side_effect=AssertionError):
            self.assertEqual(access.kept_card(None, t), kept)
            self.assertTrue(access.has_left(None, t))
        t = {'card': '', 'owner': 1, 'adventure': 'trip'}
        with mock.patch.object(access, 'card', return_value={'name': 'Now'}) as card, mock.patch.object(access, 'left', return_value=False) as left:
            self.assertEqual(access.kept_card('c', t), {'name': 'Now'})
            self.assertFalse(access.has_left('c', t))
            card.assert_called_once_with('c', 1, 'trip')
            left.assert_called_once_with('c', 1, 'trip')


if __name__ == '__main__':
    unittest.main()
