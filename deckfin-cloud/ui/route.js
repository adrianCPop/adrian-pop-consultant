'use strict';
// The planned route of a trip: points on the map with distance, bearing and time. For planning, not for navigation.
const Route=(()=>{
  const activity=typeof module==='undefined'?Activity:require('./activity.js');
  const RAD=Math.PI/180;
  function legs(points,speed){
    return points.slice(1).map((b,i)=>{
      const a=points[i],miles=activity.distanceNM(a,b),d=activity.wrap(b.lon-a.lon)*RAD;
      const bearing=(Math.atan2(Math.sin(d)*Math.cos(b.lat*RAD),Math.cos(a.lat*RAD)*Math.sin(b.lat*RAD)-Math.sin(a.lat*RAD)*Math.cos(b.lat*RAD)*Math.cos(d))/RAD+360)%360;
      return {miles,bearing,hours:miles/speed};
    });
  }
  function time(hours){
    const m=Math.round(hours*60),h=Math.floor(m/60);
    return h>=24?Math.floor(h/24)+' d '+h%24+' h':h?h+' h '+String(m%60).padStart(2,'0')+' min':m+' min';
  }
  const fixed=p=>p&&Math.abs(p.lat)<=85&&Math.abs(p.lon)<=180?{lat:+p.lat.toFixed(6),lon:+p.lon.toFixed(6)}:null;
  // 38.53, -28.62 or 38°31.8′N 28°37.2′W, also with seconds.
  function parse(text){
    const plain=/^\s*(-?\d+(?:\.\d+)?)\s*[\s,;]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text);
    if(plain)return fixed({lat:+plain[1],lon:+plain[2]});
    const m=/^([\d.\s°'′"″]+)([NS])[\s,;]*([\d.\s°'′"″]+)([EW])\s*$/i.exec(text.trim());if(!m)return null;
    const read=(part,sign)=>{const n=(part.match(/\d+(?:\.\d+)?/g)||[]).map(Number);return !n.length||n.length>3||n.slice(1).some(v=>v>=60)?NaN:sign*(n[0]+(n[1]||0)/60+(n[2]||0)/3600)};
    return fixed({lat:read(m[1],/s/i.test(m[2])?-1:1),lon:read(m[3],/w/i.test(m[4])?-1:1)});
  }
  function show(p){
    const one=(v,width,sign)=>{const m=Math.round(Math.abs(v)*6000);return String(Math.floor(m/6000)).padStart(width,'0')+'°'+(m%6000/100).toFixed(2).padStart(5,'0')+'′'+sign[v<0?1:0]};
    return one(p.lat,2,'NS')+' '+one(p.lon,3,'EW');
  }

  let room=null,points=[],speed=5,version=0,dirty=false,saving=false,home=null,level=5,middle=[.5,.4],grabbed=-1,fitted=false;
  let sky=null;const drafts=new Map(),fingers=new Map();
  // A saved route is only looked at until the owner asks to change it. An empty or unsaved one is open for it.
  let editing=false;
  const canEdit=()=>room?.access==='owner'&&(editing||dirty);
  const ahead=r=>!!r?.planned&&!r.legs.length&&!r.manual.length;
  const visible=()=>!!room&&ahead(room)&&!views.hidden&&views.dataset.section==='journey';
  const say=t=>{$('routeMsg').textContent=t instanceof Error?t.message:t};
  // The list of trips knows where the person last sailed: a better first view than the whole world.
  function near(rows){const l=rows.filter(r=>r.points.length).sort((a,b)=>b.points.at(-1).ts-a.points.at(-1).ts)[0];if(l)home=l.points.at(-1)}
  const shape=()=>JSON.stringify([points.map(p=>[p.lat,p.lon]),speed]);
  function take(r){const kept=drafts.get(r.id),was=shape();points=(kept?.points||r.route?.points||[]).map(p=>({...p}));speed=kept?.speed||r.route?.speed||5;version=kept?kept.version:r.routeVersion||0;dirty=!!kept;if(was!==shape())stale()}
  function load(r){
    const fresh=room?.id!==r?.id;room=r;
    if(!r){sky=null;$('routeTable').replaceChildren();points=[];dirty=false;fingers.clear();grabbed=-1;$('routeDraft').hidden=true;$('routeList').replaceChildren();return}
    const before=shape();if(fresh){say('');editing=false;take(r)}else if(!dirty)take(r);
    if(!points.length&&r.access==='owner')editing=true;
    // The voyage was added before the route was saved: the choice stays, on the trip's own map.
    $('routeDraft').hidden=ahead(r)||!dirty;
    if(!ahead(r))return;
    if(fresh){sky=null;$('routeTable').replaceChildren();$('routeSky').textContent='';const d=r.planned.start;$('routeLeave').value=(d&&d>=new Date().toISOString().slice(0,10)?d:new Date(Date.now()+86400000).toISOString().slice(0,10))+'T08:00'}
    const none=r.access!=='owner'&&!points.length;
    $('routeEmpty').hidden=!none;$('routeEmpty').textContent=none?'The skipper has not planned a route yet.':'';
    $('routeBody').hidden=none;
    if(fresh)fitted=false;modes();
    // An unsaved route is already on screen. Drawing it again would take the cursor from a name being typed.
    if(fresh||!dirty&&!(editing&&before===shape()))render();
  }
  function modes(){$('routeHelp').hidden=$('routeAdd').hidden=$('routeSpeed').disabled=!canEdit();$('routeEdit').hidden=room?.access!=='owner'||dirty||!points.length;$('routeEdit').textContent=editing?'Done':'Edit route';$('routeMap').style.cursor=canEdit()?'crosshair':'grab'}
  // Longitudes that keep going, so a route over the date line is one line.
  function flat(list=points){let lon=list[0]?.lon;return list.map(p=>{lon+=activity.wrap(p.lon-lon);return proj(p.lat,lon)})}
  function fit(){
    const c=$('routeMap'),w=c.clientWidth||600,h=c.clientHeight||400,at=flat(points.length?points:home?[home]:[{lat:40,lon:5}]);
    const x=at.map(p=>p[0]),y=at.map(p=>p[1]),l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),b=Math.max(...y);
    middle=[(l+r)/2,(t+b)/2];
    level=at.length>1?Math.max(1,Math.min(15,Math.floor(Math.log2(Math.min((w-90)/Math.max(r-l,1e-7),(h-110)/Math.max(b-t,1e-7))/256)))):points.length||home?10:4;
  }
  const frame=()=>{const c=$('routeMap'),scale=256*2**level;return {scale,ox:middle[0]*scale-c.clientWidth/2,oy:middle[1]*scale-c.clientHeight/2}};
  const where=(x,y)=>{const {scale,ox,oy}=frame(),n=Math.PI*(1-2*(y+oy)/scale);return fixed({lat:Math.max(-85,Math.min(85,Math.atan(Math.sinh(n))/RAD)),lon:activity.wrap((x+ox)/scale*360-180)})};
  function placed(){
    // Of the repeated worlds, take the one whose route is nearest to the view.
    const {scale,ox,oy}=frame(),at=flat(),x=at.map(p=>p[0]),shift=at.length?Math.round(middle[0]-(Math.min(...x)+Math.max(...x))/2):0;
    return at.map(([x,y])=>[(x+shift)*scale-ox,y*scale-oy]);
  }
  function draw(){
    if(!visible())return;
    const {pen:g,w,h}=surface($('routeMap'));if(!w||!h)return;
    if(!fitted){fit();fitted=true}
    const {ox,oy}=frame(),at=placed();
    basemap(g,w,h,ox,oy,level,$('routeTiles').checked,layersOn('routeTiles'));
    g.lineJoin=g.lineCap='round';
    if(at.length>1){
      g.beginPath();at.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
      g.lineWidth=7;g.strokeStyle='#ffffffcc';g.stroke();g.lineWidth=3;g.strokeStyle='#c2410c';g.stroke();
    }
    if(sky)Weather.draw(g,sky,(lat,lon)=>{const {scale,ox,oy}=frame();let [x,y]=proj(lat,lon);x+=Math.round(middle[0]-x);return [x*scale-ox,y*scale-oy]},w,h);
    g.textAlign='center';g.textBaseline='middle';g.font='700 12px system-ui';
    at.forEach(([x,y],i)=>{
      g.beginPath();g.arc(x,y,i===grabbed?15:12,0,Math.PI*2);g.fillStyle='#0d3b66';g.fill();g.lineWidth=2.5;g.strokeStyle='#ffffff';g.stroke();
      g.fillStyle='#ffffff';g.fillText(String(i+1),x,y+.5);
    });
  }
  // The plan under the voyage that was sailed, on the trip's own map.
  function over(g,at){
    const p=room&&!ahead(room)&&room.route?.points||[];$('plannedKey').hidden=p.length<2;
    if(p.length<2)return;
    const xy=[];for(const q of p){const a=at(q.lat,q.lon);xy.push(a)}
    g.save();g.beginPath();xy.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.lineWidth=5;g.strokeStyle='#ffffffb0';g.stroke();g.setLineDash([8,7]);g.lineWidth=2.5;g.strokeStyle='#0d3b66';g.stroke();g.restore();
  }
  // The forecast belongs to the route, the speed and the hour it was asked for. Changing one of them takes it away.
  function stale(){if(sky){sky=null;$('routeTable').replaceChildren();$('routeSky').textContent='The route or the time changed. Ask for the forecast again.'}}
  async function forecast(){
    const leave=Date.parse($('routeLeave').value+'Z'),r=room;
    if(points.length<1)return $('routeSky').textContent='Put at least one point on the map first.';
    if(!Number.isFinite(leave))return $('routeSky').textContent='Choose when you leave.';
    $('routeAsk').disabled=true;$('routeSky').textContent='Looking up the forecast…';const plan=()=>JSON.stringify([points.map(p=>[p.lat,p.lon]),speed,Date.parse($('routeLeave').value+'Z')]),mark=plan();
    try{
      const rows=await Weather.ask(Weather.route(points,speed,leave));
      if(room?.id!==r.id||mark!==plan()){if(room?.id===r.id&&!sky)$('routeSky').textContent='The route or the time changed. Ask for the forecast again.';return}
      const late=rows.filter(x=>x.late).length;sky=rows;
      $('routeSky').textContent=late===rows.length?'A forecast reaches about two weeks ahead. Come back closer to '+$('routeLeave').value.slice(0,10)+', or choose an earlier day.':Weather.summary(rows)+(late?' The last '+late+' of '+rows.length+' times are too far ahead.':'');
      $('routeTable').replaceChildren(...(late===rows.length?[]:[Weather.table(rows,true)]));draw();
    }catch(err){if(room?.id===r.id)$('routeSky').textContent=err.message}finally{$('routeAsk').disabled=false}
  }
  function touched(){stale();dirty=true;drafts.set(room.id,{points:points.map(p=>({...p})),speed,version});say('');render()}
  function tool(label,text,fn,off){const b=Icon.on(button('',fn),text);b.type='button';b.setAttribute('aria-label',label);b.disabled=!!off;return b}
  function facts(){
    const l=legs(points,speed),miles=l.reduce((s,x)=>s+x.miles,0);
    $('routeTotal').textContent=l.length?miles.toFixed(1)+' NM · about '+time(miles/speed):points.length?'One point. Add the next one.':'No points yet';
    [...$('routeList').children].forEach((li,i)=>{li.querySelector('.routeAt').textContent=show(points[i]);li.querySelector('.routeLeg').textContent=i?l[i-1].miles.toFixed(1)+' NM · '+String(Math.round(l[i-1].bearing)%360).padStart(3,'0')+'° true · '+time(l[i-1].hours):'Start'});
    $('routeSave').hidden=$('routeDiscard').hidden=!dirty;modes();
  }
  function render(){
    if(document.activeElement!==$('routeSpeed'))$('routeSpeed').value=speed;
    $('routeList').replaceChildren(...points.map((p,i)=>{
      const li=el('li',''),text=el('div','');let name;
      if(canEdit()){
        name=el('input','');name.value=p.name;name.maxLength=60;name.placeholder=i===0&&room.planned.from||i===points.length-1&&i>0&&room.planned.to||'Point '+(i+1);name.setAttribute('aria-label','Name of point '+(i+1));
        name.oninput=()=>{points[i].name=name.value;dirty=true;drafts.set(room.id,{points:points.map(p=>({...p})),speed,version});facts()};
      }else name=el('strong',p.name||'Point '+(i+1));
      text.append(name,el('small','','routeLeg'),el('small','','routeAt'));li.append(el('span',String(i+1),'routeNo'),text);
      if(canEdit()){
        const n=i+1,acts=el('div','','actions'),swap=j=>{[points[i],points[j]]=[points[j],points[i]];touched();$('routeList').children[j]?.querySelector('input').focus()};
        acts.append(tool('Move point '+n+' earlier','up',()=>swap(i-1),!i),tool('Move point '+n+' later','down',()=>swap(i+1),i===points.length-1),
          tool('Remove point '+n,'close',()=>{points.splice(i,1);touched();($('routeList').children[Math.min(i,points.length-1)]?.querySelector('input')||$('routeWhere')).focus()}));
        li.append(acts);
      }
      return li;
    }));
    facts();draw();
  }
  function add(p,at=points.length){
    if(!p)return;
    if(points.length>=100)return say('Up to 100 points fit in a route.');
    points.splice(at,0,{name:'',...p});editing=true;touched();
  }
  // A tap on the line puts the point into that leg. Anywhere else it becomes the next one.
  function tapped(x,y){
    const at=placed();let best=12,to=points.length;
    for(let i=1;i<at.length;i++){
      const [ax,ay]=at[i-1],[bx,by]=at[i],dx=bx-ax,dy=by-ay,k=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(x-ax-k*dx,y-ay-k*dy);
      if(d<best){best=d;to=i}
    }
    add(where(x,y),to);
  }
  function edit(){
    if(editing){editing=false;say('');render();$('routeEdit').focus({preventScroll:true});return}
    editing=true;say('');render();($('routeList').querySelector('input')||$('routeWhere')).focus({preventScroll:true})}
  async function save(){
    if(saving||!room)return;
    const id=room.id;saving=true;$('routeSection').inert=$('routeDraft').inert=true;
    try{
      const r=await api('route-save',{account:user.email,id,version,route:points.length?{points:points.map(p=>({name:p.name.trim(),lat:p.lat,lon:p.lon})),speed}:null});
      drafts.delete(id);if(room?.id===id){dirty=editing=false;load({...room,route:r.route,routeVersion:r.routeVersion});say('Route saved.')}
      // The page keeps the saved route even if reading the trip again fails.
      const held=Together.room();if(held?.id===id)Object.assign(held,{route:r.route,routeVersion:r.routeVersion});
      Planner.forget();Together.refresh(true).catch(msg);
    }catch(err){if(room?.id===id){say(err);if(!ahead(room))msg(err)}}finally{saving=false;$('routeSection').inert=$('routeDraft').inert=false}
  }
  async function discard(){
    if(!confirm('Discard the changes to this route?'))return;
    const id=room.id;$('routeSection').inert=$('routeDraft').inert=true;
    try{
      const r=await api('adventure?'+new URLSearchParams({id}));
      drafts.delete(id);if(room?.id===id){dirty=editing=false;load({...room,route:r.route,routeVersion:r.routeVersion});fit();draw();drawAtlas();say('')}
    }finally{$('routeSection').inert=$('routeDraft').inert=false}
  }
  const zoom=d=>{level=Math.max(1,Math.min(18,level+d));draw()};
  function mount(){
    const c=$('routeMap'),spot=e=>{const r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
    let start=null,moved=false,spread=0;
    const wide=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])};
    c.onpointerdown=e=>{
      if(e.button)return;
      const p=spot(e);fingers.set(e.pointerId,p);c.setPointerCapture?.(e.pointerId);
      if(fingers.size>1){
        // A point already on its way stays where it got to, as a change to save.
        const held=grabbed,went=moved;grabbed=-1;moved=true;if(fingers.size===2)spread=wide();
        if(held>=0){if(went)touched();else draw()}
        return;
      }
      moved=false;start={p,middle:[...middle]};
      grabbed=canEdit()?placed().findIndex(([x,y])=>Math.hypot(x-p[0],y-p[1])<22):-1;draw();
    };
    c.onpointermove=e=>{
      if(!fingers.has(e.pointerId)||!start)return;
      const p=spot(e),was=fingers.get(e.pointerId);fingers.set(e.pointerId,p);
      if(fingers.size>2)return;
      if(fingers.size===2){const {scale}=frame();middle=[middle[0]-(p[0]-was[0])/2/scale,Math.max(0,Math.min(1,middle[1]-(p[1]-was[1])/2/scale))];draw();const now=wide();if(now>spread*1.5){spread=now;zoom(1)}else if(now<spread/1.5){spread=now;zoom(-1)}return}
      if(!moved&&Math.hypot(p[0]-start.p[0],p[1]-start.p[1])<6)return;
      moved=true;
      if(grabbed>=0){Object.assign(points[grabbed],where(...p));facts();draw();return}
      if(BigMap.alone(c,e)){if(Math.abs(p[0]-start.p[0])>16)BigMap.hint(c);return}
      const {scale}=frame();middle=[start.middle[0]-(p[0]-start.p[0])/scale,Math.max(0,Math.min(1,start.middle[1]-(p[1]-start.p[1])/scale))];draw();
    };
    const end=e=>{
      if(!fingers.delete(e.pointerId))return;
      if(fingers.size){start={p:[...fingers.values()][0],middle:[...middle]};return}
      const held=grabbed;grabbed=-1;start=null;
      if(held>=0){if(moved)touched();else draw()}
      else if(!moved&&e.type==='pointerup'&&canEdit())tapped(...spot(e));
    };
    BigMap.share(c,()=>grabbed>=0);$('routeEdit').onclick=edit;
    c.onpointerup=c.onpointercancel=c.onlostpointercapture=end;
    $('draftSave').onclick=()=>save().catch(msg);$('draftDiscard').onclick=()=>discard().catch(msg);
    $('routePlus').onclick=()=>zoom(1);$('routeMinus').onclick=()=>zoom(-1);$('routeFit').onclick=()=>{fit();draw()};
    $('routeTiles').checked=!archive;$('routeTiles').onchange=()=>{$('routeCredit').hidden=!$('routeTiles').checked;draw()};$('routeTiles').onchange();
    $('routeSpeed').oninput=()=>{const v=Number($('routeSpeed').value);if(v>=.5&&v<=40){speed=v;stale();dirty=true;drafts.set(room.id,{points:points.map(p=>({...p})),speed,version});facts()}};
    $('routeSpeed').onblur=()=>{$('routeSpeed').value=speed};
    $('routeAdd').onsubmit=e=>{e.preventDefault();const p=parse($('routeWhere').value);if(!p)return say('Write a position such as 38.53, -28.62 or 38°31.8′N 28°37.2′W.');$('routeWhere').value='';add(p);fit();draw()};
    $('routeAsk').onclick=()=>forecast().catch(msg);$('routeLeave').onchange=()=>{stale();draw()};
    $('routeSave').onclick=()=>save().catch(msg);$('routeDiscard').onclick=()=>discard().catch(say);
    window.addEventListener('beforeunload',e=>{if(drafts.size)e.preventDefault()});
    new ResizeObserver(draw).observe(c);
  }
  return {mount,load,near,over,draw,visible,refit:()=>{fitted=false;draw()},legs,time,parse,show};
})();
if(typeof module!=='undefined')module.exports=Route;
