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

// UI pure helpers coverage wave 7 — WorkEndInviteUI (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach, mock } from 'node:test';
import { WorkEndInviteUI } from './WorkEndInviteUI.js';
import { AWAKEN_AUTO_DISMISS_MS } from '../core/InterventionOrchestrator.js';
import { WORK_END_PREFERENCE_STORAGE_KEY } from '../core/workEndPreference.js';
import { setLocale } from '../locales/i18n.js';

let doc;
beforeEach(() => {
  doc = makeDom();
  installDom(doc);
  setLocale('en', { persist: false });
  mock.timers.enable({ apis: ['setTimeout'] });
});
afterEach(() => {
  mock.timers.reset();
  delete globalThis.localStorage;
  setLocale('en', { persist: false });
});

function setPref(value) {
  globalThis.localStorage = makeStorage(value === undefined ? {} : { [WORK_END_PREFERENCE_STORAGE_KEY]: typeof value === 'string' ? value : JSON.stringify(value) });
}

function mount(handlers = {}) {
  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const calls = [];
  const h = {
    requestSlot: handlers.requestSlot ?? (() => { calls.push('request'); return true; }),
    releaseSlot: () => calls.push('release'),
    onAccept: () => calls.push('accept'),
    onDismiss: (r) => calls.push('dismiss:' + r),
    ...handlers
  };
  const ui = new WorkEndInviteUI(container, h);
  return { container, ui, calls };
}

test('constructor injects styles once and starts hidden', () => {
  const { ui } = mount();
  assert.equal(ui.isVisible(), false);
  assert.equal(doc.head.children.length, 1);
  assert.equal(doc.head.children[0].id, 'work-end-invite-styles-v1');
  mount();
  assert.equal(doc.head.children.length, 1);
});

test('tryShow returns false without a stored work-end preference (missing, corrupt, invalid)', () => {
  const { ui, container } = mount();
  assert.equal(ui.tryShow(), false);
  setPref('{bad json');
  assert.equal(ui.tryShow(), false);
  setPref({ hour: 30, minute: 0 });
  assert.equal(ui.tryShow(), false);
  assert.equal(container.children.length, 0);
  assert.equal(ui.isVisible(), false);
});

test('tryShow renders prompt with target/now clocks and en buttons; wide non-v2 gets inline top', () => {
  setPref({ hour: 18, minute: 5 });
  const { ui, container, calls } = mount({ now: () => new Date(2026, 11, 22, 18, 30) });
  assert.equal(ui.tryShow(), true);
  assert.deepEqual(calls, ['request']);
  const root = container.querySelector('#work-end-invite');
  assert.equal(root, ui.root);
  assert.equal(root.getAttribute('role'), 'status');
  assert.equal(root.getAttribute('aria-live'), 'polite');
  assert.equal(root.tabIndex, -1);
  assert.equal(root.classList.contains('is-visible'), true);
  assert.equal(root.style.top, 'max(12px, calc(env(safe-area-inset-top, 0px) + 10px))');
  assert.equal(root.querySelector('.work-end-invite__prompt').textContent, "You said you'd wrap up by 18:05. It's 18:30. A short landing?");
  assert.equal(root.querySelector('.work-end-invite__yes').textContent, 'Yes');
  assert.equal(root.querySelector('.work-end-invite__no').textContent, 'Not now');
  assert.equal(ui.isVisible(), true);
});

test('home layout v2 leaves inline top unset; default now clock used', () => {
  setPref({ hour: 9, minute: 0 });
  doc.body.classList.add('ft-home-layout-v2');
  const { ui } = mount();
  ui.tryShow();
  assert.equal(ui.root.style.top, undefined);
  assert.match(ui.root.querySelector('.work-end-invite__prompt').textContent, /wrap up by 09:00/);
});

test('requestSlot refusal shows nothing', () => {
  setPref({ hour: 18, minute: 0 });
  const { ui, container } = mount({ requestSlot: () => false });
  assert.equal(ui.tryShow(), false);
  assert.equal(container.children.length, 0);
});

test('Yes hides immediately, releases slot and calls onAccept; click stops default/propagation', () => {
  setPref({ hour: 18, minute: 0 });
  const { ui, container, calls } = mount();
  ui.tryShow();
  const root = ui.root;
  const ev = root.querySelector('.work-end-invite__yes').click();
  assert.equal(ev.defaultPrevented && ev.propagationStopped, true);
  assert.deepEqual(calls, ['request', 'release', 'accept']);
  assert.equal(ui.isVisible(), false);
  assert.equal(container.children.includes(root), false);
  mock.timers.tick(AWAKEN_AUTO_DISMISS_MS + 1000);
  assert.deepEqual(calls, ['request', 'release', 'accept'], 'hold timer cleared');
});

