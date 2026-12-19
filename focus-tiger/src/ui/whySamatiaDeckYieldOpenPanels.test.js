/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Minimal DOM for node:test (no jsdom in this repo). Supports the subset
// WhySamatiaDeckUI + overlayBackdrop + glassPanelStyles touch, plus a
// MutationObserver that fires on attribute / childList / style changes.

class ClassList {
  constructor(el) { this.el = el; }
  _set() { return new Set(String(this.el._className || '').split(/\s+/).filter(Boolean)); }
  _write(s) { this.el._className = [...s].join(' '); }
  add(...c) { const s = this._set(); c.forEach((x) => s.add(x)); this._write(s); }
  remove(...c) { const s = this._set(); c.forEach((x) => s.delete(x)); this._write(s); }
  contains(c) { return this._set().has(c); }
  toggle(c, force) {
    const has = this.contains(c);
    const on = force === undefined ? !has : Boolean(force);
    if (on) this.add(c); else this.remove(c);
    return on;
  }
}

const observers = new Set();
function notify() { for (const o of observers) o._queue(); }

class Style {
  constructor(el) { this.el = el; this._p = new Map(); }
  setProperty(k, v) { this._p.set(k, String(v)); notify(); }
  getPropertyValue(k) { return this._p.get(k) ?? ''; }
  removeProperty(k) { this._p.delete(k); }
  set cssText(v) {
    this._p.clear();
    for (const part of String(v).split(';')) {
      const i = part.indexOf(':');
      if (i < 0) continue;
      this._p.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
    }
    notify();
  }
  get cssText() { return [...this._p].map(([k, v]) => k + ':' + v).join(';'); }
}
for (const prop of ['display', 'visibility', 'opacity', 'zIndex', 'pointerEvents']) {
  const css = prop.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
  Object.defineProperty(Style.prototype, prop, {
    get() { return this._p.get(css) ?? ''; },
    set(v) { if (v === '' || v == null) this._p.delete(css); else this._p.set(css, String(v)); notify(); }
  });
}

function matchesSimple(el, sel) {
  sel = sel.trim();
  // split compound: tag, #id, .class, [attr], [attr="v"]
  const parts = sel.match(/(\[[^\]]+\]|#[\w-]+|\.[\w-]+|^[\w-]+)/g) || [];
  for (const p of parts) {
    if (p.startsWith('#')) { if (el.id !== p.slice(1)) return false; }
    else if (p.startsWith('.')) { if (!el.classList.contains(p.slice(1))) return false; }
    else if (p.startsWith('[')) {
      const m = p.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
      if (!m) return false;
      if (!el.hasAttribute(m[1])) return false;
      if (m[2] !== undefined && el.getAttribute(m[1]) !== m[2]) return false;
    } else if (el.tagName !== p.toUpperCase()) return false;
  }
  return true;
}
function matches(el, selector) {
  return selector.split(',').some((s) => matchesSimple(el, s));
}

export class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.nodeType = 1;
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attrs = new Map();
    this._className = '';
    this._hidden = false;
    this.dataset = {};
    this.listeners = new Map();
    this.style = new Style(this);
    this.classList = new ClassList(this);
    this.isConnected = false;
    this._text = '';
    this._html = '';
  }
  get id() { return this.attrs.get('id') ?? ''; }
  set id(v) { this.setAttribute('id', v); }
  get className() { return this._className; }
  set className(v) { this._className = String(v); notify(); }
  get hidden() { return this._hidden; }
  set hidden(v) { const b = Boolean(v); if (b) this.attrs.set('hidden', ''); else this.attrs.delete('hidden'); if (b !== this._hidden) { this._hidden = b; notify(); } }
  get parentElement() { return this.parentNode; }
  get isConnected() { return this._connected; }
  set isConnected(v) { this._connected = v; }
  _markConnected(v) { this._connected = v; for (const c of this.children) c._markConnected(v); }
  setAttribute(k, v) { if (k === 'hidden') { this.hidden = true; return; } this.attrs.set(k, String(v)); notify(); }
  getAttribute(k) { if (k === 'hidden') return this._hidden ? '' : null; return this.attrs.has(k) ? this.attrs.get(k) : null; }
  hasAttribute(k) { if (k === 'hidden') return this._hidden; return this.attrs.has(k); }
  removeAttribute(k) { if (k === 'hidden') { this.hidden = false; return; } this.attrs.delete(k); notify(); }
  appendChild(n) { n.parentNode = this; this.children.push(n); n._markConnected(this.isConnected); notify(); return n; }
  append(...ns) { for (const n of ns) this.appendChild(n); }
  remove() { if (!this.parentNode) return; const p = this.parentNode; p.children = p.children.filter((c) => c !== this); this.parentNode = null; this._markConnected(false); notify(); }
  contains(n) { let x = n; while (x) { if (x === this) return true; x = x.parentNode; } return false; }
  closest(sel) { let x = this; while (x && x.nodeType === 1) { if (matches(x, sel)) return x; x = x.parentNode; } return null; }
  *descendants() { for (const c of this.children) { yield c; yield* c.descendants(); } }
  querySelectorAll(sel) { return [...this.descendants()].filter((e) => matches(e, sel)); }
  querySelector(sel) {
    if (sel.startsWith('[data-choice=')) {
      const v = sel.match(/"([^"]+)"/)[1];
      return [...this.descendants()].find((e) => e.dataset.choice === v) ?? null;
    }
    if (sel.startsWith('.')) return [...this.descendants()].find((e) => e.classList.contains(sel.slice(1))) ?? null;
    return this.querySelectorAll(sel)[0] ?? null;
  }
  addEventListener(t, fn) { if (!this.listeners.has(t)) this.listeners.set(t, []); this.listeners.get(t).push(fn); }
  removeEventListener(t, fn) { const a = this.listeners.get(t) || []; this.listeners.set(t, a.filter((f) => f !== fn)); }
  dispatch(t, ev = {}) { for (const fn of this.listeners.get(t) || []) fn({ preventDefault() {}, ...ev }); }
  click() { this.dispatch('click'); }
  focus() {}
  getBoundingClientRect() { return { x: 0, y: 0, width: 100, height: 40, top: 0, left: 0, right: 100, bottom: 40 }; }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  set innerHTML(v) { this._html = String(v); if (v === '') this.children = []; notify(); }
  get innerHTML() { return this._html; }
}

