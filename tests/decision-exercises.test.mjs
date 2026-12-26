import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {stockDecision,recordsDecision,mediaReview,verifiedOriginal} from '../src/work/decision-exercises.js';
import { assess, candidates, inventoryRecord, preparePosting } from '../src/work/receiving-evidence/engine.js';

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
  assert.equal(beforeIssue.decision,'receipt_complete');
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
  assert.equal(duplicate.decision,'receipt_complete');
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
    const answer=preparePosting(assess(orderId,date,candidates(orderId,date,'all',scenario)),'0');
    assert.equal(JSON.stringify({...answer,downstreamRecord:inventoryRecord(answer),exampleAssumption:'No cartons were previously posted from the selected receipt. Check actual prior postings before use.'},null,2)+'\n',data);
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

import { inflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
// The paired 740 × 490 fixtures are 8-bit RGB, non-interlaced PNG files.
function scoreExample(filename) {
  const image = readFileSync(filename);
  if (image.readUInt32BE(16) !== 740 || image.readUInt32BE(20) !== 490 ||
      image[24] !== 8 || image[25] !== 2 || image[28] !== 0) throw Error('Unexpected source geometry');
  const chunks = [];
  for (let i=8; i<image.length; ) {
    const length = image.readUInt32BE(i);
    if (image.toString('ascii',i+4,i+8)==='IDAT') chunks.push(image.subarray(i+8,i+8+length));
    i+=length+12;
  }
  const raw = inflateSync(Buffer.concat(chunks));
  let pixels=0, total=0, pos=0;
  let prev = Buffer.alloc(740*3);
  const paeth = (a,b,c) => {
    const p=a+b-c, x=Math.abs(p-a), y=Math.abs(p-b), z=Math.abs(p-c);
    return x<=y && x<=z ? a : y<=z ? b : c;
  };
  for (let y=0; y<490; y++) {
    const filter=raw[pos++], row=Buffer.alloc(740*3);
    for (let x=0; x<row.length; x++) {
      const left=row[x-3]||0, up=prev[x], nw=prev[x-3]||0;
      row[x]=raw[pos++]+[0,left,up,Math.floor((left+up)/2),paeth(left,up,nw)][filter];
      if (y>=60 && y<430 && x>=80*3 && x<660*3) {
        total+=(row[x]-left)**2+(row[x]-up)**2;
        pixels++;
      }
    }
    prev=row;
  }
  return Number((total/(2*pixels)).toFixed(3));
}

test('the two reference images reproduce the displayed sharpness ranking', () => {
  const assets=new URL('../assets/project-evidence/',import.meta.url);
  const data=JSON.parse(readFileSync(new URL('photo-results.json',assets),'utf8'));
  for (const [file, expected] of Object.entries(data.scores)) {
    const location = new URL(file,assets);
    assert.equal(scoreExample(location),expected);
    assert.equal(createHash('sha256').update(readFileSync(location)).digest('hex'),data.file_sha256_unchanged[file]);
  }
  assert.ok(data.scores[data.suggestion]>data.scores[data.review_choice.file]);
});
test('an extra receipt cannot count twice or hide a competing quantity', () => {
  const order='PO-0512', date='2026-05-18';
  const rows=candidates(order,date,'all','surplus'), extra=rows.find(r=>r.requiresSeparateReview);
  const dup=assess(order,date,[...rows,{...extra}]);
  assert.deepEqual([dup.received,dup.heldSurplus,dup.postableOnDate],[65,5,0]);
  assert.deepEqual(dup.duplicateReceipts,['GR-0518']);
  for (const competing of [{quantity:6},{sha256:'different'},{damaged:1}]) {
    const rows2=[...rows,{...extra,...competing}];
    for (const variations of [rows2,rows2.slice().reverse()]) {
      const c=assess(order,date,variations);
      assert.deepEqual([c.received,c.heldSurplus,c.postableOnDate],[60,0,0]);
      assert.deepEqual(c.conflictingReceipts,['GR-0518']);
      assert.equal(c.decision,'review_conflicting_receipt');
      assert.equal(inventoryRecord(c).action,'review_conflicting_receipt');
    }
  }
});
test('unknown postings, oversize forecasts and media history remain explicit', async () => {
  const {comparePosting}=await import('../src/work/receiving-evidence/engine.js');
  const a=assess('PO-0427','2026-04-17',candidates('PO-0427','2026-04-17'));
  assert.deepEqual(comparePosting(a,''),{posted:null,remaining:0,hold:true});
  assert.equal(comparePosting(a,'100').remaining,8);
  assert.equal(comparePosting(a,'0').remaining,108);
  assert.match(recordsDecision(120,true),/48 signed usable.*exceeds the order/);
  assert.match(recordsDecision(120,false),/Retrieve the signed scan.*exceeds the order/);
  const item=mediaReview();
  assert.equal(item.canUndo(),false); item.apply('sample-b');
  assert.equal(item.canUndo(),true); item.undo(); assert.equal(item.canUndo(),false);
});

test('A complete delivery still requires receipt-specific posting and ledger verification', () => {
  const id='PO-0427', date='2026-04-21';
  const evidence=assess(id,date,candidates(id,date,'all','standard'));
  assert.equal(inventoryRecord(evidence).action,'review_prior_posting');
  assert.equal(inventoryRecord(evidence).postableOnDate,0);
  for (const [prior,additional,action] of [
    ['0',12,'post_remaining_then_verify_ledger'],['5',7,'post_remaining_then_verify_ledger'],
    ['12',0,'verify_ledger_before_closure'],['13',0,'review_prior_posting'],
    ['',0,'review_prior_posting'],['1.5',0,'review_prior_posting'],['-1',0,'review_prior_posting']
  ]) {
    const result=preparePosting(evidence,prior), record=inventoryRecord(result);
    assert.equal(record.receiptStatus,'receipt_complete');
    assert.equal(record.action,action);
    assert.equal(record.previouslyPosted,action==='review_prior_posting' ? null : Number(prior));
    assert.equal(record.postableOnDate,additional);
    assert.equal(record.remaining,0);
    assert.equal(record.closureAuthorized,false);
    assert.equal(record.ledgerVerified,false);
    assert.throws(()=>preparePosting(result,prior),TypeError);
  }
});
test('An incomplete delivery stays open even after all verified units have been posted', () => {
  const id='PO-0427', date='2026-04-17';
  const evidence=assess(id,date,candidates(id,date,'all','standard'));
  for (const [prior,remaining,action] of [['0',108,'post_remaining_keep_open'],['108',0,'review_open_shortage']]) {
    const record=inventoryRecord(preparePosting(evidence,prior));
    assert.equal(record.action,action);
    assert.equal(record.postableOnDate,remaining);
    assert.equal(record.remaining,12);
    assert.equal(record.closureAuthorized,false);
  }
  const later='2026-04-19';
  const promise=assess(id,later,candidates(id,later,'all','standard'));
  assert.equal(inventoryRecord(preparePosting(promise,'0')).postableOnDate,0);
});
test('Posting history cannot clear a disputed revision or surplus receipt', () => {
  for (const scenario of ['conflict','surplus']) {
    const evidence=assess(order,may18,candidates(order,may18,'all',scenario));
    for(const raw of ['0','5','12','13','','1.5']) {
      const rec=inventoryRecord(preparePosting(evidence,raw));
      assert.equal(rec.action,evidence.decision);
      assert.equal(rec.postableOnDate,0);
      assert.equal(rec.closureAuthorized,false);
    }
  }
});
