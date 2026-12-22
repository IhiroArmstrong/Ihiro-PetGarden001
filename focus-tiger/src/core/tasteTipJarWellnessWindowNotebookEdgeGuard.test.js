/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Offline edge guards for tasteLayerSync / tipJarGate / wellnessDisclaimerGate /
 * windowLayoutBridge / workEndPreference / yinAdaptationNotebook.
 * Pure Node, no network, no browser.
 */

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  flushPendingTasteLayerApply,
  prefetchTasteLayer,
  readTasteLayerQueryFlag,
  resetTasteLayerSyncForTests
} from './tasteLayerSync.js';
import {
  TASTE_LAYER_SCHEMA_VERSION,
  getTasteWeightOverlay,
  resetTasteLayerOverlayForTests
} from './tasteLayerOverlay.js';
import {
  LIGHT_COMPLETE_POOL,
  RISE_INTERRUPT_POOL,
  WELCOME_POOL
} from './sceneAnimationDispatcher.js';
import {
  TIP_JAR_STORAGE_KEY,
  consumeTipReturnQuery,
  markTipFromCheckoutReturn,
  markTipFromEmailRestore,
  normalizeTipLog,
  normalizeTipStatus,
  readTipStatus
} from './tipJarGate.js';
import {
  WELLNESS_DISCLAIMER_SEEN_KEY,
  hasSeenWellnessDisclaimer,
  markWellnessDisclaimerSeen,
  shouldOfferWellnessDisclaimerFirstCard
} from './wellnessDisclaimerGate.js';
import {
  applyWindowLayout,
  canUseWindowLayout,
  readWindowLayout
} from './windowLayoutBridge.js';
import {
  WORK_END_INVITE_DAY_STORAGE_KEY,
  WORK_END_PREFERENCE_STORAGE_KEY,
  evaluateWorkEndInvite,
  getWorkEndInviteShownDateKey,
  getWorkEndPreference,
  markWorkEndInviteShownForDate,
  normalizeWorkEndPreference,
  setWorkEndPreference
} from './workEndPreference.js';
import {
  buildYinAdaptationNotebookLines,
  yinAdaptationNotebookHasContent
} from './yinAdaptationNotebook.js';
import { YIN_ADAPTATION_STORAGE_KEY } from './yinAdaptationStore.js';
import { AWAKEN_CHECKIN_STORAGE_KEY } from './awakenCheckInStore.js';
import { FOCUS_DURATION_STORAGE_KEY } from './focusDuration.js';

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function quotaError() {
  const err = new Error('quota exceeded');
  err.name = 'QuotaExceededError';
  return err;
}

/** Reads work, writes (and removals) throw QuotaExceededError. */
function quotaStorage(seed = {}) {
  const base = memoryStorage(seed);
  return {
    map: base.map,
    getItem: base.getItem,
    setItem: () => {
      throw quotaError();
    },
    removeItem: () => {
      throw quotaError();
    }
  };
}

function throwingStorage() {
  return {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('SecurityError');
    },
    removeItem: () => {
      throw new Error('SecurityError');
    }
  };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// tasteLayerSync
// ---------------------------------------------------------------------------

const tasteBase = {
  cloudBaseUrl: 'https://cloud.invalid',
  locale: 'en',
  localDate: '2026-12-22',
  waitApplyMs: 0
};

function weightBody(minutes) {
  return {
    schemaVersion: TASTE_LAYER_SCHEMA_VERSION,
    riseInterruptPool: RISE_INTERRUPT_POOL.map((e) => ({ ...e })),
    welcomePool: WELCOME_POOL.map((e) => ({ ...e })),
    lightCompletePool: LIGHT_COMPLETE_POOL.map((e) => ({ ...e })),
    honestyLongMinMinutes: minutes
  };
}

