import os, sqlite3, secrets, hashlib, hmac, time, json, math, sys, re, threading, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from http.cookies import SimpleCookie
from contextlib import contextmanager
import adventures, photos, passport, journal, ai, weather, geocode
ROOT=Path(__file__).parent
DB=os.getenv('DECKFIN_DB','/data/deckfin.sqlite3')
ORIGIN=os.getenv('DECKFIN_ORIGIN','https://adrianpop.tech')
SECURE=ORIGIN.startswith('https:')
BASE='/deckfin/cloud/'
SETTLED=12*3600 # Seconds after its last point before a track counts as finished.
# Pictures, each kind behind its own name and its own check of who may see it.
IMAGES={'photo':photos.image,'log-photo':journal.image,'trip-photo':journal.photo_image}
UPLOADS={'photo-upload':photos.upload,'page-upload':journal.upload,'trip-photo-upload':journal.add_photo}
def token(): return secrets.token_urlsafe(32)
def digest(s): return hashlib.sha256(s.encode()).hexdigest()
def pw(p,salt): return hashlib.scrypt(p.encode(),salt=bytes.fromhex(salt),n=16384,r=8,p=1).hex()
@contextmanager
def db():
 c=sqlite3.connect(DB,timeout=10); c.row_factory=sqlite3.Row
 try:
  with c: yield c
 finally: c.close()
def init():
 with db() as c:
  c.executescript("""PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,salt TEXT,pw TEXT,role TEXT,active INTEGER DEFAULT 1);
  CREATE TABLE IF NOT EXISTS invites(hash TEXT PRIMARY KEY,role TEXT,expires INTEGER,used INTEGER DEFAULT 0);
  CREATE TABLE IF NOT EXISTS invite_crew(hash TEXT PRIMARY KEY REFERENCES invites(hash),owner INTEGER NOT NULL REFERENCES users(id),crew_ref TEXT NOT NULL UNIQUE,name TEXT NOT NULL,redeemed_uid INTEGER REFERENCES users(id));
  CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
  CREATE TABLE IF NOT EXISTS devices(id INTEGER PRIMARY KEY,uid INTEGER,name TEXT,hash TEXT UNIQUE,active INTEGER DEFAULT 1);
  CREATE TABLE IF NOT EXISTS points(uid INTEGER,trip TEXT,ts INTEGER,lat REAL,lon REAL,sog REAL,cog REAL,hs REAL,roll REAL,source TEXT,PRIMARY KEY(uid,trip,source,ts));
  CREATE TABLE IF NOT EXISTS shares(owner INTEGER NOT NULL REFERENCES users(id),member INTEGER NOT NULL REFERENCES users(id),enabled INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(owner,member));
  CREATE TABLE IF NOT EXISTS logbook(uid INTEGER NOT NULL,key TEXT NOT NULL,row TEXT NOT NULL,version INTEGER NOT NULL,PRIMARY KEY(uid,key));
  CREATE TABLE IF NOT EXISTS plans(uid INTEGER NOT NULL,id TEXT NOT NULL,row TEXT NOT NULL,version INTEGER NOT NULL,PRIMARY KEY(uid,id));
  """)
  adventures.init(c);photos.init(c);passport.init(c);journal.init(c);adventures.school.init(c)
  journal.tidy(sys.modules[__name__],c)
  admins=c.execute("SELECT id FROM users WHERE role='admin' AND active=1").fetchall()
  if len(admins)==1:
   for row in c.execute("SELECT hash FROM invites WHERE role='member' AND used=0 AND expires>?",(int(time.time()),)).fetchall():
    c.execute('INSERT OR IGNORE INTO invite_crew(hash,owner,crew_ref,name) VALUES(?,?,?,?)',(row['hash'],admins[0]['id'],str(uuid.uuid4()),''))
def invite(c,role='member'):
 t=token(); c.execute('INSERT INTO invites(hash,role,expires) VALUES (?,?,?)',(digest(t),role,int(time.time())+86400)); return ORIGIN+BASE+'#invite='+t
def bootstrap():
 with db() as c:
  c.execute('BEGIN IMMEDIATE')
  if c.execute("SELECT 1 FROM users WHERE role='admin'").fetchone(): print('Admin already exists.'); return
  c.execute("UPDATE invites SET used=1 WHERE role='admin'"); print(invite(c,'admin'))
def valid_point(p):
 if not isinstance(p,dict): raise ValueError('Invalid point')
 def number(k,lo,hi,required=False):
  v=p.get(k)
  if v is None and not required:return None
  if isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v) or not lo<=v<=hi:raise ValueError('Invalid '+k)
  return v
 return (int(number('ts',946684800000,4102444800000,True)),number('lat',-85,85,True),number('lon',-180,180,True),number('sog',0,100),number('cog',0,360),number('hs',0,40),number('roll',-180,180))
rates={}; lock=threading.Lock()
# scrypt needs 16 MB for each password. Never let sign-ins fill the container.
HASHING=threading.BoundedSemaphore(4)
SMALL_BODY=4096
def hashed(p,salt):
 if not HASHING.acquire(timeout=10):raise sqlite3.OperationalError('Busy')
 try:return pw(p,salt)
 finally:HASHING.release()
