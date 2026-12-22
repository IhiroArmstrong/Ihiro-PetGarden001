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


// UI pure helpers coverage wave 8 — HomeMemorabiliaSlotUI (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach } from 'node:test';
import { HomeMemorabiliaSlotUI } from './HomeMemorabiliaSlotUI.js';
import { setLocale, t } from '../locales/i18n.js';
import { MUSTARD_SEED_SEAL_STORAGE_KEY } from '../core/mustardSeedSeal.js';
import { HOME_LAYOUT_V2_STORAGE_KEY } from './homeLayoutV2Switch.js';

const STYLE_ID = 'ft-home-memorabilia-slot-styles-v1';
let doc;
beforeEach(() => {
  doc = makeDom();
  installDom(doc);
  globalThis.window.location = { search: '' };
  setLocale('en', { persist: false });
  globalThis.localStorage = makeStorage();
});
afterEach(() => {
  delete globalThis.localStorage;
  setLocale('en', { persist: false });
});

function seedSeal() {
  globalThis.localStorage.setItem(
    MUSTARD_SEED_SEAL_STORAGE_KEY,
    JSON.stringify({ revealed: true, revealedAt: '2026-06-01T00:00:00.000Z' })
  );
}
function slotEl() {
  const slot = doc.createElement('div');
  slot.id = 'home-memorabilia-slot';
  doc.body.appendChild(slot);
  return slot;
}
function mount(opts = {}) {
  const proxied = [];
  const wide = opts.wide === undefined ? { proxyMenuItem: (k) => proxied.push(k) } : opts.wide;
  const slot = opts.slot === undefined ? slotEl() : opts.slot;
  const ui = new HomeMemorabiliaSlotUI({ slot, wide });
  return { ui, slot, proxied };
}
const wrapOf = (slot) => slot.querySelector('.ft-home-memorabilia');

test('no slot: constructor is inert and sync/destroy are safe', () => {
  const ui = new HomeMemorabiliaSlotUI();
  assert.equal(ui.slot, null);
  ui.sync(true);
  ui.destroy();
  assert.equal(doc.head.querySelectorAll('#' + STYLE_ID).length, 0);
});

test('no document: constructor is inert', () => {
  const slot = slotEl();
  const saved = globalThis.document;
  try {
    delete globalThis.document;
    const ui = new HomeMemorabiliaSlotUI({ slot });
    assert.equal(ui.thumbEl, null);
    assert.equal(slot.children.length, 0);
  } finally {
    globalThis.document = saved;
  }
});

test('builds thumb, name, count and enter button inside the slot; styles once', () => {
  const { ui, slot } = mount();
  mount();
  const wrap = wrapOf(slot);
  assert.ok(wrap);
  assert.equal(wrap.dataset.testid, 'ft-home-memorabilia');
  assert.deepEqual(wrap.children, [ui.thumbEl, ui.nameEl, ui.countEl, ui.enterBtn]);
  assert.equal(ui.thumbEl.tagName, 'IMG');
  assert.equal(ui.thumbEl.hidden, true);
  assert.equal(ui.enterBtn.type, 'button');
  assert.equal(ui.enterBtn.dataset.testid, 'ft-home-memorabilia-enter');
  assert.equal(ui.countEl.dataset.testid, 'ft-home-memorabilia-count');
  assert.equal(doc.head.querySelectorAll('#' + STYLE_ID).length, 1);
});

test('v2 default + empty collection hides the slot even when show=true', () => {
  const { ui, slot } = mount();
  slot.hidden = false;
  ui.sync(true);
  assert.equal(slot.hidden, true);
});

test('v2 off + empty collection shows empty copy when show=true', () => {
  globalThis.localStorage.setItem(HOME_LAYOUT_V2_STORAGE_KEY, '0');
  const { ui, slot } = mount();
  ui.sync(true);
  assert.equal(slot.hidden, false);
  assert.equal(ui.nameEl.textContent, 'Your collection is still quiet');
  assert.equal(ui.countEl.textContent, '0 in the collection');
  assert.equal(ui.thumbEl.hidden, true);
  assert.equal(ui.enterBtn.textContent, 'Open collection');
  ui.sync(false);
  assert.equal(slot.hidden, true);
});

