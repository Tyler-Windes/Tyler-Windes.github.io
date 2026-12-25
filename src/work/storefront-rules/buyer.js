// Small enough to evaluate every combination. Money is compared in whole cents.
export const demand = [[2,0],[2,0],[1,1],[0,1],[0,1],[2,1]].map(([a,b],i) =>
  ({id:i+1,a,b,placed:'2026-05-'+String(10+i).padStart(2,'0'),due:3}));
const options = [
  [[0,0,0],[3,18,6],[3,27,2]],
  [[0,0,0],[4,32,2],[4,49,3]]
];
const older = (x,y) => x.due-y.due || x.placed.localeCompare(y.placed) || x.id-y.id;
export function solve(limit,late,priority=false,orders=demand) {
  const raw = String(limit).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw) || !Number.isSafeInteger(Math.round(Number(raw)*100)))
    throw Error('Enter a nonnegative dollar amount with up to two decimal places.');
  const max = Math.round(Number(raw)*100);
  if(orders.length!==6 || new Set(orders.map(o=>o.id)).size!==6 || !orders.every(o=>Number.isInteger(o.id)&&o.id>=1&&o.id<=6&&[o.a,o.b].every(n=>Number.isSafeInteger(n)&&n>=0)&&o.due===3&&/^\d{4}-\d{2}-\d{2}$/.test(o.placed))) throw Error('Check order IDs, quantities and promised dates.');
  const sorted=[...orders].sort(older);
  let best;
  for (const [na,ca,da] of options[0]) for (const [nb,cb,db0] of options[1]) {
    const db=late&&cb===32?5:db0, spend=ca+cb;
    if(spend*100>max||da>3||db>3) continue;
    for(let mask=0;mask<64;mask++){
      const fill=[],wait=[];
      let a=2+na,b=nb;
      for(const [i,o] of sorted.entries()){
        if(mask & (32>>i)){fill.push(o.id);a-=o.a;b-=o.b;}
        else wait.push(o.id);
      }
      if(a<0||b<0)continue;
      // The explicit service exception makes order 6 first whenever feasible.
      const score=[priority&&fill.includes(6)?1:0,fill.length,-spend,mask];
      const first=best ? score.findIndex((v,i)=>v!==best.score[i]) : -1;
      if(!best || (first>=0&&score[first]>best.score[first])) best={score,fill,wait,a,b,na,nb,spend,ca,cb,da,db};
    }
  }
  return best;
}
const money=n=>'$'+Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
const labels=ids=>ids.join(', ')||'none';
function buy(p){
  return [p.na?'3 A for $27 on day 2':'',p.nb?'4 B for $'+p.cb+' on day '+p.db:''].filter(Boolean).join(' and ') || 'use stock on hand only';
}
const shortage=(o,p)=>[o.a>p.a?(o.a-p.a)+' A':'',o.b>p.b?(o.b-p.b)+' B':''].filter(Boolean).join(' and ');
export function explain(limit,late,priority){
  const p=solve(limit,late,priority), normal=solve(limit,false,priority), base=solve(limit,late,false);
  const steps=[27,32,49,59,76].filter(k=>k>Number(limit)).map(k=>[k,solve(k,late,priority)]);
  const next=steps.find(([,r])=>r.fill.length>p.fill.length);
  const notes=[
    'Call now · '+labels(p.wait)+'. Covered after receipt · '+labels(p.fill)+'.',
    'Plan for '+p.fill.length+' of 6 orders by day 3. Spend '+money(p.spend)+' of '+money(limit)+'.',
    'Proposed purchase · '+buy(p)+'.',
    'Remaining stock after allocation · '+p.a+' A, '+p.b+' B.',
    late?'With B on time, this budget would cover '+normal.fill.length+' for '+money(normal.spend)+'. The $32 lot now arrives on day 5.':'The $32 B lot can arrive on day 2. The $18 A lot arrives too late.'
  ];
  if(next){
    const [cost,r]=next;
    const extra=r.fill.filter(id=>!p.fill.includes(id)),lost=p.fill.filter(id=>!r.fill.includes(id));
    notes.push('Request '+money(cost-Number(limit))+' more budget to reach '+money(cost)+'. That would cost '+money(r.spend-p.spend)+' more than this plan and cover '+r.fill.length+' orders. Added · '+labels(extra)+'.'+(lost.length?' Displaced · '+labels(lost)+'.':'')+' Still waiting · '+labels(r.wait)+'.');
  } else notes.push('Even with the faster supplier, only 5 A are available by day 3 for demand of 7. Find another source or agree on a later date.');
  if(late&&p.spend===76)notes.push('That is $17 above the regular $59 plan and $27 above buying only the backup lot.');
  if(priority)notes.push(p.fill.includes(6)?'Order 6 takes priority. Compared with the standard order, displaced · '+labels(base.fill.filter(i=>!p.fill.includes(i)))+'.':'Order 6 needs both varieties. This budget cannot cover it by day 3.');
  notes.push('Confirm delivery with purchasing before making a promise. Customer service should contact each waiting customer. Recalculate if a receipt or reservation changes.');
  const rows=demand.map(o=>[o.id,o.a,o.b,p.fill.includes(o.id)?'Cover after stock check':'Short '+shortage(o,p)]);
  return {notes,rows,p};
}
function install(form) {
  const e=form.elements,output=document.getElementById('decision-output'), body=document.getElementById('allocations'),save=document.getElementById('buyer-note');
  let note='';
  function refresh(){
    note='';save.disabled=true;output.replaceChildren();body.replaceChildren();
    try{
      const {notes,rows}=explain(e.limit.value,e.late.checked,e.priority.checked);
      for(const line of notes){const p=document.createElement('p');p.textContent=line;output.append(p);}
      for(const row of rows){
        const tr=document.createElement('tr');
        row.forEach((x,i)=>{const td=document.createElement(i?'td':'th');if(!i)td.scope='row';td.textContent=x;tr.append(td);});
        body.append(tr);
      }
      note=['Purchasing review · Day 3 · Example orders','Free stock at start · 2 A and 0 B. '+(e.late.checked?'Regular B delayed.':'Regular B on time.')+(e.priority.checked?' Prioritize 6.':' Oldest first within ties.'),'',...notes,'','Order / A / B / action',...rows.map(r=>r.join(' / ')),'','Shortages show what each order needs against the same remainder. Review again before allocating any shared units.'].join('\r\n');
      save.disabled=false;
    }catch(err){output.textContent=err.message;}
  }
  form.hidden=false;form.addEventListener('input',refresh);
  form.addEventListener('reset',()=>setTimeout(refresh,0));
  form.addEventListener('submit',ev=>{ev.preventDefault();refresh()});
  save.addEventListener('click',()=>{refresh();if(!note)return;
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([note],{type:'text/plain;charset=utf-8'}));a.download='Purchasing-review.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);});
  refresh();
}
if(typeof document!=='undefined'){const form=document.querySelector('#buyer');if(form)install(form);}
