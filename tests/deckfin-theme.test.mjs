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
test('a menu opens under its own button at every width',()=>{
  assert.match(css,/\.menu\{position:relative\}/);assert.doesNotMatch(css,/\.menu\{[^}]*position:static/,'Then it opens at the end of the page, out of sight');
});
test('the interface draws icons, never emoji or picture symbols',()=>{
  const dir=new URL('../deckfin-cloud/ui/',import.meta.url),Icon=require('../deckfin-cloud/ui/icons.js');
  for(const name of fs.readdirSync(dir).filter(n=>/\.(js|html|css)$/.test(n))){
    // The five reactions are stored under these characters; Gallery draws an icon for each.
    const text=fs.readFileSync(new URL(name,dir),'utf8').replace(/const FACES=.*/,'').replace(/const flag=text.*/,'');
    assert.equal(text.replace(/[©®™]/g,'').match(/[↑↓↕↗↻⛶✓✕▶❚☀☾⛵❤]|\p{Extended_Pictographic}/u)?.[0],undefined,name);
    for(const [,icon] of text.matchAll(/data-icon="(\w+)"/g))assert.ok(Icon.names.includes(icon),icon);
  }
});
test('one vocabulary: a trip has legs; nothing on screen is a voyage or an adventure',()=>{
  // The API and the code keep "adventure". These are names of things, not words for people.
  const dir=new URL('../deckfin-cloud/ui/',import.meta.url),word=/\b(voyages?|adventures?)\b/i,names=['Deckfin voyage 1','VoyageCard requires a browser','Adventure not found'],columns=['voyage','detailsofvoyage','voyagedetails'];
  // 'Adventure not found' is an answer of the service that the page compares with and puts in its own words, never shows. In pastlog.js three more are column names an imported file may use.
  for(const name of fs.readdirSync(dir).filter(n=>/\.(js|html)$/.test(n))){
    const text=fs.readFileSync(new URL(name,dir),'utf8');
    const said=name.endsWith('.html')
      ?[...text.replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').matchAll(/>([^<>]+)<|(?:aria-label|title|placeholder|alt)="([^"]*)"/g)].map(m=>m[1]??m[2])
      :[...text.matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`|"((?:[^"\\\n]|\\.)*)"/g)].map(m=>m[1]??m[2]??m[3]).filter(s=>!/^[#.\[]|^adventure(-[a-z]+|\?)?$/.test(s)); // Not a selector, and not the name the service and the stylesheet keep: adventure, adventure-invite, adventure?
    for(const s of said)if(!names.includes(s)&&!(name==='pastlog.js'&&columns.includes(s)))assert.equal(s.match(word)?.[0],undefined,name+': '+s.trim().slice(0,90));
  }
  // What the service answers is read by people too: its refusals and the title it gives an entry without one.
  const service=new URL('../deckfin-cloud/service/',import.meta.url);
  for(const name of fs.readdirSync(service).filter(n=>/\.py$/.test(n)&&!/^test_/.test(n))){
    const text=fs.readFileSync(new URL(name,service),'utf8');
    for(const [,s] of text.matchAll(/(?:Refused\(\d+, ?|\.err\(\d+, ?| or | else )'((?:[^'\\\n]|\\.)*)'/g))if(!names.includes(s))assert.equal(s.match(word)?.[0],undefined,name+': '+s.slice(0,90));
  }
});
test('a leg shows its tabs before its figures and keeps long explanations folded',()=>{
  const html=fs.readFileSync(new URL('../deckfin-cloud/ui/cloud.html',import.meta.url),'utf8'),look=fs.readFileSync(new URL('../deckfin-cloud/ui/look.css',import.meta.url),'utf8');
  const at=id=>{const i=html.indexOf('id="'+id+'"');assert.ok(i>0,id);return i};
  assert.ok(at('legChips')<at('legTabs')&&at('legTabs')<at('myLog')&&at('legTabs')<at('scope')&&at('legTabs')<at('totals'),'Analysis, Charts, Moments and Details come right under the title');
  // The totals belong to Analysis. The other tabs start with their own content.
  assert.match(look,/#replayView:not\(\[data-leg=analysis\]\) #totals\{display:none\}/);
  // What a leg warns about (a part of a long track, gaps, simulated data) and its main action stay on every tab.
  assert.doesNotMatch(look,/data-leg[^{}]*#(scope|myLog)[^{}]*\{display:none/);
  assert.match(look,/article>details\.explain:last-child\{order:6\}/,'The note about the map stays last, after the card of the cursor');
  assert.match(look,/#seaLog\{scroll-margin-top:\d+px\}/,'The details open below the tabs that stay on screen, not under them');
  for(const text of ['Turns compare moving course','Enabling map tiles shares','Map tiles share the viewed area with OpenStreetMap and']){
    const i=html.indexOf(text);if(i<0)continue;
    assert.ok(html.lastIndexOf('<details',i)>html.lastIndexOf('</details>',i),'Folded behind a line that says what it is: '+text);
  }
  assert.equal(html.split('<summary>Never for navigation').length,3,'The warning itself stays in sight, on the trip and on the leg');
});
test('the Logbook shows its trips first; a past trip asks for the essentials and keeps the rest one press away',()=>{
  const html=fs.readFileSync(new URL('../deckfin-cloud/ui/cloud.html',import.meta.url),'utf8');
  assert.match(html,/<details id="logbookReview" class="todo" hidden>/,'Worth a look is one line until it is opened');
  const at=html.indexOf('id="pastForm"'),form=html.slice(at,html.indexOf('</form>',at)),from=form.indexOf('<details id="pastMore"'),more=form.slice(from,form.indexOf('</details>',from));
  assert.ok(from>0,'More details');
  for(const n of ['start','end','boat','role','from','to','days','miles','night','tidal','notes'])assert.ok(form.includes('name="'+n+'"')&&!more.includes('name="'+n+'"'),n+' is asked at once');
  for(const n of ['passageOnly','boatModel','boatLength','small','planned','overnight'])assert.ok(more.includes('name="'+n+'"'),n+' is under More details');
});
test('small things: plain words at the door, lab tools folded, nothing to press under 44 px',()=>{
  const html=fs.readFileSync(new URL('../deckfin-cloud/ui/cloud.html',import.meta.url),'utf8'),look=fs.readFileSync(new URL('../deckfin-cloud/ui/look.css',import.meta.url),'utf8');
  assert.doesNotMatch(html,/instrument readings and simulator/);
  assert.match(html,/<details class="settings labs"><summary>Lab tools<\/summary><a href="\/deckfin\/simulator\.html">/);
  for(const id of ['#toLogbook','#theme','#showPassword','#aiGetKey','\\.planOpen'])assert.match(look,new RegExp(id+'[^{}]*\\{[^}]*min-height:44px'),id);
  assert.match(look,/\.state[^{}]*\{[^}]*font-size:12px/,'The state of a logbook line can be read');
});
