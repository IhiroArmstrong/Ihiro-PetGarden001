/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 5 — idleGrowthPanelMenuUi (executable; minimal DOM stub, no jsdom).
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
  globalThis.removeEventListener = () => {};
  globalThis.innerWidth = 1440;
  globalThis.innerHeight = 900;
  globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  return globalThis.document;
}

import * as staticModule from './idleGrowthPanelMenuUi.js';

const URL_BASE = new URL('./idleGrowthPanelMenuUi.js', import.meta.url).href;
const load = () => Promise.resolve(staticModule);

test('before registration, menu actions are no-ops and deck accessors return inert stubs', async () => {
  installDom();
  const m = await load('unregistered');
  assert.doesNotThrow(() => m.onPracticeMarksMenuAction());
  assert.doesNotThrow(() => m.onMyPracticesMenuAction());
  for (const stub of [m.deckPracticeMarksPanelUI(), m.deckCustomRitualsLibraryPanelUI()]) {
    assert.equal(stub.isOpen(), false);
    assert.equal(stub.close(), undefined);
  }
});

test('partial registration (missing mountRoot or occupancy wrapper) stays inert', async () => {
  const doc = installDom();
  const a = await load('no-wrapper');
  a.registerIdleGrowthPanelMenuUi({ mountRoot: doc.createElement('div'), closeGrowthOverlayCards() { throw new Error('nope'); } });
  assert.doesNotThrow(() => a.onPracticeMarksMenuAction());
  assert.equal(a.deckPracticeMarksPanelUI().isOpen(), false);
  assert.equal(a.deckCustomRitualsLibraryPanelUI().isOpen(), false);
  const b = await load('no-root');
  b.registerIdleGrowthPanelMenuUi({ withIdleOverlayOccupancySync: (h) => h });
  assert.doesNotThrow(() => b.onMyPracticesMenuAction());
  assert.equal(b.deckCustomRitualsLibraryPanelUI().isOpen(), false);
});

test('handler map registers deps and opens Practice marks after closing other growth cards', async () => {
  const doc = installDom();
  const m = await load('marks');
  const closed = [];
  const map = m.idleGrowthPanelMenuHandlerMap({
    mountRoot: doc.createElement('div'),
    withIdleOverlayOccupancySync: (h) => h,
    closeGrowthOverlayCards: (o) => closed.push(o)
  });
  assert.deepEqual(Object.keys(map).sort(), ['onMyPractices', 'onPracticeMarks']);
  assert.equal(map.onPracticeMarks, m.onPracticeMarksMenuAction);
  assert.equal(map.onMyPractices, m.onMyPracticesMenuAction);
  const panel = m.deckPracticeMarksPanelUI();
  assert.equal(panel.constructor.name, 'PracticeMarksPanelUI');
  assert.equal(panel.isOpen(), false);
  map.onPracticeMarks();
  assert.deepEqual(closed, [{ except: 'practice-marks' }]);
  assert.equal(panel.isOpen(), true);
  assert.equal(m.deckPracticeMarksPanelUI(), panel, 'deck accessor returns the same singleton');
  panel.close();
  assert.equal(panel.isOpen(), false);
});

test('My Practices menu action closes other growth cards except my-practices and opens the library', async () => {
  const doc = installDom();
  const m = await load('practices');
  const closed = [];
  m.registerIdleGrowthPanelMenuUi({
    mountRoot: doc.createElement('div'),
    withIdleOverlayOccupancySync: (h) => h,
    closeGrowthOverlayCards: (o) => closed.push(o)
  });
  m.onMyPracticesMenuAction();
  assert.deepEqual(closed, [{ except: 'my-practices' }]);
  const lib = m.deckCustomRitualsLibraryPanelUI();
  assert.equal(typeof lib.open, 'function');
  assert.equal(lib.isOpen(), true);
  assert.equal(m.deckCustomRitualsLibraryPanelUI(), lib);
});

test('missing closeGrowthOverlayCards is tolerated (optional chaining)', async () => {
  const doc = installDom();
  const m = await load('no-close');
  m.registerIdleGrowthPanelMenuUi({
    mountRoot: doc.createElement('div'),
    withIdleOverlayOccupancySync: (h) => h
  });
  assert.doesNotThrow(() => m.onPracticeMarksMenuAction());
  assert.equal(m.deckPracticeMarksPanelUI().isOpen(), true);
  assert.doesNotThrow(() => m.onMyPracticesMenuAction());
  assert.equal(m.deckCustomRitualsLibraryPanelUI().isOpen(), true);
});

test('re-registration swaps the mount root used for later deck lookups', async () => {
  const doc = installDom();
  const m = await load('reregister');
  const closed = [];
  m.registerIdleGrowthPanelMenuUi({
    mountRoot: doc.createElement('div'),
    withIdleOverlayOccupancySync: (h) => h,
    closeGrowthOverlayCards: (o) => closed.push(['a', o])
  });
  m.registerIdleGrowthPanelMenuUi({
    mountRoot: doc.createElement('div'),
    withIdleOverlayOccupancySync: (h) => h,
    closeGrowthOverlayCards: (o) => closed.push(['b', o])
  });
  m.onPracticeMarksMenuAction();
  assert.deepEqual(closed, [['b', { except: 'practice-marks' }]]);
});
