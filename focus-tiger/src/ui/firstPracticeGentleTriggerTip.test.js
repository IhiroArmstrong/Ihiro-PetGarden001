/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T138-K1: first-practice closing tip (Three Breaths hotkey + optional .ics). */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, describe, it } from 'node:test';
import {
  FIRST_PRACTICE_TIP_CLASS,
  FIRST_PRACTICE_TIP_HOTKEY_LABEL,
  FIRST_PRACTICE_TIP_ICS_KEY,
  FIRST_PRACTICE_TIP_SAVED_KEY,
  FIRST_PRACTICE_TIP_SESSION_KEY,
  FIRST_PRACTICE_TIP_TEXT_KEY,
  createFirstPracticeGentleTriggerTip,
  exportFirstPracticeSitIcs,
  firstPracticeGentleTriggerTipCss,
  isFirstPracticeClosing,
  readExistingCompletedPracticeCount
} from './firstPracticeGentleTriggerTip.js';
import { JOURNEY_LOG_STORAGE_KEY } from '../core/journeyLogGate.js';
import { setLocale, t } from '../locales/i18n.js';
import { createSimpleSitUI } from './SimpleSitUI.js';

const slice = JSON.parse(
  readFileSync(new URL('../locales/slices/t138-k1-first-practice-hotkey-ics-tip.json', import.meta.url), 'utf8')
);

class FakeElement {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.listeners = new Map();
    this.className = '';
    this._text = '';
    this.hidden = false;
    this.focusCalls = 0;
  }
  get id() {
    return this.attributes.get('id') || '';
  }
  set id(v) {
    this.attributes.set('id', String(v));
  }
  get textContent() {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this.children.forEach((c) => (c.parentNode = null));
    this.children = [];
    this._text = v == null ? '' : String(v);
  }
  setAttribute(n, v) {
    this.attributes.set(n, String(v));
  }
  getAttribute(n) {
    return this.attributes.has(n) ? this.attributes.get(n) : null;
  }
  appendChild(n) {
    if (n.parentNode) n.remove();
    n.parentNode = this;
    this.children.push(n);
    return n;
  }
  append(...ns) {
    ns.forEach((n) => this.appendChild(n));
  }
  remove() {
    if (!this.parentNode) return;
    const i = this.parentNode.children.indexOf(this);
    if (i >= 0) this.parentNode.children.splice(i, 1);
    this.parentNode = null;
  }
  addEventListener(type, fn) {
    const l = this.listeners.get(type) || [];
    l.push(fn);
    this.listeners.set(type, l);
  }
  click() {
    for (const fn of [...(this.listeners.get('click') || [])]) fn.call(this, { type: 'click', target: this });
  }
  focus() {
    this.focusCalls += 1;
  }
  *descendants() {
    for (const c of this.children) {
      yield c;
      yield* c.descendants();
    }
  }
}

class FakeDocument extends FakeElement {
  constructor() {
    super(null, '#document');
    this.head = new FakeElement(this, 'head');
    this.body = new FakeElement(this, 'body');
  }
  createElement(tag) {
    return new FakeElement(this, tag);
  }
  getElementById(id) {
    for (const root of [this.head, this.body]) {
      if (root.id === id) return root;
      for (const n of root.descendants()) if (n.id === id) return n;
    }
    return null;
  }
}

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const writes = [];
  return {
    writes,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      writes.push(k);
      map.set(k, String(v));
    },
    removeItem: (k) => {
      writes.push(k);
      map.delete(k);
    }
  };
}

function journey(count) {
  const entries = Array.from({ length: count }, (_, i) => ({
    at: new Date(Date.UTC(2026, 11, 1 + i, 8)).toISOString(),
    minutes: 5,
    arrive: false,
    reflect: false
  }));
  return JSON.stringify({ entries });
}

function byClass(root, cls) {
  return [root, ...root.descendants()].find((n) => String(n.className).split(/\s+/).includes(cls)) ?? null;
}

afterEach(() => {
  try {
    setLocale('en', { persist: false });
  } catch {
    /* ignore */
  }
});

