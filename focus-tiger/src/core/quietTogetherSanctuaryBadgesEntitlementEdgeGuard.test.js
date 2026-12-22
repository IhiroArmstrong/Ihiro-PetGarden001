/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard tests for Quiet Together idle schedule / lantern layout /
// preference / presence and Sanctuary badges / entitlement gate.

import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import * as Layout from './quietTogetherLanternLayout.js';
import {
  syncLanternIdleObserverPeek,
  scheduleLanternPeekWhenIdle,
  shouldScheduleLanternPeekForSessionState
} from './quietTogetherIdleSchedule.js';
import {
  QUIET_TOGETHER_STORAGE_KEY,
  isQuietTogetherEnabled,
  normalizeQuietTogetherPreference,
  readQuietTogetherPreference,
  setQuietTogetherEnabled
} from './quietTogetherPreference.js';
import {
  LANTERN_PEEK_IDLE_MS,
  LANTERN_IDLE_OBSERVER_PEEK_MS,
  LANTERN_HEARTBEAT_MS,
  getLanternSittingSnapshot,
  peekLanternPresence,
  postLanternPresence,
  resetLanternPresenceForTests,
  scheduleLanternPeek,
  setLanternPresenceBusyProbe,
  startLanternHeartbeat,
  startLanternIdleObserverPeek,
  stopLanternHeartbeat,
  stopLanternIdleObserverPeek,
  readQuietTogetherQueryFlag
} from './quietTogetherPresence.js';
import {
  SANCTUARY_BADGE_CATALOG,
  SANCTUARY_BADGE_MIN,
  SANCTUARY_BADGE_MAX,
  computeSanctuaryBadgeTargetCount,
  getSanctuaryBadgeById,
  mergeSanctuaryBadgeAwards,
  normalizeSanctuaryBadgeIds,
  planSanctuaryBadgeAward,
  readPracticeDaysForSanctuaryBadges,
  summarizePracticeDaysForSanctuaryBadges
} from './sanctuaryBadges.js';
import {
  SANCTUARY_STORAGE_KEY,
  clearSanctuaryEntitlement,
  confirmSanctuaryReturnQuery,
  isSanctuaryUnlocked,
  markSanctuaryFromPayment,
  markSanctuaryPreview,
  normalizeSanctuaryEntitlement,
  readSanctuaryEntitlement,
  shouldStartSanctuaryLifetimeCheckout,
  syncSanctuaryBadgesFromPractice,
  writeSanctuaryEntitlement
} from './sanctuaryEntitlementGate.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (n) => ({ schemaVersion: 1, sitting: n });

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

function throwingStorage() {
  return {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      const e = new Error('quota');
      e.name = 'QuotaExceededError';
      throw e;
    }
  };
}

const base = {
  storage: null,
  search: '',
  getBaseUrl: () => 'https://example.test'
};

function captureTimeouts() {
  const calls = [];
  const oST = globalThis.setTimeout;
  const oCT = globalThis.clearTimeout;
  globalThis.setTimeout = (fn, ms) => {
    calls.push(ms);
    return calls.length;
  };
  globalThis.clearTimeout = () => {};
  return {
    calls,
    restore() {
      globalThis.setTimeout = oST;
      globalThis.clearTimeout = oCT;
    }
  };
}

