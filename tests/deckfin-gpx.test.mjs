import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {parse}=createRequire(import.meta.url)('../deckfin-cloud/ui/gpx.js');

function node(name, attrs={}, text='', children=[]) {
  return {localName:name, textContent:text, children, getAttribute:k=>attrs[k]??null,
    getElementsByTagNameNS(_ns,n){return children.filter(c=>c.localName===n)}};
}
function installDOMParser(){
  globalThis.DOMParser=class {parseFromString(xml){
    if(/<!DOCTYPE/i.test(xml))return {querySelector:()=>({})};
    const root=node('gpx');
    const tracks=[...xml.matchAll(/<trk(?:\s[^>]*)?>([\s\S]*?)<\/trk>/gi)];
    for(const [,body] of tracks){
      const name=(body.match(/<name>([\s\S]*?)<\/name>/i)||[])[1]||'';
      const track=node('trk',{},'',[]);track.children.push(node('name',{},name));
      for(const [,segBody] of body.matchAll(/<trkseg>([\s\S]*?)<\/trkseg>/gi)){
        const seg=node('trkseg',{},'',[]);
        for(const m of segBody.matchAll(/<trkpt\s+([^>]+)>([\s\S]*?)<\/trkpt>/gi)){
          const attrs=Object.fromEntries([...m[1].matchAll(/(lat|lon)="([^"]*)"/g)].map(x=>[x[1],x[2]]));
          const time=(m[2].match(/<time>(.*?)<\/time>/i)||[])[1]||'';
          seg.children.push(node('trkpt',attrs,'',[node('time',{},time)]));
        }
        track.children.push(seg);
      }
      root.children.push(track);
    }
    return {documentElement:root, querySelector:()=>null};
  }};
}
const gpx=(points, name='Morning Sail')=>`<gpx><trk><name>${name}</name><trkseg>${points.map(([lat,lon,t])=>`<trkpt lat="${lat}" lon="${lon}"><time>${t}</time></trkpt>`).join('')}</trkseg></trk></gpx>`;
const t0='2026-12-10T08:22:00Z';
test('parses a connected timestamped track and emits stable GPX trip and motion channels',async()=>{
  installDOMParser(); const xml=gpx([[0,0,t0],[0,.01,'2026-12-10T08:23:00Z']]);
  const a=await parse(xml,'morning.gpx'), b=await parse(xml,'renamed.gpx');
  assert.match(a.trip,/^GPX 2026-12-10 08:22 UTC Morning Sail [a-f0-9]{16}$/);
  assert.equal(a.trip,b.trip);assert.equal(a.points.length,2);
  assert.deepEqual(a.points[0],{ts:Date.parse(t0),lat:0,lon:0,sog:null,cog:null});
  assert.ok(a.points[1].sog>0);assert.equal(a.points[1].cog,90);
});
test('rejects bad offsets, invalid positions, no tracks, and disconnected segments',async()=>{
  installDOMParser();
  await assert.rejects(parse('<gpx/>','empty.gpx'));
  await assert.rejects(parse(gpx([[0,0,'2026-12-10T08:22:00']]),'bad.gpx'),/offset/i);
  await assert.rejects(parse(gpx([[90,0,t0]]),'bad.gpx'),/limits/i);
  await assert.rejects(parse('<!DOCTYPE gpx [<!ENTITY x "y">]><gpx/>','evil.gpx'),/unsupported/i);
  await assert.rejects(parse(`<gpx><trk><trkseg><trkpt lat="0" lon="0"><time>${t0}</time></trkpt></trkseg></trk><trk><trkseg><trkpt lat="0" lon="1"><time>${t0}</time></trkpt></trkseg></trk></gpx>`,'multi.gpx'),/segment/i);
});
test('caps points, nulls stationary/gapped/too-fast motion, and validates ordering',async()=>{
  installDOMParser();
  const a=await parse(gpx([[0,0,t0],[0,0,'2026-12-10T08:23:00Z'],[0,1,'2026-12-10T08:29:00Z'],[0,2,'2026-12-10T08:29:01Z']]),'edges.gpx');
  assert.equal(a.points[1].sog,0);assert.equal(a.points[1].cog,null);
  assert.equal(a.points[2].sog,null);assert.equal(a.points[2].cog,null);
  assert.equal(a.points[3].sog,null);assert.equal(a.points[3].cog,null);
  await assert.rejects(parse(gpx([[0,0,t0],[0,1,t0]]),'order.gpx'),/out-of-order/i);
});
test('a missing or blank coordinate must not turn into zero',async()=>{
 installDOMParser();
 await assert.rejects(parse(gpx([[0,1,t0]]).replace('lat="0"','')),/coordinate/i);
 await assert.rejects(parse(gpx([[0,'  ',t0]])),/coordinate/i);
});
