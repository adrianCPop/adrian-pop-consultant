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

const page = readFileSync(new URL('index.html', dir), 'utf8');

test('Architecture shows independent reception, passive monitoring and future forwarding', () => {
  for (const id of ['architecture', 'bom']) {
    assert.ok(page.includes('href="#' + id + '"'));
    assert.ok(page.includes('id="' + id + '"'));
  }
  for (const mode of ['standalone', 'monitor', 'forward']) {
    assert.ok(page.includes('id="' + mode + '"'));
    assert.ok(page.includes('for="' + mode + '"'));
    assert.ok(page.includes('id="' + mode + '-route"'));
  }
  assert.match(page, /161\.975/);
  assert.match(page, /162\.025/);
  assert.match(page, /listen.only/i);
  assert.match(page, /future bench test/i);
  assert.match(page, /no AIS radio transmission/i);
  assert.ok(existsSync(new URL('hardware.css', dir)));
});

test('Downloadable BOM matches the visible device, quantity, part, and design status', () => {
  assert.match(page, /href="deckfin-bom.csv" download/);
  const rows = [...page.matchAll(/<tbody data-device="([^"]+)">([\s\S]*?)<\/tbody>/g)]
    .flatMap(([, device, body]) => [...body.matchAll(/<tr>(.*?)<\/tr>/g)].map(([, row]) =>
      [device, ...[...row.matchAll(/<td>(.*?)<\/td>/g)].map(([, cell]) => cell)]));
  for (const device of ['Pocket', 'Link']) assert.ok(rows.some(row => row[0] === device));
  assert.ok(rows.every(row => row.length === 4 && /^[1-9]\d*$/.test(row[1])));
  for (const part of ['PEC11R-4215F-S0024', '27690', 'ATGM336H-5N', 'ESP32-C3', 'ADM3055E', '21700']) {
    assert.ok(rows.some(row => row[2].includes(part)), part);
  }
  const csv = readFileSync(new URL('deckfin-bom.csv', dir), 'utf8').replace(/^\uFEFF/, '').trimEnd();
  const expected = [['Device', 'Qty', 'Component', 'Notes'], ...rows]
    .map(row => row.map(cell => '"' + cell.replaceAll('"', '""') + '"').join(',')).join('\r\n');
  assert.equal(csv, expected);
});
