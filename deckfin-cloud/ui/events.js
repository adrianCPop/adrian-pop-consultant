'use strict';
const SailEvents=(()=>{
  const rad=Math.PI/180, wrap=n=>((n+540)%360)-180;
  const finite=n=>typeof n==='number'&&Number.isFinite(n);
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
    out.sort((a,b)=>a.index-b.index);return out;
  }
  // With the direction the wind came from, a change of course has a name: bow through the wind is a tack,
  // stern through it a gybe. The course comes from positions before and after the turn, not from single readings.
  function winded(p,events,windAt){
    const made=(a,b)=>{ // course and speed between two moments
      let i=0,j=p.length-1;for(let lo=0,hi=j;lo<=hi;){const m=(lo+hi)>>1;if(p[m].ts<a){lo=m+1;i=lo}else hi=m-1;if(lo>hi)i=lo}
      for(let lo=0,hi=p.length-1;lo<=hi;){const m=(lo+hi)>>1;if(p[m].ts<=b){j=m;lo=m+1}else hi=m-1}
      if(!p[i]||!p[j]||p[j].ts-p[i].ts<40000)return null;
      const A=p[i],B=p[j],dy=(B.lat-A.lat)*60,dx=wrap(B.lon-A.lon)*60*Math.cos((A.lat+B.lat)/2*rad),h=(B.ts-A.ts)/3600000;
      return {course:Math.atan2(dx,dy)/rad,kn:Math.hypot(dx,dy)/h};
    };
    let last=null;
    return events.map(e=>{
      const t=p[e.index].ts,wind=windAt(t);
      if(!['port','starboard'].includes(e.type)||!finite(wind))return e;
      const a=made(t-110000,t-20000),b=made(t+20000,t+110000);
      if(!a||!b||a.kn<1.5||b.kn<1.5)return e; // Harbour manoeuvres are not sailing.
      let sweep=wrap(b.course-a.course);
      if(Math.abs(sweep)<25)return e;
      if(Math.abs(sweep)>120&&Math.sign(sweep)!==Math.sign(e.delta))sweep-=360*Math.sign(sweep);
      // Angle of the course to the wind: 0 is straight into it, 180 straight before it.
      const from=wrap(a.course-wind),to=from+sweep,through=v=>Math.min(from,to)<v&&Math.max(from,to)>v;
      const bow=through(0)||through(360)||through(-360),stern=through(180)||through(-180);
      const type=bow&&stern?e.type:bow?'tack':stern?'gybe':Math.abs(wrap(to))<Math.abs(from)?'up':'away';
      // One long turn can be found twice. The second finding is the same manoeuvre.
      if(last&&last.type===type&&Math.sign(last.sweep)===Math.sign(sweep)&&t-last.t<150000)return {...e,type:'same'};
      last={type,sweep,t};return {...e,type,by:'wind'};
    }).filter(e=>e.type!=='same');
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
  return {detect,winded,options};
})();
if(typeof module!=='undefined')module.exports=SailEvents;
