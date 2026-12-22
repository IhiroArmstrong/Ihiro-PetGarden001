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

// UI pure helpers coverage wave 7 — PracticeStudyFirstSitInviteUI (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach, mock } from 'node:test';
import { PracticeStudyFirstSitInviteUI } from './PracticeStudyFirstSitInviteUI.js';
import { AWAKEN_AUTO_DISMISS_MS } from '../core/InterventionOrchestrator.js';
import { setLocale, t } from '../locales/i18n.js';

let doc;
beforeEach(() => {
  doc = makeDom();
  installDom(doc);
  setLocale('en', { persist: false });
  mock.timers.enable({ apis: ['setTimeout'] });
  delete globalThis.__inAppReminder;
});
afterEach(() => {
  mock.timers.reset();
  delete globalThis.__inAppReminder;
  setLocale('en', { persist: false });
});

function mount(handlers = {}) {
  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const calls = [];
  const h = {
    requestSlot: handlers.requestSlot ?? (() => { calls.push('request'); return true; }),
    releaseSlot: () => calls.push('release'),
    onLearn: () => calls.push('learn'),
    onDismiss: (r) => calls.push('dismiss:' + r),
    ...handlers
  };
  const ui = new PracticeStudyFirstSitInviteUI(container, h);
  return { container, ui, calls };
}
const flushMicro = async () => { for (let i = 0; i < 3; i++) await Promise.resolve(); };

