/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 3 — idleHomeCtaTip (minimal DOM stubs, no jsdom).
import assert from 'node:assert/strict';
import { test, afterEach } from 'node:test';
import {
  IDLE_HOME_CTA_TIP_STYLE_ID,
  syncIdleHomeCtaTip,
  injectIdleHomeCtaTipStyles
} from './idleHomeCtaTip.js';

function makeBtn(attrs = {}, dataset = {}) {
  const map = new Map(Object.entries(attrs));
  return {
    dataset,
    setAttribute(n, v) { map.set(n, String(v)); },
    removeAttribute(n) { map.delete(n); },
    getAttribute(n) { return map.has(n) ? map.get(n) : null; }
  };
}

const prevDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
afterEach(() => {
  if (prevDoc) Object.defineProperty(globalThis, 'document', prevDoc);
  else delete globalThis.document;
});

test('style id constant is stable', () => {
  assert.equal(IDLE_HOME_CTA_TIP_STYLE_ID, 'idle-home-cta-tip-styles-v1');
});

test('syncIdleHomeCtaTip ignores null / undefined buttons', () => {
  assert.doesNotThrow(() => syncIdleHomeCtaTip(null, 'Sit'));
  assert.doesNotThrow(() => syncIdleHomeCtaTip(undefined, 'Sit'));
});

test('syncIdleHomeCtaTip sets aria-label, drops native title, stores trimmed tip (en)', () => {
  const btn = makeBtn({ title: 'native' });
  syncIdleHomeCtaTip(btn, '  Sit with Yin  ');
  assert.equal(btn.getAttribute('aria-label'), 'Sit with Yin');
  assert.equal(btn.getAttribute('title'), null);
  assert.equal(btn.dataset.ftTip, 'Sit with Yin');
});

test('syncIdleHomeCtaTip keeps Japanese labels intact', () => {
  const btn = makeBtn();
  syncIdleHomeCtaTip(btn, '阿寅と坐る');
  assert.equal(btn.getAttribute('aria-label'), '阿寅と坐る');
  assert.equal(btn.dataset.ftTip, '阿寅と坐る');
});

test('syncIdleHomeCtaTip with empty / blank / nullish labels clears the tip', () => {
  for (const label of ['', '   ', null, undefined, 0, false]) {
    const btn = makeBtn({ title: 'x' }, { ftTip: 'old' });
    syncIdleHomeCtaTip(btn, label);
    assert.equal(btn.getAttribute('aria-label'), '', String(label));
    assert.equal(btn.getAttribute('title'), null);
    assert.equal('ftTip' in btn.dataset, false, String(label));
  }
});

test('syncIdleHomeCtaTip stringifies numeric labels', () => {
  const btn = makeBtn();
  syncIdleHomeCtaTip(btn, 25);
  assert.equal(btn.dataset.ftTip, '25');
});

function makeDoc() {
  const byId = new Map();
  const head = { children: [], appendChild(n) { this.children.push(n); byId.set(n.id, n); } };
  return {
    head,
    byId,
    getElementById: (id) => byId.get(id) ?? null,
    createElement: (tag) => ({ tagName: tag.toUpperCase(), id: '', textContent: '' })
  };
}

test('injectIdleHomeCtaTipStyles injects once and includes hover / focus / touch rules', () => {
  const doc = makeDoc();
  globalThis.document = doc;
  injectIdleHomeCtaTipStyles();
  assert.equal(doc.head.children.length, 1);
  const style = doc.head.children[0];
  assert.equal(style.id, IDLE_HOME_CTA_TIP_STYLE_ID);
  assert.match(style.textContent, /content: attr\(data-ft-tip\)/);
  assert.match(style.textContent, /\[data-ft-tip\]:hover::after/);
  assert.match(style.textContent, /\[data-ft-tip\]:focus-visible::after/);
  assert.match(style.textContent, /@media \(hover: none\)/);
  assert.match(style.textContent, /z-index: 40;/);
  injectIdleHomeCtaTipStyles();
  assert.equal(doc.head.children.length, 1);
});
