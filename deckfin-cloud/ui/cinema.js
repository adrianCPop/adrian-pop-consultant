'use strict';
// Relive a whole adventure: one timeline across its legs, with its photos and moments in place.
const Cinema=(()=>{
  const GAP=300000,PAUSE=60000,TYPED=1800000,rad=Math.PI/180;
  const miles=(a,b)=>{const s=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;return 2*6371008.8/1852*Math.asin(Math.sqrt(Math.min(1,s)))};
  const turn=d=>((d+540)%360)-180;
  // Sailing time only: pauses longer than five minutes shrink to one minute, nights in port vanish.
  function build(legs,tracks,typed=[],photos=[],markers=[]){
    const parts=[...legs.filter(l=>tracks[l.leg]?.length>1).map(l=>({kind:'track',leg:l,at:tracks[l.leg][0].ts})),
      ...typed.map(l=>({kind:'typed',leg:l,at:Date.parse(l.date)+43200000}))].sort((a,b)=>a.at-b.at);
    const segments=[],events=[];let t=0,nm=0;
    for(const p of parts){
      if(p.kind==='typed'){
        segments.push({kind:'typed',leg:p.leg,t0:t,t1:t+TYPED,nm0:nm,nm1:nm+p.leg.miles});
        events.push({t,kind:'typed',leg:p.leg});t+=TYPED;nm+=p.leg.miles;continue;
      }
      const pts=tracks[p.leg.leg],time=[t],dist=[nm];
      for(let i=1;i<pts.length;i++){
        const dt=pts[i].ts-pts[i-1].ts,gap=dt>GAP;
        time.push(time[i-1]+(gap?PAUSE:Math.max(0,dt)));dist.push(dist[i-1]+(gap?0:miles(pts[i-1],pts[i])));
      }
      const s={kind:'track',leg:p.leg,points:pts,time,dist,t0:t,t1:time.at(-1),nm0:nm,nm1:dist.at(-1)};
      segments.push(s);events.push({t,kind:'leg',leg:p.leg});
      const at=ts=>{if(ts<pts[0].ts||ts>pts.at(-1).ts)return null;let lo=0,hi=pts.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(pts[m].ts<=ts)lo=m;else hi=m}return time[lo]+(pts[hi].ts>pts[lo].ts&&time[hi]-time[lo]===pts[hi].ts-pts[lo].ts?ts-pts[lo].ts:0)};
      for(const x of photos.filter(x=>x.leg===p.leg.leg&&x.trackTs!==null&&x.lat!==null)){const v=at(x.trackTs);if(v!==null)events.push({t:v,kind:'photo',item:x})}
      for(const x of markers.filter(x=>x.leg===p.leg.leg)){const v=at(x.ts);if(v!==null)events.push({t:v,kind:'marker',item:x})}
      t=s.t1;nm=s.nm1;
    }
    events.sort((a,b)=>a.t-b.t||(a.kind==='leg'||a.kind==='typed'?-1:1));
    return {segments,events,total:t,miles:nm};
  }
  function at(film,t){
    t=Math.max(0,Math.min(film.total,t));
    const s=film.segments.find(s=>t<=s.t1)||film.segments.at(-1);
    if(!s)return null;
    if(s.kind==='typed'){const f=(t-s.t0)/(s.t1-s.t0||1);return {segment:s,typed:true,nm:s.nm0+f*(s.nm1-s.nm0),progress:f}}
    let lo=0,hi=s.time.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(s.time[m]<=t)lo=m;else hi=m}
    const a=s.points[lo],b=s.points[hi],f=s.time[hi]>s.time[lo]?(t-s.time[lo])/(s.time[hi]-s.time[lo]):0;
    return {segment:s,index:lo,lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+turn(b.lon-a.lon)*f,ts:a.ts+(b.ts-a.ts)*f,
      sog:Number.isFinite(a.sog)?a.sog:null,cog:Number.isFinite(b.cog)?b.cog:Number.isFinite(a.cog)?a.cog:null,nm:s.dist[lo]+(s.dist[hi]-s.dist[lo])*f};
  }
  // Every event once, also several at one moment and one at the very start.
  const due=(events,from,to,shown)=>events.filter(e=>e.t>=from&&e.t<=to&&!shown.has(e));
  const pure={build,at,due};
  if(typeof document==='undefined')return pure;

  // Player ----------------------------------------------------------------------
  const SECONDS=90,HOLD=2600,rate=[.5,1,2,4];
  let behind=[],film=null,room_=null,now=0,playing=false,last=0,speed=1,frame=0,center=null,level=12,shown=new Set(),hold=0,dark=0,queue=[],box=null;
  const calm=()=>matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const clock=ms=>new Date(ms).toISOString().slice(0,16).replace('T',' ')+' UTC';
  function fit(points){
    if(!points.length)return {center:[.5,.42],level:2};
    // Longitudes continue across 180°, so a crossing stays one short line.
    let lon=points[0].lon;
    const xs=points.map(p=>{lon+=turn(p.lon-lon);return proj(p.lat,lon)});
    const w=$('cinemaMap').clientWidth||800,h=$('cinemaMap').clientHeight||600,r=v=>[Math.min(...v),Math.max(...v)];
    const [l,rr]=r(xs.map(p=>p[0])),[t,b]=r(xs.map(p=>p[1]));
    return {center:[(l+rr)/2,(t+b)/2],level:Math.max(2,Math.min(14,Math.floor(Math.log2(Math.min((w-80)/Math.max(rr-l,1e-7),(h-160)/Math.max(b-t,1e-7))/256))))};
  }
  let whole=null,near=12;
  function draw(){
    if(!film)return;
    const s=at(film,now);if(!s)return;
    hud(s);
    const {pen:g,w,h}=surface($('cinemaMap'));if(!w||!h)return;
    const target=s.typed?whole.center:proj(s.lat,s.lon);
    level=s.typed?whole.level:near;
    center=!center||calm()?target.slice():[center[0]+(target[0]-center[0])*.12,center[1]+(target[1]-center[1])*.12];
    if(Math.abs(target[0]-center[0])>.01)center=target.slice();
    const scale=256*2**level,ox=center[0]*scale-w/2,oy=center[1]*scale-h/2,xy=(lat,lon)=>{let [x,y]=proj(lat,lon);x+=Math.round(center[0]-x);return [x*scale-ox,y*scale-oy]};
    basemap(g,w,h,ox,oy,level,$('cinemaTiles').checked,false);
    // Night falls where and when the sun set on the voyage.
    const night=!s.typed&&!Sailing.daylight(s.ts,s.lat,s.lon);dark+=((night?.5:0)-dark)*(calm()?1:.05);
    if(dark>.01){g.fillStyle='rgba(3,10,32,'+dark.toFixed(3)+')';g.fillRect(0,0,w,h)}
    g.lineJoin=g.lineCap='round';
    film.segments.filter(x=>x.kind==='track').forEach((x,i)=>{
      const pts=x.points,upto=x===s.segment?s.index:now>=x.t1?pts.length-1:-1;
      for(const [from,to,color,width] of [[0,pts.length-1,'rgba(255,255,255,.28)',2],[0,upto,routeColor(i),3.4]]){
        if(to<1)continue;g.beginPath();
        for(let k=from;k<=to;k++){const [px,py]=xy(pts[k].lat,pts[k].lon);if(k===from||x.time[k]-x.time[k-1]===PAUSE&&pts[k].ts-pts[k-1].ts>GAP)g.moveTo(px,py);else g.lineTo(px,py)}
        g.strokeStyle=color;g.lineWidth=width;g.stroke();
      }
    });
    for(const e of film.events)if(e.kind==='photo'||e.kind==='marker'){
      const p=e.kind==='photo'?{lat:e.item.lat,lon:e.item.lon}:at(film,e.t),[px,py]=xy(p.lat,p.lon);
      g.beginPath();g.arc(px,py,e.t<=now?6:4,0,Math.PI*2);g.fillStyle=e.kind==='photo'?'#ff854c':'#ffffff';g.fill();g.lineWidth=2;g.strokeStyle='#081921';g.stroke();
    }
    if(!s.typed){
      const [bx,by]=xy(s.lat,s.lon);g.save();g.translate(bx,by);
      g.fillStyle='rgba(255,133,76,.25)';g.beginPath();g.arc(0,0,20,0,Math.PI*2);g.fill();
      g.rotate((s.cog??0)*rad);g.beginPath();g.moveTo(0,-15);g.lineTo(10,11);g.lineTo(0,6);g.lineTo(-10,11);g.closePath();
      g.fillStyle='#ff854c';g.fill();g.lineWidth=2.5;g.strokeStyle='#081921';g.stroke();g.restore();
    }
  }
  function hud(s){
    const leg=s.segment.leg;
    $('cinemaLeg').textContent=s.typed?leg.from+' – '+leg.to:label(leg).title;
    $('cinemaTime').textContent=s.typed?leg.date+' · From the logbook, no track':clock(s.ts);
    $('cinemaMiles').textContent=s.nm.toFixed(1)+' / '+film.miles.toFixed(1)+' NM';
    $('cinemaSpeed').textContent=s.typed||s.sog===null?'—':s.sog.toFixed(1)+' kn';
    $('cinemaCourse').textContent=s.typed||s.cog===null?'—':String(Math.round(s.cog)%360).padStart(3,'0')+'°';
    $('cinemaScrub').value=Math.round(now/film.total*1000);
    $('cinemaPlay').textContent=playing?'❚❚':'▶';$('cinemaPlay').setAttribute('aria-label',playing?'Pause':'Play');
  }
  // Cards
  function card(e){
    const c=$('cinemaCard');c.replaceChildren();c.hidden=false;
    if(e.kind==='photo'){
      const img=el('img','');img.src='api/photo?'+new URLSearchParams({id:e.item.id,size:'full'});img.alt=e.item.caption||'Photo by '+Together.nameOf(e.item);
      c.append(img,el('p',[Together.nameOf(e.item),e.item.caption].filter(Boolean).join(' · ')));
    }else if(e.kind==='marker'){c.append(el('small','Debrief'),el('strong',e.item.title));if(e.item.note)c.append(el('p',e.item.note))}
    else if(e.kind==='typed'){c.append(el('small','From the logbook · no GPS'),el('strong',e.leg.from+' – '+e.leg.to),el('p',e.leg.miles+' NM · '+e.leg.date))}
    else{c.append(el('small','Leg'),el('strong',label(e.leg).title),el('p',e.leg.date))}
    c.dataset.kind=e.kind;
  }
  const preload=e=>{if(e?.kind==='photo'){const i=new Image();i.src='api/photo?'+new URLSearchParams({id:e.item.id,size:'full'})}};
  function step(ts){
    frame=0;
    if(!film||$('cinema').hidden)return;
    const dt=last?Math.min(100,ts-last):0;last=ts;
    if(playing){
      if(hold>0){hold-=dt;if(hold<=0)$('cinemaCard').hidden=true}
      else{
        const next=now+dt*film.total/(SECONDS*1000)*speed;
        const ready=due(film.events,now,next,shown);
        if(ready.length){now=ready[0].t;shown.add(ready[0]);card(ready[0]);hold=ready[0].kind==='leg'?1400:HOLD;preload(film.events[film.events.indexOf(ready[0])+1])}
        else now=next;
        if(now>=film.total){now=film.total;playing=false}
      }
    }
    draw();
    if(playing)frame=requestAnimationFrame(step);
  }
  const run=()=>{if(!frame){last=0;frame=requestAnimationFrame(step)}};
  function seek(t){now=Math.max(0,Math.min(film.total,t));hold=0;$('cinemaCard').hidden=true;shown=new Set(film.events.filter(e=>e.t<now));center=null;draw()}
  async function open(room){
    room_=room;
    const tracks={};
    for(const l of room.legs){
      const row=lastRows.find(r=>r.trip.trip===l.trip&&r.trip.source===l.source);
      tracks[l.leg]=row?.points||await fetchTrack(trips.find(t=>t.trip===l.trip&&t.source===l.source)||l).catch(()=>[]);
    }
    film=build(room.legs,tracks,room.manual||[],room.photos||[],room.markers||[]);
    if(!film.segments.length){msg('There is nothing to replay in this adventure yet.');return}
    const all=film.segments.filter(s=>s.kind==='track').flatMap(s=>s.points);
    $('cinema').hidden=false;document.body.classList.add('cinemaOpen');
    // Everything behind the film is out of reach until it closes.
    behind=[...document.body.children].filter(n=>n!==$('cinema')&&!n.hasAttribute('inert'));for(const n of behind)n.setAttribute('inert','');
    $('cinemaTitle').textContent=room.name;$('cinemaTiles').checked=$('atlasTiles').checked;
    whole=fit(all);near=Math.min(13,whole.level+3);
    now=0;speed=1;$('cinemaRate').value='1';shown=new Set();center=null;dark=0;hold=0;$('cinemaCard').hidden=true;
    box=document.activeElement;$('cinemaPlay').focus();
    playing=true;run();
  }
  function close(){
    playing=false;cancelAnimationFrame(frame);frame=0;
    if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
    for(const n of behind)n.removeAttribute('inert');behind=[];
    $('cinema').hidden=true;document.body.classList.remove('cinemaOpen');box?.focus?.();
  }
  function toggle(){if(!film)return;if(now>=film.total)seek(0);playing=!playing;if(playing)run();else draw()}
  function mount(){
    $('cinemaPlay').onclick=toggle;$('cinemaClose').onclick=close;
    $('cinemaRate').onchange=e=>{speed=+e.target.value};
    $('cinemaScrub').oninput=e=>{seek(e.target.value/1000*film.total)};
    $('cinemaTiles').onchange=draw;
    $('cinemaFull').hidden=!document.fullscreenEnabled;
    $('cinemaFull').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else $('cinema').requestFullscreen?.().catch(()=>{})};
    $('cinemaCard').onclick=()=>{hold=0;$('cinemaCard').hidden=true};
    $('cinema').addEventListener('keydown',e=>{
      if(e.key!=='Escape'&&['SELECT','INPUT'].includes(e.target.tagName))return;
      if(e.key==='Escape'){e.preventDefault();close()}
      else if(e.key===' '){e.preventDefault();toggle()}
      else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();seek(now+(e.key==='ArrowRight'?1:-1)*film.total/40)}
    });
    new ResizeObserver(()=>{if(!$('cinema').hidden){if(film){const all=film.segments.filter(s=>s.kind==='track').flatMap(s=>s.points);whole=fit(all);near=Math.min(13,whole.level+3)}draw()}}).observe($('cinemaMap'));
  }
  return {...pure,mount,open,close,redraw:()=>{if(!playing)draw()},state:()=>({now,total:film?.total,playing,shown:shown.size}),visible:()=>!$('cinema').hidden};
})();
if(typeof module!=='undefined')module.exports=Cinema;
