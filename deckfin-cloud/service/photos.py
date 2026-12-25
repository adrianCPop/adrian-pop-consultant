"""Photos, reactions and comments of an adventure.

Images live next to the database as files named by photo ID, never under a
public path. The browser sends an already resized JPEG and a thumbnail. The
server checks both and drops every metadata block, so a position reaches the
crew only through the fields its author chose to share.
"""
import json
import math
import os
import re
import shutil
import sqlite3
import struct
import threading
import time
import uuid
from pathlib import Path

import adventures
from adventures import Refused, contributor, identifier, whole

MAX_BODY = 2_000_000
MAX_THUMB = 250_000
PER_ADVENTURE = 1000
PER_AUTHOR_BYTES = 2_000_000_000
KEEP_FREE = 5_000_000_000
NEAR = 15 * 60 * 1000
NEAR_MILES = 0.5
CELL = 0.02
REACTIONS = ('❤️', '😂', '🐋', '⛵', '👏')


def init(c):
    c.executescript("""
  CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,author INTEGER NOT NULL REFERENCES users(id),digest TEXT NOT NULL,taken INTEGER,place TEXT NOT NULL CHECK(place IN ('track','set','none')),lat REAL,lon REAL,caption TEXT NOT NULL,private INTEGER NOT NULL DEFAULT 0,width INTEGER NOT NULL,height INTEGER NOT NULL,bytes INTEGER NOT NULL,created INTEGER NOT NULL,version INTEGER NOT NULL,UNIQUE(owner,adventure,author,digest));
  CREATE TABLE IF NOT EXISTS photo_framing(photo TEXT PRIMARY KEY REFERENCES photos(id) ON DELETE CASCADE,x INTEGER NOT NULL CHECK(x BETWEEN 0 AND 100),y INTEGER NOT NULL CHECK(y BETWEEN 0 AND 100));
  CREATE TABLE IF NOT EXISTS adventure_covers(owner INTEGER NOT NULL REFERENCES users(id),adventure TEXT NOT NULL,photo TEXT NOT NULL,PRIMARY KEY(owner,adventure));
  CREATE TABLE IF NOT EXISTS reactions(target TEXT NOT NULL,uid INTEGER NOT NULL REFERENCES users(id),emoji TEXT NOT NULL,PRIMARY KEY(target,uid));
  CREATE TABLE IF NOT EXISTS comments(id TEXT PRIMARY KEY,target TEXT NOT NULL,author INTEGER NOT NULL REFERENCES users(id),body TEXT NOT NULL,created INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS comment_target ON comments(target);
  """)


def folder(app):
    path = Path(app.DB).parent / 'photos'
    path.mkdir(mode=0o700, exist_ok=True)
    return path


# JPEG ------------------------------------------------------------------------
# In compressed data FF is followed by 00 or a restart marker. Anything else ends the scan.
SCAN_END = re.compile(rb'\xff+[^\x00\xd0-\xd7\xff]')


def clean_jpeg(data, longest):
    """Return (image without metadata, width, height) or raise ValueError."""
    if data[:2] != b'\xff\xd8':
        raise ValueError()
    out, at, size, scans = [b'\xff\xd8'], 2, None, 0
    while True:
        if at + 2 > len(data) or data[at] != 0xFF:
            raise ValueError()
        marker = data[at + 1]
        if marker == 0xFF:
            at += 1
            continue
        if marker == 0xD9:
            # Whatever follows the end of the image is dropped.
            if not scans:
                raise ValueError()
            return b''.join(out) + b'\xff\xd9', *size
        if at + 4 > len(data):
            raise ValueError()
        length = struct.unpack('>H', data[at + 2:at + 4])[0]
        if length < 2 or at + 2 + length > len(data):
            raise ValueError()
        segment = data[at:at + 2 + length]
        at += 2 + length
        if marker in (0xC0, 0xC1, 0xC2):
            if size or length < 8:
                raise ValueError()
            height, width = struct.unpack('>HH', segment[5:9])
            if not (1 <= width <= longest and 1 <= height <= longest):
                raise ValueError()
            size = (width, height)
        # Keep tables, JFIF and colour profiles. Drop EXIF, XMP, IPTC, previews and comments.
        if 0xE0 <= marker <= 0xEF or marker == 0xFE:
            if not (marker == 0xE0 and segment[4:9] == b'JFIF\0' or marker == 0xE2 and segment[4:16] == b'ICC_PROFILE\0'):
                continue
        out.append(segment)
        if marker == 0xDA:
            end = SCAN_END.search(data, at)
            if not size or not end or scans > 100:
                raise ValueError()
            scans += 1
            out.append(data[at:end.start()])
            at = end.start()


