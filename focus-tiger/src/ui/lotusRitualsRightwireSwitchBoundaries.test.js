/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wave 12-I regression: restricted storage (localStorage getter throws
 * SecurityError) must not break the email journey D4 chrome sync, the
 * custom rituals library idle surface construction, or the home v2 right
 * rail visibility of the contemplative inquiry row.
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
  remove() {
    if (!this.parentNode) return;
    const i = this.parentNode.children.indexOf(this);
    if (i >= 0) this.parentNode.children.splice(i, 1);
    this.parentNode = null;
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
  closest() {
    return null;
  }
  contains() {
    return false;
  }
}

class FakeDocument extends FakeElement {
  constructor() {
    super(null, '#document');
    this.ownerDocument = this;
    this.documentElement = new FakeElement(this, 'html');
    this.head = new FakeElement(this, 'head');
    this.body = new FakeElement(this, 'body');
  }
  createElement(tag) {
    return new FakeElement(this, tag);
  }
  getElementById() {
    return null;
  }
}

let idleSurfaceCase = 0;

function memoryStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k)
  };
}

const saved = new Map();
const GLOBAL_KEYS = ['document', 'window', 'location', 'HTMLElement', 'Node', 'localStorage'];

beforeEach(() => {
  for (const k of GLOBAL_KEYS) {
    saved.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
  }
  const doc = new FakeDocument();
  globalThis.document = doc;
  globalThis.window = globalThis;
  globalThis.location = { search: '?product=1' };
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

function emailDeps() {
  return {
    overlayRoot: document.createElement('div'),
    requestOverlaySlot: () => ({ canShow: false }),
    buildLiveOverlaySnapshot: () => ({}),
    stateManager: { state: 'IDLE' },
    STATES: { FOCUSING: 'FOCUSING' },
    deriveReminderBusySessionTarget: () => false,
    getPracticedDateCount: () => 1,
    onOpenRestore() {}
  };
}

describe('emailJourneyD4Chrome restricted storage', () => {
  it('sync() does not throw when localStorage getter throws SecurityError', async () => {
    const { mountEmailJourneyD4Chrome } = await import('./emailJourneyD4Chrome.js');
    const api = mountEmailJourneyD4Chrome(emailDeps());
    denyLocalStorage();
    assert.doesNotThrow(() => api.sync());
  });

  it('sync() still works when storage is allowed', async () => {
    const { mountEmailJourneyD4Chrome } = await import('./emailJourneyD4Chrome.js');
    setLocalStorage(memoryStorage());
    const api = mountEmailJourneyD4Chrome(emailDeps());
    assert.doesNotThrow(() => api.sync());
    assert.equal(api.isSitPromptVisible(), false);
  });
});

describe('customRitualsLibraryIdleSurface restricted storage', () => {
  it('constructs the library panel when localStorage getter throws SecurityError', async () => {
    const { getCustomRitualsLibraryPanelUI } = await import(
      `./customRitualsLibraryIdleSurface.js?case=${++idleSurfaceCase}`
    );
    denyLocalStorage();
    let panel;
    assert.doesNotThrow(() => {
      panel = getCustomRitualsLibraryPanelUI(document.createElement('div'), (h) => h);
    });
    assert.ok(panel);
    assert.ok(panel._storage, 'panel gets an inert storage instead of throwing');
    assert.equal(panel._storage.getItem('anything'), null);
  });

  it('uses globalThis.localStorage when access is allowed', async () => {
    const { getCustomRitualsLibraryPanelUI } = await import(
      `./customRitualsLibraryIdleSurface.js?case=${++idleSurfaceCase}`
    );
    const store = memoryStorage();
    setLocalStorage(store);
    const panel = getCustomRitualsLibraryPanelUI(document.createElement('div'), (h) => h);
    assert.equal(panel._storage, store);
  });
});

describe('homeLayoutV2RightWire contemplative inquiry restricted storage', () => {
  it('does not throw when localStorage getter throws SecurityError', async () => {
    const { isHomeLayoutV2RightRowVisible } = await import('./homeLayoutV2RightWire.js');
    denyLocalStorage();
    let visible;
    assert.doesNotThrow(() => {
      visible = isHomeLayoutV2RightRowVisible('contemplative-inquiry');
    });
    assert.equal(visible, true);
  });

  it('still honors a stored disabled flag when storage is allowed', async () => {
    const { isHomeLayoutV2RightRowVisible } = await import('./homeLayoutV2RightWire.js');
    const mod = await import('../core/contemplativeInquiryMemory.js');
    const key = mod.CONTEMPLATIVE_INQUIRY_STORAGE_KEY;
    if (!key) {
      setLocalStorage(memoryStorage());
      assert.equal(isHomeLayoutV2RightRowVisible('contemplative-inquiry'), true);
      return;
    }
    setLocalStorage(memoryStorage({ [key]: JSON.stringify({ disabled: true }) }));
    assert.equal(isHomeLayoutV2RightRowVisible('contemplative-inquiry'), false);
    setLocalStorage(memoryStorage());
    assert.equal(isHomeLayoutV2RightRowVisible('contemplative-inquiry'), true);
  });

  it('other rows keep their visibility', async () => {
    const { isHomeLayoutV2RightRowVisible } = await import('./homeLayoutV2RightWire.js');
    denyLocalStorage();
    assert.equal(isHomeLayoutV2RightRowVisible('quiet-together'), true);
    assert.equal(isHomeLayoutV2RightRowVisible('guided-meditation'), true);
  });
});

describe('homeLayoutV2Switch restricted storage', () => {
  it('falls back to default on under restricted storage', async () => {
    const { isHomeLayoutV2Enabled } = await import('./homeLayoutV2Switch.js');
    denyLocalStorage();
    assert.equal(isHomeLayoutV2Enabled({ search: '?product=1' }), true);
    assert.equal(isHomeLayoutV2Enabled({ search: '?homeLayout=off' }), false);
  });
});
