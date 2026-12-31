/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// U6b U6-10: on Mac widescreen the seasonal line (#seasonal-theme-whisper) sets
// #in-app-reminder-banner to visibility:hidden while it is on screen. A
// return-after-gap welcome that tried to show meanwhile was silently retracted
// and never came back. It must wait for the line and then show + mark shown.

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { installDom } from './whySamatiaDeckYieldOpenPanels.test.js';
import {
  InAppReminderBannerUI,
  isSeasonalWhisperCoveringReminderBanner
} from './InAppReminderBannerUI.js';

if (typeof globalThis.requestAnimationFrame !== 'function') globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
const raf = () => new Promise((r) => globalThis.requestAnimationFrame(r));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MARK = 'focus-tiger.return-after-gap-welcome-shown.v1';
const GREETING = 'RETURN_AFTER_GAP_WELCOME';

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
const SEEN = { 'focus-tiger.cold-start-goal-seen.v1': '1', 'focus-tiger.five-moments-compass-seen.v1': '1' };

function fakeSpeech() {
  const calls = [];
  return { calls, start(t) { calls.push(['start', t]); }, stop() { calls.push(['stop']); } };
}
const starts = (s) => s.calls.filter((c) => c[0] === 'start');

/** Seasonal line; while it has is-visible the wide CSS hides the banner. */
function addWhisper(doc, { visible = true } = {}) {
  const el = doc.createElement('div');
  el.id = 'seasonal-theme-whisper';
  doc.body.appendChild(el);
  if (visible) el.classList.add('is-visible');
  return el;
}

function whisperUp(doc) {
  const w = doc.getElementById('seasonal-theme-whisper');
  return Boolean(w && w.isConnected !== false && w.classList.contains('is-visible'));
}

async function withEnv({ wide = true, storage = memStorage(SEEN) } = {}, fn) {
  const env = installDom();
  // Emulate computed style: banner is visibility:hidden while the wide
  // seasonal line is up (SeasonalThemeChromeUI @media (min-width: 900px)).
  env.doc.defaultView = {
    getComputedStyle: (el) => ({
      visibility: el.id === 'in-app-reminder-banner' && wide && whisperUp(env.doc) ? 'hidden' : 'visible',
      display: 'block'
    })
  };
  const prevLs = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  const prevWidth = globalThis.innerWidth;
  globalThis.innerWidth = wide ? 1280 : 420;
  globalThis.__practiceDaysStore = { getPracticedDateKeys: () => ['2026-12-10'] };
  const speech = fakeSpeech();
  const ui = new InAppReminderBannerUI(env.doc.body, { yinSpeech: speech });
  try {
    await fn({ env, ui, speech, storage });
  } finally {
    ui.dispose();
    delete globalThis.__practiceDaysStore;
    globalThis.innerWidth = prevWidth;
    if (prevLs) Object.defineProperty(globalThis, 'localStorage', prevLs); else delete globalThis.localStorage;
    env.restore();
  }
}

test('wide CSS rule: seasonal line hides the reminder banner with visibility:hidden', () => {
  const src = readFileSync(new URL('./SeasonalThemeChromeUI.js', import.meta.url), 'utf8');
  assert.match(src, /@media \(min-width: 900px\) \{\s*body:has\(#\$\{WHISPER_ID\}\.is-visible\) #in-app-reminder-banner,[\s\S]*?visibility: hidden !important;/);
});

test("SC-03: no seasonal line and no automatic welcome", async () => {
  // async
  await withEnv({}, async ({ env, ui, speech, storage }) => {
    for (const key of [undefined, 'reminder.gentle_waiting', 'RETURN_AFTER_GAP_WELCOME']) {
      ui.show(...(key === undefined ? [] : [key]));
      await raf(); await raf();
      assert.equal(ui.isVisible(), false);
      assert.equal(ui.element.hidden, true);
      assert.equal(ui.messageEl.textContent, '');
    }

    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.element.hidden, true);
    assert.equal(starts(speech).length, 0);
    assert.equal(ui._coldStartHoldTimer, null);
    assert.equal(ui._seasonalWhisperHoldTimer, null);
    assert.equal(ui._emailPromptHoldTimer, null);
    assert.equal(storage.getItem(MARK), null);
    ui.hide({ immediate: true });
    assert.equal(ui.element.hidden, true);
    ui.show('reminder.daily_blurb');
    await raf(); await raf();
    assert.equal(ui.isVisible(), true, 'other banner messages remain available');
    ui.show('RETURN_AFTER_GAP_WELCOME');
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.element.hidden, true);
  });
});

test("SC-03: seasonal line ending does not reveal a retired welcome", async () => {
  // async
  await withEnv({}, async ({ env, ui, speech, storage }) => {
    const whisper = addWhisper(env.doc);
    for (const key of [undefined, 'reminder.gentle_waiting', 'RETURN_AFTER_GAP_WELCOME']) {
      ui.show(...(key === undefined ? [] : [key]));
      await raf(); await raf();
      assert.equal(ui.isVisible(), false);
      assert.equal(ui.element.hidden, true);
      assert.equal(ui.messageEl.textContent, '');
    }
    whisper.classList.remove('is-visible');
    await wait(300);
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.element.hidden, true);
    assert.equal(starts(speech).length, 0);
    assert.equal(ui._coldStartHoldTimer, null);
    assert.equal(ui._seasonalWhisperHoldTimer, null);
    assert.equal(ui._emailPromptHoldTimer, null);
    assert.equal(storage.getItem(MARK), null);
    ui.hide({ immediate: true });
    assert.equal(ui.element.hidden, true);
    ui.show('reminder.daily_blurb');
    await raf(); await raf();
    assert.equal(ui.isVisible(), true, 'other banner messages remain available');
    ui.show('RETURN_AFTER_GAP_WELCOME');
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.element.hidden, true);
  });
});

