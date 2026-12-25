// A school trip, stage 3, in the real page: after the trip has left, who runs it confirms the miles of a person aboard.
// The person reads it with the instructor's name and adds it to their own logbook. Nothing is written there for them,
// and every place that shows it says that it is not an RYA certificate.
const {until,run,assert}=require('./ui_harness.cjs');
run('a school trip: miles confirmed by the school, added by the person to their own logbook',async({page})=>{
  const a=await page();await until('sign in',()=>!a.$('auth').hidden);await a.auth('adrian');
  await until('ready',()=>!a.$('boatCrew').disabled);
  const win=p=>p.$('auth').ownerDocument.defaultView,body=p=>p.$('schoolBody'),dialog=p=>p.$('schoolDialog');
  const find=(root,text)=>[...root.querySelectorAll('button')].find(b=>b.textContent===text);
  const press=(root,text)=>{const b=find(root,text);assert.ok(b,'Button: '+text);b.click()};
  const inDialog=(p,text)=>press(p.$('schoolDialogBody'),text),tab=(p,name)=>[...p.$('schoolTabs').children].find(b=>b.dataset.school===name).click();
  const quiet=async p=>{for(let n=-1;n!==p.calls.length;){n=p.calls.length;await new Promise(r=>setTimeout(r,300))}};
  const post=(p,mail,name,data)=>win(p).fetch('api/'+name,{method:'POST',headers:{'Content-Type':'application/json','X-Deckfin':'1'},body:JSON.stringify({account:mail+'@example.invalid',...data})}).then(async r=>{const j=await r.json();assert.equal(r.status,200,name+': '+JSON.stringify(j));return j});
  const cardOf=(p,name)=>[...body(p).querySelectorAll('.schoolTrip')].find(n=>n.textContent.includes(name));
  const lineOf=(p,name)=>[...body(p).querySelectorAll('li')].find(n=>n.textContent.includes(name));
  const iso=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10),RYA=/not an RYA certificate/i;

  // A school trip with one student aboard, made through the service as the page would. Then it leaves.
  await until('asked',()=>a.calls.includes('api/schools'));await quiet(a);
  const made=await post(a,'adrian','school-create',{name:'Blue Water School',me:'Adrian'}),school=made.schools[0].id,PLAN='823e4567-e89b-42d3-a456-426614174000';
  const row={name:'Summer in the Azores',start:iso(20),end:iso(27),from:'Horta',to:'Ponta Delgada',boat:'Demo Breeze',crew:[{name:'Adrian',role:'Skipper'}]};
  await post(a,'adrian','logbook',{entries:[],plan:{id:PLAN,version:0,row}});
  await post(a,'adrian','school-trip',{school,id:PLAN,on:true});
  const link=(await post(a,'adrian','school-invite',{school,name:'Bob Mate',roles:['student']})).link;
  const b=await page();await until('sign in b',()=>!b.$('auth').hidden);await b.auth('bob');await until('ready b',()=>!b.$('dashboard').hidden);await quiet(b);
  await post(b,'bob','school-join',{invite:link.split('=')[1]});
  const read=async()=>(await (await win(a).fetch('api/schools',{})).json()).schools.find(x=>x.id===school),host=(await read()).trips[0].owner;
  const set=await post(a,'adrian','school-offer',{school,host,id:PLAN,version:0,open:true,price:300,deposit:0,currency:'EUR',boats:[{name:'Demo Breeze',model:'',berths:4,lead:''}]});
  const fleet=set.schools[0].trips[0].offer.fleet,bob=(await read()).people.find(p=>p.name==='Bob Mate').id;
  await post(a,'adrian','school-place',{school,host,id:PLAN,member:bob,state:'in',boat:fleet[0].id});
  const plans=(await (await win(a).fetch('api/logbook',{})).json()).plans.find(p=>p.id===PLAN);
  await post(a,'adrian','logbook',{entries:[],plan:{id:PLAN,version:plans.version,row:{...row,start:iso(-9),end:iso(-2)}}});
  // A second trip, still ahead, where the same student asks for a place.
  const NEXT='923e4567-e89b-42d3-a456-426614174000';
  await post(a,'adrian','logbook',{entries:[],plan:{id:NEXT,version:0,row:{name:'Autumn in Madeira',start:iso(40),end:iso(47),from:'Funchal',to:'Porto Santo',boat:'Second Wind',crew:[{name:'Adrian',role:'Skipper'}]}}});
  await post(a,'adrian','school-trip',{school,id:NEXT,on:true});
  await post(a,'adrian','school-offer',{school,host,id:NEXT,version:0,open:true,price:0,deposit:0,currency:'EUR',boats:[{name:'Second Wind',model:'',berths:4,lead:''}]});
  await post(b,'bob','school-ask',{school,host,id:NEXT,on:true});
  await win(a).eval('Passage.sync()');await win(a).eval('School.load()');await win(a).eval('School.show()');await until('school',()=>!a.$('schoolPage').hidden);await quiet(a);

  // 1. Today says whose miles wait, and leads to the list. Nothing is sent before the miles are given.
  tab(a,'today');
  await until('owed',()=>/Miles to confirm/.test(body(a).textContent)&&/Bob Mate has no confirmed miles on Summer in the Azores/.test(body(a).textContent));
  // What the school owes comes before what it is asked.
  assert.deepEqual([...body(a).querySelectorAll('h2')].map(n=>n.textContent).slice(0,2),['Miles to confirm','Waiting for an answer']);
  assert.match(body(a).textContent,/Bob Mate asks for a place on Autumn in Madeira/);
  press(lineOf(a,'Bob Mate has no confirmed miles'),'Confirm miles');
  await until('the list',()=>/Back to the season/.test(body(a).textContent)&&find(body(a),'Sign off')?.getAttribute('aria-pressed')==='true');
  assert.match(lineOf(a,'Bob Mate').textContent,/Demo Breeze · Miles not confirmed yet · No skill marked yet/);
  assert.match(body(a).textContent,/Each person adds their confirmed miles to their own logbook\. Nothing is written there for them\./);assert.match(body(a).textContent,RYA);
  find(lineOf(a,'Bob Mate'),'Confirm miles').focus();press(lineOf(a,'Bob Mate'),'Confirm miles');
  assert.equal(a.text('schoolDialogTitle'),'Confirm the miles of Bob Mate');
  const form=()=>a.$('schoolDialogBody').querySelector('form'),named=n=>form().querySelector('[name="'+n+'"]');
  assert.match(form().textContent,RYA);assert.equal(named('days').value,'8','The days of the trip, to be corrected');assert.equal(named('role').value,'Crew');
  assert.equal(named('all'),null,'Nobody else on the boat');
  form().requestSubmit();
  await until('miles first',()=>/Enter the miles sailed/.test(a.text('schoolDialogMsg')));
  named('miles').value='126.5';named('days').value='1.5';form().requestSubmit();
  await until('whole days',()=>/whole number/.test(a.text('schoolDialogMsg')));
  assert.ok(!a.calls.includes('api/school-miles'));
  named('days').value='6';named('night').value='4';named('tidal').checked=true;form().requestSubmit();
  await until('confirmed',()=>!dialog(a).open&&/126\.5 NM, 6 sea days, 4 h at night, as crew, tidal, confirmed by Adrian on /.test(lineOf(a,'Bob Mate').textContent));
  assert.ok(find(lineOf(a,'Bob Mate'),'Change miles')&&find(lineOf(a,'Bob Mate'),'Take back'));
  await until('keyboard stays with the person',()=>lineOf(a,'Bob Mate').contains(win(a).document.activeElement));
  // The skills seen on the water, on the same line: one sheet, saved with only what changed.
  find(lineOf(a,'Bob Mate'),'Skills').focus();press(lineOf(a,'Bob Mate'),'Skills');
  assert.equal(a.text('schoolDialogTitle'),'Skills of Bob Mate');
  const sheet=()=>a.$('schoolDialogBody').querySelector('form'),level=n=>sheet().querySelector('[name="'+n+'"]');
  assert.equal(sheet().querySelectorAll('select').length,10);assert.match(sheet().textContent,RYA);
  assert.deepEqual([...level('tacking').options].map(o=>o.textContent),['Not yet','Practised','On their own']);
  const before=a.calls.length;sheet().requestSubmit();
  await until('nothing to save',()=>!dialog(a).open);assert.ok(!a.calls.slice(before).includes('api/school-skills'),'An untouched sheet sends nothing');
  press(lineOf(a,'Bob Mate'),'Skills');level('tacking').value='1';level('reefing').value='2';sheet().requestSubmit();
  await until('marked',()=>!dialog(a).open&&/2 of 10 skills marked/.test(lineOf(a,'Bob Mate').textContent));
  press(lineOf(a,'Bob Mate'),'Skills');assert.deepEqual([level('tacking').value,level('reefing').value,level('gybing').value],['1','2','0'],'The sheet opens with what stands');inDialog(a,'Cancel');
  tab(a,'today');assert.doesNotMatch(body(a).textContent,/Miles to confirm/);
  tab(a,'season');assert.match(cardOf(a,'Summer').textContent,/1 of 1 with confirmed miles/);

  // 2. The person reads it on the card of the trip, with the name of who confirmed. Their logbook holds nothing of it yet.
  await win(b).eval('School.load()');await win(b).eval('School.show()');await until('school b',()=>!b.$('schoolPage').hidden);await quiet(b);
  tab(b,'season');
  await until('told',()=>cardOf(b,'Summer')&&/Adrian confirmed 126\.5 NM, 6 sea days, 4 h at night, as crew, tidal\./.test(cardOf(b,'Summer').textContent));
  assert.match(cardOf(b,'Summer').textContent,/They are not in your logbook until you add them\./);assert.match(cardOf(b,'Summer').textContent,RYA);
  assert.match(cardOf(b,'Summer').textContent,/You pay the school directly/,'A price with no deposit is still paid to the school');
  assert.ok(!find(body(b),'Sign off')&&!find(cardOf(b,'Summer'),'Places'),'A student has no list to open');
  b.$('logbookTab').click();
  await until('notice',()=>!b.$('logbookReview').hidden&&/Blue Water School confirmed 126\.5 NM for you on Summer in the Azores/.test(b.text('reviewList')));
  assert.match(b.text('reviewList'),/6 sea days as crew, by Adrian\. It is not in your logbook yet\./);assert.match(b.text('reviewList'),RYA);
  assert.doesNotMatch(b.text('history'),/126|Azores|Demo Breeze/,'Nothing was written into the logbook');
  // From the card in the school: the form of a past trip opens with what was confirmed, and the person saves it as their own.
  await win(b).eval('School.show()');tab(b,'season');press(cardOf(b,'Summer'),'Add to my logbook');
  await until('form',()=>b.$('pastDialog').open&&!b.$('logbookPage').hidden);
  const f=b.$('pastForm').elements;
  assert.equal(b.text('pastTitle'),'Trip confirmed by Blue Water School');
  assert.deepEqual([f.start.value,f.end.value,f.boat.value,f.from.value,f.to.value,f.role.value,f.days.value,f.miles.value,f.night.value,f.tidal.checked],[iso(-9),iso(-2),'Demo Breeze','Horta','Ponta Delgada','Crew','6','126.5','4',true]);
  assert.ok(b.$('nextPast').hidden);assert.match(b.$('pastMark').textContent,/Adrian of Blue Water School confirmed these figures/);assert.match(b.$('pastMark').textContent,RYA);
  f.small.checked=true;b.$('pastForm').requestSubmit();
  await until('saved',()=>!b.$('pastDialog').open&&/Confirmed by Adrian, Blue Water School: 126\.50 NM, 6 sea days, as crew\. Not an RYA certificate\./.test(b.text('history')));
  assert.doesNotMatch(b.text('history'),/Your line says/);
  await until('no notice left',()=>!/Blue Water School confirmed/.test(b.text('reviewList')));
  await win(b).eval('School.show()');tab(b,'season');
  await until('in the logbook',()=>/They are in your logbook\./.test(cardOf(b,'Summer').textContent)&&!find(cardOf(b,'Summer'),'Add to my logbook'));

  // The Passport holds what the school said: the miles of the trip and the skills, with who saw them.
  await win(b).eval('Passport.reload()');b.$('passportTab').click();
  await until('record',()=>!b.$('schoolRecord').hidden&&/Reefing/.test(b.text('schoolRecordBody')));
  assert.match(b.text('schoolRecordBody'),/Blue Water School126\.50 NM confirmed on 1 trip/);assert.match(b.text('schoolRecordBody'),/confirmed by Adrian · in your logbook/);
  assert.deepEqual([...b.$('schoolRecordBody').querySelectorAll('.skillList')[1].children].map(n=>n.textContent),['Tackingseen by Adrian on Summer in the AzoresPractised','Reefingseen by Adrian on Summer in the AzoresOn your own']);
  assert.match(b.$('schoolRecord').textContent,/stays yours if you leave the school/);assert.match(b.$('schoolRecord').textContent,RYA);
  assert.ok(a.$('schoolRecord').hidden,'Nothing to show for someone no school said anything about');

  // 3. The line is the person's: they change it, the mark stays and says both figures.
  b.$('logbookTab').click();await until('logbook',()=>!b.$('logbookPage').hidden);
  for(const d of b.$('history').querySelectorAll('details'))d.open=true;
  press(b.$('history'),'Edit');await until('edit',()=>b.$('pastDialog').open&&f.miles.value==='126.5');
  f.miles.value='140';b.$('pastForm').requestSubmit();
  await until('both figures',()=>!b.$('pastDialog').open&&/Confirmed by Adrian, Blue Water School: 126\.50 NM, 6 sea days, as crew\. Your line says 140\.00 NM, 6 sea days, as crew\./.test(b.text('history')));
  press(b.$('history'),'Edit');await until('plain form',()=>b.$('pastDialog').open);assert.equal(b.$('pastMark'),null,'An ordinary edit says nothing about a school');b.$('pastDialog').close();

  // 4. The school takes its word back: the person's line and its miles stay, the mark goes.
  tab(a,'season');press(cardOf(a,'Summer'),'Places and payments');press(body(a),'Sign off');
  press(lineOf(a,'Bob Mate'),'Take back');
  assert.equal(a.text('schoolDialogTitle'),'Take back the confirmation of Bob Mate?');assert.match(a.$('schoolDialogBody').textContent,/Their logbook keeps what they wrote in it/);
  inDialog(a,'Take back');
  await until('taken back',()=>!dialog(a).open&&/Miles not confirmed yet/.test(lineOf(a,'Bob Mate').textContent)&&find(lineOf(a,'Bob Mate'),'Confirm miles'));
  await win(b).eval('Passport.reload()');
  await until('mark gone',()=>!/Confirmed by Adrian/.test(b.text('history'))&&/140/.test(b.text('history')));

  // 5. Confirmed again while the person's line stands: the logbook asks whether it is the same trip, and marks that line. Nothing is counted twice.
  press(lineOf(a,'Bob Mate'),'Confirm miles');named('miles').value='126.5';named('days').value='';form().requestSubmit();
  await until('days are asked',()=>/whole number/.test(a.text('schoolDialogMsg')));
  named('days').value='6';form().requestSubmit();await until('again',()=>!dialog(a).open&&/126\.5 NM/.test(lineOf(a,'Bob Mate').textContent));
  await win(b).eval('Passport.reload()');
  await until('asked',()=>/You logged these days already\. If it is the same trip, mark your line/.test(b.text('reviewList')));
  const asked=()=>[...b.$('reviewList').querySelectorAll('.reviewItem')].find(n=>/Blue Water School confirmed/.test(n.textContent)),same=[...asked().querySelectorAll('button')].map(n=>n.textContent);
  assert.equal(same.length,2);assert.match(same[0],/^It is my trip: .*, 140 NM$/);assert.equal(same[1],'Add as another trip');
  // From the card of the school the same choice is reached: no form opens over a trip that is already there.
  await win(b).eval('School.load()');await win(b).eval('School.show()');tab(b,'season');press(cardOf(b,'Summer'),'Add to my logbook');
  await until('the choice',()=>!b.$('logbookPage').hidden&&b.$('logbookReview').open);assert.ok(!b.$('pastDialog').open);
  press(asked(),same[0]);
  await until('marked',()=>/Confirmed by Adrian, Blue Water School: 126\.50 NM/.test(b.text('history'))&&!/Blue Water School confirmed/.test(b.text('reviewList')));
  assert.equal(b.$('history').querySelectorAll('.tripCard').length,1,'Still one trip');

  // 6. The trip is moved to a later day while a confirmation stands. Nothing new is confirmed before it leaves again,
  // and who runs the trip can still take the school's word back.
  const moved=(await (await win(a).fetch('api/logbook',{})).json()).plans.find(p=>p.id===PLAN);
  await post(a,'adrian','logbook',{entries:[],plan:{id:PLAN,version:moved.version,row:{...row,start:iso(20),end:iso(27)}}});
  await win(a).eval('School.load()');await quiet(a);
  await until('not left any more',()=>lineOf(a,'Bob Mate')&&!find(lineOf(a,'Bob Mate'),'Change miles'));
  assert.match(lineOf(a,'Bob Mate').textContent,/126\.5 NM/);
  assert.ok(find(lineOf(a,'Bob Mate'),'Take back')&&!find(lineOf(a,'Bob Mate'),'Skills'));
  press(lineOf(a,'Bob Mate'),'Take back');inDialog(a,'Take back');
  await until('taken back, and nothing left to sign off',()=>!dialog(a).open&&!find(body(a),'Sign off')&&!/126\.5 NM/.test(body(a).textContent)&&/Aboard.*Bob Mate/.test(body(a).textContent));
});