describe('T138-K1 isFirstPracticeClosing', () => {
  it('is true for a first practice (0 prior / 1 completed) and false for returning users', () => {
    assert.equal(isFirstPracticeClosing({ priorCompletedCount: 0 }), true);
    assert.equal(isFirstPracticeClosing({ completedCount: 1 }), true);
    assert.equal(isFirstPracticeClosing({ completedCount: 0 }), true);
    assert.equal(isFirstPracticeClosing({ priorCompletedCount: 1 }), false);
    assert.equal(isFirstPracticeClosing({ completedCount: 2 }), false);
    assert.equal(isFirstPracticeClosing({ completedCount: 7 }), false);
  });

  it('reads the existing journey log read-only when no count is passed', () => {
    const fresh = memoryStorage();
    assert.equal(isFirstPracticeClosing({ storage: fresh }), true);
    const returning = memoryStorage({ [JOURNEY_LOG_STORAGE_KEY]: journey(3) });
    assert.equal(isFirstPracticeClosing({ storage: returning }), false);
    assert.equal(readExistingCompletedPracticeCount(returning), 3);
    assert.deepEqual(fresh.writes, []);
    assert.deepEqual(returning.writes, []);
  });

  it('is safe when storage is missing or throwing, and writes nothing', () => {
    assert.equal(isFirstPracticeClosing({ storage: null }), true);
    const throwing = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('must not write');
      }
    };
    assert.equal(isFirstPracticeClosing({ storage: throwing }), true);
    assert.equal(isFirstPracticeClosing(), true);
    assert.equal(isFirstPracticeClosing(null), true);
  });

  it('hides the tip once this overlay already finished a sit in memory', () => {
    assert.equal(isFirstPracticeClosing({ priorCompletedCount: 0, priorSimpleSitCount: 1 }), false);
    assert.equal(isFirstPracticeClosing({ storage: memoryStorage(), priorSimpleSitCount: 0 }), true);
  });
});

describe('T138-K1 first-practice tip rendering', () => {
  it('returns null when it is not the first practice', () => {
    const doc = new FakeDocument();
    assert.equal(createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: false }), null);
    assert.equal(createFirstPracticeGentleTriggerTip({ doc, t }), null);
  });

  it('renders an inline single-line strip with the hotkey and a warm-cream .ics button, never focusing', () => {
    const doc = new FakeDocument();
    let exports = 0;
    const tip = createFirstPracticeGentleTriggerTip({
      doc,
      t,
      locale: 'en',
      isFirstPractice: true,
      onExportIcs: () => {
        exports += 1;
      }
    });
    assert.ok(tip);
    const root = tip.element;
    assert.equal(root.tagName, 'DIV');
    assert.equal(root.getAttribute('role'), 'note');
    assert.ok(String(root.className).includes(FIRST_PRACTICE_TIP_CLASS));
    const tags = [...root.descendants()].map((n) => n.tagName);
    assert.equal(tags.includes('DIALOG'), false);
    assert.equal(root.getAttribute('aria-modal'), null);
    const text = byClass(root, 'first-practice-gentle-tip-text');
    assert.ok(text.textContent.includes(FIRST_PRACTICE_TIP_HOTKEY_LABEL));
    assert.equal(text.textContent, 'Anytime you need three quiet breaths, press Cmd+Ctrl+Shift+B.');
    const button = byClass(root, 'first-practice-gentle-tip-ics');
    assert.equal(button.tagName, 'BUTTON');
    assert.equal(button.textContent, 'Add to calendar (.ics)');
    const status = byClass(root, 'first-practice-gentle-tip-status');
    assert.equal(status.textContent, '');
    button.click();
    assert.equal(exports, 1);
    assert.equal(status.textContent, 'Calendar invite saved');
    const focusCalls = [root, ...root.descendants()].reduce((n, el) => n + el.focusCalls, 0);
    assert.equal(focusCalls, 0);
    assert.match(firstPracticeGentleTriggerTipCss(), /background: rgba\(255, 252, 245, 0\.62\)/);
    assert.match(firstPracticeGentleTriggerTipCss(), /:lang\(ja\)/);
    assert.match(firstPracticeGentleTriggerTipCss(), /word-break: auto-phrase/);
    tip.setVisible(false);
    assert.equal(root.hidden, true);
    doc.body.appendChild(root);
    tip.destroy();
    assert.equal(root.parentNode, null);
  });

  it('does not claim saved when the export reports failure', () => {
    const doc = new FakeDocument();
    const tip = createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: true, onExportIcs: () => false });
    byClass(tip.element, 'first-practice-gentle-tip-ics').click();
    assert.equal(byClass(tip.element, 'first-practice-gentle-tip-status').textContent, '');
  });

  it('default export reuses the existing samatia-sit.ics reminder exporter without writing storage', () => {
    const doc = new FakeDocument();
    const storage = memoryStorage();
    const downloads = [];
    const ok = exportFirstPracticeSitIcs({
      document: doc,
      storage,
      translate: t,
      download: (opts) => downloads.push(opts)
    });
    assert.equal(ok, true);
    assert.equal(downloads.length, 1);
    assert.equal(downloads[0].filename, 'samatia-sit.ics');
    assert.match(downloads[0].body, /BEGIN:VCALENDAR/);
    assert.match(downloads[0].body, /BEGIN:VEVENT/);
    assert.match(downloads[0].body, /RRULE:FREQ=DAILY/);
    assert.deepEqual(storage.writes, []);

    const tip = createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: true, storage });
    // Default path goes through downloadTextFile; in this fake DOM it may fail
    // quietly, but it must never throw or write storage.
    byClass(tip.element, 'first-practice-gentle-tip-ics').click();
    assert.deepEqual(storage.writes, []);
  });
});

