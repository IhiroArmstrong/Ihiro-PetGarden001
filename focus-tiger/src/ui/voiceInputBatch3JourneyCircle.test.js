/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Voice input Batch 3 (B5 growth goal input, B6 Focus Circle nickname):
 * VoiceInputChrome mounts beside each field, follows the Electron macOS wide
 * gate, fills the field (capped at maxLength), and is destroyed on refresh /
 * close / destroy so listeners do not pile up.
 */

import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';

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

const resizeListeners = new Set();
const tick = () => new Promise((r) => setTimeout(r, 5));

function setDesktopBridge(on) {
  if (!on) {
    globalThis.desktopShell = undefined;
    return;
  }
  globalThis.desktopShell = {
    isDesktop: true,
    voiceInput: {
      getGate: async () => ({ ok: true }),
      start: async () => ({ ok: true }),
      stop: async () => ({ ok: true, transcript: globalThis.__voiceTranscript || '' }),
      snapshot: async () => ({ status: 'idle' }),
      onStatus: () => () => {},
      onLevel: () => () => {}
    }
  };
}

async function dictate(chrome, transcript) {
  globalThis.__voiceTranscript = transcript;
  chrome.speakBtn.click();
  await tick();
  chrome.stopBtn.click();
  await tick();
  await tick();
}

let doc;
let GrowthJourneyDetailUI;
let FocusCirclePanelUI;

before(async () => {
  doc = installDom();
  window.addEventListener = (t, fn) => {
    if (t === 'resize') resizeListeners.add(fn);
  };
  window.removeEventListener = (t, fn) => {
    if (t === 'resize') resizeListeners.delete(fn);
  };
  ({ GrowthJourneyDetailUI } = await import('./GrowthJourneyDetailUI.js'));
  ({ FocusCirclePanelUI } = await import('./FocusCirclePanelUI.js'));
});

const inUi = (ui, id) => ui.root.querySelectorAll(`[data-testid="${id}"]`);

describe('Voice input Batch 3 · growth goal input (B5)', () => {
  it('mounts the mic under the goal input and shows it on Electron macOS wide', () => {
    setDesktopBridge(true);
    globalThis.innerWidth = 1280;
    const ui = new GrowthJourneyDetailUI(doc.body, {});
    ui.open();
    const form = ui.root.querySelector('[data-testid="growth-state-goals-form"]');
    const ids = form.children.map((c) => c.dataset.testid);
    const inputIdx = ids.indexOf('growth-state-goals-input');
    assert.equal(ids[inputIdx + 1], 'growth-state-goals-voice-input');
    assert.equal(ui._goalsVoiceInputChrome.root.hidden, false);
    ui.close();
  });

  it('keeps the mic hidden when the desktop gate is off (web / no bridge)', () => {
    setDesktopBridge(false);
    const ui = new GrowthJourneyDetailUI(doc.body, {});
    ui.open();
    assert.equal(inUi(ui, 'growth-state-goals-voice-input').length, 1);
    assert.equal(ui._goalsVoiceInputChrome.root.hidden, true);
    ui.close();
  });

  it('dictation fills the goal input and caps it at maxLength 120 with a truncation notice', async () => {
    setDesktopBridge(true);
    const ui = new GrowthJourneyDetailUI(doc.body, {});
    ui.open();
    const chrome = ui._goalsVoiceInputChrome;
    await dictate(chrome, 'Read ten pages');
    const input = ui.root.querySelector('[data-testid="growth-state-goals-input"]');
    assert.equal(input.value, 'Read ten pages');
    await dictate(ui._goalsVoiceInputChrome, 'g'.repeat(150));
    const input2 = ui.root.querySelector('[data-testid="growth-state-goals-input"]');
    assert.equal(input2.value.length, 120);
    assert.equal(ui._goalsVoiceInputChrome.truncationEl.hidden, false);
    ui.close();
  });

  it('destroys the old mic on refresh and on close, without leaking listeners', () => {
    setDesktopBridge(true);
    const ui = new GrowthJourneyDetailUI(doc.body, {});
    ui.open();
    const base = resizeListeners.size;
    const first = ui._goalsVoiceInputChrome;
    for (let i = 0; i < 4; i++) ui.refreshIfOpen();
    assert.equal(first.root.parentElement, null, 'old mic root removed on refresh');
    assert.notEqual(ui._goalsVoiceInputChrome, first);
    assert.equal(inUi(ui, 'growth-state-goals-voice-input').length, 1);
    assert.equal(resizeListeners.size, base);
    for (let i = 0; i < 3; i++) {
      ui.close();
      assert.equal(ui._goalsVoiceInputChrome, null);
      assert.equal(inUi(ui, 'growth-state-goals-voice-input').length, 0);
      ui.open();
      assert.equal(inUi(ui, 'growth-state-goals-voice-input').length, 1);
    }
    assert.equal(resizeListeners.size, base);
    ui.close();
  });
});

