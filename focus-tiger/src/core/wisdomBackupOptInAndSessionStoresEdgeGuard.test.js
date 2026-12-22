/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guards for practiceBackupOptIn, coPracticeResearchWeekLedger,
// DailyWisdomStore, coPracticeGiftArtStore, homeLayoutV2Phase2Stores,
// FocusSessionEndStore. Fully offline, in-memory storage only.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  emptyPracticeBackupOptInState,
  normalizePracticeBackupOptInState,
  readPracticeBackupOptIn,
  writePracticeBackupOptIn,
  clearPracticeBackupOptIn,
  canPracticeBackupUpload
} from './practiceBackup/practiceBackupOptIn.js';
import { PRACTICE_BACKUP_OPT_IN_KEY } from './practiceBackup/practiceBackupSnapshot.js';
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
  DailyWisdomStore,
  DAILY_WISDOM_STORAGE_KEY,
  dailyWisdomRecentWindow,
  pickDailyWisdomId
} from './DailyWisdomStore.js';
import {
  CO_PRACTICE_GIFT_ART_STORAGE_KEY,
  normalizeCoPracticeGiftArtState,
  readCoPracticeGiftArtState,
  writeCoPracticeGiftArtState,
  recordCoPracticeGiftArtBDay,
  persistCoPracticeGiftArtGrant
} from './coPracticeGiftArtStore.js';
import {
  registerHomeLayoutV2Phase2IdleStores,
  getHomeLayoutV2Phase2IdleStores,
  registerHomeLayoutV2NarrowIdleShell,
  getHomeLayoutV2NarrowIdleShell,
  registerHomeLayoutV2WhereControls,
  registerHomeLayoutV2GrowthJourneyDetailUI,
  resolveHomeLayoutV2Phase2EligibleMinutes
} from './homeLayoutV2Phase2Stores.js';
import {
  FocusSessionEndStore,
  FOCUS_SESSION_END_STORAGE_KEY
} from './FocusSessionEndStore.js';

function memStorage(opts = {}) {
  const m = new Map();
  return {
    m,
    getItem(k) {
      if (opts.getThrow) throw new Error('SecurityError');
      return m.has(k) ? m.get(k) : null;
    },
    setItem(k, v) {
      if (opts.quota) {
        const e = new Error('quota exceeded');
        e.name = 'QuotaExceededError';
        throw e;
      }
      if (opts.noop) return;
      m.set(k, String(v));
    },
    removeItem(k) {
      if (opts.quota) throw new Error('QuotaExceededError');
      m.delete(k);
    }
  };
}

function withLocalStorage(storage, fn) {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: storage
  });
  try {
    return fn();
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else delete globalThis.localStorage;
  }
}

