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
import re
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
MOST_TRIPS = 300
MOST_BOATS = 12
MOST_BERTHS = 20
MOST_SIGNUPS = 200
MOST_PRICE = 1_000_000
RUNS = 'Only an admin of the school or the owner of the trip can do this'
CONFIRMS = 'Only an admin of the school, the owner of the trip or the instructor of that boat can confirm miles'
SAILING = ('Crew', 'Watch leader', 'Skipper')
# What an instructor can say they saw a person do on the water. A line is 1, practised, or 2, done on their own.
SKILLS = (('safety', 'Safety briefing'), ('steering', 'Steering a course'), ('tacking', 'Tacking'), ('gybing', 'Gybing'), ('reefing', 'Reefing'),
          ('mooring', 'Mooring alongside'), ('anchoring', 'Anchoring'), ('mob', 'Man overboard drill'), ('pilotage', 'Pilotage'), ('night', 'Night watch'))
SKILL = dict(SKILLS)
PEOPLE_FIRST = 'People are signed up for a trip this person planned. Take them off that trip first.'
PAID_FIRST = 'A payment is recorded for this person. Clear it first.'
ONE_ADMIN = 'Keep at least one admin in the school'


def init(c):
    c.executescript("""
  CREATE TABLE IF NOT EXISTS schools(id TEXT PRIMARY KEY,name TEXT NOT NULL,creator INTEGER NOT NULL REFERENCES users(id),created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS school_members(id TEXT PRIMARY KEY,school TEXT NOT NULL REFERENCES schools(id),uid INTEGER NOT NULL REFERENCES users(id),name TEXT NOT NULL,roles TEXT NOT NULL,joined INTEGER NOT NULL,UNIQUE(school,uid));
  CREATE TABLE IF NOT EXISTS school_links(hash TEXT PRIMARY KEY,id TEXT NOT NULL UNIQUE,school TEXT NOT NULL REFERENCES schools(id),name TEXT NOT NULL,roles TEXT NOT NULL,issuer INTEGER NOT NULL REFERENCES users(id),expires INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS school_trips(owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,school TEXT NOT NULL REFERENCES schools(id),added INTEGER NOT NULL,card TEXT,PRIMARY KEY(owner,adventure));
  CREATE TABLE IF NOT EXISTS school_offers(owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,school TEXT NOT NULL REFERENCES schools(id),open INTEGER NOT NULL DEFAULT 0,price INTEGER NOT NULL DEFAULT 0,deposit INTEGER NOT NULL DEFAULT 0,currency TEXT NOT NULL DEFAULT 'EUR',boats TEXT NOT NULL DEFAULT '[]',version INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(owner,adventure));
  CREATE TABLE IF NOT EXISTS school_signups(id TEXT PRIMARY KEY,school TEXT NOT NULL REFERENCES schools(id),owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,uid INTEGER NOT NULL REFERENCES users(id),name TEXT NOT NULL,state TEXT NOT NULL,boat TEXT NOT NULL DEFAULT '',deposit INTEGER NOT NULL DEFAULT 0,rest INTEGER NOT NULL DEFAULT 0,asked INTEGER NOT NULL,UNIQUE(owner,adventure,uid));
  CREATE TABLE IF NOT EXISTS school_miles(id TEXT PRIMARY KEY,uid INTEGER NOT NULL REFERENCES users(id),school TEXT NOT NULL,school_name TEXT NOT NULL,owner INTEGER NOT NULL,adventure TEXT NOT NULL,trip TEXT NOT NULL,miles REAL NOT NULL,days INTEGER NOT NULL,night REAL NOT NULL,role TEXT NOT NULL,tidal INTEGER NOT NULL,by_uid INTEGER NOT NULL,by_name TEXT NOT NULL,at INTEGER NOT NULL,UNIQUE(school,owner,adventure,uid));
  CREATE INDEX IF NOT EXISTS school_miles_uid ON school_miles(uid);
  CREATE TABLE IF NOT EXISTS school_skills(uid INTEGER NOT NULL REFERENCES users(id),school TEXT NOT NULL,school_name TEXT NOT NULL,skill TEXT NOT NULL,level INTEGER NOT NULL,trip TEXT NOT NULL,by_uid INTEGER NOT NULL,by_name TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(uid,school,skill));
  CREATE INDEX IF NOT EXISTS school_skills_school ON school_skills(school);
  CREATE INDEX IF NOT EXISTS school_signups_school ON school_signups(school);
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
    if not run_by(c, school, leaving):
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
        members = {p['uid']: p for p in c.execute('SELECT id,uid,name,roles FROM school_members WHERE school=?', (mine['school'],))}
        offers = {(o['owner'], o['adventure']): o for o in c.execute('SELECT * FROM school_offers WHERE school=?', (mine['school'],))}
        lists = {}
        for x in c.execute('SELECT * FROM school_signups WHERE school=? ORDER BY asked,id', (mine['school'],)):
            lists.setdefault((x['owner'], x['adventure']), []).append(x)
        trips = []
        for t in c.execute('SELECT t.owner,t.adventure,t.card,x.active FROM school_trips t JOIN users x ON x.id=t.owner WHERE t.school=? ORDER BY t.added', (mine['school'],)).fetchall():
            on = aboard(c, u['id'], t['owner'], t['adventure'])
            offer, signed = offers.get((t['owner'], t['adventure'])), lists.get((t['owner'], t['adventure']), [])
            own = next((x for x in signed if x['uid'] == u['id']), None)
            # A trip kept as it was when its owner left has sailed.
            gone = bool(t['card']) or left(c, t['owner'], t['adventure'])
            # Sign-ups are open until the trip leaves. Then every student of the school sees its card and can ask for a place.
            taking = bool(offer and offer['open']) and not t['card'] and bool(t['active']) and not gone
            if not (staff or on or own or 'student' in roles and taking):
                continue
            # Kept as it was when its owner left. Otherwise read now, from an account that is still in use.
            seen = json.loads(t['card']) if t['card'] else card(c, t['owner'], t['adventure']) if t['active'] else None
            if not seen:
                continue
            seen = {'id': t['adventure'], 'by': names.get(t['owner'], ''), **seen, 'mine': t['owner'] == u['id'], 'open': on, 'left': gone}
            # The account number goes only to who can act with it: to open the trip, or to take it off the season.
            if admin or on or own or taking:
                seen['owner'] = t['owner']
            if offer:
                seen['offer'] = shown(offer, signed, own, taking, admin or t['owner'] == u['id'] and staff, staff, members, t['owner'])
                told(c, seen['offer'], t, signed, own, gone, {'uid': u['id'], 'member': mine['id'], 'school': mine['school'], 'admin': admin, 'staff': staff}, members)
            else:
                seen['offer'] = None
            if not (staff or on):
                # A student who is not aboard reads the card because sign-ups are open, or because they asked. The crew list of
                # the trip is its crew's: they read who of the school's staff leads a boat, and no name or count from that list.
                led = [b['leadName'] for b in fleet_of(offer, signed, members)] if offer else []
                seen.update(lead=[n for i, n in enumerate(led) if n and n not in led[:i]], people=0)
            trips.append(seen)
        trips.sort(key=lambda t: (t['start'] or '9999', t['name']))
        school = {'id': mine['school'], 'name': mine['school_name'], 'roles': roles, 'people': people, 'trips': trips}
        if admin:
            now = int(time.time())
            school['links'] = [{'id': x['id'], 'name': x['name'], 'roles': split(x['roles']), 'expires': x['expires']}
                               for x in c.execute('SELECT * FROM school_links WHERE school=? AND used=0 AND expires>? ORDER BY expires', (mine['school'], now)).fetchall() if waiting(c, x['hash'])]
        schools.append(school)
    found = {'schools': schools, 'create': u['role'] == 'admin'}
    if schools:
        found['skills'] = [{'id': k, 'name': n} for k, n in SKILLS]
    if u['role'] == 'admin':
        # A school whose admins are all gone or disabled: the administrator of Deckfin can take it over.
        found['stranded'] = [{'id': s['id'], 'name': s['name']} for s in c.execute('SELECT id,name FROM schools ORDER BY name,id').fetchall() if not run_by(c, s['id'])]
    return found


def fleet_of(offer, signed, members):
    """The boats of a trip, each with who leads it and how many places are taken. Only someone who is staff today leads a boat."""
    held = {}
    for x in signed:
        if x['state'] == 'in':
            held[x['boat']] = held.get(x['boat'], 0) + 1
    leads = {p['id']: p['name'] for p in members.values() if any(r in STAFF for r in split(p['roles']))}
    return [{**b, 'lead': b['lead'] if b['lead'] in leads else '', 'leadName': leads.get(b['lead'], ''), 'taken': held.get(b['id'], 0)} for b in json.loads(offer['boats'])]


def shown(offer, signed, own, taking, runs, staff, members, owner):
    """The places of a school trip, as far as this person may read them.

    A student reads the price, how many places are left and their own line. Staff read who is aboard.
    Only who runs the trip, an admin or its owner, reads what was paid."""
    boats = fleet_of(offer, signed, members)
    held = {b['id']: b['taken'] for b in boats}
    out = {'open': taking, 'price': offer['price'], 'deposit': offer['deposit'], 'currency': offer['currency'], 'places': sum(b['berths'] for b in boats),
           'taken': sum(held.values()), 'boats': len(boats), 'manage': bool(runs), 'mine': None}
    if own:
        boat = next((b for b in boats if b['id'] == own['boat']), None) if own['state'] == 'in' else None
        out['mine'] = {'state': own['state'], 'boat': (boat['name'] or 'Boat to be named') if boat else '', 'lead': boat['leadName'] if boat else '',
                       'deposit': bool(own['deposit']), 'rest': bool(own['rest'])}
    if staff:
        out['fleet'] = boats
        # So the page can leave the owner out of the people to add, whatever their name.
        out['ownerMember'] = members[owner]['id'] if owner in members else None
        # Someone who left the school stays on the list of a sailed trip by name, with no way to them.
        out['signups'] = [{'member': members[x['uid']]['id'] if x['uid'] in members else None, 'name': x['name'], 'state': x['state'], 'boat': x['boat'] if x['state'] == 'in' else '',
                           **({'deposit': bool(x['deposit']), 'rest': bool(x['rest'])} if runs else {})} for x in signed]
    if runs:
        out['version'] = offer['version']
    return out


def signs(me, t, boat_lead, them_uid):
    """Who may confirm the miles of someone with a place: an admin, the staff member who owns the trip, or the one who
    leads that person's boat. Nobody confirms their own."""
    return them_uid != me['uid'] and (me['admin'] or me['staff'] and (t['owner'] == me['uid'] or bool(boat_lead) and boat_lead == me['member']))


def spoken(x):
    """A confirmation as it is read: the figures, who gave them and when."""
    return {'miles': x['miles'], 'days': x['days'], 'night': x['night'], 'role': x['role'], 'tidal': bool(x['tidal']), 'by': x['by_name'], 'at': x['at']}


def told(c, out, t, signed, own, gone, me, members):
    """Adds to the places of a trip what was confirmed after it left, as far as this person may read it.

    The person reads their own. Staff read who has a confirmation. The figures go to who may confirm for that person,
    and stay readable to who runs the trip when the person has left the school."""
    # Of this school only: the same trip given to another school later has its own records there.
    records = {x['uid']: x for x in c.execute('SELECT * FROM school_miles WHERE school=? AND owner=? AND adventure=?', (me['school'], t['owner'], t['adventure']))}
    if out['mine'] is not None:
        mine = records.get(own['uid'])
        # With its id, and whether a line of the person's own logbook already carries it: the school reads neither.
        out['mine']['confirmed'] = {'id': mine['id'], **spoken(mine), 'logged': any(json.loads(x['row']).get('confirmation') == mine['id'] for x in c.execute('SELECT row FROM experience WHERE uid=?', (own['uid'],)))} if mine else None
    if 'signups' not in out:
        return
    leads = {b['id']: b['lead'] for b in out['fleet']}
    runs = me['admin'] or me['staff'] and t['owner'] == me['uid']
    sheets = {}
    if gone:
        for x in c.execute('SELECT uid,skill,level,by_uid FROM school_skills WHERE school=?', (me['school'],)):
            if x['skill'] in SKILL:
                sheets.setdefault(x['uid'], {})[x['skill']] = (x['level'], x['by_uid'])
    for line, x in zip(out['signups'], signed):
        can = gone and x['state'] == 'in' and x['uid'] in members and signs(me, t, leads.get(x['boat']), x['uid'])
        mine = records.get(x['uid'])
        reads = can or runs and x['uid'] != me['uid']
        # The sheet of skills is one per person in a school, read by who sailed with them on this trip or runs it.
        sheet = sheets.get(x['uid'], {}) if gone and reads and x['state'] == 'in' else None
        line.update(can=bool(can), confirmed=bool(mine), miles=spoken(mine) if mine and reads else None, skills=None if sheet is None else {k: v[0] for k, v in sheet.items()})
        if sheet is not None:
            # The lines another instructor marked: only they or an admin of the school change those.
            line['fixed'] = [k for k, _ in SKILLS if k in sheet and not me['admin'] and sheet[k][1] != me['uid']]


def run_by(c, school, apart=''):
    """True while someone with an account in use runs the school."""
    return bool(c.execute("SELECT 1 FROM school_members m JOIN users x ON x.id=m.uid WHERE m.school=? AND m.id<>? AND x.active=1 AND (','||m.roles||',') LIKE '%,admin,%' LIMIT 1", (school, apart)).fetchone())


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
    # The link is this one record. Opening an account reads it here, so it is used once and cancelled once.
    return {'link': app.ORIGIN + app.BASE + '#school=' + raw, 'opens': u['role'] == 'admin', **view(c, u)}


def uninvite(app, c, u, data):
    only(data, 'school', 'link')
    mine = admin_of(c, u, data['school'])
    if not isinstance(data['link'], str):
        raise ValueError()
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
    return {'school': c.execute('SELECT name FROM schools WHERE id=?', (link['school'],)).fetchone()['name'], 'opens': bool(opens(c, link))}


def opens(c, link):
    """Whoever issued it is the administrator of Deckfin now."""
    return c.execute("SELECT 1 FROM users WHERE id=? AND active=1 AND role='admin'", (link['issuer'],)).fetchone()


def opening(c, key):
    """The link behind a new account, or None. Read where the account is made, in the same transaction."""
    link = waiting(c, key)
    return link if link and opens(c, link) else None


def enrol(c, key, uid):
    """Use the link up and put the account in its school. Returns the school, or None for another kind of link."""
    link = waiting(c, key)
    if not link:
        return None
    c.execute('UPDATE school_links SET used=1 WHERE hash=?', (key,))
    # Back in the school: what they sailed with it is read from their logbook again.
    c.execute('UPDATE school_trips SET card=NULL WHERE school=? AND owner=?', (link['school'], uid))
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


def take_plans(c, school, uid, leaving=None):
    """Trips that have not left go back to their owner. What was sailed with the school stays in its season.

    When the owner leaves, the season keeps each sailed trip as it was that day:
    what they write in their logbook afterwards is no longer the school's to read.
    """
    for t in c.execute('SELECT adventure,card FROM school_trips WHERE school=? AND owner=?', (school, uid)).fetchall():
        if not adventures.entries(c, uid, t['adventure']):
            # The list of a trip, and what was recorded as paid, is not lost by a change of role or by leaving.
            if c.execute('SELECT 1 FROM school_signups WHERE owner=? AND adventure=?', (uid, t['adventure'])).fetchone():
                raise Refused(409, PEOPLE_FIRST)
            forget(c, uid, t['adventure'])
            c.execute('DELETE FROM school_trips WHERE owner=? AND adventure=?', (uid, t['adventure']))
        elif leaving is not None and not t['card']:
            kept = {**card(c, uid, t['adventure']), 'by': leaving}
            c.execute('UPDATE school_trips SET card=? WHERE owner=? AND adventure=?', (json.dumps(kept), uid, t['adventure']))


def drop(c, school, them):
    if 'admin' in split(them['roles']):
        keep_an_admin(c, school, them['id'])
    take_plans(c, school, them['uid'], them['name'])
    # Their place on a trip that has not sailed is free again. The list of a sailed trip stays as it was.
    for x in c.execute('SELECT id,owner,adventure FROM school_signups WHERE school=? AND uid=?', (school, them['uid'])).fetchall():
        if not adventures.entries(c, x['owner'], x['adventure']):
            c.execute('DELETE FROM school_signups WHERE id=?', (x['id'],))
    c.execute('DELETE FROM school_members WHERE id=?', (them['id'],))


def rescue(app, c, u, data):
    """The administrator of Deckfin takes over a school that nobody runs any more."""
    only(data, 'school', 'me')
    me = words(data['me'], 100)
    if u['role'] != 'admin':
        raise Refused(403, 'Only the administrator of Deckfin can do this')
    school = c.execute('SELECT id FROM schools WHERE id=?', (data['school'],)).fetchone() if isinstance(data['school'], str) else None
    if not school:
        raise Refused(404, 'School not found')
    if run_by(c, school['id']):
        raise Refused(409, 'This school has an admin')
    mine = c.execute('SELECT id,roles FROM school_members WHERE school=? AND uid=?', (school['id'], u['id'])).fetchone()
    if mine:
        c.execute('UPDATE school_members SET roles=? WHERE id=?', (','.join(r for r in ROLES if r == 'admin' or r in split(mine['roles'])), mine['id']))
    else:
        c.execute('INSERT INTO school_members(id,school,uid,name,roles,joined) VALUES(?,?,?,?,?,?)', (str(uuid.uuid4()), school['id'], u['id'], me, 'admin', int(time.time())))
    found = view(c, u)
    found['schools'].sort(key=lambda s: s['id'] != school['id'])
    return found


def delete(app, c, u, data):
    """An admin who is alone in a school closes it. Nothing of anyone's logbook goes with it."""
    only(data, 'school')
    mine = admin_of(c, u, data['school'])
    if c.execute('SELECT 1 FROM school_members WHERE school=? AND id<>?', (mine['school'], mine['id'])).fetchone():
        raise Refused(409, 'Remove the other people first')
    for table in ('school_signups', 'school_offers', 'school_trips', 'school_links', 'school_members'):
        c.execute('DELETE FROM ' + table + ' WHERE school=?', (mine['school'],))
    c.execute('DELETE FROM schools WHERE id=?', (mine['school'],))
    return view(c, u)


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
    # A trip that was deleted or taken apart since leaves nothing behind.
    for t in c.execute('SELECT adventure FROM school_trips WHERE owner=? AND card IS NULL', (u['id'],)).fetchall():
        if not adventures.entries(c, u['id'], t['adventure']) and not adventures.planned(c, u['id'], t['adventure']):
            # A list with a recorded payment is kept, even out of sight: a record of money is not cleared in passing.
            if c.execute('SELECT 1 FROM school_signups WHERE owner=? AND adventure=? AND (deposit=1 OR rest=1)', (u['id'], t['adventure'])).fetchone():
                continue
            forget(c, u['id'], t['adventure'])
            c.execute('DELETE FROM school_trips WHERE owner=? AND adventure=?', (u['id'], t['adventure']))
    if c.execute('SELECT COUNT(*) FROM school_trips WHERE school=?', (mine['school'],)).fetchone()[0] >= MOST_TRIPS:
        raise Refused(409, 'This school holds as many trips as fit')
    c.execute('INSERT INTO school_trips(owner,adventure,school,added) VALUES(?,?,?,?)', (u['id'], ident, mine['school'], int(time.time())))
    return view(c, u)


def back(c, owner, ident):
    if adventures.entries(c, owner, ident):
        raise Refused(409, 'This trip has sailed with the school. It stays in its season.')
    if c.execute('SELECT 1 FROM school_signups WHERE owner=? AND adventure=?', (owner, ident)).fetchone():
        raise Refused(409, 'People are signed up for this trip. Take them off first.')
    forget(c, owner, ident)
    c.execute('DELETE FROM school_trips WHERE owner=? AND adventure=?', (owner, ident))


def forget(c, owner, ident):
    """What a school kept about the places of a trip goes when the trip leaves the school."""
    c.execute('DELETE FROM school_signups WHERE owner=? AND adventure=?', (owner, ident))
    c.execute('DELETE FROM school_offers WHERE owner=? AND adventure=?', (owner, ident))


def untrip(app, c, u, data):
    """An admin takes a trip that has not sailed off the school's season."""
    only(data, 'school', 'host', 'id')
    ident, owner = identifier(data['id']), adventures.whole(data['host'])
    mine = admin_of(c, u, data['school'])
    if not c.execute('SELECT 1 FROM school_trips WHERE owner=? AND adventure=? AND school=?', (owner, ident, mine['school'])).fetchone():
        raise Refused(404, 'Trip not found')
    back(c, owner, ident)
    return view(c, u)


# Places, sign-ups and recorded payments -----------------------------------------
# Deckfin records what a school says it received. It takes no money and moves none.
def exactly(data, *names):
    if set(data) - {'account'} != set(names):
        raise ValueError()


def school_trip(c, school, owner, ident):
    t = c.execute('SELECT * FROM school_trips WHERE owner=? AND adventure=? AND school=?', (owner, ident, school)).fetchone()
    if not t or not (t['card'] or adventures.entries(c, owner, ident) or adventures.planned(c, owner, ident)):
        raise Refused(404, 'Trip not found')
    return t


def running(c, u, data):
    """Who runs the places of a school trip: an admin of the school, or the instructor who owns the trip."""
    ident, owner = identifier(data['id']), adventures.whole(data['host'])
    mine = membership(c, u, data['school'])
    roles = split(mine['roles'])
    if 'admin' not in roles and not (owner == u['id'] and any(r in STAFF for r in roles)):
        raise Refused(403, RUNS)
    return mine, school_trip(c, mine['school'], owner, ident)


def offered(c, t):
    return c.execute('SELECT * FROM school_offers WHERE owner=? AND adventure=?', (t['owner'], t['adventure'])).fetchone()


def signup(c, t, uid):
    return c.execute('SELECT * FROM school_signups WHERE owner=? AND adventure=? AND uid=?', (t['owner'], t['adventure'], uid)).fetchone()


def room_on_list(c, t):
    if c.execute('SELECT COUNT(*) FROM school_signups WHERE owner=? AND adventure=?', (t['owner'], t['adventure'])).fetchone()[0] >= MOST_SIGNUPS:
        raise Refused(409, 'The list of this trip is full')


def amount(value, most=MOST_PRICE):
    if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= most:
        raise ValueError()
    return value


def label(value, limit):
    if not isinstance(value, str) or len(value.strip()) > limit:
        raise ValueError()
    return value.strip()


def offer(app, c, u, data):
    """The boats of a school trip, the places on each, the price, and whether students may ask for a place."""
    exactly(data, 'school', 'host', 'id', 'version', 'open', 'price', 'deposit', 'currency', 'boats')
    version, price = amount(data['version'], 10**9), amount(data['price'])
    deposit = amount(data['deposit'], price)
    currency, boats = data['currency'], data['boats']
    if not isinstance(data['open'], bool) or not isinstance(currency, str) or not re.fullmatch('[A-Z]{3}', currency) or not isinstance(boats, list) or len(boats) > MOST_BOATS:
        raise ValueError()
    fleet = []
    for b in boats:
        if not isinstance(b, dict) or set(b) - {'id', 'leadName', 'taken'} != {'name', 'model', 'berths', 'lead'} or not isinstance(b['lead'], str):
            raise ValueError()
        fleet.append({'id': identifier(b['id']) if 'id' in b else None, 'name': label(b['name'], 60), 'model': label(b['model'], 60), 'berths': amount(b['berths'], MOST_BERTHS), 'lead': b['lead']})
        if not fleet[-1]['berths']:
            raise ValueError()
    mine, t = running(c, u, data)
    old = offered(c, t)
    if (old['version'] if old else 0) != version:
        raise Refused(409, 'Someone else changed this trip. Read it again.')
    before = {b['id']: b for b in json.loads(old['boats'])} if old else {}
    # A boat keeps its id, so the people on it stay on it. Any other boat is new.
    taken = set()
    for b in fleet:
        if b['id'] not in before or b['id'] in taken:
            b['id'] = str(uuid.uuid4())
        taken.add(b['id'])
    staff = {p['id'] for p in c.execute('SELECT id,roles FROM school_members WHERE school=?', (mine['school'],)) if any(r in STAFF for r in split(p['roles']))}
    if any(b['lead'] and b['lead'] not in staff for b in fleet):
        raise Refused(409, 'A boat is led by an admin or an instructor of the school')
    after = {b['id']: b for b in fleet}
    for x in c.execute("SELECT boat,COUNT(*) AS n FROM school_signups WHERE owner=? AND adventure=? AND state='in' GROUP BY boat", (t['owner'], t['adventure'])).fetchall():
        if x['boat'] not in after or after[x['boat']]['berths'] < x['n']:
            was = before.get(x['boat'], {})
            raise Refused(409, (was.get('name') or was.get('model') or 'A boat') + ' holds ' + str(x['n']) + (' person' if x['n'] == 1 else ' people') + '. Move them before taking places away.')
    if data['open']:
        if not fleet:
            raise Refused(409, 'Add a boat with places before opening the sign-ups')
        if t['card'] or left(c, t['owner'], t['adventure']):
            raise Refused(409, 'This trip has already left. Its sign-ups are closed.')
    c.execute('INSERT INTO school_offers(owner,adventure,school,open,price,deposit,currency,boats,version) VALUES(?,?,?,?,?,?,?,?,1) '
              'ON CONFLICT(owner,adventure) DO UPDATE SET open=excluded.open,price=excluded.price,deposit=excluded.deposit,currency=excluded.currency,boats=excluded.boats,version=school_offers.version+1',
              (t['owner'], t['adventure'], mine['school'], int(data['open']), price, deposit, currency, json.dumps(fleet)))
    return view(c, u)


def ask(app, c, u, data):
    """A student asks for a place on a trip that takes sign-ups, or takes the question back."""
    exactly(data, 'school', 'host', 'id', 'on')
    ident, owner = identifier(data['id']), adventures.whole(data['host'])
    if not isinstance(data['on'], bool):
        raise ValueError()
    mine = membership(c, u, data['school'])
    roles = split(mine['roles'])
    t = c.execute('SELECT t.*,x.active FROM school_trips t JOIN users x ON x.id=t.owner WHERE t.owner=? AND t.adventure=? AND t.school=?', (owner, ident, mine['school'])).fetchone()
    if t and not (t['card'] or t['active'] and (adventures.entries(c, owner, ident) or adventures.planned(c, owner, ident))):
        t = None
    own = signup(c, t, u['id']) if t else None
    found = offered(c, t) if t else None
    taking = bool(found and found['open']) and not t['card'] and bool(t['active']) and not left(c, owner, ident)
    # A trip this person cannot see is not there for them.
    if not t or not (own or taking or any(r in STAFF for r in roles) or aboard(c, u['id'], owner, ident)):
        raise Refused(404, 'Trip not found')
    if owner == u['id']:
        raise Refused(409, 'This trip is yours')
    if not data['on']:
        if own and own['state'] == 'in':
            raise Refused(409, 'You have a place on this trip. Ask the school to take you off.')
        if own and (own['deposit'] or own['rest']):
            raise Refused(409, 'A payment is recorded for you. Ask the school to take you off.')
        if own:
            c.execute('DELETE FROM school_signups WHERE id=?', (own['id'],))
        return view(c, u)
    if 'student' not in roles:
        raise Refused(403, 'Only a student of the school asks for a place')
    if own:
        return view(c, u)
    if not taking:
        raise Refused(409, 'Sign-ups are closed for this trip')
    room_on_list(c, t)
    # With every place taken, the question is a place on the waiting list, and the person reads it as that.
    places = sum(b['berths'] for b in json.loads(found['boats']))
    taken = c.execute("SELECT COUNT(*) FROM school_signups WHERE owner=? AND adventure=? AND state='in'", (owner, ident)).fetchone()[0]
    c.execute('INSERT INTO school_signups(id,school,owner,adventure,uid,name,state,asked) VALUES(?,?,?,?,?,?,?,?)',
              (str(uuid.uuid4()), mine['school'], owner, ident, u['id'], mine['name'], 'waiting' if taken >= places else 'asked', int(time.time())))
    return view(c, u)


def place(app, c, u, data):
    """Who runs the trip gives a member a place on a boat, puts them on the waiting list, or takes them off."""
    exactly(data, 'school', 'host', 'id', 'member', 'state', 'boat')
    state, boat = data['state'], data['boat']
    if state not in ('in', 'waiting', 'out') or not isinstance(boat, str) or not isinstance(data['member'], str) or state != 'in' and boat:
        raise ValueError()
    mine, t = running(c, u, data)
    them = person(c, mine['school'], data['member'])
    if them['uid'] == t['owner']:
        raise Refused(409, 'The owner of the trip is aboard already')
    own = signup(c, t, them['uid'])
    # What the school confirmed for a person stands on their place: it is taken back before the place is.
    if state != 'in' and own and c.execute('SELECT 1 FROM school_miles WHERE school=? AND owner=? AND adventure=? AND uid=?', (mine['school'], t['owner'], t['adventure'], them['uid'])).fetchone():
        raise Refused(409, 'Take back the confirmed miles of this person first')
    if state == 'out':
        if own and (own['deposit'] or own['rest']):
            raise Refused(409, PAID_FIRST)
        if own:
            c.execute('DELETE FROM school_signups WHERE id=?', (own['id'],))
        return view(c, u)
    if state == 'waiting' and own and (own['deposit'] or own['rest']):
        raise Refused(409, PAID_FIRST)
    found = offered(c, t)
    if not found:
        raise Refused(409, 'Set the boats and places of this trip first')
    if state == 'in':
        berth = next((b for b in json.loads(found['boats']) if b['id'] == boat), None)
        if not berth:
            raise Refused(409, 'Choose a boat of this trip')
        if c.execute("SELECT COUNT(*) FROM school_signups WHERE owner=? AND adventure=? AND state='in' AND boat=? AND uid<>?", (t['owner'], t['adventure'], boat, them['uid'])).fetchone()[0] >= berth['berths']:
            raise Refused(409, 'That boat is full')
    if own:
        c.execute('UPDATE school_signups SET state=?,boat=? WHERE id=?', (state, boat, own['id']))
    else:
        room_on_list(c, t)
        c.execute('INSERT INTO school_signups(id,school,owner,adventure,uid,name,state,boat,asked) VALUES(?,?,?,?,?,?,?,?,?)',
                  (str(uuid.uuid4()), mine['school'], t['owner'], t['adventure'], them['uid'], them['name'], state, boat, int(time.time())))
    return view(c, u)


def paid(app, c, u, data):
    """A record of what the school received from someone with a place: the deposit, then the rest."""
    exactly(data, 'school', 'host', 'id', 'member', 'deposit', 'rest')
    if not isinstance(data['deposit'], bool) or not isinstance(data['rest'], bool) or not isinstance(data['member'], str):
        raise ValueError()
    mine, t = running(c, u, data)
    own = signup(c, t, person(c, mine['school'], data['member'])['uid'])
    if not own or own['state'] != 'in' and (data['deposit'] or data['rest']):
        raise Refused(409, 'Give this person a place first')
    found = offered(c, t)
    if data['rest'] and not data['deposit'] and found and found['deposit']:
        raise Refused(409, 'Record the deposit first')
    c.execute('UPDATE school_signups SET deposit=?,rest=? WHERE id=?', (int(data['deposit']), int(data['rest']), own['id']))
    return view(c, u)


# Miles confirmed by an instructor ------------------------------------------------
# The school's word about one person on one trip. It is kept under the person, with the names as they were that day,
# so it stays theirs when they leave, when the instructor leaves and when the school closes. It writes nothing into a
# logbook: the person adds it. It is not an RYA certificate, and the page says so wherever it is shown.
def confirming(c, u, data):
    if not isinstance(data['member'], str):
        raise ValueError()
    ident, owner = identifier(data['id']), adventures.whole(data['host'])
    mine = membership(c, u, data['school'])
    roles = split(mine['roles'])
    me = {'uid': u['id'], 'member': mine['id'], 'admin': 'admin' in roles, 'staff': any(r in STAFF for r in roles)}
    if not me['staff']:
        raise Refused(403, CONFIRMS)
    t = school_trip(c, mine['school'], owner, ident)
    # The trip of an account that is switched off is not shown to the school, so nothing is said about it either.
    if not t['card'] and not c.execute('SELECT 1 FROM users WHERE id=? AND active=1', (owner,)).fetchone():
        raise Refused(404, 'Trip not found')
    them = person(c, mine['school'], data['member'])
    own = signup(c, t, them['uid'])
    found = offered(c, t)
    boat = next((b for b in json.loads(found['boats']) if own and b['id'] == own['boat']), None) if found else None
    lead = boat['lead'] if boat and own['state'] == 'in' else ''
    if not (me['admin'] or t['owner'] == u['id'] or lead and lead == mine['id']):
        raise Refused(403, CONFIRMS)
    return mine, t, them, own, boat


def confirm(app, c, u, data):
    """After a trip has left, the miles of someone who had a place on it are confirmed, or corrected."""
    exactly(data, 'school', 'host', 'id', 'member', 'miles', 'days', 'night', 'role', 'tidal')
    miles, night, days = data['miles'], data['night'], data['days']
    for value, most in ((miles, 50000), (night, 8784)):
        if isinstance(value, bool) or not isinstance(value, (int, float)) or value != value or not 0 <= value <= most:
            raise ValueError()
    if isinstance(days, bool) or not isinstance(days, int) or not 0 <= days <= 366 or data['role'] not in SAILING or not isinstance(data['tidal'], bool):
        raise ValueError()
    # A tenth of a mile at least, and no more night than the days around it hold.
    if miles < 0.1 or night > days * 24 + 24:
        raise ValueError()
    mine, t, them, own, boat = confirming(c, u, data)
    if not own or own['state'] != 'in':
        raise Refused(409, 'Only someone with a place on this trip gets miles confirmed')
    if them['uid'] == u['id']:
        raise Refused(409, 'Someone else confirms your own miles')
    if not (t['card'] or left(c, t['owner'], t['adventure'])):
        raise Refused(409, 'Miles are confirmed once the trip has left')
    seen = json.loads(t['card']) if t['card'] else card(c, t['owner'], t['adventure'])
    # The boat is the one the person had their place on: in a flotilla that is not the boat of the plan.
    kept = json.dumps({**{k: seen.get(k) or '' for k in ('name', 'start', 'end', 'from', 'to', 'boat')}, **({'boat': boat['name'], 'model': boat['model']} if boat else {'model': ''})})
    name = c.execute('SELECT name FROM schools WHERE id=?', (mine['school'],)).fetchone()['name']
    c.execute('''INSERT INTO school_miles(id,uid,school,school_name,owner,adventure,trip,miles,days,night,role,tidal,by_uid,by_name,at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                 ON CONFLICT(school,owner,adventure,uid) DO UPDATE SET school_name=excluded.school_name,trip=excluded.trip,miles=excluded.miles,days=excluded.days,night=excluded.night,
                 role=excluded.role,tidal=excluded.tidal,by_uid=excluded.by_uid,by_name=excluded.by_name,at=excluded.at''',
              (str(uuid.uuid4()), them['uid'], mine['school'], name, t['owner'], t['adventure'], kept, miles, days, night, data['role'], int(data['tidal']), u['id'], mine['name'], int(time.time())))
    return view(c, u)


def unconfirm(app, c, u, data):
    """A confirmation is taken back by who could give it. What the person wrote in their logbook stays theirs."""
    exactly(data, 'school', 'host', 'id', 'member')
    mine, t, them, own, boat = confirming(c, u, data)
    c.execute('DELETE FROM school_miles WHERE school=? AND owner=? AND adventure=? AND uid=?', (mine['school'], t['owner'], t['adventure'], them['uid']))
    return view(c, u)


def confirmations(c, u):
    """What schools confirmed for this person, newest trip first. Only the person reads this."""
    return [{'id': x['id'], 'key': x['school'], 'school': x['school_name'], 'trip': json.loads(x['trip']), **spoken(x)}
            for x in c.execute('SELECT * FROM school_miles WHERE uid=? ORDER BY at DESC,id', (u['id'],))]


def mark(app, c, u, data):
    """After a trip has left, who sailed with a person marks what they saw them do: practised, or on their own.

    The sheet is one per person in a school. Only the lines that change get the name of who marks them now."""
    exactly(data, 'school', 'host', 'id', 'member', 'skills')
    sheet = data['skills']
    if not isinstance(sheet, dict) or not sheet or any(k not in SKILL or isinstance(v, bool) or not isinstance(v, int) or v not in (0, 1, 2) for k, v in sheet.items()):
        raise ValueError()
    mine, t, them, own, boat = confirming(c, u, data)
    if not own or own['state'] != 'in':
        raise Refused(409, 'Only someone with a place on this trip gets skills marked')
    if them['uid'] == u['id']:
        raise Refused(409, 'Someone else marks your own skills')
    if not (t['card'] or left(c, t['owner'], t['adventure'])):
        raise Refused(409, 'Skills are marked once the trip has left')
    seen = json.loads(t['card']) if t['card'] else card(c, t['owner'], t['adventure'])
    name = c.execute('SELECT name FROM schools WHERE id=?', (mine['school'],)).fetchone()['name']
    old = {x['skill']: x['level'] for x in c.execute('SELECT skill,level FROM school_skills WHERE uid=? AND school=?', (them['uid'], mine['school']))}
    # A line says what one instructor saw, in their name. Another adds what they saw themselves; only an admin of the school corrects it.
    if 'admin' not in split(mine['roles']):
        for x in c.execute('SELECT skill,level,by_uid,by_name FROM school_skills WHERE uid=? AND school=?', (them['uid'], mine['school'])).fetchall():
            if x['skill'] in sheet and sheet[x['skill']] != x['level'] and x['by_uid'] != u['id']:
                raise Refused(409, f"{x['by_name']} marked {SKILL[x['skill']]}. Only they or an admin of the school change it.")
    for skill, level in sheet.items():
        if not level:
            c.execute('DELETE FROM school_skills WHERE uid=? AND school=? AND skill=?', (them['uid'], mine['school'], skill))
        elif old.get(skill) != level:
            c.execute('INSERT OR REPLACE INTO school_skills(uid,school,school_name,skill,level,trip,by_uid,by_name,at) VALUES(?,?,?,?,?,?,?,?,?)',
                      (them['uid'], mine['school'], name, skill, level, seen.get('name') or '', u['id'], mine['name'], int(time.time())))
    return view(c, u)


def skills_of(c, u):
    """What instructors marked for this person, school by school, in the order of the list. Only the person reads this."""
    out = {}
    for x in c.execute('SELECT * FROM school_skills WHERE uid=? ORDER BY at,skill', (u['id'],)):
        if x['skill'] in SKILL:
            part = out.setdefault(x['school'], {'key': x['school'], 'school': '', 'skills': {}})
            part['school'] = x['school_name']  # As the school was called when the last line was marked.
            part['skills'][x['skill']] = {'id': x['skill'], 'name': SKILL[x['skill']], 'level': x['level'], 'by': x['by_name'], 'trip': x['trip'], 'at': x['at']}
    return sorted(({'key': p['key'], 'school': p['school'], 'skills': [p['skills'][k] for k, _ in SKILLS if k in p['skills']]} for p in out.values()), key=lambda p: (p['school'].lower(), p['key']))


READS = ('schools',)
WRITES = {'school-create': create, 'school-rename': rename, 'school-invite': invite, 'school-uninvite': uninvite, 'school-join': join,
          'school-roles': set_roles, 'school-remove': remove, 'school-leave': leave, 'school-trip': give, 'school-untrip': untrip,
          'school-rescue': rescue, 'school-delete': delete, 'school-offer': offer, 'school-ask': ask, 'school-place': place, 'school-paid': paid,
          'school-miles': confirm, 'school-miles-clear': unconfirm, 'school-skills': mark}
