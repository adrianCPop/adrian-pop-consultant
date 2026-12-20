import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const P=createRequire(import.meta.url)('../deckfin-cloud/ui/prepare.js');

test('the watch rota takes turns from the first watch, across midnight',()=>{
  const r=P.rota({start:'2027-07-03T20:00',hours:3,days:1,teams:[['Adi'],['Ana','Bo']]});
  assert.equal(r.length,8);
  assert.deepEqual(r.slice(0,3).map(s=>[s.start,s.end,s.team]),[['2027-07-03T20:00','2027-07-03T23:00',0],['2027-07-03T23:00','2027-07-04T02:00',1],['2027-07-04T02:00','2027-07-04T05:00',0]]);
  assert.deepEqual(r.at(-1).names,['Ana','Bo']);
  assert.equal(P.rota({start:'2027-07-03T08:00',hours:4,days:2,teams:[['A'],['B'],['C']]}).filter(s=>s.team===2).length,4);
  assert.deepEqual(P.rota(null),[]);
});
test('days to mark come from the plan, then the voyage, at most nine weeks',()=>{
  assert.deepEqual(P.span({planned:{start:'2027-06-29',end:'2027-07-02'}}),['2027-06-29','2027-06-30','2027-07-01','2027-07-02']);
  assert.deepEqual(P.span({legs:[{date:'2026-12-05'},{date:'2026-12-06'}]}),['2026-12-05','2026-12-06']);
  assert.equal(P.span({planned:{start:'2027-01-01',end:'2027-12-31'}}).length,62);
  assert.deepEqual(P.span({planned:{start:'',end:''},legs:[]}),[]);
});
