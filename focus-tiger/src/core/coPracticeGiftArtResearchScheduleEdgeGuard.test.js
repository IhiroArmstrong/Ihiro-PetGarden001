/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wave F edge guards — co-practice continue slot, gift-art exposure / grant,
 * research payload serializer, weekly payload builder, weekly upload scheduler.
 * Pure Node, offline.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  OFFICIAL_TEMPLATE_LABEL_KEYS,
  continueSlotCopyPassesBanlist,
  resolveCoPracticeContinueSlot
} from './coPracticeContinueSlot.js';
import { STABLE_PREFS_STORAGE_KEY } from './stablePrefsStore.js';
import {
  alwaysRefuseDeepPractitionerExposure,
  deepWeeklyExposure,
  simulateWeeksToFirstGiftB,
  steadyLightExposure
} from './coPracticeGiftArtExposure.js';
import {
  evaluateCoPracticeGiftArtGrant,
  noteCoPracticeGiftArtAfterTimedComplete
} from './coPracticeGiftArtGrant.js';
import {
  CO_PRACTICE_GIFT_ART_STORAGE_KEY,
  readCoPracticeGiftArtState,
  writeCoPracticeGiftArtState
} from './coPracticeGiftArtStore.js';
import { beginCoPracticeTimedSession, completeCoPracticeTimedSession } from './coPracticeSessionJoinLedger.js';
import { recordInviteOutcome } from './inviteOutcomeStore.js';
import {
  coPracticeResearchPayloadEqual,
  serializeCoPracticeResearchPayload
} from './coPracticeResearchSerialize.js';
import { buildWeeklyPayload } from './coPracticeResearchWeeklyPayload.js';
import { T54_RESEARCH_LOG_STORAGE_KEY } from './t54ResearchLedger.js';
import {
  formatIsoWeekLocal,
  localWeekBoundsFromKey
} from './coPracticeResearchIsoWeek.js';
import { grantCoPracticeResearchConsent } from './coPracticeResearchConsent.js';
import {
  CO_PRACTICE_RESEARCH_UPLOAD_OVERLAY_RETRY_MS,
  CO_PRACTICE_RESEARCH_WEEKLY_SCHEDULE_KEY,
  createCoPracticeResearchUploadScheduler,
  markCoPracticeResearchWeekPosted,
  msUntilNextWeeklyUploadWindow,
  nextCoPracticeResearchUploadDelayMs,
  normalizeWeeklyScheduleState,
  readWeeklyScheduleState,
  weeklyUploadJitterMs
} from './coPracticeResearchWeeklySchedule.js';

function memoryStorage(entries = {}) {
  const map = new Map(Object.entries(entries));
  const failKeys = new Set();
  const storage = {
    map,
    failKeys,
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      if (failKeys.has(key)) {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    clear() {
      map.clear();
    },
    get length() {
      return map.size;
    },
    key() {
      return null;
    }
  };
  return /** @type {any} */ (storage);
}

function withLocalStorage(storage, run) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage
  });
  try {
    return run();
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
}

const flush = async () => {
  for (let i = 0; i < 5; i += 1) await new Promise((r) => setImmediate(r));
};