test('constructor injects styles (incl. v2 top-bar and phone lift rules) once; starts hidden', () => {
  const { ui } = mount();
  assert.equal(ui.isVisible(), false);
  assert.equal(doc.head.children.length, 1);
  const css = doc.head.children[0].textContent;
  assert.equal(doc.head.children[0].id, 'practice-study-first-sit-invite-styles-v1');
  assert.match(css, /body\.ft-home-layout-v2 #practice-study-first-sit-invite/);
  assert.match(css, /:has\(#practice-study-first-sit-invite\) #ui-overlay/);
  mount();
  assert.equal(doc.head.children.length, 1);
});

test('tryShow renders status card with en copy and clearance top', () => {
  const { ui, container, calls } = mount();
  assert.equal(ui.tryShow(), true);
  assert.deepEqual(calls, ['request']);
  const root = container.querySelector('#practice-study-first-sit-invite');
  assert.equal(root, ui.root);
  assert.equal(root.getAttribute('role'), 'status');
  assert.equal(root.getAttribute('aria-live'), 'polite');
  assert.equal(root.tabIndex, -1);
  assert.equal(root.classList.contains('is-visible'), true);
  assert.match(root.style.top, /^max\(12px/);
  assert.equal(root.querySelector('.practice-study-first-sit-invite__prompt').textContent, t('CO_PRACTICE_RESEARCH_FIRST_SIT_BODY'));
  assert.equal(root.querySelector('.practice-study-first-sit-invite__learn').textContent, 'Learn about Practice Study');
  assert.equal(root.querySelector('.practice-study-first-sit-invite__not-now').textContent, 'Not now');
});

test('tryShow silently hides an in-app reminder banner when present', () => {
  const seen = [];
  globalThis.__inAppReminder = { banner: { hide: (o) => seen.push(o) } };
  const { ui } = mount();
  ui.tryShow();
  assert.deepEqual(seen, [{ silent: true }]);
  globalThis.__inAppReminder = {};
  ui.tryShow();
});

test('requestSlot refusal shows nothing', () => {
  const { ui, container } = mount({ requestSlot: () => false });
  assert.equal(ui.tryShow(), false);
  assert.equal(container.children.length, 0);
  assert.equal(ui.isVisible(), false);
});

test('Learn hides immediately, releases slot and calls onLearn; stops default/propagation', () => {
  const { ui, container, calls } = mount();
  ui.tryShow();
  const root = ui.root;
  const ev = root.querySelector('.practice-study-first-sit-invite__learn').click();
  assert.equal(ev.defaultPrevented && ev.propagationStopped, true);
  assert.deepEqual(calls, ['request', 'release', 'learn']);
  assert.equal(container.children.includes(root), false);
  mock.timers.tick(AWAKEN_AUTO_DISMISS_MS + 1000);
  assert.equal(calls.length, 3, 'hold timer cleared');
});

test('Not now fades, syncs reminder banner on microtask, removes after fade', async () => {
  let syncs = 0;
  globalThis.__inAppReminder = { sync: () => { syncs += 1; } };
  const { ui, container, calls } = mount();
  ui.tryShow();
  const root = ui.root;
  const ev = root.querySelector('.practice-study-first-sit-invite__not-now').click();
  assert.equal(ev.defaultPrevented && ev.propagationStopped, true);
  assert.deepEqual(calls, ['request', 'release', 'dismiss:dismiss']);
  assert.equal(root.classList.contains('is-visible'), false);
  await flushMicro();
  assert.equal(syncs, 1);
  assert.equal(container.children.includes(root), true);
  mock.timers.tick(421);
  assert.equal(container.children.includes(root), false);
});

test('auto-dismiss after hold reports timeout', () => {
  const { ui, calls } = mount();
  ui.tryShow();
  mock.timers.tick(AWAKEN_AUTO_DISMISS_MS - 1);
  assert.equal(ui.isVisible(), true);
  mock.timers.tick(1);
  assert.equal(ui.isVisible(), false);
  assert.deepEqual(calls, ['request', 'release', 'dismiss:timeout']);
});

test('re-show while visible replaces previous card; refused re-show leaves hidden', () => {
  let allow = true;
  const { ui, container, calls } = mount({ requestSlot: () => { calls.push('request'); return allow; } });
  ui.tryShow();
  const first = ui.root;
  assert.equal(ui.tryShow(), true);
  assert.equal(container.children.includes(first), false);
  assert.equal(container.querySelectorAll('#practice-study-first-sit-invite').length, 1);
  allow = false;
  assert.equal(ui.tryShow(), false);
  assert.equal(ui.root, null);
  assert.deepEqual(calls, ['request', 'release', 'request', 'release', 'request']);
});

test('hide when never shown does nothing; hide cancels pending fade', async () => {
  const { ui, calls } = mount();
  ui.hide();
  assert.deepEqual(calls, []);
  ui.tryShow();
  ui.hide();
  assert.ok(ui._fadeTimer);
  ui.hide({ immediate: true });
  assert.equal(ui._fadeTimer, null);
  await flushMicro();
});

test('locale change repaints visible invite in ja; tolerates missing children', () => {
  const { ui } = mount();
  setLocale('ja', { persist: false });
  assert.equal(ui.isVisible(), false);
  ui.tryShow();
  assert.equal(ui.root.querySelector('.practice-study-first-sit-invite__learn').textContent, '練習リサーチについて');
  assert.equal(ui.root.querySelector('.practice-study-first-sit-invite__not-now').textContent, '今はしない');
  setLocale('en', { persist: false });
  assert.equal(ui.root.querySelector('.practice-study-first-sit-invite__learn').textContent, 'Learn about Practice Study');
  ui.root.replaceChildren();
  ui._refreshCopy();
  ui.hide({ immediate: true });
  setLocale('ja', { persist: false });
});

test('optional handlers may be absent', () => {
  const container = doc.createElement('div');
  const ui = new PracticeStudyFirstSitInviteUI(container, { requestSlot: () => true });
  ui.tryShow();
  ui.root.querySelector('.practice-study-first-sit-invite__learn').click();
  ui.tryShow();
  ui.root.querySelector('.practice-study-first-sit-invite__not-now').click();
  ui.tryShow();
  mock.timers.tick(AWAKEN_AUTO_DISMISS_MS);
  assert.equal(ui.isVisible(), false);
});

test('destroy unsubscribes and removes immediately', () => {
  const { ui, container } = mount();
  ui.tryShow();
  ui.destroy();
  assert.equal(container.children.length, 0);
  ui._unsubLocale = null;
  ui.destroy();
});

test('hide while flagged visible but root already gone still releases slot once', () => {
  const { ui, calls } = mount();
  ui.tryShow();
  ui.root = null;
  ui.hide();
  assert.deepEqual(calls, ['request', 'release']);
  assert.equal(ui.isVisible(), false);
});

test('_refreshCopy is a no-op when no card is mounted', () => {
  const { ui } = mount();
  ui._refreshCopy();
  assert.equal(ui.root, null);
});
