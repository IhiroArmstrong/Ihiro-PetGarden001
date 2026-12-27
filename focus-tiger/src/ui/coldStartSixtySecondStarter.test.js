/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { installDom } from './edgeGuardDomHarness.helper.mjs';
import { setLocale, t } from '../locales/i18n.js';
import { COLD_START_GOAL_CHOICE_LOCAL_KEY } from '../core/coldStartGoalGate.js';
import {
  STARTER_ENTRY_TESTID,
  STARTER_REFLECTION_TESTID,
  createSixtySecondStarterController,
  directionFromSecondaryId,
  findSecondaryMenuSurfaces,
  showSixtySecondStarterReflection,
  syncSixtySecondStarterEntries,
  tSixtySecondStarterCopy
} from './coldStartSixtySecondStarter.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(here, rel), 'utf8');

function descendants(root) {
  const out = [];
  const walk = (el) => {
    for (const c of el?.children || []) {
      out.push(c);
      walk(c);
    }
  };
  walk(root);
  return out;
}
const byTestId = (root, id) => descendants(root).find((el) => el.dataset?.testid === id) ?? null;
const entries = (doc) => descendants(doc.body).filter((el) => el.dataset?.testid === STARTER_ENTRY_TESTID);

function sessionStore() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

async function mountCard(doc) {
  const { ColdStartGoalCardUI } = await import('./ColdStartGoalCardUI.js');
  const selected = [];
  const ui = new ColdStartGoalCardUI(doc.body, {
    storage: globalThis.localStorage,
    sessionStorage: globalThis.sessionStorage,
    isElectron: () => true,
    onSecondarySelect: (itemId, direction) => selected.push([itemId, direction])
  });
  globalThis.window.__coldStartGoalCard = ui;
  ui.open({ manual: false });
  return { ui, selected };
}

test('starter entry appears only after an orientation is chosen (level 2), above the secondary choices', async () => {
  const { doc } = installDom();
  globalThis.sessionStorage = sessionStore();
  setLocale('en');
  const controller = createSixtySecondStarterController({ document: doc, window: globalThis.window });
  const { ui } = await mountCard(doc);

  controller.sync();
  assert.equal(entries(doc).length, 0, 'no entry on level 1');

  ui.optionsEl.children.find((b) => b.dataset.choice === 'breath').click();
  controller.sync();
  const found = entries(doc);
  assert.equal(found.length, 1);
  const card = doc.getElementById('cold-start-goal-card');
  const kids = Array.from(card.children);
  assert.ok(kids.indexOf(found[0]) < kids.indexOf(ui.optionsEl), 'entry sits above the options');
  assert.equal(found[0].dataset.direction, 'breath');
  assert.equal(byTestId(found[0], 'cold-start-sixty-starter-start').textContent, 'Start');
  assert.match(byTestId(found[0], 'cold-start-sixty-starter-start').parentNode.children[0].textContent, /Sit with Yin for 1 minute/);

  // Back to level 1 removes the entry.
  ui.backBtn.click();
  controller.sync();
  assert.equal(entries(doc).length, 0);
  ui.destroy();
});

test('skip hides only the entry and leaves the secondary choices usable', async () => {
  const { doc } = installDom();
  globalThis.sessionStorage = sessionStore();
  setLocale('en');
  const controller = createSixtySecondStarterController({ document: doc, window: globalThis.window });
  const { ui, selected } = await mountCard(doc);
  ui.optionsEl.children.find((b) => b.dataset.choice === 'study-work').click();
  controller.sync();
  assert.equal(entries(doc).length, 1);

  byTestId(entries(doc)[0], 'cold-start-sixty-starter-skip').click();
  controller.sync();
  assert.equal(entries(doc).length, 0, 'skip removes the entry');
  assert.equal(ui.isOpen(), true, 'menu stays open after skip');

  const secondary = ui.optionsEl.children.filter((b) => b.dataset.secondaryId);
  assert.ok(secondary.length >= 3);
  assert.ok(secondary.every((b) => !b.disabled));
  secondary[1].click();
  assert.deepEqual(selected, [[secondary[1].dataset.secondaryId, 'study-work']]);
  assert.equal(ui.isOpen(), false);
  ui.destroy();
});

