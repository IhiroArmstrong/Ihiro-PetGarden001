/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards: DeskStartInviteUI + DigitalWallpapersCardUI + EmailJourneySitCompletePromptUI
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

describe('DeskStartInviteUI edge guards', () => {
  function setup() {
    freshEnv();
    localStorage.setItem('focus-tiger.desk-start-preference.v1', JSON.stringify({ hour: 9, minute: 0 }));
    const log = []; let slots = 0;
    return { log, slots: () => slots, handlers: {
      requestSlot: () => { slots += 1; return true; },
      releaseSlot: () => { slots -= 1; },
      onAccept: () => log.push('accept'),
      onDismiss: (r) => log.push('dismiss:' + r)
    } };
  }
  const roots = () => document.body.querySelectorAll('.desk-start-invite');

  it('no preference: tryShow returns false and mounts nothing', async () => {
    freshEnv();
    const { DeskStartInviteUI } = await import('./DeskStartInviteUI.js');
    const ui = new DeskStartInviteUI(document.body, { requestSlot: () => true, releaseSlot() {} });
    assert.equal(ui.tryShow(), false);
    assert.equal(roots().length, 0);
  });

  it('slot denied: tryShow returns false', async () => {
    freshEnv();
    localStorage.setItem('focus-tiger.desk-start-preference.v1', JSON.stringify({ hour: 9, minute: 0 }));
    const { DeskStartInviteUI } = await import('./DeskStartInviteUI.js');
    const ui = new DeskStartInviteUI(document.body, { requestSlot: () => false, releaseSlot() {} });
    assert.equal(ui.tryShow(), false);
    assert.equal(ui.isVisible(), false);
  });

  it('Not now then Yes / Not now during fade do not re-fire, fading card is removed', async () => {
    const s = setup();
    const { DeskStartInviteUI } = await import('./DeskStartInviteUI.js');
    const ui = new DeskStartInviteUI(document.body, s.handlers);
    assert.equal(ui.tryShow(), true);
    const root = ui.root;
    root.querySelector('.desk-start-invite__no').click();
    assert.deepEqual(s.log, ['dismiss:dismiss']);
    assert.equal(s.slots(), 0);
    root.querySelector('.desk-start-invite__yes').click();
    root.querySelector('.desk-start-invite__no').click();
    assert.deepEqual(s.log, ['dismiss:dismiss']);
    assert.equal(s.slots(), 0);
    await sleep(600);
    assert.equal(roots().length, 0, 'fading root removed after fade');
    ui.destroy();
  });

  it('Yes double click accepts once; destroy during fade removes the fading node', async () => {
    const s = setup();
    const { DeskStartInviteUI } = await import('./DeskStartInviteUI.js');
    const ui = new DeskStartInviteUI(document.body, s.handlers);
    ui.tryShow();
    const yes = ui.root.querySelector('.desk-start-invite__yes');
    yes.click(); yes.click();
    assert.deepEqual(s.log, ['accept']);
    assert.equal(s.slots(), 0);
    ui.tryShow();
    ui.hide();
    assert.equal(roots().length, 1);
    ui.destroy();
    assert.equal(roots().length, 0, 'destroy removes fading node');
    await sleep(600);
    assert.equal(roots().length, 0);
  });

  it('reshow during fade replaces the fading card with exactly one new card', async () => {
    const s = setup();
    const { DeskStartInviteUI } = await import('./DeskStartInviteUI.js');
    const ui = new DeskStartInviteUI(document.body, s.handlers);
    ui.tryShow();
    ui.hide();
    assert.equal(ui.tryShow(), true);
    ui.root.querySelector('.desk-start-invite__yes').click();
    assert.deepEqual(s.log, ['accept']);
    await sleep(600);
    assert.equal(roots().length, 0);
    ui.destroy();
  });
});

