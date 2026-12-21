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
test('an answer becomes headings, lists and paragraphs of plain text',()=>{
  assert.deepEqual(Ai.lines('**What stands out:**\nYou held **6.1 kn**.\n\n- one\n* two\n# Next time\n<b>x</b>'),
    [['h','What stands out'],['p','You held 6.1 kn.'],['li','one'],['li','two'],['h','Next time'],['p','<b>x</b>']]);
});
