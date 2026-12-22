/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */


// Minimal offline DOM for edge-guard tests (no jsdom / Chromium).
export function installDom() {
  class FakeEventTarget {
    constructor() { this._l = new Map(); }
    addEventListener(type, fn, opts) {
      if (typeof fn !== 'function') return;
      const cap = opts === true || (opts && opts.capture);
      const k = type + (cap ? ':cap' : '');
      if (!this._l.has(k)) this._l.set(k, new Set());
      this._l.get(k).add(fn);
    }
    removeEventListener(type, fn, opts) {
      const cap = opts === true || (opts && opts.capture);
      this._l.get(type + (cap ? ':cap' : ''))?.delete(fn);
    }
    listenerCount(type) {
      let n = 0;
      for (const [k, s] of this._l) if (k === type || k === type + ':cap') n += s.size;
      return n;
    }
    dispatchEvent(ev) {
      try { ev.target ??= this; } catch {}
      for (const k of [ev.type + ':cap', ev.type]) {
        for (const fn of [...(this._l.get(k) || [])]) fn.call(this, ev);
      }
      return true;
    }
  }

  class FakeElement extends FakeEventTarget {
    constructor(tag, doc) {
      super();
      this.tagName = String(tag).toUpperCase();
      this.ownerDocument = doc;
      this.children = [];
      this.parentElement = null;
      this.parentNode = null;
      this._attrs = new Map();
      this._text = '';
      this.dataset = {};
      this.style = {
        setProperty(a, b) { this[a] = b; },
        removeProperty(a) { delete this[a]; }
      };
      this.hidden = false;
      this.disabled = false;
      this.value = '';
      this.id = '';
      this.className = '';
      const self = this;
      this.classList = {
        _set() { return new Set(String(self.className || '').split(/\s+/).filter(Boolean)); },
        _write(s) { self.className = [...s].join(' '); },
        add(...xs) { const s = this._set(); xs.forEach((x) => s.add(x)); this._write(s); },
        remove(...xs) { const s = this._set(); xs.forEach((x) => s.delete(x)); this._write(s); },
        contains(x) { return this._set().has(x); },
        toggle(x, on) {
          const has = this.contains(x);
          const want = on === undefined ? !has : Boolean(on);
          if (want) this.add(x); else this.remove(x);
          return want;
        }
      };
    }
    get textContent() {
      if (this.children.length === 0) return this._text;
      return this.children.map((c) => c.textContent).join('');
    }
    set textContent(v) { this.children = []; this._text = v == null ? '' : String(v); }
    get innerHTML() { return this._html ?? ''; }
    set innerHTML(v) { this._html = String(v); if (v === '') this.children = []; }
    _adopt(n) { if (n && typeof n === 'object') { n.parentElement = this; n.parentNode = this; } return n; }
    append(...nodes) { for (const n of nodes) this.children.push(this._adopt(n)); }
    appendChild(n) { this.children.push(this._adopt(n)); return n; }
    prepend(...nodes) { for (const n of nodes.reverse()) this.children.unshift(this._adopt(n)); }
    insertBefore(n, ref) {
      const i = this.children.indexOf(ref);
      if (i < 0) this.children.push(this._adopt(n)); else this.children.splice(i, 0, this._adopt(n));
      return n;
    }
    replaceChildren(...nodes) { this.children = []; this._text = ''; this.append(...nodes); }
    remove() {
      const p = this.parentElement;
      if (!p) return;
      const i = p.children.indexOf(this);
      if (i >= 0) p.children.splice(i, 1);
      this.parentElement = null; this.parentNode = null;
    }
    contains(n) {
      if (n === this) return true;
      return this.children.some((c) => c && typeof c.contains === 'function' && c.contains(n));
    }
    setAttribute(k, v) {
      this._attrs.set(k, String(v));
      if (k === 'id') this.id = String(v);
      if (k === 'class') this.className = String(v);
      if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(v);
    }
    getAttribute(k) {
      if (k === 'id') return this.id || null;
      if (k === 'src' && this.src !== undefined) return this.src;
      return this._attrs.has(k) ? this._attrs.get(k) : null;
    }
    removeAttribute(k) { this._attrs.delete(k); }
    hasAttribute(k) { return this._attrs.has(k); }
    toggleAttribute(k, on) { if (on === false) this._attrs.delete(k); else this._attrs.set(k, ''); }
    focus() { this.ownerDocument.activeElement = this; }
    blur() {}
    click() { this.dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} }); }
    getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 }; }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    querySelectorAll(sel) {
      const out = [];
      const walk = (el) => {
        for (const c of el.children) {
          if (c && typeof c.matches === 'function' && c.matches(sel)) out.push(c);
          if (c && c.children) walk(c);
        }
      };
      walk(this);
      return out;
    }
    matches(sel) {
      return String(sel).split(',').map((s) => s.trim()).some((s) => {
        if (s.startsWith('#')) return this.id === s.slice(1);
        if (s.startsWith('.')) return this.classList.contains(s.slice(1));
        const d = s.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
        if (d) {
          const v = this.getAttribute(d[1]);
          return v !== null && (d[2] === undefined || v === d[2]);
        }
        return this.tagName === s.toUpperCase();
      });
    }
    closest(sel) {
      let n = this;
      while (n) { if (typeof n.matches === 'function' && n.matches(sel)) return n; n = n.parentElement; }
      return null;
    }
    get isConnected() { return true; }
  }

  class FakeDocument extends FakeEventTarget {
    constructor() {
      super();
      this.documentElement = new FakeElement('html', this);
      this.head = new FakeElement('head', this);
      this.body = new FakeElement('body', this);
      this.documentElement.append(this.head, this.body);
      this.activeElement = null;
      this.fullscreenElement = null;
    }
    createElement(tag) { return new FakeElement(tag, this); }
    createElementNS(_ns, tag) { return new FakeElement(tag, this); }
    createTextNode(t) { const e = new FakeElement('#text', this); e.textContent = t; return e; }
    getElementById(id) { return this.documentElement.querySelector('#' + id); }
    querySelector(sel) { return this.documentElement.querySelector(sel); }
    querySelectorAll(sel) { return this.documentElement.querySelectorAll(sel); }
  }

  const doc = new FakeDocument();
  const win = new FakeEventTarget();
  win.innerWidth = 1440;
  win.innerHeight = 900;
  win.document = doc;
  win.setTimeout = (...a) => globalThis.setTimeout(...a);
  win.clearTimeout = (...a) => globalThis.clearTimeout(...a);
  win.setInterval = (...a) => globalThis.setInterval(...a);
  win.clearInterval = (...a) => globalThis.clearInterval(...a);
  win.requestAnimationFrame = (fn) => { fn(); return 1; };
  win.getComputedStyle = () => ({ getPropertyValue: () => '' });
  win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });

  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(String(k)) ? store.get(String(k)) : null),
    setItem: (k, v) => { store.set(String(k), String(v)); },
    removeItem: (k) => { store.delete(String(k)); },
    clear: () => store.clear(),
    key: (i) => [...store.keys()][i] ?? null,
    get length() { return store.size; }
  };

  globalThis.Element = FakeElement;
  globalThis.HTMLElement = FakeElement;
  globalThis.Node = FakeElement;
  globalThis.document = doc;
  globalThis.window = win;
  globalThis.localStorage = storage;
  if (typeof globalThis.Event !== 'function') {
    globalThis.Event = class { constructor(type, init = {}) { this.type = type; Object.assign(this, init); } };
  }
  if (typeof globalThis.CustomEvent !== 'function') {
    globalThis.CustomEvent = class extends globalThis.Event { constructor(type, init = {}) { super(type, init); this.detail = init.detail; } };
  }
  return { doc, win, storage };
}

export function makeDesktopShell(overrides = {}) {
  const shell = {
    isDesktop: true,
    opened: [],
    posts: [],
    async openExternal(url) { shell.opened.push(url); },
    async cloudPostJson(path, body) {
      shell.posts.push({ path, body });
      return { ok: true, body: { url: 'https://checkout.example/session' } };
    },
    ...overrides
  };
  globalThis.desktopShell = shell;
  return shell;
}

export function flush(ms = 0) {
  return new Promise((r) => setTimeout(r, ms));
}

export function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
