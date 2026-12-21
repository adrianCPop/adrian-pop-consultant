import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),Ai=require('../deckfin-cloud/ui/ai.js'),M=require('../deckfin-cloud/ui/metrics.js');
const track=()=>Array.from({length:1200},(_,i)=>({ts:1782032400000+i*5000,lat:38+i*.00014,lon:-28.6,sog:6,cog:0}));

test('what is sent holds figures only: no positions, names or notes unless asked',()=>{
  const leg={metrics:M.analyse(track()),title:'Horta to Velas',from:'Horta',to:'Velas',notes:'PRIVATE',crew:['Ana']};
  const plain=JSON.stringify(Ai.facts([leg],{boat:'Little Mia',model:'Bavaria C42',length:12.9}));
  for(const word of ['Horta','Little Mia','Bavaria','PRIVATE','Ana','38.','-28'])assert.ok(!plain.includes(word),word);
  assert.match(plain,/"distance_nm":10\.\d/);
  const more=JSON.stringify(Ai.facts([leg],{boat:'Little Mia',model:'Bavaria C42',length:12.9},true));
  assert.match(more,/Horta/);assert.match(more,/Bavaria C42/);
  for(const word of ['PRIVATE','Ana','Little Mia'])assert.ok(!more.includes(word),word);
});
test('what was not measured is left out, not sent as zero',()=>{
  const [leg]=Ai.facts([{metrics:M.analyse(track().map(({ts,lat,lon})=>({ts,lat,lon})))}],{}).legs;
  assert.ok(!('course_wander_deg' in leg)&&!('changes_of_course' in leg)&&!('stops' in leg),JSON.stringify(leg));
  assert.ok(leg.best_mile_kn>0);
});
test('wind and conclusions go along when they are known, and are said in words',()=>{
  const f=Ai.facts([{metrics:M.analyse(track()),wind:{from:'NE',source:'said by the sailor',possible_tacks:4,possible_gybes:1},said:['Fastest in the first third.']}],{}).legs[0];
  assert.equal(f.wind.possible_tacks,4);assert.deepEqual(f.what_stands_out,['Fastest in the first third.']);
  assert.match(Ai.plain(f),/^left 2026-06-21 .* UTC, 10\.\d NM, 1 h 40 min, average 6.1 kn.*wind from NE, 4 tacks and 1 gybe, 1 conclusion from the rules/);
  const bare=Ai.facts([{metrics:M.analyse(track())}],{}).legs[0];assert.ok(!('wind' in bare)&&!('what_stands_out' in bare));assert.doesNotMatch(Ai.plain(bare),/undefined|NaN/);
});
test('an answer becomes headings, lists and paragraphs of plain text',()=>{
  assert.deepEqual(Ai.lines('**What stands out:**\nYou held **6.1 kn**.\n\n- one\n* two\n# Next time\n<b>x</b>'),
    [['h','What stands out'],['p','You held 6.1 kn.'],['li','one'],['li','two'],['h','Next time'],['p','<b>x</b>']]);
});
