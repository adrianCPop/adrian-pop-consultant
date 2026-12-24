import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const C=createRequire(import.meta.url)('../deckfin-cloud/ui/compass.js');
test('the boat takes the short way round over north',()=>{
  assert.equal(C.turn(350,10),370);assert.equal(C.turn(10,350),-10);assert.equal(C.turn(725,10),730);assert.equal(C.turn(90,90),90);
  assert.equal(Math.abs(C.turn(0,180)),180);
});
test('it settles on the bearing, also after a long pause',()=>{
  for(const dt of [.016,.1,9]){const s={x:0,v:0};for(let i=0;i<400;i++)C.spring(s,309,dt,55,8.5);assert.ok(Math.abs(s.x-309)<.01,String(dt))}
});
test('north is up and east is right, flat or tilted',()=>{
  for(const t of [0,.9]){const n=C.project([0,1,0],t),e=C.project([1,0,0],t);assert.ok(n[1]>.5&&Math.abs(n[0])<1e-9);assert.ok(e[0]===1&&Math.abs(e[1])<1e-9)}
  assert.ok(C.project([0,0,1],.9)[1]>0,'What stands up points up');
});
