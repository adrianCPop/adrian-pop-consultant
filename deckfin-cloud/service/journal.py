"""A person's own logbook beyond GPS: past experience and photographed pages.

Nothing here is ever shown to another account, including adventure owners and
account viewers.
"""
import hashlib
import json
import os
import re
import shutil
import time
import uuid
from datetime import date
from pathlib import Path

import photos
from adventures import Refused, identifier, whole, words

ROLES = ('Crew', 'Watch leader', 'Skipper')
ABOARD = ('Instructor', 'Skipper', 'Crew')
# Added after the first release. Entries without them stay valid.
LATER = {'passageOnly', 'crew', 'included', 'leads', 'confirmation'}
LONGEST_LEADING = 92  # Days. A line that covers years is a typing slip, and would silence every recording in them.
TEXT = {'boat': 100, 'boatModel': 100, 'from': 100, 'to': 100, 'notes': 1500}
FIELDS = {'start', 'end', *TEXT, 'boatLength', 'role', 'days', 'miles', 'planned', 'night', 'tidal', 'small', 'overnight', 'separate', 'page'}
PER_TRIP = 200  # Photos of one past trip.


def init(c):
    c.executescript("""
  CREATE TABLE IF NOT EXISTS experience(id TEXT PRIMARY KEY,uid INTEGER NOT NULL REFERENCES users(id),digest TEXT NOT NULL,origin TEXT NOT NULL,row TEXT NOT NULL,version INTEGER NOT NULL,UNIQUE(uid,digest));
  CREATE TABLE IF NOT EXISTS experience_moved(uid INTEGER NOT NULL,digest TEXT NOT NULL,PRIMARY KEY(uid,digest));
  CREATE TABLE IF NOT EXISTS log_pages(id TEXT PRIMARY KEY,uid INTEGER NOT NULL REFERENCES users(id),digest TEXT NOT NULL,leg TEXT,width INTEGER NOT NULL,height INTEGER NOT NULL,bytes INTEGER NOT NULL,created INTEGER NOT NULL,UNIQUE(uid,digest));
  CREATE TABLE IF NOT EXISTS trip_photos(id TEXT PRIMARY KEY,uid INTEGER NOT NULL REFERENCES users(id),trip TEXT NOT NULL,digest TEXT NOT NULL,taken INTEGER,width INTEGER NOT NULL,height INTEGER NOT NULL,bytes INTEGER NOT NULL,created INTEGER NOT NULL,UNIQUE(uid,trip,digest));
  """)


def number(value, limit):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= value <= limit:
        raise ValueError()
    return value


def entry(c, u, row):
    if not isinstance(row, dict) or (set(row) - LATER) != FIELDS or row['role'] not in ROLES:
        raise ValueError()
    out = {}
    for k in ('start', 'end'):
        if not isinstance(row[k], str) or not re.fullmatch(r'\d{4}-\d\d-\d\d', row[k]) or not '1950' <= row[k][:4] <= '2100':
            raise ValueError()
        date.fromisoformat(row[k])
        out[k] = row[k]
    if out['end'] < out['start']:
        raise ValueError()
    for k, limit in TEXT.items():
        if not isinstance(row[k], str) or len(row[k].strip()) > limit:
            raise ValueError()
        out[k] = row[k].strip()
    if whole(row['days']) > 366 or any(not isinstance(row[k], bool) for k in ('tidal', 'small', 'overnight', 'separate')):
        raise ValueError()
    out.update({k: row[k] for k in ('role', 'days', 'tidal', 'small', 'overnight', 'separate')})
    out.update(miles=number(row['miles'], 50000), planned=number(row['planned'], 50000), night=number(row['night'], 8784), boatLength=number(row['boatLength'], 200))
    if not isinstance(row.get('passageOnly', False), bool):
        raise ValueError()
    if row.get('passageOnly'):
        if not (out['planned'] or out['miles']):
            raise ValueError()
        out.update(passageOnly=True, separate=False)
    if not isinstance(row.get('included', False), bool):
        raise ValueError()
    # New keys are stored only when used, so older releases still read and save every other entry.
    if row.get('included') and not row['separate']:
        out['included'] = True
    # The logged line speaks for its days: recordings on them draw the route and add nothing.
    if not isinstance(row.get('leads', False), bool) or row.get('leads') and (row.get('passageOnly') or (date.fromisoformat(out['end']) - date.fromisoformat(out['start'])).days > LONGEST_LEADING):
        raise ValueError()
    if row.get('leads'):
        out.update(leads=True, separate=False)
        out.pop('included', None)
    crew, names = row.get('crew', []), set()
    if not isinstance(crew, list) or len(crew) > 30:
        raise ValueError()
    people = []
    for person in crew:
        if not isinstance(person, dict) or set(person) != {'name', 'role'} or person['role'] not in ABOARD:
            raise ValueError()
        name = words(person['name'], 100)
        if name.casefold() not in names:
            names.add(name.casefold())
            people.append({'name': name, 'role': person['role']})
    if people:
        out['crew'] = people
    # Miles a school confirmed for this person. A confirmation that is not theirs, or was taken back, is not kept on the line.
    mark = row.get('confirmation')
    if mark is not None:
        if not isinstance(mark, str):
            raise ValueError()
        if c.execute('SELECT 1 FROM school_miles WHERE id=? AND uid=?', (mark, u['id'])).fetchone():
            out['confirmation'] = mark
    out['page'] = row['page']
    if row['page'] is not None and not c.execute('SELECT 1 FROM log_pages WHERE id=? AND uid=?', (identifier(row['page']), u['id'])).fetchone():
        raise ValueError()
    return out


