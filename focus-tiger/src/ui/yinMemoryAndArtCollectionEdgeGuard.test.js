/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards: YinPersonalMemoryUI + YinArtCollectionPanelUI
 * (offline, minimal DOM stub inlined, no Chromium, desktop IPC / fetch stubbed).
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

function makeEl(tag = 'div') {
  const listeners = new Map();
  const attrs = new Map();
  const classes = new Set();
  const el = {
    tagName: String(tag).toUpperCase(), nodeType: 1, id: '', hidden: false, disabled: false,
    _text: '', value: '', checked: false, dataset: {}, children: [], childNodes: [], parentNode: null,
    style: new Proxy({}, { get(t, k) { if (k === 'setProperty') return (a, b) => { t[a] = b; }; if (k === 'removeProperty') return (a) => { delete t[a]; }; return t[k] ?? ''; }, set(t, k, v) { t[k] = v; return true; } }),
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
      toggle: (c, f) => { const on = f === undefined ? !classes.has(c) : Boolean(f); if (on) classes.add(c); else classes.delete(c); return on; }
    },
    get textContent() { return this._text || this.children.map((c) => c.textContent ?? '').join(''); },
    set textContent(v) { this._text = String(v ?? ''); this.children = []; this.childNodes = this.children; },
    get innerHTML() { return this._html ?? ''; },
    set innerHTML(v) { this._html = String(v); if (v === '') { this.children = []; this.childNodes = this.children; } },
    get className() { return [...classes].join(' '); },
    set className(v) { classes.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach((x) => classes.add(x)); },
    append(...ns) { for (const n of ns) this.appendChild(n); },
    appendChild(n) { if (typeof n === 'string') n = { nodeType: 3, textContent: n, children: [] }; n.parentNode = this; this.children.push(n); this.childNodes = this.children; return n; },
    prepend(...ns) { for (const n of ns.reverse()) { n.parentNode = this; this.children.unshift(n); } },
    insertBefore(n) { return this.appendChild(n); },
    replaceChildren(...ns) { this.children = []; this._text = ''; for (const n of ns) this.appendChild(n); },
    removeChild(n) { this.children = this.children.filter((c) => c !== n); this.childNodes = this.children; return n; },
    remove() { if (this.parentNode) { this.parentNode.children = this.parentNode.children.filter((c) => c !== this); this.parentNode.childNodes = this.parentNode.children; this.parentNode = null; } },
    replaceWith() {},
    setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'id') this.id = String(v); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    hasAttribute(k) { return attrs.has(k); },
    removeAttribute(k) { attrs.delete(k); },
    addEventListener(e, fn) { if (!listeners.has(e)) listeners.set(e, []); listeners.get(e).push(fn); },
    removeEventListener(e, fn) { if (listeners.has(e)) listeners.set(e, listeners.get(e).filter((x) => x !== fn)); },
    listenerCount(e) { return (listeners.get(e) || []).length; },
    dispatch(e, ev = {}) { for (const fn of [...(listeners.get(e) || [])]) fn({ target: this, preventDefault() {}, stopPropagation() {}, ...ev }); },
    click() { if (this.disabled) return; this.dispatch('click'); },
    focus() {}, blur() {}, select() {}, scrollIntoView() {},
    getBoundingClientRect() { return { width: 420, height: 320, top: 0, left: 0, right: 420, bottom: 320 }; },
    contains(n) { if (n === this) return true; return this.children.some((c) => c.contains?.(n)); },
    closest() { return null; },
    matches() { return false; },
    querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; },
    querySelectorAll(sel) {
      const out = []; const want = sel.replace(/^[.#]/, '').toUpperCase();
      const walk = (n) => { for (const c of n.children || []) { if (sel === '*' ) out.push(c); else if (!sel.startsWith('.') && !sel.startsWith('#') && !sel.startsWith('[') && c.tagName === want) out.push(c); else if (sel.startsWith('.') && c.classList?.contains(sel.slice(1))) out.push(c); else if (sel.startsWith('#') && c.id === sel.slice(1)) out.push(c); walk(c); } };
      walk(this); return out;
    },
    get firstChild() { return this.children[0] ?? null; },
    getContext() { return null; },
  };
  return el;
}

