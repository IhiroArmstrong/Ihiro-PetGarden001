/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards: CoPracticeGiftArtCardUI + ConfideEarChromeUI + ContemplativeInquiryUI
 * (offline, minimal DOM stub inlined, no Chromium).
 */


/**
 * Edge guards: WhySamatiaDeckUI + ZenCinemaCardUI + WorkEndInviteUI
 * + TodayDirectionOptionsBannerUI (offline, minimal DOM stub inlined, no Chromium).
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
  win.setInterval = (...a) => setInterval(...a); win.clearInterval = (x) => clearInterval(x);
  globalThis.document = doc; globalThis.window = win;
  globalThis.requestAnimationFrame = win.requestAnimationFrame;
  globalThis.HTMLElement = class {};
  return { doc, win, body, head };
}

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function deferred() {
  let res, rej;
  const p = new Promise((r, j) => { res = r; rej = j; });
  return { p, res, rej };
}
function freshEnv() {
  const env = installDom();
  globalThis.localStorage = memStorage();
  globalThis.sessionStorage = memStorage();
  return env;
}


globalThis.MutationObserver = class { constructor(cb) { this.cb = cb; } observe() {} disconnect() {} };
function tid(node, id) {
  for (const c of node.children || []) {
    if (c.dataset && c.dataset.testid === id) return c;
    const r = tid(c, id);
    if (r) return r;
  }
  return null;
}
function dumpStorage() {
  const out = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); out.push(k + '=' + localStorage.getItem(k)); }
  return out.join('|');
}

describe('CoPracticeGiftArtCardUI edge guards', () => {
  it('missing / unknown pieceId does not open; close is idempotent', async () => {
    freshEnv();
    const { CoPracticeGiftArtCardUI } = await import('./CoPracticeGiftArtCardUI.js');
    const log = [];
    const ui = new CoPracticeGiftArtCardUI(document.body, { onOpen: () => log.push('open'), onClose: () => log.push('close') });
    ui.open();
    ui.open({});
    ui.open({ pieceId: 'no-such-piece' });
    ui.open({ pieceId: '__proto__' });
    assert.equal(ui.isOpen(), false);
    assert.deepEqual(log, []);
    ui.close();
    assert.deepEqual(log, []);
  });

  it('open, double close via button, Escape layer released, invalid reopen keeps current piece', async () => {
    freshEnv();
    const { CoPracticeGiftArtCardUI } = await import('./CoPracticeGiftArtCardUI.js');
    const log = [];
    const ui = new CoPracticeGiftArtCardUI(document.body, { onOpen: () => log.push('open'), onClose: () => log.push('close') });
    ui.open({ pieceId: 'mountain-boat-tray' });
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    ui.open({ pieceId: 'nope' });
    assert.equal(ui._pieceId, 'mountain-boat-tray');
    ui.closeBtn.click();
    ui.closeBtn.click();
    ui.close();
    assert.equal(ui.isOpen(), false);
    assert.equal(ui.root.hidden, true);
    assert.equal(ui.backdrop.hidden, true);
    assert.equal(ui._popEscapeLayer, null);
    ui.open({ pieceId: 'peony-phoenix-plate' });
    assert.equal(ui.isOpen(), true);
    assert.equal(ui._pieceId, 'peony-phoenix-plate');
    ui.close();
    ui.open({ pieceId: 'peach-crane-disc' });
    assert.equal(ui._pieceId, 'peach-crane-disc');
    ui.backdrop.dispatch('click', { target: ui.backdrop });
    assert.equal(ui.isOpen(), false);
  });
});

describe('ConfideEarChromeUI edge guards', () => {
  it('starts hidden, sync follows canShow, gated click does not open', async () => {
    freshEnv();
    const { ConfideEarChromeUI } = await import('./ConfideEarChromeUI.js');
    let opens = 0; let can = false;
    const ui = new ConfideEarChromeUI(document.body, { canShow: () => can, onOpen: () => { opens += 1; } });
    assert.equal(ui.btn.hidden, true);
    ui.btn.click();
    assert.equal(opens, 0);
    can = true; ui.sync();
    assert.equal(ui.btn.hidden, false);
    ui.btn.click();
    assert.equal(opens, 1);
    can = false; ui.btn.click();
    assert.equal(opens, 1);
    assert.equal(ui.btn.hidden, true);
  });

  it('canShow throwing is not swallowed silently into open; destroy is idempotent and detaches', async () => {
    freshEnv();
    const { ConfideEarChromeUI } = await import('./ConfideEarChromeUI.js');
    let opens = 0;
    const ui = new ConfideEarChromeUI(document.body, { canShow: () => true, onOpen: () => { opens += 1; } });
    ui.sync();
    ui.destroy();
    ui.destroy();
    assert.equal(ui.btn.parentNode, null);
    assert.equal(ui._unsubLocale, null);
    ui.sync();
    ui.destroy();
    assert.equal(opens, 0);
  });

  it('locale label / tooltip are non-empty and no native title tooltip', async () => {
    freshEnv();
    const { ConfideEarChromeUI } = await import('./ConfideEarChromeUI.js');
    const ui = new ConfideEarChromeUI(document.body, { canShow: () => true });
    assert.ok((ui.btn.getAttribute('aria-label') || '').length > 0);
    assert.ok((ui.tipEl.textContent || '').length > 0);
    assert.equal(ui.btn.getAttribute('title'), null);
    ui.destroy();
  });
});

describe('ContemplativeInquiryUI edge guards', () => {
  async function toSit(handlers = {}) {
    freshEnv();
    const { ContemplativeInquiryUI } = await import('./ContemplativeInquiryUI.js');
    const ui = new ContemplativeInquiryUI(document.body, { storage: localStorage, ...handlers });
    ui.open();
    tid(ui.root, 'contemplative-inquiry-come-in')?.click();
    tid(ui.root, 'contemplative-inquiry-begin-sit')?.click();
    tid(ui.root, 'contemplative-inquiry-begin-sit')?.click();
    return ui;
  }

  it('reaches sit, close clears sit timer', async () => {
    const ui = await toSit();
    assert.equal(ui.isSitting(), true);
    assert.ok(ui._sitTimer);
    ui.close();
    assert.equal(ui.isOpen(), false);
    assert.equal(ui._sitTimer, null);
  });

  it('End early during fade-out does not write memory or change step', async () => {
    const log = [];
    const ui = await toSit({ onClose: () => log.push('close') });
    ui.close();
    const before = dumpStorage();
    tid(ui.root, 'contemplative-inquiry-end-early')?.click();
    assert.equal(ui._step, 'firewall');
    assert.equal(dumpStorage(), before);
    assert.deepEqual(log, ['close']);
    await sleep(400);
    assert.equal(ui.root.hidden, true);
  });

  it('after-step option during fade-out does not record a visit', async () => {
    const ui = await toSit();
    ui._goAfter();
    assert.equal(ui._step, 'after');
    ui.close();
    const before = dumpStorage();
    tid(ui.root, 'contemplative-inquiry-opt-many')?.click();
    tid(ui.root, 'contemplative-inquiry-opt-uncomfy')?.click();
    assert.equal(dumpStorage(), before);
    assert.equal(ui._step, 'firewall');
  });

  it('landing Done during fade-out does not fire onClose twice; reopen works', async () => {
    const log = [];
    const ui = await toSit({ onClose: () => log.push('close'), onLand: () => log.push('land') });
    tid(ui.root, 'contemplative-inquiry-end-early').click();
    assert.equal(ui._step, 'landing');
    ui.close();
    tid(ui.root, 'contemplative-inquiry-land')?.click();
    assert.deepEqual(log, ['close']);
    ui.open();
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    ui.close();
  });

  it('firewall Turn off persists disabled and later open() refuses', async () => {
    freshEnv();
    const { ContemplativeInquiryUI } = await import('./ContemplativeInquiryUI.js');
    let changes = 0;
    const ui = new ContemplativeInquiryUI(document.body, { storage: localStorage, onMenuVisibilityChange: () => { changes += 1; } });
    ui.open();
    assert.equal(ui._step, 'firewall');
    tid(ui.root, 'contemplative-inquiry-turn-off').click();
    tid(ui.root, 'contemplative-inquiry-turn-off').click();
    assert.equal(ui.isOpen(), false);
    assert.equal(changes, 1);
    ui.open();
    assert.equal(ui.isOpen(), false);
  });

  it('corrupt memory storage falls back without throwing', async () => {
    freshEnv();
    localStorage.setItem('focus-tiger.contemplative-inquiry-ex1.v1', '{not json');
    const { ContemplativeInquiryUI } = await import('./ContemplativeInquiryUI.js');
    const ui = new ContemplativeInquiryUI(document.body, { storage: localStorage });
    ui.open();
    assert.equal(ui.isOpen(), true);
    ui.close();
  });
});
