'use strict';
// A sailing school: its people, and the trips its staff gave to it.
// A school is a link between accounts. Nothing here reads a personal logbook, and the server decides what each role sees.
const School=(()=>{
  let data=null,at=null,tab='today',room=null,turn=0,reading=null,inTrip=null,part='people',opener=null;
  const NAMES={admin:'Admin',instructor:'Instructor',student:'Student'},ROLES=Object.keys(NAMES);
  const day=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}),short=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}),month=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
  // The page before this release has no school in it: then every door here stays shut.
  const ready=()=>!!$('schoolPage')&&!!$('schoolTab')&&!!$('schoolDialog');
  const school=()=>data?.schools.find(s=>s.id===at)||data?.schools[0]||null;
  const staff=s=>s.roles.some(r=>r!=='student');
  const roles=list=>list.map(r=>NAMES[r]).join(', ');
  const now=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const last=t=>t.end||t.start;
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
    const box=el('article','','schoolTrip'),head=el('div','','schoolTripHead'),admin=s.roles.includes('admin');
    head.append(el('strong',t.name||'Trip without a name'),el('span',when(t),'schoolWhen'));
    const route=[t.from,t.to].filter(Boolean).join(' to '),lead=t.lead.length?'led by '+t.lead.join(' and '):'';
    box.append(head,el('p',[span(t),route].filter(Boolean).join(' · ')),
      el('p',[t.boat,lead,t.people?t.people+' aboard':''].filter(Boolean).join(' · ')||'No boat or crew yet','hint'));
    const o=t.offer,acts=row();
    if(o){
      if(placesLine(s,t))box.append(el('p',placesLine(s,t),'schoolPlaces'));
      if(o.mine){
        box.append(el('p',mineLine(o),'schoolMine'));
        if(o.mine.state==='in'&&o.price)box.append(el('p','You pay the school directly. Deckfin only shows what the school recorded.','hint'));
        const c=o.mine.confirmed;
        if(c){
          const logged=Passport.data()?.legs.some(l=>l.confirmation===c.id)??!!c.logged;
          box.append(el('p',c.by+' confirmed '+milesWords(c)+'.','schoolMine'),el('p',(logged?'They are in your logbook. ':'They are not in your logbook until you add them. ')+NOT_RYA,'hint'));
          if(!logged)acts.append(keyed(button('Add to my logbook',()=>toLogbook(c.id)),tripKey(t)+'|log'));
        }
      }
      if(t.left&&o.signups){
        const aboard=o.signups.filter(x=>x.state==='in');
        if(aboard.length)box.append(el('p',aboard.filter(x=>x.confirmed).length+' of '+aboard.length+' with confirmed miles','schoolPlaces'));
      }
    }
    if(t.open)acts.append(button('Open the trip',()=>open(t)));
    if('offer' in t&&staff(s)){
      if(o)acts.append(keyed(button(o.manage?'Places and payments':'Places',()=>openTrip(t)),tripKey(t)+'|places'));
      else if(runs(s,t)&&t.planned)acts.append(keyed(button('Set up places',()=>offerForm(s,t)),tripKey(t)+'|places'));
    }
    if(o&&!t.mine&&s.roles.includes('student')&&t.owner!==undefined){
      if(!o.mine&&o.open&&o.places>o.taken)acts.append(keyed(button('Ask for a place',()=>askFor(s,t)),tripKey(t)+'|ask'));
      else if(!o.mine&&o.open)acts.append(keyed(button('Join the waiting list',()=>askFor(s,t)),tripKey(t)+'|ask'));
      else if(o.mine&&o.mine.state!=='in')acts.append(keyed(button('Withdraw',()=>withdraw(s,t)),tripKey(t)+'|ask'));
    }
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
    const waits=[];
    for(const t of s.trips){
      const o=t.offer;if(!o?.manage)continue;
      const asked=o.signups.filter(x=>x.state==='asked'),waiting=o.signups.filter(x=>x.state==='waiting'),free=o.places-o.taken,name=t.name||'a trip';
      if(asked.length)waits.push([asked.length===1?asked[0].name+' asks for a place on '+name:asked.length+' people ask for a place on '+name,t]);
      else if(waiting.length&&free>0)waits.push([waiting[0].name+' is first on the waiting list of '+name+', and '+count(free,'place is','places are')+' free',t]);
    }
    // Asked once the trip is over, and for a month: a school that confirms no miles is not asked for ever.
    const month=new Date(Date.now()-30*86400000).toISOString().slice(0,10);
    const owed=s.trips.map(t=>[t,(t.left&&last(t)&&last(t)<today&&last(t)>=month&&t.offer?.signups||[]).filter(x=>x.can&&!x.confirmed)]).filter(x=>x[1].length);
    if(owed.length){
      const list=el('ul','','schoolList');
      for(const [t,people] of owed){const line=el('li',''),words=el('div','');words.append(el('strong',(people.length===1?people[0].name+' has':people.length+' people have')+' no confirmed miles on '+(t.name||'a trip')));line.append(words,keyed(button('Confirm miles',()=>openTrip(t,'miles')),tripKey(t)+'|miles'));list.append(line)}
      nodes.push(el('h2','Miles to confirm'),list);
    }
    if(waits.length){
      const list=el('ul','','schoolList');
      for(const [text,t] of waits){const line=el('li',''),words=el('div','');words.append(el('strong',text));line.append(words,keyed(button('Open the list',()=>openTrip(t)),tripKey(t)+'|list'));list.append(line)}
      nodes.push(el('h2','Waiting for an answer'),list);
    }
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

  // Places, sign-ups and recorded payments -----------------------------------------
  // Deckfin records what the school says it received. It takes no money.
  const NOT_RYA='A confirmation from an instructor is not an RYA certificate.',SAILING=['Crew','Watch leader','Skipper'];
  const milesWords=c=>c.miles+' NM, '+count(c.days,'sea day','sea days')+(c.night?', '+c.night+' h at night':'')+', as '+c.role.toLowerCase()+(c.tidal?', tidal':'');
  // The person's own logbook takes it from here: the school writes nothing there.
  async function toLogbook(id){
    $('logbookTab').click();
    // Read again: the school may have corrected its figures since the logbook was last read, and a correction keeps the id.
    await Passport.reload();
    // The school changed its word since this card was read: the logbook shows what stands now, and the card is read again.
    if(!(Passport.data()?.confirmations||[]).some(c=>c.id===id))return load();
    Passport.addConfirmed(id);
  }
  const RECORD='Deckfin records what the school received. It takes no money.',CURRENCIES=['EUR','GBP','USD','CHF','RON','SEK','NOK','DKK','PLN','TRY'];
  const sum=(n,o)=>n+' '+o.currency,count=(n,one,more)=>n+' '+(n===1?one:more);
  const boatName=b=>b.name||(b.model?b.model+', name to confirm':'Boat to be named');
  const tripKey=t=>t.id+'/'+(t.by||'');
  const keyed=(b,key)=>{b.dataset.key=key;return b};
  const runs=(s,t)=>t.offer?t.offer.manage:(s.roles.includes('admin')||t.mine&&staff(s))&&t.owner!==undefined;
  const priceText=o=>o.price?sum(o.price,o)+(o.deposit?', deposit '+sum(o.deposit,o):''):'';
  function placesLine(s,t){
    const o=t.offer,left=o.places-o.taken;
    // A trip that has left offers nothing more to a student: only who runs it still reads its places.
    if(t.left&&!staff(s))return '';
    return [staff(s)?(o.open?'Sign-ups open':'Sign-ups closed'):'',o.boats>1?o.boats+' boats':'',
      !o.places?'No places set yet':staff(s)?o.taken+' of '+o.places+' places taken':left>0?count(left,'place left','places left'):'No place left',priceText(o)].filter(Boolean).join(' · ');
  }
  // What a person with a place still owes, in the words of the school's own record.
  const paidWords=(o,x)=>!o.price?'':x.rest?'All paid':x.deposit?'Deposit received, '+sum(o.price-o.deposit,o)+' left':o.deposit?'Nothing yet. Deposit of '+sum(o.deposit,o)+' first':'Nothing yet. '+sum(o.price,o)+' due';
  function mineLine(o){
    const m=o.mine;
    if(m.state==='asked')return 'You asked for a place. The school will answer.';
    if(m.state==='waiting')return 'You are on the waiting list.';
    const owed=!o.price?'':m.rest?' All paid.':m.deposit?' Deposit received, '+sum(o.price-o.deposit,o)+' left.':o.deposit?' Deposit of '+sum(o.deposit,o)+' is due.':' '+sum(o.price,o)+' is due.';
    return 'You have a place on '+m.boat+(m.lead?', with '+m.lead:'')+'.'+owed;
  }
  function openTrip(t,to='people'){inTrip=tripKey(t);part=to;tab='season';draw();$('schoolBody').querySelector('.schoolBack')?.focus({preventScroll:true})}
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
  function tripPage(s,t){
    const o=t.offer,run=o.manage,nodes=[],back=button('Back to the season',()=>{const key=tripKey(t)+'|places';inTrip=null;draw();refocus(key)}),top=el('div','','schoolTripTop');
    back.className='schoolBack';
    top.append(el('h2',t.name||'Trip without a name'),el('p',[span(t),[t.from,t.to].filter(Boolean).join(' to ')].filter(Boolean).join(' · ')),el('p',placesLine(s,t),'schoolPlaces'));
    nodes.push(row(back),top);
    if(run)nodes.push(row(keyed(button('Boats, places and price',()=>offerForm(s,t)),'trip|offer')));
    const parts=[['people','People'],['boats','Boats'],...(run?[['money','Payments']]:[]),...(t.left||o.signups?.some(x=>x.confirmed)?[['miles','Sign off']]:[])],seg=el('div','','switch schoolSeg');
    if(!parts.some(x=>x[0]===part))part='people';
    seg.setAttribute('role','group');seg.setAttribute('aria-label','Parts of this trip');
    for(const [k,name] of parts){const b=keyed(button(name,()=>{part=k;draw()}),'part|'+k);b.setAttribute('aria-pressed',String(k===part));seg.append(b)}
    nodes.push(seg,...({people:peoplePart,boats:boatsPart,money:moneyPart,miles:milesPart})[part](s,t,run));
    return nodes;
  }
  function peoplePart(s,t,run){
    const o=t.offer,nodes=[],by=state=>o.signups.filter(x=>x.state===state),fleet=new Map(o.fleet.map(b=>[b.id,b]));
    const line=(x,small,...acts)=>{
      const li=el('li',''),text=el('div','');
      text.append(el('strong',x.name),el('small',[small,x.member?'':'left the school'].filter(Boolean).join(' · ')));
      li.append(text);if(run&&x.member)li.append(...acts.filter(Boolean));return li;
    };
    const group=(title,list,make)=>{if(!list.length)return;const ul=el('ul','','schoolList');ul.append(...list.map(make));nodes.push(el('h3',title),ul)};
    const place=(x,state)=>send('school-place',{...where(t),member:x.member,state,boat:''});
    group('Asking for a place',by('asked'),x=>line(x,'',does(x,'Give a place',()=>seat(s,t,x)),does(x,'Waiting list',()=>place(x,'waiting')),does(x,'Decline',()=>off(s,t,x,true))));
    group('Aboard',by('in'),x=>line(x,boatName(fleet.get(x.boat)||{}),o.fleet.length>1?does(x,'Move',()=>seat(s,t,x)):null,does(x,'Take off',()=>off(s,t,x))));
    group('Waiting list',by('waiting'),x=>line(x,'',does(x,'Give a place',()=>seat(s,t,x)),does(x,'Take off',()=>off(s,t,x))));
    if(!o.signups.length)nodes.push(el('p',o.open?'Nobody has asked for a place yet.':run?'Nobody is on the list. Open the sign-ups, or add a person yourself.':'Nobody is on the list yet.','hint'));
    if(run){
      const free=s.people.filter(p=>p.id!==o.ownerMember&&!o.signups.some(x=>x.member===p.id));
      if(free.length&&o.fleet.length)nodes.push(row(keyed(button('Add a person',()=>addPerson(s,t,free)),'trip|add')));
    }else nodes.push(el('p','Who runs the trip gives the places: an admin of the school, or '+(t.by||'its owner')+'.','hint'));
    return nodes;
  }
  function boatsPart(s,t,run){
    const o=t.offer,list=el('ul','','schoolList');
    for(const b of o.fleet){
      const li=el('li',''),text=el('div','');
      text.append(el('strong',boatName(b)),el('small',[b.name?b.model:'',b.leadName?'led by '+b.leadName:'nobody leads it yet',b.taken+' of '+b.berths+' places taken'].filter(Boolean).join(' · ')));
      li.append(text);list.append(li);
    }
    return o.fleet.length?[list]:[el('p',run?'No boat yet. Add one under Boats, places and price.':'No boat yet.','hint')];
  }
  function moneyPart(s,t){
    // A record made before the price was taken away, or before a move, still shows, so it can be cleared.
    const o=t.offer,aboard=o.signups.filter(x=>x.state==='in'||x.deposit||x.rest),nodes=[];
    if(!o.price&&!aboard.some(x=>x.deposit||x.rest))return [el('p','This trip has no price. Set one under Boats, places and price to record what people paid.','hint'),el('p',RECORD,'schoolNote')];
    const got=aboard.reduce((n,x)=>n+(x.rest?o.price:x.deposit?o.deposit:0),0),list=el('ul','','schoolList');
    nodes.push(o.price?el('p','Received '+got+' of '+sum(o.price*aboard.filter(x=>x.state==='in').length,o),'schoolSum'):el('p','This trip has no price now. What was recorded before can be cleared here.','hint'));
    const pay=(x,deposit,rest)=>send('school-paid',{...where(t),member:x.member,deposit,rest});
    for(const x of aboard){
      const li=el('li',''),text=el('div','');
      text.append(el('strong',x.name),el('small',[paidWords(o,x)||(x.deposit||x.rest?'A payment is recorded':''),x.state==='in'?'':'no place now',x.member?'':'left the school'].filter(Boolean).join(' · ')));li.append(text);
      if(x.member){
        const can=o.price&&x.state==='in';
        if(can&&o.deposit&&!x.deposit&&!x.rest)li.append(does(x,'Deposit received',()=>pay(x,true,false)));
        if(can&&!x.rest&&(x.deposit||!o.deposit))li.append(does(x,o.deposit?'Rest received':'Payment received',()=>pay(x,x.deposit,true)));
        if(x.deposit||x.rest)li.append(does(x,'Undo',()=>x.rest&&x.state==='in'?pay(x,x.deposit,false):pay(x,false,false)));
      }
      list.append(li);
    }
    nodes.push(aboard.length?list:el('p','Nobody has a place yet.','hint'),el('p',RECORD,'schoolNote'));
    return nodes;
  }
  // After the trip has left: who was aboard, and what the school confirms each of them sailed.
  function milesPart(s,t){
    const o=t.offer,aboard=o.signups.filter(x=>x.state==='in'||x.confirmed),fleet=new Map(o.fleet.map(b=>[b.id,b])),list=el('ul','','schoolList'),nodes=[];
    for(const x of aboard){
      const li=el('li',''),text=el('div',''),c=x.miles;
      const seen=x.skills&&data.skills?Object.keys(x.skills).length:null;
      text.append(el('strong',x.name),el('small',[boatName(fleet.get(x.boat)||{}),c?milesWords(c)+', confirmed by '+c.by+' on '+day.format(c.at*1000):x.confirmed?'Miles confirmed':'Miles not confirmed yet',
        seen===null?'':seen?seen+' of '+data.skills.length+' skills marked':'No skill marked yet',x.member?'':'left the school'].filter(Boolean).join(' · ')));
      li.append(text);
      if(x.can)li.append(does(x,c?'Change miles':'Confirm miles',()=>milesForm(s,t,x)));
      // What was said about someone who has since left the school stands as it is: it is theirs now.
      if(x.confirmed&&x.member&&(x.can||o.manage))li.append(does(x,'Take back',()=>unconfirm(s,t,x)));
      if(x.can){
        if(seen!==null)li.append(does(x,'Skills',()=>skillsForm(s,t,x)));
      }
      list.append(li);
    }
    nodes.push(aboard.length?list:el('p','Nobody had a place on this trip, so there are no miles to confirm.','hint'));
    if(aboard.length&&!aboard.some(x=>x.can))nodes.push(el('p','Miles are confirmed by an admin of the school, by '+(t.by||'the owner of the trip')+', or by the instructor who leads the boat.','hint'));
    nodes.push(el('p','Each person adds their confirmed miles to their own logbook. Nothing is written there for them. '+(data.skills?'Skills show in their Passport. ':'')+NOT_RYA,'schoolNote'));
    return nodes;
  }
  // The sheet of one person in this school: what an instructor who sailed with them saw them do.
  const LEVELS=['Not yet','Practised','On their own'];
  function skillsForm(s,t,x){
    const form=el('form','','schoolSkills'),picks=new Map,go=el('button','Save','primary');
    for(const k of data.skills){
      const select=el('select','');select.name=k.id;select.append(...LEVELS.map((name,i)=>new Option(name,i)));select.value=String(x.skills[k.id]||0);
      // What another instructor marked is theirs to change, or an admin's.
      if(x.fixed?.includes(k.id)){select.disabled=true;select.title='Marked by another instructor'}
      picks.set(k.id,select);form.append(field(k.name,select));
    }
    if(x.fixed?.length)form.append(el('p','The greyed lines were marked by another instructor. Only they or an admin of the school change them.','hint'));
    form.append(el('p','Mark what you saw '+x.name+' do on the water. They read it in their Passport with your name, and keep it if they leave the school. A mark from an instructor is not an RYA certificate.','hint'),row(go,act('Cancel',close)));
    form.onsubmit=async e=>{
      e.preventDefault();$('schoolDialogMsg').textContent='';
      const changed={};
      for(const [id,select] of picks)if(+select.value!==(x.skills[id]||0))changed[id]=+select.value;
      if(!Object.keys(changed).length)return close();
      go.disabled=true;
      try{await send('school-skills',{...where(t),member:x.member,skills:changed});close()}catch(err){$('schoolDialogMsg').textContent=err.message}finally{go.disabled=false}
    };
    dialog('Skills of '+x.name,[el('p',t.name,'schoolLead'),form],s.name);
    form.querySelector('select').focus();
  }
  let lastMiles=null;
  function milesForm(s,t,x){
    const o=t.offer,was=x.miles||lastMiles?.[tripKey(t)]||{},form=el('form','','schoolOffer'),num=(v,step,max)=>{const i=el('input','');i.type='number';i.inputMode='decimal';i.min='0';i.max=String(max);i.step=step;i.value=v??'';return i};
    const first=Date.parse(t.start),until=Date.parse(last(t)),span_=first&&until?Math.min(366,Math.round((until-first)/86400000)+1):1;
    const miles=num(was.miles,'any',50000),days=num(was.days??span_,'1',366),night=num(was.night||'','any',8784),role=el('select',''),tidal=el('input',''),tick=el('label','','schoolTick');
    miles.name='miles';days.name='days';night.name='night';role.name='role';tidal.name='tidal';tidal.type='checkbox';tidal.checked=!!was.tidal;
    role.append(...SAILING.map(r=>new Option(r,r)));role.value=was.role||'Crew';tick.append(tidal,' Tidal waters');
    // The others on the same boat who have nothing yet: one word from their instructor can cover them all.
    const rest=o.signups.filter(y=>y!==x&&y.can&&!y.confirmed&&y.state==='in'&&y.boat===x.boat),all=el('input',''),also=el('label','','schoolTick');
    all.type='checkbox';all.name='all';also.append(all,' Also for the '+(rest.length===1?'other person':rest.length+' others')+' on this boat who have no confirmation yet: '+rest.map(y=>y.name).join(', '));
    const go=el('button',x.miles?'Save':'Confirm miles','primary');
    form.noValidate=true;
    form.append(field('Miles sailed',miles),field('Sea days',days),field('Night hours, if any',night),field('Role aboard',role),tick,...(rest.length&&!x.miles?[also]:[]),
      el('p','You confirm what '+x.name+' sailed on this trip. They read it with your name and add it to their own logbook. '+NOT_RYA,'hint'),row(go,act('Cancel',close)));
    form.onsubmit=async e=>{
      e.preventDefault();$('schoolDialogMsg').textContent='';
      const said={miles:+miles.value,days:+days.value,night:+night.value||0,role:role.value,tidal:tidal.checked};
      if(!(said.miles>=.1&&said.miles<=50000)){$('schoolDialogMsg').textContent='Enter the miles sailed.';miles.focus();return}
      if(days.value.trim()===''||!Number.isInteger(said.days)||said.days<0||said.days>366){$('schoolDialogMsg').textContent='Sea days are a whole number, 0 to 366.';days.focus();return}
      if(!(said.night>=0&&said.night<=said.days*24+24)){$('schoolDialogMsg').textContent='Night hours cannot be more than the trip had.';night.focus();return}
      go.disabled=true;
      try{
        const done=[];
        try{for(const y of [x,...(all.checked?rest:[])]){await send('school-miles',{...where(t),member:y.member,...said});done.push(y.name)}}
        catch(err){
          // Said with who it was saved for. The list behind is read again, so the rest is done from what stands now.
          if(!done.length)throw err;
          lastMiles={[tripKey(t)]:said};close();msg('Confirmed for '+done.join(', ')+'. Then it stopped: '+err.message);return;
        }
        lastMiles={[tripKey(t)]:said};close();
      }catch(err){$('schoolDialogMsg').textContent=err.message}finally{go.disabled=false}
    };
    dialog((x.miles?'Change the miles of ':'Confirm the miles of ')+x.name,[el('p',t.name,'schoolLead'),form],s.name);
    miles.focus();
  }
  function unconfirm(s,t,x){
    dialog('Take back the confirmation of '+x.name+'?',[el('p','Their logbook keeps what they wrote in it. It no longer says that the school confirmed it. Deckfin tells them nothing: let them know yourself.'),
      row(act('Take back',async()=>{await send('school-miles-clear',{...where(t),member:x.member});close()},'primary'),act('Keep',close))],s.name);
  }
  // One boat with room, said with how much room: the person gets a place on it.
  function boatPick(o,x){
    const select=el('select','');
    for(const b of o.fleet){const free=b.berths-b.taken+(x&&x.boat===b.id?1:0);if(free>0&&!(x&&x.boat===b.id))select.append(new Option(boatName(b)+' · '+count(free,'place free','places free'),b.id))}
    return select;
  }
  function seat(s,t,x){
    const o=t.offer,select=boatPick(o,x);
    if(!select.options.length)return dialog('A place for '+x.name,[el('p',x.state==='in'?'No other boat has a free place.':'Every boat is full. Add places under Boats, places and price, or use the waiting list.'),row(act('Close',close))],s.name);
    dialog('A place for '+x.name,[field('Boat',select),row(act(x.state==='in'?'Move':'Give the place',async()=>{await send('school-place',{...where(t),member:x.member,state:'in',boat:select.value});close()},'primary'),act('Cancel',close))],s.name);
    select.focus();
  }
  function off(s,t,x,declines){
    dialog(declines?'Decline '+x.name+'?':'Take '+x.name+' off this trip?',[el('p',declines?'They are told nothing by Deckfin. Their question leaves the list.':'Their place is free again. Deckfin tells them nothing: let them know yourself.'),
      row(act(declines?'Decline':'Take off',async()=>{await send('school-place',{...where(t),member:x.member,state:'out',boat:''});close()},'primary'),act('Keep',close))],s.name);
  }
  function addPerson(s,t,free){
    const o=t.offer,who=el('select',''),select=boatPick(o,null);
    who.append(...free.map(p=>new Option(p.name+' · '+roles(p.roles),p.id)));select.append(new Option('Waiting list',''));
    dialog('Add a person to this trip',[field('Person',who),field('Boat',select),el('p','For someone who told you in person. They see their place in the school, as if they had asked here.','hint'),
      row(act('Add',async()=>{await send('school-place',{...where(t),member:who.value,state:select.value?'in':'waiting',boat:select.value});close()},'primary'),act('Cancel',close))],s.name);
    who.focus();
  }
  function askFor(s,t){
    const o=t.offer,full=o.places<=o.taken;
    dialog(full?'Join the waiting list?':'Ask for a place?',[el('p',t.name,'schoolLead'),
      el('p','The school will see your name on the list of this trip. '+(full?'Every place is taken for now: the school answers if one frees up.':'The school answers: asking is not yet a place.')),
      el('p','Until you get a place, you can withdraw here.','hint'),
      o.price?el('p','You pay the school directly. Deckfin only shows what the school recorded.','hint'):null,
      row(act(full?'Join the list':'Ask for a place',async()=>{await send('school-ask',{...where(t),on:true});close()},'primary'),act('Not now',close))],s.name);
  }
  function withdraw(s,t){
    dialog('Withdraw from this trip?',[el('p',t.name,'schoolLead'),el('p','Your name leaves the list of this trip. You can ask again while the sign-ups are open.'),
      row(act('Withdraw',async()=>{await send('school-ask',{...where(t),on:false});close()},'primary'),act('Stay on the list',close))],s.name);
  }
  // The boats of a trip, the places on each, the price, and whether students may ask.
  function offerForm(s,t){
    const o=t.offer,form=el('form',''),go=el('button','Save','primary'),list=el('div','','schoolBoats'),leaders=s.people.filter(p=>p.roles.some(r=>r!=='student'));
    form.noValidate=true;
    const input=(name,value,more={})=>{const n=el('input','');n.name=name;n.value=value;n.autocomplete='off';Object.assign(n,more);return n};
    const number=(name,value,max)=>input(name,String(value),{type:'number',min:'0',max:String(max),step:'1',inputMode:'numeric'});
    const openBox=input('open','',{type:'checkbox'}),tick=el('label','','schoolTick');openBox.checked=!!o?.open;tick.append(openBox,el('span','Students can ask for a place'));
    const coin=el('select','');coin.name='currency';coin.append(...[...new Set([...(o?[o.currency]:[]),...CURRENCIES])].map(c=>new Option(c,c)));coin.value=o?.currency||'EUR';
    const money=el('div','','schoolMoney');money.append(field('Price for one person',number('price',o?.price||0,1e6)),field('Deposit, part of the price',number('deposit',o?.deposit||0,1e6)),field('Currency',coin));
    function boat(b){
      const set=el('fieldset','','schoolBoat'),lead=el('select',''),gone=el('button','Remove this boat');
      if(b.id)set.dataset.boat=b.id;
      lead.name='lead';lead.append(new Option('Not chosen yet',''),...leaders.map(p=>new Option(p.name,p.id)));lead.value=leaders.some(p=>p.id===b.lead)?b.lead:'';
      gone.type='button';gone.onclick=()=>{set.remove();number_()};
      set.append(el('legend',''),field('Name, when you know it',input('boatName',b.name||'',{maxLength:60})),field('Model',input('boatModel',b.model||'',{maxLength:60})),
        field('Places for students',number('berths',b.berths||4,20)),field('Led by',lead),gone);
      return set;
    }
    const number_=()=>{[...list.children].forEach((n,i)=>{n.querySelector('legend').textContent='Boat '+(i+1)})};
    list.append(...(o?o.fleet:[{name:t.boat||'',model:'',berths:4,lead:''}]).map(boat));number_();
    const more=el('button','Add a boat');more.type='button';
    more.onclick=()=>{if(list.children.length>=12)return;const b=boat({});list.append(b);number_();b.querySelector('input').focus()};
    const cancel=el('button','Cancel');cancel.type='button';cancel.onclick=close;
    form.append(tick,el('p','Every student of '+s.name+' will see the card of this trip: its name, dates, route, boat, who leads it, the price and how many places are left. Until then only its crew and the staff see it.','hint'),
      money,el('p',RECORD,'hint'),list,row(more),row(go,cancel));
    const whole=(text,what,low,high)=>{const n=Number(text);if(text.trim()===''||!Number.isInteger(n)||n<low||n>high)throw Error(what);return n};
    form.onsubmit=async e=>{
      e.preventDefault();go.disabled=true;$('schoolDialogMsg').textContent='';
      try{
        const price=whole(form.elements.price.value,'Give the price as a whole number, without decimals.',0,1e6),deposit=whole(form.elements.deposit.value,'Give the deposit as a whole number, without decimals.',0,1e6);
        if(deposit>price)throw Error('The deposit is part of the price: it cannot be more.');
        const boats=[...list.children].map(n=>({...(n.dataset.boat?{id:n.dataset.boat}:{}),name:n.querySelector('[name=boatName]').value.trim(),model:n.querySelector('[name=boatModel]').value.trim(),
          berths:whole(n.querySelector('[name=berths]').value,'Give each boat 1 to 20 places.',1,20),lead:n.querySelector('[name=lead]').value}));
        if(openBox.checked&&!boats.length)throw Error('Add a boat with places before opening the sign-ups.');
        await send('school-offer',{...where(t),version:o?.version||0,open:openBox.checked,price,deposit,currency:coin.value,boats});close();
      }catch(err){
        // Changed by someone else meanwhile: the form is drawn again from what stands now, so the next Save is made on it.
        const now=school()?.trips.find(x=>tripKey(x)===tripKey(t));
        if(/^Someone else changed/.test(err.message)&&now&&runs(school(),now)){offerForm(school(),now);$('schoolDialogMsg').textContent='Someone else changed this trip meanwhile. This is how it stands now: make your change again.'}
        else $('schoolDialogMsg').textContent=err.message;
      }finally{go.disabled=false}
    };
    dialog('Boats, places and price',[el('p',t.name,'schoolLead'),form],s.name);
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
      const s=can.find(x=>x.id===select.value),names=s.people.filter(p=>p.roles.some(x=>x!=='student')).map(p=>p.name);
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
    const admin=s.roles.includes('admin'),nodes=[],list=el('ul','','schoolList');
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
    $('schoolBody').replaceChildren(...(t?tripPage(s,t):({today:todayPage,season:seasonPage,people:peoplePage})[tab](s)));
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
  return {mount,load,show,hide,visible,offer,at:()=>at,room:r=>{room=r;mark()}};
})();
