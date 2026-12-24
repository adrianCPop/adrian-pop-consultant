'use strict';
// Every leg of the open adventure in order, recorded or only logged. No track is drawn for the latter.
const Itinerary=(()=>{
  let editing=null;
  const day=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
  const room=()=>Together.room();
  const rowOf=l=>lastRows.find(r=>r.trip.trip===l.trip&&r.trip.source===l.source);
  const gpsMiles=l=>{const r=rowOf(l);return r?Activity.segment(r.points,0,r.points.length-1).distance:null};
  function totals(){
    if(room().legs.some(l=>l.count&&!rowOf(l)))return {text:'Reading the recorded legs…'};
    const gps=room().legs.reduce((s,l)=>s+(gpsMiles(l)||0),0),log=room().manual.reduce((s,l)=>s+l.miles,0);
    return {gps,log,text:log?(gps+log).toFixed(2)+' NM · '+gps.toFixed(2)+' GPS + '+Number(log.toFixed(2))+' logbook':gps.toFixed(2)+' NM GPS'};
  }
  // A photo with no place on any track, taken on the day of a leg nobody recorded.
  const legOf=p=>p.leg===null&&p.taken!==null?room()?.manual.find(l=>date(p.taken)>=l.date&&date(p.taken)<=l.end)||null:null;
  const name=l=>l.from+' – '+l.to;
  // Each track is measured once; the best mile of the trip leads to its place.
  const measured=new WeakMap();
  const measure=row=>{if(!measured.has(row.points))measured.set(row.points,Metrics.analyse(row.points,{truncated:row.trip.count>row.points.length}));return measured.get(row.points)};
  function records(){
    const r=room(),legs=(r?.legs||[]).map(l=>({l,row:rowOf(l)})).filter(x=>x.row?.points.length>1&&['GPX','Device'].includes(label(x.l).kind)).map(x=>({...x,metrics:measure(x.row)})).filter(x=>x.metrics.left!==null&&x.metrics.miles>=.05);
    $('tripAsk').hidden=!legs.length||archive;
    if(!legs.length){$('tripCompare').hidden=true;return}
    const top=legs.filter(x=>x.metrics.best).sort((a,b)=>b.metrics.best.speed-a.metrics.best.speed)[0];
    $('tripBest').hidden=!top;
    if(top){$('tripBest').textContent='Best mile '+top.metrics.best.speed.toFixed(1)+' kn · '+label(top.l).title;$('tripBest').onclick=()=>Shell.voyage(top.row.trip).then(()=>$('showBest').click()).catch(msg)}
    legs.sort((a,b)=>a.metrics.left-b.metrics.left);
    const said=Metrics.compare(legs.map(x=>({name:label(x.l).title,metrics:x.metrics})));$('tripCompare').hidden=!said.length||archive;
    $('tripCompare').querySelector('ul').replaceChildren(...said.map(t=>el('li',t)));
    $('askTrip').onclick=()=>Ai.open({id:'trip '+r.owner+' '+r.id,name:r.name,legs:legs.map(x=>({metrics:x.metrics,wind:Passage.windFor(x.row.trip,x.row.points),said:Metrics.findings(x.row.points,x.metrics).map(f=>f.text),from:x.l.from,to:x.l.to})),boat:{model:r.boatModel,length:r.boatLength}});
  }
  function draw(){
    const r=room();$('itinerary').hidden=!r;
    if(!r){$('tripAsk').hidden=$('tripCompare').hidden=true;return}
    records();
    const owner=r.access==='owner';
    $('addManual').hidden=!owner;$('itineraryTotal').textContent=totals().text;
    const rows=order(r);
    numbers.clear();
    $('itineraryList').replaceChildren(...rows.map(({l,typed},i)=>{
      const row=el('article','',typed?'itineraryRow typed':'itineraryRow'),miles=typed?l.miles:gpsMiles(l),no=el('span',String(i+1),'legNo'),words=el('span','','legWords'),far=el('span','','legMiles');
      const when=typed?[day.format(Date.parse(l.date)),l.end!==l.date?day.format(Date.parse(l.end)):''].filter(Boolean).join(' – '):day.format(l.start);
      no.setAttribute('aria-hidden','true');
      if(miles!==null)far.append(el('b',String(Number(miles.toFixed(miles<100?1:0)))),'\u202fNM');
      if(!typed){const at=lastRows.indexOf(rowOf(l));if(at>=0){numbers.set(at,i+1);no.style.background=routeColor(at)}}
      const facts=typed?[when,l.hours!==null?l.hours+' h':'',l.night?l.night+' h at night':'','From logbook · no GPS']:[when,took(l),photosOn(r,l)];
      words.append(el('strong',typed?l.from+' – '+l.to:label(l).title),el('small',facts.filter(Boolean).join(' · ')));
      if(!typed){
        const go=button('',async()=>{const t=trips.find(t=>t.trip===l.trip&&t.source===l.source);if(t&&!stays(t)){showOverview(false);if(!same(current,t))await select(t)}});
        go.className='legGo';go.title='Replay';go.append(no,words,far,Icon.of('next'));row.append(go);return row;
      }
      const line=el('div','','legPaper'),actions=el('div','','actions');line.append(no,words,far);row.append(line);
      const photos=r.photos.filter(p=>legOf(p)===l);
      if(photos.length){
        const strip=el('div','','legShots');
        strip.append(...photos.map(p=>{const b=button('',()=>Gallery.view(p.id)),img=el('img','');img.src='api/photo?'+new URLSearchParams({id:p.id,size:'thumb'});img.alt='';img.loading='lazy';b.setAttribute('aria-label','Open photo of '+name(l));b.append(img);return b}));
        row.append(strip);
      }
      if(l.note)row.append(el('p',l.note));
      if(r.access!=='guest'){const b=button('Add to my logbook',()=>Passport.log(l.id));if(Passport.logged(l.id))Icon.on(b,'check','In my logbook');actions.append(b)}
      if(owner){const b=button('Edit',()=>open(l));b.className='plain';actions.append(b)}
      if(actions.children.length)row.append(actions);
      return row;
    }));
    drawAtlas();
  }
  // The number of a leg in the list, also written on its line on the map.
  const numbers=new Map();
  const order=r=>[...r.legs.map(l=>({at:l.start,l})),...r.manual.map(l=>({at:Date.parse(l.date),l,typed:true}))].sort((a,b)=>date(a.at)===date(b.at)?(a.typed?1:0)-(b.typed?1:0)||a.at-b.at:a.at-b.at);
  // The same number for a recorded leg wherever it is named. Undefined while its trip is not loaded.
  const place=(r,t)=>{const at=r?order(r).findIndex(x=>!x.typed&&x.l.trip===t.trip&&x.l.source===t.source):-1;return at<0?undefined:at+1};
  const took=l=>{const p=rowOf(l)?.points;if(!p||p.length<2)return '';const m=Math.round((p.at(-1).ts-p[0].ts)/60000);return Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')};
  const photosOn=(r,l)=>{const n=r.photos.filter(p=>p.leg===l.leg).length;return n?n+(n===1?' photo':' photos'):''};
  function open(l=null){
    editing=l;const f=$('manualForm').elements,names=['from','to','date','end','miles','hours','night','note'];
    $('manualForm').reset();$('manualMsg').textContent='';$('manualTitle').textContent=l?'Edit leg without GPS':'Leg without GPS';
    for(const k of names)f.namedItem(k).value=l?.[k]??'';
    f.recorded.replaceChildren(new Option('Not recorded',''),...room().legs.map(x=>new Option(label(x).title+' · '+x.date,x.leg)));
    $('recordedLabel').hidden=$('removeManual').hidden=!l;$('manualDialog').showModal();f.from.focus();
  }
  async function act(fn){
    $('manualMsg').textContent='';$('manualForm').inert=true;
    try{await fn();$('manualDialog').close()}catch(err){$('manualMsg').textContent=err.message}finally{$('manualForm').inert=false}
  }
  function mount(){
    $('addManual').onclick=()=>open();$('cancelManual').onclick=()=>$('manualDialog').close();
    $('manualForm').onsubmit=e=>{
      e.preventDefault();const f=e.target.elements,get=k=>f.namedItem(k).value,maybe=k=>get(k)===''?null:+get(k);
      act(async()=>{
        if(editing&&f.recorded.value){
          if(!confirm('Replace this leg with the recording? Everyone keeps their own logbook entry and notes.'))throw Error('Nothing changed.');
          await Together.own('manual-remove',{leg:editing.id,recorded:f.recorded.value});return;
        }
        const known=new Set(room().manual.map(l=>l.id));
        await Together.own('manual-save',{leg:{id:editing?.id||null,version:editing?.version||0,row:{date:get('date'),end:get('end')||get('date'),from:get('from'),to:get('to'),miles:+get('miles'),hours:maybe('hours'),night:maybe('night'),note:get('note')}}});
        const added=room().manual.find(l=>!known.has(l.id));
        if(added)Passport.log(added.id).catch(msg);
      });
    };
    $('removeManual').onclick=()=>{if(confirm('Remove this leg for everyone? Confirmed entries of the crew stay in their own logbooks.'))act(()=>Together.own('manual-remove',{leg:editing.id,recorded:null}))};
  }
  return {mount,draw,number:i=>numbers.get(i),place,totals,legOf,name,busy:()=>$('manualDialog').open};
})();
