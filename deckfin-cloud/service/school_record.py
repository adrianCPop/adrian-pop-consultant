"""Sailing schools: the school's word about a person. Miles confirmed by an instructor, and the competence record.

A confirmation is about one person on one trip; a skill is a line on the one sheet a person has in a school. Both are
kept under the person, with the names as they were that day, so they stay theirs when they leave, when the instructor
leaves and when the school closes. Nothing here writes into a logbook: the person adds it. It is not an RYA
certificate, and the page says so wherever it is shown.

Who may read and do what is decided in school_access.py. A change here writes and
returns nothing: school.py answers every change with the schools of who asked.
"""
import json
import time
import uuid

import adventures
from adventures import Refused, identifier
from school_access import CONFIRMS, corrects, exactly, has_left, kept_card, membership, on_record, person, reach, school_trip, speaks, vouches
from school_places import offered, signup

SAILING = ('Crew', 'Watch leader', 'Skipper')
# What an instructor can say they saw a person do on the water. A line is 1, practised, or 2, done on their own.
SKILLS = (('safety', 'Safety briefing'), ('steering', 'Steering a course'), ('tacking', 'Tacking'), ('gybing', 'Gybing'), ('reefing', 'Reefing'),
          ('mooring', 'Mooring alongside'), ('anchoring', 'Anchoring'), ('mob', 'Man overboard drill'), ('pilotage', 'Pilotage'), ('night', 'Night watch'))
SKILL = dict(SKILLS)


# Reading ---------------------------------------------------------------------
def spoken(x):
    """A confirmation as it is read: the figures, who gave them and when."""
    return {'miles': x['miles'], 'days': x['days'], 'night': x['night'], 'role': x['role'], 'tidal': bool(x['tidal']), 'by': x['by_name'], 'at': x['at']}


def told(c, out, t, signed, own, gone, me, members):
    """Adds to the places of a trip what was confirmed after it left, as far as this person may read it.

    The person reads their own. Staff read who has a confirmation. The figures go to who may confirm for that person,
    and stay readable to who runs the trip when the person has left the school."""
    # Of this school only: the same trip given to another school later has its own records there.
    records = {x['uid']: x for x in c.execute('SELECT * FROM school_miles WHERE school=? AND owner=? AND adventure=?', (me['school'], t['owner'], t['adventure']))}
    if out['mine'] is not None:
        mine = records.get(own['uid'])
        # With its id, and whether a line of the person's own logbook already carries it: the school reads neither.
        out['mine']['confirmed'] = {'id': mine['id'], **spoken(mine), 'logged': any(json.loads(x['row']).get('confirmation') == mine['id'] for x in c.execute('SELECT row FROM experience WHERE uid=?', (own['uid'],)))} if mine else None
    if 'signups' not in out:
        return
    led = {b['id']: b['lead'] for b in out['fleet']}
    sheets = {}
    if gone:
        for x in c.execute('SELECT uid,skill,level,by_uid FROM school_skills WHERE school=?', (me['school'],)):
            if x['skill'] in SKILL:
                sheets.setdefault(x['uid'], {})[x['skill']] = (x['level'], x['by_uid'])
    for line, x in zip(out['signups'], signed):
        word = on_record(me, t['owner'], led.get(x['boat']), x['uid'], gone=gone, placed=x['state'] == 'in', member=x['uid'] in members)
        mine = records.get(x['uid'])
        # The sheet of skills is one per person in a school, read by who sailed with them on this trip or runs it.
        sheet = sheets.get(x['uid'], {}) if word['sheet'] else None
        line.update(can=word['signs'], confirmed=bool(mine), miles=spoken(mine) if mine and word['reads'] else None, skills=None if sheet is None else {k: v[0] for k, v in sheet.items()})
        if sheet is not None:
            # The lines another instructor marked: only they or an admin of the school change those.
            line['fixed'] = [k for k, _ in SKILLS if k in sheet and not corrects(me, sheet[k][1])]


def confirmations(c, u):
    """What schools confirmed for this person, newest trip first. Only the person reads this."""
    return [{'id': x['id'], 'key': x['school'], 'school': x['school_name'], 'trip': json.loads(x['trip']), **spoken(x)}
            for x in c.execute('SELECT * FROM school_miles WHERE uid=? ORDER BY at DESC,id', (u['id'],))]


def skills_of(c, u):
    """What instructors marked for this person, school by school, in the order of the list. Only the person reads this."""
    out = {}
    for x in c.execute('SELECT * FROM school_skills WHERE uid=? ORDER BY at,skill', (u['id'],)):
        if x['skill'] in SKILL:
            part = out.setdefault(x['school'], {'key': x['school'], 'school': '', 'skills': {}})
            part['school'] = x['school_name']  # As the school was called when the last line was marked.
            part['skills'][x['skill']] = {'id': x['skill'], 'name': SKILL[x['skill']], 'level': x['level'], 'by': x['by_name'], 'trip': x['trip'], 'at': x['at']}
    return sorted(({'key': p['key'], 'school': p['school'], 'skills': [p['skills'][k] for k, _ in SKILLS if k in p['skills']]} for p in out.values()), key=lambda p: (p['school'].lower(), p['key']))


