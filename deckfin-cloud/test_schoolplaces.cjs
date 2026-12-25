// A school trip, stage 2, in the real page: who runs it sets its boats, places and price, a student asks for a place,
// gets one on a boat, and reads what the school recorded as received. Deckfin takes no money.
const {until,run,assert}=require('./ui_harness.cjs');
run('a school trip: boats and places, a sign-up, a place, recorded payments',async({page})=>{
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

  // A school with an admin (who owns the trip) and a student, made through the service as the page would.
  await until('asked',()=>a.calls.includes('api/schools'));await quiet(a);
  const made=await post(a,'adrian','school-create',{name:'Blue Water School',me:'Adrian'}),school=made.schools[0].id,PLAN='723e4567-e89b-42d3-a456-426614174000';
  await post(a,'adrian','logbook',{entries:[],plan:{id:PLAN,version:0,row:{name:'Summer in the Azores',start:'2027-07-03',end:'2027-07-10',from:'Horta',to:'Ponta Delgada',boat:'Demo Breeze',crew:[{name:'Adrian',role:'Skipper'}]}}});
  await post(a,'adrian','school-trip',{school,id:PLAN,on:true});
  const link=(await post(a,'adrian','school-invite',{school,name:'Bob Mate',roles:['student']})).link;
  const b=await page();await until('sign in b',()=>!b.$('auth').hidden);await b.auth('bob');await until('ready b',()=>!b.$('dashboard').hidden);await quiet(b);
  await post(b,'bob','school-join',{invite:link.split('=')[1]});
  await win(a).eval('Passage.sync()');await win(a).eval('School.load()');await win(a).eval('School.show()');await until('school',()=>!a.$('schoolPage').hidden);await quiet(a);

  // 1. Nothing is offered until who runs the trip says so. The form starts from the boat of the plan.
  tab(a,'season');assert.ok(cardOf(a,'Summer in the Azores'));
  assert.doesNotMatch(cardOf(a,'Summer').textContent,/places taken|Sign-ups/);
  press(cardOf(a,'Summer'),'Set up places');
  assert.equal(a.text('schoolDialogTitle'),'Boats, places and price');
  const form=()=>a.$('schoolDialogBody').querySelector('form'),named=n=>form().querySelector('[name="'+n+'"]');
  assert.equal(named('boatName').value,'Demo Breeze');assert.equal(named('open').checked,false);
  assert.deepEqual([...named('lead').options].map(o=>o.textContent),['Not chosen yet','Adrian'],'A boat is led by who teaches, never by a student');
  assert.match(form().textContent,/Every student of Blue Water School will see the card of this trip/);
  assert.match(form().textContent,/Deckfin records what the school received\. It takes no money\./);
  // A price that is no whole number is refused before anything is sent.
  named('price').value='7.5';form().requestSubmit();
  await until('whole number',()=>/whole number/.test(a.text('schoolDialogMsg')));
  assert.ok(!a.calls.includes('api/school-offer'));
  named('price').value='790';named('deposit').value='900';form().requestSubmit();
  await until('deposit within the price',()=>/it cannot be more/.test(a.text('schoolDialogMsg')));
  assert.ok(!a.calls.includes('api/school-offer'));
  named('deposit').value='200';named('berths').value='1';named('open').checked=true;
  press(form(),'Add a boat');
  const boats=()=>[...form().querySelectorAll('fieldset.schoolBoat')];
  assert.equal(boats().length,2);
  boats()[1].querySelector('[name=boatModel]').value='Oceanis 40';boats()[1].querySelector('[name=berths]').value='2';
  form().requestSubmit();
  await until('offered',()=>!dialog(a).open&&/2 boats · 0 of 3 places taken · 790 EUR, deposit 200 EUR/.test(cardOf(a,'Summer').textContent));
  assert.match(cardOf(a,'Summer').textContent,/Sign-ups open/);

  // 2. The student sees the card, with the price and the places left, and asks for a place after reading what the school will see.
  await win(b).eval('School.load()');await win(b).eval('School.show()');await until('student school',()=>!b.$('schoolPage').hidden);await quiet(b);tab(b,'season');
  await until('card for the student',()=>cardOf(b,'Summer in the Azores'));
  assert.match(cardOf(b,'Summer').textContent,/3 places left · 790 EUR, deposit 200 EUR/);
  assert.ok(!find(cardOf(b,'Summer'),'Places and payments')&&!find(cardOf(b,'Summer'),'Open the trip'));
  press(cardOf(b,'Summer'),'Ask for a place');
  assert.equal(b.text('schoolDialogTitle'),'Ask for a place?');
  assert.match(b.$('schoolDialogBody').textContent,/The school will see your name on the list of this trip/);
  assert.ok(!b.calls.includes('api/school-ask'),'Nothing is sent before the answer');
  inDialog(b,'Ask for a place');
  await until('asked for it',()=>!dialog(b).open&&/You asked for a place\. The school will answer\./.test(cardOf(b,'Summer').textContent));
  // Withdrawing is asked once more, takes the name off, and the way to ask is there again.
  press(cardOf(b,'Summer'),'Withdraw');assert.equal(b.text('schoolDialogTitle'),'Withdraw from this trip?');inDialog(b,'Withdraw');
  await until('withdrawn',()=>!dialog(b).open&&find(cardOf(b,'Summer'),'Ask for a place')&&!/You asked/.test(cardOf(b,'Summer').textContent));
  press(cardOf(b,'Summer'),'Ask for a place');inDialog(b,'Ask for a place');
  await until('asked again',()=>!dialog(b).open&&find(cardOf(b,'Summer'),'Withdraw'));

  // 3. Who runs the trip finds the question under Today, and gives a place on a boat that has room.
  await win(a).eval('School.load()');await quiet(a);tab(a,'today');
  await until('waiting for an answer',()=>/Bob Mate asks for a place on Summer in the Azores/.test(body(a).textContent));
  press(body(a),'Open the list');
  await until('trip of the school',()=>/Back to the season/.test(body(a).textContent)&&/Asking for a place/.test(body(a).textContent));
  press(lineOf(a,'Bob Mate'),'Give a place');
  assert.equal(a.text('schoolDialogTitle'),'A place for Bob Mate');
  const pick=a.$('schoolDialogBody').querySelector('select');
  assert.deepEqual([...pick.options].map(o=>o.textContent),['Demo Breeze · 1 place free','Oceanis 40, name to confirm · 2 places free']);
  pick.value=pick.options[0].value;inDialog(a,'Give the place');
  await until('aboard',()=>!dialog(a).open&&/Aboard.*Bob Mate.*Demo Breeze/.test(body(a).textContent));
  assert.doesNotMatch(body(a).textContent,/Asking for a place/);

  // 4. Boats: who leads and how full. Payments: recorded step by step, and said to be a record only.
  press(body(a),'Boats');
  assert.match(body(a).textContent,/Demo Breeze.*1 of 1 places taken.*Oceanis 40, name to confirm.*0 of 2 places taken/);
  press(body(a),'Payments');
  assert.match(body(a).textContent,/Received 0 of 790 EUR/);assert.match(body(a).textContent,/Deckfin records what the school received\. It takes no money\./);
  assert.match(lineOf(a,'Bob Mate').textContent,/Nothing yet\. Deposit of 200 EUR first/);
  press(lineOf(a,'Bob Mate'),'Deposit received');
  await until('deposit',()=>/Deposit received, 590 EUR left/.test(lineOf(a,'Bob Mate').textContent));
  await until('keyboard stays with the person',()=>win(a).document.activeElement?.textContent==='Rest received');
  assert.match(body(a).textContent,/Received 200 of 790 EUR/);
  press(lineOf(a,'Bob Mate'),'Rest received');
  await until('all paid',()=>/All paid/.test(lineOf(a,'Bob Mate').textContent));
  press(lineOf(a,'Bob Mate'),'Undo');
  await until('undone',()=>/Deposit received, 590 EUR left/.test(lineOf(a,'Bob Mate').textContent));
  // A refusal of the service is said on the page: someone with a recorded payment is not taken off.
  press(body(a),'People');press(lineOf(a,'Bob Mate'),'Take off');
  assert.equal(a.text('schoolDialogTitle'),'Take Bob Mate off this trip?');inDialog(a,'Take off');
  await until('refused',()=>/A payment is recorded for this person\. Clear it first\./.test(a.text('schoolDialogMsg')));inDialog(a,'Keep');

  // 5. The student reads their own place and what is left to pay. Nothing about anyone else, no list, no payments page.
  await win(b).eval('School.load()');await quiet(b);
  await until('place read',()=>/You have a place on Demo Breeze\. Deposit received, 590 EUR left\./.test(cardOf(b,'Summer').textContent));
  assert.match(cardOf(b,'Summer').textContent,/You pay the school directly/);
  assert.ok(!find(cardOf(b,'Summer'),'Withdraw')&&!find(cardOf(b,'Summer'),'Ask for a place'));
  assert.doesNotMatch(body(b).textContent,/Payments|Adrian asks|Open the list/);

  // 6. Back in the season, sign-ups are closed from the same form. A save made on an old reading is not lost and not
  // forced through: the form is drawn again from what stands now.
  press(body(a),'Back to the season');assert.ok(cardOf(a,'Summer'));
  assert.equal(win(a).document.activeElement?.textContent,'Places and payments','Back where the person came from');
  press(cardOf(a,'Summer'),'Places and payments');press(body(a),'Boats, places and price');
  assert.equal(named('price').value,'790');assert.equal(boats().length,2);assert.equal(named('open').checked,true);
  const read=async()=>(await (await win(a).fetch('api/schools',{})).json()).schools.find(x=>x.id===school),held=(await read()).trips[0],offer=held.offer;
  await post(a,'adrian','school-offer',{school,host:held.owner,id:PLAN,version:offer.version,open:true,price:810,deposit:200,currency:'EUR',boats:offer.fleet.map(({id,name,model,berths,lead})=>({id,name,model,berths,lead}))});
  named('open').checked=false;form().requestSubmit();
  await until('read again',()=>/Someone else changed this trip meanwhile/.test(a.text('schoolDialogMsg'))&&named('price').value==='810');
  assert.equal(named('open').checked,true,'The form shows what stands now');
  named('open').checked=false;form().requestSubmit();
  await until('closed',()=>!dialog(a).open&&/Sign-ups closed/.test(body(a).textContent)&&/810 EUR/.test(body(a).textContent));

  // 6b. An instructor who does not run the trip reads the boats and the names, and nothing about payments.
  await post(a,'adrian','school-roles',{school,member:(await read()).people.find(p=>p.name==='Bob Mate').id,roles:['instructor','student']});
  await win(b).eval('School.load()');await quiet(b);
  await until('places for staff',()=>find(cardOf(b,'Summer'),'Places'));
  assert.ok(!find(cardOf(b,'Summer'),'Places and payments'));
  press(cardOf(b,'Summer'),'Places');
  await until('list for staff',()=>/Back to the season/.test(body(b).textContent)&&/Aboard.*Bob Mate/.test(body(b).textContent));
  assert.ok(find(body(b),'Boats')&&!find(body(b),'Payments')&&!find(body(b),'Boats, places and price')&&!find(body(b),'Take off'));
  assert.doesNotMatch(body(b).textContent,/Deposit|EUR left|Received/);

  // 7. A service of the previous release knows no places: the page offers none.
  const w=win(a),real=w.fetch;
  w.fetch=async(path,opt)=>{
    const r=await real(path,opt);
    if(path!=='api/schools')return r;
    const j=await r.json();for(const s of j.schools)for(const t of s.trips)delete t.offer;
    return new Response(JSON.stringify(j),{status:200,headers:{'Content-Type':'application/json'}});
  };
  await w.eval('School.load()');await quiet(a);
  await until('season again',()=>cardOf(a,'Summer'));
  assert.ok(!find(cardOf(a,'Summer'),'Places and payments')&&!find(cardOf(a,'Summer'),'Set up places'));
  assert.ok(find(cardOf(a,'Summer'),'Open the trip'));
  w.fetch=real;await quiet(a);await quiet(b);
});
