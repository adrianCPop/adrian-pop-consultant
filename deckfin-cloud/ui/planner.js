'use strict';
const Planner=(()=>{
  let plans=[],enabled=false,editing=null,sailed=null,people=new Map(),saving=false;
  const fields=['name','start','end','from','to','boat','boatModel','registration','boatLength'];
  const form=()=>$('planForm');
  const field=k=>form().elements.namedItem(k);
  const selected=()=>[...$('planTracks').querySelectorAll('input:checked')].map(n=>n.value);
  const crew=()=>[...$('planCrew').children].map(line=>({
    name:line.querySelector('input').value.trim(),role:line.dataset.originalRole||line.querySelector('select').value,
    ...(line.dataset.ref?{crewRef:line.dataset.ref}:{})
  }));
  // Upcoming: the next trips first, at the top of Adventures, with how soon and how ready.
  function acts(id){
    if(!id)return plans.length>0;
    const plan=plans.find(p=>p.id===id);if(!plan)return null;const r=plan.row;
    return {gpx:()=>importInto({id,name:r.name,row:r,plan:{id,version:plan.version,finish:true}}),edit:()=>open(plan),copy:()=>open(null,r)};
  }
  const DAY=86400000,fmt=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const localToday=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())};
  function when(r,today=localToday()){
    const a=r.start?Date.parse(r.start+'T00:00Z'):null,b=r.end?Date.parse(r.end+'T00:00Z'):a;
    if(a===null&&b!==null)return today<=b?{text:'Until '+fmt.format(b),state:'later'}:{text:'Ended · add its track',state:'past'};
    if(a===null)return {text:'Dates open',state:'open'};
    const d=Math.round((a-today)/DAY);
    if(d>1)return {text:'In '+d+' days',state:d<=14?'soon':'later'};
    if(d===1)return {text:'Tomorrow',state:'soon'};
    if(today<=b)return {text:'Under way',state:'now'};
    return {text:'Ended · add its track',state:'past'};
  }
  // "191 days to go" on the picture of a trip.
  function badge(node,w){
    const n=/^In (\d+) days$/.exec(w.text);node.dataset.state=w.state;
    node.replaceChildren(...(n?[el('b',n[1]),' days to go']:[w.text]));return node;
  }
  function readyLine(items,box){
    const done=items.filter(x=>x.done).length,bar=el('span','','readyBar'),fill=el('i','');
    fill.style.width=Math.round(done/items.length*100)+'%';bar.append(fill);
    box.replaceChildren(bar,el('span',done+' of '+items.length+' ready'));return box;
  }
  const ready=new Map();
  async function readiness(plan,box,art){
    const key=plan.id+':'+plan.version;
    if(!ready.has(key))ready.set(key,api('adventure?'+new URLSearchParams({id:plan.id})).catch(()=>{ready.delete(key);return null}));
    const r=await ready.get(key),items=r?.prepare||[];
    if(!box.isConnected)return;
    if(!r){box.replaceChildren();return}
    Shell.cover(art,r);box.replaceChildren();
    if(!items.length){box.append(el('span','Nothing to prepare yet'));return}
    readyLine(items,box);
  }
  let drawn='';
  function render(force=false){
    // Shown over all voyages; choosing one adventure in the filter puts the focus on it.
    $('planSection').hidden=!enabled||!plans.length||!!$('tripFilter')?.value;
    const sig=JSON.stringify(plans)+localToday();
    if(sig===drawn&&!force)return;
    drawn=sig;
    $('planList').replaceChildren();
    for(const plan of plans){
      const r=plan.row,card=el('article','','planCard'),w=when(r);
      card.dataset.state=w.state;
      const dates=!r.start&&r.end?'Until '+fmt.format(Date.parse(r.end)):r.start&&r.end?(r.start===r.end?fmt.format(Date.parse(r.start)):fmt.formatRange(Date.parse(r.start),Date.parse(r.end))):r.start?fmt.format(Date.parse(r.start)):'';
      const names=r.crew.map(m=>m.name),meta=[r.boat,names.length>3?names.slice(0,2).join(', ')+' and '+(names.length-2)+' more':names.join(', ')].filter(Boolean).join(' · ');
      const top=button('',()=>Shell.trip(plan.id));top.className='planArt';top.tabIndex=-1;top.setAttribute('aria-hidden','true');top.append(Scene.of(r.name),badge(el('span','','planWhen'),w));
      const route=[r.from,r.to].filter(Boolean).join(' to ');
      const status=el('div','','planReady');status.append(el('span','…'));
      const main=el('div','','actions planMain');
      const prep=button('Prepare',()=>Shell.trip(plan.id,'prepare'));prep.className='preparePlan primary';
      const ask=button('Invite crew',()=>Together.manage(plan.id));ask.className='invitePlan';
      main.append(prep,ask);
      const more=el('details','','planMore'),list=el('div','','actions');more.append(el('summary','More'),list);
      const edit=button('Edit trip',()=>open(plan)),copy=button('Plan another',()=>open(null,r));
      edit.className='editPlan';copy.className='copyPlan';
      const add=button('+ GPX leg',()=>importInto({id:plan.id,name:r.name,row:r,plan:{id:plan.id,version:plan.version,finish:true}}));add.className='addLeg';
      list.append(add,edit,copy);
      if(w.state==='past'||w.state==='now')main.append(add);
      const name=button(r.name,()=>Shell.trip(plan.id));name.className='planOpen';const title=el('h3','');title.append(name);
      const lines=el('div','','planLines'),body=el('div','','planBody');
      for(const t of [[dates,route].filter(Boolean).join(' · '),meta])if(t)lines.append(el('p',t));
      body.append(title,lines,status,main,more);card.append(top,body);
      $('planList').append(card);
      readiness(plan,status,top);
    }
  }
  function accept(snapshot){
    if(!$('planDialog'))return;
    enabled=!archive&&!viewing&&Array.isArray(snapshot);
    // Soonest first; trips whose dates have passed wait at the end until their voyage is added.
    const rank=p=>{const s=when(p.row).state;return (s==='past'?'2':s==='open'?'1':'0')+(p.row.start||'')};
    plans=enabled?snapshot.slice().sort((a,b)=>rank(a).localeCompare(rank(b))):[];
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
  // A sailed trip takes its dates and ports from its legs, so the form leaves them out.
  function mode(){
    for(const k of ['start','end','from','to'])field(k).closest('label').hidden=!!sailed;
    const box=$('planAttach'),hint=box.querySelector('.hint');
    box.querySelector('summary').firstChild.textContent=sailed?.fresh?'Single sails of this trip ':sailed?'Legs of this trip ':'Add recorded legs ';
    if(hint)hint.textContent=sailed?.fresh?'Tick the single sails that belong to this trip. Each keeps its own track, notes and miles.':sailed?'Untick a leg to take it out of the trip: it keeps its own track and log. A single sail can join.':'Only GPS tracks that are not in a trip yet are listed. A GPX file can be added after saving the plan.';
    box.open=!!sailed;
  }
  function update(){
    const n=selected().length;
    $('planCount').textContent=n?' · '+n+' selected':'';
    if(sailed){
      $('savePlan').textContent='Save trip'+(n?' · '+n+(n===1?' leg':' legs'):'');
      $('planPrivacy').textContent='The name, boat and crew are the same for every leg of this trip. Each leg keeps its own dates, miles and notes.';
      field('boat').required=true;return;
    }
    $('savePlan').textContent=n?'Create trip · '+n+(n===1?' leg':' legs'):editing?'Save changes':'Save plan';
    $('planPrivacy').textContent=n?'This becomes a recorded trip visible to account viewers. Existing notes and mileage stay intact. New entries use estimated GPS distance and remain unconfirmed until reviewed.':'Private until you attach recordings. Only the name is required.';
    field('boat').required=n>0;
  }
  const legsOf=id=>trips.filter(t=>Passage.groupOf(t)?.id===id).sort((a,b)=>a.latest-b.latest);
  // A plan, a copy of one, or a sailed trip: the same form, so a trip is edited the same way before and after.
  function open(plan=null,copy=null,group=null){
    if(!enabled||saving)return;
    const mine=group?legsOf(group.id):[];
    if(group&&!mine.length&&!group.fresh)return;
    editing=plan;sailed=group;form().reset();$('planError').textContent='';
    $('planTitle').textContent=group&&!mine.length?'New trip from single sails':plan||group?'Edit trip':'New trip';
    // The name as the logbook has it now: the button that opened this may be older than the last save.
    if(group)sailed=group={id:group.id,name:mine.length&&Passage.groupOf(mine[0])?.name||group.name,fresh:!mine.length};
    const loose=trips.filter(t=>['GPX','Device'].includes(label(t).kind)&&!Passage.groupOf(t));
    // A new trip from single sails takes the boat and crew of the first sail that is ticked, never of one that is not.
    const first=mine[0]||(loose.length===1&&Passage.logOf(loose[0])?loose[0]:null),row=group?{...(first&&Passage.logOf(first)),name:group.name}:plan?.row||{};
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
    for(const t of [...mine,...loose]){
      const line=el('label',''),check=el('input','');
      check.type='checkbox';check.value=Passage.tripKey(t);check.checked=mine.includes(t)||!!group?.fresh&&loose.length===1;check.onchange=()=>{if(sailed?.fresh&&check.checked&&!field('boat').value.trim()&&!crew().length){const log=Passage.logOf(t);if(log)fillBoat(log)}update()};
      line.append(check,el('span',date(t.latest)+' · '+label(t).title));tracks.append(line);
    }
    mode();update();
    $('planDialog').showModal();field('name').focus();
  }
  // Every leg of a sailed trip gets its name, boat and crew. A leg that leaves keeps its own log.
  async function saveSailed(r,keys){
    const group={id:sailed.id,name:r.name},mine=legsOf(group.id);
    if(!keys.length)throw Error(sailed.fresh?'Tick at least one single sail.':'Keep at least one recorded leg in the trip.');
    if(!r.boat)throw Error('Enter the boat name.');
    const legs=keys.map(key=>trips.find(t=>Passage.tripKey(t)===key));
    if(!mine.length!==!!sailed.fresh||legs.some(t=>!t||Passage.groupOf(t)&&Passage.groupOf(t).id!==group.id))throw Error('The legs of this trip changed. Close this form and open it again.');
    const left=mine.filter(t=>!legs.includes(t)),joining=legs.filter(t=>!Passage.groupOf(t)&&Passage.logOf(t)).length;
    const count=(n,one,many)=>n+' '+(n===1?one:many);
    if((left.length||joining)&&!confirm([joining?count(joining,'single sail gets','single sails get')+' the boat and crew of this trip. Notes and miles stay as they are.':'',left.length?count(left.length,'leg leaves','legs leave')+' the trip and '+(left.length===1?'keeps its':'keep their')+' own log.':''].filter(Boolean).join(' ')+' Save?'))return;
    // The form has no box for under 24 m: each leg keeps its own while the boat is the same one. A new boat says it by its length.
    const known=t=>!(r.boatLength>0)&&Passage.logOf(t)?.boat===r.boat;
    if(!(r.boatLength>0)&&legs.some(t=>Passage.logOf(t)?.small&&Passage.logOf(t).boat!==r.boat))throw Error('Enter the length of this boat. These legs count as under 24 m, and that is read from the length of a new boat.');
    if([...legs,...left].some(t=>same(t,current))&&$('logForm').dataset.dirty)throw Error('Save the details of the leg you have open first.');
    saving=true;form().inert=true;$('savePlan').disabled=true;
    const rows=[];
    for(const t of legs){
      let log=Passage.logOf(t);const fresh=!log;
      if(!log){
        const samples=await fetchTrack(t);
        if(!samples.length||samples.length<t.count)throw Error('The track of '+label(t).title+' is incomplete. Open that leg and save its details first.');
        log=DeckLog.clean({date:date(samples[0].ts),days:0,miles:Number(analyse(samples).distance.toFixed(2)),planned:0});
      }
      const next={...Passage.applyBoat(log,r),sailingTrip:group};if(known(t))next.small=log.small;
      if(fresh||JSON.stringify(next)!==JSON.stringify(log))rows.push([Passage.tripKey(t),next]);
    }
    for(const t of left)rows.push([Passage.tripKey(t),{...Passage.logOf(t),sailingTrip:null}]);
    if(rows.length){
      await Passage.store(rows);
      if([...legs,...left].some(t=>same(t,current)))Passage.loadLog();
      else if(current&&current.source!=='local')Passage.showProgress();
    }
    $('planDialog').close();saving=false;form().inert=false;$('savePlan').disabled=false; // Saved. Drawing the page again must not hold the next press of Edit.
    await Shell.trip(group.id);
    msg('Trip saved.');
  }
  async function submit(e){
    e.preventDefault();if(!enabled||saving)return;
    const r=Object.fromEntries(fields.map(k=>[k,field(k).value.trim()]));
    r.boatLength=Number(r.boatLength);r.crew=crew();
    const keys=selected(),id=editing?.id||crypto.randomUUID(),version=editing?.version||0;
    $('planError').textContent='';
    try{
      if(!r.name||r.crew.some(m=>!m.name))throw Error('Enter a trip name and a name for each crew member.');
      if(sailed){await saveSailed(r,keys);return}
      if(r.start&&r.end&&r.start>r.end)throw Error('End date must be on or after departure.');
      if(keys.length&&!r.boat)throw Error('Enter the boat name before adding legs.');
      const legs=keys.map(key=>trips.find(t=>Passage.tripKey(t)===key));
      if(legs.some(t=>!t||Passage.groupOf(t)))throw Error('The tracks changed. Close this form and open it again.');
      if(legs.some(t=>Passage.logOf(t))&&!confirm('Apply this boat and crew to the selected log entries? Their notes and mileage will be preserved.'))return;
      if(legs.some(t=>same(t,current))&&$('logForm').dataset.dirty)throw Error('Save the details of the leg you have open first.');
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
      await Shell.trip(id);
      msg(rows.length?'Trip saved with '+rows.length+' recorded '+(rows.length===1?'leg.':'legs.'):editing?'Trip saved.':'Trip saved. Only you see it until you invite someone.');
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
  return {mount,open,acts,badge,ready:readyLine,list:()=>enabled?plans:[],invites,accept,available:()=>enabled,render:()=>{if($('planDialog')&&enabled)render()},forget:()=>{ready.clear();if($('planDialog')&&enabled)render(true)},when};
})();
if(typeof module!=='undefined')module.exports=Planner;
