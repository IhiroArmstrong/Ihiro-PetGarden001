/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards: ArtCollectionPanelUI + CoPracticeContractPanelUI + FocusDurationPickerUI
 * + EmailJourneyRestorePanelUI (offline, minimal DOM stub, no Chromium, fetch stubbed).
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

describe('ArtCollectionPanelUI edge guards', () => {
  it('corrupt owned-piece sources render without throwing', async () => {
    const { body } = freshEnv();
    const { ArtCollectionPanelUI } = await import('./ArtCollectionPanelUI.js');
    for (const bad of [null, undefined, 42, 'x', [], { a: null }, { 'gold-duck-yi': 'junk' }]) {
      const ui = new ArtCollectionPanelUI(body, { ownedPieces: () => bad });
      ui.open();
      ui._refreshTexts();
      assert.equal(ui.isOpen(), true);
      ui.close();
    }
  });

  it('close → reopen during fade-out stays visible; repeated open/close is idempotent', async () => {
    const { body, doc } = freshEnv();
    const { ArtCollectionPanelUI } = await import('./ArtCollectionPanelUI.js');
    let opens = 0;
    let closes = 0;
    const kd0 = doc.listenerCount('keydown');
    const ui = new ArtCollectionPanelUI(body, { onOpen: () => opens++, onClose: () => closes++ });
    ui.open();
    ui.open();
    ui.reveal();
    assert.equal(opens, 1);
    ui.close();
    ui.close();
    assert.equal(closes, 1);
    ui.open();
    await sleep(450);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.isOpen(), true);
    ui.close();
    await sleep(450);
    assert.equal(ui.root.hidden, true);
    assert.equal(doc.listenerCount('keydown'), kd0 + 1, 'one keydown listener per instance');
  });

  it('buy double click sends one checkout request; network failure shows calm copy and unlocks', async () => {
    const { body } = freshEnv();
    const { ArtCollectionPanelUI } = await import('./ArtCollectionPanelUI.js');
    const { ART_EDITION_SETS } = await import('../core/artEditionCatalog.js');
    let calls = 0;
    const d = deferred();
    // Desktop shell path: checkout POST goes through the IPC bridge (stubbed, offline).
    globalThis.desktopShell = {
      isDesktop: true,
      cloudPostJson: () => { calls++; return d.p; },
      openExternal: async () => {}
    };
    const ui = new ArtCollectionPanelUI(body, { ownedPieces: () => ({}) });
    ui.open();
    ui.emailInput.value = 'person@example.com';
    const id = ART_EDITION_SETS[0].id;
    const card = ui._cards.get(id);
    const p1 = ui._buy(id);
    const p2 = ui._buy(id);
    await sleep(5);
    d.rej(Object.assign(new Error('fetch failed ECONNREFUSED 10.0.0.1'), { status: 0 }));
    await Promise.all([p1, p2]);
    await sleep(5);
    delete globalThis.desktopShell;
    assert.equal(calls, 1, 'exactly one checkout request, got ' + calls);
    assert.equal(ui._busy, false);
    assert.equal(card.buy.disabled, false);
    const notice = card.notice.textContent;
    assert.ok(notice.length > 0);
    assert.doesNotMatch(notice, /ECONNREFUSED|fetch failed|10.0.0.1|TypeError/);
  });

  it('buy with missing / invalid email is blocked locally with a hint', async () => {
    const { body } = freshEnv();
    const { ArtCollectionPanelUI } = await import('./ArtCollectionPanelUI.js');
    const { ART_EDITION_SETS } = await import('../core/artEditionCatalog.js');
    let calls = 0;
    globalThis.fetch = async () => { calls++; throw new Error('should not be called'); };
    const ui = new ArtCollectionPanelUI(body, { ownedPieces: () => ({}) });
    ui.open();
    const id = ART_EDITION_SETS[0].id;
    for (const email of ['', '   ', 'not-an-email']) {
      ui.emailInput.value = email;
      await ui._buy(id);
    }
    assert.equal(calls, 0);
    assert.equal(ui._cards.get(id).notice.hidden, false);
  });
});

