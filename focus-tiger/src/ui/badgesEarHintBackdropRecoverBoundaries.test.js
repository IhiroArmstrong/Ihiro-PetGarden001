/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wave 12-G regression: restricted storage (localStorage getter throws
 * SecurityError) must not break Sanctuary Enso mark construction or the
 * lotus practice-minutes notification wrapper.
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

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
    const cls = new Set();
    this.classList = {
      add: (...c) => c.forEach((x) => cls.add(x)),
      remove: (...c) => c.forEach((x) => cls.delete(x)),
      contains: (c) => cls.has(c),
      toggle: (c, f) => {
        const on = f === undefined ? !cls.has(c) : Boolean(f);
        if (on) cls.add(c);
        else cls.delete(c);
        return on;
      }
    };
  }
  get id() {
    return this.attributes.get('id') || '';
  }
  set id(v) {
    this.attributes.set('id', String(v));
  }
  get hidden() {
    return this._hidden;
  }
  set hidden(v) {
    this._hidden = Boolean(v);
  }
  get isConnected() {
    let n = this;
    while (n) {
      if (n === this.ownerDocument) return true;
      n = n.parentNode;
    }
    return false;
  }
  setAttribute(n, v) {
    this.attributes.set(n, String(v));
  }
  getAttribute(n) {
    return this.attributes.has(n) ? this.attributes.get(n) : null;
  }
  removeAttribute(n) {
    this.attributes.delete(n);
  }
  appendChild(n) {
    n.parentNode = this;
    this.children.push(n);
    return n;
  }
  append(...ns) {
    ns.forEach((n) => this.appendChild(n));
  }
  insertBefore(n, ref) {
    n.parentNode = this;
    const i = this.children.indexOf(ref);
    if (i >= 0) this.children.splice(i, 0, n);
    else this.children.push(n);
    return n;
  }
  removeChild(n) {
    const i = this.children.indexOf(n);
    if (i >= 0) this.children.splice(i, 1);
    n.parentNode = null;
    return n;
  }
  remove() {
    this.parentNode?.removeChild(this);
  }
  replaceChildren(...ns) {
    this.children.forEach((c) => (c.parentNode = null));
    this.children = [];
    ns.forEach((n) => this.appendChild(n));
  }
  addEventListener(t, f) {
    const l = this.listeners.get(t) || [];
    l.push(f);
    this.listeners.set(t, l);
  }
  removeEventListener(t, f) {
    const l = this.listeners.get(t) || [];
    this.listeners.set(t, l.filter((x) => x !== f));
  }
  querySelector() {
    return null;
  }
  querySelectorAll() {
    return [];
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 100, height: 100 };
  }
}

class FakeDocument extends FakeElement {
  constructor() {
    super(null, '#document');
    this.ownerDocument = this;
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
}

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k)
  };
}

const saved = new Map();
const GLOBAL_KEYS = ['document', 'window', 'HTMLElement', 'Node', 'MutationObserver', 'localStorage'];

beforeEach(() => {
  for (const k of GLOBAL_KEYS) {
    saved.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
  }
  const doc = new FakeDocument();
  globalThis.document = doc;
  const win = {
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener() {},
    removeEventListener() {},
    setTimeout,
    clearTimeout,
    document: doc
  };
  doc.defaultView = win;
  globalThis.window = win;
  globalThis.HTMLElement = FakeElement;
  globalThis.Node = FakeElement;
});

afterEach(() => {
  for (const k of GLOBAL_KEYS) {
    const d = saved.get(k);
    if (d) Object.defineProperty(globalThis, k, d);
    else delete globalThis[k];
  }
});

function denyLocalStorage() {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      const e = new Error('Access is denied for this document.');
      e.name = 'SecurityError';
      throw e;
    }
  });
}

function setLocalStorage(value) {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value
  });
}

describe('SanctuaryEnsoMarkChrome restricted storage', () => {
  it('constructs without throwing when localStorage getter throws SecurityError', async () => {
    const { SanctuaryEnsoMarkChrome } = await import('./SanctuaryEnsoMarkChrome.js');
    denyLocalStorage();
    let chrome;
    assert.doesNotThrow(() => {
      chrome = new SanctuaryEnsoMarkChrome(document.body, {});
    });
    assert.equal(chrome._storage, null);
    assert.equal(chrome.root.hidden, true);
    chrome.destroy();
  });

  it('refresh() stays safe under restricted storage', async () => {
    const { SanctuaryEnsoMarkChrome } = await import('./SanctuaryEnsoMarkChrome.js');
    denyLocalStorage();
    const chrome = new SanctuaryEnsoMarkChrome(document.body, {});
    assert.doesNotThrow(() => chrome.refresh());
    chrome.destroy();
  });

  it('still uses globalThis.localStorage when access is allowed', async () => {
    const { SanctuaryEnsoMarkChrome } = await import('./SanctuaryEnsoMarkChrome.js');
    const store = memoryStorage();
    setLocalStorage(store);
    const chrome = new SanctuaryEnsoMarkChrome(document.body, {});
    assert.equal(chrome._storage, store);
    chrome.destroy();
  });

  it('prefers an injected storage', async () => {
    const { SanctuaryEnsoMarkChrome } = await import('./SanctuaryEnsoMarkChrome.js');
    denyLocalStorage();
    const store = memoryStorage();
    const chrome = new SanctuaryEnsoMarkChrome(document.body, { storage: store });
    assert.equal(chrome._storage, store);
    chrome.destroy();
  });
});

describe('inAppNotificationBoot lotus minutes restricted storage', () => {
  function attach() {
    return import('./inAppNotificationBoot.js').then((m) => {
      const product = m.installInAppNotificationFromMain({
        idleChrome: { setHandlers() {} },
        stateManager: { state: 'idle' },
        mindfulToast: { show() {} },
        toastPlacement: 'x'
      });
      const calls = [];
      const runtime = {
        notePracticeMinutes(mins) {
          calls.push(mins);
          return { newBloomIndices: [] };
        },
        store: { getScoreEligibleLifetimeMinutes: () => 0 }
      };
      product.attachLotusPondRuntime(runtime);
      return { runtime, calls };
    });
  }

  it('notePracticeMinutes does not throw when localStorage getter throws SecurityError', async () => {
    denyLocalStorage();
    const { runtime, calls } = await attach();
    let result;
    assert.doesNotThrow(() => {
      result = runtime.notePracticeMinutes(5);
    });
    assert.deepEqual(calls, [5]);
    assert.deepEqual(result, { newBloomIndices: [] });
  });

  it('notePracticeMinutes still records minutes when storage is allowed', async () => {
    setLocalStorage(memoryStorage());
    const { runtime, calls } = await attach();
    runtime.notePracticeMinutes(3);
    assert.deepEqual(calls, [3]);
  });
});
