"""Photos, reactions and comments over HTTP with separate synthetic accounts."""
import hashlib
import json
import struct
import unittest

from test_adventures import ADV, OTHER, Base, key


def segment(marker, body):
    return bytes([0xFF, marker]) + struct.pack('>H', len(body) + 2) + body


def jpeg(width=40, height=30, extra=b'', data=b'\x12\x34'):
    return b'\xff\xd8' + segment(0xE0, b'JFIF\0\1\1\0\0\1\0\1\0\0') + extra + segment(0xDB, bytes(65)) + segment(0xC0, b'\x08' + struct.pack('>HH', height, width) + b'\x01\x01\x11\x00') + segment(0xDA, b'\x01\x01\x00\x00\x3f\x00') + data + b'\xff\xd9'


class PhotoTests(Base):
    def setUp(self):
        super().setUp()
        for f in self.app.photos.folder(self.app).iterdir():
            f.unlink()

    def send(self, who='member', seed='a', full=None, thumb=None, account=None, adventure=ADV, host=None, **photo):
        fields = {'taken': 1796461201500, 'place': 'track', 'lat': None, 'lon': None, 'caption': 'Whale', 'private': False, **photo}
        data = {'account': account or (who or '') + '@test.invalid', 'id': adventure, 'digest': hashlib.sha256(seed.encode()).hexdigest(), 'photo': fields}
        if host or who != 'admin':
            data['host'] = host or self.admin
        meta, thumb = json.dumps(data).encode(), jpeg(20, 15) if thumb is None else thumb
        body = struct.pack('>I', len(meta)) + meta + struct.pack('>I', len(thumb)) + thumb + (jpeg() if full is None else full)
        return self.call('POST', 'photo-upload', who, body, headers={'Content-Type': 'application/x-deckfin-photo'})

    def setUpTaken(self):
        # The points start in 1970. Photos need a plausible date, so move one leg.
        with self.app.db() as c:
            c.execute("UPDATE points SET ts=ts+1796461200000,lat=28.1,lon=-16.5 WHERE trip='Leg A'")
            c.execute("UPDATE points SET ts=ts+1796461200000,lat=44,lon=28 WHERE trip='Private leg'")
        return 1796461200000

    def ready(self, **photo):
        base = self.setUpTaken()
        self.grant()
        status, data = self.send(taken=base + 1500, **photo)
        self.assertEqual(status, 200, data)
        return data['id'], base

    def act(self, action, who='member', **data):
        target = {} if who == 'admin' else {'host': self.admin}
        return self.post(action, who, id=ADV, **target, **data)

    def image(self, who, photo, size='full'):
        return self.call('GET', 'photo', who, raw=True, id=photo, size=size)

    def edit(self, photo, who='member', version=1, **changes):
        fields = {'id': photo, 'version': version, 'taken': 1796461201500, 'place': 'track', 'lat': None, 'lon': None, 'caption': 'Edited', 'private': False, **changes}
        return self.act('photo-save', who, photo=fields)

    def test_upload_places_the_photo_on_the_track(self):
        photo, base = self.ready()
        data = self.get('adventure', 'admin', id=ADV)[1]
        item = data['photos'][0]
        self.assertEqual((item['author'], item['lat'], item['lon'], item['mine'], item['width'], item['height']), ('Ana', 28.1, -16.5, False, 40, 30))
        self.assertEqual(next(x['trip'] for x in data['legs'] if x['leg'] == item['leg']), 'Leg A')
        status, content = self.image('admin', photo)
        self.assertEqual((status, content[:2], self.response['Content-Type']), (200, b'\xff\xd8', 'image/jpeg'))
        self.assertIn('private', self.response['Cache-Control'])
        self.assertEqual(self.call('GET', 'photo', 'admin', headers={'If-None-Match': self.response['ETag']}, id=photo, size='full')[0], 304)
        self.assertEqual(self.send(taken=base)[0], 409, 'The same file is added once')

    def test_position_needs_a_close_fix_in_this_adventure(self):
        photo, base = self.ready()
        self.assertEqual(self.edit(photo, taken=base + 2001 + 15 * 60000)[1]['photos'][0]['lat'], None)
        entry = next(e for e in self.get('logbook', 'admin')[1]['entries'] if e['key'] == key('simulation', 'Leg A'))
        self.edit(photo, version=2)
        self.assertEqual(self.seen()[1]['photos'][0]['lat'], 28.1)
        entry['row']['sailingTrip'] = None
        self.post('logbook', 'admin', entries=[entry])
        self.assertEqual(self.seen()[1]['photos'][0]['lat'], None, 'A removed leg gives no position, nor does a private one')

    def test_gps_links_an_undated_photo_to_the_track(self):
        photo, base = self.ready()
        item = self.seen()[1]['photos'][0]
        self.assertEqual(item['trackTs'], base + 1000, 'Dated photos use the closest fix in time')
        data = self.edit(photo, taken=None, place='set', lat=28.104, lon=-16.5)[1]
        item = data['photos'][0]
        self.assertEqual((item['lat'], item['taken'], item['trackTs'] in (base + 1000, base + 2000)), (28.104, None, True))
        self.assertEqual(next(x['trip'] for x in data['legs'] if x['leg'] == item['leg']), 'Leg A')
        far = self.edit(photo, version=2, taken=None, place='set', lat=28.2, lon=-16.5)[1]['photos'][0]
        self.assertEqual((far['lat'], far['leg'], far['trackTs']), (28.2, None, None))
        private = self.edit(photo, version=3, taken=None, place='set', lat=44, lon=28)[1]['photos'][0]
        self.assertEqual(private['leg'], None, 'Legs outside the adventure are never matched')
        ashore = self.edit(photo, version=4, taken=base + 86400000, place='set', lat=28.1, lon=-16.5)[1]['photos'][0]
        self.assertEqual(ashore['leg'], None, 'A date from another day wins over the position')

    def test_position_index_stays_small_and_current(self):
        photo, base = self.ready()
        self.edit(photo, taken=None, place='set', lat=28.1, lon=-16.5)
        for n in range(20):
            with self.app.db() as c:
                c.execute('INSERT INTO points VALUES(?,?,?,?,?,?,?,?,?,?)', (self.admin, 'Leg A', base + 5000 + n, 28.1, -16.5, 1, 1, 1, 1, 'simulation'))
            self.seen()
        grids = self.app.photos.GRIDS
        mine = [v for k, v in grids.items() if k[1:] == (self.admin, key('simulation', 'Leg A'))]
        self.assertEqual(len(mine), 1)
        self.assertEqual((mine[0][0], sum(map(len, mine[0][2].values()))), (22, 1))
        with self.app.db() as c:
            c.execute('INSERT INTO points VALUES(?,?,?,?,?,?,?,?,?,?)', (self.admin, 'Leg A', base + 9000, 69.65, 18.95, 1, 1, 1, 1, 'simulation'))
        north = self.edit(photo, version=2, taken=None, place='set', lat=69.65, lon=18.971)[1]['photos'][0]
        self.assertEqual(north['trackTs'], base + 9000, 'Half a mile spans more degrees in the north')

    def test_a_photo_without_location_is_not_tied_to_the_track(self):
        photo, _ = self.ready()
        item = self.edit(photo, place='none')[1]['photos'][0]
        self.assertEqual((item['lat'], item['trackTs']), (None, None))

    def test_hidden_metadata_is_removed(self):
        secret = segment(0xE1, b'Exif\0\0SECRET-GPS') + segment(0xED, b'SECRET-IPTC') + segment(0xFE, b'SECRET-NOTE')
        photo, _ = self.ready(full=jpeg(extra=secret), thumb=jpeg(20, 15, extra=secret))
        for size in ('full', 'thumb'):
            content = self.image('member', photo, size)[1]
            self.assertNotIn(b'SECRET', content)
            self.assertIn(b'JFIF', content)

    def test_metadata_cannot_hide_in_unusual_places(self):
        note = segment(0xE1, b'Exif\0\0SECRET')
        odd = segment(0xE0, b'SECRET') + segment(0xE2, b'FPXR\0SECRET') + segment(0xE2, b'ICC_PROFILE\0\1\1profile')
        scan = b'\x12\xff\x00\xff\xd0' + note + segment(0xDA, b'\x01\x01\x00\x00\x3f\x00') + b'\x34'
        photo, _ = self.ready(full=jpeg(extra=odd, data=scan) + b'SECRET')
        content = self.image('member', photo)[1]
        self.assertNotIn(b'SECRET', content)
        self.assertIn(b'\x12\xff\x00\xff\xd0\xff\xda', content)
        self.assertIn(b'ICC_PROFILE', content)
        self.assertTrue(content.endswith(b'\x34\xff\xd9'))

    def test_authors_can_always_remove_their_photo(self):
        photo, base = self.ready(private=True)
        second = self.send(seed='b', private=True)[1]['id']
        third = self.send(seed='c', private=True)[1]['id']
        ref = self.get('adventure', 'admin', id=ADV)[1]['members'][0]['ref']
        self.assertEqual(self.get('adventure', 'admin', id=ADV)[1]['leftovers'], 0)
        self.assertNotIn('leftovers', self.seen()[1])
        self.post('adventure-access', 'admin', id=ADV, ref=ref, access='guest')
        self.assertEqual(self.act('photo-delete', photo=photo)[0], 200)
        self.post('adventure-revoke', 'admin', id=ADV, ref=ref)
        self.assertEqual(self.act('photo-delete', 'stranger', photo=second)[0], 404)
        self.assertEqual(self.act('photo-delete', photo=second), (200, {'removed': 1}))
        self.assertEqual(self.get('adventure', 'admin', id=ADV)[1]['leftovers'], 1)
        self.assertEqual(self.post('photo-purge', 'stranger', id=ADV)[0], 404)
        self.assertEqual(self.post('photo-purge', 'admin', id=ADV)[1]['leftovers'], 0)
        self.assertEqual(self.image('member', third)[0], 404)
        self.assertEqual(list(self.app.photos.folder(self.app).iterdir()), [])

    def test_images_follow_adventure_access(self):
        photo, _ = self.ready()
        guest = self.grant(name='Mum', access='guest', who='viewer')
        for who, code in (('member', 200), ('admin', 200), ('viewer', 200), ('stranger', 404), (None, 401)):
            self.assertEqual(self.image(who, photo)[0], code, who)
        self.post('adventure-revoke', 'admin', id=ADV, ref=guest)
        self.assertEqual(self.image('viewer', photo)[0], 404)
        self.assertEqual(self.call('GET', 'photo', 'viewer', headers={'If-None-Match': f'"{photo}.jpg"'}, id=photo, size='full')[0], 404)
        for bad in ('../deckfin.sqlite3', photo + '/', '', ADV):
            self.assertIn(self.image('admin', bad)[0], (400, 404))

    def test_private_photo_is_for_its_author_only(self):
        photo, _ = self.ready(private=True)
        self.assertEqual(len(self.seen()[1]['photos']), 1)
        self.assertEqual(self.get('adventure', 'admin', id=ADV)[1]['photos'], [])
        self.assertEqual(self.image('admin', photo)[0], 404)
        self.assertEqual(self.image('member', photo)[0], 200)
        for action, data in (('photo-delete', {'photo': photo}), ('adventure-cover', {'photo': photo}), ('reaction', {'target': photo, 'emoji': '👏'}), ('comment-save', {'target': photo, 'body': 'x'})):
            self.assertEqual(self.act(action, 'admin', **data)[0], 404, action)

    def test_guests_strangers_and_revoked_members_cannot_upload(self):
        self.setUpTaken()
        ref = self.grant()
        self.grant(name='Mum', access='guest', who='viewer')
        self.assertEqual(self.send('viewer')[0], 403)
        self.assertEqual(self.send('stranger')[0], 404)
        self.assertEqual(self.send(None)[0], 401)
        self.assertEqual(self.send('member', adventure=OTHER)[0], 404)
        self.assertEqual(self.send('member', account='admin@test.invalid')[0], 403)
        self.post('adventure-revoke', 'admin', id=ADV, ref=ref)
        self.assertEqual(self.send('member')[0], 404)
        self.assertEqual(list(self.app.photos.folder(self.app).iterdir()), [])

    def test_only_sound_images_are_stored(self):
        self.setUpTaken()
        self.grant()
        for full in (b'', b'GIF89a', jpeg()[:-2], jpeg(5000, 10), jpeg(0, 10), b'\xff\xd8\xff\xd9', b'<svg/>', jpeg().replace(b'\xff\xc0', b'\xff\xc4')):
            self.assertEqual(self.send(full=full)[0], 400)
        self.assertEqual(self.send(thumb=jpeg(2000, 10))[0], 400)
        self.assertEqual(self.send(thumb=jpeg(data=bytes(260000)))[0], 400)
        for extra in ({'taken': 5}, {'taken': True}, {'place': 'set'}, {'place': 'set', 'lat': 95, 'lon': 0}, {'caption': 'x' * 501}, {'private': 1}, {'extra': 1}):
            self.assertEqual(self.send(**extra)[0], 400, extra)
        self.assertEqual(self.call('POST', 'photo-upload', 'member', b'\xff\xff\xff\xff', headers={'Content-Type': 'application/x-deckfin-photo'})[0], 400)
        self.assertEqual(self.call('POST', 'photo-upload', 'member', b'{}')[0], 404, 'JSON is not an upload')
        self.assertEqual(list(self.app.photos.folder(self.app).iterdir()), [])

    def test_author_corrects_time_and_place(self):
        photo, base = self.ready()
        self.assertEqual(self.edit(photo, 'admin')[0], 404)
        status, data = self.edit(photo, place='set', lat=28.5, lon=-16.2, taken=None)
        self.assertEqual((status, data['photos'][0]['lat'], data['photos'][0]['taken']), (200, 28.5, None))
        self.assertEqual(self.edit(photo)[0], 409)
        data = self.edit(photo, version=2, place='none')[1]
        self.assertEqual(data['photos'][0]['lat'], None)

    def test_reposition_requires_current_public_cover_and_owner(self):
        photo, _ = self.ready()
        def move(x=28, y=12, user='admin'):
            return self.act('cover-position', user, photo=photo, x=x, y=y)
        self.assertIn(move()[0], (404, 409))
        self.assertEqual(self.act('adventure-cover', 'admin', photo=photo)[1]['coverPosition'], [50, 50])
        self.assertEqual(move()[1]['coverPosition'], [28, 12])
        self.assertEqual(self.get('adventure', 'admin', id=ADV)[1]['coverPosition'], [28, 12])
        for x in (False, None, 1.5, '8', -1, 101):
            self.assertEqual(move(x=x)[0], 400)
        self.assertIn(move(user='member')[0], (400, 403, 404))
        self.assertEqual(self.act('adventure-cover', 'admin', photo=None)[1]['cover'], None)
        self.assertEqual(move()[0], 409)

    def test_cover_is_chosen_by_the_owner(self):
        photo, _ = self.ready()
        self.assertIn(self.act('adventure-cover', photo=photo)[0], (400, 404))
        self.assertEqual(self.post('adventure-cover', 'member', id=ADV, photo=photo)[0], 404)
        self.assertEqual(self.act('adventure-cover', 'admin', photo=photo)[1]['cover'], photo)
        self.edit(photo, private=True)
        self.assertEqual(self.get('adventure', 'admin', id=ADV)[1]['cover'], None)
        self.edit(photo, version=2)
        self.assertEqual(self.act('adventure-cover', 'admin', photo=None)[1]['cover'], None)

    def test_reactions_and_comments(self):
        photo, _ = self.ready()
        memory = self.note()[1]['memories'][0]['id']
        self.grant(name='Mum', access='guest', who='viewer')
        for target in (photo, memory):
            self.act('reaction', target=target, emoji='👏')
            self.act('reaction', target=target, emoji='🐋')
            self.act('reaction', 'admin', target=target, emoji='🐋')
            data = self.act('comment-save', 'admin', target=target, body=' Magic! ')[1]
            item = next(x for x in data['photos'] + data['memories'] if x['id'] == target)
            self.assertEqual((item['reactions'], item['reacted']), ({'🐋': 2}, '🐋'))
            self.assertEqual([(x['author'], x['body']) for x in item['comments']], [('Adrian', 'Magic!')])
            note = item['comments'][0]['id']
            self.assertEqual(self.act('comment-delete', comment=note)[0], 404)
            self.assertEqual(self.act('reaction', 'viewer', target=target, emoji='👏')[0], 403)
            self.assertEqual(self.act('comment-save', 'viewer', target=target, body='x')[0], 403)
            self.assertEqual(self.act('comment-save', 'stranger', target=target, body='x')[0], 404)
            self.assertEqual(self.post('comment-save', 'admin', id=OTHER, target=target, body='x')[0], 404)
            self.assertEqual(self.post('comment-delete', 'admin', id=OTHER, comment=note)[0], 404)
            self.assertEqual(self.act('comment-delete', 'admin', comment=note)[0], 200)
        self.assertEqual(self.act('reaction', target=photo, emoji='<b>')[0], 400)
        self.act('reaction', 'admin', target=photo, emoji=None)
        self.assertEqual(self.seen()[1]['photos'][0]['reactions'], {'🐋': 1})

    def test_removing_a_photo_removes_files_and_traces(self):
        photo, _ = self.ready()
        self.act('comment-save', target=photo, body='x')
        self.act('reaction', target=photo, emoji='👏')
        self.act('adventure-cover', 'admin', photo=photo)
        self.assertEqual(len(list(self.app.photos.folder(self.app).iterdir())), 2)
        self.assertEqual(self.act('photo-delete', 'admin', photo=photo)[0], 200)
        self.assertEqual(list(self.app.photos.folder(self.app).iterdir()), [])
        with self.app.db() as c:
            for table in ('photos', 'comments', 'reactions', 'adventure_covers'):
                self.assertEqual(c.execute(f'SELECT count(*) FROM {table}').fetchone()[0], 0)
        memory = self.note()[1]['memories'][0]['id']
        self.act('comment-save', target=memory, body='x')
        self.act('memory-delete', memory=memory)
        with self.app.db() as c:
            self.assertEqual(c.execute('SELECT count(*) FROM comments').fetchone()[0], 0)


del Base
if __name__ == '__main__':
    unittest.main()
