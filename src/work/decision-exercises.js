export function stockDecision(destination, committed, requested, delayed) {
  if (!Number.isSafeInteger(committed) || committed<0 || committed>8 ||
      !Number.isSafeInteger(requested) || requested<1 ||
      !['eligible','blocked','unknown'].includes(destination)) return 'Review the destination and quantities before promising stock.';
  const available = 8 - committed;
  if (destination === 'blocked') return 'Shipping restriction: this variety cannot be added for this ZIP. ' + available + ' available for eligible destinations.';
  if (destination === 'unknown') return 'Eligibility unresolved. Check plant identity and shipping ZIP. ' + available + ' available by inventory.';
  if (requested <= available) return requested + ' can ship from ' + available + ' available.';
  return 'Only ' + available + ' available. ' + (delayed ? 'Confirm partner fulfillment or offer a substitute before promising more.' : 'Confirm replenishment before promising more.');
}

export function recordsDecision(promise, signedScan) {
  if (!Number.isSafeInteger(promise) || promise<0) return 'Enter a whole number of cartons.';
  const mismatch = promise>60 ? ' Estimate exceeds the order. Ask purchasing to confirm the quantity.' : '';
  return '60 ordered. ' + promise + ' expected in this example. ' + (signedScan
    ? '48 signed usable, 12 unconfirmed.'
    : 'Verified count unresolved. Retrieve the signed scan before posting.') + mismatch + ' Lot or serial unknown.';
}

export function mediaReview() {
  let current = 'sample-a';
  let history = [];
  let revision = 0;
  let confirmed;
  return {
    reorder() { revision++; confirmed = undefined; },
    clearConfirmation() { confirmed = undefined; },
    confirm(selection) {
      if (!Object.hasOwn(originals, selection)) return false;
      confirmed = { revision, selection };
      return true;
    },
    apply(selection) {
      if (!Object.hasOwn(originals, selection)) return false;
      if (revision > 0 && (confirmed?.revision !== revision || confirmed.selection !== selection)) return false;
      confirmed = undefined;
      if (selection !== current) {
        history.push(current);
        current = selection;
      }
      return true;
    },
    canUndo() { return history.length > 0; },
    undo() { if (history.length) { current = history.pop(); revision++; confirmed = undefined; } },
    selected() { return current; },
  };
}

const originals = Object.freeze({
  'sample-a': { filename:'sharp-crop.png', digest:'7b4eb9d188034d90c5672a1b551f5a85880c838a576aa1bcc27b260c064fc121' },
  'sample-b': { filename:'whole-label.png', digest:'5950a31c811cd8574ebea9c4feea45b60d0ef98a5f05def1709a410737409928' },
});
const label = value => value === 'sample-b' ? 'Image B' : 'Image A';

export async function verifiedOriginal(selection, fetchOriginal, digestBytes) {
  const original = originals[selection];
  if (!original) throw new Error('No matching original.');
  const response = await fetchOriginal(new URL('../assets/project-evidence/' + original.filename, import.meta.url));
  if (!response.ok) throw new Error('Could not retrieve the original.');
  const bytes = await response.arrayBuffer();
  const digest = Array.from(new Uint8Array(await digestBytes(bytes)), b => b.toString(16).padStart(2, '0')).join('');
  if (digest !== original.digest) throw new Error('Original digest does not match. No download.');
  return {filename:original.filename,bytes};
}

