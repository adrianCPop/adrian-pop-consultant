"""Sailing schools: people with roles, and the trips they give to the school.

A school is a link between accounts. It owns no logbook and no trip. A trip
stays with the account that planned it; its owner, an admin or an instructor
of the school, may give it to the school before it leaves. The school then
sees a short card of that trip and nothing else of that account.

A role in a school (admin, instructor, student) is separate from the role in
Deckfin (admin, member) and from the sailing role in a crew list. Being in a
school opens no trip: that still takes an invitation to the trip itself.
Only the fields built here ever reach another person.
"""
import json
import time
import uuid
from datetime import date

import adventures
from adventures import Refused, identifier, words

ROLES = ('admin', 'instructor', 'student')
STAFF = ('admin', 'instructor')
LINK_SECONDS = 7 * 86400
MOST_PEOPLE = 500
MOST_SCHOOLS = 20
ONE_ADMIN = 'Keep at least one admin in the school'


def init(c):
    c.executescript("""
  CREATE TABLE IF NOT EXISTS schools(id TEXT PRIMARY KEY,name TEXT NOT NULL,creator INTEGER NOT NULL REFERENCES users(id),created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS school_members(id TEXT PRIMARY KEY,school TEXT NOT NULL REFERENCES schools(id),uid INTEGER NOT NULL REFERENCES users(id),name TEXT NOT NULL,roles TEXT NOT NULL,joined INTEGER NOT NULL,UNIQUE(school,uid));
  CREATE TABLE IF NOT EXISTS school_links(hash TEXT PRIMARY KEY,id TEXT NOT NULL UNIQUE,school TEXT NOT NULL REFERENCES schools(id),name TEXT NOT NULL,roles TEXT NOT NULL,issuer INTEGER NOT NULL REFERENCES users(id),expires INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS school_trips(owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,school TEXT NOT NULL REFERENCES schools(id),added INTEGER NOT NULL,PRIMARY KEY(owner,adventure));
  CREATE INDEX IF NOT EXISTS school_trips_school ON school_trips(school);
  CREATE INDEX IF NOT EXISTS school_members_uid ON school_members(uid);
  """)


# Checks ----------------------------------------------------------------------
def only(data, *names):
    if set(data) - {'account', *names}:
        raise ValueError()


def role_list(value):
    if not isinstance(value, list) or not value or len(set(map(str, value))) != len(value) or any(r not in ROLES for r in value):
        raise ValueError()
    return [r for r in ROLES if r in value]


def split(roles):
    return [r for r in ROLES if r in roles.split(',')]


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
    if 'admin' not in split(mine['roles']):
        raise Refused(403, 'Only an admin of the school can do this')
    return mine


def person(c, school, ident):
    found = c.execute('SELECT * FROM school_members WHERE school=? AND id=?', (school, ident)).fetchone() if isinstance(ident, str) else None
    if not found:
        raise Refused(404, 'Person not found')
    return found


def keep_an_admin(c, school, leaving):
    """Refuse a change that would leave a school with nobody to run it."""
    others = c.execute("SELECT 1 FROM school_members m JOIN users x ON x.id=m.uid WHERE m.school=? AND m.id<>? AND x.active=1 AND (','||m.roles||',') LIKE '%,admin,%' LIMIT 1", (school, leaving)).fetchone()
    if not others:
        raise Refused(409, ONE_ADMIN)


# A trip, as the school sees it -----------------------------------------------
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
                'boat': first.get('boat') or '', 'lead': leads(crew), 'people': len(crew), 'planned': False}
    plan = adventures.planned(c, owner, ident)
    if not plan:
        return None
    crew = plan.get('crew') or []
    return {'name': plan.get('name') or '', 'start': plan.get('start') or '', 'end': plan.get('end') or plan.get('start') or '', 'from': plan.get('from') or '', 'to': plan.get('to') or '',
            'boat': plan.get('boat') or '', 'lead': leads(crew), 'people': len(crew), 'planned': True}


def leads(crew):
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


