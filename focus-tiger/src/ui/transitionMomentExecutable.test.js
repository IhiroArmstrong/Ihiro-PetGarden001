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

// UI pure helpers coverage wave 9 — TransitionMomentUI (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach, mock } from 'node:test';
import { TransitionMomentUI } from './TransitionMomentUI.js';
import { CalmActionTransitionStore } from '../core/CalmActionTransitionStore.js';
import { findCalmActionTransitionEntry } from '../content/calm-action-wisdom/index.js';
import { setLocale } from '../locales/i18n.js';

const STYLE_ID = 'transition-moment-whisper-styles-v1';
const HOLD_MS = 8000;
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

function mount(handlers = {}, store = new CalmActionTransitionStore()) {
  const mountRoot = doc.createElement('div');
  mountRoot.id = 'ui-overlay';
  doc.body.appendChild(mountRoot);
  const log = [];
  const h = {
    onOpen: () => log.push('open'),
    onClose: () => log.push('close'),
    onPlayPalmsTogether: () => log.push('palms'),
    onReturnIdle: () => log.push('idle'),
    releaseSlot: () => log.push('release'),
    ...handlers
  };
  const ui = new TransitionMomentUI(mountRoot, store, h);
  return { ui, mountRoot, log, store };
}
const whispers = () => doc.body.querySelectorAll('#transition-moment-whisper');

test('constructor injects styles once; initially closed', () => {
  const { ui } = mount();
  mount();
  assert.equal(ui.isOpen(), false);
  assert.equal(doc.head.querySelectorAll('#' + STYLE_ID).length, 1);
  assert.match(doc.getElementById(STYLE_ID).textContent, /transition-moment-whisper/);
});

test('default handlers: open and close do not throw', () => {
  const mountRoot = doc.createElement('div');
  const ui = new TransitionMomentUI(mountRoot, new CalmActionTransitionStore());
  assert.equal(ui.tryOpen(), true);
  ui.close({ immediate: true });
  ui.close();
  ui.destroy();
});

test('tryOpen renders a polite whisper button in the mount root (non-v2) with inline clearance top', () => {
  const { ui, mountRoot, log } = mount();
  assert.equal(ui.tryOpen(), true);
  assert.equal(ui.isOpen(), true);
  const w = whispers()[0];
  assert.equal(w.parentNode, mountRoot);
  assert.equal(w.tagName, 'BUTTON');
  assert.equal(w.type, 'button');
  assert.equal(w.dataset.testid, 'transition-moment-quote');
  assert.equal(w.getAttribute('aria-live'), 'polite');
  assert.ok(w.textContent.length > 0);
  assert.equal(typeof w.style.top, 'string');
  assert.equal(w.dataset.ftV2BodyMounted, undefined);
  assert.equal(w.classList.contains('is-visible'), true);
  assert.ok(w.rectReads >= 1);
  assert.deepEqual(log, ['palms', 'open']);
});

test('home layout v2 mounts the whisper on body with important top and body-mounted marker', () => {
  doc.body.classList.add('ft-home-layout-v2');
  const { ui, mountRoot } = mount();
  ui.tryOpen();
  const w = whispers()[0];
  assert.equal(w.parentNode, doc.body);
  assert.equal(mountRoot.children.length, 0);
  assert.equal(w.dataset.ftV2BodyMounted, '1');
  assert.match(w.style.top, /--ft-v2-topbar-height/);
  assert.equal(w.style.__prio_top, 'important');
});

test('tryOpen while already open returns false', () => {
  const { ui, log } = mount();
  ui.tryOpen();
  assert.equal(ui.tryOpen(), false);
  assert.equal(whispers().length, 1);
  assert.deepEqual(log, ['palms', 'open']);
});

test('slot refused: tryOpen returns false and renders nothing', () => {
  const { ui, log } = mount({ requestSlot: () => false });
  assert.equal(ui.tryOpen(), false);
  assert.equal(whispers().length, 0);
  assert.deepEqual(log, []);
});

test('requestSlot granted path opens', () => {
  let n = 0;
  const { ui } = mount({ requestSlot: () => { n += 1; return true; } });
  assert.equal(ui.tryOpen(), true);
  assert.equal(n, 1);
});

test('no quote text: releases the slot and returns false', () => {
  for (const q of [null, {}, { id: 'x', text: '' }]) {
    const { ui, log } = mount({ resolveRecipeQuote: () => q }, { resolveQuote: () => q });
    assert.equal(ui.tryOpen(), false);
    assert.deepEqual(log, ['release']);
    assert.equal(whispers().length, 0);
  }
});

