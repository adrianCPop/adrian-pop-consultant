'use strict';
const VoyageCard=(()=>{
 const W=1200,H=900,rad=Math.PI/180;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const fmt=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'—';
 function duration(ms){if(!Number.isFinite(ms)||ms<0)return '—';const m=Math.round(ms/60000);return `${Math.floor(m/60)}h ${String(m%60).padStart(2,'0')}m`;}
 function download(profile,summary={}){
  if(!globalThis.document)throw new Error('VoyageCard requires a browser');
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const c=canvas.getContext('2d');if(!c)throw new Error('Canvas is unavailable');
  c.fillStyle='#071521';c.fillRect(0,0,W,H);
  c.fillStyle='#0b2030';c.fillRect(42,42,1116,816);
  c.strokeStyle='#17384a';c.lineWidth=2;c.strokeRect(42,42,1116,816);
  c.fillStyle='#43d8c5';c.font='700 25px system-ui, sans-serif';c.fillText('DECKFIN / PASSAGE',82,105);
  c.fillStyle='#8199a7';c.font='500 14px system-ui, sans-serif';c.fillText('TRACK REPLAY',82,132);
  // Project longitudes continuously so a dateline crossing stays a short leg.
  const pts=Array.isArray(profile?.points)?profile.points:[];let prevLon;
  const valid=[];for(let i=0;i<pts.length;i++){
   const p=pts[i];if(!Number.isFinite(p?.lat)||!Number.isFinite(p?.lon)){valid.push(null);continue;}
   let lon=p.lon;if(prevLon!==undefined){while(lon-prevLon>180)lon-=360;while(lon-prevLon< -180)lon+=360;}
   prevLon=lon;valid.push({i,lat:clamp(p.lat,-85,85),lon});
  }
  const coords=valid.filter(Boolean),left=92,top=175,right=1108,bottom=650;
  if(coords.length){
   const xs=coords.map(p=>p.lon*rad),ys=coords.map(p=>Math.log(Math.tan(Math.PI/4+p.lat*rad/2)));
   const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),pad=.09;
   const spanX=Math.max(maxX-minX,1e-7),spanY=Math.max(maxY-minY,1e-7),scale=Math.min((right-left)*(1-2*pad)/spanX,(bottom-top)*(1-2*pad)/spanY);
   const ox=(left+right)/2-(minX+maxX)/2*scale,oy=(top+bottom)/2+(minY+maxY)/2*scale;
   const xy=p=>[ox+p.lon*rad*scale,oy-Math.log(Math.tan(Math.PI/4+p.lat*rad/2))*scale];
   c.strokeStyle='#43d8c5';c.lineWidth=5;c.lineCap='round';c.lineJoin='round';c.shadowColor='#43d8c577';c.shadowBlur=12;
   c.beginPath();let open=false;for(const p of valid){if(!p){open=false;continue;}if(profile.breaks?.has?.(p.i)){open=false;}const [x,y]=xy(p);if(!open){c.moveTo(x,y);open=true;}else c.lineTo(x,y);}
   c.stroke();c.shadowBlur=0;
   const first=coords[0],last=coords.at(-1);for(const [p,color] of [[first,'#ff9b54'],[last,'#ff9b54']]){const [x,y]=xy(p);c.beginPath();c.arc(x,y,p===first?9:7,0,Math.PI*2);c.fillStyle=color;c.fill();c.strokeStyle='#071521';c.lineWidth=3;c.stroke();}
  }
  c.strokeStyle='#17384a';c.lineWidth=1;c.beginPath();c.moveTo(82,690);c.lineTo(1118,690);c.stroke();
  const stats=[['DISTANCE',`${fmt(profile?.distance)} NM`],['DURATION',duration(profile?.elapsed)],['PEAK SPEED',`${fmt(profile?.stats?.sog?.max)} kn`],['NIGHT DISTANCE',`${fmt(summary?.nightNM)} NM`]];
  const cellW=259;stats.forEach(([label,value],i)=>{const x=82+i*cellW;c.fillStyle='#8199a7';c.font='600 13px system-ui, sans-serif';c.fillText(label,x,738);c.fillStyle='#f0f6f7';c.font='600 27px system-ui, sans-serif';c.fillText(value,x,785);});
  c.fillStyle='#526c7c';c.font='500 12px system-ui, sans-serif';c.fillText('PRIVATE SAILING CARD',82,835);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
   if(!blob){reject(new Error('Could not render PNG'));return;}
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='deckfin-passage.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);resolve(blob);
  },'image/png'));
 }
 return {download};
})();
if(typeof module!=='undefined')module.exports=VoyageCard;
