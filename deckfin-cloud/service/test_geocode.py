"""Names for places from their position, with a stand-in for the OpenStreetMap name service. Nothing here leaves the computer."""
import io
import sys
import threading
import unittest
import urllib.error
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))
import geocode
from test_adventures import Base

ME = {'id': 1, 'email': 'ana@example.invalid'}
GREECE = {'quarter': 'Kalamaki', 'suburb': 'Alimos', 'municipality': 'Municipality of Alimos', 'state': 'Attica', 'country': 'Greece', 'country_code': 'gr'}


class App:
    allowed = True

    @classmethod
    def rate(cls, *_):
        return cls.allowed


def place(category, kind, name, **address):
    return {'category': category, 'type': kind, 'name': name, 'address': address}


REAL = (geocode.request, geocode.clock, geocode.sleep)


def restore():
    geocode.request, geocode.clock, geocode.sleep = REAL
    geocode.seen.clear()
    geocode.last[0] = -1e9


class Names(unittest.TestCase):
    def setUp(self):
        self.addCleanup(restore)
        self.asked, self.slept, self.now = [], [], [1000.0]
        self.answers = {}
        geocode.seen.clear()
        geocode.last[0] = -1e9
        geocode.request = self.answer
        geocode.clock = lambda: self.now[0]
        geocode.sleep = lambda s: (self.slept.append(round(s, 2)), self.now.__setitem__(0, self.now[0] + s))
        App.allowed = True

    def answer(self, url):
        self.asked.append(url)
        q = parse_qs(urlsplit(url).query)
        found = self.answers.get('near' if 'layer' in q else 'town')
        if isinstance(found, Exception):
            raise found
        return found if found is not None else {'error': 'Unable to geocode'}

    def ask(self, lat=37.9134, lon=23.7006, **more):
        return geocode.handle(App, ME, {'account': ME['email'], 'lat': lat, 'lon': lon, **more})

    def test_a_marina_gives_its_own_name(self):
        self.answers['near'] = place('leisure', 'marina', 'Alimos Marina', **GREECE)
        self.assertEqual(self.ask(), (200, {'name': 'Alimos Marina', 'island': '', 'country': 'GR'}))
        self.assertEqual(len(self.asked), 1)

    def test_a_shop_on_the_quay_does_not_name_the_harbour(self):
        self.answers['near'] = place('amenity', 'restaurant', 'Stavedo', hamlet='Kyani Akti', town='Poros', municipality='Municipality of Poros', island='Poros', country_code='gr')
        self.assertEqual(self.ask()[1], {'name': 'Poros', 'island': 'Poros', 'country': 'GR'})

    def test_a_name_in_latin_letters_is_preferred_and_offices_are_skipped(self):
        self.answers['near'] = place('leisure', 'marina', 'Πόρος', hamlet='Kyani Akti', town='Poros', country_code='gr')
        self.assertEqual(self.ask()[1]['name'], 'Poros')
        geocode.seen.clear()
        self.answers['near'] = place('highway', 'tertiary', 'Κόρφου', hamlet='Agios Vlassis', city_district='Korfos Community', city='Municipal Unit of Solygeia', municipality='Municipality of Corinth', country_code='gr')
        self.assertEqual(self.ask()[1]['name'], 'Agios Vlassis')
        geocode.seen.clear()
        self.answers['near'] = place('leisure', 'marina', 'Πόρος', hamlet='Κάβος', country_code='gr')
        self.assertEqual(self.ask()[1]['name'], 'Πόρος', 'Better the local name than none')
        self.assertEqual(len(self.asked), 4, 'The town was asked before settling for it')
        geocode.seen.clear()
        self.answers['town'] = place('place', 'village', 'Foinikas', village='Foinikas', island='Syros', country_code='gr')
        self.answers['near'] = place('landuse', 'harbour', 'Αλιευτικό καταφύγιο Φοίνικα', country_code='gr')
        self.assertEqual(self.ask()[1], {'name': 'Foinikas', 'island': 'Syros', 'country': 'GR'}, 'The town in Latin letters before a harbour in another script')

    def test_a_bay_gives_its_name_and_a_group_of_islands_is_not_an_island(self):
        self.answers['near'] = place('natural', 'bay', 'Bahia de Abona', town='Arico', archipelago='Canary Islands', country_code='es')
        self.assertEqual(self.ask(28.1, -16.4)[1], {'name': 'Bahia de Abona', 'island': '', 'country': 'ES'})

    def test_only_an_office_is_skipped_never_a_town_or_a_marina_that_sounds_like_one(self):
        for town in ('Provincetown', 'Communityville', 'District Heights'):
            geocode.seen.clear()
            self.answers['near'] = place('amenity', 'cafe', 'x', town=town, country_code='us')
            self.assertEqual(self.ask()[1]['name'], town)
        geocode.seen.clear()
        self.answers['near'] = place('leisure', 'marina', 'Marina Municipal de Lagos', town='Lagos', country_code='pt')
        self.assertEqual(self.ask()[1]['name'], 'Marina Municipal de Lagos')
        geocode.seen.clear()
        self.answers['near'] = place('leisure', 'marina', 'Ålesund Gjestehavn', town='Ålesund', country_code='no')
        self.assertEqual(self.ask()[1]['name'], 'Ålesund Gjestehavn')
        self.assertEqual(len(self.asked), 5, 'A name with accents is still in Latin letters: the town is not asked')

    def test_a_good_first_answer_survives_a_failed_second_request(self):
        self.answers['near'] = place('leisure', 'marina', 'Πόρος', country_code='gr')
        self.answers['town'] = geocode.Failed('busy')
        self.assertEqual(self.ask(), (200, {'name': 'Πόρος', 'island': '', 'country': 'GR'}))
        self.answers['town'] = place('place', 'town', 'Poros', town='Poros', country_code='gr')
        self.assertEqual(self.ask()[1]['name'], 'Poros', 'What was half an answer is asked again')
        geocode.seen.clear()
        self.answers['near'] = None
        self.answers['town'] = geocode.Failed('silent')
        self.assertEqual(self.ask()[0], 502, 'With nothing in hand a failure is a failure')

    def test_an_answer_of_the_wrong_shape_is_a_failure_and_is_not_remembered(self):
        for odd in ([], 'text', {'category': 'leisure'}, {'address': 'x'}, {'category': ['leisure'], 'type': {'a': 1}, 'name': 'X', 'address': {}}):
            geocode.seen.clear()
            self.answers['near'] = odd
            status = self.ask()[0]
            self.assertIn(status, (200, 502), odd)
            if not isinstance(odd, dict) or not isinstance(odd.get('address'), dict):
                self.assertEqual(status, 502, odd)
                self.assertEqual(geocode.seen, {}, odd)
        self.answers['near'] = {'category': ['leisure'], 'type': {'a': 1}, 'name': 'X', 'address': {'town': 'Poros'}}
        geocode.seen.clear()
        self.assertEqual(self.ask()[1]['name'], 'Poros')

    def test_answers_are_kept_for_a_month_and_the_store_has_an_end(self):
        self.answers['near'] = place('leisure', 'marina', 'A', country_code='gr')
        self.ask(37.0, 23.0)
        self.now[0] += geocode.KEEP - 60
        self.ask(37.0, 23.0)
        self.assertEqual(len(self.asked), 1)
        self.now[0] += 120
        self.ask(37.0, 23.0)
        self.assertEqual(len(self.asked), 2)
        for i in range(geocode.MOST + 5):
            geocode.seen[(i, 0)] = (self.now[0] + 9, {})
        self.ask(38.0, 23.0)
        self.assertLessEqual(len(geocode.seen), geocode.MOST)

    def test_people_asking_together_wait_their_turn_and_one_spot_is_asked_once(self):
        geocode.clock, geocode.sleep = REAL[1], REAL[2]
        geocode.APART, apart = 0.05, geocode.APART
        self.addCleanup(setattr, geocode, 'APART', apart)
        times, inside, most = [], [0], [0]

        def slow(url):
            inside[0] += 1
            most[0] = max(most[0], inside[0])
            times.append(REAL[1]())
            REAL[2](0.02)
            inside[0] -= 1
            return place('leisure', 'marina', 'A', country_code='gr')
        geocode.request = slow
        spots = [(37.0, 23.0)] * 4 + [(38.0, 23.0), (39.0, 23.0)]
        threads = [threading.Thread(target=self.ask, args=s) for s in spots]
        [t.start() for t in threads]
        [t.join() for t in threads]
        self.assertEqual((len(times), most[0]), (3, 1))
        self.assertTrue(all(b - a >= 0.05 for a, b in zip(times, times[1:])), times)

    def test_the_request_says_what_it_is_and_reads_refusals(self):
        geocode.request = REAL[0]
        sent, real = [], geocode.urllib.request.urlopen

        def opened(req, timeout=None):
            sent.append((req.full_url, dict(req.header_items()), timeout))
            if 'refuse' in req.full_url:
                raise urllib.error.HTTPError(req.full_url, int(req.full_url[-3:]), 'no', {}, io.BytesIO(b''))
            if 'gone' in req.full_url:
                raise OSError('down')
            return io.BytesIO(b'not json' if 'odd' in req.full_url else b'{"name": "A"}')
        geocode.urllib.request.urlopen = opened
        self.addCleanup(setattr, geocode.urllib.request, 'urlopen', real)
        self.assertEqual(geocode.request('https://map.invalid/ok'), {'name': 'A'})
        self.assertEqual(sent[0][1].get('User-agent'), geocode.AGENT)
        self.assertLessEqual(sent[0][2], 9)
        for path, why in (('refuse429', 'busy'), ('refuse503', 'busy'), ('refuse403', 'refused'), ('gone', 'silent'), ('odd', 'silent')):
            with self.assertRaises(geocode.Failed) as failed:
                geocode.request('https://map.invalid/' + path)
            self.assertEqual(str(failed.exception), why)

    def test_with_nothing_on_the_quay_the_town_is_asked_and_open_sea_has_no_name(self):
        self.answers['town'] = place('place', 'village', 'Perdika', village='Perdika', municipality='Municipality of Aegina', country_code='gr')
        self.assertEqual(self.ask()[1]['name'], 'Perdika')
        self.assertEqual(len(self.asked), 2)
        geocode.seen.clear()
        self.answers.clear()
        self.assertEqual(self.ask(36.0, 20.0), (200, {'name': '', 'island': '', 'country': ''}))

    def test_only_a_rounded_position_leaves_and_the_same_place_is_asked_once(self):
        self.answers['near'] = place('leisure', 'marina', 'Alimos Marina', **GREECE)
        self.ask(37.91339999, 23.70061111)
        q = parse_qs(urlsplit(self.asked[0]).query)
        self.assertEqual((q['lat'], q['lon'], q['accept-language'], q['format']), (['37.913'], ['23.701'], ['en'], ['jsonv2']))
        self.assertNotIn('ana', self.asked[0])
        self.assertNotIn('example', geocode.AGENT)
        self.ask(37.9131, 23.7009)  # Within the same hundred metres.
        self.assertEqual(len(self.asked), 1)

    def test_requests_keep_more_than_a_second_apart(self):
        self.answers['near'] = place('leisure', 'marina', 'A', country_code='gr')
        self.ask(37.0, 23.0)
        self.ask(38.0, 23.0)
        self.ask(39.0, 23.0)
        self.assertEqual(self.slept, [1.1, 1.1])

    def test_bad_input_limits_and_a_silent_service(self):
        self.assertEqual(geocode.handle(App, ME, {'account': 'other@example.invalid', 'lat': 1, 'lon': 1})[0], 403)
        for bad in ({'lat': 86}, {'lon': 181}, {'lat': True}, {'lat': '37'}, {'extra': 1}):
            with self.assertRaises(ValueError):
                self.ask(**{'lat': 37.0, 'lon': 23.0, **bad})
        App.allowed = False
        self.assertEqual(self.ask()[0], 429)
        App.allowed = True
        self.answers['near'] = geocode.Failed('busy')
        self.assertEqual(self.ask()[0], 502)
        self.answers['near'] = place('leisure', 'marina', 'Alimos Marina', **GREECE)
        self.assertEqual(self.ask()[1]['name'], 'Alimos Marina', 'A failure is not remembered')
        self.answers['near'] = {'category': 'leisure', 'type': 'marina', 'name': 'x' * 300, 'address': {'country_code': 'zzz', 'island': ['a']}}
        geocode.seen.clear()
        self.assertEqual(self.ask()[1], {'name': 'x' * 100, 'island': '', 'country': ''}, 'What comes back is cut to what a place may hold')


class OverHttp(Base):
    def setUp(self):
        super().setUp()
        self.addCleanup(restore)
        geocode.seen.clear()
        geocode.last[0] = -1e9
        geocode.sleep = lambda s: None
        geocode.request = lambda url: place('leisure', 'marina', 'Alimos Marina', **GREECE)

    def test_only_a_signed_in_person_asks_for_a_name(self):
        self.assertEqual(self.post('place-name', None, lat=37.9, lon=23.7)[0], 401)
        self.assertEqual(self.post('place-name', 'viewer', lat=37.9, lon=23.7), (200, {'name': 'Alimos Marina', 'island': '', 'country': 'GR'}))
        self.assertEqual(self.call('POST', 'place-name', 'admin', {'account': 'member@test.invalid', 'lat': 37.9, 'lon': 23.7})[0], 403)
        self.assertEqual(self.post('place-name', 'admin', lat=99, lon=23.7)[0], 400)


if __name__ == '__main__':
    unittest.main()
