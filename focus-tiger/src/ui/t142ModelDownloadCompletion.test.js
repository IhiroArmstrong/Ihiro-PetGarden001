/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import {
  RetentionFunnelStore,
  RETENTION_FUNNEL_STORAGE_KEY,
  RETENTION_TELEMETRY_EXPORT_SCHEMA,
  RETENTION_TELEMETRY_EXPORT_PRIVACY,
  buildSanitizedRetentionTelemetryExport
} from '../core/RetentionTelemetry.js';
import { LOCAL_MODEL_BANNER_STATES, createLocalModelDownloadStatusBanner } from './LocalModelDownloadStatusBanner.js';
import { createSettingsLocalModelDownloadBannerHost } from './settingsLocalModelDownloadBanner.js';

function createMiniDom() {
  class MiniElement {
    constructor(tagName) {
      this.tagName = tagName.toUpperCase();
      this.id = '';
      this.className = '';
      this.type = '';
      this.hidden = false;
      this.textContent = '';
      this.style = {};
      this.dataset = {};
      this.children = [];
      this.parentNode = null;
      this._attrs = new Map();
      this._listeners = new Map();
    }
    setAttribute(name, value) {
      this._attrs.set(name, String(value));
    }
    getAttribute(name) {
      return this._attrs.has(name) ? this._attrs.get(name) : null;
    }
    removeAttribute(name) {
      this._attrs.delete(name);
    }
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this._listeners.get(type)?.delete(fn);
    }
    click() {
      for (const fn of this._listeners.get('click') || []) fn();
    }
    queryByTestId(testId) {
      if (this.getAttribute('data-testid') === testId) return this;
      for (const child of this.children) {
        const hit = child.queryByTestId(testId);
        if (hit) return hit;
      }
      return null;
    }
    queryByRole(role) {
      if (this.getAttribute('role') === role) return this;
      for (const child of this.children) {
        const hit = child.queryByRole(role);
        if (hit) return hit;
      }
      return null;
    }
  }

  const head = new MiniElement('head');
  const body = new MiniElement('body');
  const doc = {
    head,
    body,
    createElement: (tag) => new MiniElement(tag),
    getElementById: (id) =>
      [...head.children, ...body.children].find((el) => el.id === id) || null
  };
  return { doc, head, body };
}

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  const writes = [];
  return {
    data,
    writes,
    getItem(k) {
      return data.has(k) ? data.get(k) : null;
    },
    setItem(k, v) {
      writes.push(k);
      data.set(k, String(v));
    },
    removeItem(k) {
      data.delete(k);
    }
  };
}

const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
let storage;
beforeEach(() => {
  storage = createStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
});
afterEach(() => {
  if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
  else delete globalThis.localStorage;
});

const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};
const funnel = () => JSON.parse(storage.getItem(RETENTION_FUNNEL_STORAGE_KEY) ?? 'null');
const dimension = () => buildSanitizedRetentionTelemetryExport(/** @type {any} */ (storage)).dimensions.modelDownloadCompletion;

test('non-ready states do not record completion; transition to ready records an independent flag', async () => {
  const { doc, body } = createMiniDom();
  let push = null;
  const banner = createLocalModelDownloadStatusBanner({
    doc: /** @type {any} */ (doc),
    container: /** @type {any} */ (body),
    bridge: {
      getDownloadStatus: async () => ({ state: 'downloading' }),
      onDownloadStatus: (cb) => {
        push = cb;
        return () => {};
      }
    }
  });
  await flush();
  for (const state of LOCAL_MODEL_BANNER_STATES.filter((v) => v !== 'ready')) {
    push({ state, percent: 100 });
  }
  push({ status: 'ready' });
  assert.equal(funnel(), null);
  assert.equal(dimension().completed, false);

  push({ state: 'ready' });
  assert.equal(funnel().modelDownloadCompleted, true);
  assert.equal(funnel().firstOpenAt, null);
  const writes = storage.writes.length;
  push({ state: 'ready' });
  banner.setLocale('ja');
  assert.equal(storage.writes.length, writes);

  banner.destroy();
  storage.data.clear();
  push({ state: 'ready' });
  assert.equal(funnel(), null);
});

