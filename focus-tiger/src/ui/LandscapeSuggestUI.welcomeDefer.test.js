/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 5173 narrow cold start: `#ft-landscape-suggest` yields to the flower-blow
 * welcome bubble `#flower-blow-welcome-bubble`, then appears once it is gone.
 * Uses a tiny in-memory DOM + MutationObserver shim (no browser needed).
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

class FakeClassList {}

class FakeElement {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.dataset = {};
    this.style = {};
    this.listeners = new Map();
    this.className = '';
    this.textContent = '';
    this._hidden = false;
    this.classList = new FakeClassList();
  }
  get id() {
    return this.attributes.get('id') || '';
  }
  set id(v) {
    this.setAttribute('id', v);
  }
  get hidden() {
    return this._hidden;
  }
  set hidden(v) {
    this._hidden = Boolean(v);
    if (this._hidden) this.attributes.set('hidden', '');
    else this.attributes.delete('hidden');
    this.ownerDocument._notify({ type: 'attributes', target: this, attributeName: 'hidden' });
  }
  get isConnected() {
    let n = this;
    while (n) {
      if (n === this.ownerDocument) return true;
      n = n.parentNode;
    }
    return false;
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    this.ownerDocument._notify({ type: 'attributes', target: this, attributeName: name });
  }
  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }
  appendChild(node) {
    node.parentNode = this;
    this.children.push(node);
    this.ownerDocument._notify({ type: 'childList', target: this, addedNodes: [node] });
    return node;
  }
  append(...nodes) {
    for (const n of nodes) this.appendChild(n);
  }
  removeChild(node) {
    const i = this.children.indexOf(node);
    if (i >= 0) this.children.splice(i, 1);
    node.parentNode = null;
    this.ownerDocument._notify({ type: 'childList', target: this, removedNodes: [node] });
    return node;
  }
  remove() {
    this.parentNode?.removeChild(this);
  }
  addEventListener(type, fn) {
    const list = this.listeners.get(type) || [];
    list.push(fn);
    this.listeners.set(type, list);
  }
  removeEventListener(type, fn) {
    const list = this.listeners.get(type) || [];
    this.listeners.set(type, list.filter((f) => f !== fn));
  }
  dispatch(type, ev = {}) {
    for (const fn of this.listeners.get(type) || []) {
      fn({ type, preventDefault() {}, stopPropagation() {}, ...ev });
    }
  }
  contains(node) {
    let n = node;
    while (n) {
      if (n === this) return true;
      n = n.parentNode;
    }
    return false;
  }
}

class FakeDocument extends FakeElement {
  constructor() {
    super(null, '#document');
    this.ownerDocument = this;
    this.observers = [];
    this.documentElement = new FakeElement(this, 'html');
    this.head = new FakeElement(this, 'head');
    this.body = new FakeElement(this, 'body');
    this.documentElement.appendChild(this.head);
    this.documentElement.appendChild(this.body);
    this.appendChild(this.documentElement);
  }
  createElement(tag) {
    return new FakeElement(this, tag);
  }
  getElementById(id) {
    const walk = (n) => {
      if (n.id === id && n.isConnected) return n;
      for (const c of n.children) {
        const hit = walk(c);
        if (hit) return hit;
      }
      return null;
    };
    return walk(this);
  }
  _notify(record) {
    for (const obs of this.observers) obs._queue(record);
  }
}

class FakeMutationObserver {
  constructor(cb) {
    this.cb = cb;
    this.records = [];
    this.targets = [];
    this.options = null;
    this.scheduled = false;
  }
  observe(target, options = {}) {
    this.targets.push(target);
    this.options = options;
    target.ownerDocument.observers.push(this);
  }
  disconnect() {
    for (const t of this.targets) {
      const doc = t.ownerDocument;
      doc.observers = doc.observers.filter((o) => o !== this);
    }
    this.targets = [];
    this.records = [];
  }
  _queue(record) {
    const o = this.options || {};
    if (record.type === 'childList' && !o.childList) return;
    if (record.type === 'attributes') {
      if (!o.attributes) return;
      if (o.attributeFilter && !o.attributeFilter.includes(record.attributeName)) return;
    }
    if (!o.subtree && !this.targets.includes(record.target)) return;
    this.records.push(record);
    if (!this.scheduled) {
      this.scheduled = true;
      queueMicrotask(() => {
        this.scheduled = false;
        const recs = this.records;
        this.records = [];
        if (recs.length && this.targets.length) this.cb(recs, this);
      });
    }
  }
}

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