describe('practiceBackupOptIn edge guard', () => {
  it('missing storage reads empty and writes/clears are no-ops', () => {
    assert.deepEqual(readPracticeBackupOptIn(null), emptyPracticeBackupOptInState());
    assert.deepEqual(readPracticeBackupOptIn(undefined), emptyPracticeBackupOptInState());
    assert.doesNotThrow(() => writePracticeBackupOptIn(null, { enabled: true }));
    assert.doesNotThrow(() => clearPracticeBackupOptIn(undefined));
  });

  it('corrupt / non-object stored JSON falls back to empty', () => {
    for (const raw of ['{bad', 'null', '[]', '"str"', '42']) {
      const s = memStorage();
      s.setItem(PRACTICE_BACKUP_OPT_IN_KEY, raw);
      assert.deepEqual(readPracticeBackupOptIn(s), emptyPracticeBackupOptInState(), raw);
    }
  });

  it('normalize rejects wrong field types and trims strings', () => {
    const n = normalizePracticeBackupOptInState({
      enabled: 'true',
      email: '  a@b.c ',
      deviceToken: '   ',
      consentedAt: 5,
      lastUploadAt: '',
      lastUploadError: {},
      lastRestoreAt: null,
      lastUploadFingerprint: ' fp '
    });
    assert.equal(n.enabled, false);
    assert.equal(n.email, 'a@b.c');
    assert.equal(n.deviceToken, null);
    assert.equal(n.consentedAt, null);
    assert.equal(n.lastUploadAt, null);
    assert.equal(n.lastUploadError, null);
    assert.equal(n.lastUploadFingerprint, ' fp ');
    assert.deepEqual(normalizePracticeBackupOptInState(null), emptyPracticeBackupOptInState());
    assert.deepEqual(normalizePracticeBackupOptInState([1]), emptyPracticeBackupOptInState());
  });

  it('prototype-chain keys in stored JSON do not pollute Object.prototype', () => {
    const s = memStorage();
    s.setItem(
      PRACTICE_BACKUP_OPT_IN_KEY,
      '{"enabled":true,"__proto__":{"optInPolluted":1},"constructor":{"prototype":{"x":1}}}'
    );
    const n = readPracticeBackupOptIn(s);
    assert.equal(n.enabled, true);
    assert.equal({}.optInPolluted, undefined);
    assert.equal(Object.getPrototypeOf(n), Object.prototype);
  });

  it('getItem throwing (blocked storage) reads empty without throwing', () => {
    const s = memStorage({ getThrow: true });
    assert.deepEqual(readPracticeBackupOptIn(s), emptyPracticeBackupOptInState());
    assert.doesNotThrow(() => writePracticeBackupOptIn(s, { enabled: true }));
    assert.doesNotThrow(() => clearPracticeBackupOptIn(s));
  });

  it('quota failure keeps the latest intended state readable in-session', () => {
    const s = memStorage({ quota: true });
    writePracticeBackupOptIn(s, { enabled: true, email: 'a@b.c', consentedAt: 'c', deviceToken: 't' });
    const r = readPracticeBackupOptIn(s);
    assert.equal(r.enabled, true);
    assert.equal(canPracticeBackupUpload(r), true);
    // Nothing ever reached storage (quota), so a clear has no persisted value to resurrect.
    clearPracticeBackupOptIn(s);
    assert.equal(readPracticeBackupOptIn(s).enabled, false);
  });

  it('silent no-op setItem keeps the written state readable', () => {
    const s = memStorage({ noop: true });
    writePracticeBackupOptIn(s, { enabled: true, consentedAt: 'c' });
    const r = readPracticeBackupOptIn(s);
    assert.equal(r.enabled, true);
    assert.equal(r.consentedAt, 'c');
  });

  it('round trip and clear', () => {
    const s = memStorage();
    writePracticeBackupOptIn(s, { enabled: true, email: 'x@y.z', deviceToken: 'd', consentedAt: 'c' });
    assert.equal(canPracticeBackupUpload(readPracticeBackupOptIn(s)), true);
    clearPracticeBackupOptIn(s);
    assert.deepEqual(readPracticeBackupOptIn(s), emptyPracticeBackupOptInState());
    assert.equal(canPracticeBackupUpload(null), false);
    assert.equal(canPracticeBackupUpload({ enabled: true }), false);
  });
});

