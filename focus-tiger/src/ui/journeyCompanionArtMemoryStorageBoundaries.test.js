/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 12-L regression: restricted site data (reading localStorage throws
// SecurityError) must not crash JourneyLogUI / LocalPracticeDataUI /
// YinPersonalMemoryUI / ArtCollectionPanelUI construction or refresh.

import test from 'node:test';
import assert from 'node:assert/strict';

function makeElement(tag = 'div') {
  const el = {
    tagName: String(tag).toUpperCase(),
    children: [],
    childNodes: [],
    dataset: {},
    style: { setProperty() {}, removeProperty() {} },
    attributes: {},
    classList: {
      _s: new Set(),
      add(...c) { c.forEach((x) => this._s.add(x)); },
      remove(...c) { c.forEach((x) => this._s.delete(x)); },
      toggle(c, force) {
        const on = force === undefined ? !this._s.has(c) : Boolean(force);
        if (on) this._s.add(c); else this._s.delete(c);
        return on;
      },
      contains(c) { return this._s.has(c); }
    },
    hidden: false,
    disabled: false,
    checked: false,
    value: '',
    textContent: '',
    innerHTML: '',
    parentElement: null,
    appendChild(child) { this.children.push(child); this.childNodes.push(child); child.parentElement = this; return child; },
    append(...nodes) { nodes.forEach((n) => { if (n && typeof n === 'object') this.appendChild(n); }); },
    prepend(...nodes) { nodes.forEach((n) => { if (n && typeof n === 'object') this.appendChild(n); }); },
    insertBefore(child) { return this.appendChild(child); },
    replaceChildren(...nodes) { this.children = []; this.childNodes = []; this.append(...nodes); },
    removeChild(child) { return child; },
    remove() {},
    replaceWith() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; },
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; },
    removeAttribute(k) { delete this.attributes[k]; },
    hasAttribute(k) { return k in this.attributes; },
    toggleAttribute() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    contains() { return false; },
    matches() { return false; },
    focus() {},
    blur() {},
    click() {},
    getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; },
    getContext() { return null; },
    insertAdjacentHTML() {},
    scrollIntoView() {}
  };
  return el;
}

function installDom() {
  const byId = new Map();
  const doc = makeElement('#document');
  doc.createElement = (tag) => makeElement(tag);
  doc.createElementNS = (_ns, tag) => makeElement(tag);
  doc.createTextNode = (text) => ({ textContent: String(text), nodeType: 3 });
  doc.createDocumentFragment = () => makeElement('#fragment');
  doc.getElementById = (id) => byId.get(id) || null;
  doc.querySelector = () => null;
  doc.querySelectorAll = () => [];
  doc.head = makeElement('head');
  doc.body = makeElement('body');
  doc.documentElement = makeElement('html');
  doc.addEventListener = () => {};
  doc.removeEventListener = () => {};
  const headAppend = doc.head.appendChild.bind(doc.head);
  doc.head.appendChild = (child) => { if (child && child.id) byId.set(child.id, child); return headAppend(child); };
  globalThis.document = doc;
  globalThis.window = globalThis.window || globalThis;
  if (typeof globalThis.window.addEventListener !== 'function') globalThis.window.addEventListener = () => {};
  if (typeof globalThis.window.removeEventListener !== 'function') globalThis.window.removeEventListener = () => {};
  if (typeof globalThis.window.setTimeout !== 'function') globalThis.window.setTimeout = setTimeout;
  if (typeof globalThis.window.clearTimeout !== 'function') globalThis.window.clearTimeout = clearTimeout;
  if (typeof globalThis.CustomEvent !== 'function') {
    globalThis.CustomEvent = class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } };
  }
  return doc;
}

function blockLocalStorage() {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      const err = new Error('blocked');
      err.name = 'SecurityError';
      throw err;
    }
  });
  return () => {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else delete globalThis.localStorage;
  };
}

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); }
  };
}

installDom();

test('JourneyLogUI constructs when localStorage access throws SecurityError', async () => {
  const { JourneyLogUI } = await import('./JourneyLogUI.js');
  const restore = blockLocalStorage();
  try {
    const ui = new JourneyLogUI(document.body, {});
    assert.equal(ui._storage, null);
    ui.destroy();
  } finally {
    restore();
  }
});

test('JourneyLogUI keeps an explicitly provided storage', async () => {
  const { JourneyLogUI } = await import('./JourneyLogUI.js');
  const mem = memoryStorage();
  const restore = blockLocalStorage();
  try {
    const ui = new JourneyLogUI(document.body, { storage: mem });
    assert.equal(ui._storage, mem);
    ui.destroy();
  } finally {
    restore();
  }
});

test('LocalPracticeDataUI constructs when localStorage access throws SecurityError', async () => {
  const { LocalPracticeDataUI } = await import('./LocalPracticeDataUI.js');
  const restore = blockLocalStorage();
  try {
    const ui = new LocalPracticeDataUI(document.body, {});
    assert.equal(ui._storage, null);
    ui.destroy();
  } finally {
    restore();
  }
});

test('YinPersonalMemoryUI constructs and refreshes when localStorage access throws SecurityError', async () => {
  const { YinPersonalMemoryUI } = await import('./YinPersonalMemoryUI.js');
  const restore = blockLocalStorage();
  try {
    const ui = new YinPersonalMemoryUI(document.body, {});
    assert.equal(ui._styleStorage(), null);
    ui._refresh();
    ui.destroy();
  } finally {
    restore();
  }
});

test('ArtCollectionPanelUI constructs when page ownership read throws SecurityError', async () => {
  const { ArtCollectionPanelUI } = await import('./ArtCollectionPanelUI.js');
  const restore = blockLocalStorage();
  try {
    const ui = new ArtCollectionPanelUI(document.body, {});
    assert.deepEqual(ui._ownedPieces(), {});
    ui.open();
    ui.close();
  } finally {
    restore();
  }
});

test('default storage is still used when localStorage is available', async () => {
  const { JourneyLogUI } = await import('./JourneyLogUI.js');
  const { LocalPracticeDataUI } = await import('./LocalPracticeDataUI.js');
  const mem = memoryStorage();
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: mem, writable: true });
  try {
    const jl = new JourneyLogUI(document.body, {});
    assert.equal(jl._storage, mem);
    jl.destroy();
    const lp = new LocalPracticeDataUI(document.body, {});
    assert.equal(lp._storage, mem);
    lp.destroy();
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else delete globalThis.localStorage;
  }
});
