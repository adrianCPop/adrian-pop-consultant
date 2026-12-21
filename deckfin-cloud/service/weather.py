"""Weather along a track or a planned route, from Open-Meteo's free service for private use.

The browser may only talk to Deckfin, so the service asks. It sends positions rounded to a tenth of a degree
(about 6 NM) and dates, nothing about the person or the boat. These are model estimates for a grid cell, not
measurements: near islands two models can disagree by half the compass.
"""
import json
import math
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

DAY = 86400
AHEAD = 15 * DAY  # The forecast reaches 16 days. The last one is often cut short.
SINCE = 1640995200  # 2022: before this only the coarser archive has data.
FORECAST = 'https://api.open-meteo.com/v1/forecast'
RECENT = 'https://historical-forecast-api.open-meteo.com/v1/forecast'
ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive'
MARINE = 'https://marine-api.open-meteo.com/v1/marine'
AIR = {'wind_speed_10m': 'wind', 'wind_gusts_10m': 'gust', 'wind_direction_10m': 'from', 'temperature_2m': 'temp', 'precipitation': 'rain', 'weather_code': 'code'}
SEA = {'wave_height': 'wave', 'wave_direction': 'waveFrom', 'wave_period': 'wavePeriod'}
UNITS = {'wind_speed_10m': 'kn', 'wind_gusts_10m': 'kn', 'temperature_2m': '°C', 'wave_height': 'm'}

seen = {}
lock = threading.Lock()


class Failed(Exception):
    pass


def request(url, wait=9):
    """One GET: parsed JSON. Tests replace this."""
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'deckfin'}), timeout=wait) as r:
            return json.loads(r.read(8_000_000))
    except urllib.error.HTTPError as e:
        raise Failed('busy' if e.code in (429, 503) else 'refused')
    except (OSError, ValueError):
        raise Failed('silent')


def hours(base, fields, places, first, last, keep):
    """Hourly values for each place: a list of {hour: {name: value}}."""
    day = lambda ts: time.strftime('%Y-%m-%d', time.gmtime(ts))
    query = {'latitude': ','.join(f'{a:.1f}' for a, _ in places), 'longitude': ','.join(f'{b:.1f}' for _, b in places), 'hourly': ','.join(fields),
             'timeformat': 'unixtime', 'timezone': 'GMT', 'start_date': day(first), 'end_date': day(last)}
    if 'wind_speed_10m' in fields:
        query['wind_speed_unit'] = 'kn'
        query['cell_selection'] = 'sea'  # Otherwise a point near an island gets the weather of its mountain.
    url = base + '?' + urllib.parse.urlencode(query, safe=',')
    now = time.monotonic()
    with lock:
        held = seen.get(url)
        if held and held[0] > now:
            return held[1]
    answer = request(url)
    answers = answer if isinstance(answer, list) else [answer]
    if len(answers) != len(places):
        raise Failed('refused')
    result = []
    for x in answers:
        table, units = x['hourly'], x['hourly_units']
        if any(units.get(k) != unit for k, unit in UNITS.items() if k in fields):
            raise Failed('refused')
        good = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)
        result.append({ts: {name: table[k][i] if good(table[k][i]) else None for k, name in fields.items()} for i, ts in enumerate(table['time'])})
    with lock:
        for k in [k for k, v in seen.items() if v[0] <= now]:
            del seen[k]
        while len(seen) >= 60:
            del seen[next(iter(seen))]
        seen[url] = (now + keep, result)
    return result


def along(points, now):
    """Weather for each {lat, lon, ts}. A point later than any forecast is marked, never guessed."""
    rows = [{'ts': p['ts'], 'lat': p['lat'], 'lon': p['lon'], 'late': p['ts'] / 1000 > now + AHEAD} for p in points]
    groups = {}
    for i, p in enumerate(points):
        ts = p['ts'] / 1000
        if not rows[i]['late']:
            groups.setdefault(FORECAST if ts > now - 5 * DAY else RECENT if ts >= SINCE else ARCHIVE, []).append(i)
    jobs = []
    for base, members in groups.items():
        places = sorted({(round(points[i]['lat'], 1) + 0.0, round(points[i]['lon'], 1) + 0.0) for i in members})
        first, last = (f(points[i]['ts'] for i in members) / 1000 for f in (min, max))
        keep = 1800 if base == FORECAST else DAY
        jobs.append((members, places, True, (base, AIR, places, first, last, keep)))
        jobs.append((members, places, False, (MARINE, SEA, places, first, last, keep)))
    with ThreadPoolExecutor(4) as pool:
        answers = [(members, places, needed, pool.submit(hours, *call)) for members, places, needed, call in jobs]
        for members, places, needed, answer in answers:
            try:
                table = answer.result()
            except (Failed, KeyError, TypeError, IndexError, AttributeError) as e:
                if needed:
                    raise Failed('busy' if str(e) == 'busy' else 'silent')
                continue  # Inland and in harbours there may be no waves to report.
            for i in members:
                place = (round(points[i]['lat'], 1) + 0.0, round(points[i]['lon'], 1) + 0.0)
                rows[i].update(table[places.index(place)].get(int(round(points[i]['ts'] / 3600000) * 3600)) or {})
    return rows


def handle(app, u, data):
    if data.get('account') != u['email']:
        return 403, {'error': 'Account mismatch'}
    points = data['points']
    if set(data) != {'account', 'points'} or not isinstance(points, list) or not 1 <= len(points) <= 48:
        raise ValueError()
    now = time.time()
    for p in points:
        if not isinstance(p, dict) or set(p) != {'lat', 'lon', 'ts'}:
            raise ValueError()
        for k, low, high in (('lat', -85, 85), ('lon', -180, 180), ('ts', 0, (now + 3660 * DAY) * 1000)):
            if isinstance(p[k], bool) or not isinstance(p[k], (int, float)) or not low <= p[k] <= high:
                raise ValueError()
    times = [p['ts'] for p in points if p['ts'] / 1000 <= now + AHEAD]
    if times and max(times) - min(times) > 40 * DAY * 1000:
        return 400, {'error': 'This is too long to look up at once.'}
    if not app.rate('weather:' + str(u['id']), 40, 3600):
        return 429, {'error': 'Try the weather again later.'}
    try:
        return 200, {'rows': along(points, now), 'until': int((now + AHEAD) * 1000)}
    except Failed as e:
        return 502, {'error': 'The weather service is busy. Try again in a minute.' if str(e) == 'busy' else 'The weather service did not answer. Try again in a minute.'}