def used(key,seconds):
 with lock:return len([t for t in rates.get(key,[]) if t>time.monotonic()-seconds])
def rate(key,n,seconds):
 now=time.monotonic()
 with lock:
  if len(rates)>10000:
   # Drop only what no longer counts. A flood must not reset another limit.
   for k in [k for k,v in rates.items() if not v or v[-1]<=now-900]:del rates[k]
   if len(rates)>50000:
    for k in [k for k in rates if not k.startswith('fail:')]:del rates[k]
  q=[t for t in rates.get(key,[]) if t>now-seconds]
  if len(q)>=n:return False
  rates[key]=q+[now];return True
class H(BaseHTTPRequestHandler):
 def log_message(self,*a): pass
 def setup(self):super().setup();self.connection.settimeout(20)
 def send(self,status,data=b'',kind='application/json',headers=(),cache='no-store'):
  if not isinstance(data,bytes):data=json.dumps(data,allow_nan=False).encode()
  self.send_response(status)
  if status!=304:self.send_header('Content-Type',kind);self.send_header('Content-Length',str(len(data)))
  self.send_header('Cache-Control',cache);self.send_header('X-Content-Type-Options','nosniff');self.send_header('X-Frame-Options','DENY');self.send_header('Referrer-Policy','no-referrer')
  self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://tile.openstreetmap.org https://t1.openseamap.org https://tiles.emodnet-bathymetry.eu https://ows.emodnet-bathymetry.eu; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
  for k,v in headers:self.send_header(k,v)
  self.end_headers();self.wfile.write(data)
 def err(self,n,msg):
  # A browser that still holds a session the service no longer knows (signed out elsewhere, password changed, expired)
  # is told to empty what it kept, so its copies of tracks do not outlive the session.
  self.send(n,{'error':msg},headers=[('Clear-Site-Data','"cache"')] if n==401 and self.cookie() else ())
 def refuse(self,n,msg):
  # Discard the body in small pieces, so the visitor still gets the answer.
  try:left=min(max(int(self.headers.get('Content-Length',0)),0),2_000_000)
  except ValueError:left=0
  while left:
   part=self.rfile.read(min(left,65536))
   if not part:break
   left-=len(part)
  self.close_connection=True;self.err(n,msg)
 def cookie(self):
  try:
   c=SimpleCookie(self.headers.get('Cookie',''));return c['df_session'].value
  except (KeyError,ValueError):return ''
 def user(self,c):
  return c.execute('SELECT u.* FROM users u JOIN sessions s ON s.uid=u.id WHERE s.hash=? AND s.expires>? AND u.active=1',(digest(self.cookie()),int(time.time()))).fetchone()
 def session(self,c,uid):
  t=token();c.execute('DELETE FROM sessions WHERE expires<?',(int(time.time()),));c.execute('INSERT INTO sessions VALUES (?,?,?)',(digest(t),uid,int(time.time())+86400*7));return ('Set-Cookie','df_session='+t+'; Path=/deckfin/; HttpOnly; SameSite=Strict; Max-Age=604800'+('; Secure' if SECURE else ''))
 def read_owner(self,c,u,allowed=('owner',)):
  q=parse_qs(urlsplit(self.path).query,keep_blank_values=True)
  if set(q)-set(allowed) or any(len(v)!=1 for v in q.values()):self.err(400,'Invalid query');return None
  raw=q.get('owner',[str(u['id'])])[0]
  if not re.fullmatch(r"[1-9][0-9]{0,17}",raw):self.err(400,'Invalid owner');return None
  owner=int(raw)
  if owner!=u['id'] and not c.execute('SELECT 1 FROM shares s JOIN users o ON o.id=s.owner WHERE s.owner=? AND s.member=? AND s.enabled=1 AND o.active=1',(owner,u['id'])).fetchone():
   self.err(403,'Account is not shared');return None
  return owner
 def file(self,name):
  f=ROOT/name; typ={'html':'text/html; charset=utf-8','js':'application/javascript','css':'text/css'}[name.rsplit('.',1)[-1]];self.send(200,f.read_bytes(),typ)
 def do_GET(self):
  # Reading a trip may first write down a changed crew list.
  try:self.read()
  except sqlite3.OperationalError:self.err(503,'Busy. Try again in a moment.')
 def read(self):
  path=urlsplit(self.path).path
  with db() as c:
   u=self.user(c)
   if path==BASE:self.file('cloud.html');return
   if path==BASE+'cloud.js':self.file('cloud.js');return
   if path==BASE+'cloud.css':self.file('cloud.css');return
   if path in ['/deckfin/voyage.html','/deckfin/voyage.js','/deckfin/simulator.html','/deckfin/ais.js']:
    if not u:self.send(303,b'',headers=[('Location',BASE)]);return
    self.file(path.split('/')[-1]);return
   if not u:self.err(401,'Sign in required');return
   if path==BASE+'api/me':self.send(200,{'email':u['email'],'role':u['role'],'sharedBy':[dict(x) for x in c.execute('SELECT u.id,u.email FROM shares s JOIN users u ON u.id=s.owner WHERE s.enabled=1 AND s.member=? AND s.owner<>? AND u.active=1 ORDER BY u.email',(u['id'],u['id']))],'adventures':adventures.joined(c,u)});return
   name=path[len(BASE+'api/'):] if path.startswith(BASE+'api/') else ''
   if name in adventures.READS:
    try:self.send(200,adventures.get(c,u,name,parse_qs(urlsplit(self.path).query,keep_blank_values=True)))
    except adventures.Refused as e:self.err(e.status,str(e))
    return
   if name in IMAGES:
    try:f,tag=IMAGES[name](sys.modules[__name__],c,u,parse_qs(urlsplit(self.path).query,keep_blank_values=True))
    except adventures.Refused as e:self.err(e.status,str(e));return
    # Browsers may keep the image but must ask again, so access is checked on every view.
    if self.headers.get('If-None-Match')==tag:self.send(304,headers=[('ETag',tag)],cache='private, no-cache');return
    self.send(200,f.read_bytes(),'image/jpeg',[('ETag',tag)],'private, no-cache');return
   if path==BASE+'api/trips':
    owner=self.read_owner(c,u)
    if owner is None:return
    self.send(200,[dict(x) for x in c.execute('SELECT trip,source,count(*) AS count,max(ts) AS latest FROM points WHERE uid=? GROUP BY trip,source ORDER BY latest DESC',(owner,))]);return
   if path==BASE+'api/track':
    q=parse_qs(urlsplit(self.path).query,keep_blank_values=True)
    owner=self.read_owner(c,u,('owner','trip','source','v'))
    if owner is None:return
    trip=q.get('trip',[''])[0];source=q.get('source',[''])[0];v=q.get('v',[None])[0]
    if v is not None and not re.fullmatch(r'[0-9]{1,9}-[0-9]{1,16}',v):self.err(400,'Invalid query');return
    rows=c.execute('SELECT ts,lat,lon,sog,cog,hs,roll FROM points WHERE uid=? AND trip=? AND source=? ORDER BY ts DESC LIMIT 20000',(owner,trip,source)).fetchall()
    # Points are only ever added, so the count and the last time name one state of a track: the same two numbers the trip list gives.
    # The browser may keep a person's own track under that name and not ask again; the list of trips is still asked at every start,
    # with the session checked. A track that changed has a new name. Shared tracks are never kept: that access is checked on every view.
    keep=False
    if v is not None and rows and owner==u['id']:
     n,latest=c.execute('SELECT count(*),max(ts) FROM points WHERE uid=? AND trip=? AND source=?',(owner,trip,source)).fetchone()
     # Not while it may still be growing: a boat under way would leave a full copy in the browser at every refresh.
     keep=v=='%d-%d'%(n,latest) and latest<(time.time()-SETTLED)*1000
    # Seven days is the life of a session, and the copy is tied to its cookie: it is of no use after that.
    self.send(200,[dict(x) for x in reversed(rows)],headers=[('Vary','Cookie')] if keep else (),cache='private, max-age=604800, immutable' if keep else 'no-store');return
   if path==BASE+'api/logbook':
    owner=self.read_owner(c,u)
    if owner is None:return
    entries=[dict(key=x['key'],row=json.loads(x['row']),version=x['version']) for x in c.execute('SELECT key,row,version FROM logbook WHERE uid=? ORDER BY key',(owner,))]
    plans=[] if owner!=u['id'] else [dict(id=x['id'],row=json.loads(x['row']),version=x['version']) for x in c.execute('SELECT id,row,version FROM plans WHERE uid=? ORDER BY id',(owner,))]
    if owner!=u['id']:
     for entry in entries:
      for person in entry['row'].get('crew',[]):
       if isinstance(person,dict):person.pop('crewRef',None)
    self.send(200,{'entries':entries,'plans':plans});return
   if path==BASE+'api/admin' and u['role']=='admin':
    invites=[]
    now=int(time.time())
    for x in c.execute("SELECT i.hash,i.role,i.expires,i.used,m.crew_ref AS crewRef,m.name,m.redeemed_uid AS memberId,u.active FROM invites i JOIN invite_crew m ON m.hash=i.hash AND m.owner=? LEFT JOIN users u ON u.id=m.redeemed_uid WHERE i.role='member' ORDER BY i.expires DESC",(u['id'],)):
     status='accepted' if x['memberId'] is not None and x['active'] else ('disabled' if x['memberId'] is not None else ('revoked' if x['used'] else ('expired' if x['expires']<=now else 'pending')))
     invites.append({'id':x['hash'][:16],'role':x['role'],'expires':x['expires'],'used':x['used'],'crewRef':x['crewRef'],'name':x['name'],'status':status,'memberId':x['memberId']})
    self.send(200,{'users':[dict(x) for x in c.execute('SELECT u.id,u.email,u.role,u.active,coalesce(s.enabled,0) AS shared FROM users u LEFT JOIN shares s ON s.member=u.id AND s.owner=?',(u['id'],))],'invites':invites});return
   if path==BASE+'api/devices':
    owner=self.read_owner(c,u)
    if owner is None:return
    columns='name,active' if owner!=u['id'] else 'id,name,active'
    self.send(200,[dict(x) for x in c.execute(f'SELECT {columns} FROM devices WHERE uid=?',(owner,))]);return
   self.err(404,'Not found')
 def do_POST(self):
  try:self.post()
  except (ValueError,TypeError,KeyError,AttributeError,RecursionError,json.JSONDecodeError):self.err(400,'Invalid input')
  except sqlite3.IntegrityError:self.err(409,'Already exists')
  except sqlite3.OperationalError:self.err(503,'Busy. Try again in a moment.')
 def post(self):
  path=urlsplit(self.path).path
  if not path.startswith(BASE+'api/'):self.err(404,'Not found');return
  action=path[len(BASE+'api/'):]
  if action!='ingest' and (self.headers.get('Origin')!=ORIGIN or self.headers.get('X-Deckfin')!='1'):self.err(403,'Invalid origin');return
  if action in UPLOADS and self.headers.get_content_type()=='application/x-deckfin-photo':
   size=int(self.headers.get('Content-Length',0))
   if not 0<size<=photos.MAX_BODY:self.err(413,'Invalid request size');return
   with db() as c:
    u=self.user(c)
    if not u:self.err(401,'Sign in required');return
   body=self.rfile.read(size)
   with db() as c:
    u=self.user(c)
    if not u:self.err(401,'Sign in required');return
    try:self.send(200,UPLOADS[action](sys.modules[__name__],c,u,body))
    except adventures.Refused as e:self.err(e.status,str(e))
   return
  if self.headers.get_content_type()!='application/json':self.err(415,'JSON required');return
  size=int(self.headers.get('Content-Length',0))
  # Nobody unknown gets to fill memory. Look at the size and the session first.
  if not 0<size<=(SMALL_BODY if action in ('login','register','logout','invitation') else 2_000_000):self.refuse(413,'Invalid request size');return
  if action=='ingest':
   if not self.headers.get('Authorization','').startswith('Bearer '):self.refuse(401,'Device token required');return
  elif action not in ('login','register','logout','invitation'):
   with db() as c:known=self.user(c)
   if not known:self.refuse(401,'Sign in required');return
  data=json.loads(self.rfile.read(size))
  if not isinstance(data,dict):raise ValueError()
  if 'owner' in data or (action in ('share','logbook') and urlsplit(self.path).query):self.err(403,'Owner cannot be selected for writes');return
  if action in ('ai-models','ai-start','ai-result','weather','place-name'):
   # A provider can take minutes. No database stays open meanwhile.
   with db() as c:
    u=self.user(c);u=dict(u) if u else None
   if not u:self.err(401,'Sign in required');return
   if action=='weather':self.send(*weather.handle(sys.modules[__name__],u,data));return
   if action=='place-name':self.send(*geocode.handle(sys.modules[__name__],u,data));return
   self.send(*ai.handle(sys.modules[__name__],u,action,data));return
  if action=='invitation':
   # The page behind an invitation link, before there is an account. The token is as long as a password hash, so this cannot be guessed.
   if not rate('invitation:'+(self.headers.get('X-Real-IP') or '')[:64],60 if not self.headers.get('X-Real-IP') else 30,300):self.err(429,'Too many attempts. Try again in a few minutes.');return
   with db() as c:
    try:self.send(200,adventures.invitation(c,data.get('invite')))
    except adventures.Refused as e:
     # Not a trip: it may be a link to a sailing school.
     try:self.send(200,adventures.school.invitation(c,data.get('invite')))
     except adventures.Refused:self.err(e.status,str(e))
   return
  with db() as c:
   u=self.user(c)
   if action in ('login','register'):
    email=data.get('email','').strip().lower();password=data.get('password','')
    # Behind the proxy every visitor has one address. Count failures for one
    # account, and for one visitor when the proxy names them.
    who='fail:account:'+digest(email)[:32];visitor=(self.headers.get('X-Real-IP') or '')[:64]
    where='fail:visitor:'+visitor if visitor else None
    if used(who,900)>=10 or (where and used(where,300)>=30):self.err(429,'Too many attempts. Try again in 15 minutes.');return
    def failed():
     rate(who,10,900)
     if where:rate(where,30,300)
    if not re.fullmatch(r'[^\s@]{1,100}@[^\s@]{1,140}',email) or not isinstance(password,str) or not 12<=len(password)<=256:raise ValueError()
    if action=='register':
     c.execute('BEGIN IMMEDIATE') if not c.in_transaction else None
     key=digest(data.get('invite',''))
     inv=c.execute('SELECT * FROM invites WHERE hash=? AND used=0 AND expires>?',(key,int(time.time()))).fetchone()
     # A link from a sailing school is its own record: read here, so one link makes one account.
     school_link=None if inv else adventures.school.opening(c,key)
     if not inv and not school_link:
      if where:rate(where,30,300)
      self.err(403,'Expired or invalid invite');return
     salt=secrets.token_hex(16);cur=c.execute('INSERT INTO users(email,salt,pw,role) VALUES (?,?,?,?)',(email,salt,hashed(password,salt),inv['role'] if inv else 'member'));uid=cur.lastrowid
     if inv:c.execute('UPDATE invites SET used=1 WHERE hash=?',(inv['hash'],));adventures.redeem(c,inv['hash'],uid)
     else:adventures.school.enrol(c,key,uid)
    else:
     row=c.execute('SELECT * FROM users WHERE email=? AND active=1',(email,)).fetchone()
     if not row or not hmac.compare_digest(row['pw'],hashed(password,row['salt'])):
      if not row:hashed(password,'0'*32)
      failed()
      self.err(401,'Invalid credentials');return
     uid=row['id']
    hdr=self.session(c,uid);c.commit();self.send(200,{'ok':True},headers=[hdr]);return
   if action=='ingest':
    key=self.headers.get('Authorization','')
    dev=c.execute('SELECT d.* FROM devices d JOIN users u ON u.id=d.uid WHERE d.hash=? AND d.active=1 AND u.active=1',(digest(key.removeprefix('Bearer ')),)).fetchone() if key.startswith('Bearer ') else None
    if not dev:self.err(401,'Device token required');return
    if not rate('device:'+str(dev['id']),120,60):self.err(429,'Rate limited');return
    uid=dev['uid'];source='device:'+str(dev['id'])
   elif not u and action!='logout':self.err(401,'Sign in required');return
   elif action in adventures.WRITES:
    try:self.send(200,adventures.post(sys.modules[__name__],c,u,action,data))
    except adventures.Refused as e:self.err(e.status,str(e))
    return
   elif action in ('upload','demo'):uid=u['id'];source='simulation'
   elif action=='share':
    if u['role']!='admin':self.err(403,'Admin only');return
    if data.get('account')!=u['email']:self.err(403,'Account mismatch');return
    ident=data.get('id');enabled=data.get('enabled')
    if isinstance(ident,bool) or not isinstance(ident,int) or not 0<ident<10**18 or not isinstance(enabled,bool):raise ValueError()
    c.execute('BEGIN IMMEDIATE')
    target=c.execute("SELECT id FROM users WHERE id=? AND role='member' AND active=1",(ident,)).fetchone()
    if not target:self.err(404,'Active member not found');return
    c.execute('INSERT INTO shares(owner,member,enabled) VALUES(?,?,?) ON CONFLICT(owner,member) DO UPDATE SET enabled=excluded.enabled',(u['id'],ident,int(enabled)));c.commit();self.send(200,{'ok':True});return
   elif action=='logbook':
    if data.get('account')!=u['email']:self.err(403,'Account mismatch');return
    entries=data.get('entries',[])
    plan=data.get('plan')
    if not isinstance(entries,list) or len(entries)>10000:raise ValueError()
    plan_action=None
    if plan is not None:
     if not isinstance(plan,dict):raise ValueError()
     ident=plan.get('id');version=plan.get('version')
     try:parsed=uuid.UUID(ident) if isinstance(ident,str) else None
     except (ValueError,AttributeError):parsed=None
     if not parsed or str(parsed)!=ident or parsed.version!=4 or isinstance(version,bool) or not isinstance(version,int) or version<0:raise ValueError()
     if plan.get('finish') is True and set(plan)=={'id','version','finish'}:
      if not entries:raise ValueError()
      plan_action=('finish',ident,version,None)
     elif set(plan)=={'id','version','row'} and not entries:
      row=plan['row']
      fields={'name','start','end','boat','boatModel','boatLength','registration','crew','from','to'}
      if not isinstance(row,dict) or set(row)-fields or 'name' not in row:raise ValueError()
      name=row['name']
      if not isinstance(name,str) or not name.strip() or len(name.strip())>100:raise ValueError()
      clean_plan={'name':name.strip()}
      for field in ('start','end'):
       value=row.get(field,'')
       if not isinstance(value,str):raise ValueError()
       if value:
        try: __import__('datetime').date.fromisoformat(value)
        except ValueError: raise ValueError()
        if not re.fullmatch(r'\d{4}-\d\d-\d\d',value):raise ValueError()
       clean_plan[field]=value
      if clean_plan['start'] and clean_plan['end'] and clean_plan['start']>clean_plan['end']:raise ValueError()
      for field in ('boat','boatModel','registration','from','to'):
       value=row.get(field,'')
       if not isinstance(value,str) or len(value)>100:raise ValueError()
       clean_plan[field]=value.strip()
      length=row.get('boatLength',0)
      if isinstance(length,bool) or not isinstance(length,(int,float)) or not math.isfinite(length) or not 0<=length<=200:raise ValueError()
      clean_plan['boatLength']=length
      crew=row.get('crew',[])
      if not isinstance(crew,list) or len(crew)>30:raise ValueError()
      clean_crew=[]
      for person in crew:
       if not isinstance(person,dict) or set(person)-{'name','role','crewRef'} or not {'name','role'}<=set(person) or not isinstance(person['name'],str) or not 1<=len(person['name'].strip())<=100 or person['role'] not in ('Skipper','First mate','Watch leader','Crew','Guest'):raise ValueError()
       cp={'name':person['name'].strip(),'role':person['role']}
       if 'crewRef' in person:
        ref=person['crewRef']
        if not adventures.known_ref(c,ref,u['id']):raise ValueError()
        cp['crewRef']=ref
       clean_crew.append(cp)
      clean_plan['crew']=clean_crew
      plan_action=('save',ident,version,clean_plan)
     else:raise ValueError()
    cleaned=[];seen=set()
    for item in entries:
     if not isinstance(item,dict) or set(item)!={'key','row','version'}:raise ValueError()
     key,row,version=item['key'],item['row'],item['version']
     if not isinstance(key,str) or len(key)>500 or key in seen or isinstance(version,bool) or not isinstance(version,int) or version<0:raise ValueError()
     seen.add(key)
     pair=json.loads(key)
     if not isinstance(pair,list) or len(pair)!=2 or not all(isinstance(x,str) and x for x in pair):raise ValueError()
     if key!=json.dumps(pair,ensure_ascii=False,separators=(',',':')):raise ValueError()
     if not c.execute('SELECT 1 FROM points WHERE uid=? AND source=? AND trip=? LIMIT 1',(u['id'],pair[0],pair[1])).fetchone():raise ValueError()
     if not isinstance(row,dict):raise ValueError()
     required={'date','boat','from','to','notes','role','days','miles','planned','tidal','small','overnight','confirmed'}
     optional={'boatModel','boatLength','registration','crew','sailingTrip','crewMood','crewMoment'}
     if set(row)-required-optional or required-set(row):raise ValueError()
     date=row['date']
     if not isinstance(date,str) or not re.fullmatch(r'\d{4}-\d\d-\d\d',date) or not __import__('datetime').date.fromisoformat(date):raise ValueError()
     vals=[row[k] for k in ('days','miles','planned')]
     if any(isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v) or v<0 or v>(366 if k=='days' else 50000) for k,v in zip(('days','miles','planned'),vals)) or not isinstance(vals[0],int):raise ValueError()
     if any(not isinstance(row[k],bool) for k in ('tidal','small','overnight','confirmed')):raise ValueError()
     if row['role'] not in ('Crew','Watch leader','Skipper'):raise ValueError()
     if any(not isinstance(row[k],str) or len(row[k])>(1500 if k=='notes' else 100) for k in ('boat','from','to','notes')):raise ValueError()
     clean={'date':date,**{k:str(row.get(k,'') or '').strip()[:(1500 if k=='notes' else 100)] for k in ('boat','from','to','notes')},'role':row['role'],'days':vals[0],'miles':vals[1],'planned':vals[2],**{k:row[k] for k in ('tidal','small','overnight','confirmed')}}
     model=row.get('boatModel','');registration=row.get('registration','');length=row.get('boatLength',0);crew=row.get('crew',[])
     if not isinstance(model,str) or len(model)>100 or not isinstance(registration,str) or len(registration)>100 or isinstance(length,bool) or not isinstance(length,(int,float)) or not math.isfinite(length) or not 0<=length<=200 or not isinstance(crew,list) or len(crew)>30:raise ValueError()
     clean.update(boatModel=model,boatLength=length,registration=registration)
     clean_crew=[]
     for person in crew:
      if not isinstance(person,dict) or set(person)-{'name','role','crewRef'} or not {'name','role'}<=set(person) or not isinstance(person['name'],str) or not 1<=len(person['name'].strip())<=100 or person['role'] not in ('Skipper','First mate','Watch leader','Crew','Guest'):raise ValueError()
      clean_person={'name':person['name'].strip(),'role':person['role']}
      if 'crewRef' in person:
       ref=person['crewRef']
       if not adventures.known_ref(c,ref,u['id']):raise ValueError()
       clean_person['crewRef']=ref
      clean_crew.append(clean_person)
     clean['crew']=clean_crew
     if 'crewMood' in row:
      if row['crewMood'] not in ('','All smiles','In sync','All hands','Quiet watch','In awe','Worn out'):raise ValueError()
      clean['crewMood']=row['crewMood']
     if 'crewMoment' in row:
      if not isinstance(row['crewMoment'],str) or len(row['crewMoment'])>280:raise ValueError()
      clean['crewMoment']=row['crewMoment'].strip()
     if 'sailingTrip' in row:
      sailing=row['sailingTrip']
      if sailing is not None:
       if not isinstance(sailing,dict) or set(sailing)!={'id','name'} or not isinstance(sailing['id'],str) or not isinstance(sailing['name'],str):raise ValueError()
       try: parsed=uuid.UUID(sailing['id'])
       except (ValueError,AttributeError): raise ValueError()
       name=sailing['name'].strip()
       if str(parsed)!=sailing['id'] or parsed.version!=4 or not 1<=len(name)<=100:raise ValueError()
       sailing={'id':sailing['id'],'name':name}
      clean['sailingTrip']=sailing
     cleaned.append((key,clean,version))
    c.execute('BEGIN IMMEDIATE')
    if plan_action:
     kind,ident,pversion,prow=plan_action
     oldplan=c.execute('SELECT version FROM plans WHERE uid=? AND id=?',(u['id'],ident)).fetchone()
     if kind=='save':
      if (oldplan['version'] if oldplan else 0)!=pversion:
       c.rollback();self.err(409,'Plan changed; reload before saving');return
      if c.execute("SELECT 1 FROM logbook WHERE uid=? AND json_extract(row,'$.sailingTrip.id')=? LIMIT 1",(u['id'],ident)).fetchone():
       c.rollback();self.err(409,'Plan already recorded');return
     else:
      if not oldplan or oldplan['version']!=pversion:
       c.rollback();self.err(409,'Plan changed; reload before saving');return
      if any(not isinstance(row.get('sailingTrip'),dict) or row['sailingTrip'].get('id')!=ident for _,row,_ in cleaned):
       c.rollback();self.err(400,'Finished entries must belong to this plan');return
      for key,_,_ in cleaned:
       previous=c.execute('SELECT row FROM logbook WHERE uid=? AND key=?',(u['id'],key)).fetchone()
       if previous and json.loads(previous['row']).get('sailingTrip') is not None:
        c.rollback();self.err(409,'Grouped logbook entries cannot be replaced');return
      if c.execute("SELECT 1 FROM logbook WHERE uid=? AND json_extract(row,'$.sailingTrip.id')=? LIMIT 1",(u['id'],ident)).fetchone():
       c.rollback();self.err(409,'Sailing trip already exists');return
    for _,row,_ in cleaned:
     trip=row.get('sailingTrip')
     if trip and c.execute('SELECT 1 FROM plans WHERE uid=? AND id=?',(u['id'],trip['id'])).fetchone() and not (plan_action and plan_action[0]=='finish' and plan_action[1]==trip['id']):
      c.rollback();self.err(409,'Sailing trip ID is reserved by a plan');return
    for key,row,version in cleaned:
     old=c.execute('SELECT version FROM logbook WHERE uid=? AND key=?',(u['id'],key)).fetchone()
     if (old['version'] if old else 0)!=version:
      c.rollback();self.err(409,'Logbook changed; reload before saving');return
    affected=set()
    existing={x['key']:json.loads(x['row']) for x in c.execute('SELECT key,row FROM logbook WHERE uid=?',(u['id'],))}
    for key,row,version in cleaned:
     previous=existing.get(key,{})
     if 'sailingTrip' not in row and previous.get('sailingTrip') is not None:
      c.rollback();self.err(409,'Logbook changed; reload before saving');return
     if previous.get('sailingTrip'):affected.add(previous['sailingTrip']['id'])
     if row.get('sailingTrip'):affected.add(row['sailingTrip']['id'])
     for field in ('crewMood','crewMoment'):
      if field not in row and field in previous:row[field]=previous[field]
     existing[key]=row
    left={row['sailingTrip']['id'] for row in existing.values() if row.get('sailingTrip')}
    for ident in affected-left:
     if c.execute('SELECT 1 FROM manual_legs WHERE owner=? AND adventure=?',(u['id'],ident)).fetchone():
      c.rollback();self.err(409,'This trip still has legs without GPS. Remove them before taking it apart.');return
     if c.execute('SELECT 1 FROM trip_expenses WHERE owner=? AND adventure=?',(u['id'],ident)).fetchone():
      c.rollback();self.err(409,'This trip still has shared expenses. Remove them before taking it apart.');return
     # Without its legs nobody could open them again, not even their author.
     kept=[c.execute('SELECT count(*) FROM '+table+' WHERE owner=? AND adventure=?',(u['id'],ident)).fetchone()[0] for table in ('photos','memories')]
     if any(kept):
      told=' and '.join(f"{n:,} {one if n==1 else many}" for n,one,many in ((kept[0],'photo','photos'),(kept[1],'memory','memories')) if n)
      c.rollback();self.err(409,'This trip still has '+told+'. Some may be private to their author. Remove them before taking it apart.');return
    groups={}
    for row in existing.values():
     trip=row.get('sailingTrip')
     if trip and trip['id'] in affected:
      signature=(trip['name'],row.get('boat',''),row.get('boatLength',0),row.get('boatModel',''),row.get('registration',''),row.get('crew',[]))
      prior=groups.setdefault(trip['id'],signature)
      if prior!=signature:
       c.rollback();self.err(409,'Sailing trip changed; reload before saving');return
    for key,row,version in cleaned:
     for person in row['crew']:
      if 'crewRef' in person:
       c.execute("UPDATE invite_crew SET name=? WHERE owner=? AND crew_ref=? AND name=''",(person['name'],u['id'],person['crewRef']))
     c.execute('INSERT INTO logbook(uid,key,row,version) VALUES(?,?,?,?) ON CONFLICT(uid,key) DO UPDATE SET row=excluded.row,version=excluded.version',(u['id'],key,json.dumps(row,allow_nan=False),version+1))
    if plan_action:
     kind,ident,pversion,prow=plan_action
     if kind=='save':
      c.execute('INSERT INTO plans(uid,id,row,version) VALUES(?,?,?,?) ON CONFLICT(uid,id) DO UPDATE SET row=excluded.row,version=excluded.version',(u['id'],ident,json.dumps(prow,allow_nan=False),pversion+1))
     else:c.execute('DELETE FROM plans WHERE uid=? AND id=?',(u['id'],ident))
    c.commit();self.send(200,{'entries':[dict(key=x['key'],row=json.loads(x['row']),version=x['version']) for x in c.execute('SELECT key,row,version FROM logbook WHERE uid=? ORDER BY key',(u['id'],))],'plans':[dict(id=x['id'],row=json.loads(x['row']),version=x['version']) for x in c.execute('SELECT id,row,version FROM plans WHERE uid=? ORDER BY id',(u['id'],))]});return
   elif action in ('password','sign-out-everywhere'):
    # The account's own password is asked again, so an open screen is not enough.
    who='fail:account:'+digest(u['email'])[:32]
    if used(who,900)>=10:self.err(429,'Too many attempts. Try again in 15 minutes.');return
    old=data.get('current');new=data.get('password')
    if not isinstance(old,str) or len(old)>256 or (action=='password' and (not isinstance(new,str) or not 12<=len(new)<=256)):raise ValueError()
    if not hmac.compare_digest(u['pw'],hashed(old,u['salt'])):rate(who,10,900);self.err(403,'That is not your current password.');return
    if action=='password':
     salt=secrets.token_hex(16);c.execute('UPDATE users SET salt=?,pw=? WHERE id=?',(salt,hashed(new,salt),u['id']))
    c.execute('DELETE FROM sessions WHERE uid=?',(u['id'],));hdr=self.session(c,u['id']);c.commit();self.send(200,{'ok':True},headers=[hdr]);return
   elif action=='logout':
    c.execute('DELETE FROM sessions WHERE hash=?',(digest(self.cookie()),));c.commit();self.send(200,{'ok':True},headers=[('Set-Cookie','df_session=; Path=/deckfin/; HttpOnly; SameSite=Strict; Max-Age=0'+('; Secure' if SECURE else '')),('Clear-Site-Data','"cache"')]);return
   elif action=='device':
    name=data.get('name','').strip()[:80]
    if not name:raise ValueError()
    t=token();c.execute('INSERT INTO devices(uid,name,hash) VALUES (?,?,?)',(u['id'],name,digest(t)));c.commit();self.send(200,{'token':t});return
   elif action=='revoke-device':
    c.execute('UPDATE devices SET active=0 WHERE id=? AND uid=?',(int(data['id']),u['id']));c.commit();self.send(200,{'ok':True});return
   elif action in ('invite','revoke-invite','disable-user'):
    if u['role']!='admin':self.err(403,'Admin only');return
    if action=='invite':
     if 'account' in data and data['account']!=u['email']:self.err(403,'Account mismatch');return
     name=data.get('name','')
     if not isinstance(name,str) or len(name.strip())>100 or ('name' in data and not name.strip()):raise ValueError()
     link=invite(c);raw=link.split('#invite=',1)[1];ref=str(uuid.uuid4())
     c.execute('INSERT INTO invite_crew(hash,owner,crew_ref,name) VALUES(?,?,?,?)',(digest(raw),u['id'],ref,name.strip()))
     c.commit();self.send(200,{'link':link,'crewRef':ref});return
    if action=='revoke-invite':
     c.execute('BEGIN IMMEDIATE')
     matches=c.execute("SELECT i.hash FROM invites i JOIN invite_crew m ON i.hash=m.hash WHERE substr(i.hash,1,16)=? AND i.role='member' AND m.owner=? AND i.used=0",(data['id'],u['id'])).fetchall()
     if len(matches)!=1:self.err(404,'Active invitation not found');return
     c.execute('UPDATE invites SET used=1 WHERE hash=?',(matches[0]['hash'],));c.execute('UPDATE adventure_links SET used=1 WHERE hash=?',(matches[0]['hash'],))
    else:
     c.execute("UPDATE users SET active=0 WHERE id=? AND role='member'",(int(data['id']),));c.execute('UPDATE shares SET enabled=0 WHERE member=?',(int(data['id']),));c.execute("DELETE FROM sessions WHERE uid IN(SELECT id FROM users WHERE active=0)")
    c.commit();self.send(200,{'ok':True});return
   else:self.err(404,'Not found');return
   if action=='demo':
    now=int(time.time()*1000);data={'trip':'Canary demo '+str(now),'points':[{'ts':now+i*60000,'lat':28.05-.002*i,'lon':-16.72-.009*i,'sog':6+math.sin(i/8),'cog':250,'hs':1.8+.6*math.sin(i/10),'roll':8*math.sin(i/3)} for i in range(60)]}
   trip=data.get('trip','').strip();points=data.get('points')
   if not 1<=len(trip)<=100 or not isinstance(points,list) or not 1<=len(points)<=5000:raise ValueError()
   rows=[(uid,trip,*valid_point(p),source) for p in points]
   if c.execute('SELECT count(*) FROM points WHERE uid=?',(uid,)).fetchone()[0]+len(rows)>1000000:self.err(413,'Account storage limit reached');return
   # Points are only added, never changed or removed: api/track relies on it to let browsers keep a track by its count and last time.
   # Whatever one day trims, edits or deletes points must give the track a new name there too.
   c.executemany('INSERT OR IGNORE INTO points VALUES (?,?,?,?,?,?,?,?,?,?)',rows);c.commit();self.send(200,{'accepted':len(rows),'trip':trip})
if __name__=='__main__':
 init()
 if len(sys.argv)>1 and sys.argv[1]=='bootstrap':bootstrap()
 else:ThreadingHTTPServer(('0.0.0.0',8080),H).serve_forever()
