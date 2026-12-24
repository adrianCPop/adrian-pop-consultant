'use strict';
// Any map over the whole screen, and back. It stays the same map: the drawing follows the new size.
const BigMap=(()=>{
  const FRAMES=['map','atlasMap','routeFrame','passportWorld'];
  let open=null,button=null,behind=[],own=false;
  function set(frame){
    if(open===frame)return;
    const before=open;open=frame;
    for(const f of [before,frame])if(f){
      const on=f===frame,b=f.querySelector('.bigMap');
      f.classList.toggle('big',on);Icon.on(b,on?'close':'full');b.setAttribute('aria-label',on?'Close the full-size map':'Show the map full size');b.setAttribute('aria-pressed',on);
      if(f.id==='map')$('playBar').classList.toggle('bigBar',on);
    }
    // Nothing behind the map takes the focus. Windows opened from it still do.
    for(const n of behind)n.removeAttribute('inert');behind=[];
    if(frame){
      const keep=[frame,...(frame.id==='map'?[$('playBar')]:[])];
      for(let n=frame;n.parentElement&&n!==document.body;n=n.parentElement)for(const x of n.parentElement.children)if(x!==n&&!x.matches('dialog,script,style')&&!x.hasAttribute('inert')&&!keep.some(k=>x.contains(k))){x.setAttribute('inert','');behind.push(x)}
    }
    document.body.classList.toggle('mapOpen',!!frame);
    if([before,frame].some(f=>f?.id==='routeFrame'))Route.refit();
    (frame?frame.querySelector('.bigMap'):button)?.focus({preventScroll:true});
  }
  // Opening is a step of its own, so Back closes the map also on the first page of a tab.
  function show(frame){button=frame.querySelector('.bigMap');set(frame);history.pushState({...history.state,map:true},'')}
  function close(step=true){if(!open)return;set(null);if(step&&history.state?.map){own=true;history.back()}}
  // True when the browser's step was only about the map.
  function stepped(){if(own){own=false;return true}if(open){set(null);return true}return false}
  function mount(){
    for(const id of FRAMES){
      const f=$(id);if(!f)continue;
      let tools=f.querySelector('.tools');if(!tools){tools=el('div','','tools');f.append(tools)}
      const b=el('button','','bigMap');b.type='button';Icon.on(b,'full');b.setAttribute('aria-label','Show the map full size');b.setAttribute('aria-pressed','false');
      b.onclick=()=>{if(open)close();else show(f)};tools.append(b);
      // One button for what lies on the map. The choices stay out of the way until then.
      const box=f.querySelector('.basemap');if(!box)continue;
      const l=el('button','','layersButton');l.type='button';Icon.on(l,'layers');l.setAttribute('aria-label','Layers of the map');l.title='Layers';l.setAttribute('aria-expanded','false');
      const layers=on=>{f.classList.toggle('layersOpen',on);l.setAttribute('aria-expanded',String(on))};
      l.onclick=()=>layers(!f.classList.contains('layersOpen'));tools.prepend(l);
      document.addEventListener('pointerdown',e=>{if(!box.contains(e.target)&&!l.contains(e.target))layers(false)});
      f.addEventListener('keydown',e=>{if(e.key==='Escape'&&f.classList.contains('layersOpen')){e.stopPropagation();layers(false);l.focus()}});
    }
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open&&!document.querySelector('dialog[open]')){e.preventDefault();close()}});
  }
  // On a page one finger scrolls past the map and two move it. Full size, one finger is enough. A mouse always moves it.
  const full=canvas=>!!open&&open.contains(canvas);
  function share(canvas,holds=()=>false){
    const stop=e=>{if(e.cancelable&&(e.touches.length>1||holds()))e.preventDefault()};
    canvas.addEventListener('touchstart',stop,{passive:false});canvas.addEventListener('touchmove',stop,{passive:false});
  }
  const alone=(canvas,e)=>e.pointerType==='touch'&&!full(canvas);
  function hint(canvas){
    const f=canvas.parentElement;let n=f.querySelector('.twoFingers');
    if(!n){n=el('div','Use two fingers to move the map','twoFingers');n.setAttribute('aria-hidden','true');f.append(n)}
    n.classList.add('on');clearTimeout(n.timer);n.timer=setTimeout(()=>n.classList.remove('on'),1500);
  }
  function hands(canvas,{pan,zoom,up}){
    const at=new Map();let spread=0,across=0;
    const wide=()=>{const [a,b]=[...at.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])};
    share(canvas);
    canvas.onpointerdown=e=>{if(e.button)return;at.set(e.pointerId,[e.clientX,e.clientY]);across=0;canvas.setPointerCapture?.(e.pointerId);if(at.size===2)spread=wide()};
    canvas.onpointermove=e=>{
      const was=at.get(e.pointerId);if(!was)return;
      at.set(e.pointerId,[e.clientX,e.clientY]);
      const dx=e.clientX-was[0],dy=e.clientY-was[1];
      if(at.size===1){if(!alone(canvas,e))return pan(dx,dy);across+=dx;if(Math.abs(across)>16)hint(canvas);return}
      if(at.size>2)return;
      pan(dx/2,dy/2);
      const now=wide();if(now>spread*1.45){spread=now;zoom(1)}else if(now<spread/1.45){spread=now;zoom(-1)}
    };
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(at.delete(e.pointerId)&&!at.size)up?.()};
  }
  return {mount,close,stepped,hands,share,alone,hint,isOpen:id=>!!open&&(!id||open.id===id)};
})();
