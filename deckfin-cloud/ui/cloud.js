'use strict';
const $=id=>document.getElementById(id);
// During a release this script can meet the previous page. What that page lacks gets a hidden stand-in, so all else works.
{
  const box=el('div','');box.hidden=true;
  for(const [id,tag] of Object.entries({newMemory:'button',editLog:'button',logView:'div',routeEdit:'button',roomScene:'div',legChips:'div',sharedPlans:'section',sharedAhead:'div',expenseAsk:'span',expenseSelfSave:'button',whenLabel:'label',whenNote:'p',ownerNameLabel:'label',authEyebrow:'div',passwordForm:'form',passwordNote:'p',signOutOthers:'button',nowSpeed:'b',nowCourse:'b',nowPoint:'small',nowTime:'b',nowMiles:'b',stripAt:'i',goalTitle:'h3',goalLevel:'select',goalCourseRow:'label',goalCourse:'input',goalNote:'span',goalSource:'a',passageBox:'details',pastMore:'details',groupSingles:'button',roomSchool:'p',moreSchool:'button',schoolRecord:'section',schoolRecordBody:'div'}))if(!$(id)){const n=el(tag,'');n.id=id;box.append(n)}
  if($('photoPick')&&!$('photoPick').elements.when){const when=el('select','');when.name='when';when.setAttribute('form','photoPick');box.append(when)}
  if(box.children.length){document.body.append(box);setTimeout(()=>msg('Deckfin was updated. Reload the page to get the new version.'))}
}
let invite=new URLSearchParams(location.hash.slice(1)).get('invite'),joining=new URLSearchParams(location.hash.slice(1)).get('join'),schooling=new URLSearchParams(location.hash.slice(1)).get('school'),newAccount=true, user, trips=[],points=[],current=null,seq=0;
if(invite){history.replaceState(null,'',location.pathname);$('authTitle').textContent='Accept your invitation.';$('authCopy').textContent='Choose your account email and password (at least 12 characters).';$('authButton').textContent='Create account';$('password').autocomplete='new-password'}
if(joining){
  let asked='';
  history.replaceState(null,'',location.pathname);
  const mode=()=>{
    $('authTitle').textContent=asked||'Join the trip.';
    $('authCopy').textContent=newAccount?'Choose your account email and password (at least 12 characters).':'Sign in to add this trip to your account.';
    $('authButton').textContent=newAccount?'Create account & join':'Sign in & join';
    $('password').autocomplete=newAccount?'new-password':'current-password';
    $('authSwitch').textContent=newAccount?'I already have an account':'I need a new account';
    $('authError').textContent='';
  };
  $('authSwitch').hidden=false;$('authSwitch').onclick=()=>{newAccount=!newAccount;mode()};mode();
  // Say who invites, and to which trip, before asking for an account.
  setTimeout(()=>api('invitation',{invite:joining}).then(i=>{
    if(!i?.trip||$('auth').hidden)return;
    asked=i.owner+' invites you to '+i.trip+'.';$('authTitle').textContent=asked;$('authEyebrow').textContent='Join the trip';
    $('doorArt')?.replaceChildren(Scene.of(i.trip));
  }).catch(e=>{if(!$('auth').hidden&&/invite/.test(e.message))$('authError').textContent='This invitation has expired or was already used. Ask for a new link.'}));
}
// A link from a sailing school: the same door, with the name of the school on it.
if(schooling){
  let asked='';
  history.replaceState(null,'',location.pathname);
  const mode=()=>{
    $('authTitle').textContent=asked||'Join the school.';
    $('authCopy').textContent=newAccount?'Choose your account email and password (at least 12 characters).':'Sign in to join the school with your account.';
    $('authButton').textContent=newAccount?'Create account & join':'Sign in & join';
    $('password').autocomplete=newAccount?'new-password':'current-password';
    $('authSwitch').textContent=newAccount?'I already have an account':'I need a new account';
    $('authError').textContent='';
  };
  $('authSwitch').hidden=false;$('authSwitch').onclick=()=>{newAccount=!newAccount;mode()};mode();
  setTimeout(()=>api('invitation',{invite:schooling}).then(i=>{
    if(!i?.school||$('auth').hidden)return;
    asked=i.school+' invites you.';$('authEyebrow').textContent='Sailing school';
    // A link that opens no account goes straight to signing in, and says why.
    if(i.opens===false){newAccount=false;$('authSwitch').hidden=true}
    mode();
    if(i.opens===false)$('authCopy').textContent='Sign in to join the school. This link needs a Deckfin account; ask the school if you do not have one.';
  }).catch(e=>{if(!$('auth').hidden&&/invite/.test(e.message))$('authError').textContent='This invitation has expired or was already used. Ask the school for a new link.'}));
}
let viewing=null;
function scoped(name,params={}){
  const q=new URLSearchParams(params);
  if(viewing)q.set('owner',viewing.id);
  return name+(q.size?'?'+q:'');
}
function leaveView(){
  Passport.rescue();
  document.body.replaceChildren();
  location.replace(location.pathname+'?view=mine');
}
async function api(name,data,keep=false){const r=await fetch('api/'+name,data===undefined?(keep?{}:{cache:'no-store'}):{method:'POST',headers:{'Content-Type':'application/json','X-Deckfin':'1'},body:JSON.stringify(data)});if(!r.ok){const e=await r.json().catch(()=>({}));if(viewing&&([401,403].includes(r.status)&&data===undefined||viewing.adventure&&e.error==='Adventure not found')){leaveView();return new Promise(()=>{})}throw Error(e.error==='Adventure not found'?'This trip was not found. It may have been taken apart.':e.error||'Request failed')}return r.json()}
// What just happened, at the foot of the screen for a while. A problem stays longer.
// As a popover it also shows above an open dialog.
function msg(e){
  const n=$('message'),lift=typeof n.showPopover==='function';
  if(lift&&n.popover!=='manual')n.popover='manual';
  const hide=()=>{n.removeAttribute('data-on');if(lift&&n.matches(':popover-open'))n.hidePopover()};
  clearTimeout(msg.timer);hide();n.onclick=hide;
  const text=e instanceof Error?e.message:e||'';
  n.textContent=text;if(!text)return;
  if(lift)n.showPopover();n.toggleAttribute('data-on',true);
  msg.timer=setTimeout(hide,e instanceof Error?14000:7000);
}
// True when someone would rather stay with voyage details that are not saved yet.
function stays(t){return !!$('logForm')?.dataset.dirty&&!same(current,t)&&!confirm('The leg details you have open are not saved. Leave them and open this leg?')}
$('doorArt')?.replaceChildren(Scene.of('Deckfin 7'));
if($('showPassword'))$('showPassword').onclick=()=>{
  const p=$('password'),on=p.type==='password';p.type=on?'text':'password';
  $('showPassword').textContent=on?'Hide password':'Show password';$('showPassword').setAttribute('aria-pressed',String(on));p.focus();
};
function el(tag,text,cls){let n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n}
function button(text,fn){let n=el('button',text);n.onclick=()=>Promise.resolve(fn()).catch(msg);return n}
$('authForm').onsubmit=async e=>{e.preventDefault();$('authError').textContent='';$('authButton').disabled=true;try{const signup=invite||((joining||schooling)&&newAccount);await api(signup?'register':'login',{email:$('email').value,password:$('password').value,invite:signup?invite||joining||schooling:null});$('password').value='';const token=joining,enrolled=!!signup&&!!schooling;invite=joining=null;if(enrolled)schooling=null;if(token&&!signup){user=await api('me');try{await Together.join(token);return}catch(err){await start();msg(err);return}}await start(signup&&!!token);if(enrolled)School.show().catch(msg)}catch(e){$('authError').textContent=e.message}finally{$('authButton').disabled=false}};
async function start(joined=false){
  user=await api('me');
  const grants=user.sharedBy||[],requested=new URLSearchParams(location.search).get('view');
  const invited=(user.adventures||[]).map(a=>({id:a.owner,adventure:a.id,name:a.name,key:Together.viewKey(a)}));
  viewing=(requested===null?grants[0]||(joined?invited[0]:null):grants.find(g=>String(g.id)===requested)||invited.find(a=>a.key===requested))||null;
  if($('workspace')&&grants.length){
    const select=$('workspace');
    select.replaceChildren(new Option('My account','mine'),...invited.map(a=>new Option('Trip · '+a.name,a.key)),...grants.map(g=>new Option(g.email+' · Read only',g.id)));
    select.value=viewing?viewing.key||String(viewing.id):'mine';
    select.onchange=()=>location.assign(location.pathname+'?view='+encodeURIComponent(select.value));
    $('workspaceLabel').hidden=false;
  }
  $('auth').hidden=true;$('dashboard').hidden=false;$('nav').hidden=false;
  $('identity').textContent=user.email;
  $('admin').hidden=!!viewing||user.role!=='admin';
  if(viewing){
    $('workspaceTitle').textContent='Shared trips';
    $('imports').hidden=$('deviceForm').hidden=$('importHint').hidden=true;
    $('deviceHint').textContent='Shared device status · Read only';
  }
  if(viewing?.adventure){
    $('workspaceTitle').textContent=viewing.name;
    $('devices').closest('.settings').hidden=$('boatCrew').hidden=true;
    document.querySelector('[data-panel="seaLog"]').hidden=true;
  }
  Passport.restore();
  if(joining){const token=joining;joining=null;Together.offer(token)}
  if(schooling){const token=schooling;schooling=null;School.offer(token)}
  try{
    await Passage.sync();
    await loadTrips();if(!viewing?.adventure)await loadDevices();
    School.load(); // Behind the rest: the trips do not wait for it.
    if(!$('admin').hidden)await admin();
    if(viewing&&!viewing.adventure)$('passportTab').hidden=true;
    // Someone who opened the Logbook, Passport, Account, the School or a leg while this was reading stays there. A shared view always opens on what was shared.
    if(viewing||$('passport').hidden&&$('settingsPage').hidden&&!School.visible()&&!Shell.chose('leg'))showOverview(true);
  }catch(e){msg(e)}
}
let legsChanged=false;
async function checkView(){
  if(!viewing)return;
  try{
    const me=await api('me');
    const open=viewing.adventure?me.adventures?.some(a=>Together.viewKey(a)===viewing.key):me.sharedBy?.some(g=>g.id===viewing.id);
    if(me.email!==user.email||!open)leaveView();
    else{
      const legs=()=>viewing.adventure?Together.trips().map(t=>t.leg).sort().join():'';
      const before=legs();
      await Passage.sync();
      if(legs()!==before)legsChanged=true;
      // Never interrupt an upload or an open editor. The next check catches up.
      if(legsChanged&&!Gallery.busy()&&!Together.busy()&&!Ai.busy()){Together.keepDraft();location.reload()}
      else await Together.refresh();
    }
  }catch(e){msg(e)}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkView()});