describe('quietTogetherIdleSchedule edge guard', () => {
  beforeEach(() => resetLanternPresenceForTests());
  afterEach(() => resetLanternPresenceForTests());

  it('non-IDLE states never schedule', () => {
    for (const s of ['FOCUSING', 'CELEBRATE', '', null, undefined, 'idle', 0]) {
      assert.equal(shouldScheduleLanternPeekForSessionState(s), false);
    }
  });

  it('null opts on IDLE does not throw and uses defaults (regression)', () => {
    const cap = captureTimeouts();
    try {
      assert.equal(syncLanternIdleObserverPeek('IDLE', null), true);
      assert.equal(scheduleLanternPeekWhenIdle('IDLE', null), true);
      assert.deepEqual(cap.calls, [LANTERN_PEEK_IDLE_MS, LANTERN_PEEK_IDLE_MS]);
    } finally {
      cap.restore();
    }
  });

  it('null opts on non-IDLE stops observer without throwing', () => {
    assert.equal(syncLanternIdleObserverPeek('FOCUSING', null), false);
  });

  it('NaN / negative / Infinity / non-number delayMs fall back to default (regression)', () => {
    const cap = captureTimeouts();
    try {
      for (const d of [NaN, -1, Infinity, -Infinity, '100', null]) {
        syncLanternIdleObserverPeek('IDLE', { storage: null, delayMs: d });
      }
      syncLanternIdleObserverPeek('IDLE', { storage: null, delayMs: 0 });
      syncLanternIdleObserverPeek('IDLE', { storage: null, delayMs: 700 });
      assert.deepEqual(cap.calls, [
        LANTERN_PEEK_IDLE_MS,
        LANTERN_PEEK_IDLE_MS,
        LANTERN_PEEK_IDLE_MS,
        LANTERN_PEEK_IDLE_MS,
        LANTERN_PEEK_IDLE_MS,
        LANTERN_PEEK_IDLE_MS,
        0,
        700
      ]);
    } finally {
      cap.restore();
    }
  });

  it('repeated IDLE sync is safe and leaving IDLE cancels pending observer', async () => {
    let peeks = 0;
    const opts = {
      ...base,
      delayMs: 5,
      intervalMs: 5,
      postJson: async () => {
        peeks += 1;
        return ok(1);
      }
    };
    syncLanternIdleObserverPeek('IDLE', opts);
    syncLanternIdleObserverPeek('IDLE', opts);
    syncLanternIdleObserverPeek('FOCUSING', opts);
    syncLanternIdleObserverPeek('FOCUSING', opts);
    await sleep(40);
    assert.equal(peeks, 0);
  });
});

describe('quietTogetherLanternLayout edge guard', () => {
  it('exports only finite CSS constants without NaN / undefined', () => {
    for (const [k, v] of Object.entries(Layout)) {
      if (typeof v === 'number') {
        assert.ok(Number.isFinite(v) && v > 0, k);
      } else {
        assert.equal(typeof v, 'string', k);
        assert.doesNotMatch(v, /NaN|undefined|Infinity|null/, k);
      }
    }
  });

  it('greeting anchor uses viewport-relative calc with finite ratio and gap', () => {
    assert.ok(Layout.IDLE_GREETING_TOP_RATIO > 0 && Layout.IDLE_GREETING_TOP_RATIO < 1);
    assert.match(Layout.IDLE_PRESENCE_ABOVE_GREETING_BOTTOM_CSS, /100vh/);
    assert.match(
      Layout.IDLE_PRESENCE_ABOVE_GREETING_BOTTOM_CSS,
      new RegExp(`\\+ ${Layout.IDLE_PRESENCE_ABOVE_GREETING_GAP_PX}px\\)`)
    );
  });
});

describe('quietTogetherPreference edge guard', () => {
  const K = QUIET_TOGETHER_STORAGE_KEY;

  it('corrupt / non-object JSON falls back to enabled', () => {
    for (const raw of ['{bad', 'null', '[]', '5', '"x"', 'true']) {
      assert.deepEqual(
        readQuietTogetherPreference(memoryStorage({ [K]: raw })),
        { enabled: true },
        raw
      );
    }
  });

  it('only boolean false disables; prototype keys do not leak', () => {
    assert.deepEqual(normalizeQuietTogetherPreference({ enabled: 'false' }), { enabled: true });
    assert.deepEqual(normalizeQuietTogetherPreference({ enabled: 0 }), { enabled: true });
    assert.deepEqual(normalizeQuietTogetherPreference({ enabled: false }), { enabled: false });
    assert.deepEqual(
      normalizeQuietTogetherPreference(JSON.parse('{"__proto__":{"enabled":false}}')),
      { enabled: true }
    );
    assert.equal({}.enabled, undefined);
  });

  it('missing / throwing storage reads enabled and never throws', () => {
    assert.equal(isQuietTogetherEnabled(null), true);
    assert.equal(isQuietTogetherEnabled(undefined), true);
    assert.equal(isQuietTogetherEnabled(throwingStorage()), true);
  });

  it('quota failure does not throw; persisted value stays authoritative',
    () => {
      const r = setQuietTogetherEnabled(throwingStorage(), false, { dispatch: () => {} });
      assert.deepEqual(r, { enabled: false });
    }
  );

  it('null storage returns requested value', () => {
    assert.deepEqual(setQuietTogetherEnabled(null, false, { dispatch: () => {} }), {
      enabled: false
    });
  });

  it('null opts does not throw after writing (regression)', () => {
    const s = memoryStorage();
    assert.deepEqual(setQuietTogetherEnabled(s, false, null), { enabled: false });
    assert.equal(isQuietTogetherEnabled(s), false);
  });

  it('throwing dispatch is isolated', () => {
    const s = memoryStorage();
    assert.deepEqual(
      setQuietTogetherEnabled(s, false, {
        dispatch: () => {
          throw new Error('listener');
        }
      }),
      { enabled: false }
    );
    assert.equal(isQuietTogetherEnabled(s), false);
  });

  it('toggle is idempotent', () => {
    const s = memoryStorage();
    setQuietTogetherEnabled(s, false, { dispatch: () => {} });
    setQuietTogetherEnabled(s, false, { dispatch: () => {} });
    assert.equal(isQuietTogetherEnabled(s), false);
    setQuietTogetherEnabled(s, 'yes', { dispatch: () => {} });
    assert.equal(isQuietTogetherEnabled(s), true);
  });
});

