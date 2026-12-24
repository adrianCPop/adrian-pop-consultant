// A classic pocket compass in three dimensions: a brass case with a lid, a paper card with north up, and a needle that shows the course.
// It is drawn on a plain canvas. Only the bearings are data. The swing is how a needle settles, not a measurement.
const Compass=(()=>{
  const RAD=Math.PI/180,TILT=50*RAD,OPEN=114*RAD;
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

  let canvas=null,pen=null,frame=0,then=0,seen=false,held=null;
  const course={x:0,v:0,to:null},heading={x:0,v:0,to:null},tilt={x:0,v:0},yaw={x:0,v:0},shown={x:0,v:0},lid={x:0,v:0,open:true,wait:0};
  const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

  const BRASS=[[0,'#fbe9b4'],[.22,'#d9ac55'],[.5,'#a87428'],[.72,'#e3bd6c'],[1,'#7d5118']],WALL=[[0,'#8a5c1e'],[.2,'#efcf85'],[.38,'#b98435'],[.7,'#7a4f18'],[.9,'#c4924a'],[1,'#64400f']];
  function draw(){
    const d=devicePixelRatio||1,w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
    const g=pen,t=tilt.x,s=Math.min(w*.44,h/3.82),cx=w/2,cy=h-s*1.12;
    const see=v=>{const [x,y]=project(v,t,yaw.x);return [cx+x*s,cy-y*s]};
    // Draw on any plane as if it were paper: o is its middle, e points right and n points up on the sheet.
    const sheet=(o,e,n)=>{const a=see(o),b=see(o.map((v,i)=>v+e[i])),c=see(o.map((v,i)=>v+n[i]));g.setTransform(d*(b[0]-a[0]),d*(b[1]-a[1]),d*(a[0]-c[0]),d*(a[1]-c[1]),d*a[0],d*a[1])};
    const level=(z,bearing=0)=>{const b=bearing*RAD;sheet([0,0,z],[Math.cos(b),-Math.sin(b),0],[Math.sin(b),Math.cos(b),0])};
    const disc=r=>{g.beginPath();g.arc(0,0,r,0,7)},line=(r,wide,ink)=>{disc(r);g.lineWidth=wide;g.strokeStyle=ink;g.stroke()};
    const metal=(stops,x0,y0,x1,y1)=>{const p=g.createLinearGradient(x0,y0,x1,y1);for(const [at,c] of stops)p.addColorStop(at,c);return p};
    // The star that is printed on the card and engraved in the lid.
    const rose=(r,light,dark)=>{for(let i=0;i<16;i++){const k=i>>1,long=k%2===0,a=(k*45)*RAD,q=a+(i%2?22.5:-22.5)*RAD,R=long?r:r*.62,m=r*.2;g.beginPath();g.moveTo(0,0);g.lineTo(Math.sin(a)*R,-Math.cos(a)*R);g.lineTo(Math.sin(q)*m,-Math.cos(q)*m);g.closePath();g.fillStyle=i%2?dark:light;g.fill()}};
    g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);g.globalAlpha=1;
    // Shadow, then the case: a stack of rings makes its wall.
    level(-.34);let paint=g.createRadialGradient(0,0,.7,0,0,1.16);paint.addColorStop(0,Theme.pick('#000000d0','#0f2b3a66'));paint.addColorStop(1,'#00000000');g.fillStyle=paint;disc(1.16);g.fill();
    for(let z=-.3;z<=0;z+=.015){const r=z<-.22?1-(-.22-z)*1.1:1;level(z);g.fillStyle=metal(WALL,-1,0,1,0);disc(r);g.fill();if(Math.abs(z+.15)<.008)line(r,.012,'#5a390d')}
    level(0);g.fillStyle=metal(BRASS,-.8,-.8,.8,.8);disc(1);g.fill();line(.985,.012,'#fff3cf');line(.925,.02,'#6b4413');
    // The card, set down in the case.
    level(-.03);g.fillStyle='#4a2f0e';disc(.91);g.fill();
    level(-.055);paint=g.createRadialGradient(-.2,-.25,.1,0,0,.9);paint.addColorStop(0,'#fffaf0');paint.addColorStop(.75,'#f3e7cc');paint.addColorStop(1,'#d3bd92');g.fillStyle=paint;disc(.885);g.fill();
    line(.86,.008,'#5b4630');line(.755,.006,'#5b4630');
    for(let a=0;a<360;a+=5){const r=a*RAD,in_=a%45===0?.755:a%15===0?.785:.825;g.strokeStyle='#33271a';g.lineWidth=a%45===0?.022:.01;g.beginPath();g.moveTo(Math.sin(r)*.86,-Math.cos(r)*.86);g.lineTo(Math.sin(r)*in_,-Math.cos(r)*in_);g.stroke()}
    rose(.47,'#dcc79c','#a98c58');
    g.textAlign='center';g.textBaseline='middle';
    for(const [text,x,y] of [['N',0,-.61],['E',.61,0],['S',0,.62],['W',-.61,0]]){g.font='700 .23px Georgia,"Times New Roman",serif';g.fillStyle=text==='N'?'#a3230f':'#2b2118';g.fillText(text,x,y)}
    // A needle: two halves, each with a ridge, so one side catches the light. The coloured half shows the bearing.
    const needle=(of,long,wide,z,front,back)=>{
      const b=of.x*RAD,cos=Math.cos(b),sin=Math.sin(b),dip=still()?0:Math.max(-.03,Math.min(.03,of.v*.0003));
      const at=(x,y,up)=>see([x*cos+y*sin,y*cos-x*sin,z+up+y*dip]),shape=(ink,...list)=>{g.beginPath();for(const p of list)g.lineTo(p[0],p[1]);g.closePath();g.fillStyle=ink;g.fill()};
      g.setTransform(d,0,0,d,0,0);
      const low=(x,y)=>{const p=[x*cos+y*sin+.02,y*cos-x*sin-.028];return see([p[0],p[1],-.05])};shape('#2b190040',low(0,long),low(wide,0),low(0,-long),low(-wide,0));
      const sunny=cos*-.8+sin*-.4>0,l=[-wide,0,0],r=[wide,0,0],ridge=at(0,0,.03);
      for(const [y,ink] of [[-long,back],[long,front]])for(const [side,left] of [[l,true],[r,false]])shape(ink[left===!sunny?0:1],at(0,y,0),at(...side),ridge);
    };
    if(heading.to!==null)needle(heading,.56,.05,-.05,['#2c9c98','#0d6a6f'],['#c9cfce','#8d9896']);
    g.globalAlpha=Math.min(1,Math.max(0,shown.x));
    if(shown.x>.02)needle(course,.76,.085,-.04,['#e2472a','#a3230f'],['#5a6b76','#26343d']);
    g.globalAlpha=1;
    level(-.005);g.fillStyle=metal(BRASS,-.07,-.07,.07,.07);disc(.07);g.fill();line(.07,.01,'#6b4413');
    // Light on the glass
    level(.02);paint=g.createLinearGradient(-.7,-.8,.1,.1);paint.addColorStop(0,'#ffffff70');paint.addColorStop(.6,'#ffffff00');g.fillStyle=paint;
    g.beginPath();g.arc(0,0,.9,Math.PI*.95,Math.PI*1.72);g.quadraticCurveTo(-.2,-.42,-.89,.14);g.closePath();g.fill();
    // The lid turns on a hinge behind north. It is over the case when shut and stands behind it when open.
    const a=lid.x,along=[0,-Math.cos(a),Math.sin(a)],out=[0,Math.sin(a),Math.cos(a)],outside=Math.cos(a+t)>0,thick=.1;
    const plate=k=>sheet([0,1.02+along[1]+out[1]*k,.02+along[2]+out[2]*k],[1,0,0],along.map(v=>-v));
    for(let i=0;i<=8;i++){const k=(outside?i:8-i)/8*thick;plate(k);g.fillStyle=metal(WALL,-1,0,1,0);disc(1-(k>.07?(k-.07)*.8:0));g.fill()}
    if(outside){plate(thick);g.fillStyle=metal(BRASS,-.8,-.8,.8,.8);disc(.97);g.fill();line(.86,.014,'#7d5118');line(.83,.008,'#fbe9b4');rose(.62,'#f3d896','#94641f');line(.68,.01,'#7d5118')}
    else{
      plate(0);g.fillStyle=metal(BRASS,.8,-.8,-.8,.8);disc(.99);g.fill();line(.975,.012,'#fff3cf');
      plate(.05);paint=g.createRadialGradient(.3,-.35,.05,0,0,.92);for(const [at,c] of [[0,'#fff0c4'],[.35,'#dcb262'],[.8,'#a87428'],[1,'#6b4413']])paint.addColorStop(at,c);g.fillStyle=paint;disc(.91);g.fill();
      line(.78,.01,'#7d5118');line(.76,.006,'#fbe9b4');rose(.6,'#e9c67c','#8f6120');line(.66,.008,'#7d5118');
    }
    // The hinge
    g.setTransform(d,0,0,d,0,0);const p=see([-.24,1.03,.02]),q=see([.24,1.03,.02]);g.lineCap='round';
    for(const [wide,ink] of [[.11,'#6b4413'],[.08,'#c4924a'],[.03,'#fbe9b4']]){g.beginPath();g.moveTo(...p);g.lineTo(...q);g.lineWidth=s*wide;g.strokeStyle=ink;g.stroke()}
  }
  function step(now){
    frame=0;if(!seen||document.hidden)return;
    const dt=Math.min(.1,(now-then)/1000||.016);then=now;
    if(still()){tilt.x=TILT;lid.x=lid.open?OPEN:0;yaw.x=held?yaw.x:0;shown.x=course.to===null?0:1;for(const s of [course,heading])if(s.to!==null){s.x=s.to;s.v=0}draw();return}
    spring(tilt,TILT,dt,26,8);lid.wait=Math.max(0,lid.wait-dt);if(!lid.wait)spring(lid,lid.open?OPEN:0,dt,30,lid.open?7:11);if(lid.x<0){lid.x=0;lid.v*=-.2}if(!held)spring(yaw,0,dt,40,7);spring(shown,course.to===null?0:1,dt,60,13);
    for(const s of [course,heading])if(s.to!==null)spring(s,s.to,dt,55,6.5);
    draw();
    const rest=s=>Math.abs(s.v)<.02,quiet=!lid.wait&&rest(lid)&&Math.abs(lid.x-(lid.open?OPEN:0))<.003&&rest(tilt)&&Math.abs(tilt.x-TILT)<.002&&rest(yaw)&&Math.abs(yaw.x)<.002&&!held&&rest(shown)&&[course,heading].every(s=>s.to===null||Math.abs(s.v)<.2&&Math.abs(s.x-s.to)<.1);
    if(!quiet)wake();
  }
  function wake(){if(!frame&&seen&&canvas&&typeof requestAnimationFrame==='function'){if(performance.now()-then>200)then=performance.now()-16;frame=requestAnimationFrame(step)}}
  function set(cog,hdt=null){
    for(const [s,b] of [[course,cog],[heading,hdt]]){
      if(b===null||!Number.isFinite(b)){s.to=null;s.v=0;continue}
      const to=s.to===null?b:turn(s.to,b);
      if(s.to===null)s.x=to;s.to=to;
    }
    wake();
  }
  function mount(node){
    if(!node?.getContext)return;
    canvas=node;pen=canvas.getContext('2d');
    // The lid opens each time the compass comes into view.
    const look=on=>{if(on&&!seen){tilt.x=.35;tilt.v=lid.x=lid.v=0;lid.wait=.35;lid.open=true}seen=on;wake()};
    if(typeof IntersectionObserver==='function')new IntersectionObserver(e=>look(e.at(-1).isIntersecting)).observe(canvas);else look(true);
    new ResizeObserver(wake).observe(canvas);document.addEventListener('visibilitychange',wake);
    // Turn it with a finger and it comes back by itself. A tap shuts or opens the lid.
    canvas.onpointerdown=e=>{if(e.button)return;held={x:e.clientX,yaw:yaw.x};canvas.setPointerCapture?.(e.pointerId);wake()};
    canvas.onpointermove=e=>{if(!held)return;if(Math.abs(e.clientX-held.x)>6)held.moved=true;yaw.x=Math.max(-.8,Math.min(.8,held.yaw+(e.clientX-held.x)*.008));yaw.v=0;wake()};
    canvas.onpointerup=canvas.onpointercancel=e=>{if(!held)return;if(e.type==='pointerup'&&!held.moved){lid.open=!lid.open;lid.wait=0}held=null;wake()};
  }
  return {...pure,mount,set,repaint:wake};
})();
if(typeof module!=='undefined')module.exports=Compass;