describe('EmailJourneySitCompletePromptUI edge guards', () => {
  function setup() {
    freshEnv();
    const log = []; let slots = 0;
    return { log, slots: () => slots, handlers: {
      requestSlot: () => { slots += 1; return true; },
      releaseSlot: () => { slots -= 1; },
      onSave: () => log.push('save'),
      onDismiss: () => log.push('dismiss')
    } };
  }
  const roots = () => document.body.querySelectorAll('.email-journey-sit-complete-prompt');

  it('Not now then Save / Not now during fade do not re-fire, fading prompt is removed', async () => {
    const s = setup();
    const { EmailJourneySitCompletePromptUI } = await import('./EmailJourneySitCompletePromptUI.js');
    const ui = new EmailJourneySitCompletePromptUI(document.body, s.handlers);
    assert.equal(ui.tryShow(), true);
    const root = ui.root;
    root.querySelector('.email-journey-sit-complete-prompt__not-now').click();
    assert.deepEqual(s.log, ['dismiss']);
    assert.equal(s.slots(), 0);
    root.querySelector('.email-journey-sit-complete-prompt__save').click();
    root.querySelector('.email-journey-sit-complete-prompt__not-now').click();
    assert.deepEqual(s.log, ['dismiss']);
    assert.equal(s.slots(), 0);
    await sleep(600);
    assert.equal(roots().length, 0, 'fading root removed after fade');
    ui.destroy();
  });

  it('Save double click saves once; destroy during fade removes the fading node and observer', async () => {
    const s = setup();
    const { EmailJourneySitCompletePromptUI } = await import('./EmailJourneySitCompletePromptUI.js');
    const ui = new EmailJourneySitCompletePromptUI(document.body, s.handlers);
    ui.tryShow();
    const save = ui.root.querySelector('.email-journey-sit-complete-prompt__save');
    save.click(); save.click();
    assert.deepEqual(s.log, ['save']);
    assert.equal(s.slots(), 0);
    ui.tryShow();
    ui.hide();
    assert.equal(roots().length, 1);
    ui.destroy();
    assert.equal(roots().length, 0, 'destroy removes fading node');
    assert.equal(ui._yieldObserver, null);
    await sleep(600);
    assert.equal(roots().length, 0);
  });

  it('reshow during fade: new prompt buttons work, old fading buttons do not', async () => {
    const s = setup();
    const { EmailJourneySitCompletePromptUI } = await import('./EmailJourneySitCompletePromptUI.js');
    const ui = new EmailJourneySitCompletePromptUI(document.body, s.handlers);
    ui.tryShow();
    const old = ui.root;
    old.querySelector('.email-journey-sit-complete-prompt__not-now').click();
    ui.tryShow();
    old.querySelector('.email-journey-sit-complete-prompt__save').click();
    assert.deepEqual(s.log, ['dismiss']);
    ui.root.querySelector('.email-journey-sit-complete-prompt__save').click();
    assert.deepEqual(s.log, ['dismiss', 'save']);
    await sleep(600);
    assert.equal(roots().length, 0);
    ui.destroy();
  });
});

describe('DigitalWallpapersCardUI edge guards', () => {
  it('Save double click saves once; failed save keeps card open and unlocks button', async () => {
    freshEnv();
    const { DigitalWallpapersCardUI } = await import('./DigitalWallpapersCardUI.js');
    let saves = 0;
    const ui = new DigitalWallpapersCardUI(document.body, { saveImage: async ({ id }) => { saves += 1; return { ok: false, filename: '', id }; } });
    ui.open();
    ui.saveBtn.click(); ui.saveBtn.click();
    await sleep(5);
    assert.equal(saves, 1);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.saveBtn.disabled, false);
    ui.destroy();
  });

  it('Save during fade-out does not start a download', async () => {
    freshEnv();
    const { DigitalWallpapersCardUI } = await import('./DigitalWallpapersCardUI.js');
    let saves = 0;
    const ui = new DigitalWallpapersCardUI(document.body, { saveImage: async ({ id }) => { saves += 1; return { ok: false, filename: '', id }; } });
    ui.open();
    ui.close();
    ui.saveBtn.click();
    await sleep(5);
    assert.equal(saves, 0);
    await sleep(400);
    assert.equal(ui.root.hidden, true);
    ui.destroy();
  });

  it('late save success after close + reopen does not close the reopened card', async () => {
    freshEnv();
    const { DigitalWallpapersCardUI } = await import('./DigitalWallpapersCardUI.js');
    const log = [];
    const d = deferred();
    const ui = new DigitalWallpapersCardUI(document.body, { onClose: () => log.push('close'), saveImage: () => d.p });
    ui.open();
    ui.saveBtn.click();
    ui.close();
    await sleep(400);
    ui.open();
    d.res({ ok: true });
    await sleep(5);
    assert.equal(ui.isOpen(), true);
    assert.deepEqual(log, ['close']);
    ui.destroy();
  });

  it('save success while still open closes once', async () => {
    freshEnv();
    const { DigitalWallpapersCardUI } = await import('./DigitalWallpapersCardUI.js');
    const log = [];
    const ui = new DigitalWallpapersCardUI(document.body, { onClose: () => log.push('close'), saveImage: async ({ id }) => ({ ok: true, filename: 'x', id }) });
    ui.open();
    ui.saveBtn.click();
    await sleep(5);
    assert.equal(ui.isOpen(), false);
    assert.deepEqual(log, ['close']);
    ui.destroy();
  });

  it('Escape closes only while open; destroy removes listeners and nodes', async () => {
    freshEnv();
    const { DigitalWallpapersCardUI } = await import('./DigitalWallpapersCardUI.js');
    const log = [];
    const ui = new DigitalWallpapersCardUI(document.body, { onClose: () => log.push('close') });
    document.dispatch('keydown', { key: 'Escape' });
    assert.deepEqual(log, []);
    ui.open();
    document.dispatch('keydown', { key: 'Escape' });
    document.dispatch('keydown', { key: 'Escape' });
    assert.deepEqual(log, ['close']);
    ui.destroy();
    ui.destroy();
    assert.equal(document.listenerCount('keydown'), 0);
    assert.equal(document.listenerCount('pointerdown'), 0);
    assert.equal(ui.root.parentNode, null);
  });
});
