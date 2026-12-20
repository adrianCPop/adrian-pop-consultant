'use strict';
// Debrief markers on one voyage. The adventure owner places them, the crew follows them.
const Debrief=(()=>{
  let editing=null,at=null,spots=[];
  const room=()=>Together.room();
  const legOf=()=>room()?.legs.find(l=>l.source===current?.source&&l.trip===current?.trip);
  const list=()=>{const leg=legOf();return leg&&points.length?room().markers.filter(m=>m.leg===leg.leg):[]};
  const place=m=>nearest(profile.time,m.ts-points[0].ts);
  const shown=m=>m.ts>=points[0].ts&&m.ts<=points.at(-1).ts;
  const clock=m=>utc(m.ts).slice(0,5);
  function jump(m){
    if(!shown(m)){msg('This moment is before the last 20,000 points shown here.');return}
    seek(place(m));$('map').scrollIntoView({block:'nearest'});draw();
  }
  function badge(g,x,y,n,active){
    g.beginPath();g.moveTo(x,y);g.lineTo(x,y-20);g.lineWidth=2;g.strokeStyle='#081921';g.stroke();
    g.beginPath();g.arc(x,y-28,10,0,Math.PI*2);g.fillStyle=active?'#ff854c':'#ffffff';g.fill();g.stroke();
    g.fillStyle='#081921';g.font='700 11px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(String(n),x,y-28);
  }
  function map(g,track){
    spots=[];const now=+$('scrub').value;
    list().forEach((m,i)=>{if(!shown(m))return;const k=place(m),[x,y]=track(k);badge(g,x,y,i+1,k===now);spots.push({x,y:y-28,m})});
  }
  function chart(g,x,bottom){
    list().forEach((m,i)=>{
      if(!shown(m))return;const px=x(place(m));
      g.beginPath();g.moveTo(px,12);g.lineTo(px,bottom);g.setLineDash([3,4]);g.lineWidth=1;g.strokeStyle=Theme.pick('#e7f2ef','#0c2a35');g.stroke();g.setLineDash([]);
      g.beginPath();g.arc(px,14,8,0,Math.PI*2);g.fillStyle=Theme.pick('#e7f2ef','#0c2a35');g.fill();
      g.fillStyle=Theme.pick('#081921','#ffffff');g.font='700 10px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(String(i+1),px,14);
    });
  }
  function draw(){
    const leg=legOf(),owner=leg&&room().access==='owner',items=list();
    $('debrief').hidden=!leg||!owner&&!items.length;
    if($('debrief').hidden)return;
    $('addMarker').hidden=!owner;
    const now=+$('scrub').value;
    $('markerList').replaceChildren(...items.map((m,i)=>{
      const row=el('li',''),go=button('',()=>jump(m)),text=el('div','');
      go.className='markerGo';go.append(el('span',String(i+1),'markerNo'),el('strong',m.title),el('time',clock(m)+' UTC'));
      if(shown(m)&&place(m)===now)go.setAttribute('aria-current','true');
      text.append(go);if(m.note)text.append(el('p',m.note));row.append(text);
      if(owner){const b=button('Edit',()=>open(m));b.setAttribute('aria-label','Edit marker '+m.title);row.append(b)}
      return row;
    }));
    if(!items.length)$('markerList').append(el('li','Move the replay to a moment worth discussing, then mark it.','hint'));
  }
  function open(m=null){
    stop();editing=m;at=m?.ts??points[+$('scrub').value].ts;
    const f=$('markerForm').elements;
    f.namedItem('title').value=m?.title||'';f.note.value=m?.note||'';moment();
    $('markerMsg').textContent='';$('removeMarker').hidden=$('moveMarker').hidden=!m;$('markerDialog').showModal();f.namedItem('title').focus();
  }
  function moment(){$('markerMoment').textContent=label(current).title+' · '+date(at)+' '+utc(at)+' UTC'}
  async function act(fn){
    $('markerMsg').textContent='';$('markerForm').inert=true;
    try{await fn();$('markerDialog').close();drawMap();drawChart()}catch(err){$('markerMsg').textContent=err.message}finally{$('markerForm').inert=false}
  }
  function mount(){
    $('addMarker').onclick=()=>open();$('cancelMarker').onclick=()=>$('markerDialog').close();
    $('moveMarker').onclick=()=>{at=points[+$('scrub').value].ts;moment()};
    $('markerForm').onsubmit=e=>{
      e.preventDefault();const f=e.target.elements,leg=editing?.leg||legOf().leg;
      act(()=>Together.own('marker-save',{marker:{id:editing?.id||null,version:editing?.version||0,leg,ts:at,title:f.namedItem('title').value,note:f.note.value}}));
    };
    $('removeMarker').onclick=()=>{if(confirm('Remove this marker for everyone?'))act(()=>Together.own('marker-delete',{marker:editing.id}))};
    $('canvas').addEventListener('click',e=>{
      const r=$('canvas').getBoundingClientRect(),s=spots.find(s=>Math.hypot(s.x-(e.clientX-r.left),s.y-(e.clientY-r.top))<18);
      if(s){e.stopImmediatePropagation();jump(s.m)}
    });
  }
  return {mount,map,chart,draw,busy:()=>$('markerDialog').open};
})();