describe('T138-K1 copy', () => {
  it('ships EN / ZH / JA copy in its own slice', () => {
    assert.equal(slice.en[FIRST_PRACTICE_TIP_TEXT_KEY], 'Anytime you need three quiet breaths, press Cmd+Ctrl+Shift+B.');
    assert.equal(slice.en[FIRST_PRACTICE_TIP_ICS_KEY], 'Add to calendar (.ics)');
    assert.equal(slice.en[FIRST_PRACTICE_TIP_SAVED_KEY], 'Calendar invite saved');
    assert.equal(slice.zh[FIRST_PRACTICE_TIP_TEXT_KEY], '随时想缓一缓，按 Cmd+Ctrl+Shift+B 即可开启三息练习。');
    assert.equal(slice.zh[FIRST_PRACTICE_TIP_ICS_KEY], '加入日历（.ics）');
    assert.equal(slice.zh[FIRST_PRACTICE_TIP_SAVED_KEY], '已保存日历提醒');
    assert.equal(slice.ja[FIRST_PRACTICE_TIP_TEXT_KEY], 'ひと息つきたいときは、いつでも Cmd+Ctrl+Shift+B で三呼吸できます。');
    assert.equal(slice.ja[FIRST_PRACTICE_TIP_ICS_KEY], 'カレンダーに追加（.ics）');
    assert.equal(slice.ja[FIRST_PRACTICE_TIP_SAVED_KEY], 'カレンダー予定を保存しました');
    for (const loc of ['en', 'zh', 'ja']) {
      assert.deepEqual(Object.keys(slice[loc]).sort(), Object.keys(slice.en).sort());
      assert.ok(slice[loc][FIRST_PRACTICE_TIP_TEXT_KEY].includes('Cmd+Ctrl+Shift+B'));
    }
  });

  it('resolves the slice through the merged dictionaries in EN and JA', () => {
    setLocale('en', { persist: false });
    assert.equal(t(FIRST_PRACTICE_TIP_TEXT_KEY), slice.en[FIRST_PRACTICE_TIP_TEXT_KEY]);
    setLocale('ja', { persist: false });
    assert.equal(t(FIRST_PRACTICE_TIP_ICS_KEY), slice.ja[FIRST_PRACTICE_TIP_ICS_KEY]);
    const doc = new FakeDocument();
    const tip = createFirstPracticeGentleTriggerTip({ doc, t, locale: 'ja', isFirstPractice: true });
    assert.equal(tip.element.getAttribute('lang'), 'ja');
    assert.equal(byClass(tip.element, 'first-practice-gentle-tip-text').textContent, slice.ja[FIRST_PRACTICE_TIP_TEXT_KEY]);
  });

  it('keeps English free of religious wording', () => {
    const joined = Object.values(slice.en).join(' ');
    assert.doesNotMatch(joined, /\b(god|pray|prayer|sacred|divine|spirit|soul|zen|buddh|meditat)/i);
  });
});

