/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Minimal DOM for node:test (no jsdom). Supports ids, classes, tag, [attr], [attr=v], :scope > X, descendant chains, comma lists. */

/** Tiny HTML parser for innerHTML templates (tags, attrs, text; no entities needed). */
function parseHtml(html, parent) {
  const doc = parent.ownerDocument;
  const stack = [parent];
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[\w:.-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[1]) { if (stack.length > 1) stack.pop(); continue; }
    if (m[2]) {
      const el = doc.createElement(m[2]);
      const ar = /([\w:.-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
      let a;
      while ((a = ar.exec(m[3] || ''))) {
        const v = a[2] ?? a[3] ?? a[4] ?? '';
        if (a[1] === 'class') el.className = v;
        else el.setAttribute(a[1], v);
      }
      stack[stack.length - 1].appendChild(el);
      if (!m[4]) stack.push(el);
      continue;
    }
    if (m[5] && m[5].trim()) {
      const top = stack[stack.length - 1];
      top._text += m[5].replace(/\s+/g, ' ');
    }
  }
}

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
      dataset: new Proxy({}, {
        set(t, k, v) { t[k] = String(v); node.attrs['data-' + String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())] = String(v); return true; },
        deleteProperty(t, k) { delete t[k]; delete node.attrs['data-' + String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())]; return true; }
      }),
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
      after(...cs) {
        const p = node.parentNode;
        if (!p) return;
        let ref = p.children[p.children.indexOf(node) + 1] ?? null;
        for (const c of cs) p.insertBefore(typeof c === 'string' ? Object.assign(doc.createElement('#text'), { _text: c }) : c, ref);
      },
      insertBefore(child, ref) {
        detach(child);
        child.parentNode = node;
        const idx = ref ? node.children.indexOf(ref) : -1;
        if (idx >= 0) node.children.splice(idx, 0, child); else node.children.push(child);
        return child;
      },
      set innerHTML(html) {
        node.children.forEach((c) => { c.parentNode = null; });
        node.children = [];
        node._html = String(html);
        parseHtml(String(html), node);
      },
      get innerHTML() { return node._html || ''; },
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
    node.ownerDocument = doc;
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
    dispatchEvent(ev) { return this.dispatch(ev.type, ev); },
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

  };
}

// UI pure helpers coverage wave 10 — edge-guard executable tests (minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach, mock } from 'node:test';

globalThis.HTMLElement = class {};
const ceRegistry = new Map();
globalThis.customElements = {
  get: (n) => ceRegistry.get(n),
  define: (n, c) => ceRegistry.set(n, c)
};
if (typeof globalThis.CustomEvent !== 'function') {
  globalThis.CustomEvent = class {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  };
}

const { FocusDurationPickerUI, getActiveFocusDurationPicker } = await import('./FocusDurationPickerUI.js');
const { FocusHUD } = await import('./FocusHUD.js');
const { InAppNotificationCenterUI } = await import('./InAppNotificationCenterUI.js');
const { SoftUpdatePromptUI } = await import('./SoftUpdatePromptUI.js');
const { NewsletterCaptureUI } = await import('./NewsletterCaptureUI.js');
const { AdaptiveNextPracticeUI } = await import('./AdaptiveNextPracticeUI.js');
const { FOCUS_DURATION_DEFAULT_MINUTES } = await import('../core/focusDuration.js');
const { DESKTOP_UPDATE_PHASES: P } = await import('../core/desktopUpdaterState.js');
const {
  peekOverlayEscapeStackIds,
  dispatchOverlayEscape,
  resetOverlayEscapeStackForTests
} = await import('../core/overlayEscapeStack.js');
const { setLocale, t } = await import('../locales/i18n.js');

let doc;
let win;
beforeEach(() => {
  doc = makeDom();
  win = installDom(doc);
  if (typeof win.addEventListener !== 'function') {
    win._wl = {};
    win.addEventListener = function (type, fn) { (this._wl[type] ||= []).push(fn); };
    win.removeEventListener = function (type, fn) { this._wl[type] = (this._wl[type] || []).filter((x) => x !== fn); };
  }
  setLocale('en', { persist: false });
  resetOverlayEscapeStackForTests();
});
afterEach(() => {
  mock.timers.reset();
  setLocale('en', { persist: false });
  resetOverlayEscapeStackForTests();
});

const esc = () => dispatchOverlayEscape({ key: 'Escape' });
const countKeydown = () => (doc._listeners.keydown || []).length;
function memoryStorage() {
  const m = new Map();
  return {
    m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k)
  };
}

// ---------------------------------------------------------------- FocusDurationPickerUI
function mountPicker(handlers = {}) {
  let overlay = doc.getElementById('ui-overlay');
  if (!overlay) {
    overlay = doc.createElement('div');
    overlay.id = 'ui-overlay';
    doc.body.appendChild(overlay);
  }
  const log = [];
  const ui = new FocusDurationPickerUI({
    onDurationSelected: (m) => log.push(['duration', m]),
    onOpenEndedSelected: () => log.push(['open']),
    onLeave: () => log.push(['leave']),
    ...handlers
  });
  return { ui, overlay, log };
}
const pickerNodes = (overlay) => overlay.querySelectorAll('#focus-duration-picker');