test('recipe quote overrides the store quote', () => {
  const store = { resolveQuote: () => { throw new Error('store should not be used'); } };
  const { ui } = mount({ resolveRecipeQuote: () => ({ id: 'recipe-1', text: 'Recipe line.' }) }, store);
  assert.equal(ui.tryOpen(), true);
  assert.equal(whispers()[0].textContent, 'Recipe line.');
});

test('auto-close after 8s hold, fades, then removed; callbacks fire once', () => {
  const { ui, log } = mount();
  ui.tryOpen();
  const w = whispers()[0];
  mock.timers.tick(HOLD_MS - 1);
  assert.equal(ui.isOpen(), true);
  mock.timers.tick(1);
  assert.equal(ui.isOpen(), false);
  assert.equal(w.classList.contains('is-visible'), false);
  assert.equal(whispers().length, 1);
  assert.deepEqual(log, ['palms', 'open', 'idle', 'release', 'close']);
  mock.timers.tick(FADE_MS + 40);
  assert.equal(whispers().length, 0);
  ui.close();
  assert.equal(log.length, 5);
});

test('click closes with fade and stops the event', () => {
  const { ui, log } = mount();
  ui.tryOpen();
  const ev = whispers()[0].click();
  assert.equal(ev.defaultPrevented && ev.propagationStopped, true);
  assert.equal(ui.isOpen(), false);
  mock.timers.tick(FADE_MS + 40);
  assert.equal(whispers().length, 0);
  assert.deepEqual(log.slice(2), ['idle', 'release', 'close']);
});

test('locale change while open re-resolves the active quote in ja; closed whisper ignores it', () => {
  const store = new CalmActionTransitionStore();
  const { ui } = mount({}, store);
  ui.tryOpen();
  const w = whispers()[0];
  const en = w.textContent;
  const id = store._previousQuoteId;
  setLocale('ja', { persist: false });
  const ja = findCalmActionTransitionEntry(id, 'ja');
  assert.equal(w.textContent, ja.text);
  assert.notEqual(w.textContent, en);
  assert.match(w.textContent, /[぀-ヿ一-鿿]/);
  ui.close({ immediate: true });
  setLocale('en', { persist: false });
  assert.equal(ui.isOpen(), false);
});

test('recipe quote id unknown to the pool: locale change keeps current text', () => {
  const { ui } = mount({ resolveRecipeQuote: () => ({ id: 'not-in-pool', text: 'Custom.' }) });
  ui.tryOpen();
  setLocale('ja', { persist: false });
  assert.equal(whispers()[0].textContent, 'Custom.');
});

test('reopening while the previous whisper is fading removes the fading node right away (no orphan left behind)', () => {
  const { ui } = mount();
  ui.tryOpen();
  ui.close(); // fade starts; this.root is nulled while the node stays mounted
  const fading = whispers()[0];
  assert.equal(ui.tryOpen(), true); // reopen drops the node still fading out
  assert.equal(whispers().length, 1, 'only the reopened whisper is mounted');
  assert.equal(fading.isConnected, false, 'old fading node was removed on reopen');
  assert.equal(whispers()[0] === fading, false);
  mock.timers.tick(FADE_MS + 40);
  assert.equal(whispers().length, 1, 'reopened whisper stays after the old fade window');
  assert.equal(ui.isOpen(), true);
});

test('destroy unsubscribes and removes immediately', () => {
  const { ui, log } = mount();
  ui.tryOpen();
  ui.destroy();
  assert.equal(whispers().length, 0);
  assert.equal(ui.isOpen(), false);
  assert.deepEqual(log.slice(2), ['idle', 'release', 'close']);
  setLocale('ja', { persist: false });
  mock.timers.tick(HOLD_MS + 1000);
  assert.equal(whispers().length, 0);
});

test('destroy() during fade removes the fading node right away, leaving nothing behind', () => {
  const { ui } = mount();
  ui.tryOpen();
  ui.close();
  const fading = whispers()[0];
  assert.equal(whispers().length, 1);
  ui.destroy();
  assert.equal(whispers().length, 0);
  assert.equal(fading.isConnected, false);
  mock.timers.tick(FADE_MS + 40);
  assert.equal(whispers().length, 0);
});