describe('tasteLayerSync edge guard', () => {
  afterEach(() => {
    resetTasteLayerSyncForTests();
    resetTasteLayerOverlayForTests();
  });

  it('query flag parsing tolerates junk search strings', () => {
    assert.equal(readTasteLayerQueryFlag('?tasteLayer=1'), '1');
    assert.equal(readTasteLayerQueryFlag('tasteLayer=false'), '0');
    assert.equal(readTasteLayerQueryFlag('?tasteLayer=maybe'), null);
    assert.equal(readTasteLayerQueryFlag(null), null);
    assert.equal(readTasteLayerQueryFlag('%E0%A4%A'), null);
  });

  it('disabled fetch (no cloud base or tasteLayer=0) never calls postJson', async () => {
    let calls = 0;
    const postJson = async () => {
      calls += 1;
      return null;
    };
    const off = await prefetchTasteLayer({ ...tasteBase, cloudBaseUrl: '', postJson });
    assert.equal(off.weights, false);
    const forcedOff = await prefetchTasteLayer({
      ...tasteBase,
      search: '?tasteLayer=0',
      postJson
    });
    assert.equal(forcedOff.weights, false);
    assert.equal(calls, 0);
  });

  it('malformed / non-object / rejected responses fall back without throwing', async () => {
    const responses = [
      async () => null,
      async () => 'oops',
      async () => [],
      async () => ({ schemaVersion: -1, pool: 'x' }),
      async () => {
        throw new Error('network');
      }
    ];
    for (const postJson of responses) {
      resetTasteLayerSyncForTests();
      resetTasteLayerOverlayForTests();
      const result = await prefetchTasteLayer({ ...tasteBase, postJson });
      assert.deepEqual(result, {
        weights: false,
        dailyWisdom: false,
        quietLine: false,
        confideCopy: false,
        calmActionCopy: false,
        companionChannelCopy: false
      });
      assert.equal(getTasteWeightOverlay(), null);
    }
  });

  it('hanging requests time out and resolve to local fallback', async () => {
    const result = await prefetchTasteLayer({
      ...tasteBase,
      timeoutMs: 20,
      postJson: () => new Promise(() => {})
    });
    assert.equal(result.weights, false);
  });

  it('non-finite timeoutMs does not hang or throw', async () => {
    const result = await prefetchTasteLayer({
      ...tasteBase,
      timeoutMs: Number.NaN,
      postJson: async (path) => (path === '/api/emotion-weight' ? weightBody(45) : null)
    });
    assert.equal(result.weights, true);
  });

  it('a valid weight overlay differing from the local freeze is applied', async () => {
    const result = await prefetchTasteLayer({
      ...tasteBase,
      postJson: async (path) => (path === '/api/emotion-weight' ? weightBody(45) : null)
    });
    assert.equal(result.weights, true);
    assert.equal(getTasteWeightOverlay()?.honestyLongMinMinutes, 45);
  });

  it('older concurrent sync finishing late does not overwrite the newer result', async () => {
    const delayed = (ms, minutes) => async (path) => {
      if (path !== '/api/emotion-weight') return null;
      await sleep(ms);
      return weightBody(minutes);
    };
    const older = prefetchTasteLayer({ ...tasteBase, postJson: delayed(60, 42) });
    await sleep(10);
    const newer = prefetchTasteLayer({ ...tasteBase, postJson: delayed(5, 77) });
    const newerResult = await newer;
    assert.equal(newerResult.weights, true);
    assert.equal(getTasteWeightOverlay()?.honestyLongMinMinutes, 77);
    const olderResult = await older;
    assert.equal(olderResult.weights, false);
    assert.equal(getTasteWeightOverlay()?.honestyLongMinMinutes, 77);
  });

  it('stale pending overlay from an older sync is not flushed over a newer one', async () => {
    let busy = true;
    const delayed = (ms, minutes) => async (path) => {
      if (path !== '/api/emotion-weight') return null;
      await sleep(ms);
      return weightBody(minutes);
    };
    const older = prefetchTasteLayer({
      ...tasteBase,
      canApply: () => !busy,
      postJson: delayed(40, 42)
    });
    await sleep(5);
    const newer = prefetchTasteLayer({
      ...tasteBase,
      canApply: () => !busy,
      postJson: delayed(5, 77)
    });
    await Promise.all([older, newer]);
    busy = false;
    await sleep(900);
    assert.equal(getTasteWeightOverlay()?.honestyLongMinMinutes, 77);
  });

  it('reset drops pending overlays so a later flush applies nothing', async () => {
    await prefetchTasteLayer({
      ...tasteBase,
      canApply: () => false,
      waitApplyMs: 0,
      postJson: async (path) => (path === '/api/emotion-weight' ? weightBody(45) : null)
    });
    resetTasteLayerSyncForTests();
    assert.equal(flushPendingTasteLayerApply(() => true), false);
    assert.equal(getTasteWeightOverlay(), null);
  });

  it('pending overlay is applied once chrome becomes free', async () => {
    let busy = true;
    await prefetchTasteLayer({
      ...tasteBase,
      canApply: () => !busy,
      postJson: async (path) => (path === '/api/emotion-weight' ? weightBody(45) : null)
    });
    assert.equal(getTasteWeightOverlay(), null);
    busy = false;
    await sleep(900);
    assert.equal(getTasteWeightOverlay()?.honestyLongMinMinutes, 45);
  });
});