def same(row):
    """The sail itself, so importing one file twice adds nothing."""
    parts = [row[k].casefold() if isinstance(row[k], str) else float(row[k]) for k in ('start', 'end', 'boat', 'from', 'to', 'miles', 'days')]
    if row.get('passageOnly'):
        parts = ['passage'] + parts[:5]
    return hashlib.sha256(json.dumps(parts, ensure_ascii=False).encode()).hexdigest()


def save(app, c, u, data):
    """One edit, or a batch of new entries. A batch is all or nothing."""
    if set(data) - {'account', 'entries', 'fill'} or not isinstance(data.get('fill', False), bool) or not isinstance(data['entries'], list) or not 1 <= len(data['entries']) <= 500:
        raise ValueError()
    if c.execute('SELECT count(*) FROM experience WHERE uid=?', (u['id'],)).fetchone()[0] + sum(isinstance(x, dict) and x.get('id') is None for x in data['entries']) > 5000:
        raise Refused(409, 'Up to 5,000 past trips fit in a logbook')
    skipped = updated = 0
    for item in data['entries']:
        if not isinstance(item, dict) or set(item) != {'id', 'version', 'row'}:
            raise ValueError()
        row, version = entry(c, u, item['row']), whole(item['version'])
        if row.get('confirmation') and any(x['id'] != item['id'] and json.loads(x['row']).get('confirmation') == row['confirmation'] for x in c.execute('SELECT id,row FROM experience WHERE uid=?', (u['id'],))):
            raise Refused(409, 'These confirmed miles are already on another trip in your logbook')
        twin = c.execute('SELECT id FROM experience WHERE uid=? AND digest=?', (u['id'], same(row))).fetchone()
        if item['id'] is None:
            # A row corrected after its import is still the same row of the same file.
            mark = row.get('confirmation')
            # What a school confirmed is no file read twice: only a line that says the same today is the same trip.
            known = c.execute('SELECT * FROM experience WHERE uid=? AND (digest=? OR origin=?)', (u['id'], same(row), '' if mark else same(row))).fetchone()
            if known or not mark and c.execute('SELECT 1 FROM experience_moved WHERE uid=? AND digest=?', (u['id'], same(row))).fetchone():
                stored = json.loads(known['row']) if known else None
                if mark and stored is not None and stored.get('confirmation') != mark and not (stored.get('confirmation') and held(c, u, stored['confirmation'])):
                    # The trip is in the logbook already: what the school confirmed marks that line, and nothing is added twice.
                    c.execute('UPDATE experience SET row=?,version=version+1 WHERE id=?', (json.dumps({**stored, 'confirmation': mark}, allow_nan=False), known['id']))
                    updated += 1
                elif data.get('fill') and stored and row.get('crew') and not stored.get('crew'):
                    # The same file again, now with the people. Nothing else is touched.
                    c.execute('UPDATE experience SET row=?,version=version+1 WHERE id=?', (json.dumps({**stored, 'crew': row['crew']}, allow_nan=False), known['id']))
                    updated += 1
                else:
                    skipped += 1
                continue
            c.execute('INSERT INTO experience VALUES(?,?,?,?,?,1)', (str(uuid.uuid4()), u['id'], same(row), same(row), json.dumps(row, allow_nan=False)))
            continue
        old = c.execute('SELECT version,row FROM experience WHERE id=? AND uid=?', (identifier(item['id']), u['id'])).fetchone()
        if not old:
            raise Refused(404, 'Entry not found')
        if any(json.loads(old['row']).get(k) and k not in item['row'] for k in LATER if k != 'confirmation' or held(c, u, json.loads(old['row']).get('confirmation'))):
            raise Refused(409, 'This page is out of date. Reload before saving.')
        if old['version'] != version:
            raise Refused(409, 'This entry changed. Reload before saving.')
        if twin and twin['id'] != item['id']:
            raise Refused(409, 'Another entry already describes this trip')
        c.execute('UPDATE experience SET digest=?,row=?,version=version+1 WHERE id=?', (same(row), json.dumps(row, allow_nan=False), item['id']))
    import passport
    return lambda: {**passport.view(c, u), 'skipped': skipped, 'updated': updated}