test('picker: open mounts one dialog; reopening while open does not duplicate node or Esc layer', () => {
  const { ui, overlay } = mountPicker();
  assert.equal(ui.isOpen(), false);
  ui.open();
  ui.open();
  assert.equal(ui.isOpen(), true);
  assert.equal(pickerNodes(overlay).length, 1);
  assert.deepEqual(peekOverlayEscapeStackIds(), ['focus-duration-picker']);
  const chips = pickerNodes(overlay)[0].querySelectorAll('[data-focus-duration-minutes]');
  assert.deepEqual(chips.map((c) => c.dataset.focusDurationMinutes), ['10', '15', '25', '45']);
  assert.equal(pickerNodes(overlay)[0].getAttribute('role'), 'dialog');
});

test('picker: Escape leaves quietly (same as Leave) and pops its Esc layer', () => {
  const { ui, overlay, log } = mountPicker();
  ui.open();
  assert.equal(esc(), true);
  assert.equal(ui.isOpen(), false);
  assert.deepEqual(log, [['leave']]);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
  assert.equal(pickerNodes(overlay).length, 0);
  ui.leave();
  assert.deepEqual(log, [['leave']], 'leave while hidden is a no-op');
});

test('picker: chip click selects and releases Esc layer; Leave button calls onLeave', () => {
  const { ui, overlay, log } = mountPicker();
  ui.open();
  pickerNodes(overlay)[0].querySelector('[data-focus-duration-minutes="45"]').click();
  assert.deepEqual(log, [['duration', 45]]);
  assert.equal(ui.isOpen(), false);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
  ui.open();
  pickerNodes(overlay)[0].querySelector('[data-focus-duration-leave]').click();
  assert.deepEqual(log.at(-1), ['leave']);
  assert.equal(pickerNodes(overlay).length, 0);
});

test('picker: invalid / negative / zero / NaN / huge / non-numeric durations fall back to the default; valid chips pass through', () => {
  const { ui, log } = mountPicker();
  for (const bad of [-5, -1, 0, NaN, 1e9, 20, 'abc', '', undefined, null, Infinity, {}, '15.5']) {
    ui.open();
    ui.selectDuration(bad);
    assert.equal(log.at(-1)[1], FOCUS_DURATION_DEFAULT_MINUTES, 'bad=' + String(bad));
    assert.equal(ui.isOpen(), false);
  }
  for (const ok of [10, 15, 25, 45, '25']) {
    ui.selectDuration(ok);
    assert.equal(log.at(-1)[1], Number(ok));
  }
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
});

test('picker: invalid preferredMinutes highlights the default chip instead of none/crash', () => {
  for (const pref of [NaN, -10, 0, 999, 'junk']) {
    const { ui, overlay } = mountPicker({ preferredMinutes: () => pref });
    ui.open();
    const marked = pickerNodes(overlay)[0].querySelectorAll('[data-focus-duration-preferred]');
    assert.equal(marked.length, 1, 'pref=' + String(pref));
    assert.equal(marked[0].dataset.focusDurationMinutes, String(FOCUS_DURATION_DEFAULT_MINUTES));
    ui.dispose();
  }
});

test('picker: open-ended chip only when enabled; selecting it calls onOpenEndedSelected', () => {
  const off = mountPicker();
  off.ui.open();
  assert.equal(pickerNodes(off.overlay)[0].querySelector('[data-focus-duration-mode]'), null);
  off.ui.dispose();
  const on = mountPicker({ showOpenEnded: () => true });
  on.ui.open();
  on.ui.selectOpenEnded();
  assert.deepEqual(on.log, [['open']]);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
});

test('picker: hide() releases Esc layer and removes node after fade; dispose() releases layer and node', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { ui, overlay, log } = mountPicker();
  ui.open();
  ui.hide();
  assert.equal(ui.isOpen(), false);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
  assert.deepEqual(log, [], 'hide does not call onLeave');
  mock.timers.tick(300);
  assert.equal(pickerNodes(overlay).length, 0);
  ui.open();
  ui.dispose();
  assert.equal(pickerNodes(overlay).length, 0);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
  assert.equal(esc(), false, 'no stale Esc layer after dispose');
});

test('picker: locale switch to ja repaints open picker; dispose unsubscribes locale listener', () => {
  const { ui, overlay } = mountPicker();
  ui.open();
  const en = pickerNodes(overlay)[0].querySelector('#focus-duration-picker-title').textContent;
  setLocale('ja', { persist: false });
  const ja = pickerNodes(overlay)[0].querySelector('#focus-duration-picker-title').textContent;
  assert.notEqual(ja, en);
  assert.match(ja, /[\u3040-\u30ff\u4e00-\u9fff]/);
  assert.match(pickerNodes(overlay)[0].querySelector('[data-focus-duration-leave]').textContent, /[\u3040-\u30ff\u4e00-\u9fff]/);
  ui.dispose();
  setLocale('en', { persist: false });
  assert.equal(pickerNodes(overlay).length, 0, 'disposed picker is not re-rendered by locale change');
});

test('picker: missing handlers do not throw on select / leave / Esc', () => {
  const overlay = doc.createElement('div');
  overlay.id = 'ui-overlay';
  doc.body.appendChild(overlay);
  const ui = new FocusDurationPickerUI();
  ui.open();
  esc();
  ui.open();
  ui.selectDuration(25);
  ui.open();
  ui.leave();
  ui.dispose();
  assert.equal(getActiveFocusDurationPicker(), ui);
});