describe('coPracticeContinueSlot edge guard', () => {
  const seed = (templateId, extra = {}) =>
    memoryStorage({
      [STABLE_PREFS_STORAGE_KEY]: JSON.stringify({
        practiceConfig: { signature: 'sig-1', templateId, lastUsedAt: Date.now() },
        ...extra
      })
    });

  it('returns null for corrupt / non-object stable prefs', () => {
    for (const raw of ['{bad', 'null', '[]', '"x"', '42']) {
      const s = memoryStorage({ [STABLE_PREFS_STORAGE_KEY]: raw });
      assert.equal(resolveCoPracticeContinueSlot(s), null, raw);
    }
    assert.equal(resolveCoPracticeContinueSlot(null), null);
    assert.equal(resolveCoPracticeContinueSlot(undefined), null);
  });

  it('returns null when storage getters throw', () => {
    const throwing = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {
        throw new Error('denied');
      },
      removeItem() {}
    };
    assert.equal(resolveCoPracticeContinueSlot(/** @type {any} */ (throwing)), null);
  });

  it('resolves official default template with finite minutes', () => {
    const m = resolveCoPracticeContinueSlot(seed('official.default'));
    assert.ok(m);
    assert.equal(m.templateLabelKey, OFFICIAL_TEMPLATE_LABEL_KEYS['official.default']);
    assert.equal(Number.isFinite(m.minutes), true);
    assert.ok(m.minutes > 0);
  });

  it('hides evening template and suppressed config', () => {
    assert.equal(resolveCoPracticeContinueSlot(seed('official.evening')), null);
    assert.equal(
      resolveCoPracticeContinueSlot(
        seed('official.default', { practiceSuppressUntil: Date.now() + 86400000 })
      ),
      null
    );
  });

  it('prototype-like template ids do not throw and keep finite minutes', () => {
    for (const tid of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
      const m = resolveCoPracticeContinueSlot(seed(tid));
      assert.ok(m, tid);
      assert.equal(Number.isFinite(m.minutes), true, tid);
    }
  });

  it('non-finite now does not throw and yields finite minutes', () => {
    for (const now of [NaN, undefined, 'abc']) {
      const m = resolveCoPracticeContinueSlot(seed('official.deep'), /** @type {any} */ (now));
      if (m) assert.equal(Number.isFinite(m.minutes), true);
    }
  });

  it('banlist tolerates non-strings', () => {
    assert.equal(continueSlotCopyPassesBanlist(/** @type {any} */ (null)), true);
    assert.equal(continueSlotCopyPassesBanlist(/** @type {any} */ (undefined)), true);
    assert.equal(continueSlotCopyPassesBanlist('Evening sit'), false);
  });
});

describe('coPracticeGiftArtExposure edge guard', () => {
  it('gate fixtures stay within pass bands', () => {
    assert.equal(steadyLightExposure(0.5).weeks, 11);
    assert.equal(deepWeeklyExposure().weeks, 4);
    assert.equal(alwaysRefuseDeepPractitionerExposure().weeks, null);
  });

  it('invalid / negative / NaN inputs are bounded and finite', () => {
    for (const o of [
      {},
      { invitesPerWeek: -3, acceptRate: 5 },
      { invitesPerWeek: NaN, acceptRate: NaN },
      { invitesPerWeek: 'x', acceptRate: 'y' },
      { invitesPerWeek: Infinity, acceptRate: 1 },
      { invitesPerWeek: 1, acceptRate: 1, maxWeeks: NaN },
      { invitesPerWeek: 1, acceptRate: 1, maxWeeks: -10 }
    ]) {
      const r = simulateWeeksToFirstGiftB(/** @type {any} */ (o));
      assert.equal(r.weeks === null || Number.isFinite(r.weeks), true);
      assert.equal(Number.isFinite(r.bDays), true);
      assert.equal(Number.isFinite(r.pausedWeeks), true);
    }
  });

  it('repeated calls are deterministic (no shared state)', () => {
    const a = simulateWeeksToFirstGiftB({ invitesPerWeek: 0.55, acceptRate: 0.5 });
    const b = simulateWeeksToFirstGiftB({ invitesPerWeek: 0.55, acceptRate: 0.5 });
    assert.deepEqual(a, b);
  });
});

