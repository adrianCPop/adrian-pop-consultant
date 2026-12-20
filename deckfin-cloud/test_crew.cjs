// The real UI in jsdom against the real service with synthetic accounts. jsdom on NODE_PATH.
const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const html=fs.readFileSync(__dirname+'/ui/cloud.html','utf8').replace(/<script src="([^"]+)"><\/script>/g,(_,name)=>'<script>'+fs.readFileSync(__dirname+'/ui/'+name,'utf8')+'</script>');
const ctx=new Proxy({measureText:()=>({width:10}),createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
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
    w.fetch=async(path,opt)=>{
      calls.push(path);
      const r=await fetch(new URL(path,base),{method:opt.method,body:opt.body,headers:{...opt.headers,Origin:new URL(base).origin,Cookie:jar.cookie||''}});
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
    ana.$('routes').querySelector('.legLink').click();
    await until('replay',()=>!ana.$('replayView').hidden&&!ana.$('gpx').disabled);

    // An existing account uses a second link. A guest gets no composer.
    owner.$('reloadAtlas').click();
    await until('owner sees the memory',()=>/Coffee at/.test(owner.text('memoryList')));
    assert.match(owner.text('roomMeta'),/1 with access/);
    owner.$('memoryForm').elements.body.value='Welcome aboard';owner.$('memoryForm').requestSubmit();
    await until('two contributors',()=>owner.$('memoryList').children.length===2);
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
    await until('guest view',()=>!guest.$('room').hidden&&guest.$('memoryList').children.length===2);
    assert.equal(guest.$('memoryForm').hidden,true);assert.match(guest.text('roomMeta'),/View only/);
    assert.equal(guest.$('memoryList').querySelector('button'),null);
    assert.match(guest.text('routes'),/Ana Test/);assert.doesNotMatch(guest.text('routes'),/Bob Guest/);

    // Unsaved log edits survive access changes.
    owner.$('logForm').elements.notes.value='Unsaved';owner.$('logForm').dataset.dirty='1';
    // Moderation and revocation.
    const theirs=()=>[...owner.$('memoryList').children].find(n=>/Coffee/.test(n.textContent));
    assert.deepEqual([...theirs().querySelectorAll('button')].map(b=>b.textContent),['Remove']);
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
    console.log('PASS: invite, register, existing account, guest, memories, moderation and revocation');
  }finally{for(const p of pages)p.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
