// A small compass in three dimensions: a bowl, a card with north up, and a boat that turns to the course.
// It is drawn on a plain canvas. Only the bearings are data. The swing is how a card in oil moves, not a measurement.
const Compass=(()=>{
  const RAD=Math.PI/180,TILT=52*RAD;
  // The nearest way round, so 350° to 10° goes over north.
  const turn=(from,to)=>from+((to-from)%360+540)%360-180;
  // A damped spring. Small steps keep it steady when a frame comes late.
  function spring(s,to,dt,stiff,damp){
    for(let left=Math.min(dt,.1);left>0;left-=.008){const h=Math.min(left,.008);s.v+=((to-s.x)*stiff-s.v*damp)*h;s.x+=s.v*h}
    return s;
  }
  // East, north, up in; right, up, towards the viewer out. Without a tilt it is a plan seen from above.
  function project([x,y,z],tilt,yaw=0){
    const a=x*Math.cos(yaw)-y*Math.sin(yaw),b=x*Math.sin(yaw)+y*Math.cos(yaw);
    return [a,b*Math.cos(tilt)+z*Math.sin(tilt),z*Math.cos(tilt)-b*Math.sin(tilt)];
  }
  const pure={turn,spring,project};
  if(typeof document==='undefined')return pure;

  let canvas=null,pen=null,frame=0,then=0,lively=0,seen=false,held=null;
  const course={x:0,v:0,to:null},heading={x:0,v:0,to:null},tilt={x:0,v:0},yaw={x:0,v:0},shown={x:0,v:0};
  const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The boat -------------------------------------------------------------------
  const HALF=[[0,.5],[.075,.36],[.125,.18],[.145,-.04],[.135,-.24],[.1,-.42]],SIDE=[...HALF,...HALF.slice(1).reverse().map(([x,y])=>[-x,y])];
  const FACES=(()=>{
    const deck=SIDE.map(([x,y])=>[x,y,.17+(y>0?y*.09:0)]),low=SIDE.map(([x,y])=>[x*.6,y*.84,.02]),list=[];
    deck.forEach((p,i)=>{const j=(i+1)%deck.length;list.push({at:[p,deck[j],low[j],low[i]],ink:'hull'})});
    list.push({at:deck,ink:'deck'});
    const well=[[.06,-.12],[.075,-.36],[-.075,-.36],[-.06,-.12]].map(([x,y])=>[x,y,.175]);list.push({at:well,ink:'well',over:.05});
    const roof=[[0,.22],[.06,.08],[.06,-.08],[-.06,-.08],[-.06,.08]].map(([x,y])=>[x,y,.225]);
    roof.forEach((p,i)=>{const q=roof[(i+1)%roof.length];list.push({at:[p,q,[q[0],q[1],.17],[p[0],p[1],.17]],ink:'deck',over:.03})});list.push({at:roof,ink:'deck',over:.05});
    // The sails stand a little to one side, so they are seen from every bearing.
    const strips=(foot,head,belly,n=4)=>{
      const at=t=>{const l=foot[0].map((v,i)=>v+(head[i]-v)*t),r=foot[1].map((v,i)=>v+(head[i]-v)*t);return {l,m:l.map((v,i)=>(v+r[i])/2+(i===0?belly*(1-t*.8):0)),r}};
      const out=[];for(let i=0;i<n;i++){const a=at(i/n),b=at((i+1)/n);out.push([a.l,a.m,b.m,b.l],[a.m,a.r,b.r,b.m])}return out;
    };
    for(const at of strips([[0,.1,.3],[.15,-.36,.3]],[0,.08,1.08],.05))list.push({at,ink:'main',thin:true});
    for(const at of strips([[0,.47,.24],[.11,.08,.27]],[0,.1,.9],.05))list.push({at,ink:'jib',thin:true});
    return list;
  })();
  const LIGHT=(()=>{const l=[-.45,.35,.82],n=Math.hypot(...l);return l.map(v=>v/n)})();
  const mix=(hex,by)=>{const n=parseInt(hex.slice(1),16),f=v=>Math.round(Math.max(0,Math.min(255,by<1?v*by:v+(255-v)*(by-1))));return 'rgb('+f(n>>16)+','+f(n>>8&255)+','+f(n&255)+')'};

  function draw(now){
    const d=devicePixelRatio||1,w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
    const pick=Theme.pick,g=pen,t=tilt.x,s=Math.min(w*.455,h*(.43+.13*Math.sin(t)/Math.sin(TILT))),cx=w/2,cy=h*.5+s*.1*Math.sin(t);
    const see=(v,a=yaw.x)=>{const [x,y,z]=project(v,t,a);return [cx+x*s,cy-y*s,z]};
    // Draw on a level at height z as if it were paper. Turn it by a bearing.
    const level=(z,bearing=0,lean=[0,0])=>{
      const o=see([0,0,z]),b=bearing*RAD,e=see([Math.cos(b),-Math.sin(b),z+Math.cos(b)*lean[0]-Math.sin(b)*lean[1]]),n=see([Math.sin(b),Math.cos(b),z+Math.sin(b)*lean[0]+Math.cos(b)*lean[1]]);
      g.setTransform(d*(e[0]-o[0]),d*(e[1]-o[1]),-d*(n[0]-o[0]),-d*(n[1]-o[1]),d*o[0],d*o[1]);
    };
    const flat=()=>g.setTransform(d,0,0,d,0,0),disc=r=>{g.beginPath();g.arc(0,0,r,0,7)};
    flat();g.clearRect(0,0,w,h);g.globalAlpha=1;
    // Shadow under the bowl
    level(-.3);let paint=g.createRadialGradient(0,0,.6,0,0,1.12);paint.addColorStop(0,pick('#00060acc','#0f2b3a55'));paint.addColorStop(1,'#00000000');g.fillStyle=paint;disc(1.12);g.fill();
    // The bowl: a stack of rings makes its wall, lit from the left.
    flat();const wall=g.createLinearGradient(cx-s,0,cx+s,0);for(const [at,c] of pick([[0,'#6d8f9c'],[.18,'#35525f'],[.55,'#16303c'],[.9,'#0b1d26'],[1,'#29424e']],[[0,'#f4f8fa'],[.18,'#b9cbd3'],[.55,'#7d95a0'],[.9,'#5a727d'],[1,'#a5b8c1']]))wall.addColorStop(at,c);
    for(let z=-.26;z<=0;z+=.02){const o=see([0,0,z]),r=1-(z<-.2?(-.2-z)*.9:0);g.beginPath();g.ellipse(o[0],o[1],s*r,s*r*Math.cos(t),0,0,7);g.fillStyle=wall;g.fill()}
    level(0);paint=g.createLinearGradient(-1,-1,1,1);for(const [at,c] of pick([[0,'#a9c4ce'],[.35,'#47636f'],[.6,'#223d49'],[1,'#7f9ca7']],[[0,'#ffffff'],[.35,'#c9d8de'],[.6,'#93a9b3'],[1,'#f2f7f9']]))paint.addColorStop(at,c);g.fillStyle=paint;disc(1);g.fill();
    // The well inside the ring, then the card, which leans as it swings.
    g.fillStyle=pick('#040f15','#5f7782');disc(.915);g.fill();
    const swing=Math.max(-.075,Math.min(.075,course.v*.0006)),bob=still()?0:Math.min(1,lively/2)*.012,lean=[swing+Math.sin(now/900)*bob,Math.cos(now/1150)*bob];
    level(-.05,0,lean);paint=g.createRadialGradient(-.25,-.3,.1,0,0,.9);paint.addColorStop(0,pick('#1d4152','#ffffff'));paint.addColorStop(1,pick('#0a1f2a','#d9e6eb'));g.fillStyle=paint;disc(.89);g.fill();
    g.lineWidth=.008;g.strokeStyle=pick('#4a6f7e','#a9bfc8');disc(.6);g.stroke();
    for(let a=0;a<360;a+=5){
      const big=a%45===0,mid=a%15===0,r=a*RAD;g.strokeStyle=big?pick('#eef7f9','#0f2b3a'):pick('#8aa9b4','#55707c');g.lineWidth=big?.024:.012;
      g.beginPath();g.moveTo(Math.sin(r)*.865,-Math.cos(r)*.865);g.lineTo(Math.sin(r)*(big?.765:mid?.8:.83),-Math.cos(r)*(big?.765:mid?.8:.83));g.stroke();
    }
    g.textAlign='center';g.textBaseline='middle';
    for(const [text,x,y] of [['N',0,-.675],['E',.68,.01],['S',0,.69],['W',-.68,.01]]){g.font='800 '+(text==='N'?.2:.165)+'px '+getComputedStyle(canvas).fontFamily;g.fillStyle=text==='N'?pick('#ff9d6e','#b03f12'):pick('#dcebef','#0f2b3a');g.fillText(text,x,y)}
    // Where each bearing meets the edge.
    const mark=(of,ink)=>{level(-.045,of.x,lean);g.fillStyle=ink;g.beginPath();g.moveTo(0,-.885);g.lineTo(.075,-.735);g.lineTo(0,-.77);g.lineTo(-.075,-.735);g.closePath();g.fill()};
    if(heading.to!==null){mark(heading,pick('#7ed9ca','#0d6a6f'))}
    if(shown.x>.02){
      g.globalAlpha=Math.min(1,shown.x);mark(course,pick('#ff854c','#e05a22'));
      // The boat: its shadow on the card, then its faces from far to near.
      const b=course.x*RAD,cos=Math.cos(b),sin=Math.sin(b),grow=.94*Math.min(1,shown.x),roll=swing*2.2;
      const place=([x,y,z])=>{const X=(x+z*roll)*grow,Y=y*grow,Z=(z-x*roll)*grow,E=X*cos+Y*sin,N=Y*cos-X*sin;return [E,N,Z+E*lean[0]+N*lean[1]]};
      const shape=list=>{g.beginPath();for(const p of list)g.lineTo(p[0],p[1]);g.closePath()};
      flat();g.fillStyle=pick('#00080d88','#0f2b3a2e');shape(SIDE.map(([x,y])=>{const p=place([x,y,0]);return see([p[0]+.05,p[1]-.05,-.04])}));g.fill();
      const inks={hull:pick('#2f7fd1','#1f63b0'),deck:'#f6f9fb',well:'#b98d5e',main:pick('#ffffff','#f1f5f7'),jib:pick('#9fd0f5','#8cc3ee')};
      const faces=FACES.map(f=>{
        const at=f.at.map(place),pts=at.map(p=>see(p)),u=at[1].map((v,i)=>v-at[0][i]),q=at[2].map((v,i)=>v-at[0][i]);
        let n=[u[1]*q[2]-u[2]*q[1],u[2]*q[0]-u[0]*q[2],u[0]*q[1]-u[1]*q[0]];const l=Math.hypot(...n)||1;let lit=(n[0]*LIGHT[0]+n[1]*LIGHT[1]+n[2]*LIGHT[2])/l;
        lit=f.ink==='deck'||f.ink==='well'||f.thin?Math.abs(lit):lit;
        return {f,pts,far:pts.reduce((a,p)=>a+p[2],0)/pts.length+(f.over||0),lit};
      }).sort((a,b)=>a.far-b.far);
      const mast=[see(place([0,.09,.17])),see(place([0,.08,1.1]))];g.lineJoin='round';
      for(const {f,pts,lit} of faces){shape(pts);const ink=mix(inks[f.ink],f.thin?.86+lit*.16:.72+lit*.36);g.fillStyle=ink;g.strokeStyle=f.thin?pick(ink,'#9fb4be'):ink;g.lineWidth=.6;g.fill();g.stroke()}
      g.strokeStyle=pick('#d9e6eb','#33505e');g.lineWidth=Math.max(1.2,s*.014);g.lineCap='round';g.beginPath();g.moveTo(mast[0][0],mast[0][1]);g.lineTo(mast[1][0],mast[1][1]);g.stroke();
      g.globalAlpha=1;
    }
    // Light on the glass
    level(.01);paint=g.createLinearGradient(-.7,-.8,.1,.1);paint.addColorStop(0,'#ffffff'+pick('38','90'));paint.addColorStop(.6,'#ffffff00');g.fillStyle=paint;
    g.beginPath();g.arc(0,0,.9,Math.PI*.95,Math.PI*1.72);g.quadraticCurveTo(-.2,-.42,-.89,.14);g.closePath();g.fill();flat();
  }
  function step(now){
    frame=0;if(!seen||document.hidden)return;
    const dt=Math.min(.1,(now-then)/1000||.016);then=now;
    if(still()){tilt.x=TILT;yaw.x=held?yaw.x:0;shown.x=course.to===null?0:1;for(const s of [course,heading])if(s.to!==null){s.x=s.to;s.v=0}draw(now);return}
    spring(tilt,TILT,dt,26,7);if(!held)spring(yaw,0,dt,40,7);spring(shown,course.to===null?0:1,dt,60,13);
    for(const s of [course,heading])if(s.to!==null)spring(s,s.to,dt,55,8.5);
    lively=Math.max(0,lively-dt);draw(now);
    const rest=s=>Math.abs(s.v)<.02,quiet=rest(tilt)&&Math.abs(tilt.x-TILT)<.002&&rest(yaw)&&!held&&rest(shown)&&[course,heading].every(s=>s.to===null||Math.abs(s.v)<.2&&Math.abs(s.x-s.to)<.1);
    if(!quiet||lively>0)wake();
  }
  function wake(){if(!frame&&seen&&canvas&&typeof requestAnimationFrame==='function'){if(performance.now()-then>200)then=performance.now()-16;frame=requestAnimationFrame(step)}}
  function set(cog,hdt=null){
    for(const [s,b] of [[course,cog],[heading,hdt]]){
      if(b===null||!Number.isFinite(b)){s.to=null;s.v=0;continue}
      const to=s.to===null?b:turn(s.to,b);
      if(s.to===null)s.x=to;else if(Math.abs(to-s.to)>.05)lively=4;
      s.to=to;
    }
    wake();
  }
  function mount(node){
    if(!node?.getContext)return;
    canvas=node;pen=canvas.getContext('2d');
    // It rises each time it comes into view.
    const look=on=>{if(on&&!seen){tilt.x=tilt.v=0;lively=4}seen=on;wake()};
    if(typeof IntersectionObserver==='function')new IntersectionObserver(e=>look(e.at(-1).isIntersecting)).observe(canvas);else look(true);
    new ResizeObserver(wake).observe(canvas);document.addEventListener('visibilitychange',wake);
    // Turn it with a finger. It comes back by itself.
    canvas.onpointerdown=e=>{if(e.button)return;held={x:e.clientX,yaw:yaw.x};canvas.setPointerCapture?.(e.pointerId);wake()};
    canvas.onpointermove=e=>{if(!held)return;yaw.x=held.yaw+(e.clientX-held.x)*.012;yaw.v=0;wake()};
    canvas.onpointerup=canvas.onpointercancel=()=>{if(!held)return;held=null;yaw.x=((yaw.x+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;lively=3;wake()};
  }
  return {...pure,mount,set,repaint:wake};
})();
if(typeof module!=='undefined')module.exports=Compass;
