/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 5 — whySamatiaDeckBootstrap (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test } from 'node:test';

function installDom() {
  const ids = new Map();
  function mk(tag) {
    const node = {
      tagName: String(tag).toUpperCase(), children: [], attrs: new Map(), dataset: {}, listeners: {}, style: {},
      className: '', id: '', hidden: false, textContent: '', parentNode: null,
      classList: {
        set: new Set(),
        add(...c) { c.forEach((x) => this.set.add(x)); },
        remove(...c) { c.forEach((x) => this.set.delete(x)); },
        toggle(c, f) { if (f === undefined) f = !this.set.has(c); if (f) this.set.add(c); else this.set.delete(c); return f; },
        contains(c) { return this.set.has(c); }
      },
      setAttribute(k, v) { this.attrs.set(k, String(v)); if (k === 'id') { this.id = String(v); ids.set(this.id, this); } },
      getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; },
      removeAttribute(k) { this.attrs.delete(k); },
      hasAttribute(k) { return this.attrs.has(k); },
      appendChild(c) { this.children.push(c); c.parentNode = this; if (c.id) ids.set(c.id, c); return c; },
      append(...cs) { cs.forEach((c) => this.appendChild(c)); },
      prepend(...cs) { this.children.unshift(...cs); },
      insertBefore(c) { this.children.push(c); return c; },
      replaceChildren(...cs) { this.children = [...cs]; },
      remove() { const p = this.parentNode; if (p) p.children = p.children.filter((x) => x !== this); this.parentNode = null; },
      addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
      removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] || []).filter((x) => x !== fn); },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      closest() { return null; },
      contains() { return false; },
      getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 }; },
      focus() {}, blur() {}
    };
    Object.defineProperty(node, 'ownerDocument', { get: () => globalThis.document });
    return node;
  }
  globalThis.document = {
    createElement: mk,
    createElementNS: (_ns, tag) => mk(tag),
    createTextNode: (text) => ({ textContent: text }),
    getElementById: (id) => ids.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {},
    body: mk('body'), head: mk('head'), documentElement: mk('html')
  };
  globalThis.window = globalThis;
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};
  return globalThis.document;
}

const doc = installDom();
const { bootstrapWhySamatiaDeckUI } = await import('./whySamatiaDeckBootstrap.js');

function makeDeps(overrides = {}) {
  const log = [];
  const state = { wrapped: null, confideOk: true };
  const deps = {
    isElectron: true,
    canOpenConfideNow: () => state.confideOk,
    closeGrowthOverlayCards: (o) => log.push(['close', o ?? null]),
    withIdleOverlayOccupancySync(h) { state.wrapped = h; return h; },
    beginDirectSit: (...a) => log.push(['sit', ...a]),
    beginMicroRitualMinutes: (...a) => log.push(['micro', ...a]),
    contemplativeInquiryUI: { open: () => log.push(['inquiry']) },
    confideToYinUI: { open: (...a) => log.push(['confide', ...a]) },
    handleColdStartGoalSelect: (c) => log.push(['goal', c]),
    playBrowseLookAround: () => log.push(['browse']),
    ensureIdleBaselineAfterWelcome: () => log.push(['baseline']),
    syncInAppReminderBanner: () => log.push(['banner']),
    scheduleFirstCardOffers: () => log.push(['scheduleFirstCardOffers']),
    ...overrides
  };
  const ui = bootstrapWhySamatiaDeckUI(doc.createElement('div'), deps);
  return { ui, log, state, deps, h: state.wrapped };
}

test('bootstrap returns a WhySamatiaDeckUI wired through the occupancy-sync wrapper', () => {
  const { ui, h } = makeDeps();
  assert.equal(ui.constructor.name, 'WhySamatiaDeckUI');
  assert.equal(ui.handlers, h);
  assert.equal(h.isElectron, true);
  assert.deepEqual(
    Object.keys(h).sort(),
    ['isConfideCtaEnabled', 'isElectron', 'onBrowse', 'onClose', 'onGoalChoice', 'onLiveCta', 'onOpen', 'onSecondarySelect'].sort()
  );
});