// ---------------------------------------------------------------------------
// tipJarGate
// ---------------------------------------------------------------------------

describe('tipJarGate edge guard', () => {
  it('corrupt or non-object stored JSON reads as not tipped', () => {
    for (const raw of ['{bad', 'null', '[]', '"str"', '42']) {
      const status = readTipStatus(memoryStorage({ [TIP_JAR_STORAGE_KEY]: raw }));
      assert.equal(status.tipped, false, raw);
      assert.equal(status.tipCount, 0, raw);
      assert.deepEqual(status.tipLog, [], raw);
    }
  });

  it('non-finite / negative counts and log rows are dropped', () => {
    const status = normalizeTipStatus({
      tipped: true,
      tipCount: 'abc',
      tipLog: [{ at: 'x', n: Number.NaN }, null, 3, { at: '', n: 2 }, { at: 'y', n: Infinity }]
    });
    assert.equal(status.tipCount, 0);
    assert.deepEqual(status.tipLog, []);
    assert.equal(normalizeTipStatus({ tipCount: Infinity }).tipCount, 0);
    assert.equal(normalizeTipStatus({ tipCount: -5 }).tipCount, 0);
    assert.equal(normalizeTipStatus({ tipCount: 2.9 }).tipCount, 2);
    assert.deepEqual(normalizeTipLog('nope'), []);
  });

  it('__proto__ in stored JSON does not pollute Object.prototype', () => {
    const raw = '{"__proto__":{"tipPolluted":true},"constructor":{"x":1},"tipped":true}';
    const status = readTipStatus(memoryStorage({ [TIP_JAR_STORAGE_KEY]: raw }));
    assert.equal(status.tipped, true);
    assert.equal(/** @type {any} */ ({}).tipPolluted, undefined);
    assert.equal(Object.getPrototypeOf(status), Object.prototype);
  });

  it('storage getter/reader throwing falls back to defaults', () => {
    assert.equal(readTipStatus(throwingStorage()).tipped, false);
    assert.equal(readTipStatus(null).tipped, false);
  });

  it('email restore with non-finite tipCount falls back to 1', () => {
    for (const tipCount of [Number.NaN, Infinity, -3, 0, 'abc']) {
      const storage = memoryStorage();
      const result = markTipFromEmailRestore(storage, { email: 'A@B.C ', tipCount });
      assert.equal(result.tipCount, 1, String(tipCount));
      assert.equal(readTipStatus(storage).email, 'a@b.c');
    }
  });

  it('checkout return records the tip and strips the query on success', () => {
    const storage = memoryStorage();
    let replaced = null;
    const ret = consumeTipReturnQuery({
      storage,
      search: '?tip=1&product=1',
      replaceUrl: (u) => {
        replaced = u;
      },
      now: () => new Date('2026-12-22T04:00:00.000Z')
    });
    assert.equal(ret.consumed, true);
    assert.equal(ret.outcome, 'success');
    assert.equal(ret.tipCount, 1);
    assert.equal(replaced, '?product=1');
    assert.equal(readTipStatus(storage).tipped, true);
  });

  it('quota failure on checkout return is not reported as success and keeps ?tip=1', () => {
    const storage = quotaStorage();
    let replaced = null;
    const ret = consumeTipReturnQuery({
      storage,
      search: '?tip=1&product=1',
      replaceUrl: (u) => {
        replaced = u;
      }
    });
    assert.equal(ret.consumed, false);
    assert.equal(ret.outcome, null);
    assert.equal(ret.tipCount, 0);
    assert.deepEqual(ret.newlyAddedIds, []);
    assert.equal(replaced, null);
    assert.equal(readTipStatus(storage).tipped, false);
  });

  it('legacy tea=1 return under quota failure also keeps the query', () => {
    let replaced = null;
    const ret = consumeTipReturnQuery({
      storage: quotaStorage(),
      search: '?tea=success',
      replaceUrl: (u) => {
        replaced = u;
      }
    });
    assert.equal(ret.outcome, null);
    assert.equal(replaced, null);
  });

  it('markTipFromCheckoutReturn exposes persisted=false on quota failure', () => {
    const failed = markTipFromCheckoutReturn(quotaStorage());
    assert.equal(failed.persisted, false);
    const ok = markTipFromCheckoutReturn(memoryStorage());
    assert.equal(ok.persisted, true);
    // Missing storage keeps the legacy optimistic result.
    assert.equal(markTipFromCheckoutReturn(null).persisted, true);
  });

  it('repeat tip under quota failure keeps the previously stored count', () => {
    const storage = quotaStorage({
      [TIP_JAR_STORAGE_KEY]: JSON.stringify({ tipped: true, tipCount: 2 })
    });
    const ret = consumeTipReturnQuery({ storage, search: '?tip=1', replaceUrl: () => {} });
    assert.equal(ret.outcome, null);
    assert.equal(readTipStatus(storage).tipCount, 2);
  });

  it('cancel return never writes and is still consumed', () => {
    const storage = quotaStorage();
    let replaced = null;
    const ret = consumeTipReturnQuery({
      storage,
      search: '?tip=cancel&product=1',
      replaceUrl: (u) => {
        replaced = u;
      }
    });
    assert.equal(ret.outcome, 'cancel');
    assert.equal(replaced, '?product=1');
  });

  it('quota failure on email restore does not throw', () => {
    assert.doesNotThrow(() =>
      markTipFromEmailRestore(quotaStorage(), { email: 'a@b.c', tipCount: 2 })
    );
  });
});

