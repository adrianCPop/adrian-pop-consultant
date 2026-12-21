import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const E=createRequire(import.meta.url)('../deckfin-cloud/ui/expenses.js');
const cost=(payer,amount,shared,currency='EUR')=>({kind:'expense',payer,amount,shared,currency});
const paid=(payer,to,amount,currency='EUR')=>({kind:'payment',payer,amount,shared:[to],currency});

test('shares add up to the last cent and balances to zero',()=>{
  const [eur]=E.accounts([cost('Ana',10000,['Ana','Bo','Cy']),cost('Bo',1,['Ana','Bo','Cy'])]);
  assert.equal(eur.total,10001);
  assert.equal([...eur.balance.values()].reduce((a,b)=>a+b,0),0);
  assert.deepEqual(E.shares(10000,['Ana','Bo','Cy']),[3334,3333,3333]);
});
test('debts settle in at most one transfer fewer than there are people',()=>{
  const people=['A','B','C','D','E'];
  const [eur]=E.accounts([cost('A',50000,people),cost('B',12345,people),cost('C',999,['D','E'])]);
  assert.ok(eur.transfers.length<=people.length-1);
  const after=new Map(eur.balance);
  for(const t of eur.transfers){after.set(t.from,after.get(t.from)+t.amount);after.set(t.to,after.get(t.to)-t.amount)}
  assert.ok([...after.values()].every(v=>v===0));
});
test('a payment settles a debt and is not a cost; currencies never mix',()=>{
  const items=[cost('Ana',9000,['Ana','Bo']),cost('Bo',2000,['Ana','Bo'],'RON'),paid('Bo','Ana',4500)];
  const [eur,ron]=E.accounts(items);
  assert.deepEqual([eur.currency,eur.total,eur.transfers],['EUR',9000,[]]);
  assert.deepEqual(ron.transfers,[{from:'Ana',to:'Bo',amount:1000}]);
  assert.deepEqual(E.accounts([]),[]);
});
test('a cost for someone else alone is all theirs',()=>{
  assert.deepEqual(E.accounts([cost('Ana',700,['Bo'])])[0].transfers,[{from:'Bo',to:'Ana',amount:700}]);
});
test('amounts are read as cents, never rounded silently',()=>{
  for(const [text,cents] of [['12',1200],['12,5',1250],['12.05',1205],[' 0.07 ',7],['1.15',115]])assert.equal(E.cents(text),cents,text);
  for(const text of ['','0','12.345','-4','1e3','1,234.50','abc'])assert.equal(E.cents(text),null,text);
  assert.equal(E.money(123405,'EUR'),'1,234.05 EUR');
});
test('each balance shows what was paid and what the share was',()=>{
  const [a]=E.accounts([cost('Me',5000,['Jesus','Me']),cost('Jesus',15000,['Jesus','Mara','Me']),cost('Me',1000,['Mara','Me'])]);
  assert.deepEqual([...a.people].map(([n,p])=>[n,p.paid,p.share]),[['Me',6000,8000],['Jesus',15000,7500],['Mara',0,5500]]);
  assert.deepEqual(a.transfers,[{from:'Mara',to:'Jesus',amount:5500},{from:'Me',to:'Jesus',amount:2000}]);
  const [b]=E.accounts([cost('Ana',9000,['Ana','Bo']),paid('Bo','Ana',4500)]);
  assert.deepEqual([...b.people].map(([n,p])=>[n,p.paid,p.share,p.sent,p.got]),[['Ana',9000,4500,0,4500],['Bo',0,4500,4500,0]]);
});