window.addEventListener('pageshow',e=>{if(e.persisted&&!archive)location.reload()});
$('logout').onclick=async()=>{try{Ai.signOut();await api('logout',{});location.reload()}catch(e){msg('Not signed out yet, but the API key is removed. '+e.message)}};
function signIn(action){
  const old=$('oldPassword'),fresh=$('newPassword');
  if(!old.reportValidity())return;
  if(action==='password'&&!fresh.value){fresh.focus();$('passwordNote').textContent='Enter a new password of at least 12 characters.';return}
  api(action,action==='password'?{current:old.value,password:fresh.value}:{current:old.value}).then(()=>{
    old.value=fresh.value='';$('passwordNote').textContent=(action==='password'?'Password changed. ':'')+'Every other phone and computer is signed out.';
  }).catch(e=>{$('passwordNote').textContent=e.message});
}
$('passwordForm').onsubmit=e=>{e.preventDefault();signIn('password')};$('signOutOthers').onclick=()=>signIn('sign-out-everywhere');
$('deviceForm').onsubmit=async e=>{e.preventDefault();try{const d=await api('device',{name:$('deviceName').value});$('deviceToken').textContent=d.token;$('deviceName').value='';await loadDevices()}catch(e){msg(e)}};
async function loadDevices(){$('devices').replaceChildren();for(const d of await api(scoped('devices'))){let n=el('div','','item');n.append(el('span',d.name+(d.active?' · Active':' · Revoked')));if(!viewing&&d.active)n.append(button('Revoke',async()=>{if(confirm('Revoke device access?')){await api('revoke-device',{id:d.id});await loadDevices()}}));$('devices').append(n)}}
function shareAction(u,done){
      const share=button(u.shared?'Revoke access':'Share account',async()=>{
        const prompt=u.shared?'Stop sharing with '+u.email+'?':'Let '+u.email+' read and export all current and future trips and private log entries, and see device status?';
        if(!confirm(prompt))return;
        share.disabled=true;
        try{await api('share',{id:u.id,enabled:!u.shared,account:user.email});await admin();if(done)done()}
        finally{share.disabled=false}
      });
      share.dataset.share=String(u.id);
      share.type='button';
      return share;
}
function inviteCrew(person,attach,planning=false){
  if(viewing||archive||user?.role!=='admin'||(current?.source==='local'&&!planning))return;
  const dialog=$('crewDialog'),email=$('crewEmail'),result=$('crewResult'),form=$('crewLookup');
  let generation=0;
  const reset=()=>{generation++;result.replaceChildren()};
  $('crewTitle').textContent='Invite '+(person.trim()||'crew member');
  $('closeCrew').onclick=()=>dialog.close();
  dialog.onclose=()=>{reset();email.value=''};
  email.oninput=reset;
  form.onsubmit=async event=>{
    event.preventDefault();reset();
    const id=generation,address=email.value.trim().toLowerCase();
    const info=text=>result.replaceChildren(el('p',text,'hint'));
    try{
      info('Checking accounts…');
      const data=await api('admin');
      if(id!==generation)return;
      const member=data.users.find(u=>u.email.toLowerCase()===address);
      if(member){
        if(!member.active){info('Account disabled. Check Administration.');return}
        if(member.role==='admin'){info('This is an administrator account.');return}
        info(member.shared?'This member already has read access.':'This member already has an account. No invitation needed.');
        if(!member.shared)result.append(shareAction(member,()=>info('Read access granted.')));
        return;
      }
      info(address?'No account found. Send a private registration link.':'Create a private registration link. The recipient chooses their email.');
      const create=button('Create invitation link',async()=>{
        create.disabled=true;
        try{
          const {link,crewRef}=await api('invite',{name:person.trim(),account:user.email});
          if(crewRef)attach(crewRef);
          admin().catch(msg);
          if(id!==generation)return;
          const field=el('input','');field.readOnly=true;field.value=link;field.setAttribute('aria-label','One-use invitation link');
          const copy=button('Copy link',async()=>{
            try{await navigator.clipboard.writeText(link);copy.textContent='Copied'}
            catch{field.select();copy.textContent='Copy selected link manually'}
          });
          result.replaceChildren(field,copy);
          if(address){
            const mail=el('a','Open email draft');
            mail.href='mailto:'+encodeURIComponent(address).replace('%40','@')+'?subject=Deckfin%20Cloud&body='+encodeURIComponent('Join me on Deckfin Cloud. This one-use invitation expires in 24 hours.\n\n'+link);
            result.append(mail);
          }
        }catch(e){if(id===generation)info(e.message)}
      });
      result.append(create);
    }catch(e){if(id===generation)info(e.message)}
  };
  reset();dialog.showModal();email.focus();
}
async function admin(){
  const data=await api('admin');
  Passage.updateInvites(data);
  $('members').replaceChildren();$('invites').replaceChildren();for(const u of data.users){let n=el('div','','item');n.append(el('span',u.email+' · '+u.role+(u.active?'':' · Disabled')));
    if(u.active&&u.role!=='admin'){
      const share=shareAction(u);
      if(u.shared)n.append(el('strong','Viewer · All trips and private log'));
      n.append(share,button('Disable',async()=>{if(confirm('Disable this account?')){await api('disable-user',{id:u.id});await admin()}}));
    }
    $('members').append(n)}for(const i of data.invites){let n=el('div','','item'),active=!i.used&&i.expires>Date.now()/1000;n.append(el('span',[i.name||'Unnamed invite',active?'Pending · '+new Date(i.expires*1000).toLocaleString():i.status||'Used / revoked'].join(' · ')));if(active)n.append(button('Revoke',async()=>{await api('revoke-invite',{id:i.id});$('inviteLink').replaceChildren();await admin()}));$('invites').append(n)}}
