/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Minimal DOM for node:test (no jsdom). Supports ids, classes, tag, [attr], [attr=v], :scope > X, descendant chains, comma lists. */
export function makeDom() {
  const byId = new Map();
  function descendants(root, acc = []) {
    for (const c of root.children) { acc.push(c); descendants(c, acc); }
    return acc;
  }
  function matchSimple(node, sel) {
    sel = sel.trim();
    if (!sel || sel === '*') return true;
    // split into tag + rest
    const m = sel.match(/^([a-zA-Z][\w-]*)?(.*)$/);
    const tag = m[1];
    let rest = m[2];
    if (tag && node.tagName !== tag.toUpperCase()) return false;
    const parts = rest.match(/\.[\w-]+|#[\w-]+|\[[^\]]+\]/g) || [];
    for (const p of parts) {
      if (p[0] === '.') {
        if (!String(node.className || '').split(/\s+/).includes(p.slice(1))) return false;
      } else if (p[0] === '#') {
        if (node.id !== p.slice(1)) return false;
      } else {
        const a = p.slice(1, -1).match(/^([\w-]+)(?:=["']?([^"']*)["']?)?$/);
        if (!a) return false;
        const v = node.getAttribute(a[1]);
        if (v == null) return false;
        if (a[2] !== undefined && v !== a[2]) return false;
      }
    }
    return true;
  }
  function queryAll(root, sel) {
    const out = [];
    for (const part of String(sel).split(',')) {
      const s = part.trim();
      const scope = s.match(/^:scope\s*>\s*(.+)$/);
      if (scope) {
        for (const c of root.children) if (matchSimple(c, scope[1]) && !out.includes(c)) out.push(c);
        continue;
      }
      const chain = s.split(/\s+/);
      let scopes = [root];
      for (const step of chain) {
        const next = [];
        for (const sc of scopes) for (const d of descendants(sc)) if (matchSimple(d, step) && !next.includes(d)) next.push(d);
        scopes = next;
      }
      for (const n of scopes) if (!out.includes(n)) out.push(n);
    }
    return out;
  }
  function detach(child) {
    const p = child.parentNode;
    if (p) p.children = p.children.filter((x) => x !== child);
    child.parentNode = null;
  }
  function createElement(tag) {
    const node = {
      tagName: String(tag).toUpperCase(),
      className: '',
      type: '',
      hidden: false,
      disabled: false,
      draggable: true,
      tabIndex: 0,
      dataset: {},
      attrs: {},
      children: [],
      parentNode: null,
      style: {},
      _listeners: {},
      _text: '',
      get textContent() {
        if (node.children.length === 0) return node._text;
        return node._text + node.children.map((c) => c.textContent).join('');
      },
      set textContent(v) { node._text = v == null ? '' : String(v); node.children = []; },
      get parentElement() { return node.parentNode; },
      get firstChild() { return node.children[0] ?? null; },
      get isConnected() { let c = node; while (c.parentNode) c = c.parentNode; return c === doc || c === doc.body || c === doc.head; },
      classList: {
        _set() { return new Set(String(node.className || '').split(/\s+/).filter(Boolean)); },
        _write(s) { node.className = [...s].join(' '); },
        add(...cs) { const s = this._set(); cs.forEach((c) => s.add(c)); this._write(s); },
        remove(...cs) { const s = this._set(); cs.forEach((c) => s.delete(c)); this._write(s); },
        contains(c) { return this._set().has(c); },
        toggle(c, f) {
          const s = this._set();
          const on = f === undefined ? !s.has(c) : Boolean(f);
          if (on) s.add(c); else s.delete(c);
          this._write(s);
          return on;
        }
      },
      setAttribute(k, v) {
        node.attrs[k] = String(v);
        if (k === 'id') node.id = String(v);
        if (k.startsWith('data-')) node.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(v);
      },
      getAttribute(k) {
        if (k === 'id') return node._id || null;
        return Object.hasOwn(node.attrs, k) ? node.attrs[k] : null;
      },
      hasAttribute(k) { return node.getAttribute(k) != null; },
      removeAttribute(k) { delete node.attrs[k]; },
      addEventListener(type, fn) { (node._listeners[type] ||= []).push(fn); },
      removeEventListener(type, fn) { node._listeners[type] = (node._listeners[type] || []).filter((x) => x !== fn); },
      dispatch(type, ev = {}) {
        const e = { type, defaultPrevented: false, propagationStopped: false, target: node, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.propagationStopped = true; }, ...ev };
        for (const fn of [...(node._listeners[type] || [])]) fn(e);
        return e;
      },
      click() { if (node.disabled) return null; return node.dispatch('click'); },
      focus(opts) { node.focused = opts ?? true; doc.activeElement = node; },
      appendChild(child) {
        detach(child);
        child.parentNode = node;
        node.children.push(child);
        return child;
      },
      append(...cs) { cs.forEach((c) => node.appendChild(typeof c === 'string' ? Object.assign(createElement('#text'), { _text: c }) : c)); },
      insertBefore(child, ref) {
        detach(child);
        child.parentNode = node;
        const idx = ref ? node.children.indexOf(ref) : -1;
        if (idx >= 0) node.children.splice(idx, 0, child); else node.children.push(child);
        return child;
      },
      replaceChildren(...cs) { node.children.forEach((c) => { c.parentNode = null; }); node.children = []; node._text = ''; cs.forEach((c) => node.appendChild(c)); },
      removeChild(child) { const i = node.children.indexOf(child); if (i >= 0) node.children.splice(i, 1); child.parentNode = null; return child; },
      remove() { detach(node); },
      contains(other) { let c = other; while (c) { if (c === node) return true; c = c.parentNode; } return false; },
      closest(sel) { let c = node; while (c && c.tagName) { if (matchSimple(c, sel)) return c; c = c.parentNode; } return null; },
      querySelector(sel) { return queryAll(node, sel)[0] ?? null; },
      querySelectorAll(sel) { return queryAll(node, sel); },
      getBoundingClientRect() { node.rectReads = (node.rectReads || 0) + 1; return { left: 0, top: 0, width: 0, height: 0 }; }
    };
    Object.defineProperty(node, 'id', {
      get() { return node._id || ''; },
      set(v) { if (node._id) byId.delete(node._id); node._id = String(v); if (v) byId.set(String(v), node); }
    });
    node._id = '';
    node.ownerDocument = null;
    return node;
  }
  const doc = {
    createElement,
    getElementById(id) { return byId.get(id) ?? null; },
    querySelector(sel) { return doc.body.querySelector(sel) ?? doc.head.querySelector(sel); },
    querySelectorAll(sel) { return [...doc.head.querySelectorAll(sel), ...doc.body.querySelectorAll(sel)]; },
    head: null,
    body: null,
    documentElement: null,
    activeElement: null,
    defaultView: null
  };
  doc.head = createElement('head');
  doc.body = createElement('body');
  doc.documentElement = createElement('html');
  return doc;
}

