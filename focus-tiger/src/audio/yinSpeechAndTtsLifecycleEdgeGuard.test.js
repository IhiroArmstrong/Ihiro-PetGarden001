/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// test/audio-chimes-and-tts-edge-guard: Yin required-line / cold-start brand-line
// speech must not cut off other speech once their own line ended, plus
// speakSystemTts / guided meditation boundary locks.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createYinRequiredLineSpeech } from '../core/yinRequiredLineSpeech.js';
import { createColdStartBrandLineSpeech } from '../core/coldStartBrandLineSpeech.js';
import {
  speakSystemTts,
  stopSystemTts,
  mapLocaleToTtsLocale,
  resetSystemTtsLifecycleForTests,
  subscribeSystemTtsLifecycle
} from '../core/systemTtsBridge.js';
import { speakGuidedMeditationSentence } from '../core/guidedMeditationSpeech.js';
import { SYSTEM_TTS_PREF_STORAGE_KEY } from '../core/systemTtsPreference.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Desktop bridge whose speak stays pending until resolved by the test. */
function pendingShell() {
  const spoken = [];
  const pending = [];
  let stops = 0;
  const systemTts = {
    speak: (p) => {
      spoken.push(p);
      return new Promise((resolve) => pending.push(resolve));
    },
    stop: async () => {
      stops += 1;
      return { ok: true };
    }
  };
  return {
    globalObj: { desktopShell: { isDesktop: true, systemTts } },
    spoken,
    stops: () => stops,
    finishLast: (result = { ok: true }) => pending.pop()?.(result)
  };
}

test.beforeEach(() => resetSystemTtsLifecycleForTests());

test('Yin greeting: stop while still speaking stops the line', async () => {
  const shell = pendingShell();
  const s = createYinRequiredLineSpeech({ globalObj: shell.globalObj, getLocale: () => 'en' });
  s.start('Welcome back.');
  await wait(5);
  const before = shell.stops();
  s.stop();
  await wait(5);
  assert.equal(shell.stops(), before + 1);
  assert.equal(s.isActive(), false);
});

test('Yin greeting: after the line ended naturally, a later stop does not cut off newer speech', async () => {
  const shell = pendingShell();
  const s = createYinRequiredLineSpeech({ globalObj: shell.globalObj, getLocale: () => 'ja' });
  s.start('おかえりなさい。');
  await wait(5);
  assert.equal(shell.spoken.length, 1);
  assert.equal(shell.spoken[0].locale, 'ja-JP');
  shell.finishLast();
  await wait(5);
  speakSystemTts({ text: 'Confide reply', locale: 'en', globalObj: shell.globalObj });
  await wait(5);
  const before = shell.stops();
  s.stop();
  await wait(5);
  assert.equal(shell.stops(), before, 'banner hide after greeting ended must not stop the Confide reply');
});

test('Yin greeting: after a newer line superseded it, a later stop does not cut off that line', async () => {
  const shell = pendingShell();
  const s = createYinRequiredLineSpeech({ globalObj: shell.globalObj, getLocale: () => 'en' });
  s.start('Hello.');
  await wait(5);
  speakSystemTts({ text: 'Confide reply', locale: 'en', globalObj: shell.globalObj });
  await wait(5);
  const before = shell.stops();
  s.stop();
  s.stop();
  await wait(5);
  assert.equal(shell.stops(), before);
});

test('Yin greeting: errored line counts as ended', async () => {
  const shell = pendingShell();
  const s = createYinRequiredLineSpeech({ globalObj: shell.globalObj, getLocale: () => 'en' });
  s.start('Hello.');
  await wait(5);
  shell.finishLast({ ok: false });
  await wait(5);
  const before = shell.stops();
  s.stop();
  await wait(5);
  assert.equal(shell.stops(), before);
});

test('Yin greeting: empty / whitespace text never speaks; stop without start is silent', async () => {
  const shell = pendingShell();
  const s = createYinRequiredLineSpeech({ globalObj: shell.globalObj, getLocale: () => 'en' });
  s.start('');
  s.start('   ');
  s.start(null);
  await wait(5);
  assert.equal(shell.spoken.length, 0);
  s.stop();
  await wait(5);
  assert.equal(shell.stops(), 0);
});