test('initial ready snapshot, initial bridge read, and action result all record completion', async () => {
  const { doc } = createMiniDom();
  let banner = createLocalModelDownloadStatusBanner({
    doc: /** @type {any} */ (doc),
    initialSnapshot: { state: 'ready' }
  });
  assert.equal(funnel().modelDownloadCompleted, true);
  banner.destroy();

  storage.data.clear();
  banner = createLocalModelDownloadStatusBanner({
    doc: /** @type {any} */ (doc),
    bridge: { getDownloadStatus: async () => ({ state: 'ready' }) }
  });
  await flush();
  assert.equal(funnel().modelDownloadCompleted, true);
  banner.destroy();

  storage.data.clear();
  banner = createLocalModelDownloadStatusBanner({
    doc: /** @type {any} */ (doc),
    initialSnapshot: { state: 'idle' },
    bridge: { startDownload: async () => ({ state: 'ready' }) }
  });
  /** @type {any} */ (banner.element).queryByTestId('local-model-download-start').click();
  await flush();
  assert.equal(funnel().modelDownloadCompleted, true);
  banner.destroy();
});

test('settings host records completion when its shared banner reads ready', async () => {
  const { doc, body } = createMiniDom();
  const host = createSettingsLocalModelDownloadBannerHost({
    body: /** @type {any} */ (body),
    doc: /** @type {any} */ (doc),
    getBridge: () => ({ getDownloadStatus: async () => ({ state: 'ready' }) })
  });
  assert.ok(host.open());
  await flush();
  assert.equal(funnel().modelDownloadCompleted, true);
  assert.equal(dimension().completed, true);
  host.dispose();
});

test('completed download exports as completed with zero trials and survives later funnel writes', () => {
  const now = () => new Date('2026-12-29T10:00:00+08:00');
  const first = new RetentionFunnelStore({ storage: /** @type {any} */ (storage), now, track: () => {} });
  assert.equal(first.noteModelDownloadCompleted(), true);
  const later = new RetentionFunnelStore({ storage: /** @type {any} */ (storage), now, track: () => {} });
  later.noteAppOpen();
  later.noteSessionComplete({ durationMinutes: 5 });
  later.trackBridgeShown();
  const dayLater = new RetentionFunnelStore({
    storage: /** @type {any} */ (storage),
    now: () => new Date('2026-12-30T10:00:00+08:00'),
    track: () => {}
  });
  dayLater.noteAppOpen();
  assert.equal(dayLater.getState().modelDownloadCompleted, true);
  assert.equal(dayLater.getState().emitted.firstSession, true);
  assert.equal(dayLater.getState().emitted.day1, true);
  assert.deepEqual(dimension(), {
    completed: true,
    localAiTrialUsed: false,
    localAiTrialsUsed: 0,
    localAiTrialExhausted: false
  });

  storage.setItem(RETENTION_FUNNEL_STORAGE_KEY, JSON.stringify({ modelDownloadCompleted: false }));
  storage.setItem('samatia.free-local-ai-trials.v1', JSON.stringify({ used: 2 }));
  assert.equal(dimension().completed, false);
  assert.equal(dimension().localAiTrialsUsed, 2);
});

test('legacy data without the flag falls back to local AI trial usage', () => {
  assert.equal(dimension().completed, false);
  storage.setItem(RETENTION_FUNNEL_STORAGE_KEY, JSON.stringify({ firstOpenAt: 1000, emitted: {} }));
  assert.equal(dimension().completed, false);

  storage.setItem('samatia.free-local-ai-trials.v1', JSON.stringify({ used: 1 }));
  assert.equal(dimension().completed, true);

  const store = new RetentionFunnelStore({ storage: /** @type {any} */ (storage), track: () => {} });
  store.trackBridgeShown();
  assert.equal(Object.hasOwn(funnel(), 'modelDownloadCompleted'), false);
  assert.equal(dimension().completed, true);

  storage.removeItem('samatia.free-local-ai-trials.v1');
  storage.setItem('focus-tiger.monetization-funnel.v1', JSON.stringify({ counts: { local_ai_trial_used: 1 } }));
  assert.equal(dimension().completed, true);

  storage.setItem('focus-tiger.monetization-funnel.v1', JSON.stringify({ counts: {} }));
  for (const invalid of ['true', 1, null, ['ready'], { ready: true }]) {
    storage.setItem(RETENTION_FUNNEL_STORAGE_KEY, JSON.stringify({ modelDownloadCompleted: invalid }));
    assert.equal(dimension().completed, false);
  }
  storage.setItem(RETENTION_FUNNEL_STORAGE_KEY, '{broken');
  assert.equal(dimension().completed, false);
});

