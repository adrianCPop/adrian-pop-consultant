import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const R=createRequire(import.meta.url)('../deckfin-cloud/ui/route.js');
const near=(a,b,d=1e-4)=>assert.ok(Math.abs(a-b)<d,a+' is not '+b);

test('distance, true bearing and time from point to point',()=>{
  const legs=R.legs([{lat:38,lon:-28},{lat:39,lon:-28},{lat:39,lon:-27}],6);
  near(legs[0].miles,60,.2);near(legs[0].bearing,0);near(legs[0].hours,10,.05);
  near(legs[1].bearing,89.7,.1);near(legs[1].miles,60*Math.cos(39*Math.PI/180),.2);
  assert.deepEqual(R.legs([{lat:1,lon:1}],5),[]);
});
test('a leg over the date line is short',()=>{
  const [leg]=R.legs([{lat:0,lon:179.5},{lat:0,lon:-179.5}],5);
  near(leg.miles,60,.2);near(leg.bearing,90);
});
test('coordinates are read as sailors write them',()=>{
  for(const text of ['38.5300, -28.6200','38.53 -28.62','38°31.8′N 28°37.2′W',"38 31.8 N, 28 37.2 W","38°31'48\"N 28°37'12\"W",'38.53N 28.62W']){
    const p=R.parse(text);assert.ok(p,text);near(p.lat,38.53);near(p.lon,-28.62);
  }
  for(const text of ['','38.53','91, 0','10, 181','38°61′N 28°W','Horta','38.5 N 28.6 N','86 0'])assert.equal(R.parse(text),null,text);
});
test('coordinates are shown in degrees and minutes, without a sixtieth minute',()=>{
  assert.equal(R.show({lat:38.53,lon:-28.62}),'38°31.80′N 028°37.20′W');
  assert.equal(R.show({lat:-0.99999,lon:179.99999}),'01°00.00′S 180°00.00′E');
});
test('time is shown in hours and minutes',()=>{
  assert.equal(R.time(.999),'1 h 00 min');assert.equal(R.time(.5),'30 min');assert.equal(R.time(26.5),'1 d 2 h');
});
