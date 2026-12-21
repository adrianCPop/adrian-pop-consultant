'use strict';
// What a GPS track says about the sailing: best mile, stops, steering and turns. Only from what was recorded.
const Metrics=(()=>{
  const node=typeof module!=='undefined',A=node?require('./activity.js'):Activity,S=node?require('./sailing.js'):Sailing,E=node?require('./events.js'):SailEvents;
  const GAP=300000,JUMP=50,rad=Math.PI/180,num=Number.isFinite;
  const median=v=>{if(!v.length)return null;const s=[...v].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
  const off=(a,b)=>Math.abs(A.wrap(a-b));
  // Whether the boat can really have gone from one position to the next. A stray position moves it miles in seconds.
  function real(p,i){
    const dt=p[i].ts-p[i-1].ts;if(!(dt>0)||dt>GAP)return false;
    const kn=A.distanceNM(p[i-1],p[i])*3600000/dt,said=num(p[i].sog)&&num(p[i-1].sog)?2*Math.max(p[i].sog,p[i-1].sog)+8:JUMP;
    return kn<=Math.min(JUMP,said);
  }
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
    const bestMile=best(p,parts),turnsKnown=p.length<=20000;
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
