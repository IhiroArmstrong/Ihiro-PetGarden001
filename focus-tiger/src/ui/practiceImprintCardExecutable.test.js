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

// UI pure helpers coverage wave 9 — PracticeImprintCardUI (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach, mock } from 'node:test';
import { PracticeImprintCardUI } from './PracticeImprintCardUI.js';
import {
  PRACTICE_IMPRINT_STORAGE_KEY,
  PRACTICE_IMPRINT_BODY_CLASS,
  PRACTICE_IMPRINT_NAME_KEYS,
  readPracticeImprintState
} from '../core/practiceImprint.js';
import { setLocale, t } from '../locales/i18n.js';

const STYLE_ID = 'practice-imprint-card-styles-v1';
const FADE_MS = 220;
const A = 'imprint-minutes-600';
const B = 'imprint-minutes-3000';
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

function storageWith(state) {
  return makeStorage(state ? { [PRACTICE_IMPRINT_STORAGE_KEY]: typeof state === 'string' ? state : JSON.stringify(state) } : {});
}
const awarded = (ids, revealed = [], awardedAt = {}) => ({ awardedIds: ids, revealedIds: revealed, awardedAt });

function mount(storage, handlers = {}) {
  const mountRoot = doc.createElement('div');
  doc.body.appendChild(mountRoot);
  const log = [];
  const ui = new PracticeImprintCardUI(mountRoot, {
    storage,
    onOpen: () => log.push('open'),
    onClose: () => log.push('close'),
    ...handlers
  });
  return { ui, mountRoot, log };
}

test('constructor mounts hidden backdrop + dialog card with labelled title; styles once', () => {
  const { ui, mountRoot } = mount(storageWith());
  mount(storageWith());
  assert.equal(mountRoot.children.length, 2);
  assert.equal(ui.backdrop.hidden, true);
  assert.equal(ui.root.hidden, true);
  assert.equal(ui.root.id, 'practice-imprint-card');
  assert.equal(ui.root.getAttribute('role'), 'dialog');
  assert.equal(ui.root.getAttribute('aria-modal'), 'true');
  assert.equal(ui.root.getAttribute('aria-labelledby'), 'practice-imprint-card-title');
  assert.equal(ui.isOpen(), false);
  assert.equal(doc.head.querySelectorAll('#' + STYLE_ID).length, 1);
});

test('open with nothing awarded is a no-op (empty or corrupt storage, null storage)', () => {
  for (const s of [storageWith(), storageWith('{bad json'), storageWith('[1]'), null]) {
    const { ui, log } = mount(s);
    ui.open();
    ui.open({ catalogId: A });
    assert.equal(ui.isOpen(), false);
    assert.equal(ui.root.hidden, true);
    assert.deepEqual(log, []);
  }
});

test('open without catalogId picks the next unrevealed awarded imprint and marks it revealed', () => {
  const storage = storageWith(awarded([A, B], [A], { [A]: '2026-03-02T00:00:00.000Z', [B]: '2026-10-05T00:00:00.000Z' }));
  const { ui, log } = mount(storage);
  ui.open();
  assert.equal(ui.isOpen(), true);
  assert.equal(ui.root.hidden, false);
  assert.equal(ui.backdrop.hidden, false);
  assert.equal(ui.root.dataset.catalogId, B);
  assert.equal(ui.root.dataset.testid, 'practice-imprint-card-' + B);
  assert.equal(ui.titleEl.textContent, t(PRACTICE_IMPRINT_NAME_KEYS[B]));
  assert.equal(ui.blurbEl.textContent, t('PRACTICE_IMPRINT_CARD_BLURB'));
  assert.match(ui.badgeImg.src, /\S/);
  assert.match(ui.metaEl.textContent, /3000|3,000/);
  assert.doesNotMatch(ui.metaEl.textContent, /\{minutes\}/);
  assert.equal(ui.seasonEl.textContent, 'Since fall 2026');
  assert.equal(ui.closeBtn.textContent, t('PRACTICE_IMPRINT_CARD_CONTINUE'));
  assert.equal(doc.body.classList.contains(PRACTICE_IMPRINT_BODY_CLASS), true);
  assert.deepEqual(log, ['open']);
  assert.ok(readPracticeImprintState(storage).revealedIds.includes(B));
  assert.equal(ui.root.classList.contains('is-open'), false, 'is-open added on next animation frame');
  mock.timers.tick(0);
  assert.equal(ui.root.classList.contains('is-open'), true);
  assert.equal(ui.backdrop.classList.contains('is-open'), true);
});