// ---------------------------------------------------------------------------
// wellnessDisclaimerGate
// ---------------------------------------------------------------------------

describe('wellnessDisclaimerGate edge guard', () => {
  it('only the exact stored "1" counts as seen', () => {
    for (const raw of ['true', 'yes', '0', '', '{}']) {
      assert.equal(
        hasSeenWellnessDisclaimer(memoryStorage({ [WELLNESS_DISCLAIMER_SEEN_KEY]: raw })),
        false,
        raw
      );
    }
    const storage = memoryStorage();
    markWellnessDisclaimerSeen(storage);
    assert.equal(hasSeenWellnessDisclaimer(storage), true);
  });

  it('repeated confirmation is idempotent', () => {
    const storage = memoryStorage();
    markWellnessDisclaimerSeen(storage);
    markWellnessDisclaimerSeen(storage);
    assert.equal(storage.map.get(WELLNESS_DISCLAIMER_SEEN_KEY), '1');
    assert.equal(storage.map.size, 1);
  });

  it('quota failure on mark does not throw and stays unseen', () => {
    const storage = quotaStorage();
    assert.doesNotThrow(() => markWellnessDisclaimerSeen(storage));
    assert.equal(hasSeenWellnessDisclaimer(storage), false);
  });

  it('missing or throwing storage is tolerated', () => {
    assert.equal(hasSeenWellnessDisclaimer(null), false);
    assert.equal(hasSeenWellnessDisclaimer(throwingStorage()), false);
    assert.doesNotThrow(() => markWellnessDisclaimerSeen(undefined));
    assert.doesNotThrow(() => markWellnessDisclaimerSeen(throwingStorage()));
  });

  it('first card stays off by default and honours QA flags', () => {
    const storage = memoryStorage();
    assert.equal(shouldOfferWellnessDisclaimerFirstCard(storage, ''), false);
    assert.equal(shouldOfferWellnessDisclaimerFirstCard(storage, '?wellnessFirst=1'), true);
    assert.equal(
      shouldOfferWellnessDisclaimerFirstCard(storage, '?wellnessFirst=1&wellnessFirst=0'),
      false
    );
    assert.equal(shouldOfferWellnessDisclaimerFirstCard(storage, '?wellnessFirst=10'), false);
  });
});

