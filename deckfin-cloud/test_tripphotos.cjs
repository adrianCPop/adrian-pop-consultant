// A past trip in the logbook keeps its photos: added on its card, opened, removed. Only its owner ever sees them.
const {until,run,tiny,assert}=require('./ui_harness.cjs');
run('a past trip keeps its photos',async({page})=>{
  const p=await page();await until('sign in',()=>!p.$('auth').hidden);await p.auth('adrian');
  await until('ready',()=>!p.$('boatCrew').disabled);
  const w=p.$('auth').ownerDocument.defaultView,doc=w.document,shots=()=>w.eval('Passport.data().tripPhotos');
  const card=name=>[...doc.querySelectorAll('.tripCard')].find(c=>c.querySelector('summary').textContent.includes(name));
  p.$('logbookTab').click();await until('logbook',()=>!p.$('logbookPage').hidden&&doc.querySelector('.tripCard'));
  // Two trips from the paper logbook, as the person would have typed them.
  const past=(start,end,from,to)=>({id:null,version:0,row:{start,end,boat:'Demo Breeze',boatModel:'',boatLength:12,from,to,role:'Skipper',days:6,miles:309,planned:0,night:0,tidal:false,small:true,overnight:false,separate:false,notes:'',page:null}});
  await w.eval('api("experience-save",{account:user.email,entries:'+JSON.stringify([past('2024-03-10','2024-03-15','Lagos','Cascais'),past('2025-10-19','2025-10-24','Varna','Varna'),past('2023-05-01','2023-05-06','Split','Hvar')])+'}).then(()=>Passport.reload())');
  await until('past trips',()=>card('Lagos – Cascais')&&card('Varna'));
  const box=name=>card(name).querySelector('.tripPhotos'),thumbs=name=>[...box(name).querySelectorAll('.tripShots button')];
  const press=(root,text)=>[...root.querySelectorAll('button')].find(b=>b.textContent===text);
  const said=name=>box(name).querySelector('[role=status]').textContent;
  const photo=n=>new w.File([new w.Uint8Array([...tiny,n])],'IMG_'+n+'.jpg',{type:'image/jpeg'});
  // A camera photo: the moment it was taken is written at its start.
  const dated=(n,when,zone)=>{
    const b=Buffer.alloc(200),text=(at,s)=>b.write(s+'\0',at,'latin1'),tag=(at,id,type,count,value)=>{b.writeUInt16LE(id,at);b.writeUInt16LE(type,at+2);b.writeUInt32LE(count,at+4);b.writeUInt32LE(value,at+8)};
    b.write('II',0);b.writeUInt16LE(42,2);b.writeUInt32LE(8,4);b.writeUInt16LE(1,8);tag(10,0x8769,4,1,30);
    b.writeUInt16LE(zone?2:1,30);tag(32,0x9003,2,20,100);text(100,when);if(zone){tag(44,0x9011,2,7,130);text(130,zone)}
    const head=Buffer.alloc(12);head.writeUInt16BE(0xFFD8,0);head.writeUInt16BE(0xFFE1,2);head.writeUInt16BE(b.length+8,4);head.write('Exif\0\0',6,'latin1');
    return new w.File([new w.Uint8Array([...head,...b,...tiny.slice(2),n])],'IMG_'+n+'.jpg',{type:'image/jpeg'});
  };
  const real=w.fetch,calls=[],bodies=[];let fail=null,hold=null;
  w.fetch=async(path,opt)=>{
    calls.push(path);
    if(opt?.body instanceof w.Blob)bodies.push(Buffer.from(new Uint8Array(await opt.body.arrayBuffer())).toString('latin1'));
    if(hold&&path===hold.path)await hold.wait;
    if(fail&&path==='api/'+fail.name&&!(fail.times!==undefined&&fail.times--<=0))return new Response(JSON.stringify({error:fail.error}),{status:fail.status,headers:{'Content-Type':'application/json'}});
    return real(path,opt);
  };
  const pick=(name,...files)=>{
    press(box(name),thumbs(name).length?'Add photos':'+ Add photos').click();
    const input=doc.querySelector('input[data-for=tripPhotos]');
    Object.defineProperty(input,'files',{value:files,configurable:true});
    Object.defineProperty(input,'value',{value:'',writable:true,configurable:true});
    input.onchange({target:input});
  };
  const uploads=()=>calls.filter(c=>c==='api/trip-photo-upload').length;

  // 1. Every past trip offers the place for its photos. A recorded trip keeps its photos in Memories, so it has none here.
  assert.equal(shots().length,0);
  card('Lagos – Cascais').open=true;
  assert.ok(press(box('Lagos – Cascais'),'+ Add photos'),'An empty trip invites the first photos');
  assert.equal(thumbs('Lagos – Cascais').length,0);
  assert.ok(box('Varna'),'Each past trip has its own place');
  const recorded=[...doc.querySelectorAll('.tripCard')].filter(c=>!c.querySelector('.tripPhotos'));
  assert.ok(recorded.length,'A trip that is not a past entry has no photo box here');

  // 2. Two photos go in one after the other. The button waits meanwhile, and the card stays open.
  let open;hold={path:'api/trip-photo-upload',wait:new Promise(r=>open=r)};
  pick('Lagos – Cascais',photo(1),photo(2));
  await until('first on its way',()=>uploads()===1);
  assert.equal(said('Lagos – Cascais'),'Adding photo 1 of 2…');
  assert.ok(press(box('Lagos – Cascais'),'+ Add photos').disabled,'No second batch while one is going in');
  assert.ok(w.eval('Passport.busy()'),'The page does not reload itself in the middle of it');
  open();hold=null;
  await until('both shown',()=>thumbs('Lagos – Cascais').length===2);
  assert.equal(said('Lagos – Cascais'),'2 photos added. Only you can see them.');
  assert.equal(uploads(),2);
  assert.ok(card('Lagos – Cascais').open,'The card stays open');
  const trip=shots()[0].trip;
  assert.ok(bodies.every(b=>b.includes('"trip":"'+trip+'"')&&b.includes('"taken":null')),'Each photo names its trip');
  assert.ok(thumbs('Lagos – Cascais')[0].querySelector('img').getAttribute('src').startsWith('api/trip-photo?id='+shots()[0].id+'&size=thumb'));
  assert.equal(thumbs('Lagos – Cascais')[0].getAttribute('aria-label'),'Open photo 1 of 2');
  assert.equal(box('Varna').querySelectorAll('.tripShots button').length,0,'Another trip does not show them');
  assert.match(card('Lagos – Cascais').querySelector('summary').textContent,/2 photos/);

  // 3. The same photo again is said, not added twice. A new one beside it goes in.
  pick('Lagos – Cascais',photo(2),photo(3));
  await until('third shown',()=>thumbs('Lagos – Cascais').length===3);
  assert.equal(said('Lagos – Cascais'),'1 photo added. 1 already here. Only you can see them.');

  // 4. A refusal names the file and what the service said. The button works again.
  // After a refusal that asking again cannot change, the rest of the batch is not sent.
  fail={name:'trip-photo-upload',status:409,error:'This trip has reached its limit of photos'};
  let sent=uploads();
  pick('Lagos – Cascais',photo(4),photo(5),photo(6));
  await until('refused',()=>/Not added/.test(said('Lagos – Cascais')));
  assert.equal(said('Lagos – Cascais'),'0 photos added. Not added: IMG_4.jpg: This trip has reached its limit of photos. 2 not tried.');
  assert.equal(uploads(),sent+1);
  assert.ok(!press(box('Lagos – Cascais'),'Add photos').disabled);
  assert.equal(thumbs('Lagos – Cascais').length,3);
  // A photo this browser cannot read does not stop the ones after it. A long list of refusals stays short.
  fail={name:'trip-photo-upload',status:400,error:'Invalid photo'};
  pick('Lagos – Cascais',photo(4),photo(5),photo(6),photo(7),photo(8));
  await until('five refused',()=>/and 2 more/.test(said('Lagos – Cascais')));
  assert.equal(said('Lagos – Cascais'),'0 photos added. Not added: IMG_4.jpg: Invalid photo; IMG_5.jpg: Invalid photo; IMG_6.jpg: Invalid photo and 2 more.');
  // The service takes so many photos a minute. A long batch waits a little and goes on by itself.
  w.eval('TripPhotos.retryAfter=5');
  fail={name:'trip-photo-upload',status:429,error:'Too many photos at once. Try again in a minute.',times:2};sent=uploads();
  pick('Varna',dated(1,'2025:10:21 14:30:00','+01:00'),dated(2,'2025:10:20 09:00:00'));
  await until('went on after the pause',()=>thumbs('Varna').length===2);
  assert.equal(said('Varna'),'2 photos added. Only you can see them.');
  assert.equal(uploads(),sent+4);
  fail=null;
  // When a photo was taken is read from the photo: with its zone when the camera wrote one, as the camera's clock when not.
  const when=x=>+x.match(/"taken":(\d+)/)[1];
  assert.deepEqual(bodies.slice(-4).map(when),[Date.UTC(2025,9,21,13,30),Date.UTC(2025,9,21,13,30),Date.UTC(2025,9,21,13,30),Date.UTC(2025,9,20,9)]);
  assert.deepEqual(shots().filter(x=>x.trip!==trip).map(x=>x.taken),[Date.UTC(2025,9,20,9),Date.UTC(2025,9,21,13,30)],'They stand in the order they were taken');
  // What was said about one batch goes when the next one starts.
  assert.equal(said('Lagos – Cascais'),'');
  // The photos went in but the logbook could not be read again: said, and the buttons are not left waiting.
  fail={name:'passport',status:503,error:'Busy. Try again.',times:1};
  pick('Varna',photo(9));
  await until('said',()=>/could not be read again/.test(said('Varna')));
  assert.equal(said('Varna'),'1 photo added. Only you can see them. The logbook could not be read again (Busy. Try again.). Reload the page to see them.');
  assert.ok([...doc.querySelectorAll('.addShots')].every(b=>!b.disabled),'Nothing stays locked');
  assert.ok(!w.eval('TripPhotos.busy()'));
  fail=null;await w.eval('Passport.reload()');
  await until('third on the other trip',()=>thumbs('Varna').length===3);

  // 5. A photo opens large, with the way to its neighbours.
  const view=()=>doc.querySelector('dialog.tripView'),ids=()=>shots().filter(x=>x.trip===trip).map(x=>x.id);
  assert.ok(!view(),'The viewer is made when it is first needed');
  thumbs('Lagos – Cascais')[0].click();
  await until('viewer',()=>view()?.open);
  const img=()=>view().querySelector('img').getAttribute('src'),line=()=>view().querySelector('.hint').textContent;
  assert.equal(img(),'api/trip-photo?id='+ids()[0]+'&size=full');assert.equal(line(),'1 of 3');
  assert.ok(press(view(),'Previous').disabled&&!press(view(),'Next').disabled);
  press(view(),'Next').click();assert.equal(line(),'2 of 3');assert.equal(img(),'api/trip-photo?id='+ids()[1]+'&size=full');
  view().dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));assert.equal(line(),'3 of 3');
  assert.ok(press(view(),'Next').disabled);
  view().dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));assert.equal(line(),'2 of 3');
  // With Alt or Cmd an arrow is the browser's own: back and forward.
  for(const held of ['altKey','metaKey','ctrlKey'])view().dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',[held]:true,bubbles:true}));
  assert.equal(line(),'2 of 3');
  // The date of a photo stands beside its number.
  press(view(),'Close').click();thumbs('Varna')[0].click();
  assert.equal(line(),'1 of 3 · 20 Oct 2025');
  press(view(),'Close').click();
  assert.equal(doc.activeElement,thumbs('Varna')[0],'The place in the page goes back to the photo that was open');
  thumbs('Lagos – Cascais')[1].click();assert.equal(line(),'2 of 3');

  // 6. Removing a photo shows its neighbour. A refusal is said inside the viewer, where the person is looking.
  fail={name:'trip-photo-delete',status:404,error:'Photo not found'};
  press(view(),'Remove photo').click();
  await until('refusal shown',()=>view().querySelector('[role=alert]').textContent==='Photo not found');
  assert.equal(ids().length,3);fail=null;
  const [first,second,third]=ids();
  press(view(),'Remove photo').click();
  await until('second gone',()=>ids().length===2);
  assert.deepEqual(ids(),[first,third]);
  await until('neighbour shown',()=>line()==='2 of 2');
  assert.equal(view().querySelector('[role=alert]').textContent,'');
  assert.equal(view().querySelector('[role=status]').textContent,'Photo removed.','Said where the person is');
  assert.equal(thumbs('Lagos – Cascais').length,2);
  press(view(),'Remove photo').click();await until('third gone',()=>ids().length===1&&line()==='1 of 1');
  press(view(),'Remove photo').click();await until('all gone',()=>ids().length===0);
  await until('viewer closed',()=>!view().open);
  assert.equal(thumbs('Lagos – Cascais').length,0);
  assert.ok(press(box('Lagos – Cascais'),'+ Add photos'));
  assert.ok(!/photo/.test(card('Lagos – Cascais').querySelector('summary').textContent));
  assert.equal(said('Lagos – Cascais'),'3 photos removed.','Said on the card once it can be heard again');

  // 6b. The viewer closed before the answer came: nothing opens again by itself, and the card says what happened.
  let go;hold={path:'api/trip-photo-delete',wait:new Promise(r=>go=r)};
  const asked=()=>calls.filter(c=>c==='api/trip-photo-delete').length,before=asked();
  thumbs('Varna')[0].click();press(view(),'Remove photo').click();
  await until('asked',()=>asked()===before+1);
  press(view(),'Close').click();go();hold=null;
  await until('removed',()=>thumbs('Varna').length===2);
  assert.ok(!view().open,'The viewer stays closed');
  assert.equal(said('Varna'),'Photo removed.');

  // 6d. A trip that joins an adventure takes its photos along. The page says where they went.
  pick('Split – Hvar',photo(20));
  await until('one on the third trip',()=>thumbs('Split – Hvar').length===1);
  const row=[...doc.querySelectorAll('button')].filter(b=>b.textContent==='Add to trip').map(b=>b.parentNode.parentNode).find(n=>/Split/.test(n.textContent));
  assert.ok(row,'The past trip can be added to an adventure');
  press(row,'Add to trip').click();
  p.$('moveForm').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
  await until('moved',()=>!card('Split – Hvar'));
  assert.equal(p.$('pastStatus').textContent,'Added to the trip. Its photos are in Memories there, marked Only me.');
  assert.equal(shots().length,2,'No photo is left behind on a trip that is gone');

  // 6c. A trip that becomes a passage only, with no miles of its own, still shows the photos it holds. It takes no new ones.
  const varna=w.eval('Passport.data().legs').find(l=>l.past&&l.row.start==='2025-10-19');
  await w.eval('api("experience-save",{account:user.email,entries:'+JSON.stringify([{id:varna.leg,version:varna.version,row:{...varna.row,passageOnly:true,days:0,start:'2025-10-21',end:'2025-10-22'}}])+'}).then(()=>Passport.reload())');
  const held=[...doc.querySelectorAll('.tripPhotos')].find(n=>n.dataset.trip===varna.leg);
  assert.ok(held,'The photos of a passage are still on a card');
  assert.equal(held.querySelectorAll('.tripShots button').length,2);
  assert.ok(!held.querySelector('.addShots'));
  assert.match(held.closest('.tripCard').querySelector('summary').textContent,/2 photos/);

  // 7. A service that does not know trip photos yet: nothing is offered that could not be kept.
  w.fetch=async(path,opt)=>{
    const r=await real(path,opt);
    if(path!=='api/passport')return r;
    const {tripPhotos,...old}=await r.json();
    return new Response(JSON.stringify(old),{status:200,headers:{'Content-Type':'application/json'}});
  };
  await w.eval('Passport.reload()');
  assert.ok(card('Lagos – Cascais')&&!doc.querySelector('.tripPhotos'),'No photo box on a service of the previous release');
});