test('all awarded already revealed: falls back to the first awarded menu entry', () => {
  const storage = storageWith(awarded([A, B], [A, B]));
  const { ui } = mount(storage);
  ui.open();
  assert.equal(ui.isOpen(), true);
  assert.equal(ui.root.dataset.catalogId, A);
});

test('explicit catalogId opens that imprint; unawarded or unknown id is refused', () => {
  const storage = storageWith(awarded([B]));
  const { ui } = mount(storage);
  ui.open({ catalogId: A });
  assert.equal(ui.isOpen(), false);
  ui.open({ catalogId: 'imprint-unknown' });
  assert.equal(ui.isOpen(), false);
  ui.open({ catalogId: B, mode: 'auto' });
  assert.equal(ui.isOpen(), true);
  assert.equal(ui._mode, 'auto');
  ui.close();
  ui.open({ catalogId: B, mode: 'weird' });
  assert.equal(ui._mode, 'menu');
});

test('awarded entry without awardedAt uses today for the season phrase', () => {
  const storage = storageWith(awarded([A]));
  const { ui } = mount(storage);
  ui.open({ catalogId: A });
  assert.match(ui.seasonEl.textContent, /^Since (winter|spring|summer|fall) \d{4}$/);
});

test('close via continue button fades then hides; onClose fires; not open close is no-op', () => {
  const storage = storageWith(awarded([A]));
  const { ui, log } = mount(storage);
  ui.close();
  assert.deepEqual(log, []);
  ui.open();
  ui.closeBtn.click();
  assert.equal(ui.isOpen(), false);
  assert.equal(ui.root.classList.contains('is-open'), false);
  assert.equal(ui.root.hidden, false, 'still mounted during fade');
  assert.deepEqual(log, ['open', 'close']);
  mock.timers.tick(FADE_MS);
  assert.equal(ui.root.hidden, true);
  assert.equal(ui.backdrop.hidden, true);
  assert.equal(doc.body.classList.contains(PRACTICE_IMPRINT_BODY_CLASS), false);
});

test('backdrop click closes; Escape closes only while open and prevents default', () => {
  const storage = storageWith(awarded([A]));
  const { ui, log } = mount(storage);
  let ev = doc.dispatch('keydown', { key: 'Escape' });
  assert.equal(ev.defaultPrevented, false);
  ui.open();
  ev = doc.dispatch('keydown', { key: 'Enter' });
  assert.equal(ui.isOpen(), true);
  ev = doc.dispatch('keydown', { key: 'Escape' });
  assert.equal(ev.defaultPrevented, true);
  assert.equal(ui.isOpen(), false);
  mock.timers.tick(FADE_MS);
  ui.open();
  ui.backdrop.click();
  assert.equal(ui.isOpen(), false);
  assert.deepEqual(log, ['open', 'close', 'open', 'close']);
});

test('reopening during the close fade keeps the card visible after the fade timer', async () => {
  const storage = storageWith(awarded([A]));
  const { ui } = mount(storage);
  ui.open();
  ui.close();
  ui.open();
  mock.timers.tick(FADE_MS + 10);
  assert.equal(ui.isOpen(), true);
  assert.equal(ui.root.hidden, false);
  assert.equal(doc.body.classList.contains(PRACTICE_IMPRINT_BODY_CLASS), true);
});

test('locale change while open repaints en → ja; closed card ignores it', () => {
  const storage = storageWith(awarded([A], [], { [A]: '2026-01-15T00:00:00.000Z' }));
  const { ui } = mount(storage);
  ui.open();
  const en = ui.titleEl.textContent;
  assert.equal(ui.seasonEl.textContent, 'Since winter 2026');
  setLocale('ja', { persist: false });
  assert.notEqual(ui.titleEl.textContent, en);
  assert.match(ui.titleEl.textContent, /[぀-ヿ一-鿿]/);
  assert.equal(ui.seasonEl.textContent, '2026年冬より');
  assert.equal(ui.closeBtn.textContent, t('PRACTICE_IMPRINT_CARD_CONTINUE'));
  ui.close();
  mock.timers.tick(FADE_MS);
  setLocale('en', { persist: false });
  assert.match(ui.titleEl.textContent, /[぀-ヿ一-鿿]/, 'closed card is not repainted');
});

test('handlers and storage default to empty options', () => {
  const mountRoot = doc.createElement('div');
  const ui = new PracticeImprintCardUI(mountRoot);
  ui.open();
  assert.equal(ui.isOpen(), false);
});
