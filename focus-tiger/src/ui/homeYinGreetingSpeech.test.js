/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Home Yin greeting banner (four tiers incl. return-after-gap welcome) spoken by
// Yin (PO Armstrong 2026-12-21).

import assert from 'node:assert/strict';
import test from 'node:test';
import { installDom } from './whySamatiaDeckYieldOpenPanels.test.js';
import { InAppReminderBannerUI } from './InAppReminderBannerUI.js';
import {
  createYinRequiredLineSpeech,
  isYinRequiredLineSpeechAvailable
} from '../core/yinRequiredLineSpeech.js';
import {
  HOME_YIN_GREETING_TIERS,
  applyHomeYinGreetingTierCopy
} from '../core/returnAfterGapWelcome.js';
import { REMINDER_GENTLE_WAITING_MESSAGE_KEY } from '../core/reminderPreference.js';

if (typeof globalThis.requestAnimationFrame !== "function") globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
const raf = () => new Promise((r) => globalThis.requestAnimationFrame(r));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function fakeSpeech() {
  const calls = [];
  return {
    calls,
    start(text) { calls.push(['start', text]); },
    stop() { calls.push(['stop']); }
  };
}

function setup() {
  const env = installDom();
  const speech = fakeSpeech();
  const ui = new InAppReminderBannerUI(env.doc.body, { yinSpeech: speech });
  return { env, speech, ui };
}

const starts = (s) => s.calls.filter((c) => c[0] === 'start');

test("SC-03: FIRST_VISIT greeting is neither shown nor spoken automatically", async () => {
  // async
  const { env, speech, ui } = setup();
  try {
    applyHomeYinGreetingTierCopy(HOME_YIN_GREETING_TIERS.FIRST_VISIT);
    ui.show('RETURN_AFTER_GAP_WELCOME');
    await raf(); await raf();
    assert.equal(starts(speech).length, 0);
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.element.hidden, true);
    assert.equal(ui.messageEl.textContent, '');
    ui.show('RETURN_AFTER_GAP_WELCOME');
    await raf(); await raf();
    assert.equal(starts(speech).length, 0);
    assert.equal(ui._coldStartHoldTimer, null);
  } finally {
    ui.dispose();
    env.restore();
  }
});

test("SC-03: RETURN_AFTER_GAP greeting is neither shown nor spoken automatically", async () => {
  // async
  const { env, speech, ui } = setup();
  try {
    applyHomeYinGreetingTierCopy(HOME_YIN_GREETING_TIERS.RETURN_AFTER_GAP);
    ui.show('RETURN_AFTER_GAP_WELCOME');
    await raf(); await raf();
    assert.equal(starts(speech).length, 0);
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.element.hidden, true);
    assert.equal(ui.messageEl.textContent, '');
    ui.show('RETURN_AFTER_GAP_WELCOME');
    await raf(); await raf();
    assert.equal(starts(speech).length, 0);
    assert.equal(ui._coldStartHoldTimer, null);
  } finally {
    ui.dispose();
    env.restore();
  }
});

test('hiding / dismissing the banner stops the greeting speech', async () => {
  const { env, speech, ui } = setup();
  try {
    ui.show('RETURN_AFTER_GAP_WELCOME');
    await raf(); await raf();
    ui.hide();
    assert.ok(speech.calls.some((c) => c[0] === 'stop'));
  } finally {
    ui.dispose();
    env.restore();
  }
});

test('other reminder banners do not make Yin speak', async () => {
  const { env, speech, ui } = setup();
  try {
    ui.show(REMINDER_GENTLE_WAITING_MESSAGE_KEY);
    await raf(); await raf();
    assert.equal(starts(speech).length, 0);
  } finally {
    ui.dispose();
    env.restore();
  }
});

test('banner never throws when TTS is unavailable', async () => {
  const env = installDom();
  const ui = new InAppReminderBannerUI(env.doc.body, {});
  try {
    ui.show('RETURN_AFTER_GAP_WELCOME');
    await raf(); await raf();
    ui.hide({ silent: true });
  } finally {
    ui.dispose();
    env.restore();
  }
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
  const s = createYinRequiredLineSpeech({ globalObj: shell.globalObj, getLocale: () => 'ja' });
  s.start('おかえり。');
  await wait(10);
  assert.equal(shell.spoken.length, 1);
  assert.equal(shell.spoken[0].text, 'おかえり。');
  assert.equal(shell.spoken[0].locale, 'ja-JP');
  s.stop();
  assert.equal(shell.stops() >= 1, true);
});

test('module is silent on web and never falls back to web speech', () => {
  let webSpoken = 0;
  const web = { speechSynthesis: { cancel() {}, speak() { webSpoken += 1; } }, SpeechSynthesisUtterance: function () {} };
  assert.equal(isYinRequiredLineSpeechAvailable(web), false);
  const s = createYinRequiredLineSpeech({ globalObj: web });
  s.start('Welcome.');
  s.stop();
  assert.equal(webSpoken, 0);
});

test('stop when this controller never spoke does not stop other speech', () => {
  const shell = macShell();
  const s = createYinRequiredLineSpeech({ globalObj: shell.globalObj });
  s.stop();
  assert.equal(shell.stops(), 0);
});

test('gate reporting no voice stays silent', async () => {
  const shell = macShell({ gate: { ok: true, gatePassed: false } });
  const s = createYinRequiredLineSpeech({ globalObj: shell.globalObj });
  s.start('Welcome.');
  await wait(10);
  assert.equal(shell.spoken.length, 0);
});
