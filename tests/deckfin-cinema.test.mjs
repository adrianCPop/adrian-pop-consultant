import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const C=createRequire(import.meta.url)('../deckfin-cloud/ui/cinema.js');
const T=Date.UTC(2026,11,6,9),track=(start,n,lat=28)=>Array.from({length:n},(_,i)=>({ts:start+i*60000,lat,lon:-16-i*.01,sog:5,cog:270}));
const legs=[{leg:'a',date:'2026-12-06'},{leg:'b',date:'2026-12-08'}],tracks={a:track(T,61),b:[...track(T+2*864e5,31),...track(T+2*864e5+5*36e5,31)]};

test('legs play back to back in sailing time, pauses shrink and a typed leg takes a fixed slot',()=>{
  const f=C.build(legs,tracks,[{leg:'m',date:'2026-12-11',from:'Masca',to:'Las Galletas',miles:25}]);
  assert.deepEqual(f.segments.map(s=>s.kind),['track','track','typed']);
  assert.equal(f.segments[0].t1,3600000);assert.equal(f.segments[1].t1-f.segments[1].t0,3600000+60000,'A 5 h stop plays as one minute');
  assert.equal(f.total,3600000+3660000+1800000);
  assert.ok(Math.abs(f.miles-(f.segments[1].nm1+25))<1e-9);
  const s=C.at(f,1800000);assert.ok(Math.abs(s.ts-(T+1800000))<1);assert.ok(Math.abs(s.lon-(-16.3))<1e-9);assert.equal(s.sog,5);
  const typed=C.at(f,f.total-1);assert.equal(typed.typed,true);assert.ok(typed.nm<f.miles&&typed.nm>f.segments[1].nm1);
});
test('photos and markers appear when the boat reaches them, never on another leg',()=>{
  const photos=[{id:'p',leg:'a',trackTs:T+600000,lat:28,lon:-16.1},{id:'q',leg:'a',trackTs:null,lat:null,lon:null},{id:'r',leg:'b',trackTs:T+600000,lat:28,lon:-16.1}];
  const f=C.build(legs,tracks,[],photos,[{id:'k',leg:'b',ts:T+2*864e5+5*36e5+120000,title:'Reef'}]);
  const ev=f.events.filter(e=>e.kind==='photo'||e.kind==='marker');
  assert.deepEqual(ev.map(e=>[e.kind,e.item.id,e.t]),[['photo','p',600000],['marker','k',3600000+1800000+60000+120000]]);
  assert.deepEqual(f.events.filter(e=>e.kind==='leg').map(e=>e.t),[0,3600000]);
});
test('a leg with no usable track is left out',()=>{
  assert.equal(C.build(legs,{a:track(T,1),b:[]}).segments.length,0);
});
test('events at one moment, at the start or after a seek are each shown once',()=>{
  const ev=[{t:0,kind:'leg'},{t:0,kind:'photo'},{t:500,kind:'photo'},{t:500,kind:'marker'},{t:900,kind:'photo'}],shown=new Set();
  let now=0;const seen=[];
  for(let k=0;k<20;k++){const r=C.due(ev,now,now+100,shown);if(r.length){now=r[0].t;shown.add(r[0]);seen.push(r[0])}else now+=100}
  assert.deepEqual(seen.map(e=>e.t+e.kind),['0leg','0photo','500photo','500marker','900photo']);
  const after=new Set(ev.filter(e=>e.t<500));assert.deepEqual(C.due(ev,500,500,after).map(e=>e.kind),['photo','marker']);
});
