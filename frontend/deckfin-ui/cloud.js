'use strict';
// One set of line icons on a 24-unit grid. They take the colour of the text around them; words beside them carry the meaning.
const Icon=(()=>{
  const PATHS={
    close:'M6 6l12 12M18 6L6 18',play:'!M8 5.2v13.6L19 12z',pause:'M9 5.5v13M15 5.5v13',check:'M5 12.5l4.5 4.5L19 7.5',
    up:'M12 19V5M6 11l6-6 6 6',down:'M12 5v14M6 13l6 6 6-6',move:'M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4',
    refresh:'M20 11a8 8 0 1 0-2.4 6.7M20 5v6h-6',out:'M9 6h9v9M18 6L6 18',full:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    person:'M12 4.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2M5 20c.8-3.8 3.6-5.6 7-5.6s6.2 1.8 7 5.6',
    chat:'M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-7l-4.5 4v-4H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5',
    sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5',
    moon:'M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7',pin:'M12 21s6.5-6 6.5-11a6.5 6.5 0 1 0-13 0c0 5 6.5 11 6.5 11M12 7.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6',
    camera:'M4 8h3.5l1.5-2.5h6L16.5 8H20a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1M12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7',
    boat:'M3 17h18l-2.5 3.5h-13zM11 3v11H4.5zM13.5 6l5 8h-5z',heart:'M12 20S3.5 14.8 3.5 9A4.6 4.6 0 0 1 12 6.6 4.6 4.6 0 0 1 20.5 9c0 5.8-8.5 11-8.5 11',
    laugh:'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M8.5 9v1M15.5 9v1M7.5 13.5h9a4.5 4.5 0 0 1-9 0',
    whale:'M3 11c0 5 3.5 8 8.5 8 5.5 0 8-3.5 8-9M19.5 10c-2 0-3.3-1.2-3.5-3.2 2 0 3 .8 3.5 1.8.5-1 1.5-1.8 3-1.8 0 2-1 3.2-3 3.2M3 11h7c2 0 3.5 1.5 6 1.5M7 14v.6M7 8V6M7 6L5 4.5M7 6l2-1.5',
    layers:'M12 4l8.5 4.5L12 13 3.5 8.5zM4 12.5l8 4.2 8-4.2M4 16.3l8 4.2 8-4.2',dots:'!M4.500 12a1.600 1.600 0 1 0 3.200 0a1.600 1.600 0 1 0-3.200 0M10.400 12a1.600 1.600 0 1 0 3.200 0a1.600 1.600 0 1 0-3.200 0M16.300 12a1.600 1.600 0 1 0 3.200 0a1.600 1.600 0 1 0-3.200 0',
    plus:'M12 5v14M5 12h14',back:'M14.5 5.5L8 12l6.5 6.5',next:'M9.5 5.5L16 12l-6.500 6.500',edit:'M4.500 19.500l1-4.200L16.300 4.500l3.200 3.200L8.700 18.500zM14 6.800l3.200 3.200',share:'M12 15V4M8 7.500L12 3.500l4 4M5 12v7.500h14V12',copy:'M9 9h11v11H9zM15 9V4H4v11h5',lock:'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',route:'M6 6.500a2 2 0 1 0 0 .01M18 17.500a2 2 0 1 0 0 .01M8 7h7a3.500 3.500 0 0 1 0 7H9a3.500 3.500 0 0 0 0 4h7',
    bravo:'M7 10.5l4-7a2 2 0 0 1 2 2V9h5a1.8 1.8 0 0 1 1.8 2.1l-1.2 7A2 2 0 0 1 16.6 20H7M3.5 10.5H7V20H3.5z'
  };
  function of(name){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path'),d=PATHS[name];
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','icon');svg.setAttribute('aria-hidden','true');
    if(d[0]==='!')path.setAttribute('fill','currentColor');
    path.setAttribute('d',d.replace('!',''));svg.append(path);return svg;
  }
  // An icon with its words, or alone on a control that has its own label.
  function on(node,name,text=''){node.replaceChildren(of(name),...(text?[text]:[]));node.classList.toggle('iconOnly',!text);return node}
  function mount(root=document){for(const n of root.querySelectorAll('[data-icon]'))on(n,n.dataset.icon,n.textContent.trim())}
  return {of,on,mount,names:Object.keys(PATHS)};
})();
if(typeof module!=='undefined')module.exports=Icon;

;
'use strict';
// Auto follows the device. Canvas drawings ask here for the colours CSS cannot reach.
const Theme=(()=>{
  const KEY='deckfin.theme',browser=typeof document!=='undefined'&&typeof window!=='undefined';
  const system=browser&&window.matchMedia?window.matchMedia('(prefers-color-scheme: light)'):null;
  let choice='auto';
  const light=()=>choice==='light'||choice==='auto'&&!!system?.matches;
  const channels=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const luminance=hex=>channels(hex).map(v=>v/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  const contrast=(a,b)=>{const [x,y]=[luminance(a),luminance(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05)};
  // The same hue, dark enough to read on white.
  function ink(hex,onLight=light()){
    if(!onLight)return hex;
    let rgb=channels(hex),out=hex;
    while(contrast(out,'#ffffff')<4.6){
      rgb=rgb.map(v=>v*.95);out='#'+rgb.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
    }
    return out;
  }
  const pick=(dark,bright)=>light()?bright:dark;
  function mount(changed){
    const select=document.getElementById('theme');
    try{const saved=localStorage.getItem(KEY);if(['light','dark'].includes(saved))choice=saved}catch{}
    const apply=()=>{
      if(choice==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=choice;
    };
    apply();select.value=choice;
    select.onchange=()=>{
      choice=select.value;apply();
      try{if(choice==='auto')localStorage.removeItem(KEY);else localStorage.setItem(KEY,choice)}catch{}
      changed();
    };
    system?.addEventListener?.('change',()=>{if(choice==='auto')changed()});
  }
  return {light,contrast,ink,pick,mount};
})();
if(typeof module!=='undefined')module.exports=Theme;

;
'use strict';
// A drawn seascape for a trip that has no cover photo yet. The same trip always gets the same picture.
const Scene=(()=>{
  const SKIES=[['#79b4cf','#d8e8e6','#5f8d79','#3d6d57','#3f8aa0','#15485c'],['#3f6f93','#f6c9a0','#8197a6','#4e6675','#6f9bb0','#1d4a61'],['#2f79a8','#bfe0ec','#7d9b86','#4c7263','#2f86ae','#0f4c6c'],['#5a5f86','#f3a987','#6d6a84','#44506b','#7a7f9a','#1c3350']];
  const seed=text=>{let h=2166136261;for(const c of String(text))h=Math.imul(h^c.codePointAt(0),16777619);h=Math.imul(h^h>>>15,2246822519);return (h^h>>>13)>>>0};
  // Where the hills stand, from 0 to 1 across and down. Pure, so it can be tested.
  function plan(text){
    let s=seed(text);const next=()=>{s=Math.imul(s^s>>>15,1|s)>>>0;s=(s+0x6d2b79f5)>>>0;return ((s^s>>>14)>>>0)/4294967296};
    const peak=.3+next()*.35,top=.2+next()*.1,far=[[0,.56],[peak-.24,.5],[peak-.07,top+.05],[peak,top],[peak+.06,top+.04],[peak+.28,.47],[1,.54]],near=[[0,.6],[.25+next()*.15,.53+next()*.03],[.6,.57],[1,.51+next()*.04]];
    const boat=peak<.46?.7+next()*.12:.2+next()*.1;
    return {colors:SKIES[Math.floor(next()*SKIES.length)],far,near,boat,size:.15+next()*.04};
  }
  if(typeof document==='undefined')return {plan};
  let count=0;
  function of(text){
    const ns='http://www.w3.org/2000/svg',p=plan(text),W=400,H=200,id='scene'+(++count),svg=document.createElementNS(ns,'svg'),c=p.colors;
    const add=(tag,attrs,to=svg)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);to.append(n);return n};
    svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('preserveAspectRatio',p.boat>.5?'xMaxYMax slice':'xMinYMax slice');svg.setAttribute('class','scene_');svg.setAttribute('aria-hidden','true');
    const fade=(name,a,b)=>{const g=add('linearGradient',{id:id+name,x1:0,y1:0,x2:0,y2:1});add('stop',{offset:0,'stop-color':a},g);add('stop',{offset:1,'stop-color':b},g);return 'url(#'+id+name+')'};
    const hill=(points,fill)=>{let d='M0 '+H;points.forEach(([x,y],i)=>{const [px,py]=points[i-1]||[0,y];d+=i?' Q'+(px*W+(x-px)*W*.55).toFixed(1)+' '+(py*H+(y-py)*H*(y<py?.25:.75)).toFixed(1)+' '+(x*W).toFixed(1)+' '+(y*H).toFixed(1):' L0 '+(y*H).toFixed(1)});add('path',{d:d+' L'+W+' '+H+'z',fill})};
    add('rect',{width:W,height:H,fill:fade('sky',c[0],c[1])});
    hill(p.far,c[2]);hill(p.near,c[3]);
    add('rect',{y:H*.6,width:W,height:H*.4,fill:fade('sea',c[4],c[5])});
    let waves='';for(let i=0;i<34;i++){const x=(i*.618)%1*W,f=(i*.381)%1,y=H*(.62+.37*f),l=6+26*f;waves+='M'+x.toFixed(1)+' '+y.toFixed(1)+'q'+(l/2).toFixed(1)+' -1.6 '+l.toFixed(1)+' 0'}
    add('path',{d:waves,fill:'none',stroke:'#ffffff','stroke-opacity':.22});
    const b=add('g',{transform:'translate('+(p.boat*W).toFixed(1)+' '+H*.75+') scale('+(p.size*H/100).toFixed(3)+')'});
    add('path',{d:'M2 -100Q56 -40 50 -10H2z',fill:'#ffffff'},b);add('path',{d:'M-5 -90L-40 -10H-5z',fill:'#f4f7f6'},b);add('path',{d:'M-50 -5H60L42 12H-38z',fill:'#13303f'},b);
    return svg;
  }
  return {of,plan};
})();
if(typeof module!=='undefined')module.exports=Scene;

;
'use strict';
const Activity = (() => {
  // Label, unit, decimals, series colour.
  const fields = {
    sog:['Speed','kn',1,'#ff854c'], cog:['Course','°',0,'#83dacd'],
    hdt:['True heading','°',0,'#7ed9ca'],
    hs:['Wave height (est.)','m',2,'#83bafb'], roll:['Roll','°',1,'#c6acff'],
    stw:['Water speed','kn',1,'#8bddef'], wind:['Wind','kn',1,'#add88b'],
    tws:['True wind speed','kn',1,'#add88b'],twa:['True wind angle','°',1,'#97caed'],
    heaveM:['Heave','m',2,'#83bafb'],wavePeriod:['Wave period','s',1,'#83bafb'],
    depth:['Depth','m',1,'#88bdff'], targets:['AIS targets','',0,'#ffa568'],
    cpa:['Minimum CPA','NM',2,'#ff827e'], tcpa:['Earliest TCPA','min',1,'#e1acfb'],
    alarms:['Active alerts','',0,'#ff827e'], rfA:['AIS A','',0,'#a4de99'],
    rfB:['AIS B','',0,'#7fc5e1'], rfBad:['Rejected','',0,'#ff827e'],
    rfLost:['Missed','',0,'#ffbe74'], nm:['Log distance','NM',2,'#93ddca'],
    tripMeterNM:['Trip meter','NM',2,'#ffb86b'], link:['Link state','',0,'#c0d8ef'],
    lat:['Latitude','°',5,'#83dacd'], lon:['Longitude','°',5,'#90befa']
  };
  function label(t) {
    if(t.source.startsWith('device:'))return {kind:'Device',title:t.trip};
    if(t.source==='local')return {kind:'Black Box',title:t.trip};
    const match=t.trip.match(/^GPX \d{4}-\d\d-\d\d \d\d:\d\d UTC (.+) [a-f0-9]{16}$/);
    if(match)return {kind:'GPX',title:match[1]};
    if(/^Canary demo \d+$/.test(t.trip))return {kind:'Demo',title:'Canary demo'};
    return {kind:'Simulation',title:t.trip};
  }
  const directions='N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' ');
  function bearing(degrees){
    if(!Number.isFinite(degrees)||degrees<0||degrees>360)return null;
    const angle=degrees%360, rounded=Math.round(angle)%360;
    return {angle,text:String(rounded).padStart(3,'0')+'° '+directions[Math.round(rounded/22.5)%16]};
  }
  function fromFrame(f) {
    const minimum=k=>{
      const values=f.ais?.map(t=>t[k]).filter(Number.isFinite);
      return values?.length ? Math.min(...values) : undefined;
    };
    return {...f,ts:f.utc,hdt:bearing(f.hdt??f.headingTrue)?.angle,targets:f.ais?.length,alarms:f.alerts?.length,
      cpa:minimum('cpa'),tcpa:minimum('tcpa'),
      rfA:f.rf?.A,rfB:f.rf?.B,rfLost:f.rf?.lost,rfBad:f.rf?.bad};
  }
  const wrap=d=>((d+540)%360)-180;
  const rad=Math.PI/180;
  function distanceNM(a,b) {
    const s=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;
    return 2*6371008.8/1852*Math.asin(Math.sqrt(Math.min(1,s)));
  }
  // Whether the boat can really have gone from one position to the next. A stray position moves it miles in seconds.
  const GAP=300000,JUMP=50;
  function real(p,i) {
    const dt=p[i].ts-p[i-1].ts;if(!(dt>0)||dt>GAP)return false;
    const kn=distanceNM(p[i-1],p[i])*3600000/dt,said=Number.isFinite(p[i].sog)&&Number.isFinite(p[i-1].sog)?2*Math.max(p[i].sog,p[i-1].sog)+8:JUMP;
    return kn<=Math.min(JUMP,said);
  }
  function analyse(points) {
    const stats={},time=[],miles=[],breaks=new Set();
    let distance=0;
    points.forEach((p,i)=>{
      if(i){
        const dt=p.ts-points[i-1].ts;
        if(dt>300000)breaks.add(i);
        else if(real(points,i))distance+=distanceNM(points[i-1],p);
      }
      time.push(p.ts-points[0].ts);miles.push(distance);
      for(const key of Object.keys(fields)){
        const v=p[key];if(!Number.isFinite(v))continue;
        const s=stats[key]??={min:v,max:v,count:0};
        s.min=Math.min(v,s.min);s.max=Math.max(v,s.max);s.count++;
      }
    });
    const elapsed=time.at(-1)||0;
    return {points,stats,time,miles,elapsed,distance,breaks,gaps:breaks.size,
      average:elapsed>0&&!breaks.size?distance*3600000/elapsed:null};
  }
  function segment(profile,startIdx,endIdx) {
    const lo=Math.min(startIdx,endIdx),hi=Math.max(startIdx,endIdx);
    const points=profile.slice(lo,hi+1);
    if(!points.length)return {distance:0,elapsed:0,average:null,peak:null,gaps:0};
    let distance=0,gaps=0,peak=null;
    for(let i=0;i<points.length;i++){
      const p=points[i];
      if(Number.isFinite(p.sog))peak=peak===null?p.sog:Math.max(peak,p.sog);
      if(!i)continue;
      const prev=points[i-1],dt=p.ts-prev.ts;
      if(dt>300000)gaps++;
      else if(real(points,i))distance+=distanceNM(prev,p);
    }
    const elapsed=points.at(-1).ts-points[0].ts;
    return {distance,elapsed,average:elapsed>0&&!gaps?distance*3600000/elapsed:null,peak,gaps};
  }
  function speedBand(sog) {
    if(!Number.isFinite(sog)||sog<0)return -1;
    return Math.min(4,Math.floor(sog/2));
  }
  function overview(rows) {
    let count=0,distance=0,elapsed=0,peak=null,gaps=0,truncated=0,longest=null,longestDistance=-Infinity;
    for(const row of rows){
      const trip=row.trip,points=row.points??[];
      const kind=label(trip).kind;
      if(kind==='Demo'||kind==='Simulation'||trip.source==='local')continue;
      count++;
      const stats=segment(points,0,points.length-1);
      distance+=stats.distance;elapsed+=stats.elapsed;gaps+=stats.gaps;
      if(stats.peak!==null)peak=peak===null?stats.peak:Math.max(peak,stats.peak);
      if(trip.count>points.length)truncated++;
      if(stats.distance>longestDistance){longestDistance=stats.distance;longest=trip;}
    }
    return {count,distance,elapsed,peak,gaps,truncated,longest};
  }
  function segments(a,key) {
    const lines=[];let line;
    a.points.forEach((p,i)=>{
      if(!Number.isFinite(p[key])){line=null;return}
      if(!line||a.breaks.has(i)||((key==='cog'||key==='hdt'||key==='twa')&&Math.abs(p[key]-a.points[i-1][key])>180)){
        line=[];lines.push(line);
      }
      line.push(i);
    });
    return lines;
  }
  function nearest(values,value){
    let lo=0,hi=values.length-1;
    if(value>=values[hi])return hi;
    while(lo<hi){const mid=(lo+hi)>>1;if(values[mid]<value)lo=mid+1;else hi=mid}
    return lo&&value-values[lo-1]<values[lo]-value?lo-1:lo;
  }
  const channels=a=>Object.keys(fields).filter(k=>a.stats[k]);
  return {fields,bearing,distanceNM,real,analyse,segments,nearest,wrap,label,fromFrame,channels,segment,speedBand,overview};
})();
if(typeof module!=='undefined')module.exports=Activity;

;
'use strict';
const Atlas=(()=>{
  const activity=typeof module==='undefined'?Activity:require('./activity.js');
  const sameFixes=(a,b)=>a.length===b.length&&a.every((p,i)=>p.ts===b[i].ts&&p.lat===b[i].lat&&p.lon===b[i].lon);
  function speedRuns(points,breaks){
    const runs=[];
    for(let i=1;i<points.length;i++){
      if(breaks.has(i))continue;
      const band=activity.speedBand(points[i].sog),last=runs.at(-1);
      if(last&&last[1]===i-1&&last[2]===band)last[1]=i;
      else runs.push([i-1,i,band]);
    }
    return runs;
  }
  function routes(rows){
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,origin;
    const lines=rows.map(({points})=>{
      const paths=[];
      let lon=origin??points[0]?.lon;
      origin??=lon;
      points.forEach((p,i)=>{
        lon+=activity.wrap(p.lon-lon);
        const x=(lon+180)/360,y=(1-Math.asinh(Math.tan(p.lat*Math.PI/180))/Math.PI)/2;
        left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);
        if(!i||p.ts-points[i-1].ts>300000)paths.push([]);
        paths.at(-1).push([x,y]);
      });
      return paths;
    });
    return Number.isFinite(left)?{left,right,top,bottom,lines}:null;
  }
  return {routes,speedRuns,sameFixes};
})();
if(typeof module!=='undefined')module.exports=Atlas;

;
'use strict';
const DeckfinGPX = (() => {
  const MAX_POINTS=20000, MIN_TIME=946684800000, MAX_TIME=4102444800000;
  const cleanName=value=>String(value||'Activity').replace(/\s+/g,' ').trim().slice(0,36)||'Activity';
  function fail(message){throw new Error(message)}
  function position(point){
    const [lat,lon]=['lat','lon'].map(key=>{
      const raw=point.getAttribute(key)?.trim();
      if(!raw||!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(raw))fail('Missing or invalid GPS coordinate');
      return Number(raw);
    });
    const time=point.getElementsByTagNameNS('*','time')[0]?.textContent?.trim()||'';
    if(!/(?:Z|[+-]\d\d:\d\d)$/i.test(time))fail('GPX timestamp must include a UTC offset');
    const ts=Date.parse(time);
    if(!Number.isFinite(ts)||ts<MIN_TIME||ts>MAX_TIME||!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -85||lat>85||lon < -180||lon>180)
      fail('Point outside Deckfin time or map limits');
    return {ts,lat,lon,sog:null,cog:null};
  }
  function motion(a,b){
    const seconds=(b.ts-a.ts)/1000;
    if(seconds<=0)fail('Conflicting or out-of-order GPX timestamps');
    if(seconds>300)return;
    const rad=Math.PI/180,phi=a.lat*rad,psi=b.lat*rad,dl=(b.lon-a.lon)*rad;
    const h=Math.sin((psi-phi)/2)**2+Math.cos(phi)*Math.cos(psi)*Math.sin(dl/2)**2;
    const nm=2*6371008.8/1852*Math.asin(Math.sqrt(Math.min(1,h))),knots=nm*3600/seconds;
    if(knots>100)return;
    b.sog=Number(knots.toFixed(3));
    if(nm>1e-8){
      const y=Math.sin(dl)*Math.cos(psi),x=Math.cos(phi)*Math.sin(psi)-Math.sin(phi)*Math.cos(psi)*Math.cos(dl);
      b.cog=Number((((Math.atan2(y,x)/rad+360)%360).toFixed(2)));
    }
  }
  async function parse(text,filename='activity.gpx'){
    if(typeof text!=='string'||text.length>64*1024*1024||text.includes('\0')||/<!DOCTYPE/i.test(text))fail('Unsupported GPX file');
    if(typeof DOMParser==='undefined')fail('GPX import requires a browser DOMParser');
    const doc=new DOMParser().parseFromString(text,'application/xml');
    if(doc.querySelector('parsererror'))fail('Invalid GPX XML');
    const root=doc.documentElement;
    if(!root||root.localName!=='gpx')fail('Expected GPX');
    const tracks=[...root.getElementsByTagNameNS('*','trk')];
    const candidates=[];
    for(const track of tracks){
      const segs=[...track.getElementsByTagNameNS('*','trkseg')];
      for(const seg of segs){const pts=[...seg.getElementsByTagNameNS('*','trkpt')];if(pts.length)candidates.push({track,pts});}
    }
    if(!candidates.length)fail('No timestamped activity track');
    if(candidates.length!==1)fail('Disconnected GPX track segments are unsupported');
    const {track,pts}=candidates[0];
    if(pts.length>MAX_POINTS)fail('GPX exceeds 20,000 points');
    const points=[];
    for(const el of pts){const p=position(el),prev=points.at(-1);if(prev&&p.ts===prev.ts&&p.lat===prev.lat&&p.lon===prev.lon)continue;if(prev)motion(prev,p);points.push(p);}
    if(!points.length)fail('No timestamped activity track');
    const name=cleanName(track.getElementsByTagNameNS('*','name')[0]?.textContent||String(filename).replace(/\.gpx$/i,'').split(/[\\/]/).pop());
    const digest=await sha16(points);
    const d=new Date(points[0].ts),stamp=`${d.toISOString().slice(0,16).replace('T',' ')}`;
    return {trip:`GPX ${stamp} UTC ${name} ${digest}`,points};
  }
  async function sha16(points){
    const data=JSON.stringify(points);
    if(globalThis.crypto?.subtle){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data));return [...new Uint8Array(hash)].slice(0,8).map(x=>x.toString(16).padStart(2,'0')).join('');}
    // Deterministic FNV-1a fallback for local test/runtime contexts without Web Crypto.
    let a=0x811c9dc5,b=0x9e3779b9;for(const c of new TextEncoder().encode(data)){a=Math.imul(a^c,0x01000193)>>>0;b=Math.imul(b^c,0x85ebca6b)>>>0;}
    return a.toString(16).padStart(8,'0')+b.toString(16).padStart(8,'0');
  }
  return {parse};
})();
if(typeof module!=='undefined')module.exports=DeckfinGPX;

;
'use strict';
const Sailing=(()=>{
  const rad=Math.PI/180, earthNm=6371008.8/1852;
  const finite=(v)=>typeof v==='number'&&Number.isFinite(v);
  const wrap=v=>(v%360+360)%360;
  function daylight(ts,lat,lon){
    if(!finite(ts)||!finite(lat)||!finite(lon))return false;
    const date=new Date(ts), day=Math.floor((Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate())-Date.UTC(date.getUTCFullYear(),0,0))/86400000);
    const hour=date.getUTCHours()+date.getUTCMinutes()/60+date.getUTCSeconds()/3600;
    const gamma=2*Math.PI/365*(day-1+(hour-12)/24);
    const decl=.006918-.399912*Math.cos(gamma)+.070257*Math.sin(gamma)-.006758*Math.cos(2*gamma)+.000907*Math.sin(2*gamma)-.002697*Math.cos(3*gamma)+.00148*Math.sin(3*gamma);
    const eq=229.18*(.000075+.001868*Math.cos(gamma)-.032077*Math.sin(gamma)-.014615*Math.cos(2*gamma)-.040849*Math.sin(2*gamma));
    const minutes=hour*60+eq+4*lon, ha=(minutes/4-180)*rad, phi=lat*rad;
    const altitude=Math.asin(Math.sin(phi)*Math.sin(decl)+Math.cos(phi)*Math.cos(decl)*Math.cos(ha))/rad;
    return altitude>=-.833;
  }
  function distance(a,b){
    const p=a.lat*rad,q=b.lat*rad,dp=(b.lat-a.lat)*rad,dl=(b.lon-a.lon)*rad;
    const h=Math.sin(dp/2)**2+Math.cos(p)*Math.cos(q)*Math.sin(dl/2)**2;
    return 2*earthNm*Math.asin(Math.sqrt(Math.min(1,h)));
  }
  function summary(points){
    let dayNM=0,nightNM=0,dayMs=0,nightMs=0,track=0,gapped=false;
    const first=points?.[0],last=points?.at(-1);
    for(let i=1;i<(points?.length||0);i++){
      const a=points[i-1],b=points[i],dt=b.ts-a.ts;
      if(!(dt>0)||dt>300000){gapped=true;continue;}
      const nm=distance(a,b);track+=nm;
      let dawn=daylight(a.ts,a.lat,a.lon),dusk=daylight(b.ts,b.lat,b.lon),dayDuration=0;
      if(dawn===dusk)dayDuration=dawn?dt:0;
      else {let lo=0,hi=dt;for(let n=0;n<40;n++){const mid=(lo+hi)/2,p={ts:a.ts+mid,lat:a.lat+(b.lat-a.lat)*mid/dt,lon:a.lon+(wrap(b.lon-a.lon+180)-180)*mid/dt};if(daylight(p.ts,p.lat,p.lon)===dawn)lo=mid;else hi=mid;}dayDuration=dawn?(lo+hi)/2:dt-(lo+hi)/2;}
      dayMs+=dayDuration;nightMs+=dt-dayDuration;dayNM+=nm*dayDuration/dt;nightNM+=nm*(dt-dayDuration)/dt;
    }
    const directNM=first&&last?distance(first,last):0;
    return {dayNM,nightNM,dayMs,nightMs,directNM,efficiency:gapped||track<.01?null:directNM/track*100};
  }
  function current(p){
    if(!p||![p.sog,p.cog,p.hdt,p.stw].every(finite)||p.sog<0||p.stw<0||p.hdt<0||p.hdt>360||p.cog<0||p.cog>360)return null;
    const gx=p.sog*Math.sin(p.cog*rad),gy=p.sog*Math.cos(p.cog*rad),wx=p.stw*Math.sin(p.hdt*rad),wy=p.stw*Math.cos(p.hdt*rad);
    const x=gx-wx,y=gy-wy,drift=Math.hypot(x,y);
    return drift<1e-9?{set:null,drift:0}:{set:wrap(Math.atan2(x,y)/rad),drift};
  }
  function polar(points){
    const bins=new Map();
    for(const p of points||[]){if(!p||![p.twa,p.tws,p.stw].every(finite)||Math.abs(p.twa)>180||p.tws<0||p.stw<0)continue;const angle=Math.floor(Math.min(180,Math.abs(p.twa))/15)*15,wind=Math.floor(p.tws/5)*5,key=`${angle}:${wind}`;let b=bins.get(key);if(!b)bins.set(key,b={angle,wind,total:0,count:0});b.total+=p.stw;b.count++;}
    return [...bins.values()].map(({angle,wind,total,count})=>({angle,wind,speed:total/count,count})).sort((a,b)=>a.angle-b.angle||a.wind-b.wind);
  }
  function median(values){if(!values.length)return null;values.sort((a,b)=>a-b);const m=values.length>>1;return values.length%2?values[m]:(values[m-1]+values[m])/2;}
  function waves(points){const heights=[],periods=[];for(const p of points||[]){if(finite(p?.hs)&&p.hs>=0)heights.push(p.hs);if(finite(p?.wavePeriod)&&p.wavePeriod>0)periods.push(p.wavePeriod);}return heights.length||periods.length?{height:median(heights),period:median(periods)}:null;}
  // An IMU must already supply vertical displacement in metres. Never integrate
  // raw accelerometer readings or substitute GPS altitude for heave.
  function heave(points){
    if(points.length<120||points.some(p=>!finite(p.heaveM)))return null;
    const mean=points.reduce((s,p)=>s+p.heaveM,0)/points.length;
    const cycles=[];let start=null,high=mean,low=mean;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dt=b.ts-a.ts;
      if(!(dt>0&&dt<=500)){start=null;continue}
      if(a.heaveM<=mean&&b.heaveM>mean){
        const cross=a.ts+dt*(mean-a.heaveM)/(b.heaveM-a.heaveM);
        if(start!==null){
          const seconds=(cross-start)/1000;
          if(seconds>=2&&seconds<=30)cycles.push({height:high-low,period:seconds});
        }
        start=cross;high=low=mean;
      }
      high=Math.max(high,b.heaveM);low=Math.min(low,b.heaveM);
    }
    if(cycles.length<12)return null;
    const third=cycles.sort((a,b)=>b.height-a.height).slice(0,Math.ceil(cycles.length/3));
    return {height:third.reduce((s,w)=>s+w.height,0)/third.length,period:median(cycles.map(w=>w.period)),count:cycles.length};
  }
  return {summary,daylight,current,polar,waves,heave};
})();
if(typeof module!=='undefined')module.exports=Sailing;

;
'use strict';
const SailEvents=(()=>{
  const rad=Math.PI/180, wrap=n=>((n+540)%360)-180;
  const finite=n=>typeof n==='number'&&Number.isFinite(n);
  // How far the course really went round between two samples, the way it went. Null when they are too far apart to tell.
  function swept(p,i,j){
    let sum=0,last=null,sure=true;
    for(let k=i;k<=j;k++){if(!finite(p[k]?.cog))continue;if(last!==null){const d=wrap(p[k].cog-last);if(Math.abs(d)>110)sure=false;sum+=d}last=p[k].cog}
    return sure?sum:null;
  }
  // A slow turn can be found twice. It is one when the course kept going round the same way in between.
  function joined(p,events){
    const out=[],turn=e=>e.type!=='stop';
    for(const e of events){
      const l=out.findLast(turn);
      if(turn(e)&&l&&Math.sign(l.delta)===Math.sign(e.delta)&&p[e.index].ts-p[l.end].ts<150000){
        // Twenty seconds on one course in between make it two turns.
        let steady=false;
        for(let i=l.end,j=i;i<e.index&&!steady;i++){while(j<e.index&&p[j].ts<p[i].ts+20000)j++;if(p[j].ts<p[i].ts+20000)break;const d=swept(p,i,j);steady=d===null||Math.abs(d)<12}
        if(!steady){l.end=e.index;l.delta=Number((l.delta+e.delta).toFixed(1));if(['tack','gybe'].includes(e.type))l.type=e.type;continue}
      }
      out.push({...e});
    }
    return out;
  }
  // A turn needs a few courses within half a minute before and after it.
  function dense(p){
    const steps=[];for(let i=1;i<p.length;i++){const d=p[i].ts-p[i-1].ts;if(d>0&&d<=300000)steps.push(d)}
    steps.sort((a,b)=>a-b);return !steps.length||steps[steps.length>>1]<=15000;
  }
  function detect(input){
    if(!Array.isArray(input)||input.length>20000)return [];
    const p=input, out=[], n=p.length;
    // Stops are contiguous low-speed intervals; gaps cannot extend one.
    let start=-1,lastLow=-1;
    function finishStop(){
      if(start>=0&&p[lastLow].ts-p[start].ts>180000)out.push({index:start,end:lastLow,type:'stop',delta:0});
      start=lastLow=-1;
    }
    for(let i=0;i<n;i++){
      const q=p[i];
      if(!finite(q?.ts)){finishStop();continue}
      if(lastLow>=0&&q.ts-p[lastLow].ts>300000)finishStop();
      if(!finite(q.sog))continue;
      if(q.sog>=0&&q.sog<.5){if(start<0)start=i;lastLow=i}
      else finishStop();
    }
    finishStop();

    // Prefix sums make stable 30-second before/after circular means linear-time.
    const sin=new Float64Array(n+1),cos=new Float64Array(n+1),cnt=new Uint32Array(n+1);
    for(let i=0;i<n;i++){
      const q=p[i], ok=q&&finite(q.ts)&&finite(q.cog)&&finite(q.sog)&&q.sog>=1&&(!i||!finite(p[i-1]?.ts)||q.ts-p[i-1].ts<=300000);
      sin[i+1]=sin[i];cos[i+1]=cos[i];cnt[i+1]=cnt[i];
      if(ok){sin[i+1]+=Math.sin(q.cog*rad);cos[i+1]+=Math.cos(q.cog*rad);cnt[i+1]++;}
    }
    function mean(a,b){const k=cnt[b]-cnt[a];const y=sin[b]-sin[a],x=cos[b]-cos[a];
      if(k<2||Math.hypot(y,x)/k<.83)return null;
      return Math.atan2(y,x)/rad;}
    function twaMean(a,b){let s=0,c=0,k=0,pos=0,neg=0;for(let j=a;j<b;j++){const v=p[j]?.twa;if(finite(v)&&Math.abs(v)<=180){s+=Math.sin(v*rad);c+=Math.cos(v*rad);k++;if(v>10)pos++;if(v< -10)neg++;}}return k>=3&&Math.hypot(s,c)/k>.65?{angle:Math.atan2(s,c)/rad,pos,neg,k}:null;}
    let left=0,right=0,last=-Infinity;
    for(let i=0;i<n;i++){
      const q=p[i];if(!q||!finite(q.ts))continue;
      while(left<i&&q.ts-p[left].ts>30000)left++;
      if(right<i)right=i;while(right<n&&finite(p[right]?.ts)&&p[right].ts-q.ts<=30000)right++;
      if(!i||!finite(q.sog)||q.sog<1||!finite(p[i-1]?.ts)||q.ts-p[i-1].ts>300000)continue;
      const before=mean(left,i),after=mean(i+1,right);if(before===null||after===null)continue;
      const delta=wrap(after-before);if(Math.abs(delta)<35||q.ts-last<60000)continue;
      const ta=twaMean(left,i),tb=twaMean(i+1,right);let type=delta>0?'starboard':'port';
      if(ta&&tb&&((ta.pos>=2&&ta.pos>ta.neg&&tb.neg>=2&&tb.neg>tb.pos)||(ta.neg>=2&&ta.neg>ta.pos&&tb.pos>=2&&tb.pos>tb.neg))){
        if(Math.abs(ta.angle)>90&&Math.abs(tb.angle)>90)type='gybe';
        if(Math.abs(ta.angle)<90&&Math.abs(tb.angle)<90)type='tack';
      }
      out.push({index:i,end:i,type,delta:Number(delta.toFixed(1))});last=q.ts;
    }
    out.sort((a,b)=>a.index-b.index);return joined(p,out);
  }
  // With the direction the wind came from, a change of course has a name: bow through the wind is a tack,
  // stern through it a gybe. The course comes from positions before and after the turn, not from single readings.
  function winded(p,events,windAt){
    const first=t=>{let lo=0,hi=p.length;while(lo<hi){const m=(lo+hi)>>1;if(p[m].ts<t)lo=m+1;else hi=m}return lo};
    // Course and speed made good between two moments.
    const made=(a,b)=>{
      const i=first(a),j=first(b+1)-1;
      if(i>=j||p[j].ts-p[i].ts<25000)return null;
      const A=p[i],B=p[j],dy=(B.lat-A.lat)*60,dx=wrap(B.lon-A.lon)*60*Math.cos((A.lat+B.lat)/2*rad),h=(B.ts-A.ts)/3600000;
      return {course:Math.atan2(dx,dy)/rad,kn:Math.hypot(dx,dy)/h,i,j};
    };
    const turns=events.filter(e=>e.type!=='stop');
    return events.map(e=>{
      const wind=windAt(p[e.index].ts);
      if(!['port','starboard'].includes(e.type)||!finite(wind))return e;
      // The steady courses on either side, without reaching into the turn before or after.
      const n=turns.indexOf(e),from=p[e.index].ts,to=p[e.end].ts,last=turns[n-1]?p[turns[n-1].end].ts+15000:-Infinity,next=turns[n+1]?p[turns[n+1].index].ts-15000:Infinity;
      const a=made(Math.max(from-110000,last),from-25000)||made(Math.max(from-110000,last),from-15000),b=made(to+30000,Math.min(to+110000,next))||made(to+15000,Math.min(to+110000,next));
      if(!a||!b||a.kn<1.5||b.kn<1.5)return e; // Harbour manoeuvres and too short a course are not named.
      let sweep=wrap(b.course-a.course);
      if(Math.abs(sweep)<25)return e;
      const round=swept(p,a.i,b.j);
      if(round===null){if(Math.abs(sweep)>120)return e}
      else sweep=[sweep-360,sweep,sweep+360].reduce((x,y)=>Math.abs(y-round)<Math.abs(x-round)?y:x);
      // Angle of the course to the wind: 0 is straight into it, 180 straight before it.
      const was=wrap(a.course-wind),is=was+sweep,through=v=>Math.min(was,is)<v&&Math.max(was,is)>v;
      const bow=through(0)||through(360)||through(-360),stern=through(180)||through(-180);
      if(bow&&stern)return e;
      return {...e,type:bow?'tack':stern?'gybe':Math.abs(wrap(is))<Math.abs(was)?'up':'away',by:'wind'};
    });
  }
  // What each main direction would make of the turns, to help someone remember where the wind was.
  // A leg sailed for long straight into a direction makes that direction unlikely, unless the engine was on.
  function options(p,events){
    const way=p.filter(q=>finite(q?.cog)&&finite(q.sog)&&q.sog>=2);
    return ['N','NE','E','SE','S','SW','W','NW'].map((name,i)=>{
      const wind=i*45,said=winded(p,events,()=>wind),count=t=>said.filter(e=>e.type===t).length;
      return {name,wind,tacks:count('tack'),gybes:count('gybe'),unlikely:way.length>=20&&way.filter(q=>Math.abs(wrap(q.cog-wind))<30).length>.2*way.length};
    });
  }
  return {detect,dense,winded,options};
})();
if(typeof module!=='undefined')module.exports=SailEvents;

;
'use strict';
// What a GPS track says about the sailing: best mile, stops, steering and turns. Only from what was recorded.
const Metrics=(()=>{
  const node=typeof module!=='undefined',A=node?require('./activity.js'):Activity,S=node?require('./sailing.js'):Sailing,E=node?require('./events.js'):SailEvents;
  const GAP=300000,real=A.real,rad=Math.PI/180,num=Number.isFinite;
  const median=v=>{if(!v.length)return null;const s=[...v].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
  const off=(a,b)=>Math.abs(A.wrap(a-b));
  // Pieces of track without a pause in recording or a position that no boat could have reached.
  function pieces(p){
    const out=[];let now=null;
    for(let i=0;i<p.length;i++){
      if(!now||!real(p,i)){now={from:i,nm:[0]};out.push(now)}
      else now.nm.push(now.nm.at(-1)+A.distanceNM(p[i-1],p[i]));
    }
    return out;
  }
  // Lying still is judged by where the boat gets to, not by single speed readings: at anchor a GPS position
  // wanders a few metres and looks like speed, and a tack or a lost reading looks like none.
  const HERE=.15;
  function lying(p){
    // Speed from the position some seconds before to the one some seconds after, inside one recording.
    const drift=reach=>{
      const kn=new Float64Array(p.length);let from=0,j=0,k=0;
      for(let i=0;i<p.length;i++){
        if(i&&!(p[i].ts-p[i-1].ts<=GAP))from=j=i;
        while(j+1<i&&p[j+1].ts<=p[i].ts-reach)j++;
        if(k<i)k=i;
        while(k+1<p.length&&p[k+1].ts-p[k].ts<=GAP&&p[k].ts<p[i].ts+reach)k++;
        const a=Math.max(j,from),ms=p[k].ts-p[a].ts;kn[i]=ms>0?A.distanceNM(p[a],p[k])*3600000/ms:Infinity;
      }
      return kn;
    };
    // Turning circles in one place comes back to where it was, but moves within half a minute.
    const wide=drift(90000),close=drift(20000),runs=[];let run=null;
    for(let i=0;i<p.length;i++)if(wide[i]<.5&&close[i]<1.2){if(run)run.end=i;else runs.push(run={start:i,end:i})}else run=null;
    const time=(from,to)=>{let ms=0;for(let i=from+1;i<=to;i++){const dt=p[i].ts-p[i-1].ts;if(dt>0&&dt<=GAP)ms+=dt}return ms};
    const stray=i=>i>0&&!real(p,i)&&p[i].ts-p[i-1].ts<=GAP,near=(from,to,at)=>{for(let i=from;i<=to;i++)if(!stray(i)&&A.distanceNM(p[at],p[i])>=HERE)return false;return true};
    const out=[];
    for(const r of runs){
      // The minute and a half on either side belongs to it while the boat reports no speed.
      while(r.start>0&&p[r.start-1].sog<.5&&real(p,r.start))r.start--;
      while(r.end<p.length-1&&p[r.end+1].sog<.5&&real(p,r.end+1))r.end++;
      const l=out.at(-1),slow=time(r.start,r.end),between=l?time(l.end,r.start):0;
      if(l&&r.start<=l.end){if(r.end>l.end){const more=time(l.end,r.end);l.end=r.end;l.slow+=more;l.ms+=more}}
      else if(l&&between<=180000&&l.slow+slow>=.8*(l.ms+between+slow)&&near(l.end+1,r.end,l.start)){l.end=r.end;l.slow+=slow;l.ms+=between+slow}
      else out.push({...r,slow,ms:slow});
    }
    return out.filter(r=>r.ms>180000).map(({start,end,ms})=>({start,end,ms}));
  }
  // The shortest time over one nautical mile. One end sits on a recorded position, the other between two.
  function best(p,parts){
    let win=null;const keep=(ms,start,end)=>{if(ms>0&&end-start>=4&&(!win||ms<win.ms))win={ms,start,end}};
    for(const {from,nm} of parts){
      const t=k=>p[from+k].ts;
      for(let i=0,j=0;i<nm.length;i++){
        while(j<nm.length&&nm[j]-nm[i]<1)j++;
        if(j===nm.length)break;
        const back=(nm[j]-nm[i]-1)/(nm[j]-nm[j-1]);keep(t(j)-t(i)-back*(t(j)-t(j-1)),from+i,from+j);
      }
      for(let j=nm.length-1,i=j;j>=0;j--){
        while(i>=0&&nm[j]-nm[i]<1)i--;
        if(i<0)break;
        const over=(nm[j]-nm[i]-1)/(nm[i+1]-nm[i]);keep(t(j)-t(i)-over*(t(i+1)-t(i)),from+i,from+j);
      }
    }
    return win&&{speed:3600000/win.ms,...win};
  }
  function analyse(p,{truncated=false}={}){
    const none={best:null,dense:false,stops:null,stoppedMs:0,movingMs:0,movingSpeed:null,left:null,arrived:null,passageMs:0,miles:0,nightMs:0,wander:null,straight:null,blocks:[],turns:[],turnsKnown:false,gaps:0,peak:null,first:null,last:null,truncated};
    if(!p||p.length<2)return none;
    const parts=pieces(p),still=lying(p),dense=median(p.slice(1).map((q,i)=>q.ts-p[i].ts))<=120000;
    // Tied up before leaving or after arriving is not part of the passage, however often it was interrupted.
    let a=0,b=p.length-1;
    const stays=(from,to,at)=>{for(let i=from;i<=to;i++)if(A.distanceNM(p[at],p[i])>=HERE)return false;return true};
    while(still.length&&stays(a,still[0].start,0))a=still.shift().end;
    while(still.length&&stays(still.at(-1).end,b,p.length-1))b=still.pop().start;
    const bestMile=best(p,parts),turnsKnown=p.length<=20000&&E.dense(p);
    if(a>=b)return {...none,best:bestMile,stops:[]};
    // Under way: what was recorded between leaving and arriving, without stops and impossible positions.
    let miles=0,movingMs=0,n=0;
    for(let i=a+1;i<=b;i++){
      while(n<still.length&&still[n].end<i)n++;
      if(n<still.length&&i>still[n].start||!real(p,i))continue;
      miles+=A.distanceNM(p[i-1],p[i]);movingMs+=p[i].ts-p[i-1].ts;
    }
    const way=p.slice(a,b+1),run=A.segment(way,0,way.length-1);
    const turns=(turnsKnown?E.detect(p):[]).filter(e=>e.type!=='stop'&&e.index>=a&&e.index<=b).map((e,k,all)=>({index:e.index,type:e.type,delta:e.delta,...cost(p,e.index,all[k-1]?p[all[k-1].index].ts:-Infinity,all[k+1]?p[all[k+1].index].ts:Infinity)}));
    return {...none,best:bestMile,stops:still,dense,stoppedMs:still.reduce((s,x)=>s+x.ms,0),movingMs,movingSpeed:movingMs>0?miles*3600000/movingMs:null,
      left:p[a].ts,arrived:p[b].ts,passageMs:p[b].ts-p[a].ts,miles,nightMs:S.summary(way).nightMs,...steering(p,parts,turns),turns,turnsKnown,gaps:run.gaps,peak:run.peak,first:a,last:b};
  }
  // Speed through a change of course: before it, the lowest, and how long until 90% is back. Only when it does come
  // back before the next turn: a slower new course is another point of sail or another sea, not the price of turning.
  function cost(p,i,last,next){
    const none={before:null,lowest:null,lost:null,recovery:null,miles:null},t=p[i].ts,sample=[];
    const into=[],after=[];
    for(let k=i;k>=0&&t-p[k].ts<=75000&&p[k].ts>last+15000;k--){if(k<i&&p[k+1].ts-p[k].ts>20000)break;if(t-p[k].ts>=15000&&num(p[k].sog))into.push(p[k].sog);sample.push(k)}
    let lowest=Infinity,at=0,back=null;const before=median(into);
    if(into.length<4||before<2)return none;
    for(let k=sample.at(-1);k<p.length&&p[k].ts-t<=180000&&p[k].ts<next-15000;k++){
      if(k>sample.at(-1)&&p[k].ts-p[k-1].ts>20000)break;
      const s=p[k].ts-t;if(s<-15000||!num(p[k].sog))continue;
      after.push(k);
      if(s<=90000&&p[k].sog<lowest){lowest=p[k].sog;at=p[k].ts}
    }
    if(!after.length||p[after.at(-1)].ts-t<60000)return none;
    for(const k of after)if(p[k].ts>at&&p[k].sog>=.9*before){back=p[k].ts;break}
    const slow=after.find(k=>p[k].sog<.9*before);
    if(slow!==undefined&&back===null)return none;
    let miles=0;for(const k of after)if(k>after[0]&&slow!==undefined&&k>slow&&p[k].ts<=back)miles+=Math.max(0,before-(p[k].sog+p[k-1].sog)/2)*(p[k].ts-p[k-1].ts)/3600000;
    return {before,lowest,lost:slow===undefined?0:Math.max(0,before-lowest),miles,recovery:slow===undefined?0:(back-p[slow].ts)/1000};
  }
  function steering(p,parts,turns){
    const none={wander:null,straight:null,blocks:[]},moving=q=>num(q.cog)&&num(q.sog)&&q.sog>=1.5;
    const near=turns.map(t=>p[t.index].ts),spread=[];let straight=null;
    const mean=b=>Math.atan2(b.s,b.c)/rad;
    for(const {from,nm} of parts){
      // Five minutes at a time, without the turns themselves.
      let block=[],start=null;
      const close=()=>{
        if(block.length>=10){let s=0,c=0;for(const v of block){s+=Math.sin(v*rad);c+=Math.cos(v*rad)}const m=mean({s,c});spread.push({at:p[start.i].ts,night:!S.daylight(p[start.i].ts,p[start.i].lat,p[start.i].lon),deg:Math.sqrt(block.reduce((q,v)=>q+off(v,m)**2,0)/block.length)})}
        block=[];start=null;
      };
      let run=null;
      const end=()=>{if(run){const miles=nm[run.last-from]-nm[run.first-from];if(miles>=.5&&(!straight||miles>straight.miles))straight={miles,course:(mean(run)+360)%360,start:run.first,end:run.last}}run=null};
      for(let k=0,n=0;k<nm.length;k++){
        const i=from+k,q=p[i];
        while(n<near.length&&near[n]<q.ts-45000)n++;
        const turning=n<near.length&&Math.abs(near[n]-q.ts)<=45000;
        if(!moving(q)){close();end();continue}
        if(turning)close();
        else{if(start===null)start={i};else if(q.ts-p[start.i].ts>GAP){close();start={i}}block.push(q.cog)}
        // A straight run stays within 15° of its own average course.
        if(run&&off(q.cog,mean(run))>15&&run.out++>=2)end();
        else if(run&&off(q.cog,mean(run))<=15){run.out=0;run.last=i;run.s+=Math.sin(q.cog*rad);run.c+=Math.cos(q.cog*rad)}
        if(!run)run={first:i,last:i,s:Math.sin(q.cog*rad),c:Math.cos(q.cog*rad),out:0};
      }
      close();end();
    }
    return spread.length||straight?{wander:median(spread.map(b=>b.deg)),straight,blocks:spread}:none;
  }
  const clock=ts=>new Date(ts).toISOString().slice(11,16);
  function span(ms){const m=Math.round(ms/60000),h=Math.floor(m/60);return h?h+' h '+String(m%60).padStart(2,'0')+' min':m+' min'}
  // The passage in plain sentences. Each appears only when the track supports it.
  function story(m){
    if(m.left===null||m.miles<.05)return [];
    const days=Math.floor(m.arrived/86400000)-Math.floor(m.left/86400000),out=[],average=m.movingSpeed===null?'':m.movingSpeed.toFixed(1)+' kn';
    if(m.truncated)out.push('Only the last part of this long recording is here: '+m.miles.toFixed(1)+' NM in '+span(m.passageMs)+', until '+clock(m.arrived)+' UTC.');
    else out.push('Left at '+clock(m.left)+' UTC and arrived at '+clock(m.arrived)+(days?' UTC, '+days+(days===1?' day':' days')+' later':' UTC')+': '+m.miles.toFixed(1)+' NM in '+span(m.passageMs)+'.');
    if(m.stops?.length){const l=Math.max(...m.stops.map(s=>s.ms));out.push((m.stops.length===1?'One stop of '+span(l):m.stops.length+' stops, '+span(m.stoppedMs)+' in all, the longest '+span(l))+'.'+(average?' Under way the average was '+average+'.':''))}
    else if(m.stops&&m.dense&&average&&!m.gaps)out.push('No stops. The average was '+average+'.');
    if(m.best)out.push('The best mile took '+(m.best.ms/60000).toFixed(1)+' min, '+m.best.speed.toFixed(1)+' kn.');
    if(m.straight)out.push('It held a straight course for '+m.straight.miles.toFixed(1)+' NM, on '+String(Math.round(m.straight.course)%360).padStart(3,'0')+'°.');
    if(m.nightMs>=600000)out.push(span(m.nightMs)+' of it at night.');
    const known=m.turns.filter(t=>t.lost!==null);
    if(m.turns.length)out.push(m.turns.length+(m.turns.length===1?' change of course':' changes of course')+' of 35° or more'+(known.length>=3?', typically losing '+median(known.map(t=>t.lost)).toFixed(1)+' kn':'')+'.');
    if(m.gaps)out.push('The recording has '+m.gaps+(m.gaps===1?' pause':' pauses')+' of over 5 min. What happened then is not known.');
    return out;
  }
  // What stands out, by fixed rules on the figures. No model takes part. A reason is never guessed.
  function findings(p,m){
    const out=[];if(m.left===null||m.miles<1)return out;
    const deg=v=>'±'+Math.round(v)+'°';
    if(m.movingSpeed!==null&&m.miles>=3&&!m.truncated){
      // Three parts of equal distance, without stops, pauses and stray positions.
      const parts=[0,1,2].map(()=>({nm:0,ms:0,start:null,end:null}));let nm=0,n=0;
      for(let i=m.first+1;i<=m.last;i++){
        while(n<m.stops.length&&m.stops[n].end<i)n++;
        if(n<m.stops.length&&i>m.stops[n].start||!real(p,i))continue;
        const d=A.distanceNM(p[i-1],p[i]),x=parts[Math.min(2,Math.floor(3*nm/m.miles))];nm+=d;x.nm+=d;x.ms+=p[i].ts-p[i-1].ts;x.start??=i-1;x.end=i;
      }
      const names=['first third','middle third','last third'],kn=parts.map(x=>x.ms?x.nm*3600000/x.ms:null);
      if(kn.every(num)){
        const hi=kn.indexOf(Math.max(...kn)),lo=kn.indexOf(Math.min(...kn));
        if(kn[hi]>=1.15*kn[lo]&&kn[hi]-kn[lo]>=.5)out.push({text:'Fastest in the '+names[hi]+', '+kn[hi].toFixed(1)+' kn, and slowest in the '+names[lo].replace(' third','')+', '+kn[lo].toFixed(1)+' kn.',start:parts[lo].start,end:parts[lo].end,label:'Show the slowest part'});
      }
      const speeds=[];for(let i=m.first;i<=m.last;i++)if(num(p[i].sog)&&!m.stops.some(s=>i>=s.start&&i<=s.end))speeds.push(p[i].sog);
      speeds.sort((a,b)=>a-b);const [low,high]=[.25,.75].map(k=>speeds[Math.floor(speeds.length*k)]?.toFixed(1));
      if(speeds.length>=60&&low!==high)out.push({text:'Half of the readings under way were between '+low+' and '+high+' kn.'});
    }
    const turns=m.turns.filter(t=>t.lost!==null),full=turns.filter(t=>t.miles!==null);
    if(full.length>=2){
      const top=full.reduce((a,b)=>b.miles>a.miles?b:a),sum=full.reduce((s,t)=>s+t.miles,0);
      if(sum>=.01)out.push({text:'The '+full.length+' measured turns cost about '+sum.toFixed(2)+' NM of distance. The dearest was at '+clock(p[top.index].ts)+' UTC: '+top.lost.toFixed(1)+' kn lost, back in '+Math.round(top.recovery)+' s.',label:'Show the turn',start:Math.max(0,top.index-1),end:Math.min(p.length-1,top.index+1),at:top.index});
    }
    const side=s=>turns.filter(t=>Math.sign(t.delta)===s).map(t=>t.lost),port=side(-1),star=side(1);
    if(port.length>=3&&star.length>=3){
      const a=median(port),b=median(star);
      if(Math.abs(a-b)>=.5)out.push({text:'Turns to '+(a>b?'port':'starboard')+' cost more: '+Math.max(a,b).toFixed(1)+' kn against '+Math.min(a,b).toFixed(1)+' kn to '+(a>b?'starboard':'port')+'.'});
    }
    const by=night=>m.blocks.filter(b=>b.night===night&&b.at>=m.left&&b.at<=m.arrived).map(b=>b.deg),dark=by(true),light=by(false);
    if(dark.length>=6&&light.length>=6){
      const a=median(dark),b=median(light);
      if(Math.abs(a-b)>=2)out.push({text:'The course wandered more '+(a>b?'at night, '+deg(a)+', than by day, '+deg(b):'by day, '+deg(b)+', than at night, '+deg(a))+'.'});
    }
    const direct=A.distanceNM(p[m.first],p[m.last]);
    if(!m.gaps&&!m.truncated&&direct>=1&&m.miles>=1.15*direct)out.push({text:'You sailed '+(m.miles/direct).toFixed(2)+' times the direct distance, '+(m.miles-direct).toFixed(1)+' NM more. The track cannot tell why: wind, land, traffic or choice.'});
    return out;
  }
  // The legs of one trip side by side.
  function compare(legs){
    const out=[],top=(rows,of)=>rows.reduce((a,b)=>of(b)>of(a)?b:a),known=k=>legs.filter(l=>num(l.metrics[k])&&l.metrics.miles>=1); // A short hop is no measure of a passage.
    if(legs.length<2)return out;
    const fast=known('movingSpeed'),steady=known('wander'),mile=legs.filter(l=>l.metrics.best);
    if(fast.length>1){const l=top(fast,l=>l.metrics.movingSpeed);out.push('Fastest under way: '+l.name+', '+l.metrics.movingSpeed.toFixed(1)+' kn.')}
    if(mile.length>1){const l=top(mile,l=>l.metrics.best.speed);out.push('Best mile: '+l.name+', '+l.metrics.best.speed.toFixed(1)+' kn.')}
    if(steady.length>1){const l=top(steady,l=>-l.metrics.wander);out.push('Steadiest course: '+l.name+', ±'+l.metrics.wander.toFixed(1)+'°.')}
    const l=top(legs,l=>l.metrics.miles);out.push('Longest by GPS: '+l.name+', '+l.metrics.miles.toFixed(1)+' NM.');
    return out;
  }
  return {analyse,story,findings,compare,span,median};
})();
if(typeof module!=='undefined')module.exports=Metrics;

;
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

;
'use strict';
const VoyageCard=(()=>{
 const W=1200,H=900,rad=Math.PI/180;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const fmt=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'—';
 function duration(ms){if(!Number.isFinite(ms)||ms<0)return '—';const m=Math.round(ms/60000);return `${Math.floor(m/60)}h ${String(m%60).padStart(2,'0')}m`;}
 function download(profile,summary={}){
  if(!globalThis.document)throw new Error('VoyageCard requires a browser');
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const c=canvas.getContext('2d');if(!c)throw new Error('Canvas is unavailable');
  c.fillStyle='#071521';c.fillRect(0,0,W,H);
  c.fillStyle='#0b2030';c.fillRect(42,42,1116,816);
  c.strokeStyle='#17384a';c.lineWidth=2;c.strokeRect(42,42,1116,816);
  c.fillStyle='#43d8c5';c.font='700 25px system-ui, sans-serif';c.fillText('DECKFIN / PASSAGE',82,105);
  c.fillStyle='#8199a7';c.font='500 14px system-ui, sans-serif';c.fillText('TRACK REPLAY',82,132);
  // Project longitudes continuously so a dateline crossing stays a short leg.
  const pts=Array.isArray(profile?.points)?profile.points:[];let prevLon;
  const valid=[];for(let i=0;i<pts.length;i++){
   const p=pts[i];if(!Number.isFinite(p?.lat)||!Number.isFinite(p?.lon)){valid.push(null);continue;}
   let lon=p.lon;if(prevLon!==undefined){while(lon-prevLon>180)lon-=360;while(lon-prevLon< -180)lon+=360;}
   prevLon=lon;valid.push({i,lat:clamp(p.lat,-85,85),lon});
  }
  const coords=valid.filter(Boolean),left=92,top=175,right=1108,bottom=650;
  if(coords.length){
   const xs=coords.map(p=>p.lon*rad),ys=coords.map(p=>Math.log(Math.tan(Math.PI/4+p.lat*rad/2)));
   const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),pad=.09;
   const spanX=Math.max(maxX-minX,1e-7),spanY=Math.max(maxY-minY,1e-7),scale=Math.min((right-left)*(1-2*pad)/spanX,(bottom-top)*(1-2*pad)/spanY);
   const ox=(left+right)/2-(minX+maxX)/2*scale,oy=(top+bottom)/2+(minY+maxY)/2*scale;
   const xy=p=>[ox+p.lon*rad*scale,oy-Math.log(Math.tan(Math.PI/4+p.lat*rad/2))*scale];
   c.strokeStyle='#43d8c5';c.lineWidth=5;c.lineCap='round';c.lineJoin='round';c.shadowColor='#43d8c577';c.shadowBlur=12;
   c.beginPath();let open=false;for(const p of valid){if(!p){open=false;continue;}if(profile.breaks?.has?.(p.i)){open=false;}const [x,y]=xy(p);if(!open){c.moveTo(x,y);open=true;}else c.lineTo(x,y);}
   c.stroke();c.shadowBlur=0;
   const first=coords[0],last=coords.at(-1);for(const [p,color] of [[first,'#ff9b54'],[last,'#ff9b54']]){const [x,y]=xy(p);c.beginPath();c.arc(x,y,p===first?9:7,0,Math.PI*2);c.fillStyle=color;c.fill();c.strokeStyle='#071521';c.lineWidth=3;c.stroke();}
  }
  c.strokeStyle='#17384a';c.lineWidth=1;c.beginPath();c.moveTo(82,690);c.lineTo(1118,690);c.stroke();
  const stats=[['DISTANCE',`${fmt(profile?.distance)} NM`],['DURATION',duration(profile?.elapsed)],['PEAK SPEED',`${fmt(profile?.stats?.sog?.max)} kn`],['NIGHT DISTANCE',`${fmt(summary?.nightNM)} NM`]];
  const cellW=259;stats.forEach(([label,value],i)=>{const x=82+i*cellW;c.fillStyle='#8199a7';c.font='600 13px system-ui, sans-serif';c.fillText(label,x,738);c.fillStyle='#f0f6f7';c.font='600 27px system-ui, sans-serif';c.fillText(value,x,785);});
  c.fillStyle='#526c7c';c.font='500 12px system-ui, sans-serif';c.fillText('PRIVATE SAILING CARD',82,835);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
   if(!blob){reject(new Error('Could not render PNG'));return;}
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='deckfin-passage.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);resolve(blob);
  },'image/png'));
 }
 return {download};
})();
if(typeof module!=='undefined')module.exports=VoyageCard;

;
'use strict';
const DeckLog=(()=>{
  const moods=['All smiles','In sync','All hands','Quiet watch','In awe','Worn out'];
  // One goal at a time: the RYA level a person works toward. Figures as published on rya.org.uk, read on 2026-12-25.
  // A course gives the experience asked before the practical course. An exam gives the minimum sea time of the last 10 years.
  // held: what the Coastal exam asks of someone with the Coastal Skipper practical course certificate.
  const labels={miles:'Miles',tidal:'Tidal NM · under 24 m',days:'Sea days',skipperDays:'Skipper days',night:'Night hours',passages:'Passages >60 NM',overnights:'Of these, overnight',skipper:'Of these, skipper'};
  const levels=[
    {id:'day-skipper',name:'Day Skipper',exam:false,source:'https://www.rya.org.uk/course-finder/day-skipper-practical-sailing/',need:{days:5,miles:100,night:4}},
    {id:'coastal-skipper',name:'Coastal Skipper',exam:false,source:'https://www.rya.org.uk/course-finder/coastal-skipper-practical-sailing-course/',need:{days:15,skipperDays:2,miles:300,night:8}},
    {id:'yachtmaster-coastal',name:'Yachtmaster Coastal',exam:true,source:'https://www.rya.org.uk/training/certificates-of-competence/yachtmaster-coastal-exam/',need:{miles:800,tidal:400,days:30,skipperDays:2,night:12},held:{miles:400,tidal:200,days:12}},
    {id:'yachtmaster-offshore',name:'Yachtmaster Offshore',exam:true,source:'https://www.rya.org.uk/training/certificates-of-competence/yachtmaster-offshore-exam/',need:{miles:2500,tidal:1250,days:50,skipperDays:5,passages:5,overnights:2,skipper:2}}];
  // No goal chosen, or one this page does not know: Yachtmaster Offshore, as it always was.
  const level=goal=>levels.find(l=>l.id===goal?.level)||levels[3];
  const targets=goal=>{const l=level(goal),need={...l.need,...(goal?.course?l.held:null)};return Object.keys(l.need).map(k=>[labels[k],k,need[k]])};
  const goalName=goal=>level(goal).name,goals=targets(null);
  function clean(r){
    const text=k=>String(r[k]??'').trim().slice(0, k==='notes'?1500:100);
    const date=text('date');
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('Check the log date.');
    for(const k of ['days','miles','planned']){
      if(!Number.isFinite(r[k])||r[k]<0||r[k]>(k==='days'?366:50000))throw Error('Invalid log value for '+k);
    }
    if(!Number.isInteger(r.days))throw Error('Enter whole sea days.');
    const crew=r.crew??[],boatLength=r.boatLength??0;
    if(!Array.isArray(crew)||crew.length>30||!Number.isFinite(boatLength)||boatLength<0||boatLength>200)throw Error('Check boat length and crew size.');
    const members=crew.map(m=>{
      if(!m||typeof m.name!=='string'||!m.name.trim()||m.name.length>100||!['Skipper','First mate','Watch leader','Crew','Guest'].includes(m.role))throw Error('Check crew names and roles.');
      const member={name:m.name.trim(),role:m.role};
      if(m.crewRef){
        if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(m.crewRef))throw Error('Invalid crew reference.');
        member.crewRef=m.crewRef;
      }
      return member;
    });
    const sailingTrip=r.sailingTrip??null;
    if(sailingTrip&&(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(sailingTrip.id)||typeof sailingTrip.name!=='string'||!sailingTrip.name.trim()||sailingTrip.name.length>100))throw Error('Check the sailing trip.');
    const crewMood=r.crewMood??'',crewMoment=r.crewMoment??'';
    if((crewMood!==''&&!moods.includes(crewMood))||typeof crewMoment!=='string'||crewMoment.length>280)throw Error('Check the crew moment.');
    return {date,crewMood,crewMoment:crewMoment.trim(),sailingTrip:sailingTrip?{id:sailingTrip.id,name:sailingTrip.name.trim()}:null,boatModel:text('boatModel'),boatLength,registration:text('registration'),crew:members,boat:text('boat'),from:text('from'),to:text('to'),notes:text('notes'),role:['Crew','Watch leader','Skipper'].includes(r.role)?r.role:'Crew',
      days:r.days,miles:r.miles,planned:r.planned,tidal:r.tidal===true,small:boatLength>0?boatLength<24:r.small===true,overnight:r.overnight===true,confirmed:r.confirmed===true};
  }
  // all: a course asks for experience, whenever it was. An exam asks for the last 10 years.
  function* recent(rows,now,all=false){
    const lower=new Date(now);lower.setUTCHours(0,0,0,0);lower.setUTCFullYear(lower.getUTCFullYear()-10);
    for(const row of rows){
      const r=clean(row),ts=Date.parse(r.date);
      // Night hours are not part of a log entry: the Passport adds them from the track or from what was typed.
      if(r.confirmed&&(all||ts>=lower.getTime())&&ts<=now)yield {...r,night:Number.isFinite(row.night)&&row.night>0?row.night:0};
    }
  }
  function tidalReview(rows,now=Date.now()){
    const out={declared:0,eligible:0,pending:0,large:0};
    for(const r of recent(rows,now)){
      if(!r.tidal)continue;
      out.declared+=r.miles;
      out[r.small?'eligible':r.boatLength>=24?'large':'pending']+=r.miles;
    }
    return out;
  }
  function explain(rows){
    const t=tidalReview(rows),nm=n=>Number(n.toFixed(2))+' NM';
    return [nm(t.declared)+' marked tidal',nm(t.eligible)+' under 24 m',
      t.pending?nm(t.pending)+' need a length or confirmation under 24 m':'',
      t.large?nm(t.large)+' on boats 24 m or longer':''].filter(Boolean).join(' · ');
  }
  function lengthControl(f,length=+f.boatLength.value){
    f.small.disabled=length>0;
    if(length>0)f.small.checked=length<24;
    if(f.boatLength)f.boatLength.oninput=()=>{
      f.small.checked=false;
      lengthControl(f);
    };
  }
  function progress(rows,now=Date.now(),goal=null){
    const out={miles:0,tidal:0,days:0,skipperDays:0,night:0,passages:0,overnights:0,skipper:0};
    const exam=level(goal).exam; // A course does not ask how long the boat was.
    for(const r of recent(rows,now,!exam)){
      out.miles+=r.miles;out.days+=r.days;out.night+=r.night;
      if(r.tidal&&r.small)out.tidal+=r.miles;
      if(r.role==='Skipper'&&(r.small||!exam))out.skipperDays+=r.days;
      if(r.planned>60){
        out.passages++;if(r.overnight)out.overnights++;if(r.role==='Skipper')out.skipper++;
      }
    }
    return out;
  }
  const iso=ts=>new Date(ts).toISOString().slice(0,10);
  function weatherURL(points){
    const p=points[Math.floor(points.length/2)];
    return 'https://archive-api.open-meteo.com/v1/archive?'+new URLSearchParams({
      latitude:p.lat.toFixed(1),longitude:p.lon.toFixed(1),start_date:iso(points[0].ts),end_date:iso(points.at(-1).ts),
      hourly:'temperature_2m,wind_speed_10m,wind_direction_10m',timezone:'GMT',wind_speed_unit:'kn',timeformat:'unixtime'
    });
  }
  function weather(data,points){
    const p=points[Math.floor(points.length/2)],u=data?.hourly_units,h=data?.hourly;
    if(!u||!Array.isArray(h?.time)||!['kn','knots','kt'].includes(u.wind_speed_10m)||u.wind_direction_10m!=='°'||u.temperature_2m!=='°C'||data.utc_offset_seconds!==0)throw Error('Use the linked hourly Open-Meteo JSON in knots and UTC.');
    if(!Number.isFinite(data.latitude)||!Number.isFinite(data.longitude)||Math.abs(data.latitude-p.lat)>.6||Math.abs(data.longitude-p.lon)>.6)throw Error('Weather location does not match this leg.');
    const result=new Map(),num=v=>Number.isFinite(v)?v:null;
    h.time.forEach((v,i)=>{
      const ts=v*1000;
      if(!Number.isFinite(v)||ts<points[0].ts-3599999||ts>points.at(-1).ts)return;
      result.set(ts,{speed:num(h.wind_speed_10m?.[i]),direction:num(h.wind_direction_10m?.[i]),temp:num(h.temperature_2m?.[i])});
    });
    if(!result.size)throw Error('No matching hours in this file.');
    return result;
  }
  function weatherAt(data,ts){return data?.get(Math.floor(ts/3600000)*3600000)??null}
  return {moods,goals,levels,level,targets,goalName,recent,progress,tidalReview,explain,lengthControl,clean,weather,weatherURL,weatherAt};
})();
if(typeof module!=='undefined')module.exports=DeckLog;

;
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
    // This box is for a file opened without an account, so it has no goal of its own: Yachtmaster Offshore.
    const totals=DeckLog.progress([...book.values()]);
    if($('logTides'))$('logTides').textContent=DeckLog.explain([...book.values()]);
    $('progressLog').replaceChildren(...DeckLog.goals.map(([label,key,max])=>{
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

;
'use strict';
const Adventures=(()=>{
  const formatDate=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const shortDate=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
  function focusRoute(index){highlight=index;drawAtlas()}
  function hover(node,index){
    node.onmouseenter=node.onfocus=()=>focusRoute(index);
    node.onmouseleave=node.onblur=()=>focusRoute(-1);
  }
  async function replay(trip,edit=false){
    if(stays(trip))return;
    focusRoute(-1);showOverview(false);
    if(!same(current,trip))await select(trip);
    if(!same(current,trip))return;
    if(edit){
      document.querySelector('[data-panel="seaLog"]').click();Passage.edit();
      $('momentEditor').scrollIntoView({block:'center'});
      $('logForm').elements.crewMoment.focus({preventScroll:true});
    }else $('tripTitle').scrollIntoView({block:'start'});
  }
  function legButton(leg){
    const {trip,stats,index,points}=leg;
    const link=button('',()=>replay(trip)),dot=el('i','');
    link.className='legLink';
    dot.style.background=routeColor(index);
    link.append(dot,el('strong',label(trip).title),el('b',stats.distance.toFixed(2)+' NM'),
      el('small',formatDate.format(points[0].ts)+' · '+duration(stats.elapsed)));
    hover(link,index);return link;
  }
  function roster(people){
    const names=el('ul','','crewNames');
    for(const {name} of people){
      const parts=name.trim().split(/\s+/);
      const initials=[parts[0],parts.length>1?parts.at(-1):''].map(s=>Array.from(s)[0]||'').join('').toUpperCase();
      const item=el('li',''),face=el('span',initials,'crewFace');
      face.setAttribute('aria-hidden','true');
      item.append(face,el('span',name));names.append(item);
    }
    return names;
  }
  function moments(legs){
    const stories=legs.filter(l=>l.log?.crewMoment||l.log?.crewMood);
    const panel=el('section','','moments'),nav=el('div','','sidehead'),body=el('div','','momentBody');
    body.setAttribute('aria-live','polite');
    nav.append(el('span','Crew moments','kicker'));
    let index=0;
    const count=el('small','');
    function show(){
      const leg=stories[index],log=leg?.log;
      count.textContent=(index+1)+' / '+stories.length;
      body.replaceChildren();
      if(leg){
        const tag=el('div','','momentLine'),dot=el('i','');
        dot.style.background=routeColor(leg.index);
        tag.append(dot,el('small',shortDate.format(leg.points[0].ts)));
        if(log.crewMood)tag.append(el('strong',log.crewMood));
        body.append(tag);
        if(log.crewMoment)body.append(el('p',log.crewMoment));
        hover(body,leg.index);
      }else body.append(el('p','What will you remember about sailing together?'));
    }
    if(stories.length>1){
      const controls=el('div','','momentControls');
      for(const step of [-1,1]){
        const move=button(step<0?'‹':'›',()=>{
          index=(index+step+stories.length)%stories.length;show();
          focusRoute(stories[index].index);
        });
        move.setAttribute('aria-label',step<0?'Previous crew moment':'Next crew moment');
        controls.append(move);if(step<0)controls.append(count);
      }
      controls.onmouseleave=controls.onfocusout=()=>focusRoute(-1);
      nav.append(controls);
    }
    show();panel.append(nav,body);
    if(!viewing){
      const edit=button(stories.length?'Edit this moment':'+ Add a crew moment',()=>replay((stories[index]||legs[0]).trip,true));
      edit.className='momentEdit';panel.append(edit);
    }
    return panel;
  }
  // What the owner can do with a sailed trip, offered on its page.
  const acts=new Map();
  function adventure(legs,allowFocus){
    const card=el('article','','adventure'),log=legs[0].log,group=log.sailingTrip;
    const start=legs[0].points[0].ts,end=Math.max(...legs.map(l=>l.points.at(-1).ts));
    const total=legs.reduce((s,l)=>s+l.stats.distance,0);
    const head=el('div','','sidehead'),flags=el('span','','pennants');
    flags.setAttribute('aria-hidden','true');
    for(let i=0;i<3;i++)flags.append(el('i',''));
    head.append(el('span',group.name,'kicker'),flags);
    const range=date(start)===date(end)?formatDate.format(start):formatDate.formatRange(start,end);
    card.append(head,el('h2',log.boat?'Trip on '+log.boat:group.name),
      el('p',[range,log.boatModel,log.boatLength?log.boatLength+' m':''].filter(Boolean).join(' · '),'adventureMeta'));
    if(log.crew.length)card.append(roster(log.crew));
    if(!viewing||legs.some(l=>l.log?.crewMoment||l.log?.crewMood))card.append(moments(legs));
    const band=el('div','','legBand');
    band.setAttribute('aria-hidden','true');
    for(const l of legs){
      const piece=el('span','');
      piece.style.flexGrow=String(total?l.stats.distance:1);
      piece.style.background=routeColor(l.index);band.append(piece);
    }
    const details=el('details','','legs');
    const summary=el('summary','');
    summary.append(el('span',legs.length+' '+(legs.length===1?'leg':'legs')+' · Replay'),el('b',total.toFixed(2)+' NM'));
    details.append(summary,...legs.map(legButton));
    details.ontoggle=()=>{if(!details.open)focusRoute(-1)};
    card.append(band,details);
    if(!archive&&!viewing&&Planner.available()){
      const again=button('Plan another',()=>Planner.open(null,log));
      const edit=button('Edit trip',()=>Planner.open(null,null,{id:group.id,name:group.name}));
      acts.set(group.id,{gpx:()=>importInto({id:group.id,name:group.name,row:log}),edit:()=>edit.onclick(),copy:()=>Planner.open(null,log)});
      const actions=el('div','','actions');
      const share=button('Invite crew',()=>Together.manage(group.id));
      share.className='shareAdventure';
      const add=button('+ GPX leg',()=>importInto({id:group.id,name:group.name,row:log}));add.className='addLeg';edit.className='editAdventure';again.className='copyPlan';actions.append(share,add,edit,again);card.append(actions);
    }
    if(allowFocus){
      const zoom=button('Show on map',()=>{$('tripFilter').value=group.id;return loadOverview()});
      zoom.className='focusAdventure';card.append(zoom);
    }
    return card;
  }
  function render(target,rows,selected){
    const groups=new Map(),other=[];
    rows.forEach(({trip,points},index)=>{
      const log=Passage.logOf(trip),id=log?.sailingTrip?.id;
      const leg={trip,points,index,log,stats:Activity.segment(points,0,points.length-1)};
      if(!id){other.push(leg);return}
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id).push(leg);
    });
    for(const legs of groups.values()){
      legs.sort((a,b)=>a.points[0].ts-b.points[0].ts);
      target.append(adventure(legs,!selected&&(groups.size>1||other.length>0)));
    }
    if(other.length){
      const loose=el('details','','looseLegs');
      loose.open=!groups.size;
      loose.append(el('summary','Single sails · '+other.length),...other.map(legButton));
      target.append(loose);
    }
  }
  return {render,acts};
})();

;
'use strict';
const Planner=(()=>{
  let plans=[],enabled=false,editing=null,sailed=null,people=new Map(),saving=false;
  const fields=['name','start','end','from','to','boat','boatModel','registration','boatLength'];
  const form=()=>$('planForm');
  const field=k=>form().elements.namedItem(k);
  const selected=()=>[...$('planTracks').querySelectorAll('input:checked')].map(n=>n.value);
  const crew=()=>[...$('planCrew').children].map(line=>({
    name:line.querySelector('input').value.trim(),role:line.dataset.originalRole||line.querySelector('select').value,
    ...(line.dataset.ref?{crewRef:line.dataset.ref}:{})
  }));
  // Upcoming: the next trips first, at the top of Adventures, with how soon and how ready.
  function acts(id){
    if(!id)return plans.length>0;
    const plan=plans.find(p=>p.id===id);if(!plan)return null;const r=plan.row;
    return {gpx:()=>importInto({id,name:r.name,row:r,plan:{id,version:plan.version,finish:true}}),edit:()=>open(plan),copy:()=>open(null,r)};
  }
  const DAY=86400000,fmt=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const localToday=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())};
  function when(r,today=localToday()){
    const a=r.start?Date.parse(r.start+'T00:00Z'):null,b=r.end?Date.parse(r.end+'T00:00Z'):a;
    if(a===null&&b!==null)return today<=b?{text:'Until '+fmt.format(b),state:'later'}:{text:'Ended · add its track',state:'past'};
    if(a===null)return {text:'Dates open',state:'open'};
    const d=Math.round((a-today)/DAY);
    if(d>1)return {text:'In '+d+' days',state:d<=14?'soon':'later'};
    if(d===1)return {text:'Tomorrow',state:'soon'};
    if(today<=b)return {text:'Under way',state:'now'};
    return {text:'Ended · add its track',state:'past'};
  }
  // "191 days to go" on the picture of a trip.
  function badge(node,w){
    const n=/^In (\d+) days$/.exec(w.text);node.dataset.state=w.state;
    node.replaceChildren(...(n?[el('b',n[1]),' days to go']:[w.text]));return node;
  }
  function readyLine(items,box){
    const done=items.filter(x=>x.done).length,bar=el('span','','readyBar'),fill=el('i','');
    fill.style.width=Math.round(done/items.length*100)+'%';bar.append(fill);
    box.replaceChildren(bar,el('span',done+' of '+items.length+' ready'));return box;
  }
  const ready=new Map();
  async function readiness(plan,box,art){
    const key=plan.id+':'+plan.version;
    if(!ready.has(key))ready.set(key,api('adventure?'+new URLSearchParams({id:plan.id})).catch(()=>{ready.delete(key);return null}));
    const r=await ready.get(key),items=r?.prepare||[];
    if(!box.isConnected)return;
    if(!r){box.replaceChildren();return}
    Shell.cover(art,r);box.replaceChildren();
    if(!items.length){box.append(el('span','Nothing to prepare yet'));return}
    readyLine(items,box);
  }
  let drawn='';
  function render(force=false){
    // Shown over all voyages; choosing one adventure in the filter puts the focus on it.
    $('planSection').hidden=!enabled||!plans.length||!!$('tripFilter')?.value;
    const sig=JSON.stringify(plans)+localToday();
    if(sig===drawn&&!force)return;
    drawn=sig;
    $('planList').replaceChildren();
    for(const plan of plans){
      const r=plan.row,card=el('article','','planCard'),w=when(r);
      card.dataset.state=w.state;
      const dates=!r.start&&r.end?'Until '+fmt.format(Date.parse(r.end)):r.start&&r.end?(r.start===r.end?fmt.format(Date.parse(r.start)):fmt.formatRange(Date.parse(r.start),Date.parse(r.end))):r.start?fmt.format(Date.parse(r.start)):'';
      const names=r.crew.map(m=>m.name),meta=[r.boat,names.length>3?names.slice(0,2).join(', ')+' and '+(names.length-2)+' more':names.join(', ')].filter(Boolean).join(' · ');
      const top=button('',()=>Shell.trip(plan.id));top.className='planArt';top.tabIndex=-1;top.setAttribute('aria-hidden','true');top.append(Scene.of(r.name),badge(el('span','','planWhen'),w));
      const route=[r.from,r.to].filter(Boolean).join(' to ');
      const status=el('div','','planReady');status.append(el('span','…'));
      const main=el('div','','actions planMain');
      const prep=button('Prepare',()=>Shell.trip(plan.id,'prepare'));prep.className='preparePlan primary';
      const ask=button('Invite crew',()=>Together.manage(plan.id));ask.className='invitePlan';
      main.append(prep,ask);
      const more=el('details','','planMore'),list=el('div','','actions');more.append(el('summary','More'),list);
      const edit=button('Edit trip',()=>open(plan)),copy=button('Plan another',()=>open(null,r));
      edit.className='editPlan';copy.className='copyPlan';
      const add=button('+ GPX leg',()=>importInto({id:plan.id,name:r.name,row:r,plan:{id:plan.id,version:plan.version,finish:true}}));add.className='addLeg';
      list.append(add,edit,copy);
      if(w.state==='past'||w.state==='now')main.append(add);
      const name=button(r.name,()=>Shell.trip(plan.id));name.className='planOpen';const title=el('h3','');title.append(name);
      const lines=el('div','','planLines'),body=el('div','','planBody');
      for(const t of [[dates,route].filter(Boolean).join(' · '),meta])if(t)lines.append(el('p',t));
      body.append(title,lines,status,main,more);card.append(top,body);
      $('planList').append(card);
      readiness(plan,status,top);
    }
  }
  function accept(snapshot){
    if(!$('planDialog'))return;
    enabled=!archive&&!viewing&&Array.isArray(snapshot);
    // Soonest first; trips whose dates have passed wait at the end until their voyage is added.
    const rank=p=>{const s=when(p.row).state;return (s==='past'?'2':s==='open'?'1':'0')+(p.row.start||'')};
    plans=enabled?snapshot.slice().sort((a,b)=>rank(a).localeCompare(rank(b))):[];
    $('newAdventure').hidden=!enabled;
    render();
  }
  function invites(data=people){
    people=data;
    if(!$('planDialog')||!enabled)return;
    const select=$('planInvited'),used=new Set(crew().map(m=>m.crewRef));
    select.replaceChildren(new Option('Add someone already invited…',''));
    for(const p of people.values()){
      if(used.has(p.crewRef)||!['pending','accepted'].includes(p.status))continue;
      const title=p.name||p.account?.email||'Unnamed · expires '+new Date(p.expires*1000).toLocaleString();
      select.add(new Option(title+' · '+p.status,p.crewRef));
    }
    select.hidden=user?.role!=='admin'||select.options.length<2;
    $('planAdd').disabled=select.disabled=$('planCrew').children.length>=30;
    for(const line of $('planCrew').children){
      const btn=line.querySelector('.crewInvite'),state=people.get(line.dataset.ref)?.status;
      if(!btn)continue;
      btn.textContent=state?state[0].toUpperCase()+state.slice(1):line.dataset.ref?'Linked':'Invite';
      btn.disabled=!!line.dataset.ref&&!['expired','revoked'].includes(state);
    }
  }
  function addPerson(m={}){
    const target=$('planCrew');
    if(target.children.length>=30)return;
    const line=el('div','','crewRow'),name=el('input',''),role=el('select','');
    name.required=true;name.maxLength=100;name.value=m.name||'';name.placeholder='Name';name.setAttribute('aria-label','Crew name');
    role.setAttribute('aria-label','Crew role');role.add(new Option('Crew','Crew'));role.add(new Option('Skipper / Instructor','Skipper'));
    role.value=m.role==='Skipper'?'Skipper':'Crew';
    if(m.role&&!['Crew','Skipper'].includes(m.role))line.dataset.originalRole=m.role;
    role.onchange=()=>{delete line.dataset.originalRole};
    line.append(name,role);
    if(m.crewRef)line.dataset.ref=m.crewRef;
    if(user.role==='admin'){
      const invite=button('Invite',()=>{
        if(!name.value.trim()){name.focus();return}
        inviteCrew(name.value,ref=>{line.dataset.ref=ref;invites()},true);
      });
      invite.type='button';invite.className='crewInvite';line.append(invite);
    }
    const remove=button('Remove',()=>{line.remove();invites()});remove.type='button';
    line.append(remove);target.append(line);invites();
    return name;
  }
  function fillBoat(r){
    for(const k of ['boat','boatModel','boatLength','registration'])field(k).value=r[k]||'';
    $('planCrew').replaceChildren();
    for(const m of r.crew||[])addPerson(m);
    invites();
  }
  // A sailed trip takes its dates and ports from its legs, so the form leaves them out.
  function mode(){
    for(const k of ['start','end','from','to'])field(k).closest('label').hidden=!!sailed;
    const box=$('planAttach'),hint=box.querySelector('.hint');
    box.querySelector('summary').firstChild.textContent=sailed?.fresh?'Single sails of this trip ':sailed?'Legs of this trip ':'Add recorded legs ';
    if(hint)hint.textContent=sailed?.fresh?'Tick the single sails that belong to this trip. Each keeps its own track, notes and miles.':sailed?'Untick a leg to take it out of the trip: it keeps its own track and log. A single sail can join.':'Only GPS tracks that are not in a trip yet are listed. A GPX file can be added after saving the plan.';
    box.open=!!sailed;
  }
  function update(){
    const n=selected().length;
    $('planCount').textContent=n?' · '+n+' selected':'';
    if(sailed){
      $('savePlan').textContent='Save trip'+(n?' · '+n+(n===1?' leg':' legs'):'');
      $('planPrivacy').textContent='The name, boat and crew are the same for every leg of this trip. Each leg keeps its own dates, miles and notes.';
      field('boat').required=true;return;
    }
    $('savePlan').textContent=n?'Create trip · '+n+(n===1?' leg':' legs'):editing?'Save changes':'Save plan';
    $('planPrivacy').textContent=n?'This becomes a recorded trip visible to account viewers. Existing notes and mileage stay intact. New entries use estimated GPS distance and remain unconfirmed until reviewed.':'Private until you attach recordings. Only the name is required.';
    field('boat').required=n>0;
  }
  const legsOf=id=>trips.filter(t=>Passage.groupOf(t)?.id===id).sort((a,b)=>a.latest-b.latest);
  // A plan, a copy of one, or a sailed trip: the same form, so a trip is edited the same way before and after.
  function open(plan=null,copy=null,group=null){
    if(!enabled||saving)return;
    const mine=group?legsOf(group.id):[];
    if(group&&!mine.length&&!group.fresh)return;
    editing=plan;sailed=group;form().reset();$('planError').textContent='';
    $('planTitle').textContent=group&&!mine.length?'New trip from single sails':plan||group?'Edit trip':'New trip';
    // The name as the logbook has it now: the button that opened this may be older than the last save.
    if(group)sailed=group={id:group.id,name:mine.length&&Passage.groupOf(mine[0])?.name||group.name,fresh:!mine.length};
    const loose=trips.filter(t=>['GPX','Device'].includes(label(t).kind)&&!Passage.groupOf(t));
    // A new trip from single sails takes the boat and crew of the first sail that is ticked, never of one that is not.
    const first=mine[0]||(loose.length===1&&Passage.logOf(loose[0])?loose[0]:null),row=group?{...(first&&Passage.logOf(first)),name:group.name}:plan?.row||{};
    for(const k of fields)field(k).value=row[k]||'';
    fillBoat(copy||row);
    const reuse=$('planTemplate'),templates=new Map();
    for(const r of [...plans.map(p=>p.row),...trips.map(Passage.logOf).filter(Boolean)]){
      if(r.boat||r.crew.length)templates.set(JSON.stringify(Passage.boatFields(r)),r);
    }
    const options=[...templates.values()];
    reuse.replaceChildren(new Option('Reuse boat & crew…',''),...options.map((r,i)=>new Option([r.boat,r.name||r.sailingTrip?.name||r.date].filter(Boolean).join(' · '),String(i))));
    reuse.hidden=!options.length;
    reuse.onchange=()=>{
      if(reuse.value==='')return;
      const src=options[+reuse.value];reuse.selectedIndex=0;
      if((field('boat').value||crew().length)&&!confirm('Replace the boat and crew in this draft?'))return;
      fillBoat(src);
    };
    const tracks=$('planTracks');tracks.replaceChildren();
    for(const t of [...mine,...loose]){
      const line=el('label',''),check=el('input','');
      check.type='checkbox';check.value=Passage.tripKey(t);check.checked=mine.includes(t)||!!group?.fresh&&loose.length===1;check.onchange=()=>{if(sailed?.fresh&&check.checked&&!field('boat').value.trim()&&!crew().length){const log=Passage.logOf(t);if(log)fillBoat(log)}update()};
      line.append(check,el('span',date(t.latest)+' · '+label(t).title));tracks.append(line);
    }
    mode();update();
    $('planDialog').showModal();field('name').focus();
  }
  // Every leg of a sailed trip gets its name, boat and crew. A leg that leaves keeps its own log.
  async function saveSailed(r,keys){
    const group={id:sailed.id,name:r.name},mine=legsOf(group.id);
    if(!keys.length)throw Error(sailed.fresh?'Tick at least one single sail.':'Keep at least one recorded leg in the trip.');
    if(!r.boat)throw Error('Enter the boat name.');
    const legs=keys.map(key=>trips.find(t=>Passage.tripKey(t)===key));
    if(!mine.length!==!!sailed.fresh||legs.some(t=>!t||Passage.groupOf(t)&&Passage.groupOf(t).id!==group.id))throw Error('The legs of this trip changed. Close this form and open it again.');
    const left=mine.filter(t=>!legs.includes(t)),joining=legs.filter(t=>!Passage.groupOf(t)&&Passage.logOf(t)).length;
    const count=(n,one,many)=>n+' '+(n===1?one:many);
    if((left.length||joining)&&!confirm([joining?count(joining,'single sail gets','single sails get')+' the boat and crew of this trip. Notes and miles stay as they are.':'',left.length?count(left.length,'leg leaves','legs leave')+' the trip and '+(left.length===1?'keeps its':'keep their')+' own log.':''].filter(Boolean).join(' ')+' Save?'))return;
    // The form has no box for under 24 m: each leg keeps its own while the boat is the same one. A new boat says it by its length.
    const known=t=>!(r.boatLength>0)&&Passage.logOf(t)?.boat===r.boat;
    if(!(r.boatLength>0)&&legs.some(t=>Passage.logOf(t)?.small&&Passage.logOf(t).boat!==r.boat))throw Error('Enter the length of this boat. These legs count as under 24 m, and that is read from the length of a new boat.');
    if([...legs,...left].some(t=>same(t,current))&&$('logForm').dataset.dirty)throw Error('Save the details of the leg you have open first.');
    saving=true;form().inert=true;$('savePlan').disabled=true;
    const rows=[];
    for(const t of legs){
      let log=Passage.logOf(t);const fresh=!log;
      if(!log){
        const samples=await fetchTrack(t);
        if(!samples.length||samples.length<t.count)throw Error('The track of '+label(t).title+' is incomplete. Open that leg and save its details first.');
        log=DeckLog.clean({date:date(samples[0].ts),days:0,miles:Number(analyse(samples).distance.toFixed(2)),planned:0});
      }
      const next={...Passage.applyBoat(log,r),sailingTrip:group};if(known(t))next.small=log.small;
      if(fresh||JSON.stringify(next)!==JSON.stringify(log))rows.push([Passage.tripKey(t),next]);
    }
    for(const t of left)rows.push([Passage.tripKey(t),{...Passage.logOf(t),sailingTrip:null}]);
    if(rows.length){
      await Passage.store(rows);
      if([...legs,...left].some(t=>same(t,current)))Passage.loadLog();
      else if(current&&current.source!=='local')Passage.showProgress();
    }
    $('planDialog').close();saving=false;form().inert=false;$('savePlan').disabled=false; // Saved. Drawing the page again must not hold the next press of Edit.
    await Shell.trip(group.id);
    msg('Trip saved.');
  }
  async function submit(e){
    e.preventDefault();if(!enabled||saving)return;
    const r=Object.fromEntries(fields.map(k=>[k,field(k).value.trim()]));
    r.boatLength=Number(r.boatLength);r.crew=crew();
    const keys=selected(),id=editing?.id||crypto.randomUUID(),version=editing?.version||0;
    $('planError').textContent='';
    try{
      if(!r.name||r.crew.some(m=>!m.name))throw Error('Enter a trip name and a name for each crew member.');
      if(sailed){await saveSailed(r,keys);return}
      if(r.start&&r.end&&r.start>r.end)throw Error('End date must be on or after departure.');
      if(keys.length&&!r.boat)throw Error('Enter the boat name before adding legs.');
      const legs=keys.map(key=>trips.find(t=>Passage.tripKey(t)===key));
      if(legs.some(t=>!t||Passage.groupOf(t)))throw Error('The tracks changed. Close this form and open it again.');
      if(legs.some(t=>Passage.logOf(t))&&!confirm('Apply this boat and crew to the selected log entries? Their notes and mileage will be preserved.'))return;
      if(legs.some(t=>same(t,current))&&$('logForm').dataset.dirty)throw Error('Save the details of the leg you have open first.');
      saving=true;form().inert=true;$('savePlan').disabled=true;
      const rows=[];
      for(const t of legs){
        let log=Passage.logOf(t);
        if(!log){
          const samples=await fetchTrack(t);
          if(!samples.length||samples.length<t.count)throw Error('Review the incomplete recording and save its log entry first.');
          log=DeckLog.clean({date:date(samples[0].ts),days:0,miles:Number(analyse(samples).distance.toFixed(2)),planned:0});
        }
        rows.push([Passage.tripKey(t),{...Passage.applyBoat(log,r),sailingTrip:{id,name:r.name}}]);
      }
      if(rows.length){
        rows.sort((a,b)=>a[1].date.localeCompare(b[1].date));
        rows[0][1].from ||= r.from;rows.at(-1)[1].to ||= r.to;
        await Passage.store(rows,editing?{id,version,finish:true}:undefined);
        if(legs.some(t=>same(t,current)))Passage.loadLog();
        else if(current&&current.source!=='local')Passage.showProgress();
      }else await Passage.store([],{id,version,row:r});
      $('planDialog').close();
      await Shell.trip(id);
      msg(rows.length?'Trip saved with '+rows.length+' recorded '+(rows.length===1?'leg.':'legs.'):editing?'Trip saved.':'Trip saved. Only you see it until you invite someone.');
    }catch(err){$('planError').textContent=err.message}
    finally{saving=false;form().inert=false;$('savePlan').disabled=false}
  }
  function mount(){
    $('newAdventure').onclick=()=>open();$('cancelPlan').onclick=()=>$('planDialog').close();
    $('planDialog').oncancel=e=>{if(saving)e.preventDefault()};
    $('planAdd').onclick=()=>addPerson()?.focus();
    $('planInvited').onchange=()=>{
      const p=people.get($('planInvited').value);
      if(p)addPerson({name:p.name,crewRef:p.crewRef})?.focus();
    };
    form().onsubmit=submit;
  }
  return {mount,open,acts,badge,ready:readyLine,list:()=>enabled?plans:[],invites,accept,available:()=>enabled,render:()=>{if($('planDialog')&&enabled)render()},forget:()=>{ready.clear();if($('planDialog')&&enabled)render(true)},when};
})();
if(typeof module!=='undefined')module.exports=Planner;

;
'use strict';
// Reads capture time and position from a JPEG. The file never leaves the browser.
const PhotoMeta=(()=>{
  const TYPES={1:1,2:1,3:2,4:4,5:8,7:1,9:4,10:8};
  const ZONES=[...Array.from({length:27},(_,i)=>(i-12)*60),-570,-210,210,270,330,345,390,525,570,630,765];
  function parse(buffer){
    const view=new DataView(buffer),out={local:null,offset:null,utc:null,lat:null,lon:null};
    if(view.byteLength<4||view.getUint16(0)!==0xFFD8)return out;
    try{
      for(let at=2;at+4<=view.byteLength;){
        if(view.getUint8(at)!==0xFF)break;
        const marker=view.getUint8(at+1);
        if(marker===0xFF){at++;continue}
        if(marker===0xDA||marker===0xD9)break;
        const size=view.getUint16(at+2);
        if(marker===0xE1&&size>=16&&view.getUint32(at+4)===0x45786966&&view.getUint16(at+8)===0){
          tiff(new DataView(buffer,at+10,Math.min(size-8,view.byteLength-at-10)),out);break;
        }
        at+=2+size;
      }
    }catch(e){if(!(e instanceof RangeError))throw e} // A damaged header just means no metadata.
    return out;
  }
  function tiff(v,out){
    const order=v.getUint16(0);
    if(order!==0x4949&&order!==0x4D4D)return;
    const little=order===0x4949,u16=o=>v.getUint16(o,little),u32=o=>v.getUint32(o,little);
    if(u16(2)!==42)return;
    function ifd(offset){
      const tags=new Map(),count=u16(offset);
      for(let i=0;i<Math.min(count,512);i++){
        const at=offset+2+i*12,type=u16(at+2),n=u32(at+4),bytes=(TYPES[type]||0)*n;
        if(!bytes||bytes>4096)continue;
        const pos=bytes>4?u32(at+8):at+8;
        if(pos+bytes>v.byteLength)continue;
        if(type===2){
          let text='';for(let j=0;j<n;j++){const c=v.getUint8(pos+j);if(!c)break;text+=String.fromCharCode(c)}
          tags.set(u16(at),text.trim());
        }else if(type===5)tags.set(u16(at),Array.from({length:n},(_,j)=>u32(pos+j*8)/u32(pos+j*8+4)));
        else if(type===3)tags.set(u16(at),u16(pos));
        else if(type===4)tags.set(u16(at),u32(pos));
      }
      return tags;
    }
    const main=ifd(u32(4)),detail=main.has(0x8769)?ifd(main.get(0x8769)):new Map(),gps=main.has(0x8825)?ifd(main.get(0x8825)):new Map();
    const taken=/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(detail.get(0x9003)||detail.get(0x9004)||'');
    if(taken){
      const [y,mo,d,h,mi,s]=taken.slice(1).map(Number),ts=Date.UTC(y,mo-1,d,h,mi,s);
      if(y>=2000&&y<2100&&new Date(ts).getUTCMonth()===mo-1)out.local=ts;
    }
    const zone=/^([+-])(\d\d):(\d\d)$/.exec(detail.get(0x9011)||detail.get(0x9012)||detail.get(0x9010)||'');
    if(zone&&+zone[2]<=14&&+zone[3]<60)out.offset=(zone[1]==='-'?-1:1)*(+zone[2]*60+ +zone[3]);
    const stamp=/^(\d{4}):(\d\d):(\d\d)$/.exec(gps.get(0x1D)||''),clock=gps.get(7);
    if(out.local!==null&&out.offset!==null)out.utc=out.local-out.offset*60000;
    else if(stamp&&Array.isArray(clock)&&clock.length===3&&clock.every(Number.isFinite)){
      // GPS time is UTC but can be an old fix. Use it for the camera's zone, not as the moment itself.
      const ts=Date.UTC(+stamp[1],stamp[2]-1,+stamp[3])+Math.round((clock[0]*3600+clock[1]*60+clock[2])*1000);
      if(+stamp[1]>=2000&&out.local===null)out.utc=ts;
      else if(+stamp[1]>=2000){
        const gap=(out.local-ts)/60000,zone=ZONES.find(z=>Math.abs(gap-z)<=3);
        if(zone!==undefined){out.offset=zone;out.utc=out.local-zone*60000}
      }
    }
    const degrees=(value,ref,negative,limit)=>{
      if(!Array.isArray(value)||value.length!==3||!value.every(Number.isFinite))return null;
      const n=(value[0]+value[1]/60+value[2]/3600)*(ref===negative?-1:1);
      return Math.abs(n)<=limit?n:null;
    };
    const lat=degrees(gps.get(2),gps.get(1),'S',85),lon=degrees(gps.get(4),gps.get(3),'W',180);
    if(lat!==null&&lon!==null&&(lat||lon)){out.lat=lat;out.lon=lon}
  }
  // Photos without a zone: the offset that puts most of them on the water, else this device's own.
  function guessOffset(times,legs,fallback){
    const options=[];
    for(let m=-720;m<=840;m+=60)options.push(m);
    if(!options.includes(fallback))options.push(fallback);
    const score=m=>times.filter(t=>legs.some(l=>t-m*60000>=l.start&&t-m*60000<=l.end)).length;
    let best=fallback,top=score(fallback);
    for(const m of options.sort((a,b)=>Math.abs(a-fallback)-Math.abs(b-fallback))){const n=score(m);if(n>top){top=n;best=m}}
    return best;
  }
  const zoneName=m=>'UTC'+(m<0?'−':'+')+String(Math.floor(Math.abs(m)/60)).padStart(2,'0')+':'+String(Math.abs(m)%60).padStart(2,'0');
  return {parse,guessOffset,zoneName};
})();
if(typeof module!=='undefined')module.exports=PhotoMeta;

;
'use strict';
// Photos, reactions and comments of the open adventure, in one chronological timeline.
const Gallery=(()=>{
  // What the service stores, and how it is drawn and said.
  const FACES={'❤️':['heart','Love'],'😂':['laugh','Laugh'],'🐋':['whale','Whale'],'⛵':['boat','Sailing'],'👏':['bravo','Bravo']},faces=Object.keys(FACES);
  const day=new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  let room=null,open=null,pending=[],sending=false,spots=[];
  const src=(p,size='full')=>'api/photo?'+new URLSearchParams({id:p.id,size});
  const canWrite=()=>room.access!=='guest';
  const legOf=id=>room.legs.find(l=>l.leg===id);
  // A photo whose day someone chose has no hour. It is kept at noon and shown without a time.
  const dayOnly=p=>p.taken!==null&&p.place==='none'&&p.taken%86400000===43200000;
  const photoTime=p=>dayOnly(p)?date(p.taken)+' · day chosen by hand':p.taken!==null?date(p.taken)+' · '+utc(p.taken).slice(0,5)+' UTC':p.trackTs!==null?'Date unknown, placed on the track by GPS':'Date unknown';
  const find=id=>room?.photos.find(p=>p.id===id)||room?.memories.find(m=>m.id===id);

  // Timeline --------------------------------------------------------------------
  // Cards show what people already said. Opening one offers the full set.
  function social(item,full=false){
    const bar=el('div','','social');
    for(const face of faces){
      const n=item.reactions[face]||0;
      if(!canWrite()){if(n){const s=Icon.on(el('span','','face'),FACES[face][0],String(n));s.setAttribute('aria-label',FACES[face][1]+', '+n);s.setAttribute('role','img');bar.append(s)}continue}
      if(!full&&!n)continue;
      const b=button('',()=>Together.act('reaction',{target:item.id,emoji:item.reacted===face?null:face}));
      b.className='face';Icon.on(b,FACES[face][0],n?String(n):'');b.title=FACES[face][1];b.setAttribute('aria-pressed',item.reacted===face);
      b.setAttribute('aria-label','React with '+FACES[face][1]+(n?', '+n+' so far':''));bar.append(b);
    }
    const talk=button('React or comment',()=>view(item.id));if(item.comments.length)Icon.on(talk,'chat',String(item.comments.length));
    talk.className='face talk';talk.setAttribute('aria-label',item.comments.length?item.comments.length+' comments':canWrite()?'React or write a comment':'No comments');
    if(item.comments.length||canWrite())bar.append(talk);
    return bar;
  }
  function photoCard(p){
    const item=el('article','','photoCard'),show=button('',()=>view(p.id)),img=el('img','');
    show.className='photoOpen';show.setAttribute('aria-label','Open photo by '+p.author+(p.caption?': '+p.caption:''));
    img.src=src(p,'thumb');img.alt=p.caption||'Photo by '+p.author;img.loading='lazy';img.width=p.width;img.height=p.height;
    show.append(img);
    if(p.private)show.append(el('span','Only you','badge'));
    const text=el('div','','photoText');
    text.append(el('strong',Together.nameOf(p)),el('small',[dayOnly(p)?'':p.taken!==null?utc(p.taken).slice(0,5)+' UTC':p.trackTs!==null?'Placed by GPS':'',legOf(p.leg)?label(legOf(p.leg)).title:Itinerary.legOf(p)?Itinerary.name(Itinerary.legOf(p)):''].filter(Boolean).join(' · ')));
    if(p.caption)text.append(el('p',p.caption));
    text.append(social(p));item.append(show,text);return item;
  }
  function timeline(data,memoryCard){
    room=data;
    const rows=[...room.photos.map(p=>({at:p.taken??p.trackTs,node:()=>photoCard(p)})),
      ...room.memories.map(m=>({at:legOf(m.leg)?.start??m.created*1000,node:()=>{const card=memoryCard(m);card.append(social(m));return card}}))]
      .sort((a,b)=>(a.at??Infinity)-(b.at??Infinity));
    const groups=new Map();
    for(const r of rows){const k=r.at===null?'Date unknown':day.format(r.at);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
    if(open){if(find(open))drawView();else $('photoView').close()}
    return [...groups].map(([name,items])=>{
      const part=el('section','','day'),grid=el('div','','dayGrid');
      grid.append(...items.map(r=>r.node()));part.append(el('h3',name),grid);return part;
    });
  }
  let framing=null;
  function paint(x,y){$('roomCover').style.objectPosition=x+'% '+y+'%'}
  function finishFrame(){
    framing=null;
    $('roomCover').parentElement.classList.remove('framing');
    if($('coverTools'))$('coverTools').hidden=true;
    paint(...(room?.coverPosition||[50,50]));
  }
  function frameControls(){
    const img=$('roomCover'),tools=$('coverTools'),edit=$('positionCover');
    if(!tools)return;
    const x=$('coverX'),y=$('coverY');
    const move=(a,b)=>{x.value=Math.round(a);y.value=Math.round(b);paint(x.value,y.value)};
    x.oninput=y.oninput=()=>paint(x.value,y.value);
    edit.onclick=()=>{
      if(!room?.cover||room.access!=='owner')return;
      framing=room.cover;img.parentElement.classList.add('framing');
      tools.hidden=false;$('positionMsg').textContent='';
      move(...(room.coverPosition||[50,50]));
      y.focus({preventScroll:true});
    };
    $('cancelPosition').onclick=()=>{finishFrame();edit.focus()};
    $('centerPosition').onclick=()=>move(50,50);
    tools.onkeydown=e=>{if(e.key==='Escape'&&!tools.disabled)finishFrame()};
    $('savePosition').onclick=async()=>{
      if(!framing||tools.disabled)return;
      tools.disabled=true;
      try{
        await Together.act('cover-position',{photo:framing,x:+x.value,y:+y.value});
        finishFrame();edit.focus({preventScroll:true});
      }catch(err){$('positionMsg').textContent=err.message}
      finally{tools.disabled=false}
    };
    let drag;
    img.onpointerdown=e=>{
      if(!framing||tools.disabled||!img.naturalWidth||!e.isPrimary||e.button!==0)return;
      const scale=Math.max(img.clientWidth/img.naturalWidth,img.clientHeight/img.naturalHeight);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:+x.value,b:+y.value,
        dx:scale*img.naturalWidth-img.clientWidth,dy:scale*img.naturalHeight-img.clientHeight};
      img.setPointerCapture(e.pointerId);
    };
    img.onpointermove=e=>{
      if(!framing||tools.disabled||drag?.id!==e.pointerId)return;
      move(drag.a-(drag.dx>1?100*(e.clientX-drag.x)/drag.dx:0),
           drag.b-(drag.dy>1?100*(e.clientY-drag.y)/drag.dy:0));
    };
    img.onlostpointercapture=()=>{drag=null};
  }
  function cover(){
    const p=room?.cover&&find(room.cover);
    $('roomCover').hidden=!p;
    const allowed=p&&room.access==='owner';
    if($('positionCover'))$('positionCover').hidden=!allowed;
    if(!allowed||framing!==p.id)finishFrame();
    if(p&&$('roomCover').dataset.id!==p.id){$('roomCover').src=src(p);$('roomCover').alt=p.caption||'Cover photo';$('roomCover').dataset.id=p.id}
  }

  // Map -------------------------------------------------------------------------
  function markers(g,place,w,h){
    spots=[];
    if(!room||$('room').hidden)return;
    for(const p of room.photos){
      if(p.lat===null)continue;
      const [x,y]=place(p.lat,p.lon);
      if(x<0||y<0||x>w||y>h)continue;
      spots.push({x,y,id:p.id});
    }
    spots=pins(g,spots,w,h);
  }
  // Small photos standing on their point. Close ones share a pin with a count.
  const SIZE=42,thumbs=new Map();
  function thumb(id){
    let img=thumbs.get(id);
    if(!img){
      img=new Image();img.onload=()=>{if(views.hidden)drawMap();else drawAtlas()};
      img.src=src({id},'thumb');thumbs.set(id,img);
    }
    return img.complete&&img.naturalWidth?img:null;
  }
  function group(list){
    const groups=[];
    for(const s of list){
      const near=groups.find(g=>Math.hypot(g.x-s.x,g.y-s.y)<SIZE);
      if(near)near.ids.push(s.id);else groups.push({x:s.x,y:s.y,ids:[s.id]});
    }
    return groups;
  }
  function pins(g,list,w,h){
    return group(list).map(({x,y,ids})=>{
      const up=y>SIZE+16,half=SIZE/2,cx=Math.max(half+3,Math.min(w-half-3,x)),cy=y+(up?-1:1)*(half+11),img=thumb(ids[0]);
      if(!img){dot(g,x,y);return {x,y,id:ids[0]}}
      const edge=cy+(up?half:-half);
      g.fillStyle='#fff';g.strokeStyle='#081921';g.lineWidth=1;
      g.beginPath();g.moveTo(x,y);g.lineTo(cx-7,edge);g.lineTo(cx+7,edge);g.closePath();g.fill();g.stroke();
      g.fillRect(cx-half-2,cy-half-2,SIZE+4,SIZE+4);g.strokeRect(cx-half-2,cy-half-2,SIZE+4,SIZE+4);
      const side=Math.min(img.naturalWidth,img.naturalHeight);
      g.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,cx-half,cy-half,SIZE,SIZE);
      if(ids.length>1){
        g.beginPath();g.arc(cx+half,cy-half,10,0,Math.PI*2);g.fillStyle='#ff854c';g.fill();
        g.fillStyle='#14282c';g.font='700 11px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(String(ids.length),cx+half,cy-half);
      }
      return {x:cx,y:cy,id:ids[0]};
    });
  }
  function hit(e,canvas=$('atlas'),spots_=spots){
    const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    let best=null,limit=28;
    for(const s of spots_){const d=Math.hypot(s.x-x,s.y-y);if(d<limit){limit=d;best=s.id}}
    return best;
  }

  // Replay ----------------------------------------------------------------------
  let replaySpots=[];
  function onLeg(){
    const leg=room&&current&&room.legs.find(l=>l.source===current.source&&l.trip===current.trip);
    if(!leg||!points.length)return [];
    return room.photos.filter(p=>p.leg===leg.leg&&p.trackTs!==null&&p.lat!==null&&p.trackTs>=points[0].ts&&p.trackTs<=points.at(-1).ts)
      .map(p=>({p,index:nearest(profile.time,p.trackTs-points[0].ts)})).sort((a,b)=>a.index-b.index);
  }
  function dot(g,x,y){
    g.beginPath();g.arc(x,y,8,0,Math.PI*2);g.fillStyle='#fff';g.fill();g.lineWidth=2;g.strokeStyle='#081921';g.stroke();
    g.beginPath();g.arc(x,y,3.5,0,Math.PI*2);g.fillStyle='#ff854c';g.fill();
  }
  // A photo with its own position keeps it, with a line to where the boat was.
  function replayMarkers(g,track,place,w,h){
    replaySpots=[];
    for(const {p,index} of onLeg()){
      const [tx,ty]=track(index),[x,y]=p.place==='set'?place(p.lat,p.lon,index):[tx,ty];
      if(Math.hypot(x-tx,y-ty)>10){g.beginPath();g.moveTo(tx,ty);g.lineTo(x,y);g.setLineDash([3,4]);g.lineWidth=2;g.strokeStyle='#081921';g.stroke();g.setLineDash([])}
      if(x<0||y<0||x>w||y>h)continue;
      replaySpots.push({x,y,id:p.id});
    }
    replaySpots=pins(g,replaySpots,w,h);
  }
  function chartMarkers(g,x,y){for(const {index} of onLeg())dot(g,x(index),y)}
  function strip(){
    const list=onLeg();
    $('legPhotos').hidden=!list.length;
    $('legPhotos').replaceChildren(...list.map(({p,index})=>{
      const b=button('',()=>{seek(index);view(p.id)}),img=el('img','');
      img.src=src(p,'thumb');img.alt='';img.loading='lazy';
      b.setAttribute('aria-label','Open photo by '+Together.nameOf(p)+(p.caption?': '+p.caption:''));
      b.append(img,el('small',utc(p.trackTs).slice(0,5)));return b;
    }));
  }
  async function showOnTrack(){
    const p=find(open),leg=legOf(p.leg),t=trips.find(x=>x.source===leg.source&&x.trip===leg.trip);
    if(!t)return;
    $('photoView').close();showOverview(false);
    if(!same(current,t))await select(t);
    if(!same(current,t))return;
    if(p.trackTs<points[0].ts){msg('This moment is before the last 20,000 points shown here.');return}
    seek(nearest(profile.time,p.trackTs-points[0].ts));$('map').scrollIntoView({block:'center'});
  }

  // Viewer ----------------------------------------------------------------------
  const isPhoto=item=>'width' in item;
  function view(id){
    open=id;$('commentForm').reset();$('viewMsg').textContent='';
    const item=find(id);
    if(isPhoto(item)&&item.mine)fillEdit(item);
    $('photoEdit').open=false;
    drawView();
    if(!$('photoView').open)$('photoView').showModal();
  }
  function step(by){
    const list=room.photos,i=list.findIndex(p=>p.id===open);
    if(i>=0&&list.length>1)view(list[(i+by+list.length)%list.length].id);
  }
  function drawView(){
    const item=find(open),photo=isPhoto(item),img=$('viewImage');
    $('viewStage').hidden=!photo;
    if(photo&&img.dataset.id!==item.id){img.src=src(item);img.dataset.id=item.id}
    if(photo)img.alt=item.caption||'Photo by '+item.author;
    $('viewPrev').hidden=$('viewNext').hidden=!photo||room.photos.length<2;
    $('viewTitle').textContent=Together.nameOf(item);
    const leg=legOf(item.leg),where=photo?(item.lat===null?'No location':item.lat.toFixed(4)+'°, '+item.lon.toFixed(4)+'°'+(item.place==='track'?' · from the track':'')):'';
    $('viewMeta').textContent=[photo?photoTime(item):date(item.created*1000),leg?label(leg).title:photo&&Itinerary.legOf(item)?Itinerary.name(Itinerary.legOf(item))+' (same day)':'',where,item.private?'Only you can see this':''].filter(Boolean).join(' · ');
    $('viewText').textContent=photo?item.caption:item.body;
    $('viewSocial').replaceChildren(social(item,true));
    $('viewSocial').querySelector('.talk')?.remove();
    $('commentList').replaceChildren(...item.comments.map(c=>{
      const row=el('div','','comment'),text=el('div','');
      text.append(el('strong',Together.nameOf(c)),el('p',c.body));row.append(text);
      if(room.access==='owner'||c.mine&&canWrite())row.append(button('Remove',()=>Together.act('comment-delete',{comment:c.id})));
      return row;
    }));
    $('commentForm').hidden=!canWrite();
    $('photoEdit').hidden=!photo||!item.mine||!canWrite();
    $('showOnTrack').hidden=!photo||item.trackTs===null;
    $('useCover').hidden=!photo||room.access!=='owner'||item.private;
    $('useCover').textContent=room.cover===item.id?'Remove cover':'Use as cover';
    $('removePhoto').hidden=!photo||!(room.access==='owner'||item.mine);
  }
  function fillEdit(p){
    const f=$('photoForm').elements;
    $('photoForm').dataset.version=p.version;
    f.caption.value=p.caption;f.taken.value=p.taken===null?'':new Date(p.taken).toISOString().slice(0,19);
    f.place.value=p.place;f.lat.value=p.lat??'';f.lon.value=p.lon??'';f.private.checked=p.private;placeFields();
  }
  function placeFields(){
    const f=$('photoForm').elements,off=f.place.value!=='set';
    $('spotFields').hidden=f.lat.disabled=f.lon.disabled=off; // A hidden field must not block saving.
  }
  const guarded=(form,fn)=>async e=>{
    e.preventDefault();$('viewMsg').textContent='';form.inert=true;
    try{await fn(form.elements)}catch(err){$('viewMsg').textContent=err.message}finally{form.inert=false}
  };
  async function saveDetails(f){
    const taken=f.taken.value?Date.parse(f.taken.value+'Z'):null,set=f.place.value==='set';
    if(Number.isNaN(taken))throw Error('Check the date and time.');
    if(set&&(f.lat.value===''||f.lon.value===''))throw Error('Enter latitude and longitude.');
    await Together.act('photo-save',{photo:{id:open,version:+$('photoForm').dataset.version,taken,place:f.place.value,lat:set?+f.lat.value:null,lon:set?+f.lon.value:null,caption:f.caption.value,private:f.private.checked}});
    fillEdit(find(open));$('viewMsg').textContent='Photo updated.';
  }

  // Upload ----------------------------------------------------------------------
  const hex=buffer=>[...new Uint8Array(buffer)].map(b=>b.toString(16).padStart(2,'0')).join('');
  async function shrink(bitmap,longest,limit){
    let scale=Math.min(1,longest/Math.max(bitmap.width,bitmap.height));
    for(;;){
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const pen=canvas.getContext('2d');pen.fillStyle='#fff';pen.fillRect(0,0,canvas.width,canvas.height);
      pen.drawImage(bitmap,0,0,canvas.width,canvas.height);
      for(const quality of [.86,.76,.64]){
        const blob=await new Promise(done=>canvas.toBlob(done,'image/jpeg',quality));
        if(!blob)throw Error('could not be converted');
        if(blob.size<=limit)return blob;
      }
      scale*=.75;
    }
  }
  function frame(data,thumb,full){
    const size=n=>{const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,n);return b};
    const head=new TextEncoder().encode(JSON.stringify(data));
    return new Blob([size(head.length),head,size(thumb.size),thumb,full]);
  }
  function tripDays(){
    const short=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}),days=new Map(),add=(d,name)=>{if(!days.has(d))days.set(d,new Set());if(name)days.get(d).add(name)};
    const each=(a,b,name)=>{for(let t=Date.parse(a),n=0;t<=Date.parse(b)&&n<62;t+=86400000,n++)add(date(t),name)};
    for(const l of room.legs)each(date(l.start),date(l.end??l.start),label(l).title);
    for(const l of room.manual)each(l.date,l.end||l.date,Itinerary.name(l));
    return [...days].sort((a,b)=>a[0].localeCompare(b[0])).map(([d,names])=>[d,short.format(Date.parse(d))+(names.size?' · '+[...names].join(', '):'')]);
  }
  async function choose(files){
    pending=[];
    $('photoStatus').textContent='Reading photo details…';$('sendPhotos').disabled=true;
    $('photoPick').reset();$('photoDialog').showModal();
    for(const file of files){
      // Capture data sits at the start of the file.
      let meta=PhotoMeta.parse(new ArrayBuffer(0));
      try{meta=PhotoMeta.parse(await file.slice(0,262144).arrayBuffer())}catch{}
      pending.push({file,meta});
    }
    const floating=pending.filter(p=>p.meta.utc===null&&p.meta.local!==null),undated=pending.filter(p=>p.meta.utc===null&&p.meta.local===null);
    const f=$('photoPick').elements;
    $('zoneLabel').hidden=!floating.length;
    if(floating.length){
      const own=-new Date(floating[0].meta.local).getTimezoneOffset();
      const best=PhotoMeta.guessOffset(floating.map(p=>p.meta.local),room.legs,own),list=new Set([own,best]);
      for(let m=-720;m<=840;m+=60)list.add(m);
      f.zone.replaceChildren(...[...list].sort((a,b)=>a-b).map(m=>new Option(PhotoMeta.zoneName(m),m)));f.zone.value=best;
    }
    // Asked once, here, instead of photo by photo afterwards.
    $('whenLabel').hidden=!undated.length;
    if(undated.length){
      f.when.replaceChildren(new Option('I do not know',''),...tripDays().map(([d,text])=>new Option(text,d)));
      $('whenNote').textContent=(undated.length===1?'For the photo':'For the '+undated.length+' photos')+' without a date. They get this day, without an hour or a place.';
    }
    $('gpsLabel').hidden=!pending.some(p=>p.meta.lat!==null);
    $('photoStatus').textContent=[pending.length+(pending.length===1?' photo selected.':' photos selected.'),
      floating.length?floating.length+' without a time zone: check the camera clock below.':'',
      undated.length?undated.length+' without a date.':''].filter(Boolean).join(' ');
    $('sendPhotos').disabled=false;
  }
  // Shared with private logbook pages.
  async function prepare(file){
    if(file.size>60*1024*1024)throw Error('is larger than 60 MB');
    const digest=hex(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()));
    let bitmap;
    try{bitmap=await createImageBitmap(file)}catch{throw Error('cannot be read by this browser. Export it as JPEG')}
    const full=await shrink(bitmap,2560,1600000),thumb=await shrink(bitmap,560,180000);
    bitmap.close();return {digest,full,thumb};
  }
  async function post(name,data,{thumb,full}){
    const r=await fetch('api/'+name,{method:'POST',headers:{'Content-Type':'application/x-deckfin-photo','X-Deckfin':'1'},body:frame({account:user.email,...data},thumb,full)});
    if(r.ok)return true;
    const {error}=await r.json().catch(()=>({}));
    if(error==='Already added')return false;
    throw Error(error||'could not be uploaded');
  }
  async function send(e){
    e.preventDefault();
    if(sending||!pending.length)return;
    sending=true;
    const f=$('photoPick').elements,zone=+f.zone.value||0,gps=f.gps.checked,onlyMe=f.private.checked,chosen=f.when.value,where=Together.target(),total=pending.length,failed=[];
    $('photoPick').inert=true;
    let added=0,known=0;
    for(const item of pending){
      const {file,meta}=item;
      $('photoStatus').textContent='Adding photo '+(added+known+failed.length+1)+' of '+total+'…';
      try{
        const image=await prepare(file);
        const at=meta.utc??(meta.local===null?null:meta.local-zone*60000),byHand=at===null&&!!chosen,taken=byHand?Date.parse(chosen)+43200000:at>=946684800000&&at<=4102444800000?at:null,set=gps&&meta.lat!==null;
        if(!await post('photo-upload',{...where,digest:image.digest,photo:{taken,place:set?'set':byHand?'none':'track',lat:set?meta.lat:null,lon:set?meta.lon:null,caption:'',private:onlyMe}},image)){known++;continue}
        added++;
      }catch(err){failed.push({item,text:file.name+': '+err.message})}
    }
    pending=failed.map(x=>x.item);sending=false;$('photoPick').inert=false;
    await Together.refresh(true).catch(msg);
    const result=[added+(added===1?' photo added.':' photos added.'),known?known+' already here.':''].filter(Boolean).join(' ');
    if(failed.length)$('photoStatus').textContent=result+' Not added: '+failed.map(x=>x.text).join('; ')+'. Choose Add photos to try these again.';
    else{$('photoDialog').close();$('roomMsg').textContent=result}
  }
  function mount(){
    frameControls();
    // The same choice as in Memories, from the top of the trip. The timeline opens behind the picker.
    $('heroPhotos').onclick=()=>{Shell.show('memories');$('photoFiles').click()};
    $('photoFiles').onchange=e=>{
      const files=[...e.target.files];e.target.value='';
      if(files.length)choose(files).catch(msg);
    };
    $('photoPick').onsubmit=send;
    $('cancelPhotos').onclick=()=>{if(!sending)$('photoDialog').close()};
    $('photoDialog').oncancel=e=>{if(sending)e.preventDefault()};
    $('closeView').onclick=()=>$('photoView').close();
    $('photoView').onclose=()=>{open=null;$('viewImage').removeAttribute('src');delete $('viewImage').dataset.id};
    $('viewPrev').onclick=()=>step(-1);$('viewNext').onclick=()=>step(1);
    $('photoView').onkeydown=e=>{
      if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
      if(e.key==='ArrowLeft')step(-1);else if(e.key==='ArrowRight')step(1);
    };
    $('photoForm').onsubmit=guarded($('photoForm'),saveDetails);
    $('photoForm').elements.place.onchange=placeFields;
    // With a real time the track knows where a photo was, so the choice moves there, in sight.
    $('photoForm').elements.taken.onchange=()=>{const p=room.photos.find(p=>p.id===open);if(p&&dayOnly(p)&&$('photoForm').elements.place.value==='none'&&!/T12:00(:00)?$/.test($('photoForm').elements.taken.value)){$('photoForm').elements.place.value='track';placeFields()}};
    $('commentForm').onsubmit=guarded($('commentForm'),async f=>{
      await Together.act('comment-save',{target:open,body:f.body.value});f.body.value='';
    });
    $('useCover').onclick=()=>Together.act('adventure-cover',{photo:room.cover===open?null:open}).catch(err=>{$('viewMsg').textContent=err.message});
    $('removePhoto').onclick=async()=>{
      if(!confirm('Remove this photo for everyone? This cannot be undone.'))return;
      try{await Together.act('photo-delete',{photo:open})}catch(err){$('viewMsg').textContent=err.message}
    };
    $('showOnTrack').onclick=()=>showOnTrack().catch(msg);
    let down=null;
    $('canvas').addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
    $('canvas').addEventListener('click',e=>{
      if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return; // That was a drag of the map.
      const id=hit(e,$('canvas'),replaySpots);if(id)view(id);
    });
    $('atlas').addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
    $('atlas').addEventListener('click',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;const id=hit(e);if(id)view(id)});
    $('atlas').addEventListener('pointermove',e=>{$('atlas').style.cursor=hit(e)?'pointer':''});
  }
  const busy=()=>sending||$('photoDialog').open||$('photoView').open;
  return {mount,view,prepare,post,group,busy,timeline,markers,replayMarkers,chartMarkers,strip,cover,clear(){room=null;finishFrame();thumbs.clear();spots=replaySpots=[];strip();if($('photoView').open)$('photoView').close()}};
})();

;
'use strict';
// One adventure, several accounts: access, the shared dashboard and crew memories.
const Together=(()=>{
  let room=null,draft=null,managing=null,changed=false,busyRoom=false,shown='';
  const day=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const guestView=()=>viewing?.adventure?viewing:null;
  const viewKey=a=>'a-'+a.owner+'-'+a.id;
  const query=(name,a,extra={})=>name+'?'+new URLSearchParams({...(a.owner?{owner:a.owner}:{}),id:a.id,...extra});
  const target=a=>a.owner&&guestView()?{host:a.owner,id:a.id}:{id:a.id};
  const send=(name,data)=>api(name,{account:user.email,...data});
  const initials=name=>{
    const parts=name.trim().split(/\s+/);
    return [parts[0],parts.length>1?parts.at(-1):''].map(s=>Array.from(s)[0]||'').join('').toUpperCase();
  };
  // A member's view reuses the replay and overview with the legs of one adventure.
  async function snapshot(){
    const a=guestView();
    room=await api(query('adventure',{owner:a.id,id:a.adventure}));
    return {plans:[],entries:room.legs.map(l=>({
      key:JSON.stringify([l.source,l.trip]),version:1,
      row:{date:l.date,days:0,miles:0,planned:0,from:l.from,to:l.to,crewMood:l.crewMood,crewMoment:l.crewMoment,
        boat:room.boat,boatModel:room.boatModel,boatLength:room.boatLength,
        crew:room.crew.map(name=>({name,role:'Crew'})),sailingTrip:{id:room.id,name:room.name}}
    }))};
  }
  const trips=()=>room.legs.filter(l=>l.count).map(({trip,source,count,latest,leg})=>({trip,source,count,latest,leg}))
    .sort((a,b)=>b.latest-a.latest);
  const track=t=>api(query('adventure-track',{owner:viewing.id,id:viewing.adventure},{leg:t.leg}));

  // Dashboard -----------------------------------------------------------------
  function legName(id){
    const leg=room.legs.find(l=>l.leg===id);
    return leg?label(leg).title:'';
  }
  // Until the owner picks the name their crew sees, address them directly.
  const nameOf=x=>x.mine&&room.access==='owner'&&!room.named?'You':x.author;
  function memory(m){
    const item=el('article','','memory'),head=el('div','','memoryHead'),face=el('span',initials(nameOf(m)),'crewFace');
    face.setAttribute('aria-hidden','true');
    const who=el('div','');
    who.append(el('strong',nameOf(m)),el('small',[day.format(m.created*1000),legName(m.leg),m.edited?'edited':''].filter(Boolean).join(' · ')));
    head.append(face,who);
    const actions=el('div','','actions');
    if(m.mine&&room.access!=='guest')actions.append(button('Edit',()=>compose(m)));
    if(room.access==='owner'||m.mine&&room.access==='crew'){
      const remove=button('Remove',async()=>{
        if(!confirm(m.mine?'Remove your memory?':'Remove this memory by '+m.author+'?'))return;
        room=await send('memory-delete',{...target(room),memory:m.id});
        if(draft?.id===m.id)compose(null);
        draw();
      });
      actions.append(remove);
    }
    if(actions.children.length)head.append(actions);
    item.append(head,el('p',m.body));
    return item;
  }
  function compose(m){
    draft=m;
    const form=$('memoryForm');
    form.elements.body.value=m?.body||'';form.elements.leg.value=m?.leg||'';
    $('saveMemory').textContent=m?'Save changes':'Share memory';
    $('roomMsg').textContent='';writing(!!m);
    if(m)form.elements.body.focus();
  }
  // The form stays folded until someone has something to say.
  function writing(on){$('memoryForm').toggleAttribute('data-open',on);$('newMemory').setAttribute('aria-expanded',String(on));$('newMemory').hidden=on||$('memoryForm').hidden}
  function draw(){
    const section=$('room');
    if(!room){Debrief.draw();Itinerary.draw();Passport.offer()}
    section.hidden=$('roomHead').hidden=$('memoriesTab').hidden=!room;
    Planner.render();
    Shell.room(room);
    if(!room)return;
    const state=JSON.stringify(room);
    if(state===shown)return;
    shown=state;
    const guest=room.access==='guest',select=$('memoryForm').elements.leg,picked=select.value;
    $('roomTitle').textContent=room.name;
    $('roomMeta').textContent=room.access==='owner'
      ?(room.members.length?room.members.filter(m=>m.status==='active').length+' with access'+(room.members.some(m=>m.status!=='active')?' · '+room.members.filter(m=>m.status!=='active').length+' pending':''):'Only you can see this trip.')
      :'Shared by '+room.ownerName+(guest?' · View only':'');
    $('roomAccess').hidden=room.access!=='owner';
    // A plan has no voyage yet to remember. Memories and photos open once it is sailed.
    const ahead=!!room.planned&&!room.legs.length&&!room.manual.length;
    $('memoryForm').hidden=$('heroPhotos').hidden=$('addPhotos').hidden=guest||ahead;$('newMemory').hidden=guest||ahead||$('memoryForm').hasAttribute('data-open');
    select.replaceChildren(new Option('The whole trip',''),...room.legs.map(l=>new Option(label(l).title,l.leg)));
    select.value=[...select.options].some(o=>o.value===picked)?picked:'';
    $('memoryList').replaceChildren(...Gallery.timeline(room,memory));
    TripPhotos.inRoom(room);
    if(!room.memories.length&&!room.photos.length)$('memoryList').append(el('p',ahead?'Memories and photos open once you sail. Until then, get ready together in Prepare.':guest?'Nothing shared yet.':'Be the first to share a memory or a photo.','hint'));
    const first=room.legs[0],last=room.legs.at(-1),a=first?.start,b=last?.end;
    $('roomDates').textContent=a?(date(a)===date(b)?day.format(a):day.formatRange(a,b)):'';
    $('roomFacts').textContent=[room.boat,room.legs.length+room.manual.length+(room.legs.length+room.manual.length===1?' leg':' legs')].filter(Boolean).join(' · ');
    // Still being planned: the dates and route of the plan, and nothing to replay yet.
    const plan=room.planned;
    $('relive').hidden=!!plan&&!room.legs.length&&!room.manual.length;
    if(plan&&!room.legs.length){
      $('roomDates').textContent=plan.start?plan.end&&plan.end!==plan.start?day.formatRange(Date.parse(plan.start),Date.parse(plan.end)):day.format(Date.parse(plan.start)):'Dates open';
      $('roomFacts').textContent=[room.boat,[plan.from,plan.to].filter(Boolean).join(' to ')].filter(Boolean).join(' · ');
    }
    Gallery.cover();drawAtlas();Gallery.strip();Debrief.draw();Itinerary.draw();Passport.offer();
    if(views.hidden&&points.length){drawChart();drawMap()}
  }
  let overviewRows=[];
  const loadedTrips=()=>overviewRows.map(r=>r.trip);
  const rowsOf=r=>{
    const keys=new Set(r.legs.map(l=>JSON.stringify([l.source,l.trip])));
    return overviewRows.filter(x=>keys.has(JSON.stringify([x.trip.source,x.trip.trip])));
  };
  async function act(name,data){
    try{room=await send(name,{...target(room),...data});draw()}
    catch(err){if($('photoView').open)$('viewMsg').textContent=err.message;throw err}
  }
  // Switching adventures keeps each unsent memory with its own adventure.
  const drafts=new Map();let shows=0;
  function enter(next){
    const body=$('memoryForm').elements.body;
    if(room?.id!==next?.id){
      if(room&&!draft)drafts.set(room.id,body.value);
      compose(null);body.value=drafts.get(next?.id)||'';if(body.value)writing(true);
    }
    room=next;shown='';
    if(!next)Gallery.clear();
    draw();
  }
  async function show(id,rows){
    const turn=++shows;
    if(rows){overviewRows=rows;shown=''}
    const a=guestView();
    if(a){draw();restoreDraft();return}
    if(!id||archive||viewing){enter(null);drawAtlas();return}
    if(room&&room.id!==id)enter(null);
    const data=await api(query('adventure',{id}));
    if(turn!==shows||views.hidden)return;
    enter(data);
  }
  // Another trip was chosen. Nothing of the previous one stays on screen while it loads.
  function only(id){
    shows++;if(!guestView()&&room&&room.id!==id)enter(null);
  }
  // The replay needs the photos of the adventure this voyage belongs to.
  async function forVoyage(t){
    if(archive||viewing||!t)return;
    const id=Passage.groupOf(t)?.id;
    if(!id){if(room&&views.hidden)enter(null);return}
    if(room?.id===id)return;
    if(room&&views.hidden)enter(null); // Never offer the previous voyage's adventure meanwhile.
    const data=await api(query('adventure',{id}));
    if(same(current,t)&&views.hidden)enter(data)
  }
  async function refresh(fetchNow=false){
    if(guestView()){if(fetchNow)await Passage.sync();draw();return}
    if(room&&!views.hidden&&!busyRoom)await show(room.id);
  }
  async function save(e){
    e.preventDefault();
    const form=$('memoryForm');
    if(busyRoom||!room)return;
    busyRoom=true;form.inert=true;
    try{
      room=await send('memory-save',{...target(room),memory:{id:draft?.id||null,version:draft?.version||0,leg:form.elements.leg.value||null,body:form.elements.body.value}});
      const done=draft?'Memory updated.':'Memory shared with the trip.';
      compose(null);draw();$('roomMsg').textContent=done;
    }catch(err){$('roomMsg').textContent=err.message}
    finally{busyRoom=false;form.inert=false}
  }

  // Access, owner only ----------------------------------------------------------
  const states={active:'Has access',pending:'Link sent · not opened yet',expired:'Link expired',disabled:'Account disabled'};
  async function reload(){managing=await api(query('adventure',{id:managing.id}));drawAccess()}
  const guard=fn=>async()=>{
    $('accessMsg').textContent='';
    $('accessDialog').inert=true;
    try{await fn()}catch(err){$('accessMsg').textContent=err.message}
    finally{$('accessDialog').inert=false}
  };
  function drawAccess(){
    $('accessTitle').textContent=managing.name;
    $('accessList').replaceChildren(...managing.members.map(m=>{
      const row=el('div','','accessRow'),who=el('div',''),level=el('select','');
      who.append(el('strong',m.name),el('small',[states[m.status],m.email,m.status==='pending'?'until '+new Date(m.expires*1000).toLocaleString():''].filter(Boolean).join(' · ')));
      level.add(new Option('Crew · can add memories','crew'));level.add(new Option('Guest · view only','guest'));
      level.value=m.access;level.setAttribute('aria-label','Access for '+m.name);
      level.onchange=guard(async()=>{try{await send('adventure-access',{id:managing.id,ref:m.ref,access:level.value})}finally{await reload()}});
      const actions=el('div','','actions');
      if(m.status==='pending'||m.status==='expired'){
        const renew=el('button','New link');renew.type='button';
        renew.onclick=guard(()=>invite({name:m.name,access:m.access,ref:m.ref}));actions.append(renew);
      }
      const remove=el('button','Revoke');remove.type='button';
      remove.onclick=guard(async()=>{
        if(!confirm('Stop sharing this trip with '+m.name+'? Their memories stay here until you remove them. Files they saved cannot be recalled.'))return;
        await send('adventure-revoke',{id:managing.id,ref:m.ref});
        $('accessLink').replaceChildren();changed=true;await reload();
      });
      actions.append(remove);row.append(who,level,actions);return row;
    }));
    if(!managing.members.length)$('accessList').append(el('p','Nobody else has access yet.','hint'));
    if(managing.leftovers){
      const line=el('p',managing.leftovers+' hidden '+(managing.leftovers===1?'photo':'photos')+' from people who lost access. ','hint'),clear=el('button','Remove');
      clear.type='button';clear.onclick=guard(async()=>{
        if(!confirm('Permanently remove these hidden photos? You cannot view them first.'))return;
        await send('photo-purge',{id:managing.id});await reload();
      });
      line.append(clear);$('accessList').append(line);
    }
    const who=$('accessForm').elements.who;
    who.replaceChildren(new Option('Someone new…',''));
    managing.people.forEach((p,i)=>{if(!p.joined&&!(managing.named&&p.name===managing.ownerName))who.add(new Option(p.name+(p.email?' · '+p.email:''),i))});
    if(managing.others?.length){
      const group=el('optgroup','');group.label='From your other trips';
      managing.others.forEach((p,i)=>group.append(new Option(p.name+(p.email?' · '+p.email:''),'o'+i)));who.add(group);
    }
    // Asked once. After that everyone knows the owner by this name.
    $('ownerNameLabel').hidden=!!managing.named;if(managing.named)$('accessForm').elements.ownerName.value=managing.ownerName;
    pick();
  }
  const picked=()=>{const v=$('accessForm').elements.who.value;return v===''?null:v[0]==='o'?managing.others[+v.slice(1)]:managing.people[+v]};
  function pick(){
    const form=$('accessForm'),person=picked();
    $('accessNameLabel').hidden=!!person;form.elements.name.required=!person;
    $('relinkLabel').hidden=!person?.email;form.elements.relink.checked=false;
    $('accountLabel').hidden=user.role!=='admin'||!!person?.email||form.elements.account.options.length<2;
    if($('accountLabel').hidden)form.elements.account.value='';
    actionLabel();
  }
  function actionLabel(){
    const form=$('accessForm'),known=picked()?.email&&!form.elements.relink.checked;
    $('sendAccess').textContent=known||form.elements.account.value?'Give access':'Create invitation link';
  }
  async function invite(details){
    if($('logForm').dataset.dirty)throw Error('Save the open logbook entry first, then invite your crew.');
    const ownerName=$('accessForm').elements.ownerName.value.trim();
    if(!ownerName){$('accessForm').elements.ownerName.focus();throw Error('Enter your name, as your crew will see it.')}
    const {link}=await send('adventure-invite',{id:managing.id,ownerName,...details});
    changed=true;
    await reload();
    const out=$('accessLink');
    if(!link){out.replaceChildren(el('p',details.name+' can open this trip now.'));return}
    const field=el('input','');field.readOnly=true;field.value=link;field.setAttribute('aria-label','Invitation link for '+details.name);
    const copy=el('button','Copy link');copy.type='button';copy.className='primary';
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(link);Icon.on(copy,'check','Copied')}
      catch{field.select();copy.textContent='Copy the selected link'}
    };
    const actions=el('div','','actions');actions.append(copy);
    if(navigator.share){
      const share=el('button','Share');share.type='button';
      share.onclick=()=>navigator.share({title:'Deckfin · '+managing.name,text:'Join our trip “'+managing.name+'” on Deckfin.',url:link}).catch(()=>{});
      actions.append(share);
    }
    out.replaceChildren(el('strong','Link for '+details.name),field,actions,
      el('p',user.role==='admin'?'Works once, for 24 hours. They can create an account or use the one they have.':'Works once, for 24 hours. They need an existing Deckfin account.','hint'));
    $('accessDialog').scrollTo?.({top:0,behavior:'smooth'});copy.focus({preventScroll:true});
  }
  async function submit(e){
    e.preventDefault();
    const f=$('accessForm').elements,person=picked();
    const details={name:person?.name||f.name.value.trim(),access:f.access.value};
    if(person?.crewRef)details.crewRef=person.crewRef;
    if(person?.email&&f.relink.checked)details.relink=true;
    if(f.account.value)details.uid=+f.account.value;
    await guard(async()=>{
      if(!details.name)throw Error('Enter their name.');
      await invite(details);f.name.value='';f.account.value='';actionLabel();
    })();
  }
  async function manage(id){
    if(viewing||archive)return;
    managing=await api(query('adventure',{id}));changed=false;
    const form=$('accessForm'),accounts=form.elements.account;
    form.reset();$('accessLink').replaceChildren();$('accessMsg').textContent='';
    accounts.replaceChildren(new Option('No account yet · send a link',''));
    if(user.role==='admin')for(const u of (await api('admin')).users)if(u.active&&u.email!==user.email)accounts.add(new Option(u.email,u.id));
    drawAccess();$('accessDialog').showModal();
  }
  async function closed(){
    $('accessLink').replaceChildren();
    if(!changed)return;
    changed=false;
    await Passage.sync();
    if(current&&current.source!=='local'&&!$('logForm').dataset.dirty)Passage.loadLog();
    if(user.role==='admin')await admin();
    await loadOverview();
  }

  // Joining ---------------------------------------------------------------------
  async function join(token){
    const a=await send('adventure-join',{invite:token});
    location.assign(location.pathname+'?view='+viewKey(a));
  }
  function offer(token){
    $('joinBanner').hidden=false;
    $('joinText').textContent='You are invited to a trip. Join as '+user.email+'?';
    $('joinNow').onclick=()=>join(token).catch(msg);
    $('joinLater').onclick=()=>{$('joinBanner').hidden=true};
  }
  const DRAFT='deckfin.memory.draft';
  function keepDraft(){
    const text=$('memoryForm').elements.body.value;
    if(text&&!draft)try{sessionStorage.setItem(DRAFT,JSON.stringify([user.email,text]))}catch{}
  }
  function restoreDraft(){
    try{
      const [email,text]=JSON.parse(sessionStorage.getItem(DRAFT)||'[]');sessionStorage.removeItem(DRAFT);
      if(email===user.email&&!$('memoryForm').elements.body.value){$('memoryForm').elements.body.value=text;writing(true)}
    }catch{}
  }
  async function memories(){
    if(room&&!views.hidden&&(guestView()||$('tripFilter').value===room.id)){Shell.show('memories');return}
    wantedTrip=guestView()?null:views.hidden&&room?room.id:$('tripFilter').value||room?.id;
    await showOverview(true);
    if(!room||views.hidden)return;
    Shell.show('memories');
  }
  function mount(){
    $('memoriesTab').onclick=()=>memories().catch(msg);
    $('memoryForm').onsubmit=save;// A new text that was put aside is still there next time.
    $('cancelMemory').onclick=()=>{if(draft)compose(null);else writing(false);$('newMemory').focus({preventScroll:true})};$('newMemory').onclick=()=>{writing(true);$('memoryForm').elements.body.focus()};
    $('relive').onclick=()=>Cinema.open(room).catch(msg);
    $('roomAccess').onclick=()=>manage(room.id).catch(msg);
    $('accessForm').onsubmit=submit;$('accessForm').elements.who.onchange=pick;
    $('accessForm').elements.relink.onchange=$('accessForm').elements.account.onchange=actionLabel;
    $('closeAccess').onclick=()=>$('accessDialog').close();
    $('accessDialog').onclose=()=>closed().catch(msg);
  }
  return {mount,room:()=>room,own:async(name,data)=>{room=await send(name,{id:room.id,...data});draw()},forVoyage,busy:()=>busyRoom||!!draft||$('expenseDialog').open||$('prepareDialog').open||Debrief.busy()||Itinerary.busy()||Passport.busy(),act,nameOf,target:()=>target(room),keepDraft,snapshot,trips,track,show,only,refresh,manage,join,offer,viewKey};
})();

;
'use strict';
// A sailing school: its people, and the trips its staff gave to it.
// A school is a link between accounts. Nothing here reads a personal logbook, and the server decides what each role sees.
// Three files: this one holds the school, its people and its season; schoolplaces.js holds the boats, places and payments of a trip;
// schoolrecord.js holds confirmed miles and skills. The other two take what they share from School.kit.
const School=(()=>{
  let data=null,at=null,tab='today',room=null,turn=0,reading=null,inTrip=null,opener=null;
  const NAMES={admin:'Admin',instructor:'Instructor',student:'Student'},ROLES=Object.keys(NAMES);
  const day=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}),short=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}),month=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
  // The page before this release has no school in it: then every door here stays shut.
  const ready=()=>!!$('schoolPage')&&!!$('schoolTab')&&!!$('schoolDialog');
  const school=()=>data?.schools.find(s=>s.id===at)||data?.schools[0]||null;
  // What the page offers to whom, in one place. It only spares a press that would be refused: the server decides every time (service/school_access.py).
  const teaches=p=>p.roles.some(r=>r!=='student'),staff=s=>teaches(s),adminOf=s=>s.roles.includes('admin'),studentOf=s=>s.roles.includes('student');
  const leadersOf=s=>s.people.filter(teaches);
  const runs=(s,t)=>t.offer?t.offer.manage:(adminOf(s)||t.mine&&staff(s))&&t.owner!==undefined;
  const roles=list=>list.map(r=>NAMES[r]).join(', ');
  const now=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const last=t=>t.end||t.start;
  const sum=(n,o)=>n+' '+o.currency,count=(n,one,more)=>n+' '+(n===1?one:more);
  const boatName=b=>b.name||(b.model?b.model+', name to confirm':'Boat to be named');
  const tripKey=t=>t.id+'/'+(t.by||'');
  const keyed=(b,key)=>{b.dataset.key=key;return b};
  const visible=()=>ready()&&!$('schoolPage').hidden;
  function hide(){if(ready())$('schoolPage').hidden=true}

  function take(next){
    data={schools:next.schools,create:next.create,stranded:next.stranded||[],skills:next.skills||null};
    if(!data.schools.some(s=>s.id===at))at=data.schools[0]?.id||null;
    $('schoolTab').hidden=!data.schools.length||!!viewing;
    if($('schoolNew'))$('schoolNew').hidden=!data.create||!!viewing;
    // A school nobody runs any more: the administrator of Deckfin can take it over.
    if($('schoolStranded'))$('schoolStranded').replaceChildren(...(viewing?[]:data.stranded).map(s=>{
      const line=el('div','','settingRow'),text=el('div','');
      text.append(el('strong',s.name),el('small','This school has no admin left'));
      line.append(text,button('Take over',()=>rescue(s)));return line;
    }));
    mark();
    if(!visible())return;
    if(school())draw();else Shell.home().catch(msg);
  }
  // A reading that started before a change must not draw the old state over it.
  // A refusal often means the page is behind (someone else gave the last place, changed the boats): read again before the person tries again.
  const send=async(name,body)=>{
    turn++;let next;
    try{next=await api(name,{account:user.email,...body})}catch(e){await load();throw e}
    turn++;take(next);return next;
  };
  // Someone looking at another whole account, or at the offline copy, has no school here. A server from before this release answers 404: stay quiet.
  // One reading at a time: whoever asks while it runs waits for the same answer, so nobody is left without one.
  function load(){
    if(!ready()||archive||viewing&&!viewing.adventure)return Promise.resolve();
    return reading||=(async()=>{
      const id=++turn;
      try{const next=await api('schools');if(id===turn)take(next)}catch{}finally{reading=null}
    })();
  }
  async function show(id,name){
    if(!ready())return;
    if(!data)await load();
    if(id&&data?.schools.some(s=>s.id===id))at=id;
    if(!school())return Shell.home();
    if(name)tab=name;
    Shell.leave();Passport.hide();stop();views.hidden=$('replayView').hidden=true;$('schoolPage').hidden=false;
    draw();Shell.sync();
    // Someone else may have added a trip or a person since.
    load();
  }

  // Dialog ----------------------------------------------------------------------
  function dialog(title,nodes,over='Sailing school'){
    $('schoolDialogOver').textContent=over;$('schoolDialogTitle').textContent=title;$('schoolDialogMsg').textContent='';
    $('schoolDialogBody').replaceChildren(...nodes.filter(Boolean));
    if(!$('schoolDialog').open){opener=document.activeElement?.dataset?.key||null;$('schoolDialog').showModal()}
  }
  const close=()=>{if($('schoolDialog').open)$('schoolDialog').close()};
  // A press that asks the server: one at a time, and a refusal is said inside the dialog.
  function act(text,fn,cls){
    const b=el('button',text,cls);b.type='button';
    b.onclick=async()=>{
      b.disabled=true;$('schoolDialogMsg').textContent='';
      try{await fn()}catch(e){$('schoolDialogMsg').textContent=e.message}finally{b.disabled=false}
    };
    return b;
  }
  const row=(...nodes)=>{const n=el('div','','actions');n.append(...nodes);return n};
  const field=(text,input)=>{const l=el('label',text);l.append(input);return l};
  function boxes(chosen){
    const set=el('fieldset','','schoolRoles');set.append(el('legend','Roles'));
    for(const r of ROLES){
      const l=el('label',''),b=el('input','');b.type='checkbox';b.name='role';b.value=r;b.checked=chosen.includes(r);
      l.append(b,el('span',NAMES[r]));set.append(l);
    }
    set.append(el('small',"An admin runs the school and its people. An instructor adds trips. A student sees the school trips they are on, and those open for sign-ups."));
    return set;
  }
  const ticked=set=>[...set.querySelectorAll('input:checked')].map(b=>b.value);
  function need(list){if(!list.length)throw Error('Keep at least one role.');return list}

  // Trips -----------------------------------------------------------------------
  function span(t){
    if(!t.start)return 'Dates open';
    const a=Date.parse(t.start),b=Date.parse(last(t));
    return t.start===last(t)?day.format(a):short.format(a)+' to '+day.format(b);
  }
  function when(t){
    const today=now();
    if(!t.start)return 'Dates open';
    if(t.start>today){const d=Math.round((Date.parse(t.start)-Date.parse(today))/864e5);return d===1?'Tomorrow':'In '+d+' days'}
    if(last(t)>=today)return 'Under way';
    return t.planned?'Ended':'Sailed';
  }
  function open(t){
    if(t.mine)return Shell.trip(t.id);
    location.assign(location.pathname+'?view='+encodeURIComponent(Together.viewKey(t)));
  }
  function card(s,t){
    const box=el('article','','schoolTrip'),head=el('div','','schoolTripHead'),admin=adminOf(s);
    head.append(el('strong',t.name||'Trip without a name'),el('span',when(t),'schoolWhen'));
    const route=[t.from,t.to].filter(Boolean).join(' to '),lead=t.lead.length?'led by '+t.lead.join(' and '):'';
    box.append(head,el('p',[span(t),route].filter(Boolean).join(' · ')),
      el('p',[t.boat,lead,t.people?t.people+' aboard':''].filter(Boolean).join(' · ')||'No boat or crew yet','hint'));
    const o=t.offer,acts=row();
    if(o){
      box.append(...SchoolPlaces.lines(s,t));
      if(o.mine?.confirmed){const said=SchoolRecord.own(t);box.append(...said.lines);if(said.action)acts.append(said.action)}
      box.append(...SchoolRecord.tally(t));
    }
    if(t.open)acts.append(button('Open the trip',()=>open(t)));
    acts.append(...SchoolPlaces.actions(s,t));
    if(t.mine&&t.planned)acts.append(button('Take back',()=>takeBack(s,t)));
    else if(admin&&!t.mine&&t.planned)acts.append(button('Take off the season',()=>takeOff(s,t)));
    if(acts.children.length)box.append(acts);
    if(!t.open&&staff(s))box.append(el('p','To open it, ask '+(t.by||'its skipper')+' for an invitation to the trip.','hint'));
    return box;
  }
  function adder(s){
    const b=button('Add a trip to the school',()=>pick(s));b.className='primary';b.dataset.icon='plus';
    return row(b);
  }
  function todayPage(s){
    const today=now(),out=s.trips.filter(t=>t.start&&t.start<=today&&last(t)>=today),next=s.trips.filter(t=>!t.start||t.start>today).slice(0,3),nodes=[];
    nodes.push(...SchoolRecord.owed(s),...SchoolPlaces.waits(s));
    nodes.push(el('h2','At sea now'));
    if(out.length)nodes.push(...out.map(t=>card(s,t)));else nodes.push(el('p','No school trip is at sea today.','hint'));
    nodes.push(el('h2','Coming up'));
    if(next.length)nodes.push(...next.map(t=>card(s,t)));
    else nodes.push(el('p',staff(s)?'Nothing is planned yet. Plan a trip as you always do, then add it to the school.':'No school trip is planned for you yet.','hint'));
    if(staff(s)){
      const count=r=>s.people.filter(p=>p.roles.includes(r)).length,many=(n,word)=>n+' '+word+(n===1?'':'s');
      nodes.push(adder(s),el('p',[many(s.people.length,'person').replace('persons','people'),many(count('instructor'),'instructor'),many(count('student'),'student'),many(s.trips.length,'trip')].join(' · '),'schoolCount'));
    }
    nodes.push(el('p',staff(s)
      ?'The school sees only the trips given to it. Personal trips and logbooks stay with each person.'
      :'Your logbook is yours. The school sees only the school trips you are on. If you leave, all of it stays with you. Miles and skills an instructor confirmed for you are in your Passport.','schoolNote'));
    return nodes;
  }
  function seasonPage(s){
    const today=now(),ahead=s.trips.filter(t=>!t.start||last(t)>=today),past=s.trips.filter(t=>t.start&&last(t)<today).reverse(),nodes=[];
    if(staff(s))nodes.push(adder(s));
    let title='';
    for(const t of ahead){
      const name=t.start?month.format(Date.parse(t.start)):'Dates open';
      if(name!==title){title=name;nodes.push(el('h2',name))}
      nodes.push(card(s,t));
    }
    if(past.length)nodes.push(el('h2','Sailed'),...past.map(t=>card(s,t)));
    if(!s.trips.length)nodes.push(el('p',staff(s)?'The season is empty. A trip comes here when its skipper adds it to the school, before it leaves.':'You are on no school trip yet.','hint'));
    return nodes;
  }
  function openTrip(t,to='people'){inTrip=tripKey(t);SchoolPlaces.part(to);tab='season';draw();$('schoolBody').querySelector('.schoolBack')?.focus({preventScroll:true})}
  function leaveTrip(t){const key=tripKey(t)+'|places';inTrip=null;draw();refocus(key)}
  const where=t=>({school:school().id,host:t.owner,id:t.id});
  // A press on the page that asks the server: one at a time, and a refusal is said.
  function does(x,text,fn){
    const b=el('button',text);b.type='button';b.setAttribute('aria-label',text+': '+x.name);b.dataset.key=x.member+'|'+text;
    // A button that is switched off for the time of the request loses the keyboard: it is given back, to it or to its neighbour.
    b.onclick=async()=>{
      const key=b.dataset.key;b.disabled=true;
      try{await fn()}catch(e){msg(e)}
      finally{const on=document.activeElement;b.disabled=false;if(!$('schoolDialog').open&&(!on||on===document.body||$('schoolDialog').contains(on)))refocus(key)}
    };
    return b;
  }
  // After the page is drawn again, the place of the keyboard goes back to the same button, or to its neighbour.
  function refocus(key){
    if(!key||!visible())return;
    const all=[...$('schoolBody').querySelectorAll('[data-key]')],who=key.split('|')[0];
    (all.find(n=>n.dataset.key===key)||all.find(n=>n.dataset.key.split('|')[0]===who)||$('schoolBody').querySelector('.schoolBack'))?.focus({preventScroll:true});
  }

  // Giving a trip to the school, and taking it back --------------------------------
  const startOf=r=>r.planned?.start??r.start??'';
  const leftAlready=r=>{const a=startOf(r);return !!a&&a<=now()};
  // Before anything is shared: say who will see it, and what stays with the crew.
  function give(r,can,chosen){
    const select=el('select','');select.append(...can.map(s=>new Option(s.name,s.id)));select.value=(chosen||can[0]).id;
    const who=el('p',''),what=el('p','');
    const say=()=>{
      const s=can.find(x=>x.id===select.value),names=leadersOf(s).map(p=>p.name);
      what.textContent=s.name+' will see this trip in its season: the name, the dates, the route, the boat, who leads it and how many are aboard.';
      who.textContent='Who will see it: '+names.join(', ')+', and the students who are on this trip.';
    };
    select.onchange=say;say();
    const pickRow=field('School',select);pickRow.hidden=can.length<2;
    dialog('Make it a school trip?',[el('p',r.name,'schoolLead'),pickRow,what,who,
      el('p','If you or an admin of the school open its sign-ups later, every student of the school sees this card, without the names of your crew.'),
      el('p','Notes, photos, costs and each logbook stay with the crew of the trip.'),
      el('p','You can do this only before departure. Until the trip leaves, you can take it back.','hint'),
      row(act('Add to the school',async()=>{at=select.value;await send('school-trip',{school:select.value,id:r.id,on:true});close();msg('Added to '+can.find(x=>x.id===select.value).name+'.')},'primary'),act('Keep it personal',close))]);
  }
  function takeBack(s,t){
    dialog('Take this trip back?',[el('p',t.name,'schoolLead'),el('p','It leaves the season of '+s.name+' and is a personal trip again. Nothing in the trip changes.'),
      row(act('Take it back',async()=>{await send('school-trip',{school:s.id,id:t.id,on:false});close();msg('The trip is personal again.')},'primary'),act('Keep it in the school',close))]);
  }
  function takeOff(s,t){
    dialog('Take this trip off the season?',[el('p',t.name,'schoolLead'),el('p','It stays with '+(t.by||'its skipper')+' as a personal trip. Nothing in the trip changes.'),
      row(act('Take it off',async()=>{await send('school-untrip',{school:s.id,host:t.owner,id:t.id});close()},'primary'),act('Keep it',close))]);
  }
  // From the school: the person's own plans that have not left yet.
  function pick(s){
    const taken=new Set(data.schools.flatMap(x=>x.trips.filter(t=>t.mine).map(t=>t.id)));
    const plans=Planner.list().filter(p=>!taken.has(p.id)&&!leftAlready(p.row)),list=el('ul','','schoolList');
    for(const p of plans){
      const line=el('li',''),text=el('div','');
      text.append(el('strong',p.row.name),el('small',span(p.row)));
      line.append(text,button('Add',()=>give({id:p.id,name:p.row.name,start:p.row.start},[s])));list.append(line);
    }
    dialog('Add a trip to the school',[plans.length?list:el('p','You have no planned trip that has not left yet.','hint'),
      el('p','A trip joins the school before it leaves. Plan it as you always do; it stays yours, with your crew.','hint'),
      row(act('Plan a new trip',()=>{close();Planner.open()}),act('Close',close))],s.name);
  }
  // On the page of a trip: whose it is, and the way in or out for its owner.
  function mark(){
    const sign=$('roomSchool'),more=$('moreSchool');if(!sign||!more)return;
    const r=room,owner=viewing?.adventure?viewing.id:null;
    const found=r&&data?data.schools.find(s=>s.trips.some(t=>t.id===r.id&&(owner===null?t.mine:t.owner===owner))):null;
    sign.hidden=!found;if(found)sign.textContent='School trip · '+found.name;
    const ahead=!!r&&r.access==='owner'&&!viewing&&!!r.planned&&!r.legs.length&&!r.manual.length&&!leftAlready(r),can=(data?.schools||[]).filter(staff);
    more.hidden=!(ahead&&(found||can.length));
    if(more.hidden)return;
    more.textContent=found?'Take back from '+found.name:'Add to '+(can.length===1?can[0].name:'a school');
    more.onclick=()=>found?takeBack(found,r):give(r,can);
  }

  // People ----------------------------------------------------------------------
  function peoplePage(s){
    const admin=adminOf(s),nodes=[],list=el('ul','','schoolList');
    if(admin){const b=button('Invite a person',()=>invite(s));b.className='primary';b.dataset.icon='plus';nodes.push(row(b))}
    for(const p of s.people){
      const line=el('li',''),face=el('span',p.name.trim().split(/\s+/).map(w=>Array.from(w)[0]).slice(0,2).join('').toUpperCase(),'crewFace'),text=el('div','');
      face.setAttribute('aria-hidden','true');
      text.append(el('strong',p.name+(p.me?' · you':'')),el('small',[roles(p.roles),p.email,p.active===false?'account disabled':''].filter(Boolean).join(' · ')));
      line.append(face,text);
      if(admin)line.append(button('Change',()=>person(s,p)));
      list.append(line);
    }
    nodes.push(list);
    if(!staff(s))nodes.push(el('p','You see who runs the school and who teaches. Other students are not listed.','hint'));
    if(admin&&s.links.length){
      const waiting=el('ul','','schoolList');
      for(const x of s.links){
        const line=el('li',''),text=el('div','');
        text.append(el('strong',x.name),el('small',roles(x.roles)+' · link not opened yet · works until '+day.format(x.expires*1000)));
        line.append(text,button('Cancel',()=>send('school-uninvite',{school:s.id,link:x.id})));waiting.append(line);
      }
      nodes.push(el('h2','Invited'),waiting);
    }
    const foot=row();foot.classList.add('schoolFoot');
    if(admin)foot.append(button('Rename the school',()=>rename(s)));
    // The last person cannot leave a school behind: they close it.
    foot.append(admin&&s.people.length===1?button('Delete the school',()=>remove(s)):button('Leave the school',()=>leave(s)));
    nodes.push(foot);
    return nodes;
  }
  function invite(s){
    const form=el('form',''),name=el('input',''),set=boxes(['student']),go=el('button','Create the link','primary');
    name.name='name';name.maxLength=100;name.required=true;name.autocomplete='off';
    form.append(field('Name',name),set,row(go));
    form.onsubmit=async e=>{
      e.preventDefault();go.disabled=true;$('schoolDialogMsg').textContent='';
      try{
        const made=await send('school-invite',{school:s.id,name:name.value.trim(),roles:need(ticked(set))});
        link(s,name.value.trim(),made);
      }catch(err){$('schoolDialogMsg').textContent=err.message}finally{go.disabled=false}
    };
    dialog('Invite a person',[el('p','You get a link to send. The person joins with it, under the name and roles you give here.','hint'),form],s.name);
    name.focus();
  }
  function link(s,name,made){
    const out=el('input','');out.readOnly=true;out.value=made.link;out.setAttribute('aria-label','Invitation link for '+name);
    const copy=el('button','Copy link','primary');copy.type='button';
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(made.link);Icon.on(copy,'check','Copied')}
      catch{out.select();copy.textContent='Copy the selected link'}
    };
    const acts=row(copy);
    if(navigator.share){
      const share=el('button','Share');share.type='button';
      share.onclick=()=>navigator.share({title:'Deckfin · '+s.name,text:'Join '+s.name+' on Deckfin.',url:made.link}).catch(()=>{});
      acts.append(share);
    }
    acts.append(act('Done',close));
    dialog('Link for '+name,[out,acts,
      el('p',made.opens?'Works once, for 7 days. They can create an account or use the one they have.':'Works once, for 7 days. They need a Deckfin account.','hint')],s.name);
    copy.focus({preventScroll:true});
  }
  function person(s,p){
    const set=boxes(p.roles),gone=act('Remove from the school',async()=>{
      if(!gone.dataset.sure){gone.dataset.sure='1';gone.textContent='Yes, remove '+p.name;return}
      await send('school-remove',{school:s.id,member:p.id});close();
    });
    dialog(p.name,[set,row(act('Save',async()=>{await send('school-roles',{school:s.id,member:p.id,roles:need(ticked(set))});close()},'primary'),act('Cancel',close)),
      el('p','Removing someone ends the link to the school. Their logbook, miles and photos stay theirs.','hint'),row(gone)],s.name);
  }
  function rename(s){
    const name=el('input','');name.maxLength=80;name.value=s.name;
    dialog('Rename the school',[field('Name',name),row(act('Save',async()=>{await send('school-rename',{school:s.id,name:name.value.trim()});close()},'primary'),act('Cancel',close))]);
    name.focus();
  }
  function leave(s){
    dialog('Leave '+s.name+'?',[el('p','Your logbook, miles, photos and skills stay yours.'),
      el('p','Trips you planned that have not left become personal again. Trips already sailed with the school stay in its season.','hint'),
      row(act('Leave the school',async()=>{await send('school-leave',{school:s.id});close();msg('You left '+s.name+'.')},'primary'),act('Stay',close))]);
  }
  function remove(s){
    dialog('Delete '+s.name+'?',[el('p','The school, its season and its open invitations are deleted. This cannot be undone.'),
      el('p','Every trip stays with the person who planned it. No logbook, miles or photos are touched.','hint'),
      row(act('Delete the school',async()=>{await send('school-delete',{school:s.id});close();msg(s.name+' was deleted.')},'primary'),act('Keep it',close))]);
  }
  function rescue(s){
    const me=el('input','');me.maxLength=100;me.autocomplete='name';
    dialog('Take over '+s.name+'?',[el('p','You become its admin. Its people and its season stay as they are.'),field('Your name, as the school will see it',me),
      row(act('Take over',async()=>{const made=await send('school-rescue',{school:s.id,me:me.value.trim()});close();await show(made.schools[0].id,'people')},'primary'),act('Cancel',close))]);
    me.focus();
  }
  function create(){
    const form=el('form',''),name=el('input',''),me=el('input',''),go=el('button','Create the school','primary');
    name.maxLength=80;name.required=true;name.autocomplete='off';me.maxLength=100;me.required=true;me.autocomplete='name';
    form.append(field('Name of the school',name),field('Your name, as the school will see it',me),row(go));
    form.onsubmit=async e=>{
      e.preventDefault();go.disabled=true;$('schoolDialogMsg').textContent='';
      try{const made=await send('school-create',{name:name.value.trim(),me:me.value.trim()});close();await show(made.schools[0].id,'people')}
      catch(err){$('schoolDialogMsg').textContent=err.message}finally{go.disabled=false}
    };
    dialog('Create a school',[el('p','You become its first admin. Then invite instructors and students from People.','hint'),form]);
    name.focus();
  }
  // Someone signed in opens a link from a school: ask before their name goes anywhere.
  async function offer(token){
    if(!ready())return;
    let asked;
    try{asked=await api('invitation',{invite:token})}catch{msg(Error('This invitation has expired or was already used. Ask the school for a new link.'));return}
    if(!asked?.school)return;
    dialog('Join '+asked.school+'?',[el('p','The school will see your name and the school trips you are on.'),
      el('p','Your logbook, your own trips and your photos stay yours. You can leave at any time.','hint'),
      row(act('Join as '+user.email,async()=>{
        const made=await send('school-join',{invite:token});close();
        if(viewing)msg('You joined '+asked.school+'. Open your own account to see it.');else await show(made.schools[0].id,'today');
      },'primary'),act('Not now',close))]);
  }

  function draw(){
    const s=school();if(!s)return;
    $('schoolName').textContent=s.name;$('schoolRole').textContent='Your role here: '+roles(s.roles);
    const pickSchool=$('schoolPick');$('schoolPickLabel').hidden=data.schools.length<2;
    pickSchool.replaceChildren(...data.schools.map(x=>new Option(x.name,x.id)));pickSchool.value=s.id;
    for(const b of $('schoolTabs').children)b.setAttribute('aria-pressed',String(b.dataset.school===tab));
    const t=inTrip?s.trips.find(x=>tripKey(x)===inTrip&&x.offer&&staff(s)):null,key=$('schoolBody').contains(document.activeElement)?document.activeElement.dataset.key:null;
    if(!t)inTrip=null;
    $('schoolBody').replaceChildren(...(t?SchoolPlaces.tripPage(s,t):({today:todayPage,season:seasonPage,people:peoplePage})[tab](s)));
    refocus(key);
  }
  function mount(){
    if(!ready())return;
    $('schoolTab').onclick=()=>show().catch(msg);
    for(const b of $('schoolTabs').children)b.onclick=()=>{tab=b.dataset.school;inTrip=null;draw()};
    $('schoolPick').onchange=()=>{at=$('schoolPick').value;inTrip=null;draw();Shell.sync()};
    // The button that opened the dialog may have been drawn again meanwhile: its place is found by name.
    $('schoolDialog').addEventListener('close',()=>{const key=opener;opener=null;refocus(key)});
    $('schoolDialogClose').onclick=close;
    if($('schoolCreate'))$('schoolCreate').onclick=create;
  }
  // What the other two files of the school share with this one.
  const kit={send,load,draw,dialog,close,act,row,field,does,keyed,openTrip,leaveTrip,where,tripKey,span,last,day,today:now,count,sum,boatName,roleNames:roles,
    school,skills:()=>data.skills,staff,studentOf,leadersOf,runs};
  return {mount,load,show,hide,visible,offer,at:()=>at,room:r=>{room=r;mark()},kit};
})();

;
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

;
'use strict';
// The school's word about a person: miles confirmed after a trip has left, and the skills an instructor saw.
// The person's own logbook takes it from there. Nothing is written into it for them, and it is not an RYA certificate.
const SchoolRecord=(()=>{
  const {send,load,dialog,close,act,row,field,does,keyed,openTrip,where,tripKey,last,day,today,count,boatName,skills}=School.kit;
  const NOT_RYA='A confirmation from an instructor is not an RYA certificate.',SAILING=['Crew','Watch leader','Skipper'];
  const milesWords=c=>c.miles+' NM, '+count(c.days,'sea day','sea days')+(c.night?', '+c.night+' h at night':'')+', as '+c.role.toLowerCase()+(c.tidal?', tidal':'');
  // The person's own logbook takes it from here: the school writes nothing there.
  async function toLogbook(id){
    $('logbookTab').click();
    // Read again: the school may have corrected its figures since the logbook was last read, and a correction keeps the id.
    await Passport.reload();
    // The school changed its word since this card was read: the logbook shows what stands now, and the card is read again.
    if(!(Passport.data()?.confirmations||[]).some(c=>c.id===id))return load();
    Passport.addConfirmed(id);
  }
  // On the person's own card: what was confirmed for them, and the way into their logbook.
  function own(t){
    const c=t.offer.mine.confirmed,logged=Passport.data()?.legs.some(l=>l.confirmation===c.id)??!!c.logged;
    return {lines:[el('p',c.by+' confirmed '+milesWords(c)+'.','schoolMine'),el('p',(logged?'They are in your logbook. ':'They are not in your logbook until you add them. ')+NOT_RYA,'hint')],
      action:logged?null:keyed(button('Add to my logbook',()=>toLogbook(c.id)),tripKey(t)+'|log')};
  }
  // On the card of a trip that has left, for staff: how many of those aboard have confirmed miles.
  function tally(t){
    const o=t.offer;
    if(!(t.left&&o.signups))return [];
    const aboard=o.signups.filter(x=>x.state==='in');
    return aboard.length?[el('p',aboard.filter(x=>x.confirmed).length+' of '+aboard.length+' with confirmed miles','schoolPlaces')]:[];
  }
  // The part of a trip where miles and skills are signed off: once it has left, or while a confirmation stands.
  const signsOff=t=>!!(t.left||t.offer.signups?.some(x=>x.confirmed));
  // On Today: the trips that ended and still have someone with no confirmed miles.
  function owed(s){
    const now=today();
    // Asked once the trip is over, and for a month: a school that confirms no miles is not asked for ever.
    const month=new Date(Date.now()-30*86400000).toISOString().slice(0,10);
    const found=s.trips.map(t=>[t,(t.left&&last(t)&&last(t)<now&&last(t)>=month&&t.offer?.signups||[]).filter(x=>x.can&&!x.confirmed)]).filter(x=>x[1].length);
    if(!found.length)return [];
    const list=el('ul','','schoolList');
    for(const [t,people] of found){const line=el('li',''),words=el('div','');words.append(el('strong',(people.length===1?people[0].name+' has':people.length+' people have')+' no confirmed miles on '+(t.name||'a trip')));line.append(words,keyed(button('Confirm miles',()=>openTrip(t,'miles')),tripKey(t)+'|miles'));list.append(line)}
    return [el('h2','Miles to confirm'),list];
  }
  // After the trip has left: who was aboard, and what the school confirms each of them sailed.
  function milesPart(s,t){
    const o=t.offer,aboard=o.signups.filter(x=>x.state==='in'||x.confirmed),fleet=new Map(o.fleet.map(b=>[b.id,b])),list=el('ul','','schoolList'),nodes=[];
    for(const x of aboard){
      const li=el('li',''),text=el('div',''),c=x.miles;
      const seen=x.skills&&skills()?Object.keys(x.skills).length:null;
      text.append(el('strong',x.name),el('small',[boatName(fleet.get(x.boat)||{}),c?milesWords(c)+', confirmed by '+c.by+' on '+day.format(c.at*1000):x.confirmed?'Miles confirmed':'Miles not confirmed yet',
        seen===null?'':seen?seen+' of '+skills().length+' skills marked':'No skill marked yet',x.member?'':'left the school'].filter(Boolean).join(' · ')));
      li.append(text);
      if(x.can)li.append(does(x,c?'Change miles':'Confirm miles',()=>milesForm(s,t,x)));
      // What was said about someone who has since left the school stands as it is: it is theirs now.
      if(x.confirmed&&x.member&&(x.can||o.manage))li.append(does(x,'Take back',()=>unconfirm(s,t,x)));
      if(x.can){
        if(seen!==null)li.append(does(x,'Skills',()=>skillsForm(s,t,x)));
      }
      list.append(li);
    }
    nodes.push(aboard.length?list:el('p','Nobody had a place on this trip, so there are no miles to confirm.','hint'));
    if(aboard.length&&!aboard.some(x=>x.can))nodes.push(el('p','Miles are confirmed by an admin of the school, by '+(t.by||'the owner of the trip')+', or by the instructor who leads the boat.','hint'));
    nodes.push(el('p','Each person adds their confirmed miles to their own logbook. Nothing is written there for them. '+(skills()?'Skills show in their Passport. ':'')+NOT_RYA,'schoolNote'));
    return nodes;
  }
  // The sheet of one person in this school: what an instructor who sailed with them saw them do.
  const LEVELS=['Not yet','Practised','On their own'];
  function skillsForm(s,t,x){
    const form=el('form','','schoolSkills'),picks=new Map,go=el('button','Save','primary');
    for(const k of skills()){
      const select=el('select','');select.name=k.id;select.append(...LEVELS.map((name,i)=>new Option(name,i)));select.value=String(x.skills[k.id]||0);
      // What another instructor marked is theirs to change, or an admin's.
      if(x.fixed?.includes(k.id)){select.disabled=true;select.title='Marked by another instructor'}
      picks.set(k.id,select);form.append(field(k.name,select));
    }
    if(x.fixed?.length)form.append(el('p','The greyed lines were marked by another instructor. Only they or an admin of the school change them.','hint'));
    form.append(el('p','Mark what you saw '+x.name+' do on the water. They read it in their Passport with your name, and keep it if they leave the school. A mark from an instructor is not an RYA certificate.','hint'),row(go,act('Cancel',close)));
    form.onsubmit=async e=>{
      e.preventDefault();$('schoolDialogMsg').textContent='';
      const changed={};
      for(const [id,select] of picks)if(+select.value!==(x.skills[id]||0))changed[id]=+select.value;
      if(!Object.keys(changed).length)return close();
      go.disabled=true;
      try{await send('school-skills',{...where(t),member:x.member,skills:changed});close()}catch(err){$('schoolDialogMsg').textContent=err.message}finally{go.disabled=false}
    };
    dialog('Skills of '+x.name,[el('p',t.name,'schoolLead'),form],s.name);
    form.querySelector('select').focus();
  }
  let lastMiles=null;
  function milesForm(s,t,x){
    const o=t.offer,was=x.miles||lastMiles?.[tripKey(t)]||{},form=el('form','','schoolOffer'),num=(v,step,max)=>{const i=el('input','');i.type='number';i.inputMode='decimal';i.min='0';i.max=String(max);i.step=step;i.value=v??'';return i};
    const first=Date.parse(t.start),until=Date.parse(last(t)),span_=first&&until?Math.min(366,Math.round((until-first)/86400000)+1):1;
    const miles=num(was.miles,'any',50000),days=num(was.days??span_,'1',366),night=num(was.night||'','any',8784),role=el('select',''),tidal=el('input',''),tick=el('label','','schoolTick');
    miles.name='miles';days.name='days';night.name='night';role.name='role';tidal.name='tidal';tidal.type='checkbox';tidal.checked=!!was.tidal;
    role.append(...SAILING.map(r=>new Option(r,r)));role.value=was.role||'Crew';tick.append(tidal,' Tidal waters');
    // The others on the same boat who have nothing yet: one word from their instructor can cover them all.
    const rest=o.signups.filter(y=>y!==x&&y.can&&!y.confirmed&&y.state==='in'&&y.boat===x.boat),all=el('input',''),also=el('label','','schoolTick');
    all.type='checkbox';all.name='all';also.append(all,' Also for the '+(rest.length===1?'other person':rest.length+' others')+' on this boat who have no confirmation yet: '+rest.map(y=>y.name).join(', '));
    const go=el('button',x.miles?'Save':'Confirm miles','primary');
    form.noValidate=true;
    form.append(field('Miles sailed',miles),field('Sea days',days),field('Night hours, if any',night),field('Role aboard',role),tick,...(rest.length&&!x.miles?[also]:[]),
      el('p','You confirm what '+x.name+' sailed on this trip. They read it with your name and add it to their own logbook. '+NOT_RYA,'hint'),row(go,act('Cancel',close)));
    form.onsubmit=async e=>{
      e.preventDefault();$('schoolDialogMsg').textContent='';
      const said={miles:+miles.value,days:+days.value,night:+night.value||0,role:role.value,tidal:tidal.checked};
      if(!(said.miles>=.1&&said.miles<=50000)){$('schoolDialogMsg').textContent='Enter the miles sailed.';miles.focus();return}
      if(days.value.trim()===''||!Number.isInteger(said.days)||said.days<0||said.days>366){$('schoolDialogMsg').textContent='Sea days are a whole number, 0 to 366.';days.focus();return}
      if(!(said.night>=0&&said.night<=said.days*24+24)){$('schoolDialogMsg').textContent='Night hours cannot be more than the trip had.';night.focus();return}
      go.disabled=true;
      try{
        const done=[];
        try{for(const y of [x,...(all.checked?rest:[])]){await send('school-miles',{...where(t),member:y.member,...said});done.push(y.name)}}
        catch(err){
          // Said with who it was saved for. The list behind is read again, so the rest is done from what stands now.
          if(!done.length)throw err;
          lastMiles={[tripKey(t)]:said};close();msg('Confirmed for '+done.join(', ')+'. Then it stopped: '+err.message);return;
        }
        lastMiles={[tripKey(t)]:said};close();
      }catch(err){$('schoolDialogMsg').textContent=err.message}finally{go.disabled=false}
    };
    dialog((x.miles?'Change the miles of ':'Confirm the miles of ')+x.name,[el('p',t.name,'schoolLead'),form],s.name);
    miles.focus();
  }
  function unconfirm(s,t,x){
    dialog('Take back the confirmation of '+x.name+'?',[el('p','Their logbook keeps what they wrote in it. It no longer says that the school confirmed it. Deckfin tells them nothing: let them know yourself.'),
      row(act('Take back',async()=>{await send('school-miles-clear',{...where(t),member:x.member});close()},'primary'),act('Keep',close))],s.name);
  }
  return {milesPart,own,tally,signsOff,owed};
})();

;
'use strict';
// Debrief markers on one voyage. The adventure owner places them, the crew follows them.
const Debrief=(()=>{
  let editing=null,at=null,spots=[];
  const room=()=>Together.room();
  const legOf=()=>room()?.legs.find(l=>l.source===current?.source&&l.trip===current?.trip);
  const list=()=>{const leg=legOf();return leg&&points.length?room().markers.filter(m=>m.leg===leg.leg):[]};
  const place=m=>nearest(profile.time,m.ts-points[0].ts);
  const shown=m=>m.ts>=points[0].ts&&m.ts<=points.at(-1).ts;
  const clock=m=>utc(m.ts).slice(0,5);
  function jump(m){
    if(!shown(m)){msg('This moment is before the last 20,000 points shown here.');return}
    seek(place(m));$('map').scrollIntoView({block:'nearest'});draw();
  }
  function badge(g,x,y,n,active){
    g.beginPath();g.moveTo(x,y);g.lineTo(x,y-20);g.lineWidth=2;g.strokeStyle='#081921';g.stroke();
    g.beginPath();g.arc(x,y-28,10,0,Math.PI*2);g.fillStyle=active?'#ff854c':'#ffffff';g.fill();g.stroke();
    g.fillStyle='#081921';g.font='700 11px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(String(n),x,y-28);
  }
  function map(g,track){
    spots=[];const now=+$('scrub').value;
    list().forEach((m,i)=>{if(!shown(m))return;const k=place(m),[x,y]=track(k);badge(g,x,y,i+1,k===now);spots.push({x,y:y-28,m})});
  }
  function chart(g,x,bottom){
    list().forEach((m,i)=>{
      if(!shown(m))return;const px=x(place(m));
      g.beginPath();g.moveTo(px,12);g.lineTo(px,bottom);g.setLineDash([3,4]);g.lineWidth=1;g.strokeStyle=Theme.pick('#e7f2ef','#0c2a35');g.stroke();g.setLineDash([]);
      g.beginPath();g.arc(px,14,8,0,Math.PI*2);g.fillStyle=Theme.pick('#e7f2ef','#0c2a35');g.fill();
      g.fillStyle=Theme.pick('#081921','#ffffff');g.font='700 10px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(String(i+1),px,14);
    });
  }
  function draw(){
    const leg=legOf(),owner=leg&&room().access==='owner',items=list();
    $('debrief').hidden=!leg||!owner&&!items.length;
    if($('debrief').hidden)return;
    $('addMarker').hidden=!owner;
    const now=+$('scrub').value;
    $('markerList').replaceChildren(...items.map((m,i)=>{
      const row=el('li',''),go=button('',()=>jump(m)),text=el('div','');
      go.className='markerGo';go.append(el('span',String(i+1),'markerNo'),el('strong',m.title),el('time',clock(m)+' UTC'));
      if(shown(m)&&place(m)===now)go.setAttribute('aria-current','true');
      text.append(go);if(m.note)text.append(el('p',m.note));row.append(text);
      if(owner){const b=button('Edit',()=>open(m));b.setAttribute('aria-label','Edit marker '+m.title);row.append(b)}
      return row;
    }));
    if(!items.length)$('markerList').append(el('li','Move the replay to a moment worth discussing, then mark it.','hint'));
  }
  function open(m=null){
    stop();editing=m;at=m?.ts??points[+$('scrub').value].ts;
    const f=$('markerForm').elements;
    f.namedItem('title').value=m?.title||'';f.note.value=m?.note||'';moment();
    $('markerMsg').textContent='';$('removeMarker').hidden=$('moveMarker').hidden=!m;$('markerDialog').showModal();f.namedItem('title').focus();
  }
  function moment(){$('markerMoment').textContent=label(current).title+' · '+date(at)+' '+utc(at)+' UTC'}
  async function act(fn){
    $('markerMsg').textContent='';$('markerForm').inert=true;
    try{await fn();$('markerDialog').close();drawMap();drawChart()}catch(err){$('markerMsg').textContent=err.message}finally{$('markerForm').inert=false}
  }
  function mount(){
    $('addMarker').onclick=()=>open();$('cancelMarker').onclick=()=>$('markerDialog').close();
    $('moveMarker').onclick=()=>{at=points[+$('scrub').value].ts;moment()};
    $('markerForm').onsubmit=e=>{
      e.preventDefault();const f=e.target.elements,leg=editing?.leg||legOf().leg;
      act(()=>Together.own('marker-save',{marker:{id:editing?.id||null,version:editing?.version||0,leg,ts:at,title:f.namedItem('title').value,note:f.note.value}}));
    };
    $('removeMarker').onclick=()=>{if(confirm('Remove this marker for everyone?'))act(()=>Together.own('marker-delete',{marker:editing.id}))};
    $('canvas').addEventListener('click',e=>{
      const r=$('canvas').getBoundingClientRect(),s=spots.find(s=>Math.hypot(s.x-(e.clientX-r.left),s.y-(e.clientY-r.top))<18);
      if(s){e.stopImmediatePropagation();jump(s.m)}
    });
  }
  return {mount,map,chart,draw,busy:()=>$('markerDialog').open};
})();

;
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
    basemap(g,w,h,ox,oy,level,$('cinemaTiles').checked);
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
      const [bx,by]=xy(s.lat,s.lon);drawBoat(g,bx,by,s.cog,1.25);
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
    Icon.on($('cinemaPlay'),playing?'pause':'play');$('cinemaPlay').setAttribute('aria-label',playing?'Pause':'Play');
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
    if(!film.segments.length){msg('There is nothing to replay in this trip yet.');return}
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

;
'use strict';
// Getting ready together: shared lists for one adventure, also while it is only planned.
const Prepare=(()=>{
  const LISTS=[['tasks','Tasks'],['provisions','Provisions'],['equipment','Personal kit'],['inspection','Boat check'],['safety','Safety briefing']];
  // Common starting points. They are reminders to adapt to the boat, not a certified checklist.
  const STANDARD={
    inspection:['Engine oil, coolant and belts','Fuel, water and gas levels','Bilge dry, bilge pumps work','Seacocks open and close freely','Standing rigging, split pins and turnbuckles','Running rigging, winches and clutches','Sails and reefing lines','Navigation lights','VHF radio check','Batteries and charging','Anchor, chain and windlass','Steering and emergency tiller','Dinghy and outboard'],
    safety:['Life jackets fitted and checked','Jackstays, harnesses and tethers','Man overboard: procedure and equipment','Fire extinguishers and fire blanket','Gas system and shut-off','Flares and grab bag','Life raft: where it is and how to launch it','EPIRB or PLB','First-aid kit','VHF and DSC distress call','Seacocks and bilge pumps','Starting and stopping the engine','Seasickness, sun and hydration','Who to call ashore in an emergency'],
    equipment:['Life jacket, if you bring your own','Foul-weather gear','Non-slip deck shoes','Head torch','Sunglasses, hat and sun cream','Warm layers for night watches','Personal medication','Seasickness tablets','Phone, charger and power bank','Passport and documents'],
  };
  const VIEWS=[['days','Availability'],['watches','Watches'],['contacts','Emergency']];
  // The watch rota: from the start, one watch after another, teams taking turns. Boat time, no time zones.
  const stamp=ms=>new Date(ms).toISOString().slice(0,16);
  function rota(w){
    if(!w)return [];
    const t0=Date.parse(w.start+':00Z'),step=w.hours*3600000,n=Math.round(w.days*24/w.hours);
    return Array.from({length:n},(_,i)=>({start:stamp(t0+i*step),end:stamp(t0+(i+1)*step),team:i%w.teams.length,names:w.teams[i%w.teams.length]}));
  }
  // Days to ask about: the dates of the plan, or of the sailed trip, at most nine weeks.
  function span(r){
    const p=r.planned,a=p?.start||r.legs?.[0]?.date,b=p?.end||r.legs?.at(-1)?.date||a;
    if(!a)return [];
    const out=[];for(let t=Date.parse(a+'T00:00Z');t<=Date.parse(b+'T00:00Z')&&out.length<62;t+=86400000)out.push(stamp(t).slice(0,10));
    return out;
  }
  // Everything there is to prepare, in plain words, with how far it is.
  const GROUPS=[['Do and pack',['tasks','provisions','equipment']],['Boat and safety',['inspection','safety','contacts']],['Crew plan',['days','watches']]];
  const ROWS={tasks:['Tasks','Who books, buys or checks what'],provisions:['Provisions','The shared shopping list'],equipment:['Personal kit','What everyone brings'],inspection:['Boat check','Go through it before leaving the dock'],safety:['Safety briefing','Tell the crew before the first leg'],
    contacts:['Emergency contacts','Who to call ashore, seen only by the owner'],days:['Who can sail when','Everyone marks their own days'],watches:['Watches','Who is on deck, hour by hour']};
  // From 0 to 1, for the ring beside each line.
  function share(r,k){
    const mine=(r.prepare||[]).filter(x=>x.list===k);
    if(k==='days'){const all=r.availability.filter(p=>p.sailing);return all.length?all.filter(p=>Object.keys(p.days).length).length/all.length:0}
    if(k==='watches'||k==='contacts')return progress(r,k)[1]?1:0;
    return mine.length?mine.filter(x=>x.done).length/mine.length:0;
  }
  // What waits for the person looking, before everything else.
  function waiting(r){
    if(r.access==='guest')return null;
    const me=r.availability?.find(p=>p.mine),mine=me?(r.prepare||[]).filter(x=>!x.done&&x.who&&x.who===me.name):[],box=el('section','','waiting');
    const lines=mine.slice(0,4).map(x=>{
      const l=el('label',''),tick=el('input','');tick.type='checkbox';
      tick.onchange=()=>{tick.disabled=true;api('prepare-save',{account:user.email,...(r.access==='owner'?{}:{host:r.owner}),id:r.id,item:{id:x.id,version:x.version,text:x.text,who:x.who,done:true}}).catch(msg).finally(async()=>{Planner.forget();await Together.refresh(true).catch(msg);($('prepareHub').querySelector('.waiting input,.waiting button')||$('prepareHub').querySelector('button'))?.focus({preventScroll:true})})};
      l.append(tick,el('span',x.text));return l;
    });
    if(mine.length>4)lines.push(el('p','And '+(mine.length-4)+' more in the lists below.','hint'));
    if(r.planned&&me?.sailing&&!Object.keys(me.days).length&&span(r).length)lines.push(button('Mark the days you can sail',()=>open(r,'days')));
    if(!lines.length)return null;
    box.append(el('h3','Waiting for you'),...lines);return box;
  }
  function progress(r,k){
    const mine=(r.prepare||[]).filter(x=>x.list===k),done=mine.filter(x=>x.done).length;
    if(k==='days'){const all=r.availability.filter(p=>p.sailing),n=all.filter(p=>Object.keys(p.days).length).length;return [n+' of '+all.length+' answered',n===all.length]}
    if(k==='watches')return r.watch?['Set',true]:['Not set',false];
    if(k==='contacts'){
      if(r.access==='guest')return ['',false];
      if(r.access!=='owner')return r.emergency.some(x=>x.mine)?['Yours is in',true]:['Add yours',false];
      const missing=r.emergencyMissing||[];
      return missing.length?[missing.length+' missing',false]:[r.emergency.length?'All in':'Add yours',!!r.emergency.length];
    }
    return mine.length?[done+' of '+mine.length+' done',done===mine.length]:['Empty',false];
  }
  function hub(r,box){
    const at=box.contains(document.activeElement)?document.activeElement.dataset.list:null;
    const first=waiting(r);
    box.replaceChildren(...(first?[first]:[]),...GROUPS.flatMap(([title,keys])=>{
      const part=el('section','','hubGroup');part.setAttribute('aria-label',title);
      for(const k of keys){
        const [text,ok]=progress(r,k),row=button('',()=>open(r,k)),name=el('span',''),ring=el('span','','ring');ring.style.setProperty('--f',share(r,k));row.className='hubRow';row.dataset.list=k;
        name.append(el('strong',ROWS[k][0]),el('small',ROWS[k][1]));row.append(name,el('span',text,ok?'hubState ok':'hubState'),Icon.of('next'));row.prepend(ring);part.append(row);
      }
      return [el('h3',title,'hubTitle'),part];
    }));
    if(at)box.querySelector('[data-list="'+at+'"]')?.focus({preventScroll:true});
  }
  let room=null,list='tasks';
  const send=(name,data)=>api(name,{account:user.email,...(room.access==='owner'?{}:{host:room.owner}),id:room.id,...data});
  const can=()=>room&&room.access!=='guest';
  const mayRemove=x=>room.access==='owner'||x.mine;
  function draw(){
    if(!room)return;
    $('prepareTitle').textContent=ROWS[list][0];$('prepareWhen').textContent=room.name;
    const items=room.prepare||[];
    const box=$('prepareItems');box.replaceChildren();
    const extra=VIEWS.some(([k])=>k===list);
    $('prepareForm').hidden=$('prepareStandard').hidden=$('prepareNote').hidden=extra;
    if(extra){({days,watches,contacts})[list](box);return}
    const shown=items.filter(x=>x.list===list);
    if(!shown.length)box.append(el('p',can()?'Nothing here yet. Add the first line below'+(STANDARD[list]?' or start from the standard list.':'.'):'Nothing here yet.','hint'));
    for(const x of shown){
      const line=el('div','','prepareLine'+(x.done?' done':'')),tick=document.createElement('input');
      tick.type='checkbox';tick.checked=x.done;tick.disabled=!can();tick.setAttribute('aria-label',(x.done?'Done: ':'To do: ')+x.text);
      tick.onchange=()=>change(x,{done:tick.checked}).catch(e=>{tick.checked=x.done;msg(e)});
      const text=el('div','');text.append(el('span',x.text));
      const info=el('small','');
      for(const [icon,who] of [['person',x.who],['check',x.done&&x.doneBy]])if(who)info.append(Icon.on(el('span','','by'),icon,who));
      if(info.children.length)text.append(info);
      line.append(tick,text);
      if(can()){
        const who=document.createElement('select');who.className='prepareWhoLine';who.setAttribute('aria-label','Who takes care of '+x.text);
        const names=[...new Set([...room.crew,x.who].filter(Boolean))];
        who.replaceChildren(new Option('Everyone',''),...names.map(n=>new Option(n,n)));who.value=x.who;
        who.onchange=()=>change(x,{who:who.value}).catch(e=>{who.value=x.who;msg(e)});line.append(who);
        if(mayRemove(x)){const del=Icon.on(button('',()=>remove(x)),'close');del.classList.add('linkish');del.setAttribute('aria-label','Remove '+x.text);line.append(del)}
      }
      box.append(line);
    }
    $('prepareForm').hidden=!can();
    $('prepareStandard').hidden=!can()||!STANDARD[list]||shown.length>0;
    $('prepareWho').replaceChildren(...['Everyone',...room.crew].map(n=>new Option(n,n==='Everyone'?'':n)));
  }
  // Availability ---------------------------------------------------------------
  const fmt=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
  function days(box){
    const all=span(room);
    if(!all.length){box.append(el('p',room.access==='owner'?'Give the plan its dates first, then everyone can mark the days they can sail.':'The dates are not set yet.','hint'));return}
    const people=room.availability.filter(p=>p.sailing),me=can()&&people.find(p=>p.mine),fill=state=>{
      const changed=all.filter(d=>me.days[d]&&me.days[d]!==state).length;
      if(changed&&!confirm('This changes '+(changed===1?'an answer':changed+' answers')+' you gave before. Continue?'))return;
      return send('prepare-days',{days:Object.fromEntries(all.map(d=>[d,state]))}).then(r=>{room=r;draw()});
    };
    if(me){const quick=el('div','','actions');quick.append(button('All days',()=>fill('yes')),button('None',()=>fill('no')));box.append(el('p','Mark the days you can sail.','hint'),quick)}
    const list_=el('div','','dayList');
    for(const d of all){
      const row=el('div','','dayRow'),mine=me?.days[d]||'',said=s=>people.filter(p=>p.days[d]===s).map(p=>p.mine?'you':p.name),yes=said('yes'),maybe=said('maybe'),no=said('no');
      row.append(el('strong',fmt.format(Date.parse(d+'T00:00Z'))));
      if(me){
        const pick=el('div','','dayPick');pick.setAttribute('role','group');pick.setAttribute('aria-label',fmt.format(Date.parse(d+'T00:00Z')));
        for(const [state,text] of [['yes','Yes'],['maybe','Maybe'],['no','No']]){const b=button(text,()=>mark(d,mine===state?'':state));b.type='button';b.className=state;b.setAttribute('aria-pressed',String(mine===state));pick.append(b)}
        row.append(pick);
      }
      const line=[yes.length?'Can sail: '+yes.join(', '):'',maybe.length?'Maybe: '+maybe.join(', '):'',no.length?'Cannot: '+no.join(', '):''].filter(Boolean).join(' · ');
      if(line)row.append(el('span',line,'dayWho'));list_.append(row);
    }
    box.append(list_);
  }
  async function mark(d,state){
    const row=span(room).indexOf(d),at=['yes','maybe','no'].indexOf(document.activeElement?.className);
    room=await send('prepare-days',{days:{[d]:state||null}});draw();
    if(at>=0)$('prepareItems').querySelectorAll('.dayPick')[row]?.children[at]?.focus({preventScroll:true});
  }

  // Watches --------------------------------------------------------------------
  function watches(box){
    const w=room.watch,slots=rota(w);
    if(room.access==='owner')box.append(watchForm(w));
    if(!w){box.append(el('p',room.access==='owner'?'Set when the first watch starts, how long a watch lasts and who is in each team.':'The skipper has not set the watches yet.','hint'));return}
    const byDay=new Map();for(const s of slots){const d=s.start.slice(0,10);if(!byDay.has(d))byDay.set(d,[]);byDay.get(d).push(s)}
    for(const [d,list_] of byDay){
      const day=el('div','','watchDay');day.append(el('h4',fmt.format(Date.parse(d+'T00:00Z'))));
      for(const s of list_){const line=el('div','','watchLine team'+s.team);line.append(el('span',s.start.slice(11)+'–'+s.end.slice(11)),el('b','Team '+(s.team+1)),el('span',s.names.join(', ')));day.append(line)}
      box.append(day);
    }
    box.append(el('p','Boat time. Every watch lasts '+w.hours+' hours.','hint'));
  }
  function watchForm(w){
    const f=el('form','','watchForm'),names=room.crew.length?room.crew:[room.ownerName];
    const start=document.createElement('input');start.type='datetime-local';start.step='3600';start.required=true;start.setAttribute('aria-label','First watch starts');
    start.value=w?.start||((room.planned?.start||new Date().toISOString().slice(0,10))+'T20:00');
    const hours=document.createElement('select');hours.setAttribute('aria-label','Watch length');for(const h of [2,3,4,6])hours.add(new Option(h+' h watches',h));hours.value=String(w?.hours||3);
    const count=document.createElement('input');count.type='number';count.min='1';count.max='30';count.setAttribute('aria-label','Days');
    count.value=String(w?.days||Math.max(1,Math.min(30,span(room).length||3)));
    const teams=(w?.teams||[names.filter((_,i)=>i%2===0),names.filter((_,i)=>i%2===1)]).map(t=>t.join(', '));
    while(teams.length<2)teams.push('');
    const rows=el('div','','watchTeams');
    const team=(v,i)=>{const x=document.createElement('input');x.value=v;x.placeholder='Names, separated by commas';x.setAttribute('aria-label','Team '+(i+1));return x};
    teams.forEach((v,i)=>rows.append(team(v,i)));
    const more=button('+ Team',()=>{if(rows.children.length<4)rows.append(team('',rows.children.length))});more.type='button';
    const save=el('button','Save watches','primary');
    const lab=(t,n)=>{const l=el('label',t);l.append(n);return l};
    f.append(lab('First watch',start),lab('Each watch',hours),lab('Days',count),rows,more,save);
    if(w){const clear=button('Clear',()=>saveWatch(null));clear.type='button';f.append(clear)}
    f.onsubmit=e=>{e.preventDefault();
      const groups=[...rows.children].map(x=>x.value.split(',').map(s=>s.trim()).filter(Boolean)).filter(g=>g.length);
      if(groups.length<2)return msg('Put people in at least two teams.');
      saveWatch({start:start.value.slice(0,13)+':00',hours:+hours.value,days:+count.value,teams:groups}).catch(msg)};
    return f;
  }
  async function saveWatch(watch){room=await send('watch-save',{watch,version:room.watchVersion||0}).catch(async e=>{await reload();throw e});draw()}

  // Emergency ------------------------------------------------------------------
  function contacts(box){
    if(room.access==='guest'){
      box.append(el('p','Emergency details are kept by the people sailing.','hint'));
      if(room.emergency.some(x=>x.mine))box.append(button('Remove my details',async()=>{room=await send('emergency-save',{contact:null});draw()}));
      return;
    }
    const mine=room.emergency.find(x=>x.mine),f=el('form','','contactForm');
    const field=(name,label,value,type='text',max=100)=>{const l=el('label',label),i=document.createElement(name==='medical'?'textarea':'input');if(name!=='medical')i.type=type;i.name=name;i.value=value||'';i.maxLength=max;l.append(i);return l};
    f.append(el('h4','Your contact ashore'),field('contact','Name',mine?.contact),field('relation','Relation',mine?.relation,'text',60),field('phone','Phone',mine?.phone,'tel',40),field('medical','Anything the skipper should know (allergies, medication)',mine?.medical,'text',500));
    f.elements.contact.required=f.elements.phone.required=true;
    const save=el('button','Save','primary');f.append(save);
    if(mine){const del=button('Remove mine',async()=>{room=await send('emergency-save',{contact:null});draw()});del.type='button';f.append(del)}
    f.onsubmit=e=>{e.preventDefault();const v=k=>f.elements[k].value.trim();
      send('emergency-save',{contact:{contact:v('contact'),relation:v('relation'),phone:v('phone'),medical:v('medical')}}).then(r=>{room=r;draw();msg('Saved')}).catch(msg)};
    box.append(f,el('p',room.access==='owner'?'Only you see everyone’s details. Each person sees only their own.':'Only you and '+room.ownerName+' see this.','hint'));
    if(room.access==='owner'){
      const others=room.emergency.filter(x=>!x.mine);
      const t=el('div','','contactList');
      for(const x of others){const c=el('div','','contactCard');c.append(el('strong',x.name),el('span',x.contact+(x.relation?' · '+x.relation:'')),el('a',x.phone));c.lastChild.href='tel:'+x.phone.replace(/[^+0-9]/g,'');if(x.medical)c.append(el('small',x.medical));t.append(c)}
      const missing=room.emergencyMissing||[];
      box.append(el('h4','Crew'),others.length?t:el('p','Nobody has added theirs yet.','hint'));
      if(missing.length)box.append(el('p','Still missing: '+missing.join(', '),'hint'));
    }
  }

  async function change(x,patch){
    if(!room)return;
    room=await send('prepare-save',{item:{id:x.id,version:x.version,text:x.text,who:x.who,done:x.done,...patch}}).catch(async e=>{await reload();throw e});
    draw();
  }
  async function remove(x){
    if(!confirm('Remove “'+x.text+'”?'))return;
    room=await send('prepare-delete',{item:x.id}).catch(async e=>{await reload();throw e});draw();
  }
  async function add(e){
    e.preventDefault();
    const text=$('prepareText').value.trim();if(!text)return;
    room=await send('prepare-add',{list,items:[{text,who:$('prepareWho').value}]});
    $('prepareText').value='';draw();$('prepareText').focus();
  }
  async function standard(){
    room=await send('prepare-add',{list,items:STANDARD[list].map(text=>({text,who:''}))});draw();
  }
  async function reload(){
    if(!room)return;
    room=await api('adventure?'+new URLSearchParams({...(room.access==='owner'?{}:{owner:room.owner}),id:room.id}));draw();
  }
  async function open(a,at='tasks'){
    room=await api('adventure?'+new URLSearchParams({...(a.owner&&a.access&&a.access!=='owner'?{owner:a.owner}:{}),id:a.id}));
    list=at;draw();
    if(!$('prepareDialog').open)$('prepareDialog').showModal();
  }
  function mount(){
    $('prepareForm').onsubmit=e=>add(e).catch(msg);
    $('prepareStandard').onclick=()=>standard().catch(msg);
    $('closePrepare').onclick=()=>$('prepareDialog').close();
    // Ticks change how ready a plan is, so Upcoming asks again.
    $('prepareDialog').addEventListener('close',()=>{room=null;Planner.forget();Together.refresh(true).catch(msg)});
  }
  return {mount,open,hub,progress,lists:LISTS,standard:STANDARD,current:()=>room,rota,span};
})();
if(typeof module!=='undefined')module.exports=Prepare;

;
'use strict';
// What the crew spent together, who it was for, and who owes whom. Whole cents; no money moves here.
const Expenses=(()=>{
  const CURRENCIES=['EUR','RON','GBP','USD','CHF','SEK','NOK','DKK','PLN','CZK','HUF','TRY','AUD','CAD','NZD'];
  // Equal shares. The cents that do not divide go one each to the first people, so nothing is lost.
  const shares=(amount,people)=>people.map((_,i)=>Math.floor(amount/people.length)+(i<amount%people.length?1:0));
  function accounts(items){
    const all=new Map();
    for(const x of items){
      if(!all.has(x.currency))all.set(x.currency,{currency:x.currency,total:0,balance:new Map(),people:new Map()});
      const a=all.get(x.currency),add=(who,v)=>a.balance.set(who,(a.balance.get(who)||0)+v);
      const who=id=>{if(!a.people.has(id))a.people.set(id,{paid:0,share:0,sent:0,got:0});return a.people.get(id)};
      if(x.kind==='expense'){a.total+=x.amount;who(x.payer).paid+=x.amount;shares(x.amount,x.shared).forEach((v,i)=>{who(x.shared[i]).share+=v})}
      else{who(x.payer).sent+=x.amount;who(x.shared[0]).got+=x.amount}
      add(x.payer,x.amount);shares(x.amount,x.shared).forEach((v,i)=>add(x.shared[i],-v));
    }
    for(const a of all.values()){
      // The largest debt meets the largest credit, so few transfers are left.
      const open=[...a.balance].map(([name,v])=>({name,v})),pick=(sign)=>open.reduce((m,p)=>p.v*sign>(m?.v??0)*sign?p:m,null);
      a.transfers=[];
      for(let owes=pick(-1),gets=pick(1);owes&&gets;owes=pick(-1),gets=pick(1)){
        const amount=Math.min(-owes.v,gets.v);
        a.transfers.push({from:owes.name,to:gets.name,amount});owes.v+=amount;gets.v-=amount;
      }
    }
    return [...all.values()];
  }
  function cents(text){
    const m=/^\s*(\d{1,7})(?:[.,](\d{1,2}))?\s*$/.exec(text);if(!m)return null;
    return +m[1]*100+ +(m[2]||'').padEnd(2,'0')||null;
  }
  const money=(v,currency)=>(v/100).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+currency;

  let room=null,editing=null,sending=false;
  const say=t=>{$('expenseMsg').textContent=t instanceof Error?t.message:t};
  const send=(name,data)=>api(name,{account:user.email,...(room.access==='owner'?{}:{host:room.owner}),id:room.id,...data});
  function status(r){
    const items=r.expenses.items;if(!items.length)return ['Nothing yet',false];
    const n=accounts(items).reduce((s,a)=>s+a.transfers.length,0);
    return n?[n+' to settle',false]:['All settled',true];
  }
  // One row on the crew page. Guests have no part in it.
  function row(r){
    const b=$('openExpenses');b.hidden=!r?.expenses;if(b.hidden)return;
    const [text,ok]=status(r);$('expenseState').textContent=text;$('expenseState').classList.toggle('ok',ok);
    b.onclick=()=>open(r).catch(msg);
  }
  const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
  const day=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const name=(id,start)=>id===room.expenses.me?(start?'You':'you'):room.expenses.people.find(p=>p.id===id)?.name||'Someone';
  // One write at a time, so a double tap cannot add a cost twice.
  async function write(what,data,done){
    if(sending)return null;
    sending=true;$('expenseDialog').inert=true;say('');
    const id=room.id;
    try{const r=await send(what,data);if(room?.id===id){room=r;draw();say(done)}return null}
    catch(err){await reload(id).catch(()=>{});say(err);return err}
    finally{sending=false;$('expenseDialog').inert=false}
  }
  async function reload(id){
    if(!room)return;
    const r=await api('adventure?'+new URLSearchParams({...(room.access==='owner'?{}:{owner:room.owner}),id:room.id}));
    if(room?.id!==id)return;
    if(!r.expenses){$('expenseDialog').close();return}
    room=r;draw();
  }
  // Only the owner knows which line of the crew list is them. Asked once, and changeable.
  function self(){
    const s=room.expenses.self,box=$('expenseSelf');box.hidden=!s?.choices.length;box.classList.toggle('ask',!!s?.ask);
    if(box.hidden)return;
    const pick=$('expenseMe');
    pick.replaceChildren(...(s.ask?[new Option('Choose your name…','?')]:[]),...s.choices.map(c=>new Option(c.name,c.id)),new Option('I am not on the list',''));
    // The trip often knows the name already. Then one tap confirms it.
    const known=(room.availability?.find(p=>p.mine)?.name||(room.access==='owner'?room.ownerName:'')||'').trim().toLowerCase(),guess=s.ask&&s.choices.find(c=>c.name.trim().toLowerCase()===known);
    pick.value=s.ask?guess?guess.id:'?':s.chosen;
    $('expenseAsk').textContent=!s.ask?'You are':guess?'Is this you?':'Choose your name to start';
    $('expenseSelfSave').hidden=!guess;$('expenseSelfSave').onclick=()=>pick.onchange();
    pick.onchange=()=>{if(pick.value!=='?')write('expense-self',{person:pick.value},'Saved.')};
  }
  function draw(){
    const {items,people,me,state}=room.expenses,settle=$('expenseSettle'),list=$('expenseList'),aboard=people.filter(p=>p.aboard).map(p=>p.id);
    $('expenseWhen').textContent=room.name;self();
    settle.replaceChildren();list.replaceChildren();
    for(const a of accounts(items)){
      const part=el('section','','settle');part.append(el('h3','Total '+money(a.total,a.currency)));
      if(!a.transfers.length)part.append(el('p','Everyone is even.','hint'));
      for(const t of a.transfers){
        const line=el('div','','settleLine'),text=el('span','');text.append(el('b',name(t.from,true)),(t.from===me?' owe ':' owes ')+name(t.to)+' ',el('b',money(t.amount,a.currency)));
        line.append(text,button('Mark as paid',()=>{
          if(!confirm(name(t.from,true)+' paid '+name(t.to)+' '+money(t.amount,a.currency)+'?'))return;
          return write('expense-save',{state,expense:{id:null,version:0,row:{kind:'payment',title:'',amount:t.amount,currency:a.currency,payer:t.from,shared:[t.to],day:today()}}},'Marked as paid.');
        }));part.append(line);
      }
      // Where each balance comes from, so anyone can check it.
      const how=el('details',''),table=el('table','','shareTable'),head=table.createTHead().insertRow(),moved=[...a.people.values()].some(p=>p.sent||p.got);
      for(const t of ['','Paid','Share',...(moved?['Settled']:[]),'Balance']){const th=el('th',t);th.scope='col';head.append(th)}
      const body=table.createTBody();
      for(const [id,p] of a.people){
        const row=body.insertRow(),th=el('th',name(id,true)),sum=a.balance.get(id);th.scope='row';row.append(th);
        for(const v of [p.paid,p.share,...(moved?[p.sent-p.got]:[])])row.insertCell().textContent=money(v,'').trim();
        const last=row.insertCell();last.textContent=(sum>0?'+':'')+money(sum,'').trim();last.className=sum<0?'owes':'';
      }
      how.append(el('summary','How this is worked out'),table,el('p','Balance is what someone paid minus their share. Debts are combined, so fewer payments are needed: who pays whom can differ from a single expense, the totals cannot.','hint'));
      part.append(how);settle.append(part);
    }
    const all=[...items].sort((a,b)=>b.day.localeCompare(a.day));
    if(!all.length)list.append(el('p',aboard.length?room.expenses.self?.ask?'No expenses yet.':'No expenses yet. Add the first one above.':'','hint'));
    for(const x of all){
      const line=el('div','','expenseLine'),text=el('div',''),pay=x.kind==='payment';
      const who=!pay&&x.shared.length===aboard.length&&aboard.every(p=>x.shared.includes(p))?'everyone':x.shared.map(id=>name(id)).join(', ');
      text.append(el('strong',pay?name(x.payer,true)+' paid '+name(x.shared[0]):x.title),el('small',day.format(Date.parse(x.day))+(pay?' · marked by '+x.author:' · paid by '+name(x.payer)+' for '+who+(x.shared.length>1?' · '+(x.amount%x.shared.length?'about ':'')+money(Math.round(x.amount/x.shared.length),x.currency)+' each':''))));
      line.append(text,el('b',money(x.amount,x.currency)));
      if(x.mine||room.access==='owner'){
        const acts=el('div','','actions'),what=pay?'this payment':x.title;
        if(!pay&&!room.expenses.self?.ask){const e=button('Edit',()=>{edit(x);$('expenseForm').scrollIntoView({block:'nearest'});$('expenseForm').elements.title.focus()});e.setAttribute('aria-label','Edit '+what);acts.append(e)}
        const del=Icon.on(button('',async()=>{if(confirm('Remove '+(pay?'this payment':'“'+x.title+'”')+'?'))await write('expense-delete',{expense:x.id},'Removed.')}),'close');
        del.setAttribute('aria-label','Remove '+what);acts.append(del);line.append(acts);
      }
      list.append(line);
    }
    if(editing&&!items.some(x=>x.id===editing.id))edit(null);
    // Someone else's change must not empty a form that is being filled in, but the names have to be today's.
    else if($('expenseFor').children.length)choices($('expenseForm').elements.payer.value,boxes().filter(i=>i.checked).map(i=>i.value));
    $('expenseForm').hidden=!aboard.length||!!room.expenses.self?.ask;$('expenseNobody').hidden=!!aboard.length;
  }
  const boxes=()=>[...$('expenseFor').querySelectorAll('input')];
  function choices(payer,ticked,fresh){
    const {people,me}=room.expenses,f=$('expenseForm').elements,had=boxes().map(i=>i.value);
    // The same person may have another ID since the form was filled in, once the owner says which line is them.
    const now=id=>people.find(p=>p.id===id||p.also.includes(id))?.id||id;
    const on=new Set(ticked.map(now)),known=new Set(had.map(now)),kept=editing?[editing.payer,...editing.shared].map(now):[];
    const names=people.filter(p=>p.aboard||kept.includes(p.id));
    const at=document.activeElement?.closest?.('#expenseFor')?now(document.activeElement.value):null;
    f.payer.replaceChildren(...names.map(p=>new Option(p.id===me?p.name+' (you)':p.name,p.id)));
    // Never put another payer in place of one who is gone: the person has to choose.
    f.payer.value=now(payer)||'';
    if(!names.some(p=>p.id===f.payer.value)){f.payer.prepend(new Option('Choose…',''));f.payer.value=''}
    $('expenseFor').replaceChildren(...names.map(p=>{const l=el('label',''),i=el('input','');i.type='checkbox';i.value=p.id;i.checked=on.has(p.id)||!fresh&&!editing&&!known.has(p.id)&&on.size===known.size;l.append(i,p.name);return l}));
    if(at)boxes().find(i=>i.value===at)?.focus();
  }
  function edit(x){
    editing=x;
    const f=$('expenseForm').elements,{people,me,items}=room.expenses,before=[...items].reverse().find(i=>i.kind==='expense'&&i.mine);
    f.title.value=x?.title||'';f.amount.value=x?(x.amount/100).toFixed(2):'';f.day.value=x?.day||today();
    f.currency.value=x?.currency||before?.currency||'EUR';
    // Everyone unless someone is unticked: carrying over the last choice left people out unnoticed.
    const aboard=people.filter(p=>p.aboard).map(p=>p.id);
    choices(x?.payer||me||(aboard.includes(before?.payer)?before.payer:aboard[0]),x?x.shared:aboard,true);
    $('saveExpense').textContent=x?'Save changes':'Add expense';$('cancelExpense').hidden=!x;
  }
  async function submit(e){
    e.preventDefault();if(sending)return;
    const f=$('expenseForm').elements,amount=cents(f.amount.value),shared=boxes().filter(i=>i.checked).map(i=>i.value);
    if(!f.title.value.trim())return say('Say what it was for.');
    if(!amount)return say('Enter an amount such as 45 or 45.50.');
    if(!f.payer.value)return say('Choose who paid.');
    if(!shared.length)return say('Choose who it was for.');
    const row={kind:'expense',title:f.title.value.trim(),amount,currency:f.currency.value,payer:f.payer.value,shared,day:f.day.value};
    const was=editing,id=room.id,err=await write('expense-save',{state:null,expense:{id:was?.id||null,version:was?.version||0,row}},was?'Saved.':'Added.');
    if(room?.id!==id)return;
    if(!err){edit(null);return}
    // Someone else corrected it. Show their figures: saving again must never put the old ones back unseen.
    const now=was&&room.expenses.items.find(x=>x.id===was.id);
    if(now&&now.version!==was.version&&/^This expense changed/.test(err.message)){edit(now);say('Someone changed this expense meanwhile. These are the figures now; change them again if needed.')}
  }
  async function open(r){
    say('');
    room=await api('adventure?'+new URLSearchParams({...(r.access==='owner'?{}:{owner:r.owner}),id:r.id}));
    if(!room.expenses)return;
    $('expenseFor').replaceChildren();draw();edit(null);$('expenseDialog').showModal();
  }
  function mount(){
    $('expenseForm').elements.currency.replaceChildren(...CURRENCIES.map(c=>new Option(c,c)));
    $('expenseForm').onsubmit=e=>submit(e).catch(say);$('cancelExpense').onclick=()=>edit(null);
    $('closeExpenses').onclick=()=>$('expenseDialog').close();
    $('expenseDialog').addEventListener('close',()=>{room=editing=null;Together.refresh(true).catch(msg)});
  }
  return {mount,open,row,accounts,shares,cents,money,CURRENCIES};
})();
if(typeof module!=='undefined')module.exports=Expenses;

;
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

;
'use strict';
// Comments on a sailing by a model of your choice, with your own API key. Optional, and only when asked.
// The key stays in this browser. The service passes it on for one answer and keeps nothing.
const Ai=(()=>{
  const PROVIDERS={anthropic:['Anthropic','https://platform.claude.com/settings/keys'],openai:['OpenAI','https://platform.openai.com/api-keys']};
  const round=(v,d=1)=>Number.isFinite(v)?+v.toFixed(d):undefined,minutes=ms=>round(ms/60000,0);
  // Exactly what leaves the app, shown in the window before anything is sent.
  function facts(legs,boat,places=false){
    const one=l=>{
      const m=l.metrics,known=m.turns.filter(t=>t.lost!==null),out={
        only_the_last_part_was_recorded:m.truncated||undefined,
        ...(places?{from:l.from||undefined,to:l.to||undefined}:{}),
        left_utc:m.left&&!m.truncated?new Date(m.left).toISOString().slice(0,16):undefined,passage_min:minutes(m.passageMs),distance_nm:round(m.miles),
        under_way_min:m.movingSpeed===null?undefined:minutes(m.movingMs),average_under_way_kn:round(m.movingSpeed??undefined),peak_gps_kn:round(m.peak??undefined),
        best_mile_kn:m.best?round(m.best.speed):undefined,night_min:m.nightMs>=60000?minutes(m.nightMs):undefined,
        stops:m.stops?.length?m.stops.slice(0,20).map(s=>minutes(s.ms)+' min'):undefined,
        course_wander_deg:m.wander===null?undefined:round(m.wander),
        straight_run:m.straight?{nm:round(m.straight.miles),course_true_deg:Math.round(m.straight.course)%360}:undefined,
        changes_of_course:m.turns.length?{count:m.turns.length,measured:known.slice(0,40).map(t=>({turn_deg:Math.round(t.delta),before_kn:round(t.before),lowest_kn:round(t.lowest),recovery_s:Math.round(t.recovery)}))}:undefined,
        recording_pauses_over_5_min:m.gaps||undefined,
        wind:l.wind||undefined,what_stands_out:l.said?.length?l.said:undefined};
      return Object.fromEntries(Object.entries(out).filter(([,v])=>v!==undefined));
    };
    return {source:'GPS track. Only the field wind, where present, comes from elsewhere and says from where. course_wander_deg is the typical deviation from the average course over 5 min.',
      ...(places&&(boat.model||boat.length)?{boat:[boat.model,boat.length?boat.length+' m':''].filter(Boolean).join(', ')}:{}),legs:legs.map(one)};
  }
  // The same figures in words, for whoever does not read JSON.
  function plain(l){
    const n=(v,unit)=>v===undefined?'':v+' '+unit,some=(v,one,more=one+'s')=>v+' '+(v===1?one:more);
    return [l.from&&l.to?l.from+' to '+l.to:'',l.left_utc?'left '+l.left_utc.replace('T',' ')+' UTC':'',n(l.distance_nm,'NM'),l.passage_min?Math.floor(l.passage_min/60)+' h '+String(l.passage_min%60).padStart(2,'0')+' min':'',
      l.average_under_way_kn===undefined?'':'average '+l.average_under_way_kn+' kn',l.best_mile_kn===undefined?'':'best mile '+l.best_mile_kn+' kn',l.stops?some(l.stops.length,'stop'):'',l.night_min?l.night_min+' min at night':'',
      l.changes_of_course?some(l.changes_of_course.count,'change of course','changes of course')+(l.changes_of_course.measured.length?', '+l.changes_of_course.measured.length+' with their speed':''):'',l.wind?'wind from '+l.wind.from+', '+some(l.wind.possible_tacks,'tack')+' and '+some(l.wind.possible_gybes,'gybe'):'',l.what_stands_out?some(l.what_stands_out.length,'conclusion')+' from the rules':''].filter(Boolean).join(', ')+'.';
  }
  function lines(text){
    return text.split('\n').map(t=>t.trim()).filter(Boolean).map(t=>{
      const list=/^[-*•]\s+(.*)/.exec(t),head=/^#+\s*(.*)/.exec(t),clean=s=>s.replace(/\*\*|__|`/g,'').trim();
      if(list)return ['li',clean(list[1])];
      const s=clean(head?head[1]:t);
      return head||s.length<70&&s.endsWith(':')?['h',s.replace(/:$/,'')]:['p',s];
    });
  }

  // This browser's settings and answers, for this account only. ----------------------------------
  const EMPTY=()=>({keys:{},models:{},answers:{},pending:{},tried:{}});
  const slot=()=>'deckfin.ai.'+user.email;
  const read=()=>{try{const v=JSON.parse(localStorage.getItem(slot()));if(!v||typeof v!=='object')return EMPTY();
    const s={...EMPTY(),...v};
    // Whatever has an answer was analysed, also after that answer had to make room.
    for(const [k,a] of Object.entries(s.answers))s.tried[k]??={at:a.at||0,why:''};
    return s;
  }catch{return EMPTY()}};
  // When the browser is full, the oldest conversations make room for the one being kept.
  function write(v,keep){
    for(;;){
      try{localStorage.setItem(slot(),JSON.stringify(v));return true}catch{}
      const old=Object.entries(v.answers).filter(([k])=>k!==keep).sort((a,b)=>a[1].at-b[1].at)[0];if(!old)return false;
      delete v.answers[old[0]];
    }
  }
  const provider=()=>{const s=read();return PROVIDERS[s.provider]?s.provider:'anthropic'};
  const ready=()=>{const s=read(),p=provider();return !!(s.keys[p]&&s.models[p])};
  const chosen=()=>{const s=read(),p=provider();return s.models[p]?.name||''};

  // Account ---------------------------------------------------------------------------------------
  const note=t=>{$('aiNote').textContent=t instanceof Error?t.message:t};
  function settings(message=''){
    if(!user||archive)return;
    const s=read(),p=provider(),saved=!!s.keys[p];
    $('aiProvider').value=p;$('aiKey').value='';$('aiKeyRow').hidden=saved;$('aiSaved').hidden=$('aiAutoRow').hidden=!saved;$('aiAuto').checked=s.auto!==false;
    $('aiKeyTail').textContent=saved?'Key ending in '+s.keys[p].slice(-4)+', kept in this browser':'';
    $('aiGetKey').href=PROVIDERS[p][1];$('aiGetKey').textContent='Get a key from '+PROVIDERS[p][0];
    const m=s.models[p];$('aiModelRow').hidden=!saved;
    if(saved&&m&&![...$('aiModel').options].some(o=>o.value===m.id))$('aiModel').replaceChildren(new Option(m.name,m.id));
    if(m)$('aiModel').value=m.id;
    note(message);
  }
  async function models(p,key){
    const r=await api('ai-models',{account:user.email,provider:p,key});
    if(!r.models.length)throw Error('This key has no model that can answer in text.');
    if(provider()!==p)return;
    const had=read().models[p]?.id,id=r.models.some(m=>m.id===had)?had:r.suggested;
    $('aiModel').replaceChildren(...r.models.map(m=>new Option(m.name,m.id)));
    const s=read();s.models[p]={id,name:r.models.find(m=>m.id===id).name};
    if(!write(s))throw Error('This browser does not allow saving. Leave private browsing and try again.');
  }
  async function saveKey(e){
    e.preventDefault();
    const p=provider(),key=$('aiKey').value.trim();
    if(!/^[\x21-\x7e]{16,400}$/.test(key))return note('This does not look like an API key.');
    $('aiForm').inert=true;note('Checking the key…');
    try{
      await models(p,key);
      gone=false;const s=read();s.keys[p]=key;write(s);if(provider()===p)settings('The key works. Choose a model, then open a leg or a trip and tap Ask AI.');
    }catch(err){note(err)}finally{$('aiForm').inert=false}
  }
  function forget(){
    const s=read(),p=provider();if(!confirm('Remove the '+PROVIDERS[p][0]+' key from this browser?'))return;
    delete s.keys[p];delete s.models[p];write(s);$('aiModel').replaceChildren();settings('Removed from this browser. To stop the key everywhere, delete it at '+PROVIDERS[p][0]+' too.');
  }

  // Ask -------------------------------------------------------------------------------------------
  let subject=null,gone=false;const running=new Set(),held=new Map(); // Answers this browser could not save stay until the page closes.
  const send=()=>facts(subject.legs,subject.boat,$('aiPlaces').checked);
  function preview(){
    const f=send();$('aiSent').textContent=JSON.stringify(f,null,1);
    $('aiPlain').replaceChildren(...f.legs.map((l,i)=>el('p',(f.legs.length>1?'Leg '+(i+1)+': ':'')+plain(l))));
  }
  // The analysis and the questions after it. Answers from before conversations are its first part.
  function talk(id){const v=held.get(id)||read().answers[id];return !v?[]:v.turns||[{question:'',...v}]}
  const IDEAS={leg:['Where did I lose the most speed?','What should I practise next?','How were my turns?'],trip:['Which leg was sailed best, and why?','What should I practise next?','Where did I lose the most time?']};
  function open(s){
    subject=s;const id=s.id;
    $('aiFor').textContent=s.name;$('aiQuestion').value='';$('aiPlaces').checked=false;
    $('aiLanguage').value=read().language||(/^ro/.test(navigator.language||'')?'ro':'en');
    $('aiIdeas').replaceChildren(...IDEAS[id.startsWith('trip ')?'trip':'leg'].map(q=>{const b=button(q,()=>begin(q));b.type='button';return b}));
    preview();draw();$('aiDialog').showModal();
    collect();
    // Asked before the page was closed or reloaded: the answer may be waiting.
    const w=waiting(id);if(w&&!running.has(id))finish(id,w);
    else automatic();
  }
  // By itself only the first time. What failed or was lost may have been billed, so trying again is the person's choice.
  // An answer asked for before a reload is fetched for its own trip, whatever is open now.
  function collect(){const s=read();for(const k of Object.keys(s.pending))if(k!==subject.id&&!running.has(k)&&waiting(k))finish(k,waiting(k)).catch(msg)}
  function automatic(){
    const s=read(),id=subject.id;
    if(!ready()||running.has(id)||talk(id).length||s.auto===false||s.tried[id]||other())return;
    begin('',false,true).catch(msg);
  }
  const other=()=>{const s=read(),x=[...running].find(k=>k!==subject.id)||Object.keys(s.pending).find(k=>k!==subject.id&&waiting(k));return x?s.pending[x]?.name||'Another trip':''};
  function idle(){
    const s=read(),was=s.tried[subject.id],wait=other();
    if(wait)return 'The analysis of '+wait+' is still running. This one can start after it.';
    return was&&!talk(subject.id).length?(was.why||'This was analysed before, but the answer is no longer kept in this browser.')+' Tap Analyse to ask again. The provider bills it again.':'';
  }
  function draw(){
    if(!subject)return;
    const id=subject.id,has=ready(),busy=running.has(id),turns=talk(id);
    $('aiSetup').hidden=has;$('askForm').hidden=!has;$('aiUsing').textContent=has?PROVIDERS[provider()][0]+' · '+chosen():'';
    $('askAi').disabled=busy;$('askAi').textContent=busy?'Thinking…':turns.length?'Ask':'Analyse';$('aiAskLabel').textContent=turns.length?'Ask about it':'Your question, if you have one';
    $('aiIdeas').hidden=busy||!turns.length;$('aiAgain').hidden=!turns.length||busy;
    $('aiState').textContent=busy?(turns.length?'Thinking about your question…':'Analysing. This can take a minute or two.')+' You can close this window; the answer waits here.':idle();
    const box=$('aiTalk');box.replaceChildren(...turns.map((t,i)=>{
      const part=el('section','','aiTurn');if(t.question)part.append(el('p',t.question,'aiAsked'));
      let list=null;
      for(const [kind,text] of lines(t.text)){
        if(kind==='li'){if(!list){list=el('ul','');part.append(list)}list.append(el('li',text));continue}
        list=null;part.append(el(kind==='h'?'h3':'p',text));
      }
      if(t.cut)part.append(el('p','The answer was cut short by its length limit.','hint'));
      const count=t.read!==null&&t.wrote!==null?' · '+(t.read+t.wrote).toLocaleString('en-US')+' tokens':'';
      part.append(el('p',i?t.model+count:'Written by '+t.model+' on '+date(t.at)+' from calculated figures'+count+'. It can be wrong. Not for navigation.','hint'));return part;
    }));
  }
  const start=e=>{e.preventDefault();return begin($('aiQuestion').value.trim())};
  async function begin(question,fresh=false,alone=false){
    const s=read(),p=provider(),id=subject.id,language=$('aiLanguage').value;
    if(running.has(id)||!ready())return;
    // Asked already in another tab or before a reload: wait for that answer first.
    const asked=waiting(id);if(asked)return finish(id,asked);
    const before=fresh?[]:talk(id);if(before.length&&!question){$('aiQuestion').focus();return}
    // The number is chosen here and kept first. If the reply gets lost, the same answer is found again, not paid twice.
    const job=crypto.randomUUID(),w={job,question,fresh,name:subject.name,at:Date.now(),before:s.tried[id]||null};s.language=language;s.pending[id]=w;s.tried[id]={at:Date.now(),why:''};
    s.tried=Object.fromEntries(Object.entries(s.tried).sort((a,b)=>b[1].at-a[1].at).slice(0,300));
    // Without room for its number a lost answer would be paid again. Then only a tap starts one.
    if(!write(s,id)&&alone){$('aiState').textContent='This browser has no room to keep an answer. Tap Analyse to get one for as long as the page is open.';return}
    // The first analysis and the latest questions; what lies between makes no difference to the next one.
    const history=before.length>6?[before[0],...before.slice(-5)]:before;
    await finish(id,w,()=>api('ai-start',{account:user.email,job,provider:p,key:s.keys[p],model:s.models[p].id,facts:send(),question,language,history:history.map(t=>({question:t.question,answer:t.text}))}));
  }
  const waiting=id=>{const w=read().pending[id];return w&&Date.now()-w.at<1200000?w:null};
  async function finish(id,w,begin){
    const job=w.job;
    running.add(id);draw();let error='',over=true;
    try{
      let lost=null;
      if(begin)try{await begin()}catch(err){lost=err}
      await wait(id,w,lost);
      if(subject?.id===id&&$('aiQuestion').value.trim()===(w.question||''))$('aiQuestion').value='';
      if(held.has(id))error='The answer is kept only until you close the page: this browser has no room for it.';
    }catch(err){error=err.message;over=!err.later}
    running.delete(id);if(gone)return;
    const s=read();
    if(over&&s.pending[id]?.job===job){
      delete s.pending[id];
      // Refused because another one is running: nothing was asked, so nothing was tried.
      if(/still running|Several analyses/.test(error)){if(w.before)s.tried[id]=w.before;else delete s.tried[id]}else if(s.tried[id]&&!talk(id).length)s.tried[id].why=error;
      write(s,id);
    }
    if(subject?.id===id&&$('aiDialog').open){draw();if(error)$('aiState').textContent=error;else $('aiTalk').lastElementChild?.scrollIntoView({block:'start'})}
    else{if(error)msg(error);if(subject&&$('aiDialog').open){draw();automatic()}}
  }
  async function wait(id,w,lost){
    const job=w.job;    let missed=0;
    for(let pause=lost?0:1000;;pause=Math.min(4000,pause+500)){
      await new Promise(r=>setTimeout(r,pause));
      let r;
      // A phone that slept or lost its signal asks again.
      try{r=await api('ai-result',{account:user.email,job});missed=0}
      catch(err){
        if(/no longer here/.test(err.message))throw lost||err;
        if(gone)return;
        // The answer is still kept for a while. Opening this window again asks for it, without paying twice.
        if(/Sign in|mismatch/.test(err.message)||++missed>15)throw Object.assign(Error('No connection to your answer. It waits about 15 minutes: open this window again then.'),{later:true});
        continue;
      }
      lost=null;
      if(r.state==='running')continue;
      if(r.state==='failed')throw Error(r.error);
      if(gone)return;
      if(talk(id).some(t=>t.job===job))return; // Another tab kept it already.
      const turn={job,question:w.question||'',text:r.text,cut:r.cut,model:r.model,read:r.read,wrote:r.wrote,at:Date.now()},all=[...(w.fresh?[]:talk(id)),turn],answer={turns:all.length>20?[all[0],...all.slice(-19)]:all,at:Date.now()},s=read();
      s.answers[id]=answer;s.answers=Object.fromEntries(Object.entries(s.answers).sort((a,b)=>b[1].at-a[1].at).slice(0,40));
      if(write(s,id))held.delete(id);else held.set(id,answer);
      return;
    }
  }
  function mount(){
    $('aiProvider').onchange=()=>{const s=read();s.provider=$('aiProvider').value;write(s);$('aiModel').replaceChildren();settings();if(s.keys[s.provider])models(s.provider,s.keys[s.provider]).then(()=>settings(),note)};
    $('aiForm').onsubmit=e=>saveKey(e).catch(note);$('aiForget').onclick=forget;
    $('aiModel').onchange=()=>{const s=read(),o=$('aiModel').selectedOptions[0];s.models[provider()]={id:o.value,name:o.text};write(s);note('Using '+o.text+'.')};
    $('aiRefresh').onclick=()=>{const s=read(),p=provider();note('Asking for the models…');models(p,s.keys[p]).then(()=>settings('Up to date.'),note)};
    $('askForm').onsubmit=e=>start(e).catch(msg);$('aiPlaces').onchange=preview;
    $('aiAgain').onclick=()=>{if(confirm('Start a new analysis? The answers so far are replaced once it is ready.'))return begin('',true).catch(msg)};
    $('aiAuto').onchange=()=>{const s=read();s.auto=$('aiAuto').checked;if(!write(s)){$('aiAuto').checked=!s.auto;note('This browser has no room to remember that.')}};
    $('closeAi').onclick=()=>$('aiDialog').close();
    $('aiToAccount').onclick=$('aiChange').onclick=()=>{$('aiDialog').close();Shell.account();$('aiBox').open=true;$('aiBox').scrollIntoView({block:'start'})};
  }
  // Signing out leaves nothing of the key behind on a shared computer.
  const signOut=()=>{gone=true;held.clear();try{localStorage.removeItem(slot())}catch{}};
  const busy=()=>running.size>0||$('aiDialog').open;
  return {mount,settings,open,facts,plain,lines,signOut,ready,busy};
})();
if(typeof module!=='undefined')module.exports=Ai;

;
'use strict';
// Any map over the whole screen, and back. It stays the same map: the drawing follows the new size.
const BigMap=(()=>{
  const FRAMES=['map','atlasMap','routeFrame','passportWorld'];
  let open=null,button=null,behind=[],own=false;
  function set(frame){
    if(open===frame)return;
    const before=open;open=frame;
    for(const f of [before,frame])if(f){
      const on=f===frame,b=f.querySelector('.bigMap');
      f.classList.toggle('big',on);Icon.on(b,on?'close':'full');b.setAttribute('aria-label',on?'Close the full-size map':'Show the map full size');b.setAttribute('aria-pressed',on);
      if(f.id==='map')$('playBar').classList.toggle('bigBar',on);
    }
    // Nothing behind the map takes the focus. Windows opened from it still do.
    for(const n of behind)n.removeAttribute('inert');behind=[];
    if(frame){
      const keep=[frame,...(frame.id==='map'?[$('playBar')]:[])];
      for(let n=frame;n.parentElement&&n!==document.body;n=n.parentElement)for(const x of n.parentElement.children)if(x!==n&&!x.matches('dialog,script,style')&&!x.hasAttribute('inert')&&!keep.some(k=>x.contains(k))){x.setAttribute('inert','');behind.push(x)}
    }
    document.body.classList.toggle('mapOpen',!!frame);
    if([before,frame].some(f=>f?.id==='routeFrame'))Route.refit();
    (frame?frame.querySelector('.bigMap'):button)?.focus({preventScroll:true});
  }
  // Opening is a step of its own, so Back closes the map also on the first page of a tab.
  function show(frame){button=frame.querySelector('.bigMap');set(frame);history.pushState({...history.state,map:true},'')}
  function close(step=true){if(!open)return;set(null);if(step&&history.state?.map){own=true;history.back()}}
  // True when the browser's step was only about the map.
  function stepped(){if(own){own=false;return true}if(open){set(null);return true}return false}
  function mount(){
    for(const id of FRAMES){
      const f=$(id);if(!f)continue;
      let tools=f.querySelector('.tools');if(!tools){tools=el('div','','tools');f.append(tools)}
      const b=el('button','','bigMap');b.type='button';Icon.on(b,'full');b.setAttribute('aria-label','Show the map full size');b.setAttribute('aria-pressed','false');
      b.onclick=()=>{if(open)close();else show(f)};tools.append(b);
      // One button for what lies on the map. The choices stay out of the way until then.
      const box=f.querySelector('.basemap');if(!box)continue;
      const l=el('button','','layersButton');l.type='button';Icon.on(l,'layers');l.setAttribute('aria-label','Layers of the map');l.title='Layers';l.setAttribute('aria-expanded','false');
      const layers=on=>{f.classList.toggle('layersOpen',on);l.setAttribute('aria-expanded',String(on))};
      l.onclick=()=>layers(!f.classList.contains('layersOpen'));tools.prepend(l);
      document.addEventListener('pointerdown',e=>{if(!box.contains(e.target)&&!l.contains(e.target))layers(false)});
      f.addEventListener('keydown',e=>{if(e.key==='Escape'&&f.classList.contains('layersOpen')){e.stopPropagation();layers(false);l.focus()}});
    }
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open&&!document.querySelector('dialog[open]')){e.preventDefault();close()}});
  }
  // On a page one finger scrolls past the map and two move it. Full size, one finger is enough. A mouse always moves it.
  const full=canvas=>!!open&&open.contains(canvas);
  function share(canvas,holds=()=>false){
    const stop=e=>{if(e.cancelable&&(e.touches.length>1||holds()))e.preventDefault()};
    canvas.addEventListener('touchstart',stop,{passive:false});canvas.addEventListener('touchmove',stop,{passive:false});
  }
  const alone=(canvas,e)=>e.pointerType==='touch'&&!full(canvas);
  function hint(canvas){
    const f=canvas.parentElement;let n=f.querySelector('.twoFingers');
    if(!n){n=el('div','Use two fingers to move the map','twoFingers');n.setAttribute('aria-hidden','true');f.append(n)}
    n.classList.add('on');clearTimeout(n.timer);n.timer=setTimeout(()=>n.classList.remove('on'),1500);
  }
  function hands(canvas,{pan,zoom,up}){
    const at=new Map();let spread=0,across=0;
    const wide=()=>{const [a,b]=[...at.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])};
    share(canvas);
    canvas.onpointerdown=e=>{if(e.button)return;at.set(e.pointerId,[e.clientX,e.clientY]);across=0;canvas.setPointerCapture?.(e.pointerId);if(at.size===2)spread=wide()};
    canvas.onpointermove=e=>{
      const was=at.get(e.pointerId);if(!was)return;
      at.set(e.pointerId,[e.clientX,e.clientY]);
      const dx=e.clientX-was[0],dy=e.clientY-was[1];
      if(at.size===1){if(!alone(canvas,e))return pan(dx,dy);across+=dx;if(Math.abs(across)>16)hint(canvas);return}
      if(at.size>2)return;
      pan(dx/2,dy/2);
      const now=wide();if(now>spread*1.45){spread=now;zoom(1)}else if(now<spread/1.45){spread=now;zoom(-1)}
    };
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(at.delete(e.pointerId)&&!at.size)up?.()};
  }
  return {mount,close,stepped,hands,share,alone,hint,isOpen:id=>!!open&&(!id||open.id===id)};
})();

;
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

;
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

;
'use strict';
// Reads past experience from a CSV, such as a typed RYA logbook. Nothing is guessed silently.
const PastLog=(()=>{
  const names={
    start:['date','dates','startdate','datefrom','fromdate','start'],end:['enddate','dateto','todate','end','finish'],
    boat:['boat','vessel','yacht','vesselname','boatname','yachtname','nameofvessel','nameofyacht'],boatModel:['model','type','vesseltype','boattype','yachttype','class','makeandmodel','typeofvessel'],
    boatLength:['loa','loam','length','lengthm','lengthmetres','lengthoverall'],from:['from','departure','departureport','startport','portfrom'],to:['to','arrival','arrivalport','destination','endport','portto'],
    voyage:['voyage','leg','passage','route','detailsofvoyage','voyagedetails','area','detailsofpassage'],role:['role','capacity','rank','position','roleonboard'],
    days:['days','seadays','daysonboard','daysaboard','noofdays','numberofdays','daysatsea'],miles:['miles','nm','distance','distancenm','nauticalmiles','logged','distancelogged','distancesailed','milesonboard','loggednm','confirmednm'],
    planned:['planned','plannednm','passagelength'],night:['night','nighthours','hoursatnight','nighthrs'],tidal:['tidal','tidalwaters'],overnight:['overnight','overnightpassage'],passageOnly:['passageonly'],passageNM:['passagenm'],small:['under24m','small'],instructor:['instructor','instructors','instructorname','nameofinstructor'],skipperName:['skipper','skippername','skippersname','nameofskipper'],crewNames:['crewnames','crewmembers','namesofcrew'],notes:['notes','remarks','comments','reflections']
  };
  const columns=['Start date','End date','Boat','Model','LOA m','From','To','Role','Days','Miles','Planned NM','Night hours','Tidal','Overnight','Notes','Instructor','Skipper name','Crew names'];
  const template=columns.join(',')+'\r\n2019-07-06,2019-07-13,Example boat,Bavaria 40,12.2,Split,Vis,Crew,7,145,0,4,no,no,Delete this example row,,Example Skipper,First Person; Second Person\r\n';
  const prompt=`Convert my sailing logbook into one CSV file. I will give you photos, scans or text of the pages.

Return only the CSV in a code block, with exactly this header row:
${columns.join(',')}

One row per trip or logbook line. Rules:
- Start date, End date: YYYY-MM-DD. The logbook writes the day first (06/07/19 is 6 July 2019). One-day sails have the same start and end.
- Boat, Model: the boat's name, then its make or type. LOA m: length in metres, number only. Convert feet (1 ft = 0.3048 m).
- From, To: ports. For a round trip repeat the port. Put stops in Notes.
- Role: exactly one of Crew, Watch leader, Skipper. Use Watch leader for mate. Use Crew when it is not stated.
- Days: whole days on board as written. Miles: nautical miles logged, number with a dot for decimals and no thousands separator.
- Planned NM: only if the page gives the length of a single passage, otherwise 0.
- Night hours: number, 0 if not stated. Tidal, Overnight: yes or no. Use no when it is not stated.
- Notes: anything else worth keeping, up to 1500 characters.
- Instructor, Skipper name, Crew names: other people on board as written, without me. Separate several names with a semicolon. Leave empty when they are not named.
- Put a value in double quotes if it contains a comma, a quote or a line break. Double any quote inside it.
- Never invent or estimate a value. Leave text cells empty and use 0 for numbers that are missing.
- Skip totals, page headings and lines carried forward. Keep every other line, in date order, at most 500 rows.

Example row:
2019-07-06,2019-07-13,Example boat,Bavaria 40,12.2,Split,Vis,Crew,7,145,0,4,no,no,"Stops at Hvar, Korcula",,John Example,Ana Example; Mihai Example

After the CSV, list every value you could not read with certainty, with its date, so I can check it.`;
  function table(text){
    text=text.replace(/^\ufeff/,'');
    const head=text.split(/\r?\n/,1)[0],mark=[';','\t',','].map(d=>[d,head.split(d).length]).sort((a,b)=>b[1]-a[1])[0][0];
    const rows=[];let row=[],cell='',quoted=false;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=c}
      else if(c==='"'&&!cell.trim()){quoted=true;cell=''}
      else if(c===mark){row.push(cell);cell=''}
      else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}
      else cell+=c;
    }
    if(quoted)throw Error('A quoted cell is not closed.');
    if(cell||row.length){row.push(cell);rows.push(row)}
    return rows.filter(r=>r.some(v=>v.trim())).map(r=>r.map(v=>v.trim()));
  }
  function day(text,now=new Date()){
    let y,m,d,found=/^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
    if(found)[y,m,d]=found.slice(1).map(Number);
    else if(found=/^(\d{1,2})[\/. -](\d{1,2})[\/. -](\d{4}|\d{2})$/.exec(text)){
      [d,m,y]=found.slice(1).map(Number); // Day first, as in an RYA logbook.
      if(found[3].length===2)y+=y+2000>now.getUTCFullYear()+1?1900:2000;
    }else return null;
    if(found[0].includes('-')&&found[1].length<4&&found[3].length===2)return null; // 19-07-06 can be read two ways.
    const t=new Date(Date.UTC(y,m-1,d));
    return y>=1950&&t.getUTCMonth()===m-1&&t.getUTCDate()===d?t.toISOString().slice(0,10):null;
  }
  function amount(text){
    if(!text)return 0;
    let t=text.replace(/\s*(nm|miles|m|hrs?|hours|days?)\.?$/i,'').trim();
    t=/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)?t.replaceAll(',',''):t.replace(',','.');
    return /^\d+(\.\d+)?$/.test(t)?Number(t):NaN;
  }
  // Whole known values only. Anything else is reported, never rounded to the nearest guess.
  const flag=text=>/^(y|yes|x|t|tidal|true|1|✓|da)$/i.test(text)?true:/^(|n|no|-|0|false|nu|non-?\s?tidal)$/i.test(text)?false:null;
  const roles={Crew:['crew','crewmember','competentcrew','guest','trainee','student','deckhand','crewtrainee'],'Watch leader':['watchleader','mate','firstmate','secondmate','coskipper'],Skipper:['skipper','captain','master','skipperincharge','instructor']};
  const roleOf=text=>!text?'Crew':Object.keys(roles).find(k=>roles[k].includes(text.toLowerCase().replace(/[^a-z]/g,'')))||null;
  function read(text){
    const [head,...rows]=table(text),at={},errors=[],entries=[],ignored=[];
    if(!head)throw Error('This file is empty.');
    head.forEach((h,i)=>{
      const key=h.toLowerCase().replace(/\(.*?\)/g,'').replace(/[^a-z0-9]/g,''),k=Object.keys(names).find(k=>names[k].includes(key)&&!(k in at));
      if(k)at[k]=i;else if(h)ignored.push(h);
    });
    if(!('start' in at)||!('miles' in at))throw Error('The first row needs at least a Date and a Miles column. Use the template.');
    if(rows.length>500)throw Error('Import up to 500 trips at a time.');
    for(const r of rows)for(const k of ['start','end'])for(const m of (r[at[k]]||'').matchAll(/(?<![\d-])(\d{1,2})[\/.-](\d{1,2})[\/.-]\d{2,4}(?!\d)/g))if(+m[2]>12&&+m[1]<=12)throw Error('The dates look month first ('+m[0]+'). Nothing was read. Change them to YYYY-MM-DD.');
    rows.forEach((r,i)=>{
      const v=k=>k in at?r[at[k]]||'':'',bad=[],range=v('start').split(/\s+(?:-|–|to)\s+|\s*–\s*/i);
      if(r.slice(head.length).some(Boolean))bad.push('it has more cells than the heading. Put values with commas in quotes');
      const start=day(range[0]),end=v('end')?day(v('end')):range[1]?day(range[1]):start;
      if(!start)bad.push('date "'+v('start')+'"');else if(!end||end<start)bad.push('end date');
      const num={};
      for(const [k,max] of [['miles',50000],['days',366],['planned',50000],['night',8784],['boatLength',200]]){num[k]=amount(v(k));if(!(num[k]>=0&&num[k]<=max)||k==='days'&&!Number.isInteger(num[k]))bad.push(k+' "'+v(k)+'"')}
      for(const k of ['miles','planned'])if(/^\d{1,3}\.\d{3}\b/.test(v(k)))bad.push(k+' "'+v(k)+'" could mean thousands');
      const role=roleOf(v('role'));if(!role)bad.push('role "'+v('role')+'"');
      let from=v('from'),to=v('to'),notes=v('notes');
      if(v('voyage')&&!from&&!to){const p=v('voyage').split(/\s+(?:-|–|to)\s+|\s*–\s*/i);if(p.length===2)[from,to]=p;else notes=[v('voyage'),notes].filter(Boolean).join('\n')}
      const row={start,end,boat:v('boat'),boatModel:v('boatModel'),boatLength:num.boatLength,from,to,role,days:num.days,miles:num.miles,planned:num.planned,night:num.night,tidal:flag(v('tidal')),overnight:flag(v('overnight')),small:flag(v('small'))===true||num.boatLength>0&&num.boatLength<24,notes,separate:false,page:null};
      const only=flag(v('passageOnly'));
      if(only===null||(!only&&v('passageNM')))bad.push('Passage only');
      if(only){
        row.passageOnly=true;
        if(v('passageNM'))row.miles=amount(v('passageNM'));
        if(!(row.miles>=0&&row.miles<=50000)||!(row.miles||row.planned))bad.push('passage distance');
      }
      for(const k of ['instructor','skipperName','crewNames'])if(flag(v(k))!==null&&v(k))bad.push(k==='skipperName'?'the Skipper column holds yes/no. Put your role in Role, names in Skipper name':k+' holds yes/no instead of names');
      row.crew=[['instructor','Instructor'],['skipperName','Skipper'],['crewNames','Crew']].flatMap(([k,role])=>v(k).split(/[;\n]/).map(n=>n.trim()).filter(Boolean).map(name=>({name,role}))).filter((p,i,all)=>all.findIndex(x=>x.name.toLowerCase()===p.name.toLowerCase())===i);
      if(row.crew.length>30||row.crew.some(p=>p.name.length>100))bad.push('the people aboard');
      for(const k of ['boat','boatModel','from','to'])if(row[k].length>100)bad.push(k+' is too long');
      for(const k of ['tidal','overnight'])if(row[k]===null)bad.push(k+' "'+v(k)+'"');
      if(notes.length>1500)bad.push('notes are too long');
      if(bad.length)errors.push('Row '+(i+2)+': check '+bad.join(', '));else entries.push(row);
    });
    return {entries,errors,noDays:entries.filter(e=>!e.days).length,noMiles:entries.filter(e=>!e.miles).length,named:entries.filter(e=>e.crew.length).length,ignored};
  }
  return {read,table,day,template,prompt,columns};
})();
if(typeof module!=='undefined')module.exports=PastLog;

;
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

;
'use strict';
// Photos of a past trip. They stand on its card in the logbook and, like the trip itself, only its owner ever sees them.
const TripPhotos=(()=>{
  const src=(id,size='full')=>'api/trip-photo?'+new URLSearchParams({id,size});
  // A service of the previous release does not know these photos. Then nothing is offered that could not be kept.
  const known=()=>Array.isArray(Passport.data()?.tripPhotos);
  const of=trip=>known()?Passport.data().tripPhotos.filter(p=>p.trip===trip):[];
  const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const count=n=>n+(n===1?' photo':' photos');
  // What the service says when asking again cannot help: the rest of a batch is not sent after it.
  const FINAL=['This trip has reached its limit of photos','Your photo storage is full','Photo storage is full','Trip not found','Sign in required','Account mismatch'];
  const PAUSE='Too many photos at once. Try again in a minute.';
  let adding=false,told=null,picker=null,target=null,view=null,open=null,removing=false,removed=0,inside=null,part=null,covering=false,asked=false;
  // A logged trip can stand in two places: on its card in the Logbook and inside the trip sailed on it. The one in sight is meant.
  const boxes=trip=>[...document.querySelectorAll('.tripPhotos')].filter(n=>n.dataset.trip===trip);
  const boxOf=trip=>boxes(trip).find(n=>n.offsetParent)||boxes(trip)[0];
  // What is going on is said on the card it belongs to, in a place a screen reader hears. The logbook is drawn again
  // after every change, so the words are kept here and put back.
  function say(trip,text){told={trip,text};for(const b of boxes(trip))b.querySelector('[role=status]').textContent=text}
  const lock=on=>{for(const b of document.querySelectorAll('.addShots'))b.disabled=on};
  // add: this line takes new photos. caption: whose photos these are, when a card holds more than one line with photos.
  // room: the trip around it, when the strip stands inside one. Its owner can take a cover from here.
  function strip(l,add=true,caption='',room=null){
    const box=el('div','','tripPhotos'),list=of(l.leg),line=el('span',told?.trip===l.leg?told.text:'','hint');
    box.dataset.trip=l.leg;line.setAttribute('role','status');
    if(caption)box.append(el('small',caption,'hint'));
    if(list.length){
      const grid=el('div','','tripShots');
      grid.append(...list.map((p,i)=>{
        const b=button('',()=>{inside=room;show(l.leg,p.id)}),img=el('img','');
        img.src=src(p.id,'thumb');img.alt='';img.loading='lazy';b.dataset.photo=p.id;b.setAttribute('aria-label','Open photo '+(i+1)+' of '+list.length);b.append(img);return b;
      }));
      box.append(grid);
    }
    if(add){const more=button(list.length?'Add photos':'+ Add photos',()=>pick(l.leg));more.disabled=adding;more.className='addShots';box.append(more)}
    box.append(line);return box;
  }
  function pick(trip){
    if(!picker){
      picker=el('input','');picker.type='file';picker.accept='image/jpeg,image/png,image/webp';picker.multiple=true;picker.hidden=true;picker.dataset.for='tripPhotos';
      picker.onchange=e=>{const files=[...e.target.files];e.target.value='';if(files.length&&target)add(target,files).catch(msg)};
      document.body.append(picker);
    }
    // What was said about the batch before belongs to the batch before.
    if(told){const old=told.trip;told=null;say(old,'');told=null}
    target=trip;picker.click();
  }
  async function add(trip,files){
    if(adding)return;
    adding=true;lock(true);
    const failed=[];let added=0,here=0,tried=0;
    try{
      for(const file of files){
        tried++;say(trip,'Adding photo '+tried+' of '+files.length+'…');
        try{
          // Capture data sits at the start of the file. When the photo was taken only sets its place among the others,
          // so a camera clock without a zone is good enough.
          let meta={utc:null,local:null};
          try{meta=PhotoMeta.parse(await file.slice(0,262144).arrayBuffer())}catch{}
          const at=meta.utc??meta.local,image=await Gallery.prepare(file),body={digest:image.digest,trip,taken:at>=946684800000&&at<=4102444800000?Math.round(at):null};
          // The service takes so many photos a minute, across everything this person adds. A long batch waits and goes on.
          for(let waited=0;;waited++){
            try{if(await Gallery.post('trip-photo-upload',body,image))added++;else here++;break}
            catch(err){
              if(err.message!==PAUSE||waited>=6)throw err;
              say(trip,'A short pause, then on with photo '+tried+' of '+files.length+'…');
              await new Promise(done=>setTimeout(done,me.retryAfter));
            }
          }
        }catch(err){
          failed.push(file.name+': '+err.message);
          if(FINAL.includes(err.message))break;
        }
      }
    }finally{adding=false}
    const left=files.length-tried,text=[count(added)+' added.',here?here+' already here.':'',
      failed.length?'Not added: '+failed.slice(0,3).join('; ')+(failed.length>3?' and '+(failed.length-3)+' more':'')+'.':'',
      left?left+' not tried.':'',failed.length?'':'Only you can see them.'].filter(Boolean).join(' ');
    // The card is drawn again with an empty line and the result is written into it afterwards: a screen reader
    // announces words that change in a place it already knows, not a place that arrives with its words.
    told=null;
    const before=document.activeElement;
    try{await Passport.reload()}
    catch(err){lock(false);say(trip,text+' The logbook could not be read again ('+err.message+'). Reload the page to see them.');return}
    lock(false);say(trip,text);
    // The button that was pressed was drawn again, so the place in the page would be lost.
    if(!before?.isConnected||before===document.body)boxOf(trip)?.querySelector('.addShots')?.focus();
  }
  // One photo, large, with the way to its neighbours on the same trip.
  function viewer(){
    if(view)return view;
    const d=el('dialog','','sheet wide tripView'),img=el('img',''),line=el('p','','hint'),bar=el('div','','actions'),note=el('p','','hint'),err=el('p','');
    d.setAttribute('aria-label','Photo of this trip');img.alt='Photo of this trip';note.setAttribute('role','status');err.setAttribute('role','alert');
    const prev=button('Previous',()=>step(-1)),next=button('Next',()=>step(1)),cover=button('Use as cover',()=>coverOpen()),remove=button('Remove photo',()=>removeOpen()),close=button('Close',()=>d.close());
    for(const b of [prev,next,cover,remove,close])b.type='button';
    bar.append(prev,next,cover,remove,close);d.append(img,line,bar,note,err);
    // With Alt, Ctrl or Cmd an arrow belongs to the browser: back and forward.
    d.addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;if(e.key==='ArrowLeft')step(-1);else if(e.key==='ArrowRight')step(1)});
    d.addEventListener('close',()=>{
      const trip=open?.trip,id=open?.id,gone=removed;open=null;removed=0;inside=null;img.removeAttribute('src');note.textContent=err.textContent='';
      if(!trip)return;
      // Said on the card now that it can be heard again, and the place in the page goes back to it.
      if(gone)say(trip,count(gone)+' removed.');
      const box=boxOf(trip);(box?.querySelector('[data-photo="'+id+'"]')||box?.querySelector('.addShots')||box?.closest('details')?.querySelector('summary'))?.focus();
    });
    document.body.append(d);
    return view={d,img,line,prev,next,cover,remove,close,note,err};
  }
  function show(trip,id){
    const v=viewer(),list=of(trip),i=list.findIndex(p=>p.id===id);
    if(i<0){if(v.d.open)v.d.close();return}
    const fresh=!v.d.open;
    open={trip,id};v.img.src=src(id);v.err.textContent='';v.cover.hidden=!inside;
    v.line.textContent=(i+1)+' of '+list.length+(list[i].taken?' · '+date.format(list[i].taken):'');
    // A button that goes grey while it holds the keyboard would take the arrow keys with it.
    for(const [b,off] of [[v.prev,i===0],[v.next,i===list.length-1]]){if(off&&document.activeElement===b)v.close.focus();b.disabled=off}
    if(fresh){v.note.textContent='';v.d.showModal();v.close.focus()}
  }
  function step(by){
    if(!open||removing||covering)return;
    const list=of(open.trip),next=list[list.findIndex(p=>p.id===open.id)+by];
    if(next)show(open.trip,next.id);
  }
  async function removeOpen(){
    if(!open||removing||!confirm('Remove this photo from the trip? This cannot be undone.'))return;
    const {trip,id}=open,list=of(trip),i=list.findIndex(p=>p.id===id),near=list[i+1]||list[i-1];
    // The person may close the viewer before the answer comes. Then nothing opens again by itself.
    const looking=()=>open?.trip===trip&&open.id===id;
    removing=true;view.remove.disabled=true;view.note.textContent=view.err.textContent='';
    try{
      await Passport.send('trip-photo-delete',{id});
      if(!looking()){say(trip,'Photo removed.');return}
      removed++;
      if(near){show(trip,near.id);view.note.textContent='Photo removed.'}else view.d.close();
    }catch(err){if(looking())view.err.textContent=err.message;else say(trip,'Photo not removed: '+err.message)}
    finally{removing=false;view.remove.disabled=false}
  }
  // A cover is seen by everyone with access to the trip, so the photo is placed there as a shared one. Said before, not after.
  async function coverOpen(){
    if(!open||!inside||removing||covering)return;
    const {trip,id}=open,room=inside,looking=()=>open?.trip===trip&&open.id===id;
    // The trip named in the question is the trip that gets the photo, or nothing is sent.
    const same=()=>String(Together.room()?.id)===String(room.id)&&Together.room().access==='owner';
    if(!same()){view.d.close();return}
    if(!confirm('Use this photo as the cover of '+room.name+'? Everyone with access to the trip will see it.')||!same())return;
    covering=true;view.cover.disabled=true;view.note.textContent=view.err.textContent='';
    try{
      await Together.act('trip-photo-cover',{photo:id});
      if(looking())view.note.textContent='This photo is now the cover. It is shared in the trip.';else say(trip,'The cover of '+room.name+' was changed.');
    }catch(err){
      // A service of the release before this one does not know the request.
      const text=/^not found$/i.test(err.message)?'The cover cannot be set from here yet. Try again in a minute.':err.message;
      if(looking())view.err.textContent=text;else say(trip,'Cover not changed: '+text);
    }
    finally{covering=false;view.cover.disabled=false}
  }
  // Inside a trip sailed on a logged trip: the photos of that logged trip, under Memories. Only for the owner of both,
  // since nobody else may know of them. Drawn again whenever the trip or the logbook is.
  function inRoom(room=part?.room){
    const list=$('memoryList');
    if(!list)return;
    if(!part){
      const box=el('section','','roomLogbook'),head=el('h3','From your logbook'),note=el('p','Only you can see these. They belong to the trip you logged, not to the shared trip.','hint'),body=el('div','');
      box.hidden=true;box.append(head,note,body);list.after(box);part={box,body,room:null};
    }
    part.room=room||null;
    // The logbook may not have been read yet: ask once, and the answer draws this part.
    if(room?.access==='owner'&&!Passport.data()&&!asked){asked=true;Passport.load().catch(()=>{asked=false})}
    const legs=room?.access==='owner'&&known()?Passport.data().legs:[];
    const ids=new Set(legs.filter(l=>l.covered&&l.own&&l.adventure&&String(l.adventure.id)===String(room.id)).map(l=>l.covered));
    const lines=legs.filter(l=>l.past&&ids.has(l.leg));
    part.box.hidden=!lines.length;
    part.body.replaceChildren(...lines.map(l=>strip(l,true,lines.length>1?l.title:'',{id:room.id,name:room.name})));
  }
  const me={strip,known,inRoom,count:trip=>of(trip).length,busy:()=>adding||removing||covering||!!view?.d.open,retryAfter:12000};
  return me;
})();

;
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

;
'use strict';
const $=id=>document.getElementById(id);
// During a release this script can meet the previous page. What that page lacks gets a hidden stand-in, so all else works.
{
  const box=el('div','');box.hidden=true;
  for(const [id,tag] of Object.entries({newMemory:'button',editLog:'button',logView:'div',routeEdit:'button',roomScene:'div',legChips:'div',sharedPlans:'section',sharedAhead:'div',expenseAsk:'span',expenseSelfSave:'button',whenLabel:'label',whenNote:'p',ownerNameLabel:'label',authEyebrow:'div',passwordForm:'form',passwordNote:'p',signOutOthers:'button',nowSpeed:'b',nowCourse:'b',nowPoint:'small',nowTime:'b',nowMiles:'b',stripAt:'i',goalTitle:'h3',goalLevel:'select',goalCourseRow:'label',goalCourse:'input',goalNote:'span',goalSource:'a',passageBox:'details',pastMore:'details',groupSingles:'button',roomSchool:'p',moreSchool:'button',schoolRecord:'section',schoolRecordBody:'div'}))if(!$(id)){const n=el(tag,'');n.id=id;box.append(n)}
  if($('photoPick')&&!$('photoPick').elements.when){const when=el('select','');when.name='when';when.setAttribute('form','photoPick');box.append(when)}
  if(box.children.length){document.body.append(box);setTimeout(()=>msg('Deckfin was updated. Reload the page to get the new version.'))}
}
let invite=new URLSearchParams(location.hash.slice(1)).get('invite'),joining=new URLSearchParams(location.hash.slice(1)).get('join'),schooling=new URLSearchParams(location.hash.slice(1)).get('school'),newAccount=true, user, trips=[],points=[],current=null,seq=0;
if(invite){history.replaceState(null,'',location.pathname);$('authTitle').textContent='Accept your invitation.';$('authCopy').textContent='Choose your account email and password (at least 12 characters).';$('authButton').textContent='Create account';$('password').autocomplete='new-password'}
if(joining){
  let asked='';
  history.replaceState(null,'',location.pathname);
  const mode=()=>{
    $('authTitle').textContent=asked||'Join the trip.';
    $('authCopy').textContent=newAccount?'Choose your account email and password (at least 12 characters).':'Sign in to add this trip to your account.';
    $('authButton').textContent=newAccount?'Create account & join':'Sign in & join';
    $('password').autocomplete=newAccount?'new-password':'current-password';
    $('authSwitch').textContent=newAccount?'I already have an account':'I need a new account';
    $('authError').textContent='';
  };
  $('authSwitch').hidden=false;$('authSwitch').onclick=()=>{newAccount=!newAccount;mode()};mode();
  // Say who invites, and to which trip, before asking for an account.
  setTimeout(()=>api('invitation',{invite:joining}).then(i=>{
    if(!i?.trip||$('auth').hidden)return;
    asked=i.owner+' invites you to '+i.trip+'.';$('authTitle').textContent=asked;$('authEyebrow').textContent='Join the trip';
    $('doorArt')?.replaceChildren(Scene.of(i.trip));
  }).catch(e=>{if(!$('auth').hidden&&/invite/.test(e.message))$('authError').textContent='This invitation has expired or was already used. Ask for a new link.'}));
}
// A link from a sailing school: the same door, with the name of the school on it.
if(schooling){
  let asked='';
  history.replaceState(null,'',location.pathname);
  const mode=()=>{
    $('authTitle').textContent=asked||'Join the school.';
    $('authCopy').textContent=newAccount?'Choose your account email and password (at least 12 characters).':'Sign in to join the school with your account.';
    $('authButton').textContent=newAccount?'Create account & join':'Sign in & join';
    $('password').autocomplete=newAccount?'new-password':'current-password';
    $('authSwitch').textContent=newAccount?'I already have an account':'I need a new account';
    $('authError').textContent='';
  };
  $('authSwitch').hidden=false;$('authSwitch').onclick=()=>{newAccount=!newAccount;mode()};mode();
  setTimeout(()=>api('invitation',{invite:schooling}).then(i=>{
    if(!i?.school||$('auth').hidden)return;
    asked=i.school+' invites you.';$('authEyebrow').textContent='Sailing school';
    // A link that opens no account goes straight to signing in, and says why.
    if(i.opens===false){newAccount=false;$('authSwitch').hidden=true}
    mode();
    if(i.opens===false)$('authCopy').textContent='Sign in to join the school. This link needs a Deckfin account; ask the school if you do not have one.';
  }).catch(e=>{if(!$('auth').hidden&&/invite/.test(e.message))$('authError').textContent='This invitation has expired or was already used. Ask the school for a new link.'}));
}
let viewing=null;
function scoped(name,params={}){
  const q=new URLSearchParams(params);
  if(viewing)q.set('owner',viewing.id);
  return name+(q.size?'?'+q:'');
}
function leaveView(){
  Passport.rescue();
  document.body.replaceChildren();
  location.replace(location.pathname+'?view=mine');
}
async function api(name,data,keep=false){const r=await fetch('api/'+name,data===undefined?(keep?{}:{cache:'no-store'}):{method:'POST',headers:{'Content-Type':'application/json','X-Deckfin':'1'},body:JSON.stringify(data)});if(!r.ok){const e=await r.json().catch(()=>({}));if(viewing&&([401,403].includes(r.status)&&data===undefined||viewing.adventure&&e.error==='Adventure not found')){leaveView();return new Promise(()=>{})}throw Error(e.error==='Adventure not found'?'This trip was not found. It may have been taken apart.':e.error||'Request failed')}return r.json()}
// What just happened, at the foot of the screen for a while. A problem stays longer.
// As a popover it also shows above an open dialog.
function msg(e){
  const n=$('message'),lift=typeof n.showPopover==='function';
  if(lift&&n.popover!=='manual')n.popover='manual';
  const hide=()=>{n.removeAttribute('data-on');if(lift&&n.matches(':popover-open'))n.hidePopover()};
  clearTimeout(msg.timer);hide();n.onclick=hide;
  const text=e instanceof Error?e.message:e||'';
  n.textContent=text;if(!text)return;
  if(lift)n.showPopover();n.toggleAttribute('data-on',true);
  msg.timer=setTimeout(hide,e instanceof Error?14000:7000);
}
// True when someone would rather stay with voyage details that are not saved yet.
function stays(t){return !!$('logForm')?.dataset.dirty&&!same(current,t)&&!confirm('The leg details you have open are not saved. Leave them and open this leg?')}
$('doorArt')?.replaceChildren(Scene.of('Deckfin 7'));
if($('showPassword'))$('showPassword').onclick=()=>{
  const p=$('password'),on=p.type==='password';p.type=on?'text':'password';
  $('showPassword').textContent=on?'Hide password':'Show password';$('showPassword').setAttribute('aria-pressed',String(on));p.focus();
};
function el(tag,text,cls){let n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n}
function button(text,fn){let n=el('button',text);n.onclick=()=>Promise.resolve(fn()).catch(msg);return n}
$('authForm').onsubmit=async e=>{e.preventDefault();$('authError').textContent='';$('authButton').disabled=true;try{const signup=invite||((joining||schooling)&&newAccount);await api(signup?'register':'login',{email:$('email').value,password:$('password').value,invite:signup?invite||joining||schooling:null});$('password').value='';const token=joining,enrolled=!!signup&&!!schooling;invite=joining=null;if(enrolled)schooling=null;if(token&&!signup){user=await api('me');try{await Together.join(token);return}catch(err){await start();msg(err);return}}await start(signup&&!!token);if(enrolled)School.show().catch(msg)}catch(e){$('authError').textContent=e.message}finally{$('authButton').disabled=false}};
async function start(joined=false){
  user=await api('me');
  const grants=user.sharedBy||[],requested=new URLSearchParams(location.search).get('view');
  const invited=(user.adventures||[]).map(a=>({id:a.owner,adventure:a.id,name:a.name,key:Together.viewKey(a)}));
  viewing=(requested===null?grants[0]||(joined?invited[0]:null):grants.find(g=>String(g.id)===requested)||invited.find(a=>a.key===requested))||null;
  if($('workspace')&&grants.length){
    const select=$('workspace');
    select.replaceChildren(new Option('My account','mine'),...invited.map(a=>new Option('Trip · '+a.name,a.key)),...grants.map(g=>new Option(g.email+' · Read only',g.id)));
    select.value=viewing?viewing.key||String(viewing.id):'mine';
    select.onchange=()=>location.assign(location.pathname+'?view='+encodeURIComponent(select.value));
    $('workspaceLabel').hidden=false;
  }
  $('auth').hidden=true;$('dashboard').hidden=false;$('nav').hidden=false;
  $('identity').textContent=user.email;
  $('admin').hidden=!!viewing||user.role!=='admin';
  if(viewing){
    $('workspaceTitle').textContent='Shared trips';
    $('imports').hidden=$('deviceForm').hidden=$('importHint').hidden=true;
    $('deviceHint').textContent='Shared device status · Read only';
  }
  if(viewing?.adventure){
    $('workspaceTitle').textContent=viewing.name;
    $('devices').closest('.settings').hidden=$('boatCrew').hidden=true;
    document.querySelector('[data-panel="seaLog"]').hidden=true;
  }
  Passport.restore();
  if(joining){const token=joining;joining=null;Together.offer(token)}
  if(schooling){const token=schooling;schooling=null;School.offer(token)}
  try{
    await Passage.sync();
    await loadTrips();if(!viewing?.adventure)await loadDevices();
    School.load(); // Behind the rest: the trips do not wait for it.
    if(!$('admin').hidden)await admin();
    if(viewing&&!viewing.adventure)$('passportTab').hidden=true;
    // Someone who opened the Logbook, Passport, Account, the School or a leg while this was reading stays there. A shared view always opens on what was shared.
    if(viewing||$('passport').hidden&&$('settingsPage').hidden&&!School.visible()&&!Shell.chose('leg'))showOverview(true);
  }catch(e){msg(e)}
}
let legsChanged=false;
async function checkView(){
  if(!viewing)return;
  try{
    const me=await api('me');
    const open=viewing.adventure?me.adventures?.some(a=>Together.viewKey(a)===viewing.key):me.sharedBy?.some(g=>g.id===viewing.id);
    if(me.email!==user.email||!open)leaveView();
    else{
      const legs=()=>viewing.adventure?Together.trips().map(t=>t.leg).sort().join():'';
      const before=legs();
      await Passage.sync();
      if(legs()!==before)legsChanged=true;
      // Never interrupt an upload or an open editor. The next check catches up.
      if(legsChanged&&!Gallery.busy()&&!Together.busy()&&!Ai.busy()){Together.keepDraft();location.reload()}
      else await Together.refresh();
    }
  }catch(e){msg(e)}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkView()});
window.addEventListener('pageshow',e=>{if(e.persisted&&!archive)location.reload()});
$('logout').onclick=async()=>{try{Ai.signOut();await api('logout',{});location.reload()}catch(e){msg('Not signed out yet, but the API key is removed. '+e.message)}};
function signIn(action){
  const old=$('oldPassword'),fresh=$('newPassword');
  if(!old.reportValidity())return;
  if(action==='password'&&!fresh.value){fresh.focus();$('passwordNote').textContent='Enter a new password of at least 12 characters.';return}
  api(action,action==='password'?{current:old.value,password:fresh.value}:{current:old.value}).then(()=>{
    old.value=fresh.value='';$('passwordNote').textContent=(action==='password'?'Password changed. ':'')+'Every other phone and computer is signed out.';
  }).catch(e=>{$('passwordNote').textContent=e.message});
}
$('passwordForm').onsubmit=e=>{e.preventDefault();signIn('password')};$('signOutOthers').onclick=()=>signIn('sign-out-everywhere');
$('deviceForm').onsubmit=async e=>{e.preventDefault();try{const d=await api('device',{name:$('deviceName').value});$('deviceToken').textContent=d.token;$('deviceName').value='';await loadDevices()}catch(e){msg(e)}};
async function loadDevices(){$('devices').replaceChildren();for(const d of await api(scoped('devices'))){let n=el('div','','item');n.append(el('span',d.name+(d.active?' · Active':' · Revoked')));if(!viewing&&d.active)n.append(button('Revoke',async()=>{if(confirm('Revoke device access?')){await api('revoke-device',{id:d.id});await loadDevices()}}));$('devices').append(n)}}
function shareAction(u,done){
      const share=button(u.shared?'Revoke access':'Share account',async()=>{
        const prompt=u.shared?'Stop sharing with '+u.email+'?':'Let '+u.email+' read and export all current and future trips and private log entries, and see device status?';
        if(!confirm(prompt))return;
        share.disabled=true;
        try{await api('share',{id:u.id,enabled:!u.shared,account:user.email});await admin();if(done)done()}
        finally{share.disabled=false}
      });
      share.dataset.share=String(u.id);
      share.type='button';
      return share;
}
function inviteCrew(person,attach,planning=false){
  if(viewing||archive||user?.role!=='admin'||(current?.source==='local'&&!planning))return;
  const dialog=$('crewDialog'),email=$('crewEmail'),result=$('crewResult'),form=$('crewLookup');
  let generation=0;
  const reset=()=>{generation++;result.replaceChildren()};
  $('crewTitle').textContent='Invite '+(person.trim()||'crew member');
  $('closeCrew').onclick=()=>dialog.close();
  dialog.onclose=()=>{reset();email.value=''};
  email.oninput=reset;
  form.onsubmit=async event=>{
    event.preventDefault();reset();
    const id=generation,address=email.value.trim().toLowerCase();
    const info=text=>result.replaceChildren(el('p',text,'hint'));
    try{
      info('Checking accounts…');
      const data=await api('admin');
      if(id!==generation)return;
      const member=data.users.find(u=>u.email.toLowerCase()===address);
      if(member){
        if(!member.active){info('Account disabled. Check Administration.');return}
        if(member.role==='admin'){info('This is an administrator account.');return}
        info(member.shared?'This member already has read access.':'This member already has an account. No invitation needed.');
        if(!member.shared)result.append(shareAction(member,()=>info('Read access granted.')));
        return;
      }
      info(address?'No account found. Send a private registration link.':'Create a private registration link. The recipient chooses their email.');
      const create=button('Create invitation link',async()=>{
        create.disabled=true;
        try{
          const {link,crewRef}=await api('invite',{name:person.trim(),account:user.email});
          if(crewRef)attach(crewRef);
          admin().catch(msg);
          if(id!==generation)return;
          const field=el('input','');field.readOnly=true;field.value=link;field.setAttribute('aria-label','One-use invitation link');
          const copy=button('Copy link',async()=>{
            try{await navigator.clipboard.writeText(link);copy.textContent='Copied'}
            catch{field.select();copy.textContent='Copy selected link manually'}
          });
          result.replaceChildren(field,copy);
          if(address){
            const mail=el('a','Open email draft');
            mail.href='mailto:'+encodeURIComponent(address).replace('%40','@')+'?subject=Deckfin%20Cloud&body='+encodeURIComponent('Join me on Deckfin Cloud. This one-use invitation expires in 24 hours.\n\n'+link);
            result.append(mail);
          }
        }catch(e){if(id===generation)info(e.message)}
      });
      result.append(create);
    }catch(e){if(id===generation)info(e.message)}
  };
  reset();dialog.showModal();email.focus();
}
async function admin(){
  const data=await api('admin');
  Passage.updateInvites(data);
  $('members').replaceChildren();$('invites').replaceChildren();for(const u of data.users){let n=el('div','','item');n.append(el('span',u.email+' · '+u.role+(u.active?'':' · Disabled')));
    if(u.active&&u.role!=='admin'){
      const share=shareAction(u);
      if(u.shared)n.append(el('strong','Viewer · All trips and private log'));
      n.append(share,button('Disable',async()=>{if(confirm('Disable this account?')){await api('disable-user',{id:u.id});await admin()}}));
    }
    $('members').append(n)}for(const i of data.invites){let n=el('div','','item'),active=!i.used&&i.expires>Date.now()/1000;n.append(el('span',[i.name||'Unnamed invite',active?'Pending · '+new Date(i.expires*1000).toLocaleString():i.status||'Used / revoked'].join(' · ')));if(active)n.append(button('Revoke',async()=>{await api('revoke-invite',{id:i.id});$('inviteLink').replaceChildren();await admin()}));$('invites').append(n)}}
if($('reloadMembers'))$('reloadMembers').onclick=()=>admin().catch(msg);
$('invite').onclick=async()=>{try{const d=await api('invite',{account:user.email,name:$('inviteName')?.value.trim()||undefined});if($('inviteName'))$('inviteName').value='';let a=el('input','');a.readOnly=true;a.value=d.link;let copy=button('Copy invite',async()=>{await navigator.clipboard.writeText(d.link);msg('Invitation copied.')});$('inviteLink').replaceChildren(a,copy);await admin()}catch(e){msg(e)}};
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
  $('choose').onchange=()=>{const t=arrange[+$('choose').value];Shell.picked();if(stays(t)){$('choose').value=String(arrange.findIndex(x=>same(x,current)));return}return select(t).catch(msg)};
}
async function loadTrips(){
  const id=++request;
  const data=archive||(viewing?.adventure?Together.trips():await api(scoped('trips')));
  if(id!==request)return;
  trips=data;
  list();
  if(!current&&trips.length&&!busy)await select(trips.find(t=>label(t).kind!=='Demo')||trips[0]);
}
async function select(t,preserve=false){
  if(!t)return;
  const id=++seq;busy=true;try{
  if(!preserve)stop();
  const result=await fetchTrack(t);
  if(id!==seq||!result.length)return;
  const previous=points[+$('scrub').value]?.ts;
  const atEnd=+$('scrub').value===points.length-1;
  if(!preserve)stop();
  if(!preserve){
    $('tiles').checked=!archive&&t.source!=='local'&&cloudTiles;
    layersOn('tiles');$('attribution').hidden=!$('tiles').checked;
  }
  current=t;points=result;profile=analyse(points);
  const {kind,title}=label(t);
  $('tripTitle').textContent=title;
  $('source').textContent=(kind==='GPX'?'':kind+' · ')+new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(points[0].ts)+' · '+utc(points[0].ts).slice(0,5)+' to '+(date(points[0].ts)===date(points.at(-1).ts)?'':new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(points.at(-1).ts)+' ')+utc(points.at(-1).ts).slice(0,5)+' UTC';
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
  $('analysis').hidden=$('player').hidden=$('playBar').hidden=false;
  $('play').disabled=profile.elapsed<=0;
  $('miles').disabled=!profile.distance;
  if(!profile.distance)axis='time';
  if(!preserve||!profile.stats[metric])metric=channelKeys()[0];
  $('frame').textContent='';
  if(!preserve)$('rate').value=profile.elapsed<=300000?'1':profile.elapsed<3600000?'60':'300';
  list();summary();setupMap(!preserve);prepareTrack(preserve);if($('passage'))Passage.open(preserve);setupCharts();if($('room')){Gallery.strip();Debrief.draw();Passport.offer();Together.forVoyage(t).catch(msg)}}finally{if(id===seq){busy=false;Shell.settle()}}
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
    const said=el('small',name);if(showPeak)said.append(' ',Icon.of('out'));cell.append(said,b);$('totals').append(cell);
  }
  $('coverage').textContent=points.length.toLocaleString('en-US')+' samples · '+Object.keys(a.stats).length+' channels';
}
function controls(k,short=false){
  const b=button('',()=>{metric=k;setupCharts()});
  b.dataset.field=k;b.style.setProperty('--line',Theme.ink(fields[k][3]));b.className='metric';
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
    if(angle%45===0){tick.setAttribute('class','major')}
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
    b.style.setProperty('--line',Theme.ink(fields[k][3]));$('channels').append(b);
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
  $('reading').style.color=Theme.ink(def[3]);
  $('details').hidden=current.source!=='local';
  drawChart();drawStrip();render();
}
function render(){
  if(!points.length)return;
  const i=+$('scrub').value,p=points[i],v=p[metric];
  updateRange(i);drawMap();drawCursor(i);
  $('timestamp').textContent=date(p.ts)+' · '+utc(p.ts)+' UTC';
  $('fix').textContent=number(p.lat,'lat')+'° / '+number(p.lon,'lon')+'°';
  $('clock').textContent=duration(profile.time[i])+' · '+profile.miles[i].toFixed(2)+' NM';
  if($('nowSpeed')){
    const b=Activity.bearing(p.cog)?.text.split(' ');
    $('nowSpeed').textContent=number(p.sog,'sog');$('nowCourse').textContent=b?b[0]:'—';$('nowPoint').textContent=b?.[1]||'course';
    $('nowTime').textContent=utc(p.ts).slice(0,5);$('nowMiles').textContent=profile.miles[i].toFixed(1);
    $('stripAt').style.left=(profile.elapsed?profile.time[i]/profile.elapsed*100:0)+'%';
  }
  $('scrub').setAttribute('aria-valuetext',$('timestamp').textContent+' · '+$('clock').textContent);
  document.querySelectorAll('.metric').forEach(n=>{
    const k=n.dataset.field;value(n.lastElementChild,number(p[k],k),fields[k][1]);
  });
  if(dial)drawCompass(p);
  if($('passage'))Passage.tick(i);
  value($('reading'),number(v,metric),fields[metric][1]);
  if(!$('details').hidden&&$('details').open){
    const {type,entry,processor,alerts,ais,rf,bursts}=p;
    $('frame').textContent=JSON.stringify({type,entry,processor,alerts,ais,rf,bursts},null,2);
  }
}
// Speed over the whole voyage is also the bar to move through it.
function drawStrip(){
  const strip=$('speedStrip');if(!strip||!points.length)return;
  const {pen:g,w,h}=surface(strip);if(!w||!h)return;
  const top=profile.stats.sog?.max||1,foot=h-1,x=i=>profile.elapsed?profile.time[i]/profile.elapsed*w:0,y=v=>foot-(foot-13)*v/top,color=Theme.pick('#7fd6cf','#0d6a6f');
  g.lineJoin='round';
  for(const ids of segments(profile,'sog')){
    g.beginPath();for(const i of ids)g.lineTo(x(i),y(points[i].sog));
    g.strokeStyle=color;g.lineWidth=1.6;g.stroke();
    g.lineTo(x(ids.at(-1)),foot);g.lineTo(x(ids[0]),foot);g.closePath();g.fillStyle=color+'26';g.fill();
  }
  for(const e of $('passage')&&Passage.marks?.()||[]){g.beginPath();const at=x(e);g.moveTo(at-4,0);g.lineTo(at+4,0);g.lineTo(at,6);g.fillStyle=Theme.pick('#9ab3bd','#4d6673');g.fill()}
}
if($('speedStrip')){
  const strip=$('speedStrip').parentElement,go=e=>{const r=strip.getBoundingClientRect();if(points.length)seek(nearest(profile.time,Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*profile.elapsed))};
  // A finger may be about to scroll the page: the boat moves once it goes sideways, or on a tap.
  let from=null;
  const hold=e=>{strip.setPointerCapture?.(e.pointerId);go(e);$('scrub').focus({preventScroll:true})};
  strip.onmousedown=e=>e.preventDefault();
  strip.onpointerdown=e=>{if(e.button)return;if(e.pointerType==='touch')from={x:e.clientX,y:e.clientY};else hold(e)};
  strip.onpointermove=e=>{
    if(from){if(Math.abs(e.clientX-from.x)<6||Math.abs(e.clientX-from.x)<Math.abs(e.clientY-from.y))return;from=null;hold(e)}
    else if(strip.hasPointerCapture?.(e.pointerId)&&e.buttons)go(e);
  };
  strip.onpointerup=e=>{if(from){from=null;hold(e)}};strip.onpointercancel=()=>{from=null};
  new ResizeObserver(drawStrip).observe($('speedStrip'));
}
$('details').ontoggle=render;
function stop(){clearInterval(timer);timer=null;Icon.on($('play'),'play','Play')}
function seek(index){stop();$('scrub').value=index;render()}
$('play').onclick=()=>{
  if(timer){stop();return}
  if(+$('scrub').value===points.length-1)seek(0);
  let t=profile.time[+$('scrub').value],last=performance.now();
  Icon.on($('play'),'pause','Pause');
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
$('demo').onclick=async()=>{try{const d=await api('demo',{});await loadTrips();showOverview(false);await select(trips.find(t=>t.trip===d.trip&&t.source==='simulation'));msg('Sample track created.')}catch(e){msg(e)}};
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
    showOverview(false);await select(localRecord);msg('');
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
    await loadTrips();showOverview(false);await select(trips.find(t=>t.trip===trip&&t.source==='simulation'));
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
  const s=profile.stats[metric],def=fields[metric],color=Theme.ink(def[3]);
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
  g.textAlign='right';g.textBaseline='middle';g.fillStyle=Theme.pick('#9bb7be','#486069');g.strokeStyle=Theme.pick('#29434d','#d3e0e2');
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
  const round=metric==='cog'||metric==='hdt';
  for(const ids of segments(profile,metric)){
    if(ids.length===1){const i=ids[0];g.beginPath();g.arc(x(i),y(points[i][metric]),2.5,0,Math.PI*2);g.fillStyle=color;g.fill();continue}
    g.beginPath();
    // A bearing that goes over north starts again at the other edge. No line joins the two.
    ids.forEach((i,j)=>{const v=points[i][metric];if(round&&j&&Math.abs(v-points[ids[j-1]][metric])>180)g.moveTo(x(i),y(v));else g.lineTo(x(i),y(v))});
    g.stroke();if(round)continue;
    g.lineTo(x(ids.at(-1)),bottom);g.lineTo(x(ids[0]),bottom);
    g.closePath();g.fillStyle=fill;g.fill();
  }
  if($('room')){Gallery.chartMarkers(g,x,bottom);Debrief.chart(g,x,bottom)}
  drawCursor(+$('scrub').value);
}
function drawCursor(i){
  if(!plot)return;
  shadeRange(i);
  const hair=$('hair'),dot=hair.firstElementChild,v=points[i][metric];
  hair.style.left=plot.x(i)+'px';dot.hidden=!Number.isFinite(v);
  if(!dot.hidden){dot.style.top=plot.y(v)-9+'px';dot.style.background=Theme.ink(fields[metric][3])}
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
let cloudTiles=!archive;
$('atlasTiles').checked=cloudTiles;layersOn('atlasTiles');$('atlasCredit').hidden=!cloudTiles;
let zoom=10,center=[.45,.42],coords=[],followFit=true;
const proj=(lat,lon)=>[(lon+180)/360,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2];
function setupMap(refit){
  let origin=points[0].lon;
  coords=points.map(p=>{origin+=Activity.wrap(p.lon-origin);return proj(p.lat,origin)});
  if(refit||followFit)fit();
}
function fit(from=0,to=coords.length-1){
  if(!coords.length)return;
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const [x,y] of coords.slice(from,to+1)){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
  center=[(left+right)/2,(top+bottom)/2];followFit=from===0&&to===coords.length-1;
  const sx=(c.clientWidth-64)/Math.max(right-left,.000001),sy=(c.clientHeight-95)/Math.max(bottom-top,.000001);
  zoom=Math.max(1,Math.min(18,Math.floor(Math.log2(Math.max(1,Math.min(sx,sy))/256))));
}
// What can lie over the map tiles, in drawing order. A square above the last level of a layer is cropped from its parent.
// Below its first level a layer is left out: there the depth lines run into one white band.
const LAYERS={
  map:{last:19,url:(z,x,y)=>'https://tile.openstreetmap.org/'+z+'/'+x+'/'+y+'.png'},
  relief:{last:15,blend:'multiply',url:(z,x,y)=>'https://tiles.emodnet-bathymetry.eu/latest/mean_atlas_land/web_mercator/'+z+'/'+x+'/'+y+'.png'},
  depths:{first:7,last:18,url:(z,x,y)=>'https://ows.emodnet-bathymetry.eu/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=emodnet:contours&STYLES=&FORMAT=image/png&TRANSPARENT=true&SRS=EPSG:3857&WIDTH=256&HEIGHT=256&BBOX='+square(z,x,y)},
  sea:{last:17,url:(z,x,y)=>'https://t1.openseamap.org/seamark/'+z+'/'+x+'/'+y+'.png'}};
// The corners of a tile in web Mercator metres: west, south, east, north.
function square(z,x,y){const edge=20037508.342789244,side=2*edge/2**z;return [x*side-edge,edge-(y+1)*side,(x+1)*side-edge,edge-y*side].map(v=>v.toFixed(3)).join()}
// The layers switched on over the tiles of one map. Without tiles there are none. Each shows its own credit.
function layersOn(id){
  const base=$(id),on=[];
  for(const [name,credit,layers] of [['Depth','DepthSource',['relief','depths']],['Marine','Source',['sea']]]){
    const check=$(id+name);if(!check)continue;
    check.disabled=!base.checked;
    if(!base.checked)check.checked=false;
    $(id+credit).hidden=!check.checked;
    if(check.checked)on.push(...layers);
  }
  return on;
}
for(const id of ['tiles','atlasTiles','passportTiles','routeTiles']){
  if(!$(id+'Marine'))continue;
  for(const name of ['Marine','Depth']){const toggle=$(id+name);if(!toggle)continue;toggle.checked=false;toggle.onchange=()=>{layersOn(id);$(id).onchange?.()}}
  $(id).addEventListener('change',()=>layersOn(id));
}
function basemap(g,w,h,ox,oy,level=zoom,enabled=$('tiles').checked,over=[]){
  g.fillStyle=Theme.pick('#0d2431','#dcecf3');g.fillRect(0,0,w,h);
  g.strokeStyle=Theme.pick('#1b3a47','#c5dce6');g.lineWidth=1;g.beginPath();
  for(let x=-(ox%48);x<w;x+=48){g.moveTo(x,0);g.lineTo(x,h)}
  for(let y=-(oy%48);y<h;y+=48){g.moveTo(0,y);g.lineTo(w,y)}
  g.stroke();
  if(!enabled)return;
  const n=2**level;
  for(let x=Math.floor(ox/256);x<=Math.floor((ox+w)/256);x++){
    for(let y=Math.max(0,Math.floor(oy/256));y<=Math.min(n-1,Math.floor((oy+h)/256));y++){
      const dx=Math.round(x*256-ox),dy=Math.round(y*256-oy);
      for(const name of ['map',...over]){
        const layer=LAYERS[name];if(level<layer.first)continue;
        const z=Math.min(level,layer.last),ratio=2**(level-z),size=256/ratio;
        const col=(x%n+n)%n,at=[z,Math.floor(col/ratio),Math.floor(y/ratio)],key=name+'/'+at.join('/');
        let img=cache.get(key);
        if(!img){
          if(cache.size>=Math.max(360,(1+Object.keys(LAYERS).length)*(2+w/256)*(2+h/256)))cache.delete(cache.keys().next().value);
          img=new Image();img.referrerPolicy=name==='map'||name==='sea'?'origin':'no-referrer';
          img.onload=()=>{if($('cinema')&&Cinema.visible()){Cinema.redraw();return}if($('routeMap')&&Route.visible()){Route.draw();return}if($('passport')&&Passport.onMap())Passport.map();else if(views&&!views.hidden)drawAtlas();else drawMap()};
          // A picture that did not come is asked for again at a later drawing, not at every one.
          img.onerror=()=>setTimeout(()=>{if(cache.get(key)===img)cache.delete(key)},10000);
          img.src=layer.url(...at);
          cache.set(key,img);
        }
        if(img.complete&&img.naturalWidth){g.globalCompositeOperation=layer.blend||'source-over';g.drawImage(img,col%ratio*size,y%ratio*size,size,size,dx,dy,256,256);g.globalCompositeOperation='source-over'}
      }
    }
  }
  // A white chart is too bright in the dark.
  if(!Theme.pick('',true)){g.globalCompositeOperation='multiply';g.fillStyle='#8ba4b2';g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over'}
}
// The Deckfin sailboat, always upright: raked bow and small jib in front, big mainsail and flat stern behind, wake after it.
// It faces east or west; the pointer outside shows the exact course.
const BOAT=typeof Path2D==='undefined'?null:{
  hull:new Path2D('M-15 4.500L18.500 2.500C16 9 11 12.500 4 12.500H-9.500C-13 12.500-14.500 9-15 4.500z'),stripe:new Path2D('M-14.600 7.200L16.200 5.300'),
  main:new Path2D('M-1-18.500C-8.500-10-12.500-4-13 1.800H-1z'),jib:new Path2D('M1.800-14.500C7.500-9 12-4 14.500.900L1.800 1.600z'),
  mast:new Path2D('M.300-20V3'),wake:new Path2D('M-18 11.500q-3.500-2-7 0M-20 14.800q-4-1.800-8 .200')};
function drawBoat(g,x,y,course,size=1){
  if(!BOAT)return;
  const known=Number.isFinite(course),west=known&&((course%360)+360)%360>180;
  g.save();g.translate(x,y);g.scale(size,size);g.lineJoin=g.lineCap='round';g.setLineDash([]);
  if(known){
    g.save();g.rotate(course*Math.PI/180);g.beginPath();g.moveTo(0,-35);g.lineTo(6.5,-25.5);g.lineTo(0,-28);g.lineTo(-6.5,-25.5);g.closePath();
    g.lineWidth=4;g.strokeStyle='#ffffff';g.stroke();g.fillStyle='#d9480f';g.fill();g.restore();
  }
  g.translate(0,1.5);g.scale(west?-1:1,1);
  // A white edge instead of a disc keeps it clear of any map colour.
  g.lineWidth=5;g.strokeStyle='#ffffff';for(const k of ['hull','main','jib'])g.stroke(BOAT[k]);
  g.lineWidth=2.6;g.strokeStyle='#ffffff';g.stroke(BOAT.wake);g.lineWidth=1.3;g.strokeStyle='#1f6fd1';g.stroke(BOAT.wake);
  g.lineWidth=1.3;g.strokeStyle='#0d3b66';
  g.fillStyle='#ffffff';g.fill(BOAT.main);g.stroke(BOAT.main);g.fillStyle='#8cc4f5';g.fill(BOAT.jib);g.stroke(BOAT.jib);
  g.fillStyle='#1f6fd1';g.fill(BOAT.hull);g.stroke(BOAT.hull);g.strokeStyle='#ffffff';g.stroke(BOAT.stripe);
  g.lineWidth=1.8;g.strokeStyle='#0d3b66';g.stroke(BOAT.mast);
  g.restore();
}
function drawMap(){
  const {pen:g,w,h}=surface(c);if(!w||!h)return;
  const scale=256*2**zoom,ox=center[0]*scale-w/2,oy=center[1]*scale-h/2;
  basemap(g,w,h,ox,oy,zoom,!!points.length&&$('tiles').checked,layersOn('tiles'));
  if(!points.length)return;
  const idx=+$('scrub').value,X=i=>coords[i][0]*scale-ox,Y=i=>coords[i][1]*scale-oy;
  g.lineJoin='round';g.lineCap='round';
  paintTrack(g,X,Y,idx);
  for(const i of [0,points.length-1]){
    g.beginPath();g.arc(X(i),Y(i),5,0,Math.PI*2);g.fillStyle=i?'#ff8b52':'#76ead6';g.fill();
    g.strokeStyle='#0b1c25';g.lineWidth=2;g.stroke();
  }
  if($('passage')&&Passage.sky())Weather.draw(g,Passage.sky(),(lat,lon)=>{let [x,y]=proj(lat,lon);x+=Math.round(coords[0][0]-x);return [x*scale-ox,y*scale-oy]},w,h);
  drawBoat(g,X(idx),Y(idx),Activity.bearing(points[idx].cog)?.angle,1);
  if($('room'))Gallery.replayMarkers(g,i=>[X(i),Y(i)],(lat,lon,i)=>{
    let [x,y]=proj(lat,lon);x+=Math.round(coords[i][0]-x);return [x*scale-ox,y*scale-oy];
  },w,h);
  if($('room'))Debrief.map(g,i=>[X(i),Y(i)]);
}
$('fit').onclick=()=>{fit();drawMap()};
for(const [id,d] of [['plus',1],['minus',-1]])$(id).onclick=()=>{followFit=false;zoom=Math.max(1,Math.min(18,zoom+d));drawMap()};
$('tiles').onchange=()=>{
  if(!archive&&current?.source!=='local')cloudTiles=$('tiles').checked;
  $('attribution').hidden=!$('tiles').checked;drawMap();
};
BigMap.hands(c,{
  pan(dx,dy){followFit=false;const s=256*2**zoom;center=[center[0]-dx/s,Math.max(0,Math.min(1,center[1]-dy/s))];drawMap()},
  zoom(d){followFit=false;zoom=Math.max(1,Math.min(18,zoom+d));drawMap()}
});
new ResizeObserver(()=>{if(followFit)fit();drawMap()}).observe(c);
function download(name,mime,body){let url=URL.createObjectURL(new Blob([body],{type:mime})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('csv').onclick=()=>{
  const keys=['ts','lat','lon','sog','cog','hs','roll',...Object.keys(profile.stats).filter(k=>!['lat','lon','sog','cog','hs','roll'].includes(k))];
  download('deckfin-track.csv','text/csv',keys.join(',')+'\n'+points.map(p=>keys.map(k=>Number.isFinite(p[k])?p[k]:'').join(',')).join('\n'));
};
$('gpx').onclick=()=>download('deckfin-track.gpx','application/gpx+xml','<?xml version="1.0"?><gpx version="1.1" creator="Deckfin" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Deckfin track</name><trkseg>'+points.map((p,i)=>(profile.breaks.has(i)?'</trkseg><trkseg>':'')+'<trkpt lat="'+p.lat+'" lon="'+p.lon+'"><time>'+new Date(p.ts).toISOString()+'</time></trkpt>').join('')+'</trkseg></trk></gpx>');
// The catalogue is cheap. Load actual tracks only when the overview is opened.
const views=$('overview'),atlasCanvas=$('atlas');
const routes=['#78e3cc','#ff9665','#9ebeff','#e7c468','#dda0fd','#85d7fc'];
const routeColor=i=>Theme.ink(routes[i%routes.length]);
let atlasView={},atlasData=null,atlasRequest=0,highlight=-1;
// A person's own track is asked for by the state the trip list just gave: its count and last time. The browser keeps that answer,
// so a track that has not changed is not downloaded again at every start. A changed track has a new address.
// Not a track that may still be growing, and not when the answer decides something: `fresh` reads it from the service.
const SETTLED=12*3600000;
function fetchTrack(t,fresh=false){
  if(t.data)return t.data;
  if(viewing?.adventure)return Together.track(t);
  const plain=()=>api(scoped('track',{trip:t.trip,source:t.source}));
  const own=!fresh&&!viewing&&Number.isInteger(t.count)&&Number.isInteger(t.latest)&&Date.now()-t.latest>SETTLED;
  // During an update the page can be a minute ahead of the service, which then refuses the name: ask the plain way.
  return own?api(scoped('track',{trip:t.trip,source:t.source,v:t.count+'-'+t.latest}),undefined,true).catch(plain):plain();
}
function statRow(target,items){
  target.replaceChildren(...items.map(([name,v,u])=>{
    const item=el('div',''),b=el('b','');
    value(b,v,u);item.append(el('small',name),b);return item;
  }));
}
let wantedTrip=null,lastRows=[];
// The form of one recorded voyage, inside its replay.
function openDetails(){
  showOverview(false);
  if(!points.length){msg('Import or record a track first.');return}
  document.querySelector('[data-panel="seaLog"]').click();$('seaLog').scrollIntoView({block:'start'});
}
function showOverview(show){
  if(!views)return Promise.resolve();
  Shell.leave();Passport.hide();
  stop();views.hidden=!show;$('replayView').hidden=show;if(!show)Shell.picked();
  if(!show){Shell.sync(true);setTimeout(Shell.settle)}
  if(show){if(archive){$('atlasTiles').checked=false;$('atlasCredit').hidden=true}return loadOverview().catch(msg)}
  atlasRequest++;if(points.length){if(followFit)fit();drawChart();render()}
  if(current&&$('room'))Together.forVoyage(current).catch(msg);
  return Promise.resolve();
}
async function loadOverview(){
  const id=++atlasRequest,status=$('atlasStatus'),list=$('routes');
  const filter=$('tripFilter'),selected=wantedTrip??filter?.value;wantedTrip=null;
  const recorded=trips.filter(t=>['GPX','Device'].includes(label(t).kind));
  const groups=new Map();
  for(const t of recorded){
    const group=Passage.groupOf(t);
    if(group)groups.set(group.id,group.name);
  }
  // A plan is a trip too. It has a page before it has a track.
  const plans=Planner.list(),sailed=groups.size;
  for(const p of plans)if(!groups.has(p.id))groups.set(p.id,p.row.name);
  if(filter){
    filter.replaceChildren(new Option('All trips',''),...[...groups].map(([id,name])=>new Option(name,id)));
    filter.value=groups.has(selected)?selected:'';
    $('tripFilterLabel').hidden=!groups.size||!!viewing?.adventure;
    filter.onchange=()=>loadOverview().catch(msg);
  }
  if($('room'))Together.only(filter?.value||null);
  Shell.sync();Planner.render();
  const source=filter?.value?recorded.filter(t=>Passage.groupOf(t)?.id===filter.value):recorded;
  const rows=[];let failed=0;
  highlight=-1;atlasData=null;
  $('overviewStats').replaceChildren();list.replaceChildren();drawAtlas();
  for(const trip of source){
    status.textContent='Reading leg '+(rows.length+failed+1)+' of '+source.length+'…';
    try{
      const data=same(trip,current)&&current.latest===trip.latest&&current.count===trip.count?points:await fetchTrack(trip);
      if(!data.length)failed++;else rows.push({trip,points:data});
    }catch{failed++}
    if(id!==atlasRequest)return;
  }
  const total=Activity.overview(rows);
  statRow($('overviewStats'),[['Recorded legs',total.count],['GPS distance',total.distance.toFixed(2),'NM'],['Elapsed time',duration(total.elapsed)],['Peak speed',number(total.peak,'sog'),'kn']]);
  atlasData=Atlas.routes(rows);
  const notes=[],plain=archive||viewing;
  if(!rows.length&&plain)notes.push('Nothing recorded yet.');
  if(failed)notes.push(failed+' legs could not be loaded. Totals are partial.');
  if(total.truncated)notes.push(total.truncated+' truncated tracks. Only the last 20,000 points of each are included.');
  if(total.gaps)notes.push(total.gaps+' gaps over five minutes excluded from distance.');
  status.textContent=notes.join(' ');
  lastRows=rows;views.toggleAttribute('data-solo',!!(filter?.value||viewing?.adventure));
  list.replaceChildren();Adventures.render(list,rows,filter?.value);
  drawAtlas();Shell.list(rows);
  await Together.show(filter?.value||(sailed===1?[...groups.keys()][0]:null),rows);
  if(id!==atlasRequest||archive)return;
  const room=Together.room(),stats=$('overviewStats');
  if((filter?.value||viewing?.adventure)&&room?.manual.length){
    const n=Itinerary.totals();
    if('gps' in n)statRow(stats,[['Legs',room.legs.length+room.manual.length],['Total distance',(n.gps+n.log).toFixed(2),'NM'],['Of which by GPS',n.gps.toFixed(2),'NM'],['Peak GPS speed',number(total.peak,'sog'),'kn']]);
  }else if(!viewing&&!filter?.value){
    // All voyages means all of them, not only the recorded ones.
    const h=await Logbook.lifetime();
    if(id===atlasRequest)statRow(stats,[['All miles',Math.round(h.total).toLocaleString('en-US'),'NM'],['Trips',h.trips],['Sailing days',h.days],['Of which by GPS',h.recorded.toFixed(2),'NM']]);
  }
}
function drawAtlas(){
  if(!atlasCanvas||views.hidden)return;
  const {pen:g,w,h}=surface(atlasCanvas);if(!w||!h)return;
  const a=atlasData;
  if(!a){g.fillStyle=Theme.pick('#0d2431','#dcecf3');g.fillRect(0,0,w,h);return}
  const scale=Math.min((w-68)/Math.max(a.right-a.left,1e-6),(h-110)/Math.max(a.bottom-a.top,1e-6));
  // Fitted to the routes until someone zooms or moves it. A new set of routes starts fitted again.
  if(atlasView.of!==a)atlasView={of:a,zoom:0,center:null};
  const base=Math.floor(Math.log2(scale/256)),level=Math.max(0,Math.min(18,base+atlasView.zoom));
  const units=$('atlasTiles').checked?256*2**level:scale*2**(level-base);
  const [mx,my]=atlasView.center||[(a.left+a.right)/2,(a.top+a.bottom)/2],ox=mx*units-w/2,oy=my*units-h/2;
  atlasView.units=units;atlasView.level=level;atlasView.base=base;atlasView.at=[mx,my];
  basemap(g,w,h,ox,oy,level,$('atlasTiles').checked,layersOn('atlasTiles'));
  g.lineJoin=g.lineCap='round';
  a.lines.forEach((paths,i)=>{
    const color=routeColor(i);
    g.globalAlpha=highlight<0||highlight===i?1:.2;
    g.beginPath();
    for(const path of paths)path.forEach(([x,y],j)=>{if(j)g.lineTo(x*units-ox,y*units-oy);else g.moveTo(x*units-ox,y*units-oy)});
    g.lineWidth=7.5;g.strokeStyle=casing();g.stroke();
    g.lineWidth=highlight===i?5:3.8;g.strokeStyle=color;g.stroke();
    for(const [x,y] of [paths[0][0],paths.at(-1).at(-1)]){
      g.beginPath();g.arc(x*units-ox,y*units-oy,4,0,Math.PI*2);g.fillStyle=color;g.fill();
      g.lineWidth=1.5;g.strokeStyle='#081921';g.stroke();
    }
  });
  g.globalAlpha=1;
  // The number of each leg halfway along it, as in the list.
  if($('room')&&views.hasAttribute('data-solo'))a.lines.forEach((paths,i)=>{
    const n=Itinerary.number(i);if(!n)return;
    const line=paths.reduce((m,p)=>p.length>m.length?p:m),[x,y]=line[Math.floor(line.length/2)];
    g.beginPath();g.arc(x*units-ox,y*units-oy,12,0,Math.PI*2);g.fillStyle=routeColor(i);g.fill();g.lineWidth=2.5;g.strokeStyle=casing();g.stroke();
    g.font='700 13px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle=Theme.pick('#0a1720','#ffffff');g.fillText(String(n),x*units-ox,y*units-oy+.5);
  });
  if(!$('room'))return;
  const at=(lat,lon)=>{
    let [x,y]=proj(lat,lon);const middle=(a.left+a.right)/2;
    x+=Math.round(middle-x);return [x*units-ox,y*units-oy];
  };
  Route.over(g,at);Gallery.markers(g,at,w,h);
}
if(views){
  // From a shared trip, Trips is the list of trips too.
  $('overviewTab').onclick=()=>{if(viewing?.adventure&&user)location.assign(location.pathname+'?view=mine');else Shell.home().catch(msg)};
  $('logbookTab').onclick=()=>{
    if(archive||viewing&&!viewing.adventure)openDetails();else Passport.show('logbook').catch(err=>{$('passportMsg').textContent=err.message});
  };
  $('atlasTiles').onchange=()=>{$('atlasCredit').hidden=!$('atlasTiles').checked;drawAtlas()};
  new ResizeObserver(drawAtlas).observe(atlasCanvas);
  const turn=d=>{if(!atlasData)return;const to=Math.max(0,Math.min(18,atlasView.level+d));atlasView.zoom=to-atlasView.base;atlasView.center??=atlasView.at;drawAtlas()};
  $('atlasPlus').onclick=()=>turn(1);$('atlasMinus').onclick=()=>turn(-1);$('atlasFit').onclick=()=>{atlasView={};drawAtlas()};
  BigMap.hands(atlasCanvas,{zoom:turn,pan(dx,dy){if(atlasData){const [x,y]=atlasView.at;atlasView.center=[x-dx/atlasView.units,Math.max(0,Math.min(1,y-dy/atlasView.units))];drawAtlas()}}});
}

const palette=['#87a5ed','#51c3e8','#65e1b4','#ffd07c','#ff7352'];
let speedView=false,runs=[],anchor=null,pinned=null;
function interval(i){
  if(anchor===null)return null;
  const end=pinned??i;
  return [Math.min(anchor,end),Math.max(anchor,end)];
}
function updateRange(i){
  if(!$('segmentPanel'))return;
  const range=interval(i);
  $('segmentPanel').hidden=$('selection').hidden=!range;
  if(!range)return;
  const [a,b]=range,stats=Activity.segment(points,a,b);
  $('segmentLabel').textContent=duration(profile.time[a])+' – '+duration(profile.time[b])+
    (stats.gaps?' · GPS gap':a===b?' · Move the cursor':'');
  $('pinSegment').disabled=a===b;
  $('pinSegment').textContent=pinned===null?'Set end':'Adjust';
  statRow($('segmentStats'),[['Distance',stats.distance.toFixed(2),'NM'],['Elapsed',duration(stats.elapsed)],['Avg speed',number(stats.average,'sog'),'kn'],['Peak speed',number(stats.peak,'sog'),'kn']]);
}
function shadeRange(i){
  if(!$('selection')||!plot)return;
  const range=interval(i);if(!range)return;
  $('selection').style.left=plot.x(range[0])+'px';
  $('selection').style.width=Math.max(2,plot.x(range[1])-plot.x(range[0]))+'px';
}
function colorMode(on){
  speedView=on&&!!profile.stats.sog;
  $('progressMode').setAttribute('aria-pressed',!speedView);
  $('speedMode').setAttribute('aria-pressed',speedView);
  $('routeKey').hidden=speedView;$('speedKey').hidden=!speedView;
  drawMap();
}
function drawSpeedKey(){
  $('speedKey').replaceChildren(...['<2','2–4','4–6','6–8','8+ kn','N/A'].map((text,i)=>{
    const item=el('span',text);item.style.borderColor=Theme.ink(palette[i]??'#8e9ba7');return item;
  }));
}
if($('markSegment')){
  $('speedMode').disabled=true;
  drawSpeedKey();
  $('progressMode').onclick=()=>colorMode(false);
  $('speedMode').onclick=()=>colorMode(true);
  $('markSegment').onclick=()=>{
    stop();anchor=+$('scrub').value;pinned=null;render();
    $('guide').textContent='Drag the graph or use the slider to choose the other end, then select Set end.';
  };
  $('pinSegment').onclick=()=>{
    stop();pinned=pinned===null?+$('scrub').value:null;render();
    $('guide').textContent=pinned===null?'Move the cursor to adjust the end.':'Segment pinned. Move the cursor to explore the leg.';
  };
  $('clearSegment').onclick=()=>{anchor=pinned=null;render();$('guide').textContent=defaultGuide};
}
const defaultGuide=$('guide').textContent;
function prepareTrack(preserve){
  if(!$('markSegment'))return;
  if(!preserve||anchor!==null){
    anchor=pinned=null;$('guide').textContent=defaultGuide;
  }
  $('markSegment').disabled=points.length<2;
  $('speedMode').disabled=!profile.stats.sog;
  runs=Atlas.speedRuns(points,profile.breaks);
  colorMode(speedView);
}
const casing=()=>Theme.pick('#08222ee0','#ffffffe0');
function paintTrack(g,X,Y,index){
  const range=interval(index);
  function stroke(start,end,color,width,dash=[]){
    g.beginPath();
    for(let i=start;i<=end;i++){
      if(i===start||profile.breaks.has(i))g.moveTo(X(i),Y(i));else g.lineTo(X(i),Y(i));
    }
    g.setLineDash(dash);g.strokeStyle=color;g.lineWidth=width;g.stroke();
  }
  if(speedView){
    stroke(0,points.length-1,casing(),5.5);
    for(const [a,b,band] of runs)stroke(a,b,Theme.ink(palette[band]??'#8e9ba7'),3.3);
  }else{
    for(const [a,b,color,dash] of [[index,points.length-1,Theme.ink('#ffb479'),[5,6]],[0,index,Theme.ink('#75e0ce'),[]]]){
      stroke(a,b,casing(),5.5,dash);stroke(a,b,color,2.8,dash);
    }
  }
  g.setLineDash([]);
  if(range){
    const [a,b]=range;
    stroke(a,b,Theme.pick('#efffff','#0c2a35'),7);
    if(speedView){
      for(const [start,end,band] of runs)if(start<b&&end>a)stroke(Math.max(start,a),Math.min(end,b),Theme.ink(palette[band]??'#8e9ba7'),4);
    }else stroke(a,b,'#0c8b87',4);
    for(const j of range){
      g.beginPath();g.arc(X(j),Y(j),6,0,Math.PI*2);g.fillStyle='#fff';g.fill();
    }
  }
}

let importInto=()=>{};
if($('gpxFile')){
  if(archive)$('gpxAction').textContent='Open GPX locally';
  // Puts a recording straight into an adventure, or starts a planned one with it.
  const intoAdventure=async(t,target)=>{
    const group=Passage.groupOf(t);
    if(group?.id===target.id){msg('This track is already in '+target.name+'.');return}
    if(group)throw Error('This track already belongs to '+group.name+'. Separate it there first.');
    const samples=await fetchTrack(t),old=Passage.logOf(t),fields_=r=>JSON.stringify(Passage.boatFields(r));
    if(old&&(old.boat||old.crew.length)&&fields_(old)!==fields_(target.row)&&!confirm('This track already has its own boat and crew. Replace them with those of '+target.name+'? Its notes and mileage stay.'))throw Error('The track was not added to '+target.name+'.');
    const log=old||DeckLog.clean({from:target.plan?target.row.from:'',to:target.plan?target.row.to:'',date:date(samples[0].ts),days:0,miles:Number(analyse(samples).distance.toFixed(2)),planned:0});
    await Passage.store([[Passage.tripKey(t),{...log,...Passage.boatFields(target.row),sailingTrip:{id:target.id,name:target.name}}]],target.plan);
    if(same(current,t)){Passage.loadLog();await Together.forVoyage(t)}
    msg(label(t).title+' is now part of '+target.name+'.');
  };
  let target=null;
  importInto=next=>{
    if($('logForm').dataset.dirty){msg('Save the open log entry first, then import.');return}
    if(!next.row.boat){msg('Add the boat to this trip first.');return}
    target=next;$('gpxLeg').click();
  };
  $('gpxLeg').onchange=e=>importGpx(e.target,target);
  $('gpxFile').onchange=e=>importGpx(e.target,null);
  async function importGpx(input,target){
    const file=input.files[0];if(!file)return;
    if($('logForm').dataset.dirty&&!confirm('Your open log entry has unsaved changes. Import anyway and lose them?')){input.value='';return}
    input.disabled=true;let sent=0,total=0;
    try{
      if(file.size>16*1024*1024)throw Error('Choose a GPX file under 16 MB.');
      msg('Reading GPS positions…');
      const {trip,points:data}=await DeckfinGPX.parse(await file.text(),file.name);
      total=data.length;
      const entry={trip,source:'simulation',latest:data.at(-1).ts,count:data.length};
      const candidates=trips.filter(t=>label(t).kind==='GPX'&&t.count===data.length&&t.latest===entry.latest);
      for(const t of candidates){
        if(Atlas.sameFixes(await fetchTrack(t,true),data)){
          showOverview(false);await select(t);if(target)await intoAdventure(t,target);else msg('This track is already in your account.');return;
        }
      }
      if(archive){
        archive.unshift({...entry,data});await loadTrips();
        $('identity').textContent='Private GPX archive · '+archive.length+' tracks · Local review';
      }else{
        const existing=trips.find(t=>same(t,entry));
        if(existing){
          const saved=await fetchTrack(existing,true);
          if(!Atlas.sameFixes(saved,data.slice(0,saved.length)))throw Error('A different track already uses this name and ID.');
          sent=saved.length;
        }
        while(sent<data.length){
          msg('Importing GPX · '+sent+' / '+data.length+' points');
          const chunk=data.slice(sent,sent+2000);
          await api('upload',{trip,points:chunk});sent+=chunk.length;
        }
        await loadTrips();
      }
      const saved=trips.find(t=>same(t,entry));
      if(!saved||saved.count!==data.length)throw Error('Could not verify the imported track.');
      showOverview(false);await select(saved);
      if(target)await intoAdventure(saved,target);
      else msg(archive?'Opened locally for this session only.':'GPX imported · '+sent.toLocaleString('en-US')+' points.');
    }catch(error){msg(sent&&sent<(total||Infinity)?'Import interrupted. Choose the same GPX to resume. '+error.message:error)}
    finally{input.value='';input.disabled=false}
  }
}

// Tracks of trips that are already in the logbook. Each joins the logged trip that holds most of its hours,
// draws its route there and adds no miles: the logged line keeps its own figures.
// The logged trips are marked before anything is sent, so a track that arrives can never count beside its trip.
if($('routeFiles'))$('routeFiles').onchange=async e=>{
  const input=e.target,files=[...input.files];if(!files.length)return;
  if(viewing||archive){input.value='';msg('Sign in to your own account to add tracks.');return}
  if($('logForm').dataset.dirty){input.value='';msg('Save the open log entry first, then add the tracks.');return}
  input.disabled=true;
  const left=[],jobs=[],done=new Set(),hosts=new Set(),plural=(n,one)=>n+' '+one+(n===1?'':'s'),DAY=86400000,LONGEST=92;
  const say=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const span=l=>[Date.parse(l.row.start),Date.parse(l.row.end)+DAY];
  try{
    let book=await Passport.reload();
    const logged=book.legs.filter(l=>l.past&&!l.row.passageOnly&&span(l)[1]-span(l)[0]<=(LONGEST+1)*DAY).sort((a,b)=>a.row.start<b.row.start?-1:a.row.start>b.row.start?1:a.row.end<b.row.end?-1:a.row.end>b.row.end?1:a.leg<b.leg?-1:1);
    // 1. Read every file and find its logged trip: the one that holds more than half of its hours.
    for(const [i,file] of files.entries()){
      msg('Reading track '+(i+1)+' of '+files.length);
      try{
        if(file.size>16*1024*1024)throw Error('over 16 MB');
        const {trip,points:data}=await DeckfinGPX.parse(await file.text(),file.name),from=data[0].ts,to=data.at(-1).ts;
        const inside=l=>Math.max(0,Math.min(to,span(l)[1])-Math.max(from,span(l)[0]));
        const host=logged.find(l=>to>from?inside(l)>(to-from)/2:span(l)[0]<=from&&from<span(l)[1]);
        if(!host)throw Error('no logged trip on '+say.format(from));
        if(jobs.some(j=>j.trip===trip&&j.data.length===data.length&&j.data.at(-1).ts===to))continue; // The same file twice.
        jobs.push({name:file.name,trip,data,host});
      }catch(error){left.push(file.name+' ('+(error.message||error)+')')}
    }
    // 2. Mark the logged trips. If this fails nothing has been sent and nothing has changed.
    const mark=[...new Set(jobs.map(j=>j.host))].filter(l=>!l.row.leads).map(l=>({id:l.leg,version:l.version,row:{...l.row,leads:true,included:false,separate:false}}));
    if(mark.length){
      try{await Passport.savePast(mark)}catch(error){throw Error('No track was sent, and nothing changed: '+(error.message||error))}
      book=Passport.data();
    }
    // 3. Send each track and put it in the trip that holds the route of its logged trip.
    const groups=new Map();
    const groupFor=host=>{
      if(groups.has(host.leg))return groups.get(host.leg);
      // The trip that already holds recordings of those days, else a new one named after the place and the first day.
      const [a,b]=span(host),found=new Map();
      for(const l of book.legs)if(l.own&&!l.manual&&!l.past&&l.adventure&&l.start<b&&l.end>=a)found.set(l.adventure.id,{id:l.adventure.id,name:l.adventure.name,n:(found.get(l.adventure.id)?.n||0)+1});
      const g=[...found.values()].sort((x,y)=>y.n-x.n||(x.id<y.id?-1:1))[0]||{id:crypto.randomUUID(),name:(host.from||host.boat||'Trip')+' · '+say.format(a)};
      groups.set(host.leg,{id:g.id,name:g.name});return groups.get(host.leg);
    };
    for(const [i,job] of jobs.entries()){
      const {trip,data,host}=job,step='Track '+(i+1)+' of '+jobs.length;let sent=0,started=false;
      try{
        const entry={trip,source:'simulation',latest:data.at(-1).ts,count:data.length};
        let track=null;
        for(const t of trips.filter(t=>label(t).kind==='GPX'&&t.count===data.length&&t.latest===entry.latest))if(Atlas.sameFixes(await fetchTrack(t,true),data)){track=t;break}
        if(!track){
          const existing=trips.find(t=>same(t,entry));
          if(existing){
            const saved=await fetchTrack(existing,true);
            if(!Atlas.sameFixes(saved,data.slice(0,saved.length)))throw Error('a different track already uses this name');
            sent=saved.length;
          }
          while(sent<data.length){
            msg(step+' · '+sent+' / '+data.length+' points');
            const chunk=data.slice(sent,sent+2000);await api('upload',{trip,points:chunk});sent+=chunk.length;started=true;
          }
          await loadTrips();track=trips.find(t=>same(t,entry));
          if(!track||track.count!==data.length)throw Error('could not be verified after sending');
        }
        started=true;
        if(!Passage.groupOf(track)){
          const g=groupFor(host),mate=trips.find(t=>Passage.groupOf(t)?.id===g.id&&Passage.logOf(t)),shared=mate?Passage.boatFields(Passage.logOf(mate)):{boat:host.boat||'',boatModel:host.boatModel||'',registration:'',boatLength:host.boatLength||0,crew:[]};
          const log=Passage.logOf(track)||DeckLog.clean({from:'',to:'',date:date(data[0].ts),days:0,miles:Number(analyse(data).distance.toFixed(2)),planned:0});
          await Passage.store([[Passage.tripKey(track),{...log,...shared,sailingTrip:g}]]);
        }
        done.add(Passage.tripKey(track));hosts.add(host.leg);
      }catch(error){left.push(job.name+' ('+(started?'sent in part, choose it again to finish: ':'')+(error.message||error)+')')}
    }
    await Passport.reload();await loadTrips();
    msg((done.size?plural(done.size,'track')+' now '+(done.size===1?'draws':'draw')+' the route of '+plural(hosts.size,'logged trip')+'. No miles were added.':'No track was added.')+(left.length?' Left out: '+left.join('; ')+'.':''));
  }catch(error){msg(error)}
  finally{input.value='';input.disabled=false}
};

function repaint(){
  if($('markSegment'))drawSpeedKey();
  if(points.length){if($('passage'))Passage.repaint();setupCharts()}
  if(Passport.visible())Passport.repaint();
  if(!views.hidden){$('routes').replaceChildren();Adventures.render($('routes'),lastRows,$('tripFilter')?.value);drawAtlas();Route.draw()}
}
BigMap.mount();Icon.mount();Theme.mount(repaint);
Shell.mount();
if($('passage'))Passage.mount();
if($('planDialog'))Planner.mount();
if($('room')){Together.mount();Debrief.mount();Cinema.mount();Prepare.mount();Expenses.mount();Route.mount();Ai.mount();Itinerary.mount();Gallery.mount()}
if(archive)$('passportTab').hidden=true;else{Passport.mount();Logbook.mount()}
School.mount();
$('localGoals').hidden=!archive;
if(archive){
  $('auth').hidden=true;$('dashboard').hidden=false;
  for(const selector of ['.settings','#refresh','#demo','#importHint','#import'])document.querySelectorAll(selector).forEach(n=>(n.id==='import'?n.parentElement:n).hidden=true);
  $('identity').textContent='Private GPX archive · '+archive.length+' tracks · Local review';
  loadTrips().then(()=>showOverview(true)).catch(msg);
}else{
  start().catch(()=>{});
  setInterval(()=>{if(!document.hidden)checkView()},15000);
  setInterval(async()=>{
    if(!user||document.hidden||timer||busy||($('seaLog')&&!$('seaLog').hidden)||(views&&!views.hidden)||Passport.visible()||anchor!==null||$('choose')===document.activeElement)return;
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