// ---------------------------------------------------------------------------
// windowLayoutBridge
// ---------------------------------------------------------------------------

function desktopGlobal(shell) {
  return { desktopShell: { isDesktop: true, ...shell } };
}

describe('windowLayoutBridge edge guard', () => {
  it('missing bridge / web runtime falls back to regular without throwing', async () => {
    for (const g of [{}, { desktopShell: null }, { desktopShell: { isDesktop: false } }, null]) {
      assert.equal(canUseWindowLayout(g), false);
      assert.equal(await readWindowLayout(g), 'regular');
      assert.deepEqual(await applyWindowLayout('fullscreen', g), {
        layout: 'regular',
        saved: false
      });
    }
  });

  it('desktop shell without applyWindowLayout is unusable', async () => {
    const g = desktopGlobal({ getWindowLayout: async () => 'fullscreen' });
    assert.equal(canUseWindowLayout(g), false);
    assert.equal(await readWindowLayout(g), 'regular');
  });

  it('throwing desktopShell getter is treated as no bridge', async () => {
    const g = {
      get desktopShell() {
        throw new Error('blocked');
      }
    };
    assert.equal(canUseWindowLayout(g), false);
    assert.equal(await readWindowLayout(g), 'regular');
  });

  it('IPC rejection or synchronous throw falls back safely', async () => {
    const rejecting = desktopGlobal({
      getWindowLayout: async () => {
        throw new Error('ipc');
      },
      applyWindowLayout: async () => {
        throw new Error('ipc');
      }
    });
    assert.equal(await readWindowLayout(rejecting), 'regular');
    assert.deepEqual(await applyWindowLayout('companion', rejecting), {
      layout: 'regular',
      saved: false
    });
    const syncThrow = desktopGlobal({
      getWindowLayout: () => {
        throw new Error('sync');
      },
      applyWindowLayout: () => {
        throw new Error('sync');
      }
    });
    assert.equal(await readWindowLayout(syncThrow), 'regular');
    assert.deepEqual(await applyWindowLayout('fullscreen', syncThrow), {
      layout: 'regular',
      saved: false
    });
  });

  it('unknown layout values from the shell normalize to regular', async () => {
    for (const v of ['weird', 42, null, undefined, {}]) {
      const g = desktopGlobal({
        getWindowLayout: async () => v,
        applyWindowLayout: async () => ({ layout: v, saved: true })
      });
      assert.equal(await readWindowLayout(g), 'regular');
      assert.equal((await applyWindowLayout('companion', g)).layout, 'regular');
    }
  });

  it('saved=false from the shell is propagated; missing saved defaults to true', async () => {
    const failed = desktopGlobal({
      applyWindowLayout: async () => ({ layout: 'companion', saved: false })
    });
    assert.deepEqual(await applyWindowLayout('companion', failed), {
      layout: 'companion',
      saved: false
    });
    const ok = desktopGlobal({
      applyWindowLayout: async (action) => ({ layout: action })
    });
    assert.deepEqual(await applyWindowLayout('fullscreen', ok), {
      layout: 'fullscreen',
      saved: true
    });
  });

  it('passes only companion/fullscreen actions to the shell', async () => {
    const seen = [];
    const g = desktopGlobal({
      applyWindowLayout: async (action) => {
        seen.push(action);
        return { layout: action, saved: true };
      }
    });
    await applyWindowLayout('fullscreen', g);
    await applyWindowLayout('companion', g);
    await applyWindowLayout(/** @type {any} */ ('bogus'), g);
    assert.deepEqual(seen, ['fullscreen', 'companion', 'companion']);
  });
});

