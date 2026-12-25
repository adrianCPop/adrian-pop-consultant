'use strict';
// A school trip: its boats, the places on each, who asked for one, and what the school says it received.
// Deckfin records what the school says it received. It takes no money.
const SchoolPlaces=(()=>{
  const {send,draw,dialog,close,act,row,field,does,keyed,openTrip,leaveTrip,where,tripKey,span,count,sum,boatName,roleNames,school,staff,studentOf,leadersOf,runs}=School.kit;
  let part='people';
  const RECORD='Deckfin records what the school received. It takes no money.',CURRENCIES=['EUR','GBP','USD','CHF','RON','SEK','NOK','DKK','PLN','TRY'];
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
  // On the card of a trip: its places, and the person's own place.
  function lines(s,t){
    const o=t.offer,out=[];
    if(placesLine(s,t))out.push(el('p',placesLine(s,t),'schoolPlaces'));
    if(o.mine){
      out.push(el('p',mineLine(o),'schoolMine'));
      if(o.mine.state==='in'&&o.price)out.push(el('p','You pay the school directly. Deckfin only shows what the school recorded.','hint'));
    }
    return out;
  }
  // On the card of a trip: the way to its list for staff, and asking for a place for a student.
  function actions(s,t){
    const o=t.offer,out=[];
    if('offer' in t&&staff(s)){
      if(o)out.push(keyed(button(o.manage?'Places and payments':'Places',()=>openTrip(t)),tripKey(t)+'|places'));
      else if(runs(s,t)&&t.planned)out.push(keyed(button('Set up places',()=>offerForm(s,t)),tripKey(t)+'|places'));
    }
    if(o&&!t.mine&&studentOf(s)&&t.owner!==undefined){
      if(!o.mine&&o.open&&o.places>o.taken)out.push(keyed(button('Ask for a place',()=>askFor(s,t)),tripKey(t)+'|ask'));
      else if(!o.mine&&o.open)out.push(keyed(button('Join the waiting list',()=>askFor(s,t)),tripKey(t)+'|ask'));
      else if(o.mine&&o.mine.state!=='in')out.push(keyed(button('Withdraw',()=>withdraw(s,t)),tripKey(t)+'|ask'));
    }
    return out;
  }
  // On Today: the trips where someone waits for an answer from who runs them.
  function waits(s){
    const found=[];
    for(const t of s.trips){
      const o=t.offer;if(!o?.manage)continue;
      const asked=o.signups.filter(x=>x.state==='asked'),waiting=o.signups.filter(x=>x.state==='waiting'),free=o.places-o.taken,name=t.name||'a trip';
      if(asked.length)found.push([asked.length===1?asked[0].name+' asks for a place on '+name:asked.length+' people ask for a place on '+name,t]);
      else if(waiting.length&&free>0)found.push([waiting[0].name+' is first on the waiting list of '+name+', and '+count(free,'place is','places are')+' free',t]);
    }
    if(!found.length)return [];
    const list=el('ul','','schoolList');
    for(const [text,t] of found){const line=el('li',''),words=el('div','');words.append(el('strong',text));line.append(words,keyed(button('Open the list',()=>openTrip(t)),tripKey(t)+'|list'));list.append(line)}
    return [el('h2','Waiting for an answer'),list];
  }
  function tripPage(s,t){
    const o=t.offer,run=o.manage,nodes=[],back=button('Back to the season',()=>leaveTrip(t)),top=el('div','','schoolTripTop');
    back.className='schoolBack';
    top.append(el('h2',t.name||'Trip without a name'),el('p',[span(t),[t.from,t.to].filter(Boolean).join(' to ')].filter(Boolean).join(' · ')),el('p',placesLine(s,t),'schoolPlaces'));
    nodes.push(row(back),top);
    if(run)nodes.push(row(keyed(button('Boats, places and price',()=>offerForm(s,t)),'trip|offer')));
    const parts=[['people','People'],['boats','Boats'],...(run?[['money','Payments']]:[]),...(SchoolRecord.signsOff(t)?[['miles','Sign off']]:[])],seg=el('div','','switch schoolSeg');
    if(!parts.some(x=>x[0]===part))part='people';
    seg.setAttribute('role','group');seg.setAttribute('aria-label','Parts of this trip');
    for(const [k,name] of parts){const b=keyed(button(name,()=>{part=k;draw()}),'part|'+k);b.setAttribute('aria-pressed',String(k===part));seg.append(b)}
    nodes.push(seg,...({people:peoplePart,boats:boatsPart,money:moneyPart,miles:SchoolRecord.milesPart})[part](s,t,run));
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
    who.append(...free.map(p=>new Option(p.name+' · '+roleNames(p.roles),p.id)));select.append(new Option('Waiting list',''));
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
    const o=t.offer,form=el('form',''),go=el('button','Save','primary'),list=el('div','','schoolBoats'),leaders=leadersOf(s);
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
  return {tripPage,lines,actions,waits,part:to=>{part=to}};
})();
