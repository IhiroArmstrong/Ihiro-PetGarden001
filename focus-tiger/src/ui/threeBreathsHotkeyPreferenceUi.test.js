/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T132-K2 Three Breaths shortcut settings card + Preferences entry mount.
 * Plain node:test with a small DOM double (no jsdom).
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { setLocale, t, tInLocale } from '../locales/i18n.js';
import {
  ThreeBreathsHotkeyPreferenceUI,
  syncThreeBreathsHotkeySettingsEntry,
  mountThreeBreathsHotkeySettingsEntry,
  THREE_BREATHS_HOTKEY_ENTRY_PROXY
} from './ThreeBreathsHotkeyPreferenceUI.js';
import { GlobalSitHotkeyPreferenceUI } from './GlobalSitHotkeyPreferenceUI.js';

class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parentElement = null;
    this.attributes = new Map();
    this.dataset = {};
    this.style = {};
    this.hidden = false;
    this.disabled = false;
    this.id = '';
    this._className = '';
    this._text = '';
    this.listeners = new Map();
    const classes = () => new Set(this._className.split(/\s+/).filter(Boolean));
    this.classList = {
      add: (...c) => {
        const s = classes();
        c.forEach((x) => s.add(x));
        this._className = [...s].join(' ');
      },
      remove: (...c) => {
        const s = classes();
        c.forEach((x) => s.delete(x));
        this._className = [...s].join(' ');
      },
      toggle: (c, force) => {
        const s = classes();
        const on = force === undefined ? !s.has(c) : Boolean(force);
        if (on) s.add(c);
        else s.delete(c);
        this._className = [...s].join(' ');
        return on;
      },
      contains: (c) => classes().has(c)
    };
  }
  get className() {
    return this._className;
  }
  set className(v) {
    this._className = String(v);
  }
  get textContent() {
    if (this.children.length) return this.children.map((c) => c.textContent).join('');
    return this._text;
  }
  set textContent(v) {
    this.children = [];
    this._text = String(v);
  }
  append(...nodes) {
    for (const n of nodes) {
      n.parentElement = this;
      this.children.push(n);
    }
  }
  appendChild(n) {
    this.append(n);
    return n;
  }
  after(n) {
    const p = this.parentElement;
    const i = p.children.indexOf(this);
    n.parentElement = p;
    p.children.splice(i + 1, 0, n);
  }
  before(n) {
    const p = this.parentElement;
    const i = p.children.indexOf(this);
    n.parentElement = p;
    p.children.splice(i, 0, n);
  }
  setAttribute(k, v) {
    this.attributes.set(k, String(v));
  }
  getAttribute(k) {
    return this.attributes.has(k) ? this.attributes.get(k) : null;
  }
  removeAttribute(k) {
    this.attributes.delete(k);
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    const list = this.listeners.get(type) || [];
    this.listeners.set(type, list.filter((f) => f !== fn));
  }
  click() {
    for (const fn of [...(this.listeners.get('click') || [])]) fn({ target: this });
  }
  focus() {}
  contains(n) {
    if (n === this) return true;
    return this.children.some((c) => c.contains(n));
  }
  *descendants() {
    for (const c of this.children) {
      yield c;
      yield* c.descendants();
    }
  }
  matches(sel) {
    return matchesSel(this, sel);
  }
  closest(sel) {
    let n = this;
    while (n) {
      if (matchesSel(n, sel)) return n;
      n = n.parentElement;
    }
    return null;
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] || null;
  }
  querySelectorAll(sel) {
    const parts = sel.split(',').map((s) => s.trim());
    const out = [];
    for (const n of this.descendants()) {
      if (parts.some((p) => matchesScoped(n, p, this))) out.push(n);
    }
    return out;
  }
  cloneNode(deep) {
    const c = new El(this.tagName, this.ownerDocument);
    c._className = this._className;
    c._text = this._text;
    c.id = this.id;
    c.hidden = this.hidden;
    c.disabled = this.disabled;
    c.dataset = { ...this.dataset };
    c.attributes = new Map(this.attributes);
    if (deep) for (const ch of this.children) c.append(ch.cloneNode(true));
    return c;
  }
}