if($('reloadMembers'))$('reloadMembers').onclick=()=>admin().catch(msg);
$('invite').onclick=async()=>{try{const d=await api('invite',{account:user.email,name:$('inviteName')?.value.trim()||undefined});if($('inviteName'))$('inviteName').value='';let a=el('input','');a.readOnly=true;a.value=d.link;let copy=button('Copy invite',async()=>{await navigator.clipboard.writeText(d.link);msg('Invitation copied.')});$('inviteLink').replaceChildren(a,copy);await admin()}catch(e){msg(e)}};
const archive=window.deckfinArchive;
const {fields,analyse,label,fromFrame,segments,nearest}=Activity;
let busy=false,profile=analyse([]),metric='sog',axis='time',timer,localRecord,request=0;
const date=ts=>new Date(ts).toISOString().slice(0,10);
const utc=ts=>new Date(ts).toISOString().slice(11,19);
const digits=n=>String(n).padStart(2,'0');
const duration=ms=>[Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(digits).join(':');
const same=(a,b)=>a&&b&&a.trip===b.trip&&a.source===b.source;
function number(v,k){
  if(!Number.isFinite(v))return '—';
  if(k==='link')return ['Online','Log silent','Offline'][v]??'Unknown';
  if(k==='cog'||k==='hdt')return Activity.bearing(v)?.text.slice(0,3)??'—';
  return v.toFixed(fields[k][2]);
}
function value(node,v,unit){
  node.textContent=v;
  if(unit&&v!=='—')node.append(el('em',(unit==='°'?'':' ')+unit));
}
function list(){
  const arrange=localRecord?[localRecord,...trips]:trips;
  const scroll=$('trips').scrollTop;
  $('count').textContent=arrange.length;
  $('trips').replaceChildren();$('choose').replaceChildren();
  if(!arrange.length)$('trips').append(el('p','Import a recording or create a sample to start.','hint'));
  arrange.forEach((t,i)=>{
    const {kind,title}=label(t),active=!!same(t,current);
    const b=button('',()=>select(t));b.className='trip'+(active?' active':'');
    b.setAttribute('aria-pressed',active);
    b.append(el('small',date(t.latest)+'  ·  End '+utc(t.latest).slice(0,5)+' UTC'),el('strong',title),el('span',kind+'  ·  '+t.count.toLocaleString('en-US')+' points'));
    $('trips').append(b);
    $('choose').add(new Option(title+'  ·  '+date(t.latest)+'  ·  '+kind,i,false,active));
  });
  $('trips').scrollTop=scroll;
  $('choose').onchange=()=>{const t=arrange[+$('choose').value];Shell.picked();if(stays(t)){$('choose').value=String(arrange.findIndex(x=>same(x,current)));return}return select(t).catch(msg)};
}
async function loadTrips(){
  const id=++request;
  const data=archive||(viewing?.adventure?Together.trips():await api(scoped('trips')));
  if(id!==request)return;
  trips=data;
  list();
  if(!current&&trips.length&&!busy)await select(trips.find(t=>label(t).kind!=='Demo')||trips[0]);
}
async function select(t,preserve=false){
  if(!t)return;
  const id=++seq;busy=true;try{
  if(!preserve)stop();
  const result=await fetchTrack(t);
  if(id!==seq||!result.length)return;
  const previous=points[+$('scrub').value]?.ts;
  const atEnd=+$('scrub').value===points.length-1;
  if(!preserve)stop();
  if(!preserve){
    $('tiles').checked=!archive&&t.source!=='local'&&cloudTiles;
    layersOn('tiles');$('attribution').hidden=!$('tiles').checked;
  }
  current=t;points=result;profile=analyse(points);
  const {kind,title}=label(t);
  $('tripTitle').textContent=title;
  $('source').textContent=(kind==='GPX'?'':kind+' · ')+new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(points[0].ts)+' · '+utc(points[0].ts).slice(0,5)+' to '+(date(points[0].ts)===date(points.at(-1).ts)?'':new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(points.at(-1).ts)+' ')+utc(points.at(-1).ts).slice(0,5)+' UTC';
  const hints=[];
  if(t.count>points.length)hints.push('Showing the last '+points.length.toLocaleString('en-US')+' of '+t.count.toLocaleString('en-US')+' samples. All totals and exports cover this window only.');
  if(profile.gaps)hints.push('Gaps over five minutes are excluded from distance. Average speed is unavailable.');
  if(kind==='GPX')hints.push('Speed and course calculated from GPS positions.');
  if(kind==='Simulation'||kind==='Demo')hints.push('Simulated data');
  if(t.source==='local')hints.push('Local review only. This file stays in your browser.');
  $('scope').textContent=hints.join(' ');
  $('scrub').max=points.length-1;
  $('scrub').value=preserve&&!atEnd&&previous!=null?nearest(profile.time,previous-points[0].ts):points.length-1;
  $('csv').disabled=$('gpx').disabled=false;
  $('analysis').hidden=$('player').hidden=$('playBar').hidden=false;
  $('play').disabled=profile.elapsed<=0;
  $('miles').disabled=!profile.distance;
  if(!profile.distance)axis='time';
  if(!preserve||!profile.stats[metric])metric=channelKeys()[0];
  $('frame').textContent='';
  if(!preserve)$('rate').value=profile.elapsed<=300000?'1':profile.elapsed<3600000?'60':'300';
  list();summary();setupMap(!preserve);prepareTrack(preserve);if($('passage'))Passage.open(preserve);setupCharts();if($('room')){Gallery.strip();Debrief.draw();Passport.offer();Together.forVoyage(t).catch(msg)}}finally{if(id===seq){busy=false;Shell.settle()}}
}
function summary(){
  const a=profile;
  $('totals').replaceChildren();
  for(const [name,v,u] of [['Distance',a.distance.toFixed(2),'NM'],['Elapsed time',duration(a.elapsed),''],['Avg speed',a.average==null?'—':a.average.toFixed(1),'kn'],['Max speed',number(a.stats.sog?.max,'sog'),'kn']]){
    const showPeak=name==='Max speed'&&a.stats.sog;
    const cell=showPeak?button('',()=>{
      metric='sog';setupCharts();seek(points.findIndex(p=>p.sog===a.stats.sog.max));
    }):el('div',''),b=el('b','');
    if(showPeak){cell.title='Jump to peak speed';cell.className='peak'}
    value(b,v,u);
    const said=el('small',name);if(showPeak)said.append(' ',Icon.of('out'));cell.append(said,b);$('totals').append(cell);
  }
  $('coverage').textContent=points.length.toLocaleString('en-US')+' samples · '+Object.keys(a.stats).length+' channels';
}
function controls(k,short=false){
  const b=button('',()=>{metric=k;setupCharts()});
  b.dataset.field=k;b.style.setProperty('--line',Theme.ink(fields[k][3]));b.className='metric';
  b.title=fields[k][0];
  b.append(el('small',short?({sog:'SOG',cog:'COG',hs:'Est. Hs',roll:'Roll'})[k]:fields[k][0]),el('b','—'));
  b.disabled=!profile.stats[k];return b;
}
const dial=$('compass');
if(dial){
  for(let angle=0;angle<360;angle+=5){
    const tick=document.createElementNS(dial.namespaceURI,'path');
    tick.setAttribute('transform','rotate('+angle+')');
    tick.setAttribute('d','M0 -65v'+(angle%45===0?7:angle%15===0?5:2));
    if(angle%45===0){tick.setAttribute('class','major')}
    $('ticks').append(tick);
  }
}
function drawCompass(p){
  const labels=['North up'];
  for(const [key,id] of [['cog','courseNeedle'],['hdt','headingNeedle']]){
    const b=Activity.bearing(p[key]),needle=$(id);
    needle.setAttribute('visibility',b?'visible':'hidden');
    if(b)needle.setAttribute('transform','rotate('+b.angle+')');
    labels.push(fields[key][0]+' '+(b?.text??'unavailable'));
    const output=$('bearings').querySelector('[data-field="'+key+'"] b');
    if(output)output.textContent=b?.text??'—';
  }
  dial.setAttribute('aria-label',labels.join('. '));
}
function channelKeys(){return Activity.channels(profile)}
function setupCharts(){
  const keys=channelKeys();
  const pair=profile.stats.hdt?['cog','hdt']:['cog','sog'];
  if(dial){
    $('bearings').replaceChildren(...pair.map(k=>{
      const b=controls(k,true);
      if(k!=='sog'){
        b.firstElementChild.textContent=k==='cog'?'COG':'HDT';
        b.title=k==='cog'?'Course over ground':'True heading of the bow';
      }
      return b;
    }));
  }
  const extras=['sog','cog','hs','roll'].filter(k=>!dial||(!pair.includes(k)&&profile.stats[k]));
  $('metrics').replaceChildren(...extras.map(k=>controls(k,true)));
  $('metrics').hidden=!extras.length;
  $('sensors').replaceChildren(...keys.map(k=>controls(k)));
  $('channels').replaceChildren();
  keys.slice(0,4).forEach(k=>{
    const b=button(fields[k][0],()=>{metric=k;setupCharts()});b.dataset.field=k;
    b.style.setProperty('--line',Theme.ink(fields[k][3]));$('channels').append(b);
  });
  if(keys.length>4){
    const select=el('select','');select.id='more';select.setAttribute('aria-label','More channels');
    select.add(new Option('More channels',''));
    keys.slice(4).forEach(k=>select.add(new Option(fields[k][0],k,false,k===metric)));
    select.onchange=()=>{if(select.value){metric=select.value;setupCharts()}};
    $('channels').append(select);
  }
  document.querySelectorAll('[data-field]').forEach(n=>n.setAttribute('aria-pressed',n.dataset.field===metric));
  for(const id of ['time','miles'])$(id).setAttribute('aria-pressed',axis===id);
  const s=profile.stats[metric],def=fields[metric];
  $('limits').textContent=def[0]+'  ·  '+(metric==='link'?s.count+' samples':'Min '+number(s.min,metric)+'   /   Max '+number(s.max,metric)+' '+def[1]);
  $('reading').style.color=Theme.ink(def[3]);
  $('details').hidden=current.source!=='local';
  drawChart();drawStrip();render();
}
function render(){
  if(!points.length)return;
  const i=+$('scrub').value,p=points[i],v=p[metric];
  updateRange(i);drawMap();drawCursor(i);
  $('timestamp').textContent=date(p.ts)+' · '+utc(p.ts)+' UTC';
  $('fix').textContent=number(p.lat,'lat')+'° / '+number(p.lon,'lon')+'°';
  $('clock').textContent=duration(profile.time[i])+' · '+profile.miles[i].toFixed(2)+' NM';
  if($('nowSpeed')){
    const b=Activity.bearing(p.cog)?.text.split(' ');
    $('nowSpeed').textContent=number(p.sog,'sog');$('nowCourse').textContent=b?b[0]:'—';$('nowPoint').textContent=b?.[1]||'course';
    $('nowTime').textContent=utc(p.ts).slice(0,5);$('nowMiles').textContent=profile.miles[i].toFixed(1);
    $('stripAt').style.left=(profile.elapsed?profile.time[i]/profile.elapsed*100:0)+'%';
  }
  $('scrub').setAttribute('aria-valuetext',$('timestamp').textContent+' · '+$('clock').textContent);
  document.querySelectorAll('.metric').forEach(n=>{
    const k=n.dataset.field;value(n.lastElementChild,number(p[k],k),fields[k][1]);
  });
  if(dial)drawCompass(p);
  if($('passage'))Passage.tick(i);
  value($('reading'),number(v,metric),fields[metric][1]);
  if(!$('details').hidden&&$('details').open){
    const {type,entry,processor,alerts,ais,rf,bursts}=p;
    $('frame').textContent=JSON.stringify({type,entry,processor,alerts,ais,rf,bursts},null,2);
  }
}
// Speed over the whole voyage is also the bar to move through it.
function drawStrip(){
  const strip=$('speedStrip');if(!strip||!points.length)return;
  const {pen:g,w,h}=surface(strip);if(!w||!h)return;
  const top=profile.stats.sog?.max||1,foot=h-1,x=i=>profile.elapsed?profile.time[i]/profile.elapsed*w:0,y=v=>foot-(foot-13)*v/top,color=Theme.pick('#7fd6cf','#0d6a6f');
  g.lineJoin='round';
  for(const ids of segments(profile,'sog')){
    g.beginPath();for(const i of ids)g.lineTo(x(i),y(points[i].sog));
    g.strokeStyle=color;g.lineWidth=1.6;g.stroke();
    g.lineTo(x(ids.at(-1)),foot);g.lineTo(x(ids[0]),foot);g.closePath();g.fillStyle=color+'26';g.fill();
  }
  for(const e of $('passage')&&Passage.marks?.()||[]){g.beginPath();const at=x(e);g.moveTo(at-4,0);g.lineTo(at+4,0);g.lineTo(at,6);g.fillStyle=Theme.pick('#9ab3bd','#4d6673');g.fill()}
}
if($('speedStrip')){
  const strip=$('speedStrip').parentElement,go=e=>{const r=strip.getBoundingClientRect();if(points.length)seek(nearest(profile.time,Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*profile.elapsed))};
  // A finger may be about to scroll the page: the boat moves once it goes sideways, or on a tap.
  let from=null;
  const hold=e=>{strip.setPointerCapture?.(e.pointerId);go(e);$('scrub').focus({preventScroll:true})};
  strip.onmousedown=e=>e.preventDefault();
  strip.onpointerdown=e=>{if(e.button)return;if(e.pointerType==='touch')from={x:e.clientX,y:e.clientY};else hold(e)};
  strip.onpointermove=e=>{
    if(from){if(Math.abs(e.clientX-from.x)<6||Math.abs(e.clientX-from.x)<Math.abs(e.clientY-from.y))return;from=null;hold(e)}
    else if(strip.hasPointerCapture?.(e.pointerId)&&e.buttons)go(e);
  };
  strip.onpointerup=e=>{if(from){from=null;hold(e)}};strip.onpointercancel=()=>{from=null};
  new ResizeObserver(drawStrip).observe($('speedStrip'));
}
$('details').ontoggle=render;
function stop(){clearInterval(timer);timer=null;Icon.on($('play'),'play','Play')}
function seek(index){stop();$('scrub').value=index;render()}
$('play').onclick=()=>{
  if(timer){stop();return}
  if(+$('scrub').value===points.length-1)seek(0);
  let t=profile.time[+$('scrub').value],last=performance.now();
  Icon.on($('play'),'pause','Pause');
  timer=setInterval(()=>{
    const now=performance.now();t+=(now-last)*Number($('rate').value);last=now;
    const i=nearest(profile.time,t);if(+$('scrub').value!==i){$('scrub').value=i;render()}
    if(t>=profile.elapsed)stop();
  },65);
};
$('latest').onclick=()=>seek(points.length-1);
$('scrub').oninput=()=>seek(+$('scrub').value);
for(const id of ['time','miles'])$(id).onclick=()=>{axis=id;drawChart();render();for(const key of ['time','miles'])$(key).setAttribute('aria-pressed',key===axis)};
$('refresh').onclick=async()=>{try{await loadTrips();if(current)await select(trips.find(t=>same(t,current))||current,true)}catch(e){msg(e)}};
$('demo').onclick=async()=>{try{const d=await api('demo',{});await loadTrips();showOverview(false);await select(trips.find(t=>t.trip===d.trip&&t.source==='simulation'));msg('Sample track created.')}catch(e){msg(e)}};
async function readRecording(f){
  if(f.size>100*1024*1024)throw Error('File too large');
  const d=JSON.parse(await f.text());
  if(d.format!=='Deckfin voyage 1'||!Array.isArray(d.frames)||!d.frames.length)throw Error('Choose a Deckfin Black Box JSON export.');
  let last=-Infinity;
  for(const p of d.frames){
    if(!Number.isFinite(p.utc)||p.utc<last||p.utc<946684800000||p.utc>4102444800000||!Number.isFinite(p.lat)||Math.abs(p.lat)>85||!Number.isFinite(p.lon)||Math.abs(p.lon)>180)throw Error('Invalid position or timestamp.');
    last=p.utc;
  }
  return d;
}
$('review').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const d=await readRecording(f),data=d.frames.map(fromFrame);
    localRecord={trip:String(d.scene||'Black Box').slice(0,100),source:'local',count:data.length,latest:data.at(-1).ts,data};
    showOverview(false);await select(localRecord);msg('');
  }catch(e){msg(e)}finally{e.target.value=''}
};
$('import').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const d=await readRecording(f);
    const trip=String((d.scene||'Black Box')+' '+(d.id||Date.now())).slice(0,100);
    for(let i=0;i<d.frames.length;i+=2000){
      const points=d.frames.slice(i,i+2000).map(f=>({ts:f.utc,lat:f.lat,lon:f.lon,sog:f.sog,cog:f.cog,hs:f.hs,roll:f.roll}));
      await api('upload',{trip,points});
    }
    await loadTrips();showOverview(false);await select(trips.find(t=>t.trip===trip&&t.source==='simulation'));
    msg('Track imported. Use Review locally for the original instrument readings, AIS and log.');
  }catch(e){msg(e)}finally{e.target.value=''}
};
function surface(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight,d=window.devicePixelRatio||1;
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  }
  const pen=canvas.getContext('2d');pen.setTransform(d,0,0,d,0,0);
  pen.clearRect(0,0,w,h);pen.font='11px system-ui';return {pen,w,h};
}
const chart=$('chart');let plot;
function drawChart(){
  if(!points.length)return;
  const {pen:g,w,h}=surface(chart);if(!w||!h)return;
  const s=profile.stats[metric],def=fields[metric],color=Theme.ink(def[3]);
  let low=s.min,high=s.max;
  if(['sog','hs','stw','wind','targets','alarms'].includes(metric))low=0;
  if(metric==='cog'||metric==='hdt'){low=0;high=360}
  if(metric==='roll'){high=Math.max(1,Math.abs(low),Math.abs(high));low=-high}
  if(high===low){high+=1;low-=1}
  const tickDecimals=Math.max(0,Math.min(6,Math.ceil(-Math.log10((high-low)/4))+1));
  const values=profile[axis],maxX=values.at(-1)||1;
  const labels=Array.from({length:5},(_,i)=>(high-(high-low)*i/4).toFixed(tickDecimals));
  const start=Math.ceil(Math.max(...labels.map(t=>g.measureText(t).width)))+10,end=w-9,bottom=h-28;
  const x=i=>start+(end-start)*values[i]/maxX,y=v=>9+(bottom-9)*(high-v)/(high-low);
  plot={x,y,start,end,maxX};
  g.textAlign='right';g.textBaseline='middle';g.fillStyle=Theme.pick('#9bb7be','#486069');g.strokeStyle=Theme.pick('#29434d','#d3e0e2');
  labels.forEach((text,j)=>{
    const yy=9+(bottom-9)*j/4;g.fillText(text,start-9,yy);
    g.beginPath();g.moveTo(start,yy);g.lineTo(end,yy);g.stroke();
  });
  const count=Math.max(2,Math.min(8,Math.floor((end-start)/82)));
  for(let i=0;i<=count;i++){
    const v=values.at(-1)*i/count;
    g.textAlign=i===0?'left':i===count?'right':'center';
    g.fillText(axis==='time'?duration(v):v.toFixed(2)+' NM',start+(end-start)*i/count,h-10);
  }
  const fill=g.createLinearGradient(0,9,0,bottom);
  fill.addColorStop(0,color+'68');fill.addColorStop(1,color+'04');
  g.strokeStyle=color;g.lineWidth=1.5;g.lineJoin='round';
  const round=metric==='cog'||metric==='hdt';
  for(const ids of segments(profile,metric)){
    if(ids.length===1){const i=ids[0];g.beginPath();g.arc(x(i),y(points[i][metric]),2.5,0,Math.PI*2);g.fillStyle=color;g.fill();continue}
    g.beginPath();
    // A bearing that goes over north starts again at the other edge. No line joins the two.
    ids.forEach((i,j)=>{const v=points[i][metric];if(round&&j&&Math.abs(v-points[ids[j-1]][metric])>180)g.moveTo(x(i),y(v));else g.lineTo(x(i),y(v))});
    g.stroke();if(round)continue;
    g.lineTo(x(ids.at(-1)),bottom);g.lineTo(x(ids[0]),bottom);
    g.closePath();g.fillStyle=fill;g.fill();
  }
  if($('room')){Gallery.chartMarkers(g,x,bottom);Debrief.chart(g,x,bottom)}
  drawCursor(+$('scrub').value);
}
function drawCursor(i){
  if(!plot)return;
  shadeRange(i);
  const hair=$('hair'),dot=hair.firstElementChild,v=points[i][metric];
  hair.style.left=plot.x(i)+'px';dot.hidden=!Number.isFinite(v);
  if(!dot.hidden){dot.style.top=plot.y(v)-9+'px';dot.style.background=Theme.ink(fields[metric][3])}
}
function pick(e){
  const r=chart.getBoundingClientRect();
  const fraction=(e.clientX-r.left-plot.start)/(plot.end-plot.start);
  seek(nearest(profile[axis],Math.max(0,Math.min(1,fraction))*plot.maxX));
}
chart.onpointerdown=e=>{chart.setPointerCapture(e.pointerId);pick(e)};
chart.onpointermove=e=>{if(chart.hasPointerCapture(e.pointerId))pick(e)};
new ResizeObserver(drawChart).observe(chart);

