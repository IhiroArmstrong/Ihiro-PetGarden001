/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 3 — homeLayoutV2IdleDockSuppress (minimal DOM stubs, no jsdom).
import assert from 'node:assert/strict';
import { test, afterEach } from 'node:test';
import { suppressHomeLayoutV2IdleDockChrome } from './homeLayoutV2IdleDockSuppress.js';

const saved = {};
function setGlobal(k, v) {
  if (!(k in saved)) saved[k] = Object.getOwnPropertyDescriptor(globalThis, k);
  if (v === undefined) delete globalThis[k];
  else Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
}
afterEach(() => {
  for (const [k, d] of Object.entries(saved)) {
    if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
  }
  for (const k of Object.keys(saved)) delete saved[k];
});

function makeStyle() {
  const props = {};
  return { props, setProperty(n, v, p) { props[n] = p ? String(v) + ' !' + p : String(v); } };
}
function makeEl(id, { connected = true, classes = [] } = {}) {
  const attrs = new Map();
  const cls = new Set(classes);
  return {
    id,
    hidden: false,
    isConnected: connected,
    removed: 0,
    style: makeStyle(),
    imgs: [],
    classList: { contains: (c) => cls.has(c), remove: (c) => cls.delete(c), has: (c) => cls.has(c) },
    setAttribute(n, v) { attrs.set(n, String(v)); },
    getAttribute(n) { return attrs.get(n) ?? null; },
    remove() { this.removed++; this.isConnected = false; },
    querySelectorAll(sel) { return sel === 'img' ? this.imgs : []; }
  };
}
function makeDoc({ ids = {}, badges = [], noDocEl = false } = {}) {
  return {
    documentElement: noDocEl ? undefined : { dataset: {} },
    ids,
    getElementById(id) { return ids[id] ?? null; },
    querySelectorAll(sel) {
      return sel === '.onboarding-hint-badge[data-hint-id="language-preference"]' ? badges : [];
    }
  };
}

test('no-op when document is undefined', () => {
  setGlobal('document', undefined);
  assert.doesNotThrow(() => suppressHomeLayoutV2IdleDockChrome());
});

test('no-op when home layout v2 is switched off via localStorage', () => {
  const fab = makeEl('language-preference-fab');
  const doc = makeDoc({ ids: { 'language-preference-fab': fab } });
  setGlobal('document', doc);
  setGlobal('localStorage', { getItem: (k) => (k === 'focus-tiger.home-layout-v2.v1' ? '0' : null) });
  suppressHomeLayoutV2IdleDockChrome();
  assert.equal(fab.hidden, false);
  assert.equal(fab.removed, 0);
  assert.equal(doc.documentElement.dataset.ftHomeV2Coin, undefined);
});

test('hides legacy language / compass FABs, removes connected language FAB, flags coin off', () => {
  const lang = makeEl('language-preference-fab');
  const compass = makeEl('ft-sanctuary-nav-compass-fab');
  const doc = makeDoc({ ids: { 'language-preference-fab': lang, 'ft-sanctuary-nav-compass-fab': compass } });
  setGlobal('document', doc);
  setGlobal('localStorage', undefined);
  suppressHomeLayoutV2IdleDockChrome();
  assert.equal(doc.documentElement.dataset.ftHomeV2Coin, 'off');
  for (const el of [lang, compass]) {
    assert.equal(el.hidden, true);
    assert.equal(el.getAttribute('aria-hidden'), 'true');
    assert.equal(el.style.props.display, 'none !important');
    assert.equal(el.style.props.visibility, 'hidden !important');
    assert.equal(el.style.props['pointer-events'], 'none !important');
  }
  assert.equal(lang.removed, 1);
  assert.equal(compass.removed, 0);
});

test('disconnected language FAB is hidden but not removed; missing documentElement dataset tolerated', () => {
  const lang = makeEl('language-preference-fab', { connected: false });
  const doc = makeDoc({ ids: { 'language-preference-fab': lang }, noDocEl: true });
  setGlobal('document', doc);
  suppressHomeLayoutV2IdleDockChrome();
  assert.equal(lang.hidden, true);
  assert.equal(lang.removed, 0);

  const doc2 = makeDoc({});
  doc2.documentElement = {};
  setGlobal('document', doc2);
  assert.doesNotThrow(() => suppressHomeLayoutV2IdleDockChrome());
});

test('closed coin panel is fully suppressed with its images and removed; closed backdrop removed', () => {
  const coin = makeEl('yin-coin-panel');
  const img1 = makeEl('i1');
  const img2 = makeEl('i2');
  coin.imgs = [img1, img2];
  const backdrop = makeEl('yin-coin-panel-backdrop', { classes: ['is-visible'] });
  const badge = makeEl('b');
  const doc = makeDoc({ ids: { 'yin-coin-panel': coin, 'yin-coin-panel-backdrop': backdrop }, badges: [badge] });
  setGlobal('document', doc);
  suppressHomeLayoutV2IdleDockChrome();
  assert.equal(coin.hidden, true);
  assert.equal(coin.getAttribute('aria-hidden'), 'true');
  assert.equal(coin.style.props.left, '-10000px !important');
  assert.equal(coin.style.props.width, '0 !important');
  assert.equal(coin.style.props['backdrop-filter'], 'none !important');
  assert.equal(coin.style.props['-webkit-backdrop-filter'], 'none !important');
  assert.equal(coin.style.props['z-index'], '-1 !important');
  for (const img of [img1, img2]) {
    assert.equal(img.hidden, true);
    assert.equal(img.getAttribute('aria-hidden'), 'true');
    assert.equal(img.style.props.display, 'none !important');
  }
  assert.equal(coin.removed, 1);
  assert.equal(backdrop.hidden, true);
  assert.equal(backdrop.classList.has('is-visible'), false);
  assert.equal(backdrop.style.props.display, 'none !important');
  assert.equal(backdrop.removed, 1);
  assert.equal(badge.hidden, true);
});

test('open (is-visible) coin panel and its backdrop are left alone', () => {
  const coin = makeEl('yin-coin-panel', { classes: ['is-visible'] });
  const backdrop = makeEl('yin-coin-panel-backdrop');
  const doc = makeDoc({ ids: { 'yin-coin-panel': coin, 'yin-coin-panel-backdrop': backdrop } });
  setGlobal('document', doc);
  suppressHomeLayoutV2IdleDockChrome();
  assert.equal(coin.hidden, false);
  assert.equal(coin.removed, 0);
  assert.equal(backdrop.hidden, false);
  assert.equal(backdrop.removed, 0);
});

test('backdrop without a coin panel present is removed', () => {
  const backdrop = makeEl('yin-coin-panel-backdrop');
  const doc = makeDoc({ ids: { 'yin-coin-panel-backdrop': backdrop } });
  setGlobal('document', doc);
  suppressHomeLayoutV2IdleDockChrome();
  assert.equal(backdrop.removed, 1);
});
