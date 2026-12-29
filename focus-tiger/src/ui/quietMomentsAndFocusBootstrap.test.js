/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  getSharedQuietMomentsStore,
  getSharedFocusCompanionStore,
  subscribeSharedQuietMomentsAndFocusStores,
  resetSharedQuietMomentsAndFocusStoresForTests
} from '../core/quietMomentsAndFocusSharedStores.js';
import {
  mountQuietNudgeAndMacFocusCards,
  getPreferencesQuietMomentsStore,
  getPreferencesFocusCompanionStore
} from './preferencesQuietNudgeAndMacFocusMount.js';
import { mountQuietMomentsAndFocusRuntime } from '../boot/boot-quiet-moments-and-focus-runtime.js';
import { createQuietMomentsStore } from '../core/quietMoments/quietMomentsStore.js';
import {
  mountQuietMomentsAndFocusBootstrap,
  openPracticeThroughFormalEntry
} from './quietMomentsAndFocusBootstrap.js';

const ROOT = 'quiet-moments-and-focus-toast';

function memoryStorage() {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); }
  };
}

class Target {
  constructor() { this.listeners = new Map(); }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
  }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) {
    for (const fn of [...(this.listeners.get(type(event)) || [])]) fn(event);
    return true;
  }
  emit(type, event = {}) {
    for (const fn of [...(this.listeners.get(type) || [])]) fn({ type, target: this, ...event });
  }
  count() { let n = 0; for (const s of this.listeners.values()) n += s.size; return n; }
}
function type(event) { return event?.type; }

class El extends Target {
  constructor(tag, doc) {
    super();
    this.tagName = String(tag).toUpperCase();
    this.nodeType = 1;
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.style = {};
    this.className = '';
    this.id = '';
    this.hidden = false;
    this.disabled = false;
    this.dataset = {};
    this.classes = new Set();
    this.classList = { contains: (c) => this.classes.has(c) };
    this._text = '';
    this.clicks = 0;
  }
  set textContent(v) { for (const c of this.children) c.parentNode = null; this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(' '); }
  set innerHTML(_v) { throw new Error('innerHTML must not be used'); }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  appendChild(c) { c.remove(); c.parentNode = this; this.children.push(c); return c; }
  append(...n) { for (const c of n) this.appendChild(c); }
  insertBefore(c, ref) {
    c.remove();
    const i = this.children.indexOf(ref);
    c.parentNode = this;
    if (i < 0) this.children.push(c); else this.children.splice(i, 0, c);
    return c;
  }
  removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; return c; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  descendants() { return this.children.flatMap((c) => [c, ...c.descendants()]); }
  contains(el) { return el === this || this.descendants().includes(el); }
  matches(sel) {
    return sel.split(',').map((s) => s.trim()).some((s) => {
      const m = /^\[data-testid="([^"]+)"\]$/.exec(s);
      if (m) return this.getAttribute('data-testid') === m[1];
      if (s.startsWith('#')) return this.id === s.slice(1);
      return false;
    });
  }
  closest(sel) {
    let n = this;
    while (n) {
      if (typeof n.matches === 'function' && n.matches(sel)) return n;
      n = n.parentNode;
    }
    return null;
  }
  querySelector(sel) { return this.descendants().find((c) => c.matches(sel)) || null; }
  querySelectorAll(sel) { return this.descendants().filter((c) => c.matches(sel)); }
  click() {
    this.clicks += 1;
    const event = { type: 'click', target: this };
    // Capture phase on the document, then the target's own listeners.
    for (const fn of [...(this.ownerDocument?.listeners.get('click') || [])]) fn(event);
    for (const fn of [...(this.listeners.get('click') || [])]) fn(event);
  }
  focus() {}
}

