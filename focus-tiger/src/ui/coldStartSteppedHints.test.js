/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  COLD_START_STEPPED_HINTS_KEY,
  CONTEXTUAL_HINTS,
  STEPPED_LANDING_SEQUENCES,
  canShowContextualHint,
  completeLandingStep,
  createSteppedHintsStore,
  getLandingSequence,
  readOrientationDirection,
  resolveLandingStep
} from '../core/coldStartSteppedHintsState.js';
import { decideSteppedHint } from '../core/coldStartSteppedHintsDecision.js';
import {
  COLD_START_STEPPED_HINTS_SLICE,
  steppedHintText
} from './coldStartSteppedHintsCopy.js';
import {
  hasJapaneseScript,
  listJaEqualToEn,
  listJaMissingJapaneseScript
} from '../locales/jaCopyGuards.js';

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

const throwingStorage = {
  getItem() {
    throw new Error('blocked');
  },
  setItem() {
    throw new Error('blocked');
  }
};

function baseSnap(over = {}) {
  return {
    orientationOpen: false,
    focusing: false,
    reflectionOpen: false,
    returnedFromDistraction: false,
    sessionEndedOnce: false,
    completedPractices: 0,
    myPracticesOpen: false,
    reminderPrefsOpen: false,
    awakenOpen: false,
    direction: null,
    isDesktop: false,
    ...over
  };
}

describe('cold-start stepped hints copy (EN/ZH/JA)', () => {
  const { en, zh, ja } = COLD_START_STEPPED_HINTS_SLICE;

  it('has 1:1 key parity across en / zh / ja with no empty values', () => {
    const keys = Object.keys(en).sort();
    assert.deepEqual(Object.keys(zh).sort(), keys);
    assert.deepEqual(Object.keys(ja).sort(), keys);
    for (const pack of [en, zh, ja]) {
      for (const k of keys) assert.ok(String(pack[k]).trim().length > 0, k);
    }
  });

  it('contains zero internal UJ IDs', () => {
    const all = JSON.stringify(COLD_START_STEPPED_HINTS_SLICE);
    assert.equal(/UJ-?\d/i.test(all), false);
  });

  it('Japanese copy uses Japanese script and is not English', () => {
    assert.deepEqual(listJaEqualToEn(en, ja), []);
    assert.deepEqual(listJaMissingJapaneseScript(ja), []);
    for (const v of Object.values(ja)) assert.ok(hasJapaneseScript(v));
  });

  it('falls back to English then the key, and fills placeholders', () => {
    assert.equal(steppedHintText('CSSH_DISMISS', 'fr'), en.CSSH_DISMISS);
    assert.equal(steppedHintText('NOPE_KEY', 'en'), 'NOPE_KEY');
    assert.equal(steppedHintText('CSSH_STEP_OF', 'en', { n: 2, total: 3 }), 'Step 2 of 3');
    assert.equal(steppedHintText('CSSH_JUST_LOOKING', 'ja'), ja.CSSH_JUST_LOOKING);
  });
});

