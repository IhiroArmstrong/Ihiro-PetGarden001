/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  activateHomeLayoutV2RightEntry,
  isBlockingPracticeOverlayOpen
} from './homeLayoutV2RightWire.js';
import { registerHomeLayoutV2Phase2IdleStores } from '../core/homeLayoutV2Phase2Stores.js';

/** Minimal element stub. */
function el(attrs = {}, style = {}) {
  return {
    hidden: attrs.hidden === true,
    style,
    getAttribute: (k) => (k in attrs ? String(attrs[k]) : null),
    hasAttribute: (k) => k in attrs
  };
}

/** Minimal document stub keyed by selector. */
function fakeDoc(map = {}) {
  return {
    querySelector: (sel) => (map[sel] ? map[sel][0] : null),
    querySelectorAll: (sel) => map[sel] ?? [],
    getElementById: () => null
  };
}

function withDoc(doc, fn) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'document');
  const prev = globalThis.document;
  globalThis.document = doc;
  try {
    return fn();
  } finally {
    if (had) globalThis.document = prev;
    else delete globalThis.document;
  }
}

function spyStores() {
  const calls = [];
  registerHomeLayoutV2Phase2IdleStores({
    openThoughtDropFromHomeV2RightRail: () => calls.push('confide'),
    wide: { proxyMenuItem: (p) => calls.push(p) }
  });
  return calls;
}

test('guard: no blocking overlay when none is mounted or document is missing', () => {
  assert.equal(isBlockingPracticeOverlayOpen(fakeDoc()), false);
  assert.equal(isBlockingPracticeOverlayOpen(null), false);
});

test('right-rail click proceeds normally when no blocking overlay is open', () => {
  const calls = spyStores();
  withDoc(fakeDoc(), () => {
    activateHomeLayoutV2RightEntry('confide');
    activateHomeLayoutV2RightEntry('guided-meditation');
    activateHomeLayoutV2RightEntry('practice-log');
  });
  assert.deepEqual(calls, ['confide', 'guided-meditation', 'practice-log']);
});

test('right-rail click is blocked while #tiger-reflection-moment is open', () => {
  const calls = spyStores();
  const doc = fakeDoc({ '#tiger-reflection-moment': [el()] });
  assert.equal(isBlockingPracticeOverlayOpen(doc), true);
  withDoc(doc, () => {
    activateHomeLayoutV2RightEntry('confide');
    activateHomeLayoutV2RightEntry('guided-meditation');
  });
  assert.deepEqual(calls, []);
});

test('right-rail click is blocked while the focus duration picker is open', () => {
  const calls = spyStores();
  const doc = fakeDoc({ '#focus-duration-picker': [el()] });
  assert.equal(isBlockingPracticeOverlayOpen(doc), true);
  withDoc(doc, () => activateHomeLayoutV2RightEntry('confide'));
  assert.deepEqual(calls, []);
});

test('right-rail click is blocked while Arrival / companion-mode panel is open', () => {
  assert.equal(
    isBlockingPracticeOverlayOpen(fakeDoc({ '#arrival-practice': [el()] })),
    true
  );
  assert.equal(
    isBlockingPracticeOverlayOpen(
      fakeDoc({ '.session-start-dock__panel': [el()] })
    ),
    true
  );
});

test('hidden / aria-hidden overlays do not block', () => {
  assert.equal(
    isBlockingPracticeOverlayOpen(
      fakeDoc({ '.session-start-dock__panel': [el({ hidden: true })] })
    ),
    false
  );
  assert.equal(
    isBlockingPracticeOverlayOpen(
      fakeDoc({ '#tiger-reflection-moment': [el({ 'aria-hidden': 'true' })] })
    ),
    false
  );
  assert.equal(
    isBlockingPracticeOverlayOpen(
      fakeDoc({ '#focus-duration-picker': [el({}, { display: 'none' })] })
    ),
    false
  );
});

test('right-rail click resumes working once the overlay is closed/removed', () => {
  const calls = spyStores();
  const map = { '#tiger-reflection-moment': [el()] };
  const doc = fakeDoc(map);
  withDoc(doc, () => activateHomeLayoutV2RightEntry('confide'));
  assert.deepEqual(calls, []);
  // TigerReflectionMoment._teardownDom() removes the root from the DOM.
  delete map['#tiger-reflection-moment'];
  withDoc(doc, () => activateHomeLayoutV2RightEntry('confide'));
  assert.deepEqual(calls, ['confide']);
});

test('guarded overlays are removed from the DOM on teardown (selector contract)', () => {
  const tiger = readFileSync(new URL('./TigerReflectionMoment.js', import.meta.url), 'utf8');
  assert.match(tiger, /this\.root\.id = 'tiger-reflection-moment'/);
  assert.match(tiger, /_teardownDom\(\) \{[\s\S]*this\.root\?\.remove\(\)/);
  const picker = readFileSync(new URL('./FocusDurationPickerUI.js', import.meta.url), 'utf8');
  assert.match(picker, /root\.id = 'focus-duration-picker'/);
  assert.match(picker, /_teardown\(\) \{[\s\S]*this\.root\?\.remove\(\)/);
  const arrival = readFileSync(new URL('./ArrivalPracticeUI.js', import.meta.url), 'utf8');
  assert.match(arrival, /this\.root\.id = 'arrival-practice'/);
});

test('Guided Meditation player footer helpers and Close use the darker secondary ink', () => {
  const src = readFileSync(new URL('./GuidedMeditationUI.js', import.meta.url), 'utf8');
  assert.match(
    src,
    /\.guided-meditation__player-actions \.guided-meditation__btn--ghost,\s*\.guided-meditation__panel > \.guided-meditation__btn--ghost\[data-testid="guided-meditation-close"\] \{\s*color: var\(--ft-ink-secondary, #52473b\);/
  );
});
