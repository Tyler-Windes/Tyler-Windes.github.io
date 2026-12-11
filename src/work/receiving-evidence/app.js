import { candidates, assess, inventoryRecord } from './engine.js';
const el = id => document.getElementById(id);
let generation = 0;
let current = null;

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
  const step = generation;
  const order = el('order').value;
  const day = el('date').value;
  const scenario = el('scenario').value;
  const subset = candidates(order, day, el('evidence-type').value, scenario);
  const omitFinal = el('missing').checked;
  const issues = await Promise.all(subset.map(record =>
    omitFinal && ['final','may-final'].includes(record.id) ? 'omitted_by_fixture' : evidenceReadIssue(record)));
  if (step !== generation) return;
  const failedReads = subset.flatMap((source, i) => issues[i] ? [{id: source.id, reason: issues[i]}] : []);
  const answer = assess(order, day, subset, failedReads);
  const record = inventoryRecord(answer);
  const post = record?.postableOnDate ?? 0;
  const action = post > 0
    ? 'Post ' + post + (answer.received > post ? ' additional cartons. ' : ' cartons from the verified receipt. ')
    : 'No new verified receipt on this date. Do not post more cartons. ';
  el('result').textContent = subset.length === 0 ? 'No matching records for this order and date.'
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
      + answer.received + ' received in total. ' + answer.open + ' open.' + (answer.open === 0 ? ' Close the order.' : '');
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
  if (answer.received !== null || answer.conflictingReceipts.length || record?.extraReceiptSources?.length) {
    current = {...answer, sources: answer.sources.map(r => ({...r, locator: new URL(r.locator, location.href).href}))};
    const derived = inventoryRecord(current);
    current = {...current, downstreamRecord: derived};
    if (derived) {
      const action = derived.action.replaceAll('_', ' ');
      el('derived').textContent = 'Sample inventory entry: ' + action + ' for ' + derived.order
        + '. Verified on this date: ' + derived.receivedOnDate + ' cartons. Open: ' + (derived.remaining ?? 'unknown') + '.'
        + ' Eligible to post from this date: ' + derived.postableOnDate + '.';
    }
    el('download').hidden = false;
  }
}

if (window.crypto?.subtle) {
  el('interface').hidden = false;
  el('fallback').hidden = true;
  el('compare').addEventListener('click', update);
  el('example-order').addEventListener('change', () => {
    const order = el('example-order').value;
    el('order').value = order;
    el('date').value = order === 'PO-0512' ? '2026-05-13' : '2026-04-17';
    el('scenario').value = 'standard';
    el('missing').checked = false;
    update();
  });
  el('order').addEventListener('input', () => {
    const typed = el('order').value.trim().toUpperCase();
    el('example-order').value = Array.from(el('example-order').options).some(option => option.value === typed) ? typed : '';
    invalidate('Order changed. Compare the evidence for the current order.');
  });
  el('order').addEventListener('keydown', e => { if (e.key === 'Enter') update(); });
  for (const id of ['date','evidence-type','missing','scenario']) {
    el(id).addEventListener('input', () => invalidate('Inputs changed. Checking requires the current values.'));
  }
  for (const id of ['date','evidence-type','missing','scenario']) el(id).addEventListener('change',update);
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