describe('coPracticeResearchWeekLedger edge guard', () => {
  const K = CO_PRACTICE_RESEARCH_WEEK_LEDGER_KEY;

  it('corrupt / non-object ledger falls back to empty weeks', () => {
    for (const raw of ['{bad', 'null', '[]', '{"weeks":[]}', '{"weeks":null}', '{"weeks":"x"}']) {
      const s = memStorage();
      s.setItem(K, raw);
      assert.deepEqual(readCoPracticeResearchWeekLedger(s), { weeks: {} }, raw);
    }
    assert.deepEqual(normalizeCoPracticeResearchWeekLedger(undefined), { weeks: {} });
    assert.deepEqual(normalizeCoPracticeResearchWeekLedger([]), { weeks: {} });
  });

  it('negative, Infinity, NaN and string counts are clamped or dropped', () => {
    const n = normalizeCoPracticeResearchWeekLedger({
      weeks: {
        '2026-W01': { confideOpened: -3, sitWithYin: Infinity },
        '2026-W02': { confideOpened: NaN, sitWithYin: '5' },
        '2026-W03': { confideOpened: 1e9, sitWithYin: 2.9 },
        '2026-W04': 'bad',
        '2026-W05': null
      }
    });
    assert.deepEqual(n.weeks['2026-W01'], { confideOpened: 0, sitWithYin: 200 });
    assert.deepEqual(n.weeks['2026-W02'], { confideOpened: 0 });
    assert.deepEqual(n.weeks['2026-W03'], { confideOpened: 500, sitWithYin: 2 });
    assert.equal('2026-W04' in n.weeks, false);
    assert.equal('2026-W05' in n.weeks, false);
  });

  it('prototype-chain week / route keys are ignored and do not pollute', () => {
    const raw = JSON.parse(
      '{"weeks":{"__proto__":{"confideOpened":5},"constructor":{"confideOpened":1},"prototype":{},"2026-W01":{"confideOpened":1,"route":{"__proto__":3,"constructor":2}}}}'
    );
    const n = normalizeCoPracticeResearchWeekLedger(raw);
    assert.deepEqual(Object.keys(n.weeks), ['2026-W01']);
    assert.equal(n.weeks['2026-W01'].route, undefined);
    assert.equal({}.confideOpened, undefined);
    assert.equal(Object.getPrototypeOf(n.weeks), null);
    const s = memStorage();
    noteCoPracticeResearchRouteClass(s, '__proto__');
    noteCoPracticeResearchRouteClass(s, 'constructor');
    noteCoPracticeResearchRouteClass(s, null);
    assert.deepEqual(readCoPracticeResearchWeekLedger(s), { weeks: {} });
  });

  it('ISO week buckets: cross-year boundary and local time zone', () => {
    const s = memStorage();
    noteCoPracticeResearchConfideOpened(s, () => new Date(2026, 0, 1, 12)); // Thu -> 2026-W01
    noteCoPracticeResearchConfideOpened(s, () => new Date(2025, 11, 29, 12)); // Mon -> 2026-W01
    noteCoPracticeResearchConfideOpened(s, () => new Date(2027, 0, 3, 12)); // Sun -> 2026-W53
    noteCoPracticeResearchConfideOpened(s, () => new Date(2027, 0, 4, 0, 0)); // Mon -> 2027-W01
    const w = readCoPracticeResearchWeekLedger(s).weeks;
    assert.equal(w['2026-W01'].confideOpened, 2);
    assert.equal(w['2026-W53'].confideOpened, 1);
    assert.equal(w['2027-W01'].confideOpened, 1);
  });

  it('counters saturate at caps', () => {
    const s = memStorage();
    const now = () => new Date(2026, 5, 10);
    for (let i = 0; i < 520; i++) noteCoPracticeResearchConfideOpened(s, now);
    for (let i = 0; i < 210; i++) noteCoPracticeResearchSitWithYin(s, now);
    const b = Object.values(readCoPracticeResearchWeekLedger(s).weeks)[0];
    assert.equal(b.confideOpened, 500);
    assert.equal(b.sitWithYin, 200);
  });

  it('quota failure returns false and note* does not throw', () => {
    const q = memStorage({ quota: true });
    assert.equal(writeCoPracticeResearchWeekLedger(q, { weeks: {} }), false);
    assert.doesNotThrow(() => noteCoPracticeResearchConfideOpened(q));
    assert.doesNotThrow(() => noteCoPracticeResearchSitWithYin(q));
  });

  it('write verifies round trip and reports silent no-op as false', () => {
    const s = memStorage();
    assert.equal(
      writeCoPracticeResearchWeekLedger(s, { weeks: { '2026-W02': { confideOpened: 3 } } }),
      true
    );
    assert.equal(readCoPracticeResearchWeekLedger(s).weeks['2026-W02'].confideOpened, 3);
    assert.equal(writeCoPracticeResearchWeekLedger(memStorage({ noop: true }), { weeks: {} }), false);
  });

  it('explicit null storage with no global localStorage is safe', () => {
    withLocalStorage(undefined, () => {
      assert.deepEqual(readCoPracticeResearchWeekLedger(null), { weeks: {} });
      assert.equal(writeCoPracticeResearchWeekLedger(null, { weeks: {} }), false);
      assert.doesNotThrow(() => noteCoPracticeResearchConfideOpened(null));
    });
  });
});