describe('CoPracticeContractPanelUI edge guards', () => {
  it('double close fires onClose once; reopen during fade-out stays visible', async () => {
    const { body } = freshEnv();
    const { CoPracticeContractPanelUI } = await import('./CoPracticeContractPanelUI.js');
    let closes = 0;
    const ui = new CoPracticeContractPanelUI(body, { onClose: () => closes++ });
    ui.openPanel();
    ui.openPanel();
    assert.equal(ui.isOpen(), true);
    ui.closePanel();
    ui.closePanel();
    assert.equal(closes, 1);
    ui.openPanel();
    await sleep(350);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.isOpen(), true);
    ui.closePanel();
    await sleep(350);
    assert.equal(ui.root.hidden, true);
    ui.destroy();
    assert.equal(body.contains(ui.root), false);
  });

  it('locale refresh while open re-renders body without duplicating the root', async () => {
    const { body } = freshEnv();
    const { CoPracticeContractPanelUI } = await import('./CoPracticeContractPanelUI.js');
    const { setLocale } = await import('../locales/i18n.js');
    const ui = new CoPracticeContractPanelUI(body, {});
    ui.openPanel();
    const roots = body.children.filter((c) => c.id === 'co-practice-contract-panel').length;
    setLocale('ja');
    const ja = ui.titleEl.textContent;
    setLocale('en');
    assert.equal(body.children.filter((c) => c.id === 'co-practice-contract-panel').length, roots);
    assert.ok(ja.length > 0);
    assert.notEqual(ja, ui.titleEl.textContent);
    ui.destroy();
  });
});

describe('FocusDurationPickerUI edge guards', () => {
  it('chip click during hide() fade-out does not start a session', async () => {
    freshEnv();
    const { FocusDurationPickerUI } = await import('./FocusDurationPickerUI.js');
    const picked = [];
    let openEnded = 0;
    const ui = new FocusDurationPickerUI({
      onDurationSelected: (m) => picked.push(m),
      onOpenEndedSelected: () => openEnded++,
      showOpenEnded: () => true
    });
    ui.open();
    ui.hide();
    assert.equal(ui.phase, 'hidden');
    assert.ok(ui.root, 'root stays mounted during fade');
    const chip = ui.root.querySelectorAll('button').find((b) => b.dataset.focusDurationMinutes);
    chip.click();
    ui.selectOpenEnded();
    ui.selectDuration(25);
    assert.deepEqual(picked, []);
    assert.equal(openEnded, 0);
    await sleep(320);
    assert.equal(ui.root, null);
  });

  it('hide → open during fade keeps the picker usable and selectable', async () => {
    freshEnv();
    const { FocusDurationPickerUI } = await import('./FocusDurationPickerUI.js');
    const picked = [];
    const ui = new FocusDurationPickerUI({ onDurationSelected: (m) => picked.push(m) });
    ui.open();
    ui.hide();
    ui.open();
    await sleep(320);
    assert.equal(ui.phase, 'pick');
    assert.ok(ui.root);
    ui.selectDuration(45);
    assert.deepEqual(picked, [45]);
  });

  it('out-of-range / NaN / Infinity selections fall back to the default; repeat programmatic select after teardown fires again', async () => {
    freshEnv();
    const { FocusDurationPickerUI } = await import('./FocusDurationPickerUI.js');
    const picked = [];
    const ui = new FocusDurationPickerUI({ onDurationSelected: (m) => picked.push(m) });
    for (const v of [NaN, Infinity, -Infinity, -5, 0, 999, 'abc', undefined, null, {}]) {
      ui.open();
      ui.selectDuration(v);
      ui.selectDuration(v);
    }
    // The first select tears the picker down (root === null), so the repeat is a
    // programmatic call on a closed picker, not a fade-out chip click; it stays
    // callable (contract locked by uiPureHelpersWave10EdgeGuard on develop).
    assert.equal(picked.length, 20);
    assert.ok(picked.every((m) => Number.isFinite(m) && [10, 15, 25, 45].includes(m)), JSON.stringify(picked));
  });

  it('rapid open / locale re-render keeps a single root; dispose removes it', async () => {
    const { doc } = freshEnv();
    const { FocusDurationPickerUI } = await import('./FocusDurationPickerUI.js');
    const ui = new FocusDurationPickerUI({});
    ui.open();
    ui.open();
    ui.open();
    const overlay = doc.getElementById('ui-overlay') || doc.body;
    assert.equal(overlay.querySelectorAll('#focus-duration-picker').length, 1);
    ui.leave();
    ui.leave();
    assert.equal(ui.isOpen(), false);
    ui.open();
    ui.dispose();
    assert.equal(ui.root, null);
    assert.equal(overlay.querySelectorAll('#focus-duration-picker').length, 0);
  });
});

