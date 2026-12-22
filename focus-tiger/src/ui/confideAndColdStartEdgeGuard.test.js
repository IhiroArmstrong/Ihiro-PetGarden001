/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards: ConfideToYinUI + ColdStartGoalCardUI (offline, minimal DOM stub, no Chromium).
 * Covers stale async sends after close→reopen (thinking indicator, 45s watchdog,
 * send lock), calm generate-failure fallback, double send, fade-out reopen,
 * double secondary choice, destroy listener cleanup, en/ja copy.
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
const CONSENT = JSON.stringify({
  consentVersion: 'confide_consent_v1',
  item1Accepted: true,
  item2Accepted: true,
  ageConfirmed: true
});
function setupConfideEnv() {
  const env = installDom();
  globalThis.localStorage = memStorage({ 'focus-tiger.confide-consent.v1': CONSENT });
  globalThis.sessionStorage = memStorage();
  return env;
}
const l3 = (text) => ({ text, hit: { route: 'listening', line: { id: 'x' } }, locale: 'en', corpusText: 'corpus fallback text' });

describe('ConfideToYinUI edge guards', () => {
  it('late L3 settle from a send abandoned by close→reopen keeps the newer pending thinking + watchdog', async () => {
    const { body } = setupConfideEnv();
    const { ConfideToYinUI } = await import('./ConfideToYinUI.js');
    const ui = new ConfideToYinUI(body, {});
    const d1 = deferred();
    let calls = 0;
    ui.bindDesktopCompanion({ generate: () => (++calls === 1 ? d1.p : new Promise(() => {})), onStatus: () => () => {} });
    ui.open();
    ui._runL3Generate(l3('first'));
    assert.equal(ui.thinkingEl.hidden, false);
    ui.close();
    ui.open();
    ui._runL3Generate(l3('second'));
    assert.equal(ui.thinkingEl.hidden, false);
    assert.equal(Boolean(ui._pendingWatchdogTimer), true);
    d1.res({ ok: true, text: 'late A', gateVersion: 1 });
    await sleep(10);
    assert.equal(ui.thinkingEl.hidden, false, 'newer send keeps its thinking indicator');
    assert.equal(Boolean(ui._pendingWatchdogTimer), true, 'newer send keeps its 45s watchdog');
    assert.equal(ui._sending, true);
    assert.notEqual(ui.replyEl.textContent, 'late A');
    ui.close();
    ui.destroy();
  });

  it('late hybrid / product-knowledge settle from a stale epoch does not hide a newer pending reply', async () => {
    const { body } = setupConfideEnv();
    const { ConfideToYinUI } = await import('./ConfideToYinUI.js');
    for (const method of ['_tryReadHybridThenContinue', '_tryProductKnowledgeThenContinue']) {
      const ui = new ConfideToYinUI(body, {});
      const d1 = deferred();
      let calls = 0;
      const next = () => (++calls === 1 ? d1.p : new Promise(() => {}));
      ui.bindDesktopCompanion({
        classifyReadTool: next,
        generate: () => new Promise(() => {}),
        onStatus: () => () => {}
      });
      ui.open();
      if (method === '_tryProductKnowledgeThenContinue') {
        ui._resolveProductKnowledgeRoute = next;
      }
      ui[method](l3('first'));
      ui.close();
      ui.open();
      ui._runL3Generate(l3('second'));
      assert.equal(Boolean(ui._pendingWatchdogTimer), true, method);
      d1.res({ ok: false });
      await sleep(10);
      assert.equal(ui.thinkingEl.hidden, false, method + ' thinking');
      assert.equal(Boolean(ui._pendingWatchdogTimer), true, method + ' watchdog');
      assert.equal(ui._sending, true, method + ' sending');
      ui.close();
      ui.destroy();
    }
  });

  it('stale live semantic classify settling after close→reopen does not unlock Send during the newer send', async () => {
    const { body } = setupConfideEnv();
    const { ConfideToYinUI } = await import('./ConfideToYinUI.js');
    const ui = new ConfideToYinUI(body, {});
    const d1 = deferred();
    let calls = 0;
    ui.bindDesktopCompanion({
      semanticLiveClassify: () => (++calls === 1 ? d1.p : new Promise(() => {})),
      generate: () => new Promise(() => {}),
      onStatus: () => () => {}
    });
    ui.open();
    ui.inputEl.value = 'I feel tired today';
    ui._onSend();
    assert.equal(calls, 1, 'send goes through live semantic classify');
    ui.close();
    ui.open();
    ui.inputEl.value = 'I feel tired today';
    ui._onSend();
    assert.equal(calls, 2);
    assert.equal(ui._sending, true);
    d1.res({ ok: false });
    await sleep(10);
    assert.equal(ui._sending, true, 'newer send still owns the send lock');
    ui.inputEl.value = 'another message';
    ui._syncSendEnabled();
    assert.equal(ui.sendBtn.disabled, true);
    ui._onSend();
    await sleep(5);
    assert.equal(calls, 2, 'no third concurrent classify');
    ui.close();
    ui.destroy();
  });

  it('generate rejection falls back to calm corpus copy and unlocks send', async () => {
    const { body } = setupConfideEnv();
    const { ConfideToYinUI } = await import('./ConfideToYinUI.js');
    const ui = new ConfideToYinUI(body, {});
    const d = deferred();
    ui.bindDesktopCompanion({ generate: () => d.p, onStatus: () => () => {} });
    ui.open();
    ui._runL3Generate(l3('x'));
    d.rej(new Error('ECONNREFUSED local engine socket'));
    await sleep(10);
    assert.equal(ui.replyEl.hidden, false);
    assert.ok(ui.replyEl.textContent.length > 0);
    assert.doesNotMatch(ui.replyEl.textContent, /ECONNREFUSED|engine socket|Error/);
    assert.equal(ui._sending, false);
    assert.equal(ui.thinkingEl.hidden, true);
    ui.destroy();
  });

  it('late reply after close does not write into the closed or reopened panel', async () => {
    const { body } = setupConfideEnv();
    const { ConfideToYinUI } = await import('./ConfideToYinUI.js');
    const ui = new ConfideToYinUI(body, {});
    const d = deferred();
    ui.bindDesktopCompanion({ generate: () => d.p, onStatus: () => () => {} });
    ui.open();
    ui._runL3Generate(l3('y'));
    ui.close();
    d.res({ ok: true, text: 'LATE', gateVersion: 1 });
    await sleep(10);
    assert.equal(ui.replyEl.textContent, '');
    ui.open();
    await sleep(5);
    assert.notEqual(ui.replyEl.textContent, 'LATE');
    assert.equal(ui._sending, false);
    ui.destroy();
  });

  it('destroy removes keydown / resize listeners and clears the pending watchdog', async () => {
    const { body, doc, win } = setupConfideEnv();
    const { ConfideToYinUI } = await import('./ConfideToYinUI.js');
    const kd0 = doc.listenerCount('keydown');
    const rs0 = win.listenerCount('resize');
    const ui = new ConfideToYinUI(body, {});
    assert.equal(doc.listenerCount('keydown'), kd0 + 1);
    ui.bindDesktopCompanion({ generate: () => new Promise(() => {}), onStatus: () => () => {} });
    ui.open();
    ui._runL3Generate(l3('z'));
    assert.equal(Boolean(ui._pendingWatchdogTimer), true);
    ui.close();
    ui.destroy();
    assert.equal(doc.listenerCount('keydown'), kd0);
    assert.equal(win.listenerCount('resize'), rs0);
    assert.equal(Boolean(ui._pendingWatchdogTimer), false);
    assert.equal(body.contains(ui.root), false);
  });
});

