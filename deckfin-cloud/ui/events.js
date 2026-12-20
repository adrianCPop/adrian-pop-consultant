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
  return {detect};
})();
if(typeof module!=='undefined')module.exports=SailEvents;
