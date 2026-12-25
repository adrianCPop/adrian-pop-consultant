// A stop without a name takes one from the map: one by one, or all at once. Nothing is saved before the person says so.
const {until,run,assert}=require('./ui_harness.cjs');
run('stops take their names from the map, one or all at once',async({page})=>{
  const p=await page();await until('sign in',()=>!p.$('auth').hidden);await p.auth('adrian');
  await until('ready',()=>!p.$('boatCrew').disabled);
  const w=p.$('auth').ownerDocument.defaultView,doc=w.document,places=()=>w.eval('Passport.data().places');
  p.$('passportTab').click();await until('passport',()=>!p.$('passportPage').hidden&&p.$('placeList').children.length);
  const list=()=>p.$('placeList'),more=()=>list().querySelector('details'),rows=()=>[...more().querySelectorAll('.placeRow')];
  const press=(root,text)=>[...root.querySelectorAll('button')].find(b=>b.textContent===text);
  const status=()=>list().querySelector('[role=status]');
  await until('unnamed stops',()=>more()&&rows().length>=3);
  const started=rows().length,named=places().length;
  assert.match(more().querySelector('summary').textContent,new RegExp('^'+started+' stops without a name$'));
  assert.ok(!more().open,'A long list waits closed');
  assert.ok(press(list(),'Suggest names from the map')&&!more().contains(press(list(),'Suggest names from the map')),'The button shows while the list is closed');
  assert.ok(status(),'The place that says what the map is doing is there from the start');
  const said=status();

  // 1. The form of one stop asks the map by itself and fills what is empty. Opened twice, it still asks once.
  const real=w.fetch,calls=[],bodies=[];let fail='',hold=null,steps=null;
  const refuse=(status,error)=>Promise.resolve(new Response(JSON.stringify({error}),{status,headers:{'Content-Type':'application/json'}}));
  w.fetch=async(path,opt)=>{
    calls.push(path);bodies.push(opt?.body);
    if(hold&&path===hold.path)await hold.wait;
    if(steps&&path==='api/place-name')await new Promise(r=>steps.push(r));
    return fail&&path==='api/'+fail.split(':')[0]?refuse(+fail.split(':')[1],fail.split(':')[2]):real(path,opt);
  };
  const asked=()=>calls.filter(c=>c==='api/place-name').length,f=p.$('placeForm').elements;
  let open;hold={path:'api/place-name',wait:new Promise(r=>open=r)};
  more().open=true;
  press(rows()[0],'Name it').click();await until('form',()=>p.$('placeDialog').open);
  p.$('cancelPlace').click();press(rows()[0],'Name it').click();await until('form again',()=>p.$('placeDialog').open);
  open();hold=null;
  await until('suggested in the form',()=>/^(Marina|Village) /.test(f.namedItem('name').value));
  const marina=/^Marina/.test(f.namedItem('name').value);
  assert.equal(asked(),1,'One question for one spot');
  assert.equal(f.country.value,marina?'GR':'ES');assert.equal(f.island.value,marina?'Test Island':'');
  assert.equal(p.text('placeAt').match(/name suggested by the map/g).length,1);
  assert.equal(places().length,named,'Nothing is saved by looking');
  p.$('cancelPlace').click();
  await until('shown in the list',()=>press(rows()[0],'Use'));

  // 2. What the person typed stays, and the form does not claim the map wrote it.
  hold={path:'api/place-name',wait:new Promise(r=>open=r)};
  press(rows()[1],'Name it').click();await until('second form',()=>p.$('placeDialog').open);
  f.namedItem('name').value='My berth';open();hold=null;
  await until('country filled',()=>f.country.value);
  assert.equal(f.namedItem('name').value,'My berth');assert.doesNotMatch(p.text('placeAt'),/suggested/);
  p.$('cancelPlace').click();

  // 3. The service is busy: the page says so and offers the button again. An old service is explained in plain words.
  assert.ok(press(list(),'Suggest the other '+(started-2)),'Stops already asked are not asked again');
  fail='place-name:502:The map service is busy. Try again in a minute.';press(list(),'Suggest the other '+(started-2)).click();
  await until('told',()=>/map service is busy/.test(p.text('message')));
  await until('idle again',()=>press(list(),'Suggest the other '+(started-2)));
  fail='place-name:404:Not found';p.$('message').textContent='';press(list(),'Suggest the other '+(started-2)).click();
  await until('old service explained',()=>/arrive with the update/.test(p.text('message')));
  await until('idle once more',()=>press(list(),'Suggest the other '+(started-2)));
  fail='';

  // 4. All of them, one after another: the progress is said in one place that stays, and only the answered line changes.
  more().open=false;const before=asked(),button=press(list(),'Suggest the other '+(started-2));
  steps=[];button.focus();button.click();
  await until('first question out',()=>steps.length===1);
  assert.equal(status().textContent,'Asking the map: 0 of '+(started-2));
  assert.equal(status(),said,'The same element says it');assert.equal(doc.activeElement,said,'The focus moved to the progress when its button went away');
  assert.ok(more().open,'The list opens to show the names');assert.ok(!press(list(),'Save 2 suggested names'),'Nothing is saved in bulk while the map is still asked');
  const last=rows()[started-1],third=rows()[2];
  steps.shift()();await until('second question out',()=>steps.length===1);
  assert.equal(status().textContent,'Asking the map: 1 of '+(started-2));
  assert.equal(rows()[started-1],last,'A line not yet answered is not drawn again');
  assert.ok(rows()[2]!==third&&press(rows()[2],'Use'),'The answered line shows its name');
  const rest=steps;steps=null;rest.forEach(go=>go());
  await until('all suggested',()=>press(list(),'Save '+started+' suggested names'));
  assert.equal(asked()-before,started-2,'One question per stop still without an answer');
  assert.match(status().textContent,new RegExp('^'+started+' names suggested\\.$'));
  assert.equal(doc.activeElement,press(list(),'Save '+started+' suggested names'),'The focus lands on what comes next');
  assert.ok(rows().every(r=>/^(Marina|Village) /.test(r.querySelector('strong').textContent)&&/Suggested, not saved yet/.test(r.textContent)&&press(r,'Use')&&press(r,'Change')));
  assert.match(list().textContent,/Names come from OpenStreetMap/);assert.ok(list().querySelector('a[href="https://www.openstreetmap.org/copyright"]'));
  assert.equal(places().length,named);

  // 5. One is taken as it is. Pressed twice, with "Save all" right behind: still one place.
  const first=rows()[0].querySelector('strong').textContent,use=press(rows()[0],'Use'),all=press(list(),'Save '+started+' suggested names');
  const saves=()=>calls.filter(c=>c==='api/place-save'||c==='api/places-save').length,sent=saves();
  use.focus();use.click();use.click();all.click();
  assert.ok(use.disabled&&all.disabled,'Both wait for the answer');
  await until('one saved',()=>places().length===named+1);
  await until('list drawn',()=>rows().length===started-1&&press(list(),'Save '+(started-1)+' suggested names')&&!press(list(),'Save '+(started-1)+' suggested names').disabled);
  assert.equal(saves()-sent,1,'One press, one save');
  assert.ok(places().some(x=>x.name===first&&x.country===(/^Marina/.test(first)?'GR':'ES')));
  assert.equal(doc.activeElement,press(rows()[0],'Use'),'The focus stays in the list, on the next stop');

  // 6. A save that fails says so and gives the buttons back.
  fail='places-save:409:Up to 2,000 places fit in a passport';p.$('message').textContent='';
  press(list(),'Save '+(started-1)+' suggested names').click();
  await until('refusal told',()=>/2,000 places/.test(p.text('message')));
  await until('buttons back',()=>press(list(),'Save '+(started-1)+' suggested names')&&!press(list(),'Save '+(started-1)+' suggested names').disabled&&!press(rows()[0],'Use').disabled);
  fail='';assert.equal(places().length,named+1);

  // 7. One is changed first: the form opens with the suggestion in it.
  press(rows()[0],'Change').click();await until('form again',()=>p.$('placeDialog').open);
  assert.match(f.namedItem('name').value,/^(Marina|Village) /);f.namedItem('name').value='My own name';p.$('placeForm').requestSubmit();
  await until('changed one saved',()=>places().some(x=>x.name==='My own name'));

  // 8. The rest in one press.
  await until('button',()=>press(list(),'Save '+(started-2)+' suggested names'));
  const batches=calls.filter(c=>c==='api/places-save').length;
  press(list(),'Save '+(started-2)+' suggested names').click();
  await until('all saved',()=>places().length===named+started&&!more());
  assert.equal(calls.filter(c=>c==='api/places-save').length-batches,1);
  assert.ok(!list().querySelector('[role=status]')&&!press(list(),'Suggest names from the map'),'With every stop named, the tools go');
  w.fetch=real;
});
