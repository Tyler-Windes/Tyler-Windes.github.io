export const records = [
  {
    "id": "ledger",
    "order": "PO-0427",
    "date": "2026-04-10",
    "kind": "expected",
    "quantity": 120,
    "label": "Ledger cell B2",
    "asset": "expected-ledger.csv",
    "locator": "sources.html#ledger-b2",
    "sha256": "41e48c48fb4475990457036bb74675237c9dc1b34b9cc1bce8d018f9a3f5c503"
  },
  {
    "id": "initial",
    "order": "PO-0427",
    "date": "2026-04-17",
    "kind": "receipt",
    "quantity": 108,
    "label": "Signed dock count, PDF page 2",
    "asset": "../document-search/records/GR-0417.pdf",
    "locator": "../document-search/records/GR-0417.pdf#page=2",
    "sha256": "b056dda1b8e11ec0ddf8bbba06c61a512be560edfebac27bc98f5bb24aeee4fa"
  },
  {
    "id": "promise",
    "order": "PO-0427",
    "date": "2026-04-18",
    "kind": "promise",
    "quantity": 12,
    "label": "Supplier email, body paragraph 1",
    "asset": "supplier-promise.eml",
    "locator": "sources.html#promise",
    "sha256": "6f6b6ac1551a99c6014fbf238c3a26f4cff58b1a7b31923bb2583d0b3ab48f10"
  },
  {
    "id": "final",
    "order": "PO-0427",
    "date": "2026-04-21",
    "kind": "receipt",
    "quantity": 12,
    "label": "Signed replacement receipt, PDF page 1",
    "asset": "../document-search/records/GR-0421.pdf",
    "locator": "../document-search/records/GR-0421.pdf#page=1",
    "sha256": "33fc3605de671852410cf4bb8466d275f372d4447280925517d5c1f2b17c84b3"
  },
  {
    "id": "may-order",
    "order": "PO-0512",
    "date": "2026-05-12",
    "kind": "expected",
    "quantity": 60,
    "label": "Order approval, page 1",
    "asset": "records/PO-0512.pdf",
    "locator": "records/PO-0512.pdf#page=1",
    "sha256": "5339f787c5ef2f35f29916af413dbdbc2f885eaa13b37e84e5475fcfad6e82b6"
  },
  {
    "id": "may-first",
    "order": "PO-0512",
    "date": "2026-05-13",
    "kind": "receipt",
    "quantity": 48,
    "label": "Signed initial count and damage, page 1",
    "asset": "records/GR-0513.pdf",
    "locator": "records/GR-0513.pdf#page=1",
    "sha256": "a9dd2718e7792429f42e658e31f0c899cd66bcfaade207041f1c4b8572289708",
    "receipt": "GR-0513",
    "damaged": 2
  },
  {
    "id": "may-promise",
    "order": "PO-0512",
    "date": "2026-05-14",
    "kind": "promise",
    "quantity": 12,
    "label": "Supplier promise, email body",
    "asset": "records/promise-0512.eml",
    "locator": "records/promise-0512.eml",
    "sha256": "71559086c183177cfcb1dbd630e2828606b14fdf56fd30a5d3f8216949b4ef8f"
  },
  {
    "id": "may-final",
    "order": "PO-0512",
    "date": "2026-05-17",
    "kind": "receipt",
    "quantity": 12,
    "label": "Signed remaining count, page 1",
    "asset": "records/GR-0517.pdf",
    "locator": "records/GR-0517.pdf#page=1",
    "sha256": "8a588a32caf212cf68dbf62e55d70681a6841e6fba0421d34b9c26492391de67",
    "receipt": "GR-0517"
  },
  {
    "id": "may-surplus",
    "order": "PO-0512",
    "date": "2026-05-18",
    "kind": "receipt",
    "quantity": 5,
    "label": "Signed additional count, page 1",
    "asset": "records/GR-0518.pdf",
    "locator": "records/GR-0518.pdf#page=1",
    "sha256": "b3d77032100dc93c3415cd27ee4abae1b6f36b4c4bb8cb2f53e76fc0a38a7e3d",
    "receipt": "GR-0518",
    "damaged": 0,
    "scenario": "surplus",
    "requiresSeparateReview": true
  },
  {
    "id": "may-revision",
    "order": "PO-0512",
    "date": "2026-05-18",
    "receiptDate": "2026-05-13",
    "revision": true,
    "kind": "receipt",
    "quantity": 49,
    "label": "Unapproved revision, page 1",
    "asset": "records/GR-0513-R1.pdf",
    "locator": "records/GR-0513-R1.pdf#page=1",
    "sha256": "dd7393545d1ce269b922145b4b704a6fffcfffb89d58269d83d7e10a3e22c9de",
    "receipt": "GR-0513",
    "damaged": 2,
    "scenario": "conflict"
  }
]
export function candidates(order, asOf, filter = 'all', scenario = 'standard') {
  const key = order.trim().toUpperCase();
  const selection = records.filter(record => record.order === key && record.date <= asOf
    && (!record.scenario || record.scenario === scenario)
    && (filter === 'all' || record.kind === filter));
  const first = selection.find(record => record.kind === 'receipt');
  if (scenario === 'duplicate' && first) selection.push({...first});
  return selection;
}

