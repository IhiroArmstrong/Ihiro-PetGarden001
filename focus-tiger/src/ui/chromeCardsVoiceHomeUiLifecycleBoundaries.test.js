/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wave 12-D regression: restricted-storage SecurityError and voice bridge
 * IPC rejection boundaries for chrome / home / card UI.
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
    style: {
      setProperty(a, b) { this[a] = b; },
      removeProperty(a) { delete this[a]; }
    },
    dataset: {},
    textContent: '',
    innerHTML: '',
    children: [],
    parentElement: null,
    value: '',
    maxLength: -1,
    append(...nodes) {
      for (const n of nodes) {
        this.children.push(n);
        if (n && typeof n === 'object') n.parentElement = this;
      }
    },
    appendChild(n) { this.append(n); return n; },
    insertBefore(n) { this.append(n); },
    contains(n) { return n === this || this.children.includes(n); },
    classList: {
      _t: new Set(),
      add(x) { this._t.add(x); },
      remove(x) { this._t.delete(x); },
      toggle(x, on) {
        if (on === undefined) {
          if (this._t.has(x)) this._t.delete(x); else this._t.add(x);
        } else if (on) this._t.add(x);
        else this._t.delete(x);
      },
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
    click() { this._fire('click'); },
    focus() {},
    dispatchEvent() { return true; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 60, height: 60 }; },
    setAttribute(k, v) { this['_a_' + k] = String(v); },
    getAttribute(k) { return this['_a_' + k] ?? null; },
    removeAttribute(k) { delete this['_a_' + k]; },
    querySelector() { return makeEl('span'); },
    querySelectorAll() { return []; },
    remove() {},
    replaceChildren() { this.children = []; },
    scrollIntoView() {},
    offsetWidth: 100,
    offsetHeight: 100
  };
  return el;
}

function installDom() {
  const styles = new Map();
  const ids = new Map();
  const body = makeEl('body');
  const head = makeEl('head');
  const track = (n) => { if (n && n.id) { styles.set(n.id, n); ids.set(n.id, n); } };
  head.appendChild = (n) => { track(n); head.children.push(n); return n; };
  head.append = head.appendChild;
  globalThis.document = {
    body,
    head,
    createElement: makeEl,
    getElementById: (id) => ids.get(id) || styles.get(id) || null,
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; },
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
  globalThis.window = {
    innerWidth: 1280,
    innerHeight: 800,
    location: { search: '' },
    setTimeout: (...a) => setTimeout(...a),
    clearTimeout: (...a) => clearTimeout(...a),
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame: (fn) => setTimeout(fn, 0)
  };
  globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
  globalThis.getComputedStyle = () => ({ display: 'flex', visibility: 'visible' });
  return body;
}

function throwingStorageGetter() {
  const err = new Error('The operation is insecure.');
  err.name = 'SecurityError';
  throw err;
}

function withRestrictedStorage(fn) {
  const prevLocal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const prevSession = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: throwingStorageGetter });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get: throwingStorageGetter });
  try {
    return fn();
  } finally {
    if (prevLocal) Object.defineProperty(globalThis, 'localStorage', prevLocal);
    else delete globalThis.localStorage;
    if (prevSession) Object.defineProperty(globalThis, 'sessionStorage', prevSession);
    else delete globalThis.sessionStorage;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function collectRejections(fn) {
  const seen = [];
  const onRej = (e) => seen.push(e);
  process.on('unhandledRejection', onRej);
  try {
    await fn();
    await sleep(30);
  } finally {
    process.off('unhandledRejection', onRej);
  }
  return seen;
}

describe('Wave 12-D restricted storage SecurityError', () => {
  it('NewsletterCaptureUI constructor survives blocked localStorage', async () => {
    const body = installDom();
    const { NewsletterCaptureUI } = await import('./NewsletterCaptureUI.js');
    withRestrictedStorage(() => {
      const ui = new NewsletterCaptureUI(body);
      assert.equal(ui._storage, null);
      ui.open();
    });
  });

  it('NewsletterCaptureUI keeps an explicitly injected storage', async () => {
    const body = installDom();
    const { NewsletterCaptureUI } = await import('./NewsletterCaptureUI.js');
    const storage = { getItem: () => null, setItem() {}, removeItem() {} };
    const ui = new NewsletterCaptureUI(body, { storage });
    assert.equal(ui._storage, storage);
  });

  it('HomeSanctuaryNavFanUI constructor survives blocked localStorage', async () => {
    const body = installDom();
    const { HomeSanctuaryNavFanUI } = await import('./HomeSanctuaryNavFanUI.js');
    withRestrictedStorage(() => {
      const ui = new HomeSanctuaryNavFanUI(body);
      assert.equal(ui._storage, null);
    });
  });

  it('HomeThreeZoneUI constructor/sync survives blocked localStorage', async () => {
    installDom();
    const { HomeThreeZoneUI } = await import('./HomeThreeZoneUI.js');
    withRestrictedStorage(() => {
      const ui = new HomeThreeZoneUI();
      ui.sync();
    });
  });

  it('YinArtCollectionPanelUI constructor/render survives blocked storages', async () => {
    const body = installDom();
    const { YinArtCollectionPanelUI } = await import('./YinArtCollectionPanelUI.js');
    withRestrictedStorage(() => {
      const ui = new YinArtCollectionPanelUI(body);
      ui.open();
      assert.equal(ui._local(), null);
      assert.equal(ui._session(), null);
    });
  });
});

function installVoiceBridge(bridge) {
  globalThis.desktopShell = { isDesktop: true, voiceInput: bridge };
}

function rejectingBridge() {
  return {
    async getGate() { return {}; },
    async start() { throw new Error('ipc start failed'); },
    async stop() { throw new Error('ipc stop failed'); },
    async snapshot() { throw new Error('ipc snapshot failed'); },
    onStatus() { return () => {}; },
    onLevel() { return () => {}; }
  };
}

for (const [file, cls, mkOpts] of [
  ['./VoiceCommandChrome.js', 'VoiceCommandChrome', (body) => ({ mountParent: body })],
  ['./VoiceInputChrome.js', 'VoiceInputChrome', () => ({ textarea: makeEl('textarea') })]
]) {
  describe(`Wave 12-D ${cls} bridge rejection`, () => {
    it('start() rejection leaves error state without unhandled rejection', async () => {
      const body = installDom();
      installVoiceBridge(rejectingBridge());
      const mod = await import(file);
      const ui = new mod[cls](mkOpts(body));
      const rejs = await collectRejections(async () => {
        ui.speakBtn._fire('click');
      });
      assert.equal(ui._state, 'error');
      assert.deepEqual(rejs.map(String), []);
    });

    it('destroy() with rejecting snapshot has no unhandled rejection', async () => {
      const body = installDom();
      installVoiceBridge(rejectingBridge());
      const mod = await import(file);
      const ui = new mod[cls](mkOpts(body));
      const rejs = await collectRejections(async () => {
        ui.destroy();
      });
      assert.deepEqual(rejs.map(String), []);
    });
  });
}
