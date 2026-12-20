"""Sailing Passport: one person's experience across their own and shared voyages.

A person is on one boat at a time, so every hour counts once no matter how many
recordings cover it. GPS figures are estimates. Only entries the person
confirmed count as experience. Nobody else can read a passport.
"""
import json
import math
import re
import threading
import uuid
from datetime import date, datetime, timezone

import adventures
from adventures import Refused, identifier, leg_id, whole, words

GAP = 300000
GPX = re.compile(r'GPX \d{4}-\d\d-\d\d \d\d:\d\d UTC (.+) [a-f0-9]{16}')
ROLES = ('Crew', 'Watch leader', 'Skipper')
# A recording claims its hours across pauses of up to an hour, also when fixes are sparse.
HOLD = 3600000
# One measurement at a time keeps memory and CPU bounded.
COMPUTE, PARTS = threading.Lock(), {}
RAD = math.pi / 180


def init(c):
    c.executescript("""
  CREATE TABLE IF NOT EXISTS passports(uid INTEGER PRIMARY KEY REFERENCES users(id),name TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS passport_legs(uid INTEGER NOT NULL REFERENCES users(id),leg TEXT NOT NULL,aboard INTEGER NOT NULL,log TEXT,kept TEXT,version INTEGER NOT NULL,PRIMARY KEY(uid,leg));
  CREATE TABLE IF NOT EXISTS places(id TEXT PRIMARY KEY,uid INTEGER NOT NULL REFERENCES users(id),lat REAL NOT NULL,lon REAL NOT NULL,name TEXT NOT NULL,island TEXT NOT NULL,country TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS place_owner ON places(uid);
  CREATE TABLE IF NOT EXISTS leg_stats(owner INTEGER NOT NULL,key TEXT NOT NULL,count INTEGER NOT NULL,latest INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(owner,key));
  """)


# Measurements. The same rules as Activity.segment and Sailing.summary in the UI.
def miles(a, b):
    s = math.sin((b[1] - a[1]) * RAD / 2)**2 + math.cos(a[1] * RAD) * math.cos(b[1] * RAD) * math.sin((b[2] - a[2]) * RAD / 2)**2
    return 2 * 6371008.8 / 1852 * math.asin(math.sqrt(min(1, s)))