def delete(app, c, u, data):
    if set(data) != {'account', 'id'}:
        raise ValueError()
    ident = identifier(data['id'])
    if not c.execute('DELETE FROM experience WHERE id=? AND uid=?', (ident, u['id'])).rowcount:
        raise Refused(404, 'Entry not found')
    gone = [x[0] for x in c.execute('SELECT id FROM trip_photos WHERE uid=? AND trip=?', (u['id'], ident))]
    c.execute('DELETE FROM trip_photos WHERE uid=? AND trip=?', (u['id'], ident))
    discard(app, c, gone)
    import passport
    return passport.after(c, u)


def into_adventure(app, c, u, data):
    """Turn a past voyage into a leg without GPS of an own adventure, with its log and notes."""
    import adventures
    import passport
    if set(data) != {'account', 'id', 'adventure'}:
        raise ValueError()
    ident = identifier(data['adventure'])
    found = c.execute('SELECT * FROM experience WHERE id=? AND uid=?', (identifier(data['id']), u['id'])).fetchone()
    if found and json.loads(found['row']).get('confirmation') and held(c, u, json.loads(found['row'])['confirmation']):
        raise Refused(409, 'This line carries miles a school confirmed. It stays in your logbook as it is.')
    adventures.access(c, u, u['id'], ident)
    if not found:
        raise Refused(404, 'Entry not found')
    row = json.loads(found['row'])
    if row.get('passageOnly') or row.get('included'):
        raise Refused(409, 'These miles are already part of a recorded trip')
    if row.get('leads'):
        raise Refused(409, 'This entry already stands for its recordings')
    if not row['from'] or not row['to']:
        raise Refused(409, 'Add where this trip started and ended first')
    leg = adventures.add_manual(c, u['id'], ident, {'date': row['start'], 'end': row['end'], 'from': row['from'], 'to': row['to'], 'miles': row['miles'], 'hours': None, 'night': row['night'] or None, 'note': ''})
    log = {k: row[k] for k in ('role', 'days', 'miles', 'planned', 'tidal', 'small', 'overnight')}
    c.execute('INSERT INTO passport_legs VALUES(?,?,1,?,NULL,?,1)', (u['id'], leg, json.dumps(log), json.dumps({'night': row['night'] or None, 'notes': '\n\n'.join(t for t in (row['notes'], 'Aboard: ' + ', '.join(f"{p['name']} ({p['role']})" for p in row['crew']) if row.get('crew') else '') if t)})))
    passport.keep(c, u, leg)
    if row['page']:
        c.execute('UPDATE log_pages SET leg=? WHERE id=? AND uid=?', (leg, row['page'], u['id']))
    for digest in {found['digest'], found['origin']}:
        c.execute('INSERT OR IGNORE INTO experience_moved VALUES(?,?)', (u['id'], digest))
    c.execute('DELETE FROM experience WHERE id=?', (found['id'],))
    # Last, so nothing after it can fail and leave copies behind.
    discard(app, c, carry(app, c, u, ident, found['id']))
    return passport.after(c, u)


