"""Adventure-level access: invited crew, read-only guests and their memories.

An adventure is the set of the owner's logbook entries that carry the same
sailingTrip ID. Access is resolved from those entries on every request, so a
leg taken out of the adventure is out of reach at once. Application access
(owner, crew, guest) is independent of the sailing role in the crew list.
Only the allowlisted fields built here ever reach a member.
"""
import hashlib
import hmac
import json
import re
import secrets
import sqlite3
import sys
import time
import uuid
from datetime import date

LINK_SECONDS = 86400
ACCESS = ('crew', 'guest')
LEG_KEY = b''


class Refused(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def missing():
    # The same answer for "does not exist" and "not yours".
    return Refused(404, 'Adventure not found')


def init(c):
    global LEG_KEY
    c.executescript("""
  CREATE TABLE IF NOT EXISTS service_keys(name TEXT PRIMARY KEY,value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS adventures(owner INTEGER NOT NULL REFERENCES users(id),id TEXT NOT NULL,owner_name TEXT NOT NULL,PRIMARY KEY(owner,id));
  CREATE TABLE IF NOT EXISTS adventure_members(ref TEXT PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,uid INTEGER REFERENCES users(id),crew_ref TEXT NOT NULL,name TEXT NOT NULL,access TEXT NOT NULL CHECK(access IN ('crew','guest')),revoked INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL);
  CREATE UNIQUE INDEX IF NOT EXISTS adventure_account ON adventure_members(owner,adventure,uid) WHERE revoked=0 AND uid IS NOT NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS adventure_person ON adventure_members(owner,adventure,crew_ref) WHERE revoked=0;
  CREATE INDEX IF NOT EXISTS adventure_by_account ON adventure_members(uid) WHERE revoked=0;
  CREATE TABLE IF NOT EXISTS adventure_links(hash TEXT PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),crew_ref TEXT NOT NULL,expires INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0,redeemed_uid INTEGER REFERENCES users(id));
  CREATE INDEX IF NOT EXISTS adventure_link_person ON adventure_links(owner,crew_ref);
  CREATE TABLE IF NOT EXISTS memories(id TEXT PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,author INTEGER NOT NULL REFERENCES users(id),leg TEXT,body TEXT NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL,version INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS memory_adventure ON memories(owner,adventure);
  CREATE TABLE IF NOT EXISTS markers(id TEXT PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,leg TEXT NOT NULL,ts INTEGER NOT NULL,title TEXT NOT NULL,note TEXT NOT NULL,version INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS marker_adventure ON markers(owner,adventure,ts);
  CREATE TABLE IF NOT EXISTS prepare_items(id TEXT PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,list TEXT NOT NULL,text TEXT NOT NULL,who TEXT NOT NULL,done INTEGER NOT NULL,done_by INTEGER,author INTEGER NOT NULL,created INTEGER NOT NULL,version INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS prepare_items_adventure ON prepare_items(owner,adventure);
  CREATE TABLE IF NOT EXISTS prepare_days(owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,uid INTEGER NOT NULL REFERENCES users(id),day TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN ('yes','maybe','no')),PRIMARY KEY(owner,adventure,uid,day));
  CREATE TABLE IF NOT EXISTS watch_plans(owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,row TEXT NOT NULL,version INTEGER NOT NULL,PRIMARY KEY(owner,adventure));
  CREATE TABLE IF NOT EXISTS emergency_contacts(owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,uid INTEGER NOT NULL REFERENCES users(id),row TEXT NOT NULL,updated INTEGER NOT NULL,PRIMARY KEY(owner,adventure,uid));
  CREATE TABLE IF NOT EXISTS trip_expenses(id TEXT PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,row TEXT NOT NULL,author INTEGER NOT NULL,created INTEGER NOT NULL,version INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS trip_expenses_adventure ON trip_expenses(owner,adventure);
  CREATE TABLE IF NOT EXISTS expense_people(id TEXT PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,name TEXT NOT NULL,fold TEXT NOT NULL,ref TEXT,same TEXT,created INTEGER NOT NULL);
  CREATE UNIQUE INDEX IF NOT EXISTS expense_person_ref ON expense_people(owner,adventure,ref) WHERE ref IS NOT NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS expense_person_name ON expense_people(owner,adventure,fold) WHERE ref IS NULL;
  CREATE TABLE IF NOT EXISTS expense_unlisted(owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,PRIMARY KEY(owner,adventure));
  CREATE TABLE IF NOT EXISTS planned_routes(owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,row TEXT NOT NULL,version INTEGER NOT NULL,PRIMARY KEY(owner,adventure));
  CREATE TABLE IF NOT EXISTS manual_legs(id TEXT PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,row TEXT NOT NULL,version INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS manual_adventure ON manual_legs(owner,adventure);
  """)
    c.execute("INSERT OR IGNORE INTO service_keys VALUES('legs',?)", (secrets.token_hex(32),))
    LEG_KEY = bytes.fromhex(c.execute("SELECT value FROM service_keys WHERE name='legs'").fetchone()['value'])


# Input -----------------------------------------------------------------------
def identifier(value):
    if not isinstance(value, str) or not re.fullmatch(r'[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}', value):
        raise ValueError()
    return value


def words(value, limit):
    if not isinstance(value, str) or not 1 <= len(value.strip()) <= limit:
        raise ValueError()
    return value.strip()


def whole(value):
    if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value < 10**18:
        raise ValueError()
    return value


# Lookups ---------------------------------------------------------------------
def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def leg_id(owner, key):
    # Keyed, so a member cannot guess device numbers from the ID.
    return hmac.new(LEG_KEY, f'{owner}:{key}'.encode(), hashlib.sha256).hexdigest()[:24]


def entries(c, owner, ident):
    return [(x['key'], json.loads(x['row']), x['version']) for x in c.execute("SELECT key,row,version FROM logbook WHERE uid=? AND json_extract(row,'$.sailingTrip.id')=? ORDER BY key", (owner, ident))]


def planned(c, owner, ident):
    """The owner's plan for an adventure nobody has recorded yet, or None."""
    found = c.execute('SELECT row FROM plans WHERE uid=? AND id=?', (owner, ident)).fetchone()
    return json.loads(found['row']) if found else None


def access(c, u, owner, ident, plan=False):
    """Return (access, log entries), or refuse. With plan, an adventure still being planned has no entries."""
    level = 'owner'
    if owner != u['id']:
        found = c.execute('SELECT m.access FROM adventure_members m JOIN users o ON o.id=m.owner WHERE m.owner=? AND m.adventure=? AND m.uid=? AND m.revoked=0 AND o.active=1', (owner, ident, u['id'])).fetchone()
        if not found:
            raise missing()
        level = found['access']
    rows = entries(c, owner, ident)
    if not rows and not (plan and planned(c, owner, ident)):
        raise missing()
    return level, rows


def known_ref(c, ref, uid):
    return isinstance(ref, str) and bool(c.execute('SELECT 1 FROM invite_crew WHERE crew_ref=? AND owner=?', (ref, uid)).fetchone())


def account_of(c, owner, ref):
    """The account that accepted an invitation for this crew reference."""
    for sql in ('SELECT redeemed_uid AS uid FROM adventure_links WHERE owner=? AND crew_ref=? AND redeemed_uid IS NOT NULL',
                'SELECT redeemed_uid AS uid FROM invite_crew WHERE owner=? AND crew_ref=? AND redeemed_uid IS NOT NULL'):
        row = c.execute(sql, (owner, ref)).fetchone()
        if row:
            return row['uid']
    return None


# Reading ---------------------------------------------------------------------
def joined(c, u):
    result = []
    for m in c.execute('SELECT m.owner,m.adventure,m.access FROM adventure_members m JOIN users o ON o.id=m.owner WHERE m.uid=? AND m.revoked=0 AND o.active=1 ORDER BY m.created', (u['id'],)).fetchall():
        rows = entries(c, m['owner'], m['adventure'])
        plan = None if rows else planned(c, m['owner'], m['adventure'])
        name = rows[0][1]['sailingTrip']['name'] if rows else (plan or {}).get('name')
        if name:
            days = sorted(r.get('date') or '' for _, r, _ in rows)
            start, end = (days[0], days[-1]) if rows else (plan.get('start') or '', plan.get('end') or plan.get('start') or '')
            result.append({'owner': m['owner'], 'id': m['adventure'], 'name': name, 'access': m['access'], 'ownerName': owner_name(c, m['owner'], m['adventure']), 'planned': not rows, 'start': start, 'end': end})
    return result


def owner_name(c, owner, ident):
    row = c.execute('SELECT owner_name FROM adventures WHERE owner=? AND id=?', (owner, ident)).fetchone()
    return row['owner_name'] if row else 'Trip owner'


def member_list(c, owner, ident):
    result = []
    now = int(time.time())
    for m in c.execute('SELECT m.*,u.email,u.active FROM adventure_members m LEFT JOIN users u ON u.id=m.uid WHERE m.owner=? AND m.adventure=? AND m.revoked=0 ORDER BY m.created,m.name', (owner, ident)).fetchall():
        link = c.execute('SELECT expires FROM adventure_links WHERE owner=? AND crew_ref=? AND used=0 AND expires>?', (owner, m['crew_ref'], now)).fetchone()
        status = ('active' if m['active'] else 'disabled') if m['uid'] is not None else 'pending' if link else 'expired'
        result.append({'ref': m['ref'], 'name': m['name'], 'access': m['access'], 'status': status, 'email': m['email'], 'expires': link['expires'] if link and m['uid'] is None else None})
    return result


def view(c, u, owner, ident):
    level, rows = access(c, u, owner, ident, plan=True)
    plan = None if rows else planned(c, owner, ident)
    # A plan shows the same safe fields as a recorded adventure, plus its dates and route.
    first = rows[0][1] if rows else {'sailingTrip': {'name': plan['name']}, **{k: plan.get(k) for k in ('boat', 'boatModel', 'boatLength', 'crew') if plan.get(k)}}
    legs = []
    for key, row, _ in rows:
        source, trip = json.loads(key)
        span = c.execute('SELECT count(*) AS count,max(ts) AS latest FROM points WHERE uid=? AND trip=? AND source=?', (owner, trip, source)).fetchone()
        ident_leg = leg_id(owner, key)
        # Device numbers belong to the owner's account. Members get the leg ID instead.
        shown = source if level == 'owner' or not source.startswith('device:') else 'device:' + ident_leg
        legs.append({'leg': ident_leg, 'trip': trip, 'source': shown, 'count': span['count'], 'latest': span['latest'], 'date': row['date'], 'from': row.get('from', ''), 'to': row.get('to', ''), 'crewMood': row.get('crewMood', ''), 'crewMoment': row.get('crewMoment', '')})
    legs.sort(key=lambda x: x['latest'])
    names = {owner: owner_name(c, owner, ident)}
    for m in c.execute('SELECT uid,name FROM adventure_members WHERE owner=? AND adventure=? AND uid IS NOT NULL ORDER BY created', (owner, ident)):
        names[m['uid']] = m['name']
    present = {leg['leg'] for leg in legs}
    memories = [{'id': m['id'], 'author': names.get(m['author'], 'Crew member'), 'mine': m['author'] == u['id'], 'leg': m['leg'] if m['leg'] in present else None, 'body': m['body'], 'created': m['created'], 'edited': m['version'] > 1, 'version': m['version']}
                for m in c.execute('SELECT * FROM memories WHERE owner=? AND adventure=? ORDER BY created,id', (owner, ident))]
    result = {'id': ident, 'owner': owner, 'name': first['sailingTrip']['name'], 'access': level, 'ownerName': names[owner],
              'boat': first.get('boat', ''), 'boatModel': first.get('boatModel', ''), 'boatLength': first.get('boatLength', 0),
              'crew': [p['name'] for p in first.get('crew', [])], 'legs': legs, 'memories': memories}
    if plan is not None:
        result['planned'] = {k: plan.get(k, '') for k in ('start', 'end', 'from', 'to')}
    result['prepare'] = prepare_list(c, u, owner, ident, names)
    ready(c, u, owner, ident, level, result)
    if level != 'guest':
        result['expenses'] = expenses(c, u, owner, ident, rows, names)
    planned_route = c.execute('SELECT row,version FROM planned_routes WHERE owner=? AND adventure=?', (owner, ident)).fetchone()
    result['route'] = json.loads(planned_route['row']) if planned_route else None
    result['routeVersion'] = planned_route['version'] if planned_route else 0
    result['markers'] = [dict(x) for x in c.execute('SELECT id,leg,ts,title,note,version FROM markers WHERE owner=? AND adventure=? ORDER BY ts,id', (owner, ident)) if x['leg'] in present]
    result['manual'] = manual(c, owner, ident)
    photos.attach(c, u, owner, ident, rows, names, result)
    if level == 'owner':
        result['members'] = member_list(c, owner, ident)
        result['people'] = []
        for person in first.get('crew', []):
            ref = person.get('crewRef')
            account = c.execute('SELECT email FROM users WHERE id=?', (account_of(c, owner, ref) if ref else None,)).fetchone()
            waiting = ref and c.execute('SELECT 1 FROM adventure_members WHERE owner=? AND adventure=? AND crew_ref=? AND revoked=0', (owner, ident, ref)).fetchone()
            result['people'].append({'name': person['name'], 'crewRef': ref, 'email': account['email'] if account else None, 'joined': bool(waiting)})
        result['others'] = other_crew(c, owner, ident, first.get('crew', []))
        result['named'] = bool(c.execute('SELECT 1 FROM adventures WHERE owner=? AND id=?', (owner, ident)).fetchone())
    return result


def other_crew(c, owner, ident, crew):
    """People from the owner's other trips, so nobody has to be typed in or invited as a stranger again."""
    fold = lambda name: ' '.join(name.split()).casefold()
    refs = {p['crewRef'] for p in crew if p.get('crewRef')}
    names = {fold(p['name']) for p in crew} | {fold(x['owner_name']) for x in c.execute('SELECT owner_name FROM adventures WHERE owner=?', (owner,))}
    for m in c.execute('SELECT crew_ref,name FROM adventure_members WHERE owner=? AND adventure=? AND revoked=0', (owner, ident)):
        refs.add(m['crew_ref'])
        names.add(fold(m['name']))
    found = {}
    rows = [json.loads(x['row']) for x in c.execute('SELECT row FROM plans WHERE uid=? UNION ALL SELECT row FROM logbook WHERE uid=?', (owner, owner))]
    # Someone invited before is offered even when their name was typed into this trip: that line is then theirs.
    # A bare name is offered only when nobody by that name is here or was invited.
    for p in sorted((p for row in rows for p in row.get('crew') or []), key=lambda p: not p.get('crewRef')):
        ref, name = p.get('crewRef'), fold(p['name'])
        if ref in refs if ref else name in names:
            continue
        found.setdefault(ref or name, {'name': p['name'], 'crewRef': ref})
        names.add(name)
    for person in found.values():
        account = c.execute('SELECT email FROM users WHERE id=? AND active=1', (account_of(c, owner, person['crewRef']) if person['crewRef'] else None,)).fetchone()
        person['email'] = account['email'] if account else None
    return sorted(found.values(), key=lambda p: p['name'].casefold())[:200]


def track(c, u, owner, ident, leg):
    _, rows = access(c, u, owner, ident)
    for key, _, _ in rows:
        if leg_id(owner, key) == leg:
            source, trip = json.loads(key)
            points = c.execute('SELECT ts,lat,lon,sog,cog,hs,roll FROM points WHERE uid=? AND trip=? AND source=? ORDER BY ts DESC LIMIT 20000', (owner, trip, source)).fetchall()
            return [dict(x) for x in reversed(points)]
    raise Refused(404, 'Leg not found')


# Links -----------------------------------------------------------------------
def close_links(c, owner, ref):
    c.execute('UPDATE adventure_links SET used=1 WHERE owner=? AND crew_ref=? AND used=0', (owner, ref))
    c.execute('UPDATE invites SET used=1 WHERE used=0 AND hash IN(SELECT hash FROM invite_crew WHERE owner=? AND crew_ref=?)', (owner, ref))


def register(c, owner, ref, name, key, expires, used, uid=None):
    """Keep every crew reference in invite_crew, where earlier releases look it up."""
    c.execute("INSERT INTO invites(hash,role,expires,used) VALUES(?,'member',?,?)", (key, expires, int(used)))
    if c.execute('SELECT 1 FROM invite_crew WHERE owner=? AND crew_ref=?', (owner, ref)).fetchone():
        c.execute('UPDATE invite_crew SET hash=?,redeemed_uid=? WHERE owner=? AND crew_ref=?', (key, uid, owner, ref))
    else:
        c.execute('INSERT INTO invite_crew(hash,owner,crew_ref,name,redeemed_uid) VALUES(?,?,?,?,?)', (key, owner, ref, name, uid))


def issue(app, c, u, ref, name):
    """One single-use link per person. A newer link replaces the earlier one."""
    close_links(c, u['id'], ref)
    raw = app.token()
    key = digest(raw)
    expires = int(time.time()) + LINK_SECONDS
    c.execute('INSERT INTO adventure_links(hash,owner,crew_ref,expires) VALUES(?,?,?,?)', (key, u['id'], ref, expires))
    # Only an administrator's link may also open a new account.
    register(c, u['id'], ref, name, key, expires, u['role'] != 'admin')
    return app.ORIGIN + app.BASE + '#join=' + raw


def invitation(c, token):
    """Who invites, and to which trip, for someone holding an unused link. Nothing else about the trip."""
    link = c.execute('SELECT l.owner,l.crew_ref FROM adventure_links l JOIN users o ON o.id=l.owner WHERE l.hash=? AND l.used=0 AND l.expires>? AND o.active=1', (digest(token), int(time.time()))).fetchone() if isinstance(token, str) else None
    for m in c.execute('SELECT adventure FROM adventure_members WHERE owner=? AND crew_ref=? AND uid IS NULL AND revoked=0 ORDER BY created DESC', (link['owner'], link['crew_ref'])).fetchall() if link else ():
        rows = entries(c, link['owner'], m['adventure'])
        name = rows[0][1]['sailingTrip']['name'] if rows else (planned(c, link['owner'], m['adventure']) or {}).get('name')
        if name:
            return {'trip': name, 'owner': owner_name(c, link['owner'], m['adventure'])}
    raise Refused(403, 'Expired or invalid invite')


def redeem(c, key, uid):
    """Attach an account to every adventure waiting for this person."""
    link = c.execute('SELECT owner,crew_ref FROM adventure_links WHERE hash=?', (key,)).fetchone() or c.execute('SELECT owner,crew_ref FROM invite_crew WHERE hash=?', (key,)).fetchone()
    if not link:
        return None
    person = (link['owner'], link['crew_ref'])
    c.execute('UPDATE adventure_links SET used=1,redeemed_uid=? WHERE hash=?', (uid, key))
    c.execute('UPDATE invites SET used=1 WHERE hash=?', (key,))
    c.execute('UPDATE invite_crew SET redeemed_uid=? WHERE hash=?', (uid, key))
    opened = None
    for m in c.execute('SELECT ref,adventure,access FROM adventure_members WHERE owner=? AND crew_ref=? AND uid IS NULL AND revoked=0 ORDER BY created DESC', person).fetchall():
        active = c.execute('SELECT ref FROM adventure_members WHERE owner=? AND adventure=? AND uid=? AND revoked=0', (link['owner'], m['adventure'], uid)).fetchone()
        if active:
            # Already inside, for example as a guest. The new invitation takes over.
            c.execute('UPDATE adventure_members SET revoked=1 WHERE ref=?', (m['ref'],))
            carry_person(c, link['owner'], m['adventure'], active['ref'], link['crew_ref'])
            c.execute("UPDATE adventure_members SET crew_ref=?,access=CASE WHEN ?='crew' THEN 'crew' ELSE access END WHERE ref=?", (link['crew_ref'], m['access'], active['ref']))
        else:
            c.execute('UPDATE adventure_members SET uid=? WHERE ref=?', (uid, m['ref']))
        opened = opened or {'owner': link['owner'], 'id': m['adventure']}
    return opened


def carry_person(c, owner, ident, member, ref):
    """An account takes over another invitation. What it shared in the costs so far comes along."""
    old = c.execute('SELECT p.id FROM expense_people p JOIN adventure_members m ON m.crew_ref=p.ref AND m.owner=p.owner AND m.adventure=p.adventure WHERE m.ref=? AND p.ref<>?', (member, ref)).fetchone()
    if not old:
        return
    new = c.execute('SELECT id FROM expense_people WHERE owner=? AND adventure=? AND ref=?', (owner, ident, ref)).fetchone()
    if not new:
        purse(c, owner, ident, entries(c, owner, ident))
        new = c.execute('SELECT id FROM expense_people WHERE owner=? AND adventure=? AND ref=?', (owner, ident, ref)).fetchone()
    if new:
        # The two lines stay apart, so opening someone else's link by mistake can be undone.
        c.execute('UPDATE expense_people SET same=NULL WHERE id=?', (new['id'],))
        c.execute('UPDATE expense_people SET same=? WHERE id=?', (new['id'], old['id']))
    else:
        c.execute('UPDATE expense_people SET ref=? WHERE id=?', (ref, old['id']))


def join(c, u, data):
    key = digest(data['invite']) if isinstance(data.get('invite'), str) else ''
    link = c.execute('SELECT owner FROM adventure_links WHERE hash=? AND used=0 AND expires>?', (key, int(time.time()))).fetchone()
    if not link or not c.execute('SELECT 1 FROM users WHERE id=? AND active=1', (link['owner'],)).fetchone():
        raise Refused(403, 'Expired or invalid invite')
    if link['owner'] == u['id']:
        raise Refused(409, 'This is your own trip. Send the link to your crew.')
    opened = redeem(c, key, u['id'])
    if not opened:
        raise Refused(403, 'Expired or invalid invite')
    return opened


# Managing access (owner only) ------------------------------------------------
def invite(app, c, u, data):
    if set(data) - {'account', 'id', 'name', 'access', 'ownerName', 'crewRef', 'uid', 'ref', 'relink'}:
        raise ValueError()
    ident = identifier(data['id'])
    if data['access'] not in ACCESS:
        raise ValueError()
    level, mine, host = data['access'], words(data['ownerName'], 100), u['id']
    name = words(data['name'], 100)
    rows = entries(c, host, ident)
    plan = None if rows else planned(c, host, ident)
    if not rows and plan is None:
        raise missing()
    if 'uid' in data and u['role'] != 'admin':
        raise Refused(403, 'Admin only')
    people = rows[0][1].get('crew', []) if rows else plan.get('crew', [])
    current = None
    if data.get('ref') is not None:
        current = c.execute('SELECT * FROM adventure_members WHERE ref=? AND owner=? AND adventure=? AND revoked=0', (identifier(data['ref']), host, ident)).fetchone()
        if not current:
            raise missing()
        ref, name, level = current['crew_ref'], current['name'], current['access']
    elif data.get('crewRef') is not None:
        ref = identifier(data['crewRef'])
        person = next((p for p in people if p.get('crewRef') == ref), None)
        if person:
            name = person['name']
        elif known_ref(c, ref, host):
            # Sailed with the owner before. The same person joins this trip's crew list.
            if level == 'crew':
                add_to_crew(c, host, rows, name, ref, (ident, plan) if plan is not None else None)
        else:
            raise ValueError()
    else:
        same = [p for p in people if p['name'].casefold() == name.casefold()]
        if same and all(p.get('crewRef') for p in same):
            raise Refused(409, name + ' is already on the crew list. Choose them from the list.')
        ref = str(uuid.uuid4())
        if level == 'crew':
            add_to_crew(c, host, rows, name, ref, (ident, plan) if plan is not None else None)
    current = current or c.execute('SELECT * FROM adventure_members WHERE owner=? AND adventure=? AND crew_ref=? AND revoked=0', (host, ident, ref)).fetchone()
    if current and current['uid'] is not None:
        raise Refused(409, current['name'] + ' already has access')
    if data.get('relink') is True:
        # The earlier link reached the wrong person. Forget that account here, and give them back their own costs.
        c.execute('UPDATE expense_people SET same=NULL WHERE owner=? AND adventure=? AND same IN (SELECT id FROM expense_people WHERE owner=? AND adventure=? AND ref=?)', (host, ident, host, ident, ref))
        for table in ('adventure_links', 'invite_crew'):
            c.execute(f'UPDATE {table} SET redeemed_uid=NULL WHERE owner=? AND crew_ref=?', (host, ref))
    account = account_of(c, host, ref)
    if 'uid' in data:
        chosen = whole(data['uid'])
        if account is not None and account != chosen:
            raise Refused(409, name + ' already uses another account')
        account = chosen
    if account is not None:
        target = c.execute('SELECT id,active FROM users WHERE id=?', (account,)).fetchone()
        if not target or not target['active'] or account == host:
            raise Refused(409, 'Choose an active account other than your own')
        if c.execute('SELECT 1 FROM adventure_members WHERE owner=? AND adventure=? AND uid=? AND revoked=0', (host, ident, account)).fetchone():
            raise Refused(409, 'This account already has access')
    c.execute('INSERT INTO adventures VALUES(?,?,?) ON CONFLICT(owner,id) DO UPDATE SET owner_name=excluded.owner_name', (host, ident, mine))
    if not current:
        if c.execute('SELECT count(*) FROM adventure_members WHERE owner=? AND adventure=? AND revoked=0', (host, ident)).fetchone()[0] >= 60:
            raise Refused(409, 'Up to 60 people can join a trip')
        member = str(uuid.uuid4())
        c.execute('INSERT INTO adventure_members(ref,owner,adventure,crew_ref,name,access,created) VALUES(?,?,?,?,?,?,?)', (member, host, ident, ref, name, level, int(time.time())))
    else:
        member = current['ref']
    if account is None:
        return {'ref': member, 'link': issue(app, c, u, ref, name)}
    c.execute('UPDATE adventure_members SET uid=? WHERE ref=?', (account, member))
    if account_of(c, host, ref) is None:
        # Remember the account for the next adventure with this person.
        close_links(c, host, ref)
        register(c, host, ref, name, digest(app.token()), 0, True, account)
    return {'ref': member, 'link': None}


def add_to_crew(c, host, rows, name, ref, plan=None):
    """Link or add one person in every leg, or in the plan, so the group stays consistent."""
    for key, row, version in rows or [(None, plan[1], None)] if plan else rows:
        crew = row.setdefault('crew', [])
        person = next((p for p in crew if p['name'].casefold() == name.casefold() and not p.get('crewRef')), None)
        if person:
            person['crewRef'] = ref
        elif len(crew) >= 30:
            raise Refused(409, 'The crew list is full')
        else:
            crew.append({'name': name, 'role': 'Crew', 'crewRef': ref})
        if key is None:
            c.execute('UPDATE plans SET row=?,version=version+1 WHERE uid=? AND id=?', (json.dumps(row, allow_nan=False), host, plan[0]))
        else:
            c.execute('UPDATE logbook SET row=?,version=? WHERE uid=? AND key=?', (json.dumps(row, allow_nan=False), version + 1, host, key))


def managed(c, u, data, extra=()):
    if set(data) - {'account', 'id', 'ref', *extra}:
        raise ValueError()
    row = c.execute('SELECT * FROM adventure_members WHERE ref=? AND owner=? AND adventure=? AND revoked=0', (identifier(data['ref']), u['id'], identifier(data['id']))).fetchone()
    if not row:
        raise missing()
    return row


def revoke(c, u, data):
    m = managed(c, u, data)
    c.execute('UPDATE adventure_members SET revoked=1 WHERE ref=?', (m['ref'],))
    forget_person(c, u['id'], m['adventure'], m['uid'], days=True)
    if m['uid'] is None and not c.execute('SELECT 1 FROM adventure_members WHERE owner=? AND crew_ref=? AND uid IS NULL AND revoked=0', (u['id'], m['crew_ref'])).fetchone():
        close_links(c, u['id'], m['crew_ref'])
    return {'ok': True}


def change_access(c, u, data):
    m = managed(c, u, data, ('access',))
    if data['access'] not in ACCESS:
        raise ValueError()
    c.execute('UPDATE adventure_members SET access=? WHERE ref=?', (data['access'], m['ref']))
    if data['access'] == 'guest':
        forget_person(c, u['id'], m['adventure'], m['uid'], days=True)
    return {'ok': True}


# Contributions ---------------------------------------------------------------
def contributor(c, u, data, plan=False):
    """Owner or crew. Guests are read-only."""
    owner = whole(data['host']) if 'host' in data else u['id']
    ident = identifier(data['id'])
    level, rows = access(c, u, owner, ident, plan)
    if level == 'guest':
        raise Refused(403, 'Your access is read-only')
    return owner, ident, level, rows


def save_memory(app, c, u, data):
    if set(data) - {'account', 'host', 'id', 'memory'}:
        raise ValueError()
    owner, ident, _, rows = contributor(c, u, data)
    item = data['memory']
    if not isinstance(item, dict) or set(item) != {'id', 'version', 'leg', 'body'}:
        raise ValueError()
    body, leg, version = words(item['body'], 2000), item['leg'], whole(item['version'])
    if leg is not None and leg not in {leg_id(owner, key) for key, _, _ in rows}:
        raise ValueError()
    now = int(time.time())
    if item['id'] is None:
        if not app.rate('memory:' + str(u['id']), 30, 60):
            raise Refused(429, 'Try again in a minute')
        if c.execute('SELECT count(*) FROM memories WHERE owner=? AND adventure=?', (owner, ident)).fetchone()[0] >= 2000:
            raise Refused(409, 'This trip has reached its limit of memories')
        c.execute('INSERT INTO memories VALUES(?,?,?,?,?,?,?,?,1)', (str(uuid.uuid4()), owner, ident, u['id'], leg, body, now, now))
    else:
        old = c.execute('SELECT version FROM memories WHERE id=? AND owner=? AND adventure=? AND author=?', (identifier(item['id']), owner, ident, u['id'])).fetchone()
        if not old:
            raise Refused(404, 'Memory not found')
        if old['version'] != version:
            raise Refused(409, 'This memory changed. Reload before saving.')
        c.execute('UPDATE memories SET body=?,leg=?,updated=?,version=version+1 WHERE id=?', (body, leg, now, item['id']))
    return view(c, u, owner, ident)


def delete_memory(c, u, data):
    if set(data) - {'account', 'host', 'id', 'memory'}:
        raise ValueError()
    owner, ident, level, _ = contributor(c, u, data)
    found = c.execute('SELECT author FROM memories WHERE id=? AND owner=? AND adventure=?', (identifier(data['memory']), owner, ident)).fetchone()
    if not found or (level != 'owner' and found['author'] != u['id']):
        raise Refused(404, 'Memory not found')
    c.execute('DELETE FROM memories WHERE id=?', (data['memory'],))
    photos.forget(c, data['memory'])
    return view(c, u, owner, ident)


# Debrief markers. Written by the adventure owner, read by everyone with access.
def save_marker(app, c, u, data):
    if set(data) != {'account', 'id', 'marker'}:
        raise ValueError()
    ident, item = identifier(data['id']), data['marker']
    _, rows = access(c, u, u['id'], ident)
    if not isinstance(item, dict) or set(item) != {'id', 'version', 'leg', 'ts', 'title', 'note'}:
        raise ValueError()
    title, ts, version = words(item['title'], 100), whole(item['ts']), whole(item['version'])
    if not isinstance(item['note'], str) or len(item['note'].strip()) > 1000:
        raise ValueError()
    key = next((key for key, _, _ in rows if leg_id(u['id'], key) == item['leg']), None)
    if key is None:
        raise Refused(404, 'Leg not found')
    source, trip = json.loads(key)
    if not c.execute('SELECT 1 FROM points WHERE uid=? AND trip=? AND source=? AND ts=?', (u['id'], trip, source, ts)).fetchone():
        raise Refused(409, 'Choose a moment on this track')
    if item['id'] is None:
        if c.execute('SELECT count(*) FROM markers WHERE owner=? AND adventure=?', (u['id'], ident)).fetchone()[0] >= 500:
            raise Refused(409, 'Up to 500 markers fit in a trip')
        c.execute('INSERT INTO markers VALUES(?,?,?,?,?,?,?,1)', (str(uuid.uuid4()), u['id'], ident, item['leg'], ts, title, item['note'].strip()))
    else:
        old = c.execute('SELECT version FROM markers WHERE id=? AND owner=? AND adventure=?', (identifier(item['id']), u['id'], ident)).fetchone()
        if not old:
            raise Refused(404, 'Marker not found')
        if old['version'] != version:
            raise Refused(409, 'This marker changed. Reload before saving.')
        c.execute('UPDATE markers SET leg=?,ts=?,title=?,note=?,version=version+1 WHERE id=?', (item['leg'], ts, title, item['note'].strip(), item['id']))
    return view(c, u, u['id'], ident)


def delete_marker(app, c, u, data):
    if set(data) != {'account', 'id', 'marker'}:
        raise ValueError()
    ident = identifier(data['id'])
    access(c, u, u['id'], ident)
    if not c.execute('DELETE FROM markers WHERE id=? AND owner=? AND adventure=?', (identifier(data['marker']), u['id'], ident)).rowcount:
        raise Refused(404, 'Marker not found')
    return view(c, u, u['id'], ident)


# Legs known only from a logbook. Typed by the owner, never drawn as a track.
def manual(c, owner, ident):
    found = [{'id': x['id'], 'version': x['version'], **json.loads(x['row'])} for x in c.execute('SELECT * FROM manual_legs WHERE owner=? AND adventure=?', (owner, ident))]
    return sorted(found, key=lambda x: (x['date'], x['end'], x['id']))


def typed_leg(row):
    if not isinstance(row, dict) or set(row) != {'date', 'end', 'from', 'to', 'miles', 'hours', 'night', 'note'}:
        raise ValueError()
    for k in ('date', 'end'):
        if not isinstance(row[k], str) or not re.fullmatch(r'\d{4}-\d\d-\d\d', row[k]) or not '1950' <= row[k][:4] <= '2100':
            raise ValueError()
        date.fromisoformat(row[k])
    if row['end'] < row['date'] or not isinstance(row['note'], str) or len(row['note'].strip()) > 1000:
        raise ValueError()
    for k, limit in (('miles', 50000), ('hours', 8784), ('night', 8784)):
        v = row[k]
        if (v is None and k != 'miles') or (not isinstance(v, bool) and isinstance(v, (int, float)) and 0 <= v <= limit):
            continue
        raise ValueError()
    return {'date': row['date'], 'end': row['end'], 'from': words(row['from'], 100), 'to': words(row['to'], 100), **{k: row[k] for k in ('miles', 'hours', 'night')}, 'note': row['note'].strip()}


def add_manual(c, host, ident, row):
    if c.execute('SELECT count(*) FROM manual_legs WHERE owner=? AND adventure=?', (host, ident)).fetchone()[0] >= 200:
        raise Refused(409, 'Up to 200 legs without GPS fit in a trip')
    leg = str(uuid.uuid4())
    c.execute('INSERT INTO manual_legs VALUES(?,?,?,?,1)', (leg, host, ident, json.dumps(row, allow_nan=False)))
    return leg


def save_manual(app, c, u, data):
    if set(data) != {'account', 'id', 'leg'} or not isinstance(data['leg'], dict) or set(data['leg']) != {'id', 'version', 'row'}:
        raise ValueError()
    ident, item = identifier(data['id']), data['leg']
    access(c, u, u['id'], ident)
    row = typed_leg(item['row'])
    if item['id'] is None:
        add_manual(c, u['id'], ident, row)
    else:
        old = c.execute('SELECT version FROM manual_legs WHERE id=? AND owner=? AND adventure=?', (identifier(item['id']), u['id'], ident)).fetchone()
        if not old:
            raise Refused(404, 'Leg not found')
        if old['version'] != whole(item['version']):
            raise Refused(409, 'This leg changed. Reload before saving.')
        c.execute('UPDATE manual_legs SET row=?,version=version+1 WHERE id=?', (json.dumps(row, allow_nan=False), item['id']))
    return view(c, u, u['id'], ident)


def remove_manual(app, c, u, data):
    """Delete a typed leg, or let a recording of the same passage take its place."""
    if set(data) != {'account', 'id', 'leg', 'recorded'}:
        raise ValueError()
    ident, leg = identifier(data['id']), identifier(data['leg'])
    _, rows = access(c, u, u['id'], ident)
    if not c.execute('SELECT 1 FROM manual_legs WHERE id=? AND owner=? AND adventure=?', (leg, u['id'], ident)).fetchone():
        raise Refused(404, 'Leg not found')
    if data['recorded'] is not None:
        if data['recorded'] not in {leg_id(u['id'], key) for key, _, _ in rows}:
            raise Refused(404, 'Recorded leg not found')
        passport.move_entries(c, u['id'], leg, data['recorded'])
    c.execute('DELETE FROM manual_legs WHERE id=?', (leg,))
    return view(c, u, u['id'], ident)


# HTTP ------------------------------------------------------------------------
READS = ('adventure', 'adventure-track', 'passport')
# Preparation lists, shared by everyone sailing. Guests read them.
LISTS = ('tasks', 'provisions', 'equipment', 'inspection', 'safety')


def prepare_list(c, u, owner, ident, names):
    return [{'id': x['id'], 'list': x['list'], 'text': x['text'], 'who': x['who'], 'done': bool(x['done']), 'doneBy': names.get(x['done_by'], 'Crew member') if x['done'] else None,
             'mine': x['author'] == u['id'], 'version': x['version']}
            for x in c.execute('SELECT * FROM prepare_items WHERE owner=? AND adventure=? ORDER BY created,id', (owner, ident))]


def prepare_text(value, limit):
    if not isinstance(value, str) or len(value.strip()) > limit:
        raise ValueError()
    return ' '.join(value.split())


def prepare_add(app, c, u, data):
    """Add one or several lines, for example a whole checklist, to one list."""
    if set(data) - {'account', 'host', 'id', 'list', 'items'}:
        raise ValueError()
    owner, ident, _, _ = contributor(c, u, data, plan=True)
    items = data['items']
    if data['list'] not in LISTS or not isinstance(items, list) or not 1 <= len(items) <= 60:
        raise ValueError()
    clean = [(prepare_text(x['text'], 200), prepare_text(x['who'], 100)) for x in items if isinstance(x, dict) and set(x) == {'text', 'who'}]
    if len(clean) != len(items) or not all(text for text, _ in clean):
        raise ValueError()
    if not app.rate('prepare:' + str(u['id']), 60, 60):
        raise Refused(429, 'Try again in a minute')
    if c.execute('SELECT count(*) FROM prepare_items WHERE owner=? AND adventure=?', (owner, ident)).fetchone()[0] + len(clean) > 1000:
        raise Refused(409, 'Up to 1,000 lines fit in the preparation lists')
    now = int(time.time())
    for i, (text, who) in enumerate(clean):
        c.execute('INSERT INTO prepare_items VALUES(?,?,?,?,?,?,0,NULL,?,?,1)', (str(uuid.uuid4()), owner, ident, data['list'], text, who, u['id'], now * 1000 + i))
    return view(c, u, owner, ident)


def prepare_save(app, c, u, data):
    """Change the text, who does it, or tick it. Anyone sailing may, as on a paper list."""
    if set(data) - {'account', 'host', 'id', 'item'}:
        raise ValueError()
    owner, ident, _, _ = contributor(c, u, data, plan=True)
    item = data['item']
    if not isinstance(item, dict) or set(item) != {'id', 'version', 'text', 'who', 'done'} or not isinstance(item['done'], bool):
        raise ValueError()
    text, who, version = prepare_text(item['text'], 200), prepare_text(item['who'], 100), whole(item['version'])
    if not app.rate('prepare:' + str(u['id']), 60, 60):
        raise Refused(429, 'Try again in a minute')
    if not text:
        raise ValueError()
    old = c.execute('SELECT * FROM prepare_items WHERE id=? AND owner=? AND adventure=?', (identifier(item['id']), owner, ident)).fetchone()
    if not old:
        raise Refused(404, 'This line was removed')
    if old['version'] != version:
        raise Refused(409, 'Someone changed this line. It shows the latest now.')
    done_by = (old['done_by'] if old['done'] else u['id']) if item['done'] else None
    c.execute('UPDATE prepare_items SET text=?,who=?,done=?,done_by=?,version=version+1 WHERE id=?', (text, who, int(item['done']), done_by, old['id']))
    return view(c, u, owner, ident)


def prepare_delete(app, c, u, data):
    if set(data) - {'account', 'host', 'id', 'item'}:
        raise ValueError()
    owner, ident, level, _ = contributor(c, u, data, plan=True)
    if not app.rate('prepare:' + str(u['id']), 60, 60):
        raise Refused(429, 'Try again in a minute')
    old = c.execute('SELECT author FROM prepare_items WHERE id=? AND owner=? AND adventure=?', (identifier(data['item']), owner, ident)).fetchone()
    if not old or (level != 'owner' and old['author'] != u['id']):
        raise Refused(404, 'This line was removed')
    c.execute('DELETE FROM prepare_items WHERE id=?', (data['item'],))
    return view(c, u, owner, ident)


# Who can sail when, the watch rota, and who to call ashore.
STATES = ('yes', 'maybe', 'no')
WATCH_HOURS = (2, 3, 4, 6)


def aboard(c, owner, ident):
    """The owner and every member who still has access, by account."""
    people = {owner: owner_name(c, owner, ident)}
    for m in c.execute('SELECT uid,name FROM adventure_members WHERE owner=? AND adventure=? AND uid IS NOT NULL AND revoked=0 ORDER BY created', (owner, ident)):
        people[m['uid']] = m['name']
    return people


def forget_person(c, owner, ident, uid, days=False):
    """Someone who no longer sails leaves no emergency details behind, and on leaving no marked days."""
    if uid is None:
        return
    c.execute('DELETE FROM emergency_contacts WHERE owner=? AND adventure=? AND uid=?', (owner, ident, uid))
    if days:
        c.execute('DELETE FROM prepare_days WHERE owner=? AND adventure=? AND uid=?', (owner, ident, uid))


def ready(c, u, owner, ident, level, result):
    people = aboard(c, owner, ident)
    sailing = {owner} | {m['uid'] for m in c.execute("SELECT uid FROM adventure_members WHERE owner=? AND adventure=? AND uid IS NOT NULL AND revoked=0 AND access='crew'", (owner, ident))}
    days = {}
    for x in c.execute('SELECT uid,day,state FROM prepare_days WHERE owner=? AND adventure=? ORDER BY day', (owner, ident)):
        if x['uid'] in people:
            days.setdefault(x['uid'], {})[x['day']] = x['state']
    result['availability'] = [{'name': name, 'mine': uid == u['id'], 'sailing': uid in sailing, 'days': days.get(uid, {})} for uid, name in people.items()]
    watch = c.execute('SELECT row,version FROM watch_plans WHERE owner=? AND adventure=?', (owner, ident)).fetchone()
    rota = json.loads(watch['row']) if watch else None
    result['watch'] = {**rota, 'version': watch['version']} if rota else None
    result['watchVersion'] = watch['version'] if watch else 0
    # Emergency details: each person sees their own, the owner sees everyone's. Nobody else.
    found = c.execute('SELECT uid,row,updated FROM emergency_contacts WHERE owner=? AND adventure=?' + ('' if level == 'owner' else ' AND uid=?'), (owner, ident) if level == 'owner' else (owner, ident, u['id'])).fetchall()
    result['emergency'] = [{'name': people[x['uid']], 'mine': x['uid'] == u['id'], 'updated': x['updated'], **json.loads(x['row'])} for x in found if x['uid'] in people]
    if level == 'owner':
        given = {x['uid'] for x in found}
        result['emergencyMissing'] = [people[uid] for uid in people if uid in sailing and uid != owner and uid not in given]


def day_of(value):
    if not isinstance(value, str) or not re.fullmatch(r'\d{4}-\d\d-\d\d', value) or not '1950' <= value[:4] <= '2100':
        raise ValueError()
    date.fromisoformat(value)
    return value


def save_days(app, c, u, data):
    """Mark your own days: yes, maybe, no, or None to clear one."""
    if set(data) - {'account', 'host', 'id', 'days'}:
        raise ValueError()
    owner, ident, _, _ = contributor(c, u, data, plan=True)
    days = data['days']
    if not isinstance(days, dict) or not 1 <= len(days) <= 62 or any(v is not None and v not in STATES for v in days.values()):
        raise ValueError()
    for day in days:
        day_of(day)
    if not app.rate('prepare:' + str(u['id']), 60, 60):
        raise Refused(429, 'Try again in a minute')
    for day, state in days.items():
        if state is None:
            c.execute('DELETE FROM prepare_days WHERE owner=? AND adventure=? AND uid=? AND day=?', (owner, ident, u['id'], day))
        else:
            c.execute('INSERT INTO prepare_days VALUES(?,?,?,?,?) ON CONFLICT(owner,adventure,uid,day) DO UPDATE SET state=excluded.state', (owner, ident, u['id'], day, state))
    if c.execute('SELECT count(*) FROM prepare_days WHERE owner=? AND adventure=? AND uid=?', (owner, ident, u['id'])).fetchone()[0] > 120:
        raise Refused(409, 'Up to 120 days can be marked')
    return view(c, u, owner, ident)


def save_watch(app, c, u, data):
    """The owner sets the rota: when it starts, how long a watch is, and who is in each team."""
    if set(data) != {'account', 'id', 'watch', 'version'}:
        raise ValueError()
    ident = identifier(data['id'])
    access(c, u, u['id'], ident, plan=True)
    version, watch = whole(data['version']), data['watch']
    old = c.execute('SELECT version FROM watch_plans WHERE owner=? AND adventure=?', (u['id'], ident)).fetchone()
    if (old['version'] if old else 0) != version:
        raise Refused(409, 'The watches changed. Reload before saving.')
    if not app.rate('prepare:' + str(u['id']), 60, 60):
        raise Refused(429, 'Try again in a minute')
    if watch is None:
        # Keep the row, so an older tab cannot bring back the rota with a reused version.
        c.execute('INSERT INTO watch_plans VALUES(?,?,?,?) ON CONFLICT(owner,adventure) DO UPDATE SET row=excluded.row,version=excluded.version', (u['id'], ident, 'null', version + 1))
        return view(c, u, u['id'], ident)
    if not isinstance(watch, dict) or set(watch) != {'start', 'hours', 'days', 'teams'}:
        raise ValueError()
    start, hours, days, teams = watch['start'], watch['hours'], watch['days'], watch['teams']
    if not isinstance(start, str) or not re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:00', start) or not 0 <= int(start[11:13]) <= 23:
        raise ValueError()
    day_of(start[:10])
    if type(hours) is not int or hours not in WATCH_HOURS or isinstance(days, bool) or not isinstance(days, int) or not 1 <= days <= 30:
        raise ValueError()
    if not isinstance(teams, list) or not 2 <= len(teams) <= 4 or any(not isinstance(t, list) or not 1 <= len(t) <= 10 for t in teams):
        raise ValueError()
    clean = [[words(name, 100) for name in team] for team in teams]
    row = {'start': start, 'hours': hours, 'days': days, 'teams': clean}
    c.execute('INSERT INTO watch_plans VALUES(?,?,?,?) ON CONFLICT(owner,adventure) DO UPDATE SET row=excluded.row,version=excluded.version', (u['id'], ident, json.dumps(row), version + 1))
    return view(c, u, u['id'], ident)


def lines(value, limit):
    """Free text that keeps its line breaks, for a list of medication for example."""
    if not isinstance(value, str) or len(value.strip()) > limit:
        raise ValueError()
    return '\n'.join(' '.join(line.split()) for line in value.strip().splitlines())[:limit]


def save_emergency(app, c, u, data):
    """Your own contact ashore and anything the crew should know. Only you and the owner see it."""
    if set(data) - {'account', 'host', 'id', 'contact'}:
        raise ValueError()
    item = data['contact']
    if item is None:
        # Anyone may remove their own details, also after becoming a guest.
        owner = whole(data['host']) if 'host' in data else u['id']
        ident = identifier(data['id'])
        access(c, u, owner, ident, plan=True)
        if not app.rate('prepare:' + str(u['id']), 60, 60):
            raise Refused(429, 'Try again in a minute')
        c.execute('DELETE FROM emergency_contacts WHERE owner=? AND adventure=? AND uid=?', (owner, ident, u['id']))
        return view(c, u, owner, ident)
    owner, ident, _, _ = contributor(c, u, data, plan=True)
    if not isinstance(item, dict) or set(item) != {'contact', 'relation', 'phone', 'medical'}:
        raise ValueError()
    phone = words(item['phone'], 40)
    if not re.fullmatch(r'[+0-9 ()./-]{5,40}', phone) or sum(ch.isdigit() for ch in phone) < 5:
        raise ValueError()
    row = {'contact': words(item['contact'], 100), 'relation': prepare_text(item['relation'], 60), 'phone': phone, 'medical': lines(item['medical'], 500)}
    if not app.rate('prepare:' + str(u['id']), 60, 60):
        raise Refused(429, 'Try again in a minute')
    c.execute('INSERT INTO emergency_contacts VALUES(?,?,?,?,?) ON CONFLICT(owner,adventure,uid) DO UPDATE SET row=excluded.row,updated=excluded.updated', (owner, ident, u['id'], json.dumps(row), int(time.time())))
    return view(c, u, owner, ident)


# Shared expenses. Amounts are whole cents, so shares always add up. No money moves here.
CURRENCIES = ('EUR', 'RON', 'GBP', 'USD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'TRY', 'AUD', 'CAD', 'NZD')


def tidy(name):
    # Half an emoji, cut by a length limit, cannot be stored.
    return ' '.join(name.split()).encode('utf-8', 'replace').decode()


OWNER = 'o'


class Purse:
    """Who shares the costs of one trip.

    Everyone on the crew list gets a line in expense_people with an ID that never changes, and costs keep
    that ID. Inviting, renaming or removing someone changes their line, not their costs. The owner is 'o';
    a line the owner says is them points to 'o' through `same`, and the answer can be taken back.
    """
    def __init__(self, c, owner, ident, crew):
        self.c, self.owner, self.ident = c, owner, ident
        if self.sync(crew, dry=True):
            # A page being read may be the first to see a changed crew list.
            alone = not c.in_transaction
            if alone:
                c.execute('BEGIN IMMEDIATE')
            try:
                self.sync(crew)
                if alone:
                    c.commit()
            except BaseException:
                if alone:
                    c.rollback()
                raise
        self.sync(crew, dry=True)
        row = c.execute('SELECT owner_name FROM adventures WHERE owner=? AND id=?', (owner, ident)).fetchone()
        self.unlisted = bool(c.execute('SELECT 1 FROM expense_unlisted WHERE owner=? AND adventure=?', (owner, ident)).fetchone())
        mine = [k for k in self.aboard if self.lines[k]['same'] == OWNER]
        self.me = mine[0] if mine else None
        self.free = {k: self.lines[k]['name'] for k in self.aboard if not self.lines[k]['ref']}
        # Asked once, and again if the line that was the owner is gone.
        self.ask = bool(self.free) and not self.me and not self.unlisted
        self.items = [dict(x) for x in c.execute('SELECT * FROM trip_expenses WHERE owner=? AND adventure=? ORDER BY created,id', (owner, ident))]
        used = set()
        for x in self.items:
            r = x['row'] = json.loads(x['row'])
            r['payer'] = self.find(r['payer'])
            r['shared'] = list(dict.fromkeys(self.find(k) for k in r['shared']))
            used |= {r['payer'], *r['shared']}
        self.people = {}
        for k in self.aboard:
            self.people.setdefault(self.find(k), self.lines[k]['name'])
        # Until the owner answers, a name on the list may be them. Costs already theirs keep them aboard.
        if OWNER not in self.people and (not self.ask or OWNER in used):
            self.people[OWNER] = tidy(row['owner_name']) if row else 'Trip owner'
        self.left = {k: self.lines[k]['name'] for k in sorted(used - set(self.people)) if k in self.lines}

    def sync(self, crew, dry=False):
        """Match the crew list to the lines kept for this trip. True when something has to be written."""
        c, at = self.c, (self.owner, self.ident)
        lines = {x['id']: dict(x) for x in c.execute('SELECT * FROM expense_people WHERE owner=? AND adventure=? ORDER BY created,id', at)}
        wanted, seen = [], set()  # (reference or None, name, earlier names)
        for p in crew:
            ref, name = p.get('crewRef'), tidy(p['name'])
            if (ref or name.casefold()) not in seen:
                seen.add(ref or name.casefold())
                wanted.append([ref, name, []])
        members = c.execute('SELECT crew_ref,name,access,uid,revoked FROM adventure_members WHERE owner=? AND adventure=? ORDER BY revoked,created', at).fetchall()
        for m in members:
            name = tidy(m['name'])
            entry = next((w for w in wanted if w[0] == m['crew_ref']), None)
            if entry:
                entry[2].append(name)
            elif m['access'] == 'crew' and m['uid'] is not None and not m['revoked']:
                # Aboard without being on the list by reference: the one free line with that name is them.
                line = next((w for w in wanted if w[0] is None and w[1].casefold() == name.casefold()), None)
                if line:
                    line[0] = m['crew_ref']
                else:
                    wanted.append([m['crew_ref'], name, []])
        changed, now, self.aboard = False, time.time_ns() // 1000, []
        for ref, name, before in sorted(wanted, key=lambda w: w[0] is None):
            found = next((x for x in lines.values() if x['ref'] == ref and (ref or x['fold'] == name.casefold())), None)
            if not found and ref:
                # Invited now. Their costs so far were kept under the name they had. The owner's own line is never given away.
                folds = [n.casefold() for n in (name, *before)]
                found = next((x for f in folds for x in lines.values() if x['ref'] is None and x['fold'] == f and not x['same']), None)
            if not found:
                found = {'id': str(uuid.uuid4()), 'name': name, 'fold': name.casefold(), 'ref': ref, 'same': None}
                changed = True
                if not dry:
                    c.execute('INSERT INTO expense_people VALUES(?,?,?,?,?,?,?,?)', (found['id'], *at, name, found['fold'], ref, None, now + len(self.aboard)))
            elif (found['ref'], found['name']) != (ref, name):
                changed = True
                found.update(ref=ref, name=name, fold=name.casefold())
                if not dry:
                    c.execute('UPDATE expense_people SET ref=?,name=?,fold=? WHERE id=?', (ref, name, found['fold'], found['id']))
            lines[found['id']] = found
            self.aboard.append(found['id'])
        # As on the crew list, not invited people first.
        place = {(w[0] or w[1].casefold()): i for i, w in enumerate(wanted)}
        self.aboard.sort(key=lambda k: place[lines[k]['ref'] or lines[k]['fold']])
        self.lines = lines
        return changed

    def find(self, key):
        """The person a stored ID stands for today."""
        for _ in range(8):
            line = self.lines.get(key)
            if not line or not line['same']:
                break
            key = line['same']
        return key

    def keep(self, key):
        """What to store. The owner's line rather than 'o', so taking back a wrong answer takes these back too."""
        return self.me if key == OWNER and self.me else key

    def state(self):
        # Whatever moves a balance: a cost, a payment, or who counts as whom.
        return digest(json.dumps([[x['id'], x['version'], x['row']['payer'], x['row']['shared']] for x in self.items]))[:16]


def purse(c, owner, ident, rows):
    return Purse(c, owner, ident, (rows[0][1] if rows else planned(c, owner, ident)).get('crew', []))


def expenses(c, u, owner, ident, rows, names):
    who = purse(c, owner, ident, rows)
    me = OWNER
    if owner != u['id']:
        m = c.execute('SELECT crew_ref FROM adventure_members WHERE owner=? AND adventure=? AND uid=? AND revoked=0', (owner, ident, u['id'])).fetchone()
        me = next((who.find(k) for k in who.aboard if who.lines[k]['ref'] == m['crew_ref']), None)
    people = [{'id': k, 'name': name, 'aboard': True} for k, name in who.people.items()] + [{'id': k, 'name': name, 'aboard': False} for k, name in who.left.items()]
    counts = {}
    for p in people:
        # A form opened before the owner said which line is them can follow the person.
        p['also'] = [k for k in who.lines if k != p['id'] and who.find(k) == p['id']]
        n = counts[p['name'].casefold()] = counts.get(p['name'].casefold(), 0) + 1
        if n > 1:
            p['name'] += f' ({n})'
    result = {'people': people, 'me': me if me in who.people else None, 'state': who.state(),
              'items': [{'id': x['id'], 'version': x['version'], 'author': names.get(x['author'], 'Crew member'), 'mine': x['author'] == u['id'], **x['row']} for x in who.items]}
    if owner == u['id']:
        result['self'] = {'choices': [{'id': k, 'name': name} for k, name in who.free.items()], 'chosen': who.me or '', 'ask': who.ask}
    return result


def expense_row(row, allowed):
    if not isinstance(row, dict) or set(row) != {'kind', 'title', 'amount', 'currency', 'payer', 'shared', 'day'} or row['kind'] not in ('expense', 'payment'):
        raise ValueError()
    amount, shared = row['amount'], row['shared']
    if type(amount) is not int or not 1 <= amount <= 10**9 or row['currency'] not in CURRENCIES:
        raise ValueError()
    if not isinstance(shared, list) or not shared or any(not isinstance(x, str) or x not in allowed for x in [row['payer'], *shared]) or len(set(shared)) != len(shared):
        raise ValueError()
    if row['kind'] == 'payment' and (len(shared) != 1 or shared[0] == row['payer']):
        raise ValueError()
    title = prepare_text(row['title'], 100)
    if row['kind'] == 'expense' and not title:
        raise ValueError()
    return {**row, 'title': title, 'day': day_of(row['day'])}


def save_self(app, c, u, data):
    """The owner says which line of the crew list is them, or '' for none."""
    if set(data) != {'account', 'id', 'person'}:
        raise ValueError()
    ident = identifier(data['id'])
    _, rows = access(c, u, u['id'], ident, plan=True)
    who, person = purse(c, u['id'], ident, rows), data['person']
    if not isinstance(person, str) or person and person not in who.free:
        raise ValueError()
    if not app.rate('prepare:' + str(u['id']), 60, 60):
        raise Refused(429, 'Try again in a minute')
    # Only lines still aboard are corrected. A line the owner used to have stays theirs after a rename.
    for k in who.aboard:
        if who.lines[k]['same'] == OWNER:
            c.execute('UPDATE expense_people SET same=NULL WHERE id=?', (k,))
    c.execute('DELETE FROM expense_unlisted WHERE owner=? AND adventure=?', (u['id'], ident))
    if person:
        c.execute('UPDATE expense_people SET same=? WHERE id=?', (OWNER, person))
    else:
        c.execute('INSERT INTO expense_unlisted VALUES(?,?)', (u['id'], ident))
    return view(c, u, u['id'], ident)


def save_expense(app, c, u, data):
    """Anyone sailing adds a cost or records a payment. The author or the owner corrects a cost."""
    if set(data) - {'host'} != {'account', 'id', 'expense', 'state'}:
        raise ValueError()
    owner, ident, level, rows = contributor(c, u, data, plan=True)
    item = data['expense']
    if not isinstance(item, dict) or set(item) != {'id', 'version', 'row'} or not isinstance(item['row'], dict):
        raise ValueError()
    if not app.rate('prepare:' + str(u['id']), 60, 60):
        raise Refused(429, 'Try again in a minute')
    who, sent = purse(c, owner, ident, rows), item['row']
    if not isinstance(sent.get('payer'), str) or not isinstance(sent.get('shared'), list) or any(not isinstance(k, str) for k in sent['shared']) or len(set(sent['shared'])) != len(sent['shared']):
        raise ValueError()
    sent = {**sent, 'payer': who.find(sent['payer']), 'shared': list(dict.fromkeys(who.find(k) for k in sent['shared']))}

    def checked(allowed):
        if not {sent['payer'], *sent['shared']} <= allowed:
            raise Refused(409, 'The crew list changed. Check who paid and who this is for.')
        row = expense_row(sent, allowed)
        return json.dumps({**row, 'payer': who.keep(row['payer']), 'shared': [who.keep(k) for k in row['shared']]})
    if item['id'] is None:
        # Someone who left the crew can still settle what they owe.
        row = checked(set(who.people) | (set(who.left) if sent.get('kind') == 'payment' else set()))
        # A payment answers a balance. If that changed, or someone ticked it already, look again.
        if sent['kind'] == 'payment' and data['state'] != who.state():
            raise Refused(409, 'The expenses changed. They show the latest now.')
        if len(who.items) >= 1000:
            raise Refused(409, 'Up to 1,000 expenses fit in a trip')
        c.execute('INSERT INTO trip_expenses VALUES(?,?,?,?,?,?,1)', (str(uuid.uuid4()), owner, ident, row, u['id'], time.time_ns() // 1000))
        return view(c, u, owner, ident)
    wanted = identifier(item['id'])
    old = next((x for x in who.items if x['id'] == wanted), None)
    if not old or (level != 'owner' and old['author'] != u['id']):
        raise Refused(404, 'This expense was removed')
    if old['version'] != whole(item['version']):
        raise Refused(409, 'This expense changed. It shows the latest now.')
    if old['row']['kind'] != 'expense' or sent.get('kind') != 'expense':
        raise ValueError()
    # Someone who left the crew still has their part in what was already spent.
    row = checked(set(who.people) | {old['row']['payer'], *old['row']['shared']})
    c.execute('UPDATE trip_expenses SET row=?,version=version+1 WHERE id=?', (row, old['id']))
    return view(c, u, owner, ident)


def delete_expense(app, c, u, data):
    if set(data) - {'host'} != {'account', 'id', 'expense'}:
        raise ValueError()
    owner, ident, level, _ = contributor(c, u, data, plan=True)
    if not app.rate('prepare:' + str(u['id']), 60, 60):
        raise Refused(429, 'Try again in a minute')
    old = c.execute('SELECT author FROM trip_expenses WHERE id=? AND owner=? AND adventure=?', (identifier(data['expense']), owner, ident)).fetchone()
    if not old or (level != 'owner' and old['author'] != u['id']):
        raise Refused(404, 'This expense was removed')
    c.execute('DELETE FROM trip_expenses WHERE id=?', (data['expense'],))
    return view(c, u, owner, ident)


# The planned route: waypoints the owner put on the map. A sketch to plan with, not to navigate by.
def number(value, low, high):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not low <= value <= high:
        raise ValueError()
    return value


def save_route(app, c, u, data):
    if set(data) != {'account', 'id', 'route', 'version'}:
        raise ValueError()
    ident = identifier(data['id'])
    access(c, u, u['id'], ident, plan=True)
    version, route = whole(data['version']), data['route']
    old = c.execute('SELECT version FROM planned_routes WHERE owner=? AND adventure=?', (u['id'], ident)).fetchone()
    if (old['version'] if old else 0) != version:
        raise Refused(409, 'The route changed on another device. Discard your changes to see it.')
    if not app.rate('prepare:' + str(u['id']), 60, 60):
        raise Refused(429, 'Try again in a minute')
    if route is not None:
        if not isinstance(route, dict) or set(route) != {'points', 'speed'} or not isinstance(route['points'], list) or not 1 <= len(route['points']) <= 100:
            raise ValueError()
        points = []
        for p in route['points']:
            if not isinstance(p, dict) or set(p) != {'name', 'lat', 'lon'}:
                raise ValueError()
            points.append({'name': prepare_text(p['name'], 60), 'lat': round(number(p['lat'], -85, 85), 6), 'lon': round(number(p['lon'], -180, 180), 6)})
        route = {'points': points, 'speed': number(route['speed'], 0.5, 40)}
    # An emptied route keeps its row, so an older tab cannot bring it back.
    c.execute('INSERT INTO planned_routes VALUES(?,?,?,?) ON CONFLICT(owner,adventure) DO UPDATE SET row=excluded.row,version=excluded.version', (u['id'], ident, json.dumps(route, allow_nan=False), version + 1))
    return view(c, u, u['id'], ident)


WRITES = {
    'expense-save': save_expense,
    'expense-delete': delete_expense,
    'expense-self': save_self,
    'route-save': save_route,
    'prepare-days': save_days,
    'watch-save': save_watch,
    'emergency-save': save_emergency,
    'prepare-add': prepare_add,
    'prepare-save': prepare_save,
    'prepare-delete': prepare_delete,
    'adventure-invite': invite,
    'adventure-join': lambda app, c, u, data: join(c, u, data),
    'adventure-revoke': lambda app, c, u, data: revoke(c, u, data),
    'adventure-access': lambda app, c, u, data: change_access(c, u, data),
    'memory-save': save_memory,
    'marker-save': save_marker,
    'marker-delete': delete_marker,
    'manual-save': save_manual,
    'manual-remove': remove_manual,
    'memory-delete': lambda app, c, u, data: delete_memory(c, u, data),
}


# Photos build on this module, so they register after it is complete.
import photos  # noqa: E402
import passport  # noqa: E402
WRITES.update(photos.WRITES)
import journal  # noqa: E402
WRITES.update(passport.WRITES)
WRITES.update(journal.WRITES)
import school  # noqa: E402
WRITES.update(school.WRITES)
READS += school.READS


def get(c, u, name, query):
    """query: parse_qs result. Returns the JSON body or raises."""
    if name in ('passport', 'schools'):
        if query:
            raise Refused(400, 'Invalid query')
        return passport.view(c, u) if name == 'passport' else school.view(c, u)
    allowed = {'owner', 'id'} | ({'leg'} if name == 'adventure-track' else set())
    if set(query) - allowed or any(len(v) != 1 for v in query.values()):
        raise Refused(400, 'Invalid query')
    raw = query.get('owner', [str(u['id'])])[0]
    if not re.fullmatch(r'[1-9][0-9]{0,17}', raw):
        raise Refused(400, 'Invalid owner')
    try:
        ident = identifier(query.get('id', [''])[0])
    except ValueError:
        raise Refused(400, 'Invalid trip')
    if name == 'adventure':
        return view(c, u, int(raw), ident)
    return track(c, u, int(raw), ident, query.get('leg', [''])[0])


def post(app, c, u, name, data):
    if data.get('account') != u['email']:
        raise Refused(403, 'Account mismatch')
    if name == 'adventure-join' and not app.rate('join:' + str(u['id']), 20, 300):
        raise Refused(429, 'Try again later')
    if name == 'passport-leg':
        passport.collect(c, u)  # Measure long tracks before taking the write lock.
    c.execute('BEGIN IMMEDIATE')
    try:
        result = WRITES[name](app, c, u, data)
        c.commit()
        return result() if callable(result) else result
    except (Refused, ValueError, KeyError, TypeError, sqlite3.Error):
        c.rollback()
        raise
