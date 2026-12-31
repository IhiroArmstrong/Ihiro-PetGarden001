/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// First cold start: home Yin greeting waits for the cold-start cards (PO 2026-12-21).

import assert from 'node:assert/strict';
import test from 'node:test';
import { installDom } from './whySamatiaDeckYieldOpenPanels.test.js';
import { InAppReminderBannerUI } from './InAppReminderBannerUI.js';
import {
  isColdStartFirstCardVisible,
  shouldHoldHomeYinGreetingForColdStart
} from '../core/homeYinGreetingColdStartHold.js';

if (typeof globalThis.requestAnimationFrame !== 'function') globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
const raf = () => new Promise((r) => globalThis.requestAnimationFrame(r));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MARK = 'focus-tiger.return-after-gap-welcome-shown.v1';

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
const SEEN = { 'focus-tiger.cold-start-goal-seen.v1': '1', 'focus-tiger.five-moments-compass-seen.v1': '1' };

function fakeSpeech() {
  const calls = [];
  return { calls, start(t) { calls.push(['start', t]); }, stop() { calls.push(['stop']); } };
}

function addCard(doc, id) {
  const el = doc.createElement('div');
  el.id = id;
  doc.body.appendChild(el);
  el.classList.add('is-visible');
  return el;
}

async function withEnv(storage, fn) {
  const env = installDom();
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  const speech = fakeSpeech();
  const ui = new InAppReminderBannerUI(env.doc.body, { yinSpeech: speech });
  try {
    await fn({ env, ui, speech, storage });
  } finally {
    ui.dispose();
    if (prev) Object.defineProperty(globalThis, 'localStorage', prev); else delete globalThis.localStorage;
    env.restore();
  }
}

const starts = (s) => s.calls.filter((c) => c[0] === 'start');

test('hold predicate: visible first card or unseen cold-start cards hold; seen + none visible does not', async () => {
  await withEnv(memStorage(SEEN), async ({ env, storage }) => {
    assert.equal(shouldHoldHomeYinGreetingForColdStart({ doc: env.doc, storage }), false);
    const card = addCard(env.doc, 'why-samatia-deck-card');
    assert.equal(isColdStartFirstCardVisible(env.doc), true);
    card.hidden = true;
    assert.equal(isColdStartFirstCardVisible(env.doc), false);
  });
  await withEnv(memStorage(), async ({ env, storage }) => {
    assert.equal(shouldHoldHomeYinGreetingForColdStart({ doc: env.doc, storage }), true);
  });
});

test("SC-03: first cold start never shows a greeting before or after cards close", async () => {
  // async
  await withEnv(memStorage(), async ({ env, ui, speech, storage }) => {
    const cover = addCard(env.doc, 'why-samatia-deck-card');
    for (const key of [undefined, 'reminder.gentle_waiting', 'RETURN_AFTER_GAP_WELCOME']) {
      ui.show(...(key === undefined ? [] : [key]));
      await raf(); await raf();
      assert.equal(ui.isVisible(), false);
      assert.equal(ui.element.hidden, true);
      assert.equal(ui.messageEl.textContent, '');
    }
    cover.remove();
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

test("SC-03: cold-start card dismissal does not restore a retired greeting", async () => {
  // async
  await withEnv(memStorage(SEEN), async ({ env, ui, speech, storage }) => {
    const card = addCard(env.doc, 'five-moments-compass');
    for (const key of [undefined, 'reminder.gentle_waiting', 'RETURN_AFTER_GAP_WELCOME']) {
      ui.show(...(key === undefined ? [] : [key]));
      await raf(); await raf();
      assert.equal(ui.isVisible(), false);
      assert.equal(ui.element.hidden, true);
      assert.equal(ui.messageEl.textContent, '');
    }
    ui.hide({ silent: true });
    card.remove();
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

test("SC-03: returning users also see a clear home stage", async () => {
  // async
  await withEnv(memStorage(SEEN), async ({ env, ui, speech, storage }) => {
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

test('other reminder banners are not held by cold-start cards', async () => {
  await withEnv(memStorage(), async ({ env, ui }) => {
    addCard(env.doc, 'why-samatia-deck-card');
    ui.show();
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    ui.show('reminder.daily_blurb');
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
  });
});
