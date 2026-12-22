/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';

import {
  CO_PRACTICE_RESEARCH_CONSENT_STORAGE_KEY,
  CO_PRACTICE_RESEARCH_CONSENT_VERSION,
  isCoPracticeResearchStudyId,
  normalizeCoPracticeResearchConsent,
  readCoPracticeResearchConsent,
  hasCoPracticeResearchConsent,
  grantCoPracticeResearchConsent,
  revokeCoPracticeResearchConsent
} from './coPracticeResearchConsent.js';
import {
  CO_PRACTICE_RESEARCH_LAST_POST_KEY,
  buildCoPracticeResearchPayloadObject,
  buildCoPracticeResearchConsentPreviewJson,
  buildCoPracticeResearchUploadPayload,
  shouldPostCoPracticeResearchIngest,
  probeCoPracticeResearchReceive,
  flushCoPracticeResearchIngest,
  deleteCoPracticeResearchIngest,
  revokeCoPracticeResearchAndDeleteRemote
} from './coPracticeResearchUpload.js';
import {
  CO_PRACTICE_RESEARCH_INGEST_PATH,
  CO_PRACTICE_RESEARCH_LAB_UPLOAD_QUERY,
  isCoPracticeResearchLabUploadQuery,
  canUploadCoPracticeResearchPayload
} from './coPracticeResearchReceive.js';
import {
  CO_PRACTICE_RESEARCH_WEEK_LEDGER_KEY,
  normalizeCoPracticeResearchWeekLedger,
  readCoPracticeResearchWeekLedger,
  writeCoPracticeResearchWeekLedger,
  noteCoPracticeResearchConfideOpened,
  noteCoPracticeResearchRouteClass,
  noteCoPracticeResearchSitWithYin
} from './coPracticeResearchWeekLedger.js';
import {
  SESSION_DURATION_OFFER_STORAGE_KEY,
  SESSION_DURATION_OFFER_MAX_ENTRIES,
  SESSION_DURATION_SOURCE_TIMED,
  mintCoPracticeSessionId,
  getActiveCoPracticeSessionId,
  normalizeSessionDurationOfferRows,
  readSessionDurationOfferRows,
  beginCoPracticeTimedSession,
  completeCoPracticeTimedSession,
  endCoPracticeTimedSessionActive,
  clearSessionDurationOfferRecords,
  countCoPracticeBJoinDaySketches,
  evaluateCoPracticeRhythmStableProxy,
  summarizeCoPracticeJoinLedgerForDev
} from './coPracticeSessionJoinLedger.js';
import {
  INVITE_OUTCOME_KINDS,
  INVITE_OUTCOME_VALUES
} from './inviteOutcomeStore.js';
import {
  COLD_START_GOAL_SEEN_KEY,
  COLD_START_GOAL_SESSION_KEY,
  COLD_START_GOAL_OPTIONS_SEEN_KEY,
  COLD_START_GOAL_OPTIONS_VERSION,
  COLD_START_GOAL_OPTIONS_VERSION_BEFORE_T76,
  COLD_START_DIRECT_SIT_HINT_KEY,
  COLD_START_DIRECT_SIT_PENDING_KEY,
  COLD_START_GOAL_D5_CHOICE,
  isColdStartGoalD5Unlocked,
  readColdStartGoalD5PracticeCounts,
  shouldShowColdStartGoalD5,
  buildColdStartGoalPrimaryChoices,
  getColdStartGoalSecondaryMenu,
  hasSeenColdStartGoalCard,
  markColdStartGoalSeen,
  getSeenColdStartGoalOptionsVersion,
  markColdStartGoalOptionsVersionSeen,
  migrateColdStartGoalOptionsSeen,
  shouldOfferColdStartGoalOptionsRefresh,
  shouldOfferColdStartGoalCard,
  setColdStartGoalSessionChoice,
  getColdStartGoalSessionChoice,
  markColdStartDirectSitPending,
  consumeColdStartDirectSitHint,
  resolveColdStartGoalAction,
  resolveColdStartGoalSecondaryAction
} from './coldStartGoalGate.js';

const VALID_UUID_A = '11111111-1111-4111-8111-111111111111';
const VALID_UUID_B = '22222222-2222-4222-9222-222222222222';