const c=$('canvas'),cache=new Map();
let cloudTiles=!archive;
$('atlasTiles').checked=cloudTiles;layersOn('atlasTiles');$('atlasCredit').hidden=!cloudTiles;
let zoom=10,center=[.45,.42],coords=[],followFit=true;
const proj=(lat,lon)=>[(lon+180)/360,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2];
function setupMap(refit){
  let origin=points[0].lon;
  coords=points.map(p=>{origin+=Activity.wrap(p.lon-origin);return proj(p.lat,origin)});
  if(refit||followFit)fit();
}
function fit(from=0,to=coords.length-1){
  if(!coords.length)return;
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const [x,y] of coords.slice(from,to+1)){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
  center=[(left+right)/2,(top+bottom)/2];followFit=from===0&&to===coords.length-1;
  const sx=(c.clientWidth-64)/Math.max(right-left,.000001),sy=(c.clientHeight-95)/Math.max(bottom-top,.000001);
  zoom=Math.max(1,Math.min(18,Math.floor(Math.log2(Math.max(1,Math.min(sx,sy))/256))));
}
// What can lie over the map tiles, in drawing order. A square above the last level of a layer is cropped from its parent.
// Below its first level a layer is left out: there the depth lines run into one white band.
const LAYERS={
  map:{last:19,url:(z,x,y)=>'https://tile.openstreetmap.org/'+z+'/'+x+'/'+y+'.png'},
  relief:{last:15,blend:'multiply',url:(z,x,y)=>'https://tiles.emodnet-bathymetry.eu/latest/mean_atlas_land/web_mercator/'+z+'/'+x+'/'+y+'.png'},
  depths:{first:7,last:18,url:(z,x,y)=>'https://ows.emodnet-bathymetry.eu/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=emodnet:contours&STYLES=&FORMAT=image/png&TRANSPARENT=true&SRS=EPSG:3857&WIDTH=256&HEIGHT=256&BBOX='+square(z,x,y)},
  sea:{last:17,url:(z,x,y)=>'https://t1.openseamap.org/seamark/'+z+'/'+x+'/'+y+'.png'}};
