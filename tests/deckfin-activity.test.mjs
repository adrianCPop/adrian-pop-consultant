import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {analyse, nearest, channels, wrap, label, fromFrame, fields, segments}=createRequire(import.meta.url)('../deckfin-cloud/ui/activity.js');
const point=(seconds,lon,extra={})=>({ts:seconds*1000,lat:0,lon,...extra});
test('elapsed time and track distance determine average speed for irregular GPS',()=>{
 const a=analyse([point(0,0),point(1,.00001,{sog:2}),point(60,.001,{sog:8})]);
 assert.ok(Math.abs(a.distance-.06004)<.0001);
 assert.ok(Math.abs(a.average-3.6024)<.001);
 assert.equal(a.elapsed,60000);
 assert.equal(a.stats.sog.max,8);
 assert.equal(channels(a)[0],'sog');
 assert.equal(a.stats.hs,undefined);
 assert.equal(nearest(a.time,29000),1);
 assert.equal(nearest(a.time,59999),2);
 assert.equal(nearest(a.miles,.059),2);
});
test('gaps, nulls and north crossings break chart lines; no inferred distance over gaps',()=>{
 const a=analyse([point(0,0,{cog:359,sog:0}),point(10,0,{cog:2}),point(20,0,{cog:10,sog:0}),point(500,1,{cog:20,sog:1})]);
 assert.equal(a.distance,0); assert.equal(a.average,null);assert.equal(a.gaps,1);
 assert.deepEqual(segments(a,'cog'),[[0],[1,2],[3]]);
 assert.deepEqual(segments(a,'sog'),[[0],[2],[3]]);
 assert.equal(wrap(-359),1);
});
test('no false zeros or stale metrics for empty and one-point tracks',()=>{
 assert.equal(analyse([]).elapsed,0);
 const a=analyse([point(0,10,{roll:-7,hs:0})]);
 assert.equal(a.average,null);assert.equal(a.stats.roll.min,-7);
 assert.equal(a.stats.hs.max,0);assert.equal(a.stats.sog,undefined);
 assert.equal(nearest([0],1),0);
});
test('only imported GPX simulations are labelled as GPX, original keys retained',()=>{
 const t={trip:'GPX 2026-12-10 08:22 UTC Morning Sail a9a9116968048bb0',source:'simulation'};
 assert.equal(label(t).title,'Morning Sail');assert.equal(label(t).kind,'GPX');
 assert.equal(label({...t,source:'device:2'}).kind,'Device');
 assert.equal(label({...t,trip:'Canary demo 1797685848313'}).kind,'Demo');
});
test('instrument, AIS and radio observations survive local playback with missing readings left empty',()=>{
 const p=fromFrame({utc:1000,lat:1,lon:2,wind:12,depth:0,stw:5,ais:[{cpa:0.2,tcpa:2},{cpa:1,tcpa:5}],alerts:['A'],rf:{A:4,B:2,bad:0,lost:1}});
 assert.equal(p.wind,12);assert.equal(p.depth,0);assert.equal(p.targets,2);assert.equal(p.cpa,.2);assert.equal(p.rfA,4);assert.equal(p.alarms,1);
 const a=analyse([p]);assert.equal(a.stats.hs,undefined);assert.equal(a.stats.rfBad.min,0);
 assert.equal(fromFrame({utc:0,lat:0,lon:0}).targets,undefined);
 assert.ok(fields.lat&&fields.lon&&fields.stw&&fields.roll);
});
test('large tracks remain usable and dateline crossing stays short',()=>{
 const a=analyse(Array.from({length:20000},(_,i)=>point(i,i? -179.999:179.999,{sog:i===125?24:1})));
 assert.ok(a.distance<.13);assert.equal(a.stats.sog.max,24);
 assert.equal(nearest(a.time,19999000),19999)
});
test('true north compass keeps GPS course and bow heading independent',()=>{
 const {bearing}=createRequire(import.meta.url)('../deckfin-cloud/ui/activity.js');
 assert.deepEqual(bearing(300),{angle:300,text:'300° WNW'});
 assert.deepEqual(bearing(359.9),{angle:359.9,text:'000° N'});
 assert.equal(bearing(360).angle,0);
 for(const [d,dir] of [[0,'N'],[45,'NE'],[90,'E'],[180,'S'],[270,'W']])
   assert.equal(bearing(d).text.slice(5),dir);
 for(const d of [NaN,Infinity,-1,361,null,undefined,'0'])assert.equal(bearing(d),null);
 assert.equal(fromFrame({cog:300}).hdt,undefined);
 assert.equal(fromFrame({cog:300,heading:80,headingRef:'magnetic'}).hdt,undefined);
 assert.equal(fromFrame({cog:300,headingTrue:0}).hdt,0);
 assert.equal(fromFrame({cog:300,hdt:285}).hdt,285);
 assert.equal(fromFrame({hdt:511}).hdt,undefined);
 const a=analyse([point(0,0,{hdt:359}),point(1,1,{hdt:1})]);
 assert.deepEqual(segments(a,'hdt'),[[0],[1]]);
});

test('one stray position adds no miles, in the chart and in totals',()=>{
 const track=createRequire(import.meta.url)('./fixtures/deckfin-stray.json'),load=createRequire(import.meta.url)('../deckfin-cloud/ui/activity.js');
 const points=track.points.map(([ts,lat,lon,sog])=>({ts,lat,lon,sog})),[lo,hi]=track.miles;
 for(const nm of [load.analyse(points).distance,load.segment(points,0,points.length-1).distance])assert.ok(nm>lo&&nm<hi,String(nm));
});
