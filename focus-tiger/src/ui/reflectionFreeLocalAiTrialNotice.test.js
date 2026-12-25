/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Reflection free-user first-3 on-device AI trial entry: 4 states (paid hidden,
// free offer, opted-in remaining, exhausted Samatia Pro cue), no download on
// open / render, explicit click records optedIn and starts the download,
// web / no-bridge degrades quietly, corrupt storage, EN / ZH / JA copy.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  REFLECTION_FREE_LOCAL_AI_TRIAL_LIMIT,
  REFLECTION_FREE_LOCAL_AI_TRIAL_SLICE,
  REFLECTION_FREE_LOCAL_AI_TRIAL_STORAGE_KEY,
  mountReflectionFreeLocalAiTrialNotice,
  normalizeReflectionFreeLocalAiTrialState,
  readReflectionFreeLocalAiTrialState,
  recordReflectionFreeLocalAiTrialOptIn,
  reflectionFreeLocalAiTrialResultExhausted,
  resolveReflectionFreeLocalAiTrialView,
  startReflectionFreeLocalAiTrialDownload,
  tReflectionFreeLocalAiTrial
} from './ReflectionFreeLocalAiTrialNotice.js';
import { TigerReflectionMoment } from './TigerReflectionMoment.js';
import { setLocale, getLocale } from '../locales/i18n.js';

const SRC = readFileSync(new URL('./TigerReflectionMoment.js', import.meta.url), 'utf8');
const KEY = REFLECTION_FREE_LOCAL_AI_TRIAL_STORAGE_KEY;
const SLICE = REFLECTION_FREE_LOCAL_AI_TRIAL_SLICE;

// ---- minimal fake DOM (no jsdom) ----
class FakeEl {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parent = null;
    this.dataset = {};
    this.style = {};
    this.attributes = {};
    this.hidden = false;
    this._text = '';
    this.listeners = {};
    this.id = '';
  }
  set textContent(v) {
    this._text = String(v);
    this.children = [];
  }
  get textContent() {
    return this._text + this.children.map((c) => c.textContent).join('');
  }
  appendChild(c) {
    c.parent = this;
    this.children.push(c);
    return c;
  }
  remove() {
    if (this.parent) {
      this.parent.children = this.parent.children.filter((c) => c !== this);
      this.parent = null;
    }
  }
  setAttribute(k, v) {
    this.attributes[k] = String(v);
  }
  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  removeEventListener(type, fn) {
    this.listeners[type] = (this.listeners[type] || []).filter((f) => f !== fn);
  }
  click() {
    for (const fn of [...(this.listeners.click || [])]) fn({ type: 'click' });
  }
  getElementById(id) {
    const walk = (el) => {
      if (el.id === id) return el;
      for (const c of el.children) {
        const hit = walk(c);
        if (hit) return hit;
      }
      return null;
    };
    return walk(this);
  }
  query(testid) {
    if (this.dataset.testid === testid) return this;
    for (const c of this.children) {
      const hit = c.query(testid);
      if (hit) return hit;
    }
    return null;
  }
}

function fakeDoc() {
  const doc = new FakeEl('#document', null);
  doc.ownerDocument = doc;
  doc.head = new FakeEl('head', doc);
  doc.createElement = (tag) => new FakeEl(tag, doc);
  doc.createTextNode = (t) => {
    const n = new FakeEl('#text', doc);
    n._text = String(t);
    return n;
  };
  return doc;
}

function memStorage(initial = {}) {
  const map = { ...initial };
  return {
    map,
    getItem: (k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null),
    setItem: (k, v) => {
      map[k] = String(v);
    },
    removeItem: (k) => {
      delete map[k];
    }
  };
}

function throwingStorage() {
  return {
    getItem() {
      throw new Error('SecurityError');
    },
    setItem() {
      throw new Error('SecurityError');
    }
  };
}

function fakeBridge({ state = 'idle', withStart = true } = {}) {
  const calls = [];
  const bridge = {
    calls,
    async getDownloadStatus() {
      calls.push('getDownloadStatus');
      return { state };
    },
    async getStatus() {
      calls.push('getStatus');
      return { phase: 'idle' };
    },
    async ensureReady() {
      calls.push('ensureReady');
      return { ok: true };
    },
    async generate() {
      calls.push('generate');
      return { ok: false };
    }
  };
  if (withStart) {
    bridge.startDownload = async () => {
      calls.push('startDownload');
      return { state: 'downloading' };
    };
    bridge.resumeDownload = async () => {
      calls.push('resumeDownload');
      return { state: 'downloading' };
    };
  }
  return bridge;
}

