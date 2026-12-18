/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wave 12-E regression: restricted-storage SecurityError and Idle Document PiP
 * async open lifecycle boundaries for PiP / cards / bubbles / left-wire UI.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

function makeEl(tag) {
  const listeners = new Map();
  const el = {
    tagName: String(tag).toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    disabled: false,
    style: {},
    dataset: {},
    textContent: '',
    innerHTML: '',
    children: [],
    parentNode: null,
    parentElement: null,
    append(...nodes) {
      for (const n of nodes) {
        this.children.push(n);
        if (n && typeof n === 'object') {
          n.parentNode = this;
          n.parentElement = this;
        }
      }
    },
    appendChild(n) {
      this.append(n);
      return n;
    },
    contains(n) {
      return n === this || this.children.includes(n);
    },
    classList: {
      _t: new Set(),
      add(x) { this._t.add(x); },
      remove(x) { this._t.delete(x); },
      toggle() {},
      contains(x) { return this._t.has(x); }
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const a = listeners.get(type) || [];
      listeners.set(type, a.filter((x) => x !== fn));
    },
    _fire(type, ev = {}) {
      for (const fn of [...(listeners.get(type) || [])]) {
        fn({ preventDefault() {}, stopPropagation() {}, target: this, ...ev });
      }
    },
    focus() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 60, height: 60 }; },
    setAttribute(k, v) { this['_a_' + k] = String(v); },
    getAttribute(k) { return this['_a_' + k] ?? null; },
    removeAttribute(k) { delete this['_a_' + k]; },
    querySelector() { return makeEl('span'); },
    querySelectorAll() { return []; },
    remove() {
      if (this.parentNode) {
        this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
      }
      this.parentNode = null;
    },
    removeChild(c) {
      this.children = this.children.filter((x) => x !== c);
    }
  };
  return el;
}

function installDom() {
  const ids = new Map();
  const head = makeEl('head');
  head.appendChild = (n) => {
    if (n && n.id) ids.set(n.id, n);
    head.children.push(n);
    return n;
  };
  globalThis.document = {
    body: makeEl('body'),
    head,
    createElement: makeEl,
    getElementById: (id) => ids.get(id) || null,
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
  globalThis.window = globalThis;
  globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
}

function memoryStorage() {
  const mem = new Map();
  return {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  };
}

function throwingStorageGetter() {
  const err = new Error('The operation is insecure.');
  err.name = 'SecurityError';
  throw err;
}

function withStorages(local, session, fn) {
  const prevLocal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const prevSession = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, ...local });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, ...session });
  const restore = () => {
    if (prevLocal) Object.defineProperty(globalThis, 'localStorage', prevLocal);
    else delete globalThis.localStorage;
    if (prevSession) Object.defineProperty(globalThis, 'sessionStorage', prevSession);
    else delete globalThis.sessionStorage;
  };
  let result;
  try {
    result = fn();
  } catch (err) {
    restore();
    throw err;
  }
  if (result && typeof result.then === 'function') {
    return result.finally(restore);
  }
  restore();
  return result;
}

const restricted = { get: throwingStorageGetter };
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

async function collectRejections(fn) {
  const seen = [];
  const onRej = (e) => seen.push(e);
  process.on('unhandledRejection', onRej);
  try {
    await fn();
    await tick(30);
  } finally {
    process.off('unhandledRejection', onRej);
  }
  return seen;
}

describe('Wave 12-E restricted storage SecurityError', () => {
  it('DailyZenQuoteCardUI constructs and opens when localStorage access throws', async () => {
    installDom();
    const { DailyZenQuoteCardUI } = await import('./DailyZenQuoteCardUI.js');
    withStorages(restricted, restricted, () => {
      const ui = new DailyZenQuoteCardUI(makeEl('div'));
      ui.open();
      assert.equal(ui.isOpen(), true);
      ui.close();
      ui.destroy();
    });
  });

  it('ColdStartGoalCardUI constructs when localStorage/sessionStorage access throws', async () => {
    installDom();
    const { ColdStartGoalCardUI } = await import('./ColdStartGoalCardUI.js');
    withStorages(restricted, restricted, () => {
      const ui = new ColdStartGoalCardUI(makeEl('div'), { onChoice() {} });
      ui.open();
      assert.equal(ui.isOpen(), true);
      ui.close();
      ui.destroy();
    });
  });

  it('ContextualTeaTipBubbleUI constructs when localStorage access throws', async () => {
    installDom();
    const { ContextualTeaTipBubbleUI } = await import('./ContextualTeaTipBubbleUI.js');
    withStorages(restricted, restricted, () => {
      const ui = new ContextualTeaTipBubbleUI(makeEl('div'));
      assert.equal(ui.isVisible(), false);
    });
  });

  it('AdaptiveNextPracticeUI.afterEndCheckIn does not throw when localStorage access throws', async () => {
    installDom();
    const { AdaptiveNextPracticeUI } = await import('./AdaptiveNextPracticeUI.js');
    withStorages(restricted, restricted, () => {
      const ui = new AdaptiveNextPracticeUI(makeEl('div'));
      assert.doesNotThrow(() =>
        ui.afterEndCheckIn({ phase: 'end', reason: 'pick', label: 'tired' })
      );
    });
  });

  it('explicit injected storage is still used (DailyZenQuoteCardUI)', async () => {
    installDom();
    const { DailyZenQuoteCardUI } = await import('./DailyZenQuoteCardUI.js');
    const injected = memoryStorage();
    withStorages(restricted, restricted, () => {
      const ui = new DailyZenQuoteCardUI(makeEl('div'), { storage: injected });
      assert.equal(ui._storage, injected);
      ui.destroy();
    });
  });
});

