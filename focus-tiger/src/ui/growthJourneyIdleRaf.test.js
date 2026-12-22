/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * P2 idle rAF: the Home v2 Where card scroll pin must still correct a layout
 * snap-back, but must not keep a 60fps requestAnimationFrame loop alive while
 * idle, hidden or detached, and must leave no rAF / listener behind on unmount.
 */

import assert from 'node:assert/strict';
import { before, beforeEach, describe, it } from 'node:test';

function installDom({ width = 1280 } = {}) {
  class Ev {
    constructor(type, init = {}) {
      this.type = type;
      Object.assign(this, init);
      this.defaultPrevented = false;
      this.target = null;
    }
    preventDefault() {
      this.defaultPrevented = true;
    }
    stopPropagation() {}
  }
  class El {
    constructor(tag, doc) {
      this.tagName = String(tag).toUpperCase();
      this.ownerDocument = doc;
      this.childNodes = [];
      this.parentElement = null;
      this.attributes = new Map();
      this.dataset = {};
      this.style = new Proxy(
        {},
        {
          set(t, k, v) {
            t[k] = v;
            return true;
          },
          get(t, k) {
            if (k === 'setProperty') return (a, b) => {
              t[a] = b;
            };
            if (k === 'removeProperty') return (a) => {
              delete t[a];
            };
            return t[k] ?? '';
          }
        }
      );
      this._cls = new Set();
      this._listeners = new Map();
      this.hidden = false;
      this._text = '';
      this.value = '';
      this.type = '';
      this.checked = false;
      this.disabled = false;
      this.id = '';
      const self = this;
      this.classList = {
        add(...c) {
          c.forEach((x) => self._cls.add(x));
        },
        remove(...c) {
          c.forEach((x) => self._cls.delete(x));
        },
        toggle(c, on) {
          const v = on === undefined ? !self._cls.has(c) : on;
          if (v) self._cls.add(c);
          else self._cls.delete(c);
          return v;
        },
        contains(c) {
          return self._cls.has(c);
        }
      };
    }
    get className() {
      return [...this._cls].join(' ');
    }
    set className(v) {
      this._cls = new Set(String(v).split(/\s+/).filter(Boolean));
    }
    get children() {
      return this.childNodes.filter((c) => c instanceof El);
    }
    get firstChild() {
      return this.childNodes[0] || null;
    }
    get textContent() {
      return this._text + this.childNodes.map((c) => c.textContent ?? '').join('');
    }
    set textContent(v) {
      this.childNodes.forEach((c) => {
        c.parentElement = null;
      });
      this.childNodes = [];
      this._text = v == null ? '' : String(v);
    }
    get innerHTML() {
      return this.textContent;
    }
    set innerHTML(_v) {
      this.textContent = '';
    }
    _detach(n) {
      if (n.parentElement) {
        const i = n.parentElement.childNodes.indexOf(n);
        if (i >= 0) n.parentElement.childNodes.splice(i, 1);
      }
    }
    appendChild(n) {
      if (n.isFragment) {
        [...n.childNodes].forEach((c) => this.appendChild(c));
        return n;
      }
      this._detach(n);
      this.childNodes.push(n);
      n.parentElement = this;
      return n;
    }
    append(...ns) {
      ns.forEach((n) =>
        this.appendChild(typeof n === 'string' ? this.ownerDocument.createTextNode(n) : n)
      );
    }
    prepend(...ns) {
      const ref = this.firstChild;
      ns.forEach((n) =>
        this.insertBefore(typeof n === 'string' ? this.ownerDocument.createTextNode(n) : n, ref)
      );
    }
    insertBefore(n, ref) {
      if (!ref) return this.appendChild(n);
      if (n.isFragment) {
        [...n.childNodes].forEach((c) => this.insertBefore(c, ref));
        return n;
      }
      this._detach(n);
      const i = this.childNodes.indexOf(ref);
      this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, n);
      n.parentElement = this;
      return n;
    }
    removeChild(n) {
      this._detach(n);
      n.parentElement = null;
      return n;
    }
    remove() {
      this._detach(this);
      this.parentElement = null;
    }
    replaceChildren(...ns) {
      this.childNodes.forEach((c) => {
        c.parentElement = null;
      });
      this.childNodes = [];
      this._text = '';
      this.append(...ns);
    }
    contains(n) {
      let c = n;
      while (c) {
        if (c === this) return true;
        c = c.parentElement;
      }
      return false;
    }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
      if (k === 'id') this.id = String(v);
      if (k.startsWith('data-')) {
        this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(v);
      }
      if (k === 'hidden') this.hidden = true;
    }
    getAttribute(k) {
      if (k.startsWith('data-')) {
        return this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] ?? null;
      }
      return this.attributes.has(k) ? this.attributes.get(k) : null;
    }
    hasAttribute(k) {
      return this.getAttribute(k) != null;
    }
    removeAttribute(k) {
      this.attributes.delete(k);
      if (k === 'hidden') this.hidden = false;
    }
    toggleAttribute(k, on) {
      const v = on === undefined ? !this.hasAttribute(k) : on;
      if (v) this.setAttribute(k, '');
      else this.removeAttribute(k);
      return v;
    }
    addEventListener(t, fn) {
      if (!this._listeners.has(t)) this._listeners.set(t, new Set());
      this._listeners.get(t).add(fn);
    }
    removeEventListener(t, fn) {
      this._listeners.get(t)?.delete(fn);
    }
    dispatchEvent(e) {
      e.target = e.target || this;
      for (const fn of [...(this._listeners.get(e.type) || [])]) fn.call(this, e);
      let p = this.parentElement;
      if (e.bubbles) {
        while (p) {
          for (const fn of [...(p._listeners.get(e.type) || [])]) fn.call(p, e);
          p = p.parentElement;
        }
      }
      return !e.defaultPrevented;
    }
    click() {
      this.dispatchEvent(new Ev('click', { bubbles: true }));
    }
    focus() {}
    blur() {}
    getBoundingClientRect() {
      return { top: 0, left: 0, right: 0, bottom: 0, width: 100, height: 20 };
    }
    get offsetWidth() {
      return 100;
    }
    get offsetHeight() {
      return 20;
    }
    get scrollTop() {
      return this._st || 0;
    }
    set scrollTop(v) {
      this._st = v;
    }
    scrollIntoView() {}
    scrollTo() {}
    _all() {
      const out = [];
      const walk = (n) => {
        for (const c of n.childNodes) {
          if (c instanceof El) {
            out.push(c);
            walk(c);
          }
        }
      };
      walk(this);
      return out;
    }
    matches(sel) {
      return sel
        .split(',')
        .map((s) => s.trim())
        .some((s) => matchOne(this, s));
    }
    querySelectorAll(sel) {
      return this._all().filter((e) => e.matches(sel));
    }
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }
    closest(sel) {
      let c = this;
      while (c) {
        if (c instanceof El && c.matches(sel)) return c;
        c = c.parentElement;
      }
      return null;
    }
    get isConnected() {
      return true;
    }
  }
  function matchOne(el, sel) {
    const parts = sel.split(/\s+|>/).filter(Boolean);
    const last = parts[parts.length - 1];
    const re =
      /(^[a-zA-Z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:="?([^"]*)"?)?\]|:not\(([^)]*)\)/g;
    let m;
    let any = false;
    while ((m = re.exec(last))) {
      any = true;
      if (m[1] && el.tagName !== m[1].toUpperCase()) return false;
      if (m[2] && el.id !== m[2]) return false;
      if (m[3] && !el._cls.has(m[3])) return false;
      if (m[4]) {
        const v = el.getAttribute(m[4]);
        if (v == null) return false;
        if (m[5] !== undefined && v !== m[5]) return false;
      }
      if (m[6] && matchOne(el, m[6])) return false;
    }
    return any;
  }
  class TextNode {
    constructor(t, doc) {
      this.nodeType = 3;
      this._t = String(t);
      this.ownerDocument = doc;
      this.parentElement = null;
    }
    get textContent() {
      return this._t;
    }
    set textContent(v) {
      this._t = String(v);
    }
    remove() {
      if (this.parentElement) this.parentElement.removeChild(this);
    }
  }
  const doc = {
    createElement: (t) => new El(t, doc),
    createElementNS: (_ns, t) => new El(t, doc),
    createTextNode: (t) => new TextNode(t, doc),
    createDocumentFragment: () => {
      const f = new El('#fragment', doc);
      f.isFragment = true;
      return f;
    },
    _l: new Map(),
    addEventListener(t, fn) {
      if (!this._l.has(t)) this._l.set(t, new Set());
      this._l.get(t).add(fn);
    },
    removeEventListener(t, fn) {
      this._l.get(t)?.delete(fn);
    },
    dispatchEvent(e) {
      for (const fn of [...(this._l.get(e.type) || [])]) fn(e);
      return true;
    },
    getElementById(id) {
      return [doc.head, doc.body]
        .flatMap((r) => [r, ...r._all()])
        .find((e) => e.id === id) || null;
    },
    querySelector(sel) {
      return doc.querySelectorAll(sel)[0] || null;
    },
    querySelectorAll(sel) {
      return [doc.head, doc.body].flatMap((r) => [r, ...r._all()]).filter((e) => e.matches(sel));
    },
    visibilityState: 'visible',
    readyState: 'complete',
    cookie: ''
  };
  doc.documentElement = new El('html', doc);
  doc.head = new El('head', doc);
  doc.body = new El('body', doc);
  doc.documentElement.append(doc.head, doc.body);
  doc.activeElement = doc.body;
  const store = () => {
    const m = new Map();
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => {
        m.set(k, String(v));
      },
      removeItem: (k) => {
        m.delete(k);
      },
      clear: () => m.clear(),
      key: (i) => [...m.keys()][i] ?? null,
      get length() {
        return m.size;
      }
    };
  };
  globalThis.Event = Ev;
  globalThis.CustomEvent = class extends Ev {
    constructor(t, i = {}) {
      super(t, i);
      this.detail = i.detail;
    }
  };
  globalThis.HTMLElement = El;
  globalThis.Element = El;
  globalThis.Node = El;
  globalThis.document = doc;
  globalThis.window = globalThis;
  globalThis.innerWidth = width;
  globalThis.innerHeight = 800;
  globalThis.localStorage = store();
  globalThis.sessionStorage = store();
  if (!globalThis.location || globalThis.location.search === undefined) {
    globalThis.location = { search: '', href: 'http://127.0.0.1/', hash: '', pathname: '/' };
  }
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
  globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  globalThis.matchMedia = (q) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {}
  });
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  globalThis.MutationObserver = class {
    observe() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  };
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  return doc;
}


