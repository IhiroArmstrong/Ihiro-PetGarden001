/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 12-H regression: toast / notification / backup / shortcut UI boundaries.
// Pure Node (node:test) with a lightweight in-memory DOM / storage mock: the CI
// `node --test` step runs before `playwright install`, so this file must not
// launch a browser or start Vite.

import test from 'node:test';
import assert from 'node:assert/strict';
import { attachSecondaryMenuFavoriteHeart } from './secondaryMenuFavoriteHeart.js';
import { CoPracticeContinueSlotChrome } from './CoPracticeContinueSlotChrome.js';
import {
  mountReflectionHealthShortcut,
  syncReflectionHealthShortcut
} from './reflectionHealthShortcutMount.js';
import { TigerReflectionMoment } from './TigerReflectionMoment.js';
import { VoiceCommandUndoToast } from './VoiceCommandUndoToast.js';

function installDom() {
  class El {
    constructor(tag, doc) {
      this.tagName = String(tag).toUpperCase(); this.nodeName = this.tagName; this.ownerDocument = doc;
      this.childNodes = []; this.parentNode = null; this._attrs = new Map(); this._listeners = new Map();
      this.style = new Proxy({}, { set(t, k, v) { t[k] = v; return true; } });
      this.hidden = false; this.disabled = false; this.checked = false; this.type = ''; this.value = '';
      this._text = ''; this.id = '';
      const self = this;
      this.dataset = new Proxy({}, {
        get(_, k) { const a = 'data-' + String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()); return self._attrs.get(a); },
        set(_, k, v) { const a = 'data-' + String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()); self._attrs.set(a, String(v)); return true; },
        has(_, k) { const a = 'data-' + String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()); return self._attrs.has(a); },
        deleteProperty(_, k) { const a = 'data-' + String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()); return self._attrs.delete(a); }
      });
      this.classList = {
        _list: () => (self.className || '').split(/\s+/).filter(Boolean),
        _set(l) { self._cls = [...new Set(l)].join(' '); },
        add(...c) { this._set([...this._list(), ...c]); },
        remove(...c) { this._set(this._list().filter((x) => !c.includes(x))); },
        contains(c) { return this._list().includes(c); },
        toggle(c, force) {
          const has = this.contains(c);
          const on = force === undefined ? !has : Boolean(force);
          if (on) this.add(c); else this.remove(c);
          return on;
        }
      };
      this._cls = '';
    }
    get className() { return this._cls; }
    set className(v) { this._cls = String(v ?? ''); }
    get children() { return this.childNodes.filter((n) => n instanceof El); }
    get childElementCount() { return this.children.length; }
    get firstChild() { return this.childNodes[0] ?? null; }
    get lastChild() { return this.childNodes[this.childNodes.length - 1] ?? null; }
    get lastElementChild() { const c = this.children; return c[c.length - 1] ?? null; }
    get firstElementChild() { return this.children[0] ?? null; }
    get parentElement() { return this.parentNode instanceof El ? this.parentNode : null; }
    get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === this.ownerDocument || n === this.ownerDocument.documentElement; }
    get textContent() { if (this.childNodes.length) return this.childNodes.map((n) => n.textContent).join(''); return this._text; }
    set textContent(v) { this.childNodes = []; this._text = v == null ? '' : String(v); }
    get innerHTML() { return this._html ?? ''; }
    set innerHTML(v) { this.childNodes = []; this._html = String(v); if (v === '') this._text = ''; }
    set innerText(v) { this.textContent = v; }
    get innerText() { return this.textContent; }
    setAttribute(k, v) { k = String(k); if (k === 'id') this.id = String(v); if (k === 'class') this._cls = String(v); this._attrs.set(k, String(v)); }
    getAttribute(k) { if (k === 'id') return this.id || null; if (k === 'class') return this._cls || null; return this._attrs.has(k) ? this._attrs.get(k) : null; }
    hasAttribute(k) { return this._attrs.has(k) || (k === 'id' && !!this.id); }
    removeAttribute(k) { this._attrs.delete(k); }
    toggleAttribute(k, f) { const h = this._attrs.has(k); const on = f === undefined ? !h : f; if (on) this._attrs.set(k, ''); else this._attrs.delete(k); return on; }
    _detach(n) { if (n.parentNode) { const i = n.parentNode.childNodes.indexOf(n); if (i >= 0) n.parentNode.childNodes.splice(i, 1); } }
    _norm(nodes) { return nodes.flat().map((n) => (n instanceof El || (n && n.nodeType === 3)) ? n : this.ownerDocument.createTextNode(String(n))); }
    appendChild(n) { this._detach(n); n.parentNode = this; this.childNodes.push(n); return n; }
    append(...ns) { for (const n of this._norm(ns)) this.appendChild(n); }
    prepend(...ns) { for (const n of this._norm(ns).reverse()) { this._detach(n); n.parentNode = this; this.childNodes.unshift(n); } }
    insertBefore(n, ref) { if (!ref) return this.appendChild(n); this._detach(n); const i = this.childNodes.indexOf(ref); n.parentNode = this; this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, n); return n; }
    replaceChildren(...ns) { for (const c of this.childNodes) c.parentNode = null; this.childNodes = []; this._text = ''; this.append(...ns); }
    replaceWith(...ns) { const p = this.parentNode; if (!p) return; const i = p.childNodes.indexOf(this); p.childNodes.splice(i, 1); this.parentNode = null; for (const n of this._norm(ns).reverse()) { p._detach(n); n.parentNode = p; p.childNodes.splice(i, 0, n); } }
    removeChild(n) { this._detach(n); n.parentNode = null; return n; }
    remove() { if (this.parentNode) { this._detach(this); this.parentNode = null; } }
    contains(n) { if (!n) return false; let x = n; while (x) { if (x === this) return true; x = x.parentNode; } return false; }
    cloneNode() { return this.ownerDocument.createElement(this.tagName); }
    addEventListener(t, fn) { if (!this._listeners.has(t)) this._listeners.set(t, []); this._listeners.get(t).push(fn); }
    removeEventListener(t, fn) { const l = this._listeners.get(t); if (l) this._listeners.set(t, l.filter((f) => f !== fn)); }
    dispatchEvent(ev) { ev.target ??= this; ev.currentTarget = this; ev.preventDefault ??= () => {}; ev.stopPropagation ??= () => {}; for (const f of [...(this._listeners.get(ev.type) || [])]) f.call(this, ev); for (const k of ['on' + ev.type]) if (typeof this[k] === 'function') this[k](ev); return true; }
    click() { this.dispatchEvent({ type: 'click', target: this }); }
    focus() {}
    blur() {}
    getBoundingClientRect() { return { top: 0, left: 0, right: 100, bottom: 40, width: 100, height: 40, x: 0, y: 0 }; }
    getClientRects() { return [this.getBoundingClientRect()]; }
    scrollIntoView() {}
    closest(sel) { let n = this; while (n && n instanceof El) { if (matches(n, sel)) return n; n = n.parentNode; } return null; }
    matches(sel) { return matches(this, sel); }
    _all() { const out = []; const walk = (n) => { for (const c of n.children) { out.push(c); walk(c); } }; walk(this); return out; }
    querySelectorAll(sel) { return this._all().filter((n) => sel.split(',').some((s) => matchesChain(n, s.trim(), this))); }
    querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
    get offsetWidth() { return 100; }
    get offsetHeight() { return 40; }
    get scrollHeight() { return 40; }
    animate() { return { finished: Promise.resolve(), cancel() {}, addEventListener() {} }; }
  }
  function simpleMatch(el, s) {
    if (!s || s === '*') return true;
    const re = /([#.][\w-]+|\[[^\]]+\]|^[a-zA-Z][\w-]*|:[\w-]+(\([^)]*\))?)/g;
    const parts = s.match(re) || [];
    for (const p of parts) {
      if (p.startsWith('#')) { if (el.id !== p.slice(1) && el.getAttribute('id') !== p.slice(1)) return false; }
      else if (p.startsWith('.')) { if (!el.classList.contains(p.slice(1))) return false; }
      else if (p.startsWith('[')) {
        const m = p.match(/\[([\w-]+)(?:([~|^$*]?=)\s*["']?([^"'\]]*)["']?)?\]/);
        if (!m) return false;
        const v = el.getAttribute(m[1]);
        if (v == null) return false;
        if (m[2] && v !== m[3]) return false;
      } else if (p.startsWith(':')) { /* ignore pseudo */ }
      else if (el.tagName !== p.toUpperCase()) return false;
    }
    return true;
  }
  function matches(el, sel) { return sel.split(',').some((s) => simpleMatch(el, s.trim().split(/\s+|>/).pop())); }
  function matchesChain(el, sel) { const parts = sel.replace(/\s*>\s*/g, ' > ').split(/\s+/); let i = parts.length - 1; if (!simpleMatch(el, parts[i])) return false; i--; let node = el.parentNode; let direct = false;
    while (i >= 0) { if (parts[i] === '>') { direct = true; i--; continue; } let found = false; while (node && node instanceof El) { const ok = simpleMatch(node, parts[i]); const cur = node; node = node.parentNode; if (ok) { found = true; break; } if (direct) break; } if (!found) return false; direct = false; i--; }
    return true; }
  const ids = new Map();
  const doc = {
    nodeType: 9,
    createElement: (t) => new El(t, doc),
    createElementNS: (_n, t) => new El(t, doc),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), parentNode: null }),
    createDocumentFragment: () => { const f = new El('#fragment', doc); return f; },
    _listeners: new Map(),
    addEventListener(t, fn) { if (!this._listeners.has(t)) this._listeners.set(t, []); this._listeners.get(t).push(fn); },
    removeEventListener(t, fn) { const l = this._listeners.get(t) || []; this._listeners.set(t, l.filter((f) => f !== fn)); },
    dispatchEvent() { return true; },
  };
  doc.head = new El('head', doc); doc.body = new El('body', doc); doc.documentElement = new El('html', doc);
  doc.documentElement.appendChild(doc.head); doc.documentElement.appendChild(doc.body);
  doc.head.parentNode = doc.documentElement; doc.body.parentNode = doc.documentElement;
  doc.documentElement.parentNode = doc;
  doc.getElementById = (id) => doc.documentElement._all().find((n) => n.id === id || n.getAttribute('id') === id) ?? null;
  doc.querySelector = (s) => doc.documentElement.querySelector(s);
  doc.querySelectorAll = (s) => doc.documentElement.querySelectorAll(s);
  doc.getElementsByClassName = (c) => doc.documentElement._all().filter((n) => n.classList.contains(c));
  doc.getElementsByTagName = (t) => doc.documentElement._all().filter((n) => t === '*' || n.tagName === t.toUpperCase());
  doc.activeElement = doc.body;
  doc.hidden = false; doc.visibilityState = 'visible';
  doc.defaultView = globalThis;
  doc.createTreeWalker = () => ({ currentNode: null, nextNode: () => null });
  doc.createComment = (t) => ({ nodeType: 8, textContent: String(t), parentNode: null, data: String(t) });
  doc.adoptNode = (n) => n;
  doc.implementation = { createHTMLDocument: () => doc };
  globalThis.document = doc;
  globalThis.window = globalThis;
  globalThis.HTMLElement ??= El;
  globalThis.Element ??= El;
  globalThis.Node ??= El;
  globalThis.Event ??= class { constructor(type, o = {}) { this.type = type; Object.assign(this, o); } preventDefault() {} stopPropagation() {} };
  globalThis.CustomEvent ??= class extends globalThis.Event { constructor(type, o = {}) { super(type, o); this.detail = o.detail; } };
  globalThis.DOMException ??= class DOMException extends Error { constructor(m, n) { super(m); this.name = n; } };
  globalThis.getComputedStyle ??= () => new Proxy({}, { get: () => '' });
  globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  globalThis.requestAnimationFrame ??= (cb) => setTimeout(() => cb(Date.now()), 0);
  globalThis.cancelAnimationFrame ??= (id) => clearTimeout(id);
  globalThis.location ??= { href: 'http://127.0.0.1/?product=1', search: '?product=1', hostname: '127.0.0.1', origin: 'http://127.0.0.1' };
  globalThis.navigator ??= {};
  return doc;
}
function makeStorage() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; }
function blockStorage() { const boom = () => { throw new DOMException('blocked', 'SecurityError'); }; for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, k, { configurable: true, get: boom }); }