describe('DailyWisdomStore edge guard', () => {
  const pool = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));
  const K = DAILY_WISDOM_STORAGE_KEY;

  it('corrupt / non-object cache is ignored and a quote is still resolved', () => {
    for (const raw of ['{bad', 'null', '[]', '"x"', '5']) {
      const s = memStorage();
      s.setItem(K, raw);
      const st = new DailyWisdomStore({ storage: s });
      const q = st.resolveQuoteId('2026-12-22', pool);
      assert.ok(pool.some((p) => p.id === q), raw);
      assert.equal(st.resolveQuoteId('2026-12-22', pool), q);
    }
  });

  it('wrong field types are normalized', () => {
    const s = memStorage();
    s.setItem(K, JSON.stringify({ dateKey: 5, quoteId: {}, recentIds: 'x' }));
    const st = new DailyWisdomStore({ storage: s });
    assert.deepEqual(st.getState(), { dateKey: '', quoteId: '', recentIds: [] });
    s.setItem(K, JSON.stringify({ dateKey: 'd', quoteId: 'a', recentIds: ['a', 1, '', null, 'b'] }));
    assert.deepEqual(st.getState().recentIds, ['a', 'b']);
  });

  it('stored quote no longer in pool is re-picked for the same day', () => {
    const s = memStorage();
    s.setItem(K, JSON.stringify({ dateKey: '2026-12-24', quoteId: 'zzz', recentIds: ['zzz'] }));
    const st = new DailyWisdomStore({ storage: s });
    const q = st.resolveQuoteId('2026-12-24', pool);
    assert.ok(pool.some((p) => p.id === q));
    assert.deepEqual(st.getState().recentIds, [q]);
  });

  it('empty day key, empty / non-array / malformed pool return null without writing', () => {
    const s = memStorage();
    const st = new DailyWisdomStore({ storage: s });
    assert.equal(st.resolveQuoteId('', pool), null);
    assert.equal(st.resolveQuoteId(null, pool), null);
    assert.equal(st.resolveQuoteId('2026-12-22', null), null);
    assert.equal(st.resolveQuoteId('2026-12-22', []), null);
    assert.equal(st.resolveQuoteId('2026-12-22', [null, {}, { id: 3 }]), null);
    assert.equal(s.getItem(K), null);
  });

  it('odd date formats are treated as opaque stable keys', () => {
    const s = memStorage();
    const st = new DailyWisdomStore({ storage: s });
    const a = st.resolveQuoteId('not-a-date', pool);
    assert.equal(st.resolveQuoteId('not-a-date', pool), a);
    const b = st.resolveQuoteId('2028-02-29', pool);
    assert.equal(new DailyWisdomStore({ storage: s }).resolveQuoteId('2028-02-29', pool), b);
  });

  it('quota failure keeps same-day stability and advances across days in memory', () => {
    const s = memStorage({ quota: true });
    const st = new DailyWisdomStore({ storage: s });
    const a = st.resolveQuoteId('2026-12-22', pool);
    assert.equal(st.resolveQuoteId('2026-12-22', pool), a);
    const b = st.resolveQuoteId('2026-12-23', pool);
    assert.notEqual(b, a);
    assert.equal(st.resolveQuoteId('2026-12-23', pool), b);
  });

  it('null storage and throwing getItem stay in memory without throwing', () => {
    const st = new DailyWisdomStore({ storage: null });
    const a = st.resolveQuoteId('2026-12-22', pool);
    assert.equal(st.resolveQuoteId('2026-12-22', pool), a);
    const t = new DailyWisdomStore({ storage: memStorage({ getThrow: true }) });
    assert.doesNotThrow(() => t.resolveQuoteId('2026-12-22', pool));
  });

  it('getState returns a copy; mutating it does not affect the store', () => {
    const s = memStorage();
    const st = new DailyWisdomStore({ storage: s });
    st.resolveQuoteId('2026-12-22', pool);
    const snap = st.getState();
    snap.recentIds.push('evil');
    snap.dateKey = 'x';
    assert.equal(st.getState().recentIds.includes('evil'), false);
    assert.equal(st.getState().dateKey, '2026-12-22');
  });

  it('recent window bounds', () => {
    assert.equal(dailyWisdomRecentWindow(NaN), 0);
    assert.equal(dailyWisdomRecentWindow(Infinity), 0);
    assert.equal(dailyWisdomRecentWindow(1), 0);
    assert.equal(dailyWisdomRecentWindow(5, NaN), 4);
    assert.equal(dailyWisdomRecentWindow(-3), 0);
    assert.equal(dailyWisdomRecentWindow(100), 7);
    assert.equal(pickDailyWisdomId('2026-12-22', []), null);
    assert.equal(pickDailyWisdomId('2026-12-22', ['a', 'b'], ['a', 'b']), pickDailyWisdomId('2026-12-22', ['a', 'b'], ['a', 'b']));
  });

  it('rotation across many days never repeats within the window', () => {
    const s = memStorage();
    const st = new DailyWisdomStore({ storage: s });
    const seen = [];
    for (let d = 1; d <= 28; d++) {
      const key = '2026-02-' + String(d).padStart(2, '0');
      const q = st.resolveQuoteId(key, pool);
      assert.equal(seen.slice(-4).includes(q), false, key);
      seen.push(q);
    }
  });
});

