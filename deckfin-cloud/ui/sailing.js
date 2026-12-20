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
