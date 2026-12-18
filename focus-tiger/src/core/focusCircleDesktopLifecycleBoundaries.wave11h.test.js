/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wave 11-H · Focus Circle / daily wisdom / desktop lifecycle storage & timer boundaries.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FOCUS_CIRCLE_STORAGE_KEY,
  writeFocusCircleMembership
} from './focusCircleMembership.js';
import { resolveTodayWisdom } from './dailyWisdom.js';
import { resumePendingDesktopCheckout } from './desktopCheckoutConfirm.js';
import { bindDesktopCompanionShellUnload, createCompanionUnloadScheduler } from './desktopCompanionUnloadSchedule.js';
import { startFocusCircleOnlinePresence } from './focusCircleOnline.js';
import { formatFocusCirclePeerTraceLines } from './focusCirclePeerTraces.js';
import {
  peekFocusCirclePresence,
  resetFocusCirclePresenceForTests,
  startFocusCircleHeartbeat,
  startFocusCircleIdleObserverPeek,
  stopFocusCircleHeartbeat
} from './focusCirclePresence.js';
import { maybeWasHereMark } from './focusCircleWasHere.js';
import {
  readRespondedTraceIds,
  rememberRespondedTraceId,
  shouldOfferWitnessLeaveAfterRise,
  startFocusCircleWitnessIdleObserverPeek
} from './focusCircleWitness.js';

const MEMBERSHIP = {
  circleId: '11111111-1111-4111-8111-111111111111',
  memberId: '22222222-2222-4222-8222-222222222222',
  code: 'ABC234',
  memberCount: 2
};
const OTHER = {
  circleId: '33333333-3333-4333-8333-333333333333',
  memberId: '44444444-4444-4444-8444-444444444444',
  code: 'XYZ789',
  memberCount: 3
};

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    failWrites: false,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem(k, v) {
      if (this.failWrites) {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    }
  };
}

function withBlockedStorage(fn) {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      const err = new Error('denied');
      err.name = 'SecurityError';
      throw err;
    }
  });
  const restore = () => {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else delete globalThis.localStorage;
  };
  return Promise.resolve()
    .then(fn)
    .finally(restore);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe('wave11h blocked localStorage never throws SecurityError', () => {
  it('daily wisdom, checkout resume, peer traces, was-here, presence, witness, online', async () => {
    await withBlockedStorage(async () => {
      assert.doesNotThrow(() => resolveTodayWisdom({ skipEntitlementCheck: true }));
      await assert.doesNotReject(() =>
        resumePendingDesktopCheckout({ search: '', postJson: async () => ({}) })
      );
      assert.doesNotThrow(() =>
        formatFocusCirclePeerTraceLines({
          trace: { traceId: 't', phraseKey: 'X', authorMemberId: 'm', hasResponded: false },
          t: (k) => k
        })
      );
      assert.doesNotThrow(() => maybeWasHereMark({ elapsedSeconds: 120 }));
      resetFocusCirclePresenceForTests();
      assert.doesNotThrow(() => startFocusCircleIdleObserverPeek({}));
      await assert.doesNotReject(() => peekFocusCirclePresence({}));
      assert.doesNotThrow(() => startFocusCircleHeartbeat({}));
      await assert.doesNotReject(() => stopFocusCircleHeartbeat({}));
      assert.doesNotThrow(() => startFocusCircleWitnessIdleObserverPeek({}));
      assert.doesNotThrow(() => shouldOfferWitnessLeaveAfterRise(120));
      assert.doesNotThrow(() => readRespondedTraceIds());
      assert.doesNotThrow(() => rememberRespondedTraceId(undefined, 't1'));
      let stop;
      assert.doesNotThrow(() => {
        stop = startFocusCircleOnlinePresence({ target: { addEventListener() {}, removeEventListener() {} } });
      });
      stop?.();
      resetFocusCirclePresenceForTests();
    });
  });
});