function createMemStorage(seed = {}, opts = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem(k) {
      if (opts.throwOnGet) throw new Error('SecurityError');
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      if (opts.throwOnSet) throw new Error('QuotaExceededError');
      if (opts.silentNoopSet) return;
      map.set(k, String(v));
    },
    removeItem(k) {
      if (opts.throwOnRemove) throw new Error('SecurityError');
      if (opts.silentNoopRemove) return;
      map.delete(k);
    },
    clear() {
      map.clear();
    },
    get length() {
      return map.size;
    },
    key(i) {
      return Array.from(map.keys())[i] ?? null;
    },
    _map: map
  };
}

describe('1. coPracticeResearchConsent edge guard', () => {
  it('rejects corrupt JSON, non-object payloads, and non-finite consentVersion (Infinity/NaN/negative)', () => {
    for (const raw of ['{bad', 'null', '[]', '"str"', '123']) {
      const s = createMemStorage({ [CO_PRACTICE_RESEARCH_CONSENT_STORAGE_KEY]: raw });
      const res = readCoPracticeResearchConsent(s);
      assert.equal(res.granted, false);
      assert.equal(res.studyId, null);
      assert.equal(res.consentVersion, CO_PRACTICE_RESEARCH_CONSENT_VERSION);
      assert.equal(hasCoPracticeResearchConsent(s), false);
    }

    // P2 regression: Infinity consentVersion must fall back to default version
    const infNorm = normalizeCoPracticeResearchConsent({
      granted: true,
      studyId: VALID_UUID_A,
      consentVersion: Infinity,
      consentedAt: '2026-04-01T00:00:00.000Z',
      tier2: true
    });
    assert.equal(infNorm.consentVersion, CO_PRACTICE_RESEARCH_CONSENT_VERSION);
    assert.equal(infNorm.granted, true);
    assert.equal(infNorm.tier2, true);

    const nanNorm = normalizeCoPracticeResearchConsent({
      granted: true,
      studyId: VALID_UUID_A,
      consentVersion: NaN
    });
    assert.equal(nanNorm.consentVersion, CO_PRACTICE_RESEARCH_CONSENT_VERSION);

    const negNorm = normalizeCoPracticeResearchConsent({
      granted: true,
      studyId: VALID_UUID_A,
      consentVersion: -5
    });
    assert.equal(negNorm.consentVersion, CO_PRACTICE_RESEARCH_CONSENT_VERSION);

    const floatNorm = normalizeCoPracticeResearchConsent({
      granted: true,
      studyId: VALID_UUID_A,
      consentVersion: 2.9
    });
    assert.equal(floatNorm.consentVersion, 2);
  });

  it('validates UUIDv4 studyId strictly and rejects prototype keys / invalid formats', () => {
    assert.equal(isCoPracticeResearchStudyId(VALID_UUID_A), true);
    assert.equal(isCoPracticeResearchStudyId(`  ${VALID_UUID_A}  `), true);
    assert.equal(isCoPracticeResearchStudyId('not-a-uuid'), false);
    assert.equal(isCoPracticeResearchStudyId('__proto__'), false);
    assert.equal(isCoPracticeResearchStudyId(null), false);
    assert.equal(isCoPracticeResearchStudyId(12345), false);
    // Version 3 UUID (not v4)
    assert.equal(
      isCoPracticeResearchStudyId('11111111-1111-3111-8111-111111111111'),
      false
    );
  });

  it('handles silent no-op storage on grant and revoke, plus repeated grant/revoke idempotency', () => {
    const noopSet = createMemStorage({}, { silentNoopSet: true });
    assert.throws(
      () => grantCoPracticeResearchConsent(noopSet, { studyId: VALID_UUID_A }),
      (err) => err && err.code === 'storage_failed'
    );

    const noopRemove = createMemStorage({}, { silentNoopRemove: true });
    grantCoPracticeResearchConsent(noopRemove, { studyId: VALID_UUID_A });
    const revFail = revokeCoPracticeResearchConsent(noopRemove);
    assert.equal(revFail.revoked, false);
    assert.equal(revFail.reason, 'storage_failed');

    // Repeated grant preserves existing studyId & consentedAt
    const store = createMemStorage();
    const g1 = grantCoPracticeResearchConsent(store, {
      studyId: VALID_UUID_A,
      now: () => new Date('2026-04-01T10:00:00.000Z'),
      tier2: false
    });
    const g2 = grantCoPracticeResearchConsent(store, {
      now: () => new Date('2026-04-02T10:00:00.000Z'),
      tier2: true
    });
    assert.equal(g2.studyId, g1.studyId);
    assert.equal(g2.consentedAt, g1.consentedAt);
    assert.equal(g2.tier2, true);

    // Repeated revoke is idempotent
    const r1 = revokeCoPracticeResearchConsent(store);
    assert.equal(r1.revoked, true);
    assert.equal(r1.studyId, VALID_UUID_A);
    const r2 = revokeCoPracticeResearchConsent(store);
    assert.equal(r2.revoked, true);
    assert.equal(r2.studyId, null);
  });

  it('handles null storage without throwing on read/grant/revoke', () => {
    const prevDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('localStorage disabled');
      }
    });
    try {
      assert.equal(readCoPracticeResearchConsent(null).granted, false);
      assert.equal(hasCoPracticeResearchConsent(undefined), false);
      const granted = grantCoPracticeResearchConsent(null, { studyId: VALID_UUID_A });
      assert.equal(granted.persisted, false);
      assert.equal(granted.granted, true);
      const revoked = revokeCoPracticeResearchConsent(null);
      assert.equal(revoked.revoked, true);
      assert.equal(revoked.studyId, null);
    } finally {
      if (prevDesc) Object.defineProperty(globalThis, 'localStorage', prevDesc);
      else delete globalThis.localStorage;
    }
  });
});