describe('Voice input Batch 3 · Focus Circle nickname (B6)', () => {
  it('mounts the mic under the nickname input on open and shows it on Electron macOS wide', () => {
    setDesktopBridge(true);
    globalThis.innerWidth = 1280;
    const ui = new FocusCirclePanelUI(doc.body, {});
    assert.equal(inUi(ui, 'focus-circle-identity-voice-input').length, 0);
    ui.openPanel();
    const ids = ui.identitySection.children.map((c) => c.dataset.testid || c.className);
    const inputIdx = ids.indexOf('focus-circle-identity-nickname');
    assert.equal(ids[inputIdx + 1], 'focus-circle-identity-voice-input');
    assert.equal(ui._nicknameVoiceInputChrome.root.hidden, false);
    ui.closePanel();
    ui.destroy();
  });

  it('keeps the mic hidden when the desktop gate is off (web / no bridge)', () => {
    setDesktopBridge(false);
    const ui = new FocusCirclePanelUI(doc.body, {});
    ui.openPanel();
    assert.equal(inUi(ui, 'focus-circle-identity-voice-input').length, 1);
    assert.equal(ui._nicknameVoiceInputChrome.root.hidden, true);
    ui.closePanel();
    ui.destroy();
  });

  it('dictation fills the nickname and caps it at maxLength 16 with a truncation notice', async () => {
    setDesktopBridge(true);
    const ui = new FocusCirclePanelUI(doc.body, {});
    ui.openPanel();
    await dictate(ui._nicknameVoiceInputChrome, 'Quiet Fox');
    assert.equal(ui.nicknameInput.value, 'Quiet Fox');
    await dictate(ui._nicknameVoiceInputChrome, 'n'.repeat(30));
    assert.equal(ui.nicknameInput.value.length, 16);
    assert.equal(ui._nicknameVoiceInputChrome.truncationEl.hidden, false);
    ui.closePanel();
    ui.destroy();
  });

  it('destroys the mic on close and on destroy, without leaking listeners', () => {
    setDesktopBridge(true);
    const ui = new FocusCirclePanelUI(doc.body, {});
    ui.openPanel();
    const base = resizeListeners.size;
    for (let i = 0; i < 3; i++) {
      const chrome = ui._nicknameVoiceInputChrome;
      ui.closePanel();
      assert.equal(ui._nicknameVoiceInputChrome, null);
      assert.equal(chrome.root.parentElement, null, 'mic root removed on close');
      assert.equal(inUi(ui, 'focus-circle-identity-voice-input').length, 0);
      ui.openPanel();
      assert.equal(inUi(ui, 'focus-circle-identity-voice-input').length, 1);
    }
    assert.equal(resizeListeners.size, base);
    ui.destroy();
    assert.equal(ui._nicknameVoiceInputChrome, null);
    assert.equal(inUi(ui, 'focus-circle-identity-voice-input').length, 0);
    // SC-10: the Quiet Practice Notes mic lives in the same panel; destroy()
    // tears down both mics (nickname + practice notes).
    assert.equal(inUi(ui, 'quiet-practice-notes-voice-input').length, 0);
    assert.equal(resizeListeners.size, base - 2);
  });
});