export function assess(order, asOf, records, unavailable = []) {
  const key = order.trim().toUpperCase();
  const inScope = records.filter(record => record.order === key && record.date <= asOf);
  const expectedRow = inScope.find(r=>r.kind==='expected');
  const invalid = inScope.filter(row=>row.kind==='receipt' && (
    !Number.isSafeInteger(row.quantity) || row.quantity<1 ||
    !Number.isSafeInteger(row.damaged??0) || (row.damaged??0)<0 || (row.damaged??0)>row.quantity ||
    ['item','lot','unit'].some(k=>(row[k]??(k==='unit'?'cartons':null))!==(expectedRow?.[k]??(k==='unit'?'cartons':null))) ||
    (row.unit!==undefined && row.unit!=='cartons')
  ));
  const selection = inScope.filter(r=>!invalid.includes(r));
  const failedReads = new Map(unavailable.map(failure => typeof failure === 'string'
    ? [failure, 'unavailable'] : [failure.id, failure.reason]));
  const extraReceipts = selection.filter(record => record.kind === 'receipt' && record.requiresSeparateReview);
  const usable = selection.filter(record => !failedReads.has(record.id) && !record.requiresSeparateReview);
  const expectedRows = selection.filter(r=>r.kind==='expected');
  const totals = new Set(expectedRows.map(r=>r.quantity));
  const conflictingTotals = totals.size>1 || expectedRows.some(r=>!Number.isSafeInteger(r.quantity)||r.quantity<0);
  const expected = conflictingTotals?null:usable.find(record => record.kind === 'expected')?.quantity ?? null;
  const groups = new Map();
  const duplicateIdentities = new Set();
  const conflictIdentities = new Set();
  const dispositions = new Map();
  const keyOf = record => JSON.stringify([
    record.order, record.kind, record.receipt ?? record.id, record.locator, record.sha256,
    record.quantity, record.damaged ?? 0, record.date, record.receiptDate ?? null,
    Boolean(record.revision),
  ]);
  const uniqueSources = new Map(usable.map(record => [keyOf(record), record]));
  const unverifiedRevisionIdentities = new Set(selection
    .filter(record => record.kind === 'receipt' && record.revision && failedReads.has(record.id))
    .map(record => record.receipt ?? record.id));
  for (const record of usable.filter(item => item.kind === 'receipt')) {
    const identity = record.receipt ?? record.id;
    const variants = groups.get(identity) ?? new Map();
    const source = keyOf(record);
    if (variants.has(source)) duplicateIdentities.add(identity);
    variants.set(source, record);
    groups.set(identity, variants);
  }
  const receipts = [];
  for (const [identity, variants] of groups) {
    const original = [...variants.entries()].filter(([,record]) => !record.revision);
    if (variants.size > 1 || original.length === 0) conflictIdentities.add(identity);
    if (original.length === 1) {
      dispositions.set(original[0][0], 'accepted');
      receipts.push(original[0][1]);
    }
    for (const source of variants.keys()) {
      if (!dispositions.has(source)) dispositions.set(source, 'disputed');
    }
  }
  // A known revision still challenges the count when its source cannot be verified.
  // Add competing locators to the evidence, never to the verified quantity.
  for (const record of selection) {
    const identity = record.receipt ?? record.id;
    if (record.kind !== 'receipt' || !unverifiedRevisionIdentities.has(identity)) continue;
    conflictIdentities.add(identity);
    const source = keyOf(record);
    uniqueSources.set(source, record);
    if (failedReads.has(record.id)) {
      dispositions.set(source, record.revision ? 'unverified_revision' : 'disputed');
    }
  }
  const regularReceived = receipts.length ? receipts.reduce((sum, record) => sum + record.quantity, 0) : null;
  const byExtraId = new Map();
  for (const row of extraReceipts) {
    const id = row.receipt ?? row.id;
    const variants = byExtraId.get(id) ?? new Map();
    const source = keyOf(row);
    if (variants.has(source)) duplicateIdentities.add(id);
    variants.set(source, row);
    byExtraId.set(id, variants);
  }
  const verifiedExtra = [];
  for (const [id, variants] of byExtraId) {
    if (variants.size !== 1 || groups.has(id)) {
      conflictIdentities.add(id);
      continue;
    }
    const [row] = variants.values();
    if (!failedReads.has(row.id)) verifiedExtra.push(row);
  }
  const unverifiedExtra = extraReceipts.filter(record => failedReads.has(record.id));
  const heldSurplus = verifiedExtra.reduce((sum, record) => sum + record.quantity, 0);
  for (const record of extraReceipts) {
    const source = keyOf(record);
    uniqueSources.set(source, record);
    dispositions.set(source, failedReads.has(record.id) ? 'unverified_extra_receipt' : conflictIdentities.has(record.receipt ?? record.id) ? 'disputed' : 'held_surplus');
  }
  // An extra receipt staged for review never satisfies the original open balance.
  const regularComplete = regularReceived !== null && expected !== null && regularReceived >= expected;
  const received = regularComplete ? regularReceived + heldSurplus : regularReceived;
  const damaged = receipts.reduce((sum, record) => sum + (record.damaged ?? 0), 0);
  const delta = receipts.filter(record => record.date === asOf).reduce((sum, record) => sum + record.quantity, 0);
  const open = expected === null || received === null ? null : Math.max(0, expected - received);
  const surplus = expected === null || regularReceived === null ? null : Math.max(0, regularReceived - expected) + heldSurplus;
  const decision = invalid.length ? 'review_invalid_receipt' : conflictingTotals ? 'review_conflicting_order_totals' : conflictIdentities.size ? 'review_conflicting_receipt'
    : unverifiedExtra.length ? 'review_unverified_extra_receipt'
    : heldSurplus ? 'review_over_receipt'
    : open === null ? 'insufficient_receipt_evidence'
    : surplus ? 'review_over_receipt' : open ? 'receipt_partial' : 'receipt_complete';
  const blocked = decision.startsWith('review') || open === null;
  const row = (source,record) => {
    const {id,date,kind,quantity,locator,damaged,receipt,receiptDate,sha256} = record;
    const competing = kind === 'receipt' && unverifiedRevisionIdentities.has(receipt ?? id);
    const failed = failedReads.has(id);
    return {id,date,kind,quantity:failed ? null : quantity,locator,sha256,...(damaged && !failed ? {damaged} : {}),
      ...(receipt ? {receipt} : {}), ...(receiptDate ? {receiptDate} : {}),
      ...(dispositions.has(source) ? {receiptDisposition:dispositions.get(source)} : {}),
      ...(competing ? {evidenceRead:failed ? 'unverified' : 'verified'} : {}),
      ...(failed ? {evidenceReadIssue:failedReads.get(id)} : {})};
  };
  return {order:key, asOf, ...(invalid.length ? {invalidReceipts:invalid.map(r=>r.id)} : {}), ...(conflictingTotals?{conflictingTotals}:{}), expected, received, open, surplus, damaged, verifiedOnDate:delta,
    ...(extraReceipts.length ? {regularReceived, heldSurplus,
      unverifiedExtraReceiptIds:unverifiedExtra.map(record => record.id)} : {}),
    postableOnDate:blocked ? 0 : delta, decision, duplicateReceipts:[...duplicateIdentities].sort(),
    conflictingReceipts:[...conflictIdentities].sort(),
    sources:[...uniqueSources].sort(([a],[b]) => a.localeCompare(b)).map(([source,record]) => row(source,record)),
    unavailable:[...new Set(selection.filter(record => failedReads.has(record.id)).map(record => record.id))]};
}