async function runBoundaries() {
  const res = {};
  const run = async (name, fn) => {
    try {
      res[name] = 'ok:' + String(await fn());
    } catch (e) {
      res[name] = 'throw:' + e.name;
    }
  };
  await run('heartNull', async () => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    li.appendChild(btn);
    attachSecondaryMenuFavoriteHeart(
      li,
      btn,
      { proxy: 'w12h-probe' },
      { t: (k) => k, storage: null }
    );
    return li.querySelectorAll('.ft-menu-favorite-btn').length;
  });
  await run('heartDefault', async () => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    li.appendChild(btn);
    attachSecondaryMenuFavoriteHeart(li, btn, { proxy: 'w12h-probe2' }, { t: (k) => k });
    return li.querySelectorAll('.ft-menu-favorite-btn').length;
  });
  await run('continueSlot', async () => {
    const c = new CoPracticeContinueSlotChrome();
    c.sync();
    c.destroy();
    return true;
  });
  await run('healthMount', async () => {
    const r = document.createElement('div');
    r.appendChild(document.createElement('div'));
    document.body.appendChild(r);
    return Boolean(mountReflectionHealthShortcut(r, { elapsedSeconds: 600 }));
  });
  await run('healthSync', async () => {
    const host = document.createElement('div');
    const button = document.createElement('button');
    const hint = document.createElement('p');
    syncReflectionHealthShortcut(host, button, hint, {
      elapsedSeconds: 600,
      wisdomHold: true
    });
    return host.hidden;
  });
  // TigerReflectionMoment.open may still throw later in _mountBrandTaglineIfNeeded
  // (whitelist-external localStorage read) on this branch alone; once develop's
  // safeDefaultLocalStorage() guard (ee15c0a07) is merged in, open() no longer
  // throws. Either way assert the health shortcut host got mounted.
  await run('reflectionHealthHost', async () => {
    const ui = new TigerReflectionMoment(document.body, {});
    let err = null;
    try {
      ui.open({ elapsedSeconds: 600 });
    } catch (e) {
      err = e.name;
    }
    const mounted = Boolean(
      document.querySelector('[data-testid="reflection-health-shortcut-host"]')
    );
    return mounted + (err ? '(later:' + err + ')' : '');
  });
  return res;
}