// ---------------------------------------------------------------- FocusHUD
function mountHud() {
  const root = doc.createElement('div');
  doc.body.appendChild(root);
  const hud = new FocusHUD(root);
  return { hud, root };
}
const session = (elapsed, level = 0.5) => ({ getElapsedSeconds: () => elapsed, getFocusLevel: () => level });

test('hud: elapsed formatting edges — 0, negative, fractional, minute/hour rollover, huge', () => {
  const { hud, root } = mountHud();
  const time = () => root.querySelector('#hud-time').textContent;
  const cases = [[0, '00:00'], [-10, '00:00'], [59.9, '00:59'], [61, '01:01'], [3599, '59:59'], [3600, '1:00:00'], [360000, '100:00:00'], ['77', '01:17']];
  for (const [e, want] of cases) {
    hud.render(session(e), { state: 'FOCUSING' });
    assert.equal(time(), want, 'elapsed=' + String(e));
  }
  hud.render(session(NaN), { state: 'FOCUSING' });
  assert.equal(time(), '00:00', 'NaN session elapsed is normalised upstream');
});

test('hud: state label falls back to raw state for unknown values; level is clamped to 0–100%', () => {
  const { hud, root } = mountHud();
  hud.render(session(10, 5), { state: 'WEIRD' });
  assert.equal(root.querySelector('#hud-state').textContent, 'WEIRD');
  assert.equal(root.querySelector('#hud-level').textContent, '100%');
  hud.render(session(10, -2), { state: 'IDLE' });
  assert.equal(root.querySelector('#hud-level').textContent, '0%');
  hud.render(session(10), { state: 'IDLE' });
  assert.equal(root.querySelector('#hud-state').textContent, t('STATE_IDLE'));
});

test('hud: session target whisper only while focusing with positive finite minutes; open-ended label', () => {
  const { hud, root } = mountHud();
  const target = () => root.querySelector('#hud-session-target');
  hud.render(session(10), { state: 'IDLE' }, { sessionTargetMinutes: 25 });
  assert.equal(target().hidden, true);
  hud.render(session(10), { state: 'FOCUSING' }, { sessionTargetMinutes: 25 });
  assert.equal(target().hidden, false);
  assert.match(target().textContent, /25/);
  hud.render(session(10), { state: 'FOCUSING' }, { sessionTargetMinutes: 24.6 });
  assert.match(target().textContent, /25/);
  for (const m of [0, -3, NaN, null, undefined, Infinity, 'abc']) {
    hud.render(session(10), { state: 'FOCUSING' }, { sessionTargetMinutes: m });
    assert.equal(target().hidden, true, 'minutes=' + String(m));
    assert.equal(target().textContent, '');
  }
  hud.render(session(10), { state: 'FOCUSING' }, { sessionOpenEnded: true });
  assert.equal(target().hidden, false);
  assert.equal(target().textContent, t('focus_duration.open_hud'));
});

test('hud: practice ring filled is clamped to [0, total]; progress bar stays within 0–100', () => {
  const { hud, root } = mountHud();
  const ring = () => root.querySelector('.ft-hud__streak').getAttribute('filled');
  hud.render(session(0), { state: 'IDLE' }, { practiceRingFilled: 99, practiceRingTotal: 7 });
  assert.equal(ring(), '7');
  hud.render(session(0), { state: 'IDLE' }, { practiceRingFilled: -4 });
  assert.equal(ring(), '0');
  hud.render(session(0), { state: 'IDLE' }, { todayCompletedMinutes: 1e6 });
  const v = Number(root.querySelector('.ft-hud__bar').getAttribute('value'));
  assert.ok(v >= 0 && v <= 100, 'bar=' + v);
});

test('hud: repeated renders and locale switches are idempotent (single HUD subtree), ja labels applied', () => {
  const { hud, root } = mountHud();
  let rendered = 0;
  doc.addEventListener('focus-tiger:focus-hud-rendered', () => { rendered += 1; });
  for (let i = 0; i < 3; i += 1) hud.render(session(5), { state: 'IDLE' });
  assert.equal(rendered, 3);
  assert.equal(root.querySelectorAll('.ft-hud').length, 1);
  const en = root.querySelector('#hud-state').textContent;
  setLocale('ja', { persist: false });
  assert.equal(root.querySelectorAll('.ft-hud').length, 1);
  assert.notEqual(root.querySelector('#hud-state').textContent, en);
  assert.match(root.querySelector('.ft-hud').getAttribute('aria-label'), /[\u3040-\u30ff\u4e00-\u9fff]/);
});

test('hud: null root is a safe no-op', () => {
  const hud = new FocusHUD(null);
  hud.render(session(1), { state: 'IDLE' });
});

// ---------------------------------------------------------------- InAppNotificationCenterUI
function mountNotifs(items = [], handlers = {}) {
  const parent = doc.createElement('div');
  doc.body.appendChild(parent);
  const state = { items, muted: new Set() };
  const calls = [];
  const service = {
    store: { listItems: () => state.items, getMutedEventIds: () => state.muted },
    markAllRead: () => calls.push(['all']),
    markRead: (id) => calls.push(['read', id]),
    setEventMuted: (id, v) => calls.push(['mute', id, v])
  };
  const ui = new InAppNotificationCenterUI(parent, { service, ...handlers });
  return { ui, parent, state, calls, service };
}
const row = (id, extra = {}) => ({ id, eventId: 'BREATH-MICRO', bodyKey: 'IN_APP_NOTIF_BODY_BREATH_MICRO', createdAt: '2026-12-22T00:00:00Z', readAt: null, ...extra });

