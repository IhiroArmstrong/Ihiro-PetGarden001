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

// UI pure helpers coverage wave 8 — emailJourneyRestorePanelHoverHelp (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach } from 'node:test';
import {
  EMAIL_JOURNEY_RESTORE_PANEL_HELP_ARTICLE_ID,
  mountEmailJourneyRestorePanelHoverHelp,
  registerEmailJourneyRestorePanelHoverHelpOpen
} from './emailJourneyRestorePanelHoverHelp.js';
import { setLocale, t } from '../locales/i18n.js';

const TESTID = 'panel-hover-help-email-journey-restore-panel';
let doc;
beforeEach(() => {
  doc = makeDom();
  installDom(doc);
  setLocale('en', { persist: false });
  registerEmailJourneyRestorePanelHoverHelpOpen(null);
});
afterEach(() => {
  registerEmailJourneyRestorePanelHoverHelpOpen(null);
  setLocale('en', { persist: false });
});

function panelDom({ withTitle = true, id = null } = {}) {
  const host = doc.createElement('section');
  if (id) host.id = id;
  let title = null;
  if (withTitle) {
    title = doc.createElement('h2');
    title.className = 'email-journey-restore-panel__title';
    title.textContent = 'Sign in with email';
    host.appendChild(title);
  }
  doc.body.appendChild(host);
  return { host, title, panel: { root: host } };
}
const buttons = (host) => host.querySelectorAll('.ft-feature-panel-hover-help');

test('help article id is KB-FUNC-0055', () => {
  assert.equal(EMAIL_JOURNEY_RESTORE_PANEL_HELP_ARTICLE_ID, 'KB-FUNC-0055');
});

test('mount is a no-op before an opener is registered', () => {
  const { host, panel } = panelDom();
  assert.equal(mountEmailJourneyRestorePanelHoverHelp(panel, doc), null);
  assert.equal(buttons(host).length, 0);
});

test('registering a non-function clears a previously registered opener', () => {
  for (const bad of ['nope', 42, {}, undefined, null, true]) {
    registerEmailJourneyRestorePanelHoverHelpOpen(() => {});
    registerEmailJourneyRestorePanelHoverHelpOpen(bad);
    const { host, panel } = panelDom();
    assert.equal(mountEmailJourneyRestorePanelHoverHelp(panel, doc), null);
    assert.equal(buttons(host).length, 0);
  }
});

test('falls back to #email-journey-restore-panel when panel/root missing; null when no host', () => {
  registerEmailJourneyRestorePanelHoverHelpOpen(() => {});
  const { host } = panelDom({ id: 'email-journey-restore-panel' });
  assert.ok(mountEmailJourneyRestorePanelHoverHelp(null, doc));
  assert.ok(mountEmailJourneyRestorePanelHoverHelp({ root: null }, doc));
  assert.ok(mountEmailJourneyRestorePanelHoverHelp(undefined, doc));
  assert.equal(buttons(host).length, 1);
  host.id = 'detached-email-journey-restore-panel';
  assert.equal(mountEmailJourneyRestorePanelHoverHelp(undefined, doc), null);
  assert.equal(mountEmailJourneyRestorePanelHoverHelp(null, {}), null, 'doc without getElementById');
});

test('panel root wins over the fallback id element', () => {
  registerEmailJourneyRestorePanelHoverHelpOpen(() => {});
  const fallback = panelDom({ id: 'email-journey-restore-panel' });
  const own = panelDom();
  assert.ok(mountEmailJourneyRestorePanelHoverHelp(own.panel, doc));
  assert.equal(buttons(own.host).length, 1);
  assert.equal(buttons(fallback.host).length, 0);
});

test('host without the title returns null and adds no button', () => {
  registerEmailJourneyRestorePanelHoverHelpOpen(() => {});
  const { host, panel } = panelDom({ withTitle: false });
  assert.equal(mountEmailJourneyRestorePanelHoverHelp(panel, doc), null);
  assert.equal(buttons(host).length, 0);
});

test('a title from another panel family is not used (selector is panel-specific)', () => {
  registerEmailJourneyRestorePanelHoverHelpOpen(() => {});
  const { host, panel } = panelDom({ withTitle: false });
  const other = doc.createElement('h2');
  other.className = 'custom-rituals-library-panel__title';
  host.appendChild(other);
  assert.equal(mountEmailJourneyRestorePanelHoverHelp(panel, doc), null);
});

test('repeated mounts keep one ? beside the title; click opens KB-FUNC-0055 and stops event', () => {
  const opened = [];
  registerEmailJourneyRestorePanelHoverHelpOpen((id) => opened.push(id));
  const { host, title, panel } = panelDom();
  let btn = null;
  for (let i = 0; i < 5; i += 1) btn = mountEmailJourneyRestorePanelHoverHelp(panel, doc);
  assert.ok(btn);
  assert.equal(buttons(host).length, 1);
  assert.equal(host.querySelectorAll('.ft-home-v2-design-card__title-row').length, 1);
  assert.equal(btn.dataset.articleId, 'KB-FUNC-0055');
  assert.equal(btn.dataset.testid, TESTID);
  assert.equal(btn.type, 'button');
  assert.equal(btn.parentElement, title.parentElement);
  assert.equal(btn.children[0].textContent, '?');
  assert.equal(btn.children[0].getAttribute('aria-hidden'), 'true');
  const ev = btn.click();
  assert.deepEqual(opened, ['KB-FUNC-0055']);
  assert.equal(ev.defaultPrevented && ev.propagationStopped, true);
  assert.ok(host.classList.contains('ft-feature-panel-hover-help-host'));
  assert.equal(doc.head.querySelectorAll('#ft-feature-panel-hover-help-styles-v1').length, 1);
});

test('observation: an already-bound ? keeps the opener captured at first mount after re-register', () => {
  const a = [];
  const b = [];
  registerEmailJourneyRestorePanelHoverHelpOpen((id) => a.push(id));
  const { panel } = panelDom();
  const btn = mountEmailJourneyRestorePanelHoverHelp(panel, doc);
  btn.click();
  registerEmailJourneyRestorePanelHoverHelpOpen((id) => b.push(id));
  const btn2 = mountEmailJourneyRestorePanelHoverHelp(panel, doc);
  assert.equal(btn2, btn);
  btn.click();
  // Click listener is bound once (ftPanelHoverHelpBound) with the opener passed at first mount.
  assert.deepEqual(a, ['KB-FUNC-0055', 'KB-FUNC-0055']);
  assert.deepEqual(b, []);
  // A freshly mounted button on another host uses the newly registered opener.
  const fresh = panelDom();
  mountEmailJourneyRestorePanelHoverHelp(fresh.panel, doc).click();
  assert.deepEqual(b, ['KB-FUNC-0055']);
});

test('default doc argument uses the global document', () => {
  registerEmailJourneyRestorePanelHoverHelpOpen(() => {});
  const { host, panel } = panelDom();
  assert.ok(mountEmailJourneyRestorePanelHoverHelp(panel));
  assert.equal(buttons(host).length, 1);
});

test('aria-label follows active locale (en / ja)', () => {
  registerEmailJourneyRestorePanelHoverHelpOpen(() => {});
  const labels = {};
  for (const locale of ['en', 'ja']) {
    setLocale(locale, { persist: false });
    const { panel } = panelDom();
    const btn = mountEmailJourneyRestorePanelHoverHelp(panel, doc);
    labels[locale] = btn.getAttribute('aria-label');
    assert.equal(labels[locale], t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'));
  }
  assert.equal(labels.en, 'Open help for this panel');
  assert.equal(labels.ja, 'このパネルのヘルプを開く');
});
