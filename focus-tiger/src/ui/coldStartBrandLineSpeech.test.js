/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Cold-start cover brand line spoken by Yin (PO Armstrong 2026-12-21):
// first automatic open with the cover visible speaks; Skip / Continue / close
// stop; manual ? replay never speaks; Voice announcements off still speaks;
// TTS unavailable is silent.

import assert from 'node:assert/strict';
import test from 'node:test';
import { installDom, flush } from './whySamatiaDeckYieldOpenPanels.test.js';
import { WhySamatiaDeckUI, COVER_CLEAR_BACKDROP_CLASS } from './WhySamatiaDeckUI.js';
import { WHY_SAMATIA_COVER_CONTINUE_DELAY_MS } from '../core/whySamatiaDeckActions.js';
import {
  COLD_START_BRAND_LINE_EN,
  createColdStartBrandLineSpeech,
  isColdStartBrandLineSpeechAvailable
} from '../core/coldStartBrandLineSpeech.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

function fakeSpeech() {
  const calls = [];
  return {
    calls,
    start() { calls.push('start'); },
    stop() { calls.push('stop'); }
  };
}

function setup(extra = {}) {
  const env = installDom();
  const speech = fakeSpeech();
  const ui = new WhySamatiaDeckUI(env.doc.body, {
    storage: memoryStorage(),
    sessionStorage: null,
    brandLineSpeech: speech,
    ...extra
  });
  return { env, speech, ui };
}

function addPanel(doc, id) {
  const p = doc.createElement('div');
  p.id = id;
  doc.body.appendChild(p);
  return p;
}