class FakeMutationObserver {
  constructor(cb) { this.cb = cb; this.active = false; this.queued = false; this.disconnectedCount = 0; }
  observe() { this.active = true; observers.add(this); FakeMutationObserver.live.add(this); }
  disconnect() { this.active = false; observers.delete(this); FakeMutationObserver.live.delete(this); this.disconnectedCount += 1; }
  _queue() {
    if (!this.active || this.queued) return;
    this.queued = true;
    queueMicrotask(() => { this.queued = false; if (this.active) this.cb([], this); });
  }
}
FakeMutationObserver.live = new Set();

export function installDom() {
  const doc = {
    listeners: new Map(),
    createElement: (tag) => new El(tag, doc),
    addEventListener(t, fn) { if (!doc.listeners.has(t)) doc.listeners.set(t, []); doc.listeners.get(t).push(fn); },
    removeEventListener(t, fn) { const a = doc.listeners.get(t) || []; doc.listeners.set(t, a.filter((f) => f !== fn)); },
    getElementById(id) {
      for (const root of [doc.head, doc.body]) if (root) for (const e of [root, ...root.descendants()]) if (e.id === id) return e;
      return null;
    },
    querySelectorAll(sel) {
      const out = [];
      for (const root of [doc.body]) for (const e of [root, ...root.descendants()]) if (matches(e, sel)) out.push(e);
      return out;
    }
  };
  doc.head = new El('head', doc); doc.head._markConnected(true);
  doc.body = new El('body', doc); doc.body._markConnected(true);
  doc.documentElement = new El('html', doc); doc.documentElement._markConnected(true);
  const prev = { document: globalThis.document, window: globalThis.window, MO: globalThis.MutationObserver };
  globalThis.document = doc;
  globalThis.window = globalThis;
  globalThis.MutationObserver = FakeMutationObserver;
  return {
    doc,
    FakeMutationObserver,
    restore() {
      globalThis.document = prev.document;
      if (prev.window === undefined) delete globalThis.window; else globalThis.window = prev.window;
      globalThis.MutationObserver = prev.MO;
    }
  };
}

export async function flush() {
  for (let i = 0; i < 4; i += 1) await new Promise((r) => setTimeout(r, 0));
}

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WhySamatiaDeckUI,
  hasVisibleWhySamatiaCompetingPanel
} from './WhySamatiaDeckUI.js';

function memoryStorage() {
  const m = new Map();
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

function setup() {
  const env = installDom();
  const storage = memoryStorage();
  const events = [];
  const ui = new WhySamatiaDeckUI(env.doc.body, {
    storage,
    sessionStorage: null,
    onSkip: () => events.push('skip'),
    onClose: () => events.push('close')
  });
  return { env, storage, ui, events };
}

function addPanel(doc, id, attrs = {}) {
  const p = doc.createElement('div');
  p.id = id;
  for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, v);
  doc.body.appendChild(p);
  return p;
}

const deckShown = (ui) => !ui.root.hidden && ui.root.classList.contains('is-visible') && !ui.backdrop.hidden;

