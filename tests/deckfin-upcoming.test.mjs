import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const P=createRequire(import.meta.url)('../deckfin-cloud/ui/planner.js');
const today=Date.UTC(2026,11,20);
test('a plan says how soon it starts, and when it is waiting for its voyage',()=>{
  const w=(start,end=start)=>P.when({start,end},today);
  assert.deepEqual(w('2027-07-03','2027-07-10'),{text:'In 195 days',state:'later'});
  assert.deepEqual(w('2027-01-01'),{text:'In 12 days',state:'soon'});
  assert.deepEqual(w('2026-12-21'),{text:'Tomorrow',state:'soon'});
  assert.deepEqual(w('2026-12-18','2026-12-22'),{text:'Under way',state:'now'});
  assert.deepEqual(w('2026-12-01','2026-12-05'),{text:'Ended · add the voyage',state:'past'});
  assert.deepEqual(P.when({start:'',end:''},today),{text:'Dates open',state:'open'});
  assert.deepEqual(P.when({start:'',end:'2027-01-05'},today),{text:'Until 5 Jan 2027',state:'later'});
});
