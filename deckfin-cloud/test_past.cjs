// A past trip asks for the essentials. What only a Yachtmaster count needs is one press away, and opens by itself when it holds something.
const {until,run,assert}=require('./ui_harness.cjs');
run('a past trip asks for the essentials first',async({page})=>{
  const p=await page();await until('sign in',()=>!p.$('auth').hidden);await p.auth('adrian');
  await until('ready',()=>!p.$('boatCrew').disabled);
  const w=p.$('auth').ownerDocument.defaultView,f=()=>p.$('pastForm').elements,more=()=>p.$('pastMore');
  const save=async()=>{p.$('pastForm').requestSubmit();await until('saved',()=>!p.$('pastDialog').open)};
  const mine=()=>w.eval("Passport.data().legs.find(l=>l.past&&l.row.boat==='Old Boat')"),reopen=()=>w.eval("Passport.openPast(Passport.data().legs.find(l=>l.past&&l.row.boat==='Old Boat'))");

  // 1. Dates, boat, ports, role, days, miles and tides are asked at once. The rest waits under one line.
  p.$('addPast').click();assert.ok(p.$('pastDialog').open);
  assert.ok(!more().open,'More details starts closed');
  for(const k of ['boatModel','boatLength','small','planned','overnight','passageOnly'])assert.ok(more().contains(f()[k]),k);
  for(const k of ['start','end','role','from','to','days','miles','night','tidal','notes'])assert.ok(!more().contains(f()[k]),k);
  assert.match(more().querySelector('summary').textContent,/More details/);

  // 2. The essentials alone make an entry.
  f().start.value=f().end.value='2019-05-01';f().namedItem('boat').value='Old Boat';f().from.value='Port A';f().to.value='Port B';f().days.value='1';f().miles.value='12';
  await save();await until('kept',()=>mine());
  assert.deepEqual([mine().row.miles,mine().row.days,mine().row.tidal,mine().row.night||0],[12,1,false,0]);

  // 3. An entry without the length of its boat shows where to give it. Ticking tidal waters does too: those miles count with a boat under 24 m.
  reopen();assert.ok(p.$('pastDialog').open&&more().open,'The length is asked for while it is missing');p.$('cancelPast').click();
  p.$('addPast').click();assert.ok(!more().open);f().tidal.click();assert.ok(more().open,'Tidal waters opens the place for the length');p.$('cancelPast').click();
  reopen();f().boatLength.value='11';await save();await until('length kept',()=>mine().row.boatLength===11);
  reopen();assert.ok(more().open,'An entry with a boat length shows it');assert.equal(f().boatLength.value,'11');p.$('cancelPast').click();

  // 4. A passage inside a trip is one of those details.
  p.$('addPassage').click();assert.ok(more().open&&f().passageOnly.checked);p.$('cancelPast').click();
  p.$('addPast').click();assert.ok(!more().open&&!f().passageOnly.checked,'A new trip starts short again');

  // 5. A value that cannot be saved is shown, not left behind a closed line.
  f().start.value=f().end.value='2019-06-01';f().days.value='1';f().miles.value='5';f().planned.value='99999';
  p.$('pastForm').requestSubmit();assert.ok(more().open&&p.$('pastDialog').open);

  f().start.value=f().end.value='2019-07-01';f().namedItem('boat').value='No Length';f().planned.value='';await save();

  // 6. In the Logbook the trips come first: what is worth a look is one line until it is opened.
  p.$('logbookTab').click();await until('logbook',()=>!p.$('logbookPage').hidden&&!p.$('logbookReview').hidden);
  assert.ok(!p.$('logbookReview').open);assert.match(p.text('reviewCount'),/^[1-9]/);
  // 7. "Enter a length" lands on the length.
  const ask=[...p.$('reviewList').querySelectorAll('button')].find(b=>b.textContent==='Enter a length');assert.ok(ask);ask.click();
  assert.ok(p.$('pastDialog').open&&more().open);assert.equal(p.$('auth').ownerDocument.activeElement,f().boatLength);p.$('cancelPast').click();
  await new Promise(r=>setTimeout(r,500));
});
