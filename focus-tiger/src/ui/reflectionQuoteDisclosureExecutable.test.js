/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 4 — reflectionQuoteDisclosure executable edge coverage incl. setReflectionQuoteHostVisible.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  REFLECTION_QUOTE_PHASE,
  reflectionQuoteVisibility,
  shouldAdvanceFromLastEchoHold,
  shouldFinishWisdomHold,
  setReflectionQuoteHostVisible
} from './reflectionQuoteDisclosure.js';

function host() {
  const attrs = new Map();
  return {
    style: {},
    hidden: false,
    setAttribute(k, v) { attrs.set(k, String(v)); },
    removeAttribute(k) { attrs.delete(k); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; }
  };
}

test('phase constants are stable', () => {
  assert.deepEqual(REFLECTION_QUOTE_PHASE, { QUESTIONS: 'questions', WISDOM: 'wisdom' });
});

test('reflectionQuoteVisibility treats unknown / missing phase as questions', () => {
  for (const p of [undefined, null, '', 'WISDOM', 'other']) {
    assert.deepEqual(reflectionQuoteVisibility(p), { calmAction: true, dailyWisdom: false }, String(p));
  }
});

test('hold transitions ignore unknown actions and missing options', () => {
  assert.equal(shouldAdvanceFromLastEchoHold(), false);
  assert.equal(shouldFinishWisdomHold(), false);
  for (const action of [undefined, '', 'close', 'Continue', 'tab']) {
    assert.equal(shouldAdvanceFromLastEchoHold({ awaitingLastEchoHold: true, action }), false, String(action));
    assert.equal(shouldFinishWisdomHold({ awaitingWisdomHold: true, action }), false, String(action));
  }
  assert.equal(shouldAdvanceFromLastEchoHold({ awaitingLastEchoHold: 1, action: 'enter' }), true);
  assert.equal(shouldFinishWisdomHold({ awaitingWisdomHold: 0, action: 'enter' }), false);
});

test('setReflectionQuoteHostVisible ignores null host', () => {
  assert.doesNotThrow(() => setReflectionQuoteHostVisible(null, true));
  assert.doesNotThrow(() => setReflectionQuoteHostVisible(undefined, false));
});

test('setReflectionQuoteHostVisible shows host with default fade', () => {
  const h = host();
  h.setAttribute('aria-hidden', 'true');
  setReflectionQuoteHostVisible(h, true);
  assert.equal(h.style.transition, 'opacity 260ms ease');
  assert.equal(h.style.opacity, '1');
  assert.equal(h.style.pointerEvents, 'auto');
  assert.equal(h.hidden, false);
  assert.equal(h.style.display, '');
  assert.equal(h.getAttribute('aria-hidden'), null);
});

test('setReflectionQuoteHostVisible hides host and honours custom fade', () => {
  const h = host();
  setReflectionQuoteHostVisible(h, false, { fadeMs: 120 });
  assert.equal(h.style.transition, 'opacity 120ms ease');
  assert.equal(h.style.opacity, '0');
  assert.equal(h.style.pointerEvents, 'none');
  assert.equal(h.hidden, true);
  assert.equal(h.style.display, 'none');
  assert.equal(h.getAttribute('aria-hidden'), 'true');
});

test('setReflectionQuoteHostVisible coerces truthy / falsy visibility', () => {
  const h = host();
  setReflectionQuoteHostVisible(h, 0, {});
  assert.equal(h.hidden, true);
  setReflectionQuoteHostVisible(h, 'yes');
  assert.equal(h.hidden, false);
  setReflectionQuoteHostVisible(h, false, { fadeMs: 0 });
  assert.equal(h.style.transition, 'opacity 0ms ease');
});