function makeEnv({ reducedMotion = false } = {}) {
  const win = new Target();
  win.setTimeout = (fn) => setTimeout(fn, 0);
  win.clearTimeout = (id) => clearTimeout(id);
  win.matchMedia = () => ({ matches: reducedMotion });
  const doc = new Target();
  doc.createElement = (tag) => new El(tag, doc);
  doc.documentElement = doc.createElement('html');
  doc.documentElement.setAttribute('lang', 'en');
  doc.body = doc.createElement('body');
  doc.activeElement = null;
  doc.defaultView = win;
  win.document = doc;
  doc.getElementById = (id) => [doc.body, ...doc.body.descendants()].find((e) => e.id === id) || null;
  const begin = doc.createElement('button');
  begin.id = 'ft-home-begin-practice';
  doc.body.appendChild(begin);
  const sit = doc.createElement('button');
  sit.id = 'btn-focus';
  doc.body.appendChild(sit);
  const card = () => doc.body.children.find((c) => c.getAttribute('data-testid') === ROOT) || null;
  const part = (name) => {
    const c = card();
    return c ? c.descendants().find((e) => e.getAttribute('data-testid') === ROOT + '-' + name) || null : null;
  };
  return { win, doc, begin, sit, card, part };
}

function freshShared(storage) {
  resetSharedQuietMomentsAndFocusStoresForTests();
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage');
  const prev = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  return () => {
    resetSharedQuietMomentsAndFocusStoresForTests();
    if (had) Object.defineProperty(globalThis, 'localStorage', { value: prev, configurable: true, writable: true });
    else delete globalThis.localStorage;
  };
}

test('preferences default stores are the shared persistent stores; injected stores still win', (t) => {
  const storage = memoryStorage();
  t.after(freshShared(storage));
  assert.equal(getPreferencesQuietMomentsStore(), getSharedQuietMomentsStore());
  assert.equal(getPreferencesFocusCompanionStore(), getSharedFocusCompanionStore());

  const { doc } = makeEnv();
  const sheet = doc.createElement('div');
  doc.body.appendChild(sheet);
  const custom = createQuietMomentsStore();
  const handle = mountQuietNudgeAndMacFocusCards({ container: sheet, doc, locale: 'en', quietMomentsStore: custom });
  assert.ok(handle);
  const toggle = sheet.querySelector('[data-moment="beforeWork"]')?.querySelector('[data-action="toggle"]');
  if (toggle) {
    const before = custom.getState().moments.beforeWork.enabled;
    toggle.click();
    assert.equal(custom.getState().moments.beforeWork.enabled, !before);
  }
  handle.destroy();
});

test('runtime bridges default to the same shared stores as Preferences', (t) => {
  t.after(freshShared(memoryStorage()));
  const { win } = makeEnv();
  const runtime = mountQuietMomentsAndFocusRuntime({
    window: win,
    quietMoments: { autoStart: false },
    appleFocus: { autoStart: false }
  });
  assert.equal(runtime.quietMoments.store, getSharedQuietMomentsStore());
  assert.equal(runtime.appleFocus.store, getSharedFocusCompanionStore());
  runtime.destroy();
});

test('preference change -> persisted -> runtime sees it -> Quiet Moments nudge shows toast -> Begin opens formal entry', async (t) => {
  const storage = memoryStorage();
  t.after(freshShared(storage));
  const env = makeEnv();
  const changes = [];
  const off = subscribeSharedQuietMomentsAndFocusStores((c) => changes.push(c.source + ':' + c.method));
  t.after(off);

  // Runtime bridges as index.html mounts them (no desktop bridge: web).
  const runtime = mountQuietMomentsAndFocusRuntime({
    window: env.win,
    quietMoments: { autoStart: false },
    appleFocus: { autoStart: false }
  });
  t.after(() => runtime.destroy());
  const boot = mountQuietMomentsAndFocusBootstrap({ window: env.win, document: env.doc, onLocaleChange: () => () => {} });
  t.after(() => boot.destroy());

  // User turns Quiet Moments on in Preferences (shared store writes storage).
  const prefs = getPreferencesQuietMomentsStore();
  prefs.setEnabled(true);
  for (const id of Object.keys(prefs.getState().moments)) prefs.updateMoment(id, { enabled: true });
  assert.ok(changes.includes('quiet-moments:setEnabled'));
  assert.ok([...storage.map.values()].some((v) => v.includes('"enabled":true')));

  // Runtime perceives the persisted preference through the shared store.
  assert.equal(runtime.quietMoments.store.getState().enabled, true);

  // A due nudge arrives as the runtime's window event.
  env.win.dispatchEvent(new CustomEvent('focus-tiger:quiet-moments-nudge', {
    detail: { trigger: { momentId: 'beforeWork' }, result: {} }
  }));
  assert.ok(env.card(), 'toast should appear for a Quiet Moments nudge');

  env.part('begin').click();
  assert.equal(env.card(), null, 'toast closes after Begin');
  assert.equal(env.begin.clicks, 1, 'formal Take a Moment entry is clicked');
  assert.equal(env.sit.clicks, 0);
});

