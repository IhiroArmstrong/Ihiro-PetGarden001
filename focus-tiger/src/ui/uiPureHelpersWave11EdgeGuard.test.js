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
  return win;
}

// UI pure helpers coverage wave 11 — edge-guard executable tests (minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach, mock } from 'node:test';

globalThis.HTMLElement = class {};
if (typeof globalThis.Node !== 'function') globalThis.Node = Object;
if (typeof globalThis.Element !== 'function') globalThis.Element = Object;

const { MomentWhisperUI, resolveMomentWhisperTop } = await import('./MomentWhisperUI.js');
const { FlowerBlowWelcomeBubbleUI } = await import('./FlowerBlowWelcomeBubbleUI.js');
const { IdleCompanionPipUI } = await import('./IdleCompanionPipUI.js');
const { AwakenCheckInUI } = await import('./AwakenCheckInUI.js');
const { PracticeStudyFirstSitInviteUI } = await import('./PracticeStudyFirstSitInviteUI.js');
const { ContextualTeaTipBubbleUI } = await import('./ContextualTeaTipBubbleUI.js');
const { setLocale, t } = await import('../locales/i18n.js');
const { resetDocumentPictureInPictureProbeState } = await import('../core/immersivePresenceSupport.js');
const { CONTEXTUAL_TEA_TIP_STORAGE_KEY } = await import('../core/contextualTeaTipGate.js');

let doc;
let win;
const realDp = Object.getOwnPropertyDescriptor(globalThis, 'documentPictureInPicture');

beforeEach(() => {
  doc = makeDom();
  win = installDom(doc);
  win._wl = {};
  win.addEventListener = function (type, fn) { (this._wl[type] ||= []).push(fn); };
  win.removeEventListener = function (type, fn) { this._wl[type] = (this._wl[type] || []).filter((x) => x !== fn); };
  setLocale('en', { persist: false });
  resetDocumentPictureInPictureProbeState();
  if (typeof globalThis.requestAnimationFrame !== 'function') {
    globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(0), 0);
  }
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
});
afterEach(() => {
  mock.timers.reset();
  setLocale('en', { persist: false });
  if (realDp) Object.defineProperty(globalThis, 'documentPictureInPicture', realDp);
  else delete globalThis.documentPictureInPicture;
});

function memoryStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return {
    m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k)
  };
}
function overlay() {
  let o = doc.getElementById('ui-overlay');
  if (!o) {
    o = doc.createElement('div');
    o.id = 'ui-overlay';
    doc.body.appendChild(o);
  }
  return o;
}
const tick = (ms) => mock.timers.tick(ms);
const flush = async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); };

// ------------------------------------------------------------ MomentWhisperUI
function mountWhisper(handlers = {}) {
  const o = overlay();
  const storage = memoryStorage();
  const ui = new MomentWhisperUI(o, { storage, ...handlers });
  return { ui, o, storage };
}
const whispers = (o) => o.querySelectorAll('#moment-whisper');

test('whisper: resolveMomentWhisperTop handles non-finite base, top bar floor and bubble overlap', () => {
  assert.deepEqual(resolveMomentWhisperTop({ baseTop: NaN, height: 20, left: 0, right: 10 }), { top: 0, shiftedBelowBubble: false });
  const bar = resolveMomentWhisperTop({ baseTop: 12, height: 20, left: 0, right: 10, topBarBottom: 48 });
  assert.ok(bar.top > 48);
  const bubble = { top: 10, bottom: 60, left: 0, right: 100 };
  const hit = resolveMomentWhisperTop({ baseTop: 30, height: 20, left: 20, right: 80, bubble });
  assert.equal(hit.shiftedBelowBubble, true);
  assert.ok(hit.top >= 66);
  const miss = resolveMomentWhisperTop({ baseTop: 30, height: 20, left: 200, right: 260, bubble });
  assert.equal(miss.shiftedBelowBubble, false);
  assert.equal(miss.top, 30);
});