export function inventoryRecord(evidence) {
  const unverifiedRevisions = evidence.sources.filter(source => source.receiptDisposition === 'unverified_revision');
  const extraReceipts = evidence.sources.filter(source => ['held_surplus','unverified_extra_receipt'].includes(source.receiptDisposition));
  if (evidence.open === null && !unverifiedRevisions.length && !extraReceipts.length && !evidence.conflictingTotals) return null;
  const receipts = evidence.sources.filter(source => source.receiptDisposition === 'accepted');
  // Signed quantities establish receipt. Only the inventory system can establish posting.
  const action = ['receipt_complete','receipt_partial'].includes(evidence.decision)
    ? 'review_prior_posting' : evidence.decision;
  return {schema:'fictional_inventory_entry_v3', order:evidence.order, asOf:evidence.asOf, action,
    receiptStatus:evidence.receiptStatus ?? evidence.decision,
    previouslyPosted:evidence.priorPosting?.posted ?? null,
    ledgerVerified:false, closureAuthorized:false,
    receivedOnDate:evidence.verifiedOnDate, postableOnDate:evidence.priorPosting?.remaining ?? 0,
    totalVerifiedReceived:evidence.received, remaining:evidence.open, surplus:evidence.surplus,
    damaged:evidence.damaged, receiptSources:receipts.map(source => source.locator),
    disputedSources:evidence.sources.filter(source => source.receiptDisposition === 'disputed' || source.evidenceRead)
      .map(source => source.locator),
    ...(unverifiedRevisions.length ? {unverifiedRevisionSources:unverifiedRevisions.map(source => source.locator)} : {}),
    ...(extraReceipts.length ? {verifiedRegularReceived:evidence.regularReceived, heldSurplus:evidence.heldSurplus,
      extraReceiptSources:extraReceipts.map(source => source.locator),
      unverifiedExtraReceiptSources:extraReceipts.filter(source => source.receiptDisposition === 'unverified_extra_receipt')
        .map(source => source.locator)} : {})};
}

