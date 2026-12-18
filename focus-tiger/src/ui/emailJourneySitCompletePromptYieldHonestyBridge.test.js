/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wave 5-F: the post-sit email prompt ("Want a way back if this device
 * forgets?") must never share the screen with the Honesty bridge card
 * ("Welcome back. Yin is awake."). Uses a tiny in-memory DOM +
 * MutationObserver shim (no browser needed).
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

class FakeClassList {
  constructor() {
    this.set = new Set();
  }
  add(...c) {
    for (const x of c) this.set.add(x);
  }
  remove(...c) {
    for (const x of c) this.set.delete(x);
  }
  contains(c) {
    return this.set.has(c);
  }
}

class FakeElement {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.nodeType = 1;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.dataset = {};
    this.style = {};
    this.listeners = new Map();
    this.className = '';
    this.textContent = '';
    this.hidden = false;
    this.classList = new FakeClassList();
  }
  get id() {
    return this.attributes.get('id') || '';
  }
  set id(v) {
    this.setAttribute('id', v);
  }
  get parentElement() {
    return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null;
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
  getBoundingClientRect() {
    return { top: 0, left: 0, width: 0, height: 0 };
  }
  closest(sel) {
    let n = this;
    while (n && n.nodeType === 1) {
      if (matchesSimple(n, sel)) return n;
      n = n.parentElement;
    }
    return null;
  }
  *descendants() {
    for (const c of this.children) {
      yield c;
      yield* c.descendants();
    }
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] || null;
  }
  querySelectorAll(sel) {
    const parts = sel.split(',').map((s) => s.trim());
    const out = [];
    for (const d of this.descendants()) {
      if (d.isConnected && parts.some((p) => matchesSimple(d, p))) out.push(d);
    }
    return out;
  }
}

function matchesSimple(el, sel) {
  if (sel.startsWith('#')) return el.id === sel.slice(1);
  if (sel.startsWith('.')) return String(el.className).split(/\s+/).includes(sel.slice(1));
  const m = sel.match(/^\[([\w-]+)="([^"]*)"\]$/);
  if (m) return el.getAttribute(m[1]) === m[2];
  return el.tagName === sel.toUpperCase();
}