function mount({ stored, paid = false, bridge = null, storage, locale = 'en' } = {}) {
  const doc = fakeDoc();
  const parent = doc.createElement('div');
  const st =
    storage ??
    memStorage(stored === undefined ? {} : { [KEY]: typeof stored === 'string' ? stored : JSON.stringify(stored) });
  const handle = mountReflectionFreeLocalAiTrialNotice(parent, {
    storage: st,
    isPaid: () => paid,
    getBridge: () => bridge,
    getLocale: () => locale
  });
  const tick = () => new Promise((r) => setTimeout(r, 0));
  return { doc, parent, storage: st, handle, tick, root: handle.element };
}

const visible = (el) => Boolean(el) && el.hidden === false && el.style.display !== 'none';

test('storage contract: key, limit, defaults, clamp, corrupt JSON, SecurityError', () => {
  assert.equal(KEY, 'samatia.free-local-ai-trials.v1');
  assert.equal(REFLECTION_FREE_LOCAL_AI_TRIAL_LIMIT, 3);
  assert.deepEqual(normalizeReflectionFreeLocalAiTrialState(null), { used: 0, optedIn: false });
  assert.deepEqual(normalizeReflectionFreeLocalAiTrialState('{bad json'), { used: 0, optedIn: false });
  assert.deepEqual(normalizeReflectionFreeLocalAiTrialState('[1,2]'), { used: 0, optedIn: false });
  assert.deepEqual(normalizeReflectionFreeLocalAiTrialState({ used: -4, optedIn: 'yes' }), { used: 0, optedIn: false });
  assert.deepEqual(normalizeReflectionFreeLocalAiTrialState({ used: 2.7, optedIn: true }), { used: 2, optedIn: true });
  assert.deepEqual(normalizeReflectionFreeLocalAiTrialState({ used: 9, optedIn: true }), { used: 3, optedIn: true });
  assert.deepEqual(normalizeReflectionFreeLocalAiTrialState({ used: 'x' }), { used: 0, optedIn: false });
  assert.deepEqual(readReflectionFreeLocalAiTrialState(memStorage()), { used: 0, optedIn: false });
  assert.deepEqual(readReflectionFreeLocalAiTrialState(throwingStorage()), { used: 0, optedIn: false });
  assert.deepEqual(readReflectionFreeLocalAiTrialState(null), { used: 0, optedIn: false });
  const st = memStorage({ [KEY]: JSON.stringify({ used: 1, optedIn: false }) });
  assert.equal(recordReflectionFreeLocalAiTrialOptIn(st), true);
  assert.deepEqual(JSON.parse(st.map[KEY]), { used: 1, optedIn: true });
  assert.equal(recordReflectionFreeLocalAiTrialOptIn(throwingStorage()), false);
});

test('resolver: four states', () => {
  assert.equal(resolveReflectionFreeLocalAiTrialView({ paid: true, state: { used: 0, optedIn: false } }).kind, 'hidden');
  assert.equal(resolveReflectionFreeLocalAiTrialView({ paid: true, state: { used: 3, optedIn: true } }).kind, 'hidden');
  assert.equal(resolveReflectionFreeLocalAiTrialView({ paid: false, state: { used: 0, optedIn: false } }).kind, 'offer');
  const rem = resolveReflectionFreeLocalAiTrialView({ paid: false, state: { used: 1, optedIn: true } });
  assert.deepEqual(rem, { kind: 'remaining', remaining: 2 });
  assert.equal(resolveReflectionFreeLocalAiTrialView({ paid: false, state: { used: 3, optedIn: true } }).kind, 'exhausted');
  assert.equal(resolveReflectionFreeLocalAiTrialView({ paid: false, state: { used: 3, optedIn: false } }).kind, 'exhausted');
  assert.equal(
    resolveReflectionFreeLocalAiTrialView({ paid: false, state: { used: 1, optedIn: true }, trialExhausted: true }).kind,
    'exhausted'
  );
});

