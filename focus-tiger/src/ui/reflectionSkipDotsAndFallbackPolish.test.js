/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Testie T2 P2-1: the three faint dots left of Skip on the Reflection card are
// the intentional three-step progress indicator (one dot per question). They
// stay decorative (aria-hidden, not focusable, no text), leave with Skip on the
// Daily Wisdom landing, and the observation line never shows raw technical
// error text. Escape / Skip close paths pop the shared Escape layer.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  TigerReflectionMoment,
  reflectionObservationLooksTechnical
} from './TigerReflectionMoment.js';
import {
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests,
  dispatchOverlayEscape
} from '../core/overlayEscapeStack.js';
import { pickReflectionCompanionCorpusText } from '../core/reflectionCompanionValidation.js';
import { setLocale } from '../locales/i18n.js';

const SRC = readFileSync(new URL('./TigerReflectionMoment.js', import.meta.url), 'utf8');

function dotsBlock() {
  const start = SRC.indexOf("dots.dataset.testid = 'reflection-step-dots'");
  assert.ok(start > 0, 'step dots host is tagged');
  return SRC.slice(start - 400, start + 900);
}

test('step dots left of Skip are the intentional 3-step progress indicator, decorative and inert', () => {
  const block = dotsBlock();
  assert.match(block, /dots\.setAttribute\('aria-hidden', 'true'\)/);
  assert.match(block, /dot\.setAttribute\('aria-hidden', 'true'\)/);
  assert.match(block, /pointer-events:none/);
  assert.match(block, /flex:0 0 auto/);
  // Spans only: no button, no tabindex, no text.
  assert.doesNotMatch(block, /tabindex|tabIndex/);
  assert.doesNotMatch(block, /dots\.textContent|dot\.textContent/);
  assert.match(SRC, /document\.createElement\('span'\)/);
  // One dot per question, current step darker.
  assert.match(SRC, /this\.dotEls = this\._questionKeys\(\)\.map/);
  assert.match(SRC, /i === this\.flow\.stepIndex[\s\S]{0,80}rgba\(139,115,85,\.6\)/);
});

test('wisdom landing hides the step dots together with Skip', () => {
  const fn = SRC.slice(SRC.indexOf('_syncWisdomHoldFooter() {'));
  const body = fn.slice(0, fn.indexOf('_syncHealthShortcutButton'));
  assert.match(body, /this\.skipBtn\.hidden = wisdom/);
  assert.match(body, /this\.dotHostEl\.hidden = wisdom/);
  assert.match(body, /this\.dotHostEl\.style\.display = wisdom \? 'none' : 'flex'/);
});

test('technical observation text is detected; gentle observation copy is kept', () => {
  const technical = [
    'Error: generate failed',
    'TypeError: Cannot read properties of undefined',
    'IPC channel closed',
    'Request timeout',
    'The model timed out',
    'Error\n    at generate (companion.js:12:3)',
    'stack trace follows'
  ];
  for (const s of technical) {
    assert.equal(reflectionObservationLooksTechnical(s), true, s);
  }
  for (const locale of ['en', 'zh', 'ja']) {
    for (const safety of [false, true]) {
      const line = pickReflectionCompanionCorpusText({ safety, locale });
      assert.equal(reflectionObservationLooksTechnical(line), false, locale + ': ' + line);
    }
  }
  assert.equal(reflectionObservationLooksTechnical('You noticed the breath slowing.'), false);
  assert.equal(reflectionObservationLooksTechnical(''), false);
});

function observationHost(overrides = {}) {
  const m = Object.create(TigerReflectionMoment.prototype);
  m.companionObservationEl = { hidden: true, textContent: '', dataset: {}, style: {} };
  m.companionInviteBtn = null;
  m.companionColdStartHintEl = null;
  m.flow = {};
  m.root = {};
  m._awaitingWisdomHold = false;
  m._reflectionCompanionSettled = false;
  m._yinSpokenObservation = null;
  m._yinSpeech = { start() {}, stop() {} };
  m._setReflectionColdStartHintVisible = () => {};
  m._setCompanionSlotVisible = (el, on) => {
    if (el) el.hidden = !on;
  };
  Object.assign(m, overrides);
  return m;
}

test('a technical generated observation is replaced by the gentle fixed line', () => {
  setLocale('en');
  const m = observationHost();
  m._showReflectionCompanionObservation({
    text: 'Error: IPC timeout',
    source: 'generate'
  });
  const shown = m.companionObservationEl.textContent;
  assert.equal(shown, pickReflectionCompanionCorpusText({ safety: false, locale: 'en' }));
  assert.doesNotMatch(shown, /Error:|IPC|timeout|TypeError/i);
  assert.equal(m.companionObservationEl.dataset.source, 'corpus_fallback');
});

test('a gentle generated observation is shown unchanged', () => {
  const m = observationHost();
  m._showReflectionCompanionObservation({
    text: 'You noticed the breath slowing.',
    source: 'generate'
  });
  assert.equal(m.companionObservationEl.textContent, 'You noticed the breath slowing.');
  assert.equal(m.companionObservationEl.dataset.source, 'generate');
});

test('a late observation after close or wisdom landing is not written', () => {
  const closed = observationHost({ flow: null });
  closed._showReflectionCompanionObservation({ text: 'Late line.', source: 'generate' });
  assert.equal(closed.companionObservationEl.textContent, '');

  const wisdom = observationHost({ _awaitingWisdomHold: true });
  wisdom._showReflectionCompanionObservation({ text: 'Late line.', source: 'generate' });
  assert.equal(wisdom.companionObservationEl.textContent, '');
});

test('generate rejection falls back without surfacing the rejection text', () => {
  assert.match(SRC, /generateResult = await companion\.generate\([\s\S]{0,400}\} catch \{\s*generateResult = \{ ok: false \};/);
  assert.doesNotMatch(SRC, /textContent\s*=\s*[^;]*(err|error)\??\.(message|stack)/);
});

test('Escape dismiss and finish both pop the Reflection Escape layer', () => {
  resetOverlayEscapeStackForTests();
  const m = Object.create(TigerReflectionMoment.prototype);
  m.flow = {
    abandonRest() {},
    getResult: () => ({}),
    hasAnyAnswer: () => false
  };
  m.root = null;
  m._awaitingLastEchoHold = false;
  m._awaitingWisdomHold = false;
  m._yinSpeech = { stop() {} };
  m._freeLocalAiTrialNotice = null;
  m._popEscapeLayer = () => {
    popped += 1;
  };
  let popped = 0;
  m._dismiss();
  assert.equal(m.flow, null);
  assert.ok(popped >= 1);
  assert.equal(m._popEscapeLayer, null);

  // Skip on the last question finishes through the same close path.
  assert.match(SRC, /_finish\(\) \{[\s\S]*?this\._popEscapeLayer\?\.\(\);\s*this\._popEscapeLayer = null;/);
  assert.match(SRC, /_teardownDom\(\) \{[\s\S]*?this\._popEscapeLayer\?\.\(\);\s*this\._popEscapeLayer = null;/);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
  resetOverlayEscapeStackForTests();
  void dispatchOverlayEscape;
});
