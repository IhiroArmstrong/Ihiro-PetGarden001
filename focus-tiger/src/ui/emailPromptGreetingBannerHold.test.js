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

test('prompt already up: greeting yields (not shown, not spoken, not marked) and returns once after close', async () => {
  await withEnv(async ({ env, ui, speech, storage }) => {
    const p = addPrompt(env.doc);
    ui.show(GREETING);
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    assert.equal(starts(speech).length, 0);
    assert.equal(storage.getItem(MARK), null);
    assert.notEqual(ui._emailPromptHoldTimer, null, 'owed while the prompt is up');
    // Repeated syncs while the prompt is up (busy → hide) keep it owed, no duplicates.
    ui.hide({ silent: true });
    ui.show(GREETING);
    await raf(); await raf();
    ui.hide({ silent: true });
    assert.notEqual(ui._emailPromptHoldTimer, null);
    await wait(600);
    assert.equal(ui.isVisible(), false, 'still waiting while the prompt is up');
    p.classList.remove('is-visible');
    await wait(400);
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
    assert.equal(ui.element.hidden, false);
    assert.equal(starts(speech).length, 1, 'spoken once');
    assert.ok(storage.getItem(MARK), 'marked shown once actually visible');
    assert.equal(ui._emailPromptHoldTimer, null, 'poll stopped');
    await wait(600);
    await raf();
    assert.equal(starts(speech).length, 1, 'no repeated replay');
    assert.equal(ui.isVisible(), true);
  });
});

test('prompt mounts over a shown greeting (prompt calls banner.hide): greeting returns after close and marker released meanwhile', async () => {
  await withEnv(async ({ env, ui, speech, storage }) => {
    ui.show(GREETING);
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
    assert.ok(storage.getItem(MARK));
    const p = addPrompt(env.doc);
    ui.hide({ silent: true });
    assert.equal(ui.isVisible(), false);
    assert.notEqual(ui._emailPromptHoldTimer, null, 'kept owed');
    assert.equal(storage.getItem(MARK), null, 'shown marker released so the close resync stays eligible');
    p.remove();
    await wait(400);
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
    assert.equal(starts(speech).length, 2, 'spoken again on the replay');
    assert.ok(storage.getItem(MARK));
    assert.equal(ui._emailPromptHoldTimer, null);
  });
});

test('prompt yields (root removed while logically held) also releases the owed greeting', async () => {
  await withEnv(async ({ env, ui }) => {
    const p = addPrompt(env.doc);
    ui.show();
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    p.remove();
    await wait(400);
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
  });
});

test('external hide while owed and prompt gone-path: hide with no prompt cancels the wait', async () => {
  await withEnv(async ({ env, ui, storage }) => {
    const p = addPrompt(env.doc);
    ui.show(GREETING);
    await raf(); await raf();
    assert.notEqual(ui._emailPromptHoldTimer, null);
    p.classList.remove('is-visible');
    ui.hide({ silent: true });
    assert.equal(ui._emailPromptHoldTimer, null);
    await wait(400);
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    assert.equal(storage.getItem(MARK), null);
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

test('dispose while owed clears the poll timer', async () => {
  await withEnv(async ({ env, ui }) => {
    addPrompt(env.doc);
    ui.show(GREETING);
    await raf(); await raf();
    assert.notEqual(ui._emailPromptHoldTimer, null);
    ui.dispose();
    assert.equal(ui._emailPromptHoldTimer, null);
  });
});

test('no prompt: greeting shows normally, no hold', async () => {
  await withEnv(async ({ ui, storage }) => {
    ui.show(GREETING);
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
    assert.ok(storage.getItem(MARK));
    assert.equal(ui._emailPromptHoldTimer, null);
  });
});
