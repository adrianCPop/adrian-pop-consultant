'use strict';
// Comments on a sailing by a model of your choice, with your own API key. Optional, and only when asked.
// The key stays in this browser. The service passes it on for one answer and keeps nothing.
const Ai=(()=>{
  const PROVIDERS={anthropic:['Anthropic','https://platform.claude.com/settings/keys'],openai:['OpenAI','https://platform.openai.com/api-keys']};
  const round=(v,d=1)=>Number.isFinite(v)?+v.toFixed(d):undefined,minutes=ms=>round(ms/60000,0);
  // Exactly what leaves the app, shown in the window before anything is sent.
  function facts(legs,boat,places=false){
    const one=l=>{
      const m=l.metrics,known=m.turns.filter(t=>t.lost!==null),out={
        only_the_last_part_was_recorded:m.truncated||undefined,
        ...(places?{from:l.from||undefined,to:l.to||undefined}:{}),
        left_utc:m.left&&!m.truncated?new Date(m.left).toISOString().slice(0,16):undefined,passage_min:minutes(m.passageMs),distance_nm:round(m.miles),
        under_way_min:m.movingSpeed===null?undefined:minutes(m.movingMs),average_under_way_kn:round(m.movingSpeed??undefined),peak_gps_kn:round(m.peak??undefined),
        best_mile_kn:m.best?round(m.best.speed):undefined,night_min:m.nightMs>=60000?minutes(m.nightMs):undefined,
        stops:m.stops?.length?m.stops.slice(0,20).map(s=>minutes(s.ms)+' min'):undefined,
        course_wander_deg:m.wander===null?undefined:round(m.wander),
        straight_run:m.straight?{nm:round(m.straight.miles),course_true_deg:Math.round(m.straight.course)%360}:undefined,
        changes_of_course:m.turns.length?{count:m.turns.length,measured:known.slice(0,40).map(t=>({turn_deg:Math.round(t.delta),before_kn:round(t.before),lowest_kn:round(t.lowest),recovery_s:Math.round(t.recovery)}))}:undefined,
        recording_pauses_over_5_min:m.gaps||undefined};
      return Object.fromEntries(Object.entries(out).filter(([,v])=>v!==undefined));
    };
    return {source:'GPS track only. course_wander_deg is the typical deviation from the average course over 5 min.',
      ...(places&&(boat.model||boat.length)?{boat:[boat.model,boat.length?boat.length+' m':''].filter(Boolean).join(', ')}:{}),legs:legs.map(one)};
  }
  function lines(text){
    return text.split('\n').map(t=>t.trim()).filter(Boolean).map(t=>{
      const list=/^[-*•]\s+(.*)/.exec(t),head=/^#+\s*(.*)/.exec(t),clean=s=>s.replace(/\*\*|__|`/g,'').trim();
      if(list)return ['li',clean(list[1])];
      const s=clean(head?head[1]:t);
      return head||s.length<70&&s.endsWith(':')?['h',s.replace(/:$/,'')]:['p',s];
    });
  }

  // This browser's settings and answers, for this account only. ----------------------------------
  const EMPTY=()=>({keys:{},models:{},answers:{},pending:{}});
  const slot=()=>'deckfin.ai.'+user.email;
  const read=()=>{try{const v=JSON.parse(localStorage.getItem(slot()));return v&&typeof v==='object'?{...EMPTY(),...v}:EMPTY()}catch{return EMPTY()}};
  function write(v){try{localStorage.setItem(slot(),JSON.stringify(v));return true}catch{return false}}
  const provider=()=>{const s=read();return PROVIDERS[s.provider]?s.provider:'anthropic'};
  const ready=()=>{const s=read(),p=provider();return !!(s.keys[p]&&s.models[p])};
  const chosen=()=>{const s=read(),p=provider();return s.models[p]?.name||''};

  // Account ---------------------------------------------------------------------------------------
  const note=t=>{$('aiNote').textContent=t instanceof Error?t.message:t};
  function settings(message=''){
    if(!user||archive)return;
    const s=read(),p=provider(),saved=!!s.keys[p];
    $('aiProvider').value=p;$('aiKey').value='';$('aiKeyRow').hidden=saved;$('aiSaved').hidden=!saved;
    $('aiKeyTail').textContent=saved?'Key ending in '+s.keys[p].slice(-4)+', kept in this browser':'';
    $('aiGetKey').href=PROVIDERS[p][1];$('aiGetKey').textContent='Get a key from '+PROVIDERS[p][0];
    const m=s.models[p];$('aiModelRow').hidden=!saved;
    if(saved&&m&&![...$('aiModel').options].some(o=>o.value===m.id))$('aiModel').replaceChildren(new Option(m.name,m.id));
    if(m)$('aiModel').value=m.id;
    note(message);
  }
  async function models(p,key){
    const r=await api('ai-models',{account:user.email,provider:p,key});
    if(!r.models.length)throw Error('This key has no model that can answer in text.');
    if(provider()!==p)return;
    const had=read().models[p]?.id,id=r.models.some(m=>m.id===had)?had:r.suggested;
    $('aiModel').replaceChildren(...r.models.map(m=>new Option(m.name,m.id)));
    const s=read();s.models[p]={id,name:r.models.find(m=>m.id===id).name};
    if(!write(s))throw Error('This browser does not allow saving. Leave private browsing and try again.');
  }
  async function saveKey(e){
    e.preventDefault();
    const p=provider(),key=$('aiKey').value.trim();
    if(!/^[\x21-\x7e]{16,400}$/.test(key))return note('This does not look like an API key.');
    $('aiForm').inert=true;note('Checking the key…');
    try{
      await models(p,key);
      gone=false;const s=read();s.keys[p]=key;write(s);if(provider()===p)settings('The key works. Choose a model, then open a leg or a trip and tap Ask AI.');
    }catch(err){note(err)}finally{$('aiForm').inert=false}
  }
  function forget(){
    const s=read(),p=provider();if(!confirm('Remove the '+PROVIDERS[p][0]+' key from this browser?'))return;
    delete s.keys[p];delete s.models[p];write(s);$('aiModel').replaceChildren();settings('Removed from this browser. To stop the key everywhere, delete it at '+PROVIDERS[p][0]+' too.');
  }

  // Ask -------------------------------------------------------------------------------------------
  let subject=null,gone=false;const running=new Set(),held=new Map(); // Answers this browser could not save stay until the page closes.
  const send=()=>facts(subject.legs,subject.boat,$('aiPlaces').checked);
  const preview=()=>{$('aiSent').textContent=JSON.stringify(send(),null,1)};
  function open(s){
    subject=s;const id=s.id;
    $('aiFor').textContent=s.name;$('aiQuestion').value='';$('aiPlaces').checked=false;
    $('aiLanguage').value=read().language||(/^ro/.test(navigator.language||'')?'ro':'en');
    preview();draw();$('aiDialog').showModal();
    // Asked before the page was closed or reloaded: the answer may be waiting.
    const job=waiting(id);if(job&&!running.has(id))finish(id,job);
  }
  function draw(){
    if(!subject)return;
    const has=ready(),busy=running.has(subject.id),saved=held.get(subject.id)||read().answers[subject.id];
    $('aiSetup').hidden=has;$('askForm').hidden=!has;$('aiUsing').textContent=has?PROVIDERS[provider()][0]+' · '+chosen():'';
    $('askAi').disabled=busy;$('askAi').textContent=busy?'Thinking…':saved?'Ask again':'Analyse';
    $('aiState').textContent=busy?'This can take a minute or two. You can close this window; the answer waits here.':'';
    const box=$('aiAnswer');box.replaceChildren();
    if(!saved)return;
    let list=null;
    for(const [kind,text] of lines(saved.text)){
      if(kind==='li'){if(!list){list=el('ul','');box.append(list)}list.append(el('li',text));continue}
      list=null;box.append(el(kind==='h'?'h3':'p',text));
    }
    if(saved.cut)box.append(el('p','The answer was cut short by its length limit.','hint'));
    const count=saved.read!==null&&saved.wrote!==null?' · '+(saved.read+saved.wrote).toLocaleString('en-US')+' tokens':'';
    box.append(el('p','Written by '+saved.model+' on '+date(saved.at)+' from the figures above'+count+'. It can be wrong. Not for navigation.','hint'));
  }
  async function start(e){
    e.preventDefault();
    const s=read(),p=provider(),id=subject.id,language=$('aiLanguage').value;
    if(running.has(id)||!ready())return;
    // Asked already in another tab or before a reload: wait for that answer first.
    const asked=waiting(id);if(asked)return finish(id,asked);
    // The number is chosen here and kept first. If the reply gets lost, the same answer is found again, not paid twice.
    const job=crypto.randomUUID();s.language=language;s.pending[id]={job,at:Date.now()};write(s);
    await finish(id,job,()=>api('ai-start',{account:user.email,job,provider:p,key:s.keys[p],model:s.models[p].id,facts:send(),question:$('aiQuestion').value.trim(),language}));
  }
  const waiting=id=>{const w=read().pending[id];return w&&Date.now()-w.at<1200000?w.job:null};
  async function finish(id,job,begin){
    running.add(id);draw();let error='',over=true;
    try{
      let lost=null;
      if(begin)try{await begin()}catch(err){lost=err}
      await wait(id,job,lost);
    }catch(err){error=err.message;over=!err.later}
    running.delete(id);if(gone)return;
    const s=read();if(over&&s.pending[id]?.job===job){delete s.pending[id];write(s)}
    if(subject?.id===id&&$('aiDialog').open){draw();if(error)$('aiState').textContent=error}else if(error)msg(error);
  }
  async function wait(id,job,lost){
    let missed=0;
    for(let pause=lost?0:1000;;pause=Math.min(4000,pause+500)){
      await new Promise(r=>setTimeout(r,pause));
      let r;
      // A phone that slept or lost its signal asks again.
      try{r=await api('ai-result',{account:user.email,job});missed=0}
      catch(err){
        if(/no longer here/.test(err.message))throw lost||err;
        if(gone)return;
        // The answer is still kept for a while. Opening this window again asks for it, without paying twice.
        if(/Sign in|mismatch/.test(err.message)||++missed>15)throw Object.assign(Error('No connection to your answer. It waits about 15 minutes: open this window again then.'),{later:true});
        continue;
      }
      lost=null;
      if(r.state==='running')continue;
      if(r.state==='failed')throw Error(r.error);
      if(gone)return;
      const answer={text:r.text,cut:r.cut,model:r.model,read:r.read,wrote:r.wrote,at:Date.now()},s=read();
      s.answers[id]=answer;s.answers=Object.fromEntries(Object.entries(s.answers).sort((a,b)=>b[1].at-a[1].at).slice(0,40));
      if(write(s))held.delete(id);else held.set(id,answer);
      return;
    }
  }
  function mount(){
    $('aiProvider').onchange=()=>{const s=read();s.provider=$('aiProvider').value;write(s);$('aiModel').replaceChildren();settings();if(s.keys[s.provider])models(s.provider,s.keys[s.provider]).then(()=>settings(),note)};
    $('aiForm').onsubmit=e=>saveKey(e).catch(note);$('aiForget').onclick=forget;
    $('aiModel').onchange=()=>{const s=read(),o=$('aiModel').selectedOptions[0];s.models[provider()]={id:o.value,name:o.text};write(s);note('Using '+o.text+'.')};
    $('aiRefresh').onclick=()=>{const s=read(),p=provider();note('Asking for the models…');models(p,s.keys[p]).then(()=>settings('Up to date.'),note)};
    $('askForm').onsubmit=e=>start(e).catch(msg);$('aiPlaces').onchange=preview;
    $('closeAi').onclick=()=>$('aiDialog').close();
    $('aiToAccount').onclick=$('aiChange').onclick=()=>{$('aiDialog').close();Shell.account();$('aiBox').open=true;$('aiBox').scrollIntoView({block:'start'})};
  }
  // Signing out leaves nothing of the key behind on a shared computer.
  const signOut=()=>{gone=true;held.clear();try{localStorage.removeItem(slot())}catch{}};
  const busy=()=>running.size>0||$('aiDialog').open;
  return {mount,settings,open,facts,lines,signOut,ready,busy};
})();
if(typeof module!=='undefined')module.exports=Ai;