function installDom() {
  const head = makeEl('head'); const body = makeEl('body');
  const docL = new Map();
  const doc = {
    head, body, documentElement: makeEl('html'), activeElement: null,
    createElement: (t) => makeEl(t), createElementNS: (_n, t) => makeEl(t),
    createTextNode: (s) => ({ nodeType: 3, textContent: String(s), children: [] }),
    getElementById(id) { const all = [...head.querySelectorAll('*'), ...body.querySelectorAll('*')]; return all.find((e) => e.id === id) ?? null; },
    querySelector(s) { return body.querySelector(s) ?? head.querySelector(s); },
    querySelectorAll(s) { return [...body.querySelectorAll(s)]; },
    addEventListener(e, fn) { if (!docL.has(e)) docL.set(e, []); docL.get(e).push(fn); },
    removeEventListener(e, fn) { if (docL.has(e)) docL.set(e, docL.get(e).filter((x) => x !== fn)); },
    listenerCount(e) { return (docL.get(e) || []).length; },
    dispatch(e, ev = {}) { for (const fn of [...(docL.get(e) || [])]) fn({ target: body, preventDefault() {}, stopPropagation() {}, ...ev }); },
  };
  const winL = new Map();
  const win = {
    innerWidth: 1280, innerHeight: 800, location: { search: '', href: 'app://x/', assign() {} },
    setTimeout: (...a) => setTimeout(...a), clearTimeout: (x) => clearTimeout(x),
    requestAnimationFrame: (cb) => setTimeout(cb, 0), cancelAnimationFrame: (x) => clearTimeout(x),
    addEventListener(e, fn) { if (!winL.has(e)) winL.set(e, []); winL.get(e).push(fn); },
    removeEventListener(e, fn) { if (winL.has(e)) winL.set(e, winL.get(e).filter((x) => x !== fn)); },
    listenerCount(e) { return (winL.get(e) || []).length; },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
  };
  globalThis.document = doc; globalThis.window = win;
  globalThis.requestAnimationFrame = win.requestAnimationFrame;
  globalThis.HTMLElement = class {};
  return { doc, win, body, head };
}

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
}


