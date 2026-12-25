"""Synthetic server for UI tests and local previews. Never touches real data.

Usage: python3 -B deckfin-cloud/seed_test_server.py [port] [ui directory] [--demo]
Accounts: adrian@example.invalid (admin), bob@example.invalid. Password: synthetic password
"""
import time
import json, math, os, sys, tempfile
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
here=Path(__file__).resolve().parent
args=[a for a in sys.argv[1:] if not a.startswith('--')]
port=int(args[0]) if args else 0
ui=Path(args[1]) if len(args)>1 else here/'ui'
work=tempfile.TemporaryDirectory()
os.environ['DECKFIN_DB']=str(Path(work.name)/'deckfin.sqlite3')
sys.path.insert(0,str(here/'service'))
import server
def provider(url,headers,body=None,wait=30):
 # Stands in for both AI providers. No request leaves this computer.
 key=headers.get('x-api-key') or headers.get('Authorization','')
 if 'wrong' in key:return 401,{}
 if url.split('?')[0].endswith('/models'):
  return 200,{'data':[{'id':'claude-opus-5-5','display_name':'Claude Opus 5.5'},{'id':'claude-haiku-5-5','display_name':'Claude Haiku 5.5'}] if 'anthropic' in url else [{'id':'gpt-6.3-astra','created':3},{'id':'gpt-6-luna','created':2},{'id':'gpt-image-2.6-flare','created':1}]}
 time.sleep(.6)
 said='What stands out:\nDemo answer, written without any model.\n- The figures arrived\n- <b>No key was used</b>\nNext time:\nAdd a real key in Account.'
 if 'anthropic' in url:return 200,{'content':[{'type':'text','text':said}],'stop_reason':'end_turn','model':body['model'],'usage':{'input_tokens':812,'output_tokens':64}}
 return 200,{'status':'completed','model':body['model'],'output':[{'type':'message','content':[{'type':'output_text','text':said}]}],'usage':{'input_tokens':812,'output_tokens':64}}
server.ai.request=provider
def forecast(url,wait=9):
 # Stands in for Open-Meteo: trade wind that veers a little, waves that build.
 from urllib.parse import parse_qs
 import calendar
 q=parse_qs(urlsplit(url).query);day=lambda k:calendar.timegm(time.strptime(q[k][0],'%Y-%m-%d'));times=list(range(day('start_date'),day('end_date')+86400,3600));names=q['hourly'][0].split(',')
 value={'wind_speed_10m':lambda i:13+4*math.sin(i/6),'wind_gusts_10m':lambda i:19+5*math.sin(i/6),'wind_direction_10m':lambda i:(5+i%24)%360,'temperature_2m':lambda i:21,'precipitation':lambda i:0,'weather_code':lambda i:2,'wave_height':lambda i:1.2+i%24/20,'wave_direction':lambda i:20,'wave_period':lambda i:8}
 out=[{'hourly_units':server.weather.UNITS,'hourly':{'time':times,**{k:[value[k](i) for i in range(len(times))] for k in names}}} for _ in q['latitude'][0].split(',')]
 return out if len(out)>1 else out[0]
server.weather.request=forecast
def named(url):
 # Stands in for the OpenStreetMap name service: a marina in the east, a village with a local name elsewhere, open sea in the far south.
 from urllib.parse import parse_qs
 q=parse_qs(urlsplit(url).query);lat,lon=float(q['lat'][0]),float(q['lon'][0])
 if lat<20:return {'error':'Unable to geocode'}
 if 'layer' in q and lon>20:return {'category':'leisure','type':'marina','name':'Marina %.1f'%lat,'address':{'town':'Harbour town','island':'Test Island','country_code':'gr'}}
 if 'layer' in q:return {'category':'amenity','type':'restaurant','name':'Quay bar','address':{'village':'Village %.1f'%lat,'municipality':'Municipality of Somewhere','country_code':'es'}}
 return {'error':'Unable to geocode'}