# Reading ---------------------------------------------------------------------
def view(c, u):
    """Every school this person is in, each as far as their roles reach."""
    schools = []
    for mine in c.execute('SELECT m.*,s.name AS school_name FROM school_members m JOIN schools s ON s.id=m.school WHERE m.uid=? ORDER BY s.name,s.id', (u['id'],)).fetchall():
        roles = split(mine['roles'])
        admin, staff = 'admin' in roles, any(r in STAFF for r in roles)
        people = []
        for p in c.execute('SELECT m.*,x.email,x.active FROM school_members m JOIN users x ON x.id=m.uid WHERE m.school=? ORDER BY m.joined,m.name', (mine['school'],)).fetchall():
            theirs = split(p['roles'])
            me = p['uid'] == u['id']
            # A student sees who runs the school and who teaches, not the other students.
            if not (staff or me or any(r in STAFF for r in theirs)):
                continue
            line = {'id': p['id'], 'name': p['name'], 'roles': theirs, 'me': me}
            if admin:
                line.update(email=p['email'], active=bool(p['active']))
            people.append(line)
        names = {p['uid']: p['name'] for p in c.execute('SELECT uid,name FROM school_members WHERE school=?', (mine['school'],))}
        trips = []
        for t in c.execute('SELECT owner,adventure FROM school_trips WHERE school=? ORDER BY added', (mine['school'],)).fetchall():
            on = aboard(c, u['id'], t['owner'], t['adventure'])
            if not (staff or on):
                continue
            seen = card(c, t['owner'], t['adventure'])
            if seen:
                trips.append({'owner': t['owner'], 'id': t['adventure'], **seen, 'by': names.get(t['owner'], ''), 'mine': t['owner'] == u['id'], 'open': on})
        trips.sort(key=lambda t: (t['start'] or '9999', t['name']))
        school = {'id': mine['school'], 'name': mine['school_name'], 'roles': roles, 'people': people, 'trips': trips}
        if admin:
            now = int(time.time())
            school['links'] = [{'id': x['id'], 'name': x['name'], 'roles': split(x['roles']), 'expires': x['expires']}
                               for x in c.execute('SELECT * FROM school_links WHERE school=? AND used=0 AND expires>? ORDER BY expires', (mine['school'], now))]
        schools.append(school)
    return {'schools': schools, 'create': u['role'] == 'admin'}


# Writing ---------------------------------------------------------------------
def create(app, c, u, data):
    only(data, 'name', 'me')
    name, me = words(data['name'], 80), words(data['me'], 100)
    if u['role'] != 'admin':
        raise Refused(403, 'Only the administrator of Deckfin can create a school')
    if c.execute('SELECT COUNT(*) FROM schools WHERE creator=?', (u['id'],)).fetchone()[0] >= MOST_SCHOOLS:
        raise Refused(409, 'Up to 20 schools fit in one account')
    ident, now = str(uuid.uuid4()), int(time.time())
    c.execute('INSERT INTO schools(id,name,creator,created) VALUES(?,?,?,?)', (ident, name, u['id'], now))
    c.execute('INSERT INTO school_members(id,school,uid,name,roles,joined) VALUES(?,?,?,?,?,?)', (str(uuid.uuid4()), ident, u['id'], me, 'admin', now))
    found = view(c, u)
    # The new school first, for the page that asked.
    found['schools'].sort(key=lambda s: s['id'] != ident)
    return found


def rename(app, c, u, data):
    only(data, 'school', 'name')
    name = words(data['name'], 80)
    mine = admin_of(c, u, data['school'])
    c.execute('UPDATE schools SET name=? WHERE id=?', (name, mine['school']))
    return view(c, u)