def held(c, u, mark):
    return bool(c.execute('SELECT 1 FROM school_miles WHERE id=? AND uid=?', (mark, u['id'])).fetchone())


def past(c, u, legs, person):
    """Past voyages as passport items. Days that a recording already covers wait for a decision."""
    marks = {x[0] for x in c.execute('SELECT id FROM school_miles WHERE uid=?', (u['id'],))}
    # A typed leg only stands in the way when it looks like the same passage.
    # A leg inside a trip that keeps its figures still stands in the way of every other line on its days.
    recorded = {d for x in legs if (x['counts'] or x.get('covered')) and not x['manual'] for d in covered_days(x)}
    typed = [(covered_days(x), x) for x in legs if (x['counts'] or x.get('covered')) and x['manual']]
    result = []
    for x in c.execute('SELECT * FROM experience WHERE uid=?', (u['id'],)):
        row = json.loads(x['row'])
        first, last = date.fromisoformat(row['start']), date.fromisoformat(row['end'])
        clash = any(first <= d <= last for d in recorded) or any(
            any(first <= d <= last for d in days) and alike(row, x) for days, x in typed)
        leads = bool(row.get('leads'))
        counts = not row.get('passageOnly') and (row['separate'] or leads or not clash)
        at = (first.toordinal() - 719163) * 86400000
        result.append({'leg': x['id'], 'own': False, 'kept': False, 'past': True, 'manual': False, 'typed': None, 'title': ' – '.join(v for v in (row['from'], row['to']) if v) or row['boat'] or 'Past trip', 'adventure': None, 'date': row['start'], 'endDate': row['end'],
                       **{k: row[k] for k in ('boat', 'boatModel', 'boatLength', 'from', 'to', 'role')}, 'crew': [x for x in (person(p) for p in row.get('crew', [])) if x], 'aboard': True, 'version': x['version'], 'row': row, 'sameDays': clash and not leads,
                       'log': {k: row[k] for k in ('role', 'days', 'miles', 'planned', 'tidal', 'small', 'overnight')}, 'journal': None, 'start': at, 'end': at + (last - first).days * 86400000, 'gps': 0, 'gpsDays': 0, 'overlap': None, 'counts': counts,
                       'distance': 0, 'elapsed': 0, 'gpsNight': 0, 'nightMs': row['night'] * 3600000 if counts else 0, 'peak': None, 'days': {}, 'line': [], 'startAt': None, 'endAt': None, 'confirmed': row['miles'] if counts else 0,
                       'confirmation': row.get('confirmation') if row.get('confirmation') in marks else None})
    return result


def alike(row, leg):
    """A typed leg is the same passage as a logged line when the miles or the two harbours agree."""
    return abs(leg['typed']['miles'] - row['miles']) <= .1 * row['miles'] or (leg['from'].casefold(), leg['to'].casefold()) == (row['from'].casefold(), row['to'].casefold())


def leading(c, u):
    """Logged trips that keep their own figures, earliest first. 'from' and 'to' are the hours each one holds,
    in UTC days like every other day in the passport; where two of them share days the earlier one holds them."""
    found = []
    for x in c.execute('SELECT id,row FROM experience WHERE uid=?', (u['id'],)):
        row = json.loads(x['row'])
        if row.get('leads'):
            found.append((row['start'], row['end'], x['id'], row))
    out, edge = [], 0
    for start, end, ident, row in sorted(found, key=lambda x: x[:3]):
        first, last = date.fromisoformat(start), date.fromisoformat(end)
        a, b = (first.toordinal() - 719163) * 86400000, (last.toordinal() - 719162) * 86400000
        out.append({'id': ident, 'from': max(a, edge), 'to': b, 'first': first, 'last': last, 'row': row})
        edge = max(edge, b)
    return out


def cover(leading_trips, leg):
    """The logged trip a typed leg is a detail of. A typed leg has no hours, so it is matched the way a logged
    line is matched to it: a shared day, and the same passage. A recording is matched by its hours instead."""
    days = covered_days(leg)
    return next((x['id'] for x in leading_trips if any(x['first'] <= d <= x['last'] for d in days) and alike(x['row'], leg)), None)


