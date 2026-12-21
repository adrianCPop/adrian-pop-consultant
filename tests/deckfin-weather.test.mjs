import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const W=createRequire(import.meta.url)('../deckfin-cloud/ui/weather.js'),H=3600000,T=Date.UTC(2026,11,22,8),near=(a,b,d)=>assert.ok(Math.abs(a-b)<=d,a+' is not '+b);
test('a leg is looked up once an hour, a very long one less often',()=>{
  const p=h=>Array.from({length:h*60+1},(_,i)=>({ts:T+i*60000,lat:28+i/1000,lon:-16}));
  assert.equal(W.track(p(5)).length,6);const long=W.track(p(200));assert.ok(long.length<=40);assert.equal(long.at(-1).ts,T+200*H);assert.deepEqual(W.track([]),[]);
});
test('a route is looked up when the boat would be there',()=>{
  const r=W.route([{lat:28,lon:-16,name:'A'},{lat:29,lon:-16,name:'B'},{lat:29,lon:-15,name:'C'}],5,T);
  assert.deepEqual(r.filter(x=>x.point!==null).map(x=>x.point),[0,1,2]);
  near(r.find(x=>x.point===1).ts,T+12*H,H*.1);near(r.at(-1).ts,T+(60+52.5)/5*H,H*.2);near(r[1].course,0,.1);near(r.at(-1).course,89.8,.5);
  for(let i=1;i<r.length;i++)assert.ok(r[i].ts-r[i-1].ts<=3*H+1);
  assert.ok(W.route([{lat:28,lon:-16},{lat:13,lon:-61}],5,T).length<=48);
  const many=W.route(Array.from({length:100},(_,i)=>({lat:28+i/10,lon:-16})),5,T);assert.equal(many.length,48);assert.equal(many.at(-1).point,99);
  near(W.route([{lat:0,lon:179},{lat:0,lon:-179}],5,T)[1].lon,179.25,.3);
});
test('where the wind is, seen from the boat',()=>{
  assert.deepEqual([[0,10],[60,0],[90,0],[200,60],[180,0],[350,20]].map(([f,c])=>W.side(f,c)),['Ahead','Close','Across','From behind','Astern','Ahead']);
  assert.equal(W.side(null,3),'');
});
test('the summary is of what is known',()=>{
  const rows=[{wind:8,gust:14,from:350,wave:1.2},{wind:14,gust:21,from:10,wave:null},{late:true}];
  assert.equal(W.summary(rows),'Wind 8 to 14 kn, mostly from N, gusts to 21 kn. Waves up to 1.2 m.');
  assert.match(W.summary([{wind:8,from:0},{wind:8,from:180}]),/changing directions/);assert.equal(W.summary([{late:true}]),'');
});
test('hours between two rows take the nearer one',()=>{
  const h=W.hourly([{ts:T,from:10,wind:5},{ts:T+4*H,from:90,wind:9}]);assert.equal(h.size,5);assert.equal(h.get(T+H).direction,10);assert.equal(h.get(T+3*H).direction,90);assert.equal(W.hourly([{ts:T,late:true}]),null);
});
