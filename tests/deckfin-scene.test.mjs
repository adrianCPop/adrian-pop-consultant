import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const Scene=createRequire(import.meta.url)('../deckfin-cloud/ui/scene.js');
test('the same trip always gets the same picture',()=>{
  assert.deepEqual(Scene.plan('Summer in the Azores'),Scene.plan('Summer in the Azores'));
  assert.equal(new Set(['Azores','Canaries','Hydra','Varna','Split','Lagos'].map(n=>JSON.stringify(Scene.plan(n)))).size>2,true);
  assert.ok(Scene.plan('')&&Scene.plan(undefined));
});
