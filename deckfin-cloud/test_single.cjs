// A single sail becomes a trip with one button. The Passport keeps its place while the app starts, and folds the stops without a name.
const {until,run,assert}=require('./ui_harness.cjs');
run('single sails, a steady Passport and short lists',async({base,page})=>{
  let p=await page();await until('sign in',()=>!p.$('auth').hidden);
  const quiet=async()=>{for(let n=-1;n!==p.calls.length;){n=p.calls.length;await new Promise(r=>setTimeout(r,400))}};

  // 1. Opened while the app is still reading its trips, the Passport stays open and gets its data.
  await p.auth('adrian');await until('in',()=>!p.$('dashboard').hidden);p.$('passportTab').click();
  await new Promise(r=>setTimeout(r,2500));await quiet();
  assert.ok(!p.$('passport').hidden&&!p.$('passportPage').hidden,'The Passport is not closed by the start of the app');
  assert.equal(p.text('passportMsg'),'');

  // 2. Stops without a name wait under one line.
  const more=p.$('placeList').querySelector('details');
  assert.match(more.querySelector('summary').textContent,/^6 stops without a name$/);assert.ok(!more.open);
  assert.equal(more.querySelectorAll('.placeRow').length,6);assert.equal(p.$('placeList').querySelectorAll(':scope>.placeRow').length,0);
  assert.doesNotMatch(p.$('recordList').textContent,/\d{4}-\d\d-\d\d/,'Dates are written for people');

  // The fold stays as the person left it when the list is drawn again.
  more.open=true;p.$('auth').ownerDocument.defaultView.eval('Passport.load?.()');p.$('logbookTab').click();p.$('passportTab').click();await quiet();
  assert.ok(p.$('placeList').querySelector('details').open,'Open stays open');

  // 3. With several single sails nothing is ticked and no boat is taken from a sail that was not chosen.
  const home=async n=>{p.$('overviewTab').click();await until('home',()=>p.$('dashboard').dataset.page==='trips'&&p.$('singleList').children.length===n)};
  const edit=async()=>{p.$('tripGrid').querySelector('.tripTile').click();await until('trip',()=>p.$('dashboard').dataset.page==='trip'&&!p.$('moreEdit').hidden&&/Winter in the Canaries/.test(p.text('roomTitle')));p.$('moreEdit').click();assert.ok(p.$('planDialog').open)};
  await home(1);await edit();p.$('planTracks').querySelector('input').click();p.$('planForm').requestSubmit();
  await until('a leg left',()=>!p.$('planDialog').open);await quiet();await home(2);
  p.$('groupSingles').click();assert.ok(p.$('planDialog').open);
  let two=[...p.$('planTracks').querySelectorAll('input')];
  assert.equal(two.length,2);assert.ok(two.every(b=>!b.checked),'Nothing is ticked for the person');
  assert.equal(p.$('planForm').elements.namedItem('boat').value,'');assert.equal(p.$('planCrew').children.length,0);
  two[1].click();assert.equal(p.$('planForm').elements.namedItem('boat').value,'Little Mia','The boat of the sail that was ticked');assert.ok(p.$('planCrew').children.length);
  p.$('cancelPlan').click();
  // Back to one single sail: the leg returns to its trip.
  await edit();for(const b of p.$('planTracks').querySelectorAll('input'))if(!b.checked&&/2026-12/.test(b.parentElement.textContent))b.click();
  p.$('planForm').requestSubmit();await until('it returned',()=>!p.$('planDialog').open);await quiet();

  // 4. A single sail becomes a trip from its own list.
  await home(1);
  assert.ok(!p.$('groupSingles').hidden);assert.doesNotMatch(p.$('singleTrips').textContent,/choose Details/);
  p.$('groupSingles').click();assert.ok(p.$('planDialog').open);
  const f=p.$('planForm').elements,boxes=[...p.$('planTracks').querySelectorAll('input')];
  assert.equal(p.text('planTitle'),'New trip from single sails');
  assert.equal(boxes.length,1);assert.ok(boxes[0].checked,'The only single sail is ticked');
  assert.equal(f.namedItem('name').value,'');assert.equal(f.namedItem('boat').value,'Little Mia','The boat it already has');
  assert.ok(f.start.closest('label').hidden,'A sailed trip takes its dates from its legs');
  // Nothing ticked: the form says so and saves nothing.
  boxes[0].checked=false;f.namedItem('name').value='Autumn sail';p.$('planForm').requestSubmit();
  await until('refused',()=>/Tick at least one single sail/.test(p.text('planError')));
  boxes[0].checked=true;p.$('planForm').requestSubmit();
  await until('trip page',()=>!p.$('planDialog').open&&p.$('dashboard').dataset.page==='trip');
  const rows=(await fetch(new URL('api/logbook',base),{headers:{Cookie:p.jar.cookie}}).then(r=>r.json())).entries.map(e=>e.row);
  const row=rows.find(r=>r.sailingTrip?.name==='Autumn sail');
  assert.ok(row);assert.equal(row.boat,'Little Mia');assert.equal(rows.filter(r=>r.sailingTrip?.id===row.sailingTrip.id).length,1);
  p.$('overviewTab').click();await until('no single left',()=>p.$('dashboard').dataset.page==='trips'&&p.$('groupSingles').hidden);
  assert.ok([...p.$('tripGrid').children].some(c=>/Autumn sail/.test(c.textContent)));
  await quiet();
});
