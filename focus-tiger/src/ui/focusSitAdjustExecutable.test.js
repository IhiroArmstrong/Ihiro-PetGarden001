/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// UI pure helpers coverage wave 7 — FocusSitAdjustUI (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach } from 'node:test';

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
import { FocusSitAdjustUI } from './FocusSitAdjustUI.js';
import { setLocale, t } from '../locales/i18n.js';

let doc;
beforeEach(() => {
  doc = makeDom();
  installDom(doc);
  setLocale('en', { persist: false });
});
afterEach(() => setLocale('en', { persist: false }));

function mount(handlers = {}) {
  const root = doc.createElement('div');
  root.id = 'focus-sit-adjust';
  doc.body.appendChild(root);
  const ui = new FocusSitAdjustUI(root, handlers);
  return { root, ui };
}

test('null root: constructor is inert and every method is a no-op', () => {
  const ui = new FocusSitAdjustUI(null, { onPause() { throw new Error('no'); } });
  assert.equal(ui.root, null);
  assert.equal(ui._paused, false);
  assert.equal(doc.head.children.length, 0);
  ui.setStatus('x');
  ui.sync({ visible: true, paused: true, openEnded: false, voice: true });
  assert.equal(ui.voice, null);
});

test('constructor builds hidden row with pause, add-five, voice slot and status', () => {
  const { root, ui } = mount();
  assert.equal(root.className, 'focus-sit-adjust');
  assert.equal(root.dataset.testid, 'focus-sit-adjust');
  assert.equal(root.hidden, true);
  assert.equal(ui.pauseBtn.type, 'button');
  assert.equal(ui.pauseBtn.dataset.testid, 'focus-sit-pause');
  assert.equal(ui.addBtn.dataset.testid, 'focus-sit-add-five');
  assert.equal(ui.statusEl.hidden, true);
  const row = root.querySelector('.focus-sit-adjust__row');
  assert.deepEqual(row.children, [ui.pauseBtn, ui.addBtn, ui.voiceSlot]);
  assert.equal(root.children[1], ui.statusEl);
  assert.equal(ui.pauseBtn.textContent, 'Pause');
  assert.equal(ui.addBtn.textContent, 'Add 5 min');
});

test('styles injected once per document', () => {
  const { root } = mount();
  assert.equal(doc.head.children.length, 1);
  assert.equal(doc.head.children[0].id, 'focus-sit-adjust-styles-v1');
  assert.match(doc.head.children[0].textContent, /#focus-sit-adjust\[hidden\]/);
  new FocusSitAdjustUI(root);
  assert.equal(doc.head.children.length, 1);
});

test('default handlers: clicks without callbacks do not throw', () => {
  const root = doc.createElement('div');
  const ui = new FocusSitAdjustUI(root);
  ui.pauseBtn.click();
  ui.addBtn.click();
  ui.sync({ visible: true, paused: true, openEnded: false, voice: false });
  ui.pauseBtn.click();
});

test('pause button routes to onPause when running and onResume when paused', () => {
  const calls = [];
  const { ui } = mount({ onPause: () => calls.push('pause'), onResume: () => calls.push('resume'), onAddFive: () => calls.push('add') });
  ui.sync({ visible: true, paused: false, openEnded: false, voice: false });
  ui.pauseBtn.click();
  ui.sync({ visible: true, paused: true, openEnded: false, voice: false });
  assert.equal(ui.pauseBtn.textContent, 'Resume');
  ui.pauseBtn.click();
  ui.addBtn.click();
  assert.deepEqual(calls, ['pause', 'resume', 'add']);
});

test('sync toggles visibility, paused copy and hides add-five for open-ended sits', () => {
  const { root, ui } = mount();
  ui.sync({ visible: true, paused: false, openEnded: true, voice: false });
  assert.equal(root.hidden, false);
  assert.equal(ui.addBtn.hidden, true);
  ui.sync({ visible: 'yes', paused: 'yes', openEnded: false, voice: false });
  assert.equal(root.hidden, true, 'visible must be strictly true');
  assert.equal(ui._paused, false, 'paused must be strictly true');
  assert.equal(ui.addBtn.hidden, false);
  assert.equal(ui.pauseBtn.textContent, 'Pause');
});

test('setStatus shows trimmed-to-string text and hides on empty / falsy', () => {
  const { ui } = mount();
  ui.setStatus('Paused');
  assert.equal(ui.statusEl.textContent, 'Paused');
  assert.equal(ui.statusEl.hidden, false);
  ui.setStatus(5);
  assert.equal(ui.statusEl.textContent, '5');
  ui.setStatus('');
  assert.equal(ui.statusEl.hidden, true);
  ui.setStatus('again');
  ui.setStatus(null);
  assert.equal(ui.statusEl.textContent, '');
  assert.equal(ui.statusEl.hidden, true);
  ui.setStatus(undefined);
  assert.equal(ui.statusEl.hidden, true);
});

test('ja locale copy is read at sync time', () => {
  const { ui } = mount();
  setLocale('ja', { persist: false });
  ui.sync({ visible: true, paused: false, openEnded: false, voice: false });
  assert.equal(ui.pauseBtn.textContent, t('FOCUS_SIT_PAUSE'));
  assert.equal(ui.pauseBtn.textContent, '一時停止');
  ui.sync({ visible: true, paused: true, openEnded: false, voice: false });
  assert.equal(ui.pauseBtn.textContent, '続ける');
  assert.equal(ui.addBtn.textContent, '5分足す');
});

test('voice chrome mounts only while visible+voice, forwards sit_adjust outcomes, destroyed otherwise', () => {
  const got = [];
  const { ui } = mount({ onVoice: (p) => got.push(p) });
  ui.sync({ visible: true, paused: false, openEnded: false, voice: true });
  assert.ok(ui.voice);
  assert.equal(ui.voiceSlot.children.length, 1);
  const first = ui.voice;
  ui.sync({ visible: true, paused: false, openEnded: false, voice: true });
  assert.equal(ui.voice, first, 'no duplicate voice chrome');
  first.onOutcome(null);
  first.onOutcome({ kind: 'other', parsed: { a: 1 } });
  first.onOutcome({ kind: 'sit_adjust' });
  first.onOutcome({ kind: 'sit_adjust', parsed: { action: 'pause' } });
  assert.deepEqual(got, [{ action: 'pause' }]);
  ui.sync({ visible: false, paused: false, openEnded: false, voice: true });
  assert.equal(ui.voice, null);
  ui.sync({ visible: true, paused: false, openEnded: false, voice: true });
  assert.ok(ui.voice);
  ui.sync({ visible: true, paused: false, openEnded: false, voice: false });
  assert.equal(ui.voice, null);
  ui._destroyVoice();
});

test('voice outcome without onVoice handler is ignored safely', () => {
  const { ui } = mount();
  ui.sync({ visible: true, paused: false, openEnded: false, voice: true });
  ui.voice.onOutcome({ kind: 'sit_adjust', parsed: { action: 'resume' } });
  ui._destroyVoice();
});

test('defensive guards: _applyCopy without pause button; style injection without document', () => {
  const { ui } = mount();
  const saved = ui.pauseBtn;
  ui.pauseBtn = null;
  ui._applyCopy();
  ui.pauseBtn = saved;
  const d = globalThis.document;
  try {
    delete globalThis.document;
    ui._injectStyles();
  } finally {
    globalThis.document = d;
  }
  assert.equal(doc.head.children.length, 1);
});