describe('2. coPracticeResearchUpload edge guard', () => {
  it('P2: blocks concurrent re-entry in flushCoPracticeResearchIngest and releases lock after failure for retry', async () => {
    const storage = createMemStorage();
    grantCoPracticeResearchConsent(storage, { studyId: VALID_UUID_A });

    let resolvePost;
    let postCalls = 0;
    const p1 = flushCoPracticeResearchIngest({
      storage,
      getBaseUrl: () => 'https://api.example.test',
      postJson: () => {
        postCalls += 1;
        return new Promise((resolve, reject) => {
          resolvePost = { resolve, reject };
        });
      }
    });

    // Concurrent second call while first is in-flight must be skipped, not double-POST
    const p2 = await flushCoPracticeResearchIngest({
      storage,
      getBaseUrl: () => 'https://api.example.test',
      postJson: async () => {
        postCalls += 1;
      }
    });
    assert.equal(p2.ok, false);
    assert.equal(p2.skipped, true);
    assert.equal(p2.reason, 'in_flight');
    assert.equal(postCalls, 1);

    // Simulate network/timeout rejection on first attempt
    resolvePost.reject(new Error('timeout'));
    const r1 = await p1;
    assert.equal(r1.ok, false);
    assert.equal(r1.reason, 'post_failed');
    assert.equal(storage.getItem(CO_PRACTICE_RESEARCH_LAST_POST_KEY), null);

    // Retry after failure must succeed (lock released in finally)
    const r3 = await flushCoPracticeResearchIngest({
      storage,
      getBaseUrl: () => 'https://api.example.test',
      postJson: async () => {
        postCalls += 1;
      }
    });
    assert.equal(r3.ok, true);
    assert.equal(postCalls, 2);
    assert.ok(storage.getItem(CO_PRACTICE_RESEARCH_LAST_POST_KEY));
  });

  it('P2: does not write stale LAST_POST_KEY if consent is revoked while POST is in-flight', async () => {
    const storage = createMemStorage();
    grantCoPracticeResearchConsent(storage, { studyId: VALID_UUID_A });

    let finishPost;
    const flushPromise = flushCoPracticeResearchIngest({
      storage,
      getBaseUrl: () => 'https://api.example.test',
      postJson: () =>
        new Promise((resolve) => {
          finishPost = resolve;
        })
    });

    // Revoke while POST is still in-flight
    const rev = await revokeCoPracticeResearchAndDeleteRemote({
      storage,
      getBaseUrl: () => 'https://api.example.test',
      fetchFn: async () => ({ ok: true, status: 204 })
    });
    assert.equal(rev.localCleared, true);

    finishPost();
    await flushPromise;
    assert.equal(storage.getItem(CO_PRACTICE_RESEARCH_LAST_POST_KEY), null);
  });

  it('handles deleteCoPracticeResearchIngest error branches (missing args, unconfigured, missing fetch, HTTP 500, network throw)', async () => {
    const rNoArgs = await deleteCoPracticeResearchIngest();
    assert.equal(rNoArgs.ok, false);
    assert.equal(rNoArgs.skipped, true);
    assert.equal(rNoArgs.reason, 'no_study_id');

    const rNoBase = await deleteCoPracticeResearchIngest({
      studyId: VALID_UUID_A,
      getBaseUrl: () => ''
    });
    assert.equal(rNoBase.ok, false);
    assert.equal(rNoBase.skipped, true);
    assert.equal(rNoBase.reason, 'cloud_api_unconfigured');

    const rNoFetch = await deleteCoPracticeResearchIngest({
      studyId: VALID_UUID_A,
      getBaseUrl: () => 'https://api.example.test',
      fetchFn: null
    });
    assert.equal(rNoFetch.ok, false);
    assert.equal(rNoFetch.reason, 'fetch_unavailable');

    const rHttp500 = await deleteCoPracticeResearchIngest({
      studyId: VALID_UUID_A,
      getBaseUrl: () => 'https://api.example.test',
      fetchFn: async () => ({ ok: false, status: 500 })
    });
    assert.equal(rHttp500.ok, false);
    assert.equal(rHttp500.reason, 'http_500');

    const rThrow = await deleteCoPracticeResearchIngest({
      studyId: VALID_UUID_A,
      getBaseUrl: () => 'https://api.example.test',
      fetchFn: async () => {
        throw new Error('ECONNRESET');
      }
    });
    assert.equal(rThrow.ok, false);
    assert.equal(rThrow.reason, 'delete_failed');

    const rNullRes = await deleteCoPracticeResearchIngest({
      studyId: VALID_UUID_A,
      getBaseUrl: () => 'https://api.example.test',
      fetchFn: async () => null
    });
    assert.equal(rNullRes.ok, false);
    assert.equal(rNullRes.reason, 'delete_failed');
  });

  it('revokeCoPracticeResearchAndDeleteRemote aborts remote delete when local revoke fails and handles throwing localStorage', async () => {
    const storage = createMemStorage({}, { throwOnRemove: true });
    grantCoPracticeResearchConsent(storage, { studyId: VALID_UUID_A });
    let fetchCalled = 0;
    const res = await revokeCoPracticeResearchAndDeleteRemote({
      storage,
      getBaseUrl: () => 'https://api.example.test',
      fetchFn: async () => {
        fetchCalled += 1;
        return { ok: true, status: 204 };
      }
    });
    assert.equal(res.localCleared, false);
    assert.equal(res.reason, 'storage_failed');
    assert.equal(res.deleteResult.skipped, true);
    assert.equal(fetchCalled, 0);

    // Build payload returns null without consent or previewStudyId
    assert.equal(buildCoPracticeResearchPayloadObject({ storage: createMemStorage() }), null);
    assert.equal(
      buildCoPracticeResearchConsentPreviewJson({ storage: createMemStorage() }),
      null
    );
    assert.equal(
      buildCoPracticeResearchUploadPayload({ storage: createMemStorage() }),
      null
    );

    // Probe when allowed returns local_only
    const okStore = createMemStorage();
    grantCoPracticeResearchConsent(okStore, { studyId: VALID_UUID_B });
    const probe = probeCoPracticeResearchReceive({
      storage: okStore,
      receiveConfigured: true
    });
    assert.equal(probe.ok, true);
    assert.equal(probe.ready, true);
    assert.equal(shouldPostCoPracticeResearchIngest({ storage: okStore, receiveConfigured: false }), false);
  });
});