test('notifications: starts hidden; empty list shows the empty-state copy', () => {
  const { ui } = mountNotifs([]);
  assert.equal(ui.root.hidden, true);
  assert.equal(ui.isOpen(), false);
  ui.open();
  assert.equal(ui.root.hidden, false);
  assert.equal(ui.listEl.children.length, 1);
  assert.equal(ui.listEl.children[0].className, 'in-app-notification-center__empty');
  assert.equal(ui.listEl.children[0].textContent, t('IN_APP_NOTIF_EMPTY'));
});

test('notifications: unread rows marked; clicking a row marks it read; mark-all calls service and re-renders', () => {
  const { ui, state, calls } = mountNotifs([row('a', { important: true }), row('b', { readAt: '2026-12-22T01:00:00Z' })]);
  ui.open();
  const items = () => ui.listEl.querySelectorAll('[data-testid="in-app-notification-item"]');
  assert.equal(items().length, 2);
  assert.equal(items()[0].classList.contains('is-unread'), true);
  assert.equal(items()[0].classList.contains('is-important'), true);
  assert.equal(items()[1].classList.contains('is-unread'), false);
  items()[0].click();
  assert.deepEqual(calls.at(-1), ['read', 'a']);
  assert.equal(items()[0].classList.contains('is-unread'), false);
  state.items = [row('a', { readAt: 'r' }), row('b', { readAt: 'r' })];
  ui.markAllBtn.click();
  assert.deepEqual(calls.at(-1), ['all']);
  assert.equal(ui.listEl.querySelectorAll('.is-unread').length, 0);
});

test('notifications: malformed rows that survive normalisation (unknown body key / odd params) render without crashing', () => {
  const { ui } = mountNotifs([
    row('x', { bodyKey: 'NO_SUCH_KEY_XYZ' }),
    row('y', { bodyParams: { n: 3, empty: '' } }),
    row('z', { eventId: 'SYSTEM-MAINT', bodyKey: 'k', bodyParams: { text: '  Maintenance tonight  ', subject: 'Ops' } })
  ]);
  ui.open();
  const items = ui.listEl.querySelectorAll('[data-testid="in-app-notification-item"]');
  assert.equal(items.length, 3);
  assert.equal(items[2].textContent.includes('Ops — Maintenance tonight'), true);
});

test('notifications: reopen does not stack Esc layers; Escape closes and calls onRequestClose; refresh while closed is a no-op', () => {
  let closed = 0;
  const { ui } = mountNotifs([row('a')], { onRequestClose: () => { closed += 1; } });
  ui.open();
  ui.open();
  assert.deepEqual(peekOverlayEscapeStackIds(), ['in-app-notification-center']);
  assert.equal(esc(), true);
  assert.equal(ui.isOpen(), false);
  assert.equal(ui.root.hidden, true);
  assert.equal(closed, 1);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
  ui.listEl.replaceChildren();
  ui.refresh();
  assert.equal(ui.listEl.children.length, 0);
  ui.close();
  assert.equal(closed, 2, 'close always notifies onRequestClose');
});

test('notifications: missing onRequestClose is safe; mute toggle forwards to service', () => {
  const { ui, calls } = mountNotifs([]);
  ui.open();
  const inputs = ui.muteList.querySelectorAll('input');
  assert.ok(inputs.length > 0);
  inputs[0].checked = true;
  inputs[0].dispatch('change');
  assert.deepEqual(calls.at(-1), ['mute', inputs[0].dataset.eventId, true]);
  ui.closeBtn.click();
  assert.equal(ui.isOpen(), false);
});

test('notifications: locale switch repaints title (en/ja); destroy removes node, pops Esc layer and unsubscribes locale', () => {
  const { ui, parent } = mountNotifs([]);
  ui.open();
  const en = ui.titleEl.textContent;
  setLocale('ja', { persist: false });
  assert.notEqual(ui.titleEl.textContent, en);
  assert.match(ui.titleEl.textContent, /[\u3040-\u30ff\u4e00-\u9fff]/);
  // T20b: the × close button is named with the close label, not the panel title.
  assert.equal(ui.closeBtn.getAttribute('aria-label'), '閉じる');
  assert.notEqual(ui.closeBtn.getAttribute('aria-label'), ui.titleEl.textContent);
  ui.destroy();
  assert.equal(parent.children.length, 0);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
  setLocale('en', { persist: false });
  assert.equal(ui.titleEl.textContent, 'メッセージ', 'destroyed panel is not repainted by locale change');
  ui.destroy();
  assert.equal(parent.children.length, 0);
});

// ---------------------------------------------------------------- SoftUpdatePromptUI
function mountSoft(handlers = {}) {
  const mountRoot = doc.createElement('div');
  doc.body.appendChild(mountRoot);
  const log = [];
  const ui = new SoftUpdatePromptUI(mountRoot, {
    onUpdate: () => log.push('update'),
    onRetry: () => log.push('retry'),
    onSkip: () => log.push('skip'),
    ...handlers
  });
  return { ui, mountRoot, log };
}