describe('coPracticeGiftArtStore edge guard', () => {
  const K = CO_PRACTICE_GIFT_ART_STORAGE_KEY;

  it('corrupt / non-object data normalizes to empty', () => {
    assert.deepEqual(normalizeCoPracticeGiftArtState(null), { bDays: [], grants: [] });
    assert.deepEqual(normalizeCoPracticeGiftArtState('x'), { bDays: [], grants: [] });
    assert.deepEqual(normalizeCoPracticeGiftArtState({ bDays: 'x', grants: {} }), { bDays: [], grants: [] });
    withLocalStorage(memStorage(), () => {
      globalThis.localStorage.setItem(K, '{bad');
      assert.deepEqual(readCoPracticeGiftArtState(), { bDays: [], grants: [] });
    });
  });

  it('bDays validates format, dedupes and sorts; invalid record day rejected', () => {
    const n = normalizeCoPracticeGiftArtState({
      bDays: ['2026-01-08', '2026-1-1', '2026-01-01', '2026-01-01', 5, null, '__proto__']
    });
    assert.deepEqual(n.bDays, ['2026-01-01', '2026-01-08']);
    withLocalStorage(memStorage(), () => {
      for (const bad of ['2026-1-1', '', null, 20260101, '__proto__']) {
        assert.equal(recordCoPracticeGiftArtBDay(bad), false);
      }
      assert.equal(recordCoPracticeGiftArtBDay('2026-01-08'), true);
      assert.equal(recordCoPracticeGiftArtBDay('2026-01-01'), true);
      assert.equal(recordCoPracticeGiftArtBDay('2026-01-01'), false);
      assert.deepEqual(readCoPracticeGiftArtState().bDays, ['2026-01-01', '2026-01-08']);
    });
  });

  it('prototype-chain keys do not pollute Object.prototype', () => {
    const raw = JSON.parse(
      '{"__proto__":{"giftPolluted":1},"constructor":{"prototype":{"giftPolluted":1}},"bDays":[],"grants":[{"id":"__proto__","grantedDayKey":"2026-01-01","grantedAt":1}]}'
    );
    const n = normalizeCoPracticeGiftArtState(raw);
    assert.equal(n.grants.length, 1);
    assert.equal({}.giftPolluted, undefined);
  });

  it('grant persistence is idempotent per id', () => {
    withLocalStorage(memStorage(), () => {
      assert.equal(persistCoPracticeGiftArtGrant({ id: 'p1', grantedDayKey: '2026-01-01', grantedAt: 10 }), true);
      assert.equal(persistCoPracticeGiftArtGrant({ id: 'p1', grantedDayKey: '2026-01-02', grantedAt: 20 }), false);
      assert.deepEqual(readCoPracticeGiftArtState().grants, [
        { id: 'p1', grantedDayKey: '2026-01-01', grantedAt: 10 }
      ]);
      assert.equal(persistCoPracticeGiftArtGrant(null), false);
      assert.equal(persistCoPracticeGiftArtGrant({ id: 5, grantedDayKey: '2026-01-01' }), false);
    });
  });

  it('regression: non-finite grantedAt no longer drops the grant on reload', () => {
    withLocalStorage(memStorage(), () => {
      assert.equal(persistCoPracticeGiftArtGrant({ id: 'inf', grantedDayKey: '2026-01-01', grantedAt: Infinity }), true);
      const g = readCoPracticeGiftArtState().grants;
      assert.equal(g.length, 1);
      assert.ok(Number.isFinite(g[0].grantedAt) && g[0].grantedAt > 0);
      assert.equal(persistCoPracticeGiftArtGrant({ id: 'inf', grantedDayKey: '2026-01-01' }), false);
      // Already-corrupted stored rows (grantedAt serialized as null) are recovered.
      globalThis.localStorage.setItem(
        K,
        '{"bDays":[],"grants":[{"id":"old","grantedDayKey":"2026-01-01","grantedAt":null},{"id":"nan","grantedDayKey":"2026-01-01","grantedAt":"x"}]}'
      );
      assert.deepEqual(readCoPracticeGiftArtState().grants, [
        { id: 'old', grantedDayKey: '2026-01-01', grantedAt: 0 }
      ]);
    });
  });

  it('regression: grant without string grantedDayKey reports false instead of fake success', () => {
    withLocalStorage(memStorage(), () => {
      assert.equal(persistCoPracticeGiftArtGrant({ id: 'noday' }), false);
      assert.equal(persistCoPracticeGiftArtGrant({ id: 'noday2', grantedDayKey: 5 }), false);
      assert.deepEqual(readCoPracticeGiftArtState().grants, []);
    });
  });

  it('regression: quota failure and missing localStorage report false', () => {
    withLocalStorage(memStorage({ quota: true }), () => {
      assert.equal(writeCoPracticeGiftArtState({ bDays: ['2026-01-01'], grants: [] }), false);
      assert.equal(recordCoPracticeGiftArtBDay('2026-01-01'), false);
      assert.equal(persistCoPracticeGiftArtGrant({ id: 'q', grantedDayKey: '2026-01-01' }), false);
    });
    withLocalStorage(undefined, () => {
      assert.equal(writeCoPracticeGiftArtState({ bDays: [], grants: [] }), false);
      assert.deepEqual(readCoPracticeGiftArtState(), { bDays: [], grants: [] });
    });
  });

  it('successful writes still report true', () => {
    withLocalStorage(memStorage(), () => {
      assert.equal(writeCoPracticeGiftArtState({ bDays: ['2026-01-01'], grants: [] }), true);
      assert.deepEqual(readCoPracticeGiftArtState().bDays, ['2026-01-01']);
    });
  });
});