describe('3. coPracticeResearchReceive edge guard', () => {
  it('handles corrupt/non-string query inputs and prototype-like objects safely', () => {
    assert.equal(CO_PRACTICE_RESEARCH_INGEST_PATH, '/api/co-practice-research-ingest');
    assert.equal(isCoPracticeResearchLabUploadQuery(`?${CO_PRACTICE_RESEARCH_LAB_UPLOAD_QUERY}=1`), true);
    assert.equal(isCoPracticeResearchLabUploadQuery(`${CO_PRACTICE_RESEARCH_LAB_UPLOAD_QUERY}=1`), true);
    assert.equal(isCoPracticeResearchLabUploadQuery(`?${CO_PRACTICE_RESEARCH_LAB_UPLOAD_QUERY}=0`), false);
    assert.equal(isCoPracticeResearchLabUploadQuery(''), false);
    assert.equal(isCoPracticeResearchLabUploadQuery(null), false);
    assert.equal(isCoPracticeResearchLabUploadQuery(undefined), false);
    assert.equal(isCoPracticeResearchLabUploadQuery(Object.create(null)), false);
  });

  it('P2: canUploadCoPracticeResearchPayload safely degrades on null/primitive/missing fields and never lets labUpload bypass consent', () => {
    assert.equal(canUploadCoPracticeResearchPayload(), false);
    assert.equal(canUploadCoPracticeResearchPayload(null), false);
    assert.equal(canUploadCoPracticeResearchPayload(/** @type {any} */ ('bad')), false);
    assert.equal(canUploadCoPracticeResearchPayload(/** @type {any} */ (42)), false);
    assert.equal(
      canUploadCoPracticeResearchPayload({
        consented: false,
        receiveConfigured: true,
        labUploadEnabled: true
      }),
      false
    );
    assert.equal(
      canUploadCoPracticeResearchPayload({
        consented: true,
        receiveConfigured: false,
        labUploadEnabled: true
      }),
      false
    );
    assert.equal(
      canUploadCoPracticeResearchPayload({
        consented: true,
        receiveConfigured: true,
        labUploadEnabled: false
      }),
      true
    );
  });
});