def daylight(ts, lat, lon):
    days, ms = divmod(ts, 86400000)
    d = date.fromordinal(719163 + int(days))
    hour = int(ms // 1000) / 3600
    g = 2 * math.pi / 365 * (d.timetuple().tm_yday - 1 + (hour - 12) / 24)
    decl = .006918 - .399912 * math.cos(g) + .070257 * math.sin(g) - .006758 * math.cos(2 * g) + .000907 * math.sin(2 * g) - .002697 * math.cos(3 * g) + .00148 * math.sin(3 * g)
    eq = 229.18 * (.000075 + .001868 * math.cos(g) - .032077 * math.sin(g) - .014615 * math.cos(2 * g) - .040849 * math.sin(2 * g))
    ha = ((hour * 60 + eq + 4 * lon) / 4 - 180) * RAD
    return math.asin(math.sin(lat * RAD) * math.sin(decl) + math.cos(lat * RAD) * math.cos(decl) * math.cos(ha)) / RAD >= -.833


def measure(points, count, covered=()):
    """points: (ts,lat,lon,sog) in time order, read once. Steps inside covered time are left out."""
    out = {'distance': 0, 'elapsed': 0, 'nightMs': 0, 'peak': None, 'days': {}, 'runs': [], 'line': [], 'start': None, 'end': None, 'from': None, 'to': None}
    blocked, at = sorted(covered), 0
    before, light, dawn, today = None, None, None, None
    every = max(1, count // 200)
    for i, p in enumerate(points):
        while at < len(blocked) and blocked[at][1] <= (before[0] if before else p[0]):
            at += 1
        busy = at < len(blocked) and before is not None and blocked[at][0] < p[0] and blocked[at][1] > before[0]
        now = daylight(p[0], p[1], p[2])
        spot = [round(p[1], 5), round(p[2], 5)]
        if before is None:
            out['start'], out['from'] = p[0], [p[1], p[2]]
        if before is None or p[0] - before[0] > GAP or busy:
            out['runs'].append([p[0], p[0]])
            if before is not None:
                close(out['line'], before)
            out['line'].append([spot])
        else:
            step, dt = miles(before, p), p[0] - before[0]
            out['distance'] += step
            if p[0] // 86400000 != dawn:
                dawn = p[0] // 86400000
                today = date.fromordinal(719163 + dawn).isoformat()
            out['days'][today] = out['days'].get(today, 0) + step
            out['runs'][-1][1] = p[0]
            if light == now:
                out['nightMs'] += 0 if now else dt
            else:
                lo, hi = 0, dt
                for _ in range(24):
                    mid = (lo + hi) / 2
                    turn = (p[2] - before[2] + 540) % 360 - 180
                    if daylight(before[0] + mid, before[1] + (p[1] - before[1]) * mid / dt, before[2] + turn * mid / dt) == light:
                        lo = mid
                    else:
                        hi = mid
                out['nightMs'] += dt - lo if light else lo
            if i % every == 0:
                out['line'][-1].append(spot)
        if p[3] is not None and not any(x <= p[0] <= y for x, y in blocked[at:at + 2]):
            out['peak'] = p[3] if out['peak'] is None else max(out['peak'], p[3])
        before, light = p, now
    if before is not None:
        close(out['line'], before)
        out['end'], out['to'] = before[0], [before[1], before[2]]
    # Recorded time only. A pause of hours is not time at sea, and something else may fill it.
    out['elapsed'] = sum(y - x for x, y in out['runs'])
    out['line'] = [x for x in out['line'] if len(x) > 1]
    return out


def close(line, p):
    spot = [round(p[1], 5), round(p[2], 5)]
    if line[-1][-1] != spot:
        line[-1].append(spot)


def track(c, owner, key):
    source, trip = json.loads(key)
    return map(tuple, c.execute('SELECT ts,lat,lon,sog FROM points WHERE uid=? AND trip=? AND source=? ORDER BY ts', (owner, trip, source)))


def stats(c, owner, key, count, latest, locked=False):
    """Measurements are stored, so a long track is read once per change.

    With locked=True the caller holds the write lock: take what is stored.
    """
    def stored():
        row = c.execute('SELECT * FROM leg_stats WHERE owner=? AND key=?', (owner, key)).fetchone()
        return json.loads(row['data']) if row and (locked or (row['count'], row['latest']) == (count, latest)) else None
    result = stored()
    if result or locked:
        return result or measure(track(c, owner, key), count)
    with COMPUTE:
        result = stored()
        if not result:
            result = measure(track(c, owner, key), count)
            c.execute('INSERT INTO leg_stats VALUES(?,?,?,?,?) ON CONFLICT(owner,key) DO UPDATE SET count=excluded.count,latest=excluded.latest,data=excluded.data', (owner, key, count, latest, json.dumps(result, allow_nan=False)))
            c.commit()
    return result


def remainder(c, item, covered):
    """What is left of a track outside hours that another recording already has."""
    name = (c.execute('PRAGMA database_list').fetchone()['file'], item['owner'], item['key'], item['count'], item['latest'], tuple(map(tuple, covered)))
    with COMPUTE:
        kept = PARTS.pop(name, None)
        if not kept:
            kept = measure(track(c, item['owner'], item['key']), item['count'], covered)
            del kept['line'], kept['runs']
        PARTS[name] = kept
        while len(PARTS) > 300:
            PARTS.pop(next(iter(PARTS)))
    return kept


# Collecting ------------------------------------------------------------------
def title(source, trip):
    """The voyage name, or None for demos and simulations, which never count."""
    if source.startswith('device:'):
        return trip
    found = GPX.fullmatch(trip)
    return found.group(1) if found else None


def collect(c, u, locked=False):
    """Own recordings, then legs of adventures this person sailed as crew."""
    result = []
    log = {x['key']: json.loads(x['row']) for x in c.execute('SELECT key,row FROM logbook WHERE uid=?', (u['id'],))}
    for x in c.execute('SELECT trip,source,count(*) AS count,max(ts) AS latest FROM points WHERE uid=? GROUP BY trip,source', (u['id'],)).fetchall():
        name = title(x['source'], x['trip'])
        if name is None:
            continue
        key = json.dumps([x['source'], x['trip']], ensure_ascii=False, separators=(',', ':'))
        row = log.get(key, {})
        group = row.get('sailingTrip')
        result.append({'own': True, 'owner': u['id'], 'key': key, 'title': name, 'row': row, 'count': x['count'], 'latest': x['latest'], 'stats': None if locked else stats(c, u['id'], key, x['count'], x['latest']), 'trip': x['trip'], 'source': x['source'],
                       'adventure': {'owner': u['id'], 'id': group['id'], 'name': group['name']} if group else None})
    for m in c.execute("SELECT m.owner,m.adventure FROM adventure_members m JOIN users o ON o.id=m.owner WHERE m.uid=? AND m.access='crew' AND m.revoked=0 AND o.active=1 ORDER BY m.created", (u['id'],)).fetchall():
        for key, row, _ in adventures.entries(c, m['owner'], m['adventure']):
            source, trip = json.loads(key)
            name = title(source, trip)
            if name is None:
                continue
            x = c.execute('SELECT count(*) AS count,max(ts) AS latest FROM points WHERE uid=? AND trip=? AND source=?', (m['owner'], trip, source)).fetchone()
            # Only what the adventure view already shows to its crew.
            safe = {k: row.get(k) for k in ('date', 'boat', 'boatModel', 'boatLength', 'from', 'to', 'crew')}
            result.append({'own': False, 'owner': m['owner'], 'key': key, 'title': name, 'row': safe, 'count': x['count'], 'latest': x['latest'], 'stats': None if locked else stats(c, m['owner'], key, x['count'], x['latest']),
                           'adventure': {'owner': m['owner'], 'id': m['adventure'], 'name': row['sailingTrip']['name']}})
    return result


def people(c, u, legs, own_name):
    """Crew of each leg with a stable private key, and without the person themself."""
    me, hosts, known = {own_name.casefold()} if own_name else set(), {}, {}
    for leg in legs:
        a = leg['adventure']
        if a and (a['owner'], a['id']) not in hosts:
            row = c.execute('SELECT owner_name FROM adventures WHERE owner=? AND id=?', (a['owner'], a['id'])).fetchone()
            hosts[a['owner'], a['id']] = row['owner_name'].casefold() if row else None
            if a['owner'] == u['id'] and row:
                me.add(row['owner_name'].casefold())
            known[a['owner'], a['id']] = {x['name'].casefold() for x in c.execute('SELECT name FROM adventure_members WHERE owner=? AND adventure=? AND uid=?', (a['owner'], a['id'], u['id']))}
    found, accounts = [], {}
    for leg in legs:
        a, group = leg['adventure'], []
        host = hosts.get((a['owner'], a['id'])) if a else None
        # My names on my own voyages, the name I was invited under on someone else's.
        mine = me if leg['own'] else known[a['owner'], a['id']]
        for person in leg['row'].get('crew') or []:
            name = person['name'].casefold()
            account = adventures.account_of(c, leg['owner'], person['crewRef']) if person.get('crewRef') else None
            if not leg['own'] and account is None and name == host:
                account = leg['owner']
            if account == u['id'] or (account is None and name in mine):
                continue
            if account is not None:
                accounts.setdefault((leg['owner'], name), account)
            group.append((person['name'], name, account))
        found.append((leg['owner'], group))
    result = []
    for owner, group in found:
        listed = {}
        for shown, name, account in group:
            account = accounts.get((owner, name)) if account is None else account
            ref = leg_id(u['id'], f'person:{account}' if account is not None else 'name:' + name)
            listed.setdefault(ref, {'id': ref, 'name': shown})
        result.append(list(listed.values()))
    return result


def view(c, u):
    legs = collect(c, u)
    saved = {x['leg']: x for x in c.execute('SELECT * FROM passport_legs WHERE uid=?', (u['id'],))}
    profile = c.execute('SELECT name FROM passports WHERE uid=?', (u['id'],)).fetchone()
    name = profile['name'] if profile else ''
    crews = people(c, u, legs, name)
    result = []
    for leg, crew in zip(legs, crews):
        ref, row, s = leg_id(leg['owner'], leg['key']), leg['row'], leg['stats']
        mine = saved.pop(ref, None)
        log = None
        if leg['own'] and row.get('confirmed'):
            log = {k: row[k] for k in ('role', 'days', 'miles', 'planned', 'tidal', 'small', 'overnight')}
        elif not leg['own'] and mine and mine['log']:
            log = json.loads(mine['log'])
        item = {'leg': ref, 'own': leg['own'], 'kept': False, 'title': leg['title'], 'adventure': leg['adventure'], 'date': row.get('date') or datetime.fromtimestamp(s['start'] / 1000, timezone.utc).strftime('%Y-%m-%d'),
                'boat': row.get('boat') or '', 'boatModel': row.get('boatModel') or '', 'boatLength': row.get('boatLength') or 0, 'from': row.get('from') or '', 'to': row.get('to') or '', 'crew': crew,
                'role': log['role'] if log else row.get('role', 'Crew') if leg['own'] else 'Crew', 'aboard': bool(mine['aboard']) if mine else True, 'version': mine['version'] if mine else 0, 'log': log,
                'start': s['start'], 'end': s['end'], 'gps': s['distance'], 'stats': s, 'owner': leg['owner'], 'key': leg['key'], 'count': leg['count'], 'latest': leg['latest']}
        if leg['own']:
            item.update(trip=leg['trip'], source=leg['source'])
        result.append(item)
    # Confirmed entries stay part of a person's log after an adventure closes to them.
    for ref, x in saved.items():
        if not x['log'] or not x['kept'] or not x['aboard']:
            continue
        kept = json.loads(x['kept'])
        s = {'distance': kept['gps'], 'elapsed': kept['elapsed'], 'nightMs': kept['nightMs'], 'peak': kept['peak'], 'days': kept['days'], 'runs': kept['runs'], 'line': [], 'from': None, 'to': None}
        result.append({**{k: kept[k] for k in ('title', 'date', 'boat', 'boatModel', 'boatLength', 'from', 'to', 'start', 'end', 'gps')}, 'leg': ref, 'own': False, 'kept': True, 'adventure': None, 'crew': [], 'role': json.loads(x['log'])['role'], 'aboard': True, 'version': x['version'], 'log': json.loads(x['log']), 'stats': s, 'owner': None, 'key': None, 'count': 0, 'latest': 0})
    count_once(c, result)
    for item in result:
        for k in ('stats', 'owner', 'key', 'count', 'latest'):
            item.pop(k)
    result.sort(key=lambda x: x['start'])
    covers = {}
    for item in result:
        a = item['adventure']
        if a and (a['owner'], a['id']) not in covers:
            row = c.execute('SELECT v.photo FROM adventure_covers v JOIN photos p ON p.id=v.photo AND p.private=0 WHERE v.owner=? AND v.adventure=?', (a['owner'], a['id'])).fetchone()
            covers[a['owner'], a['id']] = row['photo'] if row else None
        if a:
            item['adventure'] = {**a, 'cover': covers[a['owner'], a['id']]}
    return {'name': name, 'legs': result, 'places': [dict(x) for x in c.execute('SELECT id,lat,lon,name,island,country FROM places WHERE uid=? ORDER BY name', (u['id'],))]}


def hours(runs):
    """Recorded runs, joined over short pauses."""
    out = []
    for a, b in sorted(runs):
        if out and a - out[-1][1] <= HOLD:
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([a, b])
    return out


def count_once(c, items):
    """Give every hour to one recording: confirmed first, then own, then the longest."""
    taken = []
    for item in sorted(items, key=lambda x: (not x['aboard'], x['log'] is None, not x['own'], -x['gps'], x['leg'])):
        s, spans = item['stats'], hours(item['stats']['runs'])
        item['overlap'], item['gpsDays'], share = None, sum(v >= 1 for v in s['days'].values()), 0
        if item['aboard']:
            clash = sorted((max(a, x), min(b, y), ref) for a, b, ref in taken for x, y in spans if a < y and b > x)
            total = sum(b - a for a, b in spans)
            share = 1 - sum(b - a for a, b, _ in clash) / total if total else 1
            if clash:
                item['overlap'] = max(clash, key=lambda x: x[1] - x[0])[2]
                if item['key'] is None:
                    s = {**s, 'distance': s['distance'] * share, 'elapsed': s['elapsed'] * share, 'nightMs': s['nightMs'] * share, 'peak': s['peak'] if share >= .5 else None, 'days': {k: v * share for k, v in s['days'].items()}}
                else:
                    s = {**s, **remainder(c, item, hours([(a, b) for a, b, _ in clash]))}
            at = []
            for x, y in spans:
                for a, b, _ in clash:
                    if a < y and b > x:
                        at.append((x, a, item['leg']))
                        x = b
                at.append((x, y, item['leg']))
            taken += [z for z in at if z[1] > z[0]]
        else:
            s = {**s, 'distance': 0, 'elapsed': 0, 'nightMs': 0, 'peak': None, 'days': {}}
        item.update(distance=s['distance'], elapsed=s['elapsed'], nightMs=s['nightMs'], peak=s['peak'], days=s['days'], line=item['stats']['line'], startAt=item['stats']['from'], endAt=item['stats']['to'],
                    # A second recording of the same sail is not a second voyage.
                    counts=item['aboard'] and share >= .5,
                    # A typed mileage counts only for the hours this entry owns.
                    confirmed=round(item['log']['miles'] * share, 2) if item['log'] and item['aboard'] else 0)


def after(c, u):
    """The answer to a write, built once the write lock is released."""
    return lambda: view(c, u)


# Writing ---------------------------------------------------------------------
def only(data, *names):
    if set(data) - {'account', *names}:
        raise ValueError()


def rename(app, c, u, data):
    only(data, 'name')
    if not isinstance(data['name'], str) or len(data['name'].strip()) > 100:
        raise ValueError()
    c.execute('INSERT INTO passports VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET name=excluded.name', (u['id'], data['name'].strip()))
    return after(c, u)


def number(value, limit):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= value <= limit:
        raise ValueError()
    return value


def save_leg(app, c, u, data):
    only(data, 'leg', 'version', 'aboard', 'log')
    ref, version = data['leg'], whole(data['version'])
    if not isinstance(ref, str) or not re.fullmatch(r'[a-f0-9]{24}', ref) or not isinstance(data['aboard'], bool):
        raise ValueError()
    old = c.execute('SELECT * FROM passport_legs WHERE uid=? AND leg=?', (u['id'], ref)).fetchone()
    leg = next((x for x in collect(c, u, locked=True) if leg_id(x['owner'], x['key']) == ref), None)
    if not leg and not old:
        raise Refused(404, 'Voyage not found')
    if (old['version'] if old else 0) != version:
        raise Refused(409, 'This entry changed. Reload before saving.')
    log, kept = data['log'], old['kept'] if old else None
    if log is not None:
        if leg and leg['own']:
            raise Refused(400, 'Confirm your own voyages in the logbook')
        if not isinstance(log, dict) or set(log) != {'role', 'days', 'miles', 'planned', 'tidal', 'small', 'overnight'} or log['role'] not in ROLES or any(not isinstance(log[k], bool) for k in ('tidal', 'small', 'overnight')):
            raise ValueError()
        if whole(log['days']) > 366:
            raise ValueError()
        number(log['miles'], 50000), number(log['planned'], 50000)
        if leg:
            s, row = stats(c, leg['owner'], leg['key'], leg['count'], leg['latest'], locked=True), leg['row']
            kept = json.dumps({'title': leg['title'], 'date': row['date'], 'boat': row.get('boat') or '', 'boatModel': row.get('boatModel') or '', 'boatLength': row.get('boatLength') or 0, 'from': row.get('from') or '', 'to': row.get('to') or '',
                               'start': s['start'], 'end': s['end'], 'gps': s['distance'], 'elapsed': s['elapsed'], 'nightMs': s['nightMs'], 'peak': s['peak'], 'days': s['days'], 'runs': s['runs']}, allow_nan=False)
    c.execute('INSERT INTO passport_legs VALUES(?,?,?,?,?,1) ON CONFLICT(uid,leg) DO UPDATE SET aboard=excluded.aboard,log=excluded.log,kept=excluded.kept,version=version+1', (u['id'], ref, int(data['aboard']), json.dumps(log, allow_nan=False) if log else None, kept if log else None))
    return after(c, u)


def save_place(app, c, u, data):
    only(data, 'place')
    p = data['place']
    if not isinstance(p, dict) or set(p) != {'id', 'lat', 'lon', 'name', 'island', 'country'}:
        raise ValueError()
    for value, limit in ((p['lat'], 85), (p['lon'], 180)):
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not -limit <= value <= limit:
            raise ValueError()
    if not isinstance(p['island'], str) or len(p['island'].strip()) > 100 or not isinstance(p['country'], str) or not re.fullmatch(r'([A-Z]{2})?', p['country']):
        raise ValueError()
    fields = (words(p['name'], 100), p['island'].strip(), p['country'])
    if p['id'] is None:
        if c.execute('SELECT count(*) FROM places WHERE uid=?', (u['id'],)).fetchone()[0] >= 2000:
            raise Refused(409, 'Up to 2,000 places fit in a passport')
        c.execute('INSERT INTO places VALUES(?,?,?,?,?,?,?)', (str(uuid.uuid4()), u['id'], p['lat'], p['lon'], *fields))
    elif not c.execute('UPDATE places SET name=?,island=?,country=? WHERE id=? AND uid=?', (*fields, identifier(p['id']), u['id'])).rowcount:
        raise Refused(404, 'Place not found')
    return after(c, u)


def delete_place(app, c, u, data):
    only(data, 'id')
    if not c.execute('DELETE FROM places WHERE id=? AND uid=?', (identifier(data['id']), u['id'])).rowcount:
        raise Refused(404, 'Place not found')
    return after(c, u)


WRITES = {'passport-name': rename, 'passport-leg': save_leg, 'place-save': save_place, 'place-delete': delete_place}
