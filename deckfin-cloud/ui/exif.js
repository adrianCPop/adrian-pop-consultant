'use strict';
// Reads capture time and position from a JPEG. The file never leaves the browser.
const PhotoMeta=(()=>{
  const TYPES={1:1,2:1,3:2,4:4,5:8,7:1,9:4,10:8};
  const ZONES=[...Array.from({length:27},(_,i)=>(i-12)*60),-570,-210,210,270,330,345,390,525,570,630,765];
  function parse(buffer){
    const view=new DataView(buffer),out={local:null,offset:null,utc:null,lat:null,lon:null};
    if(view.byteLength<4||view.getUint16(0)!==0xFFD8)return out;
    try{
      for(let at=2;at+4<=view.byteLength;){
        if(view.getUint8(at)!==0xFF)break;
        const marker=view.getUint8(at+1);
        if(marker===0xFF){at++;continue}
        if(marker===0xDA||marker===0xD9)break;
        const size=view.getUint16(at+2);
        if(marker===0xE1&&size>=16&&view.getUint32(at+4)===0x45786966&&view.getUint16(at+8)===0){
          tiff(new DataView(buffer,at+10,Math.min(size-8,view.byteLength-at-10)),out);break;
        }
        at+=2+size;
      }
    }catch(e){if(!(e instanceof RangeError))throw e} // A damaged header just means no metadata.
    return out;
  }
  function tiff(v,out){
    const order=v.getUint16(0);
    if(order!==0x4949&&order!==0x4D4D)return;
    const little=order===0x4949,u16=o=>v.getUint16(o,little),u32=o=>v.getUint32(o,little);
    if(u16(2)!==42)return;
    function ifd(offset){
      const tags=new Map(),count=u16(offset);
      for(let i=0;i<Math.min(count,512);i++){
        const at=offset+2+i*12,type=u16(at+2),n=u32(at+4),bytes=(TYPES[type]||0)*n;
        if(!bytes||bytes>4096)continue;
        const pos=bytes>4?u32(at+8):at+8;
        if(pos+bytes>v.byteLength)continue;
        if(type===2){
          let text='';for(let j=0;j<n;j++){const c=v.getUint8(pos+j);if(!c)break;text+=String.fromCharCode(c)}
          tags.set(u16(at),text.trim());
        }else if(type===5)tags.set(u16(at),Array.from({length:n},(_,j)=>u32(pos+j*8)/u32(pos+j*8+4)));
        else if(type===3)tags.set(u16(at),u16(pos));
        else if(type===4)tags.set(u16(at),u32(pos));
      }
      return tags;
    }
    const main=ifd(u32(4)),detail=main.has(0x8769)?ifd(main.get(0x8769)):new Map(),gps=main.has(0x8825)?ifd(main.get(0x8825)):new Map();
    const taken=/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(detail.get(0x9003)||detail.get(0x9004)||'');
    if(taken){
      const [y,mo,d,h,mi,s]=taken.slice(1).map(Number),ts=Date.UTC(y,mo-1,d,h,mi,s);
      if(y>=2000&&y<2100&&new Date(ts).getUTCMonth()===mo-1)out.local=ts;
    }
    const zone=/^([+-])(\d\d):(\d\d)$/.exec(detail.get(0x9011)||detail.get(0x9012)||detail.get(0x9010)||'');
    if(zone&&+zone[2]<=14&&+zone[3]<60)out.offset=(zone[1]==='-'?-1:1)*(+zone[2]*60+ +zone[3]);
    const stamp=/^(\d{4}):(\d\d):(\d\d)$/.exec(gps.get(0x1D)||''),clock=gps.get(7);
    if(out.local!==null&&out.offset!==null)out.utc=out.local-out.offset*60000;
    else if(stamp&&Array.isArray(clock)&&clock.length===3&&clock.every(Number.isFinite)){
      // GPS time is UTC but can be an old fix. Use it for the camera's zone, not as the moment itself.
      const ts=Date.UTC(+stamp[1],stamp[2]-1,+stamp[3])+Math.round((clock[0]*3600+clock[1]*60+clock[2])*1000);
      if(+stamp[1]>=2000&&out.local===null)out.utc=ts;
      else if(+stamp[1]>=2000){
        const gap=(out.local-ts)/60000,zone=ZONES.find(z=>Math.abs(gap-z)<=3);
        if(zone!==undefined){out.offset=zone;out.utc=out.local-zone*60000}
      }
    }
    const degrees=(value,ref,negative,limit)=>{
      if(!Array.isArray(value)||value.length!==3||!value.every(Number.isFinite))return null;
      const n=(value[0]+value[1]/60+value[2]/3600)*(ref===negative?-1:1);
      return Math.abs(n)<=limit?n:null;
    };
    const lat=degrees(gps.get(2),gps.get(1),'S',85),lon=degrees(gps.get(4),gps.get(3),'W',180);
    if(lat!==null&&lon!==null&&(lat||lon)){out.lat=lat;out.lon=lon}
  }
  // Photos without a zone: the offset that puts most of them on the water, else this device's own.
  function guessOffset(times,legs,fallback){
    const options=[];
    for(let m=-720;m<=840;m+=60)options.push(m);
    if(!options.includes(fallback))options.push(fallback);
    const score=m=>times.filter(t=>legs.some(l=>t-m*60000>=l.start&&t-m*60000<=l.end)).length;
    let best=fallback,top=score(fallback);
    for(const m of options.sort((a,b)=>Math.abs(a-fallback)-Math.abs(b-fallback))){const n=score(m);if(n>top){top=n;best=m}}
    return best;
  }
  const zoneName=m=>'UTC'+(m<0?'−':'+')+String(Math.floor(Math.abs(m)/60)).padStart(2,'0')+':'+String(Math.abs(m)%60).padStart(2,'0');
  return {parse,guessOffset,zoneName};
})();
if(typeof module!=='undefined')module.exports=PhotoMeta;