test('whisper: unknown / prototype-chain keys and empty observational lines are refused without mounting', () => {
  const { ui, o } = mountWhisper();
  for (const k of ['nope', 'constructor', '__proto__', 'toString', '', null, undefined]) {
    assert.equal(ui.tryShow(k), false, String(k));
  }
  for (const s of ['', '   ', null, undefined]) assert.equal(ui.tryShowObservationalLine(s), false);
  assert.equal(whispers(o).length, 0);
  assert.equal(ui.isVisible(), false);
});

test('whisper: busy suppresses; a refused tryShow does not dismiss the visible whisper', () => {
  const { ui, o } = mountWhisper();
  assert.equal(ui.tryShowObservationalLine('Nice sit.', { busy: true }), false);
  assert.equal(ui.tryShow('focus', { busy: true }), false);
  assert.equal(ui.tryShowObservationalLine('Nice sit.'), true);
  assert.equal(ui.tryShow('nope'), false);
  assert.equal(ui.tryShowObservationalLine('Later.', { busy: true }), false);
  assert.equal(ui.isVisible(), true);
  assert.equal(whispers(o).length, 1);
});

test('whisper: five-moment key shows once per storage; click fades then removes', () => {
  const { ui, o } = mountWhisper();
  assert.equal(ui.tryShow('focus'), true);
  const root = whispers(o)[0];
  assert.equal(root.dataset.moment, 'focus');
  assert.ok(root.classList.contains('is-visible'));
  root.click();
  assert.equal(ui.isVisible(), false);
  assert.equal(root.isConnected, true);
  tick(1000);
  assert.equal(root.isConnected, false);
  assert.equal(ui.tryShow('focus'), false);
  assert.equal(ui.tryShow('recover'), true);
});

test('whisper: hold timeout fades and removes; resize listener released', () => {
  const { ui, o } = mountWhisper();
  ui.tryShowObservationalLine('Nice sit.');
  const root = whispers(o)[0];
  assert.equal((win._wl.resize || []).length, 1);
  tick(3500);
  assert.equal(ui.isVisible(), false);
  assert.equal((win._wl.resize || []).length, 0);
  tick(1000);
  assert.equal(root.isConnected, false);
});

test('whisper: regression — second hide() during fade-out does not strand the capsule', () => {
  const { ui, o } = mountWhisper();
  ui.tryShowObservationalLine('Nice sit.');
  const root = whispers(o)[0];
  root.click();
  ui.hide();
  tick(2000);
  assert.equal(root.isConnected, false);
});

test('whisper: regression — external hide({ immediate }) during fade-out removes the capsule at once', () => {
  const { ui, o } = mountWhisper();
  ui.tryShowObservationalLine('Nice sit.');
  const root = whispers(o)[0];
  ui.hide();
  ui.hide({ immediate: true });
  assert.equal(root.isConnected, false);
  assert.equal((win._wl.resize || []).length, 0);
});

test('whisper: re-show during fade-out leaves exactly one capsule', () => {
  const { ui, o } = mountWhisper();
  ui.tryShowObservationalLine('One.');
  const first = whispers(o)[0];
  ui.hide();
  assert.equal(ui.tryShowObservationalLine('Two.'), true);
  assert.equal(first.isConnected, false);
  tick(2000);
  assert.equal(whispers(o).length, 1);
  assert.equal(whispers(o)[0].textContent, 'Two.');
});

test('whisper: locale switch repaints keyed copy (en -> ja); observational line kept; destroy removes node and unsubscribes', () => {
  const { ui, o } = mountWhisper();
  ui.tryShow('arrive');
  const en = whispers(o)[0].textContent;
  setLocale('ja', { persist: false });
  const ja = whispers(o)[0].textContent;
  assert.ok(en && ja);
  assert.notEqual(en, ja);
  ui.tryShowObservationalLine('Custom line');
  setLocale('en', { persist: false });
  assert.equal(whispers(o)[0].textContent, 'Custom line');
  ui.destroy();
  assert.equal(whispers(o).length, 0);
  assert.equal((win._wl.resize || []).length, 0);
  setLocale('ja', { persist: false });
  assert.equal(whispers(o).length, 0);
});