// ---- manual rAF scheduler -------------------------------------------------
let rafQueue = new Map();
let rafSeq = 0;
let rafScheduledTotal = 0;
function installRaf() {
  rafQueue = new Map();
  rafScheduledTotal = 0;
  globalThis.requestAnimationFrame = (cb) => {
    const id = ++rafSeq;
    rafScheduledTotal += 1;
    rafQueue.set(id, cb);
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => {
    rafQueue.delete(id);
  };
}
/** Run every currently queued frame once (callbacks may queue the next frame). */
function stepFrames(n = 1) {
  for (let i = 0; i < n; i++) {
    const batch = [...rafQueue.entries()];
    for (const [id] of batch) rafQueue.delete(id);
    for (const [, cb] of batch) cb(Date.now());
  }
}
const pendingFrames = () => rafQueue.size;

let doc;
let GrowthJourneyDetailUI;
let resetWhereCardScrollHoldForTests;

before(async () => {
  doc = installDom();
  window.addEventListener = () => {};
  window.removeEventListener = () => {};
  ({ GrowthJourneyDetailUI } = await import('./GrowthJourneyDetailUI.js'));
  ({ resetWhereCardScrollHoldForTests } = await import('./homeV2WhereScrollHold.js'));
});

function docListenerCount(type) {
  return doc._l.get(type)?.size ?? 0;
}

function mountWhere() {
  const card = doc.createElement('div');
  card.className = 'ft-home-v2-design-card';
  const body = doc.createElement('div');
  body.className = 'ft-home-v2-design-card__body';
  card.appendChild(body);
  doc.body.appendChild(card);
  const ui = new GrowthJourneyDetailUI(doc.body, {});
  ui.mountIntoHomeV2Where(body);
  const host = ui._v2WhereScrollHost;
  assert.ok(host, 'Where scroll host mounted');
  return { ui, card, body, host };
}

function userScroll(host, top) {
  host.scrollTop = top;
  host.dispatchEvent(new Event('scroll'));
}

beforeEach(() => {
  installRaf();
  resetWhereCardScrollHoldForTests();
  doc.hidden = false;
  doc.body.replaceChildren();
});

describe('GrowthJourneyDetailUI · v2 Where scroll pin idle rAF (P2)', () => {
  it('pins against a layout snap-back, then stops scheduling frames while idle',
    () => {
      const { ui, host } = mountWhere();
      userScroll(host, 320);
      assert.ok(ui._v2WhereScrollPinRaf, 'user scroll > 2 arms the pin burst');

      // Layout / DOM refresh burst snaps the card back to the top.
      host.scrollTop = 0;
      stepFrames(1);
      assert.equal(host.scrollTop, 320, 'snap-back corrected by the pin');

      host.scrollTop = 0;
      stepFrames(2);
      assert.equal(host.scrollTop, 320, 'second snap-back corrected too');

      // Idle: the burst must terminate instead of spinning at 60fps forever.
      stepFrames(40);
      assert.equal(pendingFrames(), 0, 'no pending rAF while idle');
      assert.equal(ui._v2WhereScrollPinRaf, 0);
      assert.equal(host.scrollTop, 320);
      const scheduled = rafScheduledTotal;
      stepFrames(40);
      assert.equal(rafScheduledTotal, scheduled, 'idle stays idle');
      ui._unmountHomeV2Where();
    });

  it('re-arms after idle on _restoreV2WhereScroll and on a new user scroll, without stacking handles',
    () => {
      const { ui, host } = mountWhere();
      userScroll(host, 200);
      stepFrames(40);
      assert.equal(pendingFrames(), 0);

      // Refresh-driven restore re-arms the pin and still fixes a snap-back.
      ui._restoreV2WhereScroll(host);
      assert.ok(ui._v2WhereScrollPinRaf, 'restore re-arms after idle');
      const handle = ui._v2WhereScrollPinRaf;
      ui._restoreV2WhereScroll(host);
      ui._startV2WhereScrollPinLoop();
      assert.equal(ui._v2WhereScrollPinRaf, handle, 'repeated triggers do not stack pin handles');
      stepFrames(1); // restore's own double-rAF applies
      host.scrollTop = 0;
      stepFrames(1);
      assert.equal(host.scrollTop, 200);
      stepFrames(40);
      assert.equal(pendingFrames(), 0, 'burst ends again');

      // New user scroll re-arms with a fresh pin.
      userScroll(host, 140);
      assert.ok(ui._v2WhereScrollPinRaf, 'scroll re-arms after idle');
      host.scrollTop = 0;
      stepFrames(1);
      assert.equal(host.scrollTop, 140);
      stepFrames(40);
      assert.equal(pendingFrames(), 0);
      assert.equal(ui._v2WhereScrollPinRaf, 0);
      ui._unmountHomeV2Where();
    });

  it('does not start, and stops, when the host is detached or hidden',
    () => {
      const { ui, card, host } = mountWhere();

      // Detached host: an armed burst stops on its next frame.
      userScroll(host, 260);
      assert.ok(ui._v2WhereScrollPinRaf);
      Object.defineProperty(host, 'isConnected', { value: false, configurable: true });
      stepFrames(1);
      assert.equal(ui._v2WhereScrollPinRaf, 0, 'detached host stops the pin');
      stepFrames(3); // drain restore's bounded one-shot frames
      assert.equal(pendingFrames(), 0, 'detached host leaves no pending frame');
      assert.equal(ui._v2WhereScrollPinRaf, 0);
      ui._startV2WhereScrollPinLoop();
      assert.equal(ui._v2WhereScrollPinRaf, 0, 'detached host never re-arms');
      Object.defineProperty(host, 'isConnected', { value: true, configurable: true });

      // Ancestor collapsed (Where card hidden): burst stops.
      userScroll(host, 260);
      assert.ok(ui._v2WhereScrollPinRaf);
      card.hidden = true;
      stepFrames(1);
      assert.equal(pendingFrames(), 0, 'hidden ancestor stops the pin');
      ui._restoreV2WhereScroll(host);
      stepFrames(3);
      assert.equal(ui._v2WhereScrollPinRaf, 0, 'hidden ancestor never re-arms');
      card.hidden = false;

      // document.hidden: burst stops.
      userScroll(host, 260);
      assert.ok(ui._v2WhereScrollPinRaf);
      doc.hidden = true;
      stepFrames(1);
      assert.equal(pendingFrames(), 0, 'document.hidden stops the pin');
      assert.equal(ui._v2WhereScrollPinRaf, 0);
      doc.hidden = false;
      ui._unmountHomeV2Where();
    });

  it('visibilitychange cancels the pending frame immediately and re-arms on return',
    () => {
      const base = docListenerCount('visibilitychange');
      const { ui, host } = mountWhere();
      assert.equal(docListenerCount('visibilitychange'), base + 1, 'one visibility listener while mounted');
      ui.mountIntoHomeV2Where(ui._v2WhereScrollHost.parentElement);
      assert.equal(docListenerCount('visibilitychange'), base + 1, 're-mount does not stack listeners');

      userScroll(host, 180);
      stepFrames(40);
      userScroll(host, 180);
      const pendingBefore = pendingFrames();
      assert.ok(pendingBefore >= 1);

      doc.hidden = true;
      doc.dispatchEvent(new Event('visibilitychange'));
      assert.equal(ui._v2WhereScrollPinRaf, 0, 'hidden cancels the pin frame');
      assert.equal(pendingFrames(), pendingBefore - 1, 'pin frame removed from the queue');
      stepFrames(5);
      assert.equal(ui._v2WhereScrollPinRaf, 0);

      doc.hidden = false;
      host.scrollTop = 0;
      doc.dispatchEvent(new Event('visibilitychange'));
      assert.equal(host.scrollTop, 180, 'returning visible restores the pinned offset');
      assert.ok(ui._v2WhereScrollPinRaf, 'returning visible re-arms the burst');
      stepFrames(40);
      assert.equal(pendingFrames(), 0, 're-armed burst also ends');

      ui._unmountHomeV2Where();
      assert.equal(docListenerCount('visibilitychange'), base, 'visibility listener removed on unmount');
    });

  it('unmount cancels the pin rAF and removes the scroll listener',
    () => {
      const base = docListenerCount('visibilitychange');
      const { ui, host } = mountWhere();
      userScroll(host, 300);
      assert.ok(ui._v2WhereScrollPinRaf);
      const listener = ui._v2WhereScrollListener;
      assert.ok(host._listeners.get('scroll')?.has(listener));

      ui._unmountHomeV2Where();
      assert.equal(ui._v2WhereScrollPinRaf, 0);
      stepFrames(3); // drain restore's bounded one-shot frames
      assert.equal(pendingFrames(), 0, 'no pending frames after unmount');
      assert.equal(ui._v2WhereScrollListener, null);
      assert.equal(host._listeners.get('scroll')?.has(listener) ?? false, false);
      assert.equal(docListenerCount('visibilitychange'), base);

      // Scrolling the old host afterwards must not resurrect the loop.
      userScroll(host, 300);
      stepFrames(5);
      assert.equal(pendingFrames(), 0);
    });

  it('scrolling back to the intro (<= 2) leaves no pin loop running',
    () => {
      const { ui, host } = mountWhere();
      userScroll(host, 300);
      stepFrames(2);
      userScroll(host, 0);
      stepFrames(40);
      assert.equal(host.scrollTop, 0, 'intro stays reachable');
      assert.equal(pendingFrames(), 0);
      assert.equal(ui._v2WhereScrollPinRaf, 0);
      ui._unmountHomeV2Where();
    });
});