function matchesSel(el, sel) {
  let m = sel.match(/^\[data-([a-z-]+)="([^"]*)"\]$/);
  if (m) {
    const key = m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    return el.dataset[key] === m[2];
  }
  m = sel.match(/^\.([\w-]+)$/);
  if (m) return el.classList.contains(m[1]);
  return false;
}

function matchesScoped(el, sel, scope) {
  if (sel.startsWith(':scope > ')) {
    const rest = sel.slice(':scope > '.length);
    if (rest.startsWith('* > ')) {
      const s = rest.slice(4);
      return matchesSel(el, s) && el.parentElement?.parentElement === scope;
    }
    return matchesSel(el, rest) && el.parentElement === scope;
  }
  return matchesSel(el, sel);
}

function installDom() {
  const docListeners = new Map();
  const doc = {
    readyState: 'complete',
    listeners: docListeners,
    createElement: (tag) => new El(tag, doc),
    getElementById(id) {
      for (const n of [doc.head, doc.body]) {
        if (n.id === id) return n;
        for (const d of n.descendants()) if (d.id === id) return d;
      }
      return null;
    },
    querySelector(sel) {
      return doc.body.querySelector(sel);
    },
    querySelectorAll(sel) {
      return doc.body.querySelectorAll(sel);
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      docListeners.set(type, (docListeners.get(type) || []).filter((f) => f !== fn));
    }
  };
  doc.head = new El('head', doc);
  doc.body = new El('body', doc);
  const prev = { document: globalThis.document, desktopShell: globalThis.desktopShell };
  globalThis.document = doc;
  return {
    doc,
    restore() {
      globalThis.document = prev.document;
      if (prev.desktopShell === undefined) delete globalThis.desktopShell;
      else globalThis.desktopShell = prev.desktopShell;
    }
  };
}

