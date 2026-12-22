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


// UI pure helpers coverage wave 8 — ActiveRecoverAnchorUI (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach, mock } from 'node:test';
import { ActiveRecoverAnchorUI } from './ActiveRecoverAnchorUI.js';
import { setLocale, t } from '../locales/i18n.js';

const STYLE_ID = 'active-recover-anchor-styles-v4';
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

function mount(handlers = {}) {
  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const calls = [];
  const h = { ...handlers };
  const ui = new ActiveRecoverAnchorUI(container, h);
  return { ui, container, calls, h };
}

test('mounts hidden anchor with glow, hit button and hint; styles once', () => {
  const { ui, container } = mount();
  mount();
  assert.equal(container.children.length, 1);
  assert.equal(ui.root.id, 'active-recover-anchor');
  assert.equal(ui.root.hidden, true);
  assert.equal(ui.root.getAttribute('aria-hidden'), 'true');
  assert.equal(ui.hit.tagName, 'BUTTON');
  assert.equal(ui.hit.type, 'button');
  assert.equal(ui.hit.dataset.testid, 'active-recover-hit');
  assert.deepEqual(ui.root.children, [ui.glow, ui.hit, ui.hint]);
  assert.equal(doc.head.querySelectorAll('#' + STYLE_ID).length, 1);
  assert.equal(ui.isVisible(), false);
  assert.equal(ui.isHitArmed(), false);
});

test('hint and aria-label use en / ja copy and follow locale change', () => {
  const { ui } = mount();
  assert.equal(ui.hint.textContent, 'Feeling stuck? Tap Yin to Recover');
  assert.equal(ui.hit.getAttribute('aria-label'), t('ACTIVE_RECOVER_HINT'));
  setLocale('ja', { persist: false });
  assert.equal(ui.hint.textContent, '行き詰まったら？阿寅を軽くタップして戻る');
  assert.equal(ui.hit.getAttribute('aria-label'), '行き詰まったら？阿寅を軽くタップして戻る');
  setLocale('en', { persist: false });
  assert.equal(ui.hint.textContent, 'Feeling stuck? Tap Yin to Recover');
});

test('setFocusing shows invitation; leaving focusing hides and disarms', () => {
  const { ui } = mount();
  ui.setFocusing(true);
  assert.equal(ui.root.hidden, false);
  assert.equal(ui.root.getAttribute('aria-hidden'), 'false');
  assert.equal(ui.isVisible(), true);
  assert.equal(ui.isHitArmed(), true);
  assert.equal(ui.glow.hidden, false);
  assert.equal(ui.hint.hidden, false);
  ui.setFocusing('truthy');
  assert.equal(ui.isVisible(), true);
  ui.setFocusing(0);
  assert.equal(ui.root.hidden, true);
  assert.equal(ui.isVisible(), false);
  assert.equal(ui.isHitArmed(), false);
});

test('click ignored when not focusing; activates when focusing', () => {
  let activated = 0;
  const { ui } = mount({ onActivate: () => { activated += 1; return { ok: true }; } });
  let ev = ui.hit.click();
  assert.equal(activated, 0);
  assert.equal(ev.defaultPrevented && ev.propagationStopped, true);
  ui.setFocusing(true);
  ui.hit.click();
  assert.equal(activated, 1);
});

test('default handlers: click while focusing does not throw; rejected activation keeps state', () => {
  const { ui } = mount();
  ui.setFocusing(true);
  ui.hit.click();
  assert.equal(ui.isVisible(), true);
  const ui2 = mount({ onActivate: () => ({ ok: false, reason: 'cooldown' }) }).ui;
  ui2.setFocusing(true);
  ui2.hit.click();
  assert.equal(ui2.isVisible(), true);
  const ui3 = mount({ onActivate: () => undefined }).ui;
  ui3.setFocusing(true);
  ui3.hit.click();
});

test('cooldown hides glow + hint but keeps invisible hit armed; tap reports cooldown tap', () => {
  let activated = 0;
  let cooldownTaps = 0;
  const { ui } = mount({ onActivate: () => { activated += 1; }, onCooldownTap: () => { cooldownTaps += 1; } });
  ui.setFocusing(true);
  ui.enterCooldown(1000);
  assert.equal(ui.root.hidden, false);
  assert.equal(ui.root.classList.contains('is-cooldown'), true);
  assert.equal(ui.glow.hidden, true);
  assert.equal(ui.hint.hidden, true);
  assert.equal(ui.isVisible(), false);
  assert.equal(ui.isHitArmed(), true);
  ui.hit.click();
  assert.equal(cooldownTaps, 1);
  assert.equal(activated, 0);
  mock.timers.tick(999);
  assert.equal(ui.root.classList.contains('is-cooldown'), true);
  mock.timers.tick(1);
  assert.equal(ui.root.classList.contains('is-cooldown'), false);
  assert.equal(ui.glow.hidden, false);
  assert.equal(ui.isVisible(), true);
  ui.hit.click();
  assert.equal(activated, 1);
});

test('cooldown tap without handler does not throw', () => {
  const { ui } = mount();
  ui.setFocusing(true);
  ui.enterCooldown(500);
  ui.hit.click();
});

test('invalid cooldown durations clamp to 0; re-entering cooldown restarts the timer', () => {
  const { ui } = mount();
  ui.setFocusing(true);
  for (const bad of [-5, NaN, 'abc', undefined, null]) {
    ui.enterCooldown(bad);
    assert.equal(ui.root.classList.contains('is-cooldown'), true, String(bad));
    mock.timers.tick(0);
    assert.equal(ui.root.classList.contains('is-cooldown'), false, String(bad));
  }
  ui.enterCooldown('300');
  mock.timers.tick(200);
  ui.enterCooldown(300);
  mock.timers.tick(200);
  assert.equal(ui.root.classList.contains('is-cooldown'), true, 'restarted');
  mock.timers.tick(100);
  assert.equal(ui.root.classList.contains('is-cooldown'), false);
});

test('leaving focusing during cooldown clears cooldown state and timer', () => {
  const { ui } = mount();
  ui.setFocusing(true);
  ui.enterCooldown(1000);
  ui.setFocusing(false);
  assert.equal(ui.root.hidden, true);
  assert.equal(ui.root.classList.contains('is-cooldown'), false);
  ui.setFocusing(true);
  assert.equal(ui.isVisible(), true);
  assert.equal(ui.root.classList.contains('is-cooldown'), false);
  mock.timers.tick(2000);
  assert.equal(ui.isVisible(), true);
});

test('cooldown entered while not focusing does not show the anchor', () => {
  const { ui } = mount();
  ui.enterCooldown(1000);
  assert.equal(ui.root.hidden, true);
  assert.equal(ui.isVisible(), false);
  assert.equal(ui.isHitArmed(), false);
  mock.timers.tick(1000);
});

test('dispose clears timer, unsubscribes locale and removes root', () => {
  const { ui, container } = mount();
  ui.setFocusing(true);
  ui.enterCooldown(1000);
  ui.dispose();
  assert.equal(container.children.length, 0);
  mock.timers.tick(2000);
  const before = ui.hint.textContent;
  setLocale('ja', { persist: false });
  assert.equal(ui.hint.textContent, before);
  ui.dispose();
});