describe('4. coPracticeResearchWeekLedger edge guard', () => {
  it('P2: rejects invalid ISO week keys (NaN-WNaN, W00, W54, empty, prototype keys) and array route payloads', () => {
    const raw = {
      weeks: {
        '': { confideOpened: 2 },
        'NaN-WNaN': { confideOpened: 3 },
        '2026-W00': { confideOpened: 4 },
        '2026-W54': { confideOpened: 5 },
        'not-a-week': { confideOpened: 6 },
        toString: { confideOpened: 7 },
        valueOf: { confideOpened: 8 },
        '2026-W12': {
          confideOpened: 3,
          route: ['help_center_redirect']
        },
        '2026-W53': {
          sitWithYin: 999,
          route: { help_center_redirect: -4, query_practice_duration: 12 }
        }
      }
    };
    const norm = normalizeCoPracticeResearchWeekLedger(raw);
    assert.deepEqual(Object.keys(norm.weeks).sort(), ['2026-W12', '2026-W53']);
    assert.equal(norm.weeks['2026-W12'].route, undefined);
    assert.equal(norm.weeks['2026-W53'].sitWithYin, 200);
    assert.deepEqual(norm.weeks['2026-W53'].route, {
      help_center_redirect: 0,
      query_practice_duration: 12
    });
  });

  it('P2: ignores invalid Date from now() instead of writing NaN-WNaN week keys', () => {
    const storage = createMemStorage();
    const invalidNow = () => new Date(NaN);
    noteCoPracticeResearchConfideOpened(storage, invalidNow);
    noteCoPracticeResearchRouteClass(storage, 'help_center_redirect', invalidNow);
    noteCoPracticeResearchSitWithYin(storage, invalidNow);
    assert.deepEqual(readCoPracticeResearchWeekLedger(storage), { weeks: {} });
    assert.equal(storage.getItem(CO_PRACTICE_RESEARCH_WEEK_LEDGER_KEY), null);
  });

  it('handles quota failure, silent no-op storage, and throwing getItem on read-back', () => {
    const throwGet = createMemStorage({}, { throwOnGet: true });
    assert.deepEqual(readCoPracticeResearchWeekLedger(throwGet), { weeks: {} });
    assert.equal(writeCoPracticeResearchWeekLedger(throwGet, { weeks: {} }), false);

    const noopSet = createMemStorage({}, { silentNoopSet: true });
    assert.equal(
      writeCoPracticeResearchWeekLedger(noopSet, {
        weeks: { '2026-W10': { confideOpened: 1 } }
      }),
      false
    );
    assert.equal(writeCoPracticeResearchWeekLedger(null, { weeks: {} }), false);
  });
});

