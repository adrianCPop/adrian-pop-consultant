// A sailed trip is edited where it is: its name, boat, crew and legs in one form on the trip page.
const {until,run,assert}=require('./ui_harness.cjs');
run('edit a sailed trip on its own page',async({base,page})=>{
  const p=await page();await until('sign in',()=>!p.$('auth').hidden);await p.auth('adrian');
  await until('ready',()=>!p.$('boatCrew').disabled);
  const at=()=>p.$('dashboard').dataset.page,tile=()=>p.$('tripGrid').querySelector('.tripTile'),f=()=>p.$('planForm');
  const book=async()=>(await fetch(new URL('api/logbook',base),{headers:{Cookie:p.jar.cookie}}).then(r=>r.json())).entries.map(e=>e.row).sort((a,b)=>b.date.localeCompare(a.date)); // Newest first: the two legs of the trip, then the single sail of November.
  const boxes=()=>[...p.$('planTracks').querySelectorAll('input')],shown=name=>!f().elements.namedItem(name).closest('label').hidden;
  // The page draws the trip again after a save, so the button may need a moment.
  const edit=async()=>{await until('button',()=>!p.$('moreEdit').hidden);p.$('moreEdit').click();assert.ok(p.$('planDialog').open,'The form opens at the first press, also right after a save')};
  const save=async()=>{f().requestSubmit();await until('saved',()=>!p.$('planDialog').open)};
  p.$('overviewTab').click();await until('list',()=>at()==='trips'&&tile());tile().click();
  await until('trip',()=>at()==='trip'&&!p.$('moreEdit').hidden&&/Winter in the Canaries/.test(p.text('roomTitle')));

  // 1. The form opens over the trip. It holds what belongs to the whole trip, not to one leg.
  await edit();
  assert.equal(at(),'trip','Editing a trip does not leave its page');
  assert.equal(p.text('planTitle'),'Edit trip');
  assert.equal(f().elements.namedItem('name').value,'Winter in the Canaries');
  assert.equal(f().elements.boat.value,'Little Mia');assert.equal(f().elements.boatModel.value,'Bavaria C42');
  assert.equal(p.$('planCrew').children.length,2);
  assert.ok(!shown('start')&&!shown('end')&&!shown('from')&&!shown('to'),'Dates and ports come from the legs');
  assert.ok(p.$('planAttach').open);assert.match(p.$('planAttach').querySelector('summary').textContent,/^Legs of this trip/);
  assert.deepEqual(boxes().map(b=>b.checked),[true,true,false],'Its two legs, and the single sail that could join');
  assert.equal(p.text('savePlan'),'Save trip · 2 legs');
  assert.doesNotMatch(p.$('planDialog').textContent,/voyage|adventure/i);

  // 2. Name, boat and crew reach every leg. What a leg holds of its own stays.
  f().elements.namedItem('name').value='Canaries in winter';f().elements.boatModel.value='Bavaria C45';
  p.$('planAdd').click();p.$('planCrew').lastElementChild.querySelector('input').value='Dan Test';
  await save();
  // Pressed again while the page is still drawn: the form is the saved trip and can be used.
  p.$('moreEdit').click();assert.ok(p.$('planDialog').open);assert.equal(f().elements.namedItem('name').value,'Canaries in winter');assert.ok(!f().inert&&!p.$('savePlan').disabled);p.$('cancelPlan').click();
  let rows=await book();
  for(const r of rows.slice(0,2)){
    assert.equal(r.sailingTrip.name,'Canaries in winter');assert.equal(r.boatModel,'Bavaria C45');
    assert.deepEqual(r.crew.map(m=>m.name),['Adrian','Ana Test','Dan Test']);
    assert.equal(r.notes,'SECRET NOTES');assert.equal(r.miles,10);assert.equal(r.role,'Skipper');assert.equal(r.confirmed,true);
  }
  assert.equal(rows[0].sailingTrip.id,rows[1].sailingTrip.id);assert.equal(rows[1].crewMoment,'Whales off the bow','A crew moment stays with its leg');
  assert.equal(rows[2].sailingTrip,null);assert.equal(rows[2].boatModel,'Bavaria C42');assert.equal(rows[2].crew.length,2);
  await until('still the trip',()=>at()==='trip'&&/Canaries in winter/.test(p.text('roomTitle')));

  // 3. A single sail joins with the trip's boat and crew, and leaves with its own log intact.
  await edit();boxes()[2].click();assert.equal(p.text('savePlan'),'Save trip · 3 legs');await save();
  rows=await book();
  assert.equal(rows[2].sailingTrip.id,rows[0].sailingTrip.id);assert.equal(rows[2].boatModel,'Bavaria C45');assert.equal(rows[2].notes,'SECRET NOTES');
  await until('three legs',()=>/3 legs/.test(p.text('roomFacts')));
  await edit();assert.deepEqual(boxes().map(b=>b.checked),[true,true,true]);
  boxes().find(b=>/2026-11-01/.test(b.parentElement.textContent)).click();assert.equal(p.text('savePlan'),'Save trip · 2 legs');await save();
  rows=await book();
  assert.equal(rows[2].sailingTrip,null);assert.equal(rows[2].miles,10);assert.equal(rows[0].sailingTrip.name,'Canaries in winter');

  // 3b. Under 24 m is said on each leg. A corrected registration or model does not unsay it; a new boat needs its length.
  await p.$('auth').ownerDocument.defaultView.eval("Passage.store(trips.filter(t=>Passage.logOf(t)).map(t=>[Passage.tripKey(t),{...Passage.logOf(t),boatLength:0,small:true,tidal:true}]))");
  await edit();assert.equal(f().elements.boatLength.value,'');
  f().elements.registration.value='EA-7-1234';boxes().find(b=>/2026-11-01/.test(b.parentElement.textContent)).click();await save();
  rows=await book();
  for(const r of rows){assert.equal(r.registration,'EA-7-1234');assert.equal(r.small,true,'Still under 24 m, also the single sail that joined');assert.equal(r.tidal,true)}
  await edit();f().elements.boat.value='Big Ship';f().requestSubmit();
  await until('asks for the length',()=>/length/i.test(p.text('planError')));assert.equal((await book())[0].boat,'Little Mia');
  f().elements.boatLength.value='30';await save();
  rows=await book();for(const r of rows){assert.equal(r.boat,'Big Ship');assert.equal(r.small,false)}

  // 4. A trip keeps at least one recorded leg. Nothing is saved otherwise.
  await edit();for(const b of boxes())if(b.checked)b.click();
  f().requestSubmit();await until('refused',()=>/at least one/.test(p.text('planError')));
  assert.ok(p.$('planDialog').open);assert.equal((await book()).filter(r=>r.sailingTrip).length,3);
  p.$('cancelPlan').click();

  // 5. A plan still gets its dates and ports, and the words of a plan.
  p.$('newAdventure').click();
  assert.equal(p.text('planTitle'),'New trip');assert.ok(shown('start')&&shown('end')&&shown('from')&&shown('to'));
  assert.match(p.$('planAttach').querySelector('summary').textContent,/^Add recorded legs/);assert.ok(!p.$('planAttach').open);
  assert.equal(f().elements.namedItem('name').value,'');assert.equal(p.$('planCrew').children.length,0);
  assert.equal(p.text('savePlan'),'Save plan');
  // A page that is closed while a save still answers would fail the run.
  for(let n=-1;n!==p.calls.length;){n=p.calls.length;await new Promise(r=>setTimeout(r,400))}
});
