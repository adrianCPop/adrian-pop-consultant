"""A name for a place from its position, from the name service of OpenStreetMap (Nominatim).

The browser may only talk to Deckfin, so the service asks. It sends one position rounded to a thousandth of a
degree (about 100 m) and nothing about the person or the boat. The answer is a suggestion the person can change:
the marina, harbour or bay at that spot when the map knows one, otherwise the town. Data © OpenStreetMap
contributors, ODbL. The public service asks for at most one request a second and for answers to be kept.
"""
import http.client
import json
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

REVERSE = 'https://nominatim.openstreetmap.org/reverse'
AGENT = 'DeckfinCloud/1.0 (sailing logbook; names of harbours)'  # The service refuses a client that does not say what it is.
APART = 1.1  # Seconds between two requests, for everyone together.
KEEP = 30 * 86400
MOST = 5000
AFLOAT = {('leisure', 'marina'), ('landuse', 'harbour'), ('harbour', 'yes'), ('natural', 'bay')}
TOWNS = ('town', 'city', 'village', 'suburb', 'hamlet', 'quarter', 'neighbourhood')
# An office that runs a place is not the place. Only these shapes: "Provincetown" and "Marina Municipal" are names.
OFFICE = re.compile(r'^(municipality|municipal unit|regional unit|community|district|province|prefecture) of |( municipal unit| regional unit| community| municipality)$', re.I)
LATIN = re.compile(r'[A-Za-z\u00C0-\u024F]')

seen = {}
last = [-1e9]
lock = threading.Lock()
turn = threading.Lock()
clock = time.monotonic
sleep = time.sleep


class Failed(Exception):
    pass


def request(url, wait=6):
    """One GET: parsed JSON. Tests replace this."""
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENT}), timeout=wait) as r:
            return json.loads(r.read(200_000))
    except urllib.error.HTTPError as e:
        raise Failed('busy' if e.code in (429, 503) else 'refused')
    except (OSError, ValueError, RecursionError, http.client.HTTPException):
        raise Failed('silent')


def ask(lat, lon, **more):
    """One request, never sooner than APART after the one before. The caller holds the turn.
    The answer for a spot, or None where the map has nothing. Any other shape is a failure, so it is never kept as "no name"."""
    wait = last[0] + APART - clock()
    if wait > 0:
        sleep(wait)
    last[0] = clock()
    found = request(REVERSE + '?' + urllib.parse.urlencode({'format': 'jsonv2', 'lat': f'{lat:.3f}', 'lon': f'{lon:.3f}', 'addressdetails': 1, 'accept-language': 'en', **more}, safe=','))
    if isinstance(found, dict) and isinstance(found.get('address'), dict):
        return found
    if isinstance(found, dict) and found.get('error'):
        return None
    raise Failed('silent')


def text(value, limit=100):
    return ' '.join(value.split())[:limit] if isinstance(value, str) else ''


def named(found):
    """The name, island and country of one answer. Latin letters first, so the name can be read and typed anywhere."""
    address = found['address']
    kind = (found.get('category'), found.get('type'))
    own = text(found.get('name')) if all(isinstance(k, str) for k in kind) and kind in AFLOAT else ''
    towns = [n for n in (text(address.get(k)) for k in TOWNS) if n and not OFFICE.search(n)]
    names = ([own] if own else []) + towns
    code = address.get('country_code')
    return {'name': next((n for n in names if LATIN.search(n)), names[0] if names else ''),
            'island': text(address.get('island')),
            'country': code.upper() if isinstance(code, str) and re.fullmatch(r'[A-Za-z]{2}', code) else ''}


def kept(spot):
    with lock:
        held = seen.get(spot)
        return held[1] if held and held[0] > clock() else None


def lookup(lat, lon):
    spot = (round(lat, 3), round(lon, 3))
    answer = kept(spot)
    if answer is not None:
        return answer
    # One person at a time talks to the map. Whoever cannot get a turn in time is told to come back.
    if not turn.acquire(timeout=12):
        raise Failed('busy')
    try:
        answer = kept(spot)  # Someone asked for the same spot while this one waited.
        if answer is not None:
            return answer
        # What stands at the spot itself. Then, if the map has nothing there, or only a name in another script, the town around it.
        found = ask(*spot, zoom=18, layer='poi,natural,manmade')
        answer = named(found) if found else {'name': '', 'island': '', 'country': ''}
        if not LATIN.search(answer['name']):
            try:
                found = ask(*spot, zoom=14)
            except Failed:
                if not answer['name']:
                    raise
                return answer  # Half an answer is better than none. It is not kept, so the next time asks again.
            around = named(found) if found else answer
            if LATIN.search(around['name']) or not answer['name']:
                answer = {'name': around['name'], 'island': around['island'] or answer['island'], 'country': around['country'] or answer['country']}
        with lock:
            if len(seen) >= MOST:
                seen.clear()
            seen[spot] = (clock() + KEEP, answer)
        return answer
    finally:
        turn.release()


def handle(app, u, data):
    if data.get('account') != u['email']:
        return 403, {'error': 'Account mismatch'}
    if set(data) != {'account', 'lat', 'lon'}:
        raise ValueError()
    for k, limit in (('lat', 85), ('lon', 180)):
        if isinstance(data[k], bool) or not isinstance(data[k], (int, float)) or not -limit <= data[k] <= limit:
            raise ValueError()
    if not app.rate('place-name:' + str(u['id']), 300, 3600):
        return 429, {'error': 'Try the names again later.'}
    try:
        return 200, lookup(data['lat'], data['lon'])
    except Failed as e:
        return 502, {'error': 'The map service is busy. Try again in a minute.' if str(e) == 'busy' else 'The map service did not answer. Try again in a minute.'}
