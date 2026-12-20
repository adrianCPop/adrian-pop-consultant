// The real UI in jsdom against the real service with synthetic accounts. jsdom on NODE_PATH.
const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const html=fs.readFileSync(__dirname+'/ui/cloud.html','utf8').replace(/<script src="([^"]+)"><\/script>/g,(_,name)=>'<script>'+fs.readFileSync(__dirname+'/ui/'+name,'utf8')+'</script>');
const ctx=new Proxy({measureText:()=>({width:10}),createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
const {webcrypto}=require('node:crypto');
const part=(marker,...bytes)=>[0xFF,marker,0,bytes.length+2,...bytes];
const tiny=[0xFF,0xD8,...part(0xDB,...Array(65).fill(1)),...part(0xC0,8,0,30,0,40,1,1,17,0),...part(0xDA,1,1,0,0,63,0),18,52,0xFF,0xD9];
const read=(w,blob)=>new Promise((ok,no)=>{const r=new w.FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsArrayBuffer(blob)});
const PASSWORD='synthetic password';
async function until(what,test){
  for(let i=0;i<200;i++){let v;try{v=test()}catch{}if(v)return v;await new Promise(r=>setTimeout(r,20))}
  assert.fail('Timed out: '+what);
}
async function open(base,jar={},suffix=''){
  const calls=[];
  const dom=new JSDOM(html,{url:base+suffix,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:new (require('jsdom').VirtualConsole)(),beforeParse(w){
    w.ResizeObserver=class{observe(){}};w.HTMLElement.prototype.scrollIntoView=()=>{};
    w.HTMLCanvasElement.prototype.getContext=()=>ctx;w.confirm=()=>true;
    w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
    w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
    // jsdom has no codecs. The service still receives and checks a real JPEG structure.
    w.createImageBitmap=async()=>({width:400,height:300,close(){}});
    w.HTMLCanvasElement.prototype.toBlob=function(done){done(new w.Blob([new w.Uint8Array(tiny)],{type:'image/jpeg'}))};
    w.TextEncoder=TextEncoder;w.Blob.prototype.arrayBuffer=function(){return read(w,this)};
    Object.defineProperty(w.crypto,'subtle',{value:{digest:(_,b)=>webcrypto.subtle.digest('SHA-256',Buffer.from(new Uint8Array(b)))}});
    w.fetch=async(path,opt)=>{
      calls.push(path);
      const body=opt.body instanceof w.Blob?Buffer.from(new Uint8Array(await read(w,opt.body))):opt.body;
      const r=await fetch(new URL(path,base),{method:opt.method,body,headers:{...opt.headers,Origin:new URL(base).origin,Cookie:jar.cookie||''}});
      const set=r.headers.get('set-cookie');if(set)jar.cookie=set.split(';')[0];
      return r;
    };
  }});
  const $=id=>dom.window.document.getElementById(id);
  return {$,calls,jar,text:id=>$(id).textContent,close:()=>dom.window.close(),
    auth:async mail=>{$('email').value=mail+'@example.invalid';$('password').value=PASSWORD;$('authForm').requestSubmit()}};
}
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
    await until('join form',()=>/Join the adventure/.test(ana.text('authTitle')));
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
    ana.$('memoryList').querySelector('.photoOpen').click();assert.equal(ana.$('photoView').open,true);
    const edit=ana.$('photoForm').elements;
    edit.taken.value='2026-12-05T09:30:00';edit.caption.value='Dolphins';ana.$('photoForm').requestSubmit();
    await until('photo placed',()=>/from the track/.test(ana.text('viewMeta')));
    assert.match(ana.text('viewMeta'),/Morning Sail/);
    ana.$('commentForm').elements.body.value='So close!';ana.$('commentForm').requestSubmit();
    await until('comment',()=>/So close!/.test(ana.text('commentList')));
    ana.$('viewSocial').querySelector('.face').click();
    await until('reaction',()=>/❤️ 1/.test(ana.text('viewSocial')));
    ana.$('showOnTrack').click();
    await until('replay at the photo',()=>!ana.$('replayView').hidden&&!ana.$('legPhotos').hidden&&/2026-12-05 · 09:30/.test(ana.text('timestamp')));
    assert.equal(ana.$('photoView').open,false);assert.equal(ana.$('legPhotos').children.length,1,'The undated photo has no place on the track');
    ana.$('overviewTab').click();await until('overview again',()=>ana.$('routes').querySelectorAll('.legLink').length===2);
    ana.$('routes').querySelector('.legLink').click();
    await until('replay',()=>!ana.$('replayView').hidden&&!ana.$('gpx').disabled);

    // Theme choice is kept on the device and Auto removes it. Tabs reach each part of the app.
    const root=owner.$('room').ownerDocument.documentElement,theme=owner.$('theme'),store=root.ownerDocument.defaultView.localStorage;
    for(const [value,attr,saved] of [['light','light','light'],['dark','dark','dark'],['auto',undefined,null]]){
      theme.value=value;theme.onchange();assert.equal(root.dataset.theme,attr);assert.equal(store.getItem('deckfin.theme'),saved);
    }
    assert.equal(owner.$('routes').querySelectorAll('.adventure').length,1,'Repainting keeps one card');
    owner.$('logbookTab').click();assert.ok(!owner.$('replayView').hidden&&!owner.$('seaLog').hidden);
    assert.equal(owner.$('logbookTab').getAttribute('aria-pressed'),'true');
    owner.$('memoriesTab').click();await until('memories tab',()=>!owner.$('overview').hidden&&!owner.$('room').hidden&&owner.$('memoriesTab').getAttribute('aria-pressed')==='true');
    assert.equal(ana.$('crewTab').hidden&&ana.$('logbookTab').hidden,true,'Members get no owner tabs');

    // An existing account uses a second link. A guest gets no composer.
    owner.$('reloadAtlas').click();
    await until('owner sees the memory',()=>/Coffee at/.test(owner.text('memoryList')));
    assert.match(owner.text('roomMeta'),/1 with access/);
    owner.$('memoryForm').elements.body.value='Welcome aboard';owner.$('memoryForm').requestSubmit();
    await until('two contributors',()=>owner.$('memoryList').querySelectorAll('.memory').length===2);
    [...owner.$('memoryList').querySelectorAll('.photoCard')].find(n=>/Dolphins/.test(n.textContent)).querySelector('.photoOpen').click();
    assert.equal(owner.$('photoEdit').hidden,true,'Only the author edits');owner.$('useCover').click();
    await until('cover',()=>!owner.$('roomCover').hidden&&/api\/photo/.test(owner.$('roomCover').src));owner.$('photoView').close();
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
    const guest=await page(bob.jar);
    await until('guest view',()=>!guest.$('room').hidden&&guest.$('memoryList').querySelectorAll('.memory').length===2);
    assert.equal(guest.$('memoryForm').hidden,true);assert.match(guest.text('roomMeta'),/View only/);
    assert.equal(guest.$('memoryList').querySelector('.memoryHead button,[aria-pressed]'),null);guest.$('memoryList').querySelector('.photoOpen').click();assert.ok(guest.$('commentForm').hidden&&guest.$('photoEdit').hidden&&guest.$('removePhoto').hidden&&guest.$('useCover').hidden);guest.$('photoView').close();
    assert.match(guest.text('routes'),/Ana Test/);assert.doesNotMatch(guest.text('routes'),/Bob Guest/);

    // Unsaved log edits survive access changes.
    owner.$('logForm').elements.notes.value='Unsaved';owner.$('logForm').dataset.dirty='1';
    // Passport: the same legs count for owner and crew, each confirms their own, guests have none.
    ana.$('passportTab').click();
    await until('crew passport',()=>!ana.$('passport').hidden&&ana.$('history').querySelectorAll('.historyRow').length===2);
    const miles=p=>p.$('passportTotals').querySelector('b').textContent;
    assert.ok(+miles(ana)>20);assert.equal(ana.$('overview').hidden&&ana.$('replayView').hidden,true);
    assert.doesNotMatch(ana.text('passport'),/SECRET|Private outing|adrian@example/);assert.match(ana.text('mates'),/Adrian/);assert.doesNotMatch(ana.text('mates'),/Ana Test/);
    assert.equal(ana.$('stamps').querySelectorAll('.stamp').length,1);assert.match(ana.text('fleet'),/Little Mia/);
    const act=(p,name)=>[...p.$('passport').querySelectorAll('button')].find(b=>b.textContent===name);
    act(ana,'Confirm').click();assert.equal(ana.$('claimDialog').open,true);ana.$('claimForm').elements.miles.value='10.5';ana.$('claimForm').requestSubmit();
    await until('confirmed',()=>!ana.$('claimDialog').open&&/10\.50/.test(ana.text('passportTotals')));assert.match(ana.text('history'),/Confirmed/);
    act(ana,'Name it').click();ana.$('placeForm').elements.namedItem('name').value='Los Cristianos';ana.$('placeForm').elements.country.value='ES';ana.$('placeForm').requestSubmit();
    await until('place',()=>!ana.$('placeDialog').open&&/Spain/.test(ana.text('visited')));
    assert.match(ana.text('cv'),/Los|Logbook/);assert.match(ana.text('cv'),/GPS estimate/);
    act(ana,'I was not aboard').click();await until('left out',()=>/Not aboard/.test(ana.text('history')));
    act(ana,'I was aboard').click();await until('back in',()=>!/Not aboard/.test(ana.text('history')));
    const before=miles(ana);guest.$('passportTab').click();
    await until('guest passport',()=>!guest.$('passport').hidden&&/Import a GPX or join/.test(guest.text('history')));
    owner.$('passportTab').click();await until('owner passport',()=>owner.$('history').querySelectorAll('.historyRow').length===3);
    assert.ok(+miles(owner)>+before);assert.doesNotMatch(owner.text('history'),/10\.50/);
    act(owner,'Review').click();await until('own voyage opens in the logbook',()=>!owner.$('replayView').hidden&&!owner.$('seaLog').hidden&&owner.$('passport').hidden);
    ana.$('overviewTab').click();guest.$('overviewTab').click();owner.$('overviewTab').click();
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
    await until('own empty account',()=>back.text('workspaceTitle')==='Your voyages'&&!back.$('dashboard').hidden);
    assert.equal(back.$('workspaceLabel').hidden,true);assert.doesNotMatch(back.$('dashboard').textContent,/Canaries|Coffee/);
    // Her open page drops the adventure as soon as a write is refused.
    assert.match(ana.text('memoryList'),/Coffee/);
    ana.$('memoryForm').elements.body.value='Too late';ana.$('memoryForm').requestSubmit();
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
    await until('two adventures loaded',()=>!two.$('boatCrew').disabled);two.$('overviewTab').click();
    await until('two cards',()=>two.$('routes').querySelectorAll('.adventure').length===2);
    assert.equal(two.$('room').hidden,true);
    const legLink=name=>[...two.$('routes').querySelectorAll('.legLink')].find(n=>n.textContent.includes(name));
    legLink('Morning Sail').click();await until('strip',()=>!two.$('replayView').hidden&&!two.$('legPhotos').hidden);
    two.$('overviewTab').click();await until('all voyages',()=>two.$('routes').querySelectorAll('.adventure').length===2&&two.$('room').hidden);
    two.$('replayTab').click();await until('strip returns',()=>!two.$('legPhotos').hidden&&!two.$('memoriesTab').hidden);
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
    console.log('PASS: invite, register, existing account, guest, memories, moderation and revocation');
  }finally{for(const p of pages)p.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
