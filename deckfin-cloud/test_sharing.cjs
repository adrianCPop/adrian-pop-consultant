// Run with jsdom on NODE_PATH. Synthetic points only, no external requests.
const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/ui/cloud.html','utf8').replace(/<script src="([^"]+)"><\/script>/g,(_,name)=>'<script>'+fs.readFileSync(__dirname+'/ui/'+name,'utf8')+'</script>');
const trip={trip:'GPX 2026-01-01 00:00 UTC Test 0123456789abcdef',source:'simulation',count:3,latest:1767225720000};
const key=JSON.stringify([trip.source,trip.trip]),row={boat:'Test',date:'2026-01-01',role:'Crew',notes:'Watch',days:1,miles:1,planned:1};
const ctx=new Proxy({measureText:()=>({width:10}),createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
const wait=()=>new Promise(r=>setTimeout(r,45));
let entries=[],shared=false;
async function page(role,legacy=false,query=''){
 const calls=[],email=role+'@example.invalid';
 const dom=new JSDOM(html,{url:'https://demo.invalid/deckfin/cloud/'+query,runScripts:'dangerously',beforeParse(w){
  w.ResizeObserver=class{observe(){}};
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLCanvasElement.prototype.getContext=()=>ctx;
  w.confirm=()=>true;
  if(legacy)w.localStorage.setItem('deckfin.log.v1.'+email,JSON.stringify({format:'Deckfin log 1',entries:[[key,row],[JSON.stringify(['local','Private']),row]]}));
  w.fetch=async(path,opt)=>{
   calls.push(path);
   const name=path.split('?')[0],body=opt.body&&JSON.parse(opt.body);
   if(body)assert.equal(body.account,email);
   if(name==='api/share'){assert.equal(body.id,2);shared=body.enabled}
   if(name==='api/logbook'&&body){
    assert.equal(body.entries.length,1);const entry=body.entries[0];assert.equal(entry.key,key);
    if(entry.version!==(entries[0]?.version||0))return {ok:false,status:409,json:async()=>({error:'Conflict'})};
    entries=[{...entry,version:entry.version+1}];
   }
   const data={'api/me':{email,role,sharedBy:role==='member'&&shared?[{id:1,email:'admin@example.invalid'}]:[]},
   'api/admin':{users:[{id:2,email:'member@example.invalid',active:1,role:'member',shared}],invites:[]},
   'api/trips':[trip,{...trip,trip:'Second'}],'api/track':[0,1,2].map(i=>({ts:trip.latest+(i-2)*60000,lat:28+i*.001,lon:-16,sog:4,cog:0})),
   'api/logbook':{entries},'api/devices':[],'api/share':{ok:true}}[name];
   return {ok:!!data,json:async()=>structuredClone(data)};
  };
 }});
 await wait();
 const $=id=>dom.window.document.getElementById(id);
 return {$,calls,form:$('logForm'),close:()=>dom.window.close()};
}
(async()=>{
 const a=await page('admin',true);
 try{
  assert.ok(a.$('syncLog')&&!a.$('syncLog').hidden,'Offer explicit migration for matching account entries');
  assert.equal(entries.length,0);
  a.$('syncLog').click();await wait();assert.equal(entries.length,1);
  a.form.elements.boatModel.value='Oceanis 40';
  a.form.elements.boatLength.value='12.1';
  a.$('addCrew').click();a.$('crewRows').querySelector('input').value='Guest One';
  a.form.elements.notes.value='New watch';a.form.requestSubmit();await wait();
  assert.equal(entries[0].row.notes,'New watch');
  a.$('members').querySelector('[data-share]').click();await wait();assert.equal(shared,true);
  const g=await page('member',true);
  try{
   for(const name of ['trips','track','logbook'])assert.ok(g.calls.some(path=>path.startsWith('api/'+name+'?')&&path.includes('owner=1')));
   assert.equal(g.form.elements.notes.value,'New watch');
   assert.equal(g.form.elements.boatModel.value,'Oceanis 40');
   assert.equal(g.$('crewRows').querySelector('input').value,'Guest One');
   assert.equal(g.$('addCrew').hidden,true);
   assert.match(g.$('aboard').textContent,/Oceanis 40/);
   assert.match(g.$('aboard').textContent,/1 crew/);
   assert.ok(g.form.elements.notes.disabled||g.form.elements.notes.readOnly);
   assert.ok(g.$('restoreLog').parentElement.hidden&&g.$('syncLog').hidden);
   assert.ok(g.calls.includes('api/devices?owner=1')&&!g.calls.includes('api/devices')&&!g.calls.includes('api/admin'));
   assert.ok(g.$('workspace').value==='1');
  }finally{g.close()}
  const b=await page('admin');
  try{
   assert.equal(b.form.elements.notes.value,'New watch');
   b.form.elements.notes.value='From another device';b.form.requestSubmit();await wait();
   a.form.requestSubmit();await wait();assert.equal(entries[0].row.notes,'From another device');
   assert.match(a.$('logMsg').textContent,/conflict|reload/i);
  }finally{b.close()}
  a.$('members').querySelector('[data-share]').click();await wait();assert.equal(shared,false);
  a.$('trips').lastElementChild.click();await wait();
  assert.equal(a.$('reuseBoat').hidden,false);
  a.$('reuseBoat').selectedIndex=1;a.$('reuseBoat').dispatchEvent(new a.form.ownerDocument.defaultView.Event('change'));
  assert.equal(a.$('crewRows').querySelector('input').value,'Guest One');
  assert.equal(a.form.elements.boatModel.value,'Oceanis 40');
  assert.equal(a.form.elements.notes.value,'');
  const c=await page('member',false,'?view=1');
  try{assert.ok(!c.calls.some(p=>p.includes('owner=')))}finally{c.close()}
 }finally{a.close()}
 console.log('PASS: migration, independent browsers, concurrent edits, guest scope and revocation');
})().catch(e=>{console.error(e);process.exitCode=1});