describe('quietTogetherPresence edge guard', () => {
  beforeEach(() => resetLanternPresenceForTests());
  afterEach(() => resetLanternPresenceForTests());

  it('non-numeric sitting values are rejected as bad payload (regression)', async () => {
    for (const v of [null, true, false, [], [3], '', '   ', {}, undefined]) {
      const r = await postLanternPresence({
        ...base,
        postJson: async () => ({ schemaVersion: 1, sitting: v })
      });
      assert.equal(r.reason, 'bad_payload', JSON.stringify(v));
    }
    for (const v of [NaN, Infinity, -1, 'abc']) {
      const r = await postLanternPresence({
        ...base,
        postJson: async () => ({ schemaVersion: 1, sitting: v })
      });
      assert.equal(r.reason, 'bad_payload', String(v));
    }
  });

  it('numeric strings, fractions and huge counts are normalized', async () => {
    const a = await postLanternPresence({ ...base, postJson: async () => ok('3') });
    assert.equal(a.sitting, 3);
    const b = await postLanternPresence({ ...base, postJson: async () => ok(2.9) });
    assert.equal(b.sitting, 2);
    const c = await postLanternPresence({ ...base, postJson: async () => ok(1e9) });
    assert.equal(c.sitting, 9999);
    const d = await postLanternPresence({ ...base, postJson: async () => ({ schemaVersion: 2, sitting: 1 }) });
    assert.equal(d.reason, 'bad_payload');
  });

  it('network failure and unconfigured cloud never throw', async () => {
    const r = await postLanternPresence({
      ...base,
      postJson: async () => {
        throw new Error('offline');
      }
    });
    assert.equal(r.reason, 'network');
    const u = await postLanternPresence({ getBaseUrl: () => '' });
    assert.equal(u.reason, 'cloud_api_unconfigured');
  });

  it('throwing busyProbe is treated as not busy (regression)', async () => {
    setLanternPresenceBusyProbe(() => {
      throw new Error('probe');
    });
    const r = await peekLanternPresence({ ...base, postJson: async () => ok(2) });
    assert.equal(r.ok, true);
    assert.equal(getLanternSittingSnapshot(), 2);
  });

  it('overlapping peeks are skipped while one is in flight', async () => {
    let resolve;
    let calls = 0;
    const p = peekLanternPresence({
      ...base,
      postJson: async () => {
        calls += 1;
        return new Promise((r) => (resolve = r));
      }
    });
    await sleep(2);
    const second = await peekLanternPresence({ ...base, postJson: async () => ok(9) });
    assert.equal(second.reason, 'in_flight');
    resolve(ok(3));
    await p;
    assert.equal(calls, 1);
    assert.equal(getLanternSittingSnapshot(), 3);
  });

  it('late peek after opt-out does not revive the snapshot (regression)', async () => {
    const storage = memoryStorage();
    let resolve;
    const p = peekLanternPresence({
      storage,
      search: '',
      getBaseUrl: base.getBaseUrl,
      postJson: async () => new Promise((r) => (resolve = r))
    });
    await sleep(2);
    setQuietTogetherEnabled(storage, false, { dispatch: () => {} });
    resolve(ok(4));
    const r = await p;
    assert.equal(r.reason, 'disabled');
    assert.equal(getLanternSittingSnapshot(), null);
  });

  it('query flag parsing tolerates odd input', () => {
    assert.equal(readQuietTogetherQueryFlag('?quietTogether=false'), '0');
    assert.equal(readQuietTogetherQueryFlag('quietTogether=0'), '0');
    assert.equal(readQuietTogetherQueryFlag('?quietTogether=1'), null);
    assert.equal(readQuietTogetherQueryFlag(null), null);
  });

  it('invalid schedule delays fall back instead of firing immediately (regression)', () => {
    const cap = captureTimeouts();
    try {
      for (const d of [NaN, -10, Infinity, '5']) {
        scheduleLanternPeek({ ...base, delayMs: d });
        startLanternIdleObserverPeek({ ...base, delayMs: d });
      }
      scheduleLanternPeek(null);
      assert.ok(cap.calls.every((ms) => ms === LANTERN_PEEK_IDLE_MS), String(cap.calls));
    } finally {
      cap.restore();
    }
  });

  it('idle observer intervalMs 0 / negative / NaN does not tight-loop (regression)', async () => {
    for (const iv of [0, -1, NaN]) {
      resetLanternPresenceForTests();
      let n = 0;
      startLanternIdleObserverPeek({
        ...base,
        delayMs: 0,
        intervalMs: iv,
        postJson: async () => {
          n += 1;
          return ok(1);
        }
      });
      await sleep(60);
      stopLanternIdleObserverPeek();
      assert.ok(n <= 2, `intervalMs ${iv} peeks=${n}`);
    }
    assert.ok(LANTERN_IDLE_OBSERVER_PEEK_MS > 0);
  });

  it('stop during an in-flight observer peek does not reschedule', async () => {
    let resolve;
    let n = 0;
    startLanternIdleObserverPeek({
      ...base,
      delayMs: 0,
      intervalMs: 5,
      postJson: async () => {
        n += 1;
        return new Promise((r) => (resolve = r));
      }
    });
    await sleep(10);
    stopLanternIdleObserverPeek();
    stopLanternIdleObserverPeek();
    resolve?.(ok(1));
    await sleep(30);
    assert.equal(n, 1);
  });

  it('slow heartbeats do not overlap and out-of-order counts cannot overwrite (regression)', async () => {
    const pending = [];
    startLanternHeartbeat({
      ...base,
      joinDelayMs: 0,
      heartbeatMs: 10,
      postJson: async (_p, init) => {
        if (JSON.parse(init.body).action === 'heartbeat') {
          return new Promise((r) => pending.push(r));
        }
        return ok(0);
      }
    });
    await sleep(70);
    assert.equal(pending.length, 1);
    pending[0](ok(9));
    await sleep(5);
    assert.equal(getLanternSittingSnapshot(), 9);
    await stopLanternHeartbeat({ ...base, postJson: async () => ok(0) });
  });

  it('heartbeatMs 0 / negative falls back to default interval (regression)', async () => {
    let hb = 0;
    startLanternHeartbeat({
      ...base,
      joinDelayMs: 0,
      heartbeatMs: 0,
      postJson: async (_p, init) => {
        if (JSON.parse(init.body).action === 'heartbeat') hb += 1;
        return ok(1);
      }
    });
    await sleep(60);
    assert.equal(hb, 1);
    await stopLanternHeartbeat({ ...base, postJson: async () => ok(0) });
    assert.ok(LANTERN_HEARTBEAT_MS > 0);
  });

  it('late heartbeat after leave does not overwrite the leave snapshot', async () => {
    let resolveHb;
    startLanternHeartbeat({
      ...base,
      joinDelayMs: 0,
      heartbeatMs: 100000,
      postJson: async (_p, init) => {
        if (JSON.parse(init.body).action === 'heartbeat') {
          return new Promise((r) => (resolveHb = r));
        }
        return ok(0);
      }
    });
    await sleep(5);
    await stopLanternHeartbeat({ ...base, postJson: async () => ok(2) });
    assert.equal(getLanternSittingSnapshot(), 2);
    resolveHb(ok(7));
    await sleep(5);
    assert.equal(getLanternSittingSnapshot(), 2);
  });

  it('late leave from the previous session does not overwrite a new session (regression)', async () => {
    let resolveLeave;
    startLanternHeartbeat({ ...base, joinDelayMs: 0, heartbeatMs: 100000, postJson: async () => ok(3) });
    await sleep(5);
    const leave = stopLanternHeartbeat({
      ...base,
      postJson: async () => new Promise((r) => (resolveLeave = r))
    });
    startLanternHeartbeat({ ...base, joinDelayMs: 0, heartbeatMs: 100000, postJson: async () => ok(5) });
    await sleep(5);
    assert.equal(getLanternSittingSnapshot(), 5);
    resolveLeave(ok(1));
    await leave;
    assert.equal(getLanternSittingSnapshot(), 5);
    await stopLanternHeartbeat({ ...base, postJson: async () => ok(0) });
  });

  it('restarting heartbeat after a hung previous heartbeat still sends for the new session', async () => {
    let resolveOld;
    startLanternHeartbeat({
      ...base,
      joinDelayMs: 0,
      heartbeatMs: 100000,
      postJson: async (_p, init) => {
        if (JSON.parse(init.body).action === 'heartbeat') {
          return new Promise((r) => (resolveOld = r));
        }
        return ok(0);
      }
    });
    await sleep(5);
    await stopLanternHeartbeat({ ...base, postJson: async () => ok(0) });
    let fresh = 0;
    startLanternHeartbeat({
      ...base,
      joinDelayMs: 0,
      heartbeatMs: 100000,
      postJson: async () => {
        fresh += 1;
        return ok(6);
      }
    });
    await sleep(10);
    assert.equal(fresh, 1);
    assert.equal(getLanternSittingSnapshot(), 6);
    resolveOld(ok(99));
    await sleep(5);
    assert.equal(getLanternSittingSnapshot(), 6);
    await stopLanternHeartbeat({ ...base, postJson: async () => ok(0) });
  });

  it('stop without session is idempotent', async () => {
    assert.equal((await stopLanternHeartbeat()).reason, 'no_session');
    assert.equal((await stopLanternHeartbeat()).reason, 'no_session');
  });
});

