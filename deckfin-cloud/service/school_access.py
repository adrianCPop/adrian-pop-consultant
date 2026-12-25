"""Sailing schools: who asks, and what their roles let them read and do.

What the roles of who asks let them do is decided in this file. The rest of
the school code (school.py, school_places.py, school_record.py) asks one of
these rules by name. It still reads the roles of other people in a few places,
through admin_in and staff_in below: whether the school keeps an admin, and
who may lead a boat. test_school_access.py holds the table of the rules, and
looks through the other files for the usual ways of deciding on a role there.

A rule is a small function that reads no database: it is given who asks, as
reach() describes them, and the facts of the case. Below the rules are the
lookups, which do read the database: they find who asks and the trip they ask
about, and refuse as if the thing did not exist when it is not theirs to see.
"""
import json
from datetime import date

import adventures
from adventures import Refused

ROLES = ('admin', 'instructor', 'student')
STAFF = ('admin', 'instructor')
ADMIN_ONLY = 'Only an admin of the school can do this'
RUNS = 'Only an admin of the school or the owner of the trip can do this'
CONFIRMS = 'Only an admin of the school, the owner of the trip or the instructor of that boat can confirm miles'
ONE_ADMIN = 'Keep at least one admin in the school'
# The roles, as they are kept, of who creates a school or takes over one they were not in.
FOUNDER = 'admin'


# Roles -------------------------------------------------------------------------
def role_list(value):
    if not isinstance(value, list) or not value or len(set(map(str, value))) != len(value) or any(r not in ROLES for r in value):
        raise ValueError()
    return [r for r in ROLES if r in value]


def split(roles):
    return [r for r in ROLES if r in roles.split(',')]


def admin_in(roles):
    return 'admin' in roles


def staff_in(roles):
    """An admin or an instructor: who may give a trip to the school and lead a boat."""
    return any(r in STAFF for r in roles)


def student_in(roles):
    return 'student' in roles


def with_admin(roles):
    """The same roles, and admin: for who takes over a school that nobody runs."""
    return [r for r in ROLES if r == 'admin' or r in roles]


def reach(line):
    """Who asks, from their own line in a school. Every rule below takes this."""
    roles = split(line['roles'])
    return {'uid': line['uid'], 'member': line['id'], 'school': line['school'], 'roles': roles,
            'admin': admin_in(roles), 'staff': staff_in(roles), 'student': student_in(roles)}


def administrator(u):
    """The administrator of Deckfin. That is a role of the account, not a role in a school: it creates a school and
    takes over one that nobody runs, and it reads nothing of a school it is not in."""
    return u['role'] == 'admin'


# The school and its people -----------------------------------------------------
def sees_person(me, is_me, their_roles):
    """Staff read everyone. A student reads who runs the school and who teaches, and their own line, not the other students."""
    return me['staff'] or is_me or staff_in(their_roles)


def reads_contacts(me):
    """The email of a person, whether their account is in use, and the invitations that wait: an admin only."""
    return me['admin']


def gives(me):
    """Who may put a trip of their own in the school."""
    return me['staff']


# A trip of the school ----------------------------------------------------------
def sees_trip(me, aboard, listed, taking):
    """Staff read the card of every trip. A student reads it when they are in its crew, when they are on its list,
    or while it takes sign-ups. The card and a question about a place go by this one rule: a trip someone does not
    read is not there for them when they ask about it."""
    return me['staff'] or aboard or listed or me['student'] and taking


def knows_owner(me, aboard, listed, taking):
    """The account that owns a trip is said only to who can act with it: to open the trip, to ask for a place, or to
    take it off the season."""
    return me['admin'] or aboard or listed or taking


def reads_crew(me, aboard):
    """Who skippers and how many are aboard comes from the crew list of the trip: it is its crew's and the staff's."""
    return me['staff'] or aboard


def asks(me):
    """Who may ask for a place on a trip that takes sign-ups."""
    return me['student']


def reads_lists(me):
    """The boats of a trip with who leads each, and who is on its list."""
    return me['staff']


def runs(me, owner):
    """Who runs a trip: its boats, places, price and what was paid. An admin of the school, or its owner while they are staff."""
    return me['admin'] or me['staff'] and owner == me['uid']


# The school's word about a person ----------------------------------------------
def speaks(me):
    """Only staff speak for the school at all."""
    return me['staff']


def leads(me, lead):
    """Whoever is named on a boat leads it, while they are staff. lead is the member id on the boat, or nothing."""
    return bool(lead) and me['staff'] and lead == me['member']


def vouches(me, owner, lead):
    """Who may confirm miles and mark skills for the people of a boat: who runs the trip, or who leads that boat."""
    return runs(me, owner) or leads(me, lead)


def on_record(me, owner, lead, them, gone, placed, member):
    """What this person may do with the school's word about one line of a trip's list.

    signs: confirm or take back miles and mark skills. That takes a trip that has left, a person with a place who is
    still in the school, and it is never about oneself.
    reads: the figures that were confirmed. Who may sign reads them, and who runs the trip keeps reading what stands
    after the person left the school.
    sheet: the skills of that person in this school, for a trip that has left and a person who had a place."""
    other = them != me['uid']
    signs = bool(gone and placed and member and other and vouches(me, owner, lead))
    reads = bool(signs or other and runs(me, owner))
    return {'signs': signs, 'reads': reads, 'sheet': bool(gone and placed and reads)}


