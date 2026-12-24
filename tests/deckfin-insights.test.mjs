import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {segment,speedBand,overview}=createRequire(import.meta.url)('../deckfin-cloud/ui/activity.js');
const point=(seconds,lon,extra={})=>({ts:seconds*1000,lat:0,lon,...extra});

test('segment is inclusive and order independent, and reports speed summary',()=>{
 const p=[point(0,0,{sog:2}),point(240,.01,{sog:9}),point(480,.02,{sog:NaN})];
 const a=segment(p,0,2), b=segment(p,2,0);
 assert.deepEqual(a,b);assert.equal(a.elapsed,480000);assert.equal(a.peak,9);assert.equal(a.gaps,0);
 assert.ok(Math.abs(a.distance-1.199)<.01);assert.ok(Math.abs(a.average-a.distance*7.5)<1e-8);
});
test('segment does not infer distance across gaps and handles zero duration',()=>{
 const p=[point(0,0,{sog:1}),point(301,.1,{sog:4}),point(301,.2,{sog:Infinity})];
 assert.deepEqual(segment(p,0,2),{distance:segment(p,1,2).distance,elapsed:301000,average:null,peak:4,gaps:1});
 assert.equal(segment(p,1,2).average,null);
});
test('speedBand edges and invalid values',()=>{
 assert.deepEqual([0,1.99,2,3.99,4,5.99,6,7.99,8].map(speedBand),[0,0,1,1,2,2,3,3,4]);
 for(const v of [NaN,Infinity,-1,null,undefined,'4'])assert.equal(speedBand(v),-1);
});
test('overview excludes demo, simulation and local rows, counts imported rows',()=>{
 const gpx={trip:'GPX 2026-12-10 08:22 UTC Morning Sail a9a9116968048bb0',source:'simulation',count:3};
 const device={trip:'Device trip',source:'device:1',count:2};
 const rows=[{trip:gpx,points:[point(0,0),point(60,.01)]},{trip:device,points:[point(0,0,{sog:5}),point(120,.02)]},
  {trip:{trip:'Canary demo 12',source:'simulation',count:1},points:[point(0,0)]},
  {trip:{trip:'ordinary simulator',source:'simulation',count:1},points:[point(0,0)]},
  {trip:{trip:'local log',source:'local',count:1},points:[point(0,0)]}];
 const out=overview(rows);
 assert.equal(out.count,2);assert.equal(out.truncated,1);assert.equal(out.longest,device);
 assert.ok(Math.abs(out.distance-1.8)<.02);assert.equal(out.elapsed,180000);assert.equal(out.peak,5);assert.equal(out.gaps,0);
});
test('overview empty input has explicit null peak and longest',()=>{
 assert.deepEqual(overview([]),{count:0,distance:0,elapsed:0,peak:null,gaps:0,truncated:0,longest:null});
});
