'use strict';
// A sailing school: its people, and the trips its staff gave to it.
// A school is a link between accounts. Nothing here reads a personal logbook, and the server decides what each role sees.
// Three files: this one holds the school, its people and its season; schoolplaces.js holds the boats, places and payments of a trip;
// schoolrecord.js holds confirmed miles and skills. The other two take what they share from School.kit.
const School=(()=>{
  let data=null,at=null,tab='today',room=null,turn=0,reading=null,inTrip=null,opener=null;
  const NAMES={admin:'Admin',instructor:'Instructor',student:'Student'},ROLES=Object.keys(NAMES);
  const day=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}),short=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}),month=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
  // The page before this release has no school in it: then every door here stays shut.
  const ready=()=>!!$('schoolPage')&&!!$('schoolTab')&&!!$('schoolDialog');
  const school=()=>data?.schools.find(s=>s.id===at)||data?.schools[0]||null;
  // What the page offers to whom, in one place. It only spares a press that would be refused: the server decides every time (service/school_access.py).
  const teaches=p=>p.roles.some(r=>r!=='student'),staff=s=>teaches(s),adminOf=s=>s.roles.includes('admin'),studentOf=s=>s.roles.includes('student');
  const leadersOf=s=>s.people.filter(teaches);
  const runs=(s,t)=>t.offer?t.offer.manage:(adminOf(s)||t.mine&&staff(s))&&t.owner!==undefined;
  const roles=list=>list.map(r=>NAMES[r]).join(', ');
  const now=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const last=t=>t.end||t.start;
  const sum=(n,o)=>n+' '+o.currency,count=(n,one,more)=>n+' '+(n===1?one:more);
  const boatName=b=>b.name||(b.model?b.model+', name to confirm':'Boat to be named');
  const tripKey=t=>t.id+'/'+(t.by||'');
  const keyed=(b,key)=>{b.dataset.key=key;return b};
  const visible=()=>ready()&&!$('schoolPage').hidden;
  function hide(){if(ready())$('schoolPage').hidden=true}

  function take(next){
    data={schools:next.schools,create:next.create,stranded:next.stranded||[],skills:next.skills||null};
    if(!data.schools.some(s=>s.id===at))at=data.schools[0]?.id||null;
    $('schoolTab').hidden=!data.schools.length||!!viewing;
    if($('schoolNew'))$('schoolNew').hidden=!data.create||!!viewing;
    // A school nobody runs any more: the administrator of Deckfin can take it over.
    if($('schoolStranded'))$('schoolStranded').replaceChildren(...(viewing?[]:data.stranded).map(s=>{
      const line=el('div','','settingRow'),text=el('div','');
      text.append(el('strong',s.name),el('small','This school has no admin left'));
      line.append(text,button('Take over',()=>rescue(s)));return line;
    }));
    mark();
    if(!visible())return;
    if(school())draw();else Shell.home().catch(msg);
  }
  // A reading that started before a change must not draw the old state over it.
  // A refusal often means the page is behind (someone else gave the last place, changed the boats): read again before the person tries again.
  const send=async(name,body)=>{
    turn++;let next;
    try{next=await api(name,{account:user.email,...body})}catch(e){await load();throw e}
    turn++;take(next);return next;
  };
  // Someone looking at another whole account, or at the offline copy, has no school here. A server from before this release answers 404: stay quiet.
  // One reading at a time: whoever asks while it runs waits for the same answer, so nobody is left without one.
  function load(){
    if(!ready()||archive||viewing&&!viewing.adventure)return Promise.resolve();
    return reading||=(async()=>{
      const id=++turn;
      try{const next=await api('schools');if(id===turn)take(next)}catch{}finally{reading=null}
    })();
  }
  async function show(id,name){
    if(!ready())return;
    if(!data)await load();
    if(id&&data?.schools.some(s=>s.id===id))at=id;
    if(!school())return Shell.home();
    if(name)tab=name;
    Shell.leave();Passport.hide();stop();views.hidden=$('replayView').hidden=true;$('schoolPage').hidden=false;
    draw();Shell.sync();
    // Someone else may have added a trip or a person since.
    load();
  }

  // Dialog ----------------------------------------------------------------------
  function dialog(title,nodes,over='Sailing school'){
    $('schoolDialogOver').textContent=over;$('schoolDialogTitle').textContent=title;$('schoolDialogMsg').textContent='';
    $('schoolDialogBody').replaceChildren(...nodes.filter(Boolean));
    if(!$('schoolDialog').open){opener=document.activeElement?.dataset?.key||null;$('schoolDialog').showModal()}
  }
  const close=()=>{if($('schoolDialog').open)$('schoolDialog').close()};
  // A press that asks the server: one at a time, and a refusal is said inside the dialog.
  function act(text,fn,cls){
    const b=el('button',text,cls);b.type='button';
    b.onclick=async()=>{
      b.disabled=true;$('schoolDialogMsg').textContent='';
      try{await fn()}catch(e){$('schoolDialogMsg').textContent=e.message}finally{b.disabled=false}
    };
    return b;
  }
  const row=(...nodes)=>{const n=el('div','','actions');n.append(...nodes);return n};
  const field=(text,input)=>{const l=el('label',text);l.append(input);return l};
  function boxes(chosen){
    const set=el('fieldset','','schoolRoles');set.append(el('legend','Roles'));
    for(const r of ROLES){
      const l=el('label',''),b=el('input','');b.type='checkbox';b.name='role';b.value=r;b.checked=chosen.includes(r);
      l.append(b,el('span',NAMES[r]));set.append(l);
    }
    set.append(el('small',"An admin runs the school and its people. An instructor adds trips. A student sees the school trips they are on, and those open for sign-ups."));
    return set;
  }
  const ticked=set=>[...set.querySelectorAll('input:checked')].map(b=>b.value);
  function need(list){if(!list.length)throw Error('Keep at least one role.');return list}

  // Trips -----------------------------------------------------------------------
  function span(t){
    if(!t.start)return 'Dates open';
    const a=Date.parse(t.start),b=Date.parse(last(t));
    return t.start===last(t)?day.format(a):short.format(a)+' to '+day.format(b);
  }
  function when(t){
    const today=now();
    if(!t.start)return 'Dates open';
    if(t.start>today){const d=Math.round((Date.parse(t.start)-Date.parse(today))/864e5);return d===1?'Tomorrow':'In '+d+' days'}
    if(last(t)>=today)return 'Under way';
    return t.planned?'Ended':'Sailed';
  }
  function open(t){
    if(t.mine)return Shell.trip(t.id);
    location.assign(location.pathname+'?view='+encodeURIComponent(Together.viewKey(t)));
  }
  function card(s,t){
    const box=el('article','','schoolTrip'),head=el('div','','schoolTripHead'),admin=adminOf(s);
    head.append(el('strong',t.name||'Trip without a name'),el('span',when(t),'schoolWhen'));
    const route=[t.from,t.to].filter(Boolean).join(' to '),lead=t.lead.length?'led by '+t.lead.join(' and '):'';
    box.append(head,el('p',[span(t),route].filter(Boolean).join(' · ')),
      el('p',[t.boat,lead,t.people?t.people+' aboard':''].filter(Boolean).join(' · ')||'No boat or crew yet','hint'));
    const o=t.offer,acts=row();
    if(o){
      box.append(...SchoolPlaces.lines(s,t));
      if(o.mine?.confirmed){const said=SchoolRecord.own(t);box.append(...said.lines);if(said.action)acts.append(said.action)}
      box.append(...SchoolRecord.tally(t));
    }
    if(t.open)acts.append(button('Open the trip',()=>open(t)));
    acts.append(...SchoolPlaces.actions(s,t));
    if(t.mine&&t.planned)acts.append(button('Take back',()=>takeBack(s,t)));
    else if(admin&&!t.mine&&t.planned)acts.append(button('Take off the season',()=>takeOff(s,t)));
    if(acts.children.length)box.append(acts);
    if(!t.open&&staff(s))box.append(el('p','To open it, ask '+(t.by||'its skipper')+' for an invitation to the trip.','hint'));
    return box;
  }
  function adder(s){
    const b=button('Add a trip to the school',()=>pick(s));b.className='primary';b.dataset.icon='plus';
    return row(b);
  }
  function todayPage(s){
    const today=now(),out=s.trips.filter(t=>t.start&&t.start<=today&&last(t)>=today),next=s.trips.filter(t=>!t.start||t.start>today).slice(0,3),nodes=[];
    nodes.push(...SchoolRecord.owed(s),...SchoolPlaces.waits(s));
    nodes.push(el('h2','At sea now'));
    if(out.length)nodes.push(...out.map(t=>card(s,t)));else nodes.push(el('p','No school trip is at sea today.','hint'));
    nodes.push(el('h2','Coming up'));
    if(next.length)nodes.push(...next.map(t=>card(s,t)));
    else nodes.push(el('p',staff(s)?'Nothing is planned yet. Plan a trip as you always do, then add it to the school.':'No school trip is planned for you yet.','hint'));
    if(staff(s)){
      const count=r=>s.people.filter(p=>p.roles.includes(r)).length,many=(n,word)=>n+' '+word+(n===1?'':'s');
      nodes.push(adder(s),el('p',[many(s.people.length,'person').replace('persons','people'),many(count('instructor'),'instructor'),many(count('student'),'student'),many(s.trips.length,'trip')].join(' · '),'schoolCount'));
    }
    nodes.push(el('p',staff(s)
      ?'The school sees only the trips given to it. Personal trips and logbooks stay with each person.'
      :'Your logbook is yours. The school sees only the school trips you are on. If you leave, all of it stays with you. Miles and skills an instructor confirmed for you are in your Passport.','schoolNote'));
    return nodes;
  }
  function seasonPage(s){
    const today=now(),ahead=s.trips.filter(t=>!t.start||last(t)>=today),past=s.trips.filter(t=>t.start&&last(t)<today).reverse(),nodes=[];
    if(staff(s))nodes.push(adder(s));
    let title='';
    for(const t of ahead){
      const name=t.start?month.format(Date.parse(t.start)):'Dates open';
      if(name!==title){title=name;nodes.push(el('h2',name))}
      nodes.push(card(s,t));
    }
    if(past.length)nodes.push(el('h2','Sailed'),...past.map(t=>card(s,t)));
    if(!s.trips.length)nodes.push(el('p',staff(s)?'The season is empty. A trip comes here when its skipper adds it to the school, before it leaves.':'You are on no school trip yet.','hint'));
    return nodes;
  }
  function openTrip(t,to='people'){inTrip=tripKey(t);SchoolPlaces.part(to);tab='season';draw();$('schoolBody').querySelector('.schoolBack')?.focus({preventScroll:true})}
  function leaveTrip(t){const key=tripKey(t)+'|places';inTrip=null;draw();refocus(key)}
  const where=t=>({school:school().id,host:t.owner,id:t.id});
  // A press on the page that asks the server: one at a time, and a refusal is said.
  function does(x,text,fn){
    const b=el('button',text);b.type='button';b.setAttribute('aria-label',text+': '+x.name);b.dataset.key=x.member+'|'+text;
    // A button that is switched off for the time of the request loses the keyboard: it is given back, to it or to its neighbour.
    b.onclick=async()=>{
      const key=b.dataset.key;b.disabled=true;
      try{await fn()}catch(e){msg(e)}
      finally{const on=document.activeElement;b.disabled=false;if(!$('schoolDialog').open&&(!on||on===document.body||$('schoolDialog').contains(on)))refocus(key)}
    };
    return b;
  }
  // After the page is drawn again, the place of the keyboard goes back to the same button, or to its neighbour.
  function refocus(key){
    if(!key||!visible())return;
    const all=[...$('schoolBody').querySelectorAll('[data-key]')],who=key.split('|')[0];
    (all.find(n=>n.dataset.key===key)||all.find(n=>n.dataset.key.split('|')[0]===who)||$('schoolBody').querySelector('.schoolBack'))?.focus({preventScroll:true});
  }

  // Giving a trip to the school, and taking it back --------------------------------
  const startOf=r=>r.planned?.start??r.start??'';
  const leftAlready=r=>{const a=startOf(r);return !!a&&a<=now()};
  // Before anything is shared: say who will see it, and what stays with the crew.
  function give(r,can,chosen){
    const select=el('select','');select.append(...can.map(s=>new Option(s.name,s.id)));select.value=(chosen||can[0]).id;
    const who=el('p',''),what=el('p','');
    const say=()=>{
      const s=can.find(x=>x.id===select.value),names=leadersOf(s).map(p=>p.name);
      what.textContent=s.name+' will see this trip in its season: the name, the dates, the route, the boat, who leads it and how many are aboard.';
      who.textContent='Who will see it: '+names.join(', ')+', and the students who are on this trip.';
    };
    select.onchange=say;say();
    const pickRow=field('School',select);pickRow.hidden=can.length<2;
    dialog('Make it a school trip?',[el('p',r.name,'schoolLead'),pickRow,what,who,
      el('p','If you or an admin of the school open its sign-ups later, every student of the school sees this card, without the names of your crew.'),
      el('p','Notes, photos, costs and each logbook stay with the crew of the trip.'),
      el('p','You can do this only before departure. Until the trip leaves, you can take it back.','hint'),
      row(act('Add to the school',async()=>{at=select.value;await send('school-trip',{school:select.value,id:r.id,on:true});close();msg('Added to '+can.find(x=>x.id===select.value).name+'.')},'primary'),act('Keep it personal',close))]);
  }
  function takeBack(s,t){
    dialog('Take this trip back?',[el('p',t.name,'schoolLead'),el('p','It leaves the season of '+s.name+' and is a personal trip again. Nothing in the trip changes.'),
      row(act('Take it back',async()=>{await send('school-trip',{school:s.id,id:t.id,on:false});close();msg('The trip is personal again.')},'primary'),act('Keep it in the school',close))]);
  }
  function takeOff(s,t){
    dialog('Take this trip off the season?',[el('p',t.name,'schoolLead'),el('p','It stays with '+(t.by||'its skipper')+' as a personal trip. Nothing in the trip changes.'),
      row(act('Take it off',async()=>{await send('school-untrip',{school:s.id,host:t.owner,id:t.id});close()},'primary'),act('Keep it',close))]);
  }
  // From the school: the person's own plans that have not left yet.
  function pick(s){
    const taken=new Set(data.schools.flatMap(x=>x.trips.filter(t=>t.mine).map(t=>t.id)));
    const plans=Planner.list().filter(p=>!taken.has(p.id)&&!leftAlready(p.row)),list=el('ul','','schoolList');
    for(const p of plans){
      const line=el('li',''),text=el('div','');
      text.append(el('strong',p.row.name),el('small',span(p.row)));
      line.append(text,button('Add',()=>give({id:p.id,name:p.row.name,start:p.row.start},[s])));list.append(line);
    }
    dialog('Add a trip to the school',[plans.length?list:el('p','You have no planned trip that has not left yet.','hint'),
      el('p','A trip joins the school before it leaves. Plan it as you always do; it stays yours, with your crew.','hint'),
      row(act('Plan a new trip',()=>{close();Planner.open()}),act('Close',close))],s.name);
  }
  // On the page of a trip: whose it is, and the way in or out for its owner.
  function mark(){
    const sign=$('roomSchool'),more=$('moreSchool');if(!sign||!more)return;
    const r=room,owner=viewing?.adventure?viewing.id:null;
    const found=r&&data?data.schools.find(s=>s.trips.some(t=>t.id===r.id&&(owner===null?t.mine:t.owner===owner))):null;
    sign.hidden=!found;if(found)sign.textContent='School trip · '+found.name;
    const ahead=!!r&&r.access==='owner'&&!viewing&&!!r.planned&&!r.legs.length&&!r.manual.length&&!leftAlready(r),can=(data?.schools||[]).filter(staff);
    more.hidden=!(ahead&&(found||can.length));
    if(more.hidden)return;
    more.textContent=found?'Take back from '+found.name:'Add to '+(can.length===1?can[0].name:'a school');
    more.onclick=()=>found?takeBack(found,r):give(r,can);
  }

  // People ----------------------------------------------------------------------
  function peoplePage(s){
    const admin=adminOf(s),nodes=[],list=el('ul','','schoolList');
    if(admin){const b=button('Invite a person',()=>invite(s));b.className='primary';b.dataset.icon='plus';nodes.push(row(b))}
    for(const p of s.people){
      const line=el('li',''),face=el('span',p.name.trim().split(/\s+/).map(w=>Array.from(w)[0]).slice(0,2).join('').toUpperCase(),'crewFace'),text=el('div','');
      face.setAttribute('aria-hidden','true');
      text.append(el('strong',p.name+(p.me?' · you':'')),el('small',[roles(p.roles),p.email,p.active===false?'account disabled':''].filter(Boolean).join(' · ')));
      line.append(face,text);
      if(admin)line.append(button('Change',()=>person(s,p)));
      list.append(line);
    }
    nodes.push(list);
    if(!staff(s))nodes.push(el('p','You see who runs the school and who teaches. Other students are not listed.','hint'));
    if(admin&&s.links.length){
      const waiting=el('ul','','schoolList');
      for(const x of s.links){
        const line=el('li',''),text=el('div','');
        text.append(el('strong',x.name),el('small',roles(x.roles)+' · link not opened yet · works until '+day.format(x.expires*1000)));
        line.append(text,button('Cancel',()=>send('school-uninvite',{school:s.id,link:x.id})));waiting.append(line);
      }
      nodes.push(el('h2','Invited'),waiting);
    }
    const foot=row();foot.classList.add('schoolFoot');
    if(admin)foot.append(button('Rename the school',()=>rename(s)));
    // The last person cannot leave a school behind: they close it.
    foot.append(admin&&s.people.length===1?button('Delete the school',()=>remove(s)):button('Leave the school',()=>leave(s)));
    nodes.push(foot);
    return nodes;
  }
  function invite(s){
    const form=el('form',''),name=el('input',''),set=boxes(['student']),go=el('button','Create the link','primary');
    name.name='name';name.maxLength=100;name.required=true;name.autocomplete='off';
    form.append(field('Name',name),set,row(go));
    form.onsubmit=async e=>{
      e.preventDefault();go.disabled=true;$('schoolDialogMsg').textContent='';
      try{
        const made=await send('school-invite',{school:s.id,name:name.value.trim(),roles:need(ticked(set))});
        link(s,name.value.trim(),made);
      }catch(err){$('schoolDialogMsg').textContent=err.message}finally{go.disabled=false}
    };
    dialog('Invite a person',[el('p','You get a link to send. The person joins with it, under the name and roles you give here.','hint'),form],s.name);
    name.focus();
  }
  function link(s,name,made){
    const out=el('input','');out.readOnly=true;out.value=made.link;out.setAttribute('aria-label','Invitation link for '+name);
    const copy=el('button','Copy link','primary');copy.type='button';
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(made.link);Icon.on(copy,'check','Copied')}
      catch{out.select();copy.textContent='Copy the selected link'}
    };
    const acts=row(copy);
    if(navigator.share){
      const share=el('button','Share');share.type='button';
      share.onclick=()=>navigator.share({title:'Deckfin · '+s.name,text:'Join '+s.name+' on Deckfin.',url:made.link}).catch(()=>{});
      acts.append(share);
    }
    acts.append(act('Done',close));
    dialog('Link for '+name,[out,acts,
      el('p',made.opens?'Works once, for 7 days. They can create an account or use the one they have.':'Works once, for 7 days. They need a Deckfin account.','hint')],s.name);
    copy.focus({preventScroll:true});
  }
  function person(s,p){
    const set=boxes(p.roles),gone=act('Remove from the school',async()=>{
      if(!gone.dataset.sure){gone.dataset.sure='1';gone.textContent='Yes, remove '+p.name;return}
      await send('school-remove',{school:s.id,member:p.id});close();
    });
    dialog(p.name,[set,row(act('Save',async()=>{await send('school-roles',{school:s.id,member:p.id,roles:need(ticked(set))});close()},'primary'),act('Cancel',close)),
      el('p','Removing someone ends the link to the school. Their logbook, miles and photos stay theirs.','hint'),row(gone)],s.name);
  }
  function rename(s){
    const name=el('input','');name.maxLength=80;name.value=s.name;
    dialog('Rename the school',[field('Name',name),row(act('Save',async()=>{await send('school-rename',{school:s.id,name:name.value.trim()});close()},'primary'),act('Cancel',close))]);
    name.focus();
  }
  function leave(s){
    dialog('Leave '+s.name+'?',[el('p','Your logbook, miles, photos and skills stay yours.'),
      el('p','Trips you planned that have not left become personal again. Trips already sailed with the school stay in its season.','hint'),
      row(act('Leave the school',async()=>{await send('school-leave',{school:s.id});close();msg('You left '+s.name+'.')},'primary'),act('Stay',close))]);
  }
  function remove(s){
    dialog('Delete '+s.name+'?',[el('p','The school, its season and its open invitations are deleted. This cannot be undone.'),
      el('p','Every trip stays with the person who planned it. No logbook, miles or photos are touched.','hint'),
      row(act('Delete the school',async()=>{await send('school-delete',{school:s.id});close();msg(s.name+' was deleted.')},'primary'),act('Keep it',close))]);
  }
  function rescue(s){
    const me=el('input','');me.maxLength=100;me.autocomplete='name';
    dialog('Take over '+s.name+'?',[el('p','You become its admin. Its people and its season stay as they are.'),field('Your name, as the school will see it',me),
      row(act('Take over',async()=>{const made=await send('school-rescue',{school:s.id,me:me.value.trim()});close();await show(made.schools[0].id,'people')},'primary'),act('Cancel',close))]);
    me.focus();
  }
  function create(){
    const form=el('form',''),name=el('input',''),me=el('input',''),go=el('button','Create the school','primary');
    name.maxLength=80;name.required=true;name.autocomplete='off';me.maxLength=100;me.required=true;me.autocomplete='name';
    form.append(field('Name of the school',name),field('Your name, as the school will see it',me),row(go));
    form.onsubmit=async e=>{
      e.preventDefault();go.disabled=true;$('schoolDialogMsg').textContent='';
      try{const made=await send('school-create',{name:name.value.trim(),me:me.value.trim()});close();await show(made.schools[0].id,'people')}
      catch(err){$('schoolDialogMsg').textContent=err.message}finally{go.disabled=false}
    };
    dialog('Create a school',[el('p','You become its first admin. Then invite instructors and students from People.','hint'),form]);
    name.focus();
  }
  // Someone signed in opens a link from a school: ask before their name goes anywhere.
  async function offer(token){
    if(!ready())return;
    let asked;
    try{asked=await api('invitation',{invite:token})}catch{msg(Error('This invitation has expired or was already used. Ask the school for a new link.'));return}
    if(!asked?.school)return;
    dialog('Join '+asked.school+'?',[el('p','The school will see your name and the school trips you are on.'),
      el('p','Your logbook, your own trips and your photos stay yours. You can leave at any time.','hint'),
      row(act('Join as '+user.email,async()=>{
        const made=await send('school-join',{invite:token});close();
        if(viewing)msg('You joined '+asked.school+'. Open your own account to see it.');else await show(made.schools[0].id,'today');
      },'primary'),act('Not now',close))]);
  }

  function draw(){
    const s=school();if(!s)return;
    $('schoolName').textContent=s.name;$('schoolRole').textContent='Your role here: '+roles(s.roles);
    const pickSchool=$('schoolPick');$('schoolPickLabel').hidden=data.schools.length<2;
    pickSchool.replaceChildren(...data.schools.map(x=>new Option(x.name,x.id)));pickSchool.value=s.id;
    for(const b of $('schoolTabs').children)b.setAttribute('aria-pressed',String(b.dataset.school===tab));
    const t=inTrip?s.trips.find(x=>tripKey(x)===inTrip&&x.offer&&staff(s)):null,key=$('schoolBody').contains(document.activeElement)?document.activeElement.dataset.key:null;
    if(!t)inTrip=null;
    $('schoolBody').replaceChildren(...(t?SchoolPlaces.tripPage(s,t):({today:todayPage,season:seasonPage,people:peoplePage})[tab](s)));
    refocus(key);
  }
  function mount(){
    if(!ready())return;
    $('schoolTab').onclick=()=>show().catch(msg);
    for(const b of $('schoolTabs').children)b.onclick=()=>{tab=b.dataset.school;inTrip=null;draw()};
    $('schoolPick').onchange=()=>{at=$('schoolPick').value;inTrip=null;draw();Shell.sync()};
    // The button that opened the dialog may have been drawn again meanwhile: its place is found by name.
    $('schoolDialog').addEventListener('close',()=>{const key=opener;opener=null;refocus(key)});
    $('schoolDialogClose').onclick=close;
    if($('schoolCreate'))$('schoolCreate').onclick=create;
  }
  // What the other two files of the school share with this one.
  const kit={send,load,draw,dialog,close,act,row,field,does,keyed,openTrip,leaveTrip,where,tripKey,span,last,day,today:now,count,sum,boatName,roleNames:roles,
    school,skills:()=>data.skills,staff,studentOf,leadersOf,runs};
  return {mount,load,show,hide,visible,offer,at:()=>at,room:r=>{room=r;mark()},kit};
})();