test('Later records a gentle back-off and closes the toast', (t) => {
  t.after(freshShared(memoryStorage()));
  const env = makeEnv();
  const boot = mountQuietMomentsAndFocusBootstrap({ window: env.win, document: env.doc, onLocaleChange: () => () => {} });
  t.after(() => boot.destroy());
  env.win.dispatchEvent(new CustomEvent('focus-tiger:quiet-moments-nudge', { detail: { trigger: { momentId: 'afterWork' } } }));
  assert.ok(env.card());
  env.part('later').click();
  assert.equal(env.card(), null);
  const records = boot.getLaterRecords();
  assert.equal(records.length, 1);
  assert.equal(records[0].kind, 'quiet-moments');
  assert.equal(env.begin.clicks, 0);
});

test('Apple Focus deep link Work -> Off shows toast; Later dismisses the pending prompt in the shared store', async (t) => {
  t.after(freshShared(memoryStorage()));
  const env = makeEnv();
  let shellCb = null;
  env.win.desktopShell = {
    onFocusDeepLink(cb) { shellCb = cb; return () => { shellCb = null; }; },
    async takePendingFocusDeepLink() { return { ok: false, mode: null }; }
  };
  getPreferencesFocusCompanionStore().setEnabled(true);
  const runtime = mountQuietMomentsAndFocusRuntime({ window: env.win, quietMoments: { autoStart: false } });
  t.after(() => runtime.destroy());
  const boot = mountQuietMomentsAndFocusBootstrap({ window: env.win, document: env.doc, onLocaleChange: () => () => {} });
  t.after(() => boot.destroy());
  assert.equal(runtime.appleFocus.store, getSharedFocusCompanionStore());
  assert.equal(typeof shellCb, 'function');

  shellCb({ mode: 'work' });
  assert.equal(env.card(), null);
  shellCb({ mode: 'off' });
  assert.ok(env.card(), 'toast should appear for Work -> Off');
  assert.equal(env.card().getAttribute('data-source'), 'apple-focus');
  assert.equal(getSharedFocusCompanionStore().getWorkToOffPrompt().pending, true);

  env.part('later').click();
  assert.equal(env.card(), null);
  assert.equal(boot.getLaterRecords()[0].kind, 'apple-focus');
  assert.equal(getSharedFocusCompanionStore().getWorkToOffPrompt().dismissed, true);
});

test('Apple Focus toast Begin opens practice through the formal entry', (t) => {
  t.after(freshShared(memoryStorage()));
  const env = makeEnv();
  getPreferencesFocusCompanionStore().setEnabled(true);
  const boot = mountQuietMomentsAndFocusBootstrap({ window: env.win, document: env.doc, onLocaleChange: () => () => {} });
  t.after(() => boot.destroy());
  env.win.dispatchEvent(new CustomEvent('focus-tiger:apple-focus-mode', {
    detail: { previousMode: 'work', mode: 'off' }
  }));
  assert.ok(env.card());
  env.part('begin').click();
  assert.equal(env.begin.clicks, 1);
});

test('switching Quiet Moments off in Preferences withdraws a visible reminder', (t) => {
  t.after(freshShared(memoryStorage()));
  const env = makeEnv();
  const boot = mountQuietMomentsAndFocusBootstrap({ window: env.win, document: env.doc, onLocaleChange: () => () => {} });
  t.after(() => boot.destroy());
  getSharedQuietMomentsStore().setEnabled(true);
  env.win.dispatchEvent(new CustomEvent('focus-tiger:quiet-moments-nudge', { detail: { trigger: { momentId: 'beforeWork' } } }));
  assert.ok(env.card());
  getPreferencesQuietMomentsStore().setEnabled(false);
  assert.equal(env.card(), null);
});

test('web environment without Electron / desktopShell degrades silently', async (t) => {
  t.after(freshShared(memoryStorage()));
  const env = makeEnv();
  assert.equal(env.win.desktopShell, undefined);
  const runtime = mountQuietMomentsAndFocusRuntime({ window: env.win });
  const boot = mountQuietMomentsAndFocusBootstrap({ window: env.win, document: env.doc, onLocaleChange: () => () => {} });
  await runtime.quietMoments.tick();
  assert.equal(env.card(), null);
  assert.equal(boot.isDestroyed(), false);
  boot.destroy();
  runtime.destroy();
  assert.equal(mountQuietMomentsAndFocusBootstrap({ window: null, document: null }), null);
});