test('trialExhausted reply shapes are recognized', () => {
  assert.equal(reflectionFreeLocalAiTrialResultExhausted({ trialExhausted: true }), true);
  assert.equal(reflectionFreeLocalAiTrialResultExhausted({ access: { trialExhausted: true } }), true);
  assert.equal(reflectionFreeLocalAiTrialResultExhausted({ via: 'trial-exhausted' }), true);
  assert.equal(reflectionFreeLocalAiTrialResultExhausted({ ok: false }), false);
  assert.equal(reflectionFreeLocalAiTrialResultExhausted(null), false);
});

test('state 1 paid: renders nothing, zero layout space, bridge untouched', async () => {
  const bridge = fakeBridge();
  const m = mount({ paid: true, stored: { used: 0, optedIn: false }, bridge });
  assert.equal(m.root.hidden, true);
  assert.equal(m.root.style.display, 'none');
  assert.equal(m.handle.getView().kind, 'hidden');
  m.root.query('reflection-free-local-ai-trial-offer').click();
  await m.tick();
  assert.deepEqual(bridge.calls, []);
});

test('state 2 free, not opted in: shows try button; mount/refresh never touch the download bridge', async () => {
  const bridge = fakeBridge();
  const m = mount({ stored: undefined, bridge });
  assert.equal(visible(m.root), true);
  assert.equal(m.handle.getView().kind, 'offer');
  const offer = m.root.query('reflection-free-local-ai-trial-offer');
  assert.equal(visible(offer), true);
  assert.equal(offer.textContent, SLICE.en.REFLECTION_FREE_LOCAL_AI_TRIAL_OFFER);
  m.handle.refresh();
  m.handle.refresh();
  await m.tick();
  assert.deepEqual(bridge.calls, []);
  assert.equal(m.storage.map[KEY], undefined, 'render does not write opt-in');
});

test('state 2 explicit click: persists optedIn true (keeps used), starts download once, switches to remaining', async () => {
  const bridge = fakeBridge({ state: 'idle' });
  const m = mount({ stored: { used: 1, optedIn: false }, bridge });
  m.root.query('reflection-free-local-ai-trial-offer').click();
  await m.tick();
  await m.tick();
  assert.deepEqual(JSON.parse(m.storage.map[KEY]), { used: 1, optedIn: true });
  assert.equal(bridge.calls.filter((c) => c === 'startDownload').length, 1);
  assert.equal(m.handle.getView().kind, 'remaining');
  assert.equal(visible(m.root.query('reflection-free-local-ai-trial-offer')), false);
  const rem = m.root.query('reflection-free-local-ai-trial-remaining');
  assert.equal(visible(rem), true);
  assert.equal(rem.textContent, '2 free on-device AI responses left');
});

test('state 2 click: model already ready / downloading does not restart; paused resumes', async () => {
  for (const state of ['ready', 'downloading', 'verifying']) {
    const bridge = fakeBridge({ state });
    assert.equal(await startReflectionFreeLocalAiTrialDownload(bridge), 'already', state);
    assert.equal(bridge.calls.includes('startDownload'), false, state);
  }
  const paused = fakeBridge({ state: 'paused' });
  assert.equal(await startReflectionFreeLocalAiTrialDownload(paused), 'resumed');
  assert.deepEqual(paused.calls, ['getDownloadStatus', 'resumeDownload']);
});

test('state 2 click on web / no bridge / failing bridge degrades smoothly and still records opt-in', async () => {
  const m = mount({ bridge: null });
  m.root.query('reflection-free-local-ai-trial-offer').click();
  await m.tick();
  await m.tick();
  assert.deepEqual(JSON.parse(m.storage.map[KEY]), { used: 0, optedIn: true });
  assert.equal(m.handle.getView().kind, 'remaining');
  assert.equal(await startReflectionFreeLocalAiTrialDownload(null), 'no-bridge');
  assert.equal(await startReflectionFreeLocalAiTrialDownload({}), 'no-bridge');
  const bad = {
    async getDownloadStatus() {
      throw new Error('ipc down');
    },
    async startDownload() {
      throw new Error('disk');
    }
  };
  assert.equal(await startReflectionFreeLocalAiTrialDownload(bad), 'failed');

  const blocked = mount({ storage: throwingStorage() });
  blocked.root.query('reflection-free-local-ai-trial-offer').click();
  await blocked.tick();
  await blocked.tick();
  assert.equal(blocked.handle.getView().kind, 'remaining', 'session keeps opt-in even if storage is blocked');
});