describe('wave11h online heartbeat stale completion', () => {
  async function runWithChange(change) {
    const prevShell = globalThis.desktopShell;
    globalThis.desktopShell = { isDesktop: true };
    try {
      const storage = memoryStorage({
        [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP)
      });
      let release;
      const postCircle = async () => {
        await new Promise((r) => {
          release = r;
        });
        return { ok: true, membership: { ...MEMBERSHIP, memberCount: 5 } };
      };
      const stop = startFocusCircleOnlinePresence({
        storage,
        search: '',
        startDelayMs: 0,
        intervalMs: 100000,
        postCircle,
        target: { addEventListener() {}, removeEventListener() {} },
        isHidden: () => false
      });
      await sleep(5);
      assert.equal(typeof release, 'function');
      change(storage);
      release();
      await sleep(5);
      stop();
      return storage.getItem(FOCUS_CIRCLE_STORAGE_KEY);
    } finally {
      if (prevShell === undefined) delete globalThis.desktopShell;
      else globalThis.desktopShell = prevShell;
    }
  }

  it('does not resurrect membership after the user left the circle', async () => {
    const stored = await runWithChange((s) => writeFocusCircleMembership(s, null));
    assert.equal(stored, null);
  });

  it('does not overwrite a circle the user switched to', async () => {
    const stored = await runWithChange((s) => writeFocusCircleMembership(s, OTHER));
    assert.equal(JSON.parse(stored).circleId, OTHER.circleId);
  });

  it('still writes the new member count when membership is unchanged', async () => {
    const stored = await runWithChange(() => {});
    assert.equal(JSON.parse(stored).memberCount, 5);
  });
});

describe('wave11h witness responded ids survive failed writes', () => {
  it('keeps a responded trace id in memory when setItem throws, and persists on next success', () => {
    const storage = memoryStorage();
    storage.failWrites = true;
    rememberRespondedTraceId(storage, 'trace-a');
    assert.deepEqual([...readRespondedTraceIds(storage)], ['trace-a']);
    storage.failWrites = false;
    rememberRespondedTraceId(storage, 'trace-b');
    const raw = JSON.parse(storage.getItem('focus-tiger.focus-circle-witness-responded.v1'));
    assert.deepEqual(raw.sort(), ['trace-a', 'trace-b']);
    assert.deepEqual([...readRespondedTraceIds(storage)].sort(), ['trace-a', 'trace-b']);
  });
});

describe('wave11h companion unload shell visibility snapshot race', () => {
  function harness() {
    const scheduler = createCompanionUnloadScheduler({
      graceMs: 1000,
      setTimer: () => 1,
      clearTimer: () => {}
    });
    let live;
    let resolveSnapshot;
    let removed = false;
    const shell = {
      onShellVisibility: (cb) => {
        live = cb;
        return () => {
          removed = true;
        };
      },
      getShellVisibility: () =>
        new Promise((r) => {
          resolveSnapshot = r;
        })
    };
    const unbind = bindDesktopCompanionShellUnload(scheduler, shell);
    return {
      scheduler,
      live: (p) => live(p),
      snapshot: (p) => resolveSnapshot(p),
      unbind,
      removed: () => removed
    };
  }

  it('ignores a stale hidden snapshot that resolves after a live visible event', async () => {
    const h = harness();
    h.live({ hidden: false });
    h.snapshot({ hidden: true });
    await sleep(5);
    assert.equal(h.scheduler.isScheduled(), false);
  });

  it('still applies the initial snapshot when no live event arrived', async () => {
    const h = harness();
    h.snapshot({ hidden: true });
    await sleep(5);
    assert.equal(h.scheduler.isScheduled(), true);
  });

  it('ignores a snapshot that resolves after unbind', async () => {
    const h = harness();
    h.unbind();
    h.snapshot({ hidden: true });
    await sleep(5);
    assert.equal(h.removed(), true);
    assert.equal(h.scheduler.isScheduled(), false);
  });
});

