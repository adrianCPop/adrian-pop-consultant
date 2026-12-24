// During a release the new script can meet the page of the previous one. release/previous.html is that page.
const fs=require('node:fs'),{run,until,assert}=require('./ui_harness.cjs');
const scripts=html=>[...html.matchAll(/<script>[\s\S]*?<\/script>/g)].map(m=>m[0]).join('\n');
run('the previous page with the new script',async({page})=>{
  const old=fs.readFileSync(__dirname+'/release/previous.html','utf8').replace(/<script src="[^"]+"><\/script>/g,'');
  const p=await page({},'',html=>old+scripts(html));
  await p.auth('adrian');
  const tile=await until('trips',()=>p.$('tripGrid').querySelector('.tripTile'));
  assert.match(p.text('message'),/Reload the page/);
  tile.click();const leg=await until('legs',()=>p.$('itineraryList').querySelector('.legGo'));
  leg.click();await until('voyage',()=>p.$('tripTitle').textContent&&p.$('dashboard').dataset.page==='leg');
  for(const t of ['logbookTab','passportTab','accountTab'])p.$(t).click();
  await until('account',()=>!p.$('settingsPage').hidden);
  await new Promise(r=>setTimeout(r,400)); // Let the page finish before it closes.
});