test('revealed seal shows latest badge, name and count (en)', () => {
  seedSeal();
  const { ui, slot } = mount();
  ui.sync(true);
  assert.equal(slot.hidden, false);
  assert.equal(ui.thumbEl.hidden, false);
  assert.ok(typeof ui.thumbEl.src === 'string' && ui.thumbEl.src.length > 0);
  assert.equal(ui.thumbEl.alt, 'Memorial seal');
  assert.equal(ui.nameEl.textContent, 'Memorial seal');
  assert.equal(ui.countEl.textContent, '1 in the collection');
  assert.equal(ui.enterBtn.textContent, 'Open collection');
});

test('sync after destroy tolerates cleared element refs', () => {
  seedSeal();
  const { ui, slot } = mount();
  ui.sync(true);
  ui.destroy();
  ui.sync(true);
  assert.equal(slot.hidden, false);
  assert.equal(slot.children.length, 0);
});

test('missing global localStorage is treated as an empty collection', () => {
  delete globalThis.localStorage;
  const { ui, slot } = mount();
  ui.sync(true);
  assert.equal(slot.hidden, true, 'v2 default hides empty shell');
});

test('locale change re-renders visible copy in ja', () => {
  seedSeal();
  const { ui } = mount();
  ui.sync(true);
  setLocale('ja', { persist: false });
  assert.equal(ui.nameEl.textContent, '記念の印');
  assert.equal(ui.countEl.textContent, 'コレクション 1 点');
  assert.equal(ui.enterBtn.textContent, 'コレクションを開く');
  assert.equal(ui.thumbEl.alt, '記念の印');
});

test('locale change while hidden keeps slot hidden', () => {
  const { ui, slot } = mount();
  ui.sync(false);
  setLocale('ja', { persist: false });
  assert.equal(slot.hidden, true);
});

test('clicking enter or the card proxies yin-coin; missing wide is safe', () => {
  seedSeal();
  const { ui, slot, proxied } = mount();
  ui.sync(true);
  const ev = ui.enterBtn.click();
  assert.equal(ev.defaultPrevented && ev.propagationStopped, true);
  const wrap = wrapOf(slot);
  wrap.dispatch('click', { target: wrap });
  assert.deepEqual(proxied, ['yin-coin', 'yin-coin']);
  wrap.dispatch('click', { target: ui.enterBtn });
  assert.deepEqual(proxied, ['yin-coin', 'yin-coin'], 'wrap ignores clicks that came from the button');

  const bare = mount({ wide: null });
  bare.ui.sync(true);
  bare.ui.enterBtn.click();
  const noProxy = mount({ wide: {} });
  noProxy.ui.enterBtn.click();
});

test('corrupt stored seal state falls back to empty collection', () => {
  globalThis.localStorage.setItem(MUSTARD_SEED_SEAL_STORAGE_KEY, '{not json');
  globalThis.localStorage.setItem(HOME_LAYOUT_V2_STORAGE_KEY, '0');
  const { ui } = mount();
  ui.sync(true);
  assert.equal(ui.nameEl.textContent, t('HOME_MEMORABILIA_EMPTY'));
  assert.equal(ui.countEl.textContent, '0 in the collection');
});

test('destroy clears slot, drops refs, removes styles and unsubscribes locale', () => {
  seedSeal();
  const { ui, slot } = mount();
  ui.sync(true);
  ui.destroy();
  assert.equal(slot.children.length, 0);
  assert.equal(ui.thumbEl, null);
  assert.equal(ui.enterBtn, null);
  assert.equal(doc.head.querySelectorAll('#' + STYLE_ID).length, 0);
  ui.destroy();
});
