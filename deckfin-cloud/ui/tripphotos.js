'use strict';
// Photos of a past trip. They stand on its card in the logbook and, like the trip itself, only its owner ever sees them.
const TripPhotos=(()=>{
  const src=(id,size='full')=>'api/trip-photo?'+new URLSearchParams({id,size});
  // A service of the previous release does not know these photos. Then nothing is offered that could not be kept.
  const known=()=>Array.isArray(Passport.data()?.tripPhotos);
  const of=trip=>known()?Passport.data().tripPhotos.filter(p=>p.trip===trip):[];
  const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const count=n=>n+(n===1?' photo':' photos');
  // What the service says when asking again cannot help: the rest of a batch is not sent after it.
  const FINAL=['This trip has reached its limit of photos','Your photo storage is full','Photo storage is full','Trip not found','Sign in required','Account mismatch'];
  const PAUSE='Too many photos at once. Try again in a minute.';
  let adding=false,told=null,picker=null,target=null,view=null,open=null,removing=false,removed=0,inside=null,part=null,covering=false,asked=false;
  // A logged trip can stand in two places: on its card in the Logbook and inside the trip sailed on it. The one in sight is meant.
  const boxes=trip=>[...document.querySelectorAll('.tripPhotos')].filter(n=>n.dataset.trip===trip);
  const boxOf=trip=>boxes(trip).find(n=>n.offsetParent)||boxes(trip)[0];
  // What is going on is said on the card it belongs to, in a place a screen reader hears. The logbook is drawn again
  // after every change, so the words are kept here and put back.
  function say(trip,text){told={trip,text};for(const b of boxes(trip))b.querySelector('[role=status]').textContent=text}
  const lock=on=>{for(const b of document.querySelectorAll('.addShots'))b.disabled=on};
  // add: this line takes new photos. caption: whose photos these are, when a card holds more than one line with photos.
  // room: the trip around it, when the strip stands inside one. Its owner can take a cover from here.
  function strip(l,add=true,caption='',room=null){
    const box=el('div','','tripPhotos'),list=of(l.leg),line=el('span',told?.trip===l.leg?told.text:'','hint');
    box.dataset.trip=l.leg;line.setAttribute('role','status');
    if(caption)box.append(el('small',caption,'hint'));
    if(list.length){
      const grid=el('div','','tripShots');
      grid.append(...list.map((p,i)=>{
        const b=button('',()=>{inside=room;show(l.leg,p.id)}),img=el('img','');
        img.src=src(p.id,'thumb');img.alt='';img.loading='lazy';b.dataset.photo=p.id;b.setAttribute('aria-label','Open photo '+(i+1)+' of '+list.length);b.append(img);return b;
      }));
      box.append(grid);
    }
    if(add){const more=button(list.length?'Add photos':'+ Add photos',()=>pick(l.leg));more.disabled=adding;more.className='addShots';box.append(more)}
    box.append(line);return box;
  }
  function pick(trip){
    if(!picker){
      picker=el('input','');picker.type='file';picker.accept='image/jpeg,image/png,image/webp';picker.multiple=true;picker.hidden=true;picker.dataset.for='tripPhotos';
      picker.onchange=e=>{const files=[...e.target.files];e.target.value='';if(files.length&&target)add(target,files).catch(msg)};
      document.body.append(picker);
    }
    // What was said about the batch before belongs to the batch before.
    if(told){const old=told.trip;told=null;say(old,'');told=null}
    target=trip;picker.click();
  }
  async function add(trip,files){
    if(adding)return;
    adding=true;lock(true);
    const failed=[];let added=0,here=0,tried=0;
    try{
      for(const file of files){
        tried++;say(trip,'Adding photo '+tried+' of '+files.length+'…');
        try{
          // Capture data sits at the start of the file. When the photo was taken only sets its place among the others,
          // so a camera clock without a zone is good enough.
          let meta={utc:null,local:null};
          try{meta=PhotoMeta.parse(await file.slice(0,262144).arrayBuffer())}catch{}
          const at=meta.utc??meta.local,image=await Gallery.prepare(file),body={digest:image.digest,trip,taken:at>=946684800000&&at<=4102444800000?Math.round(at):null};
          // The service takes so many photos a minute, across everything this person adds. A long batch waits and goes on.
          for(let waited=0;;waited++){
            try{if(await Gallery.post('trip-photo-upload',body,image))added++;else here++;break}
            catch(err){
              if(err.message!==PAUSE||waited>=6)throw err;
              say(trip,'A short pause, then on with photo '+tried+' of '+files.length+'…');
              await new Promise(done=>setTimeout(done,me.retryAfter));
            }
          }
        }catch(err){
          failed.push(file.name+': '+err.message);
          if(FINAL.includes(err.message))break;
        }
      }
    }finally{adding=false}
    const left=files.length-tried,text=[count(added)+' added.',here?here+' already here.':'',
      failed.length?'Not added: '+failed.slice(0,3).join('; ')+(failed.length>3?' and '+(failed.length-3)+' more':'')+'.':'',
      left?left+' not tried.':'',failed.length?'':'Only you can see them.'].filter(Boolean).join(' ');
    // The card is drawn again with an empty line and the result is written into it afterwards: a screen reader
    // announces words that change in a place it already knows, not a place that arrives with its words.
    told=null;
    const before=document.activeElement;
    try{await Passport.reload()}
    catch(err){lock(false);say(trip,text+' The logbook could not be read again ('+err.message+'). Reload the page to see them.');return}
    lock(false);say(trip,text);
    // The button that was pressed was drawn again, so the place in the page would be lost.
    if(!before?.isConnected||before===document.body)boxOf(trip)?.querySelector('.addShots')?.focus();
  }
  // One photo, large, with the way to its neighbours on the same trip.
  function viewer(){
    if(view)return view;
    const d=el('dialog','','sheet wide tripView'),img=el('img',''),line=el('p','','hint'),bar=el('div','','actions'),note=el('p','','hint'),err=el('p','');
    d.setAttribute('aria-label','Photo of this trip');img.alt='Photo of this trip';note.setAttribute('role','status');err.setAttribute('role','alert');
    const prev=button('Previous',()=>step(-1)),next=button('Next',()=>step(1)),cover=button('Use as cover',()=>coverOpen()),remove=button('Remove photo',()=>removeOpen()),close=button('Close',()=>d.close());
    for(const b of [prev,next,cover,remove,close])b.type='button';
    bar.append(prev,next,cover,remove,close);d.append(img,line,bar,note,err);
    // With Alt, Ctrl or Cmd an arrow belongs to the browser: back and forward.
    d.addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;if(e.key==='ArrowLeft')step(-1);else if(e.key==='ArrowRight')step(1)});
    d.addEventListener('close',()=>{
      const trip=open?.trip,id=open?.id,gone=removed;open=null;removed=0;inside=null;img.removeAttribute('src');note.textContent=err.textContent='';
      if(!trip)return;
      // Said on the card now that it can be heard again, and the place in the page goes back to it.
      if(gone)say(trip,count(gone)+' removed.');
      const box=boxOf(trip);(box?.querySelector('[data-photo="'+id+'"]')||box?.querySelector('.addShots')||box?.closest('details')?.querySelector('summary'))?.focus();
    });
    document.body.append(d);
    return view={d,img,line,prev,next,cover,remove,close,note,err};
  }
  function show(trip,id){
    const v=viewer(),list=of(trip),i=list.findIndex(p=>p.id===id);
    if(i<0){if(v.d.open)v.d.close();return}
    const fresh=!v.d.open;
    open={trip,id};v.img.src=src(id);v.err.textContent='';v.cover.hidden=!inside;
    v.line.textContent=(i+1)+' of '+list.length+(list[i].taken?' · '+date.format(list[i].taken):'');
    // A button that goes grey while it holds the keyboard would take the arrow keys with it.
    for(const [b,off] of [[v.prev,i===0],[v.next,i===list.length-1]]){if(off&&document.activeElement===b)v.close.focus();b.disabled=off}
    if(fresh){v.note.textContent='';v.d.showModal();v.close.focus()}
  }
  function step(by){
    if(!open||removing||covering)return;
    const list=of(open.trip),next=list[list.findIndex(p=>p.id===open.id)+by];
    if(next)show(open.trip,next.id);
  }
  async function removeOpen(){
    if(!open||removing||!confirm('Remove this photo from the trip? This cannot be undone.'))return;
    const {trip,id}=open,list=of(trip),i=list.findIndex(p=>p.id===id),near=list[i+1]||list[i-1];
    // The person may close the viewer before the answer comes. Then nothing opens again by itself.
    const looking=()=>open?.trip===trip&&open.id===id;
    removing=true;view.remove.disabled=true;view.note.textContent=view.err.textContent='';
    try{
      await Passport.send('trip-photo-delete',{id});
      if(!looking()){say(trip,'Photo removed.');return}
      removed++;
      if(near){show(trip,near.id);view.note.textContent='Photo removed.'}else view.d.close();
    }catch(err){if(looking())view.err.textContent=err.message;else say(trip,'Photo not removed: '+err.message)}
    finally{removing=false;view.remove.disabled=false}
  }
  // A cover is seen by everyone with access to the trip, so the photo is placed there as a shared one. Said before, not after.
  async function coverOpen(){
    if(!open||!inside||removing||covering)return;
    const {trip,id}=open,room=inside,looking=()=>open?.trip===trip&&open.id===id;
    // The trip named in the question is the trip that gets the photo, or nothing is sent.
    const same=()=>String(Together.room()?.id)===String(room.id)&&Together.room().access==='owner';
    if(!same()){view.d.close();return}
    if(!confirm('Use this photo as the cover of '+room.name+'? Everyone with access to the trip will see it.')||!same())return;
    covering=true;view.cover.disabled=true;view.note.textContent=view.err.textContent='';
    try{
      await Together.act('trip-photo-cover',{photo:id});
      if(looking())view.note.textContent='This photo is now the cover. It is shared in the trip.';else say(trip,'The cover of '+room.name+' was changed.');
    }catch(err){
      // A service of the release before this one does not know the request.
      const text=/^not found$/i.test(err.message)?'The cover cannot be set from here yet. Try again in a minute.':err.message;
      if(looking())view.err.textContent=text;else say(trip,'Cover not changed: '+text);
    }
    finally{covering=false;view.cover.disabled=false}
  }
  // Inside a trip sailed on a logged trip: the photos of that logged trip, under Memories. Only for the owner of both,
  // since nobody else may know of them. Drawn again whenever the trip or the logbook is.
  function inRoom(room=part?.room){
    const list=$('memoryList');
    if(!list)return;
    if(!part){
      const box=el('section','','roomLogbook'),head=el('h3','From your logbook'),note=el('p','Only you can see these. They belong to the trip you logged, not to the shared trip.','hint'),body=el('div','');
      box.hidden=true;box.append(head,note,body);list.after(box);part={box,body,room:null};
    }
    part.room=room||null;
    // The logbook may not have been read yet: ask once, and the answer draws this part.
    if(room?.access==='owner'&&!Passport.data()&&!asked){asked=true;Passport.load().catch(()=>{asked=false})}
    const legs=room?.access==='owner'&&known()?Passport.data().legs:[];
    const ids=new Set(legs.filter(l=>l.covered&&l.own&&l.adventure&&String(l.adventure.id)===String(room.id)).map(l=>l.covered));
    const lines=legs.filter(l=>l.past&&ids.has(l.leg));
    part.box.hidden=!lines.length;
    part.body.replaceChildren(...lines.map(l=>strip(l,true,lines.length>1?l.title:'',{id:room.id,name:room.name})));
  }
  const me={strip,known,inRoom,count:trip=>of(trip).length,busy:()=>adding||removing||covering||!!view?.d.open,retryAfter:12000};
  return me;
})();