test('state 3 opted in with trials left: remaining 3 / 2 / 1, no bridge calls', async () => {
  const expect = [
    [0, '3 free on-device AI responses left'],
    [1, '2 free on-device AI responses left'],
    [2, SLICE.en.REFLECTION_FREE_LOCAL_AI_TRIAL_REMAINING_ONE]
  ];
  for (const [used, text] of expect) {
    const bridge = fakeBridge();
    const m = mount({ stored: { used, optedIn: true }, bridge });
    assert.equal(m.handle.getView().kind, 'remaining');
    assert.equal(m.root.query('reflection-free-local-ai-trial-remaining').textContent, text);
    assert.equal(visible(m.root.query('reflection-free-local-ai-trial-offer')), false);
    await m.tick();
    assert.deepEqual(bridge.calls, []);
  }
});

test('state 3 coexists with the #2616 cold-start hint: separate sibling right below it', () => {
  const hintAppend = SRC.indexOf('this.questionBlockEl.appendChild(this.companionColdStartHintEl);');
  const mountAt = SRC.indexOf('mountReflectionFreeLocalAiTrialNotice(\n      this.questionBlockEl');
  assert.ok(hintAppend > 0 && mountAt > hintAppend);
  assert.doesNotMatch(SRC, /companionColdStartHintEl\.(textContent|hidden)\s*=[^;]*Trial/);
  // Notice module never hides or rewrites the cold-start hint.
  const mod = readFileSync(new URL('./ReflectionFreeLocalAiTrialNotice.js', import.meta.url), 'utf8');
  assert.doesNotMatch(mod, /cold-start-hint/);
});

test('state 4 used >= 3 or trialExhausted: gentle non-blocking Samatia Pro cue, link opens Support', async () => {
  let opened = 0;
  for (const stored of [{ used: 3, optedIn: true }, { used: 3, optedIn: false }]) {
    const m = mount({ stored });
    assert.equal(m.handle.getView().kind, 'exhausted');
    const up = m.root.query('reflection-free-local-ai-trial-upgrade');
    assert.equal(visible(up), true);
    assert.match(up.textContent, /Samatia Pro/);
    assert.doesNotMatch(up.textContent, /Focus Tiger|error|failed/i);
  }
  const doc = fakeDoc();
  const parent = doc.createElement('div');
  const handle = mountReflectionFreeLocalAiTrialNotice(parent, {
    storage: memStorage({ [KEY]: JSON.stringify({ used: 0, optedIn: true }) }),
    isPaid: () => false,
    getBridge: () => null,
    getLocale: () => 'en',
    openSupport: () => {
      opened += 1;
    }
  });
  assert.equal(handle.getView().kind, 'remaining');
  handle.noteResult({ ok: false, trialExhausted: true });
  assert.equal(handle.getView().kind, 'exhausted');
  handle.element.query('reflection-free-local-ai-trial-upgrade-link').click();
  assert.equal(opened, 1);

  // Support modal absent: click degrades quietly.
  const prevWin = globalThis.window;
  try {
    globalThis.window = {};
    const m2 = mount({ stored: { used: 3, optedIn: true } });
    assert.doesNotThrow(() => m2.root.query('reflection-free-local-ai-trial-upgrade-link').click());
  } finally {
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
  }
});

test('corrupt / missing storage reads as free offer and never throws', () => {
  for (const stored of [undefined, '{oops', 'null', '[]']) {
    const m = mount({ stored });
    assert.equal(m.handle.getView().kind, 'offer', String(stored));
  }
  const m = mount({ storage: throwingStorage() });
  assert.equal(m.handle.getView().kind, 'offer');
});

