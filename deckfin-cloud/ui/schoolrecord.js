'use strict';
// The school's word about a person: miles confirmed after a trip has left, and the skills an instructor saw.
// The person's own logbook takes it from there. Nothing is written into it for them, and it is not an RYA certificate.
const SchoolRecord=(()=>{
  const {send,load,dialog,close,act,row,field,does,keyed,openTrip,where,tripKey,last,day,today,count,boatName,skills}=School.kit;
  const NOT_RYA='A confirmation from an instructor is not an RYA certificate.',SAILING=['Crew','Watch leader','Skipper'];
  const milesWords=c=>c.miles+' NM, '+count(c.days,'sea day','sea days')+(c.night?', '+c.night+' h at night':'')+', as '+c.role.toLowerCase()+(c.tidal?', tidal':'');
  // The person's own logbook takes it from here: the school writes nothing there.
  async function toLogbook(id){
    $('logbookTab').click();
    // Read again: the school may have corrected its figures since the logbook was last read, and a correction keeps the id.
    await Passport.reload();
    // The school changed its word since this card was read: the logbook shows what stands now, and the card is read again.
    if(!(Passport.data()?.confirmations||[]).some(c=>c.id===id))return load();
    Passport.addConfirmed(id);
  }
  // On the person's own card: what was confirmed for them, and the way into their logbook.
  function own(t){
    const c=t.offer.mine.confirmed,logged=Passport.data()?.legs.some(l=>l.confirmation===c.id)??!!c.logged;
    return {lines:[el('p',c.by+' confirmed '+milesWords(c)+'.','schoolMine'),el('p',(logged?'They are in your logbook. ':'They are not in your logbook until you add them. ')+NOT_RYA,'hint')],
      action:logged?null:keyed(button('Add to my logbook',()=>toLogbook(c.id)),tripKey(t)+'|log')};
  }
  // On the card of a trip that has left, for staff: how many of those aboard have confirmed miles.
  function tally(t){
    const o=t.offer;
    if(!(t.left&&o.signups))return [];
    const aboard=o.signups.filter(x=>x.state==='in');
    return aboard.length?[el('p',aboard.filter(x=>x.confirmed).length+' of '+aboard.length+' with confirmed miles','schoolPlaces')]:[];
  }
  // The part of a trip where miles and skills are signed off: once it has left, or while a confirmation stands.
  const signsOff=t=>!!(t.left||t.offer.signups?.some(x=>x.confirmed));
  // On Today: the trips that ended and still have someone with no confirmed miles.
  function owed(s){
    const now=today();
    // Asked once the trip is over, and for a month: a school that confirms no miles is not asked for ever.
    const month=new Date(Date.now()-30*86400000).toISOString().slice(0,10);
    const found=s.trips.map(t=>[t,(t.left&&last(t)&&last(t)<now&&last(t)>=month&&t.offer?.signups||[]).filter(x=>x.can&&!x.confirmed)]).filter(x=>x[1].length);
    if(!found.length)return [];
    const list=el('ul','','schoolList');
    for(const [t,people] of found){const line=el('li',''),words=el('div','');words.append(el('strong',(people.length===1?people[0].name+' has':people.length+' people have')+' no confirmed miles on '+(t.name||'a trip')));line.append(words,keyed(button('Confirm miles',()=>openTrip(t,'miles')),tripKey(t)+'|miles'));list.append(line)}
    return [el('h2','Miles to confirm'),list];
  }
  // After the trip has left: who was aboard, and what the school confirms each of them sailed.
  function milesPart(s,t){
    const o=t.offer,aboard=o.signups.filter(x=>x.state==='in'||x.confirmed),fleet=new Map(o.fleet.map(b=>[b.id,b])),list=el('ul','','schoolList'),nodes=[];
    for(const x of aboard){
      const li=el('li',''),text=el('div',''),c=x.miles;
      const seen=x.skills&&skills()?Object.keys(x.skills).length:null;
      text.append(el('strong',x.name),el('small',[boatName(fleet.get(x.boat)||{}),c?milesWords(c)+', confirmed by '+c.by+' on '+day.format(c.at*1000):x.confirmed?'Miles confirmed':'Miles not confirmed yet',
        seen===null?'':seen?seen+' of '+skills().length+' skills marked':'No skill marked yet',x.member?'':'left the school'].filter(Boolean).join(' · ')));
      li.append(text);
      if(x.can)li.append(does(x,c?'Change miles':'Confirm miles',()=>milesForm(s,t,x)));
      // What was said about someone who has since left the school stands as it is: it is theirs now.
      if(x.confirmed&&x.member&&(x.can||o.manage))li.append(does(x,'Take back',()=>unconfirm(s,t,x)));
      if(x.can){
        if(seen!==null)li.append(does(x,'Skills',()=>skillsForm(s,t,x)));
      }
      list.append(li);
    }
    nodes.push(aboard.length?list:el('p','Nobody had a place on this trip, so there are no miles to confirm.','hint'));
    if(aboard.length&&!aboard.some(x=>x.can))nodes.push(el('p','Miles are confirmed by an admin of the school, by '+(t.by||'the owner of the trip')+', or by the instructor who leads the boat.','hint'));
    nodes.push(el('p','Each person adds their confirmed miles to their own logbook. Nothing is written there for them. '+(skills()?'Skills show in their Passport. ':'')+NOT_RYA,'schoolNote'));
    return nodes;
  }
  // The sheet of one person in this school: what an instructor who sailed with them saw them do.
  const LEVELS=['Not yet','Practised','On their own'];
  function skillsForm(s,t,x){
    const form=el('form','','schoolSkills'),picks=new Map,go=el('button','Save','primary');
    for(const k of skills()){
      const select=el('select','');select.name=k.id;select.append(...LEVELS.map((name,i)=>new Option(name,i)));select.value=String(x.skills[k.id]||0);
      // What another instructor marked is theirs to change, or an admin's.
      if(x.fixed?.includes(k.id)){select.disabled=true;select.title='Marked by another instructor'}
      picks.set(k.id,select);form.append(field(k.name,select));
    }
    if(x.fixed?.length)form.append(el('p','The greyed lines were marked by another instructor. Only they or an admin of the school change them.','hint'));
    form.append(el('p','Mark what you saw '+x.name+' do on the water. They read it in their Passport with your name, and keep it if they leave the school. A mark from an instructor is not an RYA certificate.','hint'),row(go,act('Cancel',close)));
    form.onsubmit=async e=>{
      e.preventDefault();$('schoolDialogMsg').textContent='';
      const changed={};
      for(const [id,select] of picks)if(+select.value!==(x.skills[id]||0))changed[id]=+select.value;
      if(!Object.keys(changed).length)return close();
      go.disabled=true;
      try{await send('school-skills',{...where(t),member:x.member,skills:changed});close()}catch(err){$('schoolDialogMsg').textContent=err.message}finally{go.disabled=false}
    };
    dialog('Skills of '+x.name,[el('p',t.name,'schoolLead'),form],s.name);
    form.querySelector('select').focus();
  }
  let lastMiles=null;
  function milesForm(s,t,x){
    const o=t.offer,was=x.miles||lastMiles?.[tripKey(t)]||{},form=el('form','','schoolOffer'),num=(v,step,max)=>{const i=el('input','');i.type='number';i.inputMode='decimal';i.min='0';i.max=String(max);i.step=step;i.value=v??'';return i};
    const first=Date.parse(t.start),until=Date.parse(last(t)),span_=first&&until?Math.min(366,Math.round((until-first)/86400000)+1):1;
    const miles=num(was.miles,'any',50000),days=num(was.days??span_,'1',366),night=num(was.night||'','any',8784),role=el('select',''),tidal=el('input',''),tick=el('label','','schoolTick');
    miles.name='miles';days.name='days';night.name='night';role.name='role';tidal.name='tidal';tidal.type='checkbox';tidal.checked=!!was.tidal;
    role.append(...SAILING.map(r=>new Option(r,r)));role.value=was.role||'Crew';tick.append(tidal,' Tidal waters');
    // The others on the same boat who have nothing yet: one word from their instructor can cover them all.
    const rest=o.signups.filter(y=>y!==x&&y.can&&!y.confirmed&&y.state==='in'&&y.boat===x.boat),all=el('input',''),also=el('label','','schoolTick');
    all.type='checkbox';all.name='all';also.append(all,' Also for the '+(rest.length===1?'other person':rest.length+' others')+' on this boat who have no confirmation yet: '+rest.map(y=>y.name).join(', '));
    const go=el('button',x.miles?'Save':'Confirm miles','primary');
    form.noValidate=true;
    form.append(field('Miles sailed',miles),field('Sea days',days),field('Night hours, if any',night),field('Role aboard',role),tick,...(rest.length&&!x.miles?[also]:[]),
      el('p','You confirm what '+x.name+' sailed on this trip. They read it with your name and add it to their own logbook. '+NOT_RYA,'hint'),row(go,act('Cancel',close)));
    form.onsubmit=async e=>{
      e.preventDefault();$('schoolDialogMsg').textContent='';
      const said={miles:+miles.value,days:+days.value,night:+night.value||0,role:role.value,tidal:tidal.checked};
      if(!(said.miles>=.1&&said.miles<=50000)){$('schoolDialogMsg').textContent='Enter the miles sailed.';miles.focus();return}
      if(days.value.trim()===''||!Number.isInteger(said.days)||said.days<0||said.days>366){$('schoolDialogMsg').textContent='Sea days are a whole number, 0 to 366.';days.focus();return}
      if(!(said.night>=0&&said.night<=said.days*24+24)){$('schoolDialogMsg').textContent='Night hours cannot be more than the trip had.';night.focus();return}
      go.disabled=true;
      try{
        const done=[];
        try{for(const y of [x,...(all.checked?rest:[])]){await send('school-miles',{...where(t),member:y.member,...said});done.push(y.name)}}
        catch(err){
          // Said with who it was saved for. The list behind is read again, so the rest is done from what stands now.
          if(!done.length)throw err;
          lastMiles={[tripKey(t)]:said};close();msg('Confirmed for '+done.join(', ')+'. Then it stopped: '+err.message);return;
        }
        lastMiles={[tripKey(t)]:said};close();
      }catch(err){$('schoolDialogMsg').textContent=err.message}finally{go.disabled=false}
    };
    dialog((x.miles?'Change the miles of ':'Confirm the miles of ')+x.name,[el('p',t.name,'schoolLead'),form],s.name);
    miles.focus();
  }
  function unconfirm(s,t,x){
    dialog('Take back the confirmation of '+x.name+'?',[el('p','Their logbook keeps what they wrote in it. It no longer says that the school confirmed it. Deckfin tells them nothing: let them know yourself.'),
      row(act('Take back',async()=>{await send('school-miles-clear',{...where(t),member:x.member});close()},'primary'),act('Keep',close))],s.name);
  }
  return {milesPart,own,tally,signsOff,owed};
})();