test('storage unavailable still mounts and never throws', (t) => {
  t.after(freshShared(null));
  const env = makeEnv();
  const boot = mountQuietMomentsAndFocusBootstrap({ window: env.win, document: env.doc, onLocaleChange: () => () => {} });
  assert.ok(boot);
  assert.equal(getSharedQuietMomentsStore().getState().enabled, false);
  boot.destroy();
});

test('prefers-reduced-motion is respected and reported', (t) => {
  t.after(freshShared(memoryStorage()));
  const env = makeEnv({ reducedMotion: true });
  const boot = mountQuietMomentsAndFocusBootstrap({ window: env.win, document: env.doc, onLocaleChange: () => () => {} });
  t.after(() => boot.destroy());
  assert.equal(boot.prefersReducedMotion(), true);
  env.win.dispatchEvent(new CustomEvent('focus-tiger:quiet-moments-nudge', { detail: { trigger: { momentId: 'beforeWork' } } }));
  assert.ok(env.card());
});

test('setLocale updates the visible toast; locale change subscription is followed', (t) => {
  t.after(freshShared(memoryStorage()));
  const env = makeEnv();
  let localeListener = null;
  const boot = mountQuietMomentsAndFocusBootstrap({
    window: env.win,
    document: env.doc,
    locale: 'en',
    onLocaleChange: (fn) => { localeListener = fn; return () => { localeListener = null; }; }
  });
  env.win.dispatchEvent(new CustomEvent('focus-tiger:quiet-moments-nudge', { detail: { trigger: { momentId: 'beforeWork' } } }));
  const en = env.part('begin').textContent;
  boot.setLocale('ja');
  assert.equal(env.card().getAttribute('lang'), 'ja');
  assert.notEqual(env.part('begin').textContent, en);
  localeListener('zh');
  assert.equal(env.card().getAttribute('lang'), 'zh');
  boot.destroy();
  assert.equal(localeListener, null);
});

test('destroy removes toast, listeners and global; remount works; idempotent mount', (t) => {
  t.after(freshShared(memoryStorage()));
  const env = makeEnv();
  const boot = mountQuietMomentsAndFocusBootstrap({ window: env.win, document: env.doc, onLocaleChange: () => () => {} });
  assert.equal(mountQuietMomentsAndFocusBootstrap({ window: env.win, document: env.doc, onLocaleChange: () => () => {} }), boot);
  const winListeners = env.win.count();
  const docListeners = env.doc.count();
  assert.ok(winListeners > 0);
  boot.destroy();
  assert.equal(boot.isDestroyed(), true);
  assert.ok(env.win.count() < winListeners);
  assert.ok(env.doc.count() < docListeners);
  env.win.dispatchEvent(new CustomEvent('focus-tiger:quiet-moments-nudge', { detail: { trigger: { momentId: 'beforeWork' } } }));
  assert.equal(env.card(), null);
  const again = mountQuietMomentsAndFocusBootstrap({ window: env.win, document: env.doc, onLocaleChange: () => () => {} });
  assert.notEqual(again, boot);
  again.destroy();
});

test('formal entry falls back to #btn-focus and skips hidden controls', () => {
  const env = makeEnv();
  env.begin.hidden = true;
  assert.equal(openPracticeThroughFormalEntry(env.doc), 'btn-focus');
  assert.equal(env.sit.clicks, 1);
  assert.equal(openPracticeThroughFormalEntry(null), null);
});

test('main.js mounts the bootstrap before init and stays free of the boot runtime module name', () => {
  const main = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
  assert.match(main, /import \{ mountQuietMomentsAndFocusBootstrap \} from '\.\/ui\/quietMomentsAndFocusBootstrap\.js';/);
  assert.match(main, /try \{ mountQuietMomentsAndFocusBootstrap\(\); \} catch \{[^}]*\} init\(\)\.catch/);
  const src = readFileSync(new URL('./quietMomentsAndFocusBootstrap.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /innerHTML|focus-tiger\.[a-z0-9.-]+\.v\d|__dev|DEV/);
});