test("SC-03: removing the seasonal line keeps the home stage clear", async () => {
  // async
  await withEnv({}, async ({ env, ui, speech, storage }) => {
    const whisper = addWhisper(env.doc);
    for (const key of [undefined, 'reminder.gentle_waiting', 'RETURN_AFTER_GAP_WELCOME']) {
      ui.show(...(key === undefined ? [] : [key]));
      await raf(); await raf();
      assert.equal(ui.isVisible(), false);
      assert.equal(ui.element.hidden, true);
      assert.equal(ui.messageEl.textContent, '');
    }
    whisper.remove();
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.element.hidden, true);
    assert.equal(starts(speech).length, 0);
    assert.equal(ui._coldStartHoldTimer, null);
    assert.equal(ui._seasonalWhisperHoldTimer, null);
    assert.equal(ui._emailPromptHoldTimer, null);
    assert.equal(storage.getItem(MARK), null);
    ui.hide({ immediate: true });
    assert.equal(ui.element.hidden, true);
    ui.show('reminder.daily_blurb');
    await raf(); await raf();
    assert.equal(ui.isVisible(), true, 'other banner messages remain available');
    ui.show('RETURN_AFTER_GAP_WELCOME');
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.element.hidden, true);
  });
});

test("SC-03: external hide leaves no delayed welcome", async () => {
  // async
  await withEnv({}, async ({ env, ui, speech, storage }) => {
    const whisper = addWhisper(env.doc);
    for (const key of [undefined, 'reminder.gentle_waiting', 'RETURN_AFTER_GAP_WELCOME']) {
      ui.show(...(key === undefined ? [] : [key]));
      await raf(); await raf();
      assert.equal(ui.isVisible(), false);
      assert.equal(ui.element.hidden, true);
      assert.equal(ui.messageEl.textContent, '');
    }
    ui.hide({ silent: true });
    whisper.remove();
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.element.hidden, true);
    assert.equal(starts(speech).length, 0);
    assert.equal(ui._coldStartHoldTimer, null);
    assert.equal(ui._seasonalWhisperHoldTimer, null);
    assert.equal(ui._emailPromptHoldTimer, null);
    assert.equal(storage.getItem(MARK), null);
    ui.hide({ immediate: true });
    assert.equal(ui.element.hidden, true);
    ui.show('reminder.daily_blurb');
    await raf(); await raf();
    assert.equal(ui.isVisible(), true, 'other banner messages remain available');
    ui.show('RETURN_AFTER_GAP_WELCOME');
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.element.hidden, true);
  });
});

test("SC-03: disposal during a seasonal line leaves no timer", async () => {
  // async
  await withEnv({}, async ({ env, ui, speech, storage }) => {
    addWhisper(env.doc);
    for (const key of [undefined, 'reminder.gentle_waiting', 'RETURN_AFTER_GAP_WELCOME']) {
      ui.show(...(key === undefined ? [] : [key]));
      await raf(); await raf();
      assert.equal(ui.isVisible(), false);
      assert.equal(ui.element.hidden, true);
      assert.equal(ui.messageEl.textContent, '');
    }

    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.element.hidden, true);
    assert.equal(starts(speech).length, 0);
    assert.equal(ui._coldStartHoldTimer, null);
    assert.equal(ui._seasonalWhisperHoldTimer, null);
    assert.equal(ui._emailPromptHoldTimer, null);
    assert.equal(storage.getItem(MARK), null);
    ui.dispose();
    assert.equal(ui.element.parentNode, null);
  });
});

test("SC-03: narrow viewport also stays free of automatic welcomes", async () => {
  // async
  await withEnv({ wide: false }, async ({ env, ui, speech, storage }) => {
    addWhisper(env.doc);
    assert.equal(isSeasonalWhisperCoveringReminderBanner(env.doc, globalThis), false);
    for (const key of [undefined, 'reminder.gentle_waiting', 'RETURN_AFTER_GAP_WELCOME']) {
      ui.show(...(key === undefined ? [] : [key]));
      await raf(); await raf();
      assert.equal(ui.isVisible(), false);
      assert.equal(ui.element.hidden, true);
      assert.equal(ui.messageEl.textContent, '');
    }

    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.element.hidden, true);
    assert.equal(starts(speech).length, 0);
    assert.equal(ui._coldStartHoldTimer, null);
    assert.equal(ui._seasonalWhisperHoldTimer, null);
    assert.equal(ui._emailPromptHoldTimer, null);
    assert.equal(storage.getItem(MARK), null);
    ui.hide({ immediate: true });
    assert.equal(ui.element.hidden, true);
    ui.show('reminder.daily_blurb');
    await raf(); await raf();
    assert.equal(ui.isVisible(), true, 'other banner messages remain available');
    ui.show('RETURN_AFTER_GAP_WELCOME');
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.element.hidden, true);
  });
});

test('other reminder banner hidden by the seasonal line also returns after it leaves', async () => {
  await withEnv({}, async ({ env, ui }) => {
    const whisper = addWhisper(env.doc);
    ui.show();
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    ui.show('reminder.daily_blurb');
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    whisper.classList.remove('is-visible');
    await wait(400);
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
  });
});

test('hidden for another reason (no seasonal line) keeps the old silent retract, no wait', async () => {
  await withEnv({}, async ({ env, ui }) => {
    env.doc.defaultView.getComputedStyle = () => ({ visibility: 'hidden', display: 'block' });
    ui.show(GREETING);
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    assert.equal(ui._seasonalWhisperHoldTimer, null);
  });
});
