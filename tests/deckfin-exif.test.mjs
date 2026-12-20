import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const Meta=createRequire(import.meta.url)('../deckfin-cloud/ui/exif.js');

// Build a minimal JPEG with an EXIF block, in either byte order.
function jpeg({exif=[],gps=[],little=true}){
  const b=Buffer.alloc(2048);let free=400;
  const u16=(v,o)=>little?b.writeUInt16LE(v,o):b.writeUInt16BE(v,o),u32=(v,o)=>little?b.writeUInt32LE(v,o):b.writeUInt32BE(v,o);
  b.write(little?'II':'MM',0);u16(42,2);u32(8,4);
  function ifd(at,tags){
    u16(tags.length,at);
    tags.forEach(([tag,type,value],i)=>{
      const o=at+2+i*12;u16(tag,o);u16(type,o+2);
      if(type===4){u32(1,o+4);u32(value,o+8);return}
      const bytes=type===2?value.length+1:value.length*8;
      u32(type===2?bytes:value.length,o+4);
      let pos=o+8;if(bytes>4){pos=free;free+=bytes;u32(pos,o+8)}
      if(type===2)b.write(value+'\0',pos,'latin1');else value.forEach(([n,d],j)=>{u32(n,pos+j*8);u32(d,pos+j*8+4)});
    });
  }
  ifd(8,[[0x8769,4,60],[0x8825,4,200]]);ifd(60,exif);ifd(200,gps);
  const tiff=b.subarray(0,free),head=Buffer.alloc(12);
  head.writeUInt16BE(0xFFD8,0);head.writeUInt16BE(0xFFE1,2);head.writeUInt16BE(tiff.length+8,4);head.write('Exif\0\0',6,'latin1');
  const all=Buffer.concat([head,tiff,Buffer.from([0xFF,0xD9])]);
  return all.buffer.slice(all.byteOffset,all.byteOffset+all.length);
}
const taken=[0x9003,2,'2026:12:05 10:30:00'],local=Date.UTC(2026,11,5,10,30);
const position=[[1,2,'N'],[2,5,[[28,1],[30,1],[0,1]]],[3,2,'W'],[4,5,[[16,1],[15,1],[3600,100]]]];

test('a recorded zone gives UTC in both byte orders',()=>{
  for(const little of [true,false]){
    const m=Meta.parse(jpeg({exif:[taken,[0x9011,2,'+02:00']],little}));
    assert.equal(m.local,local);assert.equal(m.offset,120);assert.equal(m.utc,local-7200000);
  }
});
test('without a zone the GPS clock decides, unless it cannot be the same moment',()=>{
  const clock=[7,5,[[9,1],[30,1],[0,1]]];
  assert.equal(Meta.parse(jpeg({exif:[taken],gps:[clock,[0x1D,2,'2026:12:05']]})).utc,local-3600000);
  assert.equal(Meta.parse(jpeg({exif:[taken],gps:[clock,[0x1D,2,'2026:11:05']]})).utc,null);
  assert.equal(Meta.parse(jpeg({exif:[taken]})).utc,null);
});
test('an old GPS fix is not taken for the capture time',()=>{
  const fix=(h,m,s)=>Meta.parse(jpeg({exif:[taken],gps:[[7,5,[[h,1],[m,1],[s,1]]],[0x1D,2,'2026:12:05']]}));
  assert.equal(fix(9,5,0).utc,null);
  const m=fix(9,29,10);assert.equal(m.offset,60);assert.equal(m.utc,local-3600000);
});
test('positions keep their hemisphere and broken ones are dropped',()=>{
  const m=Meta.parse(jpeg({gps:position}));
  assert.equal(m.lat,28.5);assert.ok(Math.abs(m.lon+16.26)<1e-9);
  assert.equal(Meta.parse(jpeg({gps:[position[0],[2,5,[[28,0],[0,0],[0,1]]],...position.slice(2)]})).lat,null);
  assert.equal(Meta.parse(jpeg({gps:[position[0],[2,5,[[0,1],[0,1],[0,1]]],position[2],[4,5,[[0,1],[0,1],[0,1]]]]})).lat,null);
});
test('damaged, truncated or foreign files give no metadata',()=>{
  const full=jpeg({exif:[taken],gps:position});
  for(let n=0;n<full.byteLength;n+=7)assert.doesNotThrow(()=>Meta.parse(full.slice(0,n)));
  assert.equal(Meta.parse(new TextEncoder().encode('not a photo').buffer).local,null);
});
test('the camera zone is the one that puts photos on the voyage',()=>{
  const legs=[{start:local-600000,end:local+600000}];
  assert.equal(Meta.guessOffset([local+7200000],legs,180),120);
  assert.equal(Meta.guessOffset([local+7200000],legs,120),120);
  assert.equal(Meta.guessOffset([local+40*86400000],legs,180),180);
  assert.equal(Meta.zoneName(-210),'UTC−03:30');assert.equal(Meta.zoneName(0),'UTC+00:00');
});
