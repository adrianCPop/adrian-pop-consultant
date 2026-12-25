// The real UI in jsdom against the real service with synthetic accounts. jsdom on NODE_PATH.
const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const html=fs.readFileSync(__dirname+'/ui/cloud.html','utf8').replace(/<script src="([^"]+)"><\/script>/g,(_,name)=>'<script>'+fs.readFileSync(__dirname+'/ui/'+name,'utf8')+'</script>');
const ctx=new Proxy({measureText:()=>({width:10}),createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
const {webcrypto}=require('node:crypto');
const part=(marker,...bytes)=>[0xFF,marker,0,bytes.length+2,...bytes];
const tiny=[0xFF,0xD8,...part(0xDB,...Array(65).fill(1)),...part(0xC0,8,0,30,0,40,1,1,17,0),...part(0xDA,1,1,0,0,63,0),18,52,0xFF,0xD9];
const read=(w,blob)=>new Promise((ok,no)=>{const r=new w.FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsArrayBuffer(blob)});
const PASSWORD='synthetic password';
async function until(what,test){
  for(let i=0;i<200;i++){let v;try{v=test()}catch{}if(v)return v;await new Promise(r=>setTimeout(r,20))}
  assert.fail('Timed out: '+what);
}
async function open(base,jar={},suffix='',markup=x=>x){
  const calls=[];let flying=0;
  const dom=new JSDOM(markup(html),{url:base+suffix,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:new (require('jsdom').VirtualConsole)(),beforeParse(w){
    w.ResizeObserver=class{observe(){}};w.HTMLElement.prototype.scrollIntoView=()=>{};
    w.HTMLCanvasElement.prototype.getContext=()=>ctx;w.confirm=()=>true;
    w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
    w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
    // jsdom has no codecs. The service still receives and checks a real JPEG structure.
    Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async t=>{w.copied=t}}});
    w.createImageBitmap=async()=>({width:400,height:300,close(){}});
    w.HTMLCanvasElement.prototype.toBlob=function(done){done(new w.Blob([new w.Uint8Array(tiny)],{type:'image/jpeg'}))};
    w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.Blob.prototype.arrayBuffer=function(){return read(w,this)};
    Object.defineProperty(w.crypto,'subtle',{value:{digest:(_,b)=>webcrypto.subtle.digest('SHA-256',Buffer.from(new Uint8Array(b)))}});
    w.fetch=async(path,opt)=>{
      calls.push(path);
      const body=opt.body instanceof w.Blob?Buffer.from(new Uint8Array(await read(w,opt.body))):opt.body;
      flying++;
      try{
        const r=await fetch(new URL(path,base),{method:opt.method,body,headers:{...opt.headers,Origin:new URL(base).origin,Cookie:jar.cookie||''}});
        const set=r.headers.get('set-cookie');if(set)jar.cookie=set.split(';')[0];
        return r;
      }finally{setTimeout(()=>flying--,30)} // The page reads the answer and may ask again right after: that still counts as busy.
    };
  }});
  const $=id=>dom.window.document.getElementById(id);
  // A page closed while a request is on its way wakes up without a document and brings the whole run down after it passed.
  const idle=async()=>{for(let quiet=0,i=0;quiet<5&&i<300;i++){quiet=flying?0:quiet+1;await new Promise(r=>setTimeout(r,20))}};
  return {$,calls,jar,idle,text:id=>$(id).textContent,close:()=>dom.window.close(),
    auth:async mail=>{$('email').value=mail+'@example.invalid';$('password').value=PASSWORD;$('authForm').requestSubmit()}};
}
async function run(name,story){
  const server=spawn('python3',['-B',__dirname+'/seed_test_server.py'],{stdio:['ignore','pipe','inherit']});
  const base=String(await new Promise(r=>server.stdout.once('data',r))).trim(),pages=[];
  const page=async(...a)=>{const p=await open(base,...a);pages.push(p);return p};
  try{await story({base,page});console.log('PASS: '+name)}
  catch(e){console.error(e);process.exitCode=1}
  finally{for(const p of pages){await p.idle();p.close()}server.kill()}
}
module.exports={until,open,run,tiny,assert,PASSWORD};
