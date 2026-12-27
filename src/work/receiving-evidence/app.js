import { candidates, assess, inventoryRecord, preparePosting } from './engine.js';
const el = id => document.getElementById(id);
let generation = 0;
let current = null;
const byReceipt = new Map();
function activeReceipt() {
  const day = el('date').value;
  const receipts = candidates(el('order').value,day,el('evidence-type').value,el('scenario').value)
    .filter(r => r.kind==='receipt' && r.date===day && !r.requiresSeparateReview && !r.revision);
  const unique = new Map(receipts.map(r => [r.id, r]));
  if (unique.size !== 1) return null;
  const [r] = unique.values();
  const identity = {order:r.order, receipt:r.receipt ?? r.asset.split('/').pop().split('.')[0],
    line:r.line ?? null, item:r.item ?? null, lot:r.lot ?? null, unit:r.unit ?? 'cartons', recordId:r.id, digest:r.sha256};
  return {identity,key:JSON.stringify(identity)};
}
function showPosting() {
  const active = activeReceipt();
  el('posted').value = byReceipt.get(active?.key) ?? '';
  el('posted').disabled = el('zero').disabled = !active;
}
function rememberPosting() {
  const active = activeReceipt();
  if (active) byReceipt.set(active.key, el('posted').value);
  invalidate('Prior posting changed. Check the order again.');
}

async function evidenceReadIssue(record) {
  try {
    const r = await fetch(record.asset);
    if (!r.ok) return 'fetch_failed';
    const digest = await crypto.subtle.digest('SHA-256', await r.arrayBuffer());
    const actual = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    return actual === record.sha256 ? null : 'digest_mismatch';
  } catch { return 'fetch_failed'; }
}

function invalidate(message) {
  generation++;
  current = null;
  el('result').textContent = message;
  el('evidence').replaceChildren();
  el('download').hidden = true;
  el('derived').textContent = '';
}