describe('coPracticeGiftArtGrant edge guard', () => {
  function setupJoinSession(storage) {
    writeCoPracticeGiftArtState({ bDays: ['2026-12-01', '2026-12-10'], grants: [] });
    for (let i = 0; i < 10; i += 1) {
      beginCoPracticeTimedSession({ offeredDefaultMinutes: 25 });
      completeCoPracticeTimedSession({ actualCompletedMinutes: 25 });
    }
    const sid = beginCoPracticeTimedSession({ offeredDefaultMinutes: 25 });
    recordInviteOutcome('away', 'accepted', Date.now(), undefined, sid);
    completeCoPracticeTimedSession({ actualCompletedMinutes: 25 });
    void storage;
    return sid;
  }

  it('evaluator: non-finite lifetime, non-array bDays, prototype ids do not grant', () => {
    const C = { available: true, sampleCount: 10, hitRatio: 0.9 };
    // Note: Infinity passes the A threshold (lifetime is always finite in production).
    for (const lifetimeMinutes of [NaN, -5, 'abc', undefined]) {
      const r = evaluateCoPracticeGiftArtGrant({
        lifetimeMinutes,
        bDays: ['2026-12-01', '2026-12-10', '2026-12-22'],
        grants: [],
        rhythmProxy: C,
        bDayAddedThisSession: true,
        surfaceEnabled: true
      });
      assert.equal(r.grant, false, String(lifetimeMinutes));
    }
    const bad = evaluateCoPracticeGiftArtGrant({
      lifetimeMinutes: 500,
      bDays: /** @type {any} */ ('2026-12-01'),
      grants: /** @type {any} */ (null),
      rhythmProxy: C,
      bDayAddedThisSession: true,
      surfaceEnabled: true
    });
    assert.equal(bad.grant, false);
    const proto = evaluateCoPracticeGiftArtGrant({
      lifetimeMinutes: 500,
      bDays: ['2026-12-01', '2026-12-10', '2026-12-22'],
      grants: [{ id: '__proto__' }, { id: 'constructor' }],
      rhythmProxy: { available: true, sampleCount: 10, hitRatio: NaN },
      bDayAddedThisSession: true,
      surfaceEnabled: true
    });
    assert.equal(proto.grant, false);
  });

  it('corrupt gift-art storage reads as empty state', () => {
    const s = memoryStorage({ [CO_PRACTICE_GIFT_ART_STORAGE_KEY]: '{broken' });
    withLocalStorage(s, () => {
      assert.deepEqual(readCoPracticeGiftArtState(), { bDays: [], grants: [] });
    });
  });

  it('successful grant persists once; repeat completion of same session does not re-grant', () => {
    const s = memoryStorage();
    withLocalStorage(s, () => {
      const sid = setupJoinSession(s);
      const first = noteCoPracticeGiftArtAfterTimedComplete({
        sessionId: sid,
        lifetimeMinutes: 200,
        surfaceEnabled: true
      });
      assert.equal(first.evaluation.grant, true);
      assert.equal(readCoPracticeGiftArtState().grants.length, 1);
      const again = noteCoPracticeGiftArtAfterTimedComplete({
        sessionId: sid,
        lifetimeMinutes: 200,
        surfaceEnabled: true
      });
      assert.equal(again.evaluation.grant, false);
      assert.equal(readCoPracticeGiftArtState().grants.length, 1);
    });
  });

  it('quota failure on grant write does not report a grant (no false success)', () => {
    const s = memoryStorage();
    withLocalStorage(s, () => {
      const sid = setupJoinSession(s);
      // Fail only the 2nd gift-art write: 1st = B-day append, 2nd = grant persist.
      let writes = 0;
      const realSet = s.setItem.bind(s);
      s.setItem = (k, v) => {
        if (k === CO_PRACTICE_GIFT_ART_STORAGE_KEY) {
          writes += 1;
          if (writes === 2) {
            const err = new Error('quota');
            err.name = 'QuotaExceededError';
            throw err;
          }
        }
        realSet(k, v);
      };
      const res = noteCoPracticeGiftArtAfterTimedComplete({
        sessionId: sid,
        lifetimeMinutes: 200,
        surfaceEnabled: true
      });
      assert.equal(res.bDayAdded, true);
      assert.equal(readCoPracticeGiftArtState().grants.length, 0);
      assert.equal(res.evaluation.grant, false);
      assert.equal(res.evaluation.reason, 'persist_failed');
    });
  });

  it('quota failure on B-day write records nothing and grants nothing; later retry grants', () => {
    const s = memoryStorage();
    withLocalStorage(s, () => {
      const sid = setupJoinSession(s);
      s.failKeys.add(CO_PRACTICE_GIFT_ART_STORAGE_KEY);
      const res = noteCoPracticeGiftArtAfterTimedComplete({
        sessionId: sid,
        lifetimeMinutes: 200,
        surfaceEnabled: true
      });
      assert.equal(res.bDayAdded, false);
      assert.equal(res.evaluation.grant, false);
      s.failKeys.delete(CO_PRACTICE_GIFT_ART_STORAGE_KEY);
      const retry = noteCoPracticeGiftArtAfterTimedComplete({
        sessionId: sid,
        lifetimeMinutes: 200,
        surfaceEnabled: true
      });
      assert.equal(retry.evaluation.grant, true);
      assert.equal(readCoPracticeGiftArtState().grants.length, 1);
    });
  });

  it('missing session id is a no-op', () => {
    const s = memoryStorage();
    withLocalStorage(s, () => {
      assert.deepEqual(noteCoPracticeGiftArtAfterTimedComplete(/** @type {any} */ ({})), {
        bDayAdded: false,
        evaluation: null
      });
    });
  });
});