test('yields (hides card + backdrop, not dismissed) while a competing panel is open and restores after it closes', async () => {
  const { env, storage, ui } = setup();
  try {
    ui.open();
    assert.equal(deckShown(ui), true);
    const panel = addPanel(env.doc, 'practice-study-consent-panel', { 'aria-modal': 'true' });
    await flush();
    assert.equal(ui.isOpen(), true, 'deck stays logically open while yielded');
    assert.equal(ui.isYielded(), true);
    assert.equal(ui.root.hidden, true);
    assert.equal(ui.root.classList.contains('is-visible'), false);
    assert.equal(ui.backdrop.hidden, true);
    assert.equal(storage.map.size, 0, 'yielding must not mark cold-start seen');

    panel.hidden = true;
    await flush();
    assert.equal(ui.isYielded(), false);
    assert.equal(deckShown(ui), true, 'deck restored after panel closes');
    assert.equal(storage.map.size, 0);
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('honesty / arrival panels that fade via inline opacity count as competing only while opaque', async () => {
  const { env, ui } = setup();
  try {
    ui.open();
    const h = addPanel(env.doc, 'honesty-check-in');
    h.style.opacity = '0';
    await flush();
    assert.equal(ui.isYielded(), false);
    h.style.opacity = '1';
    await flush();
    assert.equal(ui.isYielded(), true);
    h.style.opacity = '0';
    await flush();
    assert.equal(ui.isYielded(), false);
    assert.equal(deckShown(ui), true);
    h.remove();
    await flush();
    assert.equal(deckShown(ui), true);
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('open() while a competing panel is already visible starts yielded, shows after it closes', async () => {
  const { env, ui } = setup();
  try {
    const panel = addPanel(env.doc, 'email-journey-restore-panel', { 'aria-modal': 'true' });
    ui.open();
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.isYielded(), true);
    assert.equal(ui.root.hidden, true);
    panel.remove();
    await flush();
    assert.equal(ui.isYielded(), false);
    assert.equal(deckShown(ui), true);
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('deck itself and its backdrop never count as competing panels', async () => {
  const { env, ui } = setup();
  try {
    ui.open();
    await flush();
    assert.equal(ui.root.getAttribute('aria-modal'), 'true');
    assert.equal(hasVisibleWhySamatiaCompetingPanel(env.doc), false);
    assert.equal(ui.isYielded(), false);
    assert.equal(deckShown(ui), true);
    // Page switches inside the deck mutate its own DOM; still not competing.
    ui._setPage(2);
    await flush();
    assert.equal(ui.isYielded(), false);
    assert.equal(deckShown(ui), true);
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('hidden / aria-hidden / display:none competing candidates are ignored', async () => {
  const { env, ui } = setup();
  try {
    ui.open();
    const a = addPanel(env.doc, 'help-center', { 'aria-modal': 'true' });
    a.hidden = true;
    const b = addPanel(env.doc, 'ft-narrow-options-drawer', { 'aria-modal': 'true', 'aria-hidden': 'true' });
    const c = addPanel(env.doc, 'language-preference-panel');
    c.style.display = 'none';
    await flush();
    assert.equal(ui.isYielded(), false);
    b.setAttribute('aria-hidden', 'false');
    await flush();
    assert.equal(ui.isYielded(), true, 'open narrow drawer yields');
    b.setAttribute('aria-hidden', 'true');
    await flush();
    assert.equal(deckShown(ui), true);
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('Skip while shown closes for good; later panel open/close does not bring the deck back; observer disconnected', async () => {
  const { env, storage, ui, events } = setup();
  try {
    ui.open();
    ui.skipBtn.click();
    assert.equal(ui.isOpen(), false);
    assert.ok(events.includes('skip'));
    assert.ok(storage.map.size > 0, 'skip marks cold-start seen');
    assert.equal(env.FakeMutationObserver.live.size, 0);
    const panel = addPanel(env.doc, 'help-center', { 'aria-modal': 'true' });
    await flush();
    panel.hidden = true;
    await flush();
    assert.equal(ui.isOpen(), false);
    assert.equal(ui.root.classList.contains('is-visible'), false);
  } finally {
    ui.destroy();
    env.restore();
  }
});

test('close()/destroy() while yielded never restores and disconnects the observer', async () => {
  const { env, ui } = setup();
  try {
    ui.open();
    const panel = addPanel(env.doc, 'practice-marks-panel', { 'aria-modal': 'true' });
    await flush();
    assert.equal(ui.isYielded(), true);
    assert.equal(env.FakeMutationObserver.live.size, 1);
    ui.close();
    assert.equal(env.FakeMutationObserver.live.size, 0);
    panel.hidden = true;
    await flush();
    assert.equal(ui.isOpen(), false);
    assert.equal(ui.root.classList.contains('is-visible'), false);

    ui.open();
    panel.hidden = false;
    await flush();
    assert.equal(ui.isYielded(), true);
    ui.destroy();
    assert.equal(env.FakeMutationObserver.live.size, 0);
    panel.hidden = true;
    await flush();
    assert.equal(ui.isOpen(), false);
    assert.equal(ui.root.parentNode, null);
  } finally {
    env.restore();
  }
});

test('yield logic introduces no raw z-index literal', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('./WhySamatiaDeckUI.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /z-index:\s*\d/);
  assert.doesNotMatch(src, /zIndex\s*[:=]\s*\d/);
});