const flush = async () => {
  for (let i = 0; i < 3; i += 1) await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
};

let saved;
let doc;

beforeEach(() => {
  saved = {
    document: globalThis.document,
    MutationObserver: globalThis.MutationObserver
  };
  doc = new FakeDocument();
  globalThis.document = doc;
  globalThis.MutationObserver = FakeMutationObserver;
});

afterEach(() => {
  globalThis.document = saved.document;
  globalThis.MutationObserver = saved.MutationObserver;
});

async function loadClass() {
  const mod = await import('./LandscapeSuggestUI.js');
  return mod.LandscapeSuggestUI;
}

function addBubble() {
  const overlay = doc.getElementById('ui-overlay') || (() => {
    const o = doc.createElement('div');
    o.id = 'ui-overlay';
    doc.body.appendChild(o);
    return o;
  })();
  const b = doc.createElement('div');
  b.id = 'flower-blow-welcome-bubble';
  overlay.appendChild(b);
  return b;
}

const landscape = () => doc.getElementById('ft-landscape-suggest');
const visible = () => {
  const el = landscape();
  return Boolean(el && !el.hidden);
};

describe('LandscapeSuggestUI defers to flower-blow welcome bubble', () => {
  it('hides while the welcome bubble is visible (bubble mounts after the hint)', async () => {
    const LandscapeSuggestUI = await loadClass();
    const ui = new LandscapeSuggestUI(doc.body, { storage: memoryStorage() });
    ui.sync({ narrow: true, portrait: true });
    assert.equal(visible(), true);
    addBubble();
    await flush();
    assert.equal(visible(), false);
    assert.equal(landscape().getAttribute('aria-hidden'), 'true');
  });

  it('stays hidden when the bubble is already present before the hint mounts, even after sync()', async () => {
    const LandscapeSuggestUI = await loadClass();
    addBubble();
    const ui = new LandscapeSuggestUI(doc.body, { storage: memoryStorage() });
    ui.sync({ narrow: true, portrait: true });
    ui.sync({ narrow: true, portrait: true });
    await flush();
    assert.equal(visible(), false);
  });

  it('appears once the welcome bubble is removed or hidden', async () => {
    const LandscapeSuggestUI = await loadClass();
    const ui = new LandscapeSuggestUI(doc.body, { storage: memoryStorage() });
    ui.sync({ narrow: true, portrait: true });
    const bubble = addBubble();
    await flush();
    assert.equal(visible(), false);

    bubble.remove();
    await flush();
    assert.equal(visible(), true);
    assert.equal(landscape().getAttribute('aria-hidden'), 'false');

    const again = addBubble();
    await flush();
    assert.equal(visible(), false);
    again.style.display = 'none';
    again.setAttribute('style', 'display:none');
    await flush();
    assert.equal(visible(), true);
  });

  it('Got it dismisses the hint and persists dismissal across remount', async () => {
    const LandscapeSuggestUI = await loadClass();
    const storage = memoryStorage();
    const ui = new LandscapeSuggestUI(doc.body, { storage });
    ui.sync({ narrow: true, portrait: true });
    const bubble = addBubble();
    await flush();
    assert.equal(visible(), false);
    bubble.remove();
    await flush();
    assert.equal(visible(), true);

    ui.dismissBtn.dispatch('click');
    await flush();
    assert.equal(visible(), false);
    assert.equal(storage.getItem('focus-tiger.landscape-hint-dismissed.v1'), '1');

    // later churn (bubble shows and leaves) and a re-sync must not bring it back
    const b2 = addBubble();
    await flush();
    b2.remove();
    await flush();
    ui.sync({ narrow: true, portrait: true });
    assert.equal(visible(), false);

    ui.destroy();
    const ui2 = new LandscapeSuggestUI(doc.body, { storage });
    ui2.sync({ narrow: true, portrait: true });
    await flush();
    assert.equal(visible(), false);
  });

  it('never shows on wide screens regardless of the bubble', async () => {
    const LandscapeSuggestUI = await loadClass();
    const ui = new LandscapeSuggestUI(doc.body, { storage: memoryStorage() });
    ui.sync({ narrow: false, portrait: true });
    await flush();
    assert.equal(visible(), false);
    const b = addBubble();
    await flush();
    b.remove();
    await flush();
    assert.equal(visible(), false);
  });
});