def invite(app, c, u, data):
    """One link for one person, with the name and roles the admin chose. It works once, for a week, for someone who has an account."""
    only(data, 'school', 'name', 'roles')
    name, roles = words(data['name'], 100), role_list(data['roles'])
    mine = admin_of(c, u, data['school'])
    if not app.rate('school-invite:' + str(u['id']), 60, 3600):
        raise Refused(429, 'Try again later')
    now = int(time.time())
    people = c.execute('SELECT COUNT(*) FROM school_members WHERE school=?', (mine['school'],)).fetchone()[0]
    waiting = c.execute('SELECT COUNT(*) FROM school_links WHERE school=? AND used=0 AND expires>?', (mine['school'], now)).fetchone()[0]
    if people + waiting >= MOST_PEOPLE:
        raise Refused(409, 'Up to 500 people fit in a school')
    raw = app.token()
    c.execute('INSERT INTO school_links(hash,id,school,name,roles,issuer,expires) VALUES(?,?,?,?,?,?,?)', (app.digest(raw), str(uuid.uuid4()), mine['school'], name, ','.join(roles), u['id'], now + LINK_SECONDS))
    # As with a trip: only a link from the administrator of Deckfin may also open a new account.
    opens = u['role'] == 'admin'
    if opens:
        c.execute("INSERT INTO invites(hash,role,expires,used) VALUES(?,'member',?,0)", (app.digest(raw), now + LINK_SECONDS))
    return {'link': app.ORIGIN + app.BASE + '#school=' + raw, 'opens': opens, **view(c, u)}


def uninvite(app, c, u, data):
    only(data, 'school', 'link')
    mine = admin_of(c, u, data['school'])
    if not isinstance(data['link'], str):
        raise ValueError()
    c.execute('UPDATE invites SET used=1 WHERE hash IN (SELECT hash FROM school_links WHERE school=? AND id=?)', (mine['school'], data['link']))
    c.execute('UPDATE school_links SET used=1 WHERE school=? AND id=?', (mine['school'], data['link']))
    return view(c, u)


def waiting(c, key):
    """A link that still works: unused, in time, from someone who still runs the school."""
    link = c.execute('SELECT l.* FROM school_links l JOIN users i ON i.id=l.issuer WHERE l.hash=? AND l.used=0 AND l.expires>? AND i.active=1', (key, int(time.time()))).fetchone()
    issuer = link and c.execute('SELECT roles FROM school_members WHERE school=? AND uid=?', (link['school'], link['issuer'])).fetchone()
    return link if issuer and 'admin' in split(issuer['roles']) else None


def invitation(c, token):
    """Which school invites, for someone holding an unused link. Nothing else about the school."""
    link = waiting(c, adventures.digest(token)) if isinstance(token, str) and token else None
    if not link:
        raise Refused(403, 'Expired or invalid invite')
    return {'school': c.execute('SELECT name FROM schools WHERE id=?', (link['school'],)).fetchone()['name']}


def enrol(c, key, uid):
    """Use the link up and put the account in its school. Returns the school, or None for another kind of link."""
    link = waiting(c, key)
    if not link:
        return None
    c.execute('UPDATE school_links SET used=1 WHERE hash=?', (key,))
    c.execute('UPDATE invites SET used=1 WHERE hash=?', (key,))
    c.execute('INSERT INTO school_members(id,school,uid,name,roles,joined) VALUES(?,?,?,?,?,?)', (str(uuid.uuid4()), link['school'], uid, link['name'], link['roles'], int(time.time())))
    return link['school']


def join(app, c, u, data):
    only(data, 'invite')
    if not app.rate('school-join:' + str(u['id']), 20, 300):
        raise Refused(429, 'Try again later')
    raw = data.get('invite')
    link = waiting(c, app.digest(raw)) if isinstance(raw, str) and raw else None
    if not link:
        raise Refused(403, 'Expired or invalid invite')
    if c.execute('SELECT 1 FROM school_members WHERE school=? AND uid=?', (link['school'], u['id'])).fetchone():
        raise Refused(409, 'You are already in this school')
    enrol(c, link['hash'], u['id'])
    found = view(c, u)
    found['schools'].sort(key=lambda s: s['id'] != link['school'])
    return found