function desktopBridge(state = {}) {
  const s = {
    accelerator: 'Command+Control+Shift+B',
    registered: true,
    reject: null,
    sets: [],
    ...state
  };
  globalThis.desktopShell = {
    isDesktop: true,
    getThreeBreathsHotkey: async () => ({
      accelerator: s.accelerator,
      registered: s.registered,
      available: s.available !== false
    }),
    setThreeBreathsHotkey: async (accelerator) => {
      s.sets.push(accelerator);
      if (s.reject) {
        return {
          ok: false,
          accelerator: s.accelerator,
          registered: s.registered,
          reason: s.reject,
          saved: false,
          available: true
        };
      }
      s.accelerator = accelerator;
      s.registered = true;
      return { ok: true, accelerator, registered: true, reason: 'ok', saved: true, available: true };
    }
  };
  return s;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

let env;
beforeEach(() => {
  env = installDom();
  setLocale('en', { persist: false });
});
afterEach(() => {
  setLocale('en', { persist: false });
  env.restore();
});

test('desktop: renders current shortcut Command+Control+Shift+B', async () => {
  desktopBridge();
  const ui = new ThreeBreathsHotkeyPreferenceUI(env.doc.body);
  ui.openPanel();
  await flush();
  assert.equal(ui.panel.hidden, false);
  assert.equal(ui.currentValue.textContent, 'Command+Control+Shift+B');
  assert.equal(ui.titleEl.textContent, 'Three Breaths from any app');
  assert.equal(ui.statusEl.textContent, 'Ready');
  assert.equal(ui.captureBtn.disabled, false);
});

test('desktop: records a custom shortcut and restores the default', async () => {
  const s = desktopBridge();
  const ui = new ThreeBreathsHotkeyPreferenceUI(env.doc.body);
  ui.openPanel();
  await flush();
  ui._beginCapture();
  assert.equal(ui.captureBtn.textContent, 'Press the keys…');
  ui._handleCaptureKey({
    key: 'k',
    code: 'KeyK',
    ctrlKey: true,
    shiftKey: true,
    metaKey: true,
    preventDefault() {}
  });
  await flush();
  assert.deepEqual(s.sets, ['Control+Shift+Command+K']);
  assert.equal(ui.currentValue.textContent, 'Control+Shift+Command+K');
  assert.equal(ui.statusEl.textContent, 'Ready');

  ui.restoreBtn.click();
  await flush();
  assert.equal(s.sets.at(-1), 'Command+Control+Shift+B');
  assert.equal(ui.currentValue.textContent, 'Command+Control+Shift+B');
});

test('desktop: conflict / reserved / register-fail map to gentle localized notices', async () => {
  const s = desktopBridge();
  const ui = new ThreeBreathsHotkeyPreferenceUI(env.doc.body);
  ui.openPanel();
  await flush();
  const cases = [
    ['sit-hotkey-conflict', 'This shortcut is already used to sit. Choose another.'],
    ['control-option', 'Control-Option is used by VoiceOver. Choose another.'],
    ['t10-reserved', 'Control-Shift-Y is already used to speak with Yin. Choose another.'],
    ['register-failed', 'Could not take this shortcut. Choose another.'],
    ['invalid', 'That combination cannot be used. Try one with a modifier key.']
  ];
  for (const [reason, copy] of cases) {
    s.reject = reason;
    await ui._save('Command+Control+Shift+S');
    assert.equal(ui.statusEl.textContent, copy, reason);
    assert.equal(ui.currentValue.textContent, 'Command+Control+Shift+B');
    assert.equal(ui.statusEl.classList.contains('samatia-notice-error'), true);
    assert.doesNotMatch(ui.statusEl.textContent, /desktop:|ipc|Error|reason/i);
  }
});

test('refreshes copy on locale change (EN / ZH / JA)', async () => {
  desktopBridge({ reject: 'sit-hotkey-conflict' });
  const ui = new ThreeBreathsHotkeyPreferenceUI(env.doc.body);
  ui.openPanel();
  await flush();
  await ui._save('Command+Control+Shift+S');
  // zh is still a draft locale (setLocale keeps en), so check the zh slice directly.
  assert.equal(tInLocale('zh', 'THREE_BREATHS_HOTKEY_PANEL_TITLE'), '在别的软件里也能做三息清屏');
  assert.equal(tInLocale('zh', 'THREE_BREATHS_HOTKEY_RESTORE'), '恢复默认');
  assert.equal(tInLocale('zh', 'THREE_BREATHS_HOTKEY_STATUS_SIT_CONFLICT'), '这个组合已经用来开坐了，换一个试试。');
  assert.equal(tInLocale('zh', 'THREE_BREATHS_HOTKEY_DESKTOP_ONLY'), '仅在 macOS 桌面端可用。');
  setLocale('ja', { persist: false });
  assert.equal(ui.titleEl.textContent, 'ほかのアプリからでも三息');
  assert.equal(ui.restoreBtn.textContent, '初期設定に戻す');
  assert.equal(ui.statusEl.textContent, 'この組み合わせは座るために使われています。別の組み合わせをお試しください。');
  assert.doesNotMatch(ui.statusEl.textContent, /Choose another/);
});

test('web fallback: gentle macOS-desktop-only notice, no throw, controls hidden', async () => {
  delete globalThis.desktopShell;
  const ui = new ThreeBreathsHotkeyPreferenceUI(env.doc.body);
  ui.openPanel();
  await flush();
  assert.equal(ui.statusEl.textContent, 'Available in the macOS desktop app.');
  assert.equal(ui.statusEl.dataset.state, 'info');
  assert.equal(ui.captureBtn.hidden, true);
  assert.equal(ui.restoreBtn.disabled, true);
  assert.equal(ui.currentValue.textContent, 'Command+Control+Shift+B');
  setLocale('ja', { persist: false });
  assert.equal(ui.statusEl.textContent, 'macOS デスクトップアプリでのみ使えます。');
  ui._beginCapture();
  assert.equal(ui._capturing, false);
  ui.closePanel();
  assert.equal(ui.panel.hidden, true);
});

function prefRow(doc, proxy, testId, { li = true } = {}) {
  const btn = doc.createElement('button');
  btn.className = 'ft-wide-more__item ft-pref-row';
  btn.dataset.proxy = proxy;
  if (testId) btn.dataset.testid = testId;
  const title = doc.createElement('span');
  title.className = 'ft-pref-row__title';
  title.textContent = proxy;
  btn.append(title);
  if (!li) return btn;
  const row = doc.createElement('li');
  row.append(btn);
  return row;
}

test('mount: Preferences entry sits right after the Sit shortcut row (wide list)', () => {
  const { doc } = env;
  const ul = doc.createElement('ul');
  ul.append(
    prefRow(doc, 'language'),
    prefRow(doc, 'global-sit-hotkey', 'idle-global-sit-hotkey'),
    prefRow(doc, 'health-shortcut-log', 'idle-health-shortcut-log')
  );
  doc.body.append(ul);
  assert.equal(syncThreeBreathsHotkeySettingsEntry(doc), 1);
  assert.equal(syncThreeBreathsHotkeySettingsEntry(doc), 1);
  const proxies = ul.children.map((li) => li.children[0].dataset.proxy);
  assert.deepEqual(proxies, [
    'language',
    'global-sit-hotkey',
    THREE_BREATHS_HOTKEY_ENTRY_PROXY,
    'health-shortcut-log'
  ]);
  const entry = ul.children[2].children[0];
  assert.equal(entry.dataset.testid, 'idle-three-breaths-hotkey');
  assert.match(entry.textContent, /Three Breaths shortcut/);
  setLocale('ja', { persist: false });
  syncThreeBreathsHotkeySettingsEntry(doc);
  assert.match(entry.textContent, /三息のショートカット/);
});

test('mount: without the Sit shortcut row (web), entry sits before the shortcut log row (narrow list)', () => {
  const { doc } = env;
  const list = doc.createElement('div');
  list.append(
    prefRow(doc, 'sound', '', { li: false }),
    prefRow(doc, 'health-shortcut-log', 'idle-health-shortcut-log', { li: false })
  );
  doc.body.append(list);
  syncThreeBreathsHotkeySettingsEntry(doc);
  assert.deepEqual(
    list.children.map((b) => b.dataset.proxy),
    ['sound', THREE_BREATHS_HOTKEY_ENTRY_PROXY, 'health-shortcut-log']
  );
});

test('existing Sit shortcut card still opens beside the new entry', async () => {
  desktopBridge();
  const mount = env.doc.body;
  const sit = new GlobalSitHotkeyPreferenceUI(mount);
  sit.openPanel();
  await flush();
  assert.equal(sit.panel.hidden, false);
  assert.equal(sit.panel.id, 'global-sit-hotkey-preference-panel');
  assert.equal(t('THREE_BREATHS_HOTKEY_CLOSE'), 'Close');
});

// --- PR #2785 regression: MutationObserver microtask loop -------------------

/**
 * Make the DOM double notify observers on childList mutations, the way a real
 * DOM does (delivery is asynchronous, via microtask).
 */
function installMutationTracking() {
  const observers = [];
  let pending = false;
  const notify = () => {
    for (const o of observers) o.records.push({});
    if (pending) return;
    pending = true;
    queueMicrotask(() => {
      pending = false;
      for (const o of observers) {
        const recs = o.takeRecords();
        if (recs.length) {
          o.deliveries += 1;
          o.cb(recs, o);
        }
      }
    });
  };
  const proto = El.prototype;
  const orig = {
    append: proto.append,
    after: proto.after,
    before: proto.before
  };
  const textDesc = Object.getOwnPropertyDescriptor(proto, 'textContent');
  proto.append = function (...nodes) {
    orig.append.apply(this, nodes);
    if (nodes.length) notify();
  };
  proto.after = function (n) {
    orig.after.call(this, n);
    notify();
  };
  proto.before = function (n) {
    orig.before.call(this, n);
    notify();
  };
  Object.defineProperty(proto, 'textContent', {
    configurable: true,
    get: textDesc.get,
    set(v) {
      textDesc.set.call(this, v);
      notify();
    }
  });
  const prevMO = globalThis.MutationObserver;
  globalThis.MutationObserver = class {
    constructor(cb) {
      this.cb = cb;
      this.records = [];
      this.deliveries = 0;
    }
    observe() {
      observers.push(this);
    }
    takeRecords() {
      const r = this.records;
      this.records = [];
      return r;
    }
    disconnect() {
      const i = observers.indexOf(this);
      if (i >= 0) observers.splice(i, 1);
    }
  };
  return {
    observers,
    restore() {
      proto.append = orig.append;
      proto.after = orig.after;
      proto.before = orig.before;
      Object.defineProperty(proto, 'textContent', textDesc);
      if (prevMO === undefined) delete globalThis.MutationObserver;
      else globalThis.MutationObserver = prevMO;
    }
  };
}

const settle = async (rounds = 25) => {
  for (let i = 0; i < rounds; i += 1) await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
  for (let i = 0; i < rounds; i += 1) await Promise.resolve();
};

test('regression #2785: observer-driven sync never rewrites an unchanged entry and does not loop', async () => {
  const { doc } = env;
  const tracking = installMutationTracking();
  try {
    const ul = doc.createElement('ul');
    ul.append(
      prefRow(doc, 'language'),
      prefRow(doc, 'global-sit-hotkey', 'idle-global-sit-hotkey'),
      prefRow(doc, 'health-shortcut-log', 'idle-health-shortcut-log')
    );
    doc.body.append(ul);
    mountThreeBreathsHotkeySettingsEntry(doc);
    await settle();
    const entry = ul.querySelector(`[data-proxy="${THREE_BREATHS_HOTKEY_ENTRY_PROXY}"]`);
    assert.ok(entry, 'entry mounted');
    assert.match(entry.textContent, /Three Breaths shortcut/);
    const painted = [...entry.children];
    assert.ok(painted.length > 0);
    const obs = tracking.observers[0];
    assert.ok(obs, 'observer installed');

    // Consecutive syncs keep the very same child nodes.
    syncThreeBreathsHotkeySettingsEntry(doc);
    syncThreeBreathsHotkeySettingsEntry(doc);
    syncThreeBreathsHotkeySettingsEntry(doc);
    assert.deepEqual([...entry.children], painted);

    // Unrelated DOM churn elsewhere in the body: observer fires, entry untouched.
    const before = obs.deliveries;
    const noise = doc.createElement('div');
    doc.body.append(noise);
    noise.textContent = 'tick';
    await settle();
    doc.body.append(doc.createElement('span'));
    await settle();
    assert.ok(obs.deliveries > before, 'observer reacted to external mutations');
    assert.deepEqual([...entry.children], painted);

    // Bounded: deliveries settle instead of growing without end.
    const settled = obs.deliveries;
    await settle(200);
    assert.equal(obs.deliveries, settled);
    assert.ok(settled < 20, `observer deliveries bounded, got ${settled}`);

    // Locale change still repaints label + hint accurately.
    setLocale('ja', { persist: false });
    await settle();
    assert.match(entry.querySelector('.ft-pref-row__title').textContent, /三息のショートカット/);
    const jaHint = entry.querySelector('.ft-pref-row__hint');
    assert.ok(jaHint, 'hint rendered');
    assert.equal(jaHint.textContent, t('THREE_BREATHS_HOTKEY_MENU_HINT'));
    assert.equal(entry.getAttribute('aria-label'), t('THREE_BREATHS_HOTKEY_MENU_LABEL'));
    const jaPainted = [...entry.children];
    assert.notDeepEqual(jaPainted, painted);
    const afterJa = obs.deliveries;
    await settle(200);
    assert.equal(obs.deliveries, afterJa, 'no loop after locale repaint');
    syncThreeBreathsHotkeySettingsEntry(doc);
    assert.deepEqual([...entry.children], jaPainted);

    setLocale('en', { persist: false });
    await settle();
    assert.match(entry.querySelector('.ft-pref-row__title').textContent, /Three Breaths shortcut/);
    assert.equal(
      entry.querySelector('.ft-pref-row__hint').textContent,
      t('THREE_BREATHS_HOTKEY_MENU_HINT')
    );
  } finally {
    tracking.restore();
  }
});

test('regression #2785: repaints when children were cleared even if copy is unchanged', () => {
  const { doc } = env;
  const list = doc.createElement('div');
  list.append(
    prefRow(doc, 'sound', '', { li: false }),
    prefRow(doc, 'health-shortcut-log', 'idle-health-shortcut-log', { li: false })
  );
  doc.body.append(list);
  syncThreeBreathsHotkeySettingsEntry(doc);
  const entry = list.querySelector(`[data-proxy="${THREE_BREATHS_HOTKEY_ENTRY_PROXY}"]`);
  const text = entry.textContent;
  assert.ok(text.length > 0);
  entry.textContent = '';
  syncThreeBreathsHotkeySettingsEntry(doc);
  assert.equal(entry.textContent, text);
});
