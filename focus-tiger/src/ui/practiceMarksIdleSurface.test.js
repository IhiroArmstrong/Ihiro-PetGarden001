/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 5 — practiceMarksIdleSurface (executable; minimal DOM stub, no jsdom).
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
  return globalThis.document;
}

const URL_BASE = new URL('./practiceMarksIdleSurface.js', import.meta.url).href;

test('creates the PracticeMarksPanelUI once and reuses it for later callers', async () => {
  const doc = installDom();
  assert.equal(typeof window, 'undefined');
  const { getPracticeMarksPanelUI } = await import(URL_BASE + '?case=singleton');
  const calls = [];
  const wrap = (h) => { calls.push(h); return { ...h, synced: true }; };
  const root = doc.createElement('div');
  const first = getPracticeMarksPanelUI(root, wrap);
  assert.equal(first.constructor.name, 'PracticeMarksPanelUI');
  assert.equal(first.handlers.synced, true, 'handlers passed through occupancy sync wrapper');
  assert.equal(typeof first.open, 'function');
  assert.equal(first.isOpen(), false);
  const second = getPracticeMarksPanelUI(doc.createElement('div'), () => { throw new Error('must not rebuild'); });
  assert.equal(second, first);
  assert.equal(calls.length, 1);
});

test('publishes the singleton on window.__practiceMarksPanel when window exists', async () => {
  const doc = installDom();
  globalThis.window = {};
  try {
    const { getPracticeMarksPanelUI } = await import(URL_BASE + '?case=window');
    const panel = getPracticeMarksPanelUI(doc.createElement('div'), (h) => h);
    assert.equal(globalThis.window.__practiceMarksPanel, panel);
    globalThis.window.__practiceMarksPanel = 'sentinel';
    assert.equal(getPracticeMarksPanelUI(doc.createElement('div'), (h) => h), panel);
    assert.equal(globalThis.window.__practiceMarksPanel, 'sentinel', 'existing handle not rewritten on reuse');
  } finally {
    delete globalThis.window;
  }
});
