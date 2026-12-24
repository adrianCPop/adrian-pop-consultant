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