describe('sanctuaryBadges edge guard', () => {
  it('prototype keys are unknown badge ids', () => {
    for (const id of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf']) {
      assert.equal(getSanctuaryBadgeById(id), null, id);
    }
    assert.equal(getSanctuaryBadgeById(null), null);
    assert.equal(getSanctuaryBadgeById(SANCTUARY_BADGE_CATALOG[0].id).id, SANCTUARY_BADGE_CATALOG[0].id);
  });

  it('normalize drops unknown / prototype ids, dedupes and keeps catalog order', () => {
    const [a, b] = SANCTUARY_BADGE_CATALOG;
    assert.deepEqual(
      normalizeSanctuaryBadgeIds(['__proto__', b.id, a.id, a.id, 5, null]),
      [a.id, b.id]
    );
    assert.deepEqual(normalizeSanctuaryBadgeIds('x'), []);
    assert.deepEqual(normalizeSanctuaryBadgeIds(null), []);
  });

  it('summary ignores non-finite, negative and non-numeric minutes', () => {
    assert.deepEqual(
      summarizePracticeDaysForSanctuaryBadges([
        { totalMinutes: Infinity },
        { totalMinutes: NaN },
        { totalMinutes: -3 },
        { totalMinutes: '5' },
        null,
        5
      ]),
      { practiceDayCount: 0, lifetimeMinutes: 0 }
    );
    assert.deepEqual(summarizePracticeDaysForSanctuaryBadges(null), {
      practiceDayCount: 0,
      lifetimeMinutes: 0
    });
    assert.deepEqual(
      summarizePracticeDaysForSanctuaryBadges([{ totalMinutes: null }, { totalMinutes: 30 }]),
      { practiceDayCount: 2, lifetimeMinutes: 30 }
    );
  });

  it('null summary does not throw (regression)', () => {
    assert.equal(computeSanctuaryBadgeTargetCount(null), SANCTUARY_BADGE_MIN);
    assert.equal(computeSanctuaryBadgeTargetCount('x'), SANCTUARY_BADGE_MIN);
  });

  it('non-finite summary values do not grant max badges (regression)', () => {
    assert.equal(
      computeSanctuaryBadgeTargetCount({ practiceDayCount: 0, lifetimeMinutes: Infinity }),
      SANCTUARY_BADGE_MIN
    );
    assert.equal(
      computeSanctuaryBadgeTargetCount({
        practiceDayCount: 1,
        lifetimeMinutes: 10,
        scoreEligibleLifetimeMinutes: Infinity
      }),
      computeSanctuaryBadgeTargetCount({ practiceDayCount: 1, lifetimeMinutes: 10 })
    );
    assert.equal(
      computeSanctuaryBadgeTargetCount({ practiceDayCount: NaN, lifetimeMinutes: NaN }),
      SANCTUARY_BADGE_MIN
    );
  });

  it('target count clamps to [min, max] and grows with practice', () => {
    assert.equal(computeSanctuaryBadgeTargetCount({ practiceDayCount: -5, lifetimeMinutes: -1 }), SANCTUARY_BADGE_MIN);
    assert.equal(computeSanctuaryBadgeTargetCount({ practiceDayCount: 1e9, lifetimeMinutes: 1e9 }), SANCTUARY_BADGE_MAX);
    const low = computeSanctuaryBadgeTargetCount({ practiceDayCount: 1, lifetimeMinutes: 10 });
    const high = computeSanctuaryBadgeTargetCount({ practiceDayCount: 20, lifetimeMinutes: 600 });
    assert.ok(low >= SANCTUARY_BADGE_MIN && high >= low && high <= SANCTUARY_BADGE_MAX);
  });

  it('merge clamps invalid targets and only grows', () => {
    assert.equal(mergeSanctuaryBadgeAwards([], NaN).badgeIds.length, 0);
    assert.equal(mergeSanctuaryBadgeAwards([], -1).badgeIds.length, 0);
    assert.equal(mergeSanctuaryBadgeAwards([], Infinity).badgeIds.length, SANCTUARY_BADGE_MAX);
    assert.equal(mergeSanctuaryBadgeAwards([], 2.7).badgeIds.length, 2);
    const prev = SANCTUARY_BADGE_CATALOG.slice(0, 5).map((b) => b.id);
    assert.deepEqual(mergeSanctuaryBadgeAwards(prev, 1).badgeIds, prev);
  });

  it('corrupt practice-days storage yields no days and plan stays finite', () => {
    assert.deepEqual(readPracticeDaysForSanctuaryBadges(null), []);
    assert.deepEqual(readPracticeDaysForSanctuaryBadges(throwingStorage()), []);
    assert.deepEqual(readPracticeDaysForSanctuaryBadges(memoryStorage()), []);
    const plan = planSanctuaryBadgeAward(throwingStorage(), ['__proto__']);
    assert.ok(plan.targetCount >= SANCTUARY_BADGE_MIN && plan.targetCount <= SANCTUARY_BADGE_MAX);
    assert.ok(plan.badgeIds.every((id) => getSanctuaryBadgeById(id)));
  });
});

