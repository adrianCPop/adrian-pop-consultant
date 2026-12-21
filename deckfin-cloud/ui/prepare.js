'use strict';
// Getting ready together: shared lists for one adventure, also while it is only planned.
const Prepare=(()=>{
  const LISTS=[['tasks','Tasks'],['provisions','Provisions'],['equipment','Personal kit'],['inspection','Boat check'],['safety','Safety briefing']];
  // Common starting points. They are reminders to adapt to the boat, not a certified checklist.
  const STANDARD={
    inspection:['Engine oil, coolant and belts','Fuel, water and gas levels','Bilge dry, bilge pumps work','Seacocks open and close freely','Standing rigging, split pins and turnbuckles','Running rigging, winches and clutches','Sails and reefing lines','Navigation lights','VHF radio check','Batteries and charging','Anchor, chain and windlass','Steering and emergency tiller','Dinghy and outboard'],
    safety:['Life jackets fitted and checked','Jackstays, harnesses and tethers','Man overboard: procedure and equipment','Fire extinguishers and fire blanket','Gas system and shut-off','Flares and grab bag','Life raft: where it is and how to launch it','EPIRB or PLB','First-aid kit','VHF and DSC distress call','Seacocks and bilge pumps','Starting and stopping the engine','Seasickness, sun and hydration','Who to call ashore in an emergency'],
    equipment:['Life jacket, if you bring your own','Foul-weather gear','Non-slip deck shoes','Head torch','Sunglasses, hat and sun cream','Warm layers for night watches','Personal medication','Seasickness tablets','Phone, charger and power bank','Passport and documents'],
  };
  const VIEWS=[['days','Availability'],['watches','Watches'],['contacts','Emergency']];
  // The watch rota: from the start, one watch after another, teams taking turns. Boat time, no time zones.
  const stamp=ms=>new Date(ms).toISOString().slice(0,16);
  function rota(w){
    if(!w)return [];
    const t0=Date.parse(w.start+':00Z'),step=w.hours*3600000,n=Math.round(w.days*24/w.hours);
    return Array.from({length:n},(_,i)=>({start:stamp(t0+i*step),end:stamp(t0+(i+1)*step),team:i%w.teams.length,names:w.teams[i%w.teams.length]}));
  }
  // Days to ask about: the plan's dates, or the voyage's, at most nine weeks.
  function span(r){
    const p=r.planned,a=p?.start||r.legs?.[0]?.date,b=p?.end||r.legs?.at(-1)?.date||a;
    if(!a)return [];
    const out=[];for(let t=Date.parse(a+'T00:00Z');t<=Date.parse(b+'T00:00Z')&&out.length<62;t+=86400000)out.push(stamp(t).slice(0,10));
    return out;
  }
  // Everything there is to prepare, in plain words, with how far it is.
  const GROUPS=[['Do and pack',['tasks','provisions','equipment']],['Boat and safety',['inspection','safety','contacts']],['Crew plan',['days','watches']]];
  const ROWS={tasks:['Tasks','Who books, buys or checks what'],provisions:['Provisions','The shared shopping list'],equipment:['Personal kit','What everyone brings'],inspection:['Boat check','Go through it before leaving the dock'],safety:['Safety briefing','Tell the crew before the first leg'],
    contacts:['Emergency contacts','Who to call ashore, seen only by the owner'],days:['Who can sail when','Everyone marks their own days'],watches:['Watches','Who is on deck, hour by hour']};
  function progress(r,k){
    const mine=(r.prepare||[]).filter(x=>x.list===k),done=mine.filter(x=>x.done).length;
    if(k==='days'){const all=r.availability.filter(p=>p.sailing),n=all.filter(p=>Object.keys(p.days).length).length;return [n+' of '+all.length+' answered',n===all.length]}
    if(k==='watches')return r.watch?['Set',true]:['Not set',false];
    if(k==='contacts'){
      if(r.access==='guest')return ['',false];
      if(r.access!=='owner')return r.emergency.some(x=>x.mine)?['Yours is in',true]:['Add yours',false];
      const missing=r.emergencyMissing||[];
      return missing.length?[missing.length+' missing',false]:[r.emergency.length?'All in':'Add yours',!!r.emergency.length];
    }
    return mine.length?[done+' of '+mine.length+' done',done===mine.length]:['Empty',false];
  }
  function hub(r,box){
    const at=box.contains(document.activeElement)?document.activeElement.dataset.list:null;
    box.replaceChildren(...GROUPS.map(([title,keys])=>{
      const part=el('section','','hubGroup');part.append(el('h3',title));
      for(const k of keys){
        const [text,ok]=progress(r,k),row=button('',()=>open(r,k)),name=el('span','');row.className='hubRow';row.dataset.list=k;
        name.append(el('strong',ROWS[k][0]),el('small',ROWS[k][1]));row.append(name,el('span',text,ok?'hubState ok':'hubState'),el('i','›'));part.append(row);
      }
      return part;
    }));
    if(at)box.querySelector('[data-list="'+at+'"]')?.focus({preventScroll:true});
  }
  const SIGN={yes:'check',maybe:'',no:'close'},sign=(n,s)=>SIGN[s]?Icon.on(n,SIGN[s]):Object.assign(n,{textContent:s==='maybe'?'?':n.tagName==='BUTTON'?'·':''}),NEXT={'':'yes',yes:'maybe',maybe:'no',no:''};
  let room=null,list='tasks';
  const send=(name,data)=>api(name,{account:user.email,...(room.access==='owner'?{}:{host:room.owner}),id:room.id,...data});
  const can=()=>room&&room.access!=='guest';
  const mayRemove=x=>room.access==='owner'||x.mine;
  function draw(){
    if(!room)return;
    $('prepareTitle').textContent=ROWS[list][0];$('prepareWhen').textContent=room.name;
    const items=room.prepare||[];
    const box=$('prepareItems');box.replaceChildren();
    const extra=VIEWS.some(([k])=>k===list);
    $('prepareForm').hidden=$('prepareStandard').hidden=$('prepareNote').hidden=extra;
    if(extra){({days,watches,contacts})[list](box);return}
    const shown=items.filter(x=>x.list===list);
    if(!shown.length)box.append(el('p',can()?'Nothing here yet. Add the first line below'+(STANDARD[list]?' or start from the standard list.':'.'):'Nothing here yet.','hint'));
    for(const x of shown){
      const line=el('div','','prepareLine'+(x.done?' done':'')),tick=document.createElement('input');
      tick.type='checkbox';tick.checked=x.done;tick.disabled=!can();tick.setAttribute('aria-label',(x.done?'Done: ':'To do: ')+x.text);
      tick.onchange=()=>change(x,{done:tick.checked}).catch(e=>{tick.checked=x.done;msg(e)});
      const text=el('div','');text.append(el('span',x.text));
      const info=el('small','');
      for(const [icon,who] of [['person',x.who],['check',x.done&&x.doneBy]])if(who)info.append(Icon.on(el('span','','by'),icon,who));
      if(info.children.length)text.append(info);
      line.append(tick,text);
      if(can()){
        const who=document.createElement('select');who.className='prepareWhoLine';who.setAttribute('aria-label','Who takes care of '+x.text);
        const names=[...new Set([...room.crew,x.who].filter(Boolean))];
        who.replaceChildren(new Option('Everyone',''),...names.map(n=>new Option(n,n)));who.value=x.who;
        who.onchange=()=>change(x,{who:who.value}).catch(e=>{who.value=x.who;msg(e)});line.append(who);
        if(mayRemove(x)){const del=Icon.on(button('',()=>remove(x)),'close');del.classList.add('linkish');del.setAttribute('aria-label','Remove '+x.text);line.append(del)}
      }
      box.append(line);
    }
    $('prepareForm').hidden=!can();
    $('prepareStandard').hidden=!can()||!STANDARD[list]||shown.length>0;
    $('prepareWho').replaceChildren(...['Everyone',...room.crew].map(n=>new Option(n,n==='Everyone'?'':n)));
  }
  // Availability ---------------------------------------------------------------
  const fmt=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
  function days(box){
    const all=span(room);
    if(!all.length){box.append(el('p',room.access==='owner'?'Give the plan its dates first, then everyone can mark the days they can sail.':'The dates are not set yet.','hint'));return}
    const table=el('table','','prepareGrid'),head=table.createTHead().insertRow();
    head.append(el('th',''));for(const d of all){const th=el('th',fmt.format(Date.parse(d+'T00:00Z')));th.scope='col';head.append(th)}
    const body=table.createTBody();
    for(const p of room.availability.filter(p=>p.sailing)){
      const row=body.insertRow(),th=el('th',p.name+(p.mine?' (you)':''));th.scope='row';row.append(th);
      for(const d of all){
        const state=p.days[d]||'',cell=row.insertCell();cell.className='day '+state;
        if(p.mine&&can()){
          const b=sign(el('button',''),state);b.type='button';b.setAttribute('aria-label',d+': '+(state||'not marked')+'. Change');
          b.onclick=()=>mark(d,NEXT[state]).catch(msg);cell.append(b);
        }else{sign(cell,state);cell.setAttribute('aria-label',state||'not marked')}
      }
    }
    const sum=body.insertRow(),th=el('th','Can sail');th.scope='row';sum.append(th);
    for(const d of all)sum.insertCell().textContent=String(room.availability.filter(p=>p.sailing&&p.days[d]==='yes').length);
    const wrap=el('div','','prepareScroll');wrap.append(table);
    const key=el('p',can()?'Tap your days: ':'','hint');if(can())key.append(Icon.of('check'),' yes, ? maybe, ',Icon.of('close'),' no.');
    box.append(wrap,key);
  }
  async function mark(d,state){room=await send('prepare-days',{days:{[d]:state||null}});draw()}

  // Watches --------------------------------------------------------------------
  function watches(box){
    const w=room.watch,slots=rota(w);
    if(room.access==='owner')box.append(watchForm(w));
    if(!w){box.append(el('p',room.access==='owner'?'Set when the first watch starts, how long a watch lasts and who is in each team.':'The skipper has not set the watches yet.','hint'));return}
    const byDay=new Map();for(const s of slots){const d=s.start.slice(0,10);if(!byDay.has(d))byDay.set(d,[]);byDay.get(d).push(s)}
    for(const [d,list_] of byDay){
      const day=el('div','','watchDay');day.append(el('h4',fmt.format(Date.parse(d+'T00:00Z'))));
      for(const s of list_){const line=el('div','','watchLine team'+s.team);line.append(el('span',s.start.slice(11)+'–'+s.end.slice(11)),el('b','Team '+(s.team+1)),el('span',s.names.join(', ')));day.append(line)}
      box.append(day);
    }
    box.append(el('p','Boat time. Every watch lasts '+w.hours+' hours.','hint'));
  }
  function watchForm(w){
    const f=el('form','','watchForm'),names=room.crew.length?room.crew:[room.ownerName];
    const start=document.createElement('input');start.type='datetime-local';start.step='3600';start.required=true;start.setAttribute('aria-label','First watch starts');
    start.value=w?.start||((room.planned?.start||new Date().toISOString().slice(0,10))+'T20:00');
    const hours=document.createElement('select');hours.setAttribute('aria-label','Watch length');for(const h of [2,3,4,6])hours.add(new Option(h+' h watches',h));hours.value=String(w?.hours||3);
    const count=document.createElement('input');count.type='number';count.min='1';count.max='30';count.setAttribute('aria-label','Days');
    count.value=String(w?.days||Math.max(1,Math.min(30,span(room).length||3)));
    const teams=(w?.teams||[names.filter((_,i)=>i%2===0),names.filter((_,i)=>i%2===1)]).map(t=>t.join(', '));
    while(teams.length<2)teams.push('');
    const rows=el('div','','watchTeams');
    const team=(v,i)=>{const x=document.createElement('input');x.value=v;x.placeholder='Names, separated by commas';x.setAttribute('aria-label','Team '+(i+1));return x};
    teams.forEach((v,i)=>rows.append(team(v,i)));
    const more=button('+ Team',()=>{if(rows.children.length<4)rows.append(team('',rows.children.length))});more.type='button';
    const save=el('button','Save watches','primary');
    const lab=(t,n)=>{const l=el('label',t);l.append(n);return l};
    f.append(lab('First watch',start),lab('Each watch',hours),lab('Days',count),rows,more,save);
    if(w){const clear=button('Clear',()=>saveWatch(null));clear.type='button';f.append(clear)}
    f.onsubmit=e=>{e.preventDefault();
      const groups=[...rows.children].map(x=>x.value.split(',').map(s=>s.trim()).filter(Boolean)).filter(g=>g.length);
      if(groups.length<2)return msg('Put people in at least two teams.');
      saveWatch({start:start.value.slice(0,13)+':00',hours:+hours.value,days:+count.value,teams:groups}).catch(msg)};
    return f;
  }
  async function saveWatch(watch){room=await send('watch-save',{watch,version:room.watchVersion||0}).catch(async e=>{await reload();throw e});draw()}

  // Emergency ------------------------------------------------------------------
  function contacts(box){
    if(room.access==='guest'){
      box.append(el('p','Emergency details are kept by the people sailing.','hint'));
      if(room.emergency.some(x=>x.mine))box.append(button('Remove my details',async()=>{room=await send('emergency-save',{contact:null});draw()}));
      return;
    }
    const mine=room.emergency.find(x=>x.mine),f=el('form','','contactForm');
    const field=(name,label,value,type='text',max=100)=>{const l=el('label',label),i=document.createElement(name==='medical'?'textarea':'input');if(name!=='medical')i.type=type;i.name=name;i.value=value||'';i.maxLength=max;l.append(i);return l};
    f.append(el('h4','Your contact ashore'),field('contact','Name',mine?.contact),field('relation','Relation',mine?.relation,'text',60),field('phone','Phone',mine?.phone,'tel',40),field('medical','Anything the skipper should know (allergies, medication)',mine?.medical,'text',500));
    f.elements.contact.required=f.elements.phone.required=true;
    const save=el('button','Save','primary');f.append(save);
    if(mine){const del=button('Remove mine',async()=>{room=await send('emergency-save',{contact:null});draw()});del.type='button';f.append(del)}
    f.onsubmit=e=>{e.preventDefault();const v=k=>f.elements[k].value.trim();
      send('emergency-save',{contact:{contact:v('contact'),relation:v('relation'),phone:v('phone'),medical:v('medical')}}).then(r=>{room=r;draw();msg('Saved')}).catch(msg)};
    box.append(f,el('p',room.access==='owner'?'Only you see everyone’s details. Each person sees only their own.':'Only you and '+room.ownerName+' see this.','hint'));
    if(room.access==='owner'){
      const others=room.emergency.filter(x=>!x.mine);
      const t=el('div','','contactList');
      for(const x of others){const c=el('div','','contactCard');c.append(el('strong',x.name),el('span',x.contact+(x.relation?' · '+x.relation:'')),el('a',x.phone));c.lastChild.href='tel:'+x.phone.replace(/[^+0-9]/g,'');if(x.medical)c.append(el('small',x.medical));t.append(c)}
      const missing=room.emergencyMissing||[];
      box.append(el('h4','Crew'),others.length?t:el('p','Nobody has added theirs yet.','hint'));
      if(missing.length)box.append(el('p','Still missing: '+missing.join(', '),'hint'));
    }
  }

  async function change(x,patch){
    if(!room)return;
    room=await send('prepare-save',{item:{id:x.id,version:x.version,text:x.text,who:x.who,done:x.done,...patch}}).catch(async e=>{await reload();throw e});
    draw();
  }
  async function remove(x){
    if(!confirm('Remove “'+x.text+'”?'))return;
    room=await send('prepare-delete',{item:x.id}).catch(async e=>{await reload();throw e});draw();
  }
  async function add(e){
    e.preventDefault();
    const text=$('prepareText').value.trim();if(!text)return;
    room=await send('prepare-add',{list,items:[{text,who:$('prepareWho').value}]});
    $('prepareText').value='';draw();$('prepareText').focus();
  }
  async function standard(){
    room=await send('prepare-add',{list,items:STANDARD[list].map(text=>({text,who:''}))});draw();
  }
  async function reload(){
    if(!room)return;
    room=await api('adventure?'+new URLSearchParams({...(room.access==='owner'?{}:{owner:room.owner}),id:room.id}));draw();
  }
  async function open(a,at='tasks'){
    room=await api('adventure?'+new URLSearchParams({...(a.owner&&a.access&&a.access!=='owner'?{owner:a.owner}:{}),id:a.id}));
    list=at;draw();
    if(!$('prepareDialog').open)$('prepareDialog').showModal();
  }
  function mount(){
    $('prepareForm').onsubmit=e=>add(e).catch(msg);
    $('prepareStandard').onclick=()=>standard().catch(msg);
    $('closePrepare').onclick=()=>$('prepareDialog').close();
    // Ticks change how ready a plan is, so Upcoming asks again.
    $('prepareDialog').addEventListener('close',()=>{room=null;Planner.forget();Together.refresh(true).catch(msg)});
  }
  return {mount,open,hub,progress,lists:LISTS,standard:STANDARD,current:()=>room,rota,span};
})();
if(typeof module!=='undefined')module.exports=Prepare;
