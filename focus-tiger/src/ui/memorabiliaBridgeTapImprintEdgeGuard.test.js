/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards: HomeMemorabiliaSlotUI + HonestyBridgeCtaUI + IdleYinTapAnchorUI
 * + PracticeImprintCardUI + EmailJourneyEmptyLibraryChipUI
 * (offline, minimal DOM stub inlined, no Chromium).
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
    get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === globalThis.document?.body || n === globalThis.document?.head; },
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


globalThis.MutationObserver = class { constructor(cb) { this.cb = cb; } observe() {} disconnect() {} };
const IMPRINT_KEY = 'focus-tiger.practice-imprint.v1';

describe('HomeMemorabiliaSlotUI edge guards', () => {
  it('empty preview hides slot under home v2; corrupt storage does not throw', async () => {
    freshEnv();
    const { HomeMemorabiliaSlotUI } = await import('./HomeMemorabiliaSlotUI.js');
    const slot = document.createElement('div');
    document.body.appendChild(slot);
    const ui = new HomeMemorabiliaSlotUI({ slot });
    ui.sync(true);
    assert.equal(slot.hidden, true);
    localStorage.setItem(IMPRINT_KEY, '{bad json');
    assert.doesNotThrow(() => ui.sync(true));
    assert.equal(slot.hidden, true);
    assert.doesNotThrow(() => ui.sync(false));
  });

  it('awarded imprint shows latest + count; enter button and card body proxy once each; destroy clears and is idempotent', async () => {
    freshEnv();
    const { HomeMemorabiliaSlotUI } = await import('./HomeMemorabiliaSlotUI.js');
    localStorage.setItem(IMPRINT_KEY, JSON.stringify({ awardedIds: ['imprint-minutes-600'], revealedIds: [], awardedAt: { 'imprint-minutes-600': '2026-03-01T00:00:00.000Z' } }));
    const slot = document.createElement('div');
    document.body.appendChild(slot);
    const calls = [];
    const ui = new HomeMemorabiliaSlotUI({ slot, wide: { proxyMenuItem: (k) => calls.push(k) } });
    ui.sync(true);
    assert.equal(slot.hidden, false);
    assert.match(ui.countEl.textContent, /1/);
    assert.equal(ui.thumbEl.hidden, false);
    ui.enterBtn.click();
    assert.deepEqual(calls, ['yin-coin']);
    slot.children[0].dispatch('click', { target: ui.thumbEl });
    assert.deepEqual(calls, ['yin-coin', 'yin-coin']);
    ui.sync(false);
    assert.equal(slot.hidden, true);
    ui.destroy();
    assert.equal(slot.children.length, 0);
    assert.equal(ui.enterBtn, null);
    assert.doesNotThrow(() => ui.destroy());
    assert.doesNotThrow(() => ui.sync(true));
  });

  it('no slot / no document: constructor and sync are no-ops', async () => {
    freshEnv();
    const { HomeMemorabiliaSlotUI } = await import('./HomeMemorabiliaSlotUI.js');
    const ui = new HomeMemorabiliaSlotUI({});
    assert.doesNotThrow(() => { ui.sync(true); ui.destroy(); });
  });
});

describe('HonestyBridgeCtaUI edge guards', () => {
  async function setup() {
    freshEnv();
    const { HonestyBridgeCtaUI } = await import('./HonestyBridgeCtaUI.js');
    const { HonestyBridgeCtaController } = await import('../core/HonestyBridgeCtaController.js');
    const log = [];
    const ui = new HonestyBridgeCtaUI(document.body);
    const c = new HonestyBridgeCtaController({
      ui,
      onAccept: () => log.push('accept'),
      onDecline: () => log.push('decline'),
      onHidden: () => log.push('hidden')
    });
    return { ui, c, log };
  }
  const mounted = () => Boolean(document.getElementById('honesty-bridge-cta'));
  const backdropMounted = () => Boolean(document.getElementById('honesty-bridge-cta-backdrop'));

  it('Yes then clicks during the 280ms fade-out do not answer twice; node + backdrop removed after fade', async () => {
    const { ui, c, log } = await setup();
    c.onHonestyCheckInComplete();
    assert.equal(c.isVisible(), true);
    const [yes, no] = ui.root.querySelectorAll('button');
    yes.click();
    yes.click();
    no.click();
    assert.deepEqual(log, ['hidden', 'accept']);
    assert.equal(mounted(), true, 'fading node stays for the transition');
    await sleep(320);
    assert.equal(mounted(), false);
    assert.equal(backdropMounted(), false);
  });

  it('controller hide() during fade, then re-show within fade keeps the new card mounted', async () => {
    const { ui, c, log } = await setup();
    c.onHonestyCheckInComplete();
    c.hide();
    c.hide();
    await sleep(100);
    c.onHonestyCheckInComplete();
    await sleep(320);
    assert.equal(c.isVisible(), true);
    assert.equal(mounted(), true);
    assert.equal(backdropMounted(), true);
    const [, no] = ui.root.querySelectorAll('button');
    no.click();
    assert.deepEqual(log, ['hidden', 'hidden', 'decline']);
    await sleep(320);
    assert.equal(mounted(), false);
  });

  it('repeated show reuses one root and one backdrop; dispose unmounts and unsubscribes locale', async () => {
    const { ui, c } = await setup();
    c.onHonestyCheckInComplete();
    ui.show();
    ui.show();
    assert.equal(document.body.querySelectorAll('#honesty-bridge-cta').length, 1);
    assert.equal(document.body.querySelectorAll('#honesty-bridge-cta-backdrop').length, 1);
    ui.dispose();
    assert.equal(mounted(), false);
    assert.equal(backdropMounted(), false);
    ui.hide();
    await sleep(320);
    assert.equal(mounted(), false);
    assert.doesNotThrow(() => ui.dispose());
  });
});