// A date is necessary but not sufficient. Apply prior postings only to that signed receipt.
export function comparePosting(answer,raw){
  const supported=answer.postableOnDate;
  const entered=String(raw??"").trim();
  const prior=/^(0|[1-9][0-9]*)$/.test(entered)?Number(entered):null;
  const count=answer.sources.filter(s=>s.date===answer.asOf&&s.receiptDisposition==="accepted").length;
  if (!Number.isSafeInteger(prior)||prior>supported||!Number.isSafeInteger(supported)||supported<0||count>1)
    return {posted:null,remaining:0,hold:true};
  if(answer.decision.startsWith("review")||answer.open===null)
    return {posted:prior,remaining:0,hold:true};
  return {posted:prior,remaining:supported-prior,hold:false};
}

// Work from a fresh assessment so prior postings are subtracted exactly once.
export function preparePosting(evidence, raw) {
  if (evidence.priorPosting) throw new TypeError('Use an original receipt assessment.');
  const priorPosting = comparePosting(evidence, raw);
  const blocked = evidence.decision.startsWith('review') || evidence.open === null;
  let decision = evidence.decision;
  if (!blocked) {
    if (priorPosting.hold) decision = 'review_prior_posting';
    else if (priorPosting.remaining > 0)
      decision = evidence.open > 0 ? 'post_remaining_keep_open' : 'post_remaining_then_verify_ledger';
    else decision = evidence.open > 0 ? 'review_open_shortage' : 'verify_ledger_before_closure';
  }
  return {...evidence, receiptStatus:evidence.decision, decision,
    supportedBeforePriorPostings:evidence.postableOnDate, priorPosting,
    postableOnDate:priorPosting.remaining, ledgerVerified:false, closureAuthorized:false};
}