describe('homeLayoutV2Phase2Stores edge guard (in-memory registry)', () => {
  it('unregistered reads are null', () => {
    // Module state may already be set by earlier cases in this file; register null-ish explicitly below.
    registerHomeLayoutV2NarrowIdleShell(null);
    assert.equal(getHomeLayoutV2NarrowIdleShell(), null);
    registerHomeLayoutV2NarrowIdleShell(undefined);
    assert.equal(getHomeLayoutV2NarrowIdleShell(), null);
  });

  it('where controls / detail UI registration before stores is a no-op', () => {
    assert.doesNotThrow(() => registerHomeLayoutV2WhereControls(null));
  });

  it('registered deps resolve minutes; missing stores fall back to storage-backed defaults', () => {
    registerHomeLayoutV2Phase2IdleStores({});
    assert.equal(getHomeLayoutV2Phase2IdleStores() !== null, true);
    withLocalStorage(memStorage(), () => {
      assert.equal(resolveHomeLayoutV2Phase2EligibleMinutes(), 0);
    });
    const wc = { onHelpCenter() {} };
    registerHomeLayoutV2WhereControls(wc);
    assert.equal(getHomeLayoutV2Phase2IdleStores().whereControls, wc);
    registerHomeLayoutV2WhereControls(null);
    assert.equal(getHomeLayoutV2Phase2IdleStores().whereControls, wc);
    registerHomeLayoutV2GrowthJourneyDetailUI(undefined);
    assert.equal(getHomeLayoutV2Phase2IdleStores().growthJourneyDetailUI, null);
  });

  it('NaN / -Infinity / negative minutes from stores resolve to 0', () => {
    for (const v of [NaN, -Infinity, -5, 'abc', undefined]) {
      registerHomeLayoutV2Phase2IdleStores({
        lotusPondStore: { getLifetimeMinutes: () => v, getScoreEligibleLifetimeMinutes: () => v },
        practiceDaysStore: { getPracticedDateKeys: () => [] },
        dailyCompletionStore: { getTodayTotalMinutes: () => v, hasCompletedToday: () => false }
      });
      assert.equal(resolveHomeLayoutV2Phase2EligibleMinutes(), 0, String(v));
    }
    registerHomeLayoutV2Phase2IdleStores({
      lotusPondStore: { getLifetimeMinutes: () => 30, getScoreEligibleLifetimeMinutes: () => 25 },
      practiceDaysStore: { getPracticedDateKeys: () => ['2026-01-01'] },
      dailyCompletionStore: { getTodayTotalMinutes: () => 5, hasCompletedToday: () => true }
    });
    assert.equal(resolveHomeLayoutV2Phase2EligibleMinutes(), 25);
  });
});

