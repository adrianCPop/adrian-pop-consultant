// A trip in Your trips whose route was sailed on a logged trip shows the photos of that logged trip, for their owner only,
// and takes its cover from them.
const {until,run,tiny,assert}=require('./ui_harness.cjs');
run('a sailed trip shows the photos of its logbook trip',async({page})=>{
  const p=await page();await until('sign in',()=>!p.$('auth').hidden);await p.auth('adrian');
  await until('ready',()=>!p.$('boatCrew').disabled);
  const w=p.$('auth').ownerDocument.defaultView,doc=w.document,legs=()=>w.eval('Passport.data().legs'),shots=()=>w.eval('Passport.data().tripPhotos');
  await w.eval('Passport.reload()');
  // The logged trip of the days of Winter in the Canaries keeps its own figures, so the recordings become its route.
  const sailed=legs().filter(l=>l.adventure?.name==='Winter in the Canaries'&&!l.past),days=sailed.map(l=>l.date).sort();
  assert.ok(sailed.length,'The demo trip has recorded legs');
  const row={start:days[0],end:days.at(-1),boat:'Little Mia',boatModel:'',boatLength:12,from:'San Miguel',to:'San Miguel',role:'Skipper',days:2,miles:60,planned:0,night:0,tidal:false,small:true,overnight:false,separate:false,notes:'',page:null,leads:true,included:false};
  await w.eval('api("experience-save",{account:user.email,entries:'+JSON.stringify([{id:null,version:0,row}])+'}).then(()=>Passport.reload())');
  const past=legs().find(l=>l.past&&l.row.leads);
  assert.ok(past&&legs().some(l=>l.covered===past.leg&&l.adventure?.name==='Winter in the Canaries'),'The recordings are the route of the logged trip');
  const real=w.fetch,calls=[];let fail=null;
  w.fetch=async(path,opt)=>{
    calls.push(path);
    if(fail&&path==='api/'+fail.name)return new Response(JSON.stringify({error:fail.error}),{status:fail.status,headers:{'Content-Type':'application/json'}});
    return real(path,opt);
  };
  const tile=name=>[...p.$('tripGrid').querySelectorAll('.tripTile')].find(n=>n.textContent.includes(name));
  const box=()=>p.$('room').querySelector('.roomLogbook'),strip=()=>box().querySelector('.tripPhotos'),thumbs=()=>[...strip().querySelectorAll('.tripShots button')];
  const press=(root,text)=>[...root.querySelectorAll('button')].find(b=>b.textContent===text);
  const photo=n=>new w.File([new w.Uint8Array([...tiny,n])],'IMG_'+n+'.jpg',{type:'image/jpeg'});
  const pick=(...files)=>{
    press(strip(),thumbs().length?'Add photos':'+ Add photos').click();
    const input=doc.querySelector('input[data-for=tripPhotos]');
    Object.defineProperty(input,'files',{value:files,configurable:true});
    Object.defineProperty(input,'value',{value:'',writable:true,configurable:true});
    input.onchange({target:input});
  };

  // 1. In the trip, under Memories, the logged trip has its place: said to be the owner's own, with the way to add.
  await until('tiles',()=>tile('Winter in the Canaries'));
  tile('Winter in the Canaries').click();await until('trip',()=>!p.$('roomHead').hidden&&p.text('roomTitle')==='Winter in the Canaries');
  p.$('memoriesTab').click();await until('memories',()=>p.$('overview').dataset.section==='memories');
  await until('logbook part',()=>box()&&!box().hidden);
  assert.match(box().querySelector('h3').textContent,/^From your logbook/);
  assert.match(box().querySelector('.hint').textContent,/Only you can see these/);
  assert.equal(strip().dataset.trip,past.leg);
  assert.ok(press(strip(),'+ Add photos'));

  // 2. Photos added here are photos of the logged trip. They show here and on its card in the Logbook.
  pick(photo(1),photo(2));
  await until('two here',()=>thumbs().length===2);
  assert.deepEqual(shots().map(x=>x.trip),[past.leg,past.leg]);
  assert.equal(strip().querySelector('[role=status]').textContent,'2 photos added. Only you can see them.');
  assert.equal(w.eval('Together.room().photos.length'),0,'They are not photos of the shared trip');

  // 3. Opened from the trip, a photo can become its cover. The person is told who will see it, and can say no.
  const view=()=>doc.querySelector('dialog.tripView'),asked=[];let answer=false;
  w.confirm=text=>{asked.push(text);return answer};
  thumbs()[1].click();await until('viewer',()=>view()?.open);
  const use=()=>press(view(),'Use as cover');
  assert.ok(use()&&!use().hidden,'The owner of the trip is offered the cover');
  use().click();
  assert.deepEqual(asked,['Use this photo as the cover of Winter in the Canaries? Everyone with access to the trip will see it.']);
  assert.ok(!calls.includes('api/trip-photo-cover'),'Nothing is sent after a no');
  // A refusal is said in the viewer.
  answer=true;fail={name:'trip-photo-cover',status:409,error:'This trip has reached its limit of photos'};
  use().click();await until('refused',()=>view().querySelector('[role=alert]').textContent==='This trip has reached its limit of photos');
  fail=null;use().click();
  await until('cover set',()=>w.eval('Together.room().cover'));
  const room=w.eval('Together.room()');
  assert.equal(room.photos.length,1);assert.equal(room.cover,room.photos[0].id);assert.equal(room.photos[0].private,false);
  assert.equal(view().querySelector('[role=status]').textContent,'This photo is now the cover. It is shared in the trip.');
  assert.ok(view().open,'The viewer stays where it was');
  assert.equal(shots().length,2,'The photo stays on the logged trip');
  press(view(),'Close').click();
  assert.equal(doc.activeElement,thumbs()[1],'The place in the page goes back to the photo, in the trip');
  assert.ok(p.$('roomCover').getAttribute('src').includes(room.cover),'The trip shows its new cover');

  // 4. On the card in the Logbook the same photo opens without the cover button: there is no trip around it.
  p.$('logbookTab').click();await until('logbook',()=>!p.$('logbookPage').hidden);
  const card=[...doc.querySelectorAll('.tripCard')].find(c=>c.querySelector('.tripPhotos')?.dataset.trip===past.leg);card.open=true;
  assert.equal(card.querySelectorAll('.tripShots button').length,2,'The same photos on the card in the Logbook');
  card.querySelector('.tripShots button').click();await until('viewer again',()=>view().open);
  assert.ok(use().hidden,'No cover button outside a trip');
  press(view(),'Close').click();

  // 4b. The part belongs to this trip and to its owner. Another trip of the same person, a trip seen as crew, and a leg
  // that is someone else's recording show nothing of the logbook.
  const here=w.eval('Together.room()'),draw=r=>w.TripPhotosInRoom(r);
  w.eval('window.TripPhotosInRoom=r=>TripPhotos.inRoom(r)');
  draw({...here,id:'00000000-0000-4000-8000-000000000000'});assert.ok(box().hidden,'Not on another trip');
  draw({...here,access:'crew'});assert.ok(box().hidden,'Not for someone who is crew on it');
  draw(here);assert.ok(!box().hidden);
  const route=legs().filter(l=>l.covered===past.leg);for(const l of route)l.own=false;
  draw(here);assert.ok(box().hidden,'Not from a recording that is someone else\'s');
  for(const l of route)l.own=true;draw(here);assert.ok(!box().hidden);

  // 4c. Someone who opens the trip before the logbook was read still gets the part, once it arrives.
  const late=await page(p.jar),lw=late.$('auth').ownerDocument.defaultView,lreal=lw.fetch;let release;
  const held=new Promise(r=>{release=r});
  lw.fetch=async(path,opt)=>{if(path==='api/passport')await held;return lreal(path,opt)};
  const ltile=()=>[...late.$('tripGrid').querySelectorAll('.tripTile')].find(n=>n.textContent.includes('Winter in the Canaries'));
  await until('late tiles',()=>ltile());ltile().click();
  await until('late trip',()=>!late.$('roomHead').hidden&&late.text('roomTitle')==='Winter in the Canaries');
  late.$('memoriesTab').click();
  const lbox=()=>late.$('room').querySelector('.roomLogbook');
  assert.ok(!lbox()||lbox().hidden,'Nothing before the logbook is read');
  release();await until('part after the logbook arrives',()=>lbox()&&!lbox().hidden&&lbox().querySelectorAll('.tripShots button').length===2);
  lw.fetch=lreal;

  // 5. A service of the previous release knows no trip photos: the part is not shown. And once the recordings count
  // for themselves again, the trip is no longer the route of the logged one, so it shows nothing of it.
  doc.querySelector('nav[aria-label=Main] button').click();await until('tiles again',()=>tile('Winter in the Canaries'));
  tile('Winter in the Canaries').click();await until('trip again',()=>!p.$('roomHead').hidden&&p.text('roomTitle')==='Winter in the Canaries');
  assert.ok(!box().hidden&&thumbs().length===2);
  w.fetch=async(path,opt)=>{
    const r=await real(path,opt);
    if(path!=='api/passport')return r;
    const {tripPhotos,...old}=await r.json();
    return new Response(JSON.stringify(old),{status:200,headers:{'Content-Type':'application/json'}});
  };
  await w.eval('Passport.reload()');
  assert.ok(box().hidden,'No logbook part on a service of the previous release');
  w.fetch=real;await w.eval('Passport.reload()');
  assert.ok(!box().hidden,'Back with a service that knows them');
  const now=legs().find(l=>l.leg===past.leg);
  await w.eval('api("experience-save",{account:user.email,entries:'+JSON.stringify([{id:now.leg,version:now.version,row:{...now.row,leads:false}}])+'}).then(()=>Passport.reload())');
  assert.ok(box().hidden,'A trip that is not the route of a logged trip shows nothing from the logbook');
});
