/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Brand cover page (Brief task-brand-human-within-tagline §3.2):
// first auto-open starts on the cover; ? → Why Samatia replay starts at P1;
// Continue unlocks ~1.5 s after the cover appears; Skip works from 0 s.

import assert from 'node:assert/strict';
import test from 'node:test';
import { installDom, flush } from './whySamatiaDeckYieldOpenPanels.test.js';
import { WhySamatiaDeckUI } from './WhySamatiaDeckUI.js';
import {
  WHY_SAMATIA_COVER_CONTINUE_DELAY_MS,
  WHY_SAMATIA_DECK_PAGE_COUNT,
  WHY_SAMATIA_DECK_PAGE_COUNT_WITH_COVER
} from '../core/whySamatiaDeckActions.js';
import { COLD_START_GOAL_SEEN_KEY } from '../core/coldStartGoalGate.js';

function memoryStorage() {
  const m = new Map();
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

function setup() {
  const env = installDom();
  const storage = memoryStorage();
  const ui = new WhySamatiaDeckUI(env.doc.body, { storage, sessionStorage: null });
  return { env, storage, ui };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const p1Panel = (ui) => ui._pagePanels[0];

function addPanel(doc, id) {
  const p = doc.createElement('div');
  p.id = id;
  doc.body.appendChild(p);
  return p;
}

test('page counts: 5 content pages, 6 with the first-run cover', () => {
  assert.equal(WHY_SAMATIA_DECK_PAGE_COUNT, 5);
  assert.equal(WHY_SAMATIA_DECK_PAGE_COUNT_WITH_COVER, 6);
  assert.equal(WHY_SAMATIA_COVER_CONTINUE_DELAY_MS, 1500);
});

test('first auto-open starts on the cover with the English manifesto; Continue locked until ~1.5 s', async () => {
  const { env, ui } = setup();
  try {
    ui.open();
    assert.equal(ui.isOnCover(), true);
    assert.equal(ui.coverPanel.hidden, false);
    assert.equal(ui.coverTitle.textContent, 'What Makes Us Human Is Still Within Us.');
    assert.equal(p1Panel(ui).hidden, true, 'P1 hidden while cover shows');
    assert.equal(ui.dotsEl.hidden, true, 'dots hidden on cover');
    assert.equal(ui.skipBtn.hidden, false, 'Skip visible from 0 s');
    assert.equal(ui.coverContinueBtn.disabled, true);

    await wait(900);
    ui.coverContinueBtn.click();
    assert.equal(ui.isOnCover(), true, 'Continue before 1.5 s does not advance');

    await wait(800);
    assert.equal(ui.coverContinueBtn.disabled, false, 'Continue enabled after ~1.5 s');
    ui.coverContinueBtn.click();
    assert.equal(ui.isOnCover(), false);
    assert.equal(ui.coverPanel.hidden, true);
    assert.equal(p1Panel(ui).hidden, false, 'Continue lands on original P1');
    assert.equal(ui.getPageIndex(), 0);
    assert.equal(ui.dotsEl.hidden, false);
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('ArrowRight on the cover obeys the same 1.5 s gate', async () => {
  const { env, ui } = setup();
  try {
    ui.open();
    const press = () => {
      for (const fn of env.doc.listeners.get('keydown') || []) fn({ key: 'ArrowRight', preventDefault() {} });
    };
    press();
    assert.equal(ui.isOnCover(), true);
    await wait(1600);
    press();
    assert.equal(ui.isOnCover(), false);
    assert.equal(p1Panel(ui).hidden, false);
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('Skip on the cover from 0 s closes the deck and writes the existing seen key', () => {
  const { env, storage, ui } = setup();
  try {
    ui.open();
    assert.equal(ui.isOnCover(), true);
    ui.skipBtn.click();
    assert.equal(ui.isOpen(), false);
    assert.equal(storage.getItem(COLD_START_GOAL_SEEN_KEY), '1');
    assert.equal(ui._coverTimer, null, 'cover timer cleared on close');
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('manual replay (? → Why Samatia) starts directly on original P1 without the cover', async () => {
  const { env, storage, ui } = setup();
  try {
    ui.open({ manual: true });
    assert.equal(ui.isOnCover(), false);
    assert.equal(ui.coverPanel.hidden, true);
    assert.equal(p1Panel(ui).hidden, false);
    assert.equal(ui.dotsEl.hidden, false);
    await wait(50);
    ui.skipBtn.click();
    assert.equal(storage.map.size, 0, 'manual replay does not rewrite seen');
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('cover yielded behind another panel restarts the 1.5 s Continue delay when restored', async () => {
  const { env, ui } = setup();
  try {
    ui.open();
    await wait(1000);
    const panel = addPanel(env.doc, 'help-center');
    panel.setAttribute('aria-modal', 'true');
    await flush();
    assert.equal(ui.isYielded(), true);
    assert.equal(ui._coverTimer, null, 'timer cleared while yielded');
    await wait(900);
    panel.remove();
    await flush();
    assert.equal(ui.isYielded(), false);
    assert.equal(ui.isOnCover(), true);
    assert.equal(ui.coverContinueBtn.disabled, true, 'delay restarts after restore');
    await wait(1600);
    assert.equal(ui.coverContinueBtn.disabled, false);
  } finally {
    ui.destroy();
    env.restore();
  }
});