export function installDom(doc) {
  globalThis.document = doc;
  const win = globalThis.window && globalThis.window !== globalThis ? globalThis.window : globalThis;
  globalThis.window = win;
  win.document = doc;
  doc.defaultView = win;
  if (typeof win.setTimeout !== 'function') {
    win.setTimeout = setTimeout;
    win.clearTimeout = clearTimeout;
  }
  if (typeof globalThis.requestAnimationFrame !== 'function') {
    globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(0), 0);
    globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  }
  return win;
}

export function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); }
  };
}


// UI pure helpers coverage wave 8 — CalmActionRecoverCardUI (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach, mock } from 'node:test';
import { CalmActionRecoverCardUI } from './CalmActionRecoverCardUI.js';
import { setLocale, getLocale } from '../locales/i18n.js';
import { homeClearanceBottomCss } from './homeChromeClearance.js';

const STYLE_ID = 'calm-action-recover-card-styles-v1';
const SHOW_DELAY_MS = 3000 + 180;
const HOLD_MS = 5200;
const FADE_MS = 380;
let doc;
beforeEach(() => {
  doc = makeDom();
  installDom(doc);
  setLocale('en', { persist: false });
  mock.timers.enable({ apis: ['setTimeout'] });
});
afterEach(() => {
  mock.timers.reset();
  setLocale('en', { persist: false });
});

