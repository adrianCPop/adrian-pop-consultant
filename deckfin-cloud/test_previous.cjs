// During a release the new script can meet the page of the previous one. release/previous.html is that page.
const fs=require('node:fs'),{run,until,assert}=require('./ui_harness.cjs');
const scripts=html=>[...html.matchAll(/<script>[\s\S]*?<\/script>/g)].map(m=>m[0]).join('\n');
run('the previous page with the new script',async({page})=>{
  const old=fs.readFileSync(__dirname+'/release/previous.html','utf8').replace(/<script src="[^"]+"><\/script>/g,'');
  const p=await page({},'',html=>old+scripts(html));
  await p.auth('adrian');
  const tile=await until('trips',()=>p.$('tripGrid').querySelector('.tripTile'));
  // It says so when that page is older than the script.
  const now=fs.readFileSync(__dirname+'/ui/cloud.html','utf8'),ids=[...now.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
  if(['newMemory','routeEdit','legChips'].some(id=>!old.includes('id="'+id+'"')&&ids.includes(id)))assert.match(p.text('message'),/Reload the page/);
  assert.equal(p.$('compass').tagName,'CANVAS','The old drawing of the compass gives way to the new one');
  if(/<svg id="compass"/.test(old))assert.match(p.text('message'),/Reload the page/);
  tile.click();const leg=await until('legs',()=>p.$('itineraryList').querySelector('.legGo'));
  leg.click();await until('voyage',()=>p.$('tripTitle').textContent&&p.$('dashboard').dataset.page==='leg');
  for(const t of ['logbookTab','passportTab','accountTab'])p.$(t).click();
  await until('account',()=>!p.$('settingsPage').hidden);
  await new Promise(r=>setTimeout(r,400)); // Let the page finish before it closes.
});