test('cold-start brand line: stop while speaking stops; stop after natural end does not stop newer speech', async () => {
  const a = pendingShell();
  const s1 = createColdStartBrandLineSpeech({ globalObj: a.globalObj });
  s1.start();
  await wait(5);
  let before = a.stops();
  s1.stop();
  await wait(5);
  assert.equal(a.stops(), before + 1);

  resetSystemTtsLifecycleForTests();
  const b = pendingShell();
  const s2 = createColdStartBrandLineSpeech({ globalObj: b.globalObj });
  s2.start();
  await wait(5);
  assert.equal(b.spoken.length, 1);
  b.finishLast();
  await wait(5);
  speakSystemTts({ text: 'Welcome back.', locale: 'en', globalObj: b.globalObj });
  await wait(5);
  before = b.stops();
  s2.stop();
  await wait(5);
  assert.equal(b.stops(), before);
});

test('mapLocaleToTtsLocale maps ja* to ja-JP and everything else to en-US', () => {
  assert.equal(mapLocaleToTtsLocale('ja'), 'ja-JP');
  assert.equal(mapLocaleToTtsLocale('ja-JP'), 'ja-JP');
  assert.equal(mapLocaleToTtsLocale('JA'), 'ja-JP');
  for (const l of ['en', 'zh', '', null, undefined]) assert.equal(mapLocaleToTtsLocale(l), 'en-US');
});

test('speakSystemTts: empty text is not dispatched; missing speech APIs return false; throwing APIs are caught', () => {
  assert.equal(speakSystemTts({ text: '   ', globalObj: {} }), false);
  assert.equal(speakSystemTts({ text: 'hi', globalObj: {} }), false);
  const throwing = {
    speechSynthesis: {
      cancel() {
        throw new Error('cancel boom');
      },
      speak() {}
    },
    SpeechSynthesisUtterance: function () {}
  };
  assert.equal(speakSystemTts({ text: 'hi', globalObj: throwing }), false);
  assert.equal(stopSystemTts({}), false);
  assert.equal(stopSystemTts(throwing), false);
});

test('speakSystemTts web: newest wins cancels previous, rate only applied when finite, lifecycle ends once', () => {
  const events = [];
  const off = subscribeSystemTtsLifecycle((e) => events.push(e.type));
  let cancels = 0;
  const made = [];
  const g = {
    speechSynthesis: { cancel() { cancels += 1; }, speak() {} },
    SpeechSynthesisUtterance: function (t) {
      this.text = t;
      made.push(this);
    }
  };
  assert.equal(speakSystemTts({ text: 'one', locale: 'ja', globalObj: g, rate: NaN }), true);
  assert.equal(made[0].lang, 'ja-JP');
  assert.equal(made[0].rate, undefined);
  assert.equal(speakSystemTts({ text: 'two', globalObj: g, rate: 0.75 }), true);
  assert.equal(made[1].rate, 0.75);
  assert.equal(cancels, 2);
  made[0].onend?.();
  made[1].onend?.();
  made[1].onend?.();
  off();
  assert.deepEqual(events, ['speaking', 'stopped', 'speaking', 'done']);
});

test('guided meditation speech: blank text and Voice-off storage never dispatch', () => {
  const spoken = [];
  const g = {
    speechSynthesis: { cancel() {}, speak(u) { spoken.push(u); } },
    SpeechSynthesisUtterance: function (t) { this.text = t; }
  };
  const on = { getItem: (k) => (k === SYSTEM_TTS_PREF_STORAGE_KEY ? JSON.stringify({ announcementsEnabled: true }) : null) };
  const off = { getItem: () => JSON.stringify({ announcementsEnabled: false }) };
  assert.equal(speakGuidedMeditationSentence({ text: '  ', storage: on, globalObj: g }), false);
  assert.equal(speakGuidedMeditationSentence({ text: 'Breathe in.', storage: off, globalObj: g }), false);
  assert.equal(spoken.length, 0);
  assert.equal(speakGuidedMeditationSentence({ text: 'Breathe in.', storage: on, globalObj: g }), true);
  assert.equal(spoken.length, 1);
});
