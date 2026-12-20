import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routes,speedRuns,sameFixes}=createRequire(import.meta.url)('../deckfin-cloud/ui/atlas.js');
const p=(lon,ts,sog=4)=>({lat:0,lon,ts,sog});
test('tracks fit around the antimeridian and separate lines across gaps',()=>{
 const rows=[{points:[p(179,0),p(-179,1000),p(-178,340000)]},{points:[p(-179,0),p(-177,1000)]}];
 const a=routes(rows);
 assert.ok(a.right-a.left<0.02);
 assert.equal(a.lines[0].length,2);
 assert.equal(a.lines[0][0].length,2);
 assert.equal(a.lines[1].length,1);
 assert.equal(a.lines[1][0][0][1],.5);
 assert.equal(routes([]),null);
});
test('speed bands use the arriving fix and never bridge a break',()=>{
 const pts=[p(0,0,null),p(1,10,1),p(2,20,1),p(3,30,7),p(4,500000,7),p(5,500010,null)];
 assert.deepEqual(speedRuns(pts,new Set([4])),[[0,2,0],[2,3,3],[4,5,-1]]);
});
test('reimporting existing GPS fixes ignores derived values but checks every location and time',()=>{
 const a=[p(0,10),p(1,15),p(2,20)];
 assert.ok(sameFixes(a,a.map(v=>({...v,sog:null}))));
 assert.ok(!sameFixes(a,[a[0],p(1,16),a[2]]));
 assert.ok(!sameFixes(a,[a[0],p(1.1,15),a[2]]));
 assert.ok(!sameFixes(a,a.slice(1)));
});