function install(form) {
  const status = form.querySelector('[role="status"]');
  const type = form.dataset.exercise;
  const values = form.elements;
  form.hidden = false;
  if (type === 'stock' || type === 'records') {
    const check = type === 'stock'
      ? () => stockDecision(values.destination.value, values.committed.valueAsNumber, values.requested.valueAsNumber, values.delayed.checked)
      : () => recordsDecision(values.promise.valueAsNumber, values.scan.checked);
    const invalidate = () => { status.textContent = 'Inputs changed. Run the check for this example.'; };
    form.addEventListener('input', invalidate);
    form.addEventListener('change', invalidate);
    form.addEventListener('submit', e => {e.preventDefault(); status.textContent = check();});
    return;
  }
  const review = mediaReview();
  const comparison = form.closest('#review-exercise').querySelector('[data-comparison]');
  const pending = form.querySelector('[data-pending]');
  const indexed = form.querySelector('[data-indexed]');
  const exportButton = form.querySelector('[data-action="export"]');
  const position = id => Array.from(comparison.children).findIndex(card => card.dataset.file === id) + 1;
  const updateIndex = () => {
    form.querySelector('[data-action="undo"]').disabled = !review.canUndo();
    const selected = values.selection.value;
    const saved = review.selected();
    pending.textContent = 'Selected: ' + label(selected) + ' · position ' + position(selected);
    form.querySelector('[data-current-file]').textContent = originals[selected].filename;
    indexed.textContent = 'Indexed item: ' + label(saved);
    form.querySelector('[data-saved-file]').textContent = originals[saved].filename;
    exportButton.textContent = 'Verify and download indexed original (' + label(saved) + ')';
    for (const card of comparison.children) {
      card.classList.toggle('working-file', card.dataset.file === selected);
    }
  };
  let indexVersion = 0;
  let needsConfirmation = false;
  values.selection.addEventListener('change', () => {
    indexVersion++;
    review.clearConfirmation();
    updateIndex();
    status.textContent = needsConfirmation
      ? 'Selection changed. Confirm the current file before applying.'
      : 'Selection changed. Apply now or change the sort to test the safeguard.';
  });
  updateIndex();
  form.addEventListener('submit', e => {
    e.preventDefault();
    const before = review.selected();
    if (!review.apply(values.selection.value)) {
      status.textContent = 'Confirm the selected item in the current view before applying. Index still holds '
        + label(before) + '.';
      return;
    }
    if (review.selected() !== before) indexVersion++;
    updateIndex();
    status.textContent = 'Example index: ' + label(review.selected()) + '. Both originals are unchanged.'
      + (review.canUndo() ? ' Verify the indexed download or undo the change.' : '');
  });
  form.querySelector('[data-action="reorder"]').addEventListener('click', () => {
    review.reorder();
    indexVersion++;
    needsConfirmation = true;
    const value = values.selection.value;
    values.selection.append(values.selection.options[0]);
    values.selection.value = value;
    const previous = position(value);
    comparison.append(comparison.firstElementChild);
    updateIndex();
    status.textContent = label(value) + ' moved from position ' + previous + ' to ' + position(value)
      + '. Confirm the selection before applying. The index still holds ' + label(review.selected()) + '.';
  });
  form.querySelector('[data-action="refresh"]').addEventListener('click', () => {
    if (review.confirm(values.selection.value)) {
      status.textContent = 'Confirmed ' + label(values.selection.value) + ' in the current view.';
    }
  });
  form.querySelector('[data-action="undo"]').addEventListener('click', () => {
    const before = review.selected();
    if(!review.canUndo()) return;
    review.undo();
    if (review.selected() !== before) indexVersion++;
    values.selection.value = review.selected();
    needsConfirmation = true;
    updateIndex();
    status.textContent = 'Example index restored to ' + label(review.selected()) + '. Both originals are unchanged.';
  });
  exportButton.disabled = !globalThis.crypto?.subtle;
  exportButton.addEventListener('click', async () => {
    const selected = review.selected();
    const version = indexVersion;
    exportButton.disabled = true;
    try {
      const result = await verifiedOriginal(selected, fetch, bytes => crypto.subtle.digest('SHA-256', bytes));
      if (version !== indexVersion) {
        status.textContent = 'The selection or view changed. Run the download again for ' + label(review.selected()) + '.';
        return;
      }
      const href = URL.createObjectURL(new Blob([result.bytes], {type:'image/png'}));
      const link = document.createElement('a');
      link.href = href;
      link.download = result.filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
      status.textContent = 'Verified SHA-256 for ' + label(selected) + ' and downloaded an exact copy.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      exportButton.disabled = false;
    }
  });
}
if (typeof document !== 'undefined') document.querySelectorAll('[data-exercise]').forEach(install);

import './storefront-rules/buyer.js';

