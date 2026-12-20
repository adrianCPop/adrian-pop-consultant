import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),L=require('../deckfin-cloud/ui/logbook.js'),P=require('../deckfin-cloud/ui/pastlog.js');
const at=d=>Date.parse(d);
let n=0;
const paper=(start,end,miles,days,o={})=>{
  const row={miles,days,notes:'',included:false,separate:false,...o.row},counts=o.counts??!row.passageOnly;
  return {leg:'p'+n++,past:true,kept:false,manual:false,aboard:true,counts,sameDays:false,title:'Trip',adventure:null,date:start,endDate:end,start:at(start),end:at(end),boat:'Boat',boatModel:'',boatLength:12,from:'',to:'',crew:[],role:'Crew',distance:0,elapsed:0,nightMs:0,days:{},peak:null,confirmed:counts?miles:0,log:{role:'Crew',days,miles,planned:0},...o,row};
};
const gps=(day,miles,confirmed)=>({leg:'g'+n++,own:true,past:false,kept:false,manual:false,aboard:true,counts:true,title:'Sail',adventure:{owner:1,id:'a',name:'Canaries'},date:day,start:at(day)+36e6,end:at(day)+54e6,boat:'Mia',boatModel:'',from:'',to:'',crew:[],role:'Crew',distance:miles,confirmed,elapsed:18e6,nightMs:0,days:{[day]:miles},peak:8,log:{role:'Crew',days:0,miles:confirmed,planned:0}});
const typed=(day,miles)=>({...gps(day,0,miles),manual:true,days:{},log:{role:'Crew',days:1,miles,planned:0}});

test('every mile in the logbook counts once next to GPS miles',()=>{
  const legs=[paper('2022-06-04','2022-06-10',270,6),paper('2025-10-19','2025-10-24',264,6,{role:'Skipper'}),
    gps('2026-12-06',31.644,31.64),gps('2026-12-07',17.15,0),typed('2026-12-11',25),
    paper('2026-12-05','2026-12-12',185,0,{counts:false,sameDays:true}),paper('2022-06-11','2022-06-11',67,0,{counts:false,row:{passageOnly:true}})];
  const h=L.headline(legs);
  assert.equal(h.total.toFixed(2),(270+264+31.644+17.15+25).toFixed(2));assert.equal(h.recorded.toFixed(2),'48.79');assert.equal(h.logged,559);
  assert.deepEqual([h.trips,h.days,h.skipperDays],[3,6+6+2+1,6]);
  const list=L.trips(legs);
  assert.deepEqual(list.map(t=>[t.title,t.items.length,Math.round(t.miles)]),[['Canaries',4,74],['Trip',1,264],['Trip',2,270]]);
  assert.deepEqual([list[0].start,list[0].end],['2026-12-06','2026-12-11']);
  assert.deepEqual(L.years(legs).map(y=>[y.year,Math.round(y.miles)]),[['2026',74],['2025',264],['2022',270]]);
});
test('the check list names what is missing and goes quiet once settled',()=>{
  const dup=paper('2026-12-05','2026-12-12',185,0,{counts:false,sameDays:true}),short=paper('2026-10-24','2026-10-31',50,0);
  const r=L.review([gps('2026-12-06',31,31),{...gps('2026-12-07',17,0),log:null},dup,short]);
  assert.equal(r.overlap[0].trip.title,'Canaries');assert.equal(r.unconfirmed.length,1);assert.equal(r.noDays.length,2);assert.equal(r.noPeople.length,1);
  dup.row.included=true;assert.equal(L.review([gps('2026-12-06',31,31),dup]).overlap.length,0);
});
test('a logbook line on its own days stays a trip, and figures I typed win over GPS',()=>{
  assert.equal(L.trips([paper('2020-01-01','2020-01-02',30,2,{counts:false,sameDays:true})]).length,1);
  assert.equal(L.headline([gps('2026-12-06',31,40)]).total,40);
});
test('second recordings, strangers and shared days do not inflate trips or days',()=>{
  const a=gps('2026-12-06',30,0),b={...gps('2026-12-06',2,0),counts:false,overlap:a.leg},away={...gps('2026-12-20',9,0),adventure:null,aboard:false,crew:[{id:'s',name:'Stranger'}]};
  const solo={...gps('2026-12-06',5,0),adventure:null};
  assert.equal(L.headline([a,b]).trips,1);assert.equal(L.headline([a,b,away]).trips,1);
  const years=L.years([a,solo]);assert.equal(years[0].days,1);assert.equal(years[0].sailed,2);
  assert.ok(!L.trips([a,away]).some(t=>t.people.some(p=>p.name==='Stranger')));
  const line=paper('2026-12-10','2026-12-10',9,0,{counts:false,sameDays:true}),wide={...gps('2026-12-01',30,0)},late={...gps('2026-12-20',3,0)},mine={...gps('2026-12-10',4,0),adventure:null};
  assert.ok(L.trips([wide,late,mine,line]).find(t=>t.items.includes(line)).items.includes(mine));
  const pass=paper('2026-12-10','2026-12-10',61,0,{counts:false,boat:'Mia',row:{passageOnly:true}}),other={...paper('2026-12-03','2026-12-10',90,5),boat:'Other'},mia={...paper('2026-12-11','2026-12-12',40,2),boat:'Mia'};
  assert.ok(L.trips([other,mia,pass]).find(t=>t.items.includes(pass)).items.includes(mia));
});
test('a Skipper column of yes and no is not a name, and an export does not come back as names',()=>{
  assert.match(P.read('Date,Miles,Skipper\n2020-01-02,10,yes\n').errors[0],/Skipper column holds yes\/no/);
  assert.deepEqual(P.read('Date,Miles,Aboard\n2020-01-02,10,John (Instructor)\n').entries[0].crew,[]);
});
test('the mileage table adds up like an RYA application',()=>{
  const t=(s,e,miles,tidal)=>paper(s,e,miles,6,{log:{role:'Crew',days:6,miles,planned:0,tidal}});
  const legs=[t('2021-09-25','2021-10-02',240,false),t('2024-03-10','2024-03-15',309,true),t('2024-03-16','2024-03-22',285,true),
    {...gps('2026-12-06',31.64,31.64),log:{role:'Crew',days:0,miles:31.64,planned:0,tidal:true}},{...typed('2026-12-11',25),log:{role:'Crew',days:1,miles:25,planned:0,tidal:true}}];
  const m=L.mileage(legs);
  assert.deepEqual(m.rows.map(r=>[r.year,Math.round(r.miles),r.mark]),[['2021',240,'No'],['2024',309,'Yes'],['2024',285,'Yes'],['2026',57,'Yes']]);
  assert.equal(Math.round(m.total),891);assert.equal(Math.round(m.tidal),651);assert.equal(Math.round(m.toGo),1609);assert.equal(Math.round(m.tidalToGo),599);
});
test('people come in from the CSV with their roles',()=>{
  const out=P.read('Date,Miles,Role,Instructor,Skipper,Crew names\n2020-01-02,10,Crew,John,Ana; john,Bo;Cy\n2020-02-02,10,Crew,,,\n');
  assert.deepEqual(out.errors,[]);assert.equal(out.named,1);
  assert.deepEqual(out.entries[0].crew,[{name:'John',role:'Instructor'},{name:'Ana',role:'Skipper'},{name:'Bo',role:'Crew'},{name:'Cy',role:'Crew'}]);assert.deepEqual(out.entries[1].crew,[]);
});