function deferred() {
  let res, rej;
  const p = new Promise((r, j) => { res = r; rej = j; });
  return { p, res, rej };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function freshEnv() {
  const env = installDom();
  globalThis.localStorage = memStorage();
  globalThis.sessionStorage = memStorage();
  return env;
}





function memEntry(id, summary = 'likes quiet mornings') {
  return {
    id, kind: 'preference', summary, status: 'active', confidence: 'high',
    sourceRoute: 'confide_fallback', evidence: 'confide:turn:1',
    firstSeenAt: '2026-12-01T00:00:00Z', lastSeenAt: '2026-12-01T00:00:00Z'
  };
}

function installMemoryBridge({ memories = [], consent = 'granted', forgetImpl } = {}) {
  const store = { memories: [...memories], consent, forgetCalls: 0, getCalls: 0 };
  globalThis.desktopShell = {
    isDesktop: true,
    yinPersonalMemory: {
      getState: async () => { store.getCalls += 1; return { consent: store.consent, memories: store.memories }; },
      setConsent: async () => ({ consent: store.consent, memories: store.memories }),
      rememberFromConfide: async () => ({ consent: store.consent, memories: store.memories }),
      recordOptOut: async () => ({ consent: store.consent, memories: store.memories }),
      suppressPostRecallFromConfide: async () => ({ state: { consent: store.consent, memories: store.memories }, outcome: 'no_match' }),
      forget: async (id) => {
        store.forgetCalls += 1;
        if (forgetImpl) return forgetImpl(store, id);
        store.memories = store.memories.filter((m) => m.id !== id);
        return { consent: store.consent, memories: store.memories };
      }
    }
  };
  return store;
}

const rows = (ui) => ui.listEl.querySelectorAll('.yin-personal-memory__row');
const forgetBtns = (ui) => ui.listEl.querySelectorAll('.yin-personal-memory__forget');

describe('YinPersonalMemoryUI edge guards', () => {
  it('without desktop bridge open() is refused', async () => {
    freshEnv();
    delete globalThis.desktopShell;
    const { YinPersonalMemoryUI } = await import('./YinPersonalMemoryUI.js');
    const ui = new YinPersonalMemoryUI(document.body);
    assert.equal(ui.open(), false);
    assert.equal(ui.isOpen(), false);
    ui.destroy();
  });

  it('renders active entries and skips malformed ones without throwing', async () => {
    freshEnv();
    installMemoryBridge({ memories: [memEntry('m1'), null, 42, { id: 'bad' }, memEntry('m2', 'evening walk')] });
    const { YinPersonalMemoryUI } = await import('./YinPersonalMemoryUI.js');
    const ui = new YinPersonalMemoryUI(document.body);
    assert.equal(ui.open(), true);
    await sleep(10);
    assert.equal(rows(ui).length, 2);
    ui.destroy();
  });

  it('getState rejection falls back to empty list, no raw error surfaced', async () => {
    freshEnv();
    const store = installMemoryBridge({ memories: [memEntry('m1')] });
    globalThis.desktopShell.yinPersonalMemory.getState = async () => { throw new Error('EPIPE /Users/secret/path'); };
    const { YinPersonalMemoryUI } = await import('./YinPersonalMemoryUI.js');
    const ui = new YinPersonalMemoryUI(document.body);
    ui.open();
    await sleep(10);
    assert.equal(rows(ui).length, 0);
    assert.equal(ui.emptyEl.hidden, false);
    assert.doesNotMatch(ui.root.textContent, /EPIPE|secret/);
    void store;
    ui.destroy();
  });

  it('double-click Forget sends one forget request and removes the row', async () => {
    freshEnv();
    const store = installMemoryBridge({ memories: [memEntry('m1'), memEntry('m2')] });
    const { YinPersonalMemoryUI } = await import('./YinPersonalMemoryUI.js');
    const ui = new YinPersonalMemoryUI(document.body);
    ui.open();
    await sleep(10);
    const btn = forgetBtns(ui)[0];
    btn.click();
    btn.click();
    await sleep(10);
    assert.equal(store.forgetCalls, 1);
    assert.equal(store.memories.length, 1);
    assert.equal(rows(ui).length, 1);
    ui.destroy();
  });

  it('failed Forget (IPC rejects, bridge swallows) restores the row and stays visible after close/reopen', async () => {
    freshEnv();
    const store = installMemoryBridge({
      memories: [memEntry('m1')],
      forgetImpl: async () => { throw new Error('EIO'); }
    });
    const { YinPersonalMemoryUI } = await import('./YinPersonalMemoryUI.js');
    const ui = new YinPersonalMemoryUI(document.body);
    ui.open();
    await sleep(10);
    forgetBtns(ui)[0].click();
    await sleep(10);
    assert.equal(store.memories.length, 1, 'store still holds the entry');
    assert.equal(rows(ui).length, 1, 'row restored because forget did not persist');
    ui.close();
    await sleep(320);
    ui.open();
    await sleep(10);
    assert.equal(rows(ui).length, 1, 'reopen must not hide a memory that was never forgotten');
    // retry succeeds
    store.forgetCalls = 0;
    globalThis.desktopShell.yinPersonalMemory.forget = async (id) => {
      store.forgetCalls += 1;
      store.memories = store.memories.filter((m) => m.id !== id);
      return { consent: store.consent, memories: store.memories };
    };
    forgetBtns(ui)[0].click();
    await sleep(10);
    assert.equal(store.forgetCalls, 1);
    assert.equal(rows(ui).length, 0);
    assert.equal(ui.emptyEl.hidden, false);
    ui.destroy();
  });

  it('denied consent hides list and shows denied copy', async () => {
    freshEnv();
    installMemoryBridge({ memories: [memEntry('m1')], consent: 'denied' });
    const { YinPersonalMemoryUI } = await import('./YinPersonalMemoryUI.js');
    const ui = new YinPersonalMemoryUI(document.body);
    ui.open();
    await sleep(10);
    assert.equal(ui.deniedEl.hidden, false);
    assert.equal(ui.listEl.hidden, true);
    ui.destroy();
  });

  it('close/reopen during fade keeps panel visible; removeMemoryIfOpen syncs verbal forget', async () => {
    freshEnv();
    installMemoryBridge({ memories: [memEntry('m1'), memEntry('m2')] });
    const { YinPersonalMemoryUI } = await import('./YinPersonalMemoryUI.js');
    const closes = [];
    const ui = new YinPersonalMemoryUI(document.body, { onClose: () => closes.push(1) });
    ui.open();
    await sleep(10);
    ui.removeMemoryIfOpen('m1');
    assert.equal(rows(ui).length, 1);
    ui.close();
    ui.close();
    assert.equal(closes.length, 1);
    ui.open();
    await sleep(320);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    assert.equal(rows(ui).length, 2, "reopen re-reads the store (verbal forget did not persist here)");
    ui.destroy();
    assert.equal(document.listenerCount('keydown'), 0);
    assert.equal(document.listenerCount('pointerdown'), 0);
    assert.equal(document.body.children.includes(ui.root), false);
  });

  it('Escape closes only while open', async () => {
    freshEnv();
    installMemoryBridge({ memories: [] });
    const { YinPersonalMemoryUI } = await import('./YinPersonalMemoryUI.js');
    const ui = new YinPersonalMemoryUI(document.body);
    document.dispatch('keydown', { key: 'Escape' });
    assert.equal(ui.isOpen(), false);
    ui.open();
    document.dispatch('keydown', { key: 'Escape' });
    assert.equal(ui.isOpen(), false);
    ui.destroy();
  });
});

describe('YinArtCollectionPanelUI edge guards', () => {
  it('open/close are idempotent; reopen during fade stays visible', async () => {
    freshEnv();
    globalThis.fetch = async () => { throw new Error('offline'); };
    const { YinArtCollectionPanelUI } = await import('./YinArtCollectionPanelUI.js');
    const log = [];
    const ui = new YinArtCollectionPanelUI(document.body, { onOpen: () => log.push('open'), onClose: () => log.push('close') });
    ui.open();
    ui.open();
    assert.deepEqual(log, ['open']);
    assert.equal(ui.listEl.querySelectorAll('.yin-art-panel__row').length > 0, true);
    ui.close();
    ui.close();
    assert.deepEqual(log, ['open', 'close']);
    ui.open();
    await sleep(420);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    ui.close();
    await sleep(420);
    assert.equal(ui.root.hidden, true);
  });

  it('corrupt ownership / notice storage renders without throwing', async () => {
    freshEnv();
    localStorage.setItem('yin-art-collection-owned', '{not json');
    sessionStorage.setItem('yin-art-collection-notice', '[[[corrupt');
    const { YinArtCollectionPanelUI } = await import('./YinArtCollectionPanelUI.js');
    const ui = new YinArtCollectionPanelUI(document.body);
    ui.open();
    assert.equal(ui.isOpen(), true);
    assert.doesNotMatch(ui.root.textContent, /undefined|NaN|\[object/);
  });

  it('buy double click sends one checkout request; failure shows gentle copy and unlocks', async () => {
    freshEnv();
    let calls = 0;
    globalThis.fetch = async () => { calls += 1; throw new Error('ECONNREFUSED 127.0.0.1:8787'); };
    const { YinArtCollectionPanelUI } = await import('./YinArtCollectionPanelUI.js');
    const ui = new YinArtCollectionPanelUI(document.body);
    ui.open();
    ui.listEl.querySelectorAll('.yin-art-panel__row')[0].querySelector('.yin-art-panel__open').click();
    const buy = ui.detailEl.querySelector('.yin-art-panel__buy');
    assert.ok(buy);
    buy.click();
    buy.click();
    await sleep(20);
    assert.equal(calls, 1);
    assert.equal(ui._busy, false);
    assert.equal(ui.statusEl.hidden, false);
    assert.doesNotMatch(ui.statusEl.textContent, /ECONNREFUSED|127\.0\.0\.1|Error/);
    ui.detailEl.querySelector('.yin-art-panel__close').click();
    assert.equal(ui.detailEl.hidden, true);
  });

  it('Escape closes only when open and fires onClose once', async () => {
    freshEnv();
    const { YinArtCollectionPanelUI } = await import('./YinArtCollectionPanelUI.js');
    let closes = 0;
    const ui = new YinArtCollectionPanelUI(document.body, { onClose: () => { closes += 1; } });
    document.dispatch('keydown', { key: 'Escape' });
    assert.equal(closes, 0);
    ui.open();
    document.dispatch('keydown', { key: 'Escape' });
    document.dispatch('keydown', { key: 'Escape' });
    assert.equal(closes, 1);
    assert.equal(ui.isOpen(), false);
  });
});