server.geocode.request=named
server.geocode.sleep=lambda s:None
PASSWORD='synthetic password'
ADVENTURE='123e4567-e89b-42d3-a456-426614174000'
LEGS=[('GPX 2026-12-05 09:00 UTC Morning Sail 0123456789abcdef',1796461200000,28.02,-16.70),('GPX 2026-12-06 09:00 UTC La Gomera crossing 1123456789abcdef',1796547600000,28.05,-16.95),('GPX 2026-11-01 09:00 UTC Private outing 2123456789abcdef',1793523600000,44.1,28.7)]
class Preview(server.H):
 def do_GET(self):
  # The release serves these from nginx. Serve the working copy here.
  name=urlsplit(self.path).path.removeprefix(server.BASE) or 'cloud.html'
  f=ui/name
  if '/' not in name and f.is_file():
   content=f.read_bytes()
   if name=='cloud.html':content=content.replace(b'</head><body>',b'</head><body><div style="background:#ffb48b;color:#14282c;text-align:center;padding:6px;font:700 13px system-ui">DEMO DATA \xc2\xb7 synthetic Little Mia tracks and crew, local preview only</div>')
   self.send(200,content,{'html':'text/html; charset=utf-8','js':'application/javascript','css':'text/css'}[f.suffix[1:]]);return
  super().do_GET()
server.init()
with server.db() as c:
 for mail,role in (('adrian','admin'),('bob','member')):
  c.execute('INSERT INTO users(email,salt,pw,role) VALUES(?,?,?,?)',(mail+'@example.invalid','00'*16,server.pw(PASSWORD,'00'*16),role))
 for n,(trip,start,lat,lon) in enumerate(LEGS):
  for i in range(90):
   c.execute('INSERT INTO points VALUES(?,?,?,?,?,?,?,?,?,?)',(1,trip,start+i*60000,lat+.03*math.sin(i/30),lon-.0022*i,6+2*math.sin(i/9),260,None,None,'simulation'))
  row={'date':trip[4:14],'boat':'Little Mia','from':'','to':'','notes':'SECRET NOTES','role':'Skipper','days':1,'miles':10,'planned':0,'tidal':False,'small':False,'overnight':False,'confirmed':True,'boatModel':'Bavaria C42','boatLength':12.9,'registration':'SECRET-REG','crew':[{'name':'Adrian','role':'Skipper'},{'name':'Ana Test','role':'Crew'}],'crewMood':'In awe' if n==0 else '','crewMoment':'Whales off the bow' if n==0 else '','sailingTrip':{'id':ADVENTURE,'name':'Winter in the Canaries'} if n<2 else None}
  c.execute('INSERT INTO logbook VALUES(?,?,?,1)',(1,json.dumps(['simulation',trip],ensure_ascii=False,separators=(',',':')),json.dumps(row)))
if '--demo' in sys.argv:
 with server.db() as c:
  leg=server.adventures.leg_id(1,json.dumps(['simulation',LEGS[0][0]],separators=(',',':')))
  for n,(minute,title,note) in enumerate(((22,'We took a reef here','Gusts came round the headland. Would we reef earlier next time?'),(58,'Crew change at the helm','Who called the course, and did everyone hear it?'))):
   c.execute('INSERT INTO markers VALUES(?,1,?,?,?,?,?,1)',(f'{n+3}23e4567-e89b-42d3-a456-426614174000',ADVENTURE,leg,LEGS[0][1]+minute*60000,title,note))
  import uuid
  def past(start,end,frm,to,role,days,miles,crew=(),**more):
   row={'start':start,'end':end,'boat':'Demo Breeze','boatModel':'Bavaria 40','boatLength':12.2,'from':frm,'to':to,'role':role,'days':days,'miles':miles,'planned':0,'night':4,'tidal':True,'small':True,'overnight':False,'separate':False,'notes':'Demo entry','page':None,'crew':[{'name':a,'role':b} for a,b in crew],**more}
   c.execute('INSERT INTO experience VALUES(?,1,?,?,?,1)',(str(uuid.uuid4()),server.journal.same(row),server.journal.same(row),json.dumps(row)))
  past('2022-06-04','2022-06-10','Split','Vis','Crew',6,270,[('John Demo','Instructor'),('Ana Test','Crew')])
  past('2022-06-08','2022-06-09','Vis','Lastovo','Crew',0,62,passageOnly=True)
  past('2024-03-10','2024-03-15','Lagos','Cascais','Skipper',6,309)
  past('2025-10-19','2025-10-24','Varna','Varna','Skipper',6,264)
  past('2026-10-24','2026-10-31','Athens','Hydra','Crew',0,50,boatLength=0,small=False)
  past('2026-12-05','2026-12-12','Tenerife','La Gomera','Crew',0,47,boat='Little Mia')
  c.execute('INSERT INTO manual_legs VALUES(?,1,?,?,1)',('523e4567-e89b-42d3-a456-426614174000',ADVENTURE,json.dumps({'date':'2026-12-06','end':'2026-12-06','from':'Masca','to':'Las Galletas','miles':25,'hours':None,'night':None,'note':'Demo: typed from the paper logbook, nobody recorded it.'})))