describe('landing stepped progression state machine', () => {
  it('hints step 1 first, then step 2 only after step 1 is done, then finishes', () => {
    const store = createSteppedHintsStore({ storage: memStorage() });
    assert.equal(resolveLandingStep(store, 'study-work').copyKey, 'CSSH_D1_LANDING_1');
    assert.equal(completeLandingStep(store, 'study-work', 1), false, 'out of order ignored');
    assert.equal(completeLandingStep(store, 'study-work', 0), true);
    assert.equal(resolveLandingStep(store, 'study-work').copyKey, 'CSSH_D1_LANDING_2');
    assert.equal(completeLandingStep(store, 'study-work', 0), false, 'repeat ignored');
    completeLandingStep(store, 'study-work', 1);
    assert.equal(resolveLandingStep(store, 'study-work').index, 2);
    completeLandingStep(store, 'study-work', 2);
    assert.equal(resolveLandingStep(store, 'study-work'), null, 'finished');
  });

  it('covers D1–D4 with 3 steps each; D4 landing is desktop-only', () => {
    for (const dir of ['study-work', 'breath', 'mindfulness', 'confide']) {
      assert.equal(STEPPED_LANDING_SEQUENCES[dir].steps.length, 3);
    }
    assert.equal(getLandingSequence('confide', { isDesktop: false }), null);
    assert.ok(getLandingSequence('confide', { isDesktop: true }));
    assert.equal(getLandingSequence('browse'), null);
    assert.equal(getLandingSequence(null), null);
  });

  it('persists progress and "don\'t show again" across store instances', () => {
    const storage = memStorage();
    const a = createSteppedHintsStore({ storage });
    completeLandingStep(a, 'breath', 0);
    a.mute('landing-d3');
    const b = createSteppedHintsStore({ storage });
    assert.equal(b.getProgress('landing-d2'), 1);
    assert.equal(resolveLandingStep(b, 'mindfulness'), null);
    assert.ok(storage.getItem(COLD_START_STEPPED_HINTS_KEY));
  });

  it('is safe with null or throwing storage', () => {
    for (const storage of [null, throwingStorage, undefined]) {
      const store = createSteppedHintsStore({ storage });
      assert.equal(completeLandingStep(store, 'study-work', 0), true);
      store.mute('d1-rise');
      store.markSeen('d1-rise');
      store.markJustLookingSeen();
      assert.equal(store.getProgress('landing-d1'), 1);
      assert.equal(store.isMuted('d1-rise'), true);
      assert.equal(store.isJustLookingSeen(), true);
    }
  });

  it('reads the orientation direction from session storage safely', () => {
    assert.equal(
      readOrientationDirection(memStorage({ 'focus-tiger.cold-start-goal-choice.v1': 'browse' })),
      'browse'
    );
    assert.equal(readOrientationDirection(null), null);
    assert.equal(readOrientationDirection(throwingStorage), null);
  });
});

describe('D1–D4 contextual triggers', () => {
  it('D1: Rise hint only while sitting', () => {
    const store = createSteppedHintsStore({ storage: memStorage() });
    assert.equal(decideSteppedHint(store, baseSnap({ focusing: true })).id, 'd1-rise');
    assert.equal(decideSteppedHint(store, baseSnap()), null);
  });

  it('D1: distraction return takes priority over Rise while sitting', () => {
    const store = createSteppedHintsStore({ storage: memStorage() });
    const got = decideSteppedHint(store, baseSnap({ focusing: true, returnedFromDistraction: true }));
    assert.equal(got.id, 'd1-distraction-return');
  });

it("SC-03: retired continue-like-last-time hint stays off home before and after a sit", () => {
    const store = createSteppedHintsStore({ storage: memStorage() });
    assert.equal(decideSteppedHint(store, baseSnap({ completedPractices: 0 })), null);
    assert.equal(decideSteppedHint(store, baseSnap({ completedPractices: 1 })), null);
    assert.equal(decideSteppedHint(store, baseSnap({ sessionEndedOnce: true })).id, 'd2-reminder');
  store.markSeen('d2-reminder');
  assert.equal(decideSteppedHint(store, baseSnap({ sessionEndedOnce: true })), null);
    assert.equal(
      decideSteppedHint(store, baseSnap({ completedPractices: 1, focusing: true })).id,
      'd1-rise'
    );
  });

  it('D2: My Practices share/import hint only while that panel is open', () => {
    const store = createSteppedHintsStore({ storage: memStorage() });
    assert.equal(decideSteppedHint(store, baseSnap({ myPracticesOpen: true })).id, 'd2-my-practices');
  });

  it('D2: reminder / desk-start hint in preferences or after a session', () => {
    const store = createSteppedHintsStore({ storage: memStorage() });
    assert.equal(decideSteppedHint(store, baseSnap({ reminderPrefsOpen: true })).id, 'd2-reminder');
    assert.equal(decideSteppedHint(store, baseSnap({ sessionEndedOnce: true })).id, 'd2-reminder');
  });

  it('D3: awaken invite / micro check-in hint when it naturally appears', () => {
    const store = createSteppedHintsStore({ storage: memStorage() });
    assert.equal(decideSteppedHint(store, baseSnap({ awakenOpen: true })).id, 'd3-awaken');
  });

  it('D4: Reflection Companion hint is desktop-only and only while reflection shows', () => {
    const store = createSteppedHintsStore({ storage: memStorage() });
    assert.equal(CONTEXTUAL_HINTS['d4-reflection'].desktopOnly, true);
    assert.equal(canShowContextualHint(store, 'd4-reflection', { isDesktop: false }), false);
    assert.equal(decideSteppedHint(store, baseSnap({ reflectionOpen: true, isDesktop: false })), null);
    assert.equal(
      decideSteppedHint(store, baseSnap({ reflectionOpen: true, isDesktop: true })).id,
      'd4-reflection'
    );
  });

  it('contextual hints show once: dismissed ones do not return, muted never return', () => {
    const storage = memStorage();
    const store = createSteppedHintsStore({ storage });
    store.markSeen('d1-rise');
    assert.equal(decideSteppedHint(store, baseSnap({ focusing: true })), null);
    store.mute('d3-awaken');
    const again = createSteppedHintsStore({ storage });
    assert.equal(decideSteppedHint(again, baseSnap({ awakenOpen: true })), null);
  });

  it('nothing shows while the orientation card is open', () => {
    const store = createSteppedHintsStore({ storage: memStorage() });
    assert.equal(
      decideSteppedHint(store, baseSnap({ orientationOpen: true, focusing: true, direction: 'browse' })),
      null
    );
  });
});

