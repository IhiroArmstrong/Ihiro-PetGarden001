/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Pack 1A: while the paid en/ja Reflection invite is waking a not-yet-ready local
// model (cold start, ~20–30 s), a gentle expectation line shows under
// "Listening…". It never shows when the model is already ready, and clears once
// the model is ready, the reply renders, the load fails, or Reflection closes.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  TigerReflectionMoment,
  reflectionLocalModelNeedsColdStart,
  REFLECTION_LOCAL_MODEL_COLD_START_HINT_KEY
} from './TigerReflectionMoment.js';
import { setLocale, getLocale, t, tInLocale } from '../locales/i18n.js';

const ADDON_KEY = 'focus-tiger.companion-entitlement.v1';
const SRC = readFileSync(new URL('./TigerReflectionMoment.js', import.meta.url), 'utf8');
const SLICE = JSON.parse(
  readFileSync(
    new URL('../locales/slices/stable-companion-l2.json', import.meta.url),
    'utf8'
  )
);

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
  globalThis.localStorage = memStorage(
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
  globalThis.location = { search: '?product=1' };
  globalThis.innerWidth = 1440;
  if (companion) globalThis.desktopShell = { isDesktop: true, companion };
  else delete globalThis.desktopShell;
}

function fakeEl() {
  return { hidden: true, style: {}, textContent: '', dataset: {} };
}

function makeInstance(answers = { notice: 'A quiet morning', emotion: 'Calm', nextFocus: 'Tea' }) {
  const inst = Object.create(TigerReflectionMoment.prototype);
  inst._reflectionCompanionBusy = false;
  inst._reflectionCompanionSettled = false;
  inst._awaitingLastEchoHold = true;
  inst.root = {};
  inst.flow = { hasAnyAnswer: () => true, getResult: () => answers };
  inst.companionInviteBtn = fakeEl();
  inst.companionObservationEl = fakeEl();
  inst.companionColdStartHintEl = fakeEl();
  inst.shown = [];
  inst.hintVisibleWhenShown = [];
  inst._speakReflectionCompanionObservation = () => {};
  const realShow = TigerReflectionMoment.prototype._showReflectionCompanionObservation;
  inst._showReflectionCompanionObservation = function (resolved) {
    this.hintVisibleWhenShown.push(!this.companionColdStartHintEl.hidden);
    this.shown.push(resolved);
    realShow.call(this, resolved);
  };
  return inst;
}

function hintVisible(inst) {
  return inst.companionColdStartHintEl.hidden === false;
}