if '--demo' in sys.argv:
 # A planned adventure Bob was invited to, with a few lines in its preparation lists.
 with server.db() as c:
  PLAN,REF='623e4567-e89b-42d3-a456-426614174000','723e4567-e89b-42d3-a456-426614174000'
  c.execute('INSERT INTO plans VALUES(1,?,?,1)',(PLAN,json.dumps({'name':'Summer in the Azores','start':'2027-07-03','end':'2027-07-10','from':'Horta','to':'Ponta Delgada','boat':'Demo Breeze','boatModel':'Bavaria 40','registration':'SECRET-REG','crew':[{'name':'Adrian','role':'Skipper'},{'name':'Bob Demo','role':'Crew','crewRef':REF}]})))
  c.execute('INSERT INTO invite_crew(hash,owner,crew_ref,name,redeemed_uid) VALUES(?,1,?,?,2)',('demo-hash',REF,'Bob Demo'))
  c.execute('INSERT INTO adventures VALUES(1,?,?)',(PLAN,'Adrian'))
  c.execute("INSERT INTO adventure_members(ref,owner,adventure,uid,crew_ref,name,access,created) VALUES(?,1,?,2,?,?,'crew',?)",('823e4567-e89b-42d3-a456-426614174000',PLAN,REF,'Bob Demo',int(time.time())))
  for n,(lst,text,who,done) in enumerate((('tasks','Book the ferry to Horta','Bob Demo',1),('tasks','Check the tidal gates','Adrian',0),('provisions','Water, 120 l','',0),('provisions','Coffee and oats','Bob Demo',0))):
   c.execute('INSERT INTO prepare_items VALUES(?,1,?,?,?,?,?,?,1,?,1)',(f'{n}a3e4567-e89b-42d3-a456-426614174000',PLAN,lst,text,who,done,2 if done else None,1700000000000+n))
if '--demo' in sys.argv:
 with server.db() as c:
  for key,name in (('n:adrian','Adrian'),('n:bob demo','Bob Demo')):
   c.execute('INSERT INTO expense_people VALUES(?,1,?,?,?,?,NULL,1)',(key,PLAN,name,name.casefold(),REF if 'bob' in key else None))
  for n,(title,cents,payer,by) in enumerate((('Marina in Horta',18000,'n:adrian',1),('Food for the first days',12460,'n:bob demo',2))):
   c.execute('INSERT INTO trip_expenses VALUES(?,1,?,?,?,?,1)',(f'{n}b3e4567-e89b-42d3-a456-426614174000',PLAN,json.dumps({'kind':'expense','title':title,'amount':cents,'currency':'EUR','payer':payer,'shared':['n:adrian','n:bob demo'],'day':'2027-06-20'}),by,1700000000000+n))
  c.execute('INSERT INTO planned_routes VALUES(1,?,?,1)',(PLAN,json.dumps({'points':[{'name':'Horta','lat':38.5300,'lon':-28.6200},{'name':'Velas','lat':38.6780,'lon':-28.2050},{'name':'Angra','lat':38.6500,'lon':-27.2200},{'name':'Ponta Delgada','lat':37.7360,'lon':-25.6650}],'speed':5.5})))
httpd=ThreadingHTTPServer(('127.0.0.1',port),Preview)
server.ORIGIN=f'http://localhost:{httpd.server_port}'
server.SECURE=False
print(server.ORIGIN+server.BASE,flush=True)
httpd.serve_forever()
