/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Reflection Companion observation line spoken by Yin (PO Armstrong 2026-12-21).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TigerReflectionMoment } from './TigerReflectionMoment.js';
import {
  createYinRequiredLineSpeech,
  isYinRequiredLineSpeechAvailable
} from '../core/yinRequiredLineSpeech.js';

const src = readFileSync(new URL('./TigerReflectionMoment.js', import.meta.url), 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function fakeMoment() {
  const calls = [];
  const m = Object.create(TigerReflectionMoment.prototype);
  m.companionObservationEl = { hidden: true, textContent: '', dataset: {}, style: {} };
  m.companionInviteBtn = null;
  m.flow = {};
  m.root = {};
  m._awaitingWisdomHold = false;
  m._yinSpokenObservation = null;
  m._yinSpeech = {
    start(t) { calls.push(['start', t]); },
    stop() { calls.push(['stop']); }
  };
  return { m, calls };
}

test('observation appearing on screen is spoken once with the on-screen text', () => {
  const { m, calls } = fakeMoment();
  m._showReflectionCompanionObservation({ text: 'You noticed the breath slowing.', source: 'fixed' });
  assert.deepEqual(calls, [['start', 'You noticed the breath slowing.']]);
  m._speakReflectionCompanionObservation();
  assert.equal(calls.length, 1);
});

test('fixed observation for unpaid users is spoken too; invite behaviour unchanged', () => {
  const { m, calls } = fakeMoment();
  m._showReflectionCompanionObservation({ text: 'A quiet noticing.', source: 'fixed' });
  assert.deepEqual(calls, [['start', 'A quiet noticing.']]);
  // Offer logic is untouched by this change.
  assert.match(src, /canOfferReflectionCompanionValidation\(\{ search, widthPx \}\)/);
});

test('leaving the observation screen (wisdom landing) stops speech', () => {
  const { m, calls } = fakeMoment();
  m._showReflectionCompanionObservation({ text: 'Line.', source: 'fixed' });
  m._stopYinSpeech();
  assert.deepEqual(calls.at(-1), ['stop']);
  assert.match(src, /_enterWisdomHold\(\) \{\n\s*this\._stopYinSpeech\(\);/);
  assert.match(src, /_finish\(\) \{\n\s*this\._stopYinSpeech\(\);/);
  assert.match(src, /_teardownDom\(\) \{\n\s*this\._stopYinSpeech\(\);/);
});

test('late observation after Reflection closed or moved on is not spoken', () => {
  const { m, calls } = fakeMoment();
  m.flow = null;
  m._showReflectionCompanionObservation({ text: 'Late.', source: 'generated' });
  assert.equal(calls.length, 0);
  const b = fakeMoment();
  b.m._awaitingWisdomHold = true;
  b.m._showReflectionCompanionObservation({ text: 'Late.', source: 'generated' });
  assert.equal(b.calls.length, 0);
});

test('speech failure never breaks showing the observation', () => {
  const { m } = fakeMoment();
  m._yinSpeech = { start() { throw new Error('x'); }, stop() { throw new Error('x'); } };
  assert.doesNotThrow(() => m._showReflectionCompanionObservation({ text: 'Ok.', source: 'fixed' }));
  assert.doesNotThrow(() => m._stopYinSpeech());
});

function macShell({ gate } = {}) {
  const spoken = [];
  let stops = 0;
  const systemTts = {
    speak: async (p) => { spoken.push(p); return { ok: true }; },
    stop: async () => { stops += 1; return { ok: true }; }
  };
  if (gate !== undefined) systemTts.getGate = async () => gate;
  return { globalObj: { desktopShell: { isDesktop: true, systemTts } }, spoken, stops: () => stops };
}

test('module speaks through macOS bridge regardless of Voice announcements', async () => {
  const shell = macShell({ gate: { ok: true, gatePassed: true } });
  shell.globalObj.localStorage = { getItem: () => '0' };
  const s = createYinRequiredLineSpeech({ globalObj: shell.globalObj, getLocale: () => 'en' });
  s.start('You noticed the breath slowing.');
  await wait(10);
  assert.equal(shell.spoken.length, 1);
  assert.equal(shell.spoken[0].locale, 'en-US');
  s.stop();
  assert.equal(shell.stops() >= 1, true);
});

test('module silent on web; stop without own speech leaves other speech alone; unavailable no throw', async () => {
  let webSpoken = 0;
  const web = { speechSynthesis: { cancel() {}, speak() { webSpoken += 1; } }, SpeechSynthesisUtterance: function () {} };
  assert.equal(isYinRequiredLineSpeechAvailable(web), false);
  const s = createYinRequiredLineSpeech({ globalObj: web });
  assert.doesNotThrow(() => { s.start('x'); s.stop(); });
  assert.equal(webSpoken, 0);
  const shell = macShell();
  createYinRequiredLineSpeech({ globalObj: shell.globalObj }).stop();
  assert.equal(shell.stops(), 0);
});