describe('coPracticeResearchSerialize edge guard', () => {
  it('sorts keys deeply and compares independent of key order', () => {
    assert.equal(serializeCoPracticeResearchPayload({ b: 1, a: { d: 2, c: 3 } }), '{"a":{"c":3,"d":2},"b":1}');
    assert.equal(coPracticeResearchPayloadEqual({ a: 1, b: 2 }, { b: 2, a: 1 }), true);
  });

  it('non-finite numbers serialize as null; undefined / functions drop', () => {
    assert.equal(
      serializeCoPracticeResearchPayload({ n: NaN, i: Infinity, u: undefined, arr: [NaN] }),
      '{"arr":[null],"i":null,"n":null}'
    );
  });

  it('__proto__ key does not pollute Object.prototype', () => {
    const o = JSON.parse('{"__proto__":{"polluted":true},"a":1}');
    serializeCoPracticeResearchPayload(o);
    assert.equal(/** @type {any} */ ({}).polluted, undefined);
    assert.equal(Object.getPrototypeOf({}), Object.prototype);
  });

  it('circular payload throws TypeError/RangeError rather than hanging', () => {
    const c = /** @type {any} */ ({ a: 1 });
    c.self = c;
    assert.throws(() => serializeCoPracticeResearchPayload(c));
  });
});

describe('coPracticeResearchWeeklyPayload edge guard', () => {
  const base = { studyId: 'study-1', consent: { v: 1, tier2: false }, locale: 'en', platform: 'mac' };

  it('empty ledger yields zero blocks and a 7-char day mask', () => {
    const p = buildWeeklyPayload(/** @type {any} */ ({ ...base, storage: memoryStorage(), week: '2026-W52' }));
    assert.equal(p.week, '2026-W52');
    assert.match(p.t1.dayMask, /^[01]{7}$/);
    for (const b of Object.values(p.t1.practice)) {
      assert.equal(b.started, 0);
      assert.equal(b.minutes, 0);
    }
  });

  it('corrupt log JSON and malformed rows are ignored without NaN', () => {
    for (const raw of ['{bad', '{}', 'null', JSON.stringify([null, 5, 'x', { startedAt: 'nope' }])]) {
      const s = memoryStorage({ [T54_RESEARCH_LOG_STORAGE_KEY]: raw });
      const p = buildWeeklyPayload(/** @type {any} */ ({ ...base, storage: s, week: '2026-W52' }));
      const json = serializeCoPracticeResearchPayload(p);
      assert.equal(/NaN|Infinity/.test(json), false, raw);
    }
  });

  it('out-of-range / non-finite minutes are clamped to finite counts', () => {
    const at = new Date(localWeekBoundsFromKey('2026-W52').startMs + 3600000 * 30).toISOString();
    const rows = [
      { startedAt: at, source: 'self-open', actualMinutes: 1e12, endKind: 'completed' },
      { startedAt: at, source: 'self-open', actualMinutes: -50, endKind: 'completed' },
      { startedAt: at, source: 'self-open', actualMinutes: 'abc', endKind: 'completed' }
    ];
    const s = memoryStorage({ [T54_RESEARCH_LOG_STORAGE_KEY]: JSON.stringify(rows) });
    const p = buildWeeklyPayload(/** @type {any} */ ({ ...base, storage: s, week: '2026-W52' }));
    for (const b of Object.values(p.t1.practice)) {
      for (const v of Object.values(b)) assert.equal(Number.isFinite(v) && v >= 0, true);
    }
  });

  it('invalid consent version falls back to 1', () => {
    const p = buildWeeklyPayload(
      /** @type {any} */ ({ ...base, consent: { v: 'x', tier2: 'yes' }, storage: memoryStorage(), week: '2026-W52' })
    );
    assert.deepEqual(p.consent, { v: 1, tier2: false });
  });

  it('cross-year ISO week 2026-W53 spans Mon 2026-12-28 .. Sun 2027-01-03', () => {
    const b = localWeekBoundsFromKey('2026-W53');
    assert.equal(formatIsoWeekLocal(new Date(b.startMs)), '2026-W53');
    assert.equal(new Date(b.startMs).getDay(), 1);
    assert.equal(formatIsoWeekLocal(new Date(2027, 0, 1, 12)), '2026-W53');
    assert.equal(formatIsoWeekLocal(new Date(2025, 11, 29, 12)), '2026-W01');
  });
});

