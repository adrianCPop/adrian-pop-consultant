// Tracks of a trip that is already in the logbook. The logged line keeps its figures: the tracks draw the route and add no miles.
const {until,run,assert}=require('./ui_harness.cjs');
const gpx=(day,name,lat=37.9,n=90,step=60000)=>'<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>'+name+'</name><trkseg>'+Array.from({length:n},(_,i)=>`<trkpt lat="${(lat+i*.0015*step/60000).toFixed(6)}" lon="23.7"><time>${new Date(Date.parse(day+'T08:00:00Z')+i*step).toISOString()}</time></trkpt>`).join('')+'</trkseg></trk></gpx>';
const file=(name,text)=>({name,size:text.length,text:async()=>text});
run('tracks join the trip already logged, draw its route and add no miles',async({page})=>{
  const p=await page();await until('sign in',()=>!p.$('auth').hidden);await p.auth('adrian');
  await until('ready',()=>!p.$('boatCrew').disabled);
  const w=p.$('auth').ownerDocument.defaultView,f=()=>p.$('pastForm').elements,legs=()=>w.eval('Passport.data().legs');
  const pick=(...files)=>{p.$('message').textContent='';const input=p.$('routeFiles');Object.defineProperty(input,'files',{value:files,configurable:true});Object.defineProperty(input,'value',{value:'',writable:true,configurable:true});input.dispatchEvent(new w.Event('change',{bubbles:true}))};
  const said=re=>until('message '+re,()=>re.test(p.text('message')));

  // 1. A week logged by hand, years ago.
  p.$('logbookTab').click();await until('logbook',()=>!p.$('logbookPage').hidden);
  p.$('addPast').click();f().start.value='2022-06-04';f().end.value='2022-06-10';f().namedItem('boat').value='First';f().miles.value='270';f().days.value='6';
  f().from.value='Alimos';f().to.value='Alimos';f().role.value='Crew';p.$('pastForm').requestSubmit();await until('saved',()=>!p.$('pastDialog').open);
  const logged=()=>legs().find(l=>l.past),before=w.eval('Passport.totals(Passport.data().legs)');
  assert.equal(logged().confirmed,270);

  // 2. Three files at once: two from that week, one from a day with no logged trip.
  const a=gpx('2022-06-05','Morning Activity'),b=gpx('2022-06-06','Morning Row',37.2),c=gpx('2018-01-01','Somewhere else');
  pick(file('a.gpx',a),file('b.gpx',b),file('c.gpx',c));
  await said(/^2 tracks now draw the route of 1 logged trip\. No miles were added\. Left out: c\.gpx \(no logged trip on 1 Jan 2018\)\.$/);
  const route=()=>legs().filter(l=>l.covered);
  assert.equal(route().length,2);assert.ok(route().every(l=>l.covered===logged().leg&&!l.counts&&l.distance===0&&l.gps>0&&l.adventure.name==='Alimos · 4 Jun 2022'));
  assert.equal(new Set(route().map(l=>l.adventure.id)).size,1,'One trip holds both tracks');
  assert.equal(logged().row.leads,true);assert.equal(logged().counts,true);
  const after=w.eval('Passport.totals(Passport.data().legs)');
  assert.equal(after.total,before.total,'No miles were added');assert.equal(after.days,before.days);
  assert.ok(!legs().some(l=>l.title==='Somewhere else'),'A track that fits no logged trip is not sent');

  // 3. The logbook shows one trip, with its route inside and nothing to confirm.
  const card=()=>[...p.$('logbookPage').querySelectorAll('.tripCard')].find(n=>/First/.test(n.textContent));
  await until('card',()=>card()&&/Logbook · route from GPS/.test(card().textContent));
  assert.match(card().querySelector('.tripMiles').textContent,/270 NM/);
  assert.equal([...card().querySelectorAll('.state')].filter(n=>n.textContent==='Route only · no added mileage').length,2);
  assert.ok(![...card().querySelectorAll('button')].some(x=>x.textContent==='Confirm'),'A route asks for no confirmation');
  assert.ok(![...p.$('logbookPage').querySelectorAll('.tripCard')].some(n=>n!==card()&&/Morning Activity|Morning Row/.test(n.textContent)),'The tracks have no card of their own');
  assert.doesNotMatch(p.$('logbookPage').textContent,/not confirmed by you yet/);
  assert.doesNotMatch(p.$('logbookPage').textContent,/covers the same days/);

  // 4. The same files again change nothing.
  pick(file('a.gpx',a),file('b.gpx',b));
  await said(/^2 tracks now draw the route of 1 logged trip\. No miles were added\.$/);
  assert.equal(route().length,2);assert.equal(legs().filter(l=>!l.past&&/Morning (Activity|Row)/.test(l.title)).length,2);
  assert.equal(w.eval('Passport.totals(Passport.data().legs)').total,before.total);

  // 5. The route opens as a trip with a map.
  [...card().querySelectorAll('button')].find(x=>x.textContent==='Open the route on the map').click();
  await until('trip page',()=>p.$('dashboard').dataset.page==='trip'&&/Alimos · 4 Jun 2022/.test(p.text('roomTitle')));

  // 6. The choice can be turned round, and back, where the question is asked.
  p.$('logbookTab').click();await until('logbook again',()=>!p.$('logbookPage').hidden&&card());
  [...card().querySelectorAll('button')].find(x=>x.textContent==='Let the recordings count').click();
  await until('asked',()=>/covers the same days/.test(p.$('logbookPage').textContent));
  assert.equal(logged().counts,false);assert.equal(route().length,0);
  [...p.$('logbookPage').querySelectorAll('button')].find(x=>x.textContent==='Same trip, keep my figures').click();
  await until('kept',()=>logged().counts&&route().length===2);
  assert.equal(w.eval('Passport.totals(Passport.data().legs)').total,before.total);
});

