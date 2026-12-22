/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  FOCUS_CIRCLE_STORAGE_KEY,
  FOCUS_CIRCLE_SCHEMA_VERSION
} from './focusCircleMembership.js';
import { setFocusCirclePassiveShareEnabled } from './focusCirclePassiveShare.js';
import { LOTUS_POND_STORAGE_KEY } from './LotusPondStore.js';

import {
  FOCUS_CIRCLE_SITTING_EVENT,
  bindFocusCirclePresencePageHide,
  bindFocusCirclePresenceVisibilityPeek,
  clearFocusCirclePresenceSnapshot,
  getFocusCircleHereTodayOthersSnapshot,
  getFocusCircleSittingOthersSnapshot,
  isFocusCirclePresenceClientEnabled,
  isFocusCirclePresenceContributing,
  peekFocusCirclePresence,
  postFocusCirclePresence,
  resetFocusCirclePresenceForTests,
  scheduleFocusCirclePeek,
  setFocusCirclePresenceBusyProbe,
  setFocusCirclePresenceContributing,
  startFocusCircleHeartbeat,
  startFocusCircleIdleObserverPeek,
  stopFocusCircleHeartbeat,
  stopFocusCircleIdleObserverPeek
} from './focusCirclePresence.js';

import {
  FOCUS_CIRCLE_WAS_HERE_MARK_STORAGE_KEY,
  FOCUS_CIRCLE_WAS_HERE_MIN_SESSION_SECONDS,
  isFocusCircleWasHereClientEnabled,
  isWasHereEligibleSession,
  maybeWasHereMark,
  postFocusCircleWasHereMark,
  readFocusCircleWasHereQueryFlag,
  resetFocusCircleWasHereForTests
} from './focusCircleWasHere.js';

import {
  FOCUS_CIRCLE_WITNESS_CHANGE_EVENT,
  FOCUS_CIRCLE_WITNESS_RESPONDED_STORAGE_KEY,
  bindFocusCircleWitnessPageHide,
  clearFocusCircleWitnessSnapshot,
  getFocusCircleWitnessPeekSnapshot,
  hasWitnessPromptedThisSession,
  isFocusCircleWitnessClientEnabled,
  isWitnessEligibleSession,
  markWitnessPromptedThisSession,
  peekFocusCircleWitness,
  pickIdleWitnessTrace,
  postFocusCircleWitness,
  readFocusCircleWitnessQueryFlag,
  readRespondedTraceIds,
  rememberRespondedTraceId,
  resetFocusCircleWitnessForTests,
  resetFocusCircleWitnessSessionPrompt,
  scheduleFocusCircleWitnessPeek,
  setFocusCircleWitnessBusyProbe,
  shouldDismissWitnessLeavePickerOnSkip,
  shouldOfferWitnessLeaveAfterRise,
  startFocusCircleWitnessIdleObserverPeek,
  stopFocusCircleWitnessIdleObserverPeek,
  witnessSubmitErrorLocaleKey
} from './focusCircleWitness.js';

import {
  shouldScheduleFocusCircleWitnessPeekForSessionState,
  syncFocusCircleWitnessIdleObserverPeek
} from './focusCircleWitnessIdleSchedule.js';

import {
  growthJourneyDateGapDays,
  growthJourneyDetailModel,
  growthJourneyLifetimeText,
  growthJourneyReturnVisitDayKey,
  growthJourneyRhythmMarks
} from './growthJourneyDetail.js';

import {
  COMPANION_RHYTHM_MILESTONE_1_MINUTES,
  COMPANION_RHYTHM_MILESTONE_2_MINUTES,
  COMPANION_RHYTHM_MILESTONE_3_MINUTES,
  COMPANION_RHYTHM_MILESTONE_4_MINUTES,
  GROWTH_JOURNEY_FOCUS_STAGE_KEY,
  GROWTH_JOURNEY_INTEGRATED_MINUTES,
  GROWTH_JOURNEY_NOTICE_MINUTES,
  GROWTH_JOURNEY_PRACTICE_MINUTES,
  GROWTH_JOURNEY_STAGE_FLOOR_FIELD,
  GROWTH_JOURNEY_STAGE_FLOOR_KEY,
  GROWTH_JOURNEY_STEADY_MINUTES,
  applyGrowthJourneyFocusStageFromBackup,
  attachStageFloorToLotusValue,
  commitGrowthJourneyStageFloor,
  companionRhythmMilestoneForMinutes,
  companionRhythmMilestoneFromStageFloor,
  displayGrowthJourneyStage,
  growthJourneyStageFloorFromMilestone,
  growthJourneyStageIndex,
  growthJourneyTrackPosition,
  laterCompanionRhythmMilestone,
  laterGrowthJourneyStage,
  lotusValueWithoutStageFloor,
  mergeGrowthJourneyStageFloorFromLotus,
  migrateLegacyFocusStageIfNeeded,
  normalizeCompanionRhythmMilestone,
  normalizeFocusStage,
  normalizeGrowthJourneyStage,
  noteGrowthJourneyEligibleMinutes,
  raiseFurthestCompanionRhythmMilestone,
  raiseGrowthJourneyStageFloor,
  readFurthestCompanionRhythmMilestone,
  readGrowthJourneyFocusStage,
  readGrowthJourneyStageFloor,
  readStageFloorFromLotusValue,
  sanitizeGrowthJourneyFocusStageValue,
  stageForEligibleMinutes,
  writeGrowthJourneyFocusStage
} from './growthJourneyStage.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    _map: map
  };
}