def covered_days(leg):
    first, last = (719163 + int(leg[k] // 86400000) for k in ('start', 'end'))
    return [date.fromordinal(d) for d in range(first, min(last, first + 400) + 1)]


# Photographed pages ----------------------------------------------------------
def folder(app):
    path = Path(app.DB).parent / 'logbook'
    path.mkdir(mode=0o700, exist_ok=True)
    return path


def pages(c, u):
    return [dict(x) for x in c.execute('SELECT id,leg,width,height,created FROM log_pages WHERE uid=? ORDER BY created,rowid', (u['id'],))]


def own_leg(c, u, leg):
    import passport
    if leg is not None and (not isinstance(leg, str) or leg not in {x[0] for x in passport.reach(c, u)}):
        raise Refused(404, 'Leg not found')
    return leg


def keep(app, c, u, thumb, full, row, first=None):
    """Clean both pictures, then write the row and the two files together or not at all.
    row(ident, width, height, total) refuses what may not be added and inserts the rest.
    first() is for a check that reads a lot: it runs once the pictures are known good, before the write lock."""
    if len(thumb) > photos.MAX_THUMB:
        raise ValueError()
    thumb, _, _ = photos.clean_jpeg(thumb, 640)
    full, width, height = photos.clean_jpeg(full, 4096)
    if not app.rate('photo:' + str(u['id']), 120, 60):
        raise Refused(429, 'Too many photos at once. Try again in a minute.')
    target = folder(app)
    if shutil.disk_usage(target).free < photos.KEEP_FREE:
        raise Refused(507, 'Photo storage is full')
    if first:
        first()
    ident, written, total = str(uuid.uuid4()), [], len(full) + len(thumb)
    c.execute('BEGIN IMMEDIATE')
    try:
        row(ident, width, height, total)
        if photos.used(c, u['id']) > photos.PER_AUTHOR_BYTES:
            raise Refused(409, 'Your photo storage is full')
        for name, content in ((ident + '.t.jpg', thumb), (ident + '.jpg', full)):
            path = target / name
            written.append(path)
            with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb') as f:
                f.write(content)
        c.commit()
    except BaseException:
        c.rollback()
        for path in written:
            path.unlink(missing_ok=True)
        raise
    return {'id': ident}


def sent(u, body, names):
    data, thumb, full = photos.unpack(body)
    if data.get('account') != u['email']:
        raise Refused(403, 'Account mismatch')
    if set(data) != {'account', 'digest', *names} or not isinstance(data['digest'], str) or not re.fullmatch(r'[a-f0-9]{64}', data['digest']):
        raise ValueError()
    return data, thumb, full


def discard(app, c, idents):
    # Files go last. A crash in between leaves an unreachable file, not a broken photo.
    c.commit()
    for ident in idents:
        for suffix in ('.jpg', '.t.jpg'):
            (folder(app) / (ident + suffix)).unlink(missing_ok=True)


def upload(app, c, u, body):
    data, thumb, full = sent(u, body, ('leg',))
    found = {}

    def row(page, width, height, total):
        if c.execute('SELECT 1 FROM log_pages WHERE uid=? AND digest=?', (u['id'], data['digest'])).fetchone():
            raise Refused(409, 'Already added')
        if c.execute('SELECT count(*) FROM log_pages WHERE uid=?', (u['id'],)).fetchone()[0] >= 1000:
            raise Refused(409, 'Your photo storage is full')
        c.execute("INSERT INTO log_pages VALUES(?,?,?,?,?,?,?,CAST(strftime('%s','now') AS INTEGER))", (page, u['id'], data['digest'], found['leg'], width, height, total))
    return keep(app, c, u, thumb, full, row, lambda: found.update(leg=own_leg(c, u, data['leg'])))


def image(app, c, u, query, table='log_pages'):
    if set(query) != {'id', 'size'} or any(len(v) != 1 for v in query.values()) or query['size'][0] not in ('thumb', 'full'):
        raise Refused(400, 'Invalid query')
    try:
        ident = identifier(query['id'][0])
    except ValueError:
        raise Refused(400, 'Invalid photo')
    path = folder(app) / (ident + ('.t.jpg' if query['size'][0] == 'thumb' else '.jpg'))
    if not c.execute(f'SELECT 1 FROM {table} WHERE id=? AND uid=?', (ident, u['id'])).fetchone() or not path.is_file():
        raise Refused(404, 'Photo not found')
    return path, f'"{path.name}"'


def delete_page(app, c, u, data):
    if set(data) != {'account', 'id'}:
        raise ValueError()
    ident = identifier(data['id'])
    if not c.execute('DELETE FROM log_pages WHERE id=? AND uid=?', (ident, u['id'])).rowcount:
        raise Refused(404, 'Photo not found')
    # Entries written from this page stay.
    c.execute("UPDATE experience SET row=json_set(row,'$.page',NULL) WHERE uid=? AND json_extract(row,'$.page')=?", (u['id'], ident))
    discard(app, c, [ident])
    import passport
    return passport.after(c, u)


# Photos of a past trip ---------------------------------------------------------
# Kept beside the photographed pages and, like them, never shown to another account.
def trip_photos(c, u):
    return [dict(x) for x in c.execute('SELECT id,trip,taken,width,height FROM trip_photos WHERE uid=? ORDER BY taken IS NULL,taken,created,rowid', (u['id'],))]


def add_photo(app, c, u, body):
    data, thumb, full = sent(u, body, ('trip', 'taken'))
    trip, taken = identifier(data['trip']), data['taken']
    # When it was taken only puts the photos of a trip in order. It is not held against the dates of the trip.
    if taken is not None and (isinstance(taken, bool) or not isinstance(taken, int) or not 946684800000 <= taken <= 4102444800000):
        raise ValueError()

    def row(photo, width, height, total):
        if not c.execute('SELECT 1 FROM experience WHERE id=? AND uid=?', (trip, u['id'])).fetchone():
            raise Refused(404, 'Trip not found')
        if c.execute('SELECT 1 FROM trip_photos WHERE uid=? AND trip=? AND digest=?', (u['id'], trip, data['digest'])).fetchone():
            raise Refused(409, 'Already added')
        if c.execute('SELECT count(*) FROM trip_photos WHERE uid=? AND trip=?', (u['id'], trip)).fetchone()[0] >= PER_TRIP:
            raise Refused(409, 'This trip has reached its limit of photos')
        c.execute("INSERT INTO trip_photos VALUES(?,?,?,?,?,?,?,?,CAST(strftime('%s','now') AS INTEGER))", (photo, u['id'], trip, data['digest'], taken, width, height, total))
    return keep(app, c, u, thumb, full, row)


def photo_image(app, c, u, query):
    return image(app, c, u, query, 'trip_photos')


def delete_photo(app, c, u, data):
    if set(data) != {'account', 'id'}:
        raise ValueError()
    ident = identifier(data['id'])
    if not c.execute('DELETE FROM trip_photos WHERE id=? AND uid=?', (ident, u['id'])).rowcount:
        raise Refused(404, 'Photo not found')
    discard(app, c, [ident])
    import passport
    return passport.after(c, u)


def carry(app, c, u, adventure, trip):
    """The photos of a past trip become photos of the adventure it joins. They stay for their owner's eyes only
    until the owner says otherwise there. Returns the names to clear from this folder once the move is written.
    A picture the adventure already holds from this person is not added again: the one there keeps its details.
    When a photo was taken may be the camera's own clock, so it arrives without a place on the track."""
    rows = c.execute('SELECT * FROM trip_photos WHERE uid=? AND trip=? ORDER BY rowid', (u['id'], trip)).fetchall()
    if not rows:
        return []
    here, there = folder(app), photos.folder(app)
    have = {x[0] for x in c.execute('SELECT digest FROM photos WHERE owner=? AND adventure=? AND author=?', (u['id'], adventure, u['id']))}
    # A photo that lost a file cannot be shown anywhere. It does not hold the trip back.
    new = [x for x in rows if x['digest'] not in have and all((here / (x['id'] + suffix)).is_file() for suffix in ('.jpg', '.t.jpg'))]
    if c.execute('SELECT count(*) FROM photos WHERE owner=? AND adventure=?', (u['id'], adventure)).fetchone()[0] + len(new) > photos.PER_ADVENTURE:
        raise Refused(409, 'That trip has no room for the photos of this one')
    for x in new:
        c.execute("INSERT INTO photos(id,owner,adventure,author,digest,taken,place,lat,lon,caption,private,width,height,bytes,created,version) VALUES(?,?,?,?,?,?,'none',NULL,NULL,'',1,?,?,?,?,1)",
                  (x['id'], u['id'], adventure, u['id'], x['digest'], x['taken'], x['width'], x['height'], x['bytes'], x['created']))
    c.execute('DELETE FROM trip_photos WHERE uid=? AND trip=?', (u['id'], trip))
    made = []
    try:
        for x in new:
            for suffix in ('.jpg', '.t.jpg'):
                made.append(there / (x['id'] + suffix))
                place(here / (x['id'] + suffix), made[-1])
    except OSError:
        for path in made:
            path.unlink(missing_ok=True)
        raise Refused(507, 'The photos of this trip could not be moved. Nothing was changed.')
    return [x['id'] for x in rows]


def cover_from(app, c, u, data):
    """A photo of a past trip becomes the cover of one of its owner's adventures. Everyone with access to the
    adventure sees its cover, so the picture is placed there as a shared photo of its own; the one on the trip
    stays private and the two live apart from then on."""
    import adventures
    if set(data) != {'account', 'id', 'photo'}:
        raise ValueError()
    ident, photo = identifier(data['id']), identifier(data['photo'])
    adventures.access(c, u, u['id'], ident)
    row = c.execute('SELECT * FROM trip_photos WHERE uid=? AND id=?', (u['id'], photo)).fetchone()
    if not row:
        raise Refused(404, 'Photo not found')
    there = c.execute('SELECT id,private FROM photos WHERE owner=? AND adventure=? AND author=? AND digest=?', (u['id'], ident, u['id'], row['digest'])).fetchone()
    if there and there['private']:
        raise Refused(409, 'This photo is in the trip as Only me. Share it there before using it as the cover')
    shared, made = there['id'] if there else str(uuid.uuid4()), []
    if not there:
        if c.execute('SELECT count(*) FROM photos WHERE owner=? AND adventure=?', (u['id'], ident)).fetchone()[0] >= photos.PER_ADVENTURE:
            raise Refused(409, 'This trip has reached its limit of photos')
        if photos.used(c, u['id']) + row['bytes'] > photos.PER_AUTHOR_BYTES:
            raise Refused(409, 'Your photo storage is full')
        c.execute("INSERT INTO photos(id,owner,adventure,author,digest,taken,place,lat,lon,caption,private,width,height,bytes,created,version) VALUES(?,?,?,?,?,?,'none',NULL,NULL,'',0,?,?,?,?,1)",
                  (shared, u['id'], ident, u['id'], row['digest'], row['taken'], row['width'], row['height'], row['bytes'], int(time.time())))
        try:
            for suffix in ('.jpg', '.t.jpg'):
                made.append(photos.folder(app) / (shared + suffix))
                place(folder(app) / (photo + suffix), made[-1])
        except OSError:
            for path in made:
                path.unlink(missing_ok=True)
            raise Refused(507, 'The photo could not be placed in the trip. Nothing was changed.')
    try:
        c.execute('INSERT INTO adventure_covers VALUES(?,?,?) ON CONFLICT(owner,adventure) DO UPDATE SET photo=excluded.photo', (u['id'], ident, shared))
        return adventures.view(c, u, u['id'], ident)
    except BaseException:
        for path in made:
            path.unlink(missing_ok=True)
        raise


def place(old, new):
    """A second name for the same file: at once, and without room for a second copy. The first name goes when the move is written."""
    # No photo has this id yet, so a file already under its name is what a move that was never written left behind.
    new.unlink(missing_ok=True)
    try:
        os.link(old, new)
    except FileExistsError:
        raise
    except OSError:  # A folder that cannot hold links.
        with os.fdopen(os.open(new, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb') as f:
            f.write(old.read_bytes())


def tidy(app, c):
    """At start: photos whose trip is gone. The release before this one removes a trip without knowing them,
    so after a step back and forward they would stay unreachable and still fill their owner's allowance."""
    gone = [x[0] for x in c.execute('SELECT id FROM trip_photos p WHERE NOT EXISTS(SELECT 1 FROM experience e WHERE e.id=p.trip AND e.uid=p.uid)')]
    if gone:
        c.executemany('DELETE FROM trip_photos WHERE id=?', [(x,) for x in gone])
        discard(app, c, gone)
    return len(gone)


WRITES = {'experience-save': save, 'experience-delete': delete, 'experience-move': into_adventure, 'page-delete': delete_page, 'trip-photo-delete': delete_photo, 'trip-photo-cover': cover_from}