def set_roles(app, c, u, data):
    only(data, 'school', 'member', 'roles')
    roles = role_list(data['roles'])
    mine = admin_of(c, u, data['school'])
    them = person(c, mine['school'], data['member'])
    if 'admin' in split(them['roles']) and 'admin' not in roles:
        keep_an_admin(c, mine['school'], them['id'])
    c.execute('UPDATE school_members SET roles=? WHERE id=?', (','.join(roles), them['id']))
    if not any(r in STAFF for r in roles):
        take_plans(c, mine['school'], them['uid'])
    return view(c, u)


def take_plans(c, school, uid):
    """Trips that have not left go back to their owner. What was sailed with the school stays in its season."""
    for t in c.execute('SELECT adventure FROM school_trips WHERE school=? AND owner=?', (school, uid)).fetchall():
        if not adventures.entries(c, uid, t['adventure']):
            c.execute('DELETE FROM school_trips WHERE owner=? AND adventure=?', (uid, t['adventure']))


def drop(c, school, them):
    if 'admin' in split(them['roles']):
        keep_an_admin(c, school, them['id'])
    take_plans(c, school, them['uid'])
    c.execute('DELETE FROM school_members WHERE id=?', (them['id'],))


def remove(app, c, u, data):
    only(data, 'school', 'member')
    mine = admin_of(c, u, data['school'])
    drop(c, mine['school'], person(c, mine['school'], data['member']))
    return view(c, u)


def leave(app, c, u, data):
    """Leaving ends the link. The person's logbook, miles and photos were never the school's."""
    only(data, 'school')
    mine = membership(c, u, data['school'])
    drop(c, mine['school'], mine)
    return view(c, u)


def give(app, c, u, data):
    """The owner puts a trip in the school, or takes it back, while it has not left."""
    only(data, 'school', 'id', 'on')
    ident = identifier(data['id'])
    if not isinstance(data['on'], bool):
        raise ValueError()
    mine = membership(c, u, data['school'])
    if not adventures.entries(c, u['id'], ident) and not adventures.planned(c, u['id'], ident):
        raise Refused(404, 'Trip not found')
    linked = c.execute('SELECT school FROM school_trips WHERE owner=? AND adventure=?', (u['id'], ident)).fetchone()
    if not data['on']:
        if not linked or linked['school'] != mine['school']:
            raise Refused(404, 'Trip not found')
        back(c, u['id'], ident)
        return view(c, u)
    if not any(r in STAFF for r in split(mine['roles'])):
        raise Refused(403, 'Only an admin or an instructor adds a trip to the school')
    if linked and linked['school'] == mine['school']:
        return view(c, u)
    if linked:
        raise Refused(409, 'This trip is already in another school')
    if left(c, u['id'], ident):
        raise Refused(409, 'This trip has already left. It stays personal.')
    c.execute('INSERT INTO school_trips(owner,adventure,school,added) VALUES(?,?,?,?)', (u['id'], ident, mine['school'], int(time.time())))
    return view(c, u)


def back(c, owner, ident):
    if adventures.entries(c, owner, ident):
        raise Refused(409, 'This trip has sailed with the school. It stays in its season.')
    c.execute('DELETE FROM school_trips WHERE owner=? AND adventure=?', (owner, ident))


def untrip(app, c, u, data):
    """An admin takes a trip that has not sailed off the school's season."""
    only(data, 'school', 'host', 'id')
    ident, owner = identifier(data['id']), adventures.whole(data['host'])
    mine = admin_of(c, u, data['school'])
    if not c.execute('SELECT 1 FROM school_trips WHERE owner=? AND adventure=? AND school=?', (owner, ident, mine['school'])).fetchone():
        raise Refused(404, 'Trip not found')
    back(c, owner, ident)
    return view(c, u)


READS = ('schools',)
WRITES = {'school-create': create, 'school-rename': rename, 'school-invite': invite, 'school-uninvite': uninvite, 'school-join': join,
          'school-roles': set_roles, 'school-remove': remove, 'school-leave': leave, 'school-trip': give, 'school-untrip': untrip}
