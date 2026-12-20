'use strict';
const DeckfinGPX = (() => {
  const MAX_POINTS=20000, MIN_TIME=946684800000, MAX_TIME=4102444800000;
  const cleanName=value=>String(value||'Activity').replace(/\s+/g,' ').trim().slice(0,36)||'Activity';
  function fail(message){throw new Error(message)}
  function position(point){
    const [lat,lon]=['lat','lon'].map(key=>{
      const raw=point.getAttribute(key)?.trim();
      if(!raw||!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(raw))fail('Missing or invalid GPS coordinate');
      return Number(raw);
    });
    const time=point.getElementsByTagNameNS('*','time')[0]?.textContent?.trim()||'';
    if(!/(?:Z|[+-]\d\d:\d\d)$/i.test(time))fail('GPX timestamp must include a UTC offset');
    const ts=Date.parse(time);
    if(!Number.isFinite(ts)||ts<MIN_TIME||ts>MAX_TIME||!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -85||lat>85||lon < -180||lon>180)
      fail('Point outside Deckfin time or map limits');
    return {ts,lat,lon,sog:null,cog:null};
  }
  function motion(a,b){
    const seconds=(b.ts-a.ts)/1000;
    if(seconds<=0)fail('Conflicting or out-of-order GPX timestamps');
    if(seconds>300)return;
    const rad=Math.PI/180,phi=a.lat*rad,psi=b.lat*rad,dl=(b.lon-a.lon)*rad;
    const h=Math.sin((psi-phi)/2)**2+Math.cos(phi)*Math.cos(psi)*Math.sin(dl/2)**2;
    const nm=2*6371008.8/1852*Math.asin(Math.sqrt(Math.min(1,h))),knots=nm*3600/seconds;
    if(knots>100)return;
    b.sog=Number(knots.toFixed(3));
    if(nm>1e-8){
      const y=Math.sin(dl)*Math.cos(psi),x=Math.cos(phi)*Math.sin(psi)-Math.sin(phi)*Math.cos(psi)*Math.cos(dl);
      b.cog=Number((((Math.atan2(y,x)/rad+360)%360).toFixed(2)));
    }
  }
  async function parse(text,filename='activity.gpx'){
    if(typeof text!=='string'||text.length>64*1024*1024||text.includes('\0')||/<!DOCTYPE/i.test(text))fail('Unsupported GPX file');
    if(typeof DOMParser==='undefined')fail('GPX import requires a browser DOMParser');
    const doc=new DOMParser().parseFromString(text,'application/xml');
    if(doc.querySelector('parsererror'))fail('Invalid GPX XML');
    const root=doc.documentElement;
    if(!root||root.localName!=='gpx')fail('Expected GPX');
    const tracks=[...root.getElementsByTagNameNS('*','trk')];
    const candidates=[];
    for(const track of tracks){
      const segs=[...track.getElementsByTagNameNS('*','trkseg')];
      for(const seg of segs){const pts=[...seg.getElementsByTagNameNS('*','trkpt')];if(pts.length)candidates.push({track,pts});}
    }
    if(!candidates.length)fail('No timestamped activity track');
    if(candidates.length!==1)fail('Disconnected GPX track segments are unsupported');
    const {track,pts}=candidates[0];
    if(pts.length>MAX_POINTS)fail('GPX exceeds 20,000 points');
    const points=[];
    for(const el of pts){const p=position(el),prev=points.at(-1);if(prev&&p.ts===prev.ts&&p.lat===prev.lat&&p.lon===prev.lon)continue;if(prev)motion(prev,p);points.push(p);}
    if(!points.length)fail('No timestamped activity track');
    const name=cleanName(track.getElementsByTagNameNS('*','name')[0]?.textContent||String(filename).replace(/\.gpx$/i,'').split(/[\\/]/).pop());
    const digest=await sha16(points);
    const d=new Date(points[0].ts),stamp=`${d.toISOString().slice(0,16).replace('T',' ')}`;
    return {trip:`GPX ${stamp} UTC ${name} ${digest}`,points};
  }
  async function sha16(points){
    const data=JSON.stringify(points);
    if(globalThis.crypto?.subtle){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data));return [...new Uint8Array(hash)].slice(0,8).map(x=>x.toString(16).padStart(2,'0')).join('');}
    // Deterministic FNV-1a fallback for local test/runtime contexts without Web Crypto.
    let a=0x811c9dc5,b=0x9e3779b9;for(const c of new TextEncoder().encode(data)){a=Math.imul(a^c,0x01000193)>>>0;b=Math.imul(b^c,0x85ebca6b)>>>0;}
    return a.toString(16).padStart(8,'0')+b.toString(16).padStart(8,'0');
  }
  return {parse};
})();
if(typeof module!=='undefined')module.exports=DeckfinGPX;