function menubarBridge({ supported = true, openAtLogin = false, saveOk = true } = {}) {
  const calls = { get: 0, set: [] };
  let on = openAtLogin;
  return {
    calls,
    getLoginItem: async () => {
      calls.get += 1;
      return { supported, openAtLogin: on };
    },
    setLoginItem: async (payload) => {
      calls.set.push(payload);
      if (saveOk) on = payload?.openAtLogin === true;
      return { supported, openAtLogin: on, saved: saveOk };
    }
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('T143 first-practice menu-bar resident opt-in', () => {
  it('offers the opt-in only after the bridge reports supported and off, and never enables on mount', async () => {
    const doc = new FakeDocument();
    const bridge = menubarBridge();
    const storage = memoryStorage();
    const tip = createFirstPracticeGentleTriggerTip({ doc, t, locale: 'en', isFirstPractice: true, storage, ...bridge });
    const guide = byClass(tip.element, 'first-practice-menubar-guide');
    assert.ok(guide);
    await tip.menubarReady;
    assert.equal(guide.hidden, false);
    assert.equal(bridge.calls.get, 1);
    assert.deepEqual(bridge.calls.set, []);
    assert.equal(byClass(guide, 'first-practice-menubar-guide-text').textContent, 'Keep Samatia quietly in the menu bar, so a one-tap pause is nearby between work.');
    assert.equal(byClass(guide, 'first-practice-menubar-guide-enable').textContent, 'Keep in menu bar');
    assert.equal(byClass(guide, 'first-practice-menubar-guide-skip').textContent, 'Not now');
    assert.equal(tip.element.getAttribute('role'), 'note');
    assert.deepEqual(storage.writes, []);
    assert.match(firstPracticeGentleTriggerTipCss(), /first-practice-menubar-guide-enable[\s\S]*rgba\(255, 252, 245, 0\.62\)/);
  });

  it('enables the login item only on explicit click and confirms inline', async () => {
    const doc = new FakeDocument();
    const bridge = menubarBridge();
    const storage = memoryStorage();
    const tip = createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: true, storage, ...bridge });
    await tip.menubarReady;
    byClass(tip.element, 'first-practice-menubar-guide-enable').click();
    await flush();
    await flush();
    assert.deepEqual(bridge.calls.set, [{ openAtLogin: true }]);
    const guide = byClass(tip.element, 'first-practice-menubar-guide');
    assert.equal(guide.hidden, false);
    assert.equal(byClass(guide, 'first-practice-menubar-guide-status').textContent, 'Samatia will open at login and stay in the menu bar.');
    assert.equal(byClass(guide, 'first-practice-menubar-guide-enable').hidden, true);
    assert.equal(byClass(guide, 'first-practice-menubar-guide-skip').hidden, true);
    const focusCalls = [tip.element, ...tip.element.descendants()].reduce((n, el) => n + el.focusCalls, 0);
    assert.equal(focusCalls, 0);
    assert.deepEqual(storage.writes, []);
  });

  it('does not claim enabled when saving fails', async () => {
    const doc = new FakeDocument();
    const bridge = menubarBridge({ saveOk: false });
    const tip = createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: true, ...bridge });
    await tip.menubarReady;
    byClass(tip.element, 'first-practice-menubar-guide-enable').click();
    await flush();
    await flush();
    assert.equal(byClass(tip.element, 'first-practice-menubar-guide-status').textContent, '');
    assert.equal(byClass(tip.element, 'first-practice-menubar-guide-enable').hidden, false);
  });

  it('"Not now" hides the offer in memory without enabling or writing storage', async () => {
    const doc = new FakeDocument();
    const bridge = menubarBridge();
    const storage = memoryStorage();
    const tip = createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: true, storage, ...bridge });
    await tip.menubarReady;
    byClass(tip.element, 'first-practice-menubar-guide-skip').click();
    assert.equal(byClass(tip.element, 'first-practice-menubar-guide').hidden, true);
    tip.update({ locale: 'ja' });
    assert.equal(byClass(tip.element, 'first-practice-menubar-guide').hidden, true);
    assert.deepEqual(bridge.calls.set, []);
    assert.deepEqual(storage.writes, []);
    // The T138-K1 hotkey line and .ics button stay intact.
    assert.ok(byClass(tip.element, 'first-practice-gentle-tip-text').textContent.includes('Cmd+Ctrl+Shift+B'));
    assert.ok(byClass(tip.element, 'first-practice-gentle-tip-ics'));
  });

  it('omits the offer on Web (no bridge), when already enabled, or when unsupported', async () => {
    const prev = globalThis.focusTigerDesktop;
    try {
      delete globalThis.focusTigerDesktop;
      const doc = new FakeDocument();
      const web = createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: true });
      await web.menubarReady;
      assert.equal(byClass(web.element, 'first-practice-menubar-guide').hidden, true);

      const already = menubarBridge({ openAtLogin: true });
      const on = createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: true, ...already });
      await on.menubarReady;
      assert.equal(byClass(on.element, 'first-practice-menubar-guide').hidden, true);
      assert.deepEqual(already.calls.set, []);

      const unsupported = menubarBridge({ supported: false });
      const off = createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: true, ...unsupported });
      await off.menubarReady;
      assert.equal(byClass(off.element, 'first-practice-menubar-guide').hidden, true);

      const throwing = createFirstPracticeGentleTriggerTip({
        doc,
        t,
        isFirstPractice: true,
        getLoginItem: async () => {
          throw new Error('ipc unavailable');
        },
        setLoginItem: async () => ({})
      });
      await throwing.menubarReady;
      assert.equal(byClass(throwing.element, 'first-practice-menubar-guide').hidden, true);
    } finally {
      if (prev !== undefined) globalThis.focusTigerDesktop = prev;
    }
  });

  it('uses window.focusTigerDesktop when no bridge is injected, and reads JA copy', async () => {
    const prev = globalThis.focusTigerDesktop;
    const bridge = menubarBridge();
    globalThis.focusTigerDesktop = { getLoginItem: bridge.getLoginItem, setLoginItem: bridge.setLoginItem };
    try {
      setLocale('ja', { persist: false });
      const doc = new FakeDocument();
      const tip = createFirstPracticeGentleTriggerTip({ doc, t, locale: 'ja', isFirstPractice: true });
      await tip.menubarReady;
      const guide = byClass(tip.element, 'first-practice-menubar-guide');
      assert.equal(guide.hidden, false);
      assert.equal(byClass(guide, 'first-practice-menubar-guide-enable').textContent, 'メニューバーに置く');
      assert.equal(byClass(guide, 'first-practice-menubar-guide-skip').textContent, '今はしない');
    } finally {
      if (prev === undefined) delete globalThis.focusTigerDesktop;
      else globalThis.focusTigerDesktop = prev;
    }
  });
});

