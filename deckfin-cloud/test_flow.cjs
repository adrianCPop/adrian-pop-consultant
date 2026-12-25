// One voyage, one shared replay, a logbook of your own. Three accounts, real GPX import.
const {until,run,tiny,assert}=require('./ui_harness.cjs');
const start=Date.UTC(2026,10,20,17);
const gpx=(n=60,lat=28.2)=>'<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Training sail</name><trkseg>'+Array.from({length:n},(_,i)=>`<trkpt lat="${(lat+i*.0015).toFixed(6)}" lon="-16.6"><time>${new Date(start+i*60000).toISOString()}</time></trkpt>`).join('')+'</trkseg></trk></gpx>';
run('import, mark, share and keep',async({base,page})=>{
  const win=p=>p.$('debrief').ownerDocument.defaultView;
  const pick=(p,id,...files)=>{
    const input=p.$(id);Object.defineProperty(input,'files',{value:files,configurable:true});Object.defineProperty(input,'value',{value:'',writable:true,configurable:true});
    return input.onchange({target:input});
  };
  const file=(p,name,text)=>{const f=new (win(p).File)([text],name);f.text=async()=>text;f.arrayBuffer=async()=>new TextEncoder().encode(text).buffer;return f};
  const button=(p,id,text)=>[...p.$(id).querySelectorAll('button')].find(b=>b.textContent===text);
  const skipper=await page();await until('sign in',()=>!skipper.$('auth').hidden);await skipper.auth('adrian');
  await until('ready',()=>!skipper.$('boatCrew').disabled);skipper.$('overviewTab').click();
  await until('adventure',()=>button(skipper,'routes','+ GPX leg'));

  // 1. A broken file changes nothing. A good one becomes a leg of the open adventure.
  (await until('GPX action',()=>button(skipper,'routes','+ GPX leg'))).click();await pick(skipper,'gpxLeg',file(skipper,'bad.gpx','<gpx><trk>'));
  assert.match(skipper.text('message'),/Invalid GPX|Expected GPX|No timestamped/);
  await pick(skipper,'gpxLeg',file(skipper,'nozone.gpx',gpx().replaceAll('.000Z','')));assert.match(skipper.text('message'),/UTC offset/);
  assert.equal((await fetch(new URL('api/trips',base),{headers:{Cookie:skipper.jar.cookie}}).then(r=>r.json())).length,3);
  (await until('GPX action',()=>button(skipper,'routes','+ GPX leg'))).click();await pick(skipper,'gpxLeg',file(skipper,'sail.gpx',gpx()));
  assert.match(skipper.text('message'),/Training sail is now part of Winter in the Canaries/);
  await pick(skipper,'gpxLeg',file(skipper,'sail.gpx',gpx()));assert.match(skipper.text('message'),/already in Winter/);
  assert.match(skipper.text('totals'),/Distance.*NM/);assert.match(skipper.text('scope'),/calculated from GPS positions/);
  assert.doesNotMatch(skipper.text('bearings'),/HDT/);assert.match(skipper.text('bearings'),/COG/);
  assert.doesNotMatch(skipper.text('sensors'),/wind|depth|heading/i,'No invented instruments');

  // 2. Mark a moment and return to it.
  await until('debrief',()=>!skipper.$('debrief').hidden&&!skipper.$('addMarker').hidden);
  const scrub=skipper.$('scrub');scrub.value=20;scrub.oninput();const moment=skipper.text('timestamp');
  skipper.$('addMarker').click();const m=skipper.$('markerForm').elements;
  m.namedItem('title').value='We took a reef <b>here</b>';m.note.value='Earlier next time?';skipper.$('markerForm').requestSubmit();
  await until('marker',()=>!skipper.$('markerDialog').open&&skipper.$('markerList').querySelector('.markerGo'));
  scrub.value=50;scrub.oninput();assert.notEqual(skipper.text('timestamp'),moment);
  skipper.$('markerList').querySelector('.markerGo').click();assert.equal(skipper.text('timestamp'),moment);

  // Trips, one trip, one leg: every step has a way back, also with the browser's own button.
  const at=()=>skipper.$('dashboard').dataset.page,back=()=>win(skipper).history.back(),tile=()=>skipper.$('tripGrid').querySelector('.tripTile');
  skipper.$('overviewTab').click();await until('list',()=>at()==='trips'&&tile());
  assert.match(tile().textContent,/Winter in the Canaries.*legs/);tile().click();
  await until('trip',()=>at()==='trip'&&skipper.$('overview').dataset.section==='journey'&&skipper.$('itineraryList').querySelector('.legGo'));
  skipper.$('itineraryList').querySelector('.legGo').click();await until('leg',()=>at()==='leg'&&/Winter in the Canaries/.test(skipper.text('goBack')));
  assert.match(skipper.text('story'),/^Left at \d\d:\d\d UTC and arrived at/);assert.doesNotMatch(skipper.text('story')+skipper.text('findings'),/NaN|undefined|null/);
  assert.equal(skipper.$('windFrom').options.length,18);skipper.$('windFrom').value='NE';skipper.$('windFrom').onchange();assert.match(skipper.text('windNote'),/0 tacks and 0 gybes, by the wind you chose/);
  await until('moments',()=>![...skipper.$('legTabs').children].find(b=>b.dataset.leg==='moments').hidden);
  assert.ok(skipper.$('passageTabs').querySelector('[data-panel=performance]').hidden,'A GPS track has no polar and no sea readings, so no empty tab');
  skipper.$('boatCrew').click();assert.equal(skipper.$('replayView').dataset.leg,'details');
  assert.equal(skipper.$('replayView').querySelectorAll('#legChips button').length,4,'Three legs and the whole trip');assert.ok(skipper.$('logForm').hasAttribute('data-open')&&skipper.$('logView').hidden);
  skipper.$('editLog').click();assert.ok(!skipper.$('logForm').hasAttribute('data-open')&&!skipper.$('logView').hidden&&/Edit/.test(skipper.text('editLog')));skipper.$('editLog').click();
  // Another leg never takes unsaved details without asking.
  const chip=n=>[...skipper.$('legChips').children].find(b=>b.textContent===n),other=[...skipper.$('legChips').children].find(b=>b.getAttribute('aria-pressed')==='false').textContent,shown=skipper.text('tripTitle');
  skipper.$('logForm').elements.notes.value='Not saved yet';skipper.$('logForm').dataset.dirty='1';win(skipper).confirm=()=>false;chip(other).click();await new Promise(r=>setTimeout(r,150));
  assert.equal(skipper.text('tripTitle'),shown);assert.equal(skipper.$('logForm').elements.notes.value,'Not saved yet');win(skipper).confirm=()=>true;skipper.$('editLog').click();
  assert.equal(skipper.$('logForm').hasAttribute('data-open'),false);skipper.$('editLog').click();
  [...skipper.$('legTabs').children].find(b=>b.dataset.leg==='charts').click();assert.equal(skipper.$('seaLog').hidden,true);
  skipper.$('accountTab').click();assert.equal(at(),'settings');assert.equal(skipper.$('settingsPage').hidden,false);
  back();await until('back to the leg',()=>at()==='leg'&&skipper.$('settingsPage').hidden);
  back();await until('back to the trip',()=>at()==='trip');
  back();await until('back to the list',()=>at()==='trips');
  skipper.$('logbookTab').click();await until('logbook page',()=>at()==='logbook');
  skipper.$('addLog').click();assert.ok(skipper.$('addDialog').open&&skipper.$('addDialog').hasAttribute('data-logbook'));
  skipper.$('addPast').click();assert.ok(!skipper.$('addDialog').open&&skipper.$('pastDialog').open);skipper.$('cancelPast').click();
  skipper.$('overviewTab').click();await until('list again',()=>at()==='trips'&&tile());

  tile().click();await until('trip for weather',()=>at()==='trip'&&skipper.$('itineraryList').querySelector('.legGo'));skipper.$('itineraryList').querySelector('.legGo').click();await until('leg for weather',()=>at()==='leg'&&skipper.text('story'));
  while(!/Training sail/.test(skipper.text('tripTitle'))){const c=skipper.$('choose');c.value=[...c.options].find(o=>/Training sail/.test(o.textContent)).value;await c.onchange({target:c});await new Promise(r=>setTimeout(r,200))}
  // The weather file of one leg never speaks for the next one.
  const hours=[...Array(48)].map((_,i)=>Date.UTC(2026,10,20)/1000+i*3600),all=v=>hours.map(()=>v);
  await pick(skipper,'wxFile',file(skipper,'wx.json',JSON.stringify({utc_offset_seconds:0,latitude:28.2,longitude:-16.6,hourly_units:{wind_speed_10m:'kn',temperature_2m:'°C',wind_direction_10m:'°'},hourly:{time:hours,wind_speed_10m:all(12),wind_direction_10m:all(180),temperature_2m:all(20)}})));
  assert.match(skipper.text('windNote'),/you chose/,'Her own answer comes before a model');skipper.$('windFrom').value='wx';skipper.$('windFrom').onchange();assert.match(skipper.text('windNote'),/of the weather estimate/);
  const legs=skipper.$('choose'),here=legs.value;legs.value=[...legs.options].find(o=>o.value!==here).value;await legs.onchange({target:legs});
  await until('next leg',()=>skipper.$('clearWeather').hidden);assert.doesNotMatch(skipper.text('windNote'),/weather estimate/);
  legs.value=here;await legs.onchange({target:legs});await until('first leg',()=>/Training sail/.test(skipper.text('tripTitle')));
  skipper.$('wxLoad').click();await until('weather',()=>/^Wind [\d to]+ kn, mostly from N/.test(skipper.text("wxState")));assert.ok(skipper.$('wxTable').querySelectorAll('.windArrow').length>1);assert.match(skipper.text('windNote'),/of the weather estimate/);

  // The whole adventure as a film: it reaches the marker, pauses on it, and Escape returns.
  skipper.$('overviewTab').click();await until('relive',()=>!skipper.$('roomHead').hidden&&skipper.$('relive'));
  skipper.$('relive').click();await until('cinema',()=>!skipper.$('cinema').hidden&&skipper.text('cinemaLeg'));
  assert.equal(skipper.$('room').ownerDocument.activeElement,skipper.$('cinemaPlay'));assert.equal(skipper.$('dashboard').closest('main').hasAttribute('inert'),true,'Nothing behind the film takes focus');
  skipper.$('cinemaRate').value='4';skipper.$('cinemaRate').onchange({target:skipper.$('cinemaRate')});
  await until('marker shown',()=>/We took a reef/.test(skipper.text('cinemaCard'))&&!skipper.$('cinemaCard').hidden);
  assert.match(skipper.text('cinemaMiles'),/^\d+\.\d \/ \d+\.\d NM$/);assert.match(skipper.text('cinemaTime'),/UTC$/);
  skipper.$('cinemaPlay').click();assert.equal(skipper.$('cinemaPlay').getAttribute('aria-label'),'Play');
  skipper.$('cinemaScrub').value='1000';skipper.$('cinemaScrub').oninput({target:skipper.$('cinemaScrub')});
  skipper.$('cinema').dispatchEvent(new (win(skipper).KeyboardEvent)('keydown',{key:'Escape',bubbles:true}));
  assert.ok(skipper.$('cinema').hidden);
  assert.equal(skipper.$('dashboard').closest('main').hasAttribute('inert'),false,'The page is usable again');

  // Getting ready together: one shared list, ticked by whoever did it.
  const step=n=>[...skipper.$('prepareHub').querySelectorAll('.hubRow')].find(b=>b.textContent.startsWith(n));step('Tasks').click();await until('prepare',()=>skipper.$('prepareDialog').open&&skipper.$('prepareForm'));
  skipper.$('prepareText').value='Check the life jackets';skipper.$('prepareForm').requestSubmit();
  await until('line added',()=>/Check the life jackets/.test(skipper.text('prepareItems')));
  const tick=skipper.$('prepareItems').querySelector('input[type=checkbox]');tick.checked=true;tick.dispatchEvent(new (win(skipper).Event)('change'));
  await until('ticked',()=>skipper.$('prepareItems').querySelector('.prepareLine.done'));
  const whoLine=skipper.$('prepareItems').querySelector('select');whoLine.value=whoLine.options[1].value;whoLine.dispatchEvent(new (win(skipper).Event)('change'));
  await until('assigned',()=>skipper.$('prepareItems').querySelector('.by .icon'));
  // Closing a list brings back the overview, with the new progress.
  skipper.$('closePrepare').click();await until('progress',()=>/1 of 1 done/.test(step('Tasks').textContent));
  const tab=async n=>{if(skipper.$('prepareDialog').open)skipper.$('closePrepare').click();step(n).click();await until(n,()=>skipper.$('prepareDialog').open&&skipper.text('prepareTitle')===n)};
  await tab('Who can sail when');const picks=()=>[...skipper.$('prepareItems').querySelectorAll('.dayPick .yes')];picks()[0].click();
  await until('day marked',()=>picks()[0].getAttribute('aria-pressed')==='true');assert.match(skipper.$('prepareItems').querySelector('.dayWho').textContent,/Can sail: you/);
  button(skipper,'prepareItems','None').click();await until('no day',()=>picks().every(b=>b.getAttribute('aria-pressed')==='false')&&skipper.$('prepareItems').querySelectorAll('.no[aria-pressed=true]').length===picks().length);
  button(skipper,'prepareItems','All days').click();await until('every day',()=>picks().every(b=>b.getAttribute('aria-pressed')==='true'));
  await tab('Watches');skipper.$('prepareItems').querySelector('.watchForm').requestSubmit();
  await until('rota',()=>skipper.$('prepareItems').querySelectorAll('.watchLine').length>0);
  await tab('Emergency contacts');const ice=skipper.$('prepareItems').querySelector('.contactForm');
  ice.elements.contact.value='Maria';ice.elements.phone.value='+40 700 000 000';ice.requestSubmit();
  await until('contact saved',()=>/Remove mine/.test(skipper.text('prepareItems')));
  skipper.$('closePrepare').click();

  // 3. Invite through the existing flow.
  skipper.$('roomAccess').click();await until('access',()=>skipper.$('accessDialog').open);
  const f=skipper.$('accessForm').elements;f.who.value=[...f.who.options].find(o=>o.text.startsWith('Ana')).value;f.who.onchange();f.ownerName.value='Adrian';
  skipper.$('accessForm').requestSubmit();const link=await until('link',()=>skipper.$('accessLink').querySelector('input')?.value);skipper.$('accessDialog').close();
  const ana=await page({},'#'+link.split('#')[1]);await until('join',()=>!ana.$('authSwitch').hidden);await ana.auth('ana');
  await until('shared legs',()=>ana.$('routes').querySelectorAll('.legLink').length===3);
  [...ana.$('routes').querySelectorAll('.legLink')].find(n=>/Training sail/.test(n.textContent)).click();
  await until('shared marker',()=>ana.$('markerList').querySelector('.markerGo'));
  ana.$('markerList').querySelector('.markerGo').click();assert.equal(ana.text('timestamp'),moment);
  assert.match(ana.text('markerList'),/We took a reef <b>here<\/b>.*Earlier next time/);assert.equal(ana.$('markerList').querySelector('b'),null);
  assert.ok(ana.$('addMarker').hidden&&!button(ana,'markerList','Edit')&&ana.$('imports').hidden&&ana.$('boatCrew').hidden);

  // 4. Her own logbook entry, linked to the shared voyage, private, once.
  const before=(await (await fetch(new URL('api/trips',base),{headers:{Cookie:ana.jar.cookie}})).json()).length;
  await until('offer',()=>ana.text('myLog')==='Add to my logbook');
  for(let i=0;i<2;i++){
    ana.$('myLog').click();await until('entry',()=>ana.$('claimDialog').open);
    const c=ana.$('claimForm').elements;
    if(!i){assert.match(ana.text('nightHint'),/suggest/);c.role.value='Watch leader';c.night.value='0.75';c.notes.value='PRIVATE: I froze at the tack'}
    else assert.deepEqual([c.role.value,c.night.value,c.notes.value],['Watch leader','0.75','PRIVATE: I froze at the tack']);
    ana.$('claimForm').requestSubmit();await until('saved',()=>!ana.$('claimDialog').open&&ana.text('myLog')==='In my logbook');
  }
  assert.equal((await (await fetch(new URL('api/trips',base),{headers:{Cookie:ana.jar.cookie}})).json()).length,before,'The track is not copied');
  ana.$('logbookTab').click();await until('logbook',()=>/PRIVATE: I froze/.test(ana.text('history')));
  assert.equal([...ana.$('history').querySelectorAll('.historyRow')].filter(n=>/Training sail/.test(n.textContent)).length,1);

  // The skipper cannot read it, a third account reaches nothing.
  const id='123e4567-e89b-42d3-a456-426614174000',get=(jar,path)=>fetch(new URL('api/'+path,base),{headers:{Cookie:jar.cookie}}).then(async r=>[r.status,await r.text()]);
  for(const path of ['adventure?id='+id,'passport','logbook','admin'])assert.doesNotMatch((await get(skipper.jar,path))[1],/froze/,path);
  skipper.$('passportTab').click();skipper.$('logbookTab').click();await until('skipper logbook',()=>/Training sail/.test(skipper.text('history')));assert.doesNotMatch(skipper.text('passport'),/froze/);
  const bob=await page();await until('sign in',()=>!bob.$('auth').hidden);await bob.auth('bob');
  await until('bob',()=>!bob.$('dashboard').hidden&&bob.text('workspaceTitle')==='Your trips');
  const leg=JSON.parse((await get(ana.jar,'adventure?owner=1&id='+id))[1]).legs[0].leg;
  for(const path of ['adventure?owner=1&id='+id,'adventure-track?owner=1&id='+id+'&leg='+leg])assert.equal((await get(bob.jar,path))[0],404);
  assert.equal((await get(bob.jar,'trips?owner=1'))[0],403);
  const direct=await page(bob.jar,'?view=a-1-'+id);await until('direct link shows his own account',()=>direct.text('workspaceTitle')==='Your trips');
  assert.doesNotMatch(direct.$('dashboard').textContent,/Canaries|reef/);

  // A leg only the logbook knows: shown to the crew, confirmed by each person for themselves.
  skipper.$('overviewTab').click();await until('itinerary',()=>!skipper.$('itinerary').hidden&&skipper.$('itineraryList').children.length===3&&/NM GPS/.test(skipper.text('itineraryTotal')));
  const gps=+skipper.text('itineraryTotal').match(/[\d.]+/)[0];
  skipper.$('addManual').click();const l=skipper.$('manualForm').elements;
  for(const [k,v] of Object.entries({from:'Masca',to:'Las Galletas',date:'2026-12-06',miles:'25'}))l.namedItem(k).value=v;
  skipper.$('manualForm').requestSubmit();
  await until('own entry offered',()=>!skipper.$('manualDialog').open&&skipper.$('claimDialog').open);
  assert.equal(skipper.$('claimForm').elements.miles.value,'25');assert.match(skipper.text('nightHint'),/Not recorded/);
  skipper.$('claimForm').requestSubmit();await until('logged',()=>!skipper.$('claimDialog').open&&button(skipper,'itineraryList','In my logbook'));
  assert.equal(skipper.text('itineraryTotal'),(gps+25).toFixed(2)+' NM · '+gps.toFixed(2)+' GPS + 25 logbook');
  assert.match(skipper.text('itineraryList'),/Masca – Las Galletas.*From logbook · no GPS.*25\sNM/);assert.match(skipper.text('roomFacts'),/4 legs/);
  await until('No track is invented',()=>skipper.$('routes').querySelectorAll('.adventure .legLink').length===3);
  win(ana).eval('showOverview(true)');ana.$('room').ownerDocument.dispatchEvent(new (win(ana).Event)('visibilitychange'));
  await until('crew sees it',()=>/Masca – Las Galletas/.test(ana.text('itineraryList')));
  assert.ok(ana.$('addManual').hidden&&!button(ana,'itineraryList','Edit'));
  button(ana,'itineraryList','Add to my logbook').click();await until('claim',()=>ana.$('claimDialog').open);
  ana.$('claimForm').elements.notes.value='PRIVATE: seasick';ana.$('claimForm').requestSubmit();
  await until('crew logged',()=>!ana.$('claimDialog').open&&button(ana,'itineraryList','In my logbook'));
  for(const path of ['adventure?id='+id,'passport'])assert.doesNotMatch((await get(skipper.jar,path))[1],/seasick/);
  assert.doesNotMatch((await get(bob.jar,'passport'))[1],/Masca/);
  // A photo of that day belongs to the leg, without a place on the map.
  const shot=new (win(ana).File)([new (win(ana).Uint8Array)([...tiny,7])],'day.jpg',{type:'image/jpeg'});
  await pick(ana,'photoFiles',shot);await until('photo read',()=>ana.$('photoDialog').open&&!ana.$('sendPhotos').disabled);ana.$('photoPick').requestSubmit();
  await until('photo added',()=>!ana.$('photoDialog').open&&ana.$('memoryList').querySelector('.photoOpen'));
  ana.$('memoryList').querySelector('.photoOpen').click();const when=ana.$('photoForm').elements;when.taken.value='2026-12-06T17:56:00';when.place.value='track';ana.$('photoForm').requestSubmit();
  await until('tied to the leg',()=>/Masca – Las Galletas \(same day\)/.test(ana.text('viewMeta'))&&/No location/.test(ana.text('viewMeta')));
  ana.$('photoView').close();assert.equal(ana.$('itineraryList').querySelectorAll('.typed .legShots button').length,1);
  ana.$('logbookTab').click();await until('in the logbook',()=>/Masca – Las Galletas.*25.00 NM.*Confirmed/.test(ana.text('history')));

  // What the crew spent: Ana adds a cost, the skipper pays his part, and both see it settled.
  const reread=async p=>{p.$('room').ownerDocument.dispatchEvent(new (win(p).Event)('visibilitychange'))};
  assert.equal(ana.$('openExpenses').hidden,false);ana.$('openExpenses').click();await until('expenses',()=>ana.$('expenseDialog').open);
  const cost=ana.$('expenseForm').elements;assert.equal(cost.payer.selectedOptions[0].text,'Ana Test (you)','You are the one who paid, unless you say otherwise');
  const names=()=>[...ana.$('expenseFor').querySelectorAll('input')];assert.deepEqual(names().map(i=>[i.parentElement.textContent,i.checked]),[['Adrian',true],['Ana Test',true]]);
  cost.title.value='Marina <b>San Miguel</b>';cost.amount.value='45,555';ana.$('expenseForm').requestSubmit();assert.match(ana.text('expenseMsg'),/Enter an amount/);
  cost.amount.value='45,51';ana.$('expenseForm').requestSubmit();
  await until('cost added',()=>/Marina <b>San Miguel<\/b>.*paid by you for everyone · about 22.7[56] EUR each.*45.51 EUR/.test(ana.text('expenseList')));
  assert.match(ana.text('expenseSettle'),/Adrian owes you 22.76 EUR/);assert.match(ana.text('expenseSettle'),/You45\.5122\.7[56]\+22\.7[56]/,'Paid, share and balance');assert.equal(cost.title.value,'');ana.$('closeExpenses').click();
  await until('row',()=>ana.text('expenseState')==='1 to settle');
  skipper.$('openExpenses').click();await until('who are you',()=>skipper.$('expenseDialog').open&&skipper.$('expenseSelf').classList.contains('ask'));
  assert.equal(skipper.$('expenseForm').hidden,true,'First the owner says who they are');const mine=skipper.$('expenseMe');mine.value=[...mine.options].find(o=>o.text==='Adrian').value;mine.onchange();
  await until('skipper sees it',()=>!skipper.$('expenseForm').hidden&&/You owe Ana Test 22.76 EUR/.test(skipper.text('expenseSettle')));
  button(skipper,'expenseSettle','Mark as paid').click();await until('paid',()=>/Everyone is even/.test(skipper.text('expenseSettle')));
  assert.match(skipper.text('expenseList'),/You paid Ana Test/);
  // Ana corrects the cost while the skipper has it open: his old figures must not come back unseen.
  button(skipper,'expenseList','Edit').click();const his=skipper.$('expenseForm').elements;his.amount.value='50';
  ana.$('openExpenses').click();await until('ana again',()=>ana.$('expenseDialog').open&&button(ana,'expenseList','Edit'));button(ana,'expenseList','Edit').click();
  ana.$('expenseForm').elements.amount.value='20';ana.$('expenseForm').requestSubmit();await until('corrected',()=>/20.00 EUR/.test(ana.text('expenseList')));ana.$('closeExpenses').click();
  skipper.$('expenseForm').requestSubmit();await until('told',()=>/Someone changed this expense/.test(skipper.text('expenseMsg')));assert.equal(his.amount.value,'20.00');
  his.amount.value='45.51';skipper.$('expenseForm').requestSubmit();await until('settled again',()=>/Everyone is even/.test(skipper.text('expenseSettle')));skipper.$('closeExpenses').click();await until('settled',()=>skipper.text('expenseState')==='All settled');
  assert.equal((await get(bob.jar,'adventure?owner=1&id='+id))[0],404);

  // A plan has a route: points by position, their distances, and a draft that survives leaving the tab.
  skipper.$('overviewTab').click();await until('list for a plan',()=>at()==='trips');skipper.$('newAdventure').click();
  const planned=skipper.$('planForm').elements;planned.namedItem('name').value='Azores next';planned.namedItem('from').value='Horta';planned.namedItem('boat').value='Demo Breeze';skipper.$('planForm').requestSubmit();
  await until('plan page',()=>!skipper.$('roomHead').hidden&&at()==='trip'&&skipper.text('roomTitle')==='Azores next');
  const part=n=>[...skipper.$('tripTabs').children].find(b=>b.dataset.section===n);assert.equal(part('journey').textContent,'Route');part('journey').click();
  const point=t=>{skipper.$('routeWhere').value=t;skipper.$('routeAdd').requestSubmit()};
  point('Horta');assert.match(skipper.text('routeMsg'),/Write a position/);point('38.53, -28.62');point('39°31.8′N 28°37.2′W');
  assert.match(skipper.text('routeTotal'),/^60\.0 NM · about 12 h 0\d min$/);assert.match(skipper.text('routeList'),/60\.0 NM · 000° true/);
  assert.equal(skipper.$('routeList').querySelector('input').placeholder,'Horta');
  part('crew').click();skipper.$('overviewTab').click();await until('list',()=>at()==='trips');
  [...skipper.$('planList').querySelectorAll('.planOpen')].find(b=>b.textContent==='Azores next').click();await until('plan again',()=>!skipper.$('roomHead').hidden&&skipper.text('roomTitle')==='Azores next');part('journey').click();
  assert.equal(skipper.$('routeList').children.length,2,'An unsaved route waits');skipper.$('routeSave').click();
  skipper.$('routeLeave').value=new Date(Date.now()+2*86400000).toISOString().slice(0,10)+'T08:00';skipper.$('routeAsk').click();
  await until('forecast',()=>/^Wind .* kn/.test(skipper.text('routeSky'))&&skipper.$('routeTable').querySelectorAll('.windArrow').length>2);assert.match(skipper.text('routeTable'),/Ahead|Close/);
  skipper.$('routeLeave').value='2029-01-01T08:00';skipper.$('routeLeave').onchange();assert.equal(skipper.$('routeTable').children.length,0);skipper.$('routeAsk').click();await until('too far',()=>/two weeks ahead/.test(skipper.text('routeSky')));
  await until('route saved',()=>/Route saved/.test(skipper.text('routeMsg'))&&skipper.$('routeSave').hidden);
  // A saved route is only looked at until the owner asks to change it.
  assert.ok(!skipper.$('routeEdit').hidden&&skipper.$('routeAdd').hidden&&!skipper.$('routeList').querySelector('input,button'));
  skipper.$('routeEdit').click();assert.ok(skipper.text('routeEdit')==='Done'&&!skipper.$('routeAdd').hidden&&skipper.$('routeList').querySelector('input'));
  skipper.$('routeEdit').click();assert.ok(skipper.text('routeEdit')==='Edit route'&&skipper.$('routeAdd').hidden);skipper.$('routeEdit').click();
  skipper.$('routeLeave').value=new Date(Date.now()+2*86400000).toISOString().slice(0,10)+'T08:00';
  // The forecast goes with the route it was asked for.
  point('45, -20');assert.equal(skipper.$('routeTable').children.length,0);skipper.$('routeAsk').click();await until('forecast again',()=>/^Wind .* kn/.test(skipper.text('routeSky')));
  skipper.$('routeList').lastElementChild.querySelector('[aria-label^=Remove]').click();assert.match(skipper.text('routeSky'),/changed. Ask/);
  part('prepare').click();part('journey').click();assert.equal(skipper.$('routeList').children.length,2);
  // Recorded before its route was saved: the choice stays on the trip.
  point('39.53, -28.0');const next=JSON.parse((await get(skipper.jar,'logbook'))[1]).plans.find(p=>p.row.name==='Azores next');
  (await until('plan GPX',()=>!skipper.$('moreGpx').hidden&&skipper.$('moreGpx'))).click();await pick(skipper,'gpxLeg',file(skipper,'azores.gpx',gpx(40,38.4).replaceAll('2026-11-20','2027-01-20')));
  await until('leg added',()=>/Azores next/.test(skipper.text('message')));skipper.$('overviewTab').click();await until('list',()=>at()==='trips');
  (await until('sailed',()=>skipper.$('tripGrid').querySelector('[data-trip="'+next.id+'"]'))).click();await until('unsaved notice',()=>!skipper.$('routeDraft').hidden);
  skipper.$('draftSave').click();await until('saved from the trip',()=>skipper.$('routeDraft').hidden);
  assert.equal(JSON.parse((await get(skipper.jar,'adventure?id='+next.id))[1]).route.points.length,3);

  // A model of her choice, with her own key: kept in her browser, checked, used once per question and never stored by the service.
  const store=win(ana).localStorage,slot='deckfin.ai.ana@example.invalid';
  win(ana).eval('showOverview(true)');await until('ana trip',()=>!ana.$('tripAsk').hidden);assert.match(ana.text('tripBest'),/^Best mile \d+\.\d kn/);assert.match(ana.text('tripCompare'),/Fastest under way: .* kn/);
  ana.$('askTrip').click();assert.equal(ana.$('askForm').hidden,true,'Nothing can be sent without a key');ana.$('aiToAccount').click();assert.equal(ana.$('settingsPage').hidden,false);
  const key=v=>{ana.$('aiKey').value=v;ana.$('aiForm').requestSubmit()};
  key('hello');assert.match(ana.text('aiNote'),/does not look like/);key('sk-wrong-0123456789abc');await until('refused key',()=>/did not accept/.test(ana.text('aiNote')));assert.doesNotMatch(store.getItem(slot)||'',/sk-wrong/);
  key('sk-synthetic-0123456789');await until('key works',()=>/The key works/.test(ana.text('aiNote')));
  assert.equal(ana.$('aiKey').value,'');assert.equal(ana.$('aiKeyTail').textContent,'Key ending in 6789, kept in this browser');assert.equal(ana.$('aiModel').value,'claude-opus-5-5');
  ana.$('aiModel').value='claude-haiku-5-5';ana.$('aiModel').onchange();
  win(ana).eval('showOverview(true)');await until('trip again',()=>!ana.$('tripAsk').hidden);ana.$('askTrip').click();assert.equal(ana.$('askAi').disabled,true,'The analysis starts by itself');
  assert.match(ana.text('aiUsing'),/Anthropic · Claude Haiku 5.5/);assert.doesNotMatch(ana.text('aiSent'),/Masca|Training|Ana|28\.|-16/,'Figures only');assert.match(ana.text('aiSent'),/distance_nm/);
  ana.$('aiPlaces').checked=true;ana.$('aiPlaces').onchange();assert.match(ana.text('aiSent'),/Bavaria C42/);
  await until('answer',()=>/Demo answer/.test(ana.text('aiTalk')));assert.equal(ana.$('aiTalk').querySelectorAll('li').length,2);assert.equal(ana.$('aiTalk').querySelector('b'),null);
  assert.match(ana.text('aiTalk'),/Written by claude-haiku-5-5.*876 tokens.*can be wrong/);ana.$('closeAi').click();
  ana.$('askTrip').click();assert.match(ana.text('aiTalk'),/Demo answer/,'A paid answer stays');
  // Then her questions, each with what was said before. A question from the list works too.
  assert.match(ana.text('aiPlain'),/^Leg 1: .*NM/);ana.$('askForm').requestSubmit();assert.equal(ana.$('askAi').disabled,false,'An empty question is not sent');
  ana.$('aiQuestion').value='Why <b>so</b> slow?';ana.$('askForm').requestSubmit();await until('second answer',()=>ana.$('aiTalk').querySelectorAll('.aiTurn').length===2&&!ana.$('askAi').disabled);
  assert.equal(ana.$('aiTalk').querySelector('.aiAsked').textContent,'Why <b>so</b> slow?');assert.equal(ana.$('aiQuestion').value,'');
  ana.$('aiIdeas').querySelector('button').click();await until('third answer',()=>ana.$('aiTalk').querySelectorAll('.aiTurn').length===3&&!ana.$('askAi').disabled);
  ana.$('aiAgain').click();await until('a new analysis',()=>ana.$('aiTalk').querySelectorAll('.aiTurn').length===1&&!ana.$('askAi').disabled);
  // The reply to the question gets lost on the way. The same answer is found, and asked for once.
  const real=win(ana).fetch;let asked=0;win(ana).fetch=async(...a)=>{const r=await real(...a);if(/ai-start/.test(a[0])&&!asked++)throw new TypeError('Load failed');return r};
  ana.$('aiLanguage').value='ro';ana.$('aiQuestion').value='And now?';ana.$('askForm').requestSubmit();await until('found again',()=>!ana.$('askAi').disabled&&ana.$('aiTalk').querySelectorAll('.aiTurn').length===2);
  assert.equal(ana.text('aiState'),'');assert.equal(asked,1);win(ana).fetch=real;
  // Asked, then the page was reloaded: opening it again finds the answer that was waiting.
  const saved=JSON.parse(store.getItem(slot)),subject=Object.keys(saved.answers)[0];saved.answers={};
  const waiting='0a1b2c3d-0000-4000-8000-000000000001';saved.pending={[subject]:{job:waiting,at:Date.now()}};store.setItem(slot,JSON.stringify(saved));
  await real('api/ai-start',{method:'POST',headers:{'Content-Type':'application/json','X-Deckfin':'1'},body:JSON.stringify({account:'ana@example.invalid',job:waiting,provider:'anthropic',key:'sk-synthetic-0123456789',model:'claude-opus-5-5',facts:{},question:'',language:'en'})});
  ana.$('closeAi').click();ana.$('askTrip').click();await until('waiting answer',()=>/Written by claude-opus-5-5/.test(ana.text('aiTalk')));ana.$('closeAi').click();

  // A map over the whole screen: the button, Escape and Back close it, and the trip stays open.
  skipper.$('overviewTab').click();await until('list for the map',()=>at()==='trips');[...skipper.$('tripGrid').querySelectorAll('.tripTile')].find(b=>/Winter/.test(b.textContent)).click();
  await until('trip for the map',()=>at()==='trip'&&!skipper.$('roomHead').hidden);const frame=skipper.$('atlasMap'),big=frame.querySelector('.bigMap');
  big.click();assert.ok(frame.classList.contains('big'));assert.equal(big.getAttribute('aria-label'),'Close the full-size map');skipper.$('atlasPlus').click();
  skipper.$('room').ownerDocument.dispatchEvent(new (win(skipper).KeyboardEvent)('keydown',{key:'Escape'}));assert.ok(!frame.classList.contains('big'));await until('its step is gone',()=>!win(skipper).history.state?.map);
  big.click();back();await until('map closed by Back',()=>!frame.classList.contains('big'));assert.equal(at(),'trip');
  big.click();assert.ok(skipper.$('viewTabs').hasAttribute('inert')&&!frame.closest('[inert]'));skipper.$('accountTab').onclick();assert.ok(!frame.classList.contains('big')&&!skipper.$('viewTabs').hasAttribute('inert'),'Another page closes it');

  // What failed is not asked again by itself, and a second tab does not store an answer twice.
  const opened=async()=>{ana.$('askTrip').click();await new Promise(r=>setTimeout(r,60))},kept=()=>JSON.parse(store.getItem(slot)),trip0=()=>Object.keys(kept().answers)[0];
  {const v=kept(),k=trip0();v.answers={};v.pending={};v.tried={[k]:{at:Date.now(),why:'The model ran out of room.'}};store.setItem(slot,JSON.stringify(v));let asks=0;const go=win(ana).fetch;win(ana).fetch=(...a)=>{if(/ai-start/.test(a[0]))asks++;return go(...a)};
    for(let i=0;i<3;i++){await opened();assert.match(ana.text('aiState'),/ran out of room.*Tap Analyse.*bills it again/);ana.$('closeAi').click()}
    assert.equal(asks,0);await opened();ana.$('askForm').requestSubmit();await until('asked by hand',()=>ana.$('aiTalk').querySelectorAll('.aiTurn').length===1&&!ana.$('askAi').disabled);assert.equal(asks,1);ana.$('closeAi').click();
    const w=kept(),turn=w.answers[k].turns[0];w.pending={[k]:{job:turn.job,question:'',at:Date.now()}};store.setItem(slot,JSON.stringify(w));await opened();await until('same answer',()=>!ana.$('askAi').disabled&&!kept().pending[k]);assert.equal(kept().answers[k].turns.length,1);ana.$('closeAi').click();
    // A browser without room: the answer is shown and nothing is started again unasked.
    const x=kept();x.answers={};x.tried={};store.setItem(slot,JSON.stringify(x));asks=0;const proto=win(ana).Storage.prototype,set=proto.setItem;proto.setItem=()=>{throw Error('full')};await opened();assert.match(ana.text('aiState'),/no room/);assert.equal(asks,0);proto.setItem=set;ana.$('closeAi').click();win(ana).fetch=go}

  // Dropped to make room, or refused after a failure: neither starts by itself again.
  {const ai=id=>win(ana).eval(`Ai.open({id:'${id}',name:'${id}',legs:[{metrics:Metrics.analyse(points)}],boat:{}})`),v=kept();let asks=0,busy=false;const go=win(ana).fetch;
    win(ana).fetch=async(...a)=>{if(/ai-start/.test(a[0])){asks++;if(busy)return {ok:false,status:409,json:async()=>({error:'Another analysis is still running. Wait for it to finish.'})}}return go(...a)};
    v.answers={old:{text:'Old answer',cut:false,model:'m',read:1,wrote:1,at:1}};v.tried={failed:{at:2,why:'The model ran out of room.'}};v.pending={};for(let i=0;i<39;i++)v.answers['x'+i]={turns:[{question:'',text:'t',cut:false,model:'m',read:1,wrote:1,at:5+i}],at:5+i};store.setItem(slot,JSON.stringify(v));
    ai('new one');await until('forty-first',()=>kept().answers['new one']&&!ana.$('askAi').disabled);assert.ok(!kept().answers.old);ana.$('closeAi').click();
    ai('old');assert.match(ana.text('aiState'),/no longer kept.*bills it again/);assert.equal(asks,1);ana.$('closeAi').click();
    ai('failed');busy=true;ana.$('askForm').requestSubmit();await until('refused',()=>!ana.$('askAi').disabled&&/still running/.test(ana.text('aiState')));busy=false;ana.$('closeAi').click();ai('failed');assert.match(ana.text('aiState'),/ran out of room/);assert.equal(asks,2);ana.$('closeAi').click();
    // Asked before a reload for another trip: fetched while this one is open.
    const job='0a1b2c3d-0000-4000-8000-000000000009',w=kept();w.pending={elsewhere:{job,question:'',name:'Elsewhere',at:Date.now()}};w.tried.failed={at:1,why:'x'};store.setItem(slot,JSON.stringify(w));
    await go('api/ai-start',{method:'POST',headers:{'Content-Type':'application/json','X-Deckfin':'1'},body:JSON.stringify({account:'ana@example.invalid',job,provider:'anthropic',key:'sk-synthetic-0123456789',model:'claude-opus-5-5',facts:{},question:'',language:'en'})});
    ai('failed');await until('collected',()=>kept().answers.elsewhere);ana.$('closeAi').click();win(ana).fetch=go}

  // A second analysis opened while the first one runs says so, costs nothing and starts when the first is done.
  {const ai=code=>win(ana).eval(code),of=id=>`Ai.open({id:'${id}',name:'${id}',legs:[{metrics:Metrics.analyse(points)}],boat:{}})`;
    ai(of('leg one'));assert.equal(ana.$('askAi').disabled,true);ana.$('closeAi').click();ai(of('leg two'));assert.match(ana.text('aiState'),/The analysis of leg one is still running/);
    await until('second starts by itself',()=>kept().answers['leg one']&&kept().answers['leg two']&&!ana.$('askAi').disabled);assert.equal(kept().answers['leg one'].turns.length,1);assert.equal(kept().answers['leg two'].turns.length,1);ana.$('closeAi').click()}

  // Photos can be added from the top of the trip, by the crew too.
  assert.equal(ana.$('heroPhotos').hidden,false);let picked=0;ana.$('photoFiles').click=()=>{picked++};ana.$('heroPhotos').click();assert.equal(picked,1);assert.equal(ana.$('overview').dataset.section,'memories');delete ana.$('photoFiles').click;

  // Past experience: by hand, from CSV, and a private page.
  ana.$('importPast').click();ana.$('csvPrompt').click();await until('prompt',()=>/Prompt copied/.test(ana.text('csvSummary')));assert.match(win(ana).copied,/Never invent/);
  const csv='Date,Boat,From,To,Role,Days,Miles,Tidal\n06/07/2019,Wild Rose,Split,Vis,Crew,7,145,yes\n31/02/2020,Bad,,,Crew,1,10\n';
  for(const expected of [/1 past trips imported/,/0 past trips imported. 1 were already there/]){
    ana.$('importPast').click();await pick(ana,'csvFile',file(ana,'rya.csv',csv));
    assert.match(ana.text('csvSummary'),/1 trip ready, 145.0 NM. 1 rows need attention/);assert.match(ana.text('csvErrors'),/Row 3/);
    ana.$('csvImport').click();await until('imported',()=>expected.test(ana.text('pastStatus')));
  }
  assert.match(ana.text('history'),/Split – Vis.*Logged by you/);
  const W=win(ana),photo=new W.File([new W.Uint8Array(tiny)],'page.jpg',{type:'image/jpeg'});
  const review=text=>[...ana.$('reviewList').querySelectorAll('button')].find(b=>b.textContent===text);
  ana.$('passportTab').click();await until('tides',()=>/145 NM need/.test(ana.text('passportTides')));ana.$('logbookTab').click();await until('back',()=>review('All under 24 m'));
  review('All under 24 m').click();await until('bulk lengths',()=>!review('All under 24 m'));
  ana.$('passportTab').click();await until('tides',()=>/145 NM under/.test(ana.text('passportTides')));ana.$('logbookTab').click();
  // Who was aboard, with their roles. Private, and filled in again from a later CSV.
  assert.match(ana.text('logbookTotals'),/All miles.*NM · 145 from logbook \+|All miles/);
  review('Add people').click();assert.equal(ana.$('peopleDialog').open,true);
  const people=ana.$('peopleRows'),row=()=>people.lastElementChild;
  row().querySelector('input').value='John Smith';row().querySelector('select').value='Instructor';
  ana.$('addPerson').click();row().querySelector('input').value='Adrian';row().querySelector('select').value='Skipper';
  ana.$('peopleForm').requestSubmit();
  await until('people saved',()=>!ana.$('peopleDialog').open&&/John Smith \(instructor\), Adrian \(skipper\)/.test(ana.text('history')));
  ana.$('passportTab').click();await until('sailed together',()=>/John Smith Instructor.*1 trip/.test(ana.text('mates')));
  assert.equal(ana.text('mates').match(/Adrian/g).length,1,'The same Adrian as on the shared adventure');assert.match(ana.text('cv'),/John Smith \(Instructor\)/);
  for(const path of ['passport','logbook','adventure?id='+id])assert.doesNotMatch((await get(skipper.jar,path))[1],/John Smith/);
  ana.$('logbookTab').click();
  await pick(ana,'pageFiles',photo);await until('page',()=>ana.$('pageGrid').children.length===1&&/1 page added/.test(ana.text('pastStatus')));
  ana.$('pageGrid').firstElementChild.click();ana.$('pageEntry').click();assert.ok(ana.$('pastDialog').open&&!ana.$('pastPage').hidden);
  const p=ana.$('pastForm').elements;p.start.value=p.end.value='2018-05-01';p.namedItem('boat').value='Dinghy';p.days.value='1';p.miles.value='6';ana.$('pastForm').requestSubmit();
  await until('past entry',()=>!ana.$('pastDialog').open&&/Dinghy/.test(ana.text('history')));
  const totals=ana.text('logbookTotals');
  ana.$('addPassage').click();p.start.value=p.end.value='2019-07-07';
  p.namedItem('boat').value='Wild Rose';p.miles.value='71';p.planned.value='67';p.overnight.checked=true;p.role.value='Skipper';
  p.from.value='Port A';p.to.value='Port B';ana.$('pastForm').requestSubmit();
  await until('passage only',()=>/Passage only/.test(ana.text('history')));
  assert.equal(ana.text('logbookTotals'),totals);
  const trip=[...ana.$('history').querySelectorAll('.tripCard')].find(n=>/Split – Vis/.test(n.textContent));assert.match(trip.textContent,/Port A.*Passage only/,'A passage sits inside its trip');
  ana.$('passportTab').click();await until('long passages',()=>/1 of 1 logged passage counts/.test(ana.text('longPassages')));
  assert.match(ana.text('cv'),/Split – Vis/);
  await new Promise(r=>setTimeout(r,600));
});