# Fields ----------------------------------------------------------------------
def details(item):
    taken, place, caption = item['taken'], item['place'], item['caption']
    if taken is not None and not 946684800000 <= whole(taken) <= 4102444800000:
        raise ValueError()
    if place not in ('track', 'set', 'none') or not isinstance(caption, str) or len(caption.strip()) > 500 or not isinstance(item['private'], bool):
        raise ValueError()
    spot = (None, None)
    if place == 'set':
        for value, limit in ((item['lat'], 85), (item['lon'], 180)):
            if isinstance(value, bool) or not isinstance(value, (int, float)) or not -limit <= value <= limit:
                raise ValueError()
        spot = (item['lat'], item['lon'])
    return taken, place, *spot, caption.strip(), int(item['private'])


FIELDS = {'taken', 'place', 'lat', 'lon', 'caption', 'private'}


def find(c, u, owner, ident, photo):
    row = c.execute('SELECT * FROM photos WHERE id=? AND owner=? AND adventure=? AND (private=0 OR author=?)', (identifier(photo), owner, ident, u['id'])).fetchone()
    if not row:
        raise Refused(404, 'Photo not found')
    return row


# Reading ---------------------------------------------------------------------
def nearest(c, owner, rows, spans, ts):
    """The recorded position closest in time, within 15 minutes of a current leg."""
    best = None
    for (key, _, _), (start, end) in zip(rows, (s[:2] for s in spans)):
        if not start or not start - NEAR <= ts <= end + NEAR:
            continue
        source, trip = json.loads(key)
        for sql in ('ts<=? ORDER BY ts DESC', 'ts>=? ORDER BY ts'):
            p = c.execute(f'SELECT ts,lat,lon FROM points WHERE uid=? AND trip=? AND source=? AND {sql} LIMIT 1', (owner, trip, source, ts)).fetchone()
            if p and abs(p['ts'] - ts) <= NEAR and (best is None or abs(p['ts'] - ts) < best[0]):
                best = (abs(p['ts'] - ts), p['lat'], p['lon'], adventures.leg_id(owner, key), p['ts'])
    return best


GRIDS, GRID_LOCK, GRID_LIMIT = {}, threading.Lock(), 8


def grid(db, owner, key, count, latest):
    """Positions of one leg by map cell: one fix per 0.0001 degree square.

    A leg that grows replaces its own entry, so memory stays bounded.
    """
    name = (db, owner, key)
    with GRID_LOCK:
        kept = GRIDS.pop(name, None)
        if not kept or kept[:2] != (count, latest):
            source, trip = json.loads(key)
            cells, seen = {}, set()
            c = sqlite3.connect(f'file:{db}?mode=ro', uri=True, timeout=10)
            try:
                for ts, lat, lon in c.execute('SELECT ts,lat,lon FROM points WHERE uid=? AND trip=? AND source=? ORDER BY ts', (owner, trip, source)):
                    spot = (round(lat * 10000), round(lon * 10000))
                    if spot not in seen:
                        seen.add(spot)
                        cells.setdefault((math.floor(lat / CELL), math.floor(lon / CELL)), []).append((ts, lat, lon))
            finally:
                c.close()
            kept = (count, latest, cells)
        GRIDS[name] = kept
        while len(GRIDS) > GRID_LIMIT:
            GRIDS.pop(next(iter(GRIDS)))
        return kept[2]