def corrects(me, by_uid):
    """A line on the sheet says what one instructor saw, in their name. They change it, or an admin of the school does."""
    return me['admin'] or by_uid == me['uid']


# Who asks ----------------------------------------------------------------------
def membership(c, u, school):
    """The person's own line in a school, or refuse as if the school did not exist."""
    if not isinstance(school, str):
        raise ValueError()
    found = c.execute('SELECT m.* FROM school_members m JOIN users x ON x.id=m.uid WHERE m.school=? AND m.uid=? AND x.active=1', (school, u['id'])).fetchone()
    if not found:
        raise Refused(404, 'School not found')
    return found


def admin_of(c, u, school):
    mine = membership(c, u, school)
    if not reach(mine)['admin']:
        raise Refused(403, ADMIN_ONLY)
    return mine


def person(c, school, ident):
    found = c.execute('SELECT * FROM school_members WHERE school=? AND id=?', (school, ident)).fetchone() if isinstance(ident, str) else None
    if not found:
        raise Refused(404, 'Person not found')
    return found


def run_by(c, school, apart=''):
    """True while someone with an account in use runs the school."""
    return bool(c.execute("SELECT 1 FROM school_members m JOIN users x ON x.id=m.uid WHERE m.school=? AND m.id<>? AND x.active=1 AND (','||m.roles||',') LIKE '%,admin,%' LIMIT 1", (school, apart)).fetchone())


def keep_an_admin(c, school, leaving):
    """Refuse a change that would leave a school with nobody to run it."""
    if not run_by(c, school, leaving):
        raise Refused(409, ONE_ADMIN)


def opens(c, link):
    """Whoever issued an invitation is the administrator of Deckfin now, so it may also open a new account."""
    return c.execute("SELECT 1 FROM users WHERE id=? AND active=1 AND role='admin'", (link['issuer'],)).fetchone()


# What a request holds ----------------------------------------------------------
def only(data, *names):
    if set(data) - {'account', *names}:
        raise ValueError()


def exactly(data, *names):
    if set(data) - {'account'} != set(names):
        raise ValueError()


# A trip, as the school sees it -------------------------------------------------
def card(c, owner, ident):
    """The few facts of a trip a school may see, or None when the trip is gone."""
    rows = adventures.entries(c, owner, ident)
    if rows:
        logs = [r for _, r, _ in rows]
        days = sorted(r.get('date') or '' for r in logs)
        first = min(logs, key=lambda r: r.get('date') or '')
        last = max(logs, key=lambda r: r.get('date') or '')
        crew = first.get('crew') or []
        return {'name': first['sailingTrip']['name'], 'start': days[0], 'end': days[-1], 'from': first.get('from') or '', 'to': last.get('to') or '',
                'boat': first.get('boat') or '', 'lead': skippers(crew), 'people': len(crew), 'planned': False}
    plan = adventures.planned(c, owner, ident)
    if not plan:
        return None
    crew = plan.get('crew') or []
    return {'name': plan.get('name') or '', 'start': plan.get('start') or '', 'end': plan.get('end') or plan.get('start') or '', 'from': plan.get('from') or '', 'to': plan.get('to') or '',
            'boat': plan.get('boat') or '', 'lead': skippers(crew), 'people': len(crew), 'planned': True}


def skippers(crew):
    return [str(p.get('name') or '') for p in crew if isinstance(p, dict) and 'Skipper' in str(p.get('role') or '') and p.get('name')]


def left(c, owner, ident):
    """A trip has left once it has a recorded leg, or its first day is today or earlier."""
    if adventures.entries(c, owner, ident):
        return True
    plan = adventures.planned(c, owner, ident)
    start = (plan or {}).get('start') or ''
    return bool(start) and start <= date.today().isoformat()


def aboard(c, uid, owner, ident):
    return owner == uid or bool(c.execute('SELECT 1 FROM adventure_members WHERE owner=? AND adventure=? AND uid=? AND revoked=0', (owner, ident, uid)).fetchone())


def school_trip(c, school, owner, ident):
    """A trip of this school that can still be read, or refuse as if it did not exist."""
    t = c.execute('SELECT * FROM school_trips WHERE owner=? AND adventure=? AND school=?', (owner, ident, school)).fetchone()
    if not t or not (t['card'] or adventures.entries(c, owner, ident) or adventures.planned(c, owner, ident)):
        raise Refused(404, 'Trip not found')
    return t


def kept_card(c, t):
    """The card of a school trip: as it was kept when its owner left, or read now."""
    return json.loads(t['card']) if t['card'] else card(c, t['owner'], t['adventure'])


def has_left(c, t):
    """A trip kept as it was when its owner left has sailed. Any other has left once it has a leg or its first day came."""
    return bool(t['card']) or left(c, t['owner'], t['adventure'])