describe('5. coPracticeSessionJoinLedger edge guard', () => {
  let prevLocalStorage;

  beforeEach(() => {
    prevLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: createMemStorage()
    });
    clearSessionDurationOfferRecords();
  });

  afterEach(() => {
    clearSessionDurationOfferRecords();
    if (prevLocalStorage) Object.defineProperty(globalThis, 'localStorage', prevLocalStorage);
    else delete globalThis.localStorage;
  });

  it('P2: rejects non-finite completedAt (NaN/Infinity) in normalizeSessionDurationOfferRows and sanitizes mint/complete timestamps', () => {
    const rows = normalizeSessionDurationOfferRows([
      null,
      'bad',
      {
        sessionId: 'sit-1',
        offeredDefaultMinutes: 25,
        actualCompletedMinutes: 25,
        completedAt: NaN,
        source: SESSION_DURATION_SOURCE_TIMED
      },
      {
        sessionId: 'sit-2',
        offeredDefaultMinutes: 25,
        actualCompletedMinutes: 25,
        completedAt: Infinity,
        source: SESSION_DURATION_SOURCE_TIMED
      },
      {
        sessionId: 'sit-3',
        offeredDefaultMinutes: 25,
        actualCompletedMinutes: 25,
        completedAt: 1700000000000,
        source: SESSION_DURATION_SOURCE_TIMED
      }
    ]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].sessionId, 'sit-3');

    // mintCoPracticeSessionId with NaN/Infinity falls back to finite timestamp
    const idNaN = mintCoPracticeSessionId(NaN);
    const idInf = mintCoPracticeSessionId(Infinity);
    assert.match(idNaN, /^sit-\d+-\d+$/);
    assert.match(idInf, /^sit-\d+-\d+$/);

    // completeCoPracticeTimedSession with Infinity completedAt writes finite timestamp
    const sid = beginCoPracticeTimedSession({ offeredDefaultMinutes: 25, startedAtMs: 1700000000000 });
    assert.ok(sid);
    assert.equal(getActiveCoPracticeSessionId(), sid);
    const ok = completeCoPracticeTimedSession({ actualCompletedMinutes: 24, completedAt: Infinity });
    assert.equal(ok, true);
    assert.equal(getActiveCoPracticeSessionId(), null);
    const persisted = readSessionDurationOfferRows();
    assert.equal(persisted.length, 1);
    assert.equal(Number.isFinite(persisted[0].completedAt), true);
    assert.ok(persisted[0].completedAt > 0);
  });

  it('guards invalid offered/actual minutes, duplicate complete, cap trimming, and quota failure', () => {
    assert.equal(beginCoPracticeTimedSession({ offeredDefaultMinutes: 0 }), null);
    assert.equal(beginCoPracticeTimedSession({ offeredDefaultMinutes: -10 }), null);
    assert.equal(beginCoPracticeTimedSession({ offeredDefaultMinutes: NaN }), null);
    assert.equal(completeCoPracticeTimedSession({ actualCompletedMinutes: 10 }), false);

    // Invalid actual minutes clears active session
    const s1 = beginCoPracticeTimedSession({ offeredDefaultMinutes: 20 });
    assert.ok(s1);
    assert.equal(completeCoPracticeTimedSession({ actualCompletedMinutes: -5 }), false);
    assert.equal(getActiveCoPracticeSessionId(), null);

    // Quota failure keeps unsaved rows in memory without losing session
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: createMemStorage({}, { throwOnSet: true })
    });
    const s2 = beginCoPracticeTimedSession({ offeredDefaultMinutes: 15 });
    assert.ok(s2);
    assert.equal(readSessionDurationOfferRows().some((r) => r.sessionId === s2), true);
    assert.equal(completeCoPracticeTimedSession({ actualCompletedMinutes: 15 }), false);
    assert.equal(
      readSessionDurationOfferRows().find((r) => r.sessionId === s2)?.actualCompletedMinutes,
      15
    );
    endCoPracticeTimedSessionActive();
    assert.equal(SESSION_DURATION_OFFER_MAX_ENTRIES, 240);
    assert.ok(SESSION_DURATION_OFFER_STORAGE_KEY.length > 0);
  });

  it('P2: countCoPracticeBJoinDaySketches ignores corrupt rows & non-finite timestamps (no NaN-NaN-NaN day)', () => {
    assert.equal(countCoPracticeBJoinDaySketches(null, null), 0);
    const seen = [];
    const count = countCoPracticeBJoinDaySketches(
      [
        null,
        { sessionId: 's-bad-ts', kind: INVITE_OUTCOME_KINDS.AWAY, outcome: INVITE_OUTCOME_VALUES.ACCEPTED, ts: NaN },
        { sessionId: 's-inf-ts', kind: INVITE_OUTCOME_KINDS.EXTEND, outcome: INVITE_OUTCOME_VALUES.ACCEPTED, ts: Infinity },
        { sessionId: 's-ok', kind: INVITE_OUTCOME_KINDS.LONG_SIT, outcome: INVITE_OUTCOME_VALUES.ACCEPTED, ts: 1700000000000 }
      ],
      [
        null,
        { sessionId: 's-bad-ts', actualCompletedMinutes: 10, completedAt: NaN },
        { sessionId: 's-inf-ts', actualCompletedMinutes: 10, completedAt: Infinity },
        { sessionId: 's-ok', actualCompletedMinutes: 25, completedAt: 1700000000000 }
      ],
      {
        dayKeyFromTs(ts) {
          seen.push(ts);
          return `day-${ts}`;
        }
      }
    );
    assert.equal(count, 1);
    assert.deepEqual(seen, [1700000000000]);
  });

  it('P2: evaluateCoPracticeRhythmStableProxy handles sampleSize <= 0 / NaN / corrupt rows without slice(-0) bug', () => {
    const validRows = [
      { source: SESSION_DURATION_SOURCE_TIMED, offeredDefaultMinutes: 25, actualCompletedMinutes: 25 },
      { source: SESSION_DURATION_SOURCE_TIMED, offeredDefaultMinutes: 25, actualCompletedMinutes: 24 }
    ];
    const zeroRes = evaluateCoPracticeRhythmStableProxy(validRows, {
      sampleSize: 0,
      adaptationEnabled: true
    });
    assert.equal(zeroRes.sampleCount, 0);
    assert.equal(zeroRes.hitRatio, null);

    const negRes = evaluateCoPracticeRhythmStableProxy(validRows, {
      sampleSize: -3,
      adaptationEnabled: true
    });
    assert.equal(negRes.sampleCount, 0);
    assert.equal(negRes.hitRatio, null);

    const corruptRes = evaluateCoPracticeRhythmStableProxy(
      [
        null,
        { source: SESSION_DURATION_SOURCE_TIMED, offeredDefaultMinutes: NaN, actualCompletedMinutes: 25 },
        ...validRows
      ],
      { sampleSize: NaN, adaptationEnabled: true }
    );
    assert.equal(corruptRes.sampleCount, 2);
    assert.equal(corruptRes.hitCount, 2);
    assert.equal(corruptRes.hitRatio, 1);

    const offRes = evaluateCoPracticeRhythmStableProxy(validRows, { adaptationEnabled: false });
    assert.equal(offRes.available, false);
    assert.equal(offRes.reason, 'adaptation_off');

    const devSummary = summarizeCoPracticeJoinLedgerForDev();
    assert.equal(typeof devSummary.scoreEligibleLifetimeMinutes, 'number');
  });
});