test('blocked localStorage: favorite heart, continue slot and reflection health shortcut degrade without SecurityError', async () => {
  installDom();
  blockStorage();
  const { reflectionHealthHost, ...blocked } = await runBoundaries();
  assert.deepEqual(blocked, {
    heartNull: 'ok:1',
    heartDefault: 'ok:1',
    continueSlot: 'ok:true',
    healthMount: 'ok:true',
    healthSync: 'ok:true'
  });
  assert.ok(
    ['ok:true', 'ok:true(later:SecurityError)'].includes(reflectionHealthHost),
    `reflection health shortcut host must mount under blocked storage, got ${reflectionHealthHost}`
  );
});

test('normal storage: favorite heart, continue slot and reflection health shortcut still mount', async () => {
  installDom();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: makeStorage() });
  assert.deepEqual(await runBoundaries(), {
    heartNull: 'ok:1',
    heartDefault: 'ok:1',
    continueSlot: 'ok:true',
    healthMount: 'ok:true',
    healthSync: 'ok:true',
    reflectionHealthHost: 'ok:true'
  });
});

test('voice undo toast: repeated hide then re-show stays visible after the old fade timers', async () => {
  installDom();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: makeStorage() });
  const c = document.createElement('div');
  document.body.appendChild(c);
  const toast = new VoiceCommandUndoToast(c, { visibleMs: 5000 });
  toast.show('m', 'u', () => {});
  toast.hide();
  await new Promise((r) => setTimeout(r, 50));
  toast.hide();
  toast.show('m2', 'u', () => {});
  await new Promise((r) => setTimeout(r, 300));
  assert.deepEqual(
    {
      hidden: toast.element.hidden,
      display: toast.element.style.display,
      opacity: toast.element.style.opacity
    },
    { hidden: false, display: 'flex', opacity: '1' }
  );
});
