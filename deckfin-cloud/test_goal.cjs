// The Passport shows one goal: the RYA level this person chose, and only its targets.
const {until,run,assert}=require('./ui_harness.cjs');
run('choose a goal and see only its targets',async({base,page})=>{
  const enter=async jar=>{const p=await page(jar);if(!jar){await until('sign in',()=>!p.$('auth').hidden);await p.auth('adrian')}await until('ready',()=>!p.$('boatCrew').disabled);return p};
  let p=await enter();
  const names=()=>[...p.$('passportGoals').querySelectorAll('small')].map(n=>n.textContent);
  const pick=async(v,title)=>{const s=p.$('goalLevel');s.value=v;s.dispatchEvent(new (s.ownerDocument.defaultView.Event)('change'));await until('goal '+v,()=>p.text('goalTitle')===title&&p.calls.some(c=>String(c).includes('passport-goal')))};
  // A page still reading when it is closed would fail the run, so each visit ends quiet.
  const quiet=async()=>{for(let n=-1;n!==p.calls.length;){n=p.calls.length;await new Promise(r=>setTimeout(r,400))}};
  // Right after sign-in the app settles on Trips and closes whatever was opened meanwhile, so the Passport is opened until it stays.
  const passport=()=>until('passport',()=>{if(p.$('passport').hidden)p.$('passportTab').click();return !p.$('passport').hidden&&names().length});
  await passport();

  // 1. Nothing chosen yet: the Offshore targets, as before, and a choice of four levels.
  assert.equal(p.text('goalTitle'),'Yachtmaster Offshore');assert.equal(p.$('goalLevel').value,'yachtmaster-offshore');
  assert.deepEqual([...p.$('goalLevel').options].map(o=>o.textContent),['Day Skipper','Coastal Skipper','Yachtmaster Coastal','Yachtmaster Offshore']);
  assert.deepEqual(names(),['Miles','Tidal NM · under 24 m','Sea days','Skipper days','Passages >60 NM','Of these, overnight','Of these, skipper']);
  assert.ok(p.$('goalCourseRow').hidden);assert.ok(!p.$('passageBox').hidden);

  // 2. A course: its own figures only. Nothing about tides or 60 mile passages.
  await pick('coastal-skipper','Coastal Skipper');
  assert.deepEqual(names(),['Sea days','Skipper days','Miles','Night hours']);
  assert.deepEqual([...p.$('passportGoals').querySelectorAll('em')].map(n=>n.textContent),[' / 15',' / 2',' / 300',' / 8']);
  assert.ok(p.$('passageBox').hidden&&p.$('passportTides').hidden&&p.$('goalCourseRow').hidden);
  assert.ok(p.$('yachtmaster').classList.contains('noTides'),'A course asks nothing about tides or boats under 24 m');
  assert.match(p.text('goalNote'),/before the practical course/i);assert.match(p.$('goalSource').href,/^https:\/\/www\.rya\.org\.uk\//);

  // 3. The Coastal exam asks less of someone who holds the course certificate.
  await pick('yachtmaster-coastal','Yachtmaster Coastal');
  assert.ok(!p.$('goalCourseRow').hidden&&!p.$('passportTides').hidden&&p.$('passageBox').hidden&&!p.$('yachtmaster').classList.contains('noTides'));
  assert.deepEqual([...p.$('passportGoals').querySelectorAll('em')].map(n=>n.textContent),[' / 800',' / 400',' / 30',' / 2',' / 12']);
  p.$('goalCourse').click();await until('reduced',()=>p.$('passportGoals').querySelector('em').textContent===' / 400');
  assert.deepEqual([...p.$('passportGoals').querySelectorAll('em')].map(n=>n.textContent),[' / 400',' / 200',' / 12',' / 2',' / 12']);

  // 4. The choice is kept with the account: another visit shows it, also on the page of a leg.
  assert.deepEqual((await fetch(new URL('api/passport',base),{headers:{Cookie:p.jar.cookie}}).then(r=>r.json())).goal,{level:'yachtmaster-coastal',course:true});
  await quiet();const jar=p.jar;p.close();
  p=await enter(jar);await passport();
  assert.equal(p.text('goalTitle'),'Yachtmaster Coastal');assert.equal(p.$('goalLevel').value,'yachtmaster-coastal');assert.ok(p.$('goalCourse').checked);
  assert.equal(names().length,5);
  assert.match(p.$('logForm').elements.confirmed.parentElement.textContent,/Count toward my goal/,'The box of a leg names the goal, not one level');
  assert.doesNotMatch(p.$('logView').textContent+p.$('logForm').textContent,/Yachtmaster Sail/);
  assert.doesNotMatch(p.$('yachtmaster').textContent,/voyage|adventure/i);

  // 5. A save that fails says so where it is seen, and the page goes back to what is stored.
  const w=p.$('auth').ownerDocument.defaultView,real=w.fetch;
  w.fetch=async(u,o)=>String(u).includes('passport-goal')?{ok:false,status:404,json:async()=>({error:'Not found'})}:real(u,o);
  const s=p.$('goalLevel');s.value='day-skipper';s.dispatchEvent(new w.Event('change'));
  await until('said',()=>/goal was not saved/i.test(p.text('message')));
  assert.equal(s.value,'yachtmaster-coastal');assert.equal(p.text('goalTitle'),'Yachtmaster Coastal');assert.ok(!s.disabled);
  w.fetch=real;

  // 6. A course asks nothing about boats under 24 m, so the Logbook does not ask either.
  await pick('coastal-skipper','Coastal Skipper');assert.ok(!s.disabled,'The choice stays under the fingers while it is saved');
  p.$('logbookTab').click();await until('logbook',()=>!p.$('logbookPage').hidden);
  assert.doesNotMatch(p.text('logbookPage'),/under 24 m are not counted/);
  await quiet();
});