test('locale switching EN / ZH / JA updates copy; JA is Japanese with only Samatia Pro in Latin', () => {
  for (const locale of ['en', 'zh', 'ja']) {
    const offer = mount({ locale });
    assert.equal(
      offer.root.query('reflection-free-local-ai-trial-offer').textContent,
      SLICE[locale].REFLECTION_FREE_LOCAL_AI_TRIAL_OFFER,
      locale
    );
    const rem = mount({ locale, stored: { used: 1, optedIn: true } });
    assert.equal(
      rem.root.query('reflection-free-local-ai-trial-remaining').textContent,
      SLICE[locale].REFLECTION_FREE_LOCAL_AI_TRIAL_REMAINING_MANY.replace('{remaining}', '2'),
      locale
    );
    const ex = mount({ locale, stored: { used: 3, optedIn: true } });
    assert.match(ex.root.query('reflection-free-local-ai-trial-upgrade').textContent, /Samatia Pro/, locale);
  }
  // Live locale change through refresh.
  let loc = 'en';
  const doc = fakeDoc();
  const parent = doc.createElement('div');
  const h = mountReflectionFreeLocalAiTrialNotice(parent, {
    storage: memStorage(),
    isPaid: () => false,
    getBridge: () => null,
    getLocale: () => loc
  });
  loc = 'ja';
  h.refresh();
  assert.equal(h.element.query('reflection-free-local-ai-trial-offer').textContent, SLICE.ja.REFLECTION_FREE_LOCAL_AI_TRIAL_OFFER);

  const keys = Object.keys(SLICE.en).sort();
  for (const locale of ['zh', 'ja']) assert.deepEqual(Object.keys(SLICE[locale]).sort(), keys, locale);
  for (const key of keys) {
    const ja = SLICE.ja[key];
    assert.match(ja, /[\u3040-\u30ff\u4e00-\u9fff]/, key);
    const latin = ja.replace(/Samatia Pro/g, '').replace(/\{remaining\}/g, '').match(/[A-Za-z]+/g) || [];
    assert.deepEqual(latin, [], `JA ${key} has stray Latin: ${latin.join(',')}`);
    for (const locale of ['en', 'zh', 'ja']) {
      assert.doesNotMatch(SLICE[locale][key], /Focus Tiger|FocusTiger|フォーカス・タイガー/, `${locale}.${key}`);
    }
  }
  assert.equal(tReflectionFreeLocalAiTrial('REFLECTION_FREE_LOCAL_AI_TRIAL_REMAINING_MANY', 'zh', { remaining: 2 }), '还剩 2 次免费本机 AI 回应');
});

test('destroy removes the notice and stops refreshing', () => {
  const m = mount({});
  assert.equal(m.parent.children.length, 1);
  m.handle.destroy();
  assert.equal(m.parent.children.length, 0);
  assert.doesNotThrow(() => m.handle.refresh());
});

test('TigerReflectionMoment wiring: mount on build, refresh on text refresh, cleanup on finish / dispose / teardown', () => {
  assert.match(SRC, /import \{\s*mountReflectionFreeLocalAiTrialNotice/);
  const refreshBody = SRC.slice(SRC.indexOf('  _refreshTexts() {'), SRC.indexOf('  _syncReflectionCompanionOffer() {'));
  assert.match(refreshBody, /this\._freeLocalAiTrialNotice\?\.refresh\(\)/);
  const finishBody = SRC.slice(SRC.indexOf('  _finish() {'), SRC.indexOf('  _liftOverlayForNarrowV2'));
  assert.match(finishBody, /this\._freeLocalAiTrialNotice\?\.destroy\(\)/);
  const disposeBody = SRC.slice(SRC.indexOf('  dispose() {'), SRC.indexOf('  _buildDom() {'));
  assert.match(disposeBody, /this\._freeLocalAiTrialNotice\?\.destroy\(\)/);
  const teardownBody = SRC.slice(SRC.indexOf('  _teardownDom() {'));
  assert.match(teardownBody, /this\._freeLocalAiTrialNotice\?\.destroy\(\)/);
  assert.match(SRC, /reflectionFreeLocalAiTrialResultExhausted\(generateResult\)/);
  // Opening Reflection never starts a download from the trial notice.
  const mod = readFileSync(new URL('./ReflectionFreeLocalAiTrialNotice.js', import.meta.url), 'utf8');
  const mountBody = mod.slice(mod.indexOf('export function mountReflectionFreeLocalAiTrialNotice'));
  const refreshFn = mountBody.slice(mountBody.indexOf('function refresh()'), mountBody.indexOf('async function onOfferClick'));
  assert.doesNotMatch(refreshFn, /startDownload|ensureReady|resumeDownload/);
  assert.equal(typeof TigerReflectionMoment, 'function');
  void setLocale;
  void getLocale;
});
