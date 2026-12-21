'use strict';
// Weather along a sailed leg or a planned route: model estimates from Open-Meteo, asked for only when someone wants them.
const Weather=(()=>{
  const node=typeof module!=='undefined',activity=node?require('./activity.js'):Activity,HOUR=3600000,rad=Math.PI/180;
  const DIRS='N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' '),dir=d=>DIRS[Math.round(((d%360)+360)%360/22.5)%16];
  // A sailed leg: one place for each hour, fewer when it is very long.
  function track(points,most=40){
    if(!points.length)return [];
    const a=points[0].ts,b=points.at(-1).ts,step=Math.max(HOUR,Math.ceil((b-a)/HOUR/(most-1))*HOUR),out=[];
    for(let t=a,i=0;;t+=step){const at=Math.min(t,b);while(i<points.length-1&&points[i].ts<at)i++;out.push({lat:points[i].lat,lon:points[i].lon,ts:at});if(at===b)return out}
  }
  // A planned route: its points and places in between, with the time the boat would be there.
  function route(points,speed,leave,most=40){
    if(!points.length)return [];
    const legs=points.slice(1).map((b,i)=>activity.distanceNM(points[i],b)),all=legs.reduce((s,v)=>s+v,0),gap=Math.max(3,Math.ceil(all/speed/Math.max(1,most-points.length))),out=[{...points[0],ts:leave,point:0,course:null}];
    let gone=0;
    legs.forEach((nm,i)=>{
      const a=points[i],b=points[i+1],n=Math.max(1,Math.ceil(nm/speed/gap)),d=activity.wrap(b.lon-a.lon),course=(Math.atan2(Math.sin(d*rad)*Math.cos(b.lat*rad),Math.cos(a.lat*rad)*Math.sin(b.lat*rad)-Math.sin(a.lat*rad)*Math.cos(b.lat*rad)*Math.cos(d*rad))/rad+360)%360;
      if(!i)out[0].course=course;
      for(let k=1;k<=n;k++)out.push({lat:a.lat+(b.lat-a.lat)*k/n,lon:activity.wrap(a.lon+d*k/n),ts:leave+(gone+nm*k/n)/speed*HOUR,point:k===n?i+1:null,course,name:k===n?b.name:''});
      gone+=nm;
    });
    return out.length<=48?out:Array.from({length:48},(_,i)=>out[Math.round(i*(out.length-1)/47)]);
  }
  // Where the wind would be, seen from the boat.
  function side(from,course){
    if(!Number.isFinite(from)||!Number.isFinite(course))return '';
    const a=Math.abs(activity.wrap(from-course));return a<45?'Ahead':a<70?'Close':a<110?'Across':a<150?'From behind':'Astern';
  }
  const kn=v=>Number.isFinite(v)?String(Math.round(v)):'—';
  const SKY=[[0,'Clear'],[3,'Clouds'],[48,'Fog'],[57,'Drizzle'],[67,'Rain'],[77,'Snow'],[82,'Showers'],[86,'Snow showers'],[99,'Thunder']];
  const sky=c=>Number.isFinite(c)?SKY.find(([top])=>c<=top)?.[1]||'':'';
  function summary(rows){
    const w=rows.filter(r=>Number.isFinite(r.wind));if(!w.length)return '';
    const lo=Math.min(...w.map(r=>r.wind)),hi=Math.max(...w.map(r=>r.wind)),g=Math.max(...w.map(r=>r.gust??0)),waves=rows.map(r=>r.wave).filter(Number.isFinite),x=w.reduce((s,r)=>s+r.wind*Math.sin(r.from*rad),0),y=w.reduce((s,r)=>s+r.wind*Math.cos(r.from*rad),0),all=w.reduce((s,r)=>s+r.wind,0);
    return 'Wind '+(kn(lo)===kn(hi)?kn(hi):kn(lo)+' to '+kn(hi))+' kn, '+(all&&Math.hypot(x,y)/all>.7?'mostly from '+dir(Math.atan2(x,y)/rad):'from changing directions')+(g?', gusts to '+kn(g)+' kn':'')+'.'+(waves.length?' Waves up to '+Math.max(...waves).toFixed(1)+' m.':'');
  }
  // The rows as the hourly table the turns are named with.
  function hourly(rows){
    const out=new Map(),known=rows.filter(r=>Number.isFinite(r.from));if(!known.length)return null;
    for(let h=Math.floor(known[0].ts/HOUR)*HOUR;h<=known.at(-1).ts;h+=HOUR){const r=known.reduce((a,b)=>Math.abs(b.ts-h)<Math.abs(a.ts-h)?b:a);out.set(h,{speed:r.wind,direction:r.from,temp:r.temp})}
    return out;
  }
  const ask=async points=>(await api('weather',{account:user.email,points:points.map(({lat,lon,ts})=>({lat:+lat.toFixed(3),lon:+lon.toFixed(3),ts:Math.round(ts)}))})).rows.map((r,i)=>({...points[i],...r}));
  const day=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}),hour=ts=>new Date(ts).toISOString().slice(11,16);
  function arrow(from){
    const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','windArrow');s.setAttribute('aria-hidden','true');
    p.setAttribute('d','M12 3v17M6.5 14.5L12 20.5l5.5-6');p.setAttribute('transform','rotate('+Math.round(from)+' 12 12)');s.append(p);return s;
  }
  function table(rows,planned,pick){
    const t=el('table','','weatherTable'),head=t.createTHead().insertRow(),body=t.createTBody();let last='';
    for(const h of ['UTC',...(planned?['Where']:[]),'Wind','Gusts',...(planned?['On the boat']:[]),'Waves','Sky']){const th=el('th',h);th.scope='col';head.append(th)}
    rows.forEach((r,i)=>{
      const d=day.format(r.ts);if(d!==last){const tr=body.insertRow(),th=el('th',d);th.colSpan=planned?7:5;th.scope='rowgroup';tr.className='weatherDay';tr.append(th);last=d}
      const tr=body.insertRow(),time=tr.insertCell();if(pick)time.append(button(hour(r.ts),()=>pick(r)));else time.textContent=hour(r.ts);
      if(planned)tr.insertCell().textContent=r.point===null?'under way':r.name||'Point '+(r.point+1);
      if(r.late){const c=tr.insertCell();c.colSpan=planned?5:4;c.textContent='Too far ahead for a forecast';c.className='hint';return}
      const w=tr.insertCell();if(Number.isFinite(r.wind)&&Number.isFinite(r.from))w.append(arrow(r.from),' '+dir(r.from)+' '+kn(r.wind)+' kn');else w.textContent='—';
      tr.insertCell().textContent=Number.isFinite(r.gust)?kn(r.gust)+' kn':'—';if(planned)tr.insertCell().textContent=side(r.from,r.course)||'—';
      tr.insertCell().textContent=Number.isFinite(r.wave)?r.wave.toFixed(1)+' m'+(Number.isFinite(r.wavePeriod)?' · '+Math.round(r.wavePeriod)+' s':''):'—';
      tr.insertCell().textContent=[sky(r.code),Number.isFinite(r.temp)?Math.round(r.temp)+'°':''].filter(Boolean).join(' ')||'—';
    });
    return t;
  }
  // Wind on a map: an arrow the way it blows and its speed, thinned out so they never cover each other.
  function draw(g,rows,at,w,h){
    const used=[];g.save();g.setLineDash([]);g.lineCap=g.lineJoin='round';g.font='700 11px system-ui';g.textAlign='center';g.textBaseline='middle';
    for(const r of rows){
      if(!Number.isFinite(r.wind)||!Number.isFinite(r.from))continue;
      const [x0,y0]=at(r.lat,r.lon),x=x0+24,y=y0-24;if(x<-20||y<-20||x>w+20||y>h+20||used.some(([a,b])=>Math.hypot(a-x,b-y)<52))continue;
      used.push([x,y]);g.save();g.translate(x,y);
      const color=r.wind<8?'#2b6cb0':r.wind<17?'#1c7c54':r.wind<25?'#b45309':'#b91c1c';
      g.beginPath();g.arc(0,0,11,0,Math.PI*2);g.fillStyle='#ffffffee';g.fill();g.lineWidth=1.6;g.strokeStyle=color;g.stroke();
      g.save();g.rotate((r.from+180)*rad);g.beginPath();g.moveTo(-5,-13.5);g.lineTo(0,-22);g.lineTo(5,-13.5);g.closePath();g.fillStyle=color;g.fill();g.lineWidth=1;g.strokeStyle='#ffffff';g.stroke();g.restore();
      g.fillStyle='#0c2a35';g.fillText(kn(r.wind),0,.5);g.restore();
    }
    g.restore();
  }
  return {track,route,side,summary,hourly,ask,table,draw,dir};
})();
if(typeof module!=='undefined')module.exports=Weather;
