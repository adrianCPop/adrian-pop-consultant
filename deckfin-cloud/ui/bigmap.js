'use strict';
// Any map over the whole screen, and back. It stays the same map: the drawing follows the new size.
const BigMap=(()=>{
  const FRAMES=['map','atlasMap','routeFrame','passportWorld'];
  let open=null,button=null;
  function set(frame){
    if(open===frame)return;
    const before=open;open=frame;
    for(const f of [before,frame])if(f){
      const on=f===frame,b=f.querySelector('.bigMap');
      f.classList.toggle('big',on);Icon.on(b,on?'close':'full');b.setAttribute('aria-label',on?'Close the full-size map':'Show the map full size');b.setAttribute('aria-pressed',on);
      if(f.id==='map')$('playBar').classList.toggle('bigBar',on);
    }
    document.body.classList.toggle('mapOpen',!!frame);
    if([before,frame].some(f=>f?.id==='routeFrame'))Route.refit();
    (frame?frame.querySelector('.bigMap'):button)?.focus({preventScroll:true});
  }
  const close=()=>{if(open)set(null)};
  function mount(){
    for(const id of FRAMES){
      const f=$(id);if(!f)continue;
      let tools=f.querySelector('.tools');if(!tools){tools=el('div','','tools');f.append(tools)}
      const b=el('button','','bigMap');b.type='button';Icon.on(b,'full');b.setAttribute('aria-label','Show the map full size');b.setAttribute('aria-pressed','false');
      b.onclick=()=>{if(open)close();else{button=b;set(f)}};tools.append(b);
    }
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open&&!document.querySelector('dialog[open]')){e.preventDefault();close()}});
  }
  // One finger or the mouse moves a map, two fingers zoom it in steps.
  function hands(canvas,{pan,zoom,when=()=>true,up}){
    const at=new Map();let spread=0;
    const wide=()=>{const [a,b]=[...at.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])};
    canvas.onpointerdown=e=>{if(e.button||!when())return;at.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture?.(e.pointerId);if(at.size===2)spread=wide()};
    canvas.onpointermove=e=>{
      const was=at.get(e.pointerId);if(!was)return;
      at.set(e.pointerId,[e.clientX,e.clientY]);
      if(at.size===1)return pan(e.clientX-was[0],e.clientY-was[1]);
      if(at.size>2)return;
      const now=wide();if(now>spread*1.45){spread=now;zoom(1)}else if(now<spread/1.45){spread=now;zoom(-1)}
    };
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(at.delete(e.pointerId)&&!at.size)up?.()};
  }
  return {mount,close,hands,isOpen:id=>!!open&&(!id||open.id===id)};
})();