test('soft update (desktop, production attach shape with revealed): phase/version/progress copy repaints while visible', () => {
  const { ui } = mountSoft();
  ui.setMode('desktop');
  ui.setDesktopState({ phase: P.AVAILABLE, versionLabel: '2.0.0', progressPercent: null, revealed: true });
  assert.equal(ui.root.hidden, false);
  assert.match(ui.element.textContent, /2\.0\.0/);
  ui.setDesktopState({ phase: P.DOWNLOADING, versionLabel: '2.0.0', progressPercent: 0, revealed: true });
  assert.equal(ui.element.textContent, t('DESKTOP_UPDATE_DOWNLOADING') + ' 0%');
  assert.equal(ui.element.disabled, true);
  ui.setDesktopState({ phase: P.DOWNLOADING, versionLabel: '2.0.0', progressPercent: 55, revealed: true });
  assert.equal(ui.element.textContent, t('DESKTOP_UPDATE_DOWNLOADING') + ' 55%');
  ui.setDesktopState({ phase: P.READY_TO_INSTALL, versionLabel: '2.0.0', progressPercent: null, revealed: true });
  assert.match(ui.element.textContent, /2\.0\.0/);
  assert.notEqual(ui.element.textContent, t('DESKTOP_UPDATE_DOWNLOADING') + ' 55%');
  assert.equal(ui.element.disabled, false);
});

test('soft update (desktop): failed phase shows gentle copy + Retry / Not now while revealed; raw error text never rendered', () => {
  const { ui, log } = mountSoft();
  ui.setMode('desktop');
  ui.setDesktopState({ phase: P.AVAILABLE, versionLabel: '2.0.0', revealed: true });
  ui.setDesktopState({ phase: P.FAILED, versionLabel: '2.0.0', revealed: true });
  assert.equal(ui.element.textContent, t('DESKTOP_UPDATE_FAILED'));
  assert.equal(ui.element.disabled, true);
  assert.equal(ui.actions.hidden, false);
  ui.element.click();
  assert.deepEqual(log, [], 'disabled chip ignores clicks');
  ui.retryButton.click();
  ui.skipButton.click();
  assert.deepEqual(log, ['retry', 'skip']);
  ui.setDesktopState({ phase: P.SKIPPED, versionLabel: '2.0.0', revealed: false });
  assert.equal(ui.root.hidden, true);
  assert.equal(ui.actions.hidden, true);
  ui.setDesktopState({ phase: P.AVAILABLE, versionLabel: '2.1.0', revealed: true });
  assert.match(ui.element.textContent, /2\.1\.0/);
  assert.equal(ui.element.disabled, false);
  assert.equal(ui.actions.hidden, true);
});

test('soft update (desktop): ja copy after locale switch during failed phase; repeated reveal is idempotent', () => {
  const { ui, mountRoot } = mountSoft();
  ui.setMode('desktop');
  ui.setDesktopState({ phase: P.FAILED, versionLabel: '2.0.0', revealed: true });
  ui.setDesktopState({ phase: P.FAILED, versionLabel: '2.0.0', revealed: true });
  assert.equal(mountRoot.querySelectorAll('#ft-soft-update-prompt').length, 1);
  setLocale('ja', { persist: false });
  assert.match(ui.element.textContent, /[\u3040-\u30ff\u4e00-\u9fff]/);
  assert.match(ui.skipButton.textContent, /[\u3040-\u30ff\u4e00-\u9fff]/);
});

test('soft update (web): duplicate show keeps one chip; hide then show again; dispose removes root and unsubscribes locale', () => {
  const { ui, mountRoot, log } = mountSoft();
  assert.equal(ui.root.hidden, true);
  ui.setVersionLabel(' 1.2.3 ');
  ui.setRevealed(true);
  ui.setRevealed(true);
  assert.equal(ui.isRevealed(), true);
  assert.match(ui.element.textContent, /1\.2\.3/);
  ui.element.click();
  assert.deepEqual(log, ['update']);
  ui.setRevealed(false);
  assert.equal(ui.root.hidden, true);
  assert.equal(ui.root.getAttribute('aria-hidden'), 'true');
  ui.setRevealed(true);
  assert.equal(mountRoot.querySelectorAll('#ft-soft-update-prompt').length, 1);
  ui.dispose();
  assert.equal(mountRoot.querySelectorAll('#ft-soft-update-prompt').length, 0);
  setLocale('ja', { persist: false });
  ui.dispose();
});

test('soft update: setHandlers(null) and missing handlers never throw on click / retry / skip', () => {
  const mountRoot = doc.createElement('div');
  const ui = new SoftUpdatePromptUI(mountRoot);
  ui.setRevealed(true);
  ui.element.click();
  ui.setHandlers(null);
  ui.element.click();
  ui.retryButton.click();
  ui.skipButton.click();
  ui.dispose();
});