describe('"Just looking around" home Yin one-liner', () => {
  it('shows on first idle home after choosing browse, then only once', () => {
    const storage = memStorage();
    const store = createSteppedHintsStore({ storage });
    const got = decideSteppedHint(store, baseSnap({ direction: 'browse' }));
    assert.equal(got.kind, 'just-looking');
    assert.equal(got.copyKey, 'CSSH_JUST_LOOKING');
    store.markJustLookingSeen();
    const reload = createSteppedHintsStore({ storage });
    assert.equal(decideSteppedHint(reload, baseSnap({ direction: 'browse' })), null);
  });

  it('does not show for other directions or while sitting', () => {
    const store = createSteppedHintsStore({ storage: memStorage() });
    assert.notEqual(decideSteppedHint(store, baseSnap({ direction: 'study-work' }))?.kind, 'just-looking');
    assert.notEqual(decideSteppedHint(store, baseSnap({ direction: 'browse', focusing: true }))?.kind, 'just-looking');
  });

  it('dismissed landing step stays closed for the page but is not muted', () => {
    const store = createSteppedHintsStore({ storage: memStorage() });
    const closed = new Set(['landing-d1:0']);
    assert.equal(decideSteppedHint(store, baseSnap({ direction: 'study-work' }), { closedThisPage: closed }), null);
    completeLandingStep(store, 'study-work', 0);
    assert.equal(
      decideSteppedHint(store, baseSnap({ direction: 'study-work' }), { closedThisPage: closed }).copyKey,
      'CSSH_D1_LANDING_2'
    );
  });
});

describe('hint strip markup and wiring guards', () => {
  const strip = readFileSync(new URL('./ColdStartSteppedHintStrip.js', import.meta.url), 'utf8');
  const controller = readFileSync(new URL('./coldStartSteppedHintsController.js', import.meta.url), 'utf8');
  const indexHtml = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

  it('strip is inline: no fixed positioning, mask, spotlight, arrow, or z-index', () => {
    for (const src of [strip, controller]) {
      const code = src.replace(/\/\*[\s\S]*?\*\//g, '');
      assert.equal(/position:\s*(fixed|absolute)/.test(code), false);
      assert.equal(/z-index\s*:/i.test(code), false);
      assert.equal(/backdrop-filter|mask-image|spotlight/i.test(code), false);
    }
    assert.match(strip, /CSSH_DONT_SHOW_AGAIN/);
    assert.match(strip, /CSSH_DISMISS/);
  });

  it('boots from its own module script in index.html without touching main.js', () => {
    assert.match(indexHtml, /coldStartSteppedHintsBootstrap\.js/);
    const main = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
    assert.equal(main.includes('coldStartSteppedHints'), false);
  });

  it('controller never imports TigerReflectionMoment and gates desktop via desktopShell', () => {
    assert.equal(/from '\.\/TigerReflectionMoment\.js'/.test(controller), false);
    assert.match(controller, /isDesktopShellRuntime/);
  });
});