// A proposed order-change test. Availability excludes picked units awaiting a verified return.
export function move(state, event){
  const next={...state}, qty=event.qty;
  if(event.type==="return"){
    if(!Number.isSafeInteger(qty)||qty<1||qty>state.hold)return {...state,action:"Check the return quantity."};
    next.hold-=qty;next.action="Return verified. The units can go back on sale.";
  }else if(event.type==="next"){
    if(!Number.isSafeInteger(qty)||qty<1||qty>state.onHand-state.reserved-state.hold)return {...state,action:"Insufficient available units."};
    if(state.sold)return {...state,action:"Check the existing second order."};
    next.sold=true;next.reserved+=qty;next.action="Reserve the next order once.";
  }else if(event.order!==41||event.line!==1||!Number.isSafeInteger(event.revision)||!Number.isSafeInteger(qty)||qty<0||(event.revision>state.revision && qty>state.reserved)){
    return {...state,action:"Check the order and quantity."};
  }else if(event.revision<state.revision)return {...state,action:"Ignore the older revision."};
  else if(event.revision===state.revision)return {...state,action:qty===state.last?"Same change. Release nothing more.":"Hold for review. The quantity conflicts with this revision."};
  else{
    if(state.sold||event.revision!==state.revision+1)return {...state,action:"Check the revision history."};
    const delta=state.reserved-qty;
    if(event.picked)next.hold+=delta;
    next.last=qty;next.revision=event.revision;next.reserved=qty;
    next.action=event.picked?"Wait for the warehouse to return and verify the two picked units.":"Release only the difference.";
  }
  return next;
}
export function stockMovement(name){
  let state={onHand:8,reserved:6,last:6,hold:0,revision:1,sold:false};
  const cut={order:41,line:1,revision:2,qty:4,picked:["picked","return"].includes(name)};
  state=move(state,cut);
  const further={repeat:cut,stale:{...cut,revision:1,qty:6},conflict:{...cut,qty:3},return:{type:"return",qty:2},sale:{type:"next",qty:2}};
  if(further[name])state=move(state,further[name]);
  return {...state,available:state.onHand-state.reserved-state.hold};
}
if(typeof document!=="undefined"&&document.getElementById("revision-select")){
  const selection=document.getElementById("revision-select");
  const render=()=>{const x=stockMovement(selection.value);
    document.getElementById("revision-result").textContent="Before: 2 for sale. After: "+x.available+" available · "+x.reserved+" reserved · "+x.hold+" waiting for return. "+x.action;};
  document.getElementById("stock-movement").hidden=false;
  selection.addEventListener("change",render);render();
}

// Additional review of receipt quantities. Local decisions only.
if(typeof document!=='undefined' && document.getElementById?.('check-stock-fields')){
const demand=[[2,0],[2,0],[1,1],[0,1],[0,1],[2,1]];
function qty(x,max){let s=String(x).trim();return /^(0|[1-9]\d*)$/.test(s)&&Number(s)<=max?Number(s):null}
function purchase(x,y,protect){
 const u=qty(x,3),v=qty(y,4);
 if(u===null||v===null)return {stop:true,text:'Enter the actual receipt. A must be a whole number from 0 to 3 and B from 0 to 4.'};
 let best=null;
 for(let mask=0;mask<64;mask++){
  let a=2+u,b=v,ship=[],wait=[];
  demand.forEach(([ca,cb],i)=>{if(mask&(32>>i)){a-=ca;b-=cb;ship.push(i+1)}else wait.push(i+1)});
  if(a<0||b<0)continue;
  let score=(protect&&ship.includes(6)?1000:0)+ship.length*64+mask;
  if(!best||score>best.score)best={score,ship,wait,a,b}
 }
 let base=protect?purchase(x,y,false):best, displaced=base.ship.filter(i=>!best.ship.includes(i));
 best.text=(2+u)+' A and '+v+' B available  ·  '+best.ship.length+' complete orders\nCan cover '+(best.ship.join(', ')||'none')+'. Contact customers for '+(best.wait.join(', ')||'none')+'. Remaining stock is '+best.a+' A and '+best.b+' B.\n'+(protect?(best.ship.includes(6)?(displaced.length?'Protecting 6 displaces '+displaced.join(', ')+'. Get approval for the change in service priority.':'Order 6 is covered without displacing another order.'):'Order 6 needs 2 A and 1 B. The receipt cannot cover it.'):'Standard priority applies.')+'\n'+(u<3||v<4?'Purchasing should trace '+(3-u)+' missing A and '+(4-v)+' missing B with suppliers. ':'The planned receipt arrived in full. ')+'Confirm reservations with fulfillment before promising a date.';
 return best
}

const elem=k=>document.getElementById('case-'+k),area=document.getElementById('check-stock-fields');function showCheck(){elem('result').textContent=purchase(elem('aQty').value,elem('bQty').value,elem('vip').checked).text;}
area.addEventListener('input',showCheck);area.addEventListener('change',showCheck);showCheck();area.hidden=false;
}
