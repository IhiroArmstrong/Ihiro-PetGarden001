/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards: WhySamatiaDeckUI + ZenCinemaCardUI + WorkEndInviteUI
 * + TodayDirectionOptionsBannerUI (offline, minimal DOM stub inlined, no Chromium).
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  WORK_END_PREFERENCE_STORAGE_KEY
} from '../core/workEndPreference.js';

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



const quietSpeech = { start() {}, stop() {} };

describe('WhySamatiaDeckUI edge guards', () => {
  it('skip closes once; skip / live CTA during fade-out do not re-fire callbacks', async () => {
    freshEnv();
    const { WhySamatiaDeckUI } = await import('./WhySamatiaDeckUI.js');
    const log = [];
    const ui = new WhySamatiaDeckUI(document.body, {
      brandLineSpeech: quietSpeech,
      onSkip: () => log.push('skip'),
      onClose: () => log.push('close'),
      onLiveCta: (id) => log.push('cta:' + id)
    });
    ui.open({ manual: true });
    assert.equal(ui.isOpen(), true);
    ui.skipBtn.click();
    assert.equal(ui.isOpen(), false);
    assert.deepEqual(log, ['close', 'skip']);
    ui.skipBtn.click();
    ui.root.querySelector('.why-samatia-deck__cta').click();
    document.dispatch('keydown', { key: 'Escape' });
    assert.deepEqual(log, ['close', 'skip']);
  });

  it('goal choices during fade-out after close do not fire onGoalChoice', async () => {
    freshEnv();
    const { WhySamatiaDeckUI } = await import('./WhySamatiaDeckUI.js');
    const log = [];
    const ui = new WhySamatiaDeckUI(document.body, {
      brandLineSpeech: quietSpeech,
      onGoalChoice: (c) => log.push(c),
      onSecondarySelect: (id) => log.push('sec:' + id)
    });
    ui.open({ manual: true });
    ui._setPage(4);
    const opts = ui.root.querySelector('.why-samatia-deck__options').querySelectorAll('button');
    assert.ok(opts.length > 0);
    ui.close();
    for (const b of opts) b.click();
    ui._handleGoalChoice('browse');
    ui._handleSecondaryChoice('x', 'y');
    assert.deepEqual(log, []);
  });

  it('reopen during fade stays visible; destroy removes listeners and root', async () => {
    freshEnv();
    const { WhySamatiaDeckUI } = await import('./WhySamatiaDeckUI.js');
    const ui = new WhySamatiaDeckUI(document.body, { brandLineSpeech: quietSpeech });
    ui.open({ manual: true });
    ui.close();
    ui.open({ manual: true });
    await sleep(500);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.root.classList.contains('is-visible'), true);
    ui.destroy();
    assert.equal(document.listenerCount('keydown'), 0);
    assert.equal(document.body.children.includes(ui.root), false);
    ui.skipBtn.click();
    assert.equal(ui.isOpen(), false);
  });

  it('page navigation clamps out-of-range indexes', async () => {
    freshEnv();
    const { WhySamatiaDeckUI } = await import('./WhySamatiaDeckUI.js');
    const ui = new WhySamatiaDeckUI(document.body, { brandLineSpeech: quietSpeech });
    ui.open({ manual: true });
    ui._setPage(99);
    const last = ui.getPageIndex();
    assert.ok(last >= 1);
    ui._setPage(1000);
    assert.equal(ui.getPageIndex(), last);
    ui._setPage(-5);
    assert.equal(ui.getPageIndex(), 0);
    ui.destroy();
  });
});

describe('ZenCinemaCardUI edge guards', () => {
  it('Watch opens external once; second click during fade-out does not open again', async () => {
    freshEnv();
    const opened = [];
    globalThis.open = (u) => { opened.push(u); return null; };
    const { ZenCinemaCardUI } = await import('./ZenCinemaCardUI.js');
    let closes = 0;
    const ui = new ZenCinemaCardUI(document.body, { onClose: () => { closes += 1; } });
    ui.open();
    ui.open();
    ui.openBtn.click();
    assert.equal(opened.length, 1);
    assert.equal(ui.isOpen(), false);
    ui.openBtn.click();
    ui.openBtn.click();
    assert.equal(opened.length, 1);
    assert.equal(closes, 1);
    ui.destroy();
  });

  it('cancel then Watch during fade does not open YouTube; reopen works', async () => {
    freshEnv();
    const opened = [];
    globalThis.open = (u) => { opened.push(u); return null; };
    const { ZenCinemaCardUI } = await import('./ZenCinemaCardUI.js');
    const ui = new ZenCinemaCardUI(document.body);
    ui.open();
    ui.cancelBtn.click();
    ui.openBtn.click();
    assert.equal(opened.length, 0);
    ui.open();
    await sleep(500);
    assert.equal(ui.root.hidden, false);
    ui.openBtn.click();
    assert.equal(opened.length, 1);
    ui.destroy();
    assert.equal(document.listenerCount('keydown'), 0);
    assert.equal(document.listenerCount('pointerdown'), 0);
  });
});

