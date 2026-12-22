/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 8 — direct unit tests for
 * seasonal/bootSeasonalThemeChrome.js (UJ-39 声音与氛围：音符/Sound 面板、开始
 * 结束铃、夜间略暗、氛围层，P1；F-092 节庆气色 / F-093–F-096 节日氛围).
 *
 * bootSeasonalThemeChrome is the main.js entry that resolves the active
 * Seasonal Theme from the live clock (?mockDate QA), language region,
 * entitlement and ?seasonal= harness, then pushes it into SeasonalThemeChromeUI
 * and exposes sync / getActive / dispose. Runs under node:test with a minimal
 * DOM shim (no jsdom in this repo, no Vite, no browser).
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

// ---------------------------------------------------------------- DOM shim
class ClassList {
  constructor() { this._s = new Set(); }
  add(...c) { c.forEach((x) => this._s.add(x)); }
  remove(...c) { c.forEach((x) => this._s.delete(x)); }
  contains(c) { return this._s.has(c); }
  toggle(c, force) {
    const on = force === undefined ? !this.contains(c) : Boolean(force);
    if (on) this.add(c); else this.remove(c);
    return on;
  }
}

class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this._doc = doc;
    this.children = [];
    this.parent = null;
    this.attributes = {};
    this.dataset = {};
    this.style = {};
    this._classList = new ClassList();
    this.className = '';
    this.listeners = {};
    this.textContent = '';
    this.id = '';
    this.isConnected = true;
  }
  setAttribute(k, v) {
    this.attributes[k] = String(v);
    if (k === 'id') this.id = String(v);
  }
  getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; }
  removeAttribute(k) {
    delete this.attributes[k];
    if (k === 'id') this.id = '';
  }
  appendChild(c) { c.parent = this; this.children.push(c); return c; }
  append(...cs) { cs.forEach((c) => this.appendChild(c)); }
  remove() {
    if (this.parent) {
      this.parent.children = this.parent.children.filter((c) => c !== this);
      this.parent = null;
    }
    this.isConnected = false;
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  click() {
    for (const fn of this.listeners.click || []) fn({ preventDefault() {}, stopPropagation() {}, target: this });
  }
  getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0 }; }
  get classList() {
    const cl = this._classList;
    const sync = () => { this._cn = [...cl._s].join(' '); };
    return {
      add: (...c) => { cl.add(...c); sync(); },
      remove: (...c) => { cl.remove(...c); sync(); },
      contains: (c) => cl.contains(c),
      toggle: (c, f) => { const r = cl.toggle(c, f); sync(); return r; }
    };
  }
  set className(v) {
    this._cn = String(v);
    this._classList = new ClassList();
    this._classList.add(...String(v).split(/\s+/).filter(Boolean));
  }
  get className() { return this._cn || ''; }
  descendants() {
    const out = [];
    for (const c of this.children) { out.push(c); out.push(...c.descendants()); }
    return out;
  }
  querySelector(sel) {
    const cls = sel.startsWith('.') ? sel.slice(1) : null;
    return this.descendants().find((d) => (cls ? d.classList.contains(cls) : d.tagName === sel.toUpperCase())) || null;
  }
}

function makeDocument() {
  const doc = {
    documentElement: null,
    head: null,
    body: null,
    createElement(tag) { return new El(tag, doc); },
    getElementById(id) {
      const all = [doc.documentElement, ...doc.documentElement.descendants()];
      return all.find((e) => e.id === id) || null;
    }
  };
  doc.documentElement = new El('html', doc);
  doc.documentElement.dataset = {};
  doc.head = doc.documentElement.appendChild(new El('head', doc));
  doc.body = doc.documentElement.appendChild(new El('body', doc));
  return doc;
}

class FakeMutationObserver {
  static instances = [];
  constructor(cb) { this.cb = cb; this.disconnected = false; FakeMutationObserver.instances.push(this); }
  observe() {}
  disconnect() { this.disconnected = true; }
}

const saved = {};
function installDom() {
  for (const k of ['document', 'window', 'MutationObserver']) saved[k] = globalThis[k];
  const doc = makeDocument();
  const winListeners = {};
  const win = {
    innerWidth: 1440,
    setTimeout: (...a) => setTimeout(...a),
    clearTimeout: (...a) => clearTimeout(...a),
    addEventListener(type, fn) { (winListeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) {
      winListeners[type] = (winListeners[type] || []).filter((f) => f !== fn);
    },
    listeners: winListeners
  };
  globalThis.document = doc;
  globalThis.window = win;
  globalThis.MutationObserver = FakeMutationObserver;
  return { doc, win };
}
function restoreDom() {
  for (const k of ['document', 'window', 'MutationObserver']) {
    if (saved[k] === undefined) delete globalThis[k];
    else globalThis[k] = saved[k];
  }
}

function memoryStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    _map: m
  };
}