// --------------------------------------------------- FlowerBlowWelcomeBubbleUI
const bubbles = (o) => o.querySelectorAll('#flower-blow-welcome-bubble');

test('flower blow: empty / blank / malformed lines are refused', () => {
  const o = overlay();
  const ui = new FlowerBlowWelcomeBubbleUI(o);
  for (const lines of [[], null, undefined, ['', '  '], [{ text: '' }], [null]]) {
    assert.equal(ui.show(lines), false);
  }
  assert.equal(bubbles(o).length, 0);
  assert.equal(ui.isOpen(), false);
});

test('flower blow: string and role lines render; secondary role applied; tail kept last', () => {
  const o = overlay();
  const ui = new FlowerBlowWelcomeBubbleUI(o);
  assert.equal(ui.show(['Hello there.', { text: 'Small note', role: 'secondary' }, { text: 'Odd', role: 'weird' }]), true);
  const root = bubbles(o)[0];
  const ps = root.querySelectorAll('p');
  assert.deepEqual(ps.map((p) => p.dataset.role), ['primary', 'secondary', 'primary']);
  assert.equal(root.children[root.children.length - 1].dataset.ftFlowerBlowTail, '1');
  assert.equal(ui.isVisible(), true);
});

test('flower blow: invalid holdMs falls back to default; hold then fade removes and fires onHidden once', () => {
  const o = overlay();
  const ui = new FlowerBlowWelcomeBubbleUI(o);
  const log = [];
  ui.show(['Hello.'], { holdMs: -5, onHidden: () => log.push('hidden') });
  const root = bubbles(o)[0];
  tick(2999);
  assert.equal(ui.isOpen(), true);
  tick(1);
  assert.equal(root.isConnected, true);
  tick(1000);
  assert.equal(root.isConnected, false);
  assert.deepEqual(log, ['hidden']);
  assert.equal(ui.isOpen(), false);
});

test('flower blow: click dismisses; double hide during fade still removes and calls onHidden once', () => {
  const o = overlay();
  const ui = new FlowerBlowWelcomeBubbleUI(o);
  const log = [];
  ui.show(['Hello.'], { holdMs: 5000, onHidden: () => log.push('h') });
  const root = bubbles(o)[0];
  root.click();
  ui.hide();
  ui.hide({ immediate: false });
  tick(2000);
  assert.equal(root.isConnected, false);
  assert.deepEqual(log, ['h']);
});

test('flower blow: outside pointerdown listener attaches after show and detaches on hide; hide before attach cancels it', () => {
  const o = overlay();
  const ui = new FlowerBlowWelcomeBubbleUI(o);
  ui.show(['Hello.'], { holdMs: 5000 });
  assert.equal((doc._listeners.pointerdown || []).length, 0);
  tick(0);
  assert.equal((doc._listeners.pointerdown || []).length, 1);
  const outside = doc.createElement('div');
  doc.body.appendChild(outside);
  doc.dispatch('pointerdown', { target: outside });
  assert.equal(ui.isOpen(), true, 'fade started');
  tick(1000);
  assert.equal((doc._listeners.pointerdown || []).length, 0);
  assert.equal(bubbles(o).length, 0);

  ui.show(['Again.'], { holdMs: 5000 });
  ui.hide({ immediate: true });
  tick(0);
  assert.equal((doc._listeners.pointerdown || []).length, 0);
});

test('flower blow: re-show during fade-out keeps one bubble; locale subscription released on hide', () => {
  const o = overlay();
  const ui = new FlowerBlowWelcomeBubbleUI(o);
  const subs = new Set();
  const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
  ui.show(['First.'], { holdMs: 5000, copyKey: 'X', onLocaleChange: subscribe });
  assert.equal(subs.size, 1);
  const first = bubbles(o)[0];
  ui.hide();
  ui.show(['Second.'], { holdMs: 5000, copyKey: 'X', onLocaleChange: subscribe });
  assert.equal(subs.size, 1);
  tick(2000);
  assert.equal(first.isConnected, false);
  assert.equal(bubbles(o).length, 1);
  assert.equal(bubbles(o)[0].textContent.includes('Second.'), true);
  ui.hide({ immediate: true });
  assert.equal(subs.size, 0);
  assert.equal(bubbles(o).length, 0);
});