// ---------------------------------------------------------------- NewsletterCaptureUI
function mountNewsletter(provider, extra = {}) {
  const storage = extra.storage ?? memoryStorage();
  const log = [];
  const ui = new NewsletterCaptureUI(doc.body, {
    storage,
    provider,
    onOpen: () => log.push('open'),
    onClose: () => log.push('close'),
    onSubmitted: () => log.push('submitted'),
    ...extra.handlers
  });
  return { ui, storage, log };
}
const feedback = (ui) => ({ hidden: ui.feedbackEl.hidden, text: ui.feedbackEl.textContent, kind: ui.feedbackEl.dataset.kind });

test('newsletter: invalid emails show product invalid copy and never call the provider', async () => {
  const calls = [];
  const { ui } = mountNewsletter({ subscribe: async (e) => { calls.push(e); return { ok: true }; } });
  ui.open();
  for (const bad of ['', '   ', 'abc', 'a@b', 'a@@b.cc', 'a@.cc', '@x.cc', 'a@b.', 'a'.repeat(250) + '@b.cc']) {
    ui.emailInput.value = bad;
    await ui._onSubmit();
    assert.equal(feedback(ui).text, t('NEWSLETTER_EMAIL_INVALID'), 'bad=' + JSON.stringify(bad));
    assert.equal(feedback(ui).kind, 'error');
  }
  assert.equal(calls.length, 0);
  ui.destroy();
});

test('newsletter: network throw / not-ok result show gentle generic copy, never raw error or HTTP text; form re-enabled', async () => {
  let mode = 'throw';
  const { ui } = mountNewsletter({
    subscribe: async () => {
      if (mode === 'throw') throw new TypeError('Failed to fetch');
      return { ok: false, error: 'HTTP 500 Internal Server Error' };
    }
  });
  ui.open();
  ui.emailInput.value = 'me@example.com';
  await ui._onSubmit();
  assert.equal(feedback(ui).text, t('NEWSLETTER_ERROR_GENERIC'));
  assert.doesNotMatch(feedback(ui).text, /Failed to fetch|TypeError/);
  assert.equal(ui.submitBtn.disabled, false);
  assert.equal(ui._busy, false);
  mode = 'notok';
  await ui._onSubmit();
  assert.equal(feedback(ui).text, t('NEWSLETTER_ERROR_GENERIC'));
  assert.doesNotMatch(feedback(ui).text, /500|HTTP/);
  ui.destroy();
});

test('newsletter: missing provider shows generic error', async () => {
  const { ui } = mountNewsletter(null);
  ui.open();
  ui.emailInput.value = 'me@example.com';
  const orig = ui._provider;
  ui._provider = () => null;
  await ui._onSubmit();
  ui._provider = orig;
  assert.equal(feedback(ui).text, t('NEWSLETTER_ERROR_GENERIC'));
  ui.destroy();
});

test('newsletter: duplicate submit while in flight calls provider once; success marks submitted and hides form', async () => {
  const calls = [];
  let resolve;
  const { ui, storage, log } = mountNewsletter({ subscribe: (e, o) => { calls.push([e, o]); return new Promise((r) => { resolve = r; }); } });
  ui.open();
  ui.emailInput.value = '  me@example.com ';
  const p1 = ui._onSubmit();
  const p2 = ui._onSubmit();
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'me@example.com');
  assert.equal(feedback(ui).text, t('NEWSLETTER_SUBMIT_PENDING'));
  assert.equal(ui.submitBtn.disabled, true);
  resolve({ ok: true });
  await Promise.all([p1, p2]);
  assert.equal(feedback(ui).text, t('NEWSLETTER_FEEDBACK_OK'));
  assert.equal(ui.formEl.hidden, true);
  assert.deepEqual(log, ['open', 'submitted']);
  assert.equal(storage.m.size, 1);
  assert.doesNotMatch([...storage.m.values()][0], /example\.com/, 'email address is never stored');
  await ui._onSubmit();
  assert.equal(calls.length, 1, 'no resubmit after success');
  ui.close();
  ui.open();
  assert.equal(ui.isOpen(), false, 'already-submitted users cannot reopen');
  ui.destroy();
});

test('newsletter: close/Escape during in-flight submit then reopen cannot fire a duplicate subscribe', async () => {
  const calls = [];
  const resolvers = [];
  const { ui } = mountNewsletter({ subscribe: (e) => { calls.push(e); return new Promise((r) => { resolvers.push(r); }); } });
  ui.open();
  ui.emailInput.value = 'me@example.com';
  const p1 = ui._onSubmit();
  doc.dispatch('keydown', { key: 'Escape' });
  assert.equal(ui.isOpen(), false);
  ui.open();
  assert.equal(ui.isOpen(), true);
  assert.equal(ui._busy, true, 'in-flight lock survives close/reopen');
  assert.equal(ui.submitBtn.disabled, true);
  assert.equal(ui.emailInput.disabled, true);
  ui.emailInput.value = 'me@example.com';
  await ui._onSubmit();
  assert.equal(calls.length, 1);
  resolvers[0]({ ok: false });
  await p1;
  assert.equal(ui._busy, false);
  assert.equal(ui.submitBtn.disabled, false);
  assert.equal(ui.emailInput.disabled, false);
  assert.equal(feedback(ui).text, t('NEWSLETTER_ERROR_GENERIC'));
  ui.emailInput.value = 'me@example.com';
  const p2 = ui._onSubmit();
  assert.equal(calls.length, 2, 'retry allowed after the in-flight request settles');
  resolvers[1]({ ok: true });
  await p2;
  assert.equal(ui._success, true);
  ui.destroy();
});