// ---------------------------------------------------------------------------
// workEndPreference
// ---------------------------------------------------------------------------

describe('workEndPreference edge guard', () => {
  it('rejects non-numeric, fractional and out-of-range clock values', () => {
    for (const v of [
      null,
      [],
      '18:00',
      { hour: '18', minute: 0 },
      { hour: 18.5, minute: 0 },
      { hour: 24, minute: 0 },
      { hour: -1, minute: 0 },
      { hour: 18, minute: 60 },
      { hour: Number.NaN, minute: 0 },
      { hour: 18, minute: Infinity },
      { hour: null, minute: null },
      { hour: true, minute: false }
    ]) {
      assert.equal(normalizeWorkEndPreference(v), null, JSON.stringify(v));
    }
    assert.deepEqual(normalizeWorkEndPreference({ hour: 0, minute: 0 }), { hour: 0, minute: 0 });
    assert.deepEqual(normalizeWorkEndPreference({ hour: 23, minute: 59 }), {
      hour: 23,
      minute: 59
    });
  });

  it('corrupt stored JSON reads as no preference', () => {
    for (const raw of ['{bad', 'null', '[]', '"18:00"', '{"hour":"7","minute":0}']) {
      assert.equal(
        getWorkEndPreference({ storage: memoryStorage({ [WORK_END_PREFERENCE_STORAGE_KEY]: raw }) }),
        null,
        raw
      );
    }
    assert.equal(getWorkEndPreference({ storage: throwingStorage() }), null);
    assert.equal(getWorkEndPreference({ storage: null }), null);
  });

  it('invalid writes are refused and quota failures return false', () => {
    const storage = memoryStorage();
    assert.equal(setWorkEndPreference(/** @type {any} */ ('18:00'), { storage }), false);
    assert.equal(setWorkEndPreference({ hour: 25, minute: 0 }, { storage }), false);
    assert.equal(storage.map.size, 0);
    assert.equal(setWorkEndPreference({ hour: 18, minute: 30 }, { storage }), true);
    assert.deepEqual(getWorkEndPreference({ storage }), { hour: 18, minute: 30 });

    const full = quotaStorage({
      [WORK_END_PREFERENCE_STORAGE_KEY]: JSON.stringify({ hour: 17, minute: 0 })
    });
    assert.equal(setWorkEndPreference({ hour: 18, minute: 0 }, { storage: full }), false);
    assert.equal(setWorkEndPreference(null, { storage: full }), false);
    assert.deepEqual(getWorkEndPreference({ storage: full }), { hour: 17, minute: 0 });
    assert.equal(setWorkEndPreference({ hour: 18, minute: 0 }, { storage: null }), false);
  });

  it('invite-day marker: corrupt JSON, invalid key and quota failure', () => {
    assert.equal(
      getWorkEndInviteShownDateKey({
        storage: memoryStorage({ [WORK_END_INVITE_DAY_STORAGE_KEY]: '{bad' })
      }),
      null
    );
    assert.equal(
      getWorkEndInviteShownDateKey({
        storage: memoryStorage({ [WORK_END_INVITE_DAY_STORAGE_KEY]: '{"dateKey":5}' })
      }),
      null
    );
    const storage = memoryStorage();
    assert.equal(markWorkEndInviteShownForDate(/** @type {any} */ (5), { storage }), false);
    assert.equal(markWorkEndInviteShownForDate('', { storage }), false);
    assert.equal(storage.map.size, 0);
    assert.equal(markWorkEndInviteShownForDate('2026-12-22', { storage: quotaStorage() }), false);
  });

  it('evaluate: invalid clock never shows the invite and does not throw', () => {
    const storage = memoryStorage({
      [WORK_END_PREFERENCE_STORAGE_KEY]: JSON.stringify({ hour: 0, minute: 0 })
    });
    for (const bad of [new Date('bad'), null, undefined, 'noon']) {
      const r = evaluateWorkEndInvite({ storage, now: () => /** @type {any} */ (bad) });
      assert.equal(r.shouldShow, false);
    }
  });

  it('evaluate: shows at/after work end, then daily cap blocks same day', () => {
    const storage = memoryStorage({
      [WORK_END_PREFERENCE_STORAGE_KEY]: JSON.stringify({ hour: 18, minute: 0 })
    });
    const at = (h, m) => () => new Date(2026, 11, 22, h, m);
    assert.equal(evaluateWorkEndInvite({ storage, now: at(17, 59) }).shouldShow, false);
    assert.equal(evaluateWorkEndInvite({ storage, now: at(18, 0) }).shouldShow, true);
    markWorkEndInviteShownForDate('2026-12-22', { storage });
    assert.deepEqual(evaluateWorkEndInvite({ storage, now: at(19, 0) }), {
      shouldShow: false,
      reason: 'daily-cap'
    });
    assert.equal(
      evaluateWorkEndInvite({ storage, now: () => new Date(2026, 11, 23, 19, 0) }).shouldShow,
      true
    );
  });
});

