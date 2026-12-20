'use strict';
const $=id=>document.getElementById(id);
let invite=new URLSearchParams(location.hash.slice(1)).get('invite'), user, trips=[],points=[],current=null,seq=0;
if(invite){history.replaceState(null,'',location.pathname);$('authTitle').textContent='Accept your invitation.';$('authCopy').textContent='Choose your account email and password (at least 12 characters).';$('authButton').textContent='Create account';$('password').autocomplete='new-password'}
async function api(name,data){const r=await fetch('api/'+name,data===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json','X-Deckfin':'1'},body:JSON.stringify(data)});if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(e.error||'Request failed')}return r.json()}
function msg(e){$('message').textContent=e instanceof Error?e.message:e}
function el(tag,text,cls){let n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n}
function button(text,fn){let n=el('button',text);n.onclick=()=>Promise.resolve(fn()).catch(msg);return n}
$('authForm').onsubmit=async e=>{e.preventDefault();$('authError').textContent='';$('authButton').disabled=true;try{await api(invite?'register':'login',{email:$('email').value,password:$('password').value,invite});invite=null;$('password').value='';await start()}catch(e){$('authError').textContent=e.message}finally{$('authButton').disabled=false}};
async function start(){user=await api('me');$('auth').hidden=true;$('dashboard').hidden=false;$('nav').hidden=false;$('identity').textContent=user.email;$('admin').hidden=user.role!=='admin';await loadTrips();await loadDevices();if(user.role==='admin')await admin()}
$('logout').onclick=async()=>{try{await api('logout',{});location.reload()}catch(e){msg(e)}};
$('deviceForm').onsubmit=async e=>{e.preventDefault();try{const d=await api('device',{name:$('deviceName').value});$('deviceToken').textContent=d.token;$('deviceName').value='';await loadDevices()}catch(e){msg(e)}};
async function loadDevices(){$('devices').replaceChildren();for(const d of await api('devices')){let n=el('div','','item');n.append(el('span',d.name+(d.active?' · Active':' · Revoked')));if(d.active)n.append(button('Revoke',async()=>{if(confirm('Revoke device access?')){await api('revoke-device',{id:d.id});await loadDevices()}}));$('devices').append(n)}}
async function admin(){const data=await api('admin');$('members').replaceChildren();$('invites').replaceChildren();for(const u of data.users){let n=el('div','','item');n.append(el('span',u.email+' · '+u.role+(u.active?'':' · Disabled')));if(u.active&&u.role!=='admin')n.append(button('Disable',async()=>{if(confirm('Disable this account?')){await api('disable-user',{id:u.id});await admin()}}));$('members').append(n)}for(const i of data.invites){let n=el('div','','item'),active=!i.used&&i.expires>Date.now()/1000;n.append(el('span',active?'Pending · '+new Date(i.expires*1000).toLocaleString():i.used?'Used / revoked':'Expired'));if(active)n.append(button('Revoke',async()=>{await api('revoke-invite',{id:i.id});await admin()}));$('invites').append(n)}}
$('invite').onclick=async()=>{try{const d=await api('invite',{});let a=el('input','');a.readOnly=true;a.value=d.link;let copy=button('Copy invite',async()=>{await navigator.clipboard.writeText(d.link);msg('Invitation copied.')});$('inviteLink').replaceChildren(a,copy);await admin()}catch(e){msg(e)}};
const archive=window.deckfinArchive;
const {fields,analyse,label,fromFrame,segments,nearest}=Activity;
let busy=false,profile=analyse([]),metric='sog',axis='time',timer,localRecord,request=0;
const date=ts=>new Date(ts).toISOString().slice(0,10);
const utc=ts=>new Date(ts).toISOString().slice(11,19);
const digits=n=>String(n).padStart(2,'0');
const duration=ms=>[Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(digits).join(':');
const same=(a,b)=>a&&b&&a.trip===b.trip&&a.source===b.source;
function number(v,k){
  if(!Number.isFinite(v))return '—';
  if(k==='link')return ['Online','Log silent','Offline'][v]??'Unknown';
  if(k==='cog'||k==='hdt')return Activity.bearing(v)?.text.slice(0,3)??'—';
  return v.toFixed(fields[k][2]);
}
function value(node,v,unit){
  node.textContent=v;
  if(unit&&v!=='—')node.append(el('em',(unit==='°'?'':' ')+unit));
}
function list(){
  const arrange=localRecord?[localRecord,...trips]:trips;
  const scroll=$('trips').scrollTop;
  $('count').textContent=arrange.length;
  $('trips').replaceChildren();$('choose').replaceChildren();
  if(!arrange.length)$('trips').append(el('p','Import a recording or create a sample to start.','hint'));
  arrange.forEach((t,i)=>{
    const {kind,title}=label(t),active=!!same(t,current);
    const b=button('',()=>select(t));b.className='trip'+(active?' active':'');
    b.setAttribute('aria-pressed',active);
    b.append(el('small',date(t.latest)+'  ·  End '+utc(t.latest).slice(0,5)+' UTC'),el('strong',title),el('span',kind+'  ·  '+t.count.toLocaleString('en-US')+' points'));
    $('trips').append(b);
    $('choose').add(new Option(title+'  ·  '+date(t.latest)+'  ·  '+kind,i,false,active));
  });
  $('trips').scrollTop=scroll;
  $('choose').onchange=()=>select(arrange[+$('choose').value]).catch(msg);
}
async function loadTrips(){
  const id=++request;
  const data=archive||await api('trips');
  if(id!==request)return;
  trips=data;
  list();
  if(!current&&trips.length&&!busy)await select(trips.find(t=>label(t).kind!=='Demo')||trips[0]);
}
async function select(t,preserve=false){
  if(!t)return;
  const id=++seq;busy=true;try{
  if(!preserve)stop();
  const result=t.data||await api('track?'+new URLSearchParams({trip:t.trip,source:t.source}));
  if(id!==seq||!result.length)return;
  const previous=points[+$('scrub').value]?.ts;
  const atEnd=+$('scrub').value===points.length-1;
  if(!preserve)stop();
  if(!preserve && (archive || t.source==='local')){
    $('tiles').checked=false;
    $('attribution').hidden=true;
  }
  current=t;points=result;profile=analyse(points);
  const {kind,title}=label(t);
  $('tripTitle').textContent=title;
  $('source').textContent=kind+'  /  '+date(points[0].ts)+'  ·  '+utc(points[0].ts).slice(0,5)+' UTC';
  const hints=[];
  if(t.count>points.length)hints.push('Showing the last '+points.length.toLocaleString('en-US')+' of '+t.count.toLocaleString('en-US')+' samples. All totals and exports cover this window only.');
  if(profile.gaps)hints.push('Gaps over five minutes are excluded from distance. Average speed is unavailable.');
  if(kind==='GPX')hints.push('Speed and course calculated from GPS positions.');
  if(kind==='Simulation'||kind==='Demo')hints.push('Simulated data');
  if(t.source==='local')hints.push('Local review only. This file stays in your browser.');
  $('scope').textContent=hints.join(' ');
  $('scrub').max=points.length-1;
  $('scrub').value=preserve&&!atEnd&&previous!=null?nearest(profile.time,previous-points[0].ts):points.length-1;
  $('csv').disabled=$('gpx').disabled=false;
  $('analysis').hidden=false;
  $('play').disabled=profile.elapsed<=0;
  $('miles').disabled=!profile.distance;
  if(!profile.distance)axis='time';
  if(!preserve||!profile.stats[metric])metric=channelKeys()[0];
  $('frame').textContent='';
  if(!preserve)$('rate').value=profile.elapsed<=300000?'1':profile.elapsed<3600000?'60':'300';
  list();summary();setupMap(!preserve);setupCharts();}finally{if(id===seq)busy=false}
}
function summary(){
  const a=profile;
  $('totals').replaceChildren();
  for(const [name,v,u] of [['Distance',a.distance.toFixed(2),'NM'],['Elapsed time',duration(a.elapsed),''],['Avg speed',a.average==null?'—':a.average.toFixed(1),'kn'],['Max speed',number(a.stats.sog?.max,'sog'),'kn']]){
    const showPeak=name==='Max speed'&&a.stats.sog;
    const cell=showPeak?button('',()=>{
      metric='sog';setupCharts();seek(points.findIndex(p=>p.sog===a.stats.sog.max));
    }):el('div',''),b=el('b','');
    if(showPeak){cell.title='Jump to peak speed';cell.className='peak'}
    value(b,v,u);
    cell.append(el('small',name+(showPeak?' ↗':'')),b);$('totals').append(cell);
  }
  $('coverage').textContent=points.length.toLocaleString('en-US')+' samples · '+Object.keys(a.stats).length+' channels';
}
function controls(k,short=false){
  const b=button('',()=>{metric=k;setupCharts()});
  b.dataset.field=k;b.style.setProperty('--line',fields[k][3]);b.className='metric';
  b.title=fields[k][0];
  b.append(el('small',short?({sog:'SOG',cog:'COG',hs:'Est. Hs',roll:'Roll'})[k]:fields[k][0]),el('b','—'));
  b.disabled=!profile.stats[k];return b;
}
const dial=$('compass');
if(dial){
  for(let angle=0;angle<360;angle+=5){
    const tick=document.createElementNS(dial.namespaceURI,'path');
    tick.setAttribute('transform','rotate('+angle+')');
    tick.setAttribute('d','M0 -65v'+(angle%45===0?7:angle%15===0?5:2));
    if(angle%45===0){tick.setAttribute('stroke-width','2');tick.setAttribute('stroke','#cae4e6')}
    $('ticks').append(tick);
  }
}
function drawCompass(p){
  const labels=['North up'];
  for(const [key,id] of [['cog','courseNeedle'],['hdt','headingNeedle']]){
    const b=Activity.bearing(p[key]),needle=$(id);
    needle.setAttribute('visibility',b?'visible':'hidden');
    if(b)needle.setAttribute('transform','rotate('+b.angle+')');
    labels.push(fields[key][0]+' '+(b?.text??'unavailable'));
    const output=$('bearings').querySelector('[data-field="'+key+'"] b');
    if(output)output.textContent=b?.text??'—';
  }
  dial.setAttribute('aria-label',labels.join('. '));
}
function channelKeys(){return Activity.channels(profile)}
function setupCharts(){
  const keys=channelKeys();
  const pair=profile.stats.hdt?['cog','hdt']:['cog','sog'];
  if(dial){
    $('bearings').replaceChildren(...pair.map(k=>{
      const b=controls(k,true);
      if(k!=='sog'){
        b.firstElementChild.textContent=k==='cog'?'COG':'HDT';
        b.title=k==='cog'?'Course over ground':'True heading of the bow';
      }
      return b;
    }));
  }
  const extras=['sog','cog','hs','roll'].filter(k=>!dial||(!pair.includes(k)&&profile.stats[k]));
  $('metrics').replaceChildren(...extras.map(k=>controls(k,true)));
  $('metrics').hidden=!extras.length;
  $('sensors').replaceChildren(...keys.map(k=>controls(k)));
  $('channels').replaceChildren();
  keys.slice(0,4).forEach(k=>{
    const b=button(fields[k][0],()=>{metric=k;setupCharts()});b.dataset.field=k;
    b.style.setProperty('--line',fields[k][3]);$('channels').append(b);
  });
  if(keys.length>4){
    const select=el('select','');select.id='more';select.setAttribute('aria-label','More channels');
    select.add(new Option('More channels',''));
    keys.slice(4).forEach(k=>select.add(new Option(fields[k][0],k,false,k===metric)));
    select.onchange=()=>{if(select.value){metric=select.value;setupCharts()}};
    $('channels').append(select);
  }
  document.querySelectorAll('[data-field]').forEach(n=>n.setAttribute('aria-pressed',n.dataset.field===metric));
  for(const id of ['time','miles'])$(id).setAttribute('aria-pressed',axis===id);
  const s=profile.stats[metric],def=fields[metric];
  $('limits').textContent=def[0]+'  ·  '+(metric==='link'?s.count+' samples':'Min '+number(s.min,metric)+'   /   Max '+number(s.max,metric)+' '+def[1]);
  $('reading').style.color=def[3];
  $('details').hidden=current.source!=='local';
  drawChart();render();
}
function render(){
  if(!points.length)return;
  const i=+$('scrub').value,p=points[i],v=p[metric];
  drawMap();drawCursor(i);
  $('timestamp').textContent=date(p.ts)+' · '+utc(p.ts)+' UTC';
  $('fix').textContent=number(p.lat,'lat')+'° / '+number(p.lon,'lon')+'°';
  $('clock').textContent=duration(profile.time[i])+' · '+profile.miles[i].toFixed(2)+' NM';
  $('scrub').setAttribute('aria-valuetext',$('timestamp').textContent+' · '+$('clock').textContent);
  document.querySelectorAll('.metric').forEach(n=>{
    const k=n.dataset.field;value(n.lastElementChild,number(p[k],k),fields[k][1]);
  });
  if(dial)drawCompass(p);
  value($('reading'),number(v,metric),fields[metric][1]);
  if(!$('details').hidden&&$('details').open){
    const {type,entry,processor,alerts,ais,rf,bursts}=p;
    $('frame').textContent=JSON.stringify({type,entry,processor,alerts,ais,rf,bursts},null,2);
  }
}
$('details').ontoggle=render;
function stop(){clearInterval(timer);timer=null;$('play').textContent='▶ Play'}
function seek(index){stop();$('scrub').value=index;render()}
$('play').onclick=()=>{
  if(timer){stop();return}
  if(+$('scrub').value===points.length-1)seek(0);
  let t=profile.time[+$('scrub').value],last=performance.now();
  $('play').textContent='Ⅱ Pause';
  timer=setInterval(()=>{
    const now=performance.now();t+=(now-last)*Number($('rate').value);last=now;
    const i=nearest(profile.time,t);if(+$('scrub').value!==i){$('scrub').value=i;render()}
    if(t>=profile.elapsed)stop();
  },65);
};
$('latest').onclick=()=>seek(points.length-1);
$('scrub').oninput=()=>seek(+$('scrub').value);
for(const id of ['time','miles'])$(id).onclick=()=>{axis=id;drawChart();render();for(const key of ['time','miles'])$(key).setAttribute('aria-pressed',key===axis)};
$('refresh').onclick=async()=>{try{await loadTrips();if(current)await select(trips.find(t=>same(t,current))||current,true)}catch(e){msg(e)}};
$('demo').onclick=async()=>{try{const d=await api('demo',{});await loadTrips();await select(trips.find(t=>t.trip===d.trip&&t.source==='simulation'));msg('Sample voyage created.')}catch(e){msg(e)}};
async function readRecording(f){
  if(f.size>100*1024*1024)throw Error('File too large');
  const d=JSON.parse(await f.text());
  if(d.format!=='Deckfin voyage 1'||!Array.isArray(d.frames)||!d.frames.length)throw Error('Choose a Deckfin Black Box JSON export.');
  let last=-Infinity;
  for(const p of d.frames){
    if(!Number.isFinite(p.utc)||p.utc<last||p.utc<946684800000||p.utc>4102444800000||!Number.isFinite(p.lat)||Math.abs(p.lat)>85||!Number.isFinite(p.lon)||Math.abs(p.lon)>180)throw Error('Invalid position or timestamp.');
    last=p.utc;
  }
  return d;
}
$('review').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const d=await readRecording(f),data=d.frames.map(fromFrame);
    localRecord={trip:String(d.scene||'Black Box').slice(0,100),source:'local',count:data.length,latest:data.at(-1).ts,data};
    await select(localRecord);msg('');
  }catch(e){msg(e)}finally{e.target.value=''}
};
$('import').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const d=await readRecording(f);
    const trip=String((d.scene||'Black Box')+' '+(d.id||Date.now())).slice(0,100);
    for(let i=0;i<d.frames.length;i+=2000){
      const points=d.frames.slice(i,i+2000).map(f=>({ts:f.utc,lat:f.lat,lon:f.lon,sog:f.sog,cog:f.cog,hs:f.hs,roll:f.roll}));
      await api('upload',{trip,points});
    }
    await loadTrips();await select(trips.find(t=>t.trip===trip&&t.source==='simulation'));
    msg('Track imported. Use Review locally for the original instrument readings, AIS and log.');
  }catch(e){msg(e)}finally{e.target.value=''}
};
function surface(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight,d=window.devicePixelRatio||1;
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  }
  const pen=canvas.getContext('2d');pen.setTransform(d,0,0,d,0,0);
  pen.clearRect(0,0,w,h);pen.font='11px system-ui';return {pen,w,h};
}
const chart=$('chart');let plot;
function drawChart(){
  if(!points.length)return;
  const {pen:g,w,h}=surface(chart);if(!w||!h)return;
  const s=profile.stats[metric],def=fields[metric],color=def[3];
  let low=s.min,high=s.max;
  if(['sog','hs','stw','wind','targets','alarms'].includes(metric))low=0;
  if(metric==='cog'||metric==='hdt'){low=0;high=360}
  if(metric==='roll'){high=Math.max(1,Math.abs(low),Math.abs(high));low=-high}
  if(high===low){high+=1;low-=1}
  const tickDecimals=Math.max(0,Math.min(6,Math.ceil(-Math.log10((high-low)/4))+1));
  const values=profile[axis],maxX=values.at(-1)||1;
  const labels=Array.from({length:5},(_,i)=>(high-(high-low)*i/4).toFixed(tickDecimals));
  const start=Math.ceil(Math.max(...labels.map(t=>g.measureText(t).width)))+10,end=w-9,bottom=h-28;
  const x=i=>start+(end-start)*values[i]/maxX,y=v=>9+(bottom-9)*(high-v)/(high-low);
  plot={x,y,start,end,maxX};
  g.textAlign='right';g.textBaseline='middle';g.fillStyle='#9bb7be';g.strokeStyle='#29434d';
  labels.forEach((text,j)=>{
    const yy=9+(bottom-9)*j/4;g.fillText(text,start-9,yy);
    g.beginPath();g.moveTo(start,yy);g.lineTo(end,yy);g.stroke();
  });
  const count=Math.max(2,Math.min(8,Math.floor((end-start)/82)));
  for(let i=0;i<=count;i++){
    const v=values.at(-1)*i/count;
    g.textAlign=i===0?'left':i===count?'right':'center';
    g.fillText(axis==='time'?duration(v):v.toFixed(2)+' NM',start+(end-start)*i/count,h-10);
  }
  const fill=g.createLinearGradient(0,9,0,bottom);
  fill.addColorStop(0,color+'68');fill.addColorStop(1,color+'04');
  g.strokeStyle=color;g.lineWidth=1.5;g.lineJoin='round';
  for(const ids of segments(profile,metric)){
    if(ids.length===1){const i=ids[0];g.beginPath();g.arc(x(i),y(points[i][metric]),2.5,0,Math.PI*2);g.fillStyle=color;g.fill();continue}
    g.beginPath();
    for(const i of ids)g.lineTo(x(i),y(points[i][metric]));
    g.stroke();g.lineTo(x(ids.at(-1)),bottom);g.lineTo(x(ids[0]),bottom);
    g.closePath();g.fillStyle=fill;g.fill();
  }
  drawCursor(+$('scrub').value);
}
function drawCursor(i){
  if(!plot)return;
  const hair=$('hair'),dot=hair.firstElementChild,v=points[i][metric];
  hair.style.left=plot.x(i)+'px';dot.hidden=!Number.isFinite(v);
  if(!dot.hidden){dot.style.top=plot.y(v)-9+'px';dot.style.background=fields[metric][3]}
}
function pick(e){
  const r=chart.getBoundingClientRect();
  const fraction=(e.clientX-r.left-plot.start)/(plot.end-plot.start);
  seek(nearest(profile[axis],Math.max(0,Math.min(1,fraction))*plot.maxX));
}
chart.onpointerdown=e=>{chart.setPointerCapture(e.pointerId);pick(e)};
chart.onpointermove=e=>{if(chart.hasPointerCapture(e.pointerId))pick(e)};
new ResizeObserver(drawChart).observe(chart);

