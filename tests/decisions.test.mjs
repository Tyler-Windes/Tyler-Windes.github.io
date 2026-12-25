import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {solve,explain,demand} from '../src/work/storefront-rules/buyer.js';
import {stockDecision,verifiedOriginal} from '../src/work/decision-exercises.js';
import {records,assess,candidates,inventoryRecord} from '../src/work/receiving-evidence/engine.js';
import '../src/work/document-search/engine.js';
const read=path=>fs.readFileSync(new URL('../src/work/'+path,import.meta.url));
const pages=JSON.parse(read('document-search/catalog.js').toString().split(' = ')[1].trim().replace(/;$/,'')).pages;
const index=globalThis.SearchIndex.create(pages);
test('The literal April question, quoted quantities, dates and PO filters independently select the correct source',()=>{
 const ask='How many cartons of amber bottles actually arrived on April 17?';
 const results=index.search(ask);
 assert.equal(results[0]?.id,'GR-0417-p2');
 const preset=index.search('PO-0427 short shipment of amber bottles',{asOf:'2026-04-17'});
 assert.equal(preset[0]?.id,'GR-0417-p2');
 for(const hit of preset){
  const row=pages.find(p=>p.id===hit.id);
  assert.equal(row.order,'PO-0427');
  assert(row.date<='2026-04-17');
 }
 assert.deepEqual(index.search('PO-0427 108',{asOf:'2026-04-17'}).map(h=>h.id),['GR-0417-p2']);
 assert.equal(index.search(ask,{asOf:'2026-04-16'}).length,0);
 for(const q of ['PO-0427 9999','9999','108 PO-0421','PO-0427 9999 April 17','PO-0427 April 17 April 21'])assert.deepEqual(index.search(q),[]);
});
test('Receipt hashes, cumulative and newly eligible quantities, duplicate, absent page and competing records',()=>{
 for(const r of records)assert.equal(crypto.createHash('sha256').update(read('receiving-evidence/'+r.asset)).digest('hex'),r.sha256);
 function run(day,scenario='standard',missing=[]){
 const po=day.startsWith('2026-04')?'PO-0427':'PO-0512';
 return assess(po,day,candidates(po,day,'all',scenario),missing);
 }
 for(const [date,expected] of [['17',[108,108,12]],['18',[108,0,12]],['21',[120,12,0]]]){
  for(const type of ['standard','duplicate']){
   const r=run('2026-04-'+date,type);
   assert.deepEqual([r.received,r.postableOnDate,r.open],expected);
   assert(r.sources.every(x=>x.date<=r.asOf));
  }
 }
 assert.equal(run('2026-04-17','standard',['initial']).received,null);
 const r=run('2026-04-21','standard',['initial']);assert.deepEqual([r.received,r.open],[12,108]);
 for(const fail of [[],['may-revision']]){
   const x=run('2026-05-18','conflict',fail);
   assert.equal(x.decision,'review_conflicting_receipt');assert.equal(x.postableOnDate,0);
 }
 assert.equal(run('2026-05-18','surplus').heldSurplus,5);
 assert.equal(run('2026-05-13').damaged,2);
 const list=candidates('PO-0427','2026-04-17');list.push({...list[0],id:'wrong',quantity:121});
 for(const data of [list,[...list].reverse()]){
  const review=assess('PO-0427','2026-04-17',data);
  assert.equal(review.decision,'review_conflicting_order_totals');assert.equal(review.expected,null);assert.equal(inventoryRecord(review).postableOnDate,0);
 }
});
test('Stock stays separate from eligibility, replays and picked-order holds',()=>{
 for(const n of [-3,8.2,NaN,null,9,Infinity])assert.match(stockDecision('blocked',n,2,false),/Review/);
 assert.match(stockDecision('eligible',6,2,false),/2 can ship from 2/);
 assert.match(stockDecision('blocked',6,2,false),/2 available/);
 const entries=new Map(), seen=new Map();
 function reserve(order,line,rev,quantity,picked=false){
  const k=order+'/'+line,r=k+'/'+rev;
  if(seen.has(r))return seen.get(r)===quantity?'repeat':'review';
  if(picked||rev!==(entries.get(k)?.rev??0)+1)return 'review';
  if([...entries].reduce((s,[key,v])=>key===k?s:s+v.quantity,quantity)>8)return 'review';
  seen.set(r,quantity);entries.set(k,{quantity,rev});
  return 8-[...entries.values()].reduce((s,v)=>s+v.quantity,0);
 }
 assert.equal(reserve(41,1,1,6),2);assert.equal(reserve(41,1,2,4,true),'review');
 assert.equal(reserve(41,1,2,4),4);assert.equal(reserve(41,1,2,4),'repeat');assert.equal(reserve(41,1,2,0),'review');
 assert.equal(reserve(42,1,1,2),2);
});
test('Supplier choice and complete-order assignments are stable for every budget from $0 through $100',()=>{
 for(const [cap,late,urgent,cost,orders,rest] of [[60,false,false,59,'12345','01'],[60,true,false,49,'145','02'],[76,true,false,76,'12345','01'],[76,true,true,76,'13456','00']]){
  const x=solve(cap,late,urgent);
  assert.deepEqual([x.spend,x.fill.join(''),''+x.a+x.b],[cost,orders,rest]);
 }
 for(let n=0;n<=100;n++) for(const late of [true,false]) for(const u of [true,false]){
  const x=solve(n,late,u);
  assert.deepEqual(x,solve(n,late,u,[...demand].reverse()));
  assert(x.spend<=n&&x.a>=0&&x.b>=0);
  const want=n>= (late?76:59)?5:n>= (late?49:32)?3:n>=27?2:1;
  assert.equal(x.fill.length,want);
  assert.equal(x.fill.length+x.wait.length,6);
 }
 assert.equal(solve('75.99',true).fill.length,3);
 assert.match(explain(60,true,false).notes.join(' '),/\$16 more budget.*\$27 more/);
 for(const n of ['','NaN','1.125','-1',Infinity,'2e2','1,000'])assert.throws(()=>solve(n,true));
 assert.throws(()=>solve(60,true,false,[...demand.slice(0,5),demand[0]]));
});