describe('FocusSessionEndStore edge guard', () => {
  const K = FOCUS_SESSION_END_STORAGE_KEY;

  it('Infinity / NaN / negative / zero / non-numeric inputs are ignored', () => {
    const s = memStorage();
    const st = new FocusSessionEndStore({ storage: s });
    for (const v of [Infinity, -Infinity, NaN, -1, 0, 'abc', null, {}]) {
      st.recordSessionEnded(v);
    }
    assert.equal(st.getLastEndedAt(), null);
    assert.equal(st.hasAnyFocusRecordEver(), false);
    assert.equal(s.getItem(K), null);
    st.recordSessionEnded(1000);
    st.recordSessionEnded(Infinity);
    st.recordSessionEnded(-5);
    assert.equal(st.getLastEndedAt(), 1000);
  });

  it('numeric strings are coerced; huge finite values stay finite', () => {
    const st = new FocusSessionEndStore({ storage: memStorage() });
    st.recordSessionEnded('1500');
    assert.equal(st.getLastEndedAt(), 1500);
    st.recordSessionEnded(Number.MAX_VALUE);
    assert.equal(st.getLastEndedAt(), Number.MAX_VALUE);
    assert.equal(Number.isFinite(new FocusSessionEndStore({ storage: st.storage }).getLastEndedAt()), true);
  });

  it('corrupt or invalid stored data reads as null and never throws', () => {
    for (const raw of ['garbage', 'null', '[]', '{"lastEndedAt":"5"}', '{"lastEndedAt":1e999}', '{"lastEndedAt":-3}', '{"lastEndedAt":0}', '{}']) {
      const s = memStorage();
      s.setItem(K, raw);
      const st = new FocusSessionEndStore({ storage: s });
      assert.equal(st.getLastEndedAt(), null, raw);
    }
    const s = memStorage();
    s.setItem(K, '{"lastEndedAt":null}');
    assert.equal(new FocusSessionEndStore({ storage: s }).getLastEndedAt(), null);
  });

  it('corrupt stored data does not wipe a valid in-memory record', () => {
    const s = memStorage();
    const st = new FocusSessionEndStore({ storage: s });
    st.recordSessionEnded(4000);
    s.setItem(K, 'garbage');
    assert.equal(st.getLastEndedAt(), 4000);
  });

  it('quota failure keeps runtime state; later successful write persists it', () => {
    let fail = true;
    const m = new Map();
    const s = {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => {
        if (fail) throw new Error('QuotaExceededError');
        m.set(k, String(v));
      },
      removeItem: (k) => m.delete(k)
    };
    const st = new FocusSessionEndStore({ storage: s });
    st.recordSessionEnded(2000);
    assert.equal(st.getLastEndedAt(), 2000);
    s.setItem = (k, v) => m.set(k, String(v));
    fail = false;
    st.recordSessionEnded(3000);
    assert.equal(new FocusSessionEndStore({ storage: s }).getLastEndedAt(), 3000);
  });

  it('null storage and throwing getItem are safe', () => {
    const st = new FocusSessionEndStore({ storage: null });
    st.recordSessionEnded(3000);
    assert.equal(st.getLastEndedAt(), 3000);
    const t = new FocusSessionEndStore({ storage: memStorage({ getThrow: true }) });
    assert.equal(t.getLastEndedAt(), null);
  });

  it('clock going backwards records the given timestamp as-is; default uses now()', () => {
    const st = new FocusSessionEndStore({ storage: memStorage(), now: () => new Date(9000) });
    st.recordSessionEnded();
    assert.equal(st.getLastEndedAt(), 9000);
    st.recordSessionEnded(5000);
    assert.equal(st.getLastEndedAt(), 5000);
    const snap = st.getState();
    snap.lastEndedAt = 1;
    assert.equal(st.getLastEndedAt(), 5000);
  });
});