function makeStore(quotes = { en: { id: 'q1', text: 'Arrive gently.' }, ja: { id: 'q1', text: 'やさしく到着。' } }) {
  const calls = [];
  return {
    calls,
    quotes,
    resolveQuote(locale) { calls.push('resolve:' + locale); return quotes[locale] ?? quotes.en ?? null; },
    markShown() { calls.push('markShown'); },
    disarm() { calls.push('disarm'); }
  };
}
function mount(store = makeStore()) {
  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const ui = new CalmActionRecoverCardUI(container, store);
  return { ui, container, store };
}
const cards = (c) => c.querySelectorAll('#calm-action-recover-card');

test('fresh instance is hidden, styles injected once', () => {
  const { ui, container } = mount();
  mount();
  assert.equal(ui.isVisible(), false);
  assert.equal(container.children.length, 0);
  assert.equal(doc.head.querySelectorAll('#' + STYLE_ID).length, 1);
});

test('tryShowAfterActiveRecover returns false and schedules nothing when quote missing or textless', () => {
  for (const q of [null, undefined, {}, { id: 'x', text: '' }]) {
    const store = makeStore({ en: q });
    const { ui, container } = mount(store);
    assert.equal(ui.tryShowAfterActiveRecover(), false);
    mock.timers.tick(SHOW_DELAY_MS + 10);
    assert.equal(container.children.length, 0);
    assert.equal(ui.isVisible(), false);
  }
});

test('tryShowAfterActiveRecover schedules after delay; card renders as polite button with quote text', () => {
  const { ui, container, store } = mount();
  assert.equal(ui.tryShowAfterActiveRecover(), true);
  assert.equal(ui.isVisible(), false);
  mock.timers.tick(SHOW_DELAY_MS - 1);
  assert.equal(container.children.length, 0);
  mock.timers.tick(1);
  assert.equal(container.children.length, 1);
  const card = cards(container)[0];
  assert.equal(card.tagName, 'BUTTON');
  assert.equal(card.type, 'button');
  assert.equal(card.className.includes('calm-action-recover-card'), true);
  assert.equal(card.dataset.testid, 'calm-action-recover-card');
  assert.equal(card.getAttribute('aria-live'), 'polite');
  assert.equal(card.textContent, 'Arrive gently.');
  assert.equal(card.classList.contains('is-visible'), true);
  assert.ok(card.rectReads >= 1);
  assert.equal(ui.isVisible(), true);
  assert.equal(store.calls.includes('markShown'), false);
  assert.equal(card.style.bottom, homeClearanceBottomCss()); assert.equal(card.style.top, 'auto');
});

test('card auto-hides after hold, fades, then is removed', () => {
  const { ui, container } = mount();
  ui.tryShowAfterActiveRecover();
  mock.timers.tick(SHOW_DELAY_MS);
  const card = cards(container)[0];
  mock.timers.tick(HOLD_MS - 1);
  assert.equal(ui.isVisible(), true);
  mock.timers.tick(1);
  assert.equal(ui.isVisible(), false);
  assert.equal(card.classList.contains('is-visible'), false);
  assert.equal(container.children.length, 1, 'still mounted during fade');
  mock.timers.tick(FADE_MS + 39);
  assert.equal(container.children.length, 1);
  mock.timers.tick(1);
  assert.equal(container.children.length, 0);
});

test('click hides the card (fade) and stops the event', () => {
  const { ui, container } = mount();
  ui.tryShowAfterActiveRecover();
  mock.timers.tick(SHOW_DELAY_MS);
  const card = cards(container)[0];
  const ev = card.click();
  assert.equal(ev.defaultPrevented && ev.propagationStopped, true);
  assert.equal(ui.isVisible(), false);
  mock.timers.tick(FADE_MS + 40);
  assert.equal(container.children.length, 0);
});

