"""Sailing schools: the boats of a trip, its places, who asked for one, and what the school says it received.

Deckfin records payments. It takes no money and moves none.

Who may read and do what is decided in school_access.py. A change here writes and
returns nothing: school.py answers every change with the schools of who asked.
"""
import json
import re
import time
import uuid

import adventures
from adventures import Refused, identifier
from school_access import RUNS, aboard, asks, exactly, has_left, left, membership, person, reach, reads_lists, runs, school_trip, sees_trip, split, staff_in

MOST_BOATS = 12
MOST_BERTHS = 20
MOST_SIGNUPS = 200
MOST_PRICE = 1_000_000
PAID_FIRST = 'A payment is recorded for this person. Clear it first.'


# Reading ---------------------------------------------------------------------
def fleet_of(offer, signed, members):
    """The boats of a trip, each with who leads it and how many places are taken. Only someone who is staff today leads a boat."""
    held = {}
    for x in signed:
        if x['state'] == 'in':
            held[x['boat']] = held.get(x['boat'], 0) + 1
    staff = {p['id']: p['name'] for p in members.values() if staff_in(split(p['roles']))}
    return [{**b, 'lead': b['lead'] if b['lead'] in staff else '', 'leadName': staff.get(b['lead'], ''), 'taken': held.get(b['id'], 0)} for b in json.loads(offer['boats'])]


def shown(offer, signed, own, taking, me, members, owner):
    """The places of a school trip, as far as this person may read them.

    A student reads the price, how many places are left and their own line. Staff read who is aboard.
    Only who runs the trip, an admin or its owner, reads what was paid."""
    boats = fleet_of(offer, signed, members)
    held = {b['id']: b['taken'] for b in boats}
    manages = runs(me, owner)
    out = {'open': taking, 'price': offer['price'], 'deposit': offer['deposit'], 'currency': offer['currency'], 'places': sum(b['berths'] for b in boats),
           'taken': sum(held.values()), 'boats': len(boats), 'manage': manages, 'mine': None}
    if own:
        boat = next((b for b in boats if b['id'] == own['boat']), None) if own['state'] == 'in' else None
        out['mine'] = {'state': own['state'], 'boat': (boat['name'] or 'Boat to be named') if boat else '', 'lead': boat['leadName'] if boat else '',
                       'deposit': bool(own['deposit']), 'rest': bool(own['rest'])}
    if reads_lists(me):
        out['fleet'] = boats
        # So the page can leave the owner out of the people to add, whatever their name.
        out['ownerMember'] = members[owner]['id'] if owner in members else None
        # Someone who left the school stays on the list of a sailed trip by name, with no way to them.
        out['signups'] = [{'member': members[x['uid']]['id'] if x['uid'] in members else None, 'name': x['name'], 'state': x['state'], 'boat': x['boat'] if x['state'] == 'in' else '',
                           **({'deposit': bool(x['deposit']), 'rest': bool(x['rest'])} if manages else {})} for x in signed]
    if manages:
        out['version'] = offer['version']
    return out


# Writing ---------------------------------------------------------------------
def running(c, u, data):
    """Who runs the places of a school trip: an admin of the school, or the instructor who owns the trip."""
    ident, owner = identifier(data['id']), adventures.whole(data['host'])
    mine = membership(c, u, data['school'])
    if not runs(reach(mine), owner):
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
    staff = {p['id'] for p in c.execute('SELECT id,roles FROM school_members WHERE school=?', (mine['school'],)) if staff_in(split(p['roles']))}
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
        if has_left(c, t):
            raise Refused(409, 'This trip has already left. Its sign-ups are closed.')
    c.execute('INSERT INTO school_offers(owner,adventure,school,open,price,deposit,currency,boats,version) VALUES(?,?,?,?,?,?,?,?,1) '
              'ON CONFLICT(owner,adventure) DO UPDATE SET open=excluded.open,price=excluded.price,deposit=excluded.deposit,currency=excluded.currency,boats=excluded.boats,version=school_offers.version+1',
              (t['owner'], t['adventure'], mine['school'], int(data['open']), price, deposit, currency, json.dumps(fleet)))


def ask(app, c, u, data):
    """A student asks for a place on a trip that takes sign-ups, or takes the question back."""
    exactly(data, 'school', 'host', 'id', 'on')
    ident, owner = identifier(data['id']), adventures.whole(data['host'])
    if not isinstance(data['on'], bool):
        raise ValueError()
    mine = membership(c, u, data['school'])
    me = reach(mine)
    t = c.execute('SELECT t.*,x.active FROM school_trips t JOIN users x ON x.id=t.owner WHERE t.owner=? AND t.adventure=? AND t.school=?', (owner, ident, mine['school'])).fetchone()
    if t and not (t['card'] or t['active'] and (adventures.entries(c, owner, ident) or adventures.planned(c, owner, ident))):
        t = None
    own = signup(c, t, u['id']) if t else None
    found = offered(c, t) if t else None
    taking = bool(found and found['open']) and not t['card'] and bool(t['active']) and not left(c, owner, ident)
    # A trip this person cannot see is not there for them.
    if not t or not sees_trip(me, aboard(c, u['id'], owner, ident), bool(own), taking):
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
        return
    if not asks(me):
        raise Refused(403, 'Only a student of the school asks for a place')
    if own:
        return
    if not taking:
        raise Refused(409, 'Sign-ups are closed for this trip')
    room_on_list(c, t)
    # With every place taken, the question is a place on the waiting list, and the person reads it as that.
    places = sum(b['berths'] for b in json.loads(found['boats']))
    taken = c.execute("SELECT COUNT(*) FROM school_signups WHERE owner=? AND adventure=? AND state='in'", (owner, ident)).fetchone()[0]
    c.execute('INSERT INTO school_signups(id,school,owner,adventure,uid,name,state,asked) VALUES(?,?,?,?,?,?,?,?)',
              (str(uuid.uuid4()), mine['school'], owner, ident, u['id'], mine['name'], 'waiting' if taken >= places else 'asked', int(time.time())))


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
        return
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


WRITES = {'school-offer': offer, 'school-ask': ask, 'school-place': place, 'school-paid': paid}
