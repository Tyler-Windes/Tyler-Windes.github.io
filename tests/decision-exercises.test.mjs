import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {stockDecision,recordsDecision,mediaReview,verifiedOriginal} from '../src/work/decision-exercises.js';
import { assess, candidates, inventoryRecord } from '../src/work/receiving-evidence/engine.js';

test('storefront eligibility stays separate from available stock and delivery', () => {
  assert.match(stockDecision('blocked',6,2,false), /restriction.*2 available/);
  assert.match(stockDecision('eligible',6,2,false), /2 can ship/);
  assert.match(stockDecision('eligible',6,3,true), /Confirm partner/);
  assert.match(stockDecision('eligible',8,1,false), /Only 0 available/);
  assert.match(stockDecision('unknown',6,1,false), /Eligibility unresolved/);
});
test('a supplier promise cannot change the signed receipt count', () => {
  assert.match(recordsDecision(60,true),/48 signed usable, 12 unconfirmed/);
  assert.match(recordsDecision(72,true),/72 expected.*48 signed usable/);
  assert.match(recordsDecision(60,false),/Verified count unresolved/);
  assert.match(recordsDecision(60,false),/Lot or serial unknown/);
});
test('media confirmation binds exact selection and revision without mutating rejected edits', () => {
  const m=mediaReview();
  assert.equal(m.selected(),'sample-a');
  assert.equal(m.apply('unavailable-item'),false);
  m.reorder();
  assert.equal(m.apply('sample-b'),false);
  assert.equal(m.confirm('sample-a'),true);
  assert.equal(m.apply('sample-b'),false);
  assert.equal(m.selected(),'sample-a');
  m.undo();
  assert.equal(m.selected(),'sample-a');
  assert.equal(m.confirm('sample-b'),true);
  assert.equal(m.apply('sample-b'),true);
  assert.equal(m.selected(),'sample-b');
  m.reorder();
  assert.equal(m.apply('sample-a'),false);
  assert.equal(m.confirm('unavailable-item'),false);
  assert.equal(m.apply('sample-b'),false);
  m.undo();
  assert.equal(m.selected(),'sample-a');
  assert.equal(m.confirm('sample-b'),true);
  assert.equal(m.apply('sample-b'),true);
  m.undo();
  assert.equal(m.selected(),'sample-a');

  const firstUse=mediaReview();
  assert.equal(firstUse.apply('sample-b'),true);
  firstUse.undo();
  assert.equal(firstUse.selected(),'sample-a');
});
test('verified export matches exact original bytes and rejects unexpected bytes', async () => {
  const digest = bytes => webcrypto.subtle.digest('SHA-256', bytes);
  const fromDisk = async url => {
    const file = url.pathname.split('/').at(-1);
    const bytes = await readFile(new URL('../assets/project-evidence/' + file, import.meta.url));
    return new Response(bytes);
  };
  const actual=await verifiedOriginal('sample-b',fromDisk,digest);
  assert.equal(actual.filename,'whole-label.png');
  assert.equal(createHash('sha256').update(new Uint8Array(actual.bytes)).digest('hex'),'5950a31c811cd8574ebea9c4feea45b60d0ef98a5f05def1709a410737409928');
  await assert.rejects(verifiedOriginal('sample-b',async()=> new Response('wrong bytes'),digest),/digest does not match/);
});

const order='PO-0512';
const may18='2026-05-18';
const conflict=candidates(order,may18,'all','conflict');
const orig='records/GR-0513.pdf#page=1';
const rev='records/GR-0513-R1.pdf#page=1';

test('unverified revision holds closure without credit and retains both source reads', () => {
  for (const reason of ['fetch_failed','digest_mismatch']) {
    const answer=assess(order,may18,conflict,[{id:'may-revision',reason}]);
    assert.equal(answer.received,60);
    assert.equal(answer.open,0);
    assert.equal(answer.postableOnDate,0);
    assert.equal(answer.decision,'review_conflicting_receipt');
    assert.deepEqual(answer.conflictingReceipts,['GR-0513']);
    assert.deepEqual(answer.unavailable,['may-revision']);
    const first=answer.sources.find(source=>source.id==='may-first');
    const revised=answer.sources.find(source=>source.id==='may-revision');
    assert.equal(first.locator,orig);
    assert.equal(first.quantity,48);
    assert.equal(first.evidenceRead,'verified');
    assert.equal(revised.locator,rev);
    assert.equal(revised.quantity,null);
    assert.equal(revised.evidenceRead,'unverified');
    assert.equal(revised.evidenceReadIssue,reason);
    assert.equal(revised.receiptDisposition,'unverified_revision');
    const exportData=inventoryRecord(answer);
    assert.equal(exportData.action,'review_conflicting_receipt');
    assert.equal(exportData.totalVerifiedReceived,60);
    assert.equal(exportData.postableOnDate,0);
    assert.deepEqual(new Set(exportData.disputedSources),new Set([orig,rev]));
    assert.deepEqual(exportData.unverifiedRevisionSources,[rev]);
    assert.ok(exportData.receiptSources.includes(orig));
    assert.ok(!exportData.receiptSources.includes(rev));
  }
});

