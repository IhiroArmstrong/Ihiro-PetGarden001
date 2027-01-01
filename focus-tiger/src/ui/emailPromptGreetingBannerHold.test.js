/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// R1-S10a P2: the email sit-complete (backup) prompt #email-journey-sit-complete-prompt
// covers the top strip and hides the home Yin greeting / reminder banner
// (InAppReminderBannerUI). Unlike the seasonal line, the banner was never kept
// owed, so the greeting was silently eaten. It must yield while the prompt is up
// and come back exactly once after the prompt closes or yields.

import assert from 'node:assert/strict';
import test from 'node:test';
import { installDom } from './whySamatiaDeckYieldOpenPanels.test.js';
import {
  InAppReminderBannerUI,
  isEmailJourneySitCompletePromptCoveringReminder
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

function addPrompt(doc) {
  const el = doc.createElement('div');
  el.id = 'email-journey-sit-complete-prompt';
  doc.body.appendChild(el);
  el.classList.add('is-visible');
  return el;
}

async function withEnv(fn, { storage = memStorage(SEEN) } = {}) {
  const env = installDom();
  const prevLs = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  const prevWidth = globalThis.innerWidth;
  globalThis.innerWidth = 1280;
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

test('covering helper: only a mounted, visible backup prompt counts', async () => {
  await withEnv(async ({ env }) => {
    assert.equal(isEmailJourneySitCompletePromptCoveringReminder(env.doc), false);
    const p = addPrompt(env.doc);
    assert.equal(isEmailJourneySitCompletePromptCoveringReminder(env.doc), true);
    p.classList.remove('is-visible');
    assert.equal(isEmailJourneySitCompletePromptCoveringReminder(env.doc), false);
  });
});

test("SC-03: no idle greeting appears while a backup prompt is open or after it closes", async () => {
  // async
  await withEnv(async ({ env, ui, speech, storage }) => {
    const p = addPrompt(env.doc);
    for (const key of [undefined, 'reminder.gentle_waiting', 'RETURN_AFTER_GAP_WELCOME']) {
      ui.show(...(key === undefined ? [] : [key]));
      await raf(); await raf();
      assert.equal(ui.isVisible(), false);
      assert.equal(ui.element.hidden, true);
      assert.equal(ui.messageEl.textContent, '');
    }
    p.remove();
    assert.equal(isEmailJourneySitCompletePromptCoveringReminder(env.doc), false);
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

test("SC-03: a backup prompt does not queue a retired greeting", async () => {
  // async
  await withEnv(async ({ env, ui, speech, storage }) => {
    const p = addPrompt(env.doc);
    for (const key of [undefined, 'reminder.gentle_waiting', 'RETURN_AFTER_GAP_WELCOME']) {
      ui.show(...(key === undefined ? [] : [key]));
      await raf(); await raf();
      assert.equal(ui.isVisible(), false);
      assert.equal(ui.element.hidden, true);
      assert.equal(ui.messageEl.textContent, '');
    }
    ui.hide({ silent: true });
    p.remove();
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

test("SC-03: removing a backup prompt leaves the home stage clear", async () => {
  // async
  await withEnv(async ({ env, ui, speech, storage }) => {
    const p = addPrompt(env.doc);
    for (const key of [undefined, 'reminder.gentle_waiting', 'RETURN_AFTER_GAP_WELCOME']) {
      ui.show(...(key === undefined ? [] : [key]));
      await raf(); await raf();
      assert.equal(ui.isVisible(), false);
      assert.equal(ui.element.hidden, true);
      assert.equal(ui.messageEl.textContent, '');
    }
    p.remove();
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

test("SC-03: external hide cancels any pending greeting", async () => {
  // async
  await withEnv(async ({ env, ui, speech, storage }) => {
    for (const key of [undefined, 'reminder.gentle_waiting', 'RETURN_AFTER_GAP_WELCOME']) {
      ui.show(...(key === undefined ? [] : [key]));
      await raf(); await raf();
      assert.equal(ui.isVisible(), false);
      assert.equal(ui.element.hidden, true);
      assert.equal(ui.messageEl.textContent, '');
    }
    ui.hide({ silent: true });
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

test('hide while nothing was owed and prompt up does not invent a banner', async () => {
  await withEnv(async ({ env, ui }) => {
    const p = addPrompt(env.doc);
    ui.hide({ silent: true });
    assert.equal(ui._emailPromptHoldTimer, null);
    p.remove();
    await wait(400);
    await raf();
    assert.equal(ui.isVisible(), false);
  });
});

test("SC-03: disposing the banner leaves no greeting timer", async () => {
  // async
  await withEnv(async ({ env, ui, speech, storage }) => {
    addPrompt(env.doc);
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

test("SC-03: home stays clear when no backup prompt is present", async () => {
  // async
  await withEnv(async ({ env, ui, speech, storage }) => {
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
