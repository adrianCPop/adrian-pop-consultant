'use strict';
const Planner=(()=>{
  let plans=[],enabled=false,editing=null,people=new Map(),saving=false;
  const fields=['name','start','end','from','to','boat','boatModel','registration','boatLength'];
  const form=()=>$('planForm');
  const field=k=>form().elements.namedItem(k);
  const selected=()=>[...$('planTracks').querySelectorAll('input:checked')].map(n=>n.value);
  const crew=()=>[...$('planCrew').children].map(line=>({
    name:line.querySelector('input').value.trim(),role:line.dataset.originalRole||line.querySelector('select').value,
    ...(line.dataset.ref?{crewRef:line.dataset.ref}:{})
  }));
  function render(){
    $('planSection').hidden=!enabled||!plans.length;
    $('planList').replaceChildren();
    for(const plan of plans){
      const r=plan.row,card=el('article','','planCard');
      const dates=r.start&&r.end?r.start+' – '+r.end:r.start||r.end&&'Until '+r.end||'Dates open';
      const meta=[r.boat,[r.from,r.to].filter(Boolean).join(' → '),r.crew.length?r.crew.length+' crew':''].filter(Boolean).join(' · ');
      const actions=el('div','','actions'),edit=button('Edit / attach voyages',()=>open(plan)),copy=button('Plan another',()=>open(null,r));
      edit.className='editPlan';copy.className='copyPlan';
      const add=button('+ GPX leg',()=>importInto({id:plan.id,name:r.name,row:r,plan:{id:plan.id,version:plan.version,finish:true}}));add.className='addLeg';
      const prep=button('Prepare',()=>Prepare.open({id:plan.id}));prep.className='preparePlan';
      const ask=button('Invite crew',()=>Together.manage(plan.id));ask.className='invitePlan';
      actions.append(prep,ask,add,edit,copy);card.append(el('small',dates),el('h3',r.name),el('p',meta,'hint'),actions);
      $('planList').append(card);
    }
  }
  function accept(snapshot){
    if(!$('planDialog'))return;
    enabled=!archive&&!viewing&&Array.isArray(snapshot);
    plans=enabled?snapshot.slice().sort((a,b)=>(a.row.start||'9999').localeCompare(b.row.start||'9999')):[];
    $('newAdventure').hidden=!enabled;
    render();
  }
  function invites(data=people){
    people=data;
    if(!$('planDialog')||!enabled)return;
    const select=$('planInvited'),used=new Set(crew().map(m=>m.crewRef));
    select.replaceChildren(new Option('Add someone already invited…',''));
    for(const p of people.values()){
      if(used.has(p.crewRef)||!['pending','accepted'].includes(p.status))continue;
      const title=p.name||p.account?.email||'Unnamed · expires '+new Date(p.expires*1000).toLocaleString();
      select.add(new Option(title+' · '+p.status,p.crewRef));
    }
    select.hidden=user?.role!=='admin'||select.options.length<2;
    $('planAdd').disabled=select.disabled=$('planCrew').children.length>=30;
    for(const line of $('planCrew').children){
      const btn=line.querySelector('.crewInvite'),state=people.get(line.dataset.ref)?.status;
      if(!btn)continue;
      btn.textContent=state?state[0].toUpperCase()+state.slice(1):line.dataset.ref?'Linked':'Invite';
      btn.disabled=!!line.dataset.ref&&!['expired','revoked'].includes(state);
    }
  }
  function addPerson(m={}){
    const target=$('planCrew');
    if(target.children.length>=30)return;
    const line=el('div','','crewRow'),name=el('input',''),role=el('select','');
    name.required=true;name.maxLength=100;name.value=m.name||'';name.placeholder='Name';name.setAttribute('aria-label','Crew name');
    role.setAttribute('aria-label','Crew role');role.add(new Option('Crew','Crew'));role.add(new Option('Skipper / Instructor','Skipper'));
    role.value=m.role==='Skipper'?'Skipper':'Crew';
    if(m.role&&!['Crew','Skipper'].includes(m.role))line.dataset.originalRole=m.role;
    role.onchange=()=>{delete line.dataset.originalRole};
    line.append(name,role);
    if(m.crewRef)line.dataset.ref=m.crewRef;
    if(user.role==='admin'){
      const invite=button('Invite',()=>{
        if(!name.value.trim()){name.focus();return}
        inviteCrew(name.value,ref=>{line.dataset.ref=ref;invites()},true);
      });
      invite.type='button';invite.className='crewInvite';line.append(invite);
    }
    const remove=button('Remove',()=>{line.remove();invites()});remove.type='button';
    line.append(remove);target.append(line);invites();
    return name;
  }
  function fillBoat(r){
    for(const k of ['boat','boatModel','boatLength','registration'])field(k).value=r[k]||'';
    $('planCrew').replaceChildren();
    for(const m of r.crew||[])addPerson(m);
    invites();
  }
  function update(){
    const n=selected().length;
    $('planCount').textContent=n?' · '+n+' selected':'';
    $('savePlan').textContent=n?'Create adventure · '+n+(n===1?' leg':' legs'):editing?'Save changes':'Save plan';
    $('planPrivacy').textContent=n?'This becomes a recorded adventure visible to account viewers. Existing notes and mileage stay intact. New entries use estimated GPS distance and remain unconfirmed until reviewed.':'Private until you attach recordings. Only the name is required.';
    field('boat').required=n>0;
  }
  function open(plan=null,copy=null){
    if(!enabled||saving)return;
    editing=plan;form().reset();$('planError').textContent='';
    $('planTitle').textContent=plan?'Edit adventure':'New adventure';
    const row=plan?.row||{};
    for(const k of fields)field(k).value=row[k]||'';
    fillBoat(copy||row);
    const reuse=$('planTemplate'),templates=new Map();
    for(const r of [...plans.map(p=>p.row),...trips.map(Passage.logOf).filter(Boolean)]){
      if(r.boat||r.crew.length)templates.set(JSON.stringify(Passage.boatFields(r)),r);
    }
    const options=[...templates.values()];
    reuse.replaceChildren(new Option('Reuse boat & crew…',''),...options.map((r,i)=>new Option([r.boat,r.name||r.sailingTrip?.name||r.date].filter(Boolean).join(' · '),String(i))));
    reuse.hidden=!options.length;
    reuse.onchange=()=>{
      if(reuse.value==='')return;
      const src=options[+reuse.value];reuse.selectedIndex=0;
      if((field('boat').value||crew().length)&&!confirm('Replace the boat and crew in this draft?'))return;
      fillBoat(src);
    };
    const tracks=$('planTracks');tracks.replaceChildren();
    for(const t of trips){
      if(!['GPX','Device'].includes(label(t).kind)||Passage.groupOf(t))continue;
      const line=el('label',''),check=el('input','');
      check.type='checkbox';check.value=Passage.tripKey(t);check.onchange=update;
      line.append(check,el('span',date(t.latest)+' · '+label(t).title));tracks.append(line);
    }
    $('planAttach').open=false;update();
    $('planDialog').showModal();field('name').focus();
  }
  async function submit(e){
    e.preventDefault();if(!enabled||saving)return;
    const r=Object.fromEntries(fields.map(k=>[k,field(k).value.trim()]));
    r.boatLength=Number(r.boatLength);r.crew=crew();
    const keys=selected(),id=editing?.id||crypto.randomUUID(),version=editing?.version||0;
    $('planError').textContent='';
    try{
      if(!r.name||r.crew.some(m=>!m.name))throw Error('Enter an adventure name and a name for each crew member.');
      if(r.start&&r.end&&r.start>r.end)throw Error('End date must be on or after departure.');
      if(keys.length&&!r.boat)throw Error('Enter the boat name before attaching voyages.');
      const legs=keys.map(key=>trips.find(t=>Passage.tripKey(t)===key));
      if(legs.some(t=>!t||Passage.groupOf(t)))throw Error('Voyages changed. Reopen this plan.');
      if(legs.some(t=>Passage.logOf(t))&&!confirm('Apply this boat and crew to the selected log entries? Their notes and mileage will be preserved.'))return;
      if(legs.some(t=>same(t,current))&&$('logForm').dataset.dirty)throw Error('Save the open log entry first, then attach this voyage.');
      saving=true;form().inert=true;$('savePlan').disabled=true;
      const rows=[];
      for(const t of legs){
        let log=Passage.logOf(t);
        if(!log){
          const samples=await fetchTrack(t);
          if(!samples.length||samples.length<t.count)throw Error('Review the incomplete recording and save its log entry first.');
          log=DeckLog.clean({date:date(samples[0].ts),days:0,miles:Number(analyse(samples).distance.toFixed(2)),planned:0});
        }
        rows.push([Passage.tripKey(t),{...Passage.applyBoat(log,r),sailingTrip:{id,name:r.name}}]);
      }
      if(rows.length){
        rows.sort((a,b)=>a[1].date.localeCompare(b[1].date));
        rows[0][1].from ||= r.from;rows.at(-1)[1].to ||= r.to;
        await Passage.store(rows,editing?{id,version,finish:true}:undefined);
        if(legs.some(t=>same(t,current)))Passage.loadLog();
        else if(current&&current.source!=='local')Passage.showProgress();
      }else await Passage.store([],{id,version,row:r});
      $('planDialog').close();
      if($('tripFilter'))$('tripFilter').value='';
      showOverview(true);
      msg(rows.length?'Adventure saved with '+rows.length+' recorded '+(rows.length===1?'leg.':'legs.'):'Adventure plan saved privately.');
    }catch(err){$('planError').textContent=err.message}
    finally{saving=false;form().inert=false;$('savePlan').disabled=false}
  }
  function mount(){
    $('newAdventure').onclick=()=>open();$('cancelPlan').onclick=()=>$('planDialog').close();
    $('planDialog').oncancel=e=>{if(saving)e.preventDefault()};
    $('planAdd').onclick=()=>addPerson()?.focus();
    $('planInvited').onchange=()=>{
      const p=people.get($('planInvited').value);
      if(p)addPerson({name:p.name,crewRef:p.crewRef})?.focus();
    };
    form().onsubmit=submit;
  }
  return {mount,open,invites,accept,available:()=>enabled};
})();