async function update() {
  invalidate('Checking the available records…');
  showPosting();
  const active = activeReceipt();
  const step = generation;
  const order = el('order').value;
  const day = el('date').value;
  const scenario = el('scenario').value;
  const subset = candidates(order, day, el('evidence-type').value, scenario);
  const omitFinal = el('missing').checked;
  const issues = await Promise.all(subset.map(record =>
    el('omit-first').checked && ['initial','may-first'].includes(record.id) ? 'omitted_by_fixture' : omitFinal && ['final','may-final'].includes(record.id) ? 'omitted_by_fixture' : evidenceReadIssue(record)));
  if (step !== generation) return;
  const failedReads = subset.flatMap((source, i) => issues[i] ? [{id: source.id, reason: issues[i]}] : []);
  const evidence = assess(order, day, subset, failedReads);
  const answer = preparePosting(evidence,active ? el("posted").value : '0');
  const posted = answer.priorPosting;
  if (!active) posted.posted = null;
  const record = inventoryRecord(answer);
  const post = record?.postableOnDate ?? 0;
  const action = post > 0
    ? 'Check prior postings first. Newly supported · ' + post + (answer.received > post ? ' additional cartons. ' : ' cartons from the verified receipt. ')
    : 'No additional cartons supported for posting on this date. ';
  el('result').textContent = subset.length === 0 ? 'No matching records for this order and date.'
    : answer.decision==="review_prior_posting" ? "Check the prior posting before adding stock. Do not post or close until the amount is confirmed."
    : answer.decision==="review_invalid_receipt" ? "Hold for review. A receipt quantity or item detail is invalid."
    : answer.conflictingTotals ? 'The order totals disagree. Ask purchasing to verify the approved order. Hold posting and closure.'
    : record?.unverifiedRevisionSources?.length
      ? 'A known competing receipt revision could not be verified. '
        + (answer.received === null ? 'No verified signed count. ' : answer.received + ' earlier verified cartons. ')
        + (answer.open === null ? '' : answer.open + ' open by quantity. ')
        + 'Review both source records. Do not post or close.'
    : answer.conflictingReceipts.length ? (answer.received === null
      ? 'Review conflicting receipt versions. No signed count can be selected. Do not post or close.'
      : 'Review conflicting receipt versions before posting or closing. ' + answer.received + ' earlier verified cartons. ' + answer.open + ' open.')
    : record?.unverifiedExtraReceiptSources?.length
      ? 'The extra receipt could not be verified. ' + (answer.regularReceived === null ? 'No verified regular count. ' : answer.regularReceived + ' verified regular cartons. ')
        + (answer.open === null ? '' : answer.open + ' open by quantity. ') + 'Review the source. Do not post or close.'
    : answer.heldSurplus
      ? answer.regularReceived + ' verified regular cartons. ' + answer.heldSurplus + ' extra cartons held for separate review. '
        + (answer.open === null ? '' : answer.open + ' open by regular count. ') + 'Do not post the extra cartons or close.'
    : answer.received === null ? 'No verified receipt is available in these results. Do not post or close the order.'
    : answer.open === null ? answer.received + ' confirmed received. Expected quantity unavailable. Review the balance.'
    : answer.surplus ? 'Review ' + answer.surplus + ' surplus cartons. ' + answer.received + ' received in total. Do not post the surplus or close this order.'
    : action
      + answer.received + ' received in total. ' + answer.open + ' open.' + (answer.open === 0 ? ' Match the inventory ledger to the receipts before closing.' : '');
  if (answer.damaged) el('result').textContent += ' ' + answer.damaged + ' damaged cartons tracked separately.';
  if (answer.duplicateReceipts.length) el('result').textContent += ' Identical reimport counted once.';
  subset.forEach((record, i) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = record.locator;
    a.textContent = record.label;
    const source = answer.sources.find(item => item.id === record.id && item.locator === record.locator);
    const unverified = source?.evidenceRead === 'unverified' || source?.receiptDisposition === 'unverified_extra_receipt';
    const quantity = unverified ? 'quantity unverified' : record.quantity + ' cartons';
    const readStatus = unverified ? ' (' + issues[i].replaceAll('_', ' ') + '; excluded from verified count)'
      : issues[i] ? ' (missing or unreadable; excluded)'
      : source?.receiptDisposition === 'held_surplus' ? ' (verified source, held for separate review)'
      : source?.evidenceRead === 'verified' ? ' (verified source)' : '';
    li.append(a, ' · ' + record.date + ' · ' + record.kind + ' · ' + quantity + readStatus
      + (record.revision ? ' (unapproved revision of ' + record.receiptDate + ')' : ''));
    el('evidence').append(li);
  });
  if (subset.length) {
    if(active && !posted.hold) el('result').textContent =
      evidence.verifiedOnDate+' signed · '+posted.posted+' posted · '+posted.remaining+' to add · '+answer.open+' still due. '+
      (answer.open > 0 ? 'Leave the order open.' : posted.remaining > 0
        ? 'Post only the remaining cartons for this receipt. Verify the ledger before closing.'
        : 'Post nothing further. Verify the ledger before closing.')+
      (answer.damaged ? ' '+answer.damaged+' damaged cartons tracked separately.' : '')+
      (answer.duplicateReceipts.length ? ' Identical reimport counted once.' : '');
    if (active && posted.hold && answer.decision==='review_prior_posting')
      el('result').textContent=answer.verifiedOnDate+' signed · '+answer.open+' still due. '+el('result').textContent;
    current = {...answer, basePath:'work/receiving-evidence/', sources: answer.sources.map(r => ({...r,
      evidence: subset.find(item=>item.id===r.id)?.label,
      locator:r.locator, route:new URL(r.locator,'https://tyler-windes.com/work/receiving-evidence/').pathname +
        (r.locator.includes('#')?'#'+r.locator.split('#').pop():'')}))};
    const derived = inventoryRecord(current);
    current = {...current, downstreamRecord: derived,
      receivingNote:{receiptIdentity:active?.identity ?? null,previouslyPosted:posted.posted,unit:'cartons',owner:answer.conflictingTotals?'Purchasing':'Receiving lead',
      signedThrough:answer.regularReceived??answer.received, newlyEligible:derived?.postableOnDate??0,
      stillOpen:answer.open, decision:el('result').textContent,check:'Check for prior postings by order and signed receipt ID before entering inventory.'}};
    if (derived) {
      const action = ({
        post_remaining_then_verify_ledger: 'post the balance and verify the ledger',
        post_remaining_keep_open: 'post the verified balance and keep the order open',
        verify_ledger_before_closure: 'verify the ledger before closing',
        review_open_shortage: 'keep the shortage open'
      })[derived.action] ?? derived.action.replaceAll('_', ' ');
      el('derived').textContent = 'Receiving lead · Check prior postings. Suggested action · ' + action + ' for ' + derived.order
        + '. Verified on this date: ' + derived.receivedOnDate + ' cartons. Still due from supplier: ' + (derived.remaining ?? 'unknown') + '.'
        + ' Eligible to post from this date: ' + derived.postableOnDate + '.';
    }
    el('download').hidden = false;
  }
}

