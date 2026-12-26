/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Queue #15 UI wiring (UGC × Focus Circle):
 *  - "Share to my circle" copies a lightweight card sentence (local only).
 *  - Sharing a practice with no usable step shows the gentle slice hint and
 *    never calls the cloud (circle share and plain link share).
 *  - A completed custom practice offers the existing Focus Circle witness
 *    leave strip; early leave, < 60 s, no membership → silent skip.
 *  - #2708 free-user paste-import gate stays intact.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CustomRitualsLibraryPanelUI } from './CustomRitualsLibraryPanelUI.js';
import { applyEntitlementPatch } from '../core/entitlement/entitlementGate.js';
import { hasCustomRitualAccess } from '../core/customRitual/customRitualAccess.js';
import { createCustomRitual } from '../core/customRitual/customRitualStore.js';
import { createCustomRitualPlaybackController } from '../core/customRitual/customRitualPlaybackController.js';
import { offerCustomRitualCircleWitnessLeave } from './customRitualCircleWitnessOffer.js';
import { parseCustomRitualCircleShareCard } from '../core/customRitualCircleBridge.js';
import { FOCUS_CIRCLE_STORAGE_KEY } from '../core/focusCircleMembership.js';
import { setLocale, t } from '../locales/i18n.js';

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); }
  };
}

function makeEl(tag) {
  const listeners = new Map();
  return {
    tagName: String(tag).toUpperCase(),
    id: '', className: '', hidden: false, type: '', value: '', readOnly: false,
    disabled: false, textContent: '', children: [], style: {}, dataset: {}, attributes: {},
    classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.children.push(node); return node; },
    insertBefore(node) { this.children.unshift(node); return node; },
    replaceChildren(...nodes) { this.children = [...nodes]; },
    remove() {},
    contains(node) { return node === this || this.children.includes(node); },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    getAttribute(name) { return this.attributes[name] ?? null; },
    addEventListener(type, fn) { const l = listeners.get(type) || []; l.push(fn); listeners.set(type, l); },
    removeEventListener() {},
    dispatch(type) { for (const fn of listeners.get(type) || []) fn({ type, target: this }); },
    click() { this.dispatch('click'); },
    focus() { this.dispatch('focus'); },
    select() { this.selected = true; },
    scrollIntoView() {},
    getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0 }; },
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
}

function installDom() {
  const styles = new Map();
  const doc = {
    head: makeEl('head'), body: makeEl('body'), documentElement: makeEl('html'),
    createElement: (tag) => makeEl(tag),
    createElementNS: (_ns, tag) => makeEl(tag),
    getElementById: (id) => styles.get(id) || null,
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {}
  };
  const origAppend = doc.head.appendChild.bind(doc.head);
  doc.head.appendChild = (node) => { if (node?.id) styles.set(node.id, node); return origAppend(node); };
  const prev = { document: globalThis.document, window: globalThis.window, nav: Object.getOwnPropertyDescriptor(globalThis, 'navigator') };
  globalThis.document = doc;
  globalThis.window = {
    setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (id) => clearTimeout(id),
    addEventListener() {}, removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    getComputedStyle: () => ({})
  };
  const copied = [];
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: async (text) => { copied.push(text); } } }
  });
  return {
    copied,
    restore() {
      globalThis.document = prev.document;
      globalThis.window = prev.window;
      if (prev.nav) Object.defineProperty(globalThis, 'navigator', prev.nav);
      else delete globalThis.navigator;
    }
  };
}

function findByTestId(root, id) {
  if (!root || typeof root !== 'object') return null;
  if (root.dataset?.testid === id) return root;
  for (const child of root.children || []) {
    const hit = findByTestId(child, id);
    if (hit) return hit;
  }
  return null;
}

function paidStorage() {
  const storage = memoryStorage();
  applyEntitlementPatch(
    { lifetime: { active: true, unlockedAt: '2026-08-01T00:00:00.000Z', itemId: 'mock-lifetime', via: 'mock' } },
    { storage, notify: false, markVerified: false }
  );
  assert.equal(hasCustomRitualAccess({ storage }), true);
  return storage;
}

function seedRitual(storage, steps, title = 'Evening close') {
  const created = createCustomRitual({ title, locale: 'en', origin: 'user', steps }, storage);
  assert.equal(created.ok, true, 'seed ritual saved');
  return created.ritual;
}

const tick = () => new Promise((r) => setTimeout(r, 0));

const ONE_STEP = [{ kind: 'silence', durationSec: 120 }];
const CLOUD = 'https://example.test';
const MEMBERSHIP = { circleId: '11111111-1111-4111-8111-111111111111', memberId: '22222222-2222-4222-8222-222222222222', code: 'ABC234', memberCount: 2 };