describe('6. coldStartGoalGate edge guard', () => {
  it('P2: getColdStartGoalSecondaryMenu returns null for prototype keys (toString/constructor/__proto__/valueOf) instead of crashing', () => {
    for (const key of ['toString', 'constructor', 'valueOf', 'hasOwnProperty', '__proto__', 'unknown', null, 123]) {
      assert.equal(getColdStartGoalSecondaryMenu(/** @type {any} */ (key)), null, String(key));
      assert.equal(getColdStartGoalSecondaryMenu(/** @type {any} */ (key), null), null);
    }
    assert.equal(getColdStartGoalSecondaryMenu('confide', { isElectron: false }), null);
    const d1Web = getColdStartGoalSecondaryMenu('study-work', { isElectron: false });
    assert.ok(d1Web);
    assert.equal(d1Web.items.every((i) => !i.electronOnly), true);
  });

  it('P2: consumeColdStartDirectSitHint fires at most once even when storage.setItem fails (quota full) or removeItem is silent no-op', () => {
    const quotaLocal = createMemStorage({}, { throwOnSet: true });
    const noopRemoveSession = createMemStorage({}, { silentNoopRemove: true });

    markColdStartDirectSitPending(noopRemoveSession);
    assert.equal(consumeColdStartDirectSitHint(quotaLocal, noopRemoveSession), true);
    // Repeated call must NOT fire a duplicate toast even though storage.setItem threw & removeItem was no-op
    assert.equal(consumeColdStartDirectSitHint(quotaLocal, noopRemoveSession), false);

    // Even if pending is marked again in the same session, quota-full localStorage still suppresses duplicate
    const normalSession = createMemStorage();
    markColdStartDirectSitPending(normalSession);
    assert.equal(consumeColdStartDirectSitHint(quotaLocal, normalSession), false);

    // Normal storage persists hint key
    const normalLocal = createMemStorage();
    markColdStartDirectSitPending(normalSession);
    assert.equal(consumeColdStartDirectSitHint(normalLocal, normalSession), true);
    assert.equal(normalLocal.getItem(COLD_START_DIRECT_SIT_HINT_KEY), '1');
    assert.equal(normalSession.getItem(COLD_START_DIRECT_SIT_PENDING_KEY), null);
  });

  it('P2: markColdStartGoalOptionsVersionSeen rejects NaN/negative versions without corrupting storage', () => {
    const s = createMemStorage();
    markColdStartGoalOptionsVersionSeen(s, 2);
    assert.equal(getSeenColdStartGoalOptionsVersion(s), 2);

    markColdStartGoalOptionsVersionSeen(s, NaN);
    markColdStartGoalOptionsVersionSeen(s, -3);
    assert.equal(getSeenColdStartGoalOptionsVersion(s), 2);
    assert.equal(s.getItem(COLD_START_GOAL_OPTIONS_SEEN_KEY), '2');
  });

  it('handles quota-full seen/version fallback, migration, session choice legacy cleanup, and D5/action boundaries', () => {
    const quotaStore = createMemStorage({}, { throwOnSet: true });
    assert.equal(shouldOfferColdStartGoalCard(quotaStore), true);
    markColdStartGoalSeen(quotaStore);
    assert.equal(hasSeenColdStartGoalCard(quotaStore), true);
    assert.equal(shouldOfferColdStartGoalCard(quotaStore), false);
    assert.equal(getSeenColdStartGoalOptionsVersion(quotaStore), COLD_START_GOAL_OPTIONS_VERSION);
    assert.equal(shouldOfferColdStartGoalOptionsRefresh(quotaStore), false);

    // Pre-T76 migration
    const legacySeen = createMemStorage({ [COLD_START_GOAL_SEEN_KEY]: '1' });
    migrateColdStartGoalOptionsSeen(legacySeen);
    assert.equal(
      getSeenColdStartGoalOptionsVersion(legacySeen),
      COLD_START_GOAL_OPTIONS_VERSION_BEFORE_T76
    );
    assert.equal(shouldOfferColdStartGoalOptionsRefresh(legacySeen), true);

    // Session choice ignores invalid/prototype keys and clears legacy focus/calm
    const sess = createMemStorage({ [COLD_START_GOAL_SESSION_KEY]: 'focus' });
    assert.equal(getColdStartGoalSessionChoice(sess), null);
    assert.equal(sess.getItem(COLD_START_GOAL_SESSION_KEY), null);
    setColdStartGoalSessionChoice(sess, /** @type {any} */ ('__proto__'));
    assert.equal(getColdStartGoalSessionChoice(sess), null);
    setColdStartGoalSessionChoice(sess, COLD_START_GOAL_D5_CHOICE);
    assert.equal(getColdStartGoalSessionChoice(sess), COLD_START_GOAL_D5_CHOICE);

    // D5 counts & null-safe helpers
    assert.deepEqual(readColdStartGoalD5PracticeCounts(null), {
      completedPracticeCount: 0,
      distinctPracticeDays: 0
    });
    assert.equal(isColdStartGoalD5Unlocked({ completedPracticeCount: 3, distinctPracticeDays: 0 }), true);
    assert.equal(shouldShowColdStartGoalD5(null, { completedPracticeCount: 0, distinctPracticeDays: 2 }), false);
    assert.deepEqual(buildColdStartGoalPrimaryChoices(null), [
      'study-work',
      'breath',
      'mindfulness',
      'confide',
      'browse'
    ]);
    assert.deepEqual(resolveColdStartGoalAction('browse'), { type: 'browse' });
    assert.equal(resolveColdStartGoalAction('toString'), null);
    assert.equal(resolveColdStartGoalSecondaryAction('d1-desktop-shortcuts', { isElectron: false }), null);
    assert.deepEqual(resolveColdStartGoalSecondaryAction('d1-desktop-shortcuts', null), {
      type: 'desktop-shortcuts'
    });
  });
});
