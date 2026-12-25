'use strict';
// The logbook: every trip once, with its recordings, typed legs and passages inside it.
const Logbook=(()=>{
  const P=typeof document==='undefined'?require('./passport.js'):Passport;
  const day=ms=>new Date(ms).toISOString().slice(0,10),last=l=>l.endDate||(l.end?day(l.end):l.date);
  const only=l=>!!l.row?.passageOnly,apart=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
  const same=(a,b)=>a.trim().toLowerCase()===b.trim().toLowerCase();
  function trips(legs){
    const all=new Map(),add=(id,title,l)=>{
      const t=all.get(id)||{id,title,adventure:l.adventure||null,items:[],start:l.date,end:last(l),boat:l.boat,boatModel:l.boatModel};
      t.items.push(l);if(l.aboard)t.boat||=l.boat;t.boatModel||=l.boatModel;all.set(id,t);return t;
    };
    const widen=(t,l)=>{if(!l.aboard)return;if(l.date<t.start)t.start=l.date;if(last(l)>t.end)t.end=last(l)};
    const alone=l=>{const t=add(l.leg,l.from&&same(l.from,l.to)?l.from:l.title,l);widen(t,l)};
    for(const l of legs){
      if(l.past&&!l.counts||l.covered)continue;
      if(l.adventure)widen(add('a'+l.adventure.owner+l.adventure.id,l.adventure.name,l),l);else alone(l);
    }
    // A logbook line for days already on record belongs to that trip and adds nothing to it.
    for(const l of legs.filter(l=>l.past&&!l.counts&&!only(l))){
      // The trip whose own counted sailing covers those days, not one that merely spans them.
      const host=[...all.values()].filter(t=>t.items.some(i=>i.counts&&i.aboard&&i.date<=last(l)&&last(i)>=l.date)).sort((a,b)=>!!b.adventure-!!a.adventure)[0];
      if(host)host.items.push(l);else alone(l);
    }
    // A recording made on a logged trip belongs to that trip: it draws the route and adds nothing.
    for(const l of legs.filter(l=>l.covered)){
      const host=[...all.values()].find(t=>t.items.some(i=>i.leg===l.covered));
      if(host){host.items.push(l);host.route||=l.adventure||null}else alone(l);
    }
    // A passage is a detail of the trip it was sailed on. Logbook dates can be a few days apart.
    for(const l of legs.filter(l=>l.past&&!l.counts&&only(l))){
      const far=t=>Math.max(0,apart(l.date,t.start),apart(t.end,last(l))),mine=t=>!l.boat||!t.boat||same(l.boat,t.boat);
      const host=[...all.values()].filter(t=>far(t)<=(mine(t)?3:0)).sort((a,b)=>mine(b)-mine(a)||far(a)-far(b))[0];
      if(host)host.items.push(l);else alone(l);
    }
    for(const t of all.values()){
      const n=P.totals(t.items),seen=new Map(),roles=t.items.filter(l=>l.aboard&&l.counts).map(l=>l.role);
      for(const l of t.items.filter(l=>l.aboard))for(const p of l.crew)if(!seen.has(p.id)||!seen.get(p.id).role)seen.set(p.id,p);
      Object.assign(t,{sailed:t.items.some(l=>l.aboard&&l.counts),miles:n.total,recorded:n.recorded,logged:n.logged,days:n.days,people:[...seen.values()],role:['Skipper','Watch leader','Crew'].find(r=>roles.includes(r))||t.items[0].role});
      t.items.sort((a,b)=>only(a)-only(b)||a.start-b.start);
    }
    return [...all.values()].sort((a,b)=>b.start.localeCompare(a.start));
  }
  function headline(legs){
    const n=P.totals(legs),list=trips(legs);
    return {...n,trips:list.filter(t=>t.sailed&&(t.miles>0||t.days>0)).length,skipperDays:P.totals(legs.filter(l=>l.role==='Skipper')).days};
  }
  function years(legs){
    const out=[];
    for(const t of trips(legs)){
      const y=t.start.slice(0,4);let g=out.find(x=>x.year===y);
      if(!g)out.push(g={year:y,trips:[],miles:0,days:0,sailed:0});
      g.trips.push(t);g.miles+=t.miles;g.sailed+=t.sailed&&(t.miles>0||t.days>0)?1:0;
    }
    // Two trips on one day are still one sailing day.
    for(const g of out)g.days=P.totals(g.trips.flatMap(t=>t.items)).days;
    return out;
  }
  // What keeps the figures from being complete, each with one way to settle it.
  function review(legs){
    const paper=legs.filter(l=>l.past&&!only(l)),list=trips(legs);
    return {
      overlap:paper.filter(l=>!l.counts&&l.sameDays&&!l.row.included).map(l=>({leg:l,trip:list.find(t=>t.items.includes(l))})),
      unconfirmed:legs.filter(l=>l.aboard&&!l.covered&&!l.log&&!l.past&&!l.kept&&(l.distance>0||l.manual)),
      noDays:[...paper.filter(l=>l.counts&&!l.log.days),...legs.filter(l=>!l.past&&l.counts&&l.log&&!l.log.days)],
      noPeople:paper.filter(l=>l.counts&&!l.crew.length)
    };
  }
  // Mileage per trip as an RYA application lists it: tidal or not, and what is still missing.
  function mileage(legs){
    const rows=trips(legs).filter(t=>t.sailed&&t.miles>0).map(t=>{
      const tidal=t.items.filter(l=>l.aboard&&l.counts&&l.log?.tidal).reduce((s,l)=>s+P.totals([l]).total,0);
      return {year:t.start.slice(0,4),boat:[t.boat,t.boatModel].filter(Boolean).join(' – ')||t.title,miles:t.miles,tidal,mark:tidal<.005?'No':Math.abs(tidal-t.miles)<.005?'Yes':'Partly'};
    }).reverse();
    const total=rows.reduce((s,r)=>s+r.miles,0),tidal=rows.reduce((s,r)=>s+r.tidal,0);
    return {rows,total,tidal,other:total-tidal};
  }
  const pure={trips,headline,years,review,mileage};
  if(typeof document==='undefined')return pure;

  // Page ------------------------------------------------------------------------
  const ROLES=['Instructor','Skipper','Crew'],whole=v=>Math.round(v).toLocaleString('en-US');
  const short=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}),data=()=>Passport.data();
  const range=t=>t.start===t.end?short.format(Date.parse(t.start)):short.formatRange(Date.parse(t.start),Date.parse(t.end));
  const plural=(n,one)=>n+' '+one+(n===1?'':'s');
  const cell=(name,value_,unit='')=>{const n=el('div','');n.append(el('small',name),el('b',value_));if(unit)n.append(el('em',' '+unit));return n};
  // Every mile once, large, with how much of it each source holds.
  function tiles(target){
    const h=headline(data().legs),total=el('div','','odometer'),sum=el('p','','odoTotal'),split=el('div','','split'),figures=el('div','','figs3');
    sum.append(el('b',whole(h.total)),el('em','NM'));
    for(const v of [h.logged,h.recorded]){const i=el('i','');i.style.flex=String(Math.max(v,.0001));split.append(i)}
    total.append(el('small','All miles, each counted once'),sum,split,el('small',whole(h.logged)+' from logbook + '+whole(h.recorded)+' by GPS'));
    figures.append(cell('Trips',String(h.trips)),cell('Sea days',String(h.days)),cell('As skipper',String(h.skipperDays),'days'),cell('At night',String(Math.round(h.night)),'h'));
    target.replaceChildren(total,figures);
  }
  // The same total in one line, for the Passport.
  function line(target){
    const h=headline(data().legs),first=data().legs.filter(l=>l.counts&&l.aboard).map(l=>l.date).sort()[0];
    target.replaceChildren(el('b',whole(h.total)+' NM'),' on '+plural(P.boats(data().legs).length,'boat')+(first?' since '+first.slice(0,4):''));
  }
  // Typed legs that wait for the person's own yes before they count.
  const waits=t=>t.items.filter(l=>l.aboard&&l.manual&&!l.log&&!l.past&&!l.kept).reduce((s,l)=>s+l.typed.miles,0);
  function trip(t){
    const card=el('details','','tripCard'),head=el('summary',''),text=el('div','','tripText'),side=el('div','','tripMiles');
    card.dataset.trip=t.id;
    text.append(el('small',range(t)),el('strong',t.title),el('span',[t.boat,t.boatModel].filter(Boolean).join(' · ')));
    if(t.people.length)text.append(el('span',t.people.map(p=>p.name+(p.role&&p.role!=='Crew'?' ('+p.role.toLowerCase()+')':'')).join(', '),'tripPeople'));
    const open_=waits(t);if(open_)text.append(el('span',whole(open_)+' NM not confirmed yet · Review','notYet'));
    side.append(el('b',whole(t.miles)+' NM'),el('span',[t.role==='Skipper'?'Skipper':t.role,t.days?plural(t.days,'day'):''].filter(Boolean).join(' · ')),
      el('span',t.recorded&&t.logged?'GPS + logbook':t.recorded?'GPS':t.adventure?'Logbook leg':t.items.some(l=>l.covered)?'Logbook · route from GPS':'Logbook','origin'));
    head.append(text,side);card.append(head);
    const main=t.items.find(l=>l.past&&!only(l)&&l.counts),body=el('div','','tripBody');
    // A recorded trip takes new photos in Memories. What a line already holds is shown wherever the line stands, so no photo is ever out of reach.
    const lines=TripPhotos.known()?t.items.filter(l=>l.past):[],takes=lines.length?main||lines.find(l=>!only(l))||null:null,shots=lines.reduce((s,l)=>s+TripPhotos.count(l.leg),0);
    if(shots)text.append(el('span',plural(shots,'photo'),'tripHas'));
    if(main){
      body.append(people(main));
      if(main.row.notes)body.append(el('p',main.row.notes,'reflection'));
    }
    for(const l of [takes,...lines.filter(l=>l!==takes)]){
      if(!l)continue;
      const has=TripPhotos.count(l.leg),adds=l===takes&&(!t.adventure||has>0);
      if(adds||has)body.append(TripPhotos.strip(l,adds,l===takes?'':'Photos of '+l.title+', '+short.format(Date.parse(l.date))+' '+l.date.slice(0,4)));
    }
    if(t.route)body.append(button('Open the route on the map',()=>Shell.trip(t.route.id).catch(msg)));
    body.append(...t.items.map(l=>Passport.row(l,l!==main)));card.append(body);return card;
  }
  function people(l){
    const row=el('div','','aboard');
    if(l.crew.length){const names=el('ul','');names.append(...l.crew.map(p=>{const n=el('li',p.name);n.append(el('small',p.role));return n}));row.append(names)}
    row.append(button(l.crew.length?'Edit people':'+ Add people aboard',()=>openPeople(l)));return row;
  }
  const marked=(id,n)=>{n.dataset.mark=id;return n};
  function note(text,actions){const n=el('div','','reviewItem'),box=el('div','','actions');box.append(...actions);n.append(el('p',text),box);return n}
  function reviewBox(){
    const r=review(data().legs),items=[],mark=(l,change)=>Passport.savePast([{id:l.leg,version:l.version,row:{...l.row,...change}}]);
    for(const {leg,trip:t} of r.overlap)items.push(note('Your logbook line “'+leg.title+'”, '+whole(leg.row.miles)+' NM, covers the same days as '+(t?.adventure?t.title:'a recorded trip')+'. It is not added again.',
      [button('Yes, same trip',()=>mark(leg,{included:true})),...(apart(leg.row.start,leg.row.end)<=92?[button('Same trip, keep my figures',()=>mark(leg,{leads:true,included:false,separate:false}))]:[]),button('No, count both',()=>mark(leg,{separate:true,included:false}))]));
    // What a school confirmed and the person has not taken into their logbook yet. The school writes nothing here.
    for(const c of Passport.unlogged())items.push(marked(c.id,note(c.school+' confirmed '+c.miles+' NM for you on '+(c.trip.name||'a trip')+(c.trip.start?', '+range({start:c.trip.start,end:c.trip.end||c.trip.start})+' '+c.trip.start.slice(0,4):'')+': '+plural(c.days,'sea day')+' as '+c.role.toLowerCase()+', by '+c.by+'. '+(Passport.sameTrip(c).length?'You logged these days already. If it is the same trip, mark your line: the miles are then counted once.':'It is not in your logbook yet.')+' A confirmation from an instructor is not an RYA certificate.',
      [...Passport.sameTrip(c).slice(0,3).map(l=>button('It is my trip: '+l.title+', '+whole(l.row.miles)+' NM',()=>Passport.markLine(l,c.id))),
       button(Passport.sameTrip(c).length?'Add as another trip':'Add to my logbook',()=>Passport.addConfirmed(c.id,true))])));
    if(r.unconfirmed.length)items.push(note(plural(r.unconfirmed.length,'entry').replace('entrys','entries')+' not confirmed by you yet: '+r.unconfirmed.slice(0,3).map(l=>l.title).join(', ')+(r.unconfirmed.length>3?'…':'')+'.',[button('Review first',()=>Passport.confirmLeg(r.unconfirmed[0]))]));
    if(r.noDays.length)items.push(note(plural(r.noDays.length,'entry').replace('entrys','entries')+' without sea days. They add miles but no days to your goal.',[button('Add days',()=>r.noDays[0].past?Passport.openPast(r.noDays[0]):Passport.confirmLeg(r.noDays[0]))]));
    const boats=Passport.lengths();
    // A course asks nothing about tides or the length of the boat.
    if(boats.length&&DeckLog.level(Passport.goal()).need.tidal)items.push(note('Boat length is missing on '+plural(boats.length,'trip')+', so tidal miles and skipper days under 24 m are not counted there.',[button('All under 24 m',Passport.confirmLengths),button('Enter a length',()=>Passport.openPast(boats[0],null,false,'boatLength'))]));
    if(r.noPeople.length)items.push(note(plural(r.noPeople.length,'trip')+' without people aboard.',[button('Add people',()=>openPeople(r.noPeople[0]))]));
    // The list is drawn again whenever the logbook is read: the keyboard stays on the question it was on.
    const on=document.activeElement?.closest?.('#reviewList [data-mark]'),at=on?[on.dataset.mark,[...on.querySelectorAll('button')].indexOf(document.activeElement)]:null;
    $('reviewList').replaceChildren(...items);$('logbookReview').hidden=!items.length;
    if(at)items.find(n=>n.dataset.mark===at[0])?.querySelectorAll('button')[at[1]]?.focus();$('reviewCount').textContent=String(items.length);
  }
  function draw(){
    if(!data()||$('logbookPage').hidden)return;
    const legs=data().legs,open=new Set([...$('history').querySelectorAll('details[open]')].map(n=>n.dataset.trip));
    tiles($('logbookTotals'));reviewBox();
    $('history').replaceChildren(...years(legs).map(g=>{
      const part=el('section','','logYear'),head=el('div','','sidehead');
      head.append(el('h3',g.year),el('span',whole(g.miles)+' NM · '+plural(g.days,'day')+' · '+plural(g.sailed,'trip')));
      part.append(head,...g.trips.map(t=>{const n=trip(t);n.open=open.has(t.id);return n}));return part;
    }));
    if(!legs.length)$('history').append(el('p','Add a trip from your paper logbook, import a GPX or join a trip to start your logbook.','hint'));
    known();
  }
  // People ----------------------------------------------------------------------
  function names(){
    const all=new Map();
    for(const l of data()?.legs||[])for(const p of l.crew)all.set(p.name.toLowerCase(),p.name);
    return [...all.values()].sort((a,b)=>a.localeCompare(b));
  }
  function known(){$('knownPeople').replaceChildren(...names().map(n=>new Option(n,n)))}
  function addPerson(box,p={name:'',role:'Crew'}){
    if(box.children.length>=30)return null;
    const line=el('div','','crewRow'),name=el('input',''),role=el('select','');
    name.maxLength=100;name.value=p.name;name.placeholder='Name';name.setAttribute('list','knownPeople');name.setAttribute('aria-label','Name of person aboard');
    role.append(...ROLES.map(r=>new Option(r,r)));role.value=p.role;role.setAttribute('aria-label','Their role');
    const remove=el('button','Remove');remove.type='button';remove.onclick=()=>line.remove();
    line.append(name,role,remove);box.append(line);return name;
  }
  const fill=(box,list)=>{box.replaceChildren();for(const p of list)addPerson(box,p)};
  const read=box=>[...box.children].map(n=>({name:n.querySelector('input').value.trim(),role:n.querySelector('select').value})).filter(p=>p.name);
  let editing=null;
  function openPeople(l){
    editing=l;known();
    $('peopleTitle').textContent=l.title;$('peopleWhen').textContent=[l.date===last(l)?l.date:l.date+' – '+last(l),l.boat,'You: '+l.role].filter(Boolean).join(' · ');$('peopleMsg').textContent='';
    fill($('peopleRows'),l.row.crew||[]);if(!$('peopleRows').children.length)addPerson($('peopleRows'));
    const there=()=>new Set(read($('peopleRows')).map(p=>p.name.toLowerCase())),chips=()=>$('peopleKnown').replaceChildren(...names().filter(n=>!there().has(n.toLowerCase())).slice(0,20).map(n=>{
      const b=el('button','+ '+n);b.type='button';b.onclick=()=>{const blank=[...$('peopleRows').children].find(r=>!r.querySelector('input').value.trim());blank?.remove();addPerson($('peopleRows'),{name:n,role:'Crew'});chips()};return b;
    }));
    chips();$('nextPeople').hidden=!next();
    if(!$('peopleDialog').open)$('peopleDialog').showModal();$('peopleRows').querySelector('input').focus();
  }
  const next=()=>review(data().legs).noPeople.find(l=>l.leg!==editing?.leg);
  async function savePeople(e){
    e.preventDefault();const more=e.submitter===$('nextPeople');$('peopleMsg').textContent='';$('peopleForm').inert=true;
    try{
      const l=editing;await Passport.savePast([{id:l.leg,version:l.version,row:{...l.row,crew:read($('peopleRows'))}}]);
      const follow=more&&next();
      if(follow)openPeople(follow);else $('peopleDialog').close();
      $('pastStatus').textContent='People saved. Only you can see them.';
    }catch(err){$('peopleMsg').textContent=err.message}finally{$('peopleForm').inert=false}
  }
  // The account's lifetime figures for the Adventures page.
  // Uses the figures already on the page. A late answer must not replace newer ones.
  async function lifetime(){return headline((data()||await Passport.load()).legs)}
  function mount(){
    $('peopleForm').onsubmit=savePeople;$('cancelPeople').onclick=()=>$('peopleDialog').close();
    $('addPerson').onclick=()=>addPerson($('peopleRows'))?.focus();
    $('pastPerson').onclick=()=>addPerson($('pastCrew'))?.focus();
  }
  // counted: what the targets accept, for the printed CV where they do not stand beside it.
  function ymTable(target,counted=null,goal=null){
    const m=mileage(data().legs),t=el('table',''),line=(cells,tag='td')=>{const r=el('tr','');r.append(...cells.map(c=>el(tag,String(c))));return r},nm=v=>whole(v)+' NM';
    t.append(line(['Year','Boat','Miles','Tidal'],'th'),...m.rows.map(r=>line([r.year,r.boat,whole(r.miles),r.mark==='Partly'?'Partly · '+whole(r.tidal):r.mark])),line(['','Total',whole(m.total),whole(m.tidal)+' tidal'],'th'));
    const sum=el('ul','','ymSum');
    // On the page the targets stand right above, so only the split of these trips is said here.
    sum.append(...[['Tidal',nm(m.tidal)],['Non-tidal',nm(m.other)],...(counted?DeckLog.targets(goal).filter(([,k])=>k==='miles'||k==='tidal').map(([,k,max])=>[k==='miles'?'Still to sail':'Tidal still to sail · under 24 m',counted[k]<max?nm(max-counted[k])+' of '+max.toLocaleString('en-US'):'Done']):[])].map(([k,v])=>{const n=el('li','');n.append(el('small',k),el('b',v));return n}));
    target.replaceChildren(sum,t);
    return m;
  }
  return {...pure,ymTable,mount,draw,tiles,line,fill,read,known,openPeople,lifetime,busy:()=>$('peopleDialog').open};
})();
if(typeof module!=='undefined')module.exports=Logbook;
