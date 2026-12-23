/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Reflection Companion invite (Armstrong 2026-12-23): paid + en/ja click starts an
// idle model via ensureReady before generate; only load failure / timeout /
// still-not-ready falls back to the fixed observation line. Focusing keeps the
// fixed line. Unpaid / zh / crisis / no bridge never call ensureReady.

import test from 'node:test';
import assert from 'node:assert/strict';

import { TigerReflectionMoment } from './TigerReflectionMoment.js';
import { readFileSync } from 'node:fs';
import { setLocale, getLocale } from '../locales/i18n.js';

const ADDON_KEY = 'focus-tiger.companion-entitlement.v1';

function memStorage(initial = {}) {
  const map = { ...initial };
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null),
    setItem: (k, v) => {
      map[k] = String(v);
    },
    removeItem: (k) => {
      delete map[k];
    },
    clear: () => {
      for (const k of Object.keys(map)) delete map[k];
    },
    key: () => null,
    get length() {
      return Object.keys(map).length;
    }
  };
}

function installEnv({ paid = true, companion = null } = {}) {
  const storage = memStorage(
    paid
      ? {
          [ADDON_KEY]: JSON.stringify({
            active: true,
            itemId: 'companion.addon.lifetime',
            via: 'mock'
          })
        }
      : {}
  );
  globalThis.localStorage = storage;
  globalThis.location = { search: '?product=1' };
  globalThis.innerWidth = 1100;
  if (companion) globalThis.desktopShell = { isDesktop: true, companion };
  else delete globalThis.desktopShell;
}

function makeInstance(answers = { notice: 'A quiet morning', emotion: 'Calm', nextFocus: 'Tea' }) {
  const inst = Object.create(TigerReflectionMoment.prototype);
  inst._reflectionCompanionBusy = false;
  inst._reflectionCompanionSettled = false;
  inst.flow = { hasAnyAnswer: () => true, getResult: () => answers };
  inst.shown = [];
  inst.busyDuringSync = [];
  inst._syncReflectionCompanionOffer = function () {
    this.busyDuringSync.push(this._reflectionCompanionBusy);
  };
  inst._showReflectionCompanionObservation = function (resolved) {
    this.shown.push({ ...resolved, busy: this._reflectionCompanionBusy });
    this._reflectionCompanionSettled = true;
  };
  return inst;
}

/** Fake bridge whose phase flips to ready after ensureReady (unless told otherwise). */
function makeBridge({
  phase = 'idle',
  focusing = false,
  ensure = 'ready',
  withEnsure = true,
  generateResult = { ok: true, gateVersion: 'g1', text: 'Your tea is cooling beside you.' }
} = {}) {
  const calls = [];
  const state = { phase, focusing };
  const bridge = {
    calls,
    state,
    async getStatus() {
      calls.push('getStatus');
      return { ...state };
    },
    async generate(payload) {
      calls.push('generate');
      bridge.generatePayload = payload;
      return generateResult;
    }
  };
  if (withEnsure) {
    bridge.ensureReady = async () => {
      calls.push('ensureReady');
      if (ensure === 'throw') throw new Error('load failed');
      if (ensure === 'ready') {
        state.phase = 'ready';
        return { ok: true, ...state };
      }
      if (ensure === 'timeout') return { ok: false, reason: 'timeout', ...state };
      if (ensure === 'defer') {
        await bridge.deferPromise;
        state.phase = 'ready';
        return { ok: true, ...state };
      }
      return { ok: false, reason: ensure, ...state };
    };
  }
  return bridge;
}

test('paid en, idle: click calls ensureReady, re-reads status, then generate', async () => {
  const bridge = makeBridge({ phase: 'idle' });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.deepEqual(bridge.calls, ['getStatus', 'ensureReady', 'getStatus', 'generate']);
  assert.equal(inst.shown.length, 1);
  assert.equal(inst.shown[0].source, 'generate');
  assert.equal(inst.shown[0].text, 'Your tea is cooling beside you.');
});

test('paid, loading phase: ensureReady then generate', async () => {
  const bridge = makeBridge({ phase: 'loading' });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.deepEqual(bridge.calls, ['getStatus', 'ensureReady', 'getStatus', 'generate']);
  assert.equal(inst.shown[0].source, 'generate');
});

test('paid ja, idle: ensureReady then generate', async () => {
  const bridge = makeBridge({ phase: 'idle' });
  installEnv({ paid: true, companion: bridge });
  setLocale('ja', { persist: false });
  try {
    assert.equal(getLocale(), 'ja');
    const inst = makeInstance();
    await inst._onReflectionCompanionInvite();
    assert.deepEqual(bridge.calls, ['getStatus', 'ensureReady', 'getStatus', 'generate']);
    assert.equal(inst.shown[0].source, 'generate');
  } finally {
    setLocale('en', { persist: false });
  }
});

