'use strict';
// Getting ready together: shared lists for one adventure, also while it is only planned.
const Prepare=(()=>{
  const LISTS=[['tasks','Tasks'],['provisions','Provisions'],['equipment','Personal kit'],['inspection','Boat check'],['safety','Safety briefing']];
  // Common starting points. They are reminders to adapt to the boat, not a certified checklist.
  const STANDARD={
    inspection:['Engine oil, coolant and belts','Fuel, water and gas levels','Bilge dry, bilge pumps work','Seacocks open and close freely','Standing rigging, split pins and turnbuckles','Running rigging, winches and clutches','Sails and reefing lines','Navigation lights','VHF radio check','Batteries and charging','Anchor, chain and windlass','Steering and emergency tiller','Dinghy and outboard'],
    safety:['Life jackets fitted and checked','Jackstays, harnesses and tethers','Man overboard: procedure and equipment','Fire extinguishers and fire blanket','Gas system and shut-off','Flares and grab bag','Life raft: where it is and how to launch it','EPIRB or PLB','First-aid kit','VHF and DSC distress call','Seacocks and bilge pumps','Starting and stopping the engine','Seasickness, sun and hydration','Who to call ashore in an emergency'],
    equipment:['Life jacket, if you bring your own','Foul-weather gear','Non-slip deck shoes','Head torch','Sunglasses, hat and sun cream','Warm layers for night watches','Personal medication','Seasickness tablets','Phone, charger and power bank','Passport and documents'],
  };
  let room=null,list='tasks';
  const send=(name,data)=>api(name,{account:user.email,...(room.access==='owner'?{}:{host:room.owner}),id:room.id,...data});
  const can=()=>room&&room.access!=='guest';
  const mayRemove=x=>room.access==='owner'||x.mine;
  function draw(){
    if(!room)return;
    $('prepareTitle').textContent=room.name;
    const p=room.planned,days=p?[p.start,p.end].filter(Boolean).join(' – '):'',route=p?[p.from,p.to].filter(Boolean).join(' → '):'';
    $('prepareWhen').textContent=[days,route,room.access==='guest'?'You can read these lists':''].filter(Boolean).join(' · ');
    const items=room.prepare||[];
    $('prepareTabs').replaceChildren(...LISTS.map(([k,label])=>{
      const mine=items.filter(x=>x.list===k),b=el('button','');b.type='button';
      b.append(el('span',label),el('small',mine.length?mine.filter(x=>x.done).length+'/'+mine.length:''));
      b.setAttribute('aria-pressed',String(k===list));b.onclick=()=>{list=k;draw()};return b;
    }));
    const shown=items.filter(x=>x.list===list),box=$('prepareItems');box.replaceChildren();
    if(!shown.length)box.append(el('p',can()?'Nothing here yet. Add the first line below'+(STANDARD[list]?' or start from the standard list.':'.'):'Nothing here yet.','hint'));
    for(const x of shown){
      const line=el('div','','prepareLine'+(x.done?' done':'')),tick=document.createElement('input');
      tick.type='checkbox';tick.checked=x.done;tick.disabled=!can();tick.setAttribute('aria-label',(x.done?'Done: ':'To do: ')+x.text);
      tick.onchange=()=>change(x,{done:tick.checked}).catch(e=>{tick.checked=x.done;msg(e)});
      const text=el('div','');text.append(el('span',x.text));
      const info=[x.who&&'👤 '+x.who,x.done&&x.doneBy&&'✓ '+x.doneBy].filter(Boolean).join('  ');
      if(info)text.append(el('small',info));
      line.append(tick,text);
      if(can()){
        const who=document.createElement('select');who.className='prepareWhoLine';who.setAttribute('aria-label','Who takes care of '+x.text);
        const names=[...new Set([...room.crew,x.who].filter(Boolean))];
        who.replaceChildren(new Option('Everyone',''),...names.map(n=>new Option(n,n)));who.value=x.who;
        who.onchange=()=>change(x,{who:who.value}).catch(e=>{who.value=x.who;msg(e)});line.append(who);
        if(mayRemove(x)){const del=button('✕',()=>remove(x));del.className='linkish';del.setAttribute('aria-label','Remove '+x.text);line.append(del)}
      }
      box.append(line);
    }
    $('prepareForm').hidden=!can();
    $('prepareStandard').hidden=!can()||!STANDARD[list]||shown.length>0;
    $('prepareWho').replaceChildren(...['Everyone',...room.crew].map(n=>new Option(n,n==='Everyone'?'':n)));
  }
  async function change(x,patch){
    if(!room)return;
    room=await send('prepare-save',{item:{id:x.id,version:x.version,text:x.text,who:x.who,done:x.done,...patch}}).catch(async e=>{await reload();throw e});
    draw();
  }
  async function remove(x){
    if(!confirm('Remove “'+x.text+'”?'))return;
    room=await send('prepare-delete',{item:x.id}).catch(async e=>{await reload();throw e});draw();
  }
  async function add(e){
    e.preventDefault();
    const text=$('prepareText').value.trim();if(!text)return;
    room=await send('prepare-add',{list,items:[{text,who:$('prepareWho').value}]});
    $('prepareText').value='';draw();$('prepareText').focus();
  }
  async function standard(){
    room=await send('prepare-add',{list,items:STANDARD[list].map(text=>({text,who:''}))});draw();
  }
  async function reload(){
    if(!room)return;
    room=await api('adventure?'+new URLSearchParams({...(room.access==='owner'?{}:{owner:room.owner}),id:room.id}));draw();
  }
  async function open(a){
    room=await api('adventure?'+new URLSearchParams({...(a.owner&&a.access&&a.access!=='owner'?{owner:a.owner}:{}),id:a.id}));
    list='tasks';draw();
    if(!$('prepareDialog').open)$('prepareDialog').showModal();
  }
  function mount(){
    $('prepareForm').onsubmit=e=>add(e).catch(msg);
    $('prepareStandard').onclick=()=>standard().catch(msg);
    $('closePrepare').onclick=()=>$('prepareDialog').close();
    $('prepareDialog').addEventListener('close',()=>{room=null});
  }
  return {mount,open,lists:LISTS,standard:STANDARD,current:()=>room};
})();
if(typeof module!=='undefined')module.exports=Prepare;
