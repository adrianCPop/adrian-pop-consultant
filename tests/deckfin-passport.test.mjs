import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),P=require('../deckfin-cloud/ui/passport.js');
const Activity=require('../deckfin-cloud/ui/activity.js'),Sailing=require('../deckfin-cloud/ui/sailing.js');

test('the service measures voyages exactly like the replay',()=>{
  const points=[];let ts=Date.UTC(2026,11,5,15);
  for(let i=0;i<900;i++){ts+=i===400?1800000:60000;points.push({ts,lat:28+Math.sin(i/90)*.3,lon:179.6+i*.002>180?179.6+i*.002-360:179.6+i*.002,sog:5+Math.sin(i/7)})}
  const py="import json,os,sys;os.environ['DECKFIN_DB']='/nonexistent/x';sys.path.insert(0,sys.argv[1]);import adventures,passport;m=passport.measure([(p['ts'],p['lat'],p['lon'],p['sog']) for p in json.load(sys.stdin)],900);print(json.dumps(m))";
  const got=JSON.parse(execFileSync('python3',['-B','-c',py,fileURLToPath(new URL('../deckfin-cloud/service',import.meta.url))],{input:JSON.stringify(points)}));
  const seg=Activity.segment(points,0,points.length-1),sun=Sailing.summary(points);
  assert.ok(Math.abs(got.distance-seg.distance)<1e-9);assert.equal(got.elapsed,sun.dayMs+sun.nightMs);assert.equal(got.peak,seg.peak);
  assert.ok(sun.nightMs>0&&sun.dayMs>0);assert.ok(Math.abs(got.nightMs-sun.nightMs)<5,got.nightMs+' '+sun.nightMs);
  assert.equal(got.runs.length,2);assert.ok(got.line.flat().length<230);
});
const leg=(o={})=>({leg:'a',own:true,title:'Sail',adventure:null,date:'2026-12-05',boat:'Little Mia',boatModel:'C42',boatLength:12.9,from:'A',to:'B',crew:[],role:'Crew',aboard:true,counts:true,overlap:null,gps:10,gpsDays:1,log:null,start:1,end:2,distance:10,confirmed:0,elapsed:3600000,nightMs:0,peak:7,days:{'2026-12-05':10},line:[],startAt:[28,-16],endAt:[28.1,-16.5],...o});
test('a boat shows the cover of the latest trip sailed on it',()=>{
  const trip=(id,cover)=>({owner:1,id,name:'Trip '+id,cover});
  const past=(id,boat,date,more={})=>leg({leg:id,past:true,manual:true,distance:0,confirmed:60,log:{days:2},boat,boatModel:'',date,...more});
  // A logged trip has no trip of its own: its recordings are its route, and the trip made of them has the cover.
  const logged=past('log1','Spirit','2025-10-19');
  const friend=leg({leg:'r0',own:false,distance:0,counts:false,covered:'log1',adventure:trip('tf','cover-friend'),boat:'',boatModel:'',date:'2025-10-19'});
  const route=leg({leg:'r1',distance:0,counts:false,covered:'log1',adventure:trip('t1','cover-spirit'),boat:'',boatModel:'',date:'2025-10-20'});
  const second=leg({leg:'r2',distance:0,counts:false,covered:'log1',adventure:trip('t1b','cover-later-leg'),boat:'',boatModel:'',date:'2025-10-21'});
  const old=leg({leg:'o1',boatModel:'',adventure:trip('t0','cover-old'),date:'2024-01-01'}),late=leg({leg:'o2',boatModel:'',adventure:trip('t2','cover-new'),date:'2026-12-06'}),plain=leg({leg:'o3',boatModel:'',date:'2026-12-08'});
  const same=leg({leg:'o4',boatModel:'',adventure:trip('t3','cover-same-day'),date:'2026-12-06'});
  const zeusOld=past('log2','Zeus','2021-07-01'),zeusNew=past('log4','Zeus','2023-07-01'),zeusBare=past('log5','Zeus','2024-07-01');
  // A logged trip on the days of a recorded one counts nothing by itself, and still holds photos of the boat.
  const quiet=past('log6','Limnos','2022-05-01',{counts:false,confirmed:0,log:{days:0}}),limnos=leg({leg:'o5',boat:'Limnos',boatModel:'',date:'2022-05-01'});
  const none=past('log3','Alfados','2020-07-01');
  const shots=[{id:'shot-old-1',trip:'log2'},{id:'shot-old-2',trip:'log2'},{id:'shot-new-1',trip:'log4'},{id:'shot-new-2',trip:'log4'},{id:'shot-c',trip:'log1'},{id:'shot-l',trip:'log6'}];
  const of=list=>Object.fromEntries(P.boats(list,shots).map(b=>[b.name,[b.cover,b.shot]]));
  const got=of([late,same,old,plain,logged,friend,route,second,zeusNew,zeusOld,zeusBare,quiet,limnos,none]);
  assert.deepEqual(got['Spirit'],['cover-spirit','shot-c'],'From the person\'s own first recording of the logged trip, not a friend\'s and not a later leg');
  assert.equal(got['Little Mia'][0],'cover-same-day','The latest trip that has a cover; on the same day, the later in the list');
  assert.equal(of([same,late,old,plain])['Little Mia'][0],'cover-new');
  assert.equal(of([old,plain,late])['Little Mia'][0],'cover-new','Whatever the order of the list');
  assert.deepEqual(got['Zeus'],[null,'shot-new-1'],'Without a trip: the first photo of the latest logged trip that has photos');
  assert.deepEqual(of([zeusOld,zeusNew,zeusBare])['Zeus'],[null,'shot-new-1']);
  assert.deepEqual(got['Limnos'],[null,'shot-l']);
  assert.deepEqual(got['Alfados'],[null,null]);
  assert.deepEqual(of([logged,friend])['Spirit'],['cover-friend','shot-c'],'A friend\'s recording will do when there is no own one');
  assert.deepEqual(P.boats([logged,route]).map(b=>[b.cover,b.shot]),[['cover-spirit',null]],'Works without photos, as on a service that sends none');
});
test('totals, boats, people and records use counted voyages only',()=>{
  const ana={id:'1',name:'Ana'},legs=[leg({crew:[ana]}),leg({leg:'b',distance:20,crew:[ana,{id:'2',name:'Bo'}],days:{'2026-12-05':.5,'2026-12-06':19.5},peak:null,boat:'little mia '}),leg({leg:'c',aboard:false,distance:0,crew:[ana]}),leg({leg:'d',distance:0,counts:false,overlap:'a',crew:[ana]})];
  const t=P.totals(legs);
  assert.deepEqual([t.voyages,t.miles,t.days,t.best],[2,30,2,['2026-12-06',19.5]]);
  assert.deepEqual(P.boats(legs).map(b=>[b.miles,b.voyages]),[[30,2]]);
  assert.deepEqual(P.crew(legs).map(c=>[c.name,c.miles]),[['Ana',30],['Bo',20]]);
  assert.equal(P.records(legs).longest.leg,'b');assert.equal(P.records(legs).fastest.leg,'a');assert.equal(P.records(legs).night,null);
});
test('a second recording adds no voyage, sea day or passage',()=>{
  const log={role:'Skipper',days:1,miles:70,planned:65,tidal:false,small:true,overnight:true};
  const legs=[leg({log,confirmed:70}),leg({leg:'b',log,confirmed:.2,distance:.2,counts:false,overlap:'a'}),leg({leg:'c',log:{...log,miles:41},confirmed:41,distance:0,date:'2026-12-09'})];
  assert.equal(P.totals(legs).voyages,2);assert.deepEqual(P.logRows(legs).map(r=>[r.days,r.planned]),[[1,65],[0,0],[1,65]]);
  assert.deepEqual(legs.map(P.status),['Confirmed','Same hours as another recording','Confirmed']);
});
test('logged days of voyages without a track count as sailing days',()=>{
  const log={role:'Crew',days:2,miles:25,planned:0,tidal:false,small:true,overnight:false},typed=leg({leg:'m',manual:true,log,confirmed:25,distance:0,days:{}});
  assert.equal(P.totals([leg(),typed]).days,3);assert.equal(P.totals([leg(),{...typed,log:null,confirmed:0}]).days,1);
});
test('stops within a mile are one place, across the date line too',()=>{
  const legs=[leg({startAt:[28,179.995],endAt:[28.1,-16.5]}),leg({leg:'b',startAt:[28.1,-16.505],endAt:[28,-179.995]})];
  const s=P.stops(legs,[{id:'p',lat:28.1,lon:-16.5,name:'Port',island:'',country:'ES'}]);
  assert.equal(s.length,2);assert.equal(s.find(x=>x.place).visits.size,2);
});
test('the CSV keeps estimates apart and defuses formulas',()=>{
  const out=P.csv([leg({title:'=HYPERLINK("x")',from:'A, B'}),leg({leg:'b',confirmed:9,log:{days:1}})]).split('\r\n');
  assert.equal(out.length,3);assert.match(out[1],/"'=HYPERLINK\(""x""\)"/);assert.match(out[1],/"A, B".*GPS estimate$/);assert.match(out[2],/,9,1,.*Confirmed$/);
});
test('passport carries LOA to tidal checks, skips overlaps and counts confirmed days at zero miles',()=>{
 const log={role:'Crew',days:1,miles:25,planned:0,tidal:true,small:false,overnight:false};
 const l=leg({log,boatLength:14,confirmed:25});
 const rows=P.logRows([l,{...l,past:true,counts:false,distance:0,confirmed:0},{...l,manual:true,confirmed:0,distance:0,log:{...log,miles:0}}]);
 assert.deepEqual(rows.map(r=>[r.boatLength,r.miles,r.days]),[[14,25,1],[14,0,1]]);
});
test('a passage inside the trip adds only passage credit, once',()=>{
 const L=require('../deckfin-cloud/ui/log.js');
 const log={days:7,miles:185,role:'Skipper',tidal:true,small:true,overnight:true,planned:0};
 const trip=leg({confirmed:185,log}),only=leg({past:true,counts:false,distance:0,confirmed:0,row:{passageOnly:true},log:{...log,planned:67}});
 const rows=P.logRows([trip,only,only]);
 assert.deepEqual(P.totals([trip,only]),P.totals([trip]));
 assert.deepEqual(L.progress(rows,Date.UTC(2026,11,20)),{miles:185,tidal:185,days:7,skipperDays:7,night:0,passages:1,skipper:1,overnights:1});
 assert.equal(L.progress(P.logRows([{...trip,log:only.log},only]),Date.UTC(2026,11,20)).passages,1);
});
test('a confirmed passage on the route of a logged trip keeps its passage credit and adds nothing else',()=>{
 const L=require('../deckfin-cloud/ui/log.js');
 const log={days:7,miles:270,role:'Crew',tidal:true,small:true,overnight:false,planned:0};
 const trip=leg({past:true,confirmed:270,log,row:{leads:true}});
 const route=leg({covered:'trip',counts:false,distance:0,confirmed:0,gps:66,log:{days:1,miles:66,role:'Skipper',tidal:true,small:true,overnight:true,planned:67}});
 const plain=leg({covered:'trip',counts:false,distance:0,confirmed:0,gps:20,log:null});
 assert.deepEqual(P.totals([trip,route,plain]),P.totals([trip]));
 assert.deepEqual(L.progress(P.logRows([trip,route,plain]),Date.UTC(2026,11,20)),{...L.progress(P.logRows([trip]),Date.UTC(2026,11,20)),passages:1,skipper:1,overnights:1});
});
test('round trip preserves passage date, overnight and length; planned takes precedence',()=>{
 const L=require('../deckfin-cloud/ui/log.js'),csv=require('../deckfin-cloud/ui/pastlog.js');
 const log={days:0,miles:77,role:'Skipper',tidal:true,small:true,overnight:true,planned:0};
 const l=leg({past:true,log,confirmed:0,distance:0,counts:false,endDate:'2026-12-06',row:{passageOnly:true,miles:77}});
 const r=csv.read(P.csv([l])).entries[0];
 assert.deepEqual([r.end,r.overnight,r.miles,r.passageOnly],[l.endDate,true,77,true]);
 const other={...l,log:{...log,planned:66}};
 assert.equal(L.progress(P.logRows([l,other]),Date.UTC(2026,11,20)).passages,1);
});

test('night hours of a leg reach the goal; a passage inside a trip adds none',()=>{
 const L=require('../deckfin-cloud/ui/log.js'),log={days:1,miles:20,role:'Crew',tidal:false,small:true,overnight:false,planned:0};
 const rows=P.logRows([leg({confirmed:20,log,nightMs:5400000}),leg({confirmed:20,log,start:Date.UTC(2026,5,2),date:'2026-06-02'}),leg({past:true,counts:false,distance:0,confirmed:0,row:{passageOnly:true},log:{...log,planned:67},nightMs:3600000})]);
 assert.equal(L.progress(rows,Date.UTC(2026,11,20),{level:'day-skipper'}).night,1.5);
 assert.equal(L.progress(rows,Date.UTC(2026,11,20)).night,1.5);
});
