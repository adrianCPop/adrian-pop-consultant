'use strict';
// One adventure, several accounts: access, the shared dashboard and crew memories.
const Together=(()=>{
  let room=null,draft=null,managing=null,changed=false,busyRoom=false,shown='';
  const day=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const guestView=()=>viewing?.adventure?viewing:null;
  const viewKey=a=>'a-'+a.owner+'-'+a.id;
  const query=(name,a,extra={})=>name+'?'+new URLSearchParams({...(a.owner?{owner:a.owner}:{}),id:a.id,...extra});
  const target=a=>a.owner&&guestView()?{host:a.owner,id:a.id}:{id:a.id};
  const send=(name,data)=>api(name,{account:user.email,...data});
  const initials=name=>{
    const parts=name.trim().split(/\s+/);
    return [parts[0],parts.length>1?parts.at(-1):''].map(s=>Array.from(s)[0]||'').join('').toUpperCase();
  };
  // A member's view reuses the replay and overview with the legs of one adventure.
  async function snapshot(){
    const a=guestView();
    room=await api(query('adventure',{owner:a.id,id:a.adventure}));
    return {plans:[],entries:room.legs.map(l=>({
      key:JSON.stringify([l.source,l.trip]),version:1,
      row:{date:l.date,days:0,miles:0,planned:0,from:l.from,to:l.to,crewMood:l.crewMood,crewMoment:l.crewMoment,
        boat:room.boat,boatModel:room.boatModel,boatLength:room.boatLength,
        crew:room.crew.map(name=>({name,role:'Crew'})),sailingTrip:{id:room.id,name:room.name}}
    }))};
  }
  const trips=()=>room.legs.filter(l=>l.count).map(({trip,source,count,latest,leg})=>({trip,source,count,latest,leg}))
    .sort((a,b)=>b.latest-a.latest);
  const track=t=>api(query('adventure-track',{owner:viewing.id,id:viewing.adventure},{leg:t.leg}));

  // Dashboard -----------------------------------------------------------------
  function legName(id){
    const leg=room.legs.find(l=>l.leg===id);
    return leg?label(leg).title:'';
  }
  // Until the owner picks the name their crew sees, address them directly.
  const nameOf=x=>x.mine&&room.access==='owner'&&!room.named?'You':x.author;
  function memory(m){
    const item=el('article','','memory'),head=el('div','','memoryHead'),face=el('span',initials(nameOf(m)),'crewFace');
    face.setAttribute('aria-hidden','true');
    const who=el('div','');
    who.append(el('strong',nameOf(m)),el('small',[day.format(m.created*1000),legName(m.leg),m.edited?'edited':''].filter(Boolean).join(' · ')));
    head.append(face,who);
    const actions=el('div','','actions');
    if(m.mine&&room.access!=='guest')actions.append(button('Edit',()=>compose(m)));
    if(room.access==='owner'||m.mine&&room.access==='crew'){
      const remove=button('Remove',async()=>{
        if(!confirm(m.mine?'Remove your memory?':'Remove this memory by '+m.author+'?'))return;
        room=await send('memory-delete',{...target(room),memory:m.id});
        if(draft?.id===m.id)compose(null);
        draw();
      });
      actions.append(remove);
    }
    if(actions.children.length)head.append(actions);
    item.append(head,el('p',m.body));
    return item;
  }
  function compose(m){
    draft=m;
    const form=$('memoryForm');
    form.elements.body.value=m?.body||'';form.elements.leg.value=m?.leg||'';
    $('saveMemory').textContent=m?'Save changes':'Share memory';
    $('roomMsg').textContent='';writing(!!m);
    if(m)form.elements.body.focus();
  }
  // The form stays folded until someone has something to say.
  function writing(on){$('memoryForm').toggleAttribute('data-open',on);$('newMemory').setAttribute('aria-expanded',String(on));$('newMemory').hidden=on||$('memoryForm').hidden}
  function draw(){
    const section=$('room');
    if(!room){Debrief.draw();Itinerary.draw();Passport.offer()}
    section.hidden=$('roomHead').hidden=$('memoriesTab').hidden=!room;
    Planner.render();
    Shell.room(room);
    if(!room)return;
    const state=JSON.stringify(room);
    if(state===shown)return;
    shown=state;
    const guest=room.access==='guest',select=$('memoryForm').elements.leg,picked=select.value;
    $('roomTitle').textContent=room.name;
    $('roomMeta').textContent=room.access==='owner'
      ?(room.members.length?room.members.filter(m=>m.status==='active').length+' with access'+(room.members.some(m=>m.status!=='active')?' · '+room.members.filter(m=>m.status!=='active').length+' pending':''):'Only you can see this trip.')
      :'Shared by '+room.ownerName+(guest?' · View only':'');
    $('roomAccess').hidden=room.access!=='owner';
    // A plan has no voyage yet to remember. Memories and photos open once it is sailed.
    const ahead=!!room.planned&&!room.legs.length&&!room.manual.length;
    $('memoryForm').hidden=$('heroPhotos').hidden=$('addPhotos').hidden=guest||ahead;$('newMemory').hidden=guest||ahead||$('memoryForm').hasAttribute('data-open');
    select.replaceChildren(new Option('The whole trip',''),...room.legs.map(l=>new Option(label(l).title,l.leg)));
    select.value=[...select.options].some(o=>o.value===picked)?picked:'';
    $('memoryList').replaceChildren(...Gallery.timeline(room,memory));
    TripPhotos.inRoom(room);
    if(!room.memories.length&&!room.photos.length)$('memoryList').append(el('p',ahead?'Memories and photos open once you sail. Until then, get ready together in Prepare.':guest?'Nothing shared yet.':'Be the first to share a memory or a photo.','hint'));
    const first=room.legs[0],last=room.legs.at(-1),a=first?.start,b=last?.end;
    $('roomDates').textContent=a?(date(a)===date(b)?day.format(a):day.formatRange(a,b)):'';
    $('roomFacts').textContent=[room.boat,room.legs.length+room.manual.length+(room.legs.length+room.manual.length===1?' leg':' legs')].filter(Boolean).join(' · ');
    // Still being planned: the dates and route of the plan, and nothing to replay yet.
    const plan=room.planned;
    $('relive').hidden=!!plan&&!room.legs.length&&!room.manual.length;
    if(plan&&!room.legs.length){
      $('roomDates').textContent=plan.start?plan.end&&plan.end!==plan.start?day.formatRange(Date.parse(plan.start),Date.parse(plan.end)):day.format(Date.parse(plan.start)):'Dates open';
      $('roomFacts').textContent=[room.boat,[plan.from,plan.to].filter(Boolean).join(' to ')].filter(Boolean).join(' · ');
    }
    Gallery.cover();drawAtlas();Gallery.strip();Debrief.draw();Itinerary.draw();Passport.offer();
    if(views.hidden&&points.length){drawChart();drawMap()}
  }
  let overviewRows=[];
  const loadedTrips=()=>overviewRows.map(r=>r.trip);
  const rowsOf=r=>{
    const keys=new Set(r.legs.map(l=>JSON.stringify([l.source,l.trip])));
    return overviewRows.filter(x=>keys.has(JSON.stringify([x.trip.source,x.trip.trip])));
  };
  async function act(name,data){
    try{room=await send(name,{...target(room),...data});draw()}
    catch(err){if($('photoView').open)$('viewMsg').textContent=err.message;throw err}
  }
  // Switching adventures keeps each unsent memory with its own adventure.
  const drafts=new Map();let shows=0;
  function enter(next){
    const body=$('memoryForm').elements.body;
    if(room?.id!==next?.id){
      if(room&&!draft)drafts.set(room.id,body.value);
      compose(null);body.value=drafts.get(next?.id)||'';if(body.value)writing(true);
    }
    room=next;shown='';
    if(!next)Gallery.clear();
    draw();
  }
  async function show(id,rows){
    const turn=++shows;
    if(rows){overviewRows=rows;shown=''}
    const a=guestView();
    if(a){draw();restoreDraft();return}
    if(!id||archive||viewing){enter(null);drawAtlas();return}
    if(room&&room.id!==id)enter(null);
    const data=await api(query('adventure',{id}));
    if(turn!==shows||views.hidden)return;
    enter(data);
  }
  // Another trip was chosen. Nothing of the previous one stays on screen while it loads.
  function only(id){
    shows++;if(!guestView()&&room&&room.id!==id)enter(null);
  }
  // The replay needs the photos of the adventure this voyage belongs to.
  async function forVoyage(t){
    if(archive||viewing||!t)return;
    const id=Passage.groupOf(t)?.id;
    if(!id){if(room&&views.hidden)enter(null);return}
    if(room?.id===id)return;
    if(room&&views.hidden)enter(null); // Never offer the previous voyage's adventure meanwhile.
    const data=await api(query('adventure',{id}));
    if(same(current,t)&&views.hidden)enter(data)
  }
  async function refresh(fetchNow=false){
    if(guestView()){if(fetchNow)await Passage.sync();draw();return}
    if(room&&!views.hidden&&!busyRoom)await show(room.id);
  }
  async function save(e){
    e.preventDefault();
    const form=$('memoryForm');
    if(busyRoom||!room)return;
    busyRoom=true;form.inert=true;
    try{
      room=await send('memory-save',{...target(room),memory:{id:draft?.id||null,version:draft?.version||0,leg:form.elements.leg.value||null,body:form.elements.body.value}});
      const done=draft?'Memory updated.':'Memory shared with the trip.';
      compose(null);draw();$('roomMsg').textContent=done;
    }catch(err){$('roomMsg').textContent=err.message}
    finally{busyRoom=false;form.inert=false}
  }

  // Access, owner only ----------------------------------------------------------
  const states={active:'Has access',pending:'Link sent · not opened yet',expired:'Link expired',disabled:'Account disabled'};
  async function reload(){managing=await api(query('adventure',{id:managing.id}));drawAccess()}
  const guard=fn=>async()=>{
    $('accessMsg').textContent='';
    $('accessDialog').inert=true;
    try{await fn()}catch(err){$('accessMsg').textContent=err.message}
    finally{$('accessDialog').inert=false}
  };
  function drawAccess(){
    $('accessTitle').textContent=managing.name;
    $('accessList').replaceChildren(...managing.members.map(m=>{
      const row=el('div','','accessRow'),who=el('div',''),level=el('select','');
      who.append(el('strong',m.name),el('small',[states[m.status],m.email,m.status==='pending'?'until '+new Date(m.expires*1000).toLocaleString():''].filter(Boolean).join(' · ')));
      level.add(new Option('Crew · can add memories','crew'));level.add(new Option('Guest · view only','guest'));
      level.value=m.access;level.setAttribute('aria-label','Access for '+m.name);
      level.onchange=guard(async()=>{try{await send('adventure-access',{id:managing.id,ref:m.ref,access:level.value})}finally{await reload()}});
      const actions=el('div','','actions');
      if(m.status==='pending'||m.status==='expired'){
        const renew=el('button','New link');renew.type='button';
        renew.onclick=guard(()=>invite({name:m.name,access:m.access,ref:m.ref}));actions.append(renew);
      }
      const remove=el('button','Revoke');remove.type='button';
      remove.onclick=guard(async()=>{
        if(!confirm('Stop sharing this trip with '+m.name+'? Their memories stay here until you remove them. Files they saved cannot be recalled.'))return;
        await send('adventure-revoke',{id:managing.id,ref:m.ref});
        $('accessLink').replaceChildren();changed=true;await reload();
      });
      actions.append(remove);row.append(who,level,actions);return row;
    }));
    if(!managing.members.length)$('accessList').append(el('p','Nobody else has access yet.','hint'));
    if(managing.leftovers){
      const line=el('p',managing.leftovers+' hidden '+(managing.leftovers===1?'photo':'photos')+' from people who lost access. ','hint'),clear=el('button','Remove');
      clear.type='button';clear.onclick=guard(async()=>{
        if(!confirm('Permanently remove these hidden photos? You cannot view them first.'))return;
        await send('photo-purge',{id:managing.id});await reload();
      });
      line.append(clear);$('accessList').append(line);
    }
    const who=$('accessForm').elements.who;
    who.replaceChildren(new Option('Someone new…',''));
    managing.people.forEach((p,i)=>{if(!p.joined&&!(managing.named&&p.name===managing.ownerName))who.add(new Option(p.name+(p.email?' · '+p.email:''),i))});
    if(managing.others?.length){
      const group=el('optgroup','');group.label='From your other trips';
      managing.others.forEach((p,i)=>group.append(new Option(p.name+(p.email?' · '+p.email:''),'o'+i)));who.add(group);
    }
    // Asked once. After that everyone knows the owner by this name.
    $('ownerNameLabel').hidden=!!managing.named;if(managing.named)$('accessForm').elements.ownerName.value=managing.ownerName;
    pick();
  }
  const picked=()=>{const v=$('accessForm').elements.who.value;return v===''?null:v[0]==='o'?managing.others[+v.slice(1)]:managing.people[+v]};
  function pick(){
    const form=$('accessForm'),person=picked();
    $('accessNameLabel').hidden=!!person;form.elements.name.required=!person;
    $('relinkLabel').hidden=!person?.email;form.elements.relink.checked=false;
    $('accountLabel').hidden=user.role!=='admin'||!!person?.email||form.elements.account.options.length<2;
    if($('accountLabel').hidden)form.elements.account.value='';
    actionLabel();
  }
  function actionLabel(){
    const form=$('accessForm'),known=picked()?.email&&!form.elements.relink.checked;
    $('sendAccess').textContent=known||form.elements.account.value?'Give access':'Create invitation link';
  }
  async function invite(details){
    if($('logForm').dataset.dirty)throw Error('Save the open logbook entry first, then invite your crew.');
    const ownerName=$('accessForm').elements.ownerName.value.trim();
    if(!ownerName){$('accessForm').elements.ownerName.focus();throw Error('Enter your name, as your crew will see it.')}
    const {link}=await send('adventure-invite',{id:managing.id,ownerName,...details});
    changed=true;
    await reload();
    const out=$('accessLink');
    if(!link){out.replaceChildren(el('p',details.name+' can open this trip now.'));return}
    const field=el('input','');field.readOnly=true;field.value=link;field.setAttribute('aria-label','Invitation link for '+details.name);
    const copy=el('button','Copy link');copy.type='button';copy.className='primary';
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(link);Icon.on(copy,'check','Copied')}
      catch{field.select();copy.textContent='Copy the selected link'}
    };
    const actions=el('div','','actions');actions.append(copy);
    if(navigator.share){
      const share=el('button','Share');share.type='button';
      share.onclick=()=>navigator.share({title:'Deckfin · '+managing.name,text:'Join our trip “'+managing.name+'” on Deckfin.',url:link}).catch(()=>{});
      actions.append(share);
    }
    out.replaceChildren(el('strong','Link for '+details.name),field,actions,
      el('p',user.role==='admin'?'Works once, for 24 hours. They can create an account or use the one they have.':'Works once, for 24 hours. They need an existing Deckfin account.','hint'));
    $('accessDialog').scrollTo?.({top:0,behavior:'smooth'});copy.focus({preventScroll:true});
  }
  async function submit(e){
    e.preventDefault();
    const f=$('accessForm').elements,person=picked();
    const details={name:person?.name||f.name.value.trim(),access:f.access.value};
    if(person?.crewRef)details.crewRef=person.crewRef;
    if(person?.email&&f.relink.checked)details.relink=true;
    if(f.account.value)details.uid=+f.account.value;
    await guard(async()=>{
      if(!details.name)throw Error('Enter their name.');
      await invite(details);f.name.value='';f.account.value='';actionLabel();
    })();
  }
  async function manage(id){
    if(viewing||archive)return;
    managing=await api(query('adventure',{id}));changed=false;
    const form=$('accessForm'),accounts=form.elements.account;
    form.reset();$('accessLink').replaceChildren();$('accessMsg').textContent='';
    accounts.replaceChildren(new Option('No account yet · send a link',''));
    if(user.role==='admin')for(const u of (await api('admin')).users)if(u.active&&u.email!==user.email)accounts.add(new Option(u.email,u.id));
    drawAccess();$('accessDialog').showModal();
  }
  async function closed(){
    $('accessLink').replaceChildren();
    if(!changed)return;
    changed=false;
    await Passage.sync();
    if(current&&current.source!=='local'&&!$('logForm').dataset.dirty)Passage.loadLog();
    if(user.role==='admin')await admin();
    await loadOverview();
  }

  // Joining ---------------------------------------------------------------------
  async function join(token){
    const a=await send('adventure-join',{invite:token});
    location.assign(location.pathname+'?view='+viewKey(a));
  }
  function offer(token){
    $('joinBanner').hidden=false;
    $('joinText').textContent='You are invited to a trip. Join as '+user.email+'?';
    $('joinNow').onclick=()=>join(token).catch(msg);
    $('joinLater').onclick=()=>{$('joinBanner').hidden=true};
  }
  const DRAFT='deckfin.memory.draft';
  function keepDraft(){
    const text=$('memoryForm').elements.body.value;
    if(text&&!draft)try{sessionStorage.setItem(DRAFT,JSON.stringify([user.email,text]))}catch{}
  }
  function restoreDraft(){
    try{
      const [email,text]=JSON.parse(sessionStorage.getItem(DRAFT)||'[]');sessionStorage.removeItem(DRAFT);
      if(email===user.email&&!$('memoryForm').elements.body.value){$('memoryForm').elements.body.value=text;writing(true)}
    }catch{}
  }
  async function memories(){
    if(room&&!views.hidden&&(guestView()||$('tripFilter').value===room.id)){Shell.show('memories');return}
    wantedTrip=guestView()?null:views.hidden&&room?room.id:$('tripFilter').value||room?.id;
    await showOverview(true);
    if(!room||views.hidden)return;
    Shell.show('memories');
  }
  function mount(){
    $('memoriesTab').onclick=()=>memories().catch(msg);
    $('memoryForm').onsubmit=save;// A new text that was put aside is still there next time.
    $('cancelMemory').onclick=()=>{if(draft)compose(null);else writing(false);$('newMemory').focus({preventScroll:true})};$('newMemory').onclick=()=>{writing(true);$('memoryForm').elements.body.focus()};
    $('relive').onclick=()=>Cinema.open(room).catch(msg);
    $('roomAccess').onclick=()=>manage(room.id).catch(msg);
    $('accessForm').onsubmit=submit;$('accessForm').elements.who.onchange=pick;
    $('accessForm').elements.relink.onchange=$('accessForm').elements.account.onchange=actionLabel;
    $('closeAccess').onclick=()=>$('accessDialog').close();
    $('accessDialog').onclose=()=>closed().catch(msg);
  }
  return {mount,room:()=>room,own:async(name,data)=>{room=await send(name,{id:room.id,...data});draw()},forVoyage,busy:()=>busyRoom||!!draft||$('expenseDialog').open||$('prepareDialog').open||Debrief.busy()||Itinerary.busy()||Passport.busy(),act,nameOf,target:()=>target(room),keepDraft,snapshot,trips,track,show,only,refresh,manage,join,offer,viewKey};
})();