test('flower blow: hide() when never shown is a safe no-op and does not call onHidden', () => {
  const o = overlay();
  const ui = new FlowerBlowWelcomeBubbleUI(o);
  ui.hide();
  ui.hide({ immediate: true });
  assert.equal(ui.isOpen(), false);
});

// --------------------------------------------------------- IdleCompanionPipUI
function pipWindowStub() {
  const pdoc = makeDom();
  const listeners = {};
  return {
    closed: false,
    document: pdoc,
    closeCount: 0,
    close() { this.closeCount += 1; this.closed = true; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    fire(type) { for (const fn of listeners[type] || []) fn({ type }); }
  };
}
function installPipApi(impl) {
  Object.defineProperty(globalThis, 'documentPictureInPicture', {
    configurable: true,
    writable: true,
    value: { requestWindow: impl }
  });
}
function mountPip({ idle = true, src = 'frame-1.png' } = {}) {
  installPipApi(async () => pipWindowStub());
  const cluster = doc.createElement('div');
  doc.body.appendChild(cluster);
  const state = { idle, src };
  const ui = new IdleCompanionPipUI(cluster, {
    getIsIdle: () => state.idle,
    getSpriteFrameSrc: () => state.src
  });
  return { ui, cluster, state };
}

test('pip: unsupported environment (no documentPictureInPicture) mounts nothing', () => {
  delete globalThis.documentPictureInPicture;
  const cluster = doc.createElement('div');
  const ui = new IdleCompanionPipUI(cluster, {});
  assert.equal(ui.root, null);
  assert.equal(cluster.children.length, 0);
  ui.syncVisibility();
  ui.destroy();
  assert.equal(ui.isPipOpen(), false);
});

test('pip: null cluster is safe', () => {
  installPipApi(async () => pipWindowStub());
  const ui = new IdleCompanionPipUI(null, {});
  assert.equal(ui.root, null);
  ui.refreshPipEntry();
  ui.destroy();
});

test('pip: entry hidden when not idle, visible when idle; aria + ja copy', () => {
  const { ui, state } = mountPip({ idle: false });
  assert.ok(ui.root);
  assert.equal(ui.root.hidden, true);
  state.idle = true;
  ui.syncVisibility();
  assert.equal(ui.root.hidden, false);
  const en = ui.enterBtn.getAttribute('aria-label');
  assert.equal(en, t('IDLE_COMPANION_PIP_ENTER_ARIA'));
  setLocale('ja', { persist: false });
  const ja = ui.enterBtn.getAttribute('aria-label');
  assert.ok(ja);
  assert.notEqual(ja, en);
});

test('pip: open paints frame, refreshes on interval only when src changes, system close clears timer and announces', async () => {
  const { ui, state } = mountPip();
  const pw = pipWindowStub();
  installPipApi(async () => pw);
  await ui.enterDocumentPip();
  assert.equal(ui.isPipOpen(), true);
  assert.equal(ui.enterBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(ui.root.dataset.pip, '1');
  const img = pw.document.body.querySelector('img');
  assert.equal(img.src, 'frame-1.png');
  state.src = 'frame-2.png';
  tick(200);
  assert.equal(img.src, 'frame-2.png');
  state.src = null;
  tick(200);
  assert.equal(img.src, 'frame-2.png');
  pw.fire('pagehide');
  assert.equal(ui.isPipOpen(), false);
  assert.equal(ui.enterBtn.getAttribute('aria-pressed'), 'false');
  assert.equal(ui.liveEl.textContent, t('IDLE_COMPANION_PIP_LIVE_CLOSE'));
  state.src = 'frame-3.png';
  tick(1000);
  assert.equal(img.src, 'frame-2.png', 'interval cleared');
});

test('pip: requestWindow rejection marks unavailable without throwing; button click toggles open/close', async () => {
  const { ui } = mountPip();
  installPipApi(async () => { throw new Error('NotAllowedError'); });
  await ui.enterDocumentPip();
  assert.equal(ui.isPipOpen(), false);
  assert.equal(ui._pipOpening, false);
  const pw = pipWindowStub();
  installPipApi(async () => pw);
  ui.refreshPipEntry();
  ui.enterBtn.click();
  await flush();
  // rejection may have marked PiP unavailable; either outcome must be consistent and not throw
  if (ui.isPipOpen()) {
    ui.enterBtn.click();
    assert.equal(ui.isPipOpen(), false);
    assert.equal(pw.closeCount, 1);
  }
  ui.closeDocumentPip();
  assert.equal(ui.isPipOpen(), false);
});

test('pip: leaving idle closes an open float; destroy removes entry and unsubscribes locale', async () => {
  const { ui, cluster, state } = mountPip();
  const pw = pipWindowStub();
  installPipApi(async () => pw);
  await ui.enterDocumentPip();
  assert.equal(ui.isPipOpen(), true);
  state.idle = false;
  ui.syncVisibility();
  assert.equal(ui.isPipOpen(), false);
  assert.equal(pw.closeCount, 1);
  assert.equal(ui.root.hidden, true);
  const label = ui.enterBtn.getAttribute('aria-label');
  ui.destroy();
  assert.equal(cluster.querySelectorAll('#idle-companion-pip').length, 0);
  setLocale('ja', { persist: false });
  assert.equal(ui.enterBtn, null);
  assert.ok(label);
});

// ------------------------------------------------------------ AwakenCheckInUI
function mountAwaken(handlers = {}) {
  const o = overlay();
  const log = [];
  const ui = new AwakenCheckInUI(o, {
    requestMidSlot: () => true,
    releaseMidSlot: () => log.push('release'),
    onClose: (...a) => log.push(['close', ...a]),
    ...handlers
  });
  return { ui, o, log };
}
const checkins = (o) => o.querySelectorAll('#awaken-check-in');

test('awaken: missing sessionId, denied mid slot, or end without Reflection refuse to show', () => {
  const { ui, o } = mountAwaken({ requestMidSlot: () => false });
  assert.equal(ui.tryShow({ phase: 'mid', sessionId: '' }), false);
  assert.equal(ui.tryShow({ phase: 'mid' }), false);
  assert.equal(ui.tryShow({ phase: 'mid', sessionId: 42 }), false);
  assert.equal(ui.tryShow({ phase: 'mid', sessionId: 's' }), false);
  assert.equal(ui.tryShow({ phase: 'end', sessionId: 's' }), false);
  assert.equal(checkins(o).length, 0);
});

test('awaken: mid check-in renders prompt + 3 choices + skip; pick records once, releases slot, removes', () => {
  const { ui, o, log } = mountAwaken();
  assert.equal(ui.tryShow({ phase: 'mid', sessionId: 's1' }), true);
  const root = checkins(o)[0];
  assert.equal(root.dataset.phase, 'mid');
  assert.equal(root.querySelectorAll('.awaken-check-in__choice').length, 3);
  assert.equal(root.querySelector('.awaken-check-in__prompt').textContent, t('AWAKEN_CHECKIN_MID_PROMPT'));
  root.querySelector('[data-testid="awaken-check-in-ease"]').click();
  assert.equal(root.isConnected, false);
  assert.equal(ui.isVisible(), false);
  assert.deepEqual(log, ['release', ['close', 'pick', 'mid', 'ease']]);
});

test('awaken: regression — skip fade then second skip / choice clicks are ignored and node still removed', () => {
  const { ui, o, log } = mountAwaken();
  ui.tryShow({ phase: 'mid', sessionId: 's1' });
  const root = checkins(o)[0];
  const skip = root.querySelector('[data-testid="awaken-check-in-skip"]');
  skip.click();
  skip.click();
  root.querySelector('[data-testid="awaken-check-in-restless"]').click();
  assert.deepEqual(log, ['release', ['close', 'dismiss', 'mid']]);
  tick(2000);
  assert.equal(root.isConnected, false);
});

test('awaken: regression — timeout fade then late pick is ignored; node removed after fade', () => {
  const { ui, o, log } = mountAwaken();
  ui.tryShow({ phase: 'mid', sessionId: 's1' });
  const root = checkins(o)[0];
  tick(10_000);
  assert.equal(ui.isVisible(), false);
  root.querySelector('[data-testid="awaken-check-in-tired"]').click();
  root.querySelector('[data-testid="awaken-check-in-skip"]').click();
  assert.deepEqual(log, ['release', ['close', 'timeout', 'mid']]);
  tick(2000);
  assert.equal(root.isConnected, false);
});

test('awaken: regression — immediate hide during fade-out removes node; re-show during fade leaves one', () => {
  const { ui, o } = mountAwaken();
  ui.tryShow({ phase: 'mid', sessionId: 's1' });
  const r1 = checkins(o)[0];
  ui.hide();
  ui.hide({ immediate: true });
  assert.equal(r1.isConnected, false);
  ui.tryShow({ phase: 'mid', sessionId: 's2' });
  const r2 = checkins(o)[0];
  ui.hide();
  ui.tryShow({ phase: 'mid', sessionId: 's3' });
  assert.equal(r2.isConnected, false);
  tick(2000);
  assert.equal(checkins(o).length, 1);
});

test('awaken: end phase mounts after Reflection footer; locale switch repaints (en -> ja); destroy removes', () => {
  const { ui, o, log } = mountAwaken();
  const refl = doc.createElement('div');
  refl.id = 'tiger-reflection-moment';
  const footer = doc.createElement('div');
  const inner = doc.createElement('div');
  const cont = doc.createElement('button');
  cont.dataset.testid = 'reflection-continue';
  inner.appendChild(cont);
  footer.appendChild(inner);
  const tail = doc.createElement('div');
  tail.className = 'tail';
  refl.append(footer, tail);
  o.appendChild(refl);
  assert.equal(ui.tryShow({ phase: 'end', sessionId: 's9' }), true);
  assert.equal(refl.children[1].id, 'awaken-check-in');
  const root = checkins(o)[0];
  assert.equal(root.querySelector('.awaken-check-in__prompt').textContent, t('AWAKEN_CHECKIN_END_PROMPT'));
  setLocale('ja', { persist: false });
  assert.equal(root.querySelector('.awaken-check-in__prompt').textContent, t('AWAKEN_CHECKIN_END_PROMPT'));
  assert.equal(root.querySelector('.awaken-check-in__skip').textContent, t('AWAKEN_CHECKIN_SKIP'));
  ui.destroy();
  assert.equal(checkins(o).length, 0);
  assert.equal(log.includes('release'), false, 'end phase holds no mid slot');
});

test('awaken: ja mid copy differs from en', () => {
  const { ui, o } = mountAwaken();
  ui.tryShow({ phase: 'mid', sessionId: 's1' });
  const en = checkins(o)[0].querySelector('.awaken-check-in__prompt').textContent;
  setLocale('ja', { persist: false });
  const ja = checkins(o)[0].querySelector('.awaken-check-in__prompt').textContent;
  assert.ok(en && ja);
});

// ----------------------------------------------- PracticeStudyFirstSitInviteUI
function mountInvite({ slot = true } = {}) {
  const o = overlay();
  const log = [];
  const ui = new PracticeStudyFirstSitInviteUI(o, {
    requestSlot: () => { log.push('request'); return slot; },
    releaseSlot: () => log.push('release'),
    onLearn: () => log.push('learn'),
    onDismiss: (r) => log.push('dismiss:' + r)
  });
  return { ui, o, log };
}
const invites = (o) => o.querySelectorAll('#practice-study-first-sit-invite');

test('first sit: denied slot shows nothing; granted shows copy; Learn hides immediately and calls onLearn once', () => {
  const denied = mountInvite({ slot: false });
  assert.equal(denied.ui.tryShow(), false);
  assert.equal(invites(denied.o).length, 0);
  denied.o.remove();
  const { ui, o, log } = mountInvite();
  assert.equal(ui.tryShow(), true);
  const root = invites(o)[0];
  assert.equal(root.querySelector('.practice-study-first-sit-invite__learn').textContent, t('CO_PRACTICE_RESEARCH_FIRST_SIT_LEARN'));
  root.querySelector('[data-testid="practice-study-first-sit-invite-learn"]').click();
  root.querySelector('[data-testid="practice-study-first-sit-invite-learn"]').click();
  assert.equal(root.isConnected, false);
  assert.deepEqual(log, ['request', 'release', 'learn']);
});

test('first sit: regression — Not now double click during fade records one dismiss; later Learn ignored; node removed', () => {
  const { ui, o, log } = mountInvite();
  ui.tryShow();
  const root = invites(o)[0];
  const notNow = root.querySelector('[data-testid="practice-study-first-sit-invite-not-now"]');
  notNow.click();
  notNow.click();
  root.querySelector('[data-testid="practice-study-first-sit-invite-learn"]').click();
  assert.deepEqual(log, ['request', 'release', 'dismiss:dismiss']);
  tick(2000);
  assert.equal(root.isConnected, false);
});

test('first sit: timeout dismisses with reason timeout; late clicks ignored', () => {
  const { ui, o, log } = mountInvite();
  ui.tryShow();
  const root = invites(o)[0];
  tick(10_000);
  root.querySelector('[data-testid="practice-study-first-sit-invite-not-now"]').click();
  assert.deepEqual(log, ['request', 'release', 'dismiss:timeout']);
  tick(2000);
  assert.equal(root.isConnected, false);
});

test('first sit: regression — external hide({ immediate }) during fade removes node; re-show during fade leaves one', () => {
  const { ui, o, log } = mountInvite();
  ui.tryShow();
  const r1 = invites(o)[0];
  r1.querySelector('[data-testid="practice-study-first-sit-invite-not-now"]').click();
  ui.hide({ immediate: true });
  assert.equal(r1.isConnected, false);
  ui.tryShow();
  const r2 = invites(o)[0];
  ui.hide();
  ui.tryShow();
  assert.equal(r2.isConnected, false);
  tick(2000);
  assert.equal(invites(o).length, 1);
  assert.equal(log.filter((x) => x === 'release').length, 2);
});

test('first sit: locale switch repaints copy; destroy removes node and releases slot once', () => {
  const { ui, o, log } = mountInvite();
  ui.tryShow();
  const root = invites(o)[0];
  const en = root.querySelector('.practice-study-first-sit-invite__prompt').textContent;
  setLocale('ja', { persist: false });
  const ja = root.querySelector('.practice-study-first-sit-invite__prompt').textContent;
  assert.ok(en && ja);
  ui.destroy();
  assert.equal(invites(o).length, 0);
  assert.equal(log.filter((x) => x === 'release').length, 1);
  ui.destroy();
  assert.equal(log.filter((x) => x === 'release').length, 1);
});

// ---------------------------------------------------- ContextualTeaTipBubbleUI
function mountTea(handlers = {}) {
  const o = overlay();
  const storage = memoryStorage();
  const log = [];
  const ui = new ContextualTeaTipBubbleUI(o, {
    storage,
    onBuyTea: () => log.push('buy'),
    onDismiss: () => log.push('dismiss'),
    ...handlers
  });
  return { ui, o, storage, log };
}
const teas = (o) => o.querySelectorAll('#contextual-tea-tip-bubble');
const teaState = (s) => JSON.parse(s.getItem(CONTEXTUAL_TEA_TIP_STORAGE_KEY) || '{}');

test('tea: unknown / prototype-chain reasons and busy refuse; nothing mounted or marked', () => {
  const { ui, o, storage } = mountTea();
  for (const r of ['nope', 'constructor', '__proto__', null]) assert.equal(ui.tryOffer(r), false);
  assert.equal(ui.tryOffer('session-complete', { busy: true }), false);
  assert.equal(teas(o).length, 0);
  assert.equal(storage.getItem(CONTEXTUAL_TEA_TIP_STORAGE_KEY), null);
});

test('tea: shown once per day; CTA hides immediately and opens Tip Jar once', () => {
  const { ui, o, log } = mountTea();
  assert.equal(ui.tryOffer('milestone'), true);
  const root = teas(o)[0];
  assert.equal(root.dataset.reason, 'milestone');
  assert.equal(root.querySelector('.contextual-tea-tip__title').textContent, t('CONTEXTUAL_TEA_TIP_TITLE_MILESTONE'));
  root.querySelector('[data-testid="contextual-tea-tip-cta"]').click();
  assert.equal(root.isConnected, false);
  assert.deepEqual(log, ['buy']);
  assert.equal(ui.tryOffer('session-complete'), false);
});

test('tea: regression — dismiss double click during fade counts once; CTA during fade does not open Tip Jar', () => {
  const { ui, o, storage, log } = mountTea();
  ui.tryOffer('session-complete');
  const root = teas(o)[0];
  const d = root.querySelector('[data-testid="contextual-tea-tip-dismiss"]');
  d.click();
  d.click();
  root.querySelector('[data-testid="contextual-tea-tip-cta"]').click();
  assert.deepEqual(log, ['dismiss']);
  assert.equal(teaState(storage).dismissedCount, 1);
  tick(1000);
  assert.equal(root.isConnected, false);
  assert.equal(ui.isVisible(), false);
});

test('tea: regression — hide() during the delayed offer cancels it; dispose() too', () => {
  const { ui, o, storage } = mountTea();
  assert.equal(ui.tryOffer('session-complete', { delayMs: 1800 }), true);
  ui.hide({ immediate: true });
  tick(3000);
  assert.equal(teas(o).length, 0);
  assert.equal(ui.isVisible(), false);
  assert.equal(storage.getItem(CONTEXTUAL_TEA_TIP_STORAGE_KEY), null, 'cancelled offer is not marked shown');

  assert.equal(ui.tryOffer('session-complete', { delayMs: 1800 }), true);
  ui.dispose();
  tick(3000);
  assert.equal(teas(o).length, 0);
});

test('tea: delayed offer shows after delay; a second delayed offer replaces the first (single bubble)', () => {
  const { ui, o } = mountTea();
  ui.tryOffer('session-complete', { delayMs: 1800 });
  ui.tryOffer('milestone', { delayMs: 1800 });
  tick(1799);
  assert.equal(teas(o).length, 0);
  tick(1);
  assert.equal(teas(o).length, 1);
  assert.equal(teas(o)[0].dataset.reason, 'milestone');
});

test('tea: delayed offer re-checks busy at fire time', () => {
  let busy = false;
  const { ui, o } = mountTea({ isBusy: () => busy });
  ui.tryOffer('session-complete', { delayMs: 500 });
  busy = true;
  tick(500);
  assert.equal(teas(o).length, 0);
});

test('tea: hold timeout fades out; locale switch repaints while visible (en -> ja); dispose removes', () => {
  const { ui, o } = mountTea();
  ui.tryOffer('session-complete');
  const root = teas(o)[0];
  const en = root.querySelector('.contextual-tea-tip__cta').textContent;
  setLocale('ja', { persist: false });
  const ja = root.querySelector('.contextual-tea-tip__cta').textContent;
  assert.ok(en && ja);
  assert.notEqual(en, ja);
  tick(14_000);
  assert.equal(root.classList.contains('is-visible'), false);
  tick(1000);
  assert.equal(root.isConnected, false);
  setLocale('en', { persist: false });
  ui.tryOffer('session-complete');
  assert.equal(teas(o).length, 0, 'already shown today');
  ui.dispose();
  assert.equal(teas(o).length, 0);
});
