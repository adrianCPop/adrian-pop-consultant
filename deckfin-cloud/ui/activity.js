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