def closest(c, owner, rows, spans, lat, lon):
    """For a photo with a position but no date: the passing point within half a mile."""
    db = c.execute('PRAGMA database_list').fetchone()['file']
    best, scale = None, math.cos(math.radians(lat))
    wide = math.ceil(NEAR_MILES / 60 / scale / CELL)
    y, x = math.floor(lat / CELL), math.floor(lon / CELL)
    for (key, _, _), (_, latest, count) in zip(rows, spans):
        cells = grid(db, owner, key, count, latest)
        for cell in ((y + i, x + j) for i in (-1, 0, 1) for j in range(-wide, wide + 1)):
            for ts, plat, plon in cells.get(cell, ()):
                miles = 60 * math.hypot(plat - lat, (plon - lon) * scale)
                if miles <= NEAR_MILES and (best is None or miles < best[0]):
                    best = (miles, plat, plon, adventures.leg_id(owner, key), ts)
    return best


def attach(c, u, owner, ident, rows, names, result):
    """Add photos, reactions and comments to the adventure view."""
    spans = []
    for key, _, _ in rows:
        source, trip = json.loads(key)
        spans.append(tuple(c.execute('SELECT min(ts),max(ts),count(*) FROM points WHERE uid=? AND trip=? AND source=?', (owner, trip, source)).fetchone()))
    starts = {adventures.leg_id(owner, key): span[0] for (key, _, _), span in zip(rows, spans)}
    ends = {adventures.leg_id(owner, key): span[1] for (key, _, _), span in zip(rows, spans)}
    for leg in result['legs']:
        leg['start'], leg['end'] = starts[leg['leg']], ends[leg['leg']]
    photos = []
    for p in c.execute('SELECT * FROM photos WHERE owner=? AND adventure=? AND (private=0 OR author=?) ORDER BY coalesce(taken,created*1000),id', (owner, ident, u['id'])).fetchall():
        near = nearest(c, owner, rows, spans, p['taken']) if p['taken'] is not None else closest(c, owner, rows, spans, p['lat'], p['lon']) if p['place'] == 'set' else None
        lat, lon = (p['lat'], p['lon']) if p['place'] == 'set' else near[1:3] if near and p['place'] == 'track' else (None, None)
        photos.append({'id': p['id'], 'author': names.get(p['author'], 'Crew member'), 'mine': p['author'] == u['id'], 'taken': p['taken'], 'place': p['place'], 'lat': lat, 'lon': lon, 'leg': near[3] if near else None, 'trackTs': near[4] if near and p['place'] != 'none' else None, 'caption': p['caption'], 'private': bool(p['private']), 'width': p['width'], 'height': p['height'], 'created': p['created'], 'version': p['version']})
    result['photos'] = photos
    cover = c.execute('SELECT v.photo,f.x,f.y FROM adventure_covers v JOIN photos p ON p.id=v.photo AND p.private=0 LEFT JOIN photo_framing f ON f.photo=v.photo WHERE v.owner=? AND v.adventure=?', (owner, ident)).fetchone()
    result['cover'] = cover['photo'] if cover else None
    if cover:
        result['coverPosition'] = [cover['x'], cover['y']] if cover['x'] is not None else [50, 50]
    if owner == u['id']:
        result['leftovers'] = len(c.execute(LEFTOVER, (owner, ident)).fetchall())
    items = {item['id']: item for item in result['memories'] + photos}
    for item in items.values():
        item.update(reacted=None, reactions={}, comments=[])
    # Read once for the whole trip, not once for each photo.
    targets = 'target IN (SELECT id FROM photos WHERE owner=? AND adventure=? UNION ALL SELECT id FROM memories WHERE owner=? AND adventure=?)'
    trip = (owner, ident, owner, ident)
    for r in c.execute('SELECT target,uid,emoji FROM reactions WHERE ' + targets + ' ORDER BY rowid', trip):
        item = items.get(r['target'])
        if item:
            item['reactions'][r['emoji']] = item['reactions'].get(r['emoji'], 0) + 1
            if r['uid'] == u['id']:
                item['reacted'] = r['emoji']
    for x in c.execute('SELECT * FROM comments WHERE ' + targets + ' ORDER BY created,rowid', trip):
        item = items.get(x['target'])
        if item:
            item['comments'].append({'id': x['id'], 'author': names.get(x['author'], 'Crew member'), 'mine': x['author'] == u['id'], 'body': x['body'], 'created': x['created']})