const c=$('canvas'),cache=new Map();
let zoom=10,center=[.45,.42],drag=null,coords=[],followFit=true;
const proj=(lat,lon)=>[(lon+180)/360,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2];
function setupMap(refit){
  let origin=points[0].lon;
  coords=points.map(p=>{origin+=Activity.wrap(p.lon-origin);return proj(p.lat,origin)});
  if(refit||followFit)fit();
}
function fit(){
  if(!coords.length)return;
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const [x,y] of coords){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
  center=[(left+right)/2,(top+bottom)/2];followFit=true;
  const sx=(c.clientWidth-64)/Math.max(right-left,.000001),sy=(c.clientHeight-95)/Math.max(bottom-top,.000001);
  zoom=Math.max(1,Math.min(18,Math.floor(Math.log2(Math.max(1,Math.min(sx,sy))/256))));
}
function basemap(g,w,h,ox,oy){
  g.fillStyle='#0c2431';g.fillRect(0,0,w,h);
  g.strokeStyle='#1b3a47';g.lineWidth=1;g.beginPath();
  for(let x=-(ox%48);x<w;x+=48){g.moveTo(x,0);g.lineTo(x,h)}
  for(let y=-(oy%48);y<h;y+=48){g.moveTo(0,y);g.lineTo(w,y)}
  g.stroke();
  if(!$('tiles').checked)return;
  const n=2**zoom;
  for(let x=Math.floor(ox/256);x<=Math.floor((ox+w)/256);x++){
    for(let y=Math.max(0,Math.floor(oy/256));y<=Math.min(n-1,Math.floor((oy+h)/256));y++){
      const key=zoom+'/'+((x%n+n)%n)+'/'+y;
      let img=cache.get(key);
      if(!img){
        if(cache.size>=180)cache.delete(cache.keys().next().value);
        img=new Image();img.referrerPolicy='origin';img.onload=drawMap;
        img.src='https://tile.openstreetmap.org/'+key+'.png';cache.set(key,img);
      }
      if(img.complete&&img.naturalWidth)g.drawImage(img,Math.round(x*256-ox),Math.round(y*256-oy),256,256);
    }
  }
}
function drawMap(){
  const {pen:g,w,h}=surface(c);if(!w||!h)return;
  const scale=256*2**zoom,ox=center[0]*scale-w/2,oy=center[1]*scale-h/2;
  basemap(g,w,h,ox,oy);
  if(!points.length)return;
  const idx=+$('scrub').value,X=i=>coords[i][0]*scale-ox,Y=i=>coords[i][1]*scale-oy;
  g.lineJoin='round';g.lineCap='round';
  for(const [start,end,color,dash] of [[idx,points.length-1,'#ffb479',[5,6]],[0,idx,'#75e0ce',[]]]){
    g.beginPath();
    for(let i=start;i<=end;i++){
      if(i===start||profile.breaks.has(i))g.moveTo(X(i),Y(i));else g.lineTo(X(i),Y(i));
    }
    g.setLineDash(dash);g.strokeStyle='#08222ee0';g.lineWidth=5.5;g.stroke();
    g.strokeStyle=color;g.lineWidth=2.8;g.stroke();
  }
  g.setLineDash([]);
  for(const i of [0,points.length-1]){
    g.beginPath();g.arc(X(i),Y(i),5,0,Math.PI*2);g.fillStyle=i?'#ff8b52':'#76ead6';g.fill();
    g.strokeStyle='#0b1c25';g.lineWidth=2;g.stroke();
  }
  const x=X(idx),y=Y(idx),course=Activity.bearing(points[idx].cog)?.angle;
  g.save();g.translate(x,y);
  g.fillStyle='#ff844b44';g.beginPath();g.arc(0,0,17,0,Math.PI*2);g.fill();
  g.beginPath();
  if(Number.isFinite(course)){g.rotate(course*Math.PI/180);g.moveTo(0,-12);g.lineTo(8,9);g.lineTo(0,5);g.lineTo(-8,9);g.closePath()}
  else g.arc(0,0,7,0,Math.PI*2);
  g.lineWidth=3;g.strokeStyle='#0b222d';g.stroke();g.fillStyle='#ff864a';g.fill();g.restore();
}
$('fit').onclick=()=>{fit();drawMap()};
for(const [id,d] of [['plus',1],['minus',-1]])$(id).onclick=()=>{followFit=false;zoom=Math.max(1,Math.min(18,zoom+d));drawMap()};
$('tiles').onchange=()=>{$('attribution').hidden=!$('tiles').checked;drawMap()};
c.onpointerdown=e=>{drag=[e.clientX,e.clientY,...center];c.setPointerCapture(e.pointerId)};
c.onpointermove=e=>{
  if(!drag)return;
  followFit=false;const s=256*2**zoom;
  center=[drag[2]-(e.clientX-drag[0])/s,Math.max(0,Math.min(1,drag[3]-(e.clientY-drag[1])/s))];drawMap();
};
c.onpointerup=c.onpointercancel=()=>drag=null;
new ResizeObserver(()=>{if(followFit)fit();drawMap()}).observe(c);
function download(name,mime,body){let url=URL.createObjectURL(new Blob([body],{type:mime})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('csv').onclick=()=>{
  const keys=['ts','lat','lon','sog','cog','hs','roll',...Object.keys(profile.stats).filter(k=>!['lat','lon','sog','cog','hs','roll'].includes(k))];
  download('deckfin-track.csv','text/csv',keys.join(',')+'\n'+points.map(p=>keys.map(k=>Number.isFinite(p[k])?p[k]:'').join(',')).join('\n'));
};
$('gpx').onclick=()=>download('deckfin-track.gpx','application/gpx+xml','<?xml version="1.0"?><gpx version="1.1" creator="Deckfin" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Deckfin track</name><trkseg>'+points.map((p,i)=>(profile.breaks.has(i)?'</trkseg><trkseg>':'')+'<trkpt lat="'+p.lat+'" lon="'+p.lon+'"><time>'+new Date(p.ts).toISOString()+'</time></trkpt>').join('')+'</trkseg></trk></gpx>');
if(archive){
  $('auth').hidden=true;$('dashboard').hidden=false;
  for(const selector of ['.settings','#refresh','#demo','#importHint','#import'])document.querySelectorAll(selector).forEach(n=>(n.id==='import'?n.parentElement:n).hidden=true);
  $('identity').textContent='Private GPX archive · '+archive.length+' voyages · Local review';
  loadTrips().catch(msg);
}else{
  start().catch(()=>{});
  setInterval(async()=>{
    if(!user||document.hidden||timer||busy||$('choose')===document.activeElement)return;
    try{
      const previous=current;
      await loadTrips();
      if(previous===current&&current?.source.startsWith('device:')){
        const latest=trips.find(t=>same(t,current));
        if(latest&&latest.count!==current.count)await select(latest,true);
      }
    }catch(e){msg(e)}
  },15000);
}