test('already ready: no ensureReady, generate directly', async () => {
  const bridge = makeBridge({ phase: 'ready' });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.deepEqual(bridge.calls, ['getStatus', 'generate']);
  assert.equal(inst.shown[0].source, 'generate');
});

test('ensureReady timeout: corpus_fallback, no generate', async () => {
  const bridge = makeBridge({ phase: 'idle', ensure: 'timeout' });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.deepEqual(bridge.calls, ['getStatus', 'ensureReady', 'getStatus']);
  assert.equal(inst.shown[0].source, 'corpus_fallback');
  assert.ok(inst.shown[0].text);
});

test('ensureReady throws: corpus_fallback, no generate, no error text shown', async () => {
  const bridge = makeBridge({ phase: 'idle', ensure: 'throw' });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.deepEqual(bridge.calls, ['getStatus', 'ensureReady', 'getStatus']);
  assert.equal(inst.shown[0].source, 'corpus_fallback');
  assert.equal(String(inst.shown[0].text).includes('load failed'), false);
});

test('ensureReady ok but still not ready: corpus_fallback', async () => {
  const bridge = makeBridge({ phase: 'loading', ensure: 'noop' });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.equal(bridge.calls.includes('generate'), false);
  assert.equal(inst.shown[0].source, 'corpus_fallback');
});

test('focusing: keeps fixed line, never ensureReady or generate', async () => {
  const bridge = makeBridge({ phase: 'idle', focusing: true });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.deepEqual(bridge.calls, ['getStatus']);
  assert.equal(inst.shown[0].source, 'corpus_fallback');
});

test('bridge without ensureReady: goes straight to generate', async () => {
  const bridge = makeBridge({ phase: 'idle', withEnsure: false });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.deepEqual(bridge.calls, ['getStatus', 'generate']);
  assert.equal(inst.shown[0].source, 'generate');
});

test('generated result without gateVersion still corpus_fallback', async () => {
  const bridge = makeBridge({
    phase: 'idle',
    generateResult: { ok: true, text: 'No gate version' }
  });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.ok(bridge.calls.includes('ensureReady'));
  assert.equal(inst.shown[0].source, 'corpus_fallback');
});

test('while waiting on ensureReady: busy stays on, second click does not retrigger', async () => {
  const bridge = makeBridge({ phase: 'idle', ensure: 'defer' });
  let release;
  bridge.deferPromise = new Promise((r) => {
    release = r;
  });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  const first = inst._onReflectionCompanionInvite();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(inst._reflectionCompanionBusy, true);
  await inst._onReflectionCompanionInvite();
  release();
  await first;
  assert.equal(bridge.calls.filter((c) => c === 'ensureReady').length, 1);
  assert.equal(bridge.calls.filter((c) => c === 'generate').length, 1);
  assert.equal(inst.shown.length, 1);
  assert.equal(inst.shown[0].source, 'generate');
  assert.equal(inst._reflectionCompanionBusy, false);
});

test('unpaid: corpus_fallback, bridge untouched (no ensureReady)', async () => {
  const bridge = makeBridge({ phase: 'idle' });
  installEnv({ paid: false, companion: bridge });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.deepEqual(bridge.calls, []);
  assert.equal(inst.shown[0].source, 'corpus_fallback');
});

test('non-en/ja gate returns before the bridge, so ensureReady is unreachable', () => {
  // zh is a draft locale (not selectable in the UI), so lock this by source order.
  const src = readFileSync(new URL('./TigerReflectionMoment.js', import.meta.url), 'utf8');
  const handler = src.slice(src.indexOf('async _onReflectionCompanionInvite()'));
  const end = handler.indexOf('_injectWideV2ReflectionHeightStyles');
  const body = end > 0 ? handler.slice(0, end) : handler;
  const gate = body.indexOf('if (!reflectionCompanionGenerateAllowed({ locale }))');
  const bridge = body.indexOf('getDesktopCompanionBridge()');
  const ensure = body.indexOf('companion.ensureReady()');
  assert.ok(gate > 0 && bridge > gate && ensure > bridge);
  assert.match(body.slice(gate, bridge), /return;/);
});

test('crisis answer: corpus_safety, no ensureReady', async () => {
  const bridge = makeBridge({ phase: 'idle' });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance({ notice: 'fine', emotion: 'ok', nextFocus: "I don't want to live" });
  await inst._onReflectionCompanionInvite();
  assert.deepEqual(bridge.calls, []);
  assert.equal(inst.shown[0].source, 'corpus_safety');
});

test('no desktop bridge: invite is not offered, nothing shown', async () => {
  installEnv({ paid: true, companion: null });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.equal(inst.shown.length, 0);
  assert.equal(inst._reflectionCompanionBusy, false);
});
