'use strict';
// Auto follows the device. Canvas drawings ask here for the colours CSS cannot reach.
const Theme=(()=>{
  const KEY='deckfin.theme',browser=typeof document!=='undefined'&&typeof window!=='undefined';
  const system=browser&&window.matchMedia?window.matchMedia('(prefers-color-scheme: light)'):null;
  let choice='auto';
  const light=()=>choice==='light'||choice==='auto'&&!!system?.matches;
  const channels=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const luminance=hex=>channels(hex).map(v=>v/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  const contrast=(a,b)=>{const [x,y]=[luminance(a),luminance(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05)};
  // The same hue, dark enough to read on white.
  function ink(hex,onLight=light()){
    if(!onLight)return hex;
    let rgb=channels(hex),out=hex;
    while(contrast(out,'#ffffff')<4.6){
      rgb=rgb.map(v=>v*.95);out='#'+rgb.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
    }
    return out;
  }
  const pick=(dark,bright)=>light()?bright:dark;
  function mount(changed){
    const select=document.getElementById('theme');
    try{const saved=localStorage.getItem(KEY);if(['light','dark'].includes(saved))choice=saved}catch{}
    const apply=()=>{
      if(choice==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=choice;
    };
    apply();select.value=choice;
    select.onchange=()=>{
      choice=select.value;apply();
      try{if(choice==='auto')localStorage.removeItem(KEY);else localStorage.setItem(KEY,choice)}catch{}
      changed();
    };
    system?.addEventListener?.('change',()=>{if(choice==='auto')changed()});
  }
  return {light,contrast,ink,pick,mount};
})();
if(typeof module!=='undefined')module.exports=Theme;
