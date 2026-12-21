import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const E=createRequire(import.meta.url)('../deckfin-cloud/ui/events.js');
const T0=Date.UTC(2026,5,21,9);
function sail(steps,every=5){
  let lat=28,lon=-17,ts=T0;const out=[];
  for(const [seconds,sog,cog] of steps)for(let t=0;t<seconds;t+=every){const d=sog*every/216000,r=cog*Math.PI/180;lat+=d*Math.cos(r);lon+=d*Math.sin(r)/Math.cos(lat*Math.PI/180);ts+=every*1000;out.push({ts,lat,lon,sog,cog:(cog%360+360)%360})}
  return out;
}
// Through the turn in steps, by the way the boat really went round.
const turn=(from,by,seconds=40)=>Array.from({length:4},(_,i)=>[seconds/4,3.5,from+by*(i+1)/5]);
const names=(p,wind)=>{const e=E.detect(p);return E.winded(p,e,()=>wind).filter(x=>x.type!=='stop').map(x=>x.type)};

test('bow through the wind is a tack, stern through it a gybe',()=>{
  // Wind from north: 45° to 315° over the top, then 135° to 225° behind.
  assert.deepEqual(names(sail([[600,5,45],...turn(45,-90),[600,5,-45]]),0),['tack']);
  assert.deepEqual(names(sail([[600,5,135],...turn(135,90),[600,5,225]]),0),['gybe']);
  assert.deepEqual(names(sail([[600,5,45],...turn(45,-90),[600,5,-45]]),180),['gybe'],'The same track in a south wind');
});
test('heading up and bearing away change no side',()=>{
  assert.deepEqual(names(sail([[600,5,50],...turn(50,70),[600,5,120]]),0),['away']);
  assert.deepEqual(names(sail([[600,5,120],...turn(120,-70),[600,5,50]]),0),['up']);
  assert.deepEqual(names(sail([[600,5,310],...turn(310,-70),[600,5,240]]),0),['away']);
});
test('a turn of nearly half a circle is named by the way it went',()=>{
  assert.deepEqual(names(sail([[600,5,80],...turn(80,-170,60),[600,5,-90]]),0),['tack']);
  assert.deepEqual(names(sail([[600,5,80],...turn(80,190,60),[600,5,270]]),0),['gybe']);
});
test('several tacks in a row are counted once each',()=>{
  const steps=[[400,5,45]];for(let i=0;i<6;i++){const a=i%2?-45:45;steps.push(...turn(a,i%2?90:-90),[400,5,-a])}
  assert.deepEqual(names(sail(steps),0),Array(6).fill('tack'));
});
test('without a wind, and for harbour turns, nothing is claimed',()=>{
  const p=sail([[600,5,45],...turn(45,-90),[600,5,-45]]);
  assert.deepEqual(E.winded(p,E.detect(p),()=>null),E.detect(p));
  assert.ok(!names(sail([[300,1.1,45],...turn(45,-90).map(([s,,c])=>[s,1.1,c]),[300,1.1,-45]]),0).some(n=>['tack','gybe'].includes(n)));
});
test('a measured wind angle wins over a typed direction',()=>{
  const p=sail([[600,5,45],...turn(45,-90),[600,5,-45]]),measured=[{...E.detect(p)[0],type:'gybe'}];
  assert.deepEqual(E.winded(p,measured,()=>0),measured);
});
test('each direction says what it would mean and how much of the leg was straight into it',()=>{
  const steps=[[400,5,45]];for(let i=0;i<6;i++){const a=i%2?-45:45;steps.push(...turn(a,i%2?90:-90),[400,5,-a])}
  const p=sail(steps),o=E.options(p,E.detect(p));
  assert.deepEqual(o.map(x=>x.name),['N','NE','E','SE','S','SW','W','NW']);
  const by=n=>o.find(x=>x.name===n);
  assert.deepEqual([by('N').tacks,by('N').gybes,by('N').unlikely],[6,0,false]);
  assert.deepEqual([by('S').tacks,by('S').gybes,by('S').unlikely],[0,6,false]);
  assert.equal(by('NE').unlikely,true,'Half the way would have been straight into it');
});
