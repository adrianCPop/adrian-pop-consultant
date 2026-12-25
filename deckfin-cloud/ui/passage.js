'use strict';
const Passage=(()=>{
  let sky=null,sailed,report,found=[],events=[],bins=[],wx=null,book=new Map(),storageKey,activeEvent=null;
  const fmt=(n,unit='',d=1)=>Number.isFinite(n)?n.toFixed(d)+unit:'—';
  const names={port:'Port turn',starboard:'Starboard turn',stop:'Stop',tack:'Possible tack',gybe:'Possible gybe',up:'Headed up',away:'Bore away'};
  function open(preserve){
    report=Sailing.summary(points);if(!preserve){wx=sky=null;$('wxTable').replaceChildren();$('wxState').textContent='';$('clearWeather').hidden=true;$('wxMsg').textContent=''} // Another leg, another wind.
    found=SailEvents.detect(points);bins=Sailing.polar(points);
    if($('boatCrew'))$('boatCrew').disabled=false;
    $('passageCard').disabled=$('cockpitMode').disabled=false;
    const waves=Sailing.waves(points),motion=Sailing.heave(points),roll=profile.stats.roll;
    // Polar and sea need wind, water speed, waves or roll. A plain GPS track has none: no empty tab then.
    const seaTab=document.querySelector('[data-panel="performance"]');
    if(seaTab){seaTab.hidden=!(bins.length||waves||motion||roll||profile.stats.stw);if(seaTab.hidden&&!$('performance').hidden)document.querySelector('[data-panel="timeline"]').click()}
    $('waveNote').textContent=motion?'Boat heave estimate from '+motion.count+' complete cycles. Vessel response can differ from actual waves.':'Wave readings require recorded estimates or continuous IMU heave samples in metres at 2 Hz or faster.';
    // A summary must never stand in the way of the replay.
    if($('story'))try{story()}catch{sailed=null;$('story').replaceChildren();$('records').replaceChildren();$('findings').hidden=true;for(const b of $('storyActions').children)b.hidden=true}
    $('wxLoad').hidden=archive||!user;
    if(!preserve&&!archive&&user){$('wxLoad').textContent='Look up the weather';try{const kept=JSON.parse(localStorage.getItem(skyKey()));if(Array.isArray(kept)&&kept.length&&kept[0].ts<=points[0].ts&&kept.at(-1).ts>=points.at(-1).ts){sky=kept;wx=Weather.hourly(kept)}}catch{}}
    name();if(sky&&!preserve){$('wxState').textContent=Weather.summary(sky);$('wxLoad').textContent='Look it up again';$('wxTable').replaceChildren(rowsOf(sky))}
    statRow($('sailStats'),[['Daylight',fmt(report.dayNM,'',2),'NM'],['Night',fmt(report.nightNM,'',2),'NM'],
      ['Direct',fmt(report.directNM,'',2),'NM'],['Direct / sailed',fmt(report.efficiency),'%']]);
    $('passageNote').textContent='Day '+duration(Math.round(report.dayMs/1000)*1000)+' · Night '+duration(Math.round(report.nightMs/1000)*1000)+
      ' · Estimated from sun position. Direct distance ignores obstacles and planned stops.'+(profile.gaps?' Time gaps over 5 min excluded.':'');
    statRow($('seaStats'),[[waves?.height!=null?'Median Hs':'Heave H⅓',fmt(waves?.height??motion?.height,'',2),'m'],[waves?.period!=null?'Wave period':'Heave period',fmt(waves?.period??motion?.period),'s'],
      ['Peak |roll|',roll?fmt(Math.max(Math.abs(roll.min),Math.abs(roll.max))):'—','°'],['Water speed',fmt(profile.stats.stw?.max),'kn max']]);
    const winds=[...new Set(bins.map(b=>b.wind))].sort((a,b)=>a-b);
    $('windBin').replaceChildren(...winds.map(w=>new Option(w+'–'+(w+5)+' kn TWS',w)));
    $('windBin').hidden=$('polarGraph').hidden=!winds.length;
    if(!preserve){
      $('filterEvents').value='all';
      loadLog();
    }
    const url=new URL(DeckLog.weatherURL(points));
    $('wxLocation').textContent='Mid-track area · '+url.searchParams.get('latitude')+'°, '+url.searchParams.get('longitude')+'° · '+date(points[0].ts)+' to '+date(points.at(-1).ts)+' UTC';
    $('weatherLink').href=url.href;
    listEvents();drawPolar();
  }
  // The wind of a leg is the person's own word, kept on this device. Without it a turn stays a turn.
  const DIRS='N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' '),winds=new Map(),windKey=()=>'deckfin.wind.'+(user?.email||'')+'.'+tripKey(current)+(current?.source==='local'?'.'+points[0]?.ts:'');
  function name(){
    let kept=winds.get(windKey())||'';if(!kept)try{kept=localStorage.getItem(windKey())||''}catch{}
    const pick=$('windFrom');if(pick.options.length<2)pick.replaceChildren(new Option('Not known',''),...DIRS.map(d=>new Option(d,d)),new Option('As in the weather','wx'));
    pick.lastElementChild.disabled=!wx;
    pick.value=DIRS.includes(kept)||kept==='wx'&&wx?kept:'';
    const typed=DIRS.includes(pick.value)?DIRS.indexOf(pick.value)*22.5:null,model=typed===null&&!!wx&&kept==='wx';
    events=SailEvents.winded(points,found,ts=>model?DeckLog.weatherAt(wx,ts)?.direction??null:typed);
    $('eventCount').textContent=points.length>20000?'Detector limited to 20,000 samples':SailEvents.dense(points)?events.length+' detected event'+(events.length===1?'':'s'):'Positions too far apart to detect turns';
    // Asked once for each leg, where there is a turn to name. The answer can be changed under Manoeuvres.
    const asks=!archive&&(!kept||kept==='wx'&&!wx)&&found.some(e=>['port','starboard'].includes(e.type));$('windAsk').hidden=!asks;
    if(asks){
      const some=(n,t)=>n+' '+t+(n===1?'':'s'),all=SailEvents.options(points,found).filter(o=>o.tacks+o.gybes);
      // Someone aboard knows better than a model, so the model is one of the answers.
      const by=wx?SailEvents.winded(points,found,ts=>DeckLog.weatherAt(wx,ts)?.direction??null):[],n=t=>by.filter(e=>e.type===t).length;
      $('windModel').hidden=!wx;if(wx)$('windModel').textContent='Use the weather estimate: '+some(n('tack'),'tack')+', '+some(n('gybe'),'gybe');
      $('windLook').hidden=!!wx;if(!all.length&&!wx)$('windAsk').hidden=true;
      $('windOptions').replaceChildren(...all.sort((a,b)=>a.unlikely-b.unlikely).map(o=>{
        const b=button('',()=>wind(o.name));b.className='windOption';b.append(el('strong',o.name),el('span',[o.tacks?some(o.tacks,'tack'):'',o.gybes?some(o.gybes,'gybe'):''].filter(Boolean).join(', ')));
        if(o.unlikely)b.append(el('small','Unlikely unless motoring: often straight into it'));return b;
      }));
    }
    const count=t=>events.filter(e=>e.type===t).length,lost=t=>{const v=events.filter(e=>e.type===t).map(e=>sailed?.turns.find(x=>x.index===e.index)?.lost).filter(Number.isFinite);return v.length>=3?', typically losing '+fmt(Metrics.median(v))+' kn':''};
    const some=n=>n===1?'':'s',known=events.some(e=>e.by==='wind'),bare=model?events.filter(e=>['port','starboard'].includes(e.type)&&!Number.isFinite(DeckLog.weatherAt(wx,points[e.index].ts)?.direction)).length:0,left=count('port')+count('starboard')-bare;
    $('windSaid').textContent=known||typed!==null?'Wind '+(model?'as in the weather estimate':'from '+pick.value)+': '+count('tack')+' tack'+some(count('tack'))+' and '+count('gybe')+' gybe'+some(count('gybe'))+'.'+(bare?' '+bare+(bare===1?' turn has':' turns have')+' no weather for that hour.':'')+(left?' '+left+(left===1?' turn':' turns')+' could not be named: too short, too slow or too close to another.':''):'';
    $('windNote').textContent=known||typed!==null||model?count('tack')+' tack'+some(count('tack'))+lost('tack')+' and '+count('gybe')+' gybe'+some(count('gybe'))+lost('gybe')+', by the wind '+(model?'of the weather estimate':'you chose')+(model?'. A model can be wrong near land.':'. One direction for a whole leg is a simplification.'):'';
  }
  // Looked up once for a leg and kept on this device, because the past does not change.
  const skyKey=()=>windKey().replace('deckfin.wind.','deckfin.sky.');
  const rowsOf=rows=>Weather.table(rows,false,r=>{seek(nearest(points.map(p=>p.ts),r.ts));$('map').scrollIntoView({block:'nearest'})});
  function useSky(rows){
    sky=rows;wx=Weather.hourly(rows);
    $('wxState').textContent=Weather.summary(rows)||'No estimate for this leg.';$('wxLoad').textContent='Look it up again';
    $('wxTable').replaceChildren(rowsOf(rows));
    name();listEvents();render();
  }
  async function lookUp(){
    const key=skyKey();$('wxLoad').disabled=$('windLook').disabled=true;$('wxState').textContent='Looking up the weather…';
    try{
      const rows=(await Weather.ask(Weather.track(points))).map(({ts,lat,lon,late,wind,gust,from,temp,code,wave,wavePeriod})=>({ts,lat:+lat.toFixed(3),lon:+lon.toFixed(3),late,wind,gust,from,temp,code,wave,wavePeriod}));
      try{localStorage.setItem(key,JSON.stringify(rows))}catch{} // Without room it is looked up again next time.
      if(key===skyKey())useSky(rows);
    }catch(err){if(key===skyKey()){$('wxState').textContent=err.message;if(!$('windAsk').hidden)msg(err)}}
    finally{$('wxLoad').disabled=$('windLook').disabled=false}
  }
  function wind(v){
    winds.set(windKey(),v);try{localStorage.setItem(windKey(),v)}catch{msg('The wind is kept until you close the page: this browser does not allow saving it.')}
    name();listEvents();
  }
  // The passage in plain words and its records, each with its place on the track.
  function story(){
    sailed=Metrics.analyse(points,{truncated:current?.count>points.length});
    const said=Metrics.story(sailed),turns=sailed.turns.filter(t=>t.lost!==null);
    $('story').replaceChildren(...(said.length?[el('p',said.join(' '))]:[]));
    statRow($('records'),[['Best mile',fmt(sailed.best?.speed),'kn'],['Under way',fmt(sailed.movingSpeed??NaN),'kn'],
      ['Course wander',sailed.wander===null?'—':'±'+fmt(sailed.wander),'°'],['Lost per turn',turns.length?fmt(Metrics.median(turns.map(t=>t.lost))):'—','kn']]);
    for(const [id,part,text] of [['showBest',sailed.best,'Best mile'],['showStraight',sailed.straight,'A straight run']]){
      $(id).hidden=!part;$(id).onclick=()=>show(part,text);
    }
    const found=Metrics.findings(points,sailed),list=$('findings').querySelector('ul');$('findings').hidden=!found.length;
    list.replaceChildren(...found.map(f=>{
      const li=el('li',f.text);if(f.start!==undefined&&f.end>f.start){const b=button(f.label,()=>show(f,'This stretch',f.at));li.append(' ',b)}
      return li;
    }));
    // Practice tracks are not sailing, and an open file stays on the device.
    $('askLeg').hidden=archive||!user||!current||!['GPX','Device'].includes(label(current).kind)||!said.length;
    $('askLeg').onclick=()=>{const log=logOf(current);Ai.open({id:'leg '+tripKey(current),name:label(current).title,legs:[{metrics:sailed,wind:windFor(current,points),said:Metrics.findings(points,sailed).map(f=>f.text),from:log?.from,to:log?.to}],boat:{model:log?.boatModel,length:log?.boatLength}})};
  }
  function show(part,text,at=part.start){
    stop();anchor=part.start;pinned=part.end;document.querySelector('#legTabs [data-leg=charts]').click();
    $('guide').textContent=text+' is selected. Clear the selection to see the whole leg.';fit(part.start,part.end);seek(at);$('map').scrollIntoView({block:'nearest'});
  }
  function listEvents(){
    activeEvent=null;
    const filter=$('filterEvents').value;
    const selected=events.filter(e=>filter==='all'||filter===(e.type==='stop'?'stop':['tack','gybe'].includes(e.type)?'wind':'turn'));
    const list=$('eventList');list.replaceChildren();
    if(!selected.length)list.append(el('p',points.length>20000?'Split this recording into shorter segments to detect events.':SailEvents.dense(points)?'No matching events in this recording.':'The positions in this recording are too far apart to tell where the boat turned. A track with one every 10 seconds or less shows its turns.','hint'));
    for(const e of selected){
      const b=button('',()=>{
        metric=e.type==='stop'?'sog':'cog';if(!profile.stats[metric])metric=channelKeys()[0];
        anchor=pinned=null;$('guide').textContent=defaultGuide;
        setupCharts();seek(e.index);$('map').scrollIntoView({block:'nearest'});
      });
      b.dataset.index=e.index;
      b.append(el('time',(date(points[0].ts)===date(points.at(-1).ts)?'':date(points[e.index].ts)+' ')+utc(points[e.index].ts)),
        el('strong',names[e.type]),el('span',e.type==='stop'?duration(points[e.end].ts-points[e.index].ts):fmt(Math.abs(e.delta),'°',0)+lossOf(e)));
      list.append(b);
    }
  }
  // Only when someone said where the wind came from, or chose the estimate. Also for a leg that is not open.
  function windFor(t,pts){
    const own='.'+(user?.email||'')+'.'+tripKey(t)+(t.source==='local'?'.'+pts[0]?.ts:'');let v=winds.get('deckfin.wind'+own)||'',table=null;
    try{v||=localStorage.getItem('deckfin.wind'+own)||'';if(v==='wx')table=Weather.hourly(JSON.parse(localStorage.getItem('deckfin.sky'+own))||[])}catch{}
    if(v==='wx'&&!table&&same(t,current))table=wx;
    const from=DIRS.indexOf(v);if(from<0&&!table)return null;
    const named=SailEvents.winded(pts,SailEvents.detect(pts),ts=>table?DeckLog.weatherAt(table,ts)?.direction??null:from*22.5),n=k=>named.filter(e=>e.type===k).length;
    return {from:table?'a weather model, hour by hour':v,source:table?'model estimate, can be wrong near land':'said by the sailor, one direction for the whole leg',possible_tacks:n('tack'),possible_gybes:n('gybe')};
  }
  function lossOf(e){const t=sailed?.turns.find(t=>t.index===e.index);return t&&t.lost!==null?' · −'+t.lost.toFixed(1)+' kn'+(t.recovery?', back in '+Math.round(t.recovery)+' s':''):''}
  function drawPolar(){
    if(!bins.length){
      $('polarNote').textContent='Load a local Black Box recording with true wind speed, signed wind angle and speed through water to plot a polar.';return;
    }
    const data=bins.filter(b=>b.wind===+$('windBin').value);
    $('polarNote').textContent=data.map(b=>b.angle+'° · '+fmt(b.speed,' kn')+' ('+b.count+')').join('   /   ')+' · 15° bins, sample count in brackets.';
    if($('performance').hidden)return;
    const {pen:g,w,h}=surface($('polarGraph'));if(!w||!h)return;
    const radius=Math.min(w/2-34,h/2-24),top=Math.max(2,Math.ceil(Math.max(...data.map(b=>b.speed))/2)*2);
    g.save();g.translate(w/2,h/2);g.strokeStyle=Theme.pick('#38545d','#c5d5d8');g.textAlign='center';g.fillStyle=Theme.pick('#b8d5da','#486069');
    for(let i=1;i<=4;i++){
      const r=radius*i/4;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();
      g.fillText(fmt(top*i/4,' kn'),-r,-4);
    }
    for(let a=0;a<=180;a+=30){
      const t=a*Math.PI/180,x=Math.sin(t),y=-Math.cos(t);
      g.beginPath();g.moveTo(0,0);g.lineTo(radius*x,radius*y);g.stroke();g.fillText(a+'°',(radius+17)*x,(radius+17)*y+4);
    }
    g.strokeStyle=Theme.ink('#78e2cd');g.fillStyle=Theme.ink('#ff995d');g.lineWidth=2;
    let last;
    for(const b of data){
      const t=Math.min(180,b.angle+7.5)*Math.PI/180,r=radius*b.speed/top,x=r*Math.sin(t),y=-r*Math.cos(t);
      if(last&&b.angle-last.angle===15){g.beginPath();g.moveTo(last.x,last.y);g.lineTo(x,y);g.stroke()}
      g.beginPath();g.arc(x,y,4,0,Math.PI*2);g.fill();last={x,y,angle:b.angle};
    }
    g.restore();
  }
  function gauge(id,v,max,heel){
    const {pen:g,w,h}=surface($(id));if(!w||!h)return;
    const r=Math.min(w*.42,h*.58),ok=Number.isFinite(v);
    g.save();g.translate(w/2,h*.67);g.textAlign='center';g.lineCap='round';
    g.lineWidth=5;g.strokeStyle=Theme.pick('#264652','#d3e0e2');g.beginPath();g.arc(0,0,r,Math.PI,Math.PI*2);g.stroke();
    if(ok){
      const frac=Math.max(0,Math.min(1,heel ? 0.5+v/(2*max):v/max)),a=Math.PI*(1+frac);
      g.strokeStyle=Theme.ink(heel?'#84c4ff':'#ff935a');g.beginPath();g.arc(0,0,r,heel?1.5*Math.PI:Math.PI,a,heel&&v<0);g.stroke();
      g.lineWidth=2;g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(a)*r*.9,Math.sin(a)*r*.9);g.stroke();
      g.fillStyle=g.strokeStyle;g.beginPath();g.arc(0,0,4,0,Math.PI*2);g.fill();
    }
    g.font='11px system-ui';g.fillStyle=Theme.pick('#a7c7cb','#486069');
    g.fillText(heel?'−'+max:'0',-r,16);g.fillText(heel?'+'+max:max,r,16);
    g.fillStyle=Theme.pick('#e7f2ef','#0c2a35');g.font='600 15px system-ui';g.fillText((heel?'Roll ':'SOG ')+fmt(v,heel?'°':' kn'),0,33);g.restore();
  }
  function tick(i){
    const p=points[i];if(!p||!report)return;
    const light=Sailing.daylight(p.ts,p.lat,p.lon);
    Icon.on($('lightState'),light?'sun':'moon',light?'Daylight':'Night');
    const currentEvent=$('eventList').querySelector('[data-index="'+i+'"]');
    if(currentEvent!==activeEvent){
      activeEvent?.removeAttribute('aria-current');currentEvent?.setAttribute('aria-current','true');activeEvent=currentEvent;
    }
    if(!$('helm').hidden){
      gauge('speedDial',p.sog,Math.max(10,Math.ceil((profile.stats.sog?.max||0)/5)*5),false);
      gauge('heelDial',p.roll,60,true);
      const flow=Sailing.current(p),set=Activity.bearing(flow?.set);
      $('helmData').replaceChildren(...[
        ['Estimated current',flow?fmt(flow.drift,' kn')+(set?' · '+set.text:''):'Needs HDT & STW'],
        ['True wind',fmt(p.tws,' kn')+' / '+fmt(p.twa,'°',0)],
        ['Wave Hs / period',fmt(p.hs,' m')+' / '+fmt(p.wavePeriod,' s')],
        ['Depth',fmt(p.depth,' m')]
      ].map(([k,v])=>{const box=el('div','');box.append(el('small',k),el('strong',v));return box}));
    }
    const row=DeckLog.weatherAt(wx,p.ts);
    $('weatherBar').hidden=!wx;
    if(wx)$('weatherBar').textContent='Weather estimate · '+utc(p.ts).slice(0,2)+':00 UTC · '+(row?
      'Model wind '+fmt(row.speed,' kn')+' from '+fmt(row.direction,'°',0)+' · '+fmt(row.temp,' °C'):'No estimate this hour');
  }
  function mount(){
    $('cockpitMode').onclick=()=>{
      $('helm').hidden=!$('helm').hidden;$('cockpitMode').setAttribute('aria-pressed',!$('helm').hidden);render();
    };
    $('passageCard').onclick=()=>VoyageCard.download(profile,report).catch(msg);
    $('filterEvents').onchange=listEvents;
    $('windFrom').onchange=()=>wind($('windFrom').value||'-');$('windSkip').onclick=()=>wind('-');
    $('windBin').onchange=drawPolar;
    new ResizeObserver(drawPolar).observe($('polarGraph'));
    new ResizeObserver(()=>{if(!$('helm').hidden)tick(+$('scrub').value)}).observe($('helm'));
    const tabs=[...document.querySelectorAll('#passageTabs button')];
    for(const b of tabs)b.onclick=()=>{
      for(const tab of tabs){tab.setAttribute('aria-pressed',tab===b);$(tab.dataset.panel).hidden=tab!==b}
      if(b.dataset.panel==='performance')drawPolar();
    };
    if($('boatCrew'))$('boatCrew').onclick=()=>{
      document.querySelector('[data-panel="seaLog"]').click();
      if(!viewing)editing(true);
      if(!$('tripEditor').hidden)$('tripEditor').open=true;
      $('seaLog').scrollIntoView({block:'start'});
    };
    $('wxLoad').onclick=()=>lookUp().catch(msg);$('windLook').onclick=()=>lookUp().catch(msg);$('windModel').onclick=()=>wind('wx');
    $('wxFile').onchange=async e=>{
      const file=e.target.files[0],trip=current;if(!file)return;
      try{
        if(file.size>5000000)throw Error('Weather file too large.');
        const data=JSON.parse(await file.text());if(current!==trip)return;
        wx=DeckLog.weather(data,points);sky=null;$('wxTable').replaceChildren();$('wxState').textContent='';$('clearWeather').hidden=false;
        $('wxMsg').textContent=wx.size+' hourly estimates loaded. Move the replay cursor to inspect them.';name();listEvents();render();
      }catch(err){$('wxMsg').textContent=err.message}finally{e.target.value=''}
    };
    $('clearWeather').onclick=()=>{wx=null;sky=null;$('wxTable').replaceChildren();$('wxState').textContent='';$('clearWeather').hidden=true;$('wxMsg').textContent='';name();listEvents();render()};
    bindLog();
  }
  const logKey=()=>JSON.stringify([current.source,current.trip]);
  function readBook(data){
    if(data?.format!=='Deckfin log 1'||!Array.isArray(data.entries)||data.entries.length>10000)throw Error('Choose a Deckfin log export.');
    const result=new Map();
    for(const [key,row] of data.entries){
      if(typeof key!=='string'||key.length>500||result.has(key))throw Error('Invalid entry ID.');
      result.set(key,DeckLog.clean(row));
    }
    return result;
  }
  const serialize=()=>JSON.stringify({format:'Deckfin log 1',entries:[...book]});
  function saveBook(){
    try{localStorage.setItem(storageKey,serialize());return 'Saved in this browser.'}
    catch{return 'Session only. Browser storage unavailable. Export a copy before closing.'}
  }
  let cloudBook=new Map(),versions=new Map(),legacy=new Map(),localBook,writing=false;
  const isLocal=()=>archive||current.source==='local';
  function accept(snapshot){
    const rows=new Map(),rev=new Map();
    for(const {key,row,version} of snapshot.entries){
      rows.set(key,DeckLog.clean(row));rev.set(key,version);
    }
    cloudBook=rows;versions=rev;
    Planner.accept(snapshot.plans);
    if(current&&!isLocal())book=cloudBook;
  }
  async function sync(){
    const snapshot=viewing?.adventure?await Together.snapshot():await api(scoped('logbook'));
    if(viewing&&!viewing.adventure&&current&&snapshot.entries.length===versions.size&&snapshot.entries.every(e=>versions.get(e.key)===e.version))return;
    accept(snapshot);
    if(viewing&&current)loadLog();
  }
  function candidates(rows){
    const keys=new Set(trips.map(t=>JSON.stringify([t.source,t.trip])));
    return [...rows].filter(([key])=>keys.has(key)&&!cloudBook.has(key));
  }
  async function store(rows,plan){
    if(viewing||writing)throw Error('Log unavailable for editing.');
    const entries=rows.map(([key,row])=>({key,row,version:versions.get(key)||0}));
    if(!entries.length&&!plan)return;
    writing=true;
    try{
      const data=await api('logbook',{account:user.email,entries,plan});
      if(!entries.length)Planner.accept(data.plans);
      else accept(data);
    }finally{writing=false}
  }
  let invitations=new Map();
  function updateInvites(data){
    if(!$('invitePicker'))return;
    if(data){
      const users=new Map(data.users.map(u=>[u.id,u]));
      invitations=new Map(data.invites.filter(i=>i.crewRef).map(i=>[i.crewRef,{...i,account:users.get(i.memberId)}]));
    }
    Planner.invites(invitations);
    const show=current&&!viewing&&!isLocal()&&user?.role==='admin';
    $('invitePicker').hidden=!show;
    if(!show)return;
    const occupied=new Set();
    for(const line of $('crewRows').children){
      const id=line.dataset.ref,invite=invitations.get(id),action=line.querySelector('.crewInvite');
      if(!action)continue;
      if(id)occupied.add(id);
      const state=invite?.status;
      action.textContent=state?state[0].toUpperCase()+state.slice(1):id?'Linked':'Invite';
      action.disabled=state==='pending'||state==='disabled'||!!id&&!state;
      if(state==='accepted')action.textContent+=invite.account?.shared?' · Viewer':' · Account';
      if(state==='expired'||state==='revoked')action.textContent+=' · Invite again';
    }
    const select=$('invitedCrew');
    select.replaceChildren(new Option('Add someone already invited…',''));
    for(const i of invitations.values()){
      if(occupied.has(i.crewRef)||!['pending','accepted'].includes(i.status))continue;
      const title=i.name||i.account?.email||'Unnamed · expires '+new Date(i.expires*1000).toLocaleString();
      select.add(new Option(title+' · '+i.status,i.crewRef));
    }
    select.disabled=select.options.length===1||$('crewRows').children.length>=30;
  }
  function addCrew(member={name:'',role:'Crew'}){
    const rows=$('crewRows');
    if(rows.children.length>=30)return;
    const line=el('div','','crewRow'),name=el('input',''),role=el('select','');
    name.type='text';name.maxLength=100;name.required=true;name.value=member.name;name.placeholder='Name';
    name.setAttribute('aria-label','Crew name');role.setAttribute('aria-label','Crew role');
    role.add(new Option('Crew','Crew'));role.add(new Option('Skipper / Instructor','Skipper'));
    role.value=member.role==='Skipper'?'Skipper':'Crew';
    // Keep historical roles intact until the owner deliberately changes the selection.
    if(!['Skipper','Crew'].includes(member.role))line.dataset.originalRole=member.role;
    role.onchange=()=>{delete line.dataset.originalRole};
    line.append(name,role);
    if(!viewing){
      if(member.crewRef)line.dataset.ref=member.crewRef;
      if(!archive&&user?.role==='admin'&&current.source!=='local'&&$('crewDialog')){
        const invite=button('Invite',()=>{
          const existing=invitations.get(line.dataset.ref);
          if(existing?.status==='accepted'){
            Shell.account();$('admin').open=true;
            const target=$('members').querySelector('[data-share="'+existing.memberId+'"]');
            (target||$('members')).scrollIntoView({block:'center'});target?.focus();return;
          }
          if(!name.value.trim()){name.focus();$('logMsg').textContent='Enter the crew name before inviting.';return}
          inviteCrew(name.value,ref=>{line.dataset.ref=ref;updateInvites()});
        });
        invite.type='button';invite.className='crewInvite';line.append(invite);
      }
      const remove=button('Remove',()=>{line.remove();$('addCrew').disabled=false;updateInvites()});
      remove.type='button';line.append(remove);
    }
    rows.append(line);$('addCrew').disabled=rows.children.length>=30;updateInvites();
  }
  const tripKey=t=>JSON.stringify([t.source,t.trip]);
  const logOf=t=>(archive?localBook:cloudBook)?.get(tripKey(t));
  const groupOf=t=>logOf(t)?.sailingTrip;
  function setupTrip(row){
    const editor=$('tripEditor');
    if(!editor)return;
    const active=row?.sailingTrip,legs=$('tripLegs'),title=$('tripName');
    const eligible=trips.filter(t=>['GPX','Device'].includes(label(t).kind));
    editor.hidden=!!isLocal()||!eligible.some(t=>same(t,current))||(!active&&(!!viewing||eligible.length<2));
    legs.replaceChildren();title.value=active?.name||'';
    if(editor.hidden)return;
    const update=()=>{
      const count=legs.querySelectorAll('input:checked').length;
      $('legCount').textContent=' · '+count+' selected';
      const one=active&&[...cloudBook.values()].filter(r=>r.sailingTrip?.id===active.id).length===1;
      $('tripHelp').textContent=viewing?'Read only':one&&count===1?'To detach this leg, clear the trip name and save. Your log entry will stay intact.':count>1?'Saving updates the boat and crew on all selected legs. Unchecked legs keep their own records.':active?'Saving will dissolve the group and keep every log entry.':'Choose at least one more leg to create a trip.';
      $('logForm').querySelector('[type=submit]').textContent=count>1?'Save trip · '+count+' legs':'Save details';
    };
    for(const t of eligible){
      const other=groupOf(t),self=same(t,current),included=!!active&&active.id===other?.id;
      if(viewing&&!included)continue;
      const option=el('label',''),input=el('input','');
      input.type='checkbox';input.value=tripKey(t);
      input.checked=self||included;input.disabled=!!viewing||self||!!other&&!included;
      input.onchange=update;
      const note=self?' · current':other&&!included?' · in '+other.name:'';
      option.append(input,el('span',date(t.latest)+' · '+label(t).title+note));legs.append(option);
    }
    update();
  }
  const boatFields=({boat,boatModel,registration,boatLength,crew})=>({boat,boatModel,registration,boatLength,crew});
  function applyBoat(saved,boat){
    // A corrected model or registration is still the same boat.
    const sameBoat=saved.boat===boat.boat;
    const small=boat.boatLength>0?boat.boatLength<24:!!(sameBoat&&!saved.boatLength&&saved.small);
    return {...saved,...boatFields(boat),small};
  }
  async function saveLegs(key,row){
    const active=cloudBook.get(key)?.sailingTrip;
    const selected=$('tripEditor')&&!$('tripEditor').hidden?[...$('tripLegs').querySelectorAll('input:checked')].map(n=>n.value):[key];
    const title=$('tripName')?.value.trim();
    if(selected.length>1&&!title){$('tripEditor').open=true;$('tripName').focus();throw Error('Name this sailing trip.')}
    if(selected.length===1&&title&&!active&&!$('tripEditor').hidden){$('tripEditor').open=true;throw Error('Select another leg or clear the trip name.')}
    const singleton=active&&[...cloudBook.values()].filter(r=>r.sailingTrip?.id===active.id).length===1;
    if(singleton&&!title&&!confirm('Detach this leg and remove the trip? The track and its log entry will remain.'))return;
    const group=selected.length>1||(singleton&&title)?{id:active?.id||crypto.randomUUID(),name:title}:null;
    const shared=boatFields(row),unchanged=old=>JSON.stringify(boatFields(old))===JSON.stringify(shared);
    const previous=active?[...cloudBook].filter(([,r])=>r.sailingTrip?.id===active.id):[];
    const removed=previous.filter(([k])=>!selected.includes(k));
    const replaced=selected.filter(k=>k!==key&&cloudBook.has(k)&&!unchanged(cloudBook.get(k)));
    if((removed.length||replaced.length)&&!confirm('Update this trip? '+replaced.length+' other saved legs will receive the boat and crew above. '+removed.length+' will leave the trip. Their own log notes and mileage will stay unchanged.'))return;
    const updates=[[key,{...row,sailingTrip:group}]];
    for(const [k,r] of removed)updates.push([k,{...r,sailingTrip:null}]);
    for(const k of selected){
      if(k===key)continue;
      let saved=cloudBook.get(k);
      if(!saved){
        const t=trips.find(t=>tripKey(t)===k);
        if(!t)throw Error('Check for new tracks and try again.');
        const samples=await fetchTrack(t);
        if(!samples.length||samples.length<t.count)throw Error('Incomplete track for '+label(t).title+'. Review and save its own log first.');
        saved=DeckLog.clean({date:date(samples[0].ts),days:0,miles:Number(analyse(samples).distance.toFixed(2)),planned:0,role:row.role});
      }
      if(!unchanged(saved)||saved.sailingTrip?.name!==group.name||saved.sailingTrip?.id!==group.id)
        updates.push([k,{...applyBoat(saved,shared),sailingTrip:group}]);
    }
    if(key!==logKey())throw Error('Another leg is open now. Reopen these details before saving.');
    await store(updates);
    if(key===logKey()){
      delete $('logForm').dataset.dirty;
      setupTrip(cloudBook.get(key));
      $('logMsg').textContent=group?'Saved '+selected.length+(selected.length===1?' leg to ':' legs to ')+title+'.':'Saved to your account.';
      $('syncLog').hidden=!candidates(legacy).length;
    }
  }
  function loadLog(){
    if(!viewing&&!localBook){
      storageKey='deckfin.log.v1.'+(archive?'offline':user.email);
      localBook=new Map();
      try{
        const saved=localStorage.getItem(storageKey);
        if(saved)localBook=readBook(JSON.parse(saved));
      }catch{msg('Local log unavailable. Check your saved JSON export.')}
      legacy=localBook;
    }
    book=isLocal()?localBook:cloudBook;
    const form=$('logForm'),row=book.get(logKey());
    form.reset();delete form.dataset.dirty;
    const reuse=$('reuseBoat');
    reuse.replaceChildren(new Option('Copy boat and crew from another leg…',''));
    if(!viewing)for(const [key,r] of [...book].sort((a,b)=>b[1].date.localeCompare(a[1].date))){
      if(key!==logKey()&&r.boat)reuse.add(new Option([r.date,r.boat,r.from,r.to,r.crew.length+' crew'].filter(Boolean).join(' · '),key));
    }
    reuse.hidden=reuse.options.length===1;
    const recorded=['GPX','Device'].includes(label(current).kind);
    const draft=row||{date:date(points[0].ts),days:0,miles:profile.distance.toFixed(2)};
    for(const [name,v] of Object.entries(draft)){
      const input=form.elements.namedItem(name);
      if(!input)continue;
      if(input.type==='checkbox')input.checked=v;else input.value=name==='boatLength'&&!v?'':v;
    }
    $('crewRows').replaceChildren();$('addCrew').disabled=false;
    for(const m of row?.crew||[])addCrew(m);
    $('myBoats').replaceChildren(...[...new Set([...book.values()].map(r=>r.boat).filter(Boolean))].map(b=>new Option(b,b)));
    $('addCrew').hidden=$('crewHint').hidden=$('restoreLog').parentElement.hidden=form.querySelector('[type=submit]').hidden=!!viewing;
    for(const input of form.querySelectorAll('input,textarea,select')){
      if(['checkbox','select-one'].includes(input.type))input.disabled=!!viewing;
      else input.readOnly=!!viewing;
    }
    form.querySelector('[type=submit]').textContent='Save details';
    if(!viewing)DeckLog.lengthControl(form.elements);
    setupTrip(row);updateInvites();
    form.elements.namedItem('confirmed').disabled=!!viewing||!recorded;
    const n=viewing||isLocal()?0:candidates(legacy).length;
    $('syncLog').hidden=!n;$('syncLog').textContent='Sync local entries ('+n+')';
    $('logScope').textContent=viewing?'Read only · Shared passage log, including private notes and crew.':isLocal()?'Local review · Entries stay in this browser.':'Saved with this leg in your account. Account viewers can read the entire entry, including crew and notes.';
    $('logMsg').textContent=viewing?(row?'Saved entry':'No entry saved for this leg.'):recorded?(row?'Saved entry':'Review GPS mileage and enter eligible days manually.'):'Practice entry. Only GPX and device tracks can count toward your targets.';
    showProgress();editing(!row&&!viewing);
  }
  // What is saved for this voyage, to read. Edit opens the form.
  function editing(on){$('logForm').toggleAttribute('data-open',on);$('logView').hidden=on;$('editLog').hidden=!!viewing||on&&!book.get(logKey());$('editLog').textContent=on?'Close':'Edit'}
  function logView(){
    const r=book.get(logKey()),box=$('logView');box.replaceChildren();
    if(!r){if(viewing)box.append(el('p','No entry saved for this leg.','hint'));return}
    const facts=[['Boat',[r.boat,r.boatModel,r.boatLength?r.boatLength+' m':'',r.registration].filter(Boolean).join(' · ')],['Crew',r.crew.map(m=>m.name+(m.role&&m.role!=='Crew'?' ('+m.role.toLowerCase()+')':'')).join(', ')],['My role',r.role],['Route',[r.from,r.to].filter(Boolean).join(' to ')],['Date',r.date],
      ['Logged',r.miles+' NM'+(r.planned?' · '+r.planned+' NM planned':'')],['Sea days',String(r.days)],['Counts',[r.confirmed?'toward my goal':'',r.tidal?'tidal':'',r.overnight?'overnight':'',r.small?'under 24 m':''].filter(Boolean).join(' · ')||'Not counted yet'],['Moment',[r.crewMood,r.crewMoment].filter(Boolean).join(' · ')],['Notes',r.notes]];
    const list=el('dl','','facts');for(const [k,v] of facts)if(v){const row=el('div','');row.append(el('dt',k),el('dd',v));list.append(row)}
    box.append(list);
  }
  function showProgress(){
    logView();
    const saved=book.get(logKey());
    $('aboard').hidden=!saved?.boat;
    $('aboard').textContent=saved?[saved.sailingTrip?.name,saved.boat,saved.boatModel,saved.boatLength?saved.boatLength+' m':'',saved.crew.length?saved.crew.length+' crew':''].filter(Boolean).join(' · '):'';
    // The goal this person chose in the Passport. Another person's logbook is read against the Offshore targets.
    const goal=viewing?null:Passport.goal(),totals=DeckLog.progress([...book.values()],Date.now(),goal),title=$('localGoals')?.querySelector('h3'),link=$('localGoals')?.querySelector('a');
    if(title)title.textContent=DeckLog.goalName(goal)+' · Sail';if(link)link.href=DeckLog.level(goal).source;
    if($('logTides'))$('logTides').textContent=DeckLog.explain([...book.values()]);
    // Night hours are not in a log entry, so they are counted in the Passport only.
    $('progressLog').replaceChildren(...DeckLog.targets(goal).filter(([,key])=>key!=='night').map(([label,key,max])=>{
      const cell=el('div',''),bar=el('progress','');
      bar.max=max;bar.value=totals[key];bar.setAttribute('aria-label',label);
      cell.append(el('small',label),el('b',Number(totals[key].toFixed(2))+' / '+max),bar);return cell;
    }));
    $('logList').replaceChildren(...[...book.values()].sort((a,b)=>b.date.localeCompare(a.date)).map(r=>
      el('p',[r.date,r.boat,r.role,[r.from,r.to].filter(Boolean).join(' → '),r.miles+' NM'].filter(Boolean).join(' · '),'hint')));
  }
  function bindLog(){
    const markChanged=()=>{$('logForm').dataset.dirty='1'};
    $('logForm').addEventListener('input',markChanged);
    $('logForm').addEventListener('change',markChanged);
    $('logForm').addEventListener('click',e=>{if(e.target.id==='addCrew'||e.target.textContent==='Remove')markChanged()});
    const mood=$('logForm').elements.crewMood;
    if(mood)for(const option of DeckLog.moods)mood.add(new Option(option,option));
    if($('invitedCrew')){
      $('invitedCrew').onchange=()=>{
        const person=invitations.get($('invitedCrew').value);
        if(!person||viewing||isLocal()||user.role!=='admin')return;
        addCrew({name:person.name||'',crewRef:person.crewRef,role:'Crew'});
        $('crewRows').lastElementChild?.querySelector('input').focus();
      };
      $('refreshCrew').onclick=()=>admin().catch(msg);
      setInterval(()=>{
        if(!archive&&!viewing&&user?.role==='admin'&&!document.hidden&&!$('seaLog').hidden&&
          [...invitations.values()].some(i=>i.status==='pending'))admin().catch(msg);
      },30000);
    }
    $('reuseBoat').onchange=e=>{
      const row=book.get(e.target.value),form=$('logForm');
      e.target.selectedIndex=0;
      if(!row||viewing)return;
      if((form.elements.boat.value||$('crewRows').children.length)&&!confirm('Replace the boat and crew in this draft? Notes, dates and mileage will stay unchanged.'))return;
      for(const k of ['boat','boatModel','registration','boatLength'])form.elements[k].value=row[k]||'';
      $('crewRows').replaceChildren();$('addCrew').disabled=false;
      form.elements.small.checked=row.small;DeckLog.lengthControl(form.elements);
      for(const m of row.crew)addCrew(m);updateInvites();
      $('logMsg').textContent='Boat and crew copied. Review and save the entry.';
    };
    $('addCrew').onclick=()=>addCrew();
    $('logForm').elements.boat.onchange=e=>{
      if(viewing)return;
      const boat=[...book.values()].filter(r=>r.boat===e.target.value).sort((a,b)=>b.date.localeCompare(a.date))[0];
      if(boat)for(const k of ['boatModel','boatLength','registration']){
        e.target.form.elements[k].value=boat[k]||'';
      }
      e.target.form.elements.small.checked=!!boat?.small;DeckLog.lengthControl(e.target.form.elements);
    };
    $('logForm').onsubmit=async e=>{
      e.preventDefault();if(viewing||writing)return;
      try{
        const data=Object.fromEntries(new FormData(e.target));
        data.crew=[...$('crewRows').children].map(line=>({name:line.querySelector('input').value,role:line.dataset.originalRole||line.querySelector('select').value,crewRef:line.dataset.ref}));
        for(const k of ['days','miles','planned','boatLength'])data[k]=Number(data[k]);
        for(const k of ['tidal','small','confirmed','overnight'])data[k]=data[k]==='on';
        const row=DeckLog.clean(data),key=logKey();
        if(isLocal()){book.set(key,row);$('logMsg').textContent=saveBook()}
        else{
          if(e.target.inert)return;
          e.target.inert=true;
          try{await saveLegs(key,row)}finally{e.target.inert=false}
        }
        showProgress();if(!e.target.dataset.dirty){editing(false);if(e.target.contains(document.activeElement)||document.activeElement===document.body)$('editLog').focus({preventScroll:true})}
      }catch(err){$('logMsg').textContent=err.message}
    };
    $('editLog').onclick=()=>{
      const form=$('logForm');
      if(!form.hasAttribute('data-open')){editing(true);form.elements.boat.focus({preventScroll:true});return}
      if(form.dataset.dirty&&!confirm('Close without saving your changes?'))return;
      if(form.dataset.dirty)loadLog();else editing(false);
    };
    $('backupLog').onclick=()=>download('deckfin-log.json','application/json',serialize());
    async function merge(incoming){
      if(viewing||writing)return;
      const rows=isLocal()?[...incoming].filter(([key])=>!book.has(key)):candidates(incoming);
      if(!rows.length){$('logMsg').textContent='No new matching entries.';return}
      let note='';
      if(isLocal()){for(const [k,v] of rows)book.set(k,v);note=saveBook()}
      else{
        if(!confirm('Upload '+rows.length+' entries that match legs in your account? Account viewers can read notes and crew. Existing entries are preserved.'))return;
        await store(rows);note='Saved to your account.';
      }
      loadLog();$('logMsg').textContent=rows.length+' added, '+(incoming.size-rows.length)+' skipped. '+note;
    }
    $('syncLog').onclick=()=>merge(legacy).catch(err=>{$('logMsg').textContent=err.message});
    $('restoreLog').onchange=async e=>{
      const file=e.target.files[0];if(!file||viewing)return;
      try{
        if(file.size>10000000)throw Error('Log file too large.');
        await merge(readBook(JSON.parse(await file.text())));
      }catch(err){$('logMsg').textContent=err.message}finally{e.target.value=''}
    };
  }
  return {sky:()=>sky,edit:()=>{if(!viewing)editing(true)},marks:()=>events.filter(e=>e.type!=='stop').map(e=>e.index),windFor,mount,repaint:drawPolar,open,tick,sync,groupOf,logOf,updateInvites,store,tripKey,boatFields,applyBoat,loadLog,showProgress};
})();
