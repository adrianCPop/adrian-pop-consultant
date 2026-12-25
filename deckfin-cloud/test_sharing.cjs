// Run with jsdom on NODE_PATH. Synthetic points only, no external requests.
const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/ui/cloud.html','utf8').replace(/<script src="([^"]+)"><\/script>/g,(_,name)=>'<script>'+fs.readFileSync(__dirname+'/ui/'+name,'utf8')+'</script>');
const trip={trip:'GPX 2026-01-01 00:00 UTC Test 0123456789abcdef',source:'simulation',count:3,latest:1767225720000};
const second={...trip,trip:'Leg 2',source:'device:1',latest:trip.latest+86400000};
const key=JSON.stringify([trip.source,trip.trip]),row={boat:'Test',date:'2026-01-01',role:'Crew',notes:'Watch',days:1,miles:1,planned:1};
const ctx=new Proxy({measureText:()=>({width:10}),createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
const wait=()=>new Promise(r=>setTimeout(r,45));
let entries=[],plans=[],shared=false,hasTracks=true,oldService=false,underWay=false;
const invited={crewRef:'da476e59-3e5a-4056-85c1-a19f7c09da14',name:'Sailor',status:'pending',expires:Date.now()/1000+3600};
const another='fbde6d06-4c5d-49b6-bf86-284a7850be32';
async function page(role,legacy=false,query=''){
 const calls=[],kept=[],email=role+'@example.invalid';
 const dom=new JSDOM(html,{url:'https://demo.invalid/deckfin/cloud/'+query,runScripts:'dangerously',beforeParse(w){
  w.ResizeObserver=class{observe(){}};
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLCanvasElement.prototype.getContext=()=>ctx;
  w.confirm=()=>true;
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
  w.navigator.clipboard={writeText:async t=>{w.copied=t}};
  if(legacy)w.localStorage.setItem('deckfin.log.v1.'+email,JSON.stringify({format:'Deckfin log 1',entries:[[key,row],[JSON.stringify(['local','Private']),row]]}));
  w.fetch=async(path,opt)=>{
   calls.push(path);if(!opt.method&&opt.cache!=='no-store')kept.push(path);
   const name=path.split('?')[0],body=opt.body&&JSON.parse(opt.body);
   if(oldService&&name==='api/track'&&/[?&]v=/.test(path))return {ok:false,status:400,json:async()=>({error:'Invalid query'})};
   if(body&&name!=='api/invite')assert.equal(body.account,email);
   if(name==='api/share'){assert.equal(body.id,2);shared=body.enabled}
   if(name==='api/logbook'&&body){
    for(const entry of body.entries){
    if(entry.version!==(entries.find(e=>e.key===entry.key)?.version||0))return {ok:false,status:409,json:async()=>({error:'Conflict'})};
    }
    if(body.plan){
     const {id,version,row,finish}=body.plan;
     if((plans.find(p=>p.id===id)?.version||0)!==version)return {ok:false,status:409,json:async()=>({error:'Conflict'})};
     plans=plans.filter(p=>p.id!==id);
     if(!finish)plans.push({id,row,version:version+1});
    }
    const saved=new Map(entries.map(e=>[e.key,e]));
    for(const entry of body.entries)saved.set(entry.key,{...entry,version:entry.version+1});
    entries=[...saved.values()];
   }
   const data={'api/me':{email,role,sharedBy:role==='member'&&shared?[{id:1,email:'admin@example.invalid'}]:[]},
   'api/admin':{users:[{id:2,email:'member@example.invalid',active:1,role:'member',shared}],invites:[invited]},
   'api/trips':hasTracks?[trip,underWay?{...second,latest:Date.now()-3600000}:second,{...trip,trip:'Canary demo 1'}]:[],'api/track':[0,1,2].map(i=>({ts:(path.includes("Leg+2")?second:trip).latest+(i-2)*60000,lat:28+i*.001,lon:-16,sog:4,cog:0})),
   'api/logbook':{entries,plans:path.includes('owner=')?[]:plans},'api/devices':[],'api/invite':{crewRef:another,link:'https://demo.invalid/deckfin/cloud/#invite=example'},'api/share':{ok:true}}[name];
   return {ok:!!data,json:async()=>structuredClone(data)};
  };
 }});
 await wait();
 const $=id=>dom.window.document.getElementById(id);
 return {$,calls,kept,form:$('logForm'),close:()=>dom.window.close()};
}
(async()=>{
 const a=await page('admin',true);
 try{
  assert.ok(a.$('tiles').checked&&!a.$('attribution').hidden,'Cloud replay starts with tiles');
  assert.ok(a.$('atlasTiles').checked&&!a.$('atlasCredit').hidden,'Cloud overview starts with tiles');
  a.$('tiles').click();assert.ok(a.$('attribution').hidden);
  assert.ok(a.$('syncLog')&&!a.$('syncLog').hidden,'Offer explicit migration for matching account entries');
  assert.equal(entries.length,0);
  a.$('syncLog').click();await wait();assert.equal(entries.length,1);
  a.$('boatCrew').click();assert.equal(a.$('seaLog').hidden,false);
  a.form.elements.boatModel.value='Oceanis 40';
  a.form.elements.boatLength.value='12.1';
  a.$('addCrew').click();a.$('crewRows').querySelector('input').value='Guest One';
  const invite=a.$('crewRows').querySelector('.crewInvite');
  invite.click();assert.equal(a.$('crewDialog').open,true);
  a.$('crewEmail').value='MEMBER@example.invalid';a.$('crewLookup').requestSubmit();await wait();
  assert.ok(a.$('crewResult').querySelector('[data-share]'));
  assert.ok(!a.calls.includes('api/invite')&&!shared);
  a.$('crewEmail').value='new@example.invalid';a.$('crewLookup').requestSubmit();await wait();
  a.$('crewResult').querySelector('button').click();await wait();
  assert.equal(a.calls.filter(c=>c==='api/invite').length,1);
  a.$('crewResult').querySelector('button').click();await wait();
  assert.equal(a.form.ownerDocument.defaultView.copied,'https://demo.invalid/deckfin/cloud/#invite=example');
  assert.match(a.$('crewResult').querySelector('a').href,/^mailto:new@example.invalid/);
  a.$('crewDialog').close();assert.equal(a.$('crewResult').children.length,0);
  assert.equal(entries[0].row.notes,'Watch');assert.equal(shared,false);
  a.form.elements.notes.value='New watch';a.form.requestSubmit();await wait();
  assert.equal(entries[0].row.notes,'New watch');assert.equal(entries[0].row.crew[0].crewRef,another);
  a.$('members').querySelector('[data-share]').click();await wait();assert.equal(shared,true);
  const g=await page('member',true);
  try{
   for(const name of ['trips','track','logbook'])assert.ok(g.calls.some(path=>path.startsWith('api/'+name+'?')&&path.includes('owner=1')));
   // Someone else's track is asked for plainly every time: that access is checked on every view, so nothing of it is kept.
   assert.ok(g.calls.some(p=>p.startsWith('api/track?'))&&!g.calls.some(p=>p.startsWith('api/track?')&&/[?&]v=/.test(p)));assert.deepEqual(g.kept,[]);
   assert.equal(g.form.elements.notes.value,'New watch');
   assert.equal(g.form.elements.boatModel.value,'Oceanis 40');
   assert.equal(g.$('crewRows').querySelector('input').value,'Guest One');
   assert.equal(g.$('addCrew').hidden,true);
   assert.ok(g.$('newAdventure').hidden&&g.$('planSection').hidden);
   assert.equal(g.$('crewRows').querySelector('.crewInvite'),null);
   assert.doesNotMatch(JSON.stringify(entries),/example.invalid|#invite/);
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
  a.$('trips').children[1].click();await wait();
  assert.equal(a.$('tiles').checked,false);
  assert.equal(a.$('reuseBoat').hidden,false);
  a.$('reuseBoat').selectedIndex=1;a.$('reuseBoat').dispatchEvent(new a.form.ownerDocument.defaultView.Event('change'));
  assert.equal(a.$('crewRows').querySelector('input').value,'Guest One');
  assert.equal(a.form.elements.boatModel.value,'Oceanis 40');
  assert.equal(a.form.elements.notes.value,'');
  // A person's own tracks are asked for by the state the trip list gave, and only those may be kept by the browser.
  const own=a.calls.filter(p=>p.startsWith('api/track?'));
  assert.ok(own.length&&own.every(p=>new URLSearchParams(p.split('?')[1]).get('v')===trip.count+'-'+(p.includes('Leg+2')?second:trip).latest),own.join(' '));
  assert.deepEqual([...new Set(a.kept)].sort(),[...new Set(own)].sort());
  // A service one release behind refuses the new address: the page asks the plain way and still draws every leg.
  oldService=true;
  const o=await page('admin');
  try{
   for(let i=0;i<40&&!/Recorded legs/.test(o.$('overviewStats').textContent);i++)await wait();
   assert.match(o.$('overviewStats').textContent,/Recorded legs\s*[23]/);
   assert.ok(o.calls.some(p=>p.startsWith('api/track?')&&/[?&]v=/.test(p))&&o.calls.some(p=>p.startsWith('api/track?')&&!/[?&]v=/.test(p)));
  }finally{o.close();oldService=false}
  // A leg whose last point is an hour old may still be growing: it is read from the service every time.
  underWay=true;
  const r=await page('admin');
  try{
   for(let i=0;i<40&&!/Recorded legs/.test(r.$('overviewStats').textContent);i++)await wait();
   const asked=r.calls.filter(p=>p.startsWith('api/track?'));
   assert.ok(asked.some(p=>p.includes('Leg+2'))&&asked.filter(p=>p.includes('Leg+2')).every(p=>!/[?&]v=/.test(p)),asked.join(' '));
   assert.ok(asked.some(p=>!p.includes('Leg+2')&&/[?&]v=/.test(p))&&r.kept.every(p=>!p.includes('Leg+2')));
  }finally{r.close();underWay=false}
  const c=await page('member',false,'?view=1');
  try{assert.ok(!c.calls.some(p=>p.includes('owner=')))}finally{c.close()}
 }finally{a.close()}
 entries=[];shared=false;
 const t=await page('admin');
 try{
  t.$('boatCrew').click();
  t.form.elements.boatLength.value='12';t.form.elements.boat.value='Little Mia';t.form.elements.notes.value='Leg one only';
  t.$('invitedCrew').value=invited.crewRef;t.$('invitedCrew').onchange();
  assert.equal(t.$('crewRows').querySelector('input').value,'Sailor');
  assert.match(t.$('crewRows').textContent,/Pending/);
  assert.equal(t.calls.includes('api/invite'),false);
  const role=t.$('crewRows').querySelector('select');
  assert.deepEqual([...role.options].map(n=>n.textContent),['Crew','Skipper / Instructor']);
  role.value='Skipper';
  t.form.elements.crewMood.value='All smiles';
  t.form.elements.crewMoment.value='Everybody saw the whales!';
  t.$('tripName').value='Canaries';
  const legs=t.$('tripLegs').querySelectorAll('input');
  assert.equal(legs.length,2,'Only recorded voyages can be grouped');
  assert.ok(legs[0].checked&&legs[0].disabled);legs[1].click();
  t.form.requestSubmit();await wait();
  assert.equal(entries.length,2);const [first,next]=entries;
  assert.equal(first.row.sailingTrip.name,'Canaries');
  assert.equal(next.row.sailingTrip.id,first.row.sailingTrip.id);
  assert.equal(next.row.notes,'');assert.equal(next.row.date,'2026-01-02');
  assert.equal(next.row.crew[0].name,'Sailor');
  assert.equal(next.row.crew[0].crewRef,invited.crewRef);
  assert.equal(first.row.crew[0].crewRef,invited.crewRef);
  invited.status='accepted';invited.memberId=2;
  t.$('refreshCrew').click();await wait();assert.match(t.$('crewRows').textContent,/Accepted/);assert.equal(next.row.confirmed,false);
  t.$('overviewTab').click();await wait();
  assert.equal(t.$('tripFilter').options.length,2);
  t.$('tripFilter').value=first.row.sailingTrip.id;t.$('tripFilter').onchange();await wait();
  const card=t.$('routes').querySelector('.adventure');
  assert.equal(t.$('routes').children.length,1);
  assert.equal(card.querySelector('h2').textContent,'Trip on Little Mia');
  assert.match(card.textContent,/Sailor/);
  assert.match(card.textContent,/All smiles/);assert.match(card.textContent,/Everybody saw the whales!/);
  assert.doesNotMatch(card.textContent,/Leg one only|Skipper|Instructor|test.invalid/);
  assert.equal(card.querySelectorAll('.legLink').length,2);
  assert.equal(card.querySelector('details').open,false);
  assert.equal(next.row.crewMoment,'');
  assert.equal(card.querySelectorAll('.crewFace').length,1);
  shared=true;
  const viewer=await page('member');
  try{
   viewer.$('overviewTab').click();await wait();
   assert.match(viewer.$('routes').textContent,/Everybody saw the whales/);
   assert.doesNotMatch(viewer.$('routes').textContent,/Leg one only|Skipper|Instructor|test.invalid/);
   assert.equal(viewer.$('routes').querySelector('.momentEdit'),null);
  }finally{viewer.close();shared=false}
  t.$('trips').children[1].click();await wait();
  assert.equal(t.$('tripName').value,'Canaries');
  t.form.elements.boatLength.value='';t.form.elements.boatLength.oninput();
  t.form.elements.crewMood.value='In sync';t.form.elements.notes.value='Own notes';t.form.elements.boat.value='Updated boat';
  t.form.ownerDocument.defaultView.confirm=()=>false;
  t.form.requestSubmit();await wait();assert.equal(entries[0].row.boat,'Little Mia');
  assert.equal(entries[1].row.notes,'');
  t.form.ownerDocument.defaultView.confirm=()=>true;
  t.form.requestSubmit();await wait();
  assert.equal(entries[0].row.notes,'Leg one only');assert.equal(entries[0].row.boat,'Updated boat');
  assert.equal(entries[1].row.notes,'Own notes');
  assert.ok(entries.every(e=>!e.row.small),'Clear the previous derived under-24 flag across the group');
  assert.equal(entries[0].row.crewMoment,'Everybody saw the whales!');
  t.$('overviewTab').click();await wait();
  assert.equal(t.$('routes').querySelector('h2').textContent,'Trip on Updated boat');
  t.$('routes').querySelector('[aria-label="Next crew moment"]').click();await wait();
  assert.match(t.$('routes').textContent,/In sync/);
  t.$('routes').querySelectorAll('.legLink')[1].click();await wait();
  assert.equal(t.$('replayView').hidden,false);
  t.$('tripLegs').querySelector('input:not(:disabled)').click();t.form.requestSubmit();await wait();
  assert.ok(entries.every(e=>!e.row.sailingTrip));assert.equal(entries[0].row.notes,'Leg one only');
 }finally{t.close()}
 entries=[];hasTracks=false;invited.status='pending';
 const start=await page('admin');
 try{
  start.$('newAdventure').click();
  const f=start.$('planForm');
  assert.equal(start.$('planDialog').open,true);
  f.elements.namedItem('name').value='Winter voyage';
  f.elements.start.value='2027-01-03';f.elements.end.value='2027-01-01';
  f.requestSubmit();await wait();assert.equal(plans.length,0);
  f.elements.end.value='2027-01-07';
  f.elements.boat.value='Little Mia';
  start.$('planInvited').value=invited.crewRef;start.$('planInvited').onchange();
  f.requestSubmit();await wait();assert.equal(plans.length,1);
  assert.equal(entries.length,0);assert.equal(plans[0].row.crew[0].crewRef,invited.crewRef);
  assert.match(start.$('planList').textContent,/Winter voyage/);
 }finally{start.close()}
 hasTracks=true;
 const edit=await page('admin'),stale=await page('admin');
 try{
  edit.$('planList').querySelector('.editPlan').click();
  const f=edit.$('planForm');
  assert.equal(f.elements.boat.value,'Little Mia');
  f.elements.namedItem('name').value='Atlantic week';
  f.requestSubmit();await wait();assert.equal(plans[0].row.name,'Atlantic week');
  stale.$('planList').querySelector('.editPlan').click();
  stale.$('planForm').requestSubmit();await wait();
  assert.ok(stale.$('planDialog').open);assert.equal(plans[0].row.name,'Atlantic week');
  edit.$('planList').querySelector('.copyPlan').click();
  assert.equal(f.elements.start.value,'');assert.equal(f.elements.boat.value,'Little Mia');
  assert.equal(f.elements.namedItem('name').value,'');
  edit.$('cancelPlan').click();
  edit.$('planList').querySelector('.editPlan').click();
  const id=plans[0].id;
  assert.equal(edit.$('planTracks').querySelectorAll('input').length,2);
  edit.$('planTracks').querySelector('input').click();
  f.requestSubmit();await wait();
  assert.equal(plans.length,0);assert.equal(entries.length,1);assert.equal(entries[0].row.sailingTrip.id,id);
  assert.match(edit.$('routes').textContent,/Trip on Little Mia/);
  assert.equal(entries[0].row.confirmed,false);
  // Edit trip opens the trip's own form, over the page. What one leg holds is still edited on that leg.
  edit.$('routes').querySelector('.editAdventure').click();await wait();
  assert.ok(edit.$('planDialog').open);assert.equal(edit.$('planTitle').textContent,'Edit trip');assert.equal(f.elements.boat.value,'Little Mia');
  assert.equal(edit.$('planTracks').querySelectorAll('input:checked').length,1);edit.$('cancelPlan').click();
  edit.$('routes').querySelector('.legLink').click();await wait();edit.$('boatCrew').click();await wait();
  edit.$('tripEditor').open=true;edit.form.elements.notes.value='One leg';
  edit.form.requestSubmit();await wait();assert.equal(entries[0].row.sailingTrip.id,id);assert.equal(entries[0].row.notes,'One leg');
  edit.$('tripName').value='';edit.form.requestSubmit();await wait();
  assert.equal(entries[0].row.sailingTrip,null);assert.equal(entries[0].row.notes,'One leg');
 }finally{edit.close();stale.close()}
 console.log('PASS: plan before GPS, dates, reuse, sync, conflicts, linking and one-leg updates');
 console.log('PASS: grouped voyages, boat and crew, overview, detaching legs');
 console.log('PASS: migration, independent browsers, concurrent edits, guest scope and revocation');
})().catch(e=>{console.error(e);process.exitCode=1});