test('newsletter: success releases the busy flag (storage write failure must not lock a later reopen)', async () => {
  const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const { ui } = mountNewsletter({ subscribe: async () => ({ ok: true }) }, { storage });
  ui.open();
  ui.emailInput.value = 'me@example.com';
  await ui._onSubmit();
  assert.equal(ui._busy, false);
  ui.close();
  ui.open();
  assert.equal(ui.isOpen(), true);
  assert.equal(ui.submitBtn.disabled, false);
  assert.equal(ui.emailInput.disabled, false);
  ui.destroy();
});

test('newsletter: ja copy for invalid email and generic error; destroy removes keydown listener and nodes', async () => {
  const before = countKeydown();
  const { ui } = mountNewsletter({ subscribe: async () => { throw new Error('ECONNRESET'); } });
  assert.equal(countKeydown(), before + 1);
  setLocale('ja', { persist: false });
  ui.open();
  assert.match(ui.titleEl.textContent, /[\u3040-\u30ff\u4e00-\u9fff]/);
  ui.emailInput.value = 'nope';
  await ui._onSubmit();
  assert.match(feedback(ui).text, /[\u3040-\u30ff\u4e00-\u9fff]/);
  ui.emailInput.value = 'me@example.com';
  await ui._onSubmit();
  assert.equal(feedback(ui).text, t('NEWSLETTER_ERROR_GENERIC'));
  assert.doesNotMatch(feedback(ui).text, /ECONNRESET/);
  ui.destroy();
  assert.equal(countKeydown(), before);
  assert.equal(doc.body.querySelectorAll('#newsletter-capture-card').length, 0);
  assert.equal(doc.body.querySelectorAll('#newsletter-capture-backdrop').length, 0);
});

// ---------------------------------------------------------------- AdaptiveNextPracticeUI
function mountAdaptive() {
  const refl = doc.createElement('div');
  refl.id = 'tiger-reflection-moment';
  doc.body.appendChild(refl);
  const ui = new AdaptiveNextPracticeUI(doc.body, {});
  return { ui, refl };
}
const chips = (refl) => refl.querySelectorAll('#adaptive-next-practice');

test('adaptive next: no Reflection in DOM → no chip; non-end phase → false', () => {
  const ui = new AdaptiveNextPracticeUI(doc.body, {});
  assert.equal(ui.afterEndCheckIn({ phase: 'end', reason: 'pick', label: 'ease' }), false);
  const { ui: ui2, refl } = mountAdaptive();
  assert.equal(ui2.afterEndCheckIn({ phase: 'mid', reason: 'pick', label: 'ease' }), false);
  assert.equal(chips(refl).length, 0);
  assert.equal(ui2.chipIsShown(), false);
});

test('adaptive next: end check-in offers a chip; repeated end events keep a single chip; malformed evt is safe', () => {
  const { ui, refl } = mountAdaptive();
  assert.equal(ui.afterEndCheckIn({ phase: 'end', reason: 'pick', label: 'ease' }), true);
  assert.equal(ui.chipIsShown(), true);
  assert.equal(chips(refl).length, 1);
  assert.equal(chips(refl)[0].getAttribute('role'), 'group');
  ui.afterEndCheckIn({ phase: 'end', reason: 'pick', label: 'ease' });
  assert.ok(chips(refl).length <= 1, 'no duplicate chips');
  for (const evt of [{}, { phase: 'end' }, { phase: 'end', reason: 'weird', label: 42 }]) {
    assert.doesNotThrow(() => ui.afterEndCheckIn(evt));
  }
  ui.destroy();
});

test('adaptive next: every practice id (and unknown id) renders copy; accept with missing/invalid minutes does not throw', () => {
  const { ui, refl } = mountAdaptive();
  for (const id of ['same_duration', 'shorter_duration', 'continue_slot', 'pause_first', 'ground', 'sit_with_question', 'desk_anchor', 'bogus', undefined]) {
    assert.equal(ui._show({ practiceId: id, minutes: 25, invite: false }, null), true);
    const chip = ui.root.querySelector('[data-testid="adaptive-next-practice-chip"]');
    assert.ok(chip.textContent.length > 0, 'copy for ' + String(id));
    assert.doesNotMatch(chip.textContent, /^ADAPTIVE_NEXT_/, 'no raw i18n key for ' + String(id));
    ui.hide({ immediate: true });
  }
  for (const minutes of [null, undefined, -1, NaN, 'x']) {
    ui._show({ practiceId: 'same_duration', minutes, invite: false }, null);
    assert.doesNotThrow(() => ui.root.querySelector('[data-testid="adaptive-next-practice-chip"]').click());
    assert.equal(ui.chipIsShown(), false);
  }
  assert.equal(chips(refl).length, 0);
  ui.destroy();
});

test('adaptive next: Not now hides immediately; ja copy on locale switch while visible', () => {
  const { ui, refl } = mountAdaptive();
  ui._show({ practiceId: 'ground', minutes: null }, null);
  const en = ui.root.querySelector('.adaptive-next-practice__prompt').textContent;
  setLocale('ja', { persist: false });
  const ja = ui.root.querySelector('.adaptive-next-practice__prompt').textContent;
  assert.notEqual(ja, en);
  assert.match(ja, /[\u3040-\u30ff\u4e00-\u9fff]/);
  ui.root.querySelector('[data-testid="adaptive-next-practice-not-now"]').click();
  assert.equal(ui.chipIsShown(), false);
  assert.equal(chips(refl).length, 0);
  ui.destroy();
});