function installPip() {
  installDom();
  const wins = [];
  let calls = 0;
  let delay = 20;
  globalThis.documentPictureInPicture = {
    requestWindow: async () => {
      calls += 1;
      await tick(delay);
      const w = {
        closed: false,
        document: { head: makeEl('head'), body: makeEl('body'), createElement: makeEl },
        addEventListener() {},
        close() { this.closed = true; }
      };
      wins.push(w);
      return w;
    }
  };
  return {
    wins,
    calls: () => calls,
    openCount: () => wins.filter((w) => !w.closed).length
  };
}

describe('Wave 12-E Idle Document PiP lifecycle', () => {
  it('double click while requestWindow is pending opens only one float', async () => {
    const pip = installPip();
    const store = memoryStorage();
    await withStorages({ value: store }, { value: store }, async () => {
      const { IdleCompanionPipUI } = await import('./IdleCompanionPipUI.js');
      const ui = new IdleCompanionPipUI(makeEl('div'), {
        getIsIdle: () => true,
        getSpriteFrameSrc: () => null
      });
      const p1 = ui.enterDocumentPip();
      const p2 = ui.enterDocumentPip();
      await Promise.all([p1, p2]);
      assert.equal(pip.calls(), 1);
      assert.equal(pip.openCount(), 1);
      ui.closeDocumentPip();
      assert.equal(pip.openCount(), 0);
      ui.destroy();
    });
  });

  it('destroy while requestWindow is pending closes the late float and starts no timer', async () => {
    const pip = installPip();
    const store = memoryStorage();
    await withStorages({ value: store }, { value: store }, async () => {
      const { IdleCompanionPipUI } = await import('./IdleCompanionPipUI.js');
      const ui = new IdleCompanionPipUI(makeEl('div'), {
        getIsIdle: () => true,
        getSpriteFrameSrc: () => null
      });
      const p = ui.enterDocumentPip();
      ui.destroy();
      await p;
      assert.equal(pip.openCount(), 0);
      assert.equal(ui.isPipOpen(), false);
      assert.equal(ui._pipTimer, null);
    });
  });

  it('leaving Idle while requestWindow is pending does not open the float', async () => {
    const pip = installPip();
    const store = memoryStorage();
    await withStorages({ value: store }, { value: store }, async () => {
      const { IdleCompanionPipUI } = await import('./IdleCompanionPipUI.js');
      let idle = true;
      const ui = new IdleCompanionPipUI(makeEl('div'), {
        getIsIdle: () => idle,
        getSpriteFrameSrc: () => null
      });
      const p = ui.enterDocumentPip();
      idle = false;
      ui.syncVisibility();
      await p;
      assert.equal(pip.openCount(), 0);
      assert.equal(ui.isPipOpen(), false);
      ui.destroy();
    });
  });

  it('restricted storage does not break opening the float', async () => {
    const pip = installPip();
    await withStorages(restricted, restricted, async () => {
      const { IdleCompanionPipUI } = await import('./IdleCompanionPipUI.js');
      const ui = new IdleCompanionPipUI(makeEl('div'), {
        getIsIdle: () => true,
        getSpriteFrameSrc: () => null
      });
      const rejections = await collectRejections(async () => {
        await ui.enterDocumentPip();
      });
      assert.equal(rejections.length, 0);
      assert.equal(ui.isPipOpen(), true);
      assert.equal(pip.openCount(), 1);
      assert.notEqual(ui._pipTimer, null);
      ui.destroy();
      assert.equal(pip.openCount(), 0);
    });
  });

  it('normal open then close still works', async () => {
    const pip = installPip();
    const store = memoryStorage();
    await withStorages({ value: store }, { value: store }, async () => {
      const { IdleCompanionPipUI } = await import('./IdleCompanionPipUI.js');
      const ui = new IdleCompanionPipUI(makeEl('div'), {
        getIsIdle: () => true,
        getSpriteFrameSrc: () => null
      });
      await ui.enterDocumentPip();
      assert.equal(ui.isPipOpen(), true);
      assert.equal(pip.openCount(), 1);
      ui.closeDocumentPip();
      assert.equal(ui.isPipOpen(), false);
      assert.equal(pip.openCount(), 0);
      // re-open after close is allowed (pending flag cleared)
      await ui.enterDocumentPip();
      assert.equal(ui.isPipOpen(), true);
      ui.destroy();
    });
  });
});
