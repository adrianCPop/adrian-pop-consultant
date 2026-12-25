'use strict';
// Where you are: the list of trips, one trip, one leg, the logbook, the passport or the settings.
const Shell=(()=>{
  let section='journey',leg='analysis',settings=false,opened=null,restoring=false,last='';
  const day=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  // Someone's whole account and the offline archive have no shared room: a map and a list of legs instead.
  const plain=()=>!!archive||!!viewing&&!viewing.adventure;
  const tripId=()=>viewing?.adventure||$('tripFilter')?.value||'';
  const page=()=>settings?'settings':School.visible()?'school':Passport.visible()?($('logbookPage').hidden?'passport':'logbook'):!$('replayView').hidden?'leg':tripId()?'trip':'trips';

  // One attribute decides what is on screen. The browser's Back button follows the same steps.
  function sync(quiet=false){
    const now=page(),root=$('dashboard');
    root.dataset.page=now;root.toggleAttribute('data-plain',plain());root.toggleAttribute('data-offline',!!archive);
    $('settingsPage').hidden=now!=='settings';
    for(const [id,on] of [['overviewTab',['trips','trip','leg']],['logbookTab',['logbook']],['passportTab',['passport']],['schoolTab',['school']],['accountTab',['settings']]])$(id)?.setAttribute('aria-pressed',String(on.includes(now)));
    const group=now==='leg'&&current&&!viewing?Passage.groupOf(current):null;
    $('goBack').hidden=!(now==='leg'||now==='trip'&&(!viewing?.adventure||!!user));
    const up=now==='leg'?viewing?.adventure?viewing.name:group?.name||'Trips':'Trips';
    $('goBack').replaceChildren(Icon.of('back'),el('span',up));$('goBack').title='Back to '+up;
    if(now==='leg'){legTabs();chips()}
    const state={page:now,trip:now==='trip'?tripId():null,leg:now==='leg'&&current?[current.source,current.trip]:null,...(now==='school'?{school:School.at()}:{})},key=JSON.stringify(state);
    if(quiet||key===last)return;
    if(last)BigMap.close(false); // Another page: its map goes with it.
    const first=!last;last=key;
    if(!restoring)history[first?'replaceState':'pushState']({deckfin:state},'');
    if(!first)scrollTo?.({top:0});
  }
  // Opening a voyage shows the page first and reads the track after. It is one step back, not two.
  const settle=()=>{if(last&&!busy)sync()};
  function leave(){settle();settings=false;School.hide()}
  async function home(){leave();$('tripFilter').value='';wantedTrip=null;await showOverview(true);
    // A device may have sent a voyage since. Look again without holding up the list.
    const before=JSON.stringify(trips);await loadTrips();
    if(JSON.stringify(trips)!==before&&page()==='trips')await loadOverview();
  }
  async function trip(id,at){
    leave();if(at){section=at;opened=id}
    wantedTrip=id;await showOverview(true);
  }
  async function voyage(t){if(stays(t))return false;leave();showOverview(false);if(!same(current,t))await select(t);settle()}
  function back(){
    if(page()==='leg'){
      const id=viewing?.adventure||Passage.groupOf(current)?.id;
      return id?trip(id):home();
    }
    if(viewing?.adventure){location.assign(location.pathname+'?view=mine');return}
    return home();
  }
  window.addEventListener('popstate',async e=>{
    if(!document.querySelector('dialog[open]')&&BigMap.stepped())return;
    const to=e.state?.deckfin;if(!to)return;
    // Back closes what is open on top first.
    const top=[...document.querySelectorAll('dialog[open]')].at(-1);
    if(top||Cinema.visible()){if(top)top.close();else Cinema.close();history.pushState({deckfin:JSON.parse(last),...(BigMap.isOpen()?{map:true}:{})},'');return}
    restoring=true;
    try{
      if(to.page==='settings')account();
      else if(to.page==='school')await School.show(to.school);
      else if(to.page==='logbook'||to.page==='passport'){leave();await Passport.show(to.page)}
      else if(to.page==='leg'&&to.leg){const t=[...trips,...(localRecord?[localRecord]:[])].find(t=>t.source===to.leg[0]&&t.trip===to.leg[1]);if(!t)await home();else if(await voyage(t)===false)history.pushState({deckfin:JSON.parse(last)},'')}
      else if(to.page==='trip'&&!viewing?.adventure)await trip(to.trip);
      else if(viewing?.adventure)await showOverview(true);
      else await home();
    }catch(err){msg(err)}finally{restoring=false}
  });

  // The other legs of the same trip, one tap away.
  let known=null;
  function chips(){
    const id=viewing?.adventure||(current&&Passage.groupOf(current)?.id),legs=id?trips.filter(t=>viewing?.adventure||Passage.groupOf(t)?.id===id).sort((a,b)=>a.latest-b.latest):[];
    $('legChips').hidden=!legs.length;
    $('legChips').replaceChildren(...legs.map((t,i)=>{const b=button('Leg '+(Itinerary.place(known,t)??i+1),()=>voyage(t)),on=!!same(t,current);b.setAttribute('aria-pressed',String(on));b.title=label(t).title;return b}),...(legs.length?[button('Whole trip',back)]:[]));
  }

  // Trip page -------------------------------------------------------------------
  function show(name){
    section=name;$('overview').dataset.section=name;
    for(const b of $('tripTabs').children)b.setAttribute('aria-pressed',String(b.dataset.section===name));
    if(name==='journey'){drawAtlas();Route.draw()}
  }
  // A plan opens on what is left to prepare, a sailed trip on its journey.
  function room(r){
    const ahead=!!r?.planned&&!r.legs.length&&!r.manual.length;
    $('overview').toggleAttribute('data-planned',ahead);
    $('tripMore').hidden=!r||r.access!=='owner'||!!viewing;
    $('tripTabs').firstElementChild.textContent=ahead?'Route':'Journey';
    known=r;if(page()==='leg')chips();
    if(!r){Route.load(null);return}
    if(opened!==r.id){opened=r.id;section=ahead?'prepare':'journey'}
    if(ahead&&section==='memories')section='prepare';
    show(section);Route.load(r);Expenses.row(r);
    const w=ahead?Planner.when({start:r.planned.start,end:r.planned.end}):null;
    $('roomWhen').hidden=!w;if(w)Planner.badge($('roomWhen'),w);
    if($('roomScene').dataset.of!==r.name){$('roomScene').dataset.of=r.name;$('roomScene').replaceChildren(Scene.of(r.name))}
    people(r);Prepare.hub(r,$('prepareHub'));School.room(r);
    const acts=Planner.acts(r.id)||Adventures.acts.get(r.id);
    for(const [id,act] of [['moreGpx','gpx'],['moreEdit','edit'],['moreCopy','copy']]){$(id).hidden=!acts?.[act];$(id).onclick=()=>Promise.resolve(acts[act]()).catch(msg)}
    $('legAdd').hidden=r.access!=='owner';
    $('addGpxLeg').hidden=!acts?.gpx||r.access!=='owner';$('addGpxLeg').onclick=$('moreGpx').onclick;
    art.set(r.id,r);
  }
  const STATUS={active:'Has access',pending:'Invited, link not opened yet',expired:'Invitation expired',disabled:'Account disabled'};
  function people(r){
    const members=r.members||[],used=new Set(),rows=[];
    for(const name of r.crew){
      const m=members.find(m=>m.name===name&&!used.has(m));if(m)used.add(m);
      rows.push([name,m?STATUS[m.status]:r.access==='owner'&&r.named&&name!==r.ownerName?'Not invited yet':'']);
    }
    for(const m of members)if(!used.has(m))rows.push([m.name,(m.access==='guest'?'Guest, can only look · ':'')+STATUS[m.status]]);
    $('peopleCount').textContent=rows.length?' · '+rows.length:'';
    $('tripPeople').replaceChildren(...rows.map(([name,info])=>{
      const line=el('li',''),face=el('span',name.trim().split(/\s+/).map(s=>Array.from(s)[0]).slice(0,2).join('').toUpperCase(),'crewFace'),text=el('div','');
      face.setAttribute('aria-hidden','true');text.append(el('strong',name));if(info)text.append(el('small',info));
      line.append(face,text);return line;
    }));
    if(!rows.length)$('tripPeople').append(el('li','Nobody is on the crew list yet.','hint'));
  }

  // Trips -----------------------------------------------------------------------
  const art=new Map();
  const picture=r=>{
    const img=el('img','');img.alt='';img.loading='lazy';img.src='api/photo?'+new URLSearchParams({id:r.cover,size:'full'});
    if(r.coverPosition)img.style.objectPosition=r.coverPosition.map(v=>v+'%').join(' ');return img;
  };
  // The photo the crew chose takes the place of the drawing.
  const cover=(box,r)=>{if(r.cover)box.querySelector('.scene_')?.replaceWith(picture(r))};
  // The shape of the route, for a trip without a cover photo.
  function sketch(legs){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),paths=legs.map(l=>l.points.filter((_,i,a)=>i%Math.ceil(a.length/60)===0||i===a.length-1).map(p=>proj(p.lat,p.lon)));
    const all=paths.flat(),x=all.map(p=>p[0]),y=all.map(p=>p[1]),l=Math.min(...x),t=Math.min(...y),size=Math.max(Math.max(...x)-l,(Math.max(...y)-t)*2,1e-7);
    svg.setAttribute('viewBox','-8 -8 116 66');svg.setAttribute('class','sketch');svg.setAttribute('aria-hidden','true');
    const dx=(size-(Math.max(...x)-l))/2,dy=(size/2-(Math.max(...y)-t))/2;
    paths.forEach(p=>{
      const n=document.createElementNS(ns,'polyline');
      n.setAttribute('points',p.map(([a,b])=>((a-l+dx)/size*100).toFixed(1)+','+((b-t+dy)/size*100).toFixed(1)).join(' '));
      svg.append(n);
    });
    return svg;
  }
  function read(id,owner=null){
    const key=owner?owner+' '+id:id;
    if(!art.has(key))art.set(key,api('adventure?'+new URLSearchParams({...(owner?{owner}:{}),id})).catch(()=>{art.delete(key);return null}));
    return art.get(key);
  }
  async function dress(id,tile,facts,owner=null){
    const r=await read(id,owner);if(!r||!tile.isConnected)return;
    cover(tile.querySelector('.tileArt'),r);facts(r);
  }
  const plural=(n,one)=>n+' '+one+(n===1?'':'s');
  function tile(name,when,info,open){
    const b=button('',open);b.className='tripTile';
    const top=el('span','','tileArt');top.append(Scene.of(name));
    b.append(top,el('strong',name),el('span',when,'tileWhen'),el('small',info));return b;
  }
  // A trip someone shared: the same card as your own, with who shared it.
  function sharedTile(a){
    const dates=a.start?a.end&&a.end!==a.start?day.formatRange(Date.parse(a.start),Date.parse(a.end)):day.format(Date.parse(a.start)):'';
    const t=tile(a.name,dates,'',()=>{location.assign(location.pathname+'?view='+encodeURIComponent(Together.viewKey(a)))}),by=el('span','Shared by '+a.ownerName+(a.access==='guest'?' · you can look':''),'tileBy');
    if(!dates)t.querySelector('.tileWhen').remove();t.querySelector('small').replaceChildren(by);
    if(a.planned){const badge=el('span','','planWhen');const w=Planner.when({start:a.start,end:a.end});Planner.badge(badge,w.state==='past'?{...w,text:'Ended'}:w);t.querySelector('.tileArt').append(badge)}
    dress(a.id,t,r=>{
      const legs=r.legs.length+r.manual.length;
      if(legs)t.querySelector('small').append(' · '+plural(legs,'leg'));
      if(a.planned&&r.prepare?.length)t.append(Planner.ready(r.prepare,el('span','','readyLine')));
    },a.owner).catch(()=>{});
    return t;
  }
  function list(rows){
    if(!$('tripGrid')||page()!=='trips')return;
    Route.near(rows);
    const groups=new Map(),single=[];
    for(const row of rows){
      const log=Passage.logOf(row.trip),id=log?.sailingTrip?.id,l={...row,log,miles:Activity.segment(row.points,0,row.points.length-1).distance};
      if(!id)single.push(l);else if(groups.has(id))groups.get(id).push(l);else groups.set(id,[l]);
    }
    const sorted=[...groups].map(([id,legs])=>[id,legs.sort((a,b)=>a.points[0].ts-b.points[0].ts)]).sort((a,b)=>b[1][0].points[0].ts-a[1][0].points[0].ts);
    $('tripGrid').replaceChildren(...sorted.map(([id,legs])=>{
      const a=legs[0].points[0].ts,b=Math.max(...legs.map(l=>l.points.at(-1).ts)),gps=legs.reduce((s,l)=>s+l.miles,0),boat=legs[0].log.boat;
      const text=n=>[plural(n,'leg'),boat].filter(Boolean).join(' · '),total=el('span','','tileMiles'),miles=n=>total.replaceChildren(el('b',n.toFixed(0)),'NM');
      const t=tile(legs[0].log.sailingTrip.name,date(a)===date(b)?day.format(a):day.formatRange(a,b),text(legs.length),()=>trip(id));miles(gps);t.append(total);
      t.dataset.trip=id;t.querySelector('.tileArt').append(sketch(legs));
      if(!plain())dress(id,t,r=>{t.querySelector('small').textContent=text(r.legs.length+r.manual.length);miles(gps+r.manual.reduce((s,l)=>s+l.miles,0))}).catch(()=>{});
      return t;
    }));
    $('sailedHead').hidden=!sorted.length;
    const shared=viewing||archive?[]:user?.adventures||[];
    const cards=shared.map(a=>({a,node:sharedTile(a)})),put=(want,box)=>{
      const list=cards.filter(x=>!!x.a.planned===want).sort((x,y)=>want?(x.a.start||'9').localeCompare(y.a.start||'9'):(y.a.start||'').localeCompare(x.a.start||''));
      $(box).replaceChildren(...list.map(x=>x.node));return list.length;
    };
    $('sharedPlans').hidden=!put(true,'sharedAhead');$('sharedTrips').hidden=!put(false,'sharedGrid');
    // Samples and simulations never count, but they can still be opened.
    const samples=[...trips.filter(t=>!['GPX','Device'].includes(label(t).kind)),...(localRecord?[localRecord]:[])];
    $('singleTrips').hidden=!single.length&&!samples.length;
    $('groupSingles').hidden=!single.length||!!viewing||!!archive;$('groupSingles').onclick=()=>Planner.open(null,null,{id:crypto.randomUUID(),name:'',fresh:true});
    $('singleList').replaceChildren(...single.sort((a,b)=>b.points[0].ts-a.points[0].ts).map(l=>{
      const b=button('',()=>voyage(l.trip));b.className='singleRow';
      b.append(el('strong',label(l.trip).title),el('small',day.format(l.points[0].ts)+' · '+l.miles.toFixed(2)+' NM'),Icon.of('next'));return b;
    }),...samples.map(t=>{
      const b=button('',()=>voyage(t));b.className='singleRow';
      b.append(el('strong',label(t).title),el('small',t===localRecord?'Only on this device, until you close the page':label(t).kind+' · not counted'),Icon.of('next'));return b;
    }));
    $('firstTrip').hidden=!!(sorted.length||shared.length||single.length||samples.length||viewing||archive||Planner.acts());
    $('paperTrips').hidden=plain();
  }

  // Leg page --------------------------------------------------------------------
  function legTab(name){
    leg=name;$('replayView').dataset.leg=name;
    for(const b of $('legTabs').children)b.setAttribute('aria-pressed',String(b.dataset.leg===name));
    const form=!$('seaLog').hidden;
    if(name==='details'&&!form)document.querySelector('[data-panel="seaLog"]').click();
    if(name!=='details'&&form)document.querySelector('[data-panel="timeline"]').click();
    if(name==='charts'&&points.length)drawChart();
  }
  function legTabs(){
    const has={moments:!$('debrief').hidden||!$('legPhotos').hidden,details:!document.querySelector('[data-panel="seaLog"]').hidden};
    for(const b of $('legTabs').children)b.hidden=has[b.dataset.leg]===false;
    if(has[leg]===false)legTab('analysis');
  }

  // Add -------------------------------------------------------------------------
  function add(only){
    $('addDialog').toggleAttribute('data-logbook',only==='logbook');
    $('addTitle').textContent=only==='logbook'?'Add to your logbook':'What do you want to add?';
    $('addDialog').showModal();
  }
  function account(){
    settle();Passport.hide();School.hide();stop();views.hidden=$('replayView').hidden=true;settings=true;sync();Ai.settings();
  }
  function mount(){
    $('goBack').onclick=()=>Promise.resolve(back()).catch(msg);
    // A menu opens under its own button and stays on the screen. It closes after a choice, a tap elsewhere or Escape.
    const menus=[...document.querySelectorAll('details.menu')];
    for(const m of menus){
      const box=m.querySelector('div');
      m.addEventListener('toggle',()=>{
        box.style.translate='';if(!m.open)return;
        for(const x of menus)if(x!==m)x.open=false;
        const r=box.getBoundingClientRect(),over=Math.max(0,r.right-(document.documentElement.clientWidth-12)),under=Math.max(0,12-r.left);
        if(over||under)box.style.translate=(under-over)+'px 0';
      });
      box.addEventListener('click',e=>{if(e.target.closest('button'))m.open=false});
    }
    document.addEventListener('pointerdown',e=>{for(const m of menus)if(m.open&&!m.contains(e.target))m.open=false});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const m of menus)if(m.open){m.open=false;m.querySelector('summary').focus()}});
    $('accountTab').onclick=account;
    $('addAny').onclick=()=>add();$('addLog').onclick=()=>add('logbook');$('addFirst').onclick=()=>add();
    $('closeAdd').onclick=()=>$('addDialog').close();
    // The choice opens its own form or file picker; this one steps aside.
    for(const n of $('addDialog').querySelectorAll('.choice')){
      const input=n.querySelector('input');
      (input||n).addEventListener(input?'change':'click',()=>$('addDialog').close());
      if(n.dataset.to==='logbook')(input||n).addEventListener(input?'change':'click',()=>{if($('logbookPage').hidden)Passport.show('logbook').catch(msg)});
    }
    $('toLogbook').onclick=()=>$('logbookTab').click();
    for(const b of $('tripTabs').children)if(b.id!=='memoriesTab')b.onclick=()=>show(b.dataset.section);
    // On a phone the tabs sit low on the first screen: a press brings what it opened into view.
    const reach=()=>{if($('player').getBoundingClientRect().top>innerHeight/2)$('player').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
    for(const b of $('legTabs').children)b.onclick=e=>{legTab(b.dataset.leg);if(e.isTrusted)reach()};
    // Boat and crew, a crew moment or a logbook entry all open the same form.
    document.querySelector('[data-panel="seaLog"]').addEventListener('click',()=>{if(leg!=='details')legTab('details')});
    // Moments and Details come and go with the voyage and the trip it belongs to.
    const watch=new MutationObserver(()=>{if(page()==='leg')legTabs()});
    for(const n of [$('debrief'),$('legPhotos'),document.querySelector('[data-panel="seaLog"]')])watch.observe(n,{attributes:true,attributeFilter:['hidden']});
    $('replayView').dataset.leg=leg;$('overview').dataset.section=section;
    document.addEventListener('click',e=>{for(const m of document.querySelectorAll('details.menu[open]'))if(!m.contains(e.target)||e.target.closest('.menu>div button'))m.open=false});
  }
  // True when the person is on this page because they went there. The leg on screen when the app starts is only where it starts,
  // until someone opens or picks a leg themselves.
  let own=false;
  const picked=()=>{own=true},chose=where=>page()===where&&(where!=='leg'||own);
  return {mount,account,sync,settle,room,list,show,trip,home,voyage,leave,page,chose,picked,forget:id=>art.delete(id),cover};
})();
