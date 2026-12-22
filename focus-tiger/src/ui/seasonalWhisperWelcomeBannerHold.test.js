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

test('no seasonal line: return welcome shows at once, speaks and writes the shown marker', async () => {
  await withEnv({}, async ({ ui, speech, storage }) => {
    ui.show(GREETING);
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
    assert.equal(ui.element.hidden, false);
    assert.equal(starts(speech).length, 1);
    assert.ok(storage.getItem(MARK), 'shown marker written');
    assert.equal(ui._seasonalWhisperHoldTimer, null);
  });
});

test('wide + seasonal line up: welcome waits (not shown, not spoken, not marked) and shows after the line leaves', async () => {
  await withEnv({}, async ({ env, ui, speech, storage }) => {
    const whisper = addWhisper(env.doc);
    ui.show(GREETING);
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    assert.equal(starts(speech).length, 0);
    assert.equal(storage.getItem(MARK), null, 'not recorded as shown while hidden');
    assert.notEqual(ui._seasonalWhisperHoldTimer, null, 'waiting for the seasonal line');
    await wait(600);
    assert.equal(ui.isVisible(), false, 'still waiting while the line is up');
    // Line fades out: is-visible removed (element lingers ~360ms before removal).
    whisper.classList.remove('is-visible');
    await wait(400);
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
    assert.equal(ui.element.hidden, false);
    assert.equal(starts(speech).length, 1);
    assert.ok(storage.getItem(MARK), 'shown marker written once actually visible');
    assert.equal(ui._seasonalWhisperHoldTimer, null, 'poll stopped');
  });
});

test('wide + seasonal line dismissed early (removed): welcome returns', async () => {
  await withEnv({}, async ({ env, ui, storage }) => {
    const whisper = addWhisper(env.doc);
    ui.show(GREETING);
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    whisper.remove();
    await wait(400);
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
    assert.ok(storage.getItem(MARK));
  });
});

test('external hide while waiting (busy session / dismissed) cancels the wait; no late re-show', async () => {
  await withEnv({}, async ({ env, ui, storage }) => {
    const whisper = addWhisper(env.doc);
    ui.show(GREETING);
    await raf(); await raf();
    assert.notEqual(ui._seasonalWhisperHoldTimer, null);
    ui.hide({ silent: true });
    assert.equal(ui._seasonalWhisperHoldTimer, null);
    whisper.remove();
    await wait(400);
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    assert.equal(storage.getItem(MARK), null);
  });
});

test('dispose while waiting clears the poll timer', async () => {
  await withEnv({}, async ({ env, ui }) => {
    addWhisper(env.doc);
    ui.show(GREETING);
    await raf(); await raf();
    assert.notEqual(ui._seasonalWhisperHoldTimer, null);
    ui.dispose();
    assert.equal(ui._seasonalWhisperHoldTimer, null);
  });
});

test('narrow viewport: seasonal line does not hide the banner, welcome shows normally', async () => {
  await withEnv({ wide: false }, async ({ env, ui, storage }) => {
    addWhisper(env.doc);
    assert.equal(isSeasonalWhisperCoveringReminderBanner(env.doc, globalThis), false);
    ui.show(GREETING);
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
    assert.ok(storage.getItem(MARK));
    assert.equal(ui._seasonalWhisperHoldTimer, null);
  });
});

test('other reminder banner hidden by the seasonal line also returns after it leaves', async () => {
  await withEnv({}, async ({ env, ui }) => {
    const whisper = addWhisper(env.doc);
    ui.show();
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