const ENTITLED_CACHE = JSON.stringify({
  lifetime: { active: false, unlockedAt: null, itemId: null, via: null },
  subscription: {
    active: true,
    periodEndsAt: '2099-01-01T00:00:00.000Z',
    lastVerifiedAt: '2026-12-01T00:00:00.000Z',
    planId: 'mock',
    via: 'mock'
  }
});
const entitledStorage = (extra = {}) =>
  memoryStorage({ 'focus-tiger.entitlement-cache.v1': ENTITLED_CACHE, ...extra });

let bootSeasonalThemeChrome;
let env;

beforeEach(async () => {
  env = installDom();
  ({ bootSeasonalThemeChrome } = await import('./bootSeasonalThemeChrome.js'));
});

afterEach(async () => {
  // Let the whisper fade-out timer (window.setTimeout) run before the DOM shim goes away.
  await new Promise((r) => setTimeout(r, 450));
  restoreDom();
});

function mount(opts = {}) {
  const appEl = env.doc.body.appendChild(env.doc.createElement('div'));
  appEl.id = 'app';
  const overlayEl = env.doc.body.appendChild(env.doc.createElement('div'));
  overlayEl.id = 'ui-overlay';
  const merged = { appEl, overlayEl, language: 'en-US', search: '', ...opts };
  for (const k of ['language', 'search', 'storage']) if (k in opts && opts[k] === undefined) delete merged[k];
  const boot = bootSeasonalThemeChrome(merged);
  return { appEl, overlayEl, boot };
}

const wash = (appEl) => appEl.descendants().find((e) => e.id === 'seasonal-theme-wash') || null;
const whisper = (overlayEl) => overlayEl.descendants().find((e) => e.id === 'seasonal-theme-whisper') || null;

describe('bootSeasonalThemeChrome · active season', () => {
  it('entitled user inside the Christmas window → active theme, wash + root attribute', () => {
    const { appEl, boot } = mount({ storage: entitledStorage(), search: '?mockDate=2026-12-20' });
    const active = boot.getActive();
    assert.equal(active?.seasonId, 'christmas');
    assert.equal(active.anchorDateIso, '2026-12-25');
    assert.equal(appEl.getAttribute('data-seasonal-theme'), 'christmas');
    assert.equal(env.doc.documentElement.dataset.seasonalTheme, 'christmas');
    assert.ok(wash(appEl), 'wash mounted');
    assert.equal(wash(appEl).dataset.background, 'winter-quiet-wash');
    boot.dispose();
  });

  it('entitled user outside any seasonal window → null, nothing mounted', () => {
    const { appEl, overlayEl, boot } = mount({ storage: entitledStorage(), search: '?mockDate=2026-07-01' });
    assert.equal(boot.getActive(), null);
    assert.equal(appEl.getAttribute('data-seasonal-theme'), null);
    assert.equal(wash(appEl), null);
    assert.equal(whisper(overlayEl), null);
    boot.dispose();
  });

  it('free (not entitled) user in the Christmas window → null', () => {
    const { appEl, boot } = mount({ storage: memoryStorage(), search: '?mockDate=2026-12-20' });
    assert.equal(boot.getActive(), null);
    assert.equal(wash(appEl), null);
    boot.dispose();
  });

  it('null storage → treated as free, no throw', () => {
    const { boot } = mount({ storage: null, search: '?mockDate=2026-12-20' });
    assert.equal(boot.getActive(), null);
    boot.dispose();
  });

  it('malformed mockDate falls back to the real clock without throwing', () => {
    const { boot } = mount({ storage: entitledStorage(), search: '?mockDate=not-a-date' });
    const active = boot.getActive();
    assert.ok(active === null || typeof active.seasonId === 'string');
    boot.dispose();
  });

  it('language region is accepted (ja-JP / en_GB / empty) without throwing', () => {
    for (const language of ['ja-JP', 'en_GB', '', undefined]) {
      const { boot } = mount({ storage: entitledStorage(), search: '?mockDate=2026-12-20', language });
      assert.equal(boot.getActive()?.seasonId, 'christmas', String(language));
      boot.dispose();
    }
  });
});