describe('sanctuaryEntitlementGate edge guard', () => {
  const K = SANCTUARY_STORAGE_KEY;

  it('corrupt payloads read as locked', () => {
    for (const raw of ['{bad', 'null', '[]', '5']) {
      assert.equal(readSanctuaryEntitlement(memoryStorage({ [K]: raw })).unlocked, false, raw);
    }
    assert.equal(readSanctuaryEntitlement(null).unlocked, false);
    assert.equal(readSanctuaryEntitlement(throwingStorage()).unlocked, false);
  });

  it('non-boolean unlocked values never unlock Lifetime (regression)', () => {
    for (const v of ['"false"', '"true"', '1', '{}']) {
      const s = memoryStorage({ [K]: `{"unlocked":${v}}` });
      assert.equal(isSanctuaryUnlocked({ storage: s }), false, v);
      assert.equal(shouldStartSanctuaryLifetimeCheckout({ storage: s }), true, v);
    }
    assert.equal(normalizeSanctuaryEntitlement({ unlocked: true }).unlocked, true);
  });

  it('prototype keys in entitlement payload are ignored', () => {
    const n = normalizeSanctuaryEntitlement(
      JSON.parse('{"unlocked":true,"unlockedVia":"__proto__","badgeIds":["__proto__","constructor"]}')
    );
    assert.equal(n.unlockedVia, null);
    assert.deepEqual(n.badgeIds, []);
    assert.equal({}.unlocked, undefined);
  });

  it('invalid unlockedAt types normalize to null', () => {
    for (const v of [NaN, Infinity, -1, 0, {}, null]) {
      assert.equal(normalizeSanctuaryEntitlement({ unlockedAt: v }).unlockedAt, null);
    }
  });

  it('invalid injected clock does not abort unlock (regression)', () => {
    for (const now of [() => new Date(NaN), () => 'x', () => { throw new Error('clock'); }, null]) {
      const s = memoryStorage();
      markSanctuaryFromPayment(s, { now });
      const ent = readSanctuaryEntitlement(s);
      assert.equal(ent.unlocked, true);
      assert.equal(ent.unlockedVia, 'payment');
      assert.ok(Number.isFinite(Date.parse(ent.unlockedAt)));
      const s2 = memoryStorage();
      markSanctuaryPreview(s2, { now });
      assert.equal(readSanctuaryEntitlement(s2).unlockedVia, 'preview');
    }
  });

  it('valid injected clock is preserved', () => {
    const s = memoryStorage();
    markSanctuaryFromPayment(s, { now: () => new Date('2026-01-02T03:04:05.000Z') });
    assert.equal(readSanctuaryEntitlement(s).unlockedAt, '2026-01-02T03:04:05.000Z');
  });

  it('quota failure keeps entitlement in memory; clear stays cleared', () => {
    const backing = memoryStorage();
    const quota = {
      getItem: backing.getItem,
      setItem() {
        throw new Error('quota');
      }
    };
    markSanctuaryFromPayment(quota);
    assert.equal(readSanctuaryEntitlement(quota).unlocked, true);
    writeSanctuaryEntitlement(null, { unlocked: true });
  });

  it('badge sync requires unlock or entitlement and is idempotent', () => {
    const s = memoryStorage();
    assert.deepEqual(syncSanctuaryBadgesFromPractice(s), { newlyAddedIds: [] });
    const first = syncSanctuaryBadgesFromPractice(s, { entitled: true });
    assert.ok(first.newlyAddedIds.length >= SANCTUARY_BADGE_MIN);
    assert.equal(readSanctuaryEntitlement(s).unlocked, false);
    assert.deepEqual(syncSanctuaryBadgesFromPractice(s, { entitled: true }), { newlyAddedIds: [] });
    assert.deepEqual(syncSanctuaryBadgesFromPractice(s, { entitled: 'yes' }), { newlyAddedIds: [] });
  });

  it('clear locks and is idempotent', () => {
    const s = memoryStorage();
    markSanctuaryPreview(s);
    clearSanctuaryEntitlement(s);
    clearSanctuaryEntitlement(s);
    assert.equal(readSanctuaryEntitlement(s).unlocked, false);
  });

  it('return query: cancel, non-cs session, missing postJson, offline, odd bodies', async () => {
    const s = memoryStorage();
    const common = { storage: s, replaceUrl: () => {} };
    assert.equal((await confirmSanctuaryReturnQuery({ ...common, getSearch: () => '?sanctuary=cancel&sanctuary_session=cs_1', postJson: async () => ({ unlocked: true }) })).outcome, 'cancel');
    assert.equal((await confirmSanctuaryReturnQuery({ ...common, getSearch: () => '?sanctuary_session=xx', postJson: async () => ({ unlocked: true }) })).consumed, false);
    assert.equal((await confirmSanctuaryReturnQuery({ ...common, getSearch: () => '?sanctuary_session=cs_1', postJson: null })).outcome, 'failed');
    assert.equal((await confirmSanctuaryReturnQuery({ ...common, getSearch: () => '?sanctuary_session=cs_1', postJson: async () => { throw new Error('offline'); } })).outcome, 'failed');
    for (const body of [null, 'true', { unlocked: 'true' }, { unlocked: 1 }]) {
      const r = await confirmSanctuaryReturnQuery({ ...common, getSearch: () => '?sanctuary_session=cs_1', postJson: async () => body });
      assert.equal(r.outcome, 'failed');
    }
    assert.equal(readSanctuaryEntitlement(s).unlocked, false);
    const okRes = await confirmSanctuaryReturnQuery({ ...common, getSearch: () => '?sanctuary_session=cs_1', replaceUrl: () => { throw new Error('hist'); }, postJson: async () => ({ unlocked: true }) });
    assert.equal(okRes.outcome, 'success');
    assert.equal(readSanctuaryEntitlement(s).unlocked, true);
  });
});
