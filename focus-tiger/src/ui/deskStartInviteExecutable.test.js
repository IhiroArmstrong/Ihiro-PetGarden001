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
      style: { setProperty(k, v, prio) { this[k] = String(v); if (prio) this['__prio_' + k] = prio; }, removeProperty(k) { delete this[k]; } },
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
    defaultView: null,
    _listeners: {},
    addEventListener(type, fn) { (this._listeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) { this._listeners[type] = (this._listeners[type] || []).filter((x) => x !== fn); },
    dispatch(type, ev = {}) {
      const e = { type, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...ev };
      for (const fn of [...(this._listeners[type] || [])]) fn(e);
      return e;
    }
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

// UI pure helpers coverage wave 9 — DeskStartInviteUI (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach, mock } from 'node:test';
import { DeskStartInviteUI } from './DeskStartInviteUI.js';
import {
  DESK_START_PREFERENCE_STORAGE_KEY,
  DESK_START_INVITE_PROMPT_KEY,
  DESK_START_INVITE_YES_KEY,
  DESK_START_INVITE_NOT_NOW_KEY,
  fillDeskStartInvitePrompt
} from '../core/deskStartPreference.js';
import { AWAKEN_AUTO_DISMISS_MS } from '../core/InterventionOrchestrator.js';
import { setLocale, t } from '../locales/i18n.js';

const STYLE_ID = 'desk-start-invite-styles-v1';
const FADE_MS = 380;
const NOW = new Date(2026, 11, 22, 8, 45);
let doc;
beforeEach(() => {
  doc = makeDom();
  installDom(doc);
  globalThis.localStorage = makeStorage({
    [DESK_START_PREFERENCE_STORAGE_KEY]: JSON.stringify({ hour: 9, minute: 0 })
  });
  setLocale('en', { persist: false });
  mock.timers.enable({ apis: ['setTimeout'] });
});
afterEach(() => {
  mock.timers.reset();
  setLocale('en', { persist: false });
});

function mount(handlers = {}) {
  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const log = [];
  const h = {
    requestSlot: () => { log.push('request'); return handlers.slot !== false; },
    releaseSlot: () => { log.push('release'); },
    onAccept: () => { log.push('accept'); },
    onDismiss: (r) => { log.push('dismiss:' + r); },
    now: () => NOW,
    ...handlers
  };
  const ui = new DeskStartInviteUI(container, h);
  return { ui, container, log };
}
const cards = () => doc.body.querySelectorAll('#desk-start-invite');
const q = (sel) => cards()[0]?.querySelector(sel);

test('constructor injects styles once; initially not visible', () => {
  const { ui, container } = mount();
  mount();
  assert.equal(ui.isVisible(), false);
  assert.equal(container.children.length, 0);
  assert.equal(doc.head.querySelectorAll('#' + STYLE_ID).length, 1);
  assert.match(doc.getElementById(STYLE_ID).textContent, /ft-home-layout-v2 \.desk-start-invite/);
});

test('no preference, corrupt JSON, or invalid time: tryShow returns false without requesting a slot', () => {
  for (const raw of [null, '{bad', JSON.stringify({ hour: 30, minute: 0 }), JSON.stringify('x'), JSON.stringify({ hour: '9', minute: 0 })]) {
    if (raw == null) globalThis.localStorage.removeItem(DESK_START_PREFERENCE_STORAGE_KEY);
    else globalThis.localStorage.setItem(DESK_START_PREFERENCE_STORAGE_KEY, raw);
    const { ui, log } = mount();
    assert.equal(ui.tryShow(), false, String(raw));
    assert.equal(ui.isVisible(), false);
    assert.deepEqual(log, []);
  }
});

test('slot refused: tryShow returns false and renders nothing', () => {
  const { ui, log } = mount({ slot: false });
  assert.equal(ui.tryShow(), false);
  assert.deepEqual(log, ['request']);
  assert.equal(cards().length, 0);
});

test('tryShow renders a polite status card with en copy filled from preference and now; non-v2 writes inline top', () => {
  const { ui, container, log } = mount();
  assert.equal(ui.tryShow(), true);
  assert.deepEqual(log, ['request']);
  assert.equal(ui.isVisible(), true);
  const root = cards()[0];
  assert.equal(root.parentNode, container);
  assert.equal(root.dataset.testid, 'desk-start-invite');
  assert.equal(root.getAttribute('role'), 'status');
  assert.equal(root.getAttribute('aria-live'), 'polite');
  assert.equal(root.tabIndex, -1);
  assert.equal(root.classList.contains('is-visible'), true);
  assert.ok(root.rectReads >= 1);
  assert.equal(typeof root.style.top, 'string');
  assert.equal(
    q('.desk-start-invite__prompt').textContent,
    fillDeskStartInvitePrompt(t(DESK_START_INVITE_PROMPT_KEY), { hour: 9, minute: 0 }, NOW)
  );
  assert.doesNotMatch(q('.desk-start-invite__prompt').textContent, /\{\{/);
  assert.equal(q('.desk-start-invite__yes').textContent, t(DESK_START_INVITE_YES_KEY));
  assert.equal(q('.desk-start-invite__no').textContent, t(DESK_START_INVITE_NOT_NOW_KEY));
});

test('home layout v2 leaves inline top unset so the v2 stylesheet positions the card', () => {
  doc.body.classList.add('ft-home-layout-v2');
  const { ui } = mount();
  ui.tryShow();
  assert.equal(cards()[0].style.top, undefined);
});

test('Yes hides immediately, releases slot and calls onAccept', () => {
  const { ui, log } = mount();
  ui.tryShow();
  const ev = q('.desk-start-invite__yes').click();
  assert.equal(ev.defaultPrevented && ev.propagationStopped, true);
  assert.equal(ui.isVisible(), false);
  assert.equal(cards().length, 0);
  assert.deepEqual(log, ['request', 'release', 'accept']);
  mock.timers.tick(AWAKEN_AUTO_DISMISS_MS + 1000);
  assert.deepEqual(log, ['request', 'release', 'accept'], 'hold timer cancelled');
});

test('Not now fades out, removes after fade, releases slot and reports dismiss', () => {
  const { ui, log } = mount();
  ui.tryShow();
  const root = cards()[0];
  q('.desk-start-invite__no').click();
  assert.equal(ui.isVisible(), false);
  assert.equal(root.classList.contains('is-visible'), false);
  assert.equal(cards().length, 1);
  assert.deepEqual(log, ['request', 'release', 'dismiss:dismiss']);
  mock.timers.tick(FADE_MS + 39);
  assert.equal(cards().length, 1);
  mock.timers.tick(1);
  assert.equal(cards().length, 0);
});

test('auto-dismiss after AWAKEN_AUTO_DISMISS_MS reports timeout', () => {
  const { ui, log } = mount();
  ui.tryShow();
  mock.timers.tick(AWAKEN_AUTO_DISMISS_MS - 1);
  assert.equal(ui.isVisible(), true);
  mock.timers.tick(1);
  assert.equal(ui.isVisible(), false);
  assert.deepEqual(log, ['request', 'release', 'dismiss:timeout']);
  mock.timers.tick(FADE_MS + 40);
  assert.equal(cards().length, 0);
});

test('showing again while visible replaces the old card and re-requests the slot', () => {
  const { ui, log } = mount();
  ui.tryShow();
  assert.equal(ui.tryShow(), true);
  assert.equal(cards().length, 1);
  assert.deepEqual(log, ['request', 'release', 'request']);
});

test('hide when not visible is a no-op and does not release the slot', () => {
  const { ui, log } = mount();
  ui.hide();
  ui.hide({ immediate: true });
  assert.deepEqual(log, []);
});

test('locale change while visible repaints en → ja; hidden card is not repainted', () => {
  const { ui } = mount();
  ui.tryShow();
  const en = q('.desk-start-invite__prompt').textContent;
  setLocale('ja', { persist: false });
  const ja = q('.desk-start-invite__prompt').textContent;
  assert.notEqual(ja, en);
  assert.match(ja, /[぀-ヿ一-鿿]/);
  assert.equal(q('.desk-start-invite__yes').textContent, t(DESK_START_INVITE_YES_KEY));
  ui.hide({ immediate: true });
  setLocale('en', { persist: false });
  assert.equal(ui.isVisible(), false);
});

test('preference cleared while visible: locale refresh keeps previous copy instead of throwing', () => {
  const { ui } = mount();
  ui.tryShow();
  const before = q('.desk-start-invite__prompt').textContent;
  globalThis.localStorage.removeItem(DESK_START_PREFERENCE_STORAGE_KEY);
  setLocale('ja', { persist: false });
  assert.equal(q('.desk-start-invite__prompt').textContent, before);
});

test('default now and optional callbacks may be omitted', () => {
  const container = doc.createElement('div');
  const ui = new DeskStartInviteUI(container, { requestSlot: () => true, releaseSlot: () => {} });
  assert.equal(ui.tryShow(), true);
  assert.ok(container.querySelector('.desk-start-invite__prompt').textContent.length > 0);
  container.querySelector('.desk-start-invite__no').click();
  ui.tryShow();
  container.querySelector('.desk-start-invite__yes').click();
  ui.tryShow();
  mock.timers.tick(AWAKEN_AUTO_DISMISS_MS);
});

test('destroy unsubscribes locale listener and removes the card immediately', () => {
  const { ui, log } = mount();
  ui.tryShow();
  ui.destroy();
  assert.equal(cards().length, 0);
  assert.equal(ui.isVisible(), false);
  assert.deepEqual(log, ['request', 'release']);
  setLocale('ja', { persist: false });
});

test('locale refresh tolerates missing prompt / button children', () => {
  const { ui } = mount();
  ui.tryShow();
  const root = cards()[0];
  root.removeChild(q('.desk-start-invite__prompt'));
  root.removeChild(q('.desk-start-invite__no'));
  setLocale('ja', { persist: false });
  assert.equal(q('.desk-start-invite__yes').textContent, t(DESK_START_INVITE_YES_KEY));
  root.removeChild(q('.desk-start-invite__yes'));
  setLocale('en', { persist: false });
  assert.equal(ui.isVisible(), true);
});