run('a failure on the way never leaves a track counting beside its logged trip',async({page})=>{
  const p=await page();await until('sign in',()=>!p.$('auth').hidden);await p.auth('adrian');
  await until('ready',()=>!p.$('boatCrew').disabled);
  const w=p.$('auth').ownerDocument.defaultView,f=()=>p.$('pastForm').elements,legs=()=>w.eval('Passport.data().legs'),total=()=>w.eval('Passport.totals(Passport.data().legs).total');
  const pick=(...files)=>{p.$('message').textContent='';const input=p.$('routeFiles');Object.defineProperty(input,'files',{value:files,configurable:true});Object.defineProperty(input,'value',{value:'',writable:true,configurable:true});input.dispatchEvent(new w.Event('change',{bubbles:true}))};
  const said=re=>until('message '+re,()=>re.test(p.text('message')));
  const real=w.fetch,calls=[];let fail=()=>false;
  w.fetch=(path,opt)=>{calls.push(path);return fail(path)?Promise.reject(new w.TypeError('Failed to fetch')):real(path,opt)};
  const sent=name=>calls.filter(c=>c==='api/'+name).length;

  p.$('logbookTab').click();await until('logbook',()=>!p.$('logbookPage').hidden);
  p.$('addPast').click();f().start.value='2022-06-04';f().end.value='2022-06-10';f().namedItem('boat').value='First';f().miles.value='270';f().days.value='6';
  f().from.value='Alimos';f().to.value='Alimos';f().role.value='Crew';p.$('pastForm').requestSubmit();await until('saved',()=>!p.$('pastDialog').open);
  const logged=()=>legs().find(l=>l.past&&l.row.start==='2022-06-04'),before=total(),route=()=>legs().filter(l=>l.covered);
  const a=gpx('2022-06-05','Morning Activity'),b=gpx('2022-06-06','Morning Row',37.2),big=gpx('2022-06-07','Long day',36.5,4500,5000),d=gpx('2022-06-08','Afternoon',36.9);

  // 1. The logged trip cannot be marked: nothing is sent.
  fail=path=>path==='api/experience-save';
  pick(file('a.gpx',a));await said(/^No track was sent, and nothing changed: /);
  assert.equal(sent('upload'),0);assert.ok(!legs().some(l=>l.title==='Morning Activity'));assert.equal(total(),before);

  // 2. The connection drops in the middle of a long file. What arrived is already the route of the trip, and counts nothing.
  let uploads=0;fail=path=>path==='api/upload'&&++uploads===2;
  pick(file('big.gpx',big));await said(/Left out: big\.gpx \(sent in part, choose it again to finish: /);
  assert.equal(logged().row.leads,true);assert.equal(total(),before,'The part that arrived adds nothing');
  assert.equal(route().length,1);

  // 3. The same file again finishes it. The same file twice in one go is one track.
  fail=()=>false;
  pick(file('big.gpx',big),file('copy.gpx',big),file('a.gpx',a));await said(/^2 tracks now draw the route of 1 logged trip\. No miles were added\.$/);
  assert.equal(route().length,2);assert.equal(total(),before);
  const group=()=>[...new Set(route().map(l=>l.adventure?.id))];
  assert.equal(group().length,1);

  // 4. The boat of the logged trip is renamed. A later track still joins the same route.
  await w.eval('Passport.savePast')([{id:logged().leg,version:logged().version,row:{...logged().row,boat:'Renamed'}}]);
  pick(file('b.gpx',b));await said(/^1 track now draws the route of 1 logged trip\. No miles were added\.$/);
  assert.equal(route().length,3);assert.equal(group().length,1,'One trip holds the route');assert.ok(group()[0]);

  // 5. The recordings count for a while, then one more track: the same trip holds it, and the logged line leads again.
  const first=group()[0];
  await w.eval('Passport.savePast')([{id:logged().leg,version:logged().version,row:{...logged().row,leads:false}}]);
  assert.equal(route().length,0);
  pick(file('d.gpx',d));await said(/^1 track now draws the route of 1 logged trip\. No miles were added\.$/);
  assert.equal(route().length,4);assert.deepEqual(group(),[first]);assert.equal(total(),before);

  // 6. The logged trip becomes a passage inside another trip: the form says so, and the save goes through.
  const card=()=>[...p.$('logbookPage').querySelectorAll('.tripCard')].find(n=>/Renamed/.test(n.textContent));
  await until('card',()=>card());
  [...card().querySelectorAll('button')].find(x=>x.textContent==='Edit').click();await until('form',()=>p.$('pastDialog').open);
  f().passageOnly.checked=true;f().passageOnly.dispatchEvent(new w.Event('change',{bubbles:true}));f().planned.value='70';
  p.$('pastForm').requestSubmit();await until('saved',()=>!p.$('pastDialog').open);
  assert.equal(logged().row.passageOnly,true);assert.ok(!logged().row.leads);assert.equal(route().length,0);
  w.fetch=real;
});