function mountSharePanel(storage) {
  const shareCalls = [];
  const ui = new CustomRitualsLibraryPanelUI(makeEl('div'), {
    storage,
    createShare: async (opts) => {
      shareCalls.push(opts);
      return { ok: true, url: 'https://twinsology.example/?product=1&practiceShare=AbC1234567', shareId: 'AbC1234567' };
    }
  });
  ui.open();
  return { ui, shareCalls };
}

for (const locale of ['en', 'zh', 'ja']) {
  test('circle share copies a parseable card sentence (' + locale + ') without cloud calls', async () => {
    const dom = installDom();
    try {
      setLocale(locale, { persist: false });
      const storage = paidStorage();
      const ritual = seedRitual(storage, ONE_STEP);
      const { ui, shareCalls } = mountSharePanel(storage);
      const btn = findByTestId(ui.listEl, 'custom-rituals-circle-share-' + ritual.id);
      assert.ok(btn, 'list shows Share to my circle');
      assert.equal(btn.textContent, t('CUSTOM_RITUAL_CIRCLE_SHARE_ACTION'));
      btn.click();
      await tick();
      assert.equal(shareCalls.length, 0, 'circle share is local only');
      assert.equal(dom.copied.length, 1);
      const parsed = parseCustomRitualCircleShareCard(dom.copied[0]);
      assert.equal(parsed.ok, true);
      assert.equal(parsed.title, 'Evening close');
      assert.equal(parsed.durationMinutes, 2);
      assert.equal(ui.shareUrlInput.value, dom.copied[0]);
      assert.equal(ui.shareUrlRow.hidden, false);
      assert.equal(ui.shareStatusEl.textContent, t('CUSTOM_RITUAL_CIRCLE_SHARE_COPIED'));
      assert.equal(ui.shareStatusEl.dataset.shareState, 'success');
    } finally {
      setLocale('en', { persist: false });
      dom.restore();
    }
  });

  test('sharing a practice with no steps shows the gentle hint and no cloud call (' + locale + ')', async () => {
    const dom = installDom();
    try {
      setLocale(locale, { persist: false });
      const storage = paidStorage();
      const ritual = seedRitual(storage, [], 'Empty practice');
      assert.equal(ritual.steps.length, 0);
      const { ui, shareCalls } = mountSharePanel(storage);
      const hint = t('CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS');
      assert.notEqual(hint, 'CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS', 'slice key resolves');

      findByTestId(ui.listEl, 'custom-rituals-circle-share-' + ritual.id).click();
      await tick();
      assert.equal(ui.shareStatusEl.hidden, false);
      assert.equal(ui.shareStatusEl.textContent, hint);
      assert.equal(ui.shareStatusEl.dataset.shareState, 'error');
      assert.equal(ui.shareUrlRow.hidden, true);

      findByTestId(ui.listEl, 'custom-rituals-share-' + ritual.id).click();
      await tick();
      assert.equal(ui.shareStatusEl.textContent, hint, 'plain link share is intercepted too');

      ui._openEditEditor(ritual.id);
      assert.equal(ui.circleShareBtn.hidden, false);
      ui.circleShareBtn.click();
      await tick();
      assert.equal(ui.shareStatusEl.textContent, hint);

      assert.equal(shareCalls.length, 0, 'no cloud request for an empty practice');
      assert.equal(dom.copied.length, 0);
    } finally {
      setLocale('en', { persist: false });
      dom.restore();
    }
  });
}

test('plain link share of a practice with steps still creates the cloud share', async () => {
  const dom = installDom();
  try {
    const storage = paidStorage();
    const ritual = seedRitual(storage, ONE_STEP);
    const { ui, shareCalls } = mountSharePanel(storage);
    findByTestId(ui.listEl, 'custom-rituals-share-' + ritual.id).click();
    await tick();
    await tick();
    assert.equal(shareCalls.length, 1);
  } finally {
    dom.restore();
  }
});

test('circle share includes an existing share code', async () => {
  const dom = installDom();
  try {
    const storage = paidStorage();
    const ritual = seedRitual(storage, ONE_STEP);
    storage.setItem(
      'focus-tiger.custom-ritual-shares.v1',
      JSON.stringify({ v: 1, byRitualId: { [ritual.id]: { shareId: 'AbC1234567', editToken: 'tok-123456', createdAt: '2026-12-26T00:00:00.000Z' } } })
    );
    const { ui } = mountSharePanel(storage);
    findByTestId(ui.listEl, 'custom-rituals-circle-share-' + ritual.id).click();
    await tick();
    assert.equal(dom.copied.length, 1);
    assert.equal(parseCustomRitualCircleShareCard(dom.copied[0]).shareCode, 'AbC1234567');
  } finally {
    dom.restore();
  }
});