test('unverified competing sources remain review evidence when no signed count remains', () => {
  const answer=assess(order,may18,conflict,['may-first','may-final','may-revision']);
  assert.equal(answer.received,null);
  assert.equal(answer.open,null);
  assert.equal(answer.decision,'review_conflicting_receipt');
  assert.equal(inventoryRecord(answer).action,'review_conflicting_receipt');
  assert.equal(inventoryRecord(answer).postableOnDate,0);
  assert.deepEqual(new Set(inventoryRecord(answer).disputedSources),new Set([orig,rev]));
});

test('readable conflict and pre-issue cutoff preserve their existing decisions', () => {
  const readable=assess(order,may18,conflict);
  assert.equal(readable.received,60);
  assert.equal(readable.decision,'review_conflicting_receipt');
  assert.deepEqual(inventoryRecord(readable).disputedSources,[rev]);
  assert.equal(inventoryRecord(readable).unverifiedRevisionSources,undefined);
  const beforeIssue=assess(order,'2026-05-17',conflict,['may-revision']);
  assert.equal(beforeIssue.received,60);
  assert.equal(beforeIssue.decision,'close');
  assert.equal(beforeIssue.postableOnDate,12);
  assert.equal(beforeIssue.sources.some(source=>source.locator===rev),false);
});

test('same quantity revision, exact duplicate and distinct surplus retain separate decisions', () => {
  const matchingQuantity=conflict.map(source=>source.id==='may-revision'?{...source,quantity:48}:source);
  const sameQty=assess(order,may18,matchingQuantity);
  assert.equal(sameQty.received,60);
  assert.equal(sameQty.decision,'review_conflicting_receipt');
  assert.deepEqual(sameQty.duplicateReceipts,[]);
  const duplicate=assess(order,may18,candidates(order,may18,'all','duplicate'));
  assert.equal(duplicate.received,60);
  assert.equal(duplicate.decision,'close');
  assert.deepEqual(duplicate.duplicateReceipts,['GR-0513']);
  const surplus=assess(order,may18,candidates(order,may18,'all','surplus'));
  assert.equal(surplus.received,65);
  assert.equal(surplus.surplus,5);
  assert.equal(surplus.decision,'review_over_receipt');
  assert.equal(surplus.postableOnDate,0);
});

test('three distributed static receiving exports match successful runtime records exactly', async () => {
  for(const [file,orderId,date,scenario] of [
    ['sample-april17.json','PO-0427','2026-04-17','standard'],
    ['sample-april21.json','PO-0427','2026-04-21','standard'],
    ['sample-may18-review.json',order,may18,'conflict'],
  ]) {
    const data=await readFile(new URL('../src/work/receiving-evidence/'+file,import.meta.url),'utf8');
    const answer=assess(orderId,date,candidates(orderId,date,'all',scenario));
    assert.equal(JSON.stringify({...answer,downstreamRecord:inventoryRecord(answer)},null,2)+'\n',data);
  }
});

test('held surplus cannot satisfy a missing regular signed receipt', () => {
  const order = 'PO-0512', date = '2026-05-18';
  const sample = candidates(order, date, 'all', 'surplus');
  const answer = assess(order, date, sample, [{id:'may-final', reason:'omitted_by_fixture'}]);
  assert.equal(answer.regularReceived, 48);
  assert.equal(answer.open, 12);
  assert.equal(answer.heldSurplus, 5);
  assert.equal(answer.damaged, 2);
  assert.equal(answer.postableOnDate, 0);
  assert.equal(inventoryRecord(answer).action, 'review_over_receipt');
  assert.equal(answer.sources.find(record => record.id === 'may-surplus').receiptDisposition, 'held_surplus');
});

test('unreadable extra receipt holds closure and exports a source with no quantity', () => {
  const order = 'PO-0512', date = '2026-05-18';
  const sample = candidates(order, date, 'all', 'surplus');
  for (const reason of ['fetch_failed', 'digest_mismatch']) {
    const answer = assess(order, date, sample, [{id:'may-surplus', reason}]);
    assert.equal(answer.regularReceived, 60);
    assert.equal(answer.postableOnDate, 0);
    const source = answer.sources.find(record => record.id === 'may-surplus');
    assert.equal(source.quantity, null);
    assert.equal(source.evidenceReadIssue, reason);
    const record = inventoryRecord(answer);
    assert.equal(record.action, 'review_unverified_extra_receipt');
    assert.deepEqual(record.unverifiedExtraReceiptSources, [source.locator]);
  }
});