test('isConfideCtaEnabled reflects canOpenConfideNow live', () => {
  const { h, state } = makeDeps();
  assert.equal(h.isConfideCtaEnabled(), true);
  state.confideOk = false;
  assert.equal(h.isConfideCtaEnabled(), false);
});

test('live CTAs close growth cards first, then route to the matching entry', () => {
  const { h, log } = makeDeps();
  h.onLiveCta('p1-direct-sit');
  assert.deepEqual(log, [['close', null], ['sit', 'stay', 10]]);
  log.length = 0;
  h.onLiveCta('p2-breath');
  assert.deepEqual(log, [['close', null], ['micro', 1]]);
  log.length = 0;
  h.onLiveCta('p3-inquiry');
  assert.deepEqual(log, [['close', null], ['close', { except: 'contemplative-inquiry' }], ['inquiry']]);
  log.length = 0;
  h.onLiveCta('p4-confide');
  assert.deepEqual(log, [['close', null], ['close', { except: 'confide' }], ['confide']]);
});

test('p4 confide opens with entitlement blocked variant when Confide is not allowed', () => {
  const { h, log, state } = makeDeps();
  state.confideOk = false;
  h.onLiveCta('p4-confide');
  assert.deepEqual(log, [['close', null], ['close', { except: 'confide' }], ['confide', { blockedVariant: 'entitlement' }]]);
});

test('unknown or missing live CTA only closes growth cards', () => {
  const { h, log } = makeDeps();
  for (const id of ['p5-browse', '', undefined, null, 'toString']) {
    log.length = 0;
    assert.equal(h.onLiveCta(id), undefined);
    assert.deepEqual(log, [['close', null]], String(id));
  }
});

test('p3 inquiry tolerates a missing contemplativeInquiryUI handle', () => {
  const { h, log } = makeDeps({ contemplativeInquiryUI: undefined });
  assert.doesNotThrow(() => h.onLiveCta('p3-inquiry'));
  assert.deepEqual(log, [['close', null], ['close', { except: 'contemplative-inquiry' }]]);
});

test('goal choice, browse and open callbacks forward to deps', () => {
  const { h, log } = makeDeps();
  h.onGoalChoice('deep-focus');
  h.onBrowse();
  h.onOpen();
  assert.deepEqual(log, [['goal', 'deep-focus'], ['browse'], ['baseline'], ['banner']]);
});

test('secondary select uses deps handler when provided, otherwise the default wiring', () => {
  const custom = makeDeps({ handleColdStartGoalSecondarySelect: (i, d) => { custom.log.push(['sec', i, d]); return 'custom'; } });
  assert.equal(custom.h.onSecondarySelect('journey-log', 'growth-journey'), 'custom');
  assert.deepEqual(custom.log, [['sec', 'journey-log', 'growth-journey']]);

  const fallback = makeDeps({ handleColdStartGoalSecondarySelect: 'not-a-function' });
  assert.equal(fallback.h.onSecondarySelect('no-such-item', 'browse'), false);
});

test('onClose re-schedules first-card offers (Compass) and tolerates omitted callback', () => {
  const { h, log } = makeDeps();
  h.onClose();
  assert.deepEqual(log, [['scheduleFirstCardOffers']]);

  const omitted = makeDeps({ scheduleFirstCardOffers: undefined });
  assert.doesNotThrow(() => omitted.h.onClose());
  assert.deepEqual(omitted.log, []);
});

test('Skip / close re-schedules first-card offers once and stays idempotent across repeated close or destroy', () => {
  const { ui, log } = makeDeps();
  ui.open();
  log.length = 0;
  ui._handleSkip();
  assert.deepEqual(log, [['scheduleFirstCardOffers']]);

  // Repeated close while already closed must not re-fire.
  ui.close();
  ui._handleSkip();
  assert.deepEqual(log, [['scheduleFirstCardOffers']]);

  // Teardown must not trigger first-card offers.
  ui.destroy();
  assert.deepEqual(log, [['scheduleFirstCardOffers']]);
});