test('export contains only whitelisted aggregate numbers and booleans', () => {
  storage.setItem(
    RETENTION_FUNNEL_STORAGE_KEY,
    JSON.stringify({
      modelDownloadCompleted: true,
      firstOpenAt: 1798500000123,
      firstOpenDateKey: '2026-12-29',
      modelPath: '/Users/private/models/gemma.gguf',
      note: 'PRIVATE REFLECTION'
    })
  );
  const out = buildSanitizedRetentionTelemetryExport(/** @type {any} */ (storage), {
    now: () => new Date('2026-12-29T10:00:00Z')
  });
  assert.equal(out.schema, RETENTION_TELEMETRY_EXPORT_SCHEMA);
  assert.equal(out.privacy, RETENTION_TELEMETRY_EXPORT_PRIVACY);
  assert.equal(out.exportedOnUtc, '2026-12-29');
  assert.deepEqual(Object.keys(out).sort(), ['dimensions', 'exportedOnUtc', 'privacy', 'schema'].sort());
  const allowed = {
    firstPracticeCompletion: ['appFirstOpened', 'firstSessionCompleted'],
    modelDownloadCompletion: ['completed', 'localAiTrialExhausted', 'localAiTrialUsed', 'localAiTrialsUsed'],
    retention: ['day1Return', 'day3Return', 'day7Return', 'day30Return'],
    actionBridge: ['acceptRate', 'accepted', 'declined', 'shown'],
    paywallTrigger: ['checkoutCancelled', 'checkoutCompleted', 'checkoutStarted', 'supportOpened']
  };
  assert.deepEqual(Object.keys(out.dimensions).sort(), Object.keys(allowed).sort());
  for (const [name, keys] of Object.entries(allowed)) {
    const values = out.dimensions[name];
    assert.deepEqual(Object.keys(values).sort(), [...keys].sort(), name);
    for (const [key, value] of Object.entries(values)) {
      if (name === 'actionBridge' && key === 'acceptRate' && value === null) continue;
      assert.ok(typeof value === 'number' || typeof value === 'boolean', name + '.' + key);
    }
  }
  const json = JSON.stringify(out);
  for (const leak of ['/Users/private', 'gemma.gguf', 'PRIVATE REFLECTION', '1798500000123', 'firstOpenAt']) {
    assert.equal(json.includes(leak), false, leak);
  }
});

test('recording completion reuses the existing retention funnel key and storage errors do not break the banner', () => {
  const { doc } = createMiniDom();
  const first = createLocalModelDownloadStatusBanner({
    doc: /** @type {any} */ (doc),
    initialSnapshot: { state: 'ready' }
  });
  first.destroy();
  assert.deepEqual([...storage.data.keys()], ['focus-tiger.retention-funnel.v1']);
  assert.deepEqual([...new Set(storage.writes)], [RETENTION_FUNNEL_STORAGE_KEY]);

  for (const broken of [
    {
      getItem() {
        throw new Error('unavailable');
      },
      setItem() {
        throw new Error('unavailable');
      }
    },
    {
      getItem() {
        return null;
      },
      setItem() {
        throw new Error('quota');
      }
    }
  ]) {
    Object.defineProperty(globalThis, 'localStorage', { value: broken, configurable: true, writable: true });
    let banner;
    assert.doesNotThrow(() => {
      banner = createLocalModelDownloadStatusBanner({ doc: /** @type {any} */ (doc) });
      banner.update({ state: 'ready' });
    });
    assert.equal(banner.element.getAttribute('data-state'), 'ready');
    banner.destroy();
  }
  assert.equal(
    new RetentionFunnelStore({
      storage: /** @type {any} */ ({
        getItem() {
          return null;
        },
        setItem() {
          throw new Error('quota');
        }
      })
    }).noteModelDownloadCompleted(),
    false
  );
});