describe('EmailJourneyRestorePanelUI edge guards', () => {
  it('invalid email is rejected locally with calm copy and no network call', async () => {
    const { body } = freshEnv();
    const { EmailJourneyRestorePanelUI } = await import('./EmailJourneyRestorePanelUI.js');
    let calls = 0;
    globalThis.fetch = async () => { calls++; throw new TypeError('fetch failed'); };
    const ui = new EmailJourneyRestorePanelUI(body, { storage: memStorage() });
    ui.openPanel();
    for (const v of ['', 'nope', 'a@', '@b.com']) {
      ui.emailInput.value = v;
      await ui._onSendCode();
      assert.equal(ui._step, 'email');
      assert.equal(ui.statusEl.dataset.kind, 'error');
    }
    assert.equal(calls, 0);
    ui.destroy();
  });

  it('send-code double click issues one request; network failure shows calm copy and unlocks', async () => {
    const { body } = freshEnv();
    const { EmailJourneyRestorePanelUI } = await import('./EmailJourneyRestorePanelUI.js');
    let calls = 0;
    globalThis.fetch = async () => { calls++; await sleep(15); throw new TypeError('fetch failed ECONNREFUSED 127.0.0.1'); };
    const ui = new EmailJourneyRestorePanelUI(body, { storage: memStorage() });
    ui.openPanel();
    ui.emailInput.value = 'person@example.com';
    await Promise.all([ui._onSendCode(), ui._onSendCode(), ui._onSendCode()]);
    assert.ok(calls <= 1, 'calls=' + calls);
    assert.equal(ui._busy, false);
    assert.equal(ui.sendCodeBtn.disabled, false);
    assert.equal(ui.statusEl.dataset.kind, 'error');
    assert.doesNotMatch(ui.statusEl.textContent, /ECONNREFUSED|fetch failed|127.0.0.1|TypeError/);
    ui.destroy();
  });

  it('close while a request is in flight, reopen keeps lock until settle, then unlocks; fade reopen stays visible', async () => {
    const { body } = freshEnv();
    const { EmailJourneyRestorePanelUI } = await import('./EmailJourneyRestorePanelUI.js');
    globalThis.fetch = async () => { await sleep(30); throw new TypeError('fetch failed'); };
    const ui = new EmailJourneyRestorePanelUI(body, { storage: memStorage() });
    ui.openPanel();
    ui.emailInput.value = 'person@example.com';
    const p = ui._onSendCode();
    ui.closePanel();
    ui.openPanel();
    assert.equal(ui._busy, true);
    assert.equal(ui.sendCodeBtn.disabled, true);
    await p;
    assert.equal(ui._busy, false);
    assert.equal(ui.sendCodeBtn.disabled, false);
    ui.closePanel();
    ui.openPanel();
    await sleep(350);
    assert.equal(ui.root.hidden, false);
    ui.destroy();
    assert.equal(body.contains(ui.root), false);
  });
});