test('#2708 free-user paste import is still gated before the cloud GET and preview', async () => {
  const dom = installDom();
  try {
    const storage = memoryStorage();
    assert.equal(hasCustomRitualAccess({ storage }), false);
    const ui = new CustomRitualsLibraryPanelUI(makeEl('div'), { storage });
    const calls = [];
    ui.sharePreview.handlers.getJson = async (path) => { calls.push(path); return {}; };
    ui.open();
    ui.importBtn.click();
    ui.sharePreview.pasteInput.value = 'AbC1234567';
    ui.sharePreview.pasteOpenBtn.click();
    await tick();
    await tick();
    assert.equal(calls.length, 0);
    assert.equal(ui._view, 'list');
    assert.equal(ui.previewHost.hidden, true);
  } finally {
    dom.restore();
  }
});

test('idle surface wires the playback end into the witness offer', () => {
  const src = readFileSync(new URL('./customRitualsLibraryIdleSurface.js', import.meta.url), 'utf8');
  assert.match(src, /onSessionEnd: \(info\) => \{\s*offerCustomRitualCircleWitnessLeave\(info\);/);
});

function fakeHud() {
  return { open: false, show() { this.open = true; }, hide() { this.open = false; }, isOpen() { return this.open; } };
}

test('playback controller reports completion and early leave with the ritual', () => {
  const ends = [];
  const controller = createCustomRitualPlaybackController({ hud: fakeHud(), onSessionEnd: (info) => ends.push(info) });
  const bells = { id: 'crt_bells', title: 'Bells', steps: [{ kind: 'bell', role: 'open' }] };
  assert.equal(controller.start(bells).ok, true);
  assert.equal(ends.length, 1);
  assert.equal(ends[0].view.completed, true);
  assert.equal(ends[0].ritual.id, 'crt_bells');
  assert.equal(typeof ends[0].elapsedSeconds, 'number');

  const prompt = { id: 'crt_prompt', title: 'Prompt', steps: [{ kind: 'prompt', text: 'Stay.' }] };
  assert.equal(controller.start(prompt).ok, true);
  controller.leave();
  assert.equal(ends.length, 2);
  assert.equal(ends[1].view.leftEarly, true);
  assert.equal(ends[1].ritual.id, 'crt_prompt');
  controller.leave();
  assert.equal(ends.length, 2, 'leave with no session reports nothing');
});

function witnessStorage({ member = true } = {}) {
  const seed = {};
  if (member) seed[FOCUS_CIRCLE_STORAGE_KEY] = JSON.stringify(MEMBERSHIP);
  return memoryStorage(seed);
}

function runOffer(info, { member = true, search } = {}) {
  const calls = [];
  const result = offerCustomRitualCircleWitnessLeave(info, {
    storage: witnessStorage({ member }),
    leaveUI: { scheduleLeaveOffer: () => calls.push('offer') },
    cloudBaseUrl: CLOUD,
    search
  });
  return { result, calls };
}

const ritualLong = { id: 'r1', steps: ONE_STEP };

test('completed custom practice ≥ 60 s with membership offers the witness leave strip', () => {
  const { result, calls } = runOffer({ view: { completed: true, leftEarly: false }, ritual: ritualLong, elapsedSeconds: 125 });
  assert.equal(result.offered, true);
  assert.deepEqual(calls, ['offer']);
  assert.equal(result.durationSeconds, 125);
});

test('completed custom practice falls back to planned step length when elapsed is absent', () => {
  const { result } = runOffer({ view: { completed: true, leftEarly: false }, ritual: ritualLong });
  assert.equal(result.offered, true);
  assert.equal(result.durationSeconds, 120);
});

test('early leave, unfinished, short, no membership, or missing info skip silently', () => {
  const cases = [
    [{ view: { completed: false, leftEarly: true }, ritual: ritualLong, elapsedSeconds: 300 }, {}, 'left_early'],
    [{ view: { completed: false, leftEarly: false }, ritual: ritualLong, elapsedSeconds: 300 }, {}, 'not_completed'],
    [{ view: { completed: true, leftEarly: false }, ritual: ritualLong, elapsedSeconds: 30 }, {}, 'too_short'],
    [{ view: { completed: true, leftEarly: false }, ritual: ritualLong, elapsedSeconds: 300 }, { member: false }, 'no_membership'],
    [null, {}, 'not_completed']
  ];
  for (const [info, opts, reason] of cases) {
    const { result, calls } = runOffer(info, opts);
    assert.equal(result.offered, false, reason);
    assert.equal(result.reason, reason);
    assert.deepEqual(calls, []);
  }
});

test('witness client switched off (?focusCircleWitness=0) skips; missing leave UI is a no-op', () => {
  const off = runOffer({ view: { completed: true }, ritual: ritualLong, elapsedSeconds: 90 }, { search: '?focusCircleWitness=0' });
  assert.equal(off.result.offered, false);
  assert.deepEqual(off.calls, []);
  const noUi = offerCustomRitualCircleWitnessLeave(
    { view: { completed: true }, ritual: ritualLong, elapsedSeconds: 90 },
    { storage: witnessStorage(), leaveUI: null, cloudBaseUrl: CLOUD }
  );
  assert.equal(noUi.offered, false);
});
