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

test('first cold start: greeting is not shown, spoken or marked while the cover is up; shows and speaks after cards close', async () => {
  await withEnv(memStorage(), async ({ env, ui, speech, storage }) => {
    const cover = addCard(env.doc, 'why-samatia-deck-card');
    ui.show('RETURN_AFTER_GAP_WELCOME');
    await raf(); await raf();
    assert.equal(ui.isVisible(), false);
    assert.equal(starts(speech).length, 0);
    assert.equal(storage.getItem(MARK), null);
    // Cover → booklet pages still open: keep waiting.
    await wait(400);
    assert.equal(ui.isVisible(), false);
    cover.remove();
    // Deck closed, compass still due and not seen: still waiting briefly.
    await wait(400);
    assert.equal(ui.isVisible(), false);
    const compass = addCard(env.doc, 'five-moments-compass');
    storage.setItem('focus-tiger.cold-start-goal-seen.v1', '1');
    await wait(400);
    assert.equal(ui.isVisible(), false);
    compass.remove();
    storage.setItem('focus-tiger.five-moments-compass-seen.v1', '1');
    await wait(700);
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
    assert.equal(starts(speech).length, 1);
  });
});

test('greeting already shown is retracted (marker cleared, speech stopped) when a cold-start card covers it, then returns', async () => {
  await withEnv(memStorage(SEEN), async ({ env, ui, speech, storage }) => {
    ui.show('RETURN_AFTER_GAP_WELCOME');
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
    assert.equal(starts(speech).length, 1);
    storage.setItem(MARK, '2026-12-21');
    ui._greetingShownMarker = '2026-12-21';
    const card = addCard(env.doc, 'five-moments-compass');
    ui.hide({ silent: true });
    assert.equal(storage.getItem(MARK), null, 'not recorded as shown');
    assert.ok(speech.calls.some((c) => c[0] === 'stop'));
    card.remove();
    await wait(700);
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
    assert.equal(starts(speech).length, 2);
  });
});

test('users who already saw the cold-start cards keep current behaviour', async () => {
  await withEnv(memStorage(SEEN), async ({ ui, speech }) => {
    ui.show('RETURN_AFTER_GAP_WELCOME');
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
    assert.equal(starts(speech).length, 1);
  });
});

test('other reminder banners are not held by cold-start cards', async () => {
  await withEnv(memStorage(), async ({ env, ui }) => {
    addCard(env.doc, 'why-samatia-deck-card');
    ui.show();
    await raf(); await raf();
    assert.equal(ui.isVisible(), true);
  });
});