describe('WorkEndInviteUI edge guards', () => {
  function setup(log) {
    freshEnv();
    localStorage.setItem(WORK_END_PREFERENCE_STORAGE_KEY, JSON.stringify({ hour: 18, minute: 0 }));
    return { log };
  }
  const inviteRoots = () => document.body.querySelectorAll('.work-end-invite');

  it('Not now then Yes during fade does not accept and the fading card is still removed', async () => {
    const log = [];
    setup(log);
    let slots = 0;
    const { WorkEndInviteUI } = await import('./WorkEndInviteUI.js');
    const ui = new WorkEndInviteUI(document.body, {
      requestSlot: () => { slots += 1; return true; },
      releaseSlot: () => { slots -= 1; },
      onAccept: () => log.push('accept'),
      onDismiss: (r) => log.push('dismiss:' + r)
    });
    assert.equal(ui.tryShow(), true);
    const root = ui.root;
    root.querySelector('.work-end-invite__no').click();
    assert.deepEqual(log, ['dismiss:dismiss']);
    assert.equal(slots, 0);
    root.querySelector('.work-end-invite__yes').click();
    root.querySelector('.work-end-invite__no').click();
    assert.deepEqual(log, ['dismiss:dismiss']);
    assert.equal(slots, 0);
    await sleep(600);
    assert.equal(inviteRoots().length, 0, 'fading root removed after fade');
    ui.destroy();
  });

  it('Yes double click accepts once', async () => {
    const log = [];
    setup(log);
    const { WorkEndInviteUI } = await import('./WorkEndInviteUI.js');
    const ui = new WorkEndInviteUI(document.body, {
      requestSlot: () => true, releaseSlot: () => {},
      onAccept: () => log.push('accept'), onDismiss: (r) => log.push('dismiss:' + r)
    });
    ui.tryShow();
    const yes = ui.root.querySelector('.work-end-invite__yes');
    yes.click();
    yes.click();
    assert.deepEqual(log, ['accept']);
    assert.equal(inviteRoots().length, 0);
    ui.destroy();
  });

  it('destroy during fade removes the fading card', async () => {
    const log = [];
    setup(log);
    const { WorkEndInviteUI } = await import('./WorkEndInviteUI.js');
    const ui = new WorkEndInviteUI(document.body, { requestSlot: () => true, releaseSlot: () => {}, onAccept: () => {} });
    ui.tryShow();
    ui.hide();
    assert.equal(inviteRoots().length, 1);
    ui.destroy();
    assert.equal(inviteRoots().length, 0);
    await sleep(600);
    assert.equal(inviteRoots().length, 0);
  });

  it('re-show during fade drops the old fading card; no preference means no show', async () => {
    const log = [];
    setup(log);
    const { WorkEndInviteUI } = await import('./WorkEndInviteUI.js');
    const ui = new WorkEndInviteUI(document.body, { requestSlot: () => true, releaseSlot: () => {}, onAccept: () => log.push('accept') });
    ui.tryShow();
    const old = ui.root;
    ui.hide();
    assert.equal(ui.tryShow(), true);
    // the previous fading card finishes its own fade timer (not dropped early)
    assert.equal(inviteRoots().length, 2);
    old.querySelector('.work-end-invite__yes').click();
    assert.deepEqual(log, [], 'stale fading card cannot accept');
    await sleep(600);
    assert.equal(document.body.children.includes(old), false);
    assert.equal(inviteRoots().length, 1);
    ui.destroy();
    localStorage.removeItem(WORK_END_PREFERENCE_STORAGE_KEY);
    assert.equal(ui.tryShow(), false);
  });
});

describe('TodayDirectionOptionsBannerUI edge guards', () => {
  it('CTA / dismiss during fade-out after hide do not fire handlers', async () => {
    freshEnv();
    const { TodayDirectionOptionsBannerUI } = await import('./TodayDirectionOptionsBannerUI.js');
    const log = [];
    const ui = new TodayDirectionOptionsBannerUI(document.body, {
      onCta: () => log.push('cta'),
      onDismiss: () => { log.push('dismiss'); ui.hide(); }
    });
    ui.show();
    await sleep(5);
    assert.equal(ui.isVisible(), true);
    ui.dismissBtn.click();
    assert.deepEqual(log, ['dismiss']);
    ui.ctaBtn.click();
    ui.dismissBtn.click();
    assert.deepEqual(log, ['dismiss']);
    await sleep(400);
    assert.equal(ui.element.hidden, true);
    ui.dispose();
  });

  it('repeated show resets auto-dismiss; dispose clears timers and observer', async () => {
    freshEnv();
    const { TodayDirectionOptionsBannerUI } = await import('./TodayDirectionOptionsBannerUI.js');
    const ui = new TodayDirectionOptionsBannerUI(document.body, {});
    ui.show();
    const t1 = ui._autoDismissTimer;
    ui.show();
    assert.notEqual(ui._autoDismissTimer, null);
    void t1;
    ui.hide({ immediate: true });
    assert.equal(ui._autoDismissTimer, null);
    assert.equal(ui.element.hidden, true);
    ui.show();
    ui.dispose();
    assert.equal(ui._autoDismissTimer, null);
    assert.equal(ui._overlayObserver, null);
    assert.equal(document.body.children.includes(ui.element), false);
  });
});
