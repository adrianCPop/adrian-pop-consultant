'use strict';
// One person's sailing experience. The service decides what counts, this file presents it.
const Passport=(()=>{
  const rad=Math.PI/180,only=l=>!!l.row?.passageOnly,passageNM=l=>only(l)?l.row.miles:l.distance||l.confirmed;
  const near=(a,b)=>60*Math.hypot(a[0]-b[0],(((a[1]-b[1]+540)%360)-180)*Math.cos(a[0]*rad))<=1;
  const counted=legs=>legs.filter(l=>l.aboard&&(l.distance>0||l.confirmed>0||l.counts&&l.log?.days>0));
  // The person's own figure wins over GPS, unless they only differ by rounding.
  const sailed=l=>l.confirmed>0&&Math.abs(l.confirmed-l.distance)>.006?l.confirmed:l.distance||l.confirmed,once=l=>l.counts?1:0; // A second recording adds hours, not a voyage.
  function totals(legs){
    const rows=counted(legs),days=new Map();
    for(const l of rows)for(const [d,nm] of Object.entries(l.days))days.set(d,(days.get(d)||0)+nm);
    const sum=k=>rows.reduce((s,l)=>s+l[k],0);
    return {voyages:rows.reduce((s,l)=>s+once(l),0),miles:sum('distance'),total:rows.reduce((s,l)=>s+sailed(l),0),recorded:rows.filter(l=>l.distance>0).reduce((s,l)=>s+sailed(l),0),logged:rows.filter(l=>!(l.distance>0)).reduce((s,l)=>s+sailed(l),0),confirmed:rows.reduce((s,l)=>s+l.confirmed,0),hours:sum('elapsed')/3600000,night:sum('nightMs')/3600000,
      days:[...days.values()].filter(nm=>nm>=1).length+rows.filter(l=>l.log&&(l.past||!Object.keys(l.days).length&&(l.manual||l.kept))).reduce((s,l)=>s+l.log.days,0),best:[...days].sort((a,b)=>b[1]-a[1])[0]||null};
  }
  // The picture of a boat is the cover of the latest trip sailed on it. A logged trip has no trip of its own: its recordings
  // are its route, and the trip made of them has the cover. Without any cover, a photo the person keeps on a logged trip (shots).
  function boats(legs,shots=[]){
    const all=new Map(),routes=new Map(),kept=new Map();
    const key=l=>l.boat.trim().toLowerCase()+'|'+l.boatModel.trim().toLowerCase();
    // The person's own recording of a logged trip comes before one a friend shared of the same days.
    for(const mine of [true,false])for(const l of legs)if(l.covered&&!!l.own===mine&&l.adventure?.cover&&!routes.has(l.covered))routes.set(l.covered,l.adventure.cover);
    for(const p of shots)if(!kept.has(p.trip))kept.set(p.trip,p.id);
    for(const l of counted(legs)){
      if(!l.boat)continue;
      const id=key(l),b=all.get(id)||{name:l.boat,model:l.boatModel,length:l.boatLength,miles:0,voyages:0,cover:null,shot:null,last:'',coverAt:'',shotAt:''};
      const at=String(l.date||''),cover=l.adventure?.cover||routes.get(l.leg)||null;
      b.miles+=sailed(l);b.voyages+=once(l);if(at>b.last)b.last=at;
      if(cover&&(!b.cover||at>=b.coverAt)){b.cover=cover;b.coverAt=at}
      all.set(id,b);
    }
    // A photo kept on any logged trip of the boat will do, also one on a trip that counts nothing by itself.
    for(const l of legs){
      const b=l.past&&l.aboard&&l.boat?all.get(key(l)):null,shot=kept.get(l.leg),at=String(l.date||'');
      if(b&&shot&&(!b.shot||at>=b.shotAt)){b.shot=shot;b.shotAt=at}
    }
    // The boat sailed last comes first.
    return [...all.values()].sort((a,b)=>b.last.localeCompare(a.last)||b.miles-a.miles);
  }
  function crew(legs){
    const all=new Map();
    for(const l of counted(legs))for(const p of l.crew){
      const c=all.get(p.id)||{name:p.name,miles:0,voyages:0,roles:[]};c.miles+=sailed(l);c.voyages+=once(l);if(p.role&&!c.roles.includes(p.role))c.roles.push(p.role);all.set(p.id,c);
    }
    return [...all.values()].sort((a,b)=>b.miles-a.miles||a.name.localeCompare(b.name));
  }
  function records(legs){
    const rows=counted(legs),top=k=>rows.reduce((m,l)=>l[k]>0&&(!m||l[k]>m[k])?l:m,null);
    const long=[...rows.filter(l=>l.distance>0||l.manual),...legs.filter(l=>only(l)&&l.row.miles)].reduce((m,l)=>!m||passageNM(l)>passageNM(m)?l:m,null);
    return {longest:long,fastest:top('peak'),time:top('elapsed'),night:rows.some(l=>l.nightMs)?top('nightMs'):null};
  }
  // Where voyages began and ended. Stops within a mile are one place.
  function stops(legs,places){
    const list=places.map(p=>({place:p,at:[p.lat,p.lon],visits:new Set(),hint:''}));
    // A recording inside a logged trip adds no miles, but its harbours were visited.
    for(const l of [...counted(legs),...legs.filter(l=>l.covered&&l.aboard)])for(const [at,text] of [[l.startAt,l.from],[l.endAt,l.to]]){
      if(!at)continue;
      let s=list.find(x=>near(x.at,at));
      if(!s){s={place:null,at,visits:new Set(),hint:''};list.push(s)}
      s.visits.add(l.leg);s.hint||=text;
    }
    return list.filter(s=>s.visits.size).sort((a,b)=>b.visits.size-a.visits.size);
  }
  function adventures(legs){
    const all=new Map();
    for(const l of counted(legs)){
      if(!l.adventure)continue;
      const id=l.adventure.owner+l.adventure.id,a=all.get(id)||{...l.adventure,start:l.start,end:l.end,miles:0,voyages:0};
      a.start=Math.min(a.start,l.start);a.end=Math.max(a.end,l.end);a.miles+=sailed(l);a.voyages+=once(l);all.set(id,a);
    }
    return [...all.values()].sort((a,b)=>b.start-a.start);
  }
  const status=l=>only(l)?'Passage only · no added mileage':l.covered?'Route only · no added mileage':l.past?(l.counts?'Logged by you':l.row?.included?'Same trip, not added again':'Same days as a recorded trip'):l.kept&&!l.log?'Your notes only':l.manual&&!l.log?'From logbook, not confirmed':!l.aboard?'Not aboard':l.confirmed>0&&l.counts?'Confirmed':l.overlap&&!l.counts?'Same hours as another recording':l.distance?'GPS estimate':'Too few GPS fixes';
  function logRows(legs){
    // A detail of a trip: a passage typed inside it, or a confirmed passage on the route of a logged trip.
    // It brings its passage and adds no miles, days or hours.
    const rows=[],seen=new Set(),detail=l=>only(l)||!!l.covered&&l.log?.planned>0;
    for(const l of [...counted(legs),...legs.filter(l=>l.aboard&&detail(l))]){
      if(!l.log)continue;
      const key=JSON.stringify([l.date,l.endDate||(l.end?new Date(l.end).toISOString().slice(0,10):l.date),l.boat,l.from,l.to].map(s=>String(s||'').trim().toLowerCase()));
      // Night hours: from the track by the sun, or as typed for a past trip. Each hour was already counted once by the service.
      const r={...l.log,boatLength:l.boatLength||0,date:l.date,confirmed:true,miles:l.confirmed,night:(l.nightMs||0)/3600000};
      if(detail(l)){
        if(seen.has(key))continue;
        r.days=r.miles=r.night=0;
      }else if(!l.counts)r.days=r.planned=0;
      if(r.planned>60)seen.add(key);
      rows.push(r);
    }
    return rows;
  }
  function csv(legs){
    // A leading formula character would run in a spreadsheet.
    const cell=v=>{let s=String(v??'');if(typeof v==='string'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return /[",\n\r]/.test(s)?'"'+s.replaceAll('"','""')+'"':s};
    const rows=[['Date','Leg','Trip','Boat','Model','LOA m','From','To','Role','GPS NM','Confirmed NM','Sea days','Hours','Night hours','Tidal','Under 24 m','Passage only','Passage NM','Planned NM','End date','Overnight','Aboard','Status']];
    for(const l of legs)rows.push([l.date,l.title,l.adventure?.name||'',l.boat,l.boatModel,l.boatLength||'',l.from,l.to,l.role,+l.distance.toFixed(2),l.confirmed||'',l.log&&l.counts?l.log.days:'',+(l.elapsed/3600000).toFixed(2),+(l.nightMs/3600000).toFixed(2),l.log?(l.log.tidal?'yes':'no'):'',l.log?(l.boatLength>0?(l.boatLength<24?'yes':'no'):l.log.small?'yes':'unknown'):'',only(l)?'yes':'no',only(l)?l.row.miles:'',l.log?.planned||'',l.endDate||(l.end?new Date(l.end).toISOString().slice(0,10):l.date),l.log?(l.log.overnight?'yes':'no'):'',(l.crew||[]).map(p=>p.name+(p.role?' ('+p.role+')':'')).join('; '),status(l)]);
    return rows.map(r=>r.map(cell).join(',')).join('\r\n');
  }
  const pure={totals,boats,crew,records,stops,adventures,status,logRows,csv};
  if(typeof document==='undefined')return pure;

  // Page ------------------------------------------------------------------------
  let data=null,editing=null,claiming=null,zoomTo=2,middle=[.5,.42],drag=null,fitted=false,turn=0;
  const span=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const region=code=>{try{return new Intl.DisplayNames(['en'],{type:'region'}).of(code)}catch{return code}};
  const flag=code=>String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0)));
  const nm=v=>v.toFixed(2)+' NM',time=ms=>Math.floor(ms/3600000)+' h '+String(Math.floor(ms/60000)%60).padStart(2,'0')+' min';
  const send=async(name,body)=>{data=await api(name,{account:user.email,...body});redraw()};
  // The goal: the RYA level this person chose, kept with the account. A page of the previous release has no place to say which level
  // it is and names Yachtmaster Offshore, so there the targets stay those.
  const goal=()=>$('goalLevel').closest('#yachtmaster')?data?.goal||null:null;
  function drawGoal(g){
    const l=DeckLog.level(g),pick=$('goalLevel'),has=k=>k in l.need;
    if(!pick.options.length)pick.append(...DeckLog.levels.map(x=>new Option(x.name,x.id)));
    pick.value=l.id;$('goalTitle').textContent=l.name;$('goalCourse').checked=!!g?.course;$('goalCourseRow').hidden=!l.held;
    $('goalNote').textContent=(l.exam?'Personal targets from the minimum sea time of the exam. They count only what you confirmed in the past 10 years.':'What the RYA asks before the practical course. Everything you confirmed counts, whenever it was.')+(has('night')?' Night hours of a GPS track are estimated from the sun.':'');
    $('goalSource').href=l.source;$('passageBox').hidden=!has('passages');$('passportTides').hidden=!has('tidal');$('yachtmaster').classList.toggle('noTides',!has('tidal'));
  }
  // The choice stays under the fingers while it is saved: with the keyboard every arrow is a choice. The last one wins.
  let goalWant=null,goalBusy=false;
  async function saveGoal(){
    goalWant={goal:$('goalLevel').value,course:$('goalCourse').checked};
    if(goalBusy)return;goalBusy=true;
    try{
      for(let sent=null;sent!==goalWant;){
        sent=goalWant;turn++; // A reading of the Passport that started earlier must not draw the old goal over this one.
        await send('passport-goal',sent);
        if(sent!==goalWant){$('goalLevel').value=goalWant.goal;$('goalCourse').checked=goalWant.course}
      }
    }catch(e){msg('The goal was not saved. Reload the page and try again.');drawGoal(goal())}
    finally{goalBusy=false}
  }

  function stamp(a,i){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),add=(tag,attrs,text)=>{
      const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text)n.textContent=text;svg.append(n);
    };
    svg.setAttribute('viewBox','0 0 130 130');svg.setAttribute('role','img');
    const range=span.formatRange(a.start,a.end),year=String(new Date(a.end).getUTCFullYear());
    svg.setAttribute('aria-label',a.name+', '+range+', '+nm(a.miles));
    svg.classList.add('stamp');svg.style.setProperty('--turn',[-7,5,-3,8][i%4]+'deg');
    add('circle',{cx:65,cy:65,r:61,'stroke-width':2.5});add('circle',{cx:65,cy:65,r:55});
    const words=a.name.toUpperCase().split(/\s+/),lines=[''];
    for(const w of words){if((lines.at(-1)+' '+w).trim().length<=13)lines[lines.length-1]=(lines.at(-1)+' '+w).trim();else lines.push(w)}
    const shown=lines.filter(Boolean).slice(0,3).map(t=>t.length>14?t.slice(0,13)+'…':t);
    shown.forEach((t,j)=>add('text',{x:65,y:46+j*13-(shown.length-1)*5},t));
    add('path',{d:'M22 76H108'});
    add('text',{x:65,y:91},nm(a.miles));add('text',{x:65,y:105},year);return svg;
  }
  function tile(label_,value_,note){const n=el('div','');n.append(el('small',label_),el('b',value_));if(note)n.append(el('span',note));return n}
  const redraw=()=>{draw();Logbook.draw();TripPhotos.inRoom();if(data)drawPages()};
  function draw(){
    if(!data||$('passportPage').hidden)return;
    const legs=data.legs,t=totals(legs),ports=stops(legs,data.places),named=ports.filter(p=>p.place);
    $('passportName').textContent=data.name||'Your sailing story';
    Logbook.line($('passportTotals'));
    const trips_=Logbook.trips(legs).filter(t=>t.miles>0).slice(0,10).map(t=>({name:t.title,start:Date.parse(t.start),end:Date.parse(t.end),miles:t.miles}));
    $('stamps').replaceChildren(...trips_.map(stamp));$('stamps').hidden=!trips_.length;
    const r=records(legs),items=[['Longest passage',r.longest,l=>nm(passageNM(l))],['Longest time at sea',r.time,l=>time(l.elapsed)],['Highest GPS speed',r.fastest,l=>l.peak.toFixed(1)+' kn'],['Longest night',r.night,l=>time(l.nightMs)]];
    $('recordList').replaceChildren(...items.filter(([,l])=>l).map(([name,l,f])=>tile(name,f(l),l.title+' · '+(Date.parse(l.date)?span.format(Date.parse(l.date)):l.date))),...(t.hours?[tile('Recorded under way',time(t.hours*3600000),'GPS tracks only')]:[]));
    if(t.best)$('recordList').append(tile('Best day',nm(t.best[1]),span.format(Date.parse(t.best[0]))+' · UTC day'));
    // What schools said about this person: miles confirmed after a trip, and skills seen on the water. Theirs to keep.
    // One box for each school, by its key: a school that changed its name stays one, and two of one name stay two.
    const said=marks(),sheets=data.skills||[],of=x=>x.key||x.school,schools=[...new Set([...sheets.map(of),...said.map(of)])];
    $('schoolRecord').hidden=!schools.length;
    $('schoolRecordBody').replaceChildren(...schools.map(key=>{
      const box=el('article','','schoolSheet'),got=said.filter(c=>of(c)===key),sheet=sheets.find(p=>of(p)===key);
      // Called as it was the last time it said something.
      const last=[...got.map(c=>[c.at,c.school]),...(sheet?sheet.skills.map(k=>[k.at,sheet.school]):[])].sort((a,b)=>b[0]-a[0])[0];
      box.append(el('h4',last[1]));
      if(got.length){
        box.append(el('p',nm(got.reduce((n,c)=>n+c.miles,0))+' confirmed on '+got.length+(got.length===1?' trip':' trips'),'schoolSum'));
        const list=el('ul','','skillList');
        for(const c of got){const li=el('li',''),text=el('div','');text.append(el('span',c.trip.name||'A school trip'),el('small',[Date.parse(c.trip.start)?span.format(Date.parse(c.trip.start)):'','confirmed by '+c.by,legs.some(l=>l.confirmation===c.id)?'in your logbook':'not in your logbook yet'].filter(Boolean).join(' · ')));li.append(text,el('b',nm(c.miles),'skillLevel'));list.append(li)}
        box.append(list);
      }
      if(sheet){
        const list=el('ul','','skillList');
        for(const k of sheet.skills){const li=el('li',''),text=el('div','');text.append(el('span',k.name),el('small','seen by '+k.by+(k.trip?' on '+k.trip:'')));li.append(text,el('b',k.level===2?'On your own':'Practised','skillLevel'+(k.level===2?' own':'')));list.append(li)}
        box.append(el('h5','Skills'),list);
      }
      return box;
    }));
    $('fleet').replaceChildren(...boats(legs,data.tripPhotos||[]).map(b=>{
      const card=el('article','','boatCard');
      if(b.cover||b.shot){
        // A cover that cannot be read (no longer shared, or removed since) gives way to the person's own photo, and that one to no picture.
        const img=el('img',''),own=b.shot?'api/trip-photo?'+new URLSearchParams({id:b.shot,size:'thumb'}):'';
        let tried=!b.cover;
        img.src=b.cover?'api/photo?'+new URLSearchParams({id:b.cover,size:'thumb'}):own;img.alt='';img.loading='lazy';
        img.onerror=()=>{if(tried||!own)return img.remove();tried=true;img.src=own};card.append(img);
      }
      const text=el('div','');text.append(el('h4',b.name),el('small',[b.model,b.length?b.length+' m':''].filter(Boolean).join(' · ')),el('strong',nm(b.miles)+' · sailed '+(b.voyages===1?'once':b.voyages+' times')));
      card.append(text);return card;
    }));
    const mates=crew(legs),most=mates[0]?.miles||1;
    $('mates').replaceChildren(...mates.map(m=>{
      const row=el('div','','mate'),bar=el('progress','');bar.max=most;bar.value=m.miles;bar.setAttribute('aria-label','Shared miles with '+m.name);
      const who=el('strong',m.name);if(m.roles.some(x=>x!=='Crew'))who.append(el('small',' '+m.roles.filter(x=>x!=='Crew').join(', ')));
      row.append(who,el('span',nm(m.miles)+' · '+m.voyages+(m.voyages===1?' trip':' trips')),bar);return row;
    }));
    if(!mates.length)$('mates').append(el('p','Add the crew to a trip to see the miles you share.','hint'));
    const countries=[...new Set(named.map(p=>p.place.country).filter(Boolean))],islands=[...new Set(named.map(p=>p.place.island).filter(Boolean))];
    $('visited').replaceChildren(...countries.map(c=>el('span',flag(c)+' '+region(c),'visit')),...islands.map(i=>Icon.on(el('span','','visit'),'pin',i)));
    ports_=ports;drawPlaces();
    const mine=goal(),rowsForGoals=logRows(legs),progress=DeckLog.progress(rowsForGoals,Date.now(),mine);drawGoal(mine);
    Logbook.ymTable($('ymMileage'));
    const held=DeckLog.tidalReview(legs.filter(l=>l.past&&!only(l)&&l.aboard&&!l.counts&&l.log?.tidal)
      .map(l=>({...l.log,date:l.date,confirmed:true}))).declared;
    if($('confirmLengths'))$('confirmLengths').hidden=!unknownLengths().length;
    // A passage counts by its planned distance. One that still lacks it says so, and takes the number right here.
    // The same rule as the target: an exam counts the past ten years, and never a date still to come.
    const whole=!DeckLog.level(mine).exam,today=Date.now();
    const inTime=l=>{const ts=Date.parse(l.date);if(!(ts<=today))return 'later';return whole||[...DeckLog.recent([{...l.row,date:l.date,confirmed:true}],today)].length?'':'old'};
    const passages=legs.filter(only),waiting=passages.filter(l=>!l.row.planned&&l.row.miles>60&&!inTime(l));
    if($('longPassages')){
      const good=passages.filter(l=>l.row.planned>60&&!inTime(l)).length;
      $('longPassages').textContent=!passages.length?'No long passage logged yet'
        :good+' of '+passages.length+(passages.length===1?' logged passage counts':' logged passages count')+(waiting.length?' · '+waiting.length+(waiting.length===1?' waits':' wait')+' for a planned distance':'');
      $('passageReview').replaceChildren(...passages.map(l=>{
        const row=el('div','','passageRow'),r=l.row,text=el('div','');
        text.append(el('strong',[Date.parse(l.date)?span.format(Date.parse(l.date)):l.date,l.title].filter(Boolean).join(' · ')),
          el('small',[r.miles+' NM logged',r.role,r.overnight?'Overnight':''].filter(Boolean).join(' · ')));
        row.append(text);
        const out=inTime(l);
        if(out)row.append(el('span',out==='old'?'Older than 10 years, so it does not count for this goal':'Dated in the future, so it does not count yet','notYet'));
        else if(r.planned)row.append(el('span',r.planned+' NM planned · '+(r.planned>60?'counts':'not over 60 NM, so it does not count'),r.planned>60?'counts':'notYet'));
        else{
          const form=el('form','','plannedForm'),input=el('input',''),save=el('button','Save');
          input.type='number';input.step='any';input.min='0.1';input.max='50000';input.required=true;input.placeholder='Planned NM';input.inputMode='decimal';
          input.setAttribute('aria-label','Planned NM for '+(l.title||'this passage'));
          form.append(input,save);
          form.onsubmit=async e=>{
            e.preventDefault();save.disabled=true;
            try{await savePast([{id:l.leg,version:l.version,row:{...r,planned:+input.value}}])}catch(err){msg(err)}finally{save.disabled=false}
          };
          row.append(form);
        }
        row.append(button('Edit',()=>openPast(l)));
        return row;
      }));
      // What holds the count back is shown once, not left behind a closed line.
      if(waiting.length&&!$('passageBox').dataset.shown){$('passageBox').dataset.shown='1';$('passageBox').open=true}
    }
    if($('passportTides'))$('passportTides').textContent=DeckLog.explain(rowsForGoals)+(held?' · Another '+Number(held.toFixed(2))+' tidal NM held for overlapping dates. Review the matching trips below.':'');
    $('passportGoals').replaceChildren(...DeckLog.targets(mine).map(([name,key,max])=>{
      const cell=el('div',''),bar=el('progress','');bar.max=max;bar.value=progress[key];bar.setAttribute('aria-label',name);
      const n=el('b',String(Number(progress[key].toFixed(2)))),left=Math.max(0,max-progress[key]),up=key==='miles'||key==='tidal'?Math.ceil(left):Number(left.toFixed(2));n.append(el('em',' / '+max));
      cell.append(el('small',name),n,bar,el('span',left>0?up.toLocaleString('en-US')+' to go':'Done','toGo'));
      if(key==='passages'&&left>0&&waiting.length){
        const ask=button(waiting.length+(waiting.length===1?' logged passage waits for its planned distance':' logged passages wait for their planned distance'),()=>{$('passageBox').open=true;$('passageBox').scrollIntoView?.({block:'start',behavior:'smooth'})});
        ask.className='plain goalAsk';cell.append(ask);
      }
      return cell;
    }));
    if(!fitted&&legs.some(l=>l.line.length)){fitMap();fitted=true}
    map();paper(t,progress);
  }
  function drawPages(){
    $('pageSection').hidden=!data.pages.length;
    $('pageGrid').replaceChildren(...data.pages.map((p,i)=>{
      const b=button('',()=>openPage(p.id)),img=el('img','');img.src=pageSrc(p.id,'thumb');img.alt='';img.loading='lazy';b.setAttribute('aria-label','Open logbook page '+(i+1));b.append(img);return b;
    }));
  }
  // Ports and places. A stop without a name can take one from the map: the marina, harbour or bay at that spot, else the town.
  // The name is a suggestion. Nothing is saved until the person says so, and every name can be changed afterwards.
  let ports_=[],asking=null,saving=false,showStops=false,focusBack=null;
  const hints=new Map(),waiting=new Map(),spot=p=>p.at.map(v=>v.toFixed(3)).join(','),hinted=p=>hints.get(spot(p))?.name?hints.get(spot(p)):null;
  const asPlace=(p,h)=>({id:null,lat:p.at[0],lon:p.at[1],name:h.name,island:h.island,country:h.country});
  const visitsOf=p=>p.visits.size+(p.visits.size===1?' visit':' visits'),degrees=p=>p.at.map(v=>v.toFixed(3)+'°').join(', ');
  // What the map is doing, said in one place that stays on the page, so a screen reader hears it.
  // It is made at the first drawing: this file is read before the one that makes elements.
  let told=null;
  // One question per spot, however many parts of the page ask at once.
  function nameOf(p){
    const k=spot(p);
    if(hints.has(k))return Promise.resolve(hints.get(k));
    if(!waiting.has(k))waiting.set(k,api('place-name',{account:user.email,lat:p.at[0],lon:p.at[1]}).then(found=>{hints.set(k,found);return found}).finally(()=>waiting.delete(k)));
    return waiting.get(k);
  }
  // The list is drawn again after every change. Whoever moves through it with the keyboard stays where they were.
  const unnamedRows=()=>[...$('placeList').querySelectorAll('details .placeRow')];
  function focusOf(){
    const a=document.activeElement,list=$('placeList');
    if(!a||!list.contains(a))return null;
    const row=a.closest('.placeRow');
    return {spot:row?.dataset.spot,index:unnamedRows().indexOf(row),act:a.dataset.act||(a.tagName==='SUMMARY'?'summary':'')};
  }
  function focusOn(f){
    if(!f)return;
    const list=$('placeList'),rows=unnamedRows(),row=f.index<0?[...list.querySelectorAll('.placeRow')].find(r=>r.dataset.spot===f.spot):rows.find(r=>r.dataset.spot===f.spot)||rows[Math.min(f.index,rows.length-1)];
    const to=f.spot?row&&(row.querySelector('[data-act="'+f.act+'"]')||row.querySelector('button')):f.act==='summary'?list.querySelector('summary'):list.querySelector('[data-act="'+f.act+'"]');
    (to||list.querySelector('[data-act=all]')||list.querySelector('[data-act=suggest]')||list.querySelector('summary')||list.querySelector('button'))?.focus({preventScroll:true});
  }
  // One save at a time: a second press, or "Use" beside "Save all", would name the same stop twice.
  async function keep(fn){
    if(saving)return;
    saving=true;focusBack=focusOf();$('placeList').querySelectorAll('[data-act=use],[data-act=all]').forEach(b=>b.disabled=true);
    try{await fn()}catch(error){msg(error)}
    finally{saving=false;drawPlaces();focusBack=null}
  }
  function placeRow(p){
    const row=el('div','','placeRow'),text=el('div',''),h=p.place?null:hinted(p);
    row.dataset.spot=spot(p);
    text.append(el('strong',p.place?.name||h?.name||p.hint||'Unnamed stop'),el('small',[p.place?[p.place.island,p.place.country&&region(p.place.country)].filter(Boolean).join(', '):h?[h.island,h.country&&region(h.country)].filter(Boolean).join(', '):degrees(p),visitsOf(p)].filter(Boolean).join(' · ')));
    if(h)text.append(el('small','Suggested, not saved yet','suggested'));
    const edit=button(p.place?'Edit':h?'Change':'Name it',()=>openPlace(p));edit.dataset.act='edit';edit.setAttribute('aria-label',(p.place?'Edit ':h?'Change the name of ':'Name ')+text.firstChild.textContent);
    if(h){
      const use=button('Use',()=>keep(()=>send('place-save',{place:asPlace(p,h)})));use.dataset.act='use';use.disabled=saving;use.setAttribute('aria-label','Use the name '+h.name);
      const both=el('div','','actions');both.append(use,edit);row.append(text,both);
    }else row.append(text,edit);
    return row;
  }
  // One answer changes one line. The rest of the list stays as it is, so a press never lands on a line that was just swapped.
  function showHint(p){
    const now=ports_.find(q=>spot(q)===spot(p)),row=$('placeList')&&unnamedRows().find(r=>r.dataset.spot===spot(p));
    if(!now||now.place||!row)return;
    const f=focusOf();row.replaceWith(placeRow(now));
    // While every stop is being asked, the buttons above wait for the end. Otherwise they follow each answer.
    if(!asking)$('placeList').querySelector('.placeHead')?.replaceChildren(...placeHead());
    if(f&&(f.spot===spot(p)||!f.spot&&!asking))focusOn(f);
  }
  function placeHead(){
    const unnamed=ports_.filter(p=>!p.place),ready=unnamed.filter(hinted),open_=unnamed.filter(p=>!hints.has(spot(p))),tools=el('div','','actions placeTools');
    if(!asking){
      if(open_.length){const b=button(ready.length?'Suggest the other '+open_.length:'Suggest names from the map',suggest);b.dataset.act='suggest';tools.append(b)}
      if(ready.length){
        const all=button('Save '+ready.length+(ready.length===1?' suggested name':' suggested names'),()=>keep(async()=>{
          for(let i=0;i<ready.length;i+=200)await send('places-save',{places:ready.slice(i,i+200).map(p=>asPlace(p,hinted(p)))});
        }));
        all.className='primary';all.dataset.act='all';all.disabled=saving;tools.append(all);
      }
    }
    tools.append(told);
    if(!ready.length&&!asking)return [tools];
    const credit=el('p','','hint'),a=el('a','© OpenStreetMap contributors');a.href='https://www.openstreetmap.org/copyright';a.target='_blank';a.rel='noopener';
    credit.append('Names come from OpenStreetMap. Check them: each one can be changed now or later. ',a);
    return [tools,credit];
  }
  async function suggest(){
    if(asking)return;
    const list=ports_.filter(p=>!p.place&&!hints.has(spot(p))),within=$('placeList').contains(document.activeElement);
    asking={done:0,total:list.length};showStops=true;told.textContent='Asking the map: 0 of '+list.length;drawPlaces();
    if(within)told.focus({preventScroll:true});
    try{
      for(const p of list){
        // A stop the person named in the meantime needs no question.
        if(ports_.some(q=>spot(q)===spot(p)&&!q.place)){await nameOf(p);showHint(p)}
        asking.done++;told.textContent='Asking the map: '+asking.done+' of '+asking.total;
      }
      const left=ports_.filter(p=>!p.place&&!hinted(p)).length,found=ports_.filter(p=>!p.place&&hinted(p)).length;
      told.textContent=found+(found===1?' name':' names')+' suggested.'+(left?' The map has no name for '+left+(left===1?' stop.':' stops.'):'');
    }catch(error){
      told.textContent='';
      // During an update the page can be a minute ahead of the service.
      msg(error.message==='Not found'?Error('Names from the map arrive with the update now on its way. Try again in a minute.'):error);
    }finally{
      const back=document.activeElement===told;
      asking=null;drawPlaces();
      if(back)focusOn({act:'all'});
    }
  }
  function drawPlaces(){
    if(!$('placeList'))return;
    if(!told){told=el('span','','hint');told.setAttribute('role','status');told.tabIndex=-1}
    const ports=ports_,named=ports.filter(p=>p.place),f=focusOf()||(document.activeElement===document.body?focusBack:null);
    // Named places first. Stops still without a name wait under one line, so a long list of coordinates never fills the page.
    const unnamed=ports.filter(p=>!p.place),more=el('details','','moreChoices'),head=el('div','','placeHead');
    if(!unnamed.length)told.textContent='';
    head.append(...placeHead());
    more.append(el('summary',unnamed.length+(unnamed.length===1?' stop':' stops')+' without a name'),...unnamed.map(placeRow));
    more.open=showStops||($('placeList').querySelector('details')?.open??unnamed.length<3); // Naming one stop draws the list again: it stays as the person left it.
    more.ontoggle=()=>{if(!more.open)showStops=false};
    $('placeList').replaceChildren(...named.map(placeRow),...(unnamed.length?[head,more]:[]));
    focusOn(f);
  }
  function historyRow(l,named=true){
    const row=el('article','','historyRow'),text=el('div',''),state=status(l),actions=el('div','','actions');
    if(named)text.append(el('strong',l.title));
    // A route sits inside the card of its logged trip, which already names the trip and the boat.
    text.append(el('small',[span.format(l.start),...(l.covered?[]:[l.adventure?.name,l.boat]),[l.from,l.to].filter(Boolean).join(' → '),l.role==='Skipper'&&!l.covered?'Skipper':''].filter(Boolean).join(' · ')));
    if(l.log?.tidal&&!only(l))text.append(el('small',!l.counts&&l.past?'Tidal · held for overlapping dates':l.boatLength>=24?'Tidal · 24 m or longer':l.boatLength>0||l.log.small?'Tidal · under 24 m':'Tidal · check length or confirm under 24 m'));
    if(l.kept)text.append(el('small','Your own entry. The leg itself is no longer in a trip you can open.'));
    const c=l.past?markOf(l):null;
    // The school's word and the person's line are two things: where they differ, both are said.
    if(c){
      const differs=Math.abs(c.miles-l.row.miles)>.006||c.days!==l.row.days||c.role!==l.row.role;
      text.append(el('small','Confirmed by '+c.by+', '+c.school+': '+nm(c.miles)+', '+c.days+(c.days===1?' sea day':' sea days')+', as '+c.role.toLowerCase()+(differs?'. Your line says '+nm(l.row.miles)+', '+l.row.days+(l.row.days===1?' sea day':' sea days')+', as '+l.row.role.toLowerCase():'')+'. Not an RYA certificate.','schoolMark'));
    }
    const miles=el('div','','historyMiles');miles.append(el('b',only(l)?nm(l.row.miles||l.row.planned):nm(l.covered?l.gps:sailed(l)||(l.past?l.row.miles:l.manual?l.typed.miles:0))),el('span',state,'state '+(['Confirmed','Logged by you'].includes(state)?'ok':state==='GPS estimate'||l.covered?'':'off')));
    if(l.past){
      if(!l.counts&&!only(l))actions.append(button('Count it anyway',()=>savePast([{id:l.leg,version:l.version,row:{...l.row,separate:true,included:false}}])));
      // The other way round is one press away: let the recordings count and this line wait.
      if(l.row.leads)actions.append(button('Let the recordings count',()=>savePast([{id:l.leg,version:l.version,row:{...l.row,leads:false}}])));
      actions.append(button('Edit',()=>openPast(l)),...(!only(l)&&!l.row.included&&!l.row.leads&&!c&&homes().length?[button('Add to trip',()=>openMove(l))]:[]),button('Remove',()=>{if(confirm('Remove this past trip?'))return send('experience-delete',{id:l.leg})}));
      row.append(text,miles,actions);return row;
    }
    if(l.journal?.notes)text.append(el('p',l.journal.notes,'reflection'));
    if(l.kept){
      actions.append(button('Remove my entry',()=>{if(confirm('Remove this entry and its notes? The leg is no longer available, so you cannot add it again.'))return send('passport-leg',{leg:l.leg,version:l.version,aboard:true,log:null,journal:null})}));
      row.append(text,miles,actions);return row;
    }
    if(l.own&&!l.manual)actions.append(button(l.journal?'My notes':'Add my notes',()=>openClaim(l)));
    if(l.aboard&&(l.log||!l.covered))actions.append(button(l.log?'Review':'Confirm',()=>l.own&&!l.manual?inLogbook(l):openClaim(l)));
    if(!l.kept)actions.append(button(l.aboard?'I was not aboard':'I was aboard',()=>{
      if(l.aboard&&!confirm('Leave this leg out of your passport?'+(l.log&&!l.own?' Your confirmed entry is removed.':'')))return;
      return send('passport-leg',{leg:l.leg,version:l.version,aboard:!l.aboard,log:null,journal:l.journal});
    }));
    row.append(text,miles,actions);return row;
  }
  async function inLogbook(l){
    const t=!viewing&&trips.find(x=>x.trip===l.trip&&x.source===l.source);
    if(!t){location.assign(location.pathname+'?view=mine');return}
    if(!same(current,t)){
      if(stays(t))return;
      await select(t);
    }
    openDetails();
  }
  // Forms
  function openClaim(l){
    claiming=l;const own=l.own&&!l.manual,span_=l.manual?Math.round((l.end-l.start)/86400000)+1:l.gpsDays;
    const f=$('claimForm').elements,g=l.log||{role:'Crew',days:span_,miles:l.manual?l.typed.miles:+l.gps.toFixed(2),planned:0,tidal:false,small:l.boatLength>0&&l.boatLength<24,overnight:false};
    $('claimTitle').textContent=l.title;$('claimMsg').textContent='';$('claimOverlap').hidden=!l.overlap;
    for(const k of ['role','days','miles','planned'])f[k].value=g[k];
    for(const k of ['tidal','small','overnight'])f[k].checked=g[k];
    DeckLog.lengthControl(f,l.boatLength||0);
    f.night.value=l.journal?.night??'';f.notes.value=l.journal?.notes||'';
    $('nightHint').textContent=l.manual?(l.typed.night===null?'Not recorded.':'The skipper logged '+l.typed.night+' h. Leave empty to use it.'):'GPS and sun position suggest '+(l.gpsNight/3600000).toFixed(2)+' h. Leave empty to use it.';
    $('claimLog').hidden=$('claimLog').disabled=own;$('claimOwn').hidden=!own;if(own)$('claimOverlap').hidden=true;
    $('unclaim').hidden=!l.log||own;$('claimDialog').showModal();
  }
  function openPlace(p){
    editing=p;const f=$('placeForm').elements;
    if(f.country.options.length<2){
      const codes=[];for(let a=65;a<91;a++)for(let b=65;b<91;b++){const c=String.fromCharCode(a,b),n=region(c);if(n!==c&&n!=='Unknown Region'&&!['EU','EZ','UN','XA','XB','ZZ','QO'].includes(c))codes.push([c,n])}
      f.country.append(...codes.sort((a,b)=>a[1].localeCompare(b[1])).map(([c,n])=>new Option(n,c)));
    }
    const h=p.place?null:hinted(p);
    f.namedItem('name').value=p.place?.name||h?.name||p.hint;f.island.value=p.place?.island||h?.island||'';f.country.value=p.place?.country||h?.country||'';
    // A stop nobody named yet: ask the map while the form is open, and fill only what is still empty. What the person typed stays.
    if(!p.place&&!h)nameOf(p).then(found=>{
      showHint(p); // The list shows it too, so closing the form does not lose it.
      if(editing!==p||!$('placeDialog').open)return;
      if(!f.namedItem('name').value&&found.name){
        f.namedItem('name').value=found.name;
        if($('placeAt'))$('placeAt').textContent=degrees(p)+' · '+visitsOf(p)+' · name suggested by the map';
      }
      if(!f.island.value)f.island.value=found.island;
      if(!f.country.value)f.country.value=found.country;
    }).catch(()=>{});
    $('removePlace').hidden=!p.place;$('placeMsg').textContent='';$('placeDialog').showModal();
    // Where it is, before what it is called.
    if($('placeWhere')){
      placeZoom=13;$('placeWhere').hidden=false;
      $('placeAt').textContent=degrees(p)+' · '+visitsOf(p);
      $('placeCredit').hidden=!$('passportTiles').checked;drawPlace();
    }
    f.namedItem('name').focus({preventScroll:true});
  }
  let placeZoom=13;
  function drawPlace(){
    const c=$('placeMap');if(!c||!editing||!$('placeDialog').open||!data)return;
    const {pen:g,w,h}=surface(c);if(!w||!h)return;
    const [px,py]=proj(...editing.at),scale=256*2**placeZoom,ox=px*scale-w/2,oy=py*scale-h/2;
    basemap(g,w,h,ox,oy,placeZoom,$('passportTiles').checked,[]);
    tracks(g,([lat,lon])=>{let [x,y]=proj(lat,lon);x+=Math.round(px-x);return [x*scale-ox,y*scale-oy]});
    g.beginPath();g.arc(w/2,h/2,13,0,Math.PI*2);g.fillStyle='#ff854c40';g.fill();
    g.beginPath();g.arc(w/2,h/2,6,0,Math.PI*2);g.fillStyle='#ff854c';g.fill();g.lineWidth=2.5;g.strokeStyle='#fff';g.stroke();
  }
  // Every leg the person was aboard, as lines.
  function tracks(g,at){
    g.lineJoin=g.lineCap='round';
    data.legs.forEach((l,i)=>{
      if(!l.aboard)return;
      for(const [color,width] of [[casing(),5],[routeColor(i),2.6]]){
        g.beginPath();for(const part of l.line)part.forEach((p,j)=>{const [x,y]=at(p);if(j)g.lineTo(x,y);else g.moveTo(x,y)});
        g.strokeStyle=color;g.lineWidth=width;g.stroke();
      }
    });
  }
  const guarded=(form,out,fn)=>async e=>{
    e.preventDefault();out.textContent='';form.inert=true;
    try{await fn(form.elements)}catch(err){out.textContent=err.message}finally{form.inert=false}
  };
  // Map
  const canvas=()=>$('passportMap'),onPage=()=>!$('passport').hidden&&!$('passportPage').hidden;
  function fitMap(){
    const all=data.legs.flatMap(l=>l.aboard?l.line.flat():[]).map(([lat,lon])=>proj(lat,lon));
    if(!all.length)return;
    const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),w=canvas().clientWidth||600,h=canvas().clientHeight||320;
    const range=v=>v.reduce(([a,b],x)=>[Math.min(a,x),Math.max(b,x)],[Infinity,-Infinity]),[l,r]=range(xs),[t,b]=range(ys);
    middle=[(l+r)/2,(t+b)/2];
    zoomTo=Math.max(1,Math.min(14,Math.floor(Math.log2(Math.min((w-70)/Math.max(r-l,1e-6),(h-70)/Math.max(b-t,1e-6))/256))));
  }
  function map(){
    drawPlace(); // A map picture that arrives late belongs to whichever map is open.
    if(!onPage()||!data)return;
    const {pen:g,w,h}=surface(canvas());if(!w||!h)return;
    const scale=256*2**zoomTo,ox=middle[0]*scale-w/2,oy=middle[1]*scale-h/2,on=$('passportTiles').checked;
    basemap(g,w,h,ox,oy,zoomTo,on,layersOn('passportTiles'));
    const at=([lat,lon])=>{let [x,y]=proj(lat,lon);x+=Math.round(middle[0]-x);return [x*scale-ox,y*scale-oy]};
    tracks(g,at);
    g.font='600 12px system-ui';g.textAlign='left';g.textBaseline='middle';
    const used=[];
    for(const p of stops(data.legs,data.places)){
      const [x,y]=at(p.at);if(x<0||y<0||x>w||y>h)continue;
      g.beginPath();g.arc(x,y,5,0,Math.PI*2);g.fillStyle='#ff854c';g.fill();g.lineWidth=2;g.strokeStyle='#fff';g.stroke();
      if(!p.place||used.some(([a,b])=>Math.abs(a-x)<110&&Math.abs(b-y)<16))continue;
      used.push([x,y]);g.lineWidth=3;g.strokeStyle=Theme.pick('#081921','#ffffff');g.strokeText(p.place.name,x+10,y);g.fillStyle=Theme.pick('#ffffff','#0c2a35');g.fillText(p.place.name,x+10,y);
    }
  }
  // Printed CV. The browser saves it as PDF.
  function paper(t,progress){
    const out=$('cv'),table=(head,rows)=>{
      const n=el('table',''),top=el('tr','');top.append(...head.map(h=>el('th',h)));const thead=el('thead',''),body=el('tbody','');thead.append(top);
      body.append(...rows.map(r=>{const tr=el('tr','');tr.append(...r.map(v=>el('td',v)));return tr}));n.append(thead,body);return n;
    };
    const rows=[...counted(data.legs),...data.legs.filter(only)].reverse(),b=boats(data.legs);
    out.replaceChildren(el('h1',data.name||'Sailing CV'),el('p','Sailing CV · '+span.format(Date.now())),
      table(['Total NM','Of which by GPS','Sailing days','Hours at sea','Night hours','Logbook entries'],[[t.total.toFixed(2),t.recorded.toFixed(2),String(t.days),t.hours.toFixed(1),t.night.toFixed(1),String(t.voyages)]]),
      el('h2','Boats'),table(['Boat','Model','LOA','NM'],b.map(x=>[x.name,x.model,x.length?x.length+' m':'',x.miles.toFixed(2)])),
      el('h2','Mileage by trip'),(()=>{const box=el('div','');return Logbook.ymTable(box,progress,goal()).rows.length?box:el('p','No trips yet.')})(),
      el('h2',DeckLog.goalName(goal())+' · Sail, personal targets'),table(['Target','Confirmed','Goal'],DeckLog.targets(goal()).map(([n,k,m])=>[n,String(Number(progress[k].toFixed(2))),String(m)])),
      el('h2','Logbook'),table(['Date','Trip','Boat','From – to','Role','Skipper / instructor','GPS NM','Confirmed NM','Status'],rows.map(l=>[l.date,[l.adventure?.name,l.title].filter(Boolean).join(' · '),l.boat,[l.from,l.to].filter(Boolean).join(' – '),l.role,[l.role==='Skipper'?'Self':'',...l.crew.filter(p=>['Skipper','Instructor'].includes(p.role)).map(p=>p.name+' ('+p.role+')')].filter(Boolean).join(', '),l.past||l.manual?'':l.distance.toFixed(2),l.log?l.confirmed.toFixed(2):'',only(l)?status(l)+' · '+l.row.miles+' NM logged':status(l)])),
      el('p','Self-declared record from Deckfin. Confirmed figures were reviewed by the holder. GPS figures are automatic estimates and may include motoring. Each hour counts once.'));
  }
  // Whoever reads the logbook first tells the trip on screen: its photos from the logbook wait for this.
  function first(next){if(!data){data=next;TripPhotos.inRoom()}return data}
  async function load(){return first(await api('passport'))}
  // After something outside this page changed the logbook.
  async function reload(){data=await api('passport');redraw();return data}
  async function show(page='passport'){
    Shell.leave();stop();atlasRequest++;
    $('replayView').hidden=views.hidden=true;$('passport').hidden=false;
    $('passportPage').hidden=page!=='passport';$('logbookPage').hidden=page!=='logbook';Shell.sync();
    if(data)redraw();
    const id=++turn;$('passportMsg').textContent=data?'':'Reading your trips…';
    const next=await api('passport');
    if(id!==turn)return;
    data=next;$('passportMsg').textContent='';$('printCv').disabled=$('logCsv').disabled=false;redraw();
  }
  // From the replay: one entry per person and voyage, opened again on a second click.
  function offer(){
    const room=Together.room(),leg=room?.legs.find(l=>l.source===current?.source&&l.trip===current?.trip),b=$('myLog');
    b.hidden=!leg||room.access==='guest';
    if(b.hidden)return;
    const mine=data?.legs.find(l=>l.leg===leg.leg);
    if(room.access!=='owner'&&mine?.log)Icon.on(b,'check','In my logbook');else b.textContent=room.access==='owner'?'My private notes':'Add to my logbook';
    b.classList.toggle('primary',b.textContent==='Add to my logbook');
    if(!data&&!loading){loading=true;api('passport').then(d=>{first(d);offer()}).catch(()=>{}).finally(()=>{loading=false})}
  }
  async function toLogbook(){
    const b=$('myLog'),leg=Together.room().legs.find(l=>l.source===current.source&&l.trip===current.trip);
    b.disabled=true;
    try{
      data=await api('passport');const mine=data.legs.find(l=>l.leg===leg.leg);
      if(!mine)throw Error('This leg has no GPS track to log.');
      openClaim(mine);
    }finally{b.disabled=false;offer()}
  }
  // Legs without GPS are logged from the adventure page.
  const logged=ref=>!!data?.legs.find(l=>l.leg===ref)?.log;
  async function log(ref){
    data=await api('passport');const mine=data.legs.find(l=>l.leg===ref);
    if(!mine)throw Error('This leg is not in your passport.');
    Itinerary.draw();openClaim(mine);
  }
  // If access ends while someone is writing, their words must survive the cleared page.
  const KEEP='deckfin.unsaved.notes';
  function rescue(){
    const text=$('claimDialog')?.open&&$('claimForm').elements.notes.value.trim();
    if(text)try{sessionStorage.setItem(KEEP,JSON.stringify([user.email,claiming.title,text]))}catch{}
  }
  function restore(){
    try{
      const [email,name,text]=JSON.parse(sessionStorage.getItem(KEEP)||'[]');sessionStorage.removeItem(KEEP);
      if(email===user.email)msg('Access to '+name+' ended while you were writing. Your unsaved notes: '+text);
    }catch{}
  }
  const homes=()=>adventures(data.legs.filter(l=>l.own&&!l.manual).map(l=>({...l,aboard:true,distance:1})));
  let moving=null;
  function openMove(l){
    moving=l;$('moveMsg').textContent='';
    $('moveForm').elements.adventure.replaceChildren(...homes().map(a=>new Option(a.name,a.id)));$('moveDialog').showModal();
  }
  // Past experience
  const savePast=async entries=>{
    data=await api('experience-save',{account:user.email,entries});redraw();return data.skipped;
  };
  const unknownLengths=()=>data.legs.filter(l=>l.past&&!only(l)&&!l.row.boatLength&&!l.row.small).slice(0,100);
  async function confirmLengths(){
    const legs=unknownLengths(),boats=[...new Set(legs.map(l=>l.boat||'Unnamed boat'))];
    if(!legs.length||!confirm('Confirm all boats in these '+legs.length+' past entries were under 24 m LOA?\n'+boats.join(', ')+'\nDates, miles, tidal flags and overlap decisions stay unchanged.'))return;
    $('confirmLengths').disabled=true;
    try{
      await savePast(legs.map(l=>({id:l.leg,version:l.version,row:{...l.row,small:true}})));
      msg('Confirmed under 24 m for '+legs.length+' past entries.');$('pastStatus').textContent=$('message').textContent;
    }catch(err){msg(err);$('pastStatus').textContent=err.message}
    finally{$('confirmLengths').disabled=false}
  }
  function passageMode(){
    const f=$('pastForm').elements,on=!!f.passageOnly?.checked;
    if(!$('onlyHint'))return;
    $('onlyHint').hidden=!on;
    $('pastTitle').textContent=on?'Passage only':pasting?'Edit past trip':'Past trip';
    for(const k of ['days','night']){f[k].parentElement.hidden=on;f[k].disabled=on}
    f.miles.required=!on;
    $('pastForm').querySelector('.primary').textContent=on?'Save passage':'Save trip';
  }
  function openPast(l=null,page=null,passage=false,focus='start'){
    pasting=l;marking=null;$('pastMark')?.remove();const f=$('pastForm').elements,r=l?.row||{role:'Crew',days:1,miles:'',planned:'',night:'',page};
    $('pastForm').reset();$('pastMsg').textContent='';$('pastTitle').textContent=l?'Edit past trip':'Past trip';$('nextPast').hidden=!!l;
    for(const k of ['start','end','boat','boatModel','boatLength','role','from','to','days','miles','planned','night','notes'])f.namedItem(k).value=r[k]||(k==='days'||k==='miles')&&r[k]===0?r[k]:r[k]||'';
    for(const k of ['tidal','small','overnight'])f[k].checked=!!r[k];
    if(f.passageOnly)f.passageOnly.checked=!!r.passageOnly||passage;
    // Short by default. What an entry already holds is never behind a closed line.
    // An entry that still lacks the length of its boat shows where to give it.
    $('pastMore').open=passage||['boatModel','boatLength','small','planned','overnight','passageOnly'].some(k=>r[k])||!!l&&!r.boatLength&&!r.small;
    Logbook.known();Logbook.fill($('pastCrew'),r.crew||[]);
    passageMode();
    DeckLog.lengthControl(f);
    pastPage=r.page||null;$('pastPage').hidden=!pastPage;if(pastPage)$('pastPage').firstElementChild.src=pageSrc(pastPage);
    if(!$('pastDialog').open)$('pastDialog').showModal();f.namedItem(focus).focus();
  }
  // Miles a school confirmed for this person: the form opens with them, and the person saves the line as their own.
  const marks=()=>data?.confirmations||[],markOf=l=>l.confirmation?marks().find(c=>c.id===l.confirmation)||null:null;
  const unlogged=()=>marks().filter(c=>!data.legs.some(l=>l.confirmation===c.id));
  // Lines the person typed for the same days: the mark belongs on one of them, so the miles are not counted twice.
  const sameTrip=c=>data.legs.filter(l=>l.past&&!only(l)&&!markOf(l)&&l.row.start<=(c.trip.end||c.trip.start)&&l.row.end>=c.trip.start);
  const markLine=(l,id)=>savePast([{id:l.leg,version:l.version,row:{...l.row,confirmation:id}}]);
  function addConfirmed(id,fresh=false){
    const x=marks().find(c=>c.id===id);if(!x||data.legs.some(l=>l.confirmation===id))return;
    if(!fresh&&sameTrip(x).length){
      // The choice is the person's: it is shown where the logbook asks, under Worth a look.
      $('logbookReview').open=true;[...$('reviewList').children].find(n=>n.dataset.mark===id)?.querySelector('button')?.focus();return;
    }
    openPast(null);marking=id;
    const note=el('p',x.by+' of '+x.school+' confirmed these figures. Change what you logged differently: the line is yours. A confirmation from an instructor is not an RYA certificate.','hint');
    note.id='pastMark';$('pastTitle').after(note);
    const f=$('pastForm').elements,t=x.trip;
    for(const [k,v] of Object.entries({start:t.start,end:t.end||t.start,boat:t.boat,boatModel:t.model||'',from:t.from,to:t.to,role:x.role,days:x.days,miles:x.miles,night:x.night||''}))f.namedItem(k).value=v;
    // Tidal miles count only with the length of the boat, so that field is shown.
    f.tidal.checked=x.tidal;$('pastMore').open=x.tidal||!!t.model;$('pastTitle').textContent='Trip confirmed by '+x.school;$('nextPast').hidden=true;
    DeckLog.lengthControl(f);
  }
  const pageSrc=(id,size='full')=>'api/log-photo?'+new URLSearchParams({id,size});
  async function submitPast(f,again){
    const moved=pasting&&(pasting.row.start!==f.start.value||pasting.row.end!==f.end.value);
    const mark=pasting?.row.confirmation||marking;
    const row={separate:pasting?.row.separate||false,included:!moved&&(pasting?.row.included||false),page:pastPage,crew:Logbook.read($('pastCrew')),...(pasting?.row.leads?{leads:true}:{}),...(mark?{confirmation:mark}:{})};
    for(const k of ['start','end','boat','boatModel','role','from','to','notes'])row[k]=f.namedItem(k).value;
    for(const k of ['boatLength','days','miles','planned','night'])row[k]=+f.namedItem(k).value||0;
    for(const k of ['tidal','small','overnight'])row[k]=f[k].checked;
    row.passageOnly=!!f.passageOnly?.checked;
    if(row.passageOnly){
      if(row.leads)row.leads=false; // Said, not left out: the service refuses a save that drops a key it holds.
      if(!row.planned&&!row.miles)throw Error('Enter the logged or planned passage distance.');
      if(!pasting)row.days=row.night=0;
      row.separate=false;
    }
    if(row.end<row.start)throw Error('End date must be on or after the start.');
    const twin=await savePast([{id:pasting?.leg||null,version:pasting?.version||0,row}]);
    // The same trip was in the logbook already: the confirmation now marks that line, and nothing was added twice.
    if(marking&&data.legs.some(l=>l.confirmation===marking)&&(twin||data.updated)){$('pastStatus').textContent='This trip was already in your logbook. It now says who confirmed it.';$('pastDialog').close();return}
    if(twin)throw Error('This trip is already in your logbook.');
    if(data.updated)throw Error('This trip is already in your logbook.');
    $('pastStatus').textContent=row.passageOnly?'Passage saved without adding mileage.':'Past trip saved.';
    if(again){const {boat,boatModel,boatLength,small}=row;openPast(null,pastPage,row.passageOnly);for(const [k,v] of Object.entries({boat,boatModel,boatLength}))f.namedItem(k).value=v||'';f.small.checked=small;DeckLog.lengthControl(f);if(boatModel||boatLength||small)$('pastMore').open=true}
    else $('pastDialog').close();
  }
  let pasting=null,pastPage=null,loading=false,csvRows=[],marking=null;
  async function readCsv(e){
    const file=e.target.files[0];e.target.value='';if(!file)return;
    csvRows=[];$('csvErrors').replaceChildren();$('csvPreview').replaceChildren();$('csvImport').disabled=true;
    try{
      if(file.size>2000000)throw Error('Choose a CSV under 2 MB.');
      let text;
      try{text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}catch{throw Error('This file is not UTF-8, so accented names would be damaged. Save it as “CSV UTF-8”.')}
      const out=PastLog.read(text);csvRows=out.entries;
      $('csvSummary').textContent=[out.entries.length+(out.entries.length===1?' trip':' trips')+' ready, '+out.entries.reduce((s,r)=>s+(r.passageOnly?0:r.miles),0).toFixed(1)+' NM.',out.errors.length?out.errors.length+' rows need attention and will be left out.':'',out.noDays?out.noDays+' have no sea days.':'',out.noMiles?out.noMiles+' have no miles.':'',out.named?out.named+' name the people aboard.':'',out.ignored.length?'Columns not used: '+out.ignored.join(', ')+'.':''].filter(Boolean).join(' ');
      const missing=out.entries.filter(r=>!r.passageOnly&&r.tidal&&!r.small&&!r.boatLength);
      if(missing.length)$('csvSummary').textContent+=' '+missing.reduce((n,r)=>n+r.miles,0).toFixed(2)+' tidal NM need boat length or confirmation under 24 m. You can edit these after import.';
      $('csvErrors').replaceChildren(...out.errors.slice(0,20).map(t=>el('li',t)));
      const t=el('table',''),line=(cells,tag)=>{const r=el('tr','');r.append(...cells.map(c=>el(tag,String(c))));return r};
      t.append(line(['Dates','Boat','Route','Role','Days','NM'],'th'),...out.entries.slice(0,8).map(r=>line([r.start===r.end?r.start:r.start+' – '+r.end,r.boat,[r.from,r.to].filter(Boolean).join(' – '),r.role,r.passageOnly?'—':r.days,r.passageOnly?r.miles+' · passage only':r.miles],'td')));
      $('csvPreview').append(t);$('csvImport').disabled=!csvRows.length;$('csvImport').textContent='Import '+csvRows.length;
    }catch(err){$('csvSummary').textContent=err.message}
  }
  async function importCsv(){
    $('csvImport').disabled=true;
    try{
      const all=csvRows.length;data=await api('experience-save',{account:user.email,entries:csvRows.map(row=>({id:null,version:0,row})),fill:true});redraw();const skipped=data.skipped;
      $('pastStatus').textContent=all-skipped-data.updated+' past trips imported.'+(data.updated?' People added to '+data.updated+' already there.':'')+(skipped?' '+skipped+' were already there.':'');csvRows=[];$('csvDialog').close();
    }catch(err){$('csvSummary').textContent=err.message;$('csvImport').disabled=false}
  }
  async function addPages(e){
    const files=[...e.target.files],failed=[];e.target.value='';let added=0,known=0;
    uploading=true;
    try{
    for(const file of files){
      $('pastStatus').textContent='Adding photo '+(added+known+failed.length+1)+' of '+files.length+'…';
      try{const image=await Gallery.prepare(file);if(await Gallery.post('page-upload',{digest:image.digest,leg:null},image))added++;else known++}
      catch(err){failed.push(file.name+': '+err.message)}
    }
    }finally{uploading=false}
    data=await api('passport');redraw();
    $('pastStatus').textContent=[added+(added===1?' page added.':' pages added.'),known?known+' already here.':'',failed.length?'Not added: '+failed.join('; '):''].filter(Boolean).join(' ');
  }
  function openPage(id){pastPage=id;$('pageImage').src=pageSrc(id);$('pageMsg').textContent='';$('pageDialog').showModal()}
  let uploading=false;
  const busy=()=>uploading||['claimDialog','moveDialog','pastDialog','csvDialog','pageDialog','placeDialog'].some(id=>$(id).open)||Logbook.busy()||TripPhotos.busy();
  function hide(){turn++;if($('passport'))$('passport').hidden=true}
  function mount(){
    $('myLog').onclick=()=>toLogbook().catch(msg);
    $('cancelMove').onclick=()=>$('moveDialog').close();
    $('moveForm').onsubmit=guarded($('moveForm'),$('moveMsg'),async f=>{
      const had=TripPhotos.count(moving.leg);
      await send('experience-move',{id:moving.leg,adventure:f.adventure.value});$('moveDialog').close();
      // The photos went with the trip. Said, so nobody looks for them on a card that is gone.
      if(had)$('pastStatus').textContent='Added to the trip. Its photos are in Memories there, marked Only me.';
    });
    if($('confirmLengths'))$('confirmLengths').onclick=confirmLengths;
    if($('addPassage')){
      $('addPassage').onclick=()=>openPast(null,null,true);
      $('pastForm').elements.passageOnly.onchange=passageMode;
    }
    $('addPast').onclick=()=>openPast();$('pastForm').addEventListener('invalid',e=>{if($('pastMore').contains(e.target))$('pastMore').open=true},true);
    // Tidal miles count with a boat under 24 m: ticking the box shows where to say so.
    $('pastForm').elements.tidal.addEventListener('change',e=>{const f=$('pastForm').elements;if(e.target.checked&&!(+f.boatLength.value>0)&&!f.small.checked)$('pastMore').open=true});$('cancelPast').onclick=()=>$('pastDialog').close();
    $('pastForm').onsubmit=e=>{const again=e.submitter===$('nextPast');return guarded($('pastForm'),$('pastMsg'),f=>submitPast(f,again))(e)};
    $('importPast').onclick=()=>{csvRows=[];$('csvSummary').textContent='';$('csvErrors').replaceChildren();$('csvPreview').replaceChildren();$('csvImport').disabled=true;$('csvImport').textContent='Import';$('csvDialog').showModal()};
    $('csvFile').onchange=readCsv;$('csvImport').onclick=importCsv;$('cancelCsv').onclick=()=>$('csvDialog').close();
    $('csvTemplate').onclick=()=>download('deckfin-past-trips.csv','text/csv',PastLog.template);
    $('csvPrompt').onclick=async()=>{
      try{await navigator.clipboard.writeText(PastLog.prompt);$('csvSummary').textContent='Prompt copied. Paste it into your assistant together with the pages.'}
      catch{download('deckfin-logbook-prompt.txt','text/plain',PastLog.prompt)}
    };
    $('pageFiles').onchange=e=>addPages(e).catch(err=>{$('pastStatus').textContent=err.message});
    $('closePage').onclick=()=>$('pageDialog').close();$('pageEntry').onclick=()=>{$('pageDialog').close();openPast(null,pastPage)};
    $('removePage').onclick=async()=>{if(!confirm('Remove this photo? Trips you copied from it stay.'))return;try{await send('page-delete',{id:pastPage});$('pageDialog').close()}catch(err){$('pageMsg').textContent=err.message}};
    $('passportTab').onclick=()=>show().catch(err=>{$('passportMsg').textContent=err.message});
    $('renamePassport').onclick=()=>{$('nameForm').hidden=!$('nameForm').hidden;$('nameForm').elements.holder.value=data?.name||'';if(!$('nameForm').hidden)$('nameForm').elements.holder.focus()};
    $('goalLevel').onchange=$('goalCourse').onchange=saveGoal;
    $('nameForm').onsubmit=guarded($('nameForm'),$('passportMsg'),async f=>{await send('passport-name',{name:f.holder.value});$('nameForm').hidden=true});
    $('claimForm').onsubmit=guarded($('claimForm'),$('claimMsg'),async f=>{
      const log={role:f.role.value,days:+f.days.value,miles:+f.miles.value,planned:+f.planned.value,tidal:f.tidal.checked,small:f.small.checked,overnight:f.overnight.checked};
      await send('passport-leg',{leg:claiming.leg,version:claiming.version,aboard:claiming.aboard||!claiming.own||claiming.manual,log:claiming.own&&!claiming.manual?null:log,journal:{night:f.night.value===''?null:+f.night.value,notes:f.notes.value}});$('claimDialog').close();offer();Itinerary.draw();
      if(!views.hidden)loadOverview().catch(msg);
      if($('passport').hidden)msg('Saved to your logbook. Only you can see it.');
    });
    $('unclaim').onclick=()=>guarded($('claimForm'),$('claimMsg'),async()=>{await send('passport-leg',{leg:claiming.leg,version:claiming.version,aboard:true,log:null,journal:claiming.journal});$('claimDialog').close();offer()})(new Event('click'));
    $('cancelClaim').onclick=()=>$('claimDialog').close();$('cancelPlace').onclick=()=>$('placeDialog').close();
    if($('placePlus')){$('placePlus').onclick=()=>{placeZoom=Math.min(17,placeZoom+1);drawPlace()};$('placeMinus').onclick=()=>{placeZoom=Math.max(3,placeZoom-1);drawPlace()}}
    $('placeForm').onsubmit=guarded($('placeForm'),$('placeMsg'),async f=>{
      await send('place-save',{place:{id:editing.place?.id||null,lat:editing.at[0],lon:editing.at[1],name:f.namedItem('name').value,island:f.island.value,country:f.country.value}});$('placeDialog').close();
    });
    $('removePlace').onclick=()=>guarded($('placeForm'),$('placeMsg'),async()=>{await send('place-delete',{id:editing.place.id});$('placeDialog').close()})(new Event('click'));
    $('printCv').onclick=()=>{document.body.classList.add('cvPrint');window.print()};
    window.addEventListener('afterprint',()=>document.body.classList.remove('cvPrint'));
    $('logCsv').onclick=()=>download('deckfin-logbook.csv','text/csv','\ufeff'+csv(data.legs));
    const c=canvas();$('passportTiles').checked=cloudTiles;layersOn('passportTiles');$('passportCredit').hidden=!cloudTiles;
    $('passportTiles').onchange=()=>{$('passportCredit').hidden=!$('passportTiles').checked;map()};
    const step=d=>{zoomTo=Math.max(0,Math.min(16,zoomTo+d));map()};
    $('worldIn').onclick=()=>step(1);$('worldOut').onclick=()=>step(-1);$('worldFit').onclick=()=>{fitMap();map()};
    BigMap.hands(c,{zoom:step,pan(dx,dy){const s=256*2**zoomTo;middle=[middle[0]-dx/s,Math.max(0,Math.min(1,middle[1]-dy/s))];map()}});
    new ResizeObserver(map).observe(c);
  }
  return {...pure,mount,goal:()=>data?goal():null,data:()=>data,send,confirmLengths,lengths:()=>unknownLengths(),load,reload,row:historyRow,openPast,addConfirmed,sameTrip,markLine,unlogged:()=>data?unlogged():[],savePast,confirmLeg:l=>l.own&&!l.manual?inLogbook(l):openClaim(l),offer,log,logged,rescue,restore,busy,show,hide,map,repaint:redraw,visible:()=>!$('passport').hidden,onMap:onPage,placeZoom:()=>placeZoom};
})();
if(typeof module!=='undefined')module.exports=Passport;