describe('IdleYinTapAnchorUI edge guards', () => {
  it('taps ignored while disarmed; armed taps forward; disarm hides root and hint', async () => {
    freshEnv();
    const { IdleYinTapAnchorUI } = await import('./IdleYinTapAnchorUI.js');
    let taps = 0;
    const ui = new IdleYinTapAnchorUI(document.body, { onTap: () => { taps += 1; } });
    assert.equal(ui.root.hidden, true);
    ui.hit.click();
    assert.equal(taps, 0);
    ui.setArmed(true);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.isArmed(), true);
    ui.setHintVisible(true);
    assert.equal(ui.isHintVisible(), true);
    ui.hit.click();
    ui.hit.click();
    assert.equal(taps, 2);
    ui.setArmed(false);
    assert.equal(ui.root.hidden, true);
    assert.equal(ui.isHintVisible(), false);
    assert.equal(ui.isArmed(), false);
    ui.hit.click();
    assert.equal(taps, 2);
    ui.setHintVisible(true);
    assert.equal(ui.isHintVisible(), false, 'hint cannot show while disarmed');
    ui.dispose();
  });

  it('dispose removes document pointer listeners, hint resize listener and root; double dispose is safe', async () => {
    freshEnv();
    const { IdleYinTapAnchorUI } = await import('./IdleYinTapAnchorUI.js');
    const ui = new IdleYinTapAnchorUI(document.body, {});
    assert.equal(document.listenerCount('pointerdown'), 1);
    assert.equal(document.listenerCount('pointercancel'), 1);
    ui.setArmed(true);
    ui.setHintVisible(true);
    assert.equal(window.listenerCount('resize'), 1);
    ui.dispose();
    for (const e of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
      assert.equal(document.listenerCount(e), 0, e);
    }
    assert.equal(window.listenerCount('resize'), 0);
    assert.equal(document.body.children.includes(ui.root), false);
    assert.doesNotThrow(() => ui.dispose());
    assert.equal(document.listenerCount('pointerdown'), 0);
  });

  it('hint layout timers scheduled then hidden/disposed do not throw later', async () => {
    freshEnv();
    const { IdleYinTapAnchorUI } = await import('./IdleYinTapAnchorUI.js');
    const ui = new IdleYinTapAnchorUI(document.body, {});
    ui.setArmed(true);
    ui.setHintVisible(true);
    ui.setHintVisible(false);
    ui.dispose();
    await sleep(450);
    assert.equal(document.body.children.includes(ui.root), false);
  });
});