function createMemberStorage(extra = {}) {
  return createMemoryStorage({
    [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify({
      circleId: '11111111-1111-4111-8111-111111111111',
      memberId: '22222222-2222-4222-8222-222222222222',
      code: 'ABC234',
      memberCount: 2
    }),
    ...extra
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ============================================================================
// 1. focusCirclePresence.js
// ============================================================================
describe('focusCirclePresence edge guards', () => {
  beforeEach(() => {
    resetFocusCirclePresenceForTests();
  });

  afterEach(() => {
    resetFocusCirclePresenceForTests();
  });

  it('rejects corrupt/null/boolean/empty-string counts and bad schemaVersion', async () => {
    const storage = createMemberStorage();
    const baseOpts = {
      storage,
      getBaseUrl: () => 'https://api.example.test'
    };

    for (const badBody of [
      null,
      'not-an-object',
      { schemaVersion: 999, sittingOthers: 1 },
      { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, sittingOthers: null },
      { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, sittingOthers: false },
      { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, sittingOthers: '' },
      { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, sittingOthers: '   ' },
      { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, sittingOthers: [] },
      { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, sittingOthers: -1 },
      { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, sittingOthers: Number.NaN },
      { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, sittingOthers: Infinity }
    ]) {
      const r = await postFocusCirclePresence({
        ...baseOpts,
        postJson: async () => badBody
      });
      assert.equal(r.ok, false);
      assert.equal(r.reason, 'bad_payload');
    }

    // Valid sittingOthers clamped at 7, corrupt hereTodayOthers ignored as null
    const ok = await postFocusCirclePresence({
      ...baseOpts,
      postJson: async () => ({
        schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
        sittingOthers: 42.9,
        hereTodayOthers: null
      })
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.sittingOthers, 7);
    assert.equal(ok.hereTodayOthers, null);
  });

  it('returns network error on postJson throw and handles unconfigured/no-membership', async () => {
    const storage = createMemberStorage();
    assert.equal(
      (await postFocusCirclePresence({ storage, getBaseUrl: () => '' })).reason,
      'cloud_api_unconfigured'
    );
    assert.equal(
      (
        await postFocusCirclePresence({
          storage: createMemoryStorage(),
          getBaseUrl: () => 'https://api.example.test'
        })
      ).reason,
      'no_membership'
    );
    const netFail = await postFocusCirclePresence({
      storage,
      getBaseUrl: () => 'https://api.example.test',
      postJson: async () => {
        throw new Error('offline');
      }
    });
    assert.equal(netFail.ok, false);
    assert.equal(netFail.reason, 'network');
  });

  it('clears both sittingOthers and hereTodayOthers when peek becomes disabled', async () => {
    const storage = createMemberStorage();
    const ok = await peekFocusCirclePresence({
      storage,
      search: '',
      getBaseUrl: () => 'https://api.example.test',
      postJson: async () => ({
        schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
        sittingOthers: 2,
        hereTodayOthers: 1
      })
    });
    assert.equal(ok.ok, true);
    assert.equal(getFocusCircleSittingOthersSnapshot(), 2);
    assert.equal(getFocusCircleHereTodayOthersSnapshot(), 1);

    const disabled = await peekFocusCirclePresence({
      storage: createMemoryStorage(),
      search: '',
      getBaseUrl: () => 'https://api.example.test'
    });
    assert.equal(disabled.ok, false);
    assert.equal(disabled.reason, 'disabled');
    assert.equal(getFocusCircleSittingOthersSnapshot(), null);
    assert.equal(getFocusCircleHereTodayOthersSnapshot(), null);
  });

  it('prevents concurrent peek re-entrancy and isolates throwing busyProbe', async () => {
    const storage = createMemberStorage();
    setFocusCirclePresenceBusyProbe(() => {
      throw new Error('probe boom');
    });

    let release;
    const gate = new Promise((r) => {
      release = r;
    });
    let calls = 0;
    const opts = {
      storage,
      search: '',
      getBaseUrl: () => 'https://api.example.test',
      postJson: async () => {
        calls += 1;
        await gate;
        return {
          schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
          sittingOthers: 1
        };
      }
    };

    const p1 = peekFocusCirclePresence(opts);
    const p2 = peekFocusCirclePresence(opts);
    const r2 = await p2;
    assert.equal(r2.ok, false);
    assert.equal(r2.reason, 'in_flight');
    release();
    const r1 = await p1;
    assert.equal(r1.ok, true);
    assert.equal(calls, 1);

    // Busy with retry=false and invalid non-function probe reset
    setFocusCirclePresenceBusyProbe(() => ({ busy: true, retry: false }));
    const rBusy = await peekFocusCirclePresence(opts);
    assert.equal(rBusy.reason, 'busy');
    setFocusCirclePresenceBusyProbe(null);
    assert.equal(isFocusCirclePresenceContributing(), false);
    setFocusCirclePresenceContributing(1);
    assert.equal(isFocusCirclePresenceContributing(), true);
  });

  it('prevents overlapping heartbeats and ignores stale heartbeat after stop', async () => {
    const storage = createMemberStorage();
    let releaseFirst;
    const firstGate = new Promise((r) => {
      releaseFirst = r;
    });
    let heartbeatCalls = 0;
    const opts = {
      storage,
      search: '',
      getBaseUrl: () => 'https://api.example.test',
      joinDelayMs: 0,
      heartbeatMs: 10,
      postJson: async (_path, init) => {
        const body = JSON.parse(init.body);
        if (body.action === 'presence_heartbeat') {
          heartbeatCalls += 1;
          await firstGate;
          return {
            schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
            sittingOthers: 5,
            hereTodayOthers: 1
          };
        }
        return {
          schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
          sittingOthers: 0
        };
      }
    };

    startFocusCircleHeartbeat(opts);
    await wait(35);
    // Even though heartbeatMs=10 elapsed multiple times, heartbeatInFlight kept calls at 1
    assert.equal(heartbeatCalls, 1);

    // Stop heartbeat while first heartbeat is still in flight
    const leaveRes = await stopFocusCircleHeartbeat(opts);
    assert.equal(leaveRes.ok, true);
    assert.equal(getFocusCircleSittingOthersSnapshot(), 0);

    // Now resolve the stale in-flight heartbeat: it must NOT overwrite snapshot with 5
    releaseFirst();
    await wait(15);
    assert.equal(getFocusCircleSittingOthersSnapshot(), 0);
  });

  it('guards non-finite/non-positive timer delays and stale idle observer epoch on restart', async () => {
    const storage = createMemberStorage();
    let releaseFirst;
    const firstGate = new Promise((r) => {
      releaseFirst = r;
    });
    let calls = 0;
    const optsA = {
      storage,
      search: '',
      getBaseUrl: () => 'https://api.example.test',
      delayMs: 0,
      intervalMs: 0, // invalid -> must NOT tight-loop, falls back to default 90s
      postJson: async () => {
        calls += 1;
        if (calls === 1) await firstGate;
        return {
          schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
          sittingOthers: calls
        };
      }
    };

    startFocusCircleIdleObserverPeek(optsA);
    await wait(15);
    assert.equal(calls, 1);

    // Restart while first tick is awaiting: stale tick must not clobber new observer
    startFocusCircleIdleObserverPeek({
      ...optsA,
      delayMs: 5000,
      intervalMs: Number.NaN
    });
    releaseFirst();
    await wait(25);
    assert.equal(calls, 1);
    stopFocusCircleIdleObserverPeek();

    // Non-finite delayMs on scheduleFocusCirclePeek should fall back instead of firing immediately
    let scheduledCalls = 0;
    scheduleFocusCirclePeek({
      storage,
      search: '',
      getBaseUrl: () => 'https://api.example.test',
      delayMs: Number.NaN,
      postJson: async () => {
        scheduledCalls += 1;
        return { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, sittingOthers: 1 };
      }
    });
    await wait(20);
    assert.equal(scheduledCalls, 0);
  });

  it('clears snapshots, dispatches event, and binds/unbinds pagehide & visibility listeners', () => {
    const events = [];
    const origDispatch = globalThis.dispatchEvent;
    globalThis.dispatchEvent = (ev) => {
      events.push(ev.type);
      return true;
    };
    try {
      clearFocusCirclePresenceSnapshot();
      assert.equal(getFocusCircleSittingOthersSnapshot(), null);
      assert.equal(getFocusCircleHereTodayOthersSnapshot(), null);
      assert.ok(events.includes(FOCUS_CIRCLE_SITTING_EVENT));
    } finally {
      globalThis.dispatchEvent = origDispatch;
    }

    const unbindHide = bindFocusCirclePresencePageHide();
    const unbindVis = bindFocusCirclePresenceVisibilityPeek(() => false);
    unbindHide();
    unbindVis();
    assert.equal(
      isFocusCirclePresenceClientEnabled({
        storage: createMemoryStorage(),
        cloudBaseUrl: ''
      }),
      false
    );
  });
});

// ============================================================================
// 2. focusCircleWasHere.js
// ============================================================================
describe('focusCircleWasHere edge guards', () => {
  beforeEach(() => {
    resetFocusCircleWasHereForTests();
  });

  afterEach(() => {
    resetFocusCircleWasHereForTests();
  });

  it('parses query flags and checks eligibility against non-finite/negative durations', () => {
    assert.equal(readFocusCircleWasHereQueryFlag('?focusCircleWasHere=0'), '0');
    assert.equal(readFocusCircleWasHereQueryFlag('focusCircleWasHere=false'), '0');
    assert.equal(readFocusCircleWasHereQueryFlag('?focusCircleWasHere=1'), null);
    assert.equal(readFocusCircleWasHereQueryFlag(''), null);

    assert.equal(isWasHereEligibleSession(FOCUS_CIRCLE_WAS_HERE_MIN_SESSION_SECONDS), true);
    assert.equal(isWasHereEligibleSession(FOCUS_CIRCLE_WAS_HERE_MIN_SESSION_SECONDS - 1), false);
    assert.equal(isWasHereEligibleSession(-10), false);
    assert.equal(isWasHereEligibleSession(Number.NaN), false);
    assert.equal(isWasHereEligibleSession(Infinity), false);
    assert.equal(isWasHereEligibleSession(-Infinity), false);
    assert.equal(isWasHereEligibleSession('not-a-number'), false);

    assert.equal(
      isFocusCircleWasHereClientEnabled({
        search: '?focusCircleWasHere=0',
        storage: createMemberStorage(),
        cloudBaseUrl: 'https://api.example.test'
      }),
      false
    );
  });

  it('sanitizes non-finite markedAtMs & nowMs without throwing RangeError', async () => {
    const storage = createMemberStorage();
    const sent = [];
    const res = await postFocusCircleWasHereMark({
      storage,
      getBaseUrl: () => 'https://api.example.test',
      markedAtMs: Number.NaN,
      postJson: async (_path, init) => {
        sent.push(JSON.parse(init.body));
        return { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, ok: true };
      }
    });
    assert.equal(res.ok, true);
    assert.equal(typeof sent[0].markedAtMs, 'number');
    assert.equal(Number.isFinite(sent[0].markedAtMs), true);

    // maybeWasHereMark with NaN / Infinity / negative nowMs must not throw RangeError
    const markRes = maybeWasHereMark({
      elapsedSeconds: 90,
      nowMs: Number.NaN,
      markedAtMs: Infinity,
      storage,
      search: '',
      getBaseUrl: () => 'https://api.example.test',
      postJson: async (_path, init) => {
        sent.push(JSON.parse(init.body));
        return { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, ok: true };
      }
    });
    assert.equal(markRes.skipped, false);
    assert.equal(markRes.scheduled, true);
    await wait(15);
    assert.equal(Number.isFinite(sent[1].markedAtMs), true);
  });

  it('dedupes concurrent in-flight maybeWasHereMark calls and survives quota failure', async () => {
    const baseStore = createMemberStorage({
      // Corrupt existing mark JSON should be tolerated
      [FOCUS_CIRCLE_WAS_HERE_MARK_STORAGE_KEY]: '{not-valid-json'
    });
    const quotaStorage = {
      getItem: (k) => baseStore.getItem(k),
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: (k) => baseStore.removeItem(k)
    };

    let release;
    const gate = new Promise((r) => {
      release = r;
    });
    let calls = 0;
    const opts = {
      elapsedSeconds: 120,
      nowMs: Date.UTC(2026, 11, 22, 10, 0, 0),
      timeZone: 'UTC',
      storage: quotaStorage,
      search: '',
      getBaseUrl: () => 'https://api.example.test',
      postJson: async () => {
        calls += 1;
        await gate;
        return { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, ok: true };
      }
    };

    const first = maybeWasHereMark(opts);
    const second = maybeWasHereMark(opts);
    assert.equal(first.scheduled, true);
    assert.equal(second.skipped, true);
    assert.equal(second.reason, 'in_flight');
    assert.equal(calls, 1);

    release();
    await wait(20);

    // Quota failed on setItem, but in-memory fallback prevents re-POSTing on the same day
    const third = maybeWasHereMark(opts);
    assert.equal(third.skipped, true);
    assert.equal(third.reason, 'already_marked_today');
    assert.equal(calls, 1);
  });

  it('handles server_rejected, bad_payload, timeout, network, and passive_share_off', async () => {
    const storage = createMemberStorage();
    setFocusCirclePassiveShareEnabled(storage, false);
    const offRes = maybeWasHereMark({
      elapsedSeconds: 120,
      storage,
      search: '',
      getBaseUrl: () => 'https://api.example.test'
    });
    assert.equal(offRes.reason, 'passive_share_off');

    const baseOpts = {
      storage: createMemberStorage(),
      getBaseUrl: () => 'https://api.example.test'
    };
    assert.equal(
      (
        await postFocusCircleWasHereMark({
          ...baseOpts,
          postJson: async () => ({
            schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
            ok: false
          })
        })
      ).reason,
      'server_rejected'
    );
    assert.equal(
      (
        await postFocusCircleWasHereMark({
          ...baseOpts,
          postJson: async () => ({ schemaVersion: 999, ok: true })
        })
      ).reason,
      'bad_payload'
    );
    assert.equal(
      (
        await postFocusCircleWasHereMark({
          ...baseOpts,
          postJson: async () => {
            const err = new Error('timeout');
            err.status = 408;
            throw err;
          }
        })
      ).reason,
      'timeout'
    );
    assert.equal(
      (
        await postFocusCircleWasHereMark({
          ...baseOpts,
          postJson: async () => {
            throw new Error('ECONNRESET');
          }
        })
      ).reason,
      'network'
    );
  });
});

// ============================================================================
// 3. focusCircleWitness.js
// ============================================================================
describe('focusCircleWitness edge guards', () => {
  beforeEach(() => {
    resetFocusCircleWitnessForTests();
  });

  afterEach(() => {
    resetFocusCircleWitnessForTests();
  });

  it('blocks prototype key lookup in witnessSubmitErrorLocaleKey', () => {
    for (const protoKey of [
      '__proto__',
      'constructor',
      'toString',
      'valueOf',
      'hasOwnProperty'
    ]) {
      assert.equal(
        witnessSubmitErrorLocaleKey(protoKey),
        'FOCUS_CIRCLE_WITNESS_SUBMIT_ERROR'
      );
    }
    assert.equal(
      witnessSubmitErrorLocaleKey('not_member'),
      'FOCUS_CIRCLE_WITNESS_SUBMIT_NOT_MEMBER'
    );
    assert.equal(
      witnessSubmitErrorLocaleKey(null),
      'FOCUS_CIRCLE_WITNESS_SUBMIT_ERROR'
    );
    assert.equal(shouldDismissWitnessLeavePickerOnSkip('no_membership'), true);
    assert.equal(shouldDismissWitnessLeavePickerOnSkip('__proto__'), false);
    assert.equal(shouldDismissWitnessLeavePickerOnSkip(null), false);
  });

  it('handles corrupt responded storage, non-string traceId, quota failure, and null respondedIds', () => {
    const storage = createMemoryStorage({
      [FOCUS_CIRCLE_WITNESS_RESPONDED_STORAGE_KEY]: '{bad-json'
    });
    assert.equal(readRespondedTraceIds(storage).size, 0);

    // Non-array JSON
    storage.setItem(FOCUS_CIRCLE_WITNESS_RESPONDED_STORAGE_KEY, '{"a":1}');
    assert.equal(readRespondedTraceIds(storage).size, 0);

    // Non-string traceId must be ignored
    rememberRespondedTraceId(storage, /** @type {any} */ (12345));
    rememberRespondedTraceId(storage, '');
    assert.equal(readRespondedTraceIds(storage).size, 0);

    // Quota failure keeps traceId in memory
    const quotaStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      }
    };
    rememberRespondedTraceId(quotaStore, 'trace-quota-1');
    assert.equal(readRespondedTraceIds(quotaStore).has('trace-quota-1'), true);

    // pickIdleWitnessTrace tolerates null/undefined respondedIds & malformed rows
    assert.equal(pickIdleWitnessTrace(null, null), null);
    const picked = pickIdleWitnessTrace(
      [
        null,
        { traceId: '', phraseKey: 'p1' },
        { traceId: 't1', phraseKey: '' },
        { traceId: 't2', phraseKey: 'p2', hasResponded: true },
        { traceId: 't3', phraseKey: 'p3', authorMemberId: 'm1', respondPhraseKey: 'r1' }
      ],
      /** @type {any} */ (null)
    );
    assert.deepEqual(picked, {
      traceId: 't3',
      phraseKey: 'p3',
      authorMemberId: 'm1',
      hasResponded: false,
      respondPhraseKey: 'r1'
    });
  });

  it('handles duplicate triggers, throwing busyProbe, rate-limit backoff, and bad actions', async () => {
    const storage = createMemberStorage();
    setFocusCircleWitnessBusyProbe(() => {
      throw new Error('busy boom');
    });

    let release;
    const gate = new Promise((r) => {
      release = r;
    });
    let calls = 0;
    const opts = {
      storage,
      search: '',
      getBaseUrl: () => 'https://api.example.test',
      postJson: async () => {
        calls += 1;
        await gate;
        return {
          schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
          traces: [{ traceId: 't1', phraseKey: 'p1' }]
        };
      }
    };

    const p1 = peekFocusCircleWitness(opts);
    const p2 = peekFocusCircleWitness(opts);
    assert.equal((await p2).reason, 'in_flight');
    release();
    const r1 = await p1;
    assert.equal(r1.ok, true);
    assert.equal(calls, 1);
    assert.equal(getFocusCircleWitnessPeekSnapshot()?.traceId, 't1');

    // Bad action
    const badAct = await postFocusCircleWitness({
      storage,
      getBaseUrl: () => 'https://api.example.test',
      action: /** @type {any} */ ('unknown_action'),
      postJson: async () => ({ schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION })
    });
    assert.equal(badAct.reason, 'bad_action');

    // Rate-limit triggers backoff
    const rl = await peekFocusCircleWitness({
      storage,
      search: '',
      getBaseUrl: () => 'https://api.example.test',
      postJson: async () => {
        const err = new Error('rate_limited');
        err.status = 429;
        throw err;
      }
    });
    assert.equal(rl.reason, 'rate_limited');
    const backedOff = await peekFocusCircleWitness({
      storage,
      search: '',
      getBaseUrl: () => 'https://api.example.test',
      postJson: async () => {
        throw new Error('should not be called during backoff');
      }
    });
    assert.equal(backedOff.reason, 'rate_limited');
  });

  it('guards non-finite/non-positive delays, stale idle-observer epoch, session prompt & pagehide', async () => {
    const storage = createMemberStorage();
    let releaseFirst;
    const gate = new Promise((r) => {
      releaseFirst = r;
    });
    let calls = 0;
    const opts = {
      storage,
      search: '',
      getBaseUrl: () => 'https://api.example.test',
      delayMs: 0,
      intervalMs: 0, // must fall back instead of tight-looping
      postJson: async () => {
        calls += 1;
        if (calls === 1) await gate;
        return { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, traces: [] };
      }
    };

    startFocusCircleWitnessIdleObserverPeek(opts);
    await wait(15);
    assert.equal(calls, 1);

    startFocusCircleWitnessIdleObserverPeek({
      ...opts,
      delayMs: 5000,
      intervalMs: -10
    });
    releaseFirst();
    await wait(25);
    assert.equal(calls, 1);
    stopFocusCircleWitnessIdleObserverPeek();

    let schedCalls = 0;
    scheduleFocusCircleWitnessPeek({
      storage,
      search: '',
      getBaseUrl: () => 'https://api.example.test',
      delayMs: Infinity,
      postJson: async () => {
        schedCalls += 1;
        return { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, traces: [] };
      }
    });
    await wait(20);
    assert.equal(schedCalls, 0);

    // Session prompt & eligibility & snapshot reset
    assert.equal(hasWitnessPromptedThisSession(), false);
    markWitnessPromptedThisSession();
    assert.equal(hasWitnessPromptedThisSession(), true);
    resetFocusCircleWitnessSessionPrompt();
    assert.equal(hasWitnessPromptedThisSession(), false);

    assert.equal(readFocusCircleWitnessQueryFlag('?focusCircleWitness=0'), '0');
    assert.equal(isWitnessEligibleSession(Number.NaN), false);
    assert.equal(isWitnessEligibleSession(Infinity), false);
    assert.equal(
      shouldOfferWitnessLeaveAfterRise(120, {
        storage,
        search: '',
        cloudBaseUrl: 'https://api.example.test'
      }),
      true
    );
    assert.equal(
      isFocusCircleWitnessClientEnabled({
        storage,
        search: '?focusCircleWitness=false',
        cloudBaseUrl: 'https://api.example.test'
      }),
      false
    );

    const events = [];
    const origDispatch = globalThis.dispatchEvent;
    globalThis.dispatchEvent = (ev) => {
      events.push(ev.type);
      return true;
    };
    try {
      clearFocusCircleWitnessSnapshot();
      assert.ok(events.includes(FOCUS_CIRCLE_WITNESS_CHANGE_EVENT));
    } finally {
      globalThis.dispatchEvent = origDispatch;
    }

    const unbind = bindFocusCircleWitnessPageHide();
    unbind();
  });
});

// ============================================================================
// 4. focusCircleWitnessIdleSchedule.js
// ============================================================================
describe('focusCircleWitnessIdleSchedule edge guards', () => {
  beforeEach(() => {
    resetFocusCircleWitnessForTests();
  });

  afterEach(() => {
    resetFocusCircleWitnessForTests();
  });

  it('guards null/non-object opts, non-finite/negative delayMs, and duplicate start/stop', async () => {
    assert.equal(shouldScheduleFocusCircleWitnessPeekForSessionState('IDLE'), true);
    assert.equal(shouldScheduleFocusCircleWitnessPeekForSessionState('FOCUSING'), false);
    assert.equal(shouldScheduleFocusCircleWitnessPeekForSessionState(null), false);

    // Must not throw when opts is null
    assert.equal(syncFocusCircleWitnessIdleObserverPeek('IDLE', null), true);
    assert.equal(syncFocusCircleWitnessIdleObserverPeek('FOCUSING', null), false);

    const storage = createMemberStorage();
    let calls = 0;
    const baseOpts = {
      storage,
      search: '',
      getBaseUrl: () => 'https://api.example.test',
      postJson: async () => {
        calls += 1;
        return { schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, traces: [] };
      }
    };

    // Non-finite / negative delayMs must fall back to default (not fire at 0ms)
    for (const badDelay of [Number.NaN, Infinity, -Infinity, -5, '0']) {
      assert.equal(
        syncFocusCircleWitnessIdleObserverPeek('IDLE', {
          ...baseOpts,
          delayMs: badDelay
        }),
        true
      );
    }
    await wait(25);
    assert.equal(calls, 0);

    // Stop cancels pending timer cleanly (idempotent duplicate stops)
    assert.equal(syncFocusCircleWitnessIdleObserverPeek('FOCUSING', baseOpts), false);
    assert.equal(syncFocusCircleWitnessIdleObserverPeek('FOCUSING', baseOpts), false);
  });
});

// ============================================================================
// 5. growthJourneyDetail.js
// ============================================================================
describe('growthJourneyDetail edge guards', () => {
  const tr = (key) => {
    const map = {
      GROWTH_JOURNEY_LIFETIME_MINUTES_ONE: '{minutes} min',
      GROWTH_JOURNEY_LIFETIME_MINUTES: '{minutes} mins',
      GROWTH_JOURNEY_LIFETIME_HOURS: '{hours}h {minutes}m'
    };
    return map[key] ?? key;
  };

  it('guards Infinity/-Infinity/NaN/negative minutes in growthJourneyLifetimeText', () => {
    assert.equal(growthJourneyLifetimeText(Infinity, tr), '0 mins');
    assert.equal(growthJourneyLifetimeText(-Infinity, tr), '0 mins');
    assert.equal(growthJourneyLifetimeText(Number.NaN, tr), '0 mins');
    assert.equal(growthJourneyLifetimeText(-45, tr), '0 mins');
    assert.equal(growthJourneyLifetimeText(null, tr), '0 mins');
    assert.equal(growthJourneyLifetimeText(1, tr), '1 min');
    assert.equal(growthJourneyLifetimeText(65.9, tr), '1h 5m');
  });

  it('guards null/non-iterable practiceDates and invalid calendar dates', () => {
    assert.deepEqual(growthJourneyRhythmMarks(null), []);
    assert.deepEqual(growthJourneyRhythmMarks(undefined), []);
    assert.deepEqual(growthJourneyRhythmMarks(123), []);
    assert.deepEqual(growthJourneyRhythmMarks({}), []);

    // Rejects impossible calendar dates like 2026-02-31 and 2026-13-01 and prototype keys
    assert.deepEqual(
      growthJourneyRhythmMarks([
        '2026-02-31',
        '2026-13-01',
        '__proto__',
        'constructor',
        '2026-03-01',
        '2026-03-01',
        '2026-03-04'
      ]),
      [
        { kind: 'practiced', date: '2026-03-01' },
        { kind: 'paused' },
        { kind: 'returned', date: '2026-03-04' }
      ]
    );

    assert.equal(Number.isNaN(growthJourneyDateGapDays(null, '2026-03-01')), true);
    assert.equal(Number.isNaN(growthJourneyDateGapDays('2026-02-31', '2026-03-01')), true);
    assert.equal(growthJourneyDateGapDays('2026-03-01', '2026-03-04'), 3);

    assert.equal(growthJourneyReturnVisitDayKey(null, ['2026-03-01']), null);
    assert.equal(growthJourneyReturnVisitDayKey('2026-02-31', ['2026-02-01']), null);
    assert.equal(growthJourneyReturnVisitDayKey('2026-03-05', null), null);
    assert.equal(growthJourneyReturnVisitDayKey('2026-03-05', ['2026-03-01']), '2026-03-05');
    assert.equal(growthJourneyReturnVisitDayKey('2026-03-01', ['2026-03-05']), null);
  });

  it('builds safe model for missing/non-finite/prototype-key fields', () => {
    const model = growthJourneyDetailModel({
      eligibleMinutes: Infinity,
      lifetimeMinutes: Infinity,
      floor: '__proto__',
      focusStage: 'constructor',
      practiceDates: null,
      translate: tr
    });
    assert.equal(model.focusStage, null);
    assert.equal(model.milestone, null);
    assert.equal(model.position, 0);
    assert.equal(model.lifetimeText, '0 mins');
    assert.deepEqual(model.rhythm, []);
    assert.equal(model.focusStages.length, 5);
  });
});

// ============================================================================
// 6. growthJourneyStage.js
// ============================================================================
describe('growthJourneyStage edge guards', () => {
  it('handles negative, NaN, Infinity, -Infinity, and exact threshold boundaries', () => {
    for (const bad of [-100, -0.1, 0, Number.NaN, Infinity, -Infinity, null, undefined, 'abc']) {
      assert.equal(stageForEligibleMinutes(bad), 'begin');
      assert.equal(growthJourneyTrackPosition(bad, null), 0);
      assert.equal(companionRhythmMilestoneForMinutes(bad), null);
    }

    assert.equal(stageForEligibleMinutes(GROWTH_JOURNEY_NOTICE_MINUTES - 0.01), 'begin');
    assert.equal(stageForEligibleMinutes(GROWTH_JOURNEY_NOTICE_MINUTES), 'notice');
    assert.equal(stageForEligibleMinutes(GROWTH_JOURNEY_PRACTICE_MINUTES), 'practice');
    assert.equal(stageForEligibleMinutes(GROWTH_JOURNEY_STEADY_MINUTES), 'steady');
    assert.equal(stageForEligibleMinutes(GROWTH_JOURNEY_INTEGRATED_MINUTES), 'integrated');
    assert.equal(growthJourneyTrackPosition(GROWTH_JOURNEY_INTEGRATED_MINUTES, null), 1);

    assert.equal(companionRhythmMilestoneForMinutes(COMPANION_RHYTHM_MILESTONE_1_MINUTES), 'first_steps');
    assert.equal(companionRhythmMilestoneForMinutes(COMPANION_RHYTHM_MILESTONE_2_MINUTES), 'settling_in');
    assert.equal(companionRhythmMilestoneForMinutes(COMPANION_RHYTHM_MILESTONE_3_MINUTES), 'regular_pace');
    assert.equal(companionRhythmMilestoneForMinutes(COMPANION_RHYTHM_MILESTONE_4_MINUTES), 'long_companion');
  });

  it('rejects prototype keys across all normalizers and mappers', () => {
    for (const key of ['__proto__', 'constructor', 'toString', 'valueOf', 'hasOwnProperty']) {
      assert.equal(normalizeGrowthJourneyStage(key), null);
      assert.equal(normalizeFocusStage(key), null);
      assert.equal(normalizeCompanionRhythmMilestone(key), null);
      assert.equal(growthJourneyStageIndex(key), 0);
      assert.equal(companionRhythmMilestoneFromStageFloor(key), null);
      assert.equal(growthJourneyStageFloorFromMilestone(key), null);
      assert.equal(laterGrowthJourneyStage(key, key), 'begin');
      assert.equal(displayGrowthJourneyStage(key, key), 'begin');
      assert.equal(laterCompanionRhythmMilestone(key, key), null);
    }
    assert.equal(laterCompanionRhythmMilestone('first_steps', 'regular_pace'), 'regular_pace');
    assert.equal(laterCompanionRhythmMilestone(null, 'settling_in'), 'settling_in');
  });

  it('preserves local floor on mergeGrowthJourneyStageFloorFromLotus quota failure and handles corrupt storage', () => {
    const backed = createMemoryStorage({
      [GROWTH_JOURNEY_STAGE_FLOOR_KEY]: JSON.stringify({ highestStage: 'steady' })
    });
    let setCalls = 0;
    const quotaStore = {
      getItem: (k) => backed.getItem(k),
      setItem: () => {
        setCalls += 1;
        throw new Error('QuotaExceededError');
      }
    };

    // Incoming lower than local: should return local without redundant write
    assert.equal(
      mergeGrowthJourneyStageFloorFromLotus(quotaStore, {
        [GROWTH_JOURNEY_STAGE_FLOOR_FIELD]: 'notice'
      }),
      'steady'
    );
    assert.equal(setCalls, 0);

    // Incoming higher than local, but quota throws: preserves local ('steady') instead of null
    assert.equal(
      mergeGrowthJourneyStageFloorFromLotus(quotaStore, {
        [GROWTH_JOURNEY_STAGE_FLOOR_FIELD]: 'integrated'
      }),
      'steady'
    );
    assert.equal(setCalls, 1);

    // Corrupt floor JSON & lotus helpers
    const corrupt = createMemoryStorage({
      [GROWTH_JOURNEY_STAGE_FLOOR_KEY]: '{broken',
      [LOTUS_POND_STORAGE_KEY]: '{broken'
    });
    assert.equal(readGrowthJourneyStageFloor(corrupt), null);
    assert.equal(readFurthestCompanionRhythmMilestone(corrupt), null);
    assert.equal(readStageFloorFromLotusValue(null), null);
    assert.equal(readStageFloorFromLotusValue([]), null);
    assert.deepEqual(attachStageFloorToLotusValue({ a: 1 }, 'notice'), {
      a: 1,
      [GROWTH_JOURNEY_STAGE_FLOOR_FIELD]: 'notice'
    });
    assert.deepEqual(
      lotusValueWithoutStageFloor({ a: 1, [GROWTH_JOURNEY_STAGE_FLOOR_FIELD]: 'notice' }),
      { a: 1 }
    );
    assert.equal(noteGrowthJourneyEligibleMinutes(null, 50), 'notice');
    assert.equal(raiseGrowthJourneyStageFloor(corrupt, 'invalid'), null);
    assert.equal(raiseFurthestCompanionRhythmMilestone(corrupt, 'settling_in'), 'settling_in');
    assert.equal(commitGrowthJourneyStageFloor(null, 'steady'), null);
  });

  it('sanitizes focusStage backups, handles quota & corrupt JSON on focusStage read/write/migrate', () => {
    assert.equal(sanitizeGrowthJourneyFocusStageValue(null), null);
    assert.equal(sanitizeGrowthJourneyFocusStageValue([]), null);
    assert.equal(sanitizeGrowthJourneyFocusStageValue({}), null);
    assert.equal(sanitizeGrowthJourneyFocusStageValue({ focusStage: '__proto__' }), null);
    assert.deepEqual(
      sanitizeGrowthJourneyFocusStageValue({
        focusStage: 'practice',
        reflection: 'calm',
        extra: 'dropped'
      }),
      { focusStage: 'practice', reflection: 'calm' }
    );
    assert.deepEqual(sanitizeGrowthJourneyFocusStageValue('steady'), {
      focusStage: 'steady'
    });

    const storage = createMemoryStorage({
      [GROWTH_JOURNEY_FOCUS_STAGE_KEY]: 'notice' // legacy plain-string non-JSON
    });
    assert.equal(readGrowthJourneyFocusStage(storage), 'notice');

    // Quota failure on backup apply & write
    const quotaStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      }
    };
    assert.equal(applyGrowthJourneyFocusStageFromBackup(quotaStore, { focusStage: 'steady' }), null);
    assert.equal(writeGrowthJourneyFocusStage(quotaStore, 'steady'), null);
    assert.equal(writeGrowthJourneyFocusStage(storage, 'invalid'), null);
    assert.equal(writeGrowthJourneyFocusStage(storage, null), null);
    assert.equal(migrateLegacyFocusStageIfNeeded(storage), null);
  });
});