test('start runs the existing 1-minute micro-ritual, persists the orientation, and never touches model download or local AI', async () => {
  const { doc } = installDom();
  globalThis.sessionStorage = sessionStore();
  setLocale('en');
  const calls = [];
  const runtime = {
    beginMicroRitualMinutes: (minutes) => {
      calls.push(minutes);
      const panel = doc.createElement('div');
      panel.id = 'micro-ritual';
      doc.body.appendChild(panel);
    },
    beginDirectSit: () => calls.push('direct-sit')
  };
  let closed = 0;
  const controller = createSixtySecondStarterController({
    document: doc,
    window: globalThis.window,
    getRuntime: () => runtime
  });
  const { ui } = await mountCard(doc);
  const realClose = ui.close.bind(ui);
  ui.close = () => {
    closed += 1;
    realClose();
  };
  ui.optionsEl.children.find((b) => b.dataset.choice === 'mindfulness').click();
  controller.sync();
  byTestId(entries(doc)[0], 'cold-start-sixty-starter-start').click();

  assert.deepEqual(calls, [1]);
  assert.equal(controller.isPending(), true);
  assert.equal(closed, 1);
  assert.equal(globalThis.localStorage.getItem(COLD_START_GOAL_CHOICE_LOCAL_KEY), 'mindfulness');

  const src = read('./coldStartSixtySecondStarter.js') + read('./coldStartSixtySecondStarterBootstrap.js');
  assert.doesNotMatch(src, /startDownload|beginDownload|modelDownload|gemma|Gemma|localAi|LocalAI|companionModel|generate\(/);
  assert.match(src, /beginMicroRitualMinutes\(SIXTY_SECOND_STARTER_MINUTES\)/);
  ui.destroy();
});

test('start keeps the menu when the micro-ritual is blocked', async () => {
  const { doc } = installDom();
  globalThis.sessionStorage = sessionStore();
  const controller = createSixtySecondStarterController({
    document: doc,
    window: globalThis.window,
    getRuntime: () => ({ beginMicroRitualMinutes: () => {} })
  });
  const { ui } = await mountCard(doc);
  ui.optionsEl.children.find((b) => b.dataset.choice === 'breath').click();
  controller.sync();
  byTestId(entries(doc)[0], 'cold-start-sixty-starter-start').click();
  assert.equal(controller.isPending(), false);
  assert.equal(ui.isOpen(), true);
  ui.destroy();
});

test('completion shows one Reflection sentence then the #2589 observational back-reference; leaving early shows nothing', async () => {
  const { doc } = installDom();
  globalThis.sessionStorage = sessionStore();
  setLocale('en');
  const runtime = {
    beginMicroRitualMinutes: () => {
      const panel = doc.createElement('div');
      panel.id = 'micro-ritual';
      doc.body.appendChild(panel);
    }
  };
  const controller = createSixtySecondStarterController({
    document: doc,
    window: globalThis.window,
    getRuntime: () => runtime
  });

  // Fake micro-ritual instance with the production handler shape.
  const log = [];
  const proto = {
    selectDurationAndStart(minutes) {
      log.push(['start', minutes]);
      this.handlers.onBreathStart?.();
    }
  };
  controller.installHook(proto);
  const ritual = Object.create(proto);
  ritual.handlers = {
    onComplete: () => log.push(['complete']),
    onLeave: () => log.push(['leave'])
  };

  const { ui } = await mountCard(doc);
  ui.optionsEl.children.find((b) => b.dataset.choice === 'breath').click();
  controller.sync();

  // A micro-ritual not started from the starter never shows the starter reflection.
  ritual.selectDurationAndStart(1);
  ritual.handlers.onComplete();
  assert.equal(byTestId(doc.body, STARTER_REFLECTION_TESTID), null);

  byTestId(entries(doc)[0], 'cold-start-sixty-starter-start').click();
  ritual.selectDurationAndStart(1);
  ritual.handlers.onComplete();
  const card = byTestId(doc.body, STARTER_REFLECTION_TESTID);
  assert.ok(card, 'reflection card shown after completion');
  const line = byTestId(card, 'cold-start-sixty-starter-reflection-line');
  assert.equal(line.textContent, tSixtySecondStarterCopy('COLD_START_SIXTY_STARTER_REFLECTION'));
  assert.equal(controller.isPending(), false);
  assert.ok(log.some((x) => x[0] === 'complete'), 'original completion handler still runs');

  // Leaving early (skip during the sit) clears the pending starter without a reflection.
  byTestId(card, 'cold-start-sixty-starter-reflection-close').click();
  assert.equal(byTestId(doc.body, STARTER_REFLECTION_TESTID), null);
  ui.open({ manual: true });
  ui.optionsEl.children.find((b) => b.dataset.choice === 'breath').click();
  controller.sync();
  byTestId(entries(doc)[0], 'cold-start-sixty-starter-start').click();
  ritual.selectDurationAndStart(1);
  ritual.handlers.onLeave();
  ritual.handlers.onComplete();
  assert.equal(byTestId(doc.body, STARTER_REFLECTION_TESTID), null);
  ui.destroy();
});

test('observational back-reference reuses resolveAdaptiveObservationalBackRef output', async () => {
  const { doc } = installDom();
  const src = read('./coldStartSixtySecondStarter.js');
  assert.match(src, /resolveAdaptiveObservationalBackRef/);
  assert.match(src, /readAdaptiveCoPracticeContext/);
  // Fresh device: resolver returns null, so only the Reflection sentence shows.
  const card = showSixtySecondStarterReflection(doc, { storage: globalThis.localStorage });
  assert.ok(card);
  assert.equal(byTestId(card, 'cold-start-sixty-starter-backref'), null);
  assert.equal(
    byTestId(card, 'cold-start-sixty-starter-reflection-line').textContent,
    tSixtySecondStarterCopy('COLD_START_SIXTY_STARTER_REFLECTION')
  );
  assert.match(tSixtySecondStarterCopy('COLD_START_SIXTY_STARTER_REFLECTION', 'zh'), /阿寅/);
  assert.match(tSixtySecondStarterCopy('COLD_START_SIXTY_STARTER_REFLECTION', 'ja'), /阿寅/);
});

test('Why Samatia page 5 level-2 submenu also gets the entry; copy slice is EN/ZH/JA', async () => {
  const { doc } = installDom();
  const deck = doc.createElement('div');
  deck.id = 'why-samatia-deck-card';
  const panel = doc.createElement('section');
  const back = doc.createElement('button');
  back.className = 'why-samatia-deck__p5-back';
  back.hidden = true;
  const options = doc.createElement('div');
  options.className = 'why-samatia-deck__options';
  options.dataset.testid = 'why-samatia-deck-p5-options';
  panel.append(back, options);
  deck.appendChild(panel);
  doc.body.appendChild(deck);

  const controller = createSixtySecondStarterController({ document: doc, window: globalThis.window });
  controller.sync();
  assert.equal(findSecondaryMenuSurfaces(doc).length, 0);

  back.hidden = false;
  const item = doc.createElement('button');
  item.dataset.secondaryId = 'd4-quiet-together';
  options.appendChild(item);
  controller.sync();
  assert.equal(entries(doc).length, 1);
  assert.equal(entries(doc)[0].parentNode, panel);
  assert.equal(entries(doc)[0].dataset.direction, 'confide');
  assert.equal(directionFromSecondaryId('d5-five-themes'), 'growth-journey');

  const slice = JSON.parse(read('../locales/slices/cold-start-sixty-second-starter.json'));
  for (const loc of ['en', 'zh', 'ja']) {
    assert.deepEqual(Object.keys(slice[loc]).sort(), Object.keys(slice.en).sort());
  }
  for (const key of Object.keys(slice.en)) {
    assert.notEqual(slice.ja[key], slice.en[key]);
    assert.doesNotMatch(slice.ja[key], /[A-Za-z]/);
  }
  assert.doesNotMatch(JSON.stringify(slice), /completely private|完全私有|完全プライベート/i);
  const boot = read('../../index.html');
  assert.match(boot, /coldStartSixtySecondStarterBootstrap\.js/);
  assert.equal(typeof t, 'function');
});

test('#2606: a new user with only a saved D1–D4 orientation sees an orientation-aligned back-reference', async () => {
  const labels = {
    'study-work': 'COLD_START_ORIENT_D1_LABEL',
    breath: 'COLD_START_ORIENT_D2_LABEL',
    mindfulness: 'COLD_START_ORIENT_D3_LABEL',
    confide: 'COLD_START_ORIENT_D4_LABEL'
  };
  for (const [id, labelKey] of Object.entries(labels)) {
    const { doc } = installDom();
    setLocale('en');
    globalThis.localStorage.setItem(COLD_START_GOAL_CHOICE_LOCAL_KEY, id);
    const card = showSixtySecondStarterReflection(doc, { storage: globalThis.localStorage });
    const back = byTestId(card, 'cold-start-sixty-starter-backref');
    assert.ok(back, `back-reference shown for ${id}`);
    assert.equal(back.dataset.backrefKey, 'ADAPTIVE_NEXT_BACKREF_FOCUS');
    assert.equal(back.textContent, t('ADAPTIVE_NEXT_BACKREF_FOCUS').replace(/\{\{focus\}\}/g, t(labelKey)));
    assert.ok(back.textContent.includes(t(labelKey)), `names the ${id} orientation`);
    assert.doesNotMatch(back.textContent, /\{\{/);
  }
});

test('#2606: browse or corrupt orientation keeps the fresh-device reflection (no back-reference)', async () => {
  for (const raw of ['browse', 'growth-journey', '{bad']) {
    const { doc } = installDom();
    setLocale('en');
    globalThis.localStorage.setItem(COLD_START_GOAL_CHOICE_LOCAL_KEY, raw);
    const card = showSixtySecondStarterReflection(doc, { storage: globalThis.localStorage });
    assert.equal(byTestId(card, 'cold-start-sixty-starter-backref'), null, raw);
  }
});

test('repeat sync on the level-2 menu does not rewrite unchanged starter texts (no observer loop)', async () => {
  const { doc } = installDom();
  globalThis.sessionStorage = sessionStore();
  setLocale('en');
  const controller = createSixtySecondStarterController({ document: doc, window: globalThis.window });
  const { ui } = await mountCard(doc);
  ui.optionsEl.children.find((b) => b.dataset.choice === 'study-work').click();
  controller.sync();
  const entry = entries(doc)[0];
  assert.ok(entry, 'starter entry mounted on level 2');

  // Count textContent writes on the entry and its parts.
  let writes = 0;
  for (const el of [entry, ...descendants(entry)]) {
    let proto = Object.getPrototypeOf(el);
    let desc = null;
    while (proto && !desc) {
      desc = Object.getOwnPropertyDescriptor(proto, 'textContent');
      proto = Object.getPrototypeOf(proto);
    }
    if (!desc?.set) continue;
    Object.defineProperty(el, 'textContent', {
      configurable: true,
      get() { return desc.get.call(this); },
      set(v) { writes += 1; desc.set.call(this, v); }
    });
  }
  controller.sync();
  controller.sync();
  controller.sync();
  assert.equal(writes, 0, 'unchanged texts must not be re-assigned (each write re-triggers the sync observer)');
  assert.equal(byTestId(entry, 'cold-start-sixty-starter-start').textContent, 'Start');
  ui.destroy();
});

// ---- T28 P1-1: starter Reflection mini-card must not overlap the regular Reflection card ----

/** Minimal MutationObserver stand-in: tests fire it after changing the fake DOM. */
function installFakeMutationObserver() {
  const instances = [];
  class FakeMutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.calls = 0;
      this.disconnected = false;
      instances.push(this);
    }
    observe() {}
    disconnect() { this.disconnected = true; }
    fire() { this.calls += 1; this.cb([], this); }
  }
  return { FakeMutationObserver, instances };
}

const tick = () => new Promise((resolve) => queueMicrotask(() => setTimeout(resolve, 0)));

function mountRegularReflection(doc, { hidden = false } = {}) {
  const host = doc.createElement('div');
  host.id = 'ui-overlay-test-host';
  const el = doc.createElement('div');
  el.id = 'tiger-reflection-moment';
  el.hidden = hidden;
  host.appendChild(el);
  doc.body.appendChild(host);
  return el;
}

async function starterHarness() {
  const { doc } = installDom();
  globalThis.sessionStorage = sessionStore();
  setLocale('en');
  const { FakeMutationObserver, instances } = installFakeMutationObserver();
  const runtime = {
    beginMicroRitualMinutes: () => {
      if (!doc.getElementById('micro-ritual')) {
        const panel = doc.createElement('div');
        panel.id = 'micro-ritual';
        doc.body.appendChild(panel);
      }
    }
  };
  const controller = createSixtySecondStarterController({
    document: doc,
    window: globalThis.window,
    getRuntime: () => runtime,
    MutationObserver: FakeMutationObserver
  });
  const proto = { selectDurationAndStart() {} };
  controller.installHook(proto);
  const ritual = Object.create(proto);
  ritual.handlers = { onComplete: () => {}, onLeave: () => {} };
  const { ui } = await mountCard(doc);

  const beginSit = () => {
    ui.open({ manual: true });
    ui.optionsEl.children.find((b) => b.dataset.choice === 'breath').click();
    controller.sync();
    byTestId(entries(doc)[0], 'cold-start-sixty-starter-start').click();
    ritual.selectDurationAndStart(1);
    assert.equal(controller.isPending(), true);
  };
  const fireObservers = async () => {
    for (const o of instances) if (!o.disconnected) o.fire();
    await tick();
  };
  return { doc, controller, ritual, ui, instances, beginSit, fireObservers };
}

test('T28 P1-1: regular Reflection already open at 60s completion holds the starter mini-card back', async () => {
  const h = await starterHarness();
  h.beginSit();
  mountRegularReflection(h.doc);
  h.ritual.handlers.onComplete();
  assert.equal(byTestId(h.doc.body, STARTER_REFLECTION_TESTID), null, 'mini-card must not mount over the regular card');
  assert.equal(h.controller.isReflectionDeferred(), true);
  // Unrelated DOM churn while the regular card stays open keeps it held back.
  await h.fireObservers();
  await h.fireObservers();
  assert.equal(byTestId(h.doc.body, STARTER_REFLECTION_TESTID), null);
  assert.equal(h.controller.isReflectionDeferred(), true);
  h.ui.destroy();
});

test('T28 P1-1: closing the regular Reflection reveals the starter mini-card with its copy, observer work stays bounded', async () => {
  const h = await starterHarness();
  h.beginSit();
  const regular = mountRegularReflection(h.doc);
  h.ritual.handlers.onComplete();
  assert.equal(byTestId(h.doc.body, STARTER_REFLECTION_TESTID), null);

  regular.remove();
  await h.fireObservers();
  const card = byTestId(h.doc.body, STARTER_REFLECTION_TESTID);
  assert.ok(card, 'mini-card opens once the regular card is gone');
  assert.equal(
    byTestId(card, 'cold-start-sixty-starter-reflection-line').textContent,
    tSixtySecondStarterCopy('COLD_START_SIXTY_STARTER_REFLECTION')
  );
  assert.equal(h.controller.isReflectionDeferred(), false);

  const before = h.instances.reduce((n, o) => n + o.calls, 0);
  for (let i = 0; i < 5; i += 1) await h.fireObservers();
  const after = h.instances.reduce((n, o) => n + o.calls, 0);
  assert.equal(after - before, 5, 'each notification runs once; reconcile does not re-trigger itself');
  assert.equal(
    descendants(h.doc.body).filter((el) => el.dataset?.testid === STARTER_REFLECTION_TESTID).length,
    1,
    'exactly one mini-card'
  );
  h.ui.destroy();
});

test('T28 P1-1: same-frame race — regular Reflection opening after the mini-card makes it yield, then restore', async () => {
  const h = await starterHarness();
  h.beginSit();
  h.ritual.handlers.onComplete();
  assert.ok(byTestId(h.doc.body, STARTER_REFLECTION_TESTID), 'no regular card yet: mini-card shows immediately');

  const regular = mountRegularReflection(h.doc);
  await h.fireObservers();
  assert.equal(byTestId(h.doc.body, STARTER_REFLECTION_TESTID), null, 'mini-card yields to the regular card');
  assert.equal(h.controller.isReflectionDeferred(), true);

  regular.hidden = true;
  await h.fireObservers();
  assert.ok(byTestId(h.doc.body, STARTER_REFLECTION_TESTID), 'hidden regular card no longer blocks the mini-card');
  h.ui.destroy();
});

test('T28 P1-1: without a regular Reflection card the starter mini-card still opens immediately', async () => {
  const h = await starterHarness();
  h.beginSit();
  h.ritual.handlers.onComplete();
  const card = byTestId(h.doc.body, STARTER_REFLECTION_TESTID);
  assert.ok(card);
  assert.equal(h.controller.isReflectionDeferred(), false);
  assert.equal(
    byTestId(card, 'cold-start-sixty-starter-reflection-line').textContent,
    tSixtySecondStarterCopy('COLD_START_SIXTY_STARTER_REFLECTION')
  );
  h.ui.destroy();
});

test('T28 P1-1: early leave, a new sit, or dispose cancels a held-back mini-card (no ghost card later)', async () => {
  for (const how of ['leave', 'new-sit', 'dispose']) {
    const h = await starterHarness();
    h.beginSit();
    const regular = mountRegularReflection(h.doc);
    h.ritual.handlers.onComplete();
    assert.equal(h.controller.isReflectionDeferred(), true, how);

    if (how === 'leave') h.ritual.handlers.onLeave();
    else if (how === 'dispose') h.controller.dispose();
    else {
      regular.remove();
      h.beginSit();
      mountRegularReflection(h.doc);
    }
    assert.equal(h.controller.isReflectionDeferred(), false, how);

    h.doc.getElementById('tiger-reflection-moment')?.remove();
    await h.fireObservers();
    await h.fireObservers();
    assert.equal(byTestId(h.doc.body, STARTER_REFLECTION_TESTID), null, how + ': no ghost mini-card');
    h.ui.destroy();
  }
});
