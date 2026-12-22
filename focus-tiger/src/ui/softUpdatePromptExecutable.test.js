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

// UI pure helpers coverage wave 7 — SoftUpdatePromptUI (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach } from 'node:test';
import { SoftUpdatePromptUI } from './SoftUpdatePromptUI.js';
import { DESKTOP_UPDATE_PHASES as P } from '../core/desktopUpdaterState.js';
import { setLocale } from '../locales/i18n.js';

let doc;
beforeEach(() => {
  doc = makeDom();
  installDom(doc);
  setLocale('en', { persist: false });
});
afterEach(() => setLocale('en', { persist: false }));

function mount(handlers) {
  const mountRoot = doc.createElement('div');
  doc.body.appendChild(mountRoot);
  const ui = handlers === undefined ? new SoftUpdatePromptUI(mountRoot) : new SoftUpdatePromptUI(mountRoot, handlers);
  return { mountRoot, ui };
}

test('constructor mounts hidden chip + hidden actions and defaults to web mode', () => {
  const { mountRoot, ui } = mount();
  assert.equal(mountRoot.children[0], ui.root);
  assert.equal(ui.root.id, 'ft-soft-update-prompt');
  assert.equal(ui.root.hidden, true);
  assert.equal(ui.root.getAttribute('aria-hidden'), 'true');
  assert.equal(ui.actions.hidden, true);
  assert.deepEqual(ui.actions.children, [ui.retryButton, ui.skipButton]);
  assert.equal(ui._mode, 'web');
  assert.equal(ui.isRevealed(), false);
  assert.equal(ui.element.textContent, 'Update to Ver …');
  assert.equal(ui.element.getAttribute('aria-label'), 'Reload to update to version …');
  assert.equal(ui.element.disabled, false);
});

test('styles: created once, existing style node is reused and refreshed', () => {
  mount();
  const styles = doc.head.querySelectorAll('#ft-soft-update-prompt-styles');
  assert.equal(styles.length, 1);
  assert.match(styles[0].textContent, /ft-soft-update-prompt-wrap/);
  styles[0].textContent = 'stale';
  mount();
  assert.equal(doc.head.querySelectorAll('#ft-soft-update-prompt-styles').length, 1);
  assert.notEqual(styles[0].textContent, 'stale');
});

test('chip click calls onUpdate and stops default/propagation; disabled chip ignored', () => {
  let n = 0;
  const { ui } = mount({ onUpdate: () => { n += 1; } });
  const ev = ui.element.click();
  assert.equal(n, 1);
  assert.equal(ev.defaultPrevented, true);
  assert.equal(ev.propagationStopped, true);
  ui.element.disabled = true;
  ui.element.dispatch('click');
  assert.equal(n, 1);
});

test('default handlers and setHandlers(null) never throw on clicks', () => {
  const { ui } = mount();
  ui.element.click();
  ui.retryButton.click();
  ui.skipButton.click();
  ui.setHandlers(null);
  assert.deepEqual(ui.handlers, {});
  ui.element.click();
  let r = 0;
  ui.setHandlers({ onRetry: () => { r += 1; }, onSkip: () => { r += 10; } });
  const e1 = ui.retryButton.click();
  const e2 = ui.skipButton.click();
  assert.equal(r, 11);
  assert.equal(e1.propagationStopped && e2.defaultPrevented, true);
});

test('setVersionLabel trims, falls back to ellipsis, and notifies only while revealed', () => {
  const { ui } = mount();
  ui.setVersionLabel('  1.2.3 ');
  assert.equal(ui._versionLabel, '1.2.3');
  assert.equal(ui.element.textContent, 'Update to Ver 1.2.3');
  ui.setVersionLabel(null);
  assert.equal(ui.element.textContent, 'Update to Ver …');
  ui.setRevealed(true);
  ui.setVersionLabel('2.0.0');
  assert.equal(ui.element.getAttribute('aria-label'), 'Reload to update to version 2.0.0');
});

test('setRevealed toggles hidden / aria-hidden / is-visible class', () => {
  const { ui } = mount();
  ui.setRevealed(1);
  assert.equal(ui.isRevealed(), true);
  assert.equal(ui.root.hidden, false);
  assert.equal(ui.root.getAttribute('aria-hidden'), 'false');
  assert.equal(ui.element.classList.contains('is-visible'), true);
  ui.setRevealed(true);
  assert.equal(ui.isRevealed(), true);
  ui.setRevealed(0);
  assert.equal(ui.root.hidden, true);
  assert.equal(ui.root.getAttribute('aria-hidden'), 'true');
  assert.equal(ui.element.classList.contains('is-visible'), false);
});

