// Fixed illustrative snapshot. Positions in nautical miles east and north.
// Own vessel is making 6 kn north. Calculate CPA from relative velocity.
const vessels=[
 {name:'Mistral',east:1.76,north:1.52,speed:10,course:270},
 {name:'Alba',east:-1.84,north:.58,speed:7.5,course:60},
 {name:'Nerea',east:.94,north:-1.85,speed:11,course:0}
];
const rad=x=>x*Math.PI/180;
function relative(v){
 const dx=v.speed*Math.sin(rad(v.course)),dy=v.speed*Math.cos(rad(v.course))-6;
 const t=Math.max(0,-(v.east*dx+v.north*dy)/(dx*dx+dy*dy));
 return {range:Math.hypot(v.east,v.north),cpa:Math.hypot(v.east+dx*t,v.north+dy*t),minutes:Math.round(t*60)};
}
function plot(){
 const output=document.getElementById('output');
 const ticks=Array.from({length:36},(_,i)=>'<path transform="rotate('+i*10+' 170 135)" d="M170 21v'+(i%3?3:6)+'"/>').join('');
 const vectors=vessels.map(v=>'<line x1="'+(170+38*v.east)+'" y1="'+(135-38*v.north)+'" x2="'+(170+38*(v.east+v.speed*Math.sin(rad(v.course))/12))+'" y2="'+(135-38*(v.north+v.speed*Math.cos(rad(v.course))/12))+'"/>').join('');
 output.innerHTML='<div class="plothead"><h3>AIS traffic</h3><span>North up · 3 NM</span></div><div class="scope"><svg viewBox="0 0 340 270" aria-label="Own boat in the centre, three selectable AIS targets. Rings are one nautical mile apart." role="img"><g stroke="#34616b" fill="none"><circle cx="170" cy="135" r="114" fill="#062832"/><circle cx="170" cy="135" r="76"/><circle cx="170" cy="135" r="38"/><path d="M56 135H284M170 21V249" stroke-dasharray="3 4"/>'+ticks+'</g><g stroke="#95e4d8" stroke-width="1.6">'+vectors+'</g><g fill="#b4d7da" font-size="13" font-family="monospace" text-anchor="middle"><text x="170" y="15">N</text><text x="170" y="265">S</text><text x="44" y="140">W</text><text x="296" y="140">E</text><text x="170" y="161">YOU</text></g><path d="M170 116V135" stroke="white"/><path fill="white" d="M170 124l8 20-8-4-8 4Z"/></svg></div><div class="targets" aria-label="Select vessel"></div><div id="reading"></div>';
 const scope=output.querySelector('.scope'),list=output.querySelector('.targets');
 vessels.forEach((v,i)=>{
  const pin=document.createElement('button'),label=document.createElement('button');
  pin.className='blip';pin.setAttribute('aria-label','Track '+v.name);pin.innerHTML='<i></i>';
  pin.style.cssText='left:'+(170+38*v.east)/3.4+'%;top:'+(135-38*v.north)/2.7+'%;--course:'+v.course+'deg';
  label.textContent=v.name;pin.onclick=label.onclick=()=>selectVessel(i);
  scope.append(pin);list.append(label);
 });
 selectVessel(0);
}
function selectVessel(i){
 const v=vessels[i],r=relative(v);
 for(const group of ['.scope','.targets'])document.querySelectorAll(group+' button').forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
 document.getElementById('reading').innerHTML='<div class="track"><b>'+v.name+'</b><span>COG '+String(v.course).padStart(3,'0')+'° · SOG '+v.speed+' kn</span></div><div class="metrics"><div><span>Range</span><strong>'+r.range.toFixed(1)+' NM</strong></div><div><span>CPA</span><strong>'+r.cpa.toFixed(1)+' NM</strong></div><div><span>TCPA</span><strong>'+r.minutes+' min</strong></div></div><p class="explain">If both boats hold course and speed, '+v.name+' will pass closest in '+r.minutes+' minutes at a distance of '+r.cpa.toFixed(1)+' nautical miles.</p>';
}
