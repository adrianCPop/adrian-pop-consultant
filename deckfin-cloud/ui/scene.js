'use strict';
// A drawn seascape for a trip that has no cover photo yet. The same trip always gets the same picture.
const Scene=(()=>{
  const SKIES=[['#79b4cf','#d8e8e6','#5f8d79','#3d6d57','#3f8aa0','#15485c'],['#3f6f93','#f6c9a0','#8197a6','#4e6675','#6f9bb0','#1d4a61'],['#2f79a8','#bfe0ec','#7d9b86','#4c7263','#2f86ae','#0f4c6c'],['#5a5f86','#f3a987','#6d6a84','#44506b','#7a7f9a','#1c3350']];
  const seed=text=>{let h=2166136261;for(const c of String(text))h=Math.imul(h^c.codePointAt(0),16777619);h=Math.imul(h^h>>>15,2246822519);return (h^h>>>13)>>>0};
  // Where the hills stand, from 0 to 1 across and down. Pure, so it can be tested.
  function plan(text){
    let s=seed(text);const next=()=>{s=Math.imul(s^s>>>15,1|s)>>>0;s=(s+0x6d2b79f5)>>>0;return ((s^s>>>14)>>>0)/4294967296};
    const peak=.3+next()*.35,top=.2+next()*.1,far=[[0,.56],[peak-.24,.5],[peak-.07,top+.05],[peak,top],[peak+.06,top+.04],[peak+.28,.47],[1,.54]],near=[[0,.6],[.25+next()*.15,.53+next()*.03],[.6,.57],[1,.51+next()*.04]];
    const boat=peak<.46?.7+next()*.12:.2+next()*.1;
    return {colors:SKIES[Math.floor(next()*SKIES.length)],far,near,boat,size:.15+next()*.04};
  }
  if(typeof document==='undefined')return {plan};
  let count=0;
  function of(text){
    const ns='http://www.w3.org/2000/svg',p=plan(text),W=400,H=200,id='scene'+(++count),svg=document.createElementNS(ns,'svg'),c=p.colors;
    const add=(tag,attrs,to=svg)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);to.append(n);return n};
    svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('preserveAspectRatio',p.boat>.5?'xMaxYMax slice':'xMinYMax slice');svg.setAttribute('class','scene_');svg.setAttribute('aria-hidden','true');
    const fade=(name,a,b)=>{const g=add('linearGradient',{id:id+name,x1:0,y1:0,x2:0,y2:1});add('stop',{offset:0,'stop-color':a},g);add('stop',{offset:1,'stop-color':b},g);return 'url(#'+id+name+')'};
    const hill=(points,fill)=>{let d='M0 '+H;points.forEach(([x,y],i)=>{const [px,py]=points[i-1]||[0,y];d+=i?' Q'+(px*W+(x-px)*W*.55).toFixed(1)+' '+(py*H+(y-py)*H*(y<py?.25:.75)).toFixed(1)+' '+(x*W).toFixed(1)+' '+(y*H).toFixed(1):' L0 '+(y*H).toFixed(1)});add('path',{d:d+' L'+W+' '+H+'z',fill})};
    add('rect',{width:W,height:H,fill:fade('sky',c[0],c[1])});
    hill(p.far,c[2]);hill(p.near,c[3]);
    add('rect',{y:H*.6,width:W,height:H*.4,fill:fade('sea',c[4],c[5])});
    let waves='';for(let i=0;i<34;i++){const x=(i*.618)%1*W,f=(i*.381)%1,y=H*(.62+.37*f),l=6+26*f;waves+='M'+x.toFixed(1)+' '+y.toFixed(1)+'q'+(l/2).toFixed(1)+' -1.6 '+l.toFixed(1)+' 0'}
    add('path',{d:waves,fill:'none',stroke:'#ffffff','stroke-opacity':.22});
    const b=add('g',{transform:'translate('+(p.boat*W).toFixed(1)+' '+H*.75+') scale('+(p.size*H/100).toFixed(3)+')'});
    add('path',{d:'M2 -100Q56 -40 50 -10H2z',fill:'#ffffff'},b);add('path',{d:'M-5 -90L-40 -10H-5z',fill:'#f4f7f6'},b);add('path',{d:'M-50 -5H60L42 12H-38z',fill:'#13303f'},b);
    return svg;
  }
  return {of,plan};
})();
if(typeof module!=='undefined')module.exports=Scene;
