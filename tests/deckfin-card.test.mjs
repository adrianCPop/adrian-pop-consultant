import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const VoyageCard=createRequire(import.meta.url)('../deckfin-cloud/ui/card.js');
const p=(lon,ts,extra={})=>({lat:12,lon,ts,sog:extra.sog??4});
function harness(){
 const calls=[];let blob;
 const ctx=new Proxy({}, {get(o,k){return o[k]??((...args)=>calls.push([k,...args]));},set(o,k,v){o[k]=v;calls.push(['set '+String(k),v]);return true;}});
 const canvas={width:0,height:0,getContext:()=>ctx,toBlob:cb=>cb({type:'image/png'})};
 const anchor={click(){calls.push(['click'])}};
 const old={document:globalThis.document,URL:globalThis.URL};
 globalThis.document={createElement:n=>n==='canvas'?canvas:anchor};
 globalThis.URL={createObjectURL:()=> 'blob:test',revokeObjectURL(){}};
 return {calls,canvas,anchor,restore(){globalThis.document=old.document;globalThis.URL=old.URL}};
}
test('exports a browser native VoyageCard download API',()=>{assert.equal(typeof VoyageCard.download,'function')});
test('draws a branded 1200x900 card with route and requested metrics, then downloads PNG',async()=>{
 const h=harness();try{
  const profile={points:[p(179,0),p(-179,3600000),p(-178,7200000)],breaks:new Set(),distance:120,elapsed:7200000,stats:{sog:{max:9}}};
  await VoyageCard.download(profile,{nightNM:35});
  assert.equal(h.canvas.width,1200);assert.equal(h.canvas.height,900);
  assert.ok(h.calls.some(c=>c[0]==='stroke'&&h.calls.some(x=>x[0]==='set strokeStyle'&&x[1]==='#43d8c5')));
  const text=h.calls.filter(c=>c[0]==='fillText').map(c=>c[1]).join(' ');
  for(const s of ['DECKFIN / PASSAGE','120.0','2h 00m','9.0','35.0'])assert.ok(text.includes(s),s);
  assert.equal(h.anchor.download,'deckfin-passage.png');assert.ok(h.calls.some(c=>c[0]==='click'));
 }finally{h.restore()}
});
test('keeps route segments apart, handles one point and does not expose labels or account data',async()=>{
 const h=harness();try{
  const profile={points:[{lat:0,lon:0,ts:0,sog:2},{lat:0,lon:1,ts:600000,sog:3},{lat:5,lon:5,ts:900000,sog:4}],breaks:new Set([2]),distance:60,elapsed:900000,stats:{sog:{max:4}}};
  await VoyageCard.download(profile,{nightNM:0});
  const paths=h.calls.filter(c=>c[0]==='moveTo');assert.ok(paths.length>=2);assert.ok(paths.length>h.calls.filter(c=>c[0]==='lineTo').length);
  const t=h.calls.filter(c=>c[0]==='fillText').map(c=>c[1]).join(' ').toLowerCase();
  for(const forbidden of ['account','location','2026','voyage title'])assert.ok(!t.includes(forbidden));
  await VoyageCard.download({points:[{lat:0,lon:0,ts:0}],breaks:new Set(),distance:0,elapsed:0,stats:{}},{nightNM:0});
 }finally{h.restore()}
});
test('map projection preserves near-equatorial diagonals and keeps both paths after a gap',async()=>{
 const h=harness();try{
   await VoyageCard.download({points:[0,1,2,3].map(x=>({lat:x,lon:x})),breaks:new Set([2])});
   const path=h.calls.slice(0,h.calls.findIndex(c=>c[0]==='stroke'));
   const [,x,y]=path.find(c=>c[0]==='moveTo'),[,a,b]=path.find(c=>c[0]==='lineTo');
   assert.ok(Math.abs((y-b)/(a-x)-1)<.01);
   assert.equal(path.filter(c=>c[0]==='beginPath').length,1);
 }finally{h.restore()}
});
