export function stockDecision(destination, committed, requested, delayed) {
  const available = Math.max(0, 8 - committed);
  if (destination === 'blocked') return 'Shipping restriction: this variety cannot be added for this ZIP. ' + available + ' available for eligible destinations.';
  if (destination === 'unknown') return 'Eligibility unresolved. Check plant identity and shipping ZIP. ' + available + ' available by inventory.';
  if (requested <= available) return requested + ' can ship from ' + available + ' available.';
  return 'Only ' + available + ' available. ' + (delayed ? 'Confirm partner fulfillment or offer a substitute before promising more.' : 'Confirm replenishment before promising more.');
}

export function recordsDecision(promise, signedScan) {
  return '60 ordered. ' + promise + ' expected. ' + (signedScan
    ? '48 signed usable, 12 unconfirmed.'
    : 'Verified count unresolved without the signed scan.') + ' Lot or serial unknown.';
}

export function mediaReview() {
  let current = 'sample-a';
  let history = [];
  let revision = 0;
  let confirmed;
  return {
    reorder() { revision++; },
    confirm(selection) {
      if (!Object.hasOwn(originals, selection)) return false;
      confirmed = { revision, selection };
      return true;
    },
    apply(selection) {
      if (!Object.hasOwn(originals, selection)) return false;
      if (revision > 0 && (confirmed?.revision !== revision || confirmed.selection !== selection)) return false;
      if (selection !== current) {
        history.push(current);
        current = selection;
      }
      return true;
    },
    undo() { if (history.length) current = history.pop(); },
    selected() { return current; },
  };
}

const originals = Object.freeze({
  'sample-a': { filename:'sharp-crop.png', digest:'7b4eb9d188034d90c5672a1b551f5a85880c838a576aa1bcc27b260c064fc121' },
  'sample-b': { filename:'whole-label.png', digest:'5950a31c811cd8574ebea9c4feea45b60d0ef98a5f05def1709a410737409928' },
});
const label = value => value === 'sample-b' ? 'Sample B' : 'Sample A';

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
  const indexed = form.querySelector('[data-indexed]');
  const exportButton = form.querySelector('[data-action="export"]');
  const updateIndex = () => {
    const name = label(review.selected());
    indexed.textContent = 'Indexed item: ' + name;
    exportButton.textContent = 'Verify and download indexed original (' + name + ')';
  };
  let indexVersion = 0;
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
    status.textContent = 'Example index: ' + label(review.selected()) + '. Original files unchanged.';
  });
  form.querySelector('[data-action="reorder"]').addEventListener('click', () => {
    review.reorder();
    const value = values.selection.value;
    values.selection.append(values.selection.options[0]);
    values.selection.value = value;
    status.textContent = 'Order changed. Confirm the selected item to protect the edit.';
  });
  form.querySelector('[data-action="refresh"]').addEventListener('click', () => {
    if (review.confirm(values.selection.value)) {
      status.textContent = 'Confirmed ' + label(values.selection.value) + ' in the current view.';
    }
  });
  form.querySelector('[data-action="undo"]').addEventListener('click', () => {
    const before = review.selected();
    review.undo();
    if (review.selected() !== before) indexVersion++;
    values.selection.value = review.selected();
    updateIndex();
    status.textContent = 'Example index restored to ' + label(review.selected()) + '.';
  });
  exportButton.disabled = !globalThis.crypto?.subtle;
  exportButton.addEventListener('click', async () => {
    const selected = review.selected();
    const version = indexVersion;
    exportButton.disabled = true;
    try {
      const result = await verifiedOriginal(selected, fetch, bytes => crypto.subtle.digest('SHA-256', bytes));
      if (version !== indexVersion) {
        status.textContent = 'The indexed item changed. Run the download again for ' + label(review.selected()) + '.';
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