// The corners of a tile in web Mercator metres: west, south, east, north.
function square(z,x,y){const edge=20037508.342789244,side=2*edge/2**z;return [x*side-edge,edge-(y+1)*side,(x+1)*side-edge,edge-y*side].map(v=>v.toFixed(3)).join()}
// The layers switched on over the tiles of one map. Without tiles there are none. Each shows its own credit.
function layersOn(id){
  const base=$(id),on=[];
  for(const [name,credit,layers] of [['Depth','DepthSource',['relief','depths']],['Marine','Source',['sea']]]){
    const check=$(id+name);if(!check)continue;
    check.disabled=!base.checked;
    if(!base.checked)check.checked=false;
    $(id+credit).hidden=!check.checked;
    if(check.checked)on.push(...layers);
  }
  return on;
}
for(const id of ['tiles','atlasTiles','passportTiles','routeTiles']){
  if(!$(id+'Marine'))continue;
  for(const name of ['Marine','Depth']){const toggle=$(id+name);if(!toggle)continue;toggle.checked=false;toggle.onchange=()=>{layersOn(id);$(id).onchange?.()}}
  $(id).addEventListener('change',()=>layersOn(id));
}
function basemap(g,w,h,ox,oy,level=zoom,enabled=$('tiles').checked,over=[]){
  g.fillStyle=Theme.pick('#0d2431','#dcecf3');g.fillRect(0,0,w,h);
  g.strokeStyle=Theme.pick('#1b3a47','#c5dce6');g.lineWidth=1;g.beginPath();
  for(let x=-(ox%48);x<w;x+=48){g.moveTo(x,0);g.lineTo(x,h)}
  for(let y=-(oy%48);y<h;y+=48){g.moveTo(0,y);g.lineTo(w,y)}
  g.stroke();
  if(!enabled)return;
  const n=2**level;
  for(let x=Math.floor(ox/256);x<=Math.floor((ox+w)/256);x++){
    for(let y=Math.max(0,Math.floor(oy/256));y<=Math.min(n-1,Math.floor((oy+h)/256));y++){
      const dx=Math.round(x*256-ox),dy=Math.round(y*256-oy);
      for(const name of ['map',...over]){
        const layer=LAYERS[name];if(level<layer.first)continue;
        const z=Math.min(level,layer.last),ratio=2**(level-z),size=256/ratio;
        const col=(x%n+n)%n,at=[z,Math.floor(col/ratio),Math.floor(y/ratio)],key=name+'/'+at.join('/');
        let img=cache.get(key);
        if(!img){
          if(cache.size>=Math.max(360,(1+Object.keys(LAYERS).length)*(2+w/256)*(2+h/256)))cache.delete(cache.keys().next().value);
          img=new Image();img.referrerPolicy=name==='map'||name==='sea'?'origin':'no-referrer';
          img.onload=()=>{if($('cinema')&&Cinema.visible()){Cinema.redraw();return}if($('routeMap')&&Route.visible()){Route.draw();return}if($('passport')&&Passport.onMap())Passport.map();else if(views&&!views.hidden)drawAtlas();else drawMap()};
          // A picture that did not come is asked for again at a later drawing, not at every one.
          img.onerror=()=>setTimeout(()=>{if(cache.get(key)===img)cache.delete(key)},10000);
          img.src=layer.url(...at);
          cache.set(key,img);
        }
        if(img.complete&&img.naturalWidth){g.globalCompositeOperation=layer.blend||'source-over';g.drawImage(img,col%ratio*size,y%ratio*size,size,size,dx,dy,256,256);g.globalCompositeOperation='source-over'}
      }
    }
  }
  // A white chart is too bright in the dark.
  if(!Theme.pick('',true)){g.globalCompositeOperation='multiply';g.fillStyle='#8ba4b2';g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over'}
}
// The Deckfin sailboat, always upright: raked bow and small jib in front, big mainsail and flat stern behind, wake after it.
// It faces east or west; the pointer outside shows the exact course.
const BOAT=typeof Path2D==='undefined'?null:{
  hull:new Path2D('M-15 4.500L18.500 2.500C16 9 11 12.500 4 12.500H-9.500C-13 12.500-14.500 9-15 4.500z'),stripe:new Path2D('M-14.600 7.200L16.200 5.300'),
  main:new Path2D('M-1-18.500C-8.500-10-12.500-4-13 1.800H-1z'),jib:new Path2D('M1.800-14.500C7.500-9 12-4 14.500.900L1.800 1.600z'),
  mast:new Path2D('M.300-20V3'),wake:new Path2D('M-18 11.500q-3.500-2-7 0M-20 14.800q-4-1.800-8 .200')};
function drawBoat(g,x,y,course,size=1){
  if(!BOAT)return;
  const known=Number.isFinite(course),west=known&&((course%360)+360)%360>180;
  g.save();g.translate(x,y);g.scale(size,size);g.lineJoin=g.lineCap='round';g.setLineDash([]);
  if(known){
    g.save();g.rotate(course*Math.PI/180);g.beginPath();g.moveTo(0,-35);g.lineTo(6.5,-25.5);g.lineTo(0,-28);g.lineTo(-6.5,-25.5);g.closePath();
    g.lineWidth=4;g.strokeStyle='#ffffff';g.stroke();g.fillStyle='#d9480f';g.fill();g.restore();
  }
  g.translate(0,1.5);g.scale(west?-1:1,1);
  // A white edge instead of a disc keeps it clear of any map colour.
  g.lineWidth=5;g.strokeStyle='#ffffff';for(const k of ['hull','main','jib'])g.stroke(BOAT[k]);
  g.lineWidth=2.6;g.strokeStyle='#ffffff';g.stroke(BOAT.wake);g.lineWidth=1.3;g.strokeStyle='#1f6fd1';g.stroke(BOAT.wake);
  g.lineWidth=1.3;g.strokeStyle='#0d3b66';
  g.fillStyle='#ffffff';g.fill(BOAT.main);g.stroke(BOAT.main);g.fillStyle='#8cc4f5';g.fill(BOAT.jib);g.stroke(BOAT.jib);
  g.fillStyle='#1f6fd1';g.fill(BOAT.hull);g.stroke(BOAT.hull);g.strokeStyle='#ffffff';g.stroke(BOAT.stripe);
  g.lineWidth=1.8;g.strokeStyle='#0d3b66';g.stroke(BOAT.mast);
  g.restore();
}
function drawMap(){
  const {pen:g,w,h}=surface(c);if(!w||!h)return;
  const scale=256*2**zoom,ox=center[0]*scale-w/2,oy=center[1]*scale-h/2;
  basemap(g,w,h,ox,oy,zoom,!!points.length&&$('tiles').checked,layersOn('tiles'));
  if(!points.length)return;
  const idx=+$('scrub').value,X=i=>coords[i][0]*scale-ox,Y=i=>coords[i][1]*scale-oy;
  g.lineJoin='round';g.lineCap='round';
  paintTrack(g,X,Y,idx);
  for(const i of [0,points.length-1]){
    g.beginPath();g.arc(X(i),Y(i),5,0,Math.PI*2);g.fillStyle=i?'#ff8b52':'#76ead6';g.fill();
    g.strokeStyle='#0b1c25';g.lineWidth=2;g.stroke();
  }
  if($('passage')&&Passage.sky())Weather.draw(g,Passage.sky(),(lat,lon)=>{let [x,y]=proj(lat,lon);x+=Math.round(coords[0][0]-x);return [x*scale-ox,y*scale-oy]},w,h);
  drawBoat(g,X(idx),Y(idx),Activity.bearing(points[idx].cog)?.angle,1);
  if($('room'))Gallery.replayMarkers(g,i=>[X(i),Y(i)],(lat,lon,i)=>{
    let [x,y]=proj(lat,lon);x+=Math.round(coords[i][0]-x);return [x*scale-ox,y*scale-oy];
  },w,h);
  if($('room'))Debrief.map(g,i=>[X(i),Y(i)]);
}
$('fit').onclick=()=>{fit();drawMap()};
for(const [id,d] of [['plus',1],['minus',-1]])$(id).onclick=()=>{followFit=false;zoom=Math.max(1,Math.min(18,zoom+d));drawMap()};
$('tiles').onchange=()=>{
  if(!archive&&current?.source!=='local')cloudTiles=$('tiles').checked;
  $('attribution').hidden=!$('tiles').checked;drawMap();
};
BigMap.hands(c,{
  pan(dx,dy){followFit=false;const s=256*2**zoom;center=[center[0]-dx/s,Math.max(0,Math.min(1,center[1]-dy/s))];drawMap()},
  zoom(d){followFit=false;zoom=Math.max(1,Math.min(18,zoom+d));drawMap()}
});
new ResizeObserver(()=>{if(followFit)fit();drawMap()}).observe(c);
function download(name,mime,body){let url=URL.createObjectURL(new Blob([body],{type:mime})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('csv').onclick=()=>{
  const keys=['ts','lat','lon','sog','cog','hs','roll',...Object.keys(profile.stats).filter(k=>!['lat','lon','sog','cog','hs','roll'].includes(k))];
  download('deckfin-track.csv','text/csv',keys.join(',')+'\n'+points.map(p=>keys.map(k=>Number.isFinite(p[k])?p[k]:'').join(',')).join('\n'));
};
$('gpx').onclick=()=>download('deckfin-track.gpx','application/gpx+xml','<?xml version="1.0"?><gpx version="1.1" creator="Deckfin" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Deckfin track</name><trkseg>'+points.map((p,i)=>(profile.breaks.has(i)?'</trkseg><trkseg>':'')+'<trkpt lat="'+p.lat+'" lon="'+p.lon+'"><time>'+new Date(p.ts).toISOString()+'</time></trkpt>').join('')+'</trkseg></trk></gpx>');
// The catalogue is cheap. Load actual tracks only when the overview is opened.
const views=$('overview'),atlasCanvas=$('atlas');
const routes=['#78e3cc','#ff9665','#9ebeff','#e7c468','#dda0fd','#85d7fc'];
const routeColor=i=>Theme.ink(routes[i%routes.length]);
let atlasView={},atlasData=null,atlasRequest=0,highlight=-1;
// A person's own track is asked for by the state the trip list just gave: its count and last time. The browser keeps that answer,
// so a track that has not changed is not downloaded again at every start. A changed track has a new address.
// Not a track that may still be growing, and not when the answer decides something: `fresh` reads it from the service.
const SETTLED=12*3600000;
function fetchTrack(t,fresh=false){
  if(t.data)return t.data;
  if(viewing?.adventure)return Together.track(t);
  const plain=()=>api(scoped('track',{trip:t.trip,source:t.source}));
  const own=!fresh&&!viewing&&Number.isInteger(t.count)&&Number.isInteger(t.latest)&&Date.now()-t.latest>SETTLED;
  // During an update the page can be a minute ahead of the service, which then refuses the name: ask the plain way.
  return own?api(scoped('track',{trip:t.trip,source:t.source,v:t.count+'-'+t.latest}),undefined,true).catch(plain):plain();
}
function statRow(target,items){
  target.replaceChildren(...items.map(([name,v,u])=>{
    const item=el('div',''),b=el('b','');
    value(b,v,u);item.append(el('small',name),b);return item;
  }));
}
let wantedTrip=null,lastRows=[];
// The form of one recorded voyage, inside its replay.
function openDetails(){
  showOverview(false);
  if(!points.length){msg('Import or record a track first.');return}
  document.querySelector('[data-panel="seaLog"]').click();$('seaLog').scrollIntoView({block:'start'});
}
function showOverview(show){
  if(!views)return Promise.resolve();
  Shell.leave();Passport.hide();
  stop();views.hidden=!show;$('replayView').hidden=show;if(!show)Shell.picked();
  if(!show){Shell.sync(true);setTimeout(Shell.settle)}
  if(show){if(archive){$('atlasTiles').checked=false;$('atlasCredit').hidden=true}return loadOverview().catch(msg)}
  atlasRequest++;if(points.length){if(followFit)fit();drawChart();render()}
  if(current&&$('room'))Together.forVoyage(current).catch(msg);
  return Promise.resolve();
}
async function loadOverview(){
  const id=++atlasRequest,status=$('atlasStatus'),list=$('routes');
  const filter=$('tripFilter'),selected=wantedTrip??filter?.value;wantedTrip=null;
  const recorded=trips.filter(t=>['GPX','Device'].includes(label(t).kind));
  const groups=new Map();
  for(const t of recorded){
    const group=Passage.groupOf(t);
    if(group)groups.set(group.id,group.name);
  }
  // A plan is a trip too. It has a page before it has a track.
  const plans=Planner.list(),sailed=groups.size;
  for(const p of plans)if(!groups.has(p.id))groups.set(p.id,p.row.name);
  if(filter){
    filter.replaceChildren(new Option('All trips',''),...[...groups].map(([id,name])=>new Option(name,id)));
    filter.value=groups.has(selected)?selected:'';
    $('tripFilterLabel').hidden=!groups.size||!!viewing?.adventure;
    filter.onchange=()=>loadOverview().catch(msg);
  }
  if($('room'))Together.only(filter?.value||null);
  Shell.sync();Planner.render();
  const source=filter?.value?recorded.filter(t=>Passage.groupOf(t)?.id===filter.value):recorded;
  const rows=[];let failed=0;
  highlight=-1;atlasData=null;
  $('overviewStats').replaceChildren();list.replaceChildren();drawAtlas();
  for(const trip of source){
    status.textContent='Reading leg '+(rows.length+failed+1)+' of '+source.length+'…';
    try{
      const data=same(trip,current)&&current.latest===trip.latest&&current.count===trip.count?points:await fetchTrack(trip);
      if(!data.length)failed++;else rows.push({trip,points:data});
    }catch{failed++}
    if(id!==atlasRequest)return;
  }
  const total=Activity.overview(rows);
  statRow($('overviewStats'),[['Recorded legs',total.count],['GPS distance',total.distance.toFixed(2),'NM'],['Elapsed time',duration(total.elapsed)],['Peak speed',number(total.peak,'sog'),'kn']]);
  atlasData=Atlas.routes(rows);
  const notes=[],plain=archive||viewing;
  if(!rows.length&&plain)notes.push('Nothing recorded yet.');
  if(failed)notes.push(failed+' legs could not be loaded. Totals are partial.');
  if(total.truncated)notes.push(total.truncated+' truncated tracks. Only the last 20,000 points of each are included.');
  if(total.gaps)notes.push(total.gaps+' gaps over five minutes excluded from distance.');
  status.textContent=notes.join(' ');
  lastRows=rows;views.toggleAttribute('data-solo',!!(filter?.value||viewing?.adventure));
  list.replaceChildren();Adventures.render(list,rows,filter?.value);
  drawAtlas();Shell.list(rows);
  await Together.show(filter?.value||(sailed===1?[...groups.keys()][0]:null),rows);
  if(id!==atlasRequest||archive)return;
  const room=Together.room(),stats=$('overviewStats');
  if((filter?.value||viewing?.adventure)&&room?.manual.length){
    const n=Itinerary.totals();
    if('gps' in n)statRow(stats,[['Legs',room.legs.length+room.manual.length],['Total distance',(n.gps+n.log).toFixed(2),'NM'],['Of which by GPS',n.gps.toFixed(2),'NM'],['Peak GPS speed',number(total.peak,'sog'),'kn']]);
  }else if(!viewing&&!filter?.value){
    // All voyages means all of them, not only the recorded ones.
    const h=await Logbook.lifetime();
    if(id===atlasRequest)statRow(stats,[['All miles',Math.round(h.total).toLocaleString('en-US'),'NM'],['Trips',h.trips],['Sailing days',h.days],['Of which by GPS',h.recorded.toFixed(2),'NM']]);
  }
}
function drawAtlas(){
  if(!atlasCanvas||views.hidden)return;
  const {pen:g,w,h}=surface(atlasCanvas);if(!w||!h)return;
  const a=atlasData;
  if(!a){g.fillStyle=Theme.pick('#0d2431','#dcecf3');g.fillRect(0,0,w,h);return}
  const scale=Math.min((w-68)/Math.max(a.right-a.left,1e-6),(h-110)/Math.max(a.bottom-a.top,1e-6));
  // Fitted to the routes until someone zooms or moves it. A new set of routes starts fitted again.
  if(atlasView.of!==a)atlasView={of:a,zoom:0,center:null};
  const base=Math.floor(Math.log2(scale/256)),level=Math.max(0,Math.min(18,base+atlasView.zoom));
  const units=$('atlasTiles').checked?256*2**level:scale*2**(level-base);
  const [mx,my]=atlasView.center||[(a.left+a.right)/2,(a.top+a.bottom)/2],ox=mx*units-w/2,oy=my*units-h/2;
  atlasView.units=units;atlasView.level=level;atlasView.base=base;atlasView.at=[mx,my];
  basemap(g,w,h,ox,oy,level,$('atlasTiles').checked,layersOn('atlasTiles'));
  g.lineJoin=g.lineCap='round';
  a.lines.forEach((paths,i)=>{
    const color=routeColor(i);
    g.globalAlpha=highlight<0||highlight===i?1:.2;
    g.beginPath();
    for(const path of paths)path.forEach(([x,y],j)=>{if(j)g.lineTo(x*units-ox,y*units-oy);else g.moveTo(x*units-ox,y*units-oy)});
    g.lineWidth=7.5;g.strokeStyle=casing();g.stroke();
    g.lineWidth=highlight===i?5:3.8;g.strokeStyle=color;g.stroke();
    for(const [x,y] of [paths[0][0],paths.at(-1).at(-1)]){
      g.beginPath();g.arc(x*units-ox,y*units-oy,4,0,Math.PI*2);g.fillStyle=color;g.fill();
      g.lineWidth=1.5;g.strokeStyle='#081921';g.stroke();
    }
  });
  g.globalAlpha=1;
  // The number of each leg halfway along it, as in the list.
  if($('room')&&views.hasAttribute('data-solo'))a.lines.forEach((paths,i)=>{
    const n=Itinerary.number(i);if(!n)return;
    const line=paths.reduce((m,p)=>p.length>m.length?p:m),[x,y]=line[Math.floor(line.length/2)];
    g.beginPath();g.arc(x*units-ox,y*units-oy,12,0,Math.PI*2);g.fillStyle=routeColor(i);g.fill();g.lineWidth=2.5;g.strokeStyle=casing();g.stroke();
    g.font='700 13px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle=Theme.pick('#0a1720','#ffffff');g.fillText(String(n),x*units-ox,y*units-oy+.5);
  });
  if(!$('room'))return;
  const at=(lat,lon)=>{
    let [x,y]=proj(lat,lon);const middle=(a.left+a.right)/2;
    x+=Math.round(middle-x);return [x*units-ox,y*units-oy];
  };
  Route.over(g,at);Gallery.markers(g,at,w,h);
}
if(views){
  // From a shared trip, Trips is the list of trips too.
  $('overviewTab').onclick=()=>{if(viewing?.adventure&&user)location.assign(location.pathname+'?view=mine');else Shell.home().catch(msg)};
  $('logbookTab').onclick=()=>{
    if(archive||viewing&&!viewing.adventure)openDetails();else Passport.show('logbook').catch(err=>{$('passportMsg').textContent=err.message});
  };
  $('atlasTiles').onchange=()=>{$('atlasCredit').hidden=!$('atlasTiles').checked;drawAtlas()};
  new ResizeObserver(drawAtlas).observe(atlasCanvas);
  const turn=d=>{if(!atlasData)return;const to=Math.max(0,Math.min(18,atlasView.level+d));atlasView.zoom=to-atlasView.base;atlasView.center??=atlasView.at;drawAtlas()};
  $('atlasPlus').onclick=()=>turn(1);$('atlasMinus').onclick=()=>turn(-1);$('atlasFit').onclick=()=>{atlasView={};drawAtlas()};
  BigMap.hands(atlasCanvas,{zoom:turn,pan(dx,dy){if(atlasData){const [x,y]=atlasView.at;atlasView.center=[x-dx/atlasView.units,Math.max(0,Math.min(1,y-dy/atlasView.units))];drawAtlas()}}});
}

const palette=['#87a5ed','#51c3e8','#65e1b4','#ffd07c','#ff7352'];
let speedView=false,runs=[],anchor=null,pinned=null;
function interval(i){
  if(anchor===null)return null;
  const end=pinned??i;
  return [Math.min(anchor,end),Math.max(anchor,end)];
}
function updateRange(i){
  if(!$('segmentPanel'))return;
  const range=interval(i);
  $('segmentPanel').hidden=$('selection').hidden=!range;
  if(!range)return;
  const [a,b]=range,stats=Activity.segment(points,a,b);
  $('segmentLabel').textContent=duration(profile.time[a])+' – '+duration(profile.time[b])+
    (stats.gaps?' · GPS gap':a===b?' · Move the cursor':'');
  $('pinSegment').disabled=a===b;
  $('pinSegment').textContent=pinned===null?'Set end':'Adjust';
  statRow($('segmentStats'),[['Distance',stats.distance.toFixed(2),'NM'],['Elapsed',duration(stats.elapsed)],['Avg speed',number(stats.average,'sog'),'kn'],['Peak speed',number(stats.peak,'sog'),'kn']]);
}
function shadeRange(i){
  if(!$('selection')||!plot)return;
  const range=interval(i);if(!range)return;
  $('selection').style.left=plot.x(range[0])+'px';
  $('selection').style.width=Math.max(2,plot.x(range[1])-plot.x(range[0]))+'px';
}
function colorMode(on){
  speedView=on&&!!profile.stats.sog;
  $('progressMode').setAttribute('aria-pressed',!speedView);
  $('speedMode').setAttribute('aria-pressed',speedView);
  $('routeKey').hidden=speedView;$('speedKey').hidden=!speedView;
  drawMap();
}
function drawSpeedKey(){
  $('speedKey').replaceChildren(...['<2','2–4','4–6','6–8','8+ kn','N/A'].map((text,i)=>{
    const item=el('span',text);item.style.borderColor=Theme.ink(palette[i]??'#8e9ba7');return item;
  }));
}
if($('markSegment')){
  $('speedMode').disabled=true;
  drawSpeedKey();
  $('progressMode').onclick=()=>colorMode(false);
  $('speedMode').onclick=()=>colorMode(true);
  $('markSegment').onclick=()=>{
    stop();anchor=+$('scrub').value;pinned=null;render();
    $('guide').textContent='Drag the graph or use the slider to choose the other end, then select Set end.';
  };
  $('pinSegment').onclick=()=>{
    stop();pinned=pinned===null?+$('scrub').value:null;render();
    $('guide').textContent=pinned===null?'Move the cursor to adjust the end.':'Segment pinned. Move the cursor to explore the leg.';
  };
  $('clearSegment').onclick=()=>{anchor=pinned=null;render();$('guide').textContent=defaultGuide};
}
const defaultGuide=$('guide').textContent;
function prepareTrack(preserve){
  if(!$('markSegment'))return;
  if(!preserve||anchor!==null){
    anchor=pinned=null;$('guide').textContent=defaultGuide;
  }
  $('markSegment').disabled=points.length<2;
  $('speedMode').disabled=!profile.stats.sog;
  runs=Atlas.speedRuns(points,profile.breaks);
  colorMode(speedView);
}
const casing=()=>Theme.pick('#08222ee0','#ffffffe0');
function paintTrack(g,X,Y,index){
  const range=interval(index);
  function stroke(start,end,color,width,dash=[]){
    g.beginPath();
    for(let i=start;i<=end;i++){
      if(i===start||profile.breaks.has(i))g.moveTo(X(i),Y(i));else g.lineTo(X(i),Y(i));
    }
    g.setLineDash(dash);g.strokeStyle=color;g.lineWidth=width;g.stroke();
  }
  if(speedView){
    stroke(0,points.length-1,casing(),5.5);
    for(const [a,b,band] of runs)stroke(a,b,Theme.ink(palette[band]??'#8e9ba7'),3.3);
  }else{
    for(const [a,b,color,dash] of [[index,points.length-1,Theme.ink('#ffb479'),[5,6]],[0,index,Theme.ink('#75e0ce'),[]]]){
      stroke(a,b,casing(),5.5,dash);stroke(a,b,color,2.8,dash);
    }
  }
  g.setLineDash([]);
  if(range){
    const [a,b]=range;
    stroke(a,b,Theme.pick('#efffff','#0c2a35'),7);
    if(speedView){
      for(const [start,end,band] of runs)if(start<b&&end>a)stroke(Math.max(start,a),Math.min(end,b),Theme.ink(palette[band]??'#8e9ba7'),4);
    }else stroke(a,b,'#0c8b87',4);
    for(const j of range){
      g.beginPath();g.arc(X(j),Y(j),6,0,Math.PI*2);g.fillStyle='#fff';g.fill();
    }
  }
}

let importInto=()=>{};
if($('gpxFile')){
  if(archive)$('gpxAction').textContent='Open GPX locally';
  // Puts a recording straight into an adventure, or starts a planned one with it.
  const intoAdventure=async(t,target)=>{
    const group=Passage.groupOf(t);
    if(group?.id===target.id){msg('This track is already in '+target.name+'.');return}
    if(group)throw Error('This track already belongs to '+group.name+'. Separate it there first.');
    const samples=await fetchTrack(t),old=Passage.logOf(t),fields_=r=>JSON.stringify(Passage.boatFields(r));
    if(old&&(old.boat||old.crew.length)&&fields_(old)!==fields_(target.row)&&!confirm('This track already has its own boat and crew. Replace them with those of '+target.name+'? Its notes and mileage stay.'))throw Error('The track was not added to '+target.name+'.');
    const log=old||DeckLog.clean({from:target.plan?target.row.from:'',to:target.plan?target.row.to:'',date:date(samples[0].ts),days:0,miles:Number(analyse(samples).distance.toFixed(2)),planned:0});
    await Passage.store([[Passage.tripKey(t),{...log,...Passage.boatFields(target.row),sailingTrip:{id:target.id,name:target.name}}]],target.plan);
    if(same(current,t)){Passage.loadLog();await Together.forVoyage(t)}
    msg(label(t).title+' is now part of '+target.name+'.');
  };
  let target=null;
  importInto=next=>{
    if($('logForm').dataset.dirty){msg('Save the open log entry first, then import.');return}
    if(!next.row.boat){msg('Add the boat to this trip first.');return}
    target=next;$('gpxLeg').click();
  };
  $('gpxLeg').onchange=e=>importGpx(e.target,target);
  $('gpxFile').onchange=e=>importGpx(e.target,null);
  async function importGpx(input,target){
    const file=input.files[0];if(!file)return;
    if($('logForm').dataset.dirty&&!confirm('Your open log entry has unsaved changes. Import anyway and lose them?')){input.value='';return}
    input.disabled=true;let sent=0,total=0;
    try{
      if(file.size>16*1024*1024)throw Error('Choose a GPX file under 16 MB.');
      msg('Reading GPS positions…');
      const {trip,points:data}=await DeckfinGPX.parse(await file.text(),file.name);
      total=data.length;
      const entry={trip,source:'simulation',latest:data.at(-1).ts,count:data.length};
      const candidates=trips.filter(t=>label(t).kind==='GPX'&&t.count===data.length&&t.latest===entry.latest);
      for(const t of candidates){
        if(Atlas.sameFixes(await fetchTrack(t,true),data)){
          showOverview(false);await select(t);if(target)await intoAdventure(t,target);else msg('This track is already in your account.');return;
        }
      }
      if(archive){
        archive.unshift({...entry,data});await loadTrips();
        $('identity').textContent='Private GPX archive · '+archive.length+' tracks · Local review';
      }else{
        const existing=trips.find(t=>same(t,entry));
        if(existing){
          const saved=await fetchTrack(existing,true);
          if(!Atlas.sameFixes(saved,data.slice(0,saved.length)))throw Error('A different track already uses this name and ID.');
          sent=saved.length;
        }
        while(sent<data.length){
          msg('Importing GPX · '+sent+' / '+data.length+' points');
          const chunk=data.slice(sent,sent+2000);
          await api('upload',{trip,points:chunk});sent+=chunk.length;
        }
        await loadTrips();
      }
      const saved=trips.find(t=>same(t,entry));
      if(!saved||saved.count!==data.length)throw Error('Could not verify the imported track.');
      showOverview(false);await select(saved);
      if(target)await intoAdventure(saved,target);
      else msg(archive?'Opened locally for this session only.':'GPX imported · '+sent.toLocaleString('en-US')+' points.');
    }catch(error){msg(sent&&sent<(total||Infinity)?'Import interrupted. Choose the same GPX to resume. '+error.message:error)}
    finally{input.value='';input.disabled=false}
  }
}

// Tracks of trips that are already in the logbook. Each joins the logged trip that holds most of its hours,
// draws its route there and adds no miles: the logged line keeps its own figures.
// The logged trips are marked before anything is sent, so a track that arrives can never count beside its trip.
if($('routeFiles'))$('routeFiles').onchange=async e=>{
  const input=e.target,files=[...input.files];if(!files.length)return;
  if(viewing||archive){input.value='';msg('Sign in to your own account to add tracks.');return}
  if($('logForm').dataset.dirty){input.value='';msg('Save the open log entry first, then add the tracks.');return}
  input.disabled=true;
  const left=[],jobs=[],done=new Set(),hosts=new Set(),plural=(n,one)=>n+' '+one+(n===1?'':'s'),DAY=86400000,LONGEST=92;
  const say=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const span=l=>[Date.parse(l.row.start),Date.parse(l.row.end)+DAY];
  try{
    let book=await Passport.reload();
    const logged=book.legs.filter(l=>l.past&&!l.row.passageOnly&&span(l)[1]-span(l)[0]<=(LONGEST+1)*DAY).sort((a,b)=>a.row.start<b.row.start?-1:a.row.start>b.row.start?1:a.row.end<b.row.end?-1:a.row.end>b.row.end?1:a.leg<b.leg?-1:1);
    // 1. Read every file and find its logged trip: the one that holds more than half of its hours.
    for(const [i,file] of files.entries()){
      msg('Reading track '+(i+1)+' of '+files.length);
      try{
        if(file.size>16*1024*1024)throw Error('over 16 MB');
        const {trip,points:data}=await DeckfinGPX.parse(await file.text(),file.name),from=data[0].ts,to=data.at(-1).ts;
        const inside=l=>Math.max(0,Math.min(to,span(l)[1])-Math.max(from,span(l)[0]));
        const host=logged.find(l=>to>from?inside(l)>(to-from)/2:span(l)[0]<=from&&from<span(l)[1]);
        if(!host)throw Error('no logged trip on '+say.format(from));
        if(jobs.some(j=>j.trip===trip&&j.data.length===data.length&&j.data.at(-1).ts===to))continue; // The same file twice.
        jobs.push({name:file.name,trip,data,host});
      }catch(error){left.push(file.name+' ('+(error.message||error)+')')}
    }
    // 2. Mark the logged trips. If this fails nothing has been sent and nothing has changed.
    const mark=[...new Set(jobs.map(j=>j.host))].filter(l=>!l.row.leads).map(l=>({id:l.leg,version:l.version,row:{...l.row,leads:true,included:false,separate:false}}));
    if(mark.length){
      try{await Passport.savePast(mark)}catch(error){throw Error('No track was sent, and nothing changed: '+(error.message||error))}
      book=Passport.data();
    }
    // 3. Send each track and put it in the trip that holds the route of its logged trip.
    const groups=new Map();
    const groupFor=host=>{
      if(groups.has(host.leg))return groups.get(host.leg);
      // The trip that already holds recordings of those days, else a new one named after the place and the first day.
      const [a,b]=span(host),found=new Map();
      for(const l of book.legs)if(l.own&&!l.manual&&!l.past&&l.adventure&&l.start<b&&l.end>=a)found.set(l.adventure.id,{id:l.adventure.id,name:l.adventure.name,n:(found.get(l.adventure.id)?.n||0)+1});
      const g=[...found.values()].sort((x,y)=>y.n-x.n||(x.id<y.id?-1:1))[0]||{id:crypto.randomUUID(),name:(host.from||host.boat||'Trip')+' · '+say.format(a)};
      groups.set(host.leg,{id:g.id,name:g.name});return groups.get(host.leg);
    };
    for(const [i,job] of jobs.entries()){
      const {trip,data,host}=job,step='Track '+(i+1)+' of '+jobs.length;let sent=0,started=false;
      try{
        const entry={trip,source:'simulation',latest:data.at(-1).ts,count:data.length};
        let track=null;
        for(const t of trips.filter(t=>label(t).kind==='GPX'&&t.count===data.length&&t.latest===entry.latest))if(Atlas.sameFixes(await fetchTrack(t,true),data)){track=t;break}
        if(!track){
          const existing=trips.find(t=>same(t,entry));
          if(existing){
            const saved=await fetchTrack(existing,true);
            if(!Atlas.sameFixes(saved,data.slice(0,saved.length)))throw Error('a different track already uses this name');
            sent=saved.length;
          }
          while(sent<data.length){
            msg(step+' · '+sent+' / '+data.length+' points');
            const chunk=data.slice(sent,sent+2000);await api('upload',{trip,points:chunk});sent+=chunk.length;started=true;
          }
          await loadTrips();track=trips.find(t=>same(t,entry));
          if(!track||track.count!==data.length)throw Error('could not be verified after sending');
        }
        started=true;
        if(!Passage.groupOf(track)){
          const g=groupFor(host),mate=trips.find(t=>Passage.groupOf(t)?.id===g.id&&Passage.logOf(t)),shared=mate?Passage.boatFields(Passage.logOf(mate)):{boat:host.boat||'',boatModel:host.boatModel||'',registration:'',boatLength:host.boatLength||0,crew:[]};
          const log=Passage.logOf(track)||DeckLog.clean({from:'',to:'',date:date(data[0].ts),days:0,miles:Number(analyse(data).distance.toFixed(2)),planned:0});
          await Passage.store([[Passage.tripKey(track),{...log,...shared,sailingTrip:g}]]);
        }
        done.add(Passage.tripKey(track));hosts.add(host.leg);
      }catch(error){left.push(job.name+' ('+(started?'sent in part, choose it again to finish: ':'')+(error.message||error)+')')}
    }
    await Passport.reload();await loadTrips();
    msg((done.size?plural(done.size,'track')+' now '+(done.size===1?'draws':'draw')+' the route of '+plural(hosts.size,'logged trip')+'. No miles were added.':'No track was added.')+(left.length?' Left out: '+left.join('; ')+'.':''));
  }catch(error){msg(error)}
  finally{input.value='';input.disabled=false}
};

function repaint(){
  if($('markSegment'))drawSpeedKey();
  if(points.length){if($('passage'))Passage.repaint();setupCharts()}
  if(Passport.visible())Passport.repaint();
  if(!views.hidden){$('routes').replaceChildren();Adventures.render($('routes'),lastRows,$('tripFilter')?.value);drawAtlas();Route.draw()}
}
BigMap.mount();Icon.mount();Theme.mount(repaint);
Shell.mount();
if($('passage'))Passage.mount();
if($('planDialog'))Planner.mount();
if($('room')){Together.mount();Debrief.mount();Cinema.mount();Prepare.mount();Expenses.mount();Route.mount();Ai.mount();Itinerary.mount();Gallery.mount()}
if(archive)$('passportTab').hidden=true;else{Passport.mount();Logbook.mount()}
School.mount();
$('localGoals').hidden=!archive;
if(archive){
  $('auth').hidden=true;$('dashboard').hidden=false;
  for(const selector of ['.settings','#refresh','#demo','#importHint','#import'])document.querySelectorAll(selector).forEach(n=>(n.id==='import'?n.parentElement:n).hidden=true);
  $('identity').textContent='Private GPX archive · '+archive.length+' tracks · Local review';
  loadTrips().then(()=>showOverview(true)).catch(msg);
}else{
  start().catch(()=>{});
  setInterval(()=>{if(!document.hidden)checkView()},15000);
  setInterval(async()=>{
    if(!user||document.hidden||timer||busy||($('seaLog')&&!$('seaLog').hidden)||(views&&!views.hidden)||Passport.visible()||anchor!==null||$('choose')===document.activeElement)return;
    try{
      const previous=current;
      await loadTrips();
      if(previous===current&&current?.source.startsWith('device:')){
        const latest=trips.find(t=>same(t,current));
        if(latest&&latest.count!==current.count)await select(latest,true);
      }
    }catch(e){msg(e)}
  },15000);
}