test('adaptive next: mounts right after the Reflection footer; hide fades then removes; destroy removes immediately', async () => {
  const { ui, refl } = mountAdaptive();
  const footerWrap = doc.createElement('div');
  const inner = doc.createElement('div');
  const cont = doc.createElement('button');
  cont.setAttribute('data-testid', 'reflection-continue');
  inner.appendChild(cont);
  footerWrap.appendChild(inner);
  refl.appendChild(footerWrap);
  const tail = doc.createElement('div');
  tail.id = 'tail';
  refl.appendChild(tail);
  ui._show({ practiceId: 'ground', minutes: null }, null);
  assert.deepEqual(refl.children.map((c) => c.id || c.tagName), ['DIV', 'adaptive-next-practice', 'tail']);
  ui.hide();
  assert.equal(ui.chipIsShown(), false);
  assert.equal(chips(refl).length, 1, 'still fading');
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(chips(refl).length, 0);
  ui._show({ practiceId: 'ground', minutes: null }, null);
  ui.destroy();
  assert.equal(chips(refl).length, 0);
  setLocale('ja', { persist: false });
  assert.equal(chips(refl).length, 0, 'destroyed UI ignores locale change');
});

// ---- extra branch coverage
test('picker: same-as-last hint renders when requested; preferred open-ended chip is highlighted and selects open-ended', () => {
  const { ui, overlay } = mountPicker({ showSameAsLastHint: () => true, preferredMinutes: () => 25, showOpenEnded: () => true });
  ui.open();
  const hint = pickerNodes(overlay)[0].querySelector('#focus-duration-same-as-last-hint');
  assert.ok(hint);
  assert.equal(hint.textContent, t('FOCUS_DURATION_SAME_AS_LAST'));
  ui.dispose();
  const o = mountPicker({ preferredMode: () => 'open', showOpenEnded: () => true });
  o.ui.open();
  const openChip = pickerNodes(o.overlay)[0].querySelector('[data-focus-duration-mode]');
  assert.equal(openChip.dataset.focusDurationPreferred, '1');
  assert.equal(pickerNodes(o.overlay)[0].querySelectorAll('[data-focus-duration-preferred]').length, 1);
  openChip.click();
  assert.deepEqual(o.log, [['open']]);
  assert.equal(o.ui.isOpen(), false);
  o.ui.dispose();
});

test('picker: voice outcomes route to onVoiceStartFixed / onVoiceStartOpen; other outcomes ignored', () => {
  const log = [];
  const { ui } = mountPicker({ onVoiceStartFixed: (m) => log.push(['vf', m]), onVoiceStartOpen: () => log.push(['vo']) });
  ui.open();
  const cb = ui.voiceCommandChrome.onOutcome;
  assert.equal(typeof cb, 'function');
  cb({ kind: 'start_fixed', minutes: 15 });
  cb({ kind: 'start_fixed', minutes: '15' });
  cb({ kind: 'start_open' });
  cb({ kind: 'cancel' });
  assert.deepEqual(log, [['vf', 15], ['vo']]);
  ui.dispose();
  assert.equal(ui.voiceCommandChrome, null);
});

test('adaptive next: accepting each practice proxies to the matching product control', () => {
  const { ui, refl } = mountAdaptive();
  const clicked = [];
  const mk = (id, proxy) => {
    const b = doc.createElement('button');
    if (id) b.id = id;
    if (proxy) b.setAttribute('data-proxy', proxy);
    b.addEventListener('click', () => clicked.push(id || proxy));
    doc.body.appendChild(b);
  };
  mk('co-practice-continue-slot');
  mk('btn-focus');
  mk(null, 'ground-exercise');
  mk(null, 'contemplative-inquiry');
  let closed = 0;
  globalThis.window.__reflectionMoment = { close: () => { closed += 1; } };
  const accept = (offer) => { ui._show(offer, null); ui.root.querySelector('[data-testid="adaptive-next-practice-chip"]').click(); };
  accept({ practiceId: 'pause_first', minutes: null });
  assert.equal(closed, 0, 'pause first keeps Reflection open');
  accept({ practiceId: 'continue_slot', minutes: null });
  accept({ practiceId: 'shorter_duration', minutes: 10 });
  accept({ practiceId: 'ground', minutes: null });
  accept({ practiceId: 'sit_with_question', minutes: null });
  accept({ practiceId: 'desk_anchor', minutes: null });
  assert.deepEqual(clicked, ['co-practice-continue-slot', 'btn-focus', 'ground-exercise', 'contemplative-inquiry']);
  assert.equal(closed, 5);
  delete globalThis.window.__reflectionMoment;
  assert.equal(chips(refl).length, 0);
  ui.destroy();
});

test('adaptive next: blocked localStorage (SecurityError) falls back safely', () => {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  try {
    const { ui } = mountAdaptive();
    assert.doesNotThrow(() => ui.afterEndCheckIn({ phase: 'end', reason: 'pick', label: 'restless' }));
    ui.destroy();
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else delete globalThis.localStorage;
  }
});
