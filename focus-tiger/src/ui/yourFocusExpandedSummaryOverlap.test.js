/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T49 P2-1: at 1440x900, opening the Your Focus five-stage picker scrolls the
// left Where card so the picker's bottom is visible. The summary ("Where would
// you like to begin? Change anytime.") is pushed past the scroll viewport top
// and sliced mid-line, leaving its tail "anytime." right under WHERE YOU ARE.
// While the picker is open the summary must not be painted; closing restores it.

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { installDom, El } from './whySamatiaDeckYieldOpenPanels.test.js';

if (typeof globalThis.HTMLElement === 'undefined') globalThis.HTMLElement = El;
if (typeof globalThis.Node === 'undefined') globalThis.Node = El;
import {
  mountHomeLayoutV2YourFocus,
  resetHomeLayoutV2YourFocusForTests
} from './homeLayoutV2YourFocusPicker.js';

if (typeof globalThis.requestAnimationFrame !== 'function') globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);

function memStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

const src = readFileSync(new URL('./homeLayoutV2YourFocusPicker.js', import.meta.url), 'utf8');

test('open picker hides the summary visually without removing its box', () => {
  const rule = src.match(/\.ft-your-focus-root\.is-open \.ft-your-focus-summary \{([^}]*)\}/);
  assert.ok(rule, 'expected a rule hiding the summary while the picker is open');
  assert.match(rule[1], /visibility:\s*hidden/);
  // Keep layout + scroll position unchanged: no display:none / height collapse.
  assert.doesNotMatch(rule[1], /display:\s*none/);
  // Closed state keeps the summary painted.
  assert.doesNotMatch(src, /\.ft-your-focus-root \.ft-your-focus-summary \{[^}]*visibility:\s*hidden/);
});

test('opening toggles is-open on the root; closing again restores the summary state', async () => {
  const env = installDom();
  try {
    resetHomeLayoutV2YourFocusForTests();
    const host = env.doc.createElement('div');
    env.doc.body.appendChild(host);
    const storage = memStorage();
    const root = mountHomeLayoutV2YourFocus(host, { getStorage: () => storage, translate: (k) => k, doc: env.doc });
    const summary = root.querySelector('.ft-your-focus-summary');
    const picker = root.querySelector('.ft-your-focus-picker');
    assert.equal(root.classList.contains('is-open'), false);
    const promptBefore = summary.innerHTML;
    assert.match(promptBefore, /ft-your-focus-prompt/);

    summary.dispatch('click', { stopPropagation() {} });
    assert.equal(root.classList.contains('is-open'), true);
    assert.equal(summary.getAttribute('aria-expanded'), 'true');
    assert.equal(picker.hidden, false);
    assert.equal((src.match(/btn\.dataset\.focusStage = id;/) || []).length, 1);
    assert.match(src, /for \(const id of GROWTH_JOURNEY_STAGES\)/);
    // Summary text is kept in the DOM (only not painted), so it returns intact.
    assert.equal(summary.innerHTML, promptBefore);

    // Closing (toggle the summary again, same path Escape / outside click use).
    summary.dispatch('click', { stopPropagation() {} });
    assert.equal(root.classList.contains('is-open'), false);
    assert.equal(summary.getAttribute('aria-expanded'), 'false');
    assert.equal(picker.hidden, true);
    assert.equal(summary.innerHTML, promptBefore);
  } finally {
    resetHomeLayoutV2YourFocusForTests();
    env.restore();
  }
});