describe('ColdStartGoalCardUI edge guards', () => {
  it('double click on a secondary choice completes it once', async () => {
    const { body } = installDom();
    globalThis.localStorage = memStorage();
    globalThis.sessionStorage = memStorage();
    const { ColdStartGoalCardUI } = await import('./ColdStartGoalCardUI.js');
    const selected = [];
    const ui = new ColdStartGoalCardUI(body, {
      storage: memStorage(),
      sessionStorage: memStorage(),
      isElectron: () => true,
      onSecondarySelect: (a, b) => selected.push([a, b])
    });
    ui.open({ manual: true });
    ui.optionsEl.children[0].click();
    assert.equal(ui.root.dataset.level, '2');
    const sec = ui.optionsEl.children[0];
    sec.click();
    sec.click();
    assert.equal(selected.length, 1);
    assert.equal(ui.isOpen(), false);
    ui.destroy();
  });

  it('close then reopen during fade-out is not hidden by the stale fade timer; destroy removes listeners', async () => {
    const { body, doc } = installDom();
    const { ColdStartGoalCardUI } = await import('./ColdStartGoalCardUI.js');
    const kd0 = doc.listenerCount('keydown');
    const pd0 = doc.listenerCount('pointerdown');
    const ui = new ColdStartGoalCardUI(body, { storage: memStorage(), sessionStorage: memStorage(), onChoice: () => {} });
    ui.open({ manual: true });
    ui.close();
    ui.close();
    ui.open({ manual: true });
    await sleep(450);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    ui.close();
    await sleep(450);
    assert.equal(ui.root.hidden, true);
    ui.destroy();
    assert.equal(doc.listenerCount('keydown'), kd0);
    assert.equal(doc.listenerCount('pointerdown'), pd0);
  });

  it('en and ja render localized level-1 / level-2 titles and reset to level 1 after close', async () => {
    const { body } = installDom();
    const { ColdStartGoalCardUI } = await import('./ColdStartGoalCardUI.js');
    const { setLocale } = await import('../locales/i18n.js');
    const seen = {};
    for (const loc of ['en', 'ja']) {
      setLocale(loc);
      const ui = new ColdStartGoalCardUI(body, { storage: memStorage(), sessionStorage: memStorage(), isElectron: () => true, onSecondarySelect: () => {} });
      ui.open();
      const t1 = ui.titleEl.textContent;
      ui.optionsEl.children[0].click();
      const t2 = ui.titleEl.textContent;
      ui.close();
      assert.equal(ui.getActiveDirection(), null);
      seen[loc] = [t1, t2];
      ui.destroy();
    }
    setLocale('en');
    assert.equal(seen.en[0], 'How would you like to be here today?');
    assert.equal(seen.ja[0], '今日は、ここでどう過ごしますか？');
    assert.notEqual(seen.en[1], seen.ja[1]);
    assert.doesNotMatch(seen.ja[1], /[A-Za-z]/);
  });

  it('automatic open yields when another dialog is visible; manual open does not', async () => {
    const { body, doc } = installDom();
    const { ColdStartGoalCardUI } = await import('./ColdStartGoalCardUI.js');
    const ui = new ColdStartGoalCardUI(body, { storage: memStorage(), sessionStorage: memStorage(), onChoice: () => {} });
    const other = doc.createElement('div');
    other.setAttribute('role', 'dialog');
    body.appendChild(other);
    doc.querySelectorAll = (sel) => (sel.includes('role="dialog"') ? [other] : []);
    assert.equal(ui.open(), false);
    assert.equal(ui.isOpen(), false);
    assert.equal(ui.open({ manual: true }), true);
    ui.destroy();
  });
});
