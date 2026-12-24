import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {detect}=createRequire(import.meta.url)('../deckfin-cloud/ui/events.js');

const make=(cogs,{speed=5,twa}={})=>cogs.map((cog,i)=>({ts:i*10000,lat:0,lon:i*.0001,sog: speed,cog,...(twa?{twa:twa[i]}:{})}));
test('finds sustained turns, ignores a course spike, and clusters a single maneuver',()=>{
  const pts=make(Array.from({length:25},(_,i)=>i<12?350:i===12?120:70));
  const events=detect(pts);assert.equal(events.length,1);assert.equal(events[0].type,'starboard');assert.ok(events[0].delta>35);
});
test('classifies tack or gybe only when reliable signed wind angles cross sides',()=>{
  const cog=Array.from({length:25},(_,i)=>i<12?350:70), twa=Array.from({length:25},(_,i)=>i<12?-45:45);
  assert.equal(detect(make(cog,{twa}))[0].type,'tack');
  assert.equal(detect(make(cog))[0].type,'starboard');
  const gybe=Array.from({length:25},(_,i)=>i<12?-150:150);
  assert.equal(detect(make(cog,{twa:gybe}))[0].type,'gybe');
});
test('detects long stops, tolerates nulls, and breaks across large gaps',()=>{
  const p=[{ts:0,sog:3,cog:20},{ts:100000,sog:.2,cog:null},{ts:200000,sog:null,cog:null},{ts:400000,sog:.1,cog:null},{ts:500000,sog:3,cog:30}];
  assert.equal(detect(p).filter(x=>x.type==='stop').length,1);
  assert.deepEqual(detect([{ts:0,sog:4,cog:350},{ts:10000,sog:4,cog:30},{ts:400000,sog:4,cog:100}]),[]);
});
test('handles invalid and oversized inputs safely',()=>{
  assert.deepEqual(detect(null),[]);assert.deepEqual(detect([{},null]),[]);
  const p=Array.from({length:20001},(_,i)=>({ts:i*1000,sog:4,cog:0}));assert.deepEqual(detect(p),[]);
});
test('a series of missing speed readings is not a recorded stop',()=>{
 assert.deepEqual(detect(make(Array(25).fill(null),{speed:null})),[]);
});
test('a short flurry of scattered COG readings cannot define a reliable turn',()=>{
 assert.deepEqual(detect(make(Array.from({length:25},(_,i)=>[0,120,240][i%3]))),[]);
});

test('a track with positions far apart says so instead of reporting no turns',()=>{
  const {dense}=createRequire(import.meta.url)('../deckfin-cloud/ui/events.js'),at=step=>Array.from({length:40},(_,i)=>({ts:i*step*1000}));
  assert.equal(dense(at(5)),true);assert.equal(dense(at(20)),false);assert.equal(dense(at(60)),false);assert.equal(dense([]),true);
});
