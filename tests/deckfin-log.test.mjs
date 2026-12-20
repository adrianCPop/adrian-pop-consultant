import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {progress,weather,weatherURL,weatherAt,clean}=createRequire(import.meta.url)('../deckfin-cloud/ui/log.js');
const now=Date.UTC(2026,11,20),row={date:'2026-01-02',miles:83,planned:60,confirmed:true,overnight:true,role:'Skipper',tidal:true,small:true,days:2};
test('progress uses confirmed recent records and planned route over 60, not GPS length',()=>{
 const a=progress([row,{...row,confirmed:false},{...row,date:'2015-03-04'},{...row,date:'2027-01-01'}],now);
 assert.deepEqual(a,{miles:83,tidal:83,days:2,skipperDays:2,passages:0,overnights:0,skipper:0});
 assert.deepEqual(progress([{...row,planned:60.1}],now),{...a,passages:1,overnights:1,skipper:1});
 assert.equal(progress([{...row,role:'Crew'}],now).skipperDays,0);
 assert.equal(progress([{...row,small:false}],now).skipperDays,0);
 assert.equal(progress([{...row,tidal:false}],now).tidal,0);
 assert.throws(()=>clean({...row,miles:-2}));
 assert.throws(()=>clean({...row,days:1.9}));
});
const route=[{ts:now,lat:28.2345,lon:-16.8345},{ts:now+3600000,lat:28.2222,lon:-16.8111}];
const data={latitude:28.2,longitude:-16.8,utc_offset_seconds:0,hourly_units:{wind_speed_10m:'kn',wind_direction_10m:'°',temperature_2m:'°C'},hourly:{time:[now/1000,now/1000+3600],wind_speed_10m:[12,null],wind_direction_10m:[0,0],temperature_2m:[19,20]}};
test('weather export link is coarse and hourly estimates have explicit units and gaps',()=>{
 const url=new URL(weatherURL(route));assert.equal(url.hostname,'archive-api.open-meteo.com');
 assert.equal(url.searchParams.get('latitude'),'28.2');assert.equal(url.searchParams.get('longitude'),'-16.8');
 assert.equal(url.searchParams.get('wind_speed_unit'),'kn');
 const wx=weather(data,route);
 assert.equal(weatherAt(wx,now+120000).speed,12);assert.equal(weatherAt(wx,now).direction,0);
 assert.equal(weatherAt(wx,now+3600000).speed,null);
 assert.equal(weatherAt(wx,now+9000000),null);
 assert.throws(()=>weather({...data,latitude:0},route));
 assert.throws(()=>weather({...data,hourly_units:{}},route));
 assert.throws(()=>weather(data,route.map(p=>({...p,ts:p.ts+86400000}))));
});
test('tidal review splits unknown length, eligible and large boats without converting estimates',()=>{
 const {tidalReview}=createRequire(import.meta.url)('../deckfin-cloud/ui/log.js');
 const rows=[309,285,264,185].map(miles=>({...row,miles,small:false}));
 assert.deepEqual(tidalReview(rows,now),{declared:1043,pending:1043,large:0,eligible:0});
 rows[0].boatLength=13.7;rows[1].small=true;rows[2].boatLength=24;rows[2].small=true;
 rows.push({...row,confirmed:false},{...row,date:'2015-01-01'},{...row,tidal:false});
 assert.deepEqual(tidalReview(rows,now),{declared:1043,pending:185,large:264,eligible:594});
 assert.equal(progress(rows,now).tidal,594);
});
