/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Sanctuary / ritual / consent panels edge guard — minimal offline DOM (no jsdom / Chromium).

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
      if (!m[4] && !['path', 'circle', 'rect', 'line', 'br', 'img', 'input'].includes(m[2].toLowerCase())) stack.push(el);
      continue;
    }
    if (m[5] && m[5].trim()) stack[stack.length - 1]._text += m[5].replace(/\s+/g, ' ');
  }
}

export function installSanctuaryDom() {
  function descendants(root, acc = []) {
    for (const c of root.children) { acc.push(c); descendants(c, acc); }
    return acc;
  }
  function camel(k) { return k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase()); }
  function matchSimple(node, sel) {
    sel = sel.trim();
    if (!sel || sel === '*') return true;
    const m = sel.match(/^([a-zA-Z][\w-]*)?(.*)$/);
    if (m[1] && node.tagName !== m[1].toUpperCase()) return false;
    const parts = m[2].match(/\.[\w-]+|#[\w-]+|\[[^\]]+\]/g) || [];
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
      const chain = part.trim().split(/\s+/);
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

  class SanctuaryEventTarget {
    constructor() { this._l = new Map(); }
    addEventListener(type, fn, opts) {
      if (typeof fn !== 'function') return;
      const cap = opts === true || Boolean(opts && opts.capture);
      const k = type + (cap ? ':cap' : '');
      if (!this._l.has(k)) this._l.set(k, new Set());
      this._l.get(k).add(fn);
    }
    removeEventListener(type, fn, opts) {
      const cap = opts === true || Boolean(opts && opts.capture);
      this._l.get(type + (cap ? ':cap' : ''))?.delete(fn);
    }
    listenerCount(type) {
      let n = 0;
      for (const [k, s] of this._l) if (k === type || k === type + ':cap') n += s.size;
      return n;
    }
    _fire(ev, cap) {
      for (const fn of [...(this._l.get(ev.type + (cap ? ':cap' : '')) || [])]) fn.call(this, ev);
    }
  }

  class SanctuaryElement extends SanctuaryEventTarget {
    constructor(tag, doc) {
      super();
      this.tagName = String(tag).toUpperCase();
      this.ownerDocument = doc;
      this.children = [];
      this.parentNode = null;
      this._attrs = {};
      this._text = '';
      this._id = '';
      this.hidden = false;
      this.disabled = false;
      this.checked = false;
      this.value = '';
      this.type = '';
      this.className = '';
      this.offsetWidth = 1;
      const self = this;
      this.dataset = new Proxy({}, {
        set(t, k, v) { t[k] = String(v); self._attrs['data-' + String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())] = String(v); return true; },
        get(t, k) { return t[k]; },
        deleteProperty(t, k) { delete t[k]; delete self._attrs['data-' + String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())]; return true; }
      });
      this.style = {
        setProperty(k, v) { this[k] = String(v); },
        removeProperty(k) { delete this[k]; }
      };
      this.classList = {
        _set() { return new Set(String(self.className || '').split(/\s+/).filter(Boolean)); },
        _write(s) { self.className = [...s].join(' '); },
        add(...xs) { const s = this._set(); xs.forEach((x) => s.add(x)); this._write(s); },
        remove(...xs) { const s = this._set(); xs.forEach((x) => s.delete(x)); this._write(s); },
        contains(x) { return this._set().has(x); },
        toggle(x, on) { const want = on === undefined ? !this.contains(x) : Boolean(on); if (want) this.add(x); else this.remove(x); return want; }
      };
    }
    get id() { return this._id; }
    set id(v) { this._id = String(v); if (v) this._attrs.id = String(v); else delete this._attrs.id; }
    get parentElement() { return this.parentNode; }
    get textContent() {
      if (this.children.length === 0) return this._text;
      return this._text + this.children.map((c) => c.textContent).join('');
    }
    set textContent(v) { this.children.forEach((c) => { c.parentNode = null; }); this.children = []; this._text = v == null ? '' : String(v); }
    set innerHTML(v) { this.children.forEach((c) => { c.parentNode = null; }); this.children = []; this._text = ''; parseHtml(String(v), this); }
    get innerHTML() { return ''; }
    get isConnected() { let c = this; while (c.parentNode) c = c.parentNode; return c === this.ownerDocument; }
    appendChild(n) { detach(n); n.parentNode = this; this.children.push(n); return n; }
    append(...ns) { for (const n of ns) this.appendChild(typeof n === 'string' ? Object.assign(this.ownerDocument.createElement('#text'), { _text: n }) : n); }
    prepend(...ns) { for (const n of ns.reverse()) { detach(n); n.parentNode = this; this.children.unshift(n); } }
    insertBefore(n, ref) {
      detach(n); n.parentNode = this;
      const i = this.children.indexOf(ref);
      if (i < 0) this.children.push(n); else this.children.splice(i, 0, n);
      return n;
    }
    replaceChildren(...ns) { this.children.forEach((c) => { c.parentNode = null; }); this.children = []; this._text = ''; this.append(...ns); }
    remove() { detach(this); }
    contains(n) { let c = n; while (c) { if (c === this) return true; c = c.parentNode; } return false; }
    setAttribute(k, v) {
      this._attrs[k] = String(v);
      if (k === 'id') this.id = String(v);
      if (k === 'class') this.className = String(v);
      if (k.startsWith('data-')) this.dataset[camel(k)] = String(v);
    }
    getAttribute(k) {
      if (k === 'id') return this._id || null;
      return Object.hasOwn(this._attrs, k) ? this._attrs[k] : null;
    }
    removeAttribute(k) { delete this._attrs[k]; if (k === 'id') this._id = ''; if (k.startsWith('data-')) delete this.dataset[camel(k)]; }
    hasAttribute(k) { return this.getAttribute(k) != null; }
    focus() { this.ownerDocument.activeElement = this; }
    blur() {}
    getBoundingClientRect() { return this._rect || { top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 }; }
    scrollIntoView() { this.scrolled = (this.scrolled || 0) + 1; }
    matches(sel) { return String(sel).split(',').some((s) => matchSimple(this, s)); }
    closest(sel) { let c = this; while (c && c.tagName) { if (c.matches(sel)) return c; c = c.parentNode; } return null; }
    querySelector(sel) { return queryAll(this, sel)[0] ?? null; }
    querySelectorAll(sel) { return queryAll(this, sel); }
    dispatchEvent(ev) {
      try { ev.target ??= this; } catch {}
      ev.preventDefault ??= function () { this.defaultPrevented = true; };
      ev.stopPropagation ??= function () { this.propagationStopped = true; };
      const path = [];
      for (let c = this; c; c = c.parentNode) path.push(c);
      const doc = this.ownerDocument;
      if (doc && !path.includes(doc)) path.push(doc);
      for (let i = path.length - 1; i >= 0; i--) { path[i]._fire(ev, true); if (ev._stopped) return false; }
      for (const n of path) { n._fire(ev, false); if (ev._stopped) break; }
      return !ev.defaultPrevented;
    }
    click() {
      if (this.disabled) return;
      if (this.tagName === 'INPUT' && (this.type === 'checkbox')) {
        this.checked = !this.checked;
        this.dispatchEvent({ type: 'change' });
      }
      this.dispatchEvent({ type: 'click' });
    }
  }

  class SanctuaryDocument extends SanctuaryEventTarget {
    dispatchEvent(ev) { this._fire(ev, true); this._fire(ev, false); return true; }
    constructor() {
      super();
      this.head = new SanctuaryElement('head', this);
      this.body = new SanctuaryElement('body', this);
      this.documentElement = new SanctuaryElement('html', this);
      this.documentElement.append(this.head, this.body);
      this.head.parentNode = this.documentElement;
      this.body.parentNode = this.documentElement;
      this.documentElement.parentNode = this;
      this.activeElement = null;
      this.visibilityState = 'visible';
    }
    get parentNode() { return null; }
    createElement(tag) { return new SanctuaryElement(tag, this); }
    createElementNS(_ns, tag) { return new SanctuaryElement(tag, this); }
    createTextNode(t) { const e = new SanctuaryElement('#text', this); e._text = String(t); return e; }
    getElementById(id) { return this.documentElement.querySelector('#' + id); }
    querySelector(sel) { return this.documentElement.querySelector(sel); }
    querySelectorAll(sel) { return this.documentElement.querySelectorAll(sel); }
  }

  const doc = new SanctuaryDocument();
  class SanctuaryWindow extends SanctuaryEventTarget {}
  const win = new SanctuaryWindow();
  win.innerWidth = 1440;
  win.innerHeight = 900;
  win.document = doc;
  win.setTimeout = (...a) => globalThis.setTimeout(...a);
  win.clearTimeout = (...a) => globalThis.clearTimeout(...a);
  win.setInterval = (...a) => globalThis.setInterval(...a);
  win.clearInterval = (...a) => globalThis.clearInterval(...a);
  win.requestAnimationFrame = (fn) => { fn(); return 1; };
  win.getComputedStyle = (el) => ({ display: el?._display || 'flex', visibility: 'visible', getPropertyValue: () => '' });

  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(String(k)) ? store.get(String(k)) : null),
    setItem: (k, v) => { store.set(String(k), String(v)); },
    removeItem: (k) => { store.delete(String(k)); },
    clear: () => store.clear(),
    key: (i) => [...store.keys()][i] ?? null,
    get length() { return store.size; }
  };

  globalThis.Element = SanctuaryElement;
  globalThis.HTMLElement = SanctuaryElement;
  globalThis.Node = SanctuaryElement;
  globalThis.EventTarget = SanctuaryEventTarget;
  globalThis.document = doc;
  globalThis.window = win;
  globalThis.localStorage = storage;
  if (typeof globalThis.dispatchEvent !== 'function') globalThis.dispatchEvent = () => true;
  globalThis.requestAnimationFrame = win.requestAnimationFrame;
  globalThis.getComputedStyle = win.getComputedStyle;
  if (typeof globalThis.MutationObserver !== 'function') {
    globalThis.MutationObserver = class { observe() {} disconnect() {} };
  }
  return { doc, win, storage };
}