def image(app, c, u, query):
    """Authorize against the current adventure, then return (path, etag)."""
    if set(query) != {'id', 'size'} or any(len(v) != 1 for v in query.values()) or query['size'][0] not in ('thumb', 'full'):
        raise Refused(400, 'Invalid query')
    try:
        ident = identifier(query['id'][0])
    except ValueError:
        raise Refused(400, 'Invalid photo')
    row = c.execute('SELECT owner,adventure FROM photos WHERE id=?', (ident,)).fetchone()
    if not row:
        raise Refused(404, 'Photo not found')
    try:
        adventures.access(c, u, row['owner'], row['adventure'])
    except Refused:
        raise Refused(404, 'Photo not found')
    find(c, u, row['owner'], row['adventure'], ident)
    path = folder(app) / (ident + ('.t.jpg' if query['size'][0] == 'thumb' else '.jpg'))
    if not path.is_file():
        raise Refused(404, 'Photo not found')
    return path, f'"{path.name}"'


# Writing ---------------------------------------------------------------------
def used(c, uid):
    """One storage allowance per person for shared photos, private pages and the photos of past trips."""
    return sum(c.execute(f'SELECT coalesce(sum(bytes),0) FROM {t} WHERE {who}=?', (uid,)).fetchone()[0] for t, who in (('photos', 'author'), ('log_pages', 'uid'), ('trip_photos', 'uid')))


def unpack(body):
    """4-byte length + JSON, 4-byte length + thumbnail, then the image."""
    parts, at = [], 0
    for _ in range(2):
        if at + 4 > len(body):
            raise ValueError()
        size = struct.unpack('>I', body[at:at + 4])[0]
        if at + 4 + size > len(body):
            raise ValueError()
        parts.append(body[at + 4:at + 4 + size])
        at += 4 + size
    data = json.loads(parts[0])
    if not isinstance(data, dict):
        raise ValueError()
    return data, parts[1], body[at:]


def upload(app, c, u, body):
    data, thumb, full = unpack(body)
    if data.get('account') != u['email']:
        raise Refused(403, 'Account mismatch')
    if set(data) - {'account', 'host', 'id', 'digest', 'photo'} or not isinstance(data['photo'], dict) or set(data['photo']) != FIELDS:
        raise ValueError()
    if not isinstance(data['digest'], str) or not re.fullmatch(r'[a-f0-9]{64}', data['digest']):
        raise ValueError()
    fields = details(data['photo'])
    if len(thumb) > MAX_THUMB:
        raise ValueError()
    thumb, _, _ = clean_jpeg(thumb, 640)
    full, width, height = clean_jpeg(full, 4096)
    if not app.rate('photo:' + str(u['id']), 120, 60):
        raise Refused(429, 'Too many photos at once. Try again in a minute.')
    target = folder(app)
    if shutil.disk_usage(target).free < KEEP_FREE:
        raise Refused(507, 'Photo storage is full')
    photo, written = str(uuid.uuid4()), []
    c.execute('BEGIN IMMEDIATE')
    try:
        owner, ident, _, _ = contributor(c, u, data)
        if c.execute('SELECT 1 FROM photos WHERE owner=? AND adventure=? AND author=? AND digest=?', (owner, ident, u['id'], data['digest'])).fetchone():
            raise Refused(409, 'Already added')
        if c.execute('SELECT count(*) FROM photos WHERE owner=? AND adventure=?', (owner, ident)).fetchone()[0] >= PER_ADVENTURE:
            raise Refused(409, 'This trip has reached its limit of photos')
        total = len(full) + len(thumb)
        if used(c, u['id']) + total > PER_AUTHOR_BYTES:
            raise Refused(409, 'Your photo storage is full')
        c.execute('INSERT INTO photos(id,owner,adventure,author,digest,taken,place,lat,lon,caption,private,width,height,bytes,created,version) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)', (photo, owner, ident, u['id'], data['digest'], *fields, width, height, total, int(time.time())))
        for name, content in ((photo + '.t.jpg', thumb), (photo + '.jpg', full)):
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
    return {'id': photo}