if (window.crypto?.subtle) {
  el('interface').hidden = false;
  el('fallback').hidden = true;
  el('compare').addEventListener('click', update);
  el('posted').addEventListener('input',rememberPosting);
  el('zero').addEventListener('click',()=>{ el('posted').value='0'; rememberPosting(); update(); });
  window.addEventListener('pageshow', e => {if (e.persisted) update();});
  for(const id of ['example-order','order','date','evidence-type','scenario'])el(id).addEventListener('input',showPosting);
  el('posted').addEventListener('keydown',e=>{if(e.key==='Enter')update()});
  el('example-order').addEventListener('change', () => {
    const order = el('example-order').value;
    el('order').value = order;
    el('date').value = order === 'PO-0512' ? '2026-05-13' : '2026-04-17';
    el('scenario').value = 'standard';
    el('missing').checked = false;el('omit-first').checked=false;
    update();
  });
  el('order').addEventListener('input', () => {
    const typed = el('order').value.trim().toUpperCase();
    el('example-order').value = Array.from(el('example-order').options).some(option => option.value === typed) ? typed : '';
    invalidate('Order changed. Compare the evidence for the current order.');
  });
  el('order').addEventListener('keydown', e => { if (e.key === 'Enter') update(); });
  for (const id of ['date','evidence-type','missing','omit-first','scenario']) {
    el(id).addEventListener('input', () => invalidate('Inputs changed. Checking requires the current values.'));
  }
  for (const id of ['date','evidence-type','missing','omit-first','scenario']) el(id).addEventListener('change',update);
  el('download').addEventListener('click', () => {
    if (!current) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(current,null,2)+'\n'], {type:'application/json'}));
    const a = document.createElement('a');
    a.href = url; a.download = 'receiving-evidence.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  const preset = new URLSearchParams(location.search);
  const presetDays = { 'PO-0427': ['2026-04-17','2026-04-18','2026-04-21'],
    'PO-0512': ['2026-05-13','2026-05-14','2026-05-17','2026-05-18'] };
  const presetOrder = preset.get('order');
  const presetDate = preset.get('date');
  if (Object.hasOwn(presetDays, presetOrder) && presetDays[presetOrder].includes(presetDate)) {
    el('example-order').value = presetOrder;
    el('order').value = presetOrder;
    el('date').value = presetDate;
  }
  update();
}

// Additional review of receipt quantities. Local decisions only.
if(typeof document!=='undefined' && document.getElementById?.('check-posted-fields')){
function qty(x,max){let s=String(x).trim();return /^(0|[1-9]\d*)$/.test(s)&&Number(s)<=max?Number(s):null}
function receiving(date,x,y,entry){
 const late=date==='21',a=qty(x,108),b=late?qty(y,12):0;
 if(!['17','18','21'].includes(date)||a===null||b===null)return {stop:true,text:'Hold for review. Enter a whole posted count from zero through the signed amount for each receipt. Check any overposting against the ledger before continuing.'};
 let due=late?0:12,signed=120-due;
 if(entry!=='clean')return {stop:true,text:'Hold all proposed adjustments. '+({duplicate:'Receiving must match both entries to their original receipt IDs and identify any reversal.',incomplete:'The inventory lead needs a complete ledger extract as of this date.',dispute:'Receiving must resolve which signed revision controls before counting either copy.'}[entry]||'Confirm the record history.')+' A supplier promise adds no stock.'};
 let gap=signed-a-b;
 return {signed,due,gap,stop:false,text:signed+' signed  ·  '+(a+b)+' posted  ·  '+due+' still due from supplier\n'+(date==='18'?'The supplier promised 12 cartons. That adds zero to inventory.\n':'')+(gap?'Reconcile '+gap+' cartons. GR-0417 has '+(108-a)+' unmatched.'+(late?' GR-0421 has '+(12-b)+' unmatched.':'')+' Check the ledger for pending entries, reversals and unit differences before any adjustment.':'The signed and posted totals agree for the selected date. No new posting is indicated.')+'\n'+(due?'Purchasing should follow up on the missing 12 cartons.':gap?'The supplier delivered all 120. Inventory control still has an open reconciliation.':'The example balances. Verify the complete history before closing the case.')};
}

const elem=k=>document.getElementById('case-'+k),area=document.getElementById('check-posted-fields');function showCheck(){const date=elem('day').value;elem('posted2').disabled=date!=='21';elem('result').textContent=receiving(date,elem('posted1').value,elem('posted2').value,elem('issue').value).text;}
area.addEventListener('input',showCheck);area.addEventListener('change',showCheck);showCheck();area.hidden=false;
}