test('hide({ immediate: true }) removes at once; hide when nothing shown is a no-op', () => {
  const { ui, container } = mount();
  ui.hide();
  ui.hide({ immediate: true });
  ui.tryShowAfterActiveRecover();
  mock.timers.tick(SHOW_DELAY_MS);
  ui.hide({ immediate: true });
  assert.equal(container.children.length, 0);
  assert.equal(ui.isVisible(), false);
});

test('hide during pending show cancels the scheduled card', () => {
  const { ui, container, store } = mount();
  ui.tryShowAfterActiveRecover();
  ui.hide({ immediate: true });
  mock.timers.tick(SHOW_DELAY_MS + HOLD_MS + 1000);
  assert.equal(container.children.length, 0);
  assert.equal(store.calls.includes('markShown'), false);
});

test('re-invoking tryShowAfterActiveRecover while visible replaces the old card with a single new one', () => {
  const { ui, container } = mount();
  ui.tryShowAfterActiveRecover();
  mock.timers.tick(SHOW_DELAY_MS);
  assert.equal(container.children.length, 1);
  assert.equal(ui.tryShowAfterActiveRecover(), true);
  assert.equal(container.children.length, 0, 'old card removed immediately');
  mock.timers.tick(SHOW_DELAY_MS);
  assert.equal(container.children.length, 1);
});

test('observation: re-invoking tryShowAfterActiveRecover while the previous card is fading leaves the fading node behind', () => {
  const { ui, container } = mount();
  ui.tryShowAfterActiveRecover();
  mock.timers.tick(SHOW_DELAY_MS);
  ui.hide(); // fade starts; this.root becomes null while the node stays mounted
  ui.tryShowAfterActiveRecover(); // hide({ immediate: true }) clears the fade timer but has no root to remove
  mock.timers.tick(SHOW_DELAY_MS);
  assert.equal(container.children.length, 2, 'fading node is orphaned next to the new card');
  assert.equal(ui.isVisible(), true);
  mock.timers.tick(HOLD_MS);
  mock.timers.tick(FADE_MS + 100);
  assert.equal(container.children.length, 1, 'orphan stays; the new card faded out and was removed');
});

test('locale change re-resolves quote text while visible (en -> ja); hidden ignores', () => {
  const { ui, container, store } = mount();
  setLocale('ja', { persist: false });
  assert.equal(ui.isVisible(), false);
  setLocale('en', { persist: false });
  ui.tryShowAfterActiveRecover();
  mock.timers.tick(SHOW_DELAY_MS);
  setLocale('ja', { persist: false });
  assert.equal(getLocale(), 'ja');
  assert.equal(cards(container)[0].textContent, 'やさしく到着。');
  store.quotes.ja = { id: 'q1', text: '' };
  setLocale('en', { persist: false });
  assert.equal(cards(container)[0].textContent, 'Arrive gently.');
  ui.hide({ immediate: true });
  setLocale('ja', { persist: false });
  assert.equal(container.children.length, 0);
});

test('scheduled quote is the one resolved at schedule time', () => {
  const store = makeStore();
  const { ui, container } = mount(store);
  ui.tryShowAfterActiveRecover();
  store.quotes.en = { id: 'q2', text: 'Changed later.' };
  mock.timers.tick(SHOW_DELAY_MS);
  assert.equal(cards(container)[0].textContent, 'Arrive gently.');
});

test('resetSession hides immediately without touching the store', () => {
  const { ui, container, store } = mount();
  ui.tryShowAfterActiveRecover();
  mock.timers.tick(SHOW_DELAY_MS);
  ui.resetSession();
  assert.equal(container.children.length, 0);
  assert.equal(ui.isVisible(), false);
  assert.equal(store.calls.includes('disarm'), false);
});

test('destroy unsubscribes locale listener and removes card immediately', () => {
  const { ui, container } = mount();
  ui.tryShowAfterActiveRecover();
  mock.timers.tick(SHOW_DELAY_MS);
  ui.destroy();
  assert.equal(container.children.length, 0);
  assert.equal(ui.isVisible(), false);
  ui.destroy();
});
