'use strict';
// What the crew spent together, who it was for, and who owes whom. Whole cents; no money moves here.
const Expenses=(()=>{
  const CURRENCIES=['EUR','RON','GBP','USD','CHF','SEK','NOK','DKK','PLN','CZK','HUF','TRY','AUD','CAD','NZD'];
  // Equal shares. The cents that do not divide go one each to the first people, so nothing is lost.
  const shares=(amount,people)=>people.map((_,i)=>Math.floor(amount/people.length)+(i<amount%people.length?1:0));
  function accounts(items){
    const all=new Map();
    for(const x of items){
      if(!all.has(x.currency))all.set(x.currency,{currency:x.currency,total:0,balance:new Map(),people:new Map()});
      const a=all.get(x.currency),add=(who,v)=>a.balance.set(who,(a.balance.get(who)||0)+v);
      const who=id=>{if(!a.people.has(id))a.people.set(id,{paid:0,share:0,sent:0,got:0});return a.people.get(id)};
      if(x.kind==='expense'){a.total+=x.amount;who(x.payer).paid+=x.amount;shares(x.amount,x.shared).forEach((v,i)=>{who(x.shared[i]).share+=v})}
      else{who(x.payer).sent+=x.amount;who(x.shared[0]).got+=x.amount}
      add(x.payer,x.amount);shares(x.amount,x.shared).forEach((v,i)=>add(x.shared[i],-v));
    }
    for(const a of all.values()){
      // The largest debt meets the largest credit, so few transfers are left.
      const open=[...a.balance].map(([name,v])=>({name,v})),pick=(sign)=>open.reduce((m,p)=>p.v*sign>(m?.v??0)*sign?p:m,null);
      a.transfers=[];
      for(let owes=pick(-1),gets=pick(1);owes&&gets;owes=pick(-1),gets=pick(1)){
        const amount=Math.min(-owes.v,gets.v);
        a.transfers.push({from:owes.name,to:gets.name,amount});owes.v+=amount;gets.v-=amount;
      }
    }
    return [...all.values()];
  }
  function cents(text){
    const m=/^\s*(\d{1,7})(?:[.,](\d{1,2}))?\s*$/.exec(text);if(!m)return null;
    return +m[1]*100+ +(m[2]||'').padEnd(2,'0')||null;
  }
  const money=(v,currency)=>(v/100).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+currency;

  let room=null,editing=null,sending=false;
  const say=t=>{$('expenseMsg').textContent=t instanceof Error?t.message:t};
  const send=(name,data)=>api(name,{account:user.email,...(room.access==='owner'?{}:{host:room.owner}),id:room.id,...data});
  function status(r){
    const items=r.expenses.items;if(!items.length)return ['Nothing yet',false];
    const n=accounts(items).reduce((s,a)=>s+a.transfers.length,0);
    return n?[n+' to settle',false]:['All settled',true];
  }
  // One row on the crew page. Guests have no part in it.
  function row(r){
    const b=$('openExpenses');b.hidden=!r?.expenses;if(b.hidden)return;
    const [text,ok]=status(r);$('expenseState').textContent=text;$('expenseState').classList.toggle('ok',ok);
    b.onclick=()=>open(r).catch(msg);
  }
  const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
  const day=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const name=(id,start)=>id===room.expenses.me?(start?'You':'you'):room.expenses.people.find(p=>p.id===id)?.name||'Someone';
  // One write at a time, so a double tap cannot add a cost twice.
  async function write(what,data,done){
    if(sending)return null;
    sending=true;$('expenseDialog').inert=true;say('');
    const id=room.id;
    try{const r=await send(what,data);if(room?.id===id){room=r;draw();say(done)}return null}
    catch(err){await reload(id).catch(()=>{});say(err);return err}
    finally{sending=false;$('expenseDialog').inert=false}
  }
  async function reload(id){
    if(!room)return;
    const r=await api('adventure?'+new URLSearchParams({...(room.access==='owner'?{}:{owner:room.owner}),id:room.id}));
    if(room?.id!==id)return;
    if(!r.expenses){$('expenseDialog').close();return}
    room=r;draw();
  }
  // Only the owner knows which line of the crew list is them. Asked once, and changeable.
  function self(){
    const s=room.expenses.self,box=$('expenseSelf');box.hidden=!s?.choices.length;box.classList.toggle('ask',!!s?.ask);
    if(box.hidden)return;
    const pick=$('expenseMe');
    pick.replaceChildren(...(s.ask?[new Option('Choose your name…','?')]:[]),...s.choices.map(c=>new Option(c.name,c.id)),new Option('I am not on the list',''));
    // The trip often knows the name already. Then one tap confirms it.
    const known=(room.availability?.find(p=>p.mine)?.name||(room.access==='owner'?room.ownerName:'')||'').trim().toLowerCase(),guess=s.ask&&s.choices.find(c=>c.name.trim().toLowerCase()===known);
    pick.value=s.ask?guess?guess.id:'?':s.chosen;
    $('expenseAsk').textContent=!s.ask?'You are':guess?'Is this you?':'Choose your name to start';
    $('expenseSelfSave').hidden=!guess;$('expenseSelfSave').onclick=()=>pick.onchange();
    pick.onchange=()=>{if(pick.value!=='?')write('expense-self',{person:pick.value},'Saved.')};
  }
  function draw(){
    const {items,people,me,state}=room.expenses,settle=$('expenseSettle'),list=$('expenseList'),aboard=people.filter(p=>p.aboard).map(p=>p.id);
    $('expenseWhen').textContent=room.name;self();
    settle.replaceChildren();list.replaceChildren();
    for(const a of accounts(items)){
      const part=el('section','','settle');part.append(el('h3','Total '+money(a.total,a.currency)));
      if(!a.transfers.length)part.append(el('p','Everyone is even.','hint'));
      for(const t of a.transfers){
        const line=el('div','','settleLine'),text=el('span','');text.append(el('b',name(t.from,true)),(t.from===me?' owe ':' owes ')+name(t.to)+' ',el('b',money(t.amount,a.currency)));
        line.append(text,button('Mark as paid',()=>{
          if(!confirm(name(t.from,true)+' paid '+name(t.to)+' '+money(t.amount,a.currency)+'?'))return;
          return write('expense-save',{state,expense:{id:null,version:0,row:{kind:'payment',title:'',amount:t.amount,currency:a.currency,payer:t.from,shared:[t.to],day:today()}}},'Marked as paid.');
        }));part.append(line);
      }
      // Where each balance comes from, so anyone can check it.
      const how=el('details',''),table=el('table','','shareTable'),head=table.createTHead().insertRow(),moved=[...a.people.values()].some(p=>p.sent||p.got);
      for(const t of ['','Paid','Share',...(moved?['Settled']:[]),'Balance']){const th=el('th',t);th.scope='col';head.append(th)}
      const body=table.createTBody();
      for(const [id,p] of a.people){
        const row=body.insertRow(),th=el('th',name(id,true)),sum=a.balance.get(id);th.scope='row';row.append(th);
        for(const v of [p.paid,p.share,...(moved?[p.sent-p.got]:[])])row.insertCell().textContent=money(v,'').trim();
        const last=row.insertCell();last.textContent=(sum>0?'+':'')+money(sum,'').trim();last.className=sum<0?'owes':'';
      }
      how.append(el('summary','How this is worked out'),table,el('p','Balance is what someone paid minus their share. Debts are combined, so fewer payments are needed: who pays whom can differ from a single expense, the totals cannot.','hint'));
      part.append(how);settle.append(part);
    }
    const all=[...items].sort((a,b)=>b.day.localeCompare(a.day));
    if(!all.length)list.append(el('p',aboard.length?room.expenses.self?.ask?'No expenses yet.':'No expenses yet. Add the first one above.':'','hint'));
    for(const x of all){
      const line=el('div','','expenseLine'),text=el('div',''),pay=x.kind==='payment';
      const who=!pay&&x.shared.length===aboard.length&&aboard.every(p=>x.shared.includes(p))?'everyone':x.shared.map(id=>name(id)).join(', ');
      text.append(el('strong',pay?name(x.payer,true)+' paid '+name(x.shared[0]):x.title),el('small',day.format(Date.parse(x.day))+(pay?' · marked by '+x.author:' · paid by '+name(x.payer)+' for '+who+(x.shared.length>1?' · '+(x.amount%x.shared.length?'about ':'')+money(Math.round(x.amount/x.shared.length),x.currency)+' each':''))));
      line.append(text,el('b',money(x.amount,x.currency)));
      if(x.mine||room.access==='owner'){
        const acts=el('div','','actions'),what=pay?'this payment':x.title;
        if(!pay&&!room.expenses.self?.ask){const e=button('Edit',()=>{edit(x);$('expenseForm').scrollIntoView({block:'nearest'});$('expenseForm').elements.title.focus()});e.setAttribute('aria-label','Edit '+what);acts.append(e)}
        const del=Icon.on(button('',async()=>{if(confirm('Remove '+(pay?'this payment':'“'+x.title+'”')+'?'))await write('expense-delete',{expense:x.id},'Removed.')}),'close');
        del.setAttribute('aria-label','Remove '+what);acts.append(del);line.append(acts);
      }
      list.append(line);
    }
    if(editing&&!items.some(x=>x.id===editing.id))edit(null);
    // Someone else's change must not empty a form that is being filled in, but the names have to be today's.
    else if($('expenseFor').children.length)choices($('expenseForm').elements.payer.value,boxes().filter(i=>i.checked).map(i=>i.value));
    $('expenseForm').hidden=!aboard.length||!!room.expenses.self?.ask;$('expenseNobody').hidden=!!aboard.length;
  }
  const boxes=()=>[...$('expenseFor').querySelectorAll('input')];
  function choices(payer,ticked,fresh){
    const {people,me}=room.expenses,f=$('expenseForm').elements,had=boxes().map(i=>i.value);
    // The same person may have another ID since the form was filled in, once the owner says which line is them.
    const now=id=>people.find(p=>p.id===id||p.also.includes(id))?.id||id;
    const on=new Set(ticked.map(now)),known=new Set(had.map(now)),kept=editing?[editing.payer,...editing.shared].map(now):[];
    const names=people.filter(p=>p.aboard||kept.includes(p.id));
    const at=document.activeElement?.closest?.('#expenseFor')?now(document.activeElement.value):null;
    f.payer.replaceChildren(...names.map(p=>new Option(p.id===me?p.name+' (you)':p.name,p.id)));
    // Never put another payer in place of one who is gone: the person has to choose.
    f.payer.value=now(payer)||'';
    if(!names.some(p=>p.id===f.payer.value)){f.payer.prepend(new Option('Choose…',''));f.payer.value=''}
    $('expenseFor').replaceChildren(...names.map(p=>{const l=el('label',''),i=el('input','');i.type='checkbox';i.value=p.id;i.checked=on.has(p.id)||!fresh&&!editing&&!known.has(p.id)&&on.size===known.size;l.append(i,p.name);return l}));
    if(at)boxes().find(i=>i.value===at)?.focus();
  }
  function edit(x){
    editing=x;
    const f=$('expenseForm').elements,{people,me,items}=room.expenses,before=[...items].reverse().find(i=>i.kind==='expense'&&i.mine);
    f.title.value=x?.title||'';f.amount.value=x?(x.amount/100).toFixed(2):'';f.day.value=x?.day||today();
    f.currency.value=x?.currency||before?.currency||'EUR';
    // Everyone unless someone is unticked: carrying over the last choice left people out unnoticed.
    const aboard=people.filter(p=>p.aboard).map(p=>p.id);
    choices(x?.payer||me||(aboard.includes(before?.payer)?before.payer:aboard[0]),x?x.shared:aboard,true);
    $('saveExpense').textContent=x?'Save changes':'Add expense';$('cancelExpense').hidden=!x;
  }
  async function submit(e){
    e.preventDefault();if(sending)return;
    const f=$('expenseForm').elements,amount=cents(f.amount.value),shared=boxes().filter(i=>i.checked).map(i=>i.value);
    if(!f.title.value.trim())return say('Say what it was for.');
    if(!amount)return say('Enter an amount such as 45 or 45.50.');
    if(!f.payer.value)return say('Choose who paid.');
    if(!shared.length)return say('Choose who it was for.');
    const row={kind:'expense',title:f.title.value.trim(),amount,currency:f.currency.value,payer:f.payer.value,shared,day:f.day.value};
    const was=editing,id=room.id,err=await write('expense-save',{state:null,expense:{id:was?.id||null,version:was?.version||0,row}},was?'Saved.':'Added.');
    if(room?.id!==id)return;
    if(!err){edit(null);return}
    // Someone else corrected it. Show their figures: saving again must never put the old ones back unseen.
    const now=was&&room.expenses.items.find(x=>x.id===was.id);
    if(now&&now.version!==was.version&&/^This expense changed/.test(err.message)){edit(now);say('Someone changed this expense meanwhile. These are the figures now; change them again if needed.')}
  }
  async function open(r){
    say('');
    room=await api('adventure?'+new URLSearchParams({...(r.access==='owner'?{}:{owner:r.owner}),id:r.id}));
    if(!room.expenses)return;
    $('expenseFor').replaceChildren();draw();edit(null);$('expenseDialog').showModal();
  }
  function mount(){
    $('expenseForm').elements.currency.replaceChildren(...CURRENCIES.map(c=>new Option(c,c)));
    $('expenseForm').onsubmit=e=>submit(e).catch(say);$('cancelExpense').onclick=()=>edit(null);
    $('closeExpenses').onclick=()=>$('expenseDialog').close();
    $('expenseDialog').addEventListener('close',()=>{room=editing=null;Together.refresh(true).catch(msg)});
  }
  return {mount,open,row,accounts,shares,cents,money,CURRENCIES};
})();
if(typeof module!=='undefined')module.exports=Expenses;
