"""Weather with a stand-in for Open-Meteo. Nothing here leaves the computer."""
import json
import sys
import time
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))
import weather

HOUR = 3600
ME = {'id': 1, 'email': 'ana@example.invalid'}


class App:
    @staticmethod
    def rate(*_):
        return True


def answer(url, waves=True):
    q = parse_qs(urlsplit(url).query)
    start = int(time.mktime(time.strptime(q['start_date'][0] + ' UTC', '%Y-%m-%d %Z'))) - time.timezone
    end = int(time.mktime(time.strptime(q['end_date'][0] + ' UTC', '%Y-%m-%d %Z'))) - time.timezone + 86400
    times = list(range(start, end, HOUR))
    names = q['hourly'][0].split(',')
    units = {**weather.UNITS, 'wind_direction_10m': '°'}
    out = [{'hourly_units': {k: units.get(k, '') for k in names}, 'hourly': {'time': times, **{k: [float(n) + (i % 24) / 10 for i in range(len(times))] for k in names}}} for n, _ in enumerate(q['latitude'][0].split(','))]
    return out if len(out) > 1 else out[0]


class WeatherTests(unittest.TestCase):
    def setUp(self):
        weather.seen.clear()
        self.urls = []
        self.fail = None

        def fake(url, wait=9):
            self.urls.append(url)
            if self.fail and self.fail(url):
                raise weather.Failed('busy')
            return answer(url)
        self.real, weather.request = weather.request, fake

    def tearDown(self):
        weather.request = self.real

    def ask(self, *points, **more):
        return weather.handle(App, ME, {'account': ME['email'], 'points': [dict(zip(('lat', 'lon', 'ts'), p)) for p in points], **more})

    def test_each_point_gets_its_own_place_and_hour(self):
        base = int(time.time()) // 86400 * 86400 - 40 * 86400
        status, data = self.ask((28.123, -16.77, (base + 9 * HOUR + 60) * 1000), (28.91, -15.2, (base + 15 * HOUR) * 1000))
        self.assertEqual(status, 200)
        self.assertEqual([round(r['wind'], 1) for r in data['rows']], [0.9, 2.5])
        self.assertIsNotNone(data['rows'][0]['wave'])
        self.assertTrue(all(u.startswith((weather.RECENT, weather.MARINE)) for u in self.urls))

    def test_only_rounded_positions_and_dates_leave(self):
        self.ask((28.123456, -16.776543, (time.time() - 40 * 86400) * 1000))
        for url in self.urls:
            q = parse_qs(urlsplit(url).query)
            self.assertEqual((q['latitude'], q['longitude']), (['28.1'], ['-16.8']))
            self.assertNotIn('ana', url)
            self.assertLessEqual(set(q), {'latitude', 'longitude', 'hourly', 'timeformat', 'timezone', 'start_date', 'end_date', 'wind_speed_unit', 'cell_selection'})

    def test_past_recent_and_future_use_their_own_source(self):
        now = time.time()
        for ts, base in ((now + 3 * 86400, weather.FORECAST), (now - 2 * 86400, weather.FORECAST), (now - 60 * 86400, weather.RECENT), (1500000000, weather.ARCHIVE)):
            self.urls.clear()
            self.assertEqual(self.ask((28, -16, ts * 1000))[0], 200)
            self.assertTrue(any(u.startswith(base + '?') for u in self.urls), base)

    def test_beyond_the_forecast_is_said_not_guessed(self):
        now = time.time()
        status, data = self.ask((28, -16, (now + 86400) * 1000), (20, -30, (now + 60 * 86400) * 1000))
        self.assertEqual((status, [r['late'] for r in data['rows']], 'wind' in data['rows'][1]), (200, [False, True], False))
        self.urls.clear()
        self.assertEqual(self.ask((20, -30, (now + 60 * 86400) * 1000))[0], 200)
        self.assertEqual(self.urls, [])

    def test_without_waves_the_wind_still_comes(self):
        self.fail = lambda url: url.startswith(weather.MARINE)
        status, data = self.ask((28, -16, time.time() * 1000))
        self.assertEqual((status, 'wave' in data['rows'][0]), (200, False))
        self.fail = lambda url: True
        weather.seen.clear()
        status, data = self.ask((28, -16, time.time() * 1000))
        self.assertEqual((status, 'busy' in data['error']), (502, True))

    def test_the_same_question_is_asked_once(self):
        p = (28, -16, (time.time() + 86400) * 1000)
        self.ask(p)
        n = len(self.urls)
        self.ask(p)
        self.assertEqual(len(self.urls), n)

    def test_the_last_half_hour_of_a_day_has_weather(self):
        day = int(time.time()) // 86400 * 86400
        for base in (day - 30 * 86400, day - 2 * 86400, day + 86400):
            for minutes in (1400, 1415, 1439):
                weather.seen.clear()
                self.assertIsNotNone(self.ask((28, -16, (base + minutes * 60) * 1000))[1]['rows'][0].get('wind'), minutes)

    def test_only_the_hours_asked_for_are_kept(self):
        now = time.time()
        self.ask(*[(28 + i / 5, -16, (now - (60 - i / 2) * 86400) * 1000) for i in range(48)])
        self.assertLess(len(repr(weather.seen)), 40000)
        for i in range(250):
            self.ask((28, -16, (now - (50 + i) * 86400) * 1000))
        self.assertLessEqual(len(weather.seen), 200)

    def test_an_answer_cut_short_is_a_plain_refusal(self):
        import socket
        import threading
        s = socket.create_server(('127.0.0.1', 0))

        def cut():
            c, _ = s.accept()
            c.recv(4000)
            c.sendall(b'HTTP/1.1 200 OK\r\nContent-Length: 500\r\n\r\n{"hour')
            c.close()
        threading.Thread(target=cut, daemon=True).start()
        with self.assertRaises(weather.Failed):
            self.real(f'http://127.0.0.1:{s.getsockname()[1]}/')
        s.close()

    def test_strange_answers_and_questions(self):
        for strange in ([], {}, {'hourly': 5}, {'hourly': {'time': [1]}, 'hourly_units': {}}, None):
            weather.seen.clear()
            weather.request = lambda url, wait=9: strange
            self.assertEqual(self.ask((28, -16, time.time() * 1000))[0], 502, strange)
        good = {'lat': 1, 'lon': 1, 'ts': 1e12}
        for bad in ([], 'x', [{}], [{**good, 'lat': 91}], [{**good, 'lat': True}], [{**good, 'ts': 1e18}], [{**good, 'ts': '1'}], [good] * 49, [{**good, 'x': 1}], [5]):
            with self.assertRaises((ValueError, KeyError), msg=repr(bad)):
                weather.handle(App, ME, {'account': ME['email'], 'points': bad})
        self.assertEqual(weather.handle(App, ME, {'account': 'bob@example.invalid', 'points': []})[0], 403)
        self.assertEqual(json.dumps(self.ask((28, -16, 1e12), (28, -16, 1.5e12))[1]).count('too long'), 1)


if __name__ == '__main__':
    unittest.main()