# Writing ---------------------------------------------------------------------
def confirming(c, u, data):
    if not isinstance(data['member'], str):
        raise ValueError()
    ident, owner = identifier(data['id']), adventures.whole(data['host'])
    mine = membership(c, u, data['school'])
    me = reach(mine)
    if not speaks(me):
        raise Refused(403, CONFIRMS)
    t = school_trip(c, mine['school'], owner, ident)
    # The trip of an account that is switched off is not shown to the school, so nothing is said about it either.
    if not t['card'] and not c.execute('SELECT 1 FROM users WHERE id=? AND active=1', (owner,)).fetchone():
        raise Refused(404, 'Trip not found')
    them = person(c, mine['school'], data['member'])
    own = signup(c, t, them['uid'])
    found = offered(c, t)
    boat = next((b for b in json.loads(found['boats']) if own and b['id'] == own['boat']), None) if found else None
    lead = boat['lead'] if boat and own['state'] == 'in' else ''
    if not vouches(me, t['owner'], lead):
        raise Refused(403, CONFIRMS)
    return me, mine, t, them, own, boat


def confirm(app, c, u, data):
    """After a trip has left, the miles of someone who had a place on it are confirmed, or corrected."""
    exactly(data, 'school', 'host', 'id', 'member', 'miles', 'days', 'night', 'role', 'tidal')
    miles, night, days = data['miles'], data['night'], data['days']
    for value, most in ((miles, 50000), (night, 8784)):
        if isinstance(value, bool) or not isinstance(value, (int, float)) or value != value or not 0 <= value <= most:
            raise ValueError()
    if isinstance(days, bool) or not isinstance(days, int) or not 0 <= days <= 366 or data['role'] not in SAILING or not isinstance(data['tidal'], bool):
        raise ValueError()
    # A tenth of a mile at least, and no more night than the days around it hold.
    if miles < 0.1 or night > days * 24 + 24:
        raise ValueError()
    me, mine, t, them, own, boat = confirming(c, u, data)
    if not own or own['state'] != 'in':
        raise Refused(409, 'Only someone with a place on this trip gets miles confirmed')
    if them['uid'] == u['id']:
        raise Refused(409, 'Someone else confirms your own miles')
    if not has_left(c, t):
        raise Refused(409, 'Miles are confirmed once the trip has left')
    seen = kept_card(c, t)
    # The boat is the one the person had their place on: in a flotilla that is not the boat of the plan.
    kept = json.dumps({**{k: seen.get(k) or '' for k in ('name', 'start', 'end', 'from', 'to', 'boat')}, **({'boat': boat['name'], 'model': boat['model']} if boat else {'model': ''})})
    name = c.execute('SELECT name FROM schools WHERE id=?', (mine['school'],)).fetchone()['name']
    c.execute('''INSERT INTO school_miles(id,uid,school,school_name,owner,adventure,trip,miles,days,night,role,tidal,by_uid,by_name,at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                 ON CONFLICT(school,owner,adventure,uid) DO UPDATE SET school_name=excluded.school_name,trip=excluded.trip,miles=excluded.miles,days=excluded.days,night=excluded.night,
                 role=excluded.role,tidal=excluded.tidal,by_uid=excluded.by_uid,by_name=excluded.by_name,at=excluded.at''',
              (str(uuid.uuid4()), them['uid'], mine['school'], name, t['owner'], t['adventure'], kept, miles, days, night, data['role'], int(data['tidal']), u['id'], mine['name'], int(time.time())))


def unconfirm(app, c, u, data):
    """A confirmation is taken back by who could give it. What the person wrote in their logbook stays theirs."""
    exactly(data, 'school', 'host', 'id', 'member')
    me, mine, t, them, own, boat = confirming(c, u, data)
    c.execute('DELETE FROM school_miles WHERE school=? AND owner=? AND adventure=? AND uid=?', (mine['school'], t['owner'], t['adventure'], them['uid']))


def mark(app, c, u, data):
    """After a trip has left, who sailed with a person marks what they saw them do: practised, or on their own.

    The sheet is one per person in a school. Only the lines that change get the name of who marks them now."""
    exactly(data, 'school', 'host', 'id', 'member', 'skills')
    sheet = data['skills']
    if not isinstance(sheet, dict) or not sheet or any(k not in SKILL or isinstance(v, bool) or not isinstance(v, int) or v not in (0, 1, 2) for k, v in sheet.items()):
        raise ValueError()
    me, mine, t, them, own, boat = confirming(c, u, data)
    if not own or own['state'] != 'in':
        raise Refused(409, 'Only someone with a place on this trip gets skills marked')
    if them['uid'] == u['id']:
        raise Refused(409, 'Someone else marks your own skills')
    if not has_left(c, t):
        raise Refused(409, 'Skills are marked once the trip has left')
    seen = kept_card(c, t)
    name = c.execute('SELECT name FROM schools WHERE id=?', (mine['school'],)).fetchone()['name']
    old = {x['skill']: x['level'] for x in c.execute('SELECT skill,level FROM school_skills WHERE uid=? AND school=?', (them['uid'], mine['school']))}
    # A line says what one instructor saw, in their name. Another adds what they saw themselves; only an admin of the school corrects it.
    for x in c.execute('SELECT skill,level,by_uid,by_name FROM school_skills WHERE uid=? AND school=?', (them['uid'], mine['school'])).fetchall():
        if x['skill'] in sheet and sheet[x['skill']] != x['level'] and not corrects(me, x['by_uid']):
            raise Refused(409, f"{x['by_name']} marked {SKILL[x['skill']]}. Only they or an admin of the school change it.")
    for skill, level in sheet.items():
        if not level:
            c.execute('DELETE FROM school_skills WHERE uid=? AND school=? AND skill=?', (them['uid'], mine['school'], skill))
        elif old.get(skill) != level:
            c.execute('INSERT OR REPLACE INTO school_skills(uid,school,school_name,skill,level,trip,by_uid,by_name,at) VALUES(?,?,?,?,?,?,?,?,?)',
                      (them['uid'], mine['school'], name, skill, level, seen.get('name') or '', u['id'], mine['name'], int(time.time())))


WRITES = {'school-miles': confirm, 'school-miles-clear': unconfirm, 'school-skills': mark}