test('Not now fades out, removes after fade, reports dismiss', () => {
  setPref({ hour: 18, minute: 0 });
  const { ui, container, calls } = mount();
  ui.tryShow();
  const root = ui.root;
  root.querySelector('.work-end-invite__no').click();
  assert.deepEqual(calls, ['request', 'release', 'dismiss:dismiss']);
  assert.equal(root.classList.contains('is-visible'), false);
  assert.equal(container.children.includes(root), true);
  mock.timers.tick(419);
  assert.equal(container.children.includes(root), true);
  mock.timers.tick(2);
  assert.equal(container.children.includes(root), false);
});

test('auto-dismiss after hold reports timeout', () => {
  setPref({ hour: 18, minute: 0 });
  const { ui, calls } = mount();
  ui.tryShow();
  mock.timers.tick(AWAKEN_AUTO_DISMISS_MS - 1);
  assert.equal(ui.isVisible(), true);
  mock.timers.tick(1);
  assert.equal(ui.isVisible(), false);
  assert.deepEqual(calls, ['request', 'release', 'dismiss:timeout']);
});

test('re-show while visible hides previous immediately and re-requests slot', () => {
  setPref({ hour: 18, minute: 0 });
  const { ui, container, calls } = mount();
  ui.tryShow();
  const first = ui.root;
  assert.equal(ui.tryShow(), true);
  assert.equal(container.children.includes(first), false);
  assert.equal(container.querySelectorAll('#work-end-invite').length, 1);
  assert.deepEqual(calls, ['request', 'release', 'request']);
});

test('re-show refused by slot leaves invite hidden', () => {
  setPref({ hour: 18, minute: 0 });
  let allow = true;
  const { ui } = mount({ requestSlot: () => allow });
  ui.tryShow();
  allow = false;
  assert.equal(ui.tryShow(), false);
  assert.equal(ui.isVisible(), false);
  assert.equal(ui.root, null);
});

test('hide on never-shown invite is a no-op without releasing slot', () => {
  const { ui, calls } = mount();
  ui.hide();
  ui.hide({ immediate: true });
  assert.deepEqual(calls, []);
});

test('hide cancels a pending fade timer', () => {
  setPref({ hour: 18, minute: 0 });
  const { ui } = mount();
  ui.tryShow();
  ui.hide();
  assert.ok(ui._fadeTimer);
  ui.hide({ immediate: true });
  assert.equal(ui._fadeTimer, null);
});

test('locale change repaints visible invite in ja; hidden invite ignores it', () => {
  setPref({ hour: 18, minute: 5 });
  const { ui } = mount({ now: () => new Date(2026, 11, 22, 18, 30) });
  setLocale('ja', { persist: false });
  ui.tryShow();
  assert.equal(ui.root.querySelector('.work-end-invite__yes').textContent, 'はい');
  assert.equal(ui.root.querySelector('.work-end-invite__no').textContent, '今はしない');
  assert.match(ui.root.querySelector('.work-end-invite__prompt').textContent, /18:05/);
  setLocale('en', { persist: false });
  assert.equal(ui.root.querySelector('.work-end-invite__yes').textContent, 'Yes');
  ui.hide({ immediate: true });
  setLocale('ja', { persist: false });
  assert.equal(ui.isVisible(), false);
});

test('copy refresh tolerates missing children and cleared preference', () => {
  setPref({ hour: 18, minute: 0 });
  const { ui } = mount();
  ui.tryShow();
  ui.root.replaceChildren();
  ui._refreshCopy();
  setPref();
  ui._refreshCopy();
  ui._visible = true;
  ui.root = null;
  ui._refreshCopy();
});

test('optional handlers may be absent', () => {
  setPref({ hour: 18, minute: 0 });
  const container = doc.createElement('div');
  const ui = new WorkEndInviteUI(container, { requestSlot: () => true });
  ui.tryShow();
  ui.root.querySelector('.work-end-invite__yes').click();
  ui.tryShow();
  ui.root.querySelector('.work-end-invite__no').click();
  ui.tryShow();
  mock.timers.tick(AWAKEN_AUTO_DISMISS_MS);
  assert.equal(ui.isVisible(), false);
});

test('destroy unsubscribes locale listener and removes immediately', () => {
  setPref({ hour: 18, minute: 0 });
  const { ui, container } = mount();
  ui.tryShow();
  ui.destroy();
  assert.equal(container.children.length, 0);
  assert.equal(ui.isVisible(), false);
  ui._unsubLocale = null;
  ui.destroy();
});
