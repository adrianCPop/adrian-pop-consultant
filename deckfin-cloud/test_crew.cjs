// The real UI in jsdom against the real service with synthetic accounts. jsdom on NODE_PATH.
const {spawn}=require('node:child_process');
const {until,open,tiny,assert}=require('./ui_harness.cjs');
(async()=>{
  const server=spawn('python3',['-B',__dirname+'/seed_test_server.py'],{stdio:['ignore','pipe','inherit']});
  const base=String(await new Promise(r=>server.stdout.once('data',r))).trim(),pages=[];
  const page=async(...a)=>{const p=await open(base,...a);pages.push(p);return p};
  try{
    const owner=await page();
    await until('signed out',()=>!owner.$('auth').hidden);await owner.auth('adrian');
    await until('dashboard',()=>!owner.$('boatCrew').disabled);
    owner.$('overviewTab').click();
    await until('room',()=>!owner.$('room').hidden&&owner.text('roomTitle')==='Winter in the Canaries');
    assert.match(owner.text('roomMeta'),/Only you/);
    const ow=owner.$('atlas').ownerDocument.defaultView;
    // Marine and Depth lie over the map tiles, each with its own credit, and never without them.
    const OldImage=ow.Image;for(const id of ['atlasTiles','tiles','passportTiles','routeTiles']){
      const marine=owner.$(id+'Marine'),depth=owner.$(id+'Depth'),base=owner.$(id);
      const urls=(level=8,x=0,y=0)=>{const seen=[];ow.Image=class {set src(url){seen.push(url)}};ow.eval("cache.clear();basemap($('atlas').getContext('2d'),100,100,"+x+","+y+","+level+",true,layersOn('"+id+"'))");return seen};
      if(!base.checked)base.click();
      assert.equal(marine.checked,false);assert.equal(depth.checked,false);
      assert.deepEqual(urls(),['https://tile.openstreetmap.org/8/0/0.png']);
      marine.click();assert.equal(base.checked,true);
      assert.deepEqual(urls().slice(1),['https://t1.openseamap.org/seamark/8/0/0.png']);
      assert.equal(owner.$(id+'Source').hidden,false);assert.equal(owner.$(id+'DepthSource').hidden,true);
      depth.click();assert.equal(owner.$(id+'DepthSource').hidden,false);
      assert.match(owner.text(id+'DepthSource'),/EMODnet.*CC BY 4\.0.*not for navigation/i);
      const all=urls();assert.equal(all.length,4);
      assert.equal(all[1],'https://tiles.emodnet-bathymetry.eu/latest/mean_atlas_land/web_mercator/8/0/0.png');
      assert.match(all[3],/seamark/);
      // The lines are asked for the same square as the tile they lie on.
      const q=new URL(urls(10,464*256+10,428*256+10)[2]);assert.equal(q.host,'ows.emodnet-bathymetry.eu');assert.equal(q.searchParams.get('LAYERS'),'emodnet:contours');
      const box=q.searchParams.get('BBOX').split(',').map(Number),side=2*20037508.342789244/1024;
      [-20037508.342789244+464*side,20037508.342789244-429*side,-20037508.342789244+465*side,20037508.342789244-428*side].forEach((v,i)=>assert.ok(Math.abs(v-box[i])<.01,i+' '+box[i]));
      // Far out the lines would run into one band. The relief stays.
      assert.deepEqual(urls(6).filter(u=>/wms/.test(u)),[]);assert.equal(urls(6).length,3);assert.equal(urls(7).length,4);
      // Relief ends at 15 levels, seamarks at 17: above that a parent is cropped.
      const deep=urls(18,120000*256,110000*256);assert.match(deep[1],/web_mercator\/15\/15000\/13750\.png/);assert.match(deep[3],/seamark\/17\/60000\/55000/);
      base.click();for(const x of [marine,depth]){assert.equal(x.checked,false);assert.equal(x.disabled,true)}
      assert.equal(owner.$(id+'DepthSource').hidden,true);assert.deepEqual([...ow.eval("layersOn('"+id+"')")],[]);
      base.click();
    }
    // A square that failed is asked for again later, not at once.
    {
      let late,tries=0;const wait=ow.setTimeout;ow.setTimeout=(f,ms)=>ms===10000?(late=f,0):wait(f,ms);
      ow.Image=class {set src(_){tries++;this.onerror()}};
      const draw=()=>ow.eval("basemap($('atlas').getContext('2d'),100,100,0,0,8,true,[])");
      ow.eval('cache.clear()');draw();draw();assert.equal(tries,1);late();draw();assert.equal(tries,2);ow.setTimeout=wait;
    }
    ow.Image=OldImage;
    // During a release the new script can meet the page from before it, without the new switch.
    const previous=await page({},'',h=>h.replace(/<label[^>]*><input type="checkbox" id="\w+Depth"> Depth<\/label>/g,'').replace(/<span id="\w+DepthSource" hidden>.*?navigation<\/span>/g,''));
    assert.equal(previous.$('tilesDepth'),null);assert.equal(previous.$('tilesDepthSource'),null);
    await until('old page runs',()=>!previous.$('auth').hidden);await previous.auth('adrian');
    await until('old page signed in',()=>!previous.$('boatCrew').disabled);
    owner.$('routes').querySelector('.shareAdventure').click();
    await until('dialog',()=>owner.$('accessDialog').open);
    const form=owner.$('accessForm').elements;
    const choose=name=>{form.who.value=[...form.who.options].find(o=>o.text.startsWith(name)).value;form.who.onchange()};
    assert.deepEqual([...form.who.options].map(o=>o.text),['Someone new…','Adrian','Ana Test']);
    choose('Ana Test');form.ownerName.value='Adrian';
    owner.$('accessForm').requestSubmit();
    const link=await until('link',()=>owner.$('accessLink').querySelector('input')?.value);
    assert.match(link,/#join=/);assert.match(owner.text('accessList'),/Ana Test.*not opened yet/);
    owner.$('accessDialog').close();

    // A friend registers through the link and sees only this adventure.
    const ana=await page({},'#'+link.split('#')[1]);
    await until('join form',()=>/Join the trip/.test(ana.text('authTitle')));
    await until('who invites',()=>/Adrian invites you to Winter in the Canaries/.test(ana.$('auth').textContent));
    assert.equal(ana.$('authSwitch').hidden,false);
    await ana.auth('ana');
    await until('shared adventure',()=>ana.text('workspaceTitle')==='Winter in the Canaries'&&!ana.$('room').hidden&&ana.$('routes').querySelectorAll('.legLink').length===2);
    assert.equal(ana.$('imports').hidden,true);assert.equal(ana.$('admin').hidden,true);assert.equal(ana.$('roomAccess').hidden,true);
    assert.equal(ana.$('boatCrew').hidden,true);assert.equal(ana.$('routes').querySelector('.shareAdventure'),null);
    assert.match(ana.text('routes'),/Whales off the bow/);
    const visible=ana.$('dashboard').textContent;
    assert.doesNotMatch(visible,/SECRET|Private outing|adrian@example/);
    assert.ok(!ana.calls.some(c=>/^api\/(trips|track|logbook|devices|admin)/.test(c)),'Only adventure endpoints are used');
    const memory=ana.$('memoryForm').elements;
    memory.body.value='Coffee at <b>sunrise</b>';memory.leg.value=memory.leg.options[1].value;
    ana.$('memoryForm').requestSubmit();
    await until('memory',()=>ana.$('memoryList').querySelector('.memory'));
    assert.match(ana.text('memoryList'),/Ana Test/);assert.match(ana.text('memoryList'),/Morning Sail/);
    assert.equal(ana.$('memoryList').querySelector('b'),null,'Memories are text, never markup');
    // Putting a new text aside keeps it.
    ana.$('newMemory').click();ana.$('memoryForm').elements.body.value='Half a story';ana.$('cancelMemory').click();
    assert.ok(!ana.$('memoryForm').hasAttribute('data-open')&&!ana.$('newMemory').hidden);ana.$('newMemory').click();assert.equal(ana.$('memoryForm').elements.body.value,'Half a story');
    ana.$('memoryForm').elements.body.value='';ana.$('cancelMemory').click();
    // Photos: two files, one added twice, then a reaction, a comment and a manual time.
    const win=ana.$('room').ownerDocument.defaultView,photo=n=>new win.File([new win.Uint8Array([...tiny,n])],'IMG_'+n+'.jpg',{type:'image/jpeg'});
    const pick=async(...files)=>{
      Object.defineProperty(ana.$('photoFiles'),'files',{value:files,configurable:true});
      ana.$('photoFiles').onchange({target:ana.$('photoFiles')});
      await until('photos read',()=>ana.$('photoDialog').open&&!ana.$('sendPhotos').disabled);
      assert.match(ana.text('photoStatus'),/without a date/);ana.$('photoPick').requestSubmit();
      await until('photos sent',()=>!ana.$('photoDialog').open);
    };
    Object.defineProperty(ana.$('photoFiles'),'value',{value:'',writable:true});
    await pick(photo(1),photo(2));
    assert.match(ana.text('roomMsg'),/2 photos added/);assert.equal(ana.$('memoryList').querySelectorAll('.photoCard').length,2);
    await pick(photo(1));assert.match(ana.text('roomMsg'),/0 photos added. 1 already here/);
    assert.match(ana.text('memoryList'),/Date unknown/);
    // The day is asked once, before sending. It gives a day, never an hour or a place.
    ana.$('photoFiles').onchange({target:ana.$('photoFiles'),...Object.defineProperty(ana.$('photoFiles'),'files',{value:[photo(3)],configurable:true})&&{}});
    await until('day asked',()=>ana.$('photoDialog').open&&!ana.$('whenLabel').hidden&&!ana.$('sendPhotos').disabled);
    const when=ana.$('photoPick').elements.when;assert.deepEqual([...when.options].map(o=>o.value),['','2026-12-05','2026-12-06']);assert.match(when.options[1].text,/5 Dec · Morning Sail/);
    when.value='2026-12-06';ana.$('photoPick').requestSubmit();await until('third sent',()=>ana.$('memoryList').querySelectorAll('.photoCard').length===3);
    assert.match(ana.text('memoryList'),/Sunday, 6 December 2026Ana Test/);assert.doesNotMatch(ana.text('memoryList'),/12:00/);
    ana.$('memoryList').querySelector('.photoCard').querySelector('.photoOpen').click();
    assert.match(ana.text('viewMeta'),/day chosen by hand/);assert.doesNotMatch(ana.text('viewMeta'),/from the track|12:00/);ana.$('photoView').close();ana.$('photoView').open=false;
    [...ana.$('memoryList').querySelectorAll('.photoOpen')].at(-1).click();assert.equal(ana.$('photoView').open,true);
    const edit=ana.$('photoForm').elements;
    edit.taken.value='2026-12-05T09:30:00';edit.caption.value='Dolphins';ana.$('photoForm').requestSubmit();
    await until('photo placed',()=>/from the track/.test(ana.text('viewMeta')));
    assert.match(ana.text('viewMeta'),/Morning Sail/);
    ana.$('commentForm').elements.body.value='So close!';ana.$('commentForm').requestSubmit();
    await until('comment',()=>/So close!/.test(ana.text('commentList')));
    ana.$('viewSocial').querySelector('.face').click();
    await until('reaction',()=>ana.$('viewSocial').querySelector('[aria-label="React with Love, 1 so far"][aria-pressed=true] .icon'));
    ana.$('showOnTrack').click();
    await until('replay at the photo',()=>!ana.$('replayView').hidden&&!ana.$('legPhotos').hidden&&/2026-12-05 · 09:30/.test(ana.text('timestamp')));
    assert.equal(ana.$('photoView').open,false);assert.equal(ana.$('legPhotos').children.length,1,'The undated photo has no place on the track');
    ana.$('dashboard').ownerDocument.defaultView.eval('showOverview(true)');await until('overview again',()=>ana.$('routes').querySelectorAll('.legLink').length===2);
    ana.$('routes').querySelector('.legLink').click();
    await until('replay',()=>!ana.$('replayView').hidden&&!ana.$('gpx').disabled);

    // Theme choice is kept on the device and Auto removes it. Tabs reach each part of the app.
    const root=owner.$('room').ownerDocument.documentElement,theme=owner.$('theme'),store=root.ownerDocument.defaultView.localStorage;
    for(const [value,attr,saved] of [['light','light','light'],['dark','dark','dark'],['auto',undefined,null]]){
      theme.value=value;theme.onchange();assert.equal(root.dataset.theme,attr);assert.equal(store.getItem('deckfin.theme'),saved);
    }
    assert.equal(owner.$('routes').querySelectorAll('.adventure').length,1,'Repainting keeps one card');
    owner.$('logbookTab').click();assert.ok(!owner.$('logbookPage').hidden&&owner.$('passportPage').hidden&&owner.$('replayView').hidden);
    assert.equal(owner.$('logbookTab').getAttribute('aria-pressed'),'true');
    owner.$('memoriesTab').click();await until('memories tab',()=>!owner.$('overview').hidden&&!owner.$('room').hidden&&owner.$('memoriesTab').getAttribute('aria-pressed')==='true');
    assert.equal(ana.$('roomAccess').hidden&&!ana.$('logbookTab').hidden,true,'Members have their own logbook but do not manage the crew');

    // An existing account uses a second link. A guest gets no composer.
    owner.$('overviewTab').click();
    await until('owner sees the memory',()=>!owner.$('room').hidden&&/Coffee at/.test(owner.text('memoryList')));
    assert.match(owner.text('roomMeta'),/1 with access/);
    owner.$('memoryForm').elements.body.value='Welcome aboard';owner.$('memoryForm').requestSubmit();
    await until('two contributors',()=>owner.$('memoryList').querySelectorAll('.memory').length===2);
    [...owner.$('memoryList').querySelectorAll('.photoCard')].find(n=>/Dolphins/.test(n.textContent)).querySelector('.photoOpen').click();
    assert.equal(owner.$('photoEdit').hidden,true,'Only the author edits');owner.$('useCover').click();
    await until('cover',()=>!owner.$('roomCover').hidden&&/api\/photo/.test(owner.$('roomCover').src));owner.$('photoView').close();
    owner.$('positionCover').click();
    const slider=owner.$('coverY');slider.value='12';slider.dispatchEvent(new ow.Event('input'));
    assert.equal(owner.$('roomCover').style.objectPosition,'50% 12%');
    owner.$('cancelPosition').click();assert.equal(owner.$('roomCover').style.objectPosition,'50% 50%');
    owner.$('positionCover').click();slider.value='15';slider.dispatchEvent(new ow.Event('input'));
    owner.$('savePosition').click();await until('save framing',()=>owner.$('coverTools').hidden);
    assert.equal(owner.$('roomCover').style.objectPosition,'50% 15%');
    owner.$('roomAccess').click();await until('dialog again',()=>owner.$('accessDialog').open&&form.who.options.length===1);
    form.who.value='';form.who.onchange();
    assert.equal(form.ownerName.value,'Adrian');
    form.name.value='Bob Guest';form.access.value='guest';owner.$('accessForm').requestSubmit();
    const second=await until('second link',()=>owner.$('accessLink').querySelector('input')?.value);
    const bob=await page({},'#'+second.split('#')[1]);
    await until('join',()=>!bob.$('authSwitch').hidden);bob.$('authSwitch').click();
    await bob.auth('bob');
    await until('joined',()=>bob.calls.includes('api/adventure-join'));
    await new Promise(r=>setTimeout(r,100));
    const home=await page(bob.jar);await until('the shared trip is on his own list',()=>/Winter in the Canaries.*Shared by Adrian/.test(home.text('sharedGrid')));assert.equal(home.$('dashboard').dataset.page,'trips');
    const guest=await page(bob.jar,'?view=a-1-123e4567-e89b-42d3-a456-426614174000');
    await until('guest view',()=>!guest.$('room').hidden&&guest.$('memoryList').querySelectorAll('.memory').length===2);
    assert.equal(guest.$('positionCover').hidden,true);
    assert.equal(guest.$('roomCover').style.objectPosition,'50% 15%');
    assert.equal(guest.$('memoryForm').hidden,true);assert.match(guest.text('roomMeta'),/View only/);
    assert.equal(guest.$('memoryList').querySelector('.memoryHead button,[aria-pressed]'),null);guest.$('memoryList').querySelector('.photoOpen').click();assert.ok(guest.$('commentForm').hidden&&guest.$('photoEdit').hidden&&guest.$('removePhoto').hidden&&guest.$('useCover').hidden);guest.$('photoView').close();
    assert.match(guest.text('routes'),/Ana Test/);assert.doesNotMatch(guest.text('routes'),/Bob Guest/);

    // Unsaved log edits survive access changes.
    owner.$('logForm').elements.notes.value='Unsaved';owner.$('logForm').dataset.dirty='1';
    // Passport: the same legs count for owner and crew, each confirms their own, guests have none.
    const pages=async p=>{p.$('passportTab').click();await until('passport page',()=>!p.$('passportPage').hidden&&p.$('passportTotals').querySelector('b'));p.$('logbookTab').click();await until('logbook page',()=>!p.$('logbookPage').hidden&&p.$('history').children.length)};
    await pages(ana);
    await until('crew passport',()=>!ana.$('passport').hidden&&ana.$('history').querySelectorAll('.historyRow').length===2);
    const miles=p=>p.$('logbookTotals').querySelector('b').textContent;
    assert.ok(+miles(ana)>20);assert.equal(ana.$('overview').hidden&&ana.$('replayView').hidden,true);
    assert.doesNotMatch(ana.text('passport'),/SECRET|Private outing|adrian@example/);assert.match(ana.text('mates'),/Adrian/);assert.doesNotMatch(ana.text('mates'),/Ana Test/);
    assert.equal(ana.$('stamps').querySelectorAll('.stamp').length,1);assert.match(ana.text('fleet'),/Little Mia/);
    const act=(p,name)=>[...p.$('passport').querySelectorAll('button')].find(b=>b.textContent===name);
    act(ana,'Confirm').click();assert.equal(ana.$('claimDialog').open,true);ana.$('claimForm').elements.miles.value='10.5';ana.$('claimForm').requestSubmit();
    await until('confirmed',()=>!ana.$('claimDialog').open&&/10\.50 NM/.test(ana.text('history')));assert.match(ana.text('history'),/Confirmed/);
    ana.$('passportTab').click();await until('passport again',()=>!ana.$('passportPage').hidden);
    act(ana,'Name it').click();ana.$('placeForm').elements.namedItem('name').value='Los Cristianos';ana.$('placeForm').elements.country.value='ES';ana.$('placeForm').requestSubmit();
    await until('place',()=>!ana.$('placeDialog').open&&/Spain/.test(ana.text('visited')));
    assert.match(ana.text('cv'),/Los|Logbook/);assert.match(ana.text('cv'),/GPS estimate/);
    ana.$('logbookTab').click();await until('logbook again',()=>!ana.$('logbookPage').hidden);
    act(ana,'I was not aboard').click();await until('left out',()=>/Not aboard/.test(ana.text('history')));
    act(ana,'I was aboard').click();await until('back in',()=>!/Not aboard/.test(ana.text('history')));
    const before=miles(ana);guest.$('logbookTab').click();
    await until('guest logbook',()=>!guest.$('passport').hidden&&/import a GPX or join/.test(guest.text('history')));
    owner.$('logbookTab').click();await until('owner logbook',()=>owner.$('history').querySelectorAll('.historyRow').length===3);
    assert.ok(+miles(owner)>+before);assert.doesNotMatch(owner.text('history'),/10\.50/);
    assert.equal(owner.$('history').querySelectorAll('.tripCard').length,2,'One card for the adventure, one for the other voyage');
    const w=owner.$('room').ownerDocument.defaultView,here=owner.text('tripTitle'),rows=()=>[...owner.$('history').querySelectorAll('.historyRow')],open=mine=>[...rows().find(n=>(n.querySelector('strong').textContent===here)===mine).querySelectorAll('button')].find(b=>b.textContent==='Review').click();
    w.confirm=()=>false;open(false);await new Promise(r=>setTimeout(r,100));
    assert.equal(owner.$('logForm').elements.notes.value,'Unsaved','Another voyage does not replace unsaved details unasked');assert.equal(owner.$('logbookPage').hidden,false);
    w.confirm=()=>true;open(true);await until('own voyage opens in the logbook',()=>!owner.$('replayView').hidden&&!owner.$('seaLog').hidden&&owner.$('passport').hidden);
    ana.$('dashboard').ownerDocument.defaultView.eval('showOverview(true)');guest.$('dashboard').ownerDocument.defaultView.eval('showOverview(true)');owner.$('overviewTab').click();
    await until('overviews',()=>[ana,guest,owner].every(p=>!p.$('overview').hidden&&p.$('passport').hidden&&!p.$('room').hidden));

    // Moderation and revocation.
    const theirs=()=>[...owner.$('memoryList').querySelectorAll('.memory')].find(n=>/Coffee/.test(n.textContent));
    assert.deepEqual([...theirs().querySelectorAll('.memoryHead button')].map(b=>b.textContent),['Remove']);
    const row=()=>[...owner.$('accessList').children].find(n=>/Ana Test/.test(n.textContent));
    owner.$('accessDialog').close();owner.$('roomAccess').click();
    await until('members',()=>owner.$('accessList').children.length===2);
    [...row().querySelectorAll('button')].find(b=>b.textContent==='Revoke').click();
    await until('revoked',()=>owner.$('accessList').children.length===1);
    owner.$('accessDialog').close();await new Promise(r=>setTimeout(r,200));
    assert.equal(owner.$('logForm').elements.notes.value,'Unsaved');
    const back=await page(ana.jar);
    await until('own empty account',()=>back.text('workspaceTitle')==='Your trips'&&!back.$('dashboard').hidden);
    assert.equal(back.$('workspaceLabel').hidden,true);assert.doesNotMatch(back.$('dashboard').textContent,/Canaries|Coffee/);
    // Her open page drops the adventure as soon as a write is refused.
    // A background access check can already have cleared the page on slow runs.
    if(ana.$('dashboard')){
      assert.match(ana.text('memoryList'),/Coffee/);
      ana.$('memoryForm').elements.body.value='Too late';ana.$('memoryForm').requestSubmit();
    }
    await until('open page is cleared',()=>!ana.$('dashboard'));
    guest.$('room').ownerDocument.dispatchEvent(new (guest.$('room').ownerDocument.defaultView.Event)('visibilitychange'));
    await new Promise(r=>setTimeout(r,200));assert.ok(guest.$('dashboard'),'Others keep their access');
    const groups=guest.$('room').ownerDocument.defaultView.eval("JSON.stringify(Gallery.group([{x:10,y:10,id:'a'},{x:30,y:20,id:'b'},{x:200,y:10,id:'c'}]))");
    assert.deepEqual(JSON.parse(groups),[{x:10,y:10,ids:['a','b']},{x:200,y:10,ids:['c']}]);
    // Two adventures: replay keeps its own photos, Memories follows the open voyage, drafts stay put.
    const post=(name,body)=>fetch(new URL('api/'+name,base),{method:'POST',headers:{'Content-Type':'application/json','X-Deckfin':'1',Origin:new URL(base).origin,Cookie:owner.jar.cookie},body:JSON.stringify({account:'adrian@example.invalid',...body})}).then(r=>r.json());
    const log=await fetch(new URL('api/logbook',base),{headers:{Cookie:owner.jar.cookie}}).then(r=>r.json()),B='223e4567-e89b-42d3-a456-426614174000';
    const loose=log.entries.find(e=>!e.row.sailingTrip);loose.row.sailingTrip={id:B,name:'Black Sea'};
    assert.ok((await post('logbook',{entries:[loose]})).entries);
    const two=await page(owner.jar);
    // Start-up still reads the account list. Someone who opens a leg meanwhile stays on that leg.
    const tw=two.$('room').ownerDocument.defaultView,real=tw.fetch;let slow=null,go;
    tw.fetch=(path,opt)=>path==='api/admin'&&!slow?(slow=new Promise(r=>{go=r}).then(()=>real(path,opt))):real(path,opt);
    await until('two adventures loaded',()=>!two.$('boatCrew').disabled);
    two.$('overviewTab').click();
    await until('two cards',()=>two.$('routes').querySelectorAll('.adventure').length===2);
    assert.equal(two.$('room').hidden,true);
    const legLink=name=>[...two.$('routes').querySelectorAll('.legLink')].find(n=>n.textContent.includes(name));
    legLink('Morning Sail').click();await until('strip',()=>!two.$('replayView').hidden&&!two.$('legPhotos').hidden);
    assert.ok(slow,'Start-up was still reading');go();await slow;await new Promise(r=>setTimeout(r,150));tw.fetch=real;
    assert.ok(!two.$('replayView').hidden&&two.$('dashboard').dataset.page==='leg','The end of start-up does not throw an open leg back to the list');
    // The same for a leg picked from the list of legs on the first screen.
    const three=await page(owner.jar),w3=three.$('room').ownerDocument.defaultView,real3=w3.fetch;let slow3=null,go3;
    w3.fetch=(path,opt)=>path==='api/admin'&&!slow3?(slow3=new Promise(r=>{go3=r}).then(()=>real3(path,opt))):real3(path,opt);
    await until('legs listed',()=>slow3&&three.$('choose').options.length>1&&three.$('choose').value!=='');
    const other=[...three.$('choose').options].find(o=>!o.selected).value;
    three.$('choose').value=other;three.$('choose').dispatchEvent(new w3.Event('change'));
    go3();await slow3;await new Promise(r=>setTimeout(r,150));w3.fetch=real3;
    assert.ok(!three.$('replayView').hidden&&three.$('overview').hidden,'A leg picked during start-up stays open');assert.equal(three.$('choose').value,other);
    two.$('overviewTab').click();await until('all voyages',()=>two.$('routes').querySelectorAll('.adventure').length===2&&two.$('room').hidden);
    legLink('Morning Sail').click();await until('strip returns',()=>!two.$('legPhotos').hidden&&!two.$('memoriesTab').hidden);
    two.$('memoriesTab').click();await until('first adventure',()=>!two.$('room').hidden&&!two.$('overview').hidden&&two.text('roomTitle')==='Winter in the Canaries');
    two.$('memoryForm').elements.body.value='Only for the Canaries';
    two.$('tripFilter').value='';two.$('tripFilter').onchange();
    await until('list again',()=>two.$('routes').querySelectorAll('.adventure').length===2&&two.$('room').hidden);
    legLink('Private outing').click();await until('other voyage',()=>two.text('tripTitle')==='Private outing'&&!two.$('memoriesTab').hidden);
    two.$('memoriesTab').click();await until('other adventure',()=>!two.$('room').hidden&&two.text('roomTitle')==='Black Sea');
    assert.equal(two.$('memoryForm').elements.body.value,'');
    two.$('tripFilter').value='123e4567-e89b-42d3-a456-426614174000';two.$('tripFilter').onchange();
    await until('back to the first',()=>two.text('roomTitle')==='Winter in the Canaries');
    assert.equal(two.$('memoryForm').elements.body.value,'Only for the Canaries');
    // Choosing another trip never leaves the previous one on screen, not even while it loads.
    const page2=()=>two.$('dashboard').dataset.page,tileOf=name=>[...two.$('tripGrid').querySelectorAll('.tripTile')].find(n=>n.textContent.includes(name));
    two.$('overviewTab').click();await until('tiles',()=>page2()==='trips'&&tileOf('Black Sea'));
    tileOf('Winter in the Canaries').click();await until('first trip',()=>!two.$('roomHead').hidden&&two.text('roomTitle')==='Winter in the Canaries');
    two.$('overviewTab').click();await until('tiles again',()=>page2()==='trips'&&tileOf('Black Sea'));
    tileOf('Black Sea').click();assert.ok(two.$('roomHead').hidden||two.text('roomTitle')==='Black Sea');
    await until('second trip',()=>!two.$('roomHead').hidden&&two.text('roomTitle')==='Black Sea');
    // Sections switch at once. Back closes the dialog on top and keeps the one below with its text.
    two.$('memoriesTab').click();assert.equal(two.$('overview').dataset.section,'memories');
    const W2=two.$('room').ownerDocument.defaultView;
    two.$('newAdventure').click();two.$('planForm').elements.namedItem('name').value='Half typed';two.$('crewDialog').showModal();
    W2.history.back();await until('top dialog closed',()=>!two.$('crewDialog').open);
    assert.ok(two.$('planDialog').open&&two.$('planForm').elements.namedItem('name').value==='Half typed');two.$('cancelPlan').click();
    const reads=()=>two.calls.filter(c=>c.startsWith('api/trips')).length,had=reads();
    two.$('overviewTab').click();await until('the list looks for new voyages',()=>reads()>had);await new Promise(r=>setTimeout(r,500));
    console.log('PASS: invite, register, existing account, guest, memories, moderation and revocation');
  }finally{for(const p of pages)p.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
