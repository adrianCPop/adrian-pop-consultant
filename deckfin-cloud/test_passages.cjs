// A long passage counts by its planned distance. One that still lacks it says so, and takes the number where it is listed.
// Boats come most recent first, and a stop without a name shows where it is before it asks for one.
const {until,run,assert}=require('./ui_harness.cjs');
run('a logged passage says what it waits for and takes the planned distance in place',async({page})=>{
  const p=await page();await until('sign in',()=>!p.$('auth').hidden);await p.auth('adrian');
  await until('ready',()=>!p.$('boatCrew').disabled);
  const w=p.$('auth').ownerDocument.defaultView,f=()=>p.$('pastForm').elements;
  const save=async()=>{p.$('pastForm').requestSubmit();await until('saved',()=>!p.$('pastDialog').open)};
  const passage=async(from,planned)=>{
    p.$('addPassage').click();f().start.value=f().end.value='2024-05-10';f().namedItem('boat').value='Wild Rose';f().miles.value='70';f().planned.value=planned;
    f().role.value='Skipper';f().overnight.checked=true;f().from.value=from;f().to.value='Port Q';await save();
  };
  const goalCell=()=>[...p.$('passportGoals').children].find(n=>/Passages/.test(n.firstChild.textContent));
  const line=name=>[...p.$('passageReview').children].find(n=>n.textContent.includes(name));
  const counted=()=>+goalCell().querySelector('b').firstChild.textContent;

  // 1. Logged over 60 NM, with no planned distance: it does not count yet, and the page says why.
  await passage('Port P','');
  p.$('passportTab').click();await until('passport',()=>!p.$('passportPage').hidden&&line('Port P'));
  const before=counted();
  assert.match(p.text('longPassages'),/logged passages? counts?/);assert.match(p.text('longPassages'),/1 waits for a planned distance/);
  assert.ok(p.$('passageBox').open,'What holds the count back is open');
  assert.match(line('Port P').textContent,/10 May 2024/,'A date as people write it');
  assert.doesNotMatch(p.$('passageReview').textContent,/unverified/);
  const ask=goalCell().querySelector('button');assert.ok(ask,'The target says what it waits for');assert.match(ask.textContent,/1 logged passage waits for its planned distance/);
  p.$('passageBox').open=false;ask.click();assert.ok(p.$('passageBox').open,'And leads there');

  // 2. The planned distance is given where the passage is listed.
  const input=line('Port P').querySelector('input[type=number]');assert.ok(input);
  input.value='64';line('Port P').querySelector('form').requestSubmit();
  await until('counts',()=>/64 NM planned · counts/.test(line('Port P')?.textContent||''));
  assert.equal(counted(),before+1);assert.ok(!goalCell().querySelector('button'),'Nothing waits any more');
  assert.equal(w.eval("Passport.data().legs.find(l=>l.row?.from==='Port P').row.overnight"),true,'The rest of the entry is kept');

  // 3. A planned distance of 60 NM or less is said to stay out.
  p.$('logbookTab').click();await until('logbook',()=>!p.$('logbookPage').hidden);
  await passage('Port S','50');
  p.$('passportTab').click();await until('short',()=>line('Port S'));
  assert.match(line('Port S').textContent,/50 NM planned · not over 60 NM/);assert.equal(counted(),before+1);
  assert.ok([...line('Port S').querySelectorAll('button')].some(b=>b.textContent==='Edit'));

  // 3b. The list says the same as the target. A passage older than ten years, or one too short to be long, is not said to count or to wait.
  p.$('logbookTab').click();await until('logbook',()=>!p.$('logbookPage').hidden);
  const dated=async(from,date,miles,planned)=>{
    p.$('addPassage').click();f().start.value=f().end.value=date;f().namedItem('boat').value='Wild Rose';f().miles.value=miles;f().planned.value=planned;
    f().from.value=from;f().to.value='Port Q';await save();
  };
  await dated('Port Old','2012-05-10','70','64');await dated('Port Tiny','2024-06-02','12','');
  p.$('passportTab').click();await until('old',()=>line('Port Old')&&line('Port Tiny'));
  assert.match(line('Port Old').textContent,/Older than 10 years, so it does not count for this goal/);assert.doesNotMatch(line('Port Old').textContent,/· counts/);
  assert.equal(counted(),before+1,'The target and the list agree');
  assert.match(p.text('longPassages'),/^1 of 4 logged passages count$/);
  assert.ok(!goalCell().querySelector('button'),'A 12 NM passage is not waiting for anything');
  assert.ok(line('Port Tiny').querySelector('input[type=number]'),'It can still be given a planned distance');
  // A course counts everything, whenever it was.
  p.$('goalLevel').value='day-skipper';p.$('goalLevel').dispatchEvent(new w.Event('change',{bubbles:true}));
  await until('course',()=>p.$('passageBox').hidden);
  p.$('goalLevel').value='yachtmaster-offshore';p.$('goalLevel').dispatchEvent(new w.Event('change',{bubbles:true}));
  await until('exam again',()=>!p.$('passageBox').hidden&&goalCell());

  // 4. Boats: the one sailed last comes first, whatever its miles.
  const past=async(boat,date,miles)=>{
    p.$('addPast').click();f().start.value=f().end.value=date;f().namedItem('boat').value=boat;f().from.value='A';f().to.value='B';f().days.value='1';f().miles.value=miles;await save();
  };
  p.$('logbookTab').click();await until('logbook',()=>!p.$('logbookPage').hidden);
  await past('Far Ago','2012-03-01','900');await past('Just Now','2099-01-01','3');
  p.$('passportTab').click();await until('fleet',()=>/Just Now/.test(p.text('fleet'))&&/Far Ago/.test(p.text('fleet')));
  const names=[...p.$('fleet').querySelectorAll('h4')].map(n=>n.textContent);
  assert.equal(names[0],'Just Now');assert.ok(names.indexOf('Far Ago')>names.indexOf('Wild Rose'),names.join());

  // 5. A place shows where it is before it asks for a name.
  const stop=p.$('placeList').querySelector('.placeRow button');
  if(stop){
    stop.click();assert.ok(p.$('placeDialog').open);
    assert.ok(!p.$('placeWhere').hidden&&p.$('placeMap'));assert.match(p.text('placeAt'),/-?\d+\.\d{3}°, -?\d+\.\d{3}°/);
    const z=()=>w.eval('Passport.placeZoom()'),start=z();
    p.$('placePlus').click();assert.equal(z(),start+1);p.$('placeMinus').click();p.$('placeMinus').click();assert.equal(z(),start-1);
    p.$('cancelPlace').click();
  }
  assert.ok(stop,'The demo has a place to name');
  for(let n=-1;n!==p.calls.length;){n=p.calls.length;await new Promise(r=>setTimeout(r,400))}
});
