import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const dir = new URL('../frontend/public/deckfin/',import.meta.url);
test('Deckfin has a direct footer link and local assets',()=>{
 const html=readFileSync(new URL('index.html',dir),'utf8');
 assert.match(readFileSync(new URL('../frontend/src/components/site/SiteFooter.tsx',import.meta.url),'utf8'),/href="\/deckfin\/"/);
 assert.match(html,/href="\/"/);
 for(const [,asset] of html.matchAll(/(?:src="|url\()([\w.-]+)/g)) assert.ok(existsSync(new URL(asset,dir)),asset);
 assert.match(html,/Simulated data/);
});
test('Mistral crossing example',()=>{
 const js=readFileSync(new URL('ais.js',dir),'utf8');
 const result=runInNewContext(js+';relative(vessels[0])');
 assert.equal(result.minutes,12);
 assert.equal(result.cpa.toFixed(1),'0.4');
});
