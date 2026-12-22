/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// R1-S10b P3: at 1280x800 the left Where card scroll viewport ends around the
// third Your Focus stage, so Steady / Integrated stay below the fold when the
// five-stage picker opens. Opening the picker scrolls it into view.

import assert from 'node:assert/strict';
import test from 'node:test';
import { installDom, El } from './whySamatiaDeckYieldOpenPanels.test.js';

// The picker checks `instanceof HTMLElement` / `Node`; map them onto the stub element.
if (typeof globalThis.HTMLElement === 'undefined') globalThis.HTMLElement = El;
if (typeof globalThis.Node === 'undefined') globalThis.Node = El;
import {
  mountHomeLayoutV2YourFocus,
  revealYourFocusPicker,
  resetHomeLayoutV2YourFocusForTests
} from './homeLayoutV2YourFocusPicker.js';

if (typeof globalThis.requestAnimationFrame !== 'function') globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
const raf2 = async () => {
  await new Promise((r) => globalThis.requestAnimationFrame(r));
  await new Promise((r) => setTimeout(r, 0));
};

function memStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

function mount(doc, { reduced = false } = {}) {
  resetHomeLayoutV2YourFocusForTests();
  doc.defaultView = { matchMedia: (q) => ({ matches: reduced && /prefers-reduced-motion/.test(q) }) };
  const host = doc.createElement('div');
  doc.body.appendChild(host);
  const storage = memStorage();
  const root = mountHomeLayoutV2YourFocus(host, { getStorage: () => storage, translate: (k) => k, doc });
  const picker = root.querySelector('.ft-your-focus-picker');
  const calls = [];
  picker.scrollIntoView = function (opts) { calls.push(opts); };
  const summary = root.querySelector('.ft-your-focus-summary');
  const click = () => summary.dispatch('click', { stopPropagation() {} });
  return { root, picker, calls, summary, click };
}

test('opening the five-stage picker scrolls it into view (smooth, nearest)', async () => {
  const env = installDom();
  try {
    const { root, calls, summary, click } = mount(env.doc);
    assert.equal(root.classList.contains('is-open'), false);
    click();
    assert.equal(root.classList.contains('is-open'), true);
    assert.equal(summary.getAttribute('aria-expanded'), 'true');
    await raf2();
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0], { block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    // Closing does not scroll; reopening scrolls again.
    click();
    await raf2();
    assert.equal(root.classList.contains('is-open'), false);
    assert.equal(calls.length, 1);
    click();
    await raf2();
    assert.equal(calls.length, 2);
  } finally {
    resetHomeLayoutV2YourFocusForTests();
    env.restore();
  }
});

test('prefers-reduced-motion: scrolls without smooth behaviour', async () => {
  const env = installDom();
  try {
    const { calls, click } = mount(env.doc, { reduced: true });
    click();
    await raf2();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].behavior, 'auto');
  } finally {
    resetHomeLayoutV2YourFocusForTests();
    env.restore();
  }
});

test('DOM without scrollIntoView (stubs) does not throw; closed picker is not revealed', async () => {
  const env = installDom();
  try {
    resetHomeLayoutV2YourFocusForTests();
    const host = env.doc.createElement('div');
    env.doc.body.appendChild(host);
    const root = mountHomeLayoutV2YourFocus(host, { getStorage: () => memStorage(), translate: (k) => k, doc: env.doc });
    assert.equal(revealYourFocusPicker(root), false);
    assert.equal(revealYourFocusPicker(null), false);
    const summary = root.querySelector('.ft-your-focus-summary');
    summary.dispatch('click', { stopPropagation() {} });
    await raf2();
    assert.equal(root.classList.contains('is-open'), true);
  } finally {
    resetHomeLayoutV2YourFocusForTests();
    env.restore();
  }
});
