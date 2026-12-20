/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wide (Mac) finishing fixes:
 * 1) 1440 idle + debugLanterns/debugBesideSeats: "N are sitting quietly." no longer
 *    overlaps "Whenever you are ready.", and beside-seat figures stay inside the
 *    stage card's beige face.
 * 2) Quiet Together panel closes on Esc via overlayEscapeStack (like My circle).
 * 3) Companion "How Shall We Sit?" picker closes on Esc via overlayEscapeStack.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homeLayoutV2ResponsiveZIndexCss } from './homeLayoutV2ResponsiveZIndexFix.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  pushOverlayEscapeLayer,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { QuietTogetherPanelUI } from './QuietTogetherPanelUI.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(here, f), 'utf8');

test('wide idle: global lanterns park at the stage card left inner edge (caption clears greeting)', () => {
  const css = homeLayoutV2ResponsiveZIndexCss();
  const m = css.match(
    /body\.ft-home-layout-v2\.ft-home-v2-desktop \.quiet-together-lanterns,\s*body\.ft-home-layout-v2\.ft-home-v2-tablet \.quiet-together-lanterns \{([\s\S]*?)\}/
  );
  assert.ok(m, 'desktop/tablet lantern rule exists');
  assert.match(m[1], /var\(--ft-v2-side,\s*232px\)\s*\+\s*52px/);
  assert.match(m[1], /transform:\s*none\s*!important/);
  assert.match(m[1], /align-items:\s*flex-start\s*!important/);
  assert.doesNotMatch(m[1], /left:\s*50%/);
});

test('wide idle: beside seats shift right to stay inside the stage card face', () => {
  const src = read('FocusCircleBesideSeatsChrome.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-desktop \.focus-circle-beside-seats,[\s\S]*?var\(--ft-v2-side,\s*232px\)\s*\+\s*48px/
  );
});

function createMinimalDom() {
  const listeners = new Map();
  const makeEl = (tag) => ({
    tagName: String(tag || 'div').toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    disabled: false,
    checked: false,
    value: '',
    type: '',
    textContent: '',
    htmlFor: '',
    style: {},
    dataset: {},
    children: [],
    attributes: new Map(),
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute(k, v) { this.attributes.set(k, String(v)); },
    getAttribute(k) { return this.attributes.get(k) ?? null; },
    removeAttribute(k) { this.attributes.delete(k); },
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.children.push(node); return node; },
    replaceChildren(...nodes) { this.children = [...nodes]; },
    remove() {},
    contains() { return false; },
    getBoundingClientRect() { return { top: 0, left: 0, width: 320, height: 420 }; },
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; }
  });
  const listenersKey = (type, capture) => type + ':' + Boolean(capture);
  const doc = {
    head: makeEl('head'),
    body: makeEl('body'),
    documentElement: makeEl('html'),
    createElement: (tag) => makeEl(tag),
    createElementNS: (_ns, tag) => makeEl(tag),
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener(type, fn, capture) {
      const key = listenersKey(type, capture);
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key).add(fn);
    },
    removeEventListener(type, fn, capture) {
      listeners.get(listenersKey(type, capture))?.delete(fn);
    },
    dispatchKeydown(key) {
      const ev = { key, preventDefault() {}, stopImmediatePropagation() {} };
      for (const fn of listeners.get(listenersKey('keydown', true)) ?? []) fn(ev);
    }
  };
  return { doc, body: doc.body };
}

function withDom(fn) {
  const prev = {
    document: globalThis.document,
    window: globalThis.window,
    localStorage: globalThis.localStorage
  };
  const { doc, body } = createMinimalDom();
  globalThis.document = doc;
  globalThis.window = { setTimeout() { return 1; }, clearTimeout() {}, addEventListener() {}, removeEventListener() {} };
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  resetOverlayEscapeStackForTests();
  try {
    return fn(doc, body);
  } finally {
    resetOverlayEscapeStackForTests();
    globalThis.document = prev.document;
    globalThis.window = prev.window;
    globalThis.localStorage = prev.localStorage;
  }
}

test('Quiet Together panel closes on Esc and releases its escape layer', () => {
  withDom((doc, body) => {
    let closed = 0;
    const panel = new QuietTogetherPanelUI(body, { onClose: () => { closed += 1; } });
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
    panel.openPanel();
    assert.equal(panel.isOpen(), true);
    assert.deepEqual(peekOverlayEscapeStackIds(), ['quiet-together-panel']);

    let topClosed = false;
    const popTop = pushOverlayEscapeLayer({ id: 'higher', dismiss: () => { topClosed = true; popTop(); } });
    doc.dispatchKeydown('Escape');
    assert.equal(topClosed, true);
    assert.equal(panel.isOpen(), true);

    doc.dispatchKeydown('Escape');
    assert.equal(panel.isOpen(), false);
    assert.equal(closed, 1);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);

    panel.openPanel();
    panel.closePanel();
    assert.deepEqual(peekOverlayEscapeStackIds(), [], 'close button path releases layer');

    panel.openPanel();
    panel.destroy();
    assert.deepEqual(peekOverlayEscapeStackIds(), [], 'destroy releases layer');
    assert.equal(dispatchOverlayEscape({ key: 'Escape' }), false);
  });
});

test('Companion picker wires Esc to hide() only, and releases on collapse/dispose', () => {
  const src = read('CompanionModePicker.js');
  assert.match(src, /pushOverlayEscapeLayer\(\{\s*id: 'companion-mode-picker',\s*dismiss: \(\) => this\.hide\(\)/);
  assert.match(src, /if \(this\._expanded\) this\._pushEscapeLayer\(\);\s*else this\._releaseEscapeLayer\(\);/);
  assert.match(src, /dispose\(\) \{\s*this\._releaseEscapeLayer\(\);/);
});