def only(data, *names):
    if set(data) - {'account', 'host', 'id', *names}:
        raise ValueError()


def save(app, c, u, data):
    only(data, 'photo')
    owner, ident, _, _ = contributor(c, u, data)
    item = data['photo']
    if not isinstance(item, dict) or set(item) != FIELDS | {'id', 'version'}:
        raise ValueError()
    row = find(c, u, owner, ident, item['id'])
    if row['author'] != u['id']:
        raise Refused(404, 'Photo not found')
    if row['version'] != whole(item['version']):
        raise Refused(409, 'This photo changed. Reload before saving.')
    c.execute('UPDATE photos SET taken=?,place=?,lat=?,lon=?,caption=?,private=?,version=version+1 WHERE id=?', (*details(item), row['id']))
    return adventures.view(c, u, owner, ident)


def forget(c, target):
    c.execute('DELETE FROM comments WHERE target=?', (target,))
    c.execute('DELETE FROM reactions WHERE target=?', (target,))


def delete(app, c, u, data):
    only(data, 'photo')
    # Authors can always take their own photo back, even as a guest or after losing access.
    row = c.execute('SELECT * FROM photos WHERE id=? AND owner=? AND adventure=? AND author=?', (identifier(data['photo']), whole(data.get('host', u['id'])), identifier(data['id']), u['id'])).fetchone()
    if not row:
        owner, ident, level, _ = contributor(c, u, data)
        row = find(c, u, owner, ident, data['photo'])
        if level != 'owner':
            raise Refused(404, 'Photo not found')
    remove(c, row['id'])
    try:
        result = adventures.view(c, u, row['owner'], row['adventure'])
    except Refused:
        result = {'removed': 1}
    unlink(app, c, [row['id']])
    return result


def remove(c, photo):
    c.execute('DELETE FROM photos WHERE id=?', (photo,))
    c.execute('DELETE FROM photo_framing WHERE photo=?', (photo,))
    c.execute('DELETE FROM adventure_covers WHERE photo=?', (photo,))
    forget(c, photo)


def unlink(app, c, photos):
    # Files go last. A crash in between leaves an unreachable file, not a broken photo.
    c.commit()
    for photo in photos:
        for suffix in ('.jpg', '.t.jpg'):
            (folder(app) / (photo + suffix)).unlink(missing_ok=True)


LEFTOVER = 'SELECT p.id FROM photos p WHERE p.owner=? AND p.adventure=? AND p.private=1 AND p.author<>p.owner AND NOT EXISTS(SELECT 1 FROM adventure_members m WHERE m.owner=p.owner AND m.adventure=p.adventure AND m.uid=p.author AND m.revoked=0)'


def purge(app, c, u, data):
    """Owner only: remove hidden photos of people who no longer have access."""
    if set(data) - {'account', 'id'}:
        raise ValueError()
    ident = identifier(data['id'])
    adventures.access(c, u, u['id'], ident)
    photos = [x['id'] for x in c.execute(LEFTOVER, (u['id'], ident)).fetchall()]
    for photo in photos:
        remove(c, photo)
    result = adventures.view(c, u, u['id'], ident)
    unlink(app, c, photos)
    return result