describe('T138-K1 first-practice tip across a session refresh', () => {
  const keys = ['sessionStorage', 'localStorage'];
  let savedGlobals = new Map();

  function install(session) {
    savedGlobals = new Map(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
    const local = memoryStorage();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: local });
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      writable: true,
      value: session
    });
    return local;
  }

  afterEach(() => {
    for (const [k, d] of savedGlobals) {
      if (d) Object.defineProperty(globalThis, k, d);
      else delete globalThis[k];
    }
    savedGlobals = new Map();
  });

  class SitElement extends FakeElement {
    constructor(doc, tag) {
      super(doc, tag);
      this.dataset = {};
      this.style = {};
      const classes = new Set();
      this.classList = {
        add: (...c) => c.forEach((c1) => classes.add(c1)),
        remove: (...c) => c.forEach((c1) => classes.delete(c1)),
        contains: (c1) => classes.has(c1),
        toggle: (c1, force) => {
          const on = force === undefined ? !classes.has(c1) : Boolean(force);
          if (on) classes.add(c1);
          else classes.delete(c1);
          return on;
        }
      };
    }
    removeAttribute(n) {
      this.attributes.delete(n);
    }
    hasAttribute(n) {
      return this.attributes.has(n);
    }
    replaceChildren(...nodes) {
      this.children.forEach((n) => (n.parentNode = null));
      this.children = [];
      this.append(...nodes);
    }
  }

  class SitDocument extends FakeDocument {
    createElement(tag) {
      return new SitElement(this, tag);
    }
  }

  function openSit(storage, extra = {}) {
    const doc = new SitDocument();
    const win = {
      matchMedia: () => ({ matches: false }),
      addEventListener() {},
      removeEventListener() {}
    };
    const ui = createSimpleSitUI({
      document: doc,
      window: win,
      speak: () => false,
      setIntervalFn: () => 1,
      clearIntervalFn: () => {},
      storage,
      ...extra
    });
    ui.open();
    const root = ui.getRoot();
    const primary = () => byClass(root, 'simple-sit-primary');
    return {
      ui,
      root,
      toClosing() {
        primary().click();
        for (let i = 0; i < 4; i += 1) primary().click();
        assert.equal(ui.getState().stepId, 'closing');
      },
      finish: () => primary().click(),
      tip: () => byClass(root, 'first-practice-gentle-tip')
    };
  }

  it('shows the tip before completion is reported and keeps the current view stable', () => {
    const session = memoryStorage();
    const local = install(session);
    const journeyStorage = memoryStorage();
    const seenAtComplete = [];
    let sit;
    sit = openSit(journeyStorage, {
      onComplete: () => {
        seenAtComplete.push({
          visible: Boolean(sit.tip()) && sit.tip().hidden === false,
          session: session.getItem(FIRST_PRACTICE_TIP_SESSION_KEY)
        });
      }
    });
    try {
      assert.equal(sit.tip(), null);
      assert.deepEqual(session.writes, []);
      sit.toClosing();
      const tip = sit.tip();
      assert.ok(tip);
      assert.equal(sit.ui.getState().completed, false);
      assert.deepEqual(session.writes, [FIRST_PRACTICE_TIP_SESSION_KEY]);

      byClass(sit.root, 'simple-sit-secondary').click();
      assert.equal(sit.tip().hidden, true);
      byClass(sit.root, 'simple-sit-primary').click();
      assert.equal(sit.tip(), tip);
      assert.equal(tip.hidden, false);

      sit.finish();
      assert.equal(sit.ui.getState().completed, true);
      assert.deepEqual(seenAtComplete, [{ visible: true, session: '1' }]);
      assert.equal(sit.tip(), tip);
      assert.equal(tip.hidden, false);
      assert.deepEqual(session.writes, [FIRST_PRACTICE_TIP_SESSION_KEY]);
      assert.deepEqual(journeyStorage.writes, []);
      assert.equal(local.getItem(FIRST_PRACTICE_TIP_SESSION_KEY), null);
    } finally {
      sit.ui.destroy();
    }
  });

  it('does not show again after a refresh while the journey log is still empty', async () => {
    const session = memoryStorage();
    install(session);
    const journeyStorage = memoryStorage();
    const first = openSit(journeyStorage);
    first.toClosing();
    first.finish();
    assert.ok(first.tip());
    first.ui.destroy();

    // A refreshed page creates new overlays and reloads modules; sessionStorage survives.
    const reloaded = await import('./firstPracticeGentleTriggerTip.js?session-refresh=1');
    assert.equal(reloaded.isFirstPracticeClosing({ storage: journeyStorage }), true);
    assert.equal(
      reloaded.createFirstPracticeGentleTriggerTip({ doc: new FakeDocument(), t, isFirstPractice: true }),
      null
    );
    const next = openSit(journeyStorage);
    try {
      next.toClosing();
      assert.equal(next.tip(), null);
      next.finish();
      assert.equal(next.tip(), null);
    } finally {
      next.ui.destroy();
    }

    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      writable: true,
      value: memoryStorage()
    });
    const newSession = openSit(journeyStorage);
    try {
      newSession.toClosing();
      assert.ok(newSession.tip(), 'a new browser session keeps the existing first-practice behavior');
    } finally {
      newSession.ui.destroy();
    }
  });

  it('remembers a closing view even if the user refreshes before finishing it', () => {
    install(memoryStorage());
    const journeyStorage = memoryStorage();
    const first = openSit(journeyStorage);
    first.toClosing();
    assert.ok(first.tip());
    assert.equal(first.ui.getState().completed, false);
    first.ui.destroy();

    const next = openSit(journeyStorage);
    try {
      next.toClosing();
      assert.equal(next.tip(), null);
    } finally {
      next.ui.destroy();
    }
  });

  it('does not record anything when the tip is not shown', () => {
    const session = memoryStorage();
    install(session);
    const doc = new FakeDocument();
    assert.equal(createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: false }), null);
    const early = openSit(memoryStorage());
    early.ui.destroy();
    const returning = openSit(memoryStorage(), { priorCompletedCount: 2 });
    try {
      returning.toClosing();
      assert.equal(returning.tip(), null);
    } finally {
      returning.ui.destroy();
    }
    assert.deepEqual(session.writes, []);
  });

  it('still shows the first tip when session storage is blocked', () => {
    install({
      getItem() {
        throw new Error('blocked read');
      },
      setItem() {
        throw new Error('blocked write');
      }
    });
    const doc = new FakeDocument();
    assert.ok(createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: true }));

    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      }
    });
    assert.ok(createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: true }));
  });

  it('uses a session-only key outside the registered local-state key pattern', () => {
    assert.doesNotMatch(FIRST_PRACTICE_TIP_SESSION_KEY, /^focus-tiger\.[a-z0-9.-]+\.v1$/);
  });
});