describe('PracticeImprintCardUI edge guards', () => {
  async function setup(state) {
    freshEnv();
    const { PracticeImprintCardUI } = await import('./PracticeImprintCardUI.js');
    if (state !== undefined) localStorage.setItem(IMPRINT_KEY, typeof state === 'string' ? state : JSON.stringify(state));
    const log = [];
    const ui = new PracticeImprintCardUI(document.body, {
      storage: localStorage,
      onOpen: () => log.push('open'),
      onClose: () => log.push('close')
    });
    return { ui, log };
  }
  const awarded = { awardedIds: ['imprint-minutes-600'], revealedIds: [], awardedAt: { 'imprint-minutes-600': '2026-03-01T00:00:00.000Z' } };

  it('nothing awarded / corrupt storage / unknown or prototype catalogId never opens', async () => {
    for (const state of [undefined, '{bad', { awardedIds: [], revealedIds: [] }]) {
      const { ui, log } = await setup(state);
      ui.open();
      ui.open({ catalogId: 'imprint-minutes-600' });
      ui.open({ catalogId: '__proto__' });
      ui.open({ catalogId: 'constructor' });
      assert.equal(ui.isOpen(), false);
      assert.deepEqual(log, []);
      ui.close();
      assert.deepEqual(log, []);
    }
    const { ui } = await setup(awarded);
    ui.open({ catalogId: 'imprint-minutes-3000' });
    assert.equal(ui.isOpen(), false, 'not-yet-awarded tier does not open');
  });

  it('close before the first animation frame does not fade the card back in (stale rAF)', async () => {
    const { ui, log } = await setup(awarded);
    ui.open({ catalogId: 'imprint-minutes-600' });
    assert.equal(ui.isOpen(), true);
    ui.close();
    await sleep(10);
    assert.equal(ui.isOpen(), false);
    assert.equal(ui.root.classList.contains('is-open'), false, 'stale rAF must not re-add is-open');
    assert.equal(ui.backdrop.classList.contains('is-open'), false);
    await sleep(260);
    assert.equal(ui.root.hidden, true);
    assert.equal(ui.backdrop.hidden, true);
    assert.equal(document.body.classList.contains('ft-practice-imprint-open'), false);
    assert.deepEqual(log, ['open', 'close']);
  });

  it('normal open adds is-open on next frame; double close fires onClose once; reopen during fade stays open', async () => {
    const { ui, log } = await setup(awarded);
    ui.open({ catalogId: 'imprint-minutes-600' });
    await sleep(10);
    assert.equal(ui.root.classList.contains('is-open'), true);
    ui.closeBtn.click();
    ui.closeBtn.click();
    ui.close();
    assert.deepEqual(log, ['open', 'close']);
    document.dispatch('keydown', { key: 'Escape' });
    assert.deepEqual(log, ['open', 'close']);
    ui.open({ catalogId: 'imprint-minutes-600' });
    await sleep(10);
    await sleep(260);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.root.classList.contains('is-open'), true);
    ui.backdrop.dispatch('click', { target: ui.backdrop });
    assert.equal(ui.isOpen(), false);
    assert.deepEqual(log, ['open', 'close', 'open', 'close']);
    await sleep(260);
    assert.equal(ui.root.hidden, true);
  });

  it('invalid awardedAt string does not crash the card (season text falls back without throwing)', async () => {
    const { ui } = await setup({ ...awarded, awardedAt: { 'imprint-minutes-600': 'not-a-date' } });
    assert.doesNotThrow(() => ui.open({ catalogId: 'imprint-minutes-600' }));
    assert.equal(ui.isOpen(), true);
    assert.equal(typeof ui.seasonEl.textContent, 'string');
    ui.close();
    await sleep(260);
  });
});

describe('EmailJourneyEmptyLibraryChipUI edge guards', () => {
  it('starts hidden; setVisible only accepts true; visible clicks forward onRestore; destroy removes node and is idempotent', async () => {
    freshEnv();
    const { EmailJourneyEmptyLibraryChipUI } = await import('./EmailJourneyEmptyLibraryChipUI.js');
    let n = 0;
    const ui = new EmailJourneyEmptyLibraryChipUI(document.body, { onRestore: () => { n += 1; } });
    assert.equal(ui.isVisible(), false);
    assert.equal(ui.root.hidden, true);
    ui.setVisible('yes');
    assert.equal(ui.isVisible(), false);
    ui.setVisible(true);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.root.classList.contains('is-visible'), true);
    ui.root.click();
    assert.equal(n, 1);
    ui.setVisible(true);
    assert.equal(document.body.querySelectorAll('#email-journey-empty-library-chip').length, 1);
    ui.setVisible(false);
    assert.equal(ui.root.hidden, true);
    assert.equal(ui.root.classList.contains('is-visible'), false);
    ui.destroy();
    assert.equal(document.body.children.includes(ui.root), false);
    assert.doesNotThrow(() => ui.destroy());
  });

  it('missing onRestore handler: click does not throw', async () => {
    freshEnv();
    const { EmailJourneyEmptyLibraryChipUI } = await import('./EmailJourneyEmptyLibraryChipUI.js');
    const ui = new EmailJourneyEmptyLibraryChipUI(document.body);
    ui.setVisible(true);
    assert.doesNotThrow(() => ui.root.click());
    ui.destroy();
  });
});
