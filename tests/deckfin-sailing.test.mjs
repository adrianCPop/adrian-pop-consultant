import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const Sailing=createRequire(import.meta.url)('../deckfin-cloud/ui/sailing.js');

const point=(ts, extra={})=>({ts,lat:0,lon:0,sog:0,cog:90,hdt:90,stw:0,tws:null,twa:null,hs:null,wavePeriod:null,...extra});

test('daylight uses UTC solar position and handles polar day/night',()=>{
  assert.equal(Sailing.daylight(Date.parse('2026-06-21T12:00:00Z'),0,0),true);
  assert.equal(Sailing.daylight(Date.parse('2026-06-21T00:00:00Z'),0,0),false);
  assert.equal(Sailing.daylight(Date.parse('2026-06-21T12:00:00Z'),89,0),true);
  assert.equal(Sailing.daylight(Date.parse('2026-12-21T12:00:00Z'),89,0),false);
});

test('summary splits day and night, ignores invalid times and GPS gaps, and marks efficiency unavailable',()=>{
  const a=Date.parse('2026-06-21T05:56:00Z');
  const points=[point(a,{lat:0,lon:0,sog:6,cog:90}),point(a+120000,{lat:0,lon:.003,sog:6,cog:90}),point(a+120000,{lat:0,lon:.004}),point(a+600000,{lat:0,lon:.01,sog:6})];
  const result=Sailing.summary(points);
  assert.ok(result.dayNM>0);assert.ok(result.nightNM>0);
  assert.equal(result.dayMs+result.nightMs,120000);
  assert.ok(result.directNM>0);assert.equal(result.efficiency,null);
  const invalid=Sailing.summary([point(a),point(a-1000)]);
  assert.equal(invalid.dayMs,0);assert.equal(invalid.nightMs,0);
});

test('current is the GPS velocity minus heading/STW velocity',()=>{
  const got=Sailing.current(point(0,{sog:6,cog:90,hdt:90,stw:4}));
  assert.ok(Math.abs(got.set-90)<1e-8);assert.ok(Math.abs(got.drift-2)<1e-8);
  assert.deepEqual(Sailing.current(point(0,{sog:4,cog:90,hdt:90,stw:4})),{set:null,drift:0});
  assert.equal(Sailing.current(point(0,{hdt:null})),null);
});

test('polar groups only complete true-wind samples into 15 degree and 5 knot bins',()=>{
  const got=Sailing.polar([
    point(0,{twa:31,tws:12,stw:5}),point(1,{twa:-38,tws:14.9,stw:7}),
    point(2,{twa:31,tws:12,stw:null}),point(3,{twa:31,tws:null,stw:9}),
  ]);
  assert.deepEqual(got,[{angle:30,wind:10,speed:6,count:2}]);
});

test('waves returns medians per available measurement and null when absent',()=>{
  assert.deepEqual(Sailing.waves([point(0,{hs:2,wavePeriod:8}),point(1,{hs:4,wavePeriod:null}),point(2,{hs:null,wavePeriod:10})]),{height:3,period:9});
  assert.equal(Sailing.waves([point(0)]),null);
});
test('heave estimates require regular displacement samples with enough complete waves',()=>{
 const heave=Array.from({length:1201},(_,i)=>({ts:i*250,heaveM:3+Math.sin(2*Math.PI*i/32)}));
 const wave=Sailing.heave(heave);
 assert.ok(Math.abs(wave.height-2)<.01);assert.ok(Math.abs(wave.period-8)<.01);
 assert.equal(Sailing.heave(heave.slice(0,40)),null);
 assert.equal(Sailing.heave(heave.map(p=>({...p,heaveM:null}))),null);
 assert.equal(Sailing.heave(heave.filter((_,i)=>!(i%16))),null);
});
test('nonphysical instrument readings are excluded',()=>{
 assert.equal(Sailing.current({sog:2,cog:11,hdt:359,stw:-3}),null);
 assert.deepEqual(Sailing.polar([{twa:511,tws:10,stw:3}]),[]);
 assert.equal(Sailing.waves([{hs:-1,wavePeriod:-1}]),null);
});
test('a displacement at a repeated time cannot inflate the passage ratio',()=>{
 const pts=[point(0),point(0,{lon:1}),point(60000,{lon:1.02})];
 assert.equal(Sailing.summary(pts).efficiency,null);
});