// ---------------------------------------------------------------------------
// yinAdaptationNotebook
// ---------------------------------------------------------------------------

describe('yinAdaptationNotebook edge guard', () => {
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

  function setGlobal(storage) {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      writable: true,
      value: storage
    });
  }

  afterEach(() => {
    if (originalLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', originalLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  });

  it('corrupt adaptation / check-in JSON yields no lines and does not throw', () => {
    for (const raw of ['{bad', 'null', '[]', '"x"']) {
      setGlobal(
        memoryStorage({
          [YIN_ADAPTATION_STORAGE_KEY]: raw,
          [AWAKEN_CHECKIN_STORAGE_KEY]: raw
        })
      );
      const lines = buildYinAdaptationNotebookLines({ storage: globalThis.localStorage });
      assert.ok(Array.isArray(lines));
      assert.deepEqual(lines, []);
    }
  });

  it('prototype keys in hiddenLines / suspendedRules do not pollute or hide lines', () => {
    const focusSeed = { [FOCUS_DURATION_STORAGE_KEY]: '25' };
    setGlobal(memoryStorage(focusSeed));
    const baseline = buildYinAdaptationNotebookLines({ storage: memoryStorage(focusSeed) });
    setGlobal(
      memoryStorage({
        ...focusSeed,
        [YIN_ADAPTATION_STORAGE_KEY]:
          '{"hiddenLines":{"__proto__":true,"constructor":true,"prototype":true},"suspendedRules":{"__proto__":true}}'
      })
    );
    const lines = buildYinAdaptationNotebookLines({ storage: memoryStorage(focusSeed) });
    assert.deepEqual(
      lines.map((l) => l.id),
      baseline.map((l) => l.id)
    );
    assert.equal(Object.getPrototypeOf({}), Object.prototype);
    assert.equal(/** @type {any} */ ({}).suspended, undefined);
  });

  it('non-object opts and non-finite now do not throw', () => {
    setGlobal(memoryStorage());
    for (const opts of [null, 5, 'x', undefined, { now: Infinity }, { now: -1 }, { now: {} }, { now: Number.NaN }, { todayKey: 5 }]) {
      const lines = buildYinAdaptationNotebookLines(/** @type {any} */ (opts));
      assert.ok(Array.isArray(lines), JSON.stringify(opts));
    }
  });

  it('storage whose getItem throws yields no lines', () => {
    setGlobal(memoryStorage());
    assert.deepEqual(buildYinAdaptationNotebookLines({ storage: throwingStorage() }), []);
    assert.equal(yinAdaptationNotebookHasContent(throwingStorage()), false);
    assert.equal(yinAdaptationNotebookHasContent(null), false);
  });

  it('remember-duration line appears when a focus duration pref exists', () => {
    const seed = { [FOCUS_DURATION_STORAGE_KEY]: '25' };
    setGlobal(memoryStorage(seed));
    const lines = buildYinAdaptationNotebookLines({ storage: memoryStorage(seed) });
    assert.ok(lines.some((l) => l.id === 'remember-duration'));
    assert.equal(yinAdaptationNotebookHasContent(memoryStorage(seed)), true);
  });
});