test('first auto-open with the cover visible speaks the brand line', () => {
  const { env, speech, ui } = setup();
  try {
    ui.open();
    assert.equal(ui.isOnCover(), true);
    assert.deepEqual(speech.calls, ['start']);
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('Skip on the cover stops the brand line', () => {
  const { env, speech, ui } = setup();
  try {
    ui.open();
    ui.skipBtn.click();
    assert.equal(ui.isOpen(), false);
    assert.equal(speech.calls[0], 'start');
    assert.ok(speech.calls.includes('stop'));
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('Escape on the cover closes and stops the brand line', () => {
  const { env, speech, ui } = setup();
  try {
    ui.open();
    for (const fn of env.doc.listeners.get('keydown') || []) fn({ key: 'Escape', preventDefault() {} });
    assert.equal(ui.isOpen(), false);
    assert.ok(speech.calls.includes('stop'));
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('Continue off the cover stops the brand line', async () => {
  const { env, speech, ui } = setup();
  try {
    ui.open();
    await wait(WHY_SAMATIA_COVER_CONTINUE_DELAY_MS + 150);
    ui.coverContinueBtn.click();
    assert.equal(ui.isOnCover(), false);
    assert.deepEqual(speech.calls, ['start', 'stop']);
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('manual ? → Why Samatia replay has no cover and never speaks', () => {
  const { env, speech, ui } = setup();
  try {
    ui.open({ manual: true });
    assert.equal(ui.isOnCover(), false);
    ui.close();
    assert.ok(!speech.calls.includes('start'));
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('cover hidden behind a competing panel does not speak until restored; restore speaks once', async () => {
  const { env, speech, ui } = setup();
  const panel = addPanel(env.doc, 'help-center');
  panel.setAttribute('aria-modal', 'true');
  try {
    ui.open();
    await flush();
    assert.equal(ui.isYielded(), true);
    assert.ok(!speech.calls.includes('start'), 'not spoken while cover is hidden');
    panel.remove();
    await flush();
    assert.equal(ui.isYielded(), false);
    assert.deepEqual(speech.calls, ['start']);
  } finally {
    ui.destroy();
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
  return {
    globalObj: { desktopShell: { isDesktop: true, systemTts } },
    spoken,
    stops: () => stops
  };
}

test('module speaks the English line through the macOS bridge regardless of Voice announcements', async () => {
  const shell = macShell({ gate: { ok: true, gatePassed: true } });
  // Voice announcements preference off in storage must not matter: the module never reads it.
  shell.globalObj.localStorage = memoryStorage({ 'focus-tiger.system-tts-announcements': '0' });
  const s = createColdStartBrandLineSpeech({ globalObj: shell.globalObj, getText: () => 'What Makes Us Human Is Still Within Us.' });
  s.start();
  await wait(10);
  assert.equal(shell.spoken.length, 1);
  assert.equal(shell.spoken[0].text, COLD_START_BRAND_LINE_EN);
  assert.equal(shell.spoken[0].locale, 'en-US');
  assert.equal(s.isActive(), true);
  s.stop();
  assert.equal(shell.stops() >= 1, true);
  assert.equal(s.isActive(), false);
});

test('module does not speak on web (no desktop bridge) and does not fall back to web speech', () => {
  let webSpoken = 0;
  const web = {
    speechSynthesis: { cancel() {}, speak() { webSpoken += 1; } },
    SpeechSynthesisUtterance: function () {}
  };
  assert.equal(isColdStartBrandLineSpeechAvailable(web), false);
  const s = createColdStartBrandLineSpeech({ globalObj: web });
  s.start();
  s.stop();
  assert.equal(webSpoken, 0);
});

test('module stays silent when the macOS gate reports no voice', async () => {
  const shell = macShell({ gate: { ok: true, gatePassed: false } });
  const s = createColdStartBrandLineSpeech({ globalObj: shell.globalObj });
  s.start();
  await wait(10);
  assert.equal(shell.spoken.length, 0);
});

test('stop before the async gate resolves cancels the pending speech', async () => {
  const shell = macShell({ gate: { ok: true, gatePassed: true } });
  const s = createColdStartBrandLineSpeech({ globalObj: shell.globalObj });
  s.start();
  s.stop();
  await wait(10);
  assert.equal(shell.spoken.length, 0);
});

test('deck open/close does not throw or log when TTS is unavailable', () => {
  const env = installDom();
  const errors = [];
  const origError = console.error;
  const origWarn = console.warn;
  console.error = (...a) => errors.push(a);
  console.warn = (...a) => errors.push(a);
  const ui = new WhySamatiaDeckUI(env.doc.body, { storage: memoryStorage(), sessionStorage: null });
  try {
    ui.open();
    assert.equal(ui.isOnCover(), true);
    ui.skipBtn.click();
    ui.open({ manual: true });
    ui.close();
    assert.deepEqual(errors, []);
  } finally {
    console.error = origError;
    console.warn = origWarn;
    ui.destroy();
    env.restore();
  }
});

test('a throwing speech controller never breaks the deck', () => {
  const { env, ui } = setup({
    brandLineSpeech: { start() { throw new Error('boom'); }, stop() { throw new Error('boom'); } }
  });
  try {
    assert.doesNotThrow(() => ui.open());
    assert.doesNotThrow(() => ui.skipBtn.click());
  } finally {
    ui.destroy();
    env.restore();
  }
});

// PO 2026-12-21: Yin must stay clear (no full-screen frosted glass) while speaking.
test('speaking cold-start cover drops the backdrop blur; booklet pages keep it', async () => {
  const { env, ui } = setup();
  try {
    ui.open();
    assert.equal(ui.isOnCover(), true);
    assert.equal(ui.backdrop.classList.contains(COVER_CLEAR_BACKDROP_CLASS), true);
    await wait(WHY_SAMATIA_COVER_CONTINUE_DELAY_MS + 150);
    ui.coverContinueBtn.click();
    assert.equal(ui.isOnCover(), false);
    assert.equal(ui.backdrop.classList.contains(COVER_CLEAR_BACKDROP_CLASS), false);
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('manual ? replay (no cover) keeps the shared backdrop blur', () => {
  const { env, ui } = setup();
  try {
    ui.open({ manual: true });
    assert.equal(ui.backdrop.classList.contains(COVER_CLEAR_BACKDROP_CLASS), false);
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('cover-clear rule only targets this deck backdrop and removes blur', () => {
  const env = installDom();
  try {
    const ui = new WhySamatiaDeckUI(env.doc.body, { storage: memoryStorage(), sessionStorage: null });
    const css = env.doc.getElementById('why-samatia-deck-styles-v1')?.textContent || '';
    assert.match(css, /#why-samatia-deck-backdrop\.why-samatia-deck-backdrop--cover-clear \{\s*backdrop-filter: none;/);
    ui.destroy();
  } finally {
    env.restore();
  }
});
