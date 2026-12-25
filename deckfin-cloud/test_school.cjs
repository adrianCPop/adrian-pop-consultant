// A sailing school in the real page: the administrator of Deckfin creates it, a person joins by a link,
// a trip goes to the school only after its owner is told who will see it, and leaving is one press.
const {until,run,assert}=require('./ui_harness.cjs');
run('a school: create, invite, join, give a trip, take it back, leave',async({page})=>{
  const a=await page();await until('sign in',()=>!a.$('auth').hidden);await a.auth('adrian');
  await until('ready',()=>!a.$('boatCrew').disabled);
  const body=p=>p.$('schoolBody'),press=(root,text)=>{const b=[...root.querySelectorAll('button')].find(b=>b.textContent===text);assert.ok(b,'Button: '+text);b.click()};
  const dialog=p=>p.$('schoolDialog'),inDialog=(p,text)=>press(p.$('schoolDialogBody'),text),tab=(p,name)=>[...p.$('schoolTabs').children].find(b=>b.dataset.school===name).click();
  const quiet=async p=>{for(let n=-1;n!==p.calls.length;){n=p.calls.length;await new Promise(r=>setTimeout(r,300))}};

  // 1. No school yet: no tab. Only the administrator of Deckfin is offered to create one.
  await until('asked',()=>a.calls.includes('api/schools'));await quiet(a);
  assert.ok(a.$('schoolTab').hidden);assert.ok(!a.$('schoolNew').hidden);
  a.$('accountTab').click();a.$('schoolCreate').click();assert.ok(dialog(a).open);
  const [name,me]=a.$('schoolDialogBody').querySelectorAll('input');name.value='Blue Water School';me.value='Adrian';
  a.$('schoolDialogBody').querySelector('form').requestSubmit();
  await until('created',()=>!dialog(a).open&&!a.$('schoolPage').hidden&&a.text('schoolName')==='Blue Water School');
  assert.equal(a.$('dashboard').dataset.page,'school');assert.ok(!a.$('schoolTab').hidden);assert.equal(a.$('schoolTab').getAttribute('aria-pressed'),'true');
  assert.ok(a.$('settingsPage').hidden&&a.$('overview').hidden);
  assert.match(a.text('schoolRole'),/Admin/);assert.match(body(a).textContent,/Adrian · you.*Admin.*adrian@example\.invalid/);

  // 2. An invitation is a link for one person, with a name and roles.
  press(body(a),'Invite a person');
  const form=a.$('schoolDialogBody').querySelector('form'),roles=[...form.querySelectorAll('input[type=checkbox]')];
  assert.deepEqual(roles.filter(b=>b.checked).map(b=>b.value),['student'],'A student unless said otherwise');
  form.querySelector('input[name=name]').value='Bob Mate';
  for(const b of roles)b.checked=false;form.requestSubmit();
  await until('refused',()=>/at least one role/.test(a.text('schoolDialogMsg')));
  roles.find(b=>b.value==='instructor').checked=true;form.requestSubmit();
  const link=await until('link',()=>a.$('schoolDialogBody').querySelector('input[readonly]')?.value);
  assert.match(link,/#school=/);assert.match(a.$('schoolDialogBody').textContent,/Works once, for 7 days\. They can create an account or use the one they have\./);
  inDialog(a,'Done');assert.match(body(a).textContent,/Invited.*Bob Mate.*Instructor.*link not opened yet/);

  // 3. The link says which school invites. With an account, the person is asked before their name goes anywhere.
  const b=await page({},link.slice(link.indexOf('#')));
  await until('door',()=>/Blue Water School invites you/.test(b.text('authTitle')));
  b.$('authSwitch').click();assert.match(b.text('authButton'),/Sign in & join/);await b.auth('bob');
  await until('asked to join',()=>dialog(b).open&&/Join Blue Water School\?/.test(b.text('schoolDialogTitle')));
  assert.match(b.$('schoolDialogBody').textContent,/Your logbook, your own trips and your photos stay yours/);
  assert.ok(b.$('schoolPage').hidden,'Nothing happens before the answer');
  inDialog(b,'Join as bob@example.invalid');
  await until('joined',()=>!dialog(b).open&&!b.$('schoolPage').hidden&&/Instructor/.test(b.text('schoolRole')));
  assert.ok(b.$('schoolNew').hidden,'A role in a school does not create schools');
  tab(b,'people');assert.match(body(b).textContent,/Adrian.*Bob Mate · you/);assert.doesNotMatch(body(b).textContent,/@/,'An instructor sees names, not addresses');
  assert.ok(![...body(b).querySelectorAll('button')].some(x=>/Invite|Change|Rename/.test(x.textContent)));

  // 4. A planned trip goes to the school after its owner reads who will see it.
  const w=a.$('auth').ownerDocument.defaultView,PLAN='623e4567-e89b-42d3-a456-426614174000';
  const made=await w.fetch('api/logbook',{method:'POST',headers:{'Content-Type':'application/json','X-Deckfin':'1'},body:JSON.stringify({account:'adrian@example.invalid',entries:[],
    plan:{id:PLAN,version:0,row:{name:'Summer in the Azores',start:'2027-07-03',end:'2027-07-10',from:'Horta',to:'Ponta Delgada',boat:'Demo Breeze',registration:'SECRET-REG',crew:[{name:'Adrian',role:'Skipper'},{name:'Sam',role:'Crew'}]}}})});
  assert.equal(made.status,200);await w.eval('Passage.sync()');
  a.$('schoolTab').click();await until('bob listed',()=>{tab(a,'people');return /Bob Mate/.test(body(a).textContent)&&!/Invited/.test(body(a).textContent)});
  tab(a,'season');assert.match(body(a).textContent,/The season is empty/);
  press(body(a),'Add a trip to the school');assert.match(a.$('schoolDialogBody').textContent,/Summer in the Azores/);
  inDialog(a,'Add');
  assert.equal(a.text('schoolDialogTitle'),'Make it a school trip?');
  assert.match(a.$('schoolDialogBody').textContent,/Who will see it: Adrian, Bob Mate, and the students who are on this trip\./);
  assert.match(a.$('schoolDialogBody').textContent,/only before departure/);
  assert.ok(!a.calls.some(c=>/school-trip/.test(c)),'Nothing is shared before the answer');
  inDialog(a,'Keep it personal');assert.ok(!dialog(a).open);assert.match(body(a).textContent,/The season is empty/);
  press(body(a),'Add a trip to the school');inDialog(a,'Add');inDialog(a,'Add to the school');
  await until('in the season',()=>!dialog(a).open&&/July 2027.*Summer in the Azores/.test(body(a).textContent));
  assert.match(body(a).textContent,/3 Jul to 10 Jul 2027 · Horta to Ponta Delgada/);assert.doesNotMatch(body(a).textContent,/SECRET/);
  tab(a,'today');assert.match(body(a).textContent,/No school trip is at sea today.*Coming up.*Summer in the Azores.*In \d+ days/);
  assert.match(body(a).textContent,/2 people · 1 instructor · 0 students · 1 trip/);

  // 5. Another instructor sees it in the season, and cannot open it without an invitation to the trip.
  b.$('schoolTab').click();await until('seen',()=>{tab(b,'season');return /Summer in the Azores/.test(body(b).textContent)});
  assert.match(body(b).textContent,/To open it, ask Adrian for an invitation to the trip\./);
  assert.ok(![...body(b).querySelectorAll('button')].some(x=>/Open the trip|Take back|Take off/.test(x.textContent)));

  // 6. The trip itself says it is a school trip, and its owner can take it back before it leaves.
  tab(a,'season');press(body(a),'Open the trip');
  await until('trip page',()=>a.$('dashboard').dataset.page==='trip'&&!a.$('roomSchool').hidden);
  assert.equal(a.text('roomSchool'),'School trip · Blue Water School');assert.ok(a.$('schoolPage').hidden);
  assert.equal(a.$('schoolTab').getAttribute('aria-pressed'),'false');
  assert.ok(!a.$('moreSchool').hidden);assert.equal(a.text('moreSchool'),'Take back from Blue Water School');
  a.$('moreSchool').click();inDialog(a,'Take it back');
  await until('personal again',()=>a.$('roomSchool').hidden&&a.text('moreSchool')==='Add to Blue Water School');
  a.$('moreSchool').click();assert.equal(a.text('schoolDialogTitle'),'Make it a school trip?');inDialog(a,'Add to the school');
  await until('school again',()=>!a.$('roomSchool').hidden);

  // 7. A role is changed by an admin. Leaving is one press and says what stays.
  a.$('schoolTab').click();await until('school page',()=>!a.$('schoolPage').hidden);tab(a,'people');
  press(body(a),'Leave the school');inDialog(a,'Leave the school');
  await until('kept',()=>/Keep at least one admin/.test(a.text('schoolDialogMsg')));inDialog(a,'Stay');
  press([...body(a).querySelectorAll('li')].find(n=>/Bob Mate/.test(n.textContent)),'Change');
  const boxes=[...a.$('schoolDialogBody').querySelectorAll('input[type=checkbox]')];for(const x of boxes)x.checked=true;inDialog(a,'Save');
  await until('three roles',()=>/Bob Mate.*Admin, Instructor, Student/.test(body(a).textContent));
  b.$('schoolTab').click();await until('bob admin',()=>{tab(b,'people');return [...body(b).querySelectorAll('button')].some(x=>x.textContent==='Invite a person')});

  // 8. An admin of the school who does not run Deckfin invites people who have an account. The door says so and asks to sign in.
  press(body(b),'Invite a person');b.$('schoolDialogBody').querySelector('input[name=name]').value='Otto';b.$('schoolDialogBody').querySelector('form').requestSubmit();
  const plain=await until('plain link',()=>b.$('schoolDialogBody').querySelector('input[readonly]')?.value);
  assert.match(b.$('schoolDialogBody').textContent,/They need a Deckfin account\./);inDialog(b,'Done');
  const o=await page({},plain.slice(plain.indexOf('#')));
  await until('door for an account',()=>/needs a Deckfin account/.test(o.text('authCopy')));
  assert.match(o.text('authTitle'),/Blue Water School invites you/);assert.match(o.text('authButton'),/Sign in & join/);assert.ok(o.$('authSwitch').hidden);

  // 9. Someone who opens the school while the app is still starting stays there.
  const again=await page(a.jar);await until('signed in again',()=>!again.$('dashboard').hidden);
  again.$('auth').ownerDocument.defaultView.eval('School.show()');
  await until('school shown',()=>!again.$('schoolPage').hidden);await quiet(again);
  assert.ok(!again.$('schoolPage').hidden&&again.$('overview').hidden,'Start-up does not throw the page back to Trips');assert.equal(again.$('dashboard').dataset.page,'school');

  press(body(b),'Leave the school');assert.match(b.$('schoolDialogBody').textContent,/Your logbook, miles, photos and skills stay yours/);
  inDialog(b,'Leave the school');
  await until('left',()=>b.$('schoolTab').hidden&&b.$('schoolPage').hidden);
  // The list of trips is read again before the page changes its name.
  await quiet(b);await until('trips',()=>b.$('dashboard').dataset.page==='trips');

  // 10. The last person does not leave a school behind: they close it, and every trip stays with its owner.
  a.$('schoolTab').click();await until('alone',()=>{tab(a,'people');return [...body(a).querySelectorAll('button')].some(x=>x.textContent==='Delete the school')});
  assert.ok(![...body(a).querySelectorAll('button')].some(x=>x.textContent==='Leave the school'));
  press(body(a),'Delete the school');assert.match(a.$('schoolDialogBody').textContent,/Every trip stays with the person who planned it/);
  inDialog(a,'Delete the school');
  await until('deleted',()=>a.$('schoolTab').hidden&&a.$('schoolPage').hidden);await quiet(a);
  assert.ok(!a.$('schoolNew').hidden);
  assert.equal(w.eval("Planner.list().some(p=>p.row.name==='Summer in the Azores')"),true,'The plan is still its owner\'s');
  await quiet(a);await quiet(b);await quiet(again);
});
