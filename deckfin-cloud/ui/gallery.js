'use strict';
// Photos, reactions and comments of the open adventure, in one chronological timeline.
const Gallery=(()=>{
  // What the service stores, and how it is drawn and said.
  const FACES={'❤️':['heart','Love'],'😂':['laugh','Laugh'],'🐋':['whale','Whale'],'⛵':['boat','Sailing'],'👏':['bravo','Bravo']},faces=Object.keys(FACES);
  const day=new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  let room=null,open=null,pending=[],sending=false,spots=[];
  const src=(p,size='full')=>'api/photo?'+new URLSearchParams({id:p.id,size});
  const canWrite=()=>room.access!=='guest';
  const legOf=id=>room.legs.find(l=>l.leg===id);
  // A photo whose day someone chose has no hour. It is kept at noon and shown without a time.
  const dayOnly=p=>p.taken!==null&&p.place==='none'&&p.taken%86400000===43200000;
  const photoTime=p=>dayOnly(p)?date(p.taken)+' · day chosen by hand':p.taken!==null?date(p.taken)+' · '+utc(p.taken).slice(0,5)+' UTC':p.trackTs!==null?'Date unknown, placed on the track by GPS':'Date unknown';
  const find=id=>room?.photos.find(p=>p.id===id)||room?.memories.find(m=>m.id===id);

  // Timeline --------------------------------------------------------------------
  // Cards show what people already said. Opening one offers the full set.
  function social(item,full=false){
    const bar=el('div','','social');
    for(const face of faces){
      const n=item.reactions[face]||0;
      if(!canWrite()){if(n){const s=Icon.on(el('span','','face'),FACES[face][0],String(n));s.setAttribute('aria-label',FACES[face][1]+', '+n);s.setAttribute('role','img');bar.append(s)}continue}
      if(!full&&!n)continue;
      const b=button('',()=>Together.act('reaction',{target:item.id,emoji:item.reacted===face?null:face}));
      b.className='face';Icon.on(b,FACES[face][0],n?String(n):'');b.title=FACES[face][1];b.setAttribute('aria-pressed',item.reacted===face);
      b.setAttribute('aria-label','React with '+FACES[face][1]+(n?', '+n+' so far':''));bar.append(b);
    }
    const talk=button('React or comment',()=>view(item.id));if(item.comments.length)Icon.on(talk,'chat',String(item.comments.length));
    talk.className='face talk';talk.setAttribute('aria-label',item.comments.length?item.comments.length+' comments':canWrite()?'React or write a comment':'No comments');
    if(item.comments.length||canWrite())bar.append(talk);
    return bar;
  }
  function photoCard(p){
    const item=el('article','','photoCard'),show=button('',()=>view(p.id)),img=el('img','');
    show.className='photoOpen';show.setAttribute('aria-label','Open photo by '+p.author+(p.caption?': '+p.caption:''));
    img.src=src(p,'thumb');img.alt=p.caption||'Photo by '+p.author;img.loading='lazy';img.width=p.width;img.height=p.height;
    show.append(img);
    if(p.private)show.append(el('span','Only you','badge'));
    const text=el('div','','photoText');
    text.append(el('strong',Together.nameOf(p)),el('small',[dayOnly(p)?'':p.taken!==null?utc(p.taken).slice(0,5)+' UTC':p.trackTs!==null?'Placed by GPS':'',legOf(p.leg)?label(legOf(p.leg)).title:Itinerary.legOf(p)?Itinerary.name(Itinerary.legOf(p)):''].filter(Boolean).join(' · ')));
    if(p.caption)text.append(el('p',p.caption));
    text.append(social(p));item.append(show,text);return item;
  }
  function timeline(data,memoryCard){
    room=data;
    const rows=[...room.photos.map(p=>({at:p.taken??p.trackTs,node:()=>photoCard(p)})),
      ...room.memories.map(m=>({at:legOf(m.leg)?.start??m.created*1000,node:()=>{const card=memoryCard(m);card.append(social(m));return card}}))]
      .sort((a,b)=>(a.at??Infinity)-(b.at??Infinity));
    const groups=new Map();
    for(const r of rows){const k=r.at===null?'Date unknown':day.format(r.at);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
    if(open){if(find(open))drawView();else $('photoView').close()}
    return [...groups].map(([name,items])=>{
      const part=el('section','','day'),grid=el('div','','dayGrid');
      grid.append(...items.map(r=>r.node()));part.append(el('h3',name),grid);return part;
    });
  }
  let framing=null;
  function paint(x,y){$('roomCover').style.objectPosition=x+'% '+y+'%'}
  function finishFrame(){
    framing=null;
    $('roomCover').parentElement.classList.remove('framing');
    if($('coverTools'))$('coverTools').hidden=true;
    paint(...(room?.coverPosition||[50,50]));
  }
  function frameControls(){
    const img=$('roomCover'),tools=$('coverTools'),edit=$('positionCover');
    if(!tools)return;
    const x=$('coverX'),y=$('coverY');
    const move=(a,b)=>{x.value=Math.round(a);y.value=Math.round(b);paint(x.value,y.value)};
    x.oninput=y.oninput=()=>paint(x.value,y.value);
    edit.onclick=()=>{
      if(!room?.cover||room.access!=='owner')return;
      framing=room.cover;img.parentElement.classList.add('framing');
      tools.hidden=false;$('positionMsg').textContent='';
      move(...(room.coverPosition||[50,50]));
      y.focus({preventScroll:true});
    };
    $('cancelPosition').onclick=()=>{finishFrame();edit.focus()};
    $('centerPosition').onclick=()=>move(50,50);
    tools.onkeydown=e=>{if(e.key==='Escape'&&!tools.disabled)finishFrame()};
    $('savePosition').onclick=async()=>{
      if(!framing||tools.disabled)return;
      tools.disabled=true;
      try{
        await Together.act('cover-position',{photo:framing,x:+x.value,y:+y.value});
        finishFrame();edit.focus({preventScroll:true});
      }catch(err){$('positionMsg').textContent=err.message}
      finally{tools.disabled=false}
    };
    let drag;
    img.onpointerdown=e=>{
      if(!framing||tools.disabled||!img.naturalWidth||!e.isPrimary||e.button!==0)return;
      const scale=Math.max(img.clientWidth/img.naturalWidth,img.clientHeight/img.naturalHeight);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:+x.value,b:+y.value,
        dx:scale*img.naturalWidth-img.clientWidth,dy:scale*img.naturalHeight-img.clientHeight};
      img.setPointerCapture(e.pointerId);
    };
    img.onpointermove=e=>{
      if(!framing||tools.disabled||drag?.id!==e.pointerId)return;
      move(drag.a-(drag.dx>1?100*(e.clientX-drag.x)/drag.dx:0),
           drag.b-(drag.dy>1?100*(e.clientY-drag.y)/drag.dy:0));
    };
    img.onlostpointercapture=()=>{drag=null};
  }
  function cover(){
    const p=room?.cover&&find(room.cover);
    $('roomCover').hidden=!p;
    const allowed=p&&room.access==='owner';
    if($('positionCover'))$('positionCover').hidden=!allowed;
    if(!allowed||framing!==p.id)finishFrame();
    if(p&&$('roomCover').dataset.id!==p.id){$('roomCover').src=src(p);$('roomCover').alt=p.caption||'Cover photo';$('roomCover').dataset.id=p.id}
  }

  // Map -------------------------------------------------------------------------
  function markers(g,place,w,h){
    spots=[];
    if(!room||$('room').hidden)return;
    for(const p of room.photos){
      if(p.lat===null)continue;
      const [x,y]=place(p.lat,p.lon);
      if(x<0||y<0||x>w||y>h)continue;
      spots.push({x,y,id:p.id});
    }
    spots=pins(g,spots,w,h);
  }
  // Small photos standing on their point. Close ones share a pin with a count.
  const SIZE=42,thumbs=new Map();
  function thumb(id){
    let img=thumbs.get(id);
    if(!img){
      img=new Image();img.onload=()=>{if(views.hidden)drawMap();else drawAtlas()};
      img.src=src({id},'thumb');thumbs.set(id,img);
    }
    return img.complete&&img.naturalWidth?img:null;
  }
  function group(list){
    const groups=[];
    for(const s of list){
      const near=groups.find(g=>Math.hypot(g.x-s.x,g.y-s.y)<SIZE);
      if(near)near.ids.push(s.id);else groups.push({x:s.x,y:s.y,ids:[s.id]});
    }
    return groups;
  }
  function pins(g,list,w,h){
    return group(list).map(({x,y,ids})=>{
      const up=y>SIZE+16,half=SIZE/2,cx=Math.max(half+3,Math.min(w-half-3,x)),cy=y+(up?-1:1)*(half+11),img=thumb(ids[0]);
      if(!img){dot(g,x,y);return {x,y,id:ids[0]}}
      const edge=cy+(up?half:-half);
      g.fillStyle='#fff';g.strokeStyle='#081921';g.lineWidth=1;
      g.beginPath();g.moveTo(x,y);g.lineTo(cx-7,edge);g.lineTo(cx+7,edge);g.closePath();g.fill();g.stroke();
      g.fillRect(cx-half-2,cy-half-2,SIZE+4,SIZE+4);g.strokeRect(cx-half-2,cy-half-2,SIZE+4,SIZE+4);
      const side=Math.min(img.naturalWidth,img.naturalHeight);
      g.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,cx-half,cy-half,SIZE,SIZE);
      if(ids.length>1){
        g.beginPath();g.arc(cx+half,cy-half,10,0,Math.PI*2);g.fillStyle='#ff854c';g.fill();
        g.fillStyle='#14282c';g.font='700 11px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(String(ids.length),cx+half,cy-half);
      }
      return {x:cx,y:cy,id:ids[0]};
    });
  }
  function hit(e,canvas=$('atlas'),spots_=spots){
    const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    let best=null,limit=28;
    for(const s of spots_){const d=Math.hypot(s.x-x,s.y-y);if(d<limit){limit=d;best=s.id}}
    return best;
  }

  // Replay ----------------------------------------------------------------------
  let replaySpots=[];
  function onLeg(){
    const leg=room&&current&&room.legs.find(l=>l.source===current.source&&l.trip===current.trip);
    if(!leg||!points.length)return [];
    return room.photos.filter(p=>p.leg===leg.leg&&p.trackTs!==null&&p.lat!==null&&p.trackTs>=points[0].ts&&p.trackTs<=points.at(-1).ts)
      .map(p=>({p,index:nearest(profile.time,p.trackTs-points[0].ts)})).sort((a,b)=>a.index-b.index);
  }
  function dot(g,x,y){
    g.beginPath();g.arc(x,y,8,0,Math.PI*2);g.fillStyle='#fff';g.fill();g.lineWidth=2;g.strokeStyle='#081921';g.stroke();
    g.beginPath();g.arc(x,y,3.5,0,Math.PI*2);g.fillStyle='#ff854c';g.fill();
  }
  // A photo with its own position keeps it, with a line to where the boat was.
  function replayMarkers(g,track,place,w,h){
    replaySpots=[];
    for(const {p,index} of onLeg()){
      const [tx,ty]=track(index),[x,y]=p.place==='set'?place(p.lat,p.lon,index):[tx,ty];
      if(Math.hypot(x-tx,y-ty)>10){g.beginPath();g.moveTo(tx,ty);g.lineTo(x,y);g.setLineDash([3,4]);g.lineWidth=2;g.strokeStyle='#081921';g.stroke();g.setLineDash([])}
      if(x<0||y<0||x>w||y>h)continue;
      replaySpots.push({x,y,id:p.id});
    }
    replaySpots=pins(g,replaySpots,w,h);
  }
  function chartMarkers(g,x,y){for(const {index} of onLeg())dot(g,x(index),y)}
  function strip(){
    const list=onLeg();
    $('legPhotos').hidden=!list.length;
    $('legPhotos').replaceChildren(...list.map(({p,index})=>{
      const b=button('',()=>{seek(index);view(p.id)}),img=el('img','');
      img.src=src(p,'thumb');img.alt='';img.loading='lazy';
      b.setAttribute('aria-label','Open photo by '+Together.nameOf(p)+(p.caption?': '+p.caption:''));
      b.append(img,el('small',utc(p.trackTs).slice(0,5)));return b;
    }));
  }
  async function showOnTrack(){
    const p=find(open),leg=legOf(p.leg),t=trips.find(x=>x.source===leg.source&&x.trip===leg.trip);
    if(!t)return;
    $('photoView').close();showOverview(false);
    if(!same(current,t))await select(t);
    if(!same(current,t))return;
    if(p.trackTs<points[0].ts){msg('This moment is before the last 20,000 points shown here.');return}
    seek(nearest(profile.time,p.trackTs-points[0].ts));$('map').scrollIntoView({block:'center'});
  }

  // Viewer ----------------------------------------------------------------------
  const isPhoto=item=>'width' in item;
  function view(id){
    open=id;$('commentForm').reset();$('viewMsg').textContent='';
    const item=find(id);
    if(isPhoto(item)&&item.mine)fillEdit(item);
    $('photoEdit').open=false;
    drawView();
    if(!$('photoView').open)$('photoView').showModal();
  }
  function step(by){
    const list=room.photos,i=list.findIndex(p=>p.id===open);
    if(i>=0&&list.length>1)view(list[(i+by+list.length)%list.length].id);
  }
  function drawView(){
    const item=find(open),photo=isPhoto(item),img=$('viewImage');
    $('viewStage').hidden=!photo;
    if(photo&&img.dataset.id!==item.id){img.src=src(item);img.dataset.id=item.id}
    if(photo)img.alt=item.caption||'Photo by '+item.author;
    $('viewPrev').hidden=$('viewNext').hidden=!photo||room.photos.length<2;
    $('viewTitle').textContent=Together.nameOf(item);
    const leg=legOf(item.leg),where=photo?(item.lat===null?'No location':item.lat.toFixed(4)+'°, '+item.lon.toFixed(4)+'°'+(item.place==='track'?' · from the track':'')):'';
    $('viewMeta').textContent=[photo?photoTime(item):date(item.created*1000),leg?label(leg).title:photo&&Itinerary.legOf(item)?Itinerary.name(Itinerary.legOf(item))+' (same day)':'',where,item.private?'Only you can see this':''].filter(Boolean).join(' · ');
    $('viewText').textContent=photo?item.caption:item.body;
    $('viewSocial').replaceChildren(social(item,true));
    $('viewSocial').querySelector('.talk')?.remove();
    $('commentList').replaceChildren(...item.comments.map(c=>{
      const row=el('div','','comment'),text=el('div','');
      text.append(el('strong',Together.nameOf(c)),el('p',c.body));row.append(text);
      if(room.access==='owner'||c.mine&&canWrite())row.append(button('Remove',()=>Together.act('comment-delete',{comment:c.id})));
      return row;
    }));
    $('commentForm').hidden=!canWrite();
    $('photoEdit').hidden=!photo||!item.mine||!canWrite();
    $('showOnTrack').hidden=!photo||item.trackTs===null;
    $('useCover').hidden=!photo||room.access!=='owner'||item.private;
    $('useCover').textContent=room.cover===item.id?'Remove cover':'Use as cover';
    $('removePhoto').hidden=!photo||!(room.access==='owner'||item.mine);
  }
  function fillEdit(p){
    const f=$('photoForm').elements;
    $('photoForm').dataset.version=p.version;
    f.caption.value=p.caption;f.taken.value=p.taken===null?'':new Date(p.taken).toISOString().slice(0,19);
    f.place.value=p.place;f.lat.value=p.lat??'';f.lon.value=p.lon??'';f.private.checked=p.private;placeFields();
  }
  function placeFields(){
    const f=$('photoForm').elements,off=f.place.value!=='set';
    $('spotFields').hidden=f.lat.disabled=f.lon.disabled=off; // A hidden field must not block saving.
  }
  const guarded=(form,fn)=>async e=>{
    e.preventDefault();$('viewMsg').textContent='';form.inert=true;
    try{await fn(form.elements)}catch(err){$('viewMsg').textContent=err.message}finally{form.inert=false}
  };
  async function saveDetails(f){
    const taken=f.taken.value?Date.parse(f.taken.value+'Z'):null,set=f.place.value==='set';
    if(Number.isNaN(taken))throw Error('Check the date and time.');
    if(set&&(f.lat.value===''||f.lon.value===''))throw Error('Enter latitude and longitude.');
    await Together.act('photo-save',{photo:{id:open,version:+$('photoForm').dataset.version,taken,place:f.place.value,lat:set?+f.lat.value:null,lon:set?+f.lon.value:null,caption:f.caption.value,private:f.private.checked}});
    fillEdit(find(open));$('viewMsg').textContent='Photo updated.';
  }

  // Upload ----------------------------------------------------------------------
  const hex=buffer=>[...new Uint8Array(buffer)].map(b=>b.toString(16).padStart(2,'0')).join('');
  async function shrink(bitmap,longest,limit){
    let scale=Math.min(1,longest/Math.max(bitmap.width,bitmap.height));
    for(;;){
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const pen=canvas.getContext('2d');pen.fillStyle='#fff';pen.fillRect(0,0,canvas.width,canvas.height);
      pen.drawImage(bitmap,0,0,canvas.width,canvas.height);
      for(const quality of [.86,.76,.64]){
        const blob=await new Promise(done=>canvas.toBlob(done,'image/jpeg',quality));
        if(!blob)throw Error('could not be converted');
        if(blob.size<=limit)return blob;
      }
      scale*=.75;
    }
  }
  function frame(data,thumb,full){
    const size=n=>{const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,n);return b};
    const head=new TextEncoder().encode(JSON.stringify(data));
    return new Blob([size(head.length),head,size(thumb.size),thumb,full]);
  }
  function tripDays(){
    const short=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}),days=new Map(),add=(d,name)=>{if(!days.has(d))days.set(d,new Set());if(name)days.get(d).add(name)};
    const each=(a,b,name)=>{for(let t=Date.parse(a),n=0;t<=Date.parse(b)&&n<62;t+=86400000,n++)add(date(t),name)};
    for(const l of room.legs)each(date(l.start),date(l.end??l.start),label(l).title);
    for(const l of room.manual)each(l.date,l.end||l.date,Itinerary.name(l));
    return [...days].sort((a,b)=>a[0].localeCompare(b[0])).map(([d,names])=>[d,short.format(Date.parse(d))+(names.size?' · '+[...names].join(', '):'')]);
  }
  async function choose(files){
    pending=[];
    $('photoStatus').textContent='Reading photo details…';$('sendPhotos').disabled=true;
    $('photoPick').reset();$('photoDialog').showModal();
    for(const file of files){
      // Capture data sits at the start of the file.
      let meta=PhotoMeta.parse(new ArrayBuffer(0));
      try{meta=PhotoMeta.parse(await file.slice(0,262144).arrayBuffer())}catch{}
      pending.push({file,meta});
    }
    const floating=pending.filter(p=>p.meta.utc===null&&p.meta.local!==null),undated=pending.filter(p=>p.meta.utc===null&&p.meta.local===null);
    const f=$('photoPick').elements;
    $('zoneLabel').hidden=!floating.length;
    if(floating.length){
      const own=-new Date(floating[0].meta.local).getTimezoneOffset();
      const best=PhotoMeta.guessOffset(floating.map(p=>p.meta.local),room.legs,own),list=new Set([own,best]);
      for(let m=-720;m<=840;m+=60)list.add(m);
      f.zone.replaceChildren(...[...list].sort((a,b)=>a-b).map(m=>new Option(PhotoMeta.zoneName(m),m)));f.zone.value=best;
    }
    // Asked once, here, instead of photo by photo afterwards.
    $('whenLabel').hidden=!undated.length;
    if(undated.length){
      f.when.replaceChildren(new Option('I do not know',''),...tripDays().map(([d,text])=>new Option(text,d)));
      $('whenNote').textContent=(undated.length===1?'For the photo':'For the '+undated.length+' photos')+' without a date. They get this day, without an hour or a place.';
    }
    $('gpsLabel').hidden=!pending.some(p=>p.meta.lat!==null);
    $('photoStatus').textContent=[pending.length+(pending.length===1?' photo selected.':' photos selected.'),
      floating.length?floating.length+' without a time zone: check the camera clock below.':'',
      undated.length?undated.length+' without a date.':''].filter(Boolean).join(' ');
    $('sendPhotos').disabled=false;
  }
  // Shared with private logbook pages.
  async function prepare(file){
    if(file.size>60*1024*1024)throw Error('is larger than 60 MB');
    const digest=hex(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()));
    let bitmap;
    try{bitmap=await createImageBitmap(file)}catch{throw Error('cannot be read by this browser. Export it as JPEG')}
    const full=await shrink(bitmap,2560,1600000),thumb=await shrink(bitmap,560,180000);
    bitmap.close();return {digest,full,thumb};
  }
  async function post(name,data,{thumb,full}){
    const r=await fetch('api/'+name,{method:'POST',headers:{'Content-Type':'application/x-deckfin-photo','X-Deckfin':'1'},body:frame({account:user.email,...data},thumb,full)});
    if(r.ok)return true;
    const {error}=await r.json().catch(()=>({}));
    if(error==='Already added')return false;
    throw Error(error||'could not be uploaded');
  }
  async function send(e){
    e.preventDefault();
    if(sending||!pending.length)return;
    sending=true;
    const f=$('photoPick').elements,zone=+f.zone.value||0,gps=f.gps.checked,onlyMe=f.private.checked,chosen=f.when.value,where=Together.target(),total=pending.length,failed=[];
    $('photoPick').inert=true;
    let added=0,known=0;
    for(const item of pending){
      const {file,meta}=item;
      $('photoStatus').textContent='Adding photo '+(added+known+failed.length+1)+' of '+total+'…';
      try{
        const image=await prepare(file);
        const at=meta.utc??(meta.local===null?null:meta.local-zone*60000),byHand=at===null&&!!chosen,taken=byHand?Date.parse(chosen)+43200000:at>=946684800000&&at<=4102444800000?at:null,set=gps&&meta.lat!==null;
        if(!await post('photo-upload',{...where,digest:image.digest,photo:{taken,place:set?'set':byHand?'none':'track',lat:set?meta.lat:null,lon:set?meta.lon:null,caption:'',private:onlyMe}},image)){known++;continue}
        added++;
      }catch(err){failed.push({item,text:file.name+': '+err.message})}
    }
    pending=failed.map(x=>x.item);sending=false;$('photoPick').inert=false;
    await Together.refresh(true).catch(msg);
    const result=[added+(added===1?' photo added.':' photos added.'),known?known+' already here.':''].filter(Boolean).join(' ');
    if(failed.length)$('photoStatus').textContent=result+' Not added: '+failed.map(x=>x.text).join('; ')+'. Choose Add photos to try these again.';
    else{$('photoDialog').close();$('roomMsg').textContent=result}
  }
  function mount(){
    frameControls();
    // The same choice as in Memories, from the top of the trip. The timeline opens behind the picker.
    $('heroPhotos').onclick=()=>{Shell.show('memories');$('photoFiles').click()};
    $('photoFiles').onchange=e=>{
      const files=[...e.target.files];e.target.value='';
      if(files.length)choose(files).catch(msg);
    };
    $('photoPick').onsubmit=send;
    $('cancelPhotos').onclick=()=>{if(!sending)$('photoDialog').close()};
    $('photoDialog').oncancel=e=>{if(sending)e.preventDefault()};
    $('closeView').onclick=()=>$('photoView').close();
    $('photoView').onclose=()=>{open=null;$('viewImage').removeAttribute('src');delete $('viewImage').dataset.id};
    $('viewPrev').onclick=()=>step(-1);$('viewNext').onclick=()=>step(1);
    $('photoView').onkeydown=e=>{
      if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
      if(e.key==='ArrowLeft')step(-1);else if(e.key==='ArrowRight')step(1);
    };
    $('photoForm').onsubmit=guarded($('photoForm'),saveDetails);
    $('photoForm').elements.place.onchange=placeFields;
    // With a real time the track knows where a photo was, so the choice moves there, in sight.
    $('photoForm').elements.taken.onchange=()=>{const p=room.photos.find(p=>p.id===open);if(p&&dayOnly(p)&&$('photoForm').elements.place.value==='none'&&!/T12:00(:00)?$/.test($('photoForm').elements.taken.value)){$('photoForm').elements.place.value='track';placeFields()}};
    $('commentForm').onsubmit=guarded($('commentForm'),async f=>{
      await Together.act('comment-save',{target:open,body:f.body.value});f.body.value='';
    });
    $('useCover').onclick=()=>Together.act('adventure-cover',{photo:room.cover===open?null:open}).catch(err=>{$('viewMsg').textContent=err.message});
    $('removePhoto').onclick=async()=>{
      if(!confirm('Remove this photo for everyone? This cannot be undone.'))return;
      try{await Together.act('photo-delete',{photo:open})}catch(err){$('viewMsg').textContent=err.message}
    };
    $('showOnTrack').onclick=()=>showOnTrack().catch(msg);
    let down=null;
    $('canvas').addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
    $('canvas').addEventListener('click',e=>{
      if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return; // That was a drag of the map.
      const id=hit(e,$('canvas'),replaySpots);if(id)view(id);
    });
    $('atlas').addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
    $('atlas').addEventListener('click',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;const id=hit(e);if(id)view(id)});
    $('atlas').addEventListener('pointermove',e=>{$('atlas').style.cursor=hit(e)?'pointer':''});
  }
  const busy=()=>sending||$('photoDialog').open||$('photoView').open;
  return {mount,view,prepare,post,group,busy,timeline,markers,replayMarkers,chartMarkers,strip,cover,clear(){room=null;finishFrame();thumbs.clear();spots=replaySpots=[];strip();if($('photoView').open)$('photoView').close()}};
})();