def position(app, c, u, data):
    if set(data) - {'account', 'id', 'photo', 'x', 'y'}:
        raise ValueError()
    ident, photo = identifier(data['id']), identifier(data['photo'])
    x, y = whole(data['x']), whole(data['y'])
    if max(x, y) > 100:
        raise ValueError()
    owner = u['id']
    adventures.access(c, u, owner, ident)
    current = c.execute('SELECT photo FROM adventure_covers WHERE owner=? AND adventure=?', (owner, ident)).fetchone()
    if not current or current['photo'] != photo or find(c, u, owner, ident, photo)['private']:
        raise Refused(409, 'Cover changed. Refresh the trip.')
    c.execute('INSERT INTO photo_framing VALUES(?,?,?) ON CONFLICT(photo) DO UPDATE SET x=excluded.x,y=excluded.y', (photo, x, y))
    return adventures.view(c, u, owner, ident)


def cover(app, c, u, data):
    if set(data) - {'account', 'id', 'photo'}:
        raise ValueError()
    ident = identifier(data['id'])
    adventures.access(c, u, u['id'], ident)
    if data['photo'] is None:
        c.execute('DELETE FROM adventure_covers WHERE owner=? AND adventure=?', (u['id'], ident))
    else:
        row = find(c, u, u['id'], ident, data['photo'])
        if row['private']:
            raise Refused(409, 'Share this photo before using it as the cover')
        c.execute('INSERT INTO adventure_covers VALUES(?,?,?) ON CONFLICT(owner,adventure) DO UPDATE SET photo=excluded.photo', (u['id'], ident, row['id']))
    return adventures.view(c, u, u['id'], ident)


def visible_target(c, u, owner, ident, target):
    if c.execute('SELECT 1 FROM memories WHERE id=? AND owner=? AND adventure=?', (identifier(target), owner, ident)).fetchone():
        return target
    return find(c, u, owner, ident, target)['id']


def react(app, c, u, data):
    only(data, 'target', 'emoji')
    owner, ident, _, _ = contributor(c, u, data)
    target = visible_target(c, u, owner, ident, data['target'])
    if data['emoji'] is None:
        c.execute('DELETE FROM reactions WHERE target=? AND uid=?', (target, u['id']))
    elif data['emoji'] in REACTIONS:
        c.execute('INSERT INTO reactions VALUES(?,?,?) ON CONFLICT(target,uid) DO UPDATE SET emoji=excluded.emoji', (target, u['id'], data['emoji']))
    else:
        raise ValueError()
    return adventures.view(c, u, owner, ident)


def comment(app, c, u, data):
    only(data, 'target', 'body')
    owner, ident, _, _ = contributor(c, u, data)
    target = visible_target(c, u, owner, ident, data['target'])
    if not app.rate('comment:' + str(u['id']), 30, 60):
        raise Refused(429, 'Try again in a minute')
    if c.execute('SELECT count(*) FROM comments WHERE target=?', (target,)).fetchone()[0] >= 200:
        raise Refused(409, 'No more comments fit here')
    c.execute('INSERT INTO comments VALUES(?,?,?,?,?)', (str(uuid.uuid4()), target, u['id'], adventures.words(data['body'], 500), int(time.time())))
    return adventures.view(c, u, owner, ident)


def delete_comment(app, c, u, data):
    only(data, 'comment')
    owner, ident, level, _ = contributor(c, u, data)
    row = c.execute('SELECT * FROM comments WHERE id=?', (identifier(data['comment']),)).fetchone()
    if not row:
        raise Refused(404, 'Comment not found')
    visible_target(c, u, owner, ident, row['target'])
    if level != 'owner' and row['author'] != u['id']:
        raise Refused(404, 'Comment not found')
    c.execute('DELETE FROM comments WHERE id=?', (row['id'],))
    return adventures.view(c, u, owner, ident)


WRITES = {'photo-save': save, 'photo-delete': delete, 'photo-purge': purge, 'adventure-cover': cover, 'cover-position': position, 'reaction': react, 'comment-save': comment, 'comment-delete': delete_comment}
