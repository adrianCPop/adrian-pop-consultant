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
        recording_pauses_over_5_min:m.gaps||undefined,
        wind:l.wind||undefined,what_stands_out:l.said?.length?l.said:undefined};
      return Object.fromEntries(Object.entries(out).filter(([,v])=>v!==undefined));
    };
    return {source:'GPS track. Only the field wind, where present, comes from elsewhere and says from where. course_wander_deg is the typical deviation from the average course over 5 min.',
      ...(places&&(boat.model||boat.length)?{boat:[boat.model,boat.length?boat.length+' m':''].filter(Boolean).join(', ')}:{}),legs:legs.map(one)};
  }
  // The same figures in words, for whoever does not read JSON.
  function plain(l){
    const n=(v,unit)=>v===undefined?'':v+' '+unit,some=(v,one,more=one+'s')=>v+' '+(v===1?one:more);
    return [l.from&&l.to?l.from+' to '+l.to:'',l.left_utc?'left '+l.left_utc.replace('T',' ')+' UTC':'',n(l.distance_nm,'NM'),l.passage_min?Math.floor(l.passage_min/60)+' h '+String(l.passage_min%60).padStart(2,'0')+' min':'',
      l.average_under_way_kn===undefined?'':'average '+l.average_under_way_kn+' kn',l.best_mile_kn===undefined?'':'best mile '+l.best_mile_kn+' kn',l.stops?some(l.stops.length,'stop'):'',l.night_min?l.night_min+' min at night':'',
      l.changes_of_course?some(l.changes_of_course.count,'change of course','changes of course')+(l.changes_of_course.measured.length?', '+l.changes_of_course.measured.length+' with their speed':''):'',l.wind?'wind from '+l.wind.from+', '+some(l.wind.possible_tacks,'tack')+' and '+some(l.wind.possible_gybes,'gybe'):'',l.what_stands_out?some(l.what_stands_out.length,'conclusion')+' from the rules':''].filter(Boolean).join(', ')+'.';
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
  const EMPTY=()=>({keys:{},models:{},answers:{},pending:{},tried:{}});
  const slot=()=>'deckfin.ai.'+user.email;
  const read=()=>{try{const v=JSON.parse(localStorage.getItem(slot()));if(!v||typeof v!=='object')return EMPTY();
    const s={...EMPTY(),...v};
    // Whatever has an answer was analysed, also after that answer had to make room.
    for(const [k,a] of Object.entries(s.answers))s.tried[k]??={at:a.at||0,why:''};
    return s;
  }catch{return EMPTY()}};
  // When the browser is full, the oldest conversations make room for the one being kept.
  function write(v,keep){
    for(;;){
      try{localStorage.setItem(slot(),JSON.stringify(v));return true}catch{}
      const old=Object.entries(v.answers).filter(([k])=>k!==keep).sort((a,b)=>a[1].at-b[1].at)[0];if(!old)return false;
      delete v.answers[old[0]];
    }
  }
  const provider=()=>{const s=read();return PROVIDERS[s.provider]?s.provider:'anthropic'};
  const ready=()=>{const s=read(),p=provider();return !!(s.keys[p]&&s.models[p])};
  const chosen=()=>{const s=read(),p=provider();return s.models[p]?.name||''};

  // Account ---------------------------------------------------------------------------------------
  const note=t=>{$('aiNote').textContent=t instanceof Error?t.message:t};
  function settings(message=''){
    if(!user||archive)return;
    const s=read(),p=provider(),saved=!!s.keys[p];
    $('aiProvider').value=p;$('aiKey').value='';$('aiKeyRow').hidden=saved;$('aiSaved').hidden=$('aiAutoRow').hidden=!saved;$('aiAuto').checked=s.auto!==false;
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
  function preview(){
    const f=send();$('aiSent').textContent=JSON.stringify(f,null,1);
    $('aiPlain').replaceChildren(...f.legs.map((l,i)=>el('p',(f.legs.length>1?'Leg '+(i+1)+': ':'')+plain(l))));
  }
  // The analysis and the questions after it. Answers from before conversations are its first part.
  function talk(id){const v=held.get(id)||read().answers[id];return !v?[]:v.turns||[{question:'',...v}]}
  const IDEAS={leg:['Where did I lose the most speed?','What should I practise next?','How were my turns?'],trip:['Which leg was sailed best, and why?','What should I practise next?','Where did I lose the most time?']};
  function open(s){
    subject=s;const id=s.id;
    $('aiFor').textContent=s.name;$('aiQuestion').value='';$('aiPlaces').checked=false;
    $('aiLanguage').value=read().language||(/^ro/.test(navigator.language||'')?'ro':'en');
    $('aiIdeas').replaceChildren(...IDEAS[id.startsWith('trip ')?'trip':'leg'].map(q=>{const b=button(q,()=>begin(q));b.type='button';return b}));
    preview();draw();$('aiDialog').showModal();
    collect();
    // Asked before the page was closed or reloaded: the answer may be waiting.
    const w=waiting(id);if(w&&!running.has(id))finish(id,w);
    else automatic();
  }
  // By itself only the first time. What failed or was lost may have been billed, so trying again is the person's choice.
  // An answer asked for before a reload is fetched for its own trip, whatever is open now.
  function collect(){const s=read();for(const k of Object.keys(s.pending))if(k!==subject.id&&!running.has(k)&&waiting(k))finish(k,waiting(k)).catch(msg)}
  function automatic(){
    const s=read(),id=subject.id;
    if(!ready()||running.has(id)||talk(id).length||s.auto===false||s.tried[id]||other())return;
    begin('',false,true).catch(msg);
  }
  const other=()=>{const s=read(),x=[...running].find(k=>k!==subject.id)||Object.keys(s.pending).find(k=>k!==subject.id&&waiting(k));return x?s.pending[x]?.name||'Another trip':''};
  function idle(){
    const s=read(),was=s.tried[subject.id],wait=other();
    if(wait)return 'The analysis of '+wait+' is still running. This one can start after it.';
    return was&&!talk(subject.id).length?(was.why||'This was analysed before, but the answer is no longer kept in this browser.')+' Tap Analyse to ask again. The provider bills it again.':'';
  }
  function draw(){
    if(!subject)return;
    const id=subject.id,has=ready(),busy=running.has(id),turns=talk(id);
    $('aiSetup').hidden=has;$('askForm').hidden=!has;$('aiUsing').textContent=has?PROVIDERS[provider()][0]+' · '+chosen():'';
    $('askAi').disabled=busy;$('askAi').textContent=busy?'Thinking…':turns.length?'Ask':'Analyse';$('aiAskLabel').textContent=turns.length?'Ask about it':'Your question, if you have one';
    $('aiIdeas').hidden=busy||!turns.length;$('aiAgain').hidden=!turns.length||busy;
    $('aiState').textContent=busy?(turns.length?'Thinking about your question…':'Analysing. This can take a minute or two.')+' You can close this window; the answer waits here.':idle();
    const box=$('aiTalk');box.replaceChildren(...turns.map((t,i)=>{
      const part=el('section','','aiTurn');if(t.question)part.append(el('p',t.question,'aiAsked'));
      let list=null;
      for(const [kind,text] of lines(t.text)){
        if(kind==='li'){if(!list){list=el('ul','');part.append(list)}list.append(el('li',text));continue}
        list=null;part.append(el(kind==='h'?'h3':'p',text));
      }
      if(t.cut)part.append(el('p','The answer was cut short by its length limit.','hint'));
      const count=t.read!==null&&t.wrote!==null?' · '+(t.read+t.wrote).toLocaleString('en-US')+' tokens':'';
      part.append(el('p',i?t.model+count:'Written by '+t.model+' on '+date(t.at)+' from calculated figures'+count+'. It can be wrong. Not for navigation.','hint'));return part;
    }));
  }
  const start=e=>{e.preventDefault();return begin($('aiQuestion').value.trim())};
  async function begin(question,fresh=false,alone=false){
    const s=read(),p=provider(),id=subject.id,language=$('aiLanguage').value;
    if(running.has(id)||!ready())return;
    // Asked already in another tab or before a reload: wait for that answer first.
    const asked=waiting(id);if(asked)return finish(id,asked);
    const before=fresh?[]:talk(id);if(before.length&&!question){$('aiQuestion').focus();return}
    // The number is chosen here and kept first. If the reply gets lost, the same answer is found again, not paid twice.
    const job=crypto.randomUUID(),w={job,question,fresh,name:subject.name,at:Date.now(),before:s.tried[id]||null};s.language=language;s.pending[id]=w;s.tried[id]={at:Date.now(),why:''};
    s.tried=Object.fromEntries(Object.entries(s.tried).sort((a,b)=>b[1].at-a[1].at).slice(0,300));
    // Without room for its number a lost answer would be paid again. Then only a tap starts one.
    if(!write(s,id)&&alone){$('aiState').textContent='This browser has no room to keep an answer. Tap Analyse to get one for as long as the page is open.';return}
    // The first analysis and the latest questions; what lies between makes no difference to the next one.
    const history=before.length>6?[before[0],...before.slice(-5)]:before;
    await finish(id,w,()=>api('ai-start',{account:user.email,job,provider:p,key:s.keys[p],model:s.models[p].id,facts:send(),question,language,history:history.map(t=>({question:t.question,answer:t.text}))}));
  }
  const waiting=id=>{const w=read().pending[id];return w&&Date.now()-w.at<1200000?w:null};
  async function finish(id,w,begin){
    const job=w.job;
    running.add(id);draw();let error='',over=true;
    try{
      let lost=null;
      if(begin)try{await begin()}catch(err){lost=err}
      await wait(id,w,lost);
      if(subject?.id===id&&$('aiQuestion').value.trim()===(w.question||''))$('aiQuestion').value='';
      if(held.has(id))error='The answer is kept only until you close the page: this browser has no room for it.';
    }catch(err){error=err.message;over=!err.later}
    running.delete(id);if(gone)return;
    const s=read();
    if(over&&s.pending[id]?.job===job){
      delete s.pending[id];
      // Refused because another one is running: nothing was asked, so nothing was tried.
      if(/still running|Several analyses/.test(error)){if(w.before)s.tried[id]=w.before;else delete s.tried[id]}else if(s.tried[id]&&!talk(id).length)s.tried[id].why=error;
      write(s,id);
    }
    if(subject?.id===id&&$('aiDialog').open){draw();if(error)$('aiState').textContent=error;else $('aiTalk').lastElementChild?.scrollIntoView({block:'start'})}
    else{if(error)msg(error);if(subject&&$('aiDialog').open){draw();automatic()}}
  }
  async function wait(id,w,lost){
    const job=w.job;    let missed=0;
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
      if(talk(id).some(t=>t.job===job))return; // Another tab kept it already.
      const turn={job,question:w.question||'',text:r.text,cut:r.cut,model:r.model,read:r.read,wrote:r.wrote,at:Date.now()},all=[...(w.fresh?[]:talk(id)),turn],answer={turns:all.length>20?[all[0],...all.slice(-19)]:all,at:Date.now()},s=read();
      s.answers[id]=answer;s.answers=Object.fromEntries(Object.entries(s.answers).sort((a,b)=>b[1].at-a[1].at).slice(0,40));
      if(write(s,id))held.delete(id);else held.set(id,answer);
      return;
    }
  }
  function mount(){
    $('aiProvider').onchange=()=>{const s=read();s.provider=$('aiProvider').value;write(s);$('aiModel').replaceChildren();settings();if(s.keys[s.provider])models(s.provider,s.keys[s.provider]).then(()=>settings(),note)};
    $('aiForm').onsubmit=e=>saveKey(e).catch(note);$('aiForget').onclick=forget;
    $('aiModel').onchange=()=>{const s=read(),o=$('aiModel').selectedOptions[0];s.models[provider()]={id:o.value,name:o.text};write(s);note('Using '+o.text+'.')};
    $('aiRefresh').onclick=()=>{const s=read(),p=provider();note('Asking for the models…');models(p,s.keys[p]).then(()=>settings('Up to date.'),note)};
    $('askForm').onsubmit=e=>start(e).catch(msg);$('aiPlaces').onchange=preview;
    $('aiAgain').onclick=()=>{if(confirm('Start a new analysis? The answers so far are replaced once it is ready.'))return begin('',true).catch(msg)};
    $('aiAuto').onchange=()=>{const s=read();s.auto=$('aiAuto').checked;if(!write(s)){$('aiAuto').checked=!s.auto;note('This browser has no room to remember that.')}};
    $('closeAi').onclick=()=>$('aiDialog').close();
    $('aiToAccount').onclick=$('aiChange').onclick=()=>{$('aiDialog').close();Shell.account();$('aiBox').open=true;$('aiBox').scrollIntoView({block:'start'})};
  }
  // Signing out leaves nothing of the key behind on a shared computer.
  const signOut=()=>{gone=true;held.clear();try{localStorage.removeItem(slot())}catch{}};
  const busy=()=>running.size>0||$('aiDialog').open;
  return {mount,settings,open,facts,plain,lines,signOut,ready,busy};
})();
if(typeof module!=='undefined')module.exports=Ai;