test('setMode: desktop switches copy; anything else falls back to web', () => {
  const { ui } = mount();
  ui.setVersionLabel('3.1');
  ui.setMode('desktop');
  assert.equal(ui._mode, 'desktop');
  assert.equal(ui.element.textContent, 'Update to Ver 3.1');
  assert.equal(ui.element.getAttribute('aria-label'), 'Download update to version 3.1');
  ui.setMode('Desktop');
  assert.equal(ui._mode, 'web');
  assert.equal(ui.element.getAttribute('aria-label'), 'Reload to update to version 3.1');
});

test('desktop downloading: progress suffix, disabled chip, no failed actions', () => {
  const { ui } = mount();
  ui.setMode('desktop');
  ui.setDesktopState({ phase: P.DOWNLOADING, versionLabel: '4.0', progressPercent: 42 });
  assert.equal(ui.element.textContent, 'Downloading… 42%');
  assert.equal(ui.element.getAttribute('aria-label'), 'Downloading… 42%');
  assert.equal(ui.element.disabled, true);
  assert.equal(ui.actions.hidden, true);
  ui.setDesktopState({ progressPercent: null });
  assert.equal(ui.element.textContent, 'Downloading…');
  ui.setDesktopState({ progressPercent: '7' });
  assert.equal(ui.element.textContent, 'Downloading… 7%');
});

test('desktop ready-to-install and available phases', () => {
  const { ui } = mount();
  ui.setMode('desktop');
  ui.setDesktopState({ phase: P.READY_TO_INSTALL, versionLabel: '4.1' });
  assert.equal(ui.element.textContent, 'Restart to install Ver 4.1');
  assert.equal(ui.element.getAttribute('aria-label'), 'Restart to install version 4.1');
  assert.equal(ui.element.disabled, false);
  ui.setDesktopState({ phase: P.AVAILABLE, versionLabel: '' });
  assert.equal(ui.element.textContent, 'Update to Ver …');
  ui.setDesktopState();
  assert.equal(ui._desktopPhase, P.AVAILABLE);
});

test('desktop failed: disabled chip with Retry / Not now actions in en and ja', () => {
  const { ui } = mount();
  ui.setMode('desktop');
  ui.setDesktopState({ phase: P.FAILED });
  assert.equal(ui.element.textContent, "Update didn't finish");
  assert.equal(ui.element.disabled, true);
  assert.equal(ui.actions.hidden, false);
  assert.equal(ui.retryButton.textContent, 'Retry');
  assert.equal(ui.retryButton.getAttribute('aria-label'), 'Retry download');
  assert.equal(ui.skipButton.textContent, 'Not now');
  assert.equal(ui.skipButton.getAttribute('aria-label'), 'Skip this update for now');
  setLocale('ja', { persist: false });
  assert.equal(ui.element.textContent, '更新を完了できませんでした');
  assert.equal(ui.retryButton.textContent, '再試行');
  assert.equal(ui.skipButton.textContent, 'あとで');
  assert.equal(ui.skipButton.getAttribute('aria-label'), '今回の更新をスキップ');
  ui.setDesktopState({ phase: P.AVAILABLE, versionLabel: '5.0' });
  assert.equal(ui.actions.hidden, true);
  assert.equal(ui.element.textContent, 'Ver 5.0 に更新');
});

test('setDesktopState revealed patch routes through setRevealed', () => {
  const { ui } = mount();
  ui.setMode('desktop');
  ui.setDesktopState({ phase: P.AVAILABLE, versionLabel: '6.0', revealed: true });
  assert.equal(ui.isRevealed(), true);
  assert.equal(ui.root.hidden, false);
  ui.setDesktopState({ revealed: false });
  assert.equal(ui.isRevealed(), false);
});

test('locale change repaints web copy; dispose unsubscribes and removes root', () => {
  const { mountRoot, ui } = mount();
  ui.setVersionLabel('7.7');
  setLocale('ja', { persist: false });
  assert.equal(ui.element.textContent, 'Ver 7.7 に更新');
  ui.dispose();
  assert.equal(mountRoot.children.length, 0);
  setLocale('en', { persist: false });
  assert.equal(ui.element.textContent, 'Ver 7.7 に更新', 'listener removed');
  ui._unsubLocale = null;
  ui.dispose();
});
