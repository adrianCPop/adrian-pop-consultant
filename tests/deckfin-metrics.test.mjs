import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const M=createRequire(import.meta.url)('../deckfin-cloud/ui/metrics.js');
const T0=Date.UTC(2026,5,21,9),near=(a,b,d)=>assert.ok(Math.abs(a-b)<=d,a+' is not '+b);
// A boat steered by a list of [seconds, knots, course], sampled every few seconds.
function sail(steps,every=5,from={lat:38,lon:-28}){
  let {lat,lon}=from,ts=T0;const out=[{ts,lat,lon,sog:steps[0][1],cog:steps[0][2]}];
  for(const [seconds,sog,cog] of steps)for(let t=0;t<seconds;t+=every){
    const d=sog*every/3600/60,r=cog*Math.PI/180;lat+=d*Math.cos(r);lon+=d*Math.sin(r)/Math.cos(lat*Math.PI/180);ts+=every*1000;out.push({ts,lat,lon,sog,cog});
  }
  return out;
}
test('the best mile is the fastest continuous one, with its place',()=>{
  const m=M.analyse(sail([[1800,5,90],[900,8,90],[1800,4,90]]));
  near(m.best.speed,8,.03);
  assert.ok(m.best.start>=355&&m.best.end<=545,m.best.start+'–'+m.best.end);
});
test('a mile is never joined over a gap or a GPS jump',()=>{
  const a=sail([[600,4,90]]),b=sail([[600,4,90]],5,{lat:38.5,lon:-28}).map(p=>({...p,ts:p.ts+3600000}));
  assert.equal(M.analyse([...a,...b]).best,null,'Two pieces of 0.67 NM are not a mile');
  const jump=sail([[1800,5,90]]);jump[200]={...jump[200],lat:38.3};
  near(M.analyse(jump).best.speed,5,.1);
  assert.equal(M.analyse(sail([[300,5,90]])).best,null);
});
test('stops, moving time and speed while moving',()=>{
  const m=M.analyse(sail([[3600,6,0],[1200,0,0],[3600,4,0]]));
  assert.equal(m.stops.length,1);near(m.stoppedMs/60000,20,.2);near(m.movingMs/3600000,2,.01);near(m.movingSpeed,5,.05);
  assert.equal(m.left,T0);near(m.arrived,T0+8400000,6000);
});
test('time tied up before leaving and after arriving is not the passage',()=>{
  const m=M.analyse(sail([[1200,0,0],[3600,5,0],[1200,0,0]]));
  near(m.left,T0+1200000,6000);near(m.arrived,T0+4800000,6000);assert.equal(m.stops.length,0);near(m.passageMs/3600000,1,.01);
});
test('steering: how far the course wanders and the longest straight run',()=>{
  const steady=M.analyse(sail([[3600,5,200]]));near(steady.wander,0,.01);near(steady.straight.miles,5,.05);near(steady.straight.course,200,.1);
  const steps=[];for(let i=0;i<120;i++)steps.push([30,5,200+(i%2?6:-6)]);
  near(M.analyse(sail(steps)).wander,6,.5);
  const tack=M.analyse(sail([[1800,5,350],[1800,5,80]]));near(tack.straight.miles,2.5,.1);near(tack.wander,0,.5);
});
test('a course through north is one course',()=>{
  const steps=[];for(let i=0;i<60;i++)steps.push([60,5,i%2?357:3]);
  const m=M.analyse(sail(steps));assert.ok(m.straight.miles>4.9);assert.ok(m.straight.course<3||m.straight.course>357);
});
test('what each change of course cost in speed',()=>{
  const m=M.analyse(sail([[900,6,45],[20,2,90],[20,3,130],[20,5,135],[900,6,135]]));
  assert.equal(m.turns.length,1);const t=m.turns[0];
  near(t.before,6,.05);near(t.lowest,2,.05);near(t.lost,4,.1);assert.ok(t.recovery>=30&&t.recovery<=80,String(t.recovery));
  assert.equal(t.type,'starboard','Without wind it is a change of course, not a tack');
});
test('slow sampling gives no turn cost instead of a wrong one',()=>{
  assert.deepEqual(M.analyse(sail([[1800,6,45],[1800,6,135]],60)).turns.filter(t=>t.lost!==null),[]);
});
test('what is not measured stays empty',()=>{
  const none=M.analyse(sail([[3600,5,90]]).map(({ts,lat,lon})=>({ts,lat,lon})));
  assert.deepEqual([none.wander,none.straight,none.turns],[null,null,[]]);near(none.best.speed,5,.05);
  for(const p of [[],sail([[5,1,0]]).slice(0,1)])assert.equal(M.analyse(p).best,null);
});
test('the summary says only what the track shows',()=>{
  const text=M.story(M.analyse(sail([[3600,6,0],[1200,0,0],[3600,4,0]]))).join(' ');
  assert.match(text,/Left at 09:00 UTC/);assert.match(text,/10\.0 NM/);assert.match(text,/20 min/);assert.doesNotMatch(text,/wind|tack|gybe|NaN|undefined|null/);
  assert.deepEqual(M.story(M.analyse([])),[]);
});
const later=(p,ms)=>p.map(q=>({...q,ts:q.ts+ms}));
test('drifting between pauses is no passage, and nothing fails',()=>{
  const at=T0-7200000,a=sail([[600,0,0]]),b=later(sail([[1800,.4,90]]),2400000),c=later(sail([[600,0,0]]),6000000);
  const m=M.analyse([...a,...b,...c]);assert.deepEqual(M.story(m),[]);assert.ok(at);
});
test('night and pauses count from leaving to arriving',()=>{
  // Tied up from 23:00 the evening before, sailing from 09:00.
  const dock=later(sail([[36000,0,0]],60),-36000000),m=M.analyse([...dock,...sail([[3600,5,0]],60).slice(1)]);
  assert.equal(m.nightMs,0);near(m.left,T0,60000);
});
test('a blip or a recorder pause at the dock does not move the departure',()=>{
  const dock=sail([[7200,0,0]],30);dock[60].sog=.6;dock[61].sog=.7;
  const go=later(sail([[3600,5,0]],30),7200000).slice(1),m=M.analyse([...dock,...go]);
  near(m.left,T0+7200000,60000);assert.deepEqual(m.stops,[]);
  const two=[...sail([[1800,0,0]],30),...later(sail([[1800,0,0],[3600,5,0]],30),30600000)],n=M.analyse(two);
  near(n.left,T0+32400000,60000);assert.deepEqual([n.stops,n.gaps],[[],0]);
});
test('hours at anchor are one stop, whatever the sampling and the wandering of the GPS',()=>{
  // An imported track has no speed of its own: it is worked out from position to position, so wandering looks like speed.
  let seed=7;const R=()=>(seed=seed*48271%2147483647)/2147483647-.5;
  for(const every of [1,5,10,30])for(const metres of [2,4])for(const kind of ['gpx','none','device']){
    const p=sail([[3600,5,45],[10800,0,45],[3600,5,45]],every);let x=0,y=0;const g=Math.exp(-every/30),w=Math.sqrt(1-g*g)*metres*3.4/111000;
    for(const q of p){x=x*g+R()*w;y=y*g+R()*w;q.lat+=x;q.lon+=y}
    p.forEach((q,i)=>{const a=p[Math.max(0,i-1)],d=Math.hypot(q.lat-a.lat,(q.lon-a.lon)*Math.cos(q.lat*Math.PI/180))*60;if(kind==='none'){delete q.sog;delete q.cog}else q.sog=kind==='gpx'?d*3600/every:Math.max(0,q.sog+R()*1.6)});
    const m=M.analyse(p),at=[every,metres,kind].join(' ');
    assert.equal(m.stops.length,1,at);near(m.stops[0].ms/60000,180,5);near(m.miles,10,every===1?1.5:.6);assert.ok(Math.abs(m.movingSpeed-5)<.7,at+' '+m.movingSpeed);
  }
});
test('circling in one place is not a stop',()=>{
  for(const seconds of [90,180,240]){const p=[];for(let t=0;t<2400;t+=5){const a=t/seconds*2*Math.PI,r=3*seconds/3600/2/Math.PI/60;p.push({ts:T0+t*1000,lat:38+r*Math.sin(a),lon:-28+r*Math.cos(a)/Math.cos(38*Math.PI/180),sog:3,cog:(360-a*180/Math.PI%360)%360})}
    assert.deepEqual(M.analyse(p).stops,[],String(seconds));}
});
test('a course that is only a little slower is no cost of turning',()=>{
  const steps=[];for(let i=0;i<14;i++)steps.push([360,i%2?7.3:8,i%2?120:45]);assert.doesNotMatch(said(sail(steps)),/cost/);
});
test('swinging at anchor and stray positions add no miles',()=>{
  const p=sail([[7200,5,0],[7200,0,0],[7200,5,0]],10);let k=0;for(const q of p)if(q.sog===0){q.lat+=(k%2?1:-1)*.00005;k++}
  near(M.analyse(p).miles,20,.1);near(M.analyse(p).movingSpeed,5,.05);
  const stray=sail([[7200,5,0]],10);stray[300]={...stray[300],lon:stray[300].lon+.1};stray[500]={...stray[500],lon:stray[500].lon+.0025};
  const m=M.analyse(stray);near(m.miles,10,.1);near(m.best.speed,5,.1);
});
test('very long and cut recordings say what they are',()=>{
  const m=M.analyse(sail([[14400,5,0],[3600,0,0],[14400,5,0]],1));assert.equal(m.stops.length,1);assert.equal(m.turnsKnown,false);
  const text=M.story(M.analyse(sail([[3600,5,0]]),{truncated:true})).join(' ');assert.match(text,/^Only the last part/);assert.doesNotMatch(text,/Left at/);
});
test('a sparse stretch does not hide the best mile elsewhere',()=>{
  const p=[...sail([[7200,5,0]],10)],q=later(sail([[720,9,0]],240,p.at(-1)),7200000).slice(1);
  const best=M.analyse([...p,...q]).best;assert.ok(best&&best.speed>=5&&best.speed<9,'The mile that has enough positions still counts');
});
const said=(p,o)=>M.findings(p,M.analyse(p,o)).map(f=>f.text).join('\n');
test('findings: where the pace changed, with its place',()=>{
  const p=sail([[3600,6,0],[3600,6,0],[7200,3,0]],10),f=M.findings(p,M.analyse(p)).find(f=>/Fastest/.test(f.text));
  assert.match(f.text,/^Fastest in the first third, 6\.0 kn, and slowest in the last, 3\.0 kn/);assert.ok(f.start>=0&&f.end>f.start);
  assert.doesNotMatch(said(sail([[7200,5,0]],10)),/Fastest/,'An even pace is not news');
});
test('findings: what the turns cost and which side costs more',()=>{
  const steps=[[600,6,45]];for(let i=0;i<8;i++){const to=i%2?45:135;steps.push([20,i%2?4.5:2,90],[20,i%2?5:3,to],[600,6,to])}
  const text=said(sail(steps));assert.match(text,/8 measured turns cost about 0\.\d\d NM/);assert.match(text,/Turns to starboard cost more: 4\.0 kn against 1\.5 kn to port/);
});
test('findings: a detour is stated without a reason for it',()=>{
  const steps=[];for(let i=0;i<6;i++)steps.push([900,6,i%2?45:315]);
  assert.match(said(sail(steps)),/1\.4\d? times the direct distance.*cannot tell why/);
});
test('findings: steering by day and by night',()=>{
  const steps=[];for(let i=0;i<960;i++)steps.push([30,5,180+(i%2?1:-1)*(i<400?3:9)]);
  const p=sail(steps,10).map(q=>({...q,ts:q.ts+4*3600000})),text=said(p.map(q=>({...q,ts:q.ts+5*3600000})));
  assert.match(text,/wandered more at night, ±\d+°, than by day, ±\d+°/);
});
test('findings say nothing on short, silent or unmeasured tracks',()=>{
  for(const p of [[],sail([[60,5,0]]),sail([[7200,0,0]]),sail([[7200,5,0]]).map(({ts,lat,lon})=>({ts,lat,lon}))])for(const f of M.findings(p,M.analyse(p)))assert.doesNotMatch(f.text,/NaN|undefined|null/);
  assert.deepEqual(M.findings([],M.analyse([])),[]);
});
test('legs of a trip are compared only when there is something to compare',()=>{
  const leg=(name,kn,h)=>({name,metrics:M.analyse(sail([[h*3600,kn,0]],10))});
  assert.deepEqual(M.compare([leg('A',5,1)]),[]);
  const text=M.compare([leg('A',5,3),leg('B',6.5,2)]).join('\n');assert.match(text,/Fastest under way: B, 6\.5 kn/);assert.match(text,/Longest by GPS: A, 15\.0 NM/);
});
test('short tacks, dropouts and light air are sailing, not a stop',()=>{
  const tacks=[];for(let i=0;i<60;i++)tacks.push([110,3,i%2?45:315],[10,.3,0]);
  let m=M.analyse(sail(tacks));assert.deepEqual(m.stops,[]);assert.ok(m.miles>5,String(m.miles));
  const drop=sail([[7200,4,0]],10);for(let i=0;i<drop.length;i+=12)drop[i].sog=0;
  m=M.analyse(drop);assert.deepEqual(m.stops,[]);near(m.miles,8,.1);near(m.passageMs/3600000,2,.05);
  const light=[];for(let i=0;i<240;i++)light.push([30,i%2?2.1:.3,90]);
  m=M.analyse(sail(light));assert.deepEqual(m.stops,[]);near(m.movingSpeed,1.2,.1);
});
test('a slower new course is not the price of the turn',()=>{
  for(const minutes of [4,10]){
    const steps=[];for(let i=0;i<14;i++)steps.push([minutes*60,i%2?5:8,i%2?120:45]);
    const p=sail(steps),text=said(p);assert.doesNotMatch(text,/cost/,text);
    assert.doesNotMatch(M.story(M.analyse(p)).join(' '),/typically losing [1-9]/);
  }
});
test('a cut recording and a short hop make no claims about the whole',()=>{
  assert.doesNotMatch(said(sail([[7200,6,0],[7200,3,0]],10),{truncated:true}),/third|direct/);
  const leg=(name,kn,s)=>({name,metrics:M.analyse(sail([[s,kn,0]],5))});
  assert.match(M.compare([leg('Hop',9,120),leg('Crossing',6,7200),leg('Return',5,7200)]).join('\n'),/Fastest under way: Crossing/);
});