class FakeDocument extends FakeElement {
  constructor() {
    super(null, '#document');
    this.ownerDocument = this;
    this.nodeType = 9;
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
    for (const d of this.descendants()) if (d.id === id && d.isConnected) return d;
    return null;
  }
  _notify(record) {
    for (const obs of [...this.observers]) obs._queue(record);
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

const flush = async () => {
  for (let i = 0; i < 3; i += 1) await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
};

let saved;
let doc;
let overlay;

beforeEach(() => {
  saved = {
    document: globalThis.document,
    window: globalThis.window,
    MutationObserver: globalThis.MutationObserver
  };
  doc = new FakeDocument();
  globalThis.document = doc;
  globalThis.window = globalThis.window || globalThis;
  globalThis.MutationObserver = FakeMutationObserver;
  overlay = doc.createElement('div');
  overlay.id = 'ui-overlay';
  doc.body.appendChild(overlay);
});

afterEach(() => {
  globalThis.document = saved.document;
  globalThis.MutationObserver = saved.MutationObserver;
});

async function makePrompt() {
  const { EmailJourneySitCompletePromptUI } = await import(
    './EmailJourneySitCompletePromptUI.js'
  );
  const calls = { request: 0, release: 0, dismiss: 0, save: 0, slotOk: true };
  const ui = new EmailJourneySitCompletePromptUI(overlay, {
    requestSlot: () => {
      calls.request += 1;
      return calls.slotOk;
    },
    releaseSlot: () => {
      calls.release += 1;
    },
    onSave: () => {
      calls.save += 1;
    },
    onDismiss: () => {
      calls.dismiss += 1;
    }
  });
  return { ui, calls };
}

function addCard(id, attrs = {}) {
  const el = doc.createElement('div');
  el.id = id;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  overlay.appendChild(el);
  return el;
}

const promptEl = () => doc.getElementById('email-journey-sit-complete-prompt');
const promptShown = () => Boolean(promptEl());

describe('EmailJourneySitCompletePromptUI yields to Honesty bridge / competing cards', () => {
  it('does not show while the Honesty bridge card is visible, shows once it closes', async () => {
    const bridge = addCard('honesty-bridge-cta');
    const { ui } = await makePrompt();
    assert.equal(ui.tryShow(), true);
    await flush();
    assert.equal(promptShown(), false, 'prompt must not share the screen with the bridge');
    assert.equal(ui.isVisible(), true, 'prompt stays logically wanted while deferred');

    bridge.remove();
    await flush();
    assert.equal(promptShown(), true, 'prompt appears alone after the bridge closes');
    ui.destroy();
  });

  it('also waits for the Honesty check-in panel and open aria-modal dialogs', async () => {
    const checkIn = addCard('honesty-check-in');
    const { ui } = await makePrompt();
    ui.tryShow();
    await flush();
    assert.equal(promptShown(), false);
    checkIn.remove();
    await flush();
    assert.equal(promptShown(), true);
    ui.destroy();

    const modal = addCard('some-modal', { 'aria-modal': 'true' });
    const second = await makePrompt();
    second.ui.tryShow();
    await flush();
    assert.equal(promptShown(), false);
    modal.setAttribute('aria-hidden', 'true');
    modal.hidden = true;
    await flush();
    assert.equal(promptShown(), true);
    second.ui.destroy();
  });

  it('yields immediately if the Honesty bridge opens after the prompt, resumes after it closes', async () => {
    const { ui, calls } = await makePrompt();
    ui.tryShow();
    await flush();
    assert.equal(promptShown(), true);

    const bridge = addCard('honesty-bridge-cta');
    await flush();
    assert.equal(promptShown(), false, 'prompt steps aside when the bridge opens');
    assert.equal(calls.release, 0, 'yielding does not release the slot or dismiss');
    assert.equal(calls.dismiss, 0);

    bridge.remove();
    await flush();
    assert.equal(promptShown(), true, 'prompt returns after the bridge closes');
    ui.destroy();
  });

  it('hide() while deferred cancels the deferred show (ineligible later)', async () => {
    const bridge = addCard('honesty-bridge-cta');
    const { ui, calls } = await makePrompt();
    ui.tryShow();
    ui.hide({ immediate: true });
    assert.equal(calls.release, 1);
    bridge.remove();
    await flush();
    assert.equal(promptShown(), false);
    assert.equal(ui.isVisible(), false);
    ui.destroy();
  });

  it('normal short sit completion: shows immediately and Not now dismisses cleanly', async () => {
    addCard('ft-narrow-options-drawer', { 'aria-modal': 'true', 'aria-hidden': 'true' });
    const closedModal = addCard('why-samatia-deck', { 'aria-modal': 'true' });
    closedModal.hidden = true;
    const { ui, calls } = await makePrompt();
    assert.equal(ui.tryShow(), true);
    assert.equal(promptShown(), true, 'no competing card: prompt shows synchronously');
    await flush();
    assert.equal(promptShown(), true);

    const notNow = promptEl().querySelector('.email-journey-sit-complete-prompt__not-now');
    notNow.dispatch('click');
    assert.equal(calls.dismiss, 1);
    assert.equal(ui.isVisible(), false);
    await new Promise((r) => setTimeout(r, 500));
    assert.equal(promptShown(), false);
    ui.destroy();
  });

  it('returns false and shows nothing when the overlay slot is denied', async () => {
    const { ui, calls } = await makePrompt();
    calls.slotOk = false;
    assert.equal(ui.tryShow(), false);
    assert.equal(promptShown(), false);
    ui.destroy();
  });
});