function makeBridge({
  phase = 'idle',
  focusing = false,
  ensure = 'ready',
  withEnsure = true,
  deferGenerate = false,
  generateResult = { ok: true, gateVersion: 'g1', text: 'Your tea is cooling beside you.' }
} = {}) {
  const calls = [];
  const state = { phase, focusing };
  const bridge = {
    calls,
    state,
    hintDuringEnsure: null,
    hintDuringGenerate: null,
    async getStatus() {
      calls.push('getStatus');
      return { ...state };
    },
    async generate() {
      calls.push('generate');
      bridge.hintDuringGenerate = bridge.inst ? hintVisible(bridge.inst) : null;
      if (deferGenerate) await bridge.deferGeneratePromise;
      return generateResult;
    }
  };
  if (withEnsure) {
    bridge.ensureReady = async () => {
      calls.push('ensureReady');
      bridge.hintDuringEnsure = bridge.inst ? hintVisible(bridge.inst) : null;
      if (ensure === 'throw') throw new Error('load failed');
      if (ensure === 'ready') {
        state.phase = 'ready';
        return { ok: true, ...state };
      }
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

function deferred() {
  let release;
  const promise = new Promise((r) => {
    release = r;
  });
  return { promise, release };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

test('cold start (idle): hint shows under Listening… while ensureReady waits, clears once ready', async () => {
  const prev = getLocale();
  setLocale('en');
  try {
    const bridge = makeBridge({ phase: 'idle', ensure: 'defer' });
    const d = deferred();
    bridge.deferPromise = d.promise;
    installEnv({ paid: true, companion: bridge });
    const inst = makeInstance();
    bridge.inst = inst;
    assert.equal(hintVisible(inst), false);
    const run = inst._onReflectionCompanionInvite();
    await tick();
    assert.equal(bridge.hintDuringEnsure, true);
    assert.equal(hintVisible(inst), true);
    assert.equal(
      inst.companionColdStartHintEl.textContent,
      SLICE.en.REFLECTION_LOCAL_MODEL_COLD_START_HINT
    );
    assert.equal(inst.companionInviteBtn.textContent, 'Listening…');
    d.release();
    await run;
    assert.equal(bridge.hintDuringGenerate, false, 'hint clears once the model is ready');
    assert.equal(hintVisible(inst), false);
    assert.deepEqual(inst.hintVisibleWhenShown, [false]);
    assert.equal(inst.shown[0].source, 'generate');
  } finally {
    setLocale(prev);
  }
});

test('cold start (loading / downloading phase): hint shows while waking', async () => {
  for (const phase of ['loading', 'downloading']) {
    const bridge = makeBridge({ phase, ensure: 'defer' });
    const d = deferred();
    bridge.deferPromise = d.promise;
    installEnv({ paid: true, companion: bridge });
    const inst = makeInstance();
    bridge.inst = inst;
    const run = inst._onReflectionCompanionInvite();
    await tick();
    assert.equal(bridge.hintDuringEnsure, true, phase);
    d.release();
    await run;
    assert.equal(hintVisible(inst), false, phase);
  }
});

test('already ready: normal generation never shows the cold-start hint', async () => {
  const bridge = makeBridge({ phase: 'ready', deferGenerate: true });
  const d = deferred();
  bridge.deferGeneratePromise = d.promise;
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  bridge.inst = inst;
  const run = inst._onReflectionCompanionInvite();
  await tick();
  assert.deepEqual(bridge.calls, ['getStatus', 'generate']);
  assert.equal(bridge.hintDuringGenerate, false);
  assert.equal(hintVisible(inst), false);
  d.release();
  await run;
  assert.equal(hintVisible(inst), false);
  assert.equal(inst.shown[0].source, 'generate');
});

test('cold start then load timeout: hint clears, fixed observation line shows', async () => {
  const bridge = makeBridge({ phase: 'idle', ensure: 'timeout' });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  bridge.inst = inst;
  await inst._onReflectionCompanionInvite();
  assert.equal(bridge.hintDuringEnsure, true);
  assert.equal(hintVisible(inst), false);
  assert.equal(inst.shown[0].source, 'corpus_fallback');
});

test('cold start then ensureReady throws: hint clears, no error text', async () => {
  const bridge = makeBridge({ phase: 'idle', ensure: 'throw' });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  bridge.inst = inst;
  await inst._onReflectionCompanionInvite();
  assert.equal(bridge.hintDuringEnsure, true);
  assert.equal(hintVisible(inst), false);
  assert.equal(inst.shown[0].source, 'corpus_fallback');
});

test('bridge without ensureReady: hint shows during generate only when not ready', async () => {
  const cold = makeBridge({ phase: 'idle', withEnsure: false, deferGenerate: true });
  const d1 = deferred();
  cold.deferGeneratePromise = d1.promise;
  installEnv({ paid: true, companion: cold });
  const instCold = makeInstance();
  cold.inst = instCold;
  const runCold = instCold._onReflectionCompanionInvite();
  await tick();
  assert.equal(cold.hintDuringGenerate, true);
  d1.release();
  await runCold;
  assert.equal(hintVisible(instCold), false);

  const warm = makeBridge({ phase: 'ready', withEnsure: false, deferGenerate: true });
  const d2 = deferred();
  warm.deferGeneratePromise = d2.promise;
  installEnv({ paid: true, companion: warm });
  const instWarm = makeInstance();
  warm.inst = instWarm;
  const runWarm = instWarm._onReflectionCompanionInvite();
  await tick();
  assert.equal(warm.hintDuringGenerate, false);
  d2.release();
  await runWarm;
  assert.equal(hintVisible(instWarm), false);
});

test('focusing: fixed line, model not woken, no cold-start hint', async () => {
  const bridge = makeBridge({ phase: 'idle', focusing: true });
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  bridge.inst = inst;
  await inst._onReflectionCompanionInvite();
  assert.equal(bridge.hintDuringEnsure, null);
  assert.equal(hintVisible(inst), false);
  assert.equal(inst.shown[0].source, 'corpus_fallback');
});

test('unpaid: bridge untouched, no cold-start hint', async () => {
  const bridge = makeBridge({ phase: 'idle' });
  installEnv({ paid: false, companion: bridge });
  const inst = makeInstance();
  bridge.inst = inst;
  await inst._onReflectionCompanionInvite();
  assert.deepEqual(bridge.calls, []);
  assert.equal(hintVisible(inst), false);
});

test('Reflection closed while waking: hint clears and a late ready does not bring it back', async () => {
  const bridge = makeBridge({ phase: 'idle', ensure: 'defer' });
  const d = deferred();
  bridge.deferPromise = d.promise;
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  bridge.inst = inst;
  const run = inst._onReflectionCompanionInvite();
  await tick();
  assert.equal(hintVisible(inst), true);
  // Close: _finish drops the flow and hides the hint; teardown later drops root.
  inst.flow = null;
  inst._setReflectionColdStartHintVisible(false);
  assert.equal(hintVisible(inst), false);
  inst._setReflectionColdStartHintVisible(true);
  assert.equal(hintVisible(inst), false, 'cannot re-show after close');
  d.release();
  await run;
  assert.equal(hintVisible(inst), false);
});

test('leaving the last-echo hold (skip / continue) hides the hint via offer sync', async () => {
  const bridge = makeBridge({ phase: 'idle', ensure: 'defer' });
  const d = deferred();
  bridge.deferPromise = d.promise;
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  bridge.inst = inst;
  const run = inst._onReflectionCompanionInvite();
  await tick();
  assert.equal(hintVisible(inst), true);
  inst._awaitingLastEchoHold = false;
  inst._syncReflectionCompanionOffer();
  assert.equal(hintVisible(inst), false);
  d.release();
  await run;
  assert.equal(hintVisible(inst), false);
});

test('reset for a new Reflection open starts with the hint hidden', () => {
  assert.match(SRC, /open\(\{[\s\S]*?this\._reflectionCompanionSettled = false;/);
  const openBody = SRC.slice(SRC.indexOf('  open({'), SRC.indexOf('  dispose()'));
  assert.match(openBody, /_reflectionCompanionSettled = false;/);
  const finishBody = SRC.slice(SRC.indexOf('  _finish() {'), SRC.indexOf('  _liftOverlayForNarrowV2'));
  assert.match(finishBody, /this\._setReflectionColdStartHintVisible\(false\);/);
  const teardownBody = SRC.slice(SRC.indexOf('  _teardownDom() {'));
  assert.match(teardownBody, /this\.companionColdStartHintEl = null;/);
});

test('hint element sits right below the invite button and starts hidden', () => {
  const inviteAppend = SRC.indexOf('this.questionBlockEl.appendChild(this.companionInviteBtn);');
  const hintAppend = SRC.indexOf('this.questionBlockEl.appendChild(this.companionColdStartHintEl);');
  assert.ok(inviteAppend > 0 && hintAppend > inviteAppend);
  assert.match(SRC, /reflection-companion-cold-start-hint/);
  assert.doesNotMatch(SRC, /backdrop|spotlight|coachmark/i);
});

test('pure detector: ready → no cold start; idle/loading/downloading/error/null → cold start; focusing → never', () => {
  assert.equal(reflectionLocalModelNeedsColdStart({ phase: 'ready' }), false);
  for (const phase of ['idle', 'loading', 'downloading', 'unloading', 'error']) {
    assert.equal(reflectionLocalModelNeedsColdStart({ phase }), true, phase);
  }
  assert.equal(reflectionLocalModelNeedsColdStart(null), true);
  assert.equal(reflectionLocalModelNeedsColdStart({ phase: 'idle', focusing: true }), false);
});

test('EN / ZH / JA copy present, natural, no technical error wording', () => {
  const prev = getLocale();
  try {
    const key = REFLECTION_LOCAL_MODEL_COLD_START_HINT_KEY;
    for (const loc of ['en', 'zh', 'ja']) {
      const copy = SLICE[loc][key];
      assert.equal(typeof copy, 'string', loc);
      assert.ok(copy.trim().length > 0, loc);
      assert.match(copy, /20[–〜-]30/, loc);
      assert.doesNotMatch(copy, /error|fail|model|加载|模型|错误|失敗|エラー|モデル|ロード/i, loc);
      setLocale(loc);
      assert.equal(tInLocale(loc, key), copy, loc);
    }
    assert.match(SLICE.en[key], /Yin is right here with you/);
    assert.match(SLICE.zh[key], /阿寅一直陪着你/);
    assert.match(SLICE.ja[key], /寅はそばにいます/);
    assert.match(SLICE.ja[key], /[\u3040-\u30ff]/);
  } finally {
    setLocale(prev);
  }
});