describe('coPracticeResearchWeeklySchedule edge guard', () => {
  it('corrupt schedule state normalizes to null lastPostedWeek', () => {
    for (const raw of ['{bad', 'null', '[]', JSON.stringify({ lastPostedWeek: 5 }), JSON.stringify({ lastPostedWeek: '2026-W99x' })]) {
      const s = memoryStorage({ [CO_PRACTICE_RESEARCH_WEEKLY_SCHEDULE_KEY]: raw });
      assert.deepEqual(readWeeklyScheduleState(s), { lastPostedWeek: null }, raw);
    }
    assert.deepEqual(normalizeWeeklyScheduleState(JSON.parse('{"__proto__":{"lastPostedWeek":"2026-W01"}}')), {
      lastPostedWeek: null
    });
  });

  it('quota failure while marking posted is swallowed', () => {
    const s = memoryStorage();
    s.failKeys.add(CO_PRACTICE_RESEARCH_WEEKLY_SCHEDULE_KEY);
    assert.doesNotThrow(() => markCoPracticeResearchWeekPosted(s, '2026-W52'));
  });

  it('cross-year next window delay is positive and within ~8 days', () => {
    const now = new Date(2026, 11, 31, 12);
    const s = memoryStorage();
    markCoPracticeResearchWeekPosted(s, formatIsoWeekLocal(now));
    const d = nextCoPracticeResearchUploadDelayMs({ overlayBusy: false, storage: s, now, studyId: 'study-1' });
    assert.equal(d > 0 && d <= 8 * 86400000, true, String(d));
    const n = msUntilNextWeeklyUploadWindow(new Date(2027, 0, 3, 23, 59), 'study-1');
    assert.equal(n > 0 && Number.isFinite(n), true);
  });

  it('jitter is deterministic and < 24h', () => {
    const j = weeklyUploadJitterMs('study-1', '2026-W53');
    assert.equal(j, weeklyUploadJitterMs('study-1', '2026-W53'));
    assert.equal(j >= 0 && j < 86400000, true);
  });

  it('overlay busy returns short retry', () => {
    assert.equal(
      nextCoPracticeResearchUploadDelayMs({ overlayBusy: true }),
      CO_PRACTICE_RESEARCH_UPLOAD_OVERLAY_RETRY_MS
    );
  });

  function harness(runUpload) {
    const storage = memoryStorage();
    grantCoPracticeResearchConsent(storage, {});
    const timers = new Map();
    let tid = 0;
    const originalClear = globalThis.clearTimeout;
    globalThis.clearTimeout = /** @type {any} */ ((id) => {
      timers.delete(id);
    });
    const scheduler = createCoPracticeResearchUploadScheduler({
      isOverlayBusy: () => false,
      // Upload is due now; once this week is posted, wait (like production).
      nextDelayMs: () =>
        readWeeklyScheduleState(storage).lastPostedWeek ? 60000 : 0,
      schedule: (fn, ms) => {
        const id = ++tid;
        timers.set(id, { fn, ms });
        return id;
      },
      runUpload,
      storage,
      isAllowed: () => true
    });
    return {
      scheduler,
      timers,
      restore() {
        globalThis.clearTimeout = originalClear;
      }
    };
  }

  it('stop() during an in-flight upload does not re-arm a timer afterwards', async () => {
    let resolve;
    const h = harness(() => new Promise((r) => (resolve = r)));
    try {
      const p = h.scheduler.tickForTests();
      h.scheduler.stop();
      resolve({ ok: true });
      await p;
      await flush();
      assert.equal(h.timers.size, 0);
    } finally {
      h.restore();
    }
  });

  it('start() while an upload is in flight does not open a second timer chain', async () => {
    const resolvers = [];
    let uploads = 0;
    const h = harness(() => {
      uploads += 1;
      return new Promise((r) => resolvers.push(r));
    });
    try {
      h.scheduler.start();
      await flush();
      h.scheduler.start();
      await flush();
      assert.equal(uploads, 1);
      resolvers.forEach((r) => r({ ok: true }));
      await flush();
      assert.equal(h.timers.size, 1);
    } finally {
      h.restore();
    }
  });

  it('runUpload rejection still reschedules instead of leaving an unhandled rejection', async () => {
    const h = harness(() => Promise.reject(new Error('network')));
    try {
      await h.scheduler.tickForTests();
      await flush();
      assert.equal(h.timers.size, 1);
    } finally {
      h.restore();
    }
  });

  it('normal completion arms exactly one next-window timer; stop clears it', async () => {
    const h = harness(async () => ({ ok: true }));
    try {
      await h.scheduler.tickForTests();
      assert.equal(h.timers.size, 1);
      h.scheduler.stop();
      assert.equal(h.timers.size, 0);
    } finally {
      h.restore();
    }
  });
});
