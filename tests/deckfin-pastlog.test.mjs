import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const P=createRequire(import.meta.url)('../deckfin-cloud/ui/pastlog.js');

test('reads a typed RYA logbook with its own headings',()=>{
  const {entries,errors,noDays}=P.read('Dates;Name of vessel;Type;Details of voyage;Capacity;Days on board;Distance logged;Night hours;Tidal;LOA\r\n06/07/2019 - 13/07/2019;Wild Rose;Bavaria 40;Split - Vis;Mate;7;1,145.5;4,5;yes;12,2\r\n1.5.98;"Old; boat";;Round the bay;Skipper;;30 NM;;;\r\n');
  assert.deepEqual(errors,[]);assert.equal(noDays,1);
  const [a,b]=entries;
  assert.deepEqual([a.start,a.end,a.boat,a.from,a.to,a.role,a.days,a.miles,a.night,a.tidal,a.small],['2019-07-06','2019-07-13','Wild Rose','Split','Vis','Watch leader',7,1145.5,4.5,true,true]);
  assert.deepEqual([b.start,b.end,b.boat,b.from,b.notes,b.role,b.miles],['1998-05-01','1998-05-01','Old; boat','','Round the bay','Skipper',30]);
});
test('rows that cannot be read are named and left out',()=>{
  const {entries,errors}=P.read('Date,Miles,Role,Days\n2020-02-30,10,Crew,1\n19-07-06,10,Crew,1\n2020-01-02,ten,Crew,1\n2020-01-02,10,Admiral,1\n2020-01-02,10,Crew,1.5\n2020-01-02,10,Crew,1\n');
  assert.equal(entries.length,1);assert.equal(errors.length,5);assert.match(errors[0],/^Row 2: check date/);assert.match(errors[3],/role "Admiral"/);
  assert.throws(()=>P.read('Date,Miles\n7/6/2019,1\n7/25/2019,1'),/month first/);
  assert.throws(()=>P.read('Date,Miles\n07-06-2019,1\n07-25-2019,1'),/month first/);
  assert.equal(P.read('Date,Miles\n2019-07-25,1\n06-07-2019 - 13-07-2019,2').entries.length,2);
  assert.throws(()=>P.read('Boat,Days\nA,1'),/Date and a Miles/);assert.throws(()=>P.read('Date,Miles\n"2020'),/not closed/);
});
test('nothing is silently shifted, dropped or promoted',()=>{
  const head='Date (start),Miles (nm),Role on board,Days at sea,Night hours (h),Tidal,Weather\n',one=r=>P.read(head+r);
  assert.deepEqual(one('2020-01-02,10,Mate,2,4,T,F5').entries.map(e=>[e.role,e.days,e.night,e.tidal]),[['Watch leader',2,4,true]]);
  assert.deepEqual(one('2020-01-02,10,Mate,2,4,T,F5').ignored,['Weather']);
  for(const [row,why] of [['2020-01-02,145,5,Mate,2,4,T,F5',/more cells/],['2020-01-02,10,Day Skipper trainee,1,0,,',/role/],['2020-01-02,10,Crew (skipper J. Smith),1,0,,',/role/],['2020-01-02,1.145,Crew,1,0,,',/thousands/],['2020-01-02,10,Crew,1,0,partly,',/tidal/]]){
    const out=one(row);assert.equal(out.entries.length,0,row);assert.match(out.errors[0],why);
  }
});
test('the prompt for an assistant describes exactly what the importer reads',()=>{
  const example=P.prompt.split('\n').find(l=>l.startsWith('2019-07-06'));
  assert.ok(P.prompt.includes('\n'+P.columns.join(',')+'\n'));
  const {entries,errors}=P.read(P.columns.join(',')+'\n'+example);
  assert.deepEqual(errors,[]);assert.equal(entries[0].notes,'Stops at Hvar, Korcula');assert.equal(entries[0].miles,145);
});
test('the template imports as it is',()=>{
  const {entries,errors}=P.read('\ufeff'+P.template);
  assert.equal(entries.length,1);assert.deepEqual(errors,[]);assert.equal(entries[0].miles,145);
});
test('passage only CSV requires a distance and does not add mileage on preview',()=>{
 const r=P.read('Date,Miles,Planned NM,Passage only\n2025-01-02,80,67,yes\n2025-02-02,0,0,yes\n2025-03-02,80,67,maybe');
 assert.equal(r.entries.length,1);assert.equal(r.entries[0].passageOnly,true);assert.equal(r.errors.length,2);
});

test('reads back the CSV that the Logbook exports, with its Leg column',()=>{
  const {entries,errors,unused}=P.read('Date,Leg,Trip,Boat,Role,Days,Confirmed NM\r\n2024-06-01,Tenerife to La Gomera,Canaries,Little Mia,Skipper,1,22\r\n');
  assert.deepEqual(errors,[]);assert.deepEqual([entries[0].from,entries[0].to,entries[0].miles],['Tenerife','La Gomera',22]);
  assert.ok(!(P.read('Date,Leg,Boat,Days,NM\r\n2024-06-01,A to B,X,1,5\r\n').ignored||[]).includes('Leg'));
});
