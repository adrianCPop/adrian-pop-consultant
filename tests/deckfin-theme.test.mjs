import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const Theme=require('../deckfin-cloud/ui/theme.js'),Activity=require('../deckfin-cloud/ui/activity.js');
const css=fs.readFileSync(new URL('../deckfin-cloud/ui/cloud.css',import.meta.url),'utf8');

test('instrument colours stay as they are on dark and reach 4.5:1 on light',()=>{
  for(const [,,,color] of Object.values(Activity.fields)){
    assert.equal(Theme.ink(color,false),color);
    assert.ok(Theme.contrast(Theme.ink(color,true),'#ffffff')>=4.5,color);
  }
  assert.equal(Theme.ink('#102030',true),'#102030');
});
test('both light blocks match and text colours are readable on every surface',()=>{
  const blocks=[...css.matchAll(/\/\*light\*\/([^}]+)/g)].map(m=>m[1]);
  assert.equal(blocks.length,2);assert.equal(blocks[0],blocks[1]);
  const v=Object.fromEntries([...blocks[0].matchAll(/--([\w-]+):(#[0-9a-f]{6})\b/g)].map(m=>[m[1],m[2]]));
  for(const text of ['text','muted','teal','warm','orange-text'])for(const surface of ['bg','panel','raise','well'])
    assert.ok(Theme.contrast(v[text],v[surface])>=4.5,text+' on '+surface+' '+Theme.contrast(v[text],v[surface]).toFixed(2));
});
test('controls over a cover photo are readable, whatever the theme',()=>{
  const rule=css.split('\n').find(l=>l.startsWith('.roomHero:has(#roomCover:not([hidden])){--text'));
  const v=Object.fromEntries([...rule.matchAll(/--([\w-]+):(#[0-9a-f]{6})\b/g)].map(m=>[m[1],m[2]]));
  for(const surface of ['panel','raise5']){
    assert.ok(v[surface],'The cover sets its own '+surface);
    for(const text of ['text','muted','teal'])assert.ok(Theme.contrast(v[text],v[surface])>=4.5,text+' on '+surface);
  }
});
test('symbols that phones draw as emoji ask for their text form',()=>{
  for(const name of fs.readdirSync(new URL('../deckfin-cloud/ui/',import.meta.url)).filter(n=>/\.(js|html)$/.test(n))){
    const text=fs.readFileSync(new URL('../deckfin-cloud/ui/'+name,import.meta.url),'utf8');
    assert.doesNotMatch(text,/[↕↗▶](?!\uFE0E)/,name);
  }
});
