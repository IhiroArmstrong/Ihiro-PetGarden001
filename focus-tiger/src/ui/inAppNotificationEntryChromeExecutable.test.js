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

// UI pure helpers coverage wave 7 — InAppNotificationEntryChrome (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach } from 'node:test';
import { InAppNotificationEntryChrome } from './InAppNotificationEntryChrome.js';
import { setLocale } from '../locales/i18n.js';

let doc;
beforeEach(() => {
  doc = makeDom();
  installDom(doc);
  setLocale('en', { persist: false });
});
afterEach(() => setLocale('en', { persist: false }));

function hosts() {
  const bar = doc.createElement('div');
  const anchor = doc.createElement('button');
  bar.appendChild(anchor);
  const narrow = doc.createElement('div');
  doc.body.append(bar, narrow);
  return { bar, anchor, narrow };
}
const dotOf = (btn) => btn.querySelector(':scope > .ft-in-app-notifications-dot');
const labelOf = (btn) => btn.querySelector(':scope > .ft-in-app-notifications-label');

test('mounts wide button before anchor and narrow row into parent; en labels', () => {
  const { bar, anchor, narrow } = hosts();
  let opened = 0;
  const ui = new InAppNotificationEntryChrome({ onOpen: () => { opened += 1; }, mountWideBefore: anchor, mountNarrowParent: narrow });
  assert.deepEqual(bar.children, [ui.wideBtn, anchor]);
  assert.deepEqual(narrow.children, [ui.narrowRow]);
  assert.equal(ui.wideBtn.id, 'ft-in-app-notifications-btn');
  assert.equal(ui.wideBtn.dataset.testid, 'yin-in-app-notifications-entry');
  assert.equal(ui.narrowRow.id, 'ft-narrow-in-app-notifications-row');
  assert.equal(ui.narrowRow.dataset.testid, 'yin-in-app-notifications-entry-narrow');
  assert.equal(ui.wideBtn.type, 'button');
  for (const b of [ui.wideBtn, ui.narrowRow]) {
    assert.equal(labelOf(b).textContent, 'Messages');
    assert.equal(b.getAttribute('aria-label'), 'Messages');
    assert.equal(dotOf(b), null);
  }
  ui.wideBtn.click();
  ui.narrowRow.click();
  assert.equal(opened, 2);
});

test('without mount targets the buttons are created but detached; anchor without parent skipped', () => {
  const ui = new InAppNotificationEntryChrome({ onOpen() {} });
  assert.equal(ui.wideBtn.parentNode, null);
  assert.equal(ui.narrowRow.parentNode, null);
  const orphan = doc.createElement('span');
  const ui2 = new InAppNotificationEntryChrome({ onOpen() {}, mountWideBefore: orphan });
  assert.equal(ui2.wideBtn.parentNode, null);
});

test('styles injected once', () => {
  new InAppNotificationEntryChrome({ onOpen() {} });
  assert.equal(doc.head.children.length, 1);
  assert.equal(doc.head.children[0].id, 'ft-in-app-notification-entry-chrome-v1');
  new InAppNotificationEntryChrome({ onOpen() {} });
  assert.equal(doc.head.children.length, 1);
});

test('unread dot: added once to both entries, aria-hidden, removed when cleared', () => {
  const ui = new InAppNotificationEntryChrome({ onOpen() {} });
  ui.setUnreadDot(true);
  const d1 = dotOf(ui.wideBtn);
  assert.ok(d1);
  assert.equal(d1.getAttribute('aria-hidden'), 'true');
  assert.ok(dotOf(ui.narrowRow));
  ui.setUnreadDot('truthy');
  assert.equal(dotOf(ui.wideBtn), d1, 'no duplicate dot');
  assert.equal(ui.wideBtn.querySelectorAll(':scope > .ft-in-app-notifications-dot').length, 1);
  ui.setUnreadDot(false);
  assert.equal(dotOf(ui.wideBtn), null);
  assert.equal(dotOf(ui.narrowRow), null);
  ui.setUnreadDot(0);
  assert.equal(ui._dot, false);
});

test('locale change repaints labels to ja and keeps unread dot state', () => {
  const ui = new InAppNotificationEntryChrome({ onOpen() {} });
  ui.setUnreadDot(true);
  setLocale('ja', { persist: false });
  for (const b of [ui.wideBtn, ui.narrowRow]) {
    assert.equal(labelOf(b).textContent, 'メッセージ');
    assert.equal(b.getAttribute('aria-label'), 'メッセージ');
    assert.ok(dotOf(b), 'dot re-applied after repaint');
  }
  assert.equal(ui.wideBtn.querySelectorAll(':scope > .ft-in-app-notifications-label').length, 1);
});

test('destroy unsubscribes locale listener and removes both entries', () => {
  const { bar, anchor, narrow } = hosts();
  const ui = new InAppNotificationEntryChrome({ onOpen() {}, mountWideBefore: anchor, mountNarrowParent: narrow });
  ui.destroy();
  assert.deepEqual(bar.children, [anchor]);
  assert.equal(narrow.children.length, 0);
  setLocale('ja', { persist: false });
  assert.equal(labelOf(ui.wideBtn).textContent, 'Messages', 'no repaint after destroy');
  ui._offLocale = null;
  ui.destroy();
});