describe('bootSeasonalThemeChrome · sync / busy', () => {
  it('idle boot shows the once-per-day seasonal line and marks it shown', () => {
    const storage = entitledStorage();
    const { overlayEl, boot } = mount({ storage, search: '?mockDate=2026-12-20' });
    const w = whisper(overlayEl);
    assert.ok(w, 'whisper mounted');
    const text = w.querySelector('.seasonal-theme-whisper__text');
    assert.ok(text, 'whisper text span');
    assert.ok(text.textContent.length > 0);
    assert.ok(storage.getItem('focus-tiger.seasonal-whisper.v1'));
    boot.dispose();
  });

  it('busy boot mounts the wash but holds back the seasonal line', () => {
    const storage = entitledStorage();
    const { appEl, overlayEl, boot } = mount({ storage, search: '?mockDate=2026-12-20', isBusy: () => true });
    assert.ok(wash(appEl));
    assert.equal(whisper(overlayEl), null);
    assert.equal(storage.getItem('focus-tiger.seasonal-whisper.v1'), null);
    boot.dispose();
  });

  it('sync after busy clears → line appears; sync is idempotent for the wash', () => {
    let busy = true;
    const { appEl, overlayEl, boot } = mount({
      storage: entitledStorage(),
      search: '?mockDate=2026-12-20',
      isBusy: () => busy
    });
    assert.equal(whisper(overlayEl), null);
    busy = false;
    boot.sync();
    assert.ok(whisper(overlayEl));
    boot.sync();
    assert.equal(appEl.descendants().filter((e) => e.id === 'seasonal-theme-wash').length, 1);
    boot.dispose();
  });

  it('sync re-resolves entitlement live: losing entitlement clears the chrome', () => {
    const storage = entitledStorage();
    const { appEl, boot } = mount({ storage, search: '?mockDate=2026-12-20' });
    assert.equal(boot.getActive()?.seasonId, 'christmas');
    storage.removeItem('focus-tiger.entitlement-cache.v1');
    boot.sync();
    assert.equal(boot.getActive(), null);
    assert.equal(appEl.getAttribute('data-seasonal-theme'), null);
    assert.equal('seasonalTheme' in env.doc.documentElement.dataset, false);
    assert.equal(wash(appEl), null);
    boot.dispose();
  });

  it('sync picks up entitlement gained after boot', () => {
    const storage = memoryStorage();
    const { boot } = mount({ storage, search: '?mockDate=2026-12-20' });
    assert.equal(boot.getActive(), null);
    storage.setItem('focus-tiger.entitlement-cache.v1', ENTITLED_CACHE);
    boot.sync();
    assert.equal(boot.getActive()?.seasonId, 'christmas');
    boot.dispose();
  });
});

describe('bootSeasonalThemeChrome · dispose', () => {
  it('dispose removes wash, line and root attribute', () => {
    const { appEl, overlayEl, boot } = mount({ storage: entitledStorage(), search: '?mockDate=2026-12-20' });
    assert.ok(wash(appEl));
    boot.dispose();
    assert.equal(wash(appEl), null);
    assert.equal(whisper(overlayEl), null);
    assert.equal(appEl.getAttribute('data-seasonal-theme'), null);
    assert.equal('seasonalTheme' in env.doc.documentElement.dataset, false);
  });

  it('dispose is idempotent and getActive keeps the last resolved theme', () => {
    const { boot } = mount({ storage: entitledStorage(), search: '?mockDate=2026-12-20' });
    boot.dispose();
    assert.doesNotThrow(() => boot.dispose());
    assert.equal(boot.getActive()?.seasonId, 'christmas');
  });
});

describe('bootSeasonalThemeChrome · defaults', () => {
  it('omitted storage / search / language / isBusy use defaults without throwing', () => {
    const appEl = env.doc.body.appendChild(env.doc.createElement('div'));
    const overlayEl = env.doc.body.appendChild(env.doc.createElement('div'));
    const boot = bootSeasonalThemeChrome({ appEl, overlayEl });
    const active = boot.getActive();
    assert.ok(active === null || typeof active.seasonId === 'string');
    boot.dispose();
  });

  it('called with no arguments does not throw', () => {
    const boot = bootSeasonalThemeChrome();
    assert.equal(typeof boot.sync, 'function');
    boot.dispose();
  });

  it('omitted search reads location.search (mockDate) when location exists', () => {
    const savedLoc = globalThis.location;
    globalThis.location = { search: '?mockDate=2026-12-20' };
    try {
      const dec = mount({ storage: entitledStorage(), search: undefined });
      assert.equal(dec.boot.getActive()?.seasonId, 'christmas');
      dec.boot.dispose();
      globalThis.location = { search: '?mockDate=2026-07-01' };
      const jul = mount({ storage: entitledStorage(), search: undefined });
      assert.equal(jul.boot.getActive(), null);
      jul.boot.dispose();
    } finally {
      if (savedLoc === undefined) delete globalThis.location; else globalThis.location = savedLoc;
    }
  });

  it('omitted storage defaults to null (no entitlement), even if global localStorage is entitled', () => {
    const savedLs = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    globalThis.localStorage = entitledStorage();
    try {
      const { boot } = mount({ search: '?mockDate=2026-12-20', storage: undefined });
      assert.equal(boot.getActive(), null);
      boot.dispose();
    } finally {
      if (savedLs) Object.defineProperty(globalThis, 'localStorage', savedLs);
      else delete globalThis.localStorage;
    }
  });

  it('omitted language reads navigator.language; absent navigator falls back to empty', () => {
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    try {
      const a = mount({ storage: entitledStorage(), search: '?mockDate=2026-12-20', language: undefined });
      assert.equal(a.boot.getActive()?.seasonId, 'christmas');
      a.boot.dispose();
      Object.defineProperty(globalThis, 'navigator', { value: undefined, configurable: true });
      const b = mount({ storage: entitledStorage(), search: '?mockDate=2026-12-20', language: undefined });
      assert.equal(b.boot.getActive()?.seasonId, 'christmas');
      b.boot.dispose();
    } finally {
      if (desc) Object.defineProperty(globalThis, 'navigator', desc);
    }
  });
});
