/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge-guard tests for practice aggregate / badge award / config signature /
 * imprint / practice paper facts + check-in rhythm.
 * Storage keys come from exported constants only (no raw key literals).
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shiftLocalDateKey } from './PracticeDaysStore.js';
import {
  PRACTICE_BASELINE_SOURCE_IDS,
  practiceAggregateBadgeSummary,
  practiceAggregateMeetsScoreThreshold,
  resolvePracticeAggregate,
  resolvePracticeAggregateFromStorage
} from './practiceAggregate.js';
import {
  computePracticeBadgeTargetCount,
  computePracticeScore,
  mergeCatalogBadgeAwards
} from './practiceBadgeAward.js';
import {
  buildPracticeConfigSignature,
  practiceConfigSignatureBannedTimeWords
} from './practiceConfigSignature.js';
import {
  PRACTICE_IMPRINT_CATALOG_IDS,
  PRACTICE_IMPRINT_STORAGE_KEY,
  clearPracticeImprintState,
  formatPracticeImprintSeasonPhrase,
  markPracticeImprintRevealed,
  nextUnrevealedPracticeImprintId,
  practiceImprintBadgeSrc,
  practiceImprintMinutesThreshold,
  readPracticeImprintState,
  resolvePracticeImprint,
  shouldOfferPracticeImprintAfterCeremony,
  syncPracticeImprintAwards
} from './practiceImprint.js';
import {
  awakenCheckInLabelLocaleKey,
  getPracticePaperCheckInRhythm,
  rollingSevenDayKeysEndingToday
} from './practicePaperCheckInRhythm.js';
import {
  PRACTICE_PAPER_HIDDEN_KEY,
  PRACTICE_PAPER_RHYTHM_KEYS,
  getPracticePaperSentence,
  getSitBreathFacts,
  isPracticePaperHidden,
  localCalendarDayDiff,
  setPracticePaperHidden,
  sitBreathEmptyLocaleKey
} from './practicePaperFacts.js';

function memoryStorage(init = {}) {
  const map = new Map(Object.entries(init));
  return {
    map,
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    }
  };
}

function throwingStorage() {
  const boom = () => {
    throw new Error('SecurityError');
  };
  return { getItem: boom, setItem: boom, removeItem: boom };
}

function quotaStorage(init = {}) {
  const s = memoryStorage(init);
  s.setItem = () => {
    throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
  };
  return s;
}

function localIso(dateKey, hour = 12) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, hour, 0, 0).toISOString();
}

function fakeStores({ lifetime = 0, eligible = lifetime, days = [], today = 0, completed = false } = {}) {
  return {
    lotusPondStore: {
      getLifetimeMinutes: () => lifetime,
      getScoreEligibleLifetimeMinutes: () => eligible
    },
    practiceDaysStore: { getPracticedDateKeys: () => days },
    dailyCompletionStore: {
      getTodayTotalMinutes: () => today,
      hasCompletedToday: () => completed
    }
  };
}

describe('practiceAggregate edge guard', () => {
  it('baseline source ids are frozen and unique', () => {
    assert.ok(Object.isFrozen(PRACTICE_BASELINE_SOURCE_IDS));
    assert.equal(new Set(PRACTICE_BASELINE_SOURCE_IDS).size, PRACTICE_BASELINE_SOURCE_IDS.length);
  });

  it('null / throwing / corrupt storage resolve to zeros without throwing', () => {
    for (const storage of [null, undefined, throwingStorage(), memoryStorage({ x: '{bad' })]) {
      const agg = resolvePracticeAggregateFromStorage(storage);
      assert.equal(agg.lifetimeMinutes, 0);
      assert.equal(agg.practiceDayCount, 0);
      assert.equal(agg.score, 0);
      assert.equal(agg.todayMinutes, 0);
      assert.equal(agg.todayCompleted, false);
      assert.ok(Number.isFinite(agg.practiceDaysWindowMax));
    }
  });

  it('NaN / negative / string garbage store values clamp to zero', () => {
    const agg = resolvePracticeAggregate(
      fakeStores({ lifetime: NaN, eligible: -40, days: [], today: 'abc', completed: 'yes' })
    );
    assert.equal(agg.lifetimeMinutes, 0);
    assert.equal(agg.scoreEligibleLifetimeMinutes, 0);
    assert.equal(agg.todayMinutes, 0);
    assert.equal(agg.todayCompleted, false);
    const neg = resolvePracticeAggregate(fakeStores({ lifetime: -10, today: -3 }));
    assert.equal(neg.lifetimeMinutes, 0);
    assert.equal(neg.todayMinutes, 0);
  });

  it('numeric strings from stores are coerced; score uses eligible minutes', () => {
    const agg = resolvePracticeAggregate(
      fakeStores({ lifetime: '600', eligible: '120', days: ['a', 'b', 'c'], today: '25', completed: true })
    );
    assert.equal(agg.lifetimeMinutes, 600);
    assert.equal(agg.scoreEligibleLifetimeMinutes, 120);
    assert.equal(agg.practiceDayCount, 3);
    assert.equal(agg.score, 5);
    assert.equal(agg.todayMinutes, 25);
    assert.equal(agg.todayCompleted, true);
  });

  it('badge summary: missing/blank/non-finite eligible falls back to lifetime, legit 0 stays 0', () => {
    assert.deepEqual(practiceAggregateBadgeSummary(undefined), {
      practiceDayCount: 0,
      lifetimeMinutes: 0,
      scoreEligibleLifetimeMinutes: 0
    });
    assert.equal(practiceAggregateBadgeSummary({ lifetimeMinutes: 300 }).scoreEligibleLifetimeMinutes, 300);
    assert.equal(
      practiceAggregateBadgeSummary({ lifetimeMinutes: 300, scoreEligibleLifetimeMinutes: '' })
        .scoreEligibleLifetimeMinutes,
      300
    );
    assert.equal(
      practiceAggregateBadgeSummary({ lifetimeMinutes: 300, scoreEligibleLifetimeMinutes: 'nope' })
        .scoreEligibleLifetimeMinutes,
      300
    );
    assert.equal(
      practiceAggregateBadgeSummary({ lifetimeMinutes: 300, scoreEligibleLifetimeMinutes: 0 })
        .scoreEligibleLifetimeMinutes,
      0
    );
    assert.equal(
      practiceAggregateBadgeSummary({ lifetimeMinutes: -5, practiceDayCount: -2, scoreEligibleLifetimeMinutes: -1 })
        .lifetimeMinutes,
      0
    );
  });

  it('score threshold: non-positive / invalid thresholds always pass; numeric strings compare', () => {
    assert.equal(practiceAggregateMeetsScoreThreshold({ score: 0 }, 0), true);
    assert.equal(practiceAggregateMeetsScoreThreshold({ score: 0 }, -4), true);
    assert.equal(practiceAggregateMeetsScoreThreshold({ score: 0 }, NaN), true);
    assert.equal(practiceAggregateMeetsScoreThreshold({ score: 0 }, 'abc'), true);
    assert.equal(practiceAggregateMeetsScoreThreshold({ score: 2 }, 3), false);
    assert.equal(practiceAggregateMeetsScoreThreshold({ score: '3' }, '3'), true);
    assert.equal(practiceAggregateMeetsScoreThreshold({ score: 2.9 }, 2.5), true);
    assert.equal(practiceAggregateMeetsScoreThreshold(null, 1), false);
    assert.equal(practiceAggregateMeetsScoreThreshold({ score: 1e9 }, Infinity), false);
  });
});

describe('practiceBadgeAward edge guard', () => {
  it('score ignores negative / NaN / non-numeric inputs and floors fractional days', () => {
    assert.equal(computePracticeScore({ practiceDayCount: -3, lifetimeMinutes: -60 }), 0);
    assert.equal(computePracticeScore({ practiceDayCount: NaN, lifetimeMinutes: NaN }), 0);
    assert.equal(computePracticeScore({ practiceDayCount: '2.9', lifetimeMinutes: '119' }), 3);
    assert.equal(computePracticeScore({ practiceDayCount: 1, lifetimeMinutes: 600, scoreEligibleLifetimeMinutes: 0 }), 1);
    assert.equal(computePracticeScore(), 0);
  });

  it('target count: missing opts, negative opts, Infinity bounds stay finite-safe', () => {
    assert.equal(computePracticeBadgeTargetCount({ practiceDayCount: 1 }), 0);
    assert.equal(computePracticeBadgeTargetCount({}, { min: -3, max: -1 }), 0);
    assert.equal(computePracticeBadgeTargetCount({ practiceDayCount: -1, lifetimeMinutes: -5 }, { min: 2, max: 5, requirePractice: true }), 0);
    assert.equal(computePracticeBadgeTargetCount({ lifetimeMinutes: 1 }, { min: 2, max: 1 }), 2);
    const paid = computePracticeBadgeTargetCount({}, { min: 3, max: 9 });
    assert.equal(paid, 3);
  });

  it('target count thresholds: each 3 score points adds one, clamped to max', () => {
    const opts = { min: 1, max: 4, requirePractice: true };
    assert.equal(computePracticeBadgeTargetCount({ practiceDayCount: 1 }, opts), 1);
    assert.equal(computePracticeBadgeTargetCount({ practiceDayCount: 2 }, opts), 1);
    assert.equal(computePracticeBadgeTargetCount({ practiceDayCount: 3 }, opts), 2);
    assert.equal(computePracticeBadgeTargetCount({ practiceDayCount: 6 }, opts), 3);
    assert.equal(computePracticeBadgeTargetCount({ practiceDayCount: 100 }, opts), 4);
    assert.equal(computePracticeBadgeTargetCount({ lifetimeMinutes: 59 }, opts), 1);
  });

  it('merge: clamps target to catalog, never shrinks, dedups newly added', () => {
    const cat = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const norm = (raw) => (Array.isArray(raw) ? cat.map((c) => c.id).filter((id) => raw.includes(id)) : []);
    assert.deepEqual(mergeCatalogBadgeAwards(cat, [], 99, norm), { badgeIds: ['a', 'b', 'c'], newlyAddedIds: ['a', 'b', 'c'] });
    assert.deepEqual(mergeCatalogBadgeAwards(cat, [], Infinity, norm).badgeIds, ['a', 'b', 'c']);
    assert.deepEqual(mergeCatalogBadgeAwards(cat, [], NaN, norm), { badgeIds: [], newlyAddedIds: [] });
    assert.deepEqual(mergeCatalogBadgeAwards(cat, [], -2, norm), { badgeIds: [], newlyAddedIds: [] });
    assert.deepEqual(mergeCatalogBadgeAwards(cat, 'garbage', 1, norm), { badgeIds: ['a'], newlyAddedIds: ['a'] });
    assert.deepEqual(mergeCatalogBadgeAwards(cat, ['a', 'b', 'c'], 0, norm), { badgeIds: ['a', 'b', 'c'], newlyAddedIds: [] });
    assert.deepEqual(mergeCatalogBadgeAwards([], [], 3, norm), { badgeIds: [], newlyAddedIds: [] });
  });
});

describe('practiceConfigSignature edge guard', () => {
  it('null / undefined recipe resolves to the official default template', () => {
    for (const recipe of [null, undefined]) {
      const built = buildPracticeConfigSignature(recipe);
      assert.match(built.signature, /^tmpl:/);
      assert.equal(built.recipeSnapshot, null);
      assert.equal(typeof built.templateId, 'string');
    }
  });

  it('custom signature is independent of key order and stable across calls', () => {
    const a = { soundId: 'custom-sound-x', roomId: 'room.z', moments: { focus: { mode: 'fixed', durationSec: 900 } } };
    const b = { moments: { focus: { durationSec: 900, mode: 'fixed' } }, roomId: 'room.z', soundId: 'custom-sound-x' };
    const sa = buildPracticeConfigSignature(a);
    const sb = buildPracticeConfigSignature(b);
    assert.match(sa.signature, /^custom:/);
    assert.equal(sa.signature, sb.signature);
    assert.equal(buildPracticeConfigSignature(a).signature, sa.signature);
    assert.equal(sa.recipeSnapshot, a);
  });

  it('custom signature changes when a fingerprinted field changes; missing fields become empty slots', () => {
    const base = buildPracticeConfigSignature({ soundId: 's1' }).signature;
    assert.notEqual(base, buildPracticeConfigSignature({ soundId: 's2' }).signature);
    assert.equal(buildPracticeConfigSignature({}).signature, 'custom:|||||||');
    assert.equal(buildPracticeConfigSignature({ soundId: 's', moments: { focus: { durationSec: NaN } } }).signature, 'custom:s|||NaN||||');
  });

  it('prototype-key strings are treated as plain data, not inherited lookups', () => {
    const built = buildPracticeConfigSignature({ soundId: 'constructor', moments: { focus: { mode: '__proto__', promptId: 'toString' } } });
    assert.equal(built.signature, 'custom:constructor||__proto__||toString|||');
    assert.equal(Object.prototype.hasOwnProperty.call({}, 'polluted'), false);
  });

  it('banned time words: ASCII words matched case-insensitively on word boundaries; non-strings safe', () => {
    assert.equal(practiceConfigSignatureBannedTimeWords('tmpl:morning'), true);
    assert.equal(practiceConfigSignatureBannedTimeWords('NIGHT'), true);
    assert.equal(practiceConfigSignatureBannedTimeWords('nightly'), false);
    assert.equal(practiceConfigSignatureBannedTimeWords(''), false);
    assert.equal(practiceConfigSignatureBannedTimeWords(undefined), false);
    assert.equal(practiceConfigSignatureBannedTimeWords(null), false);
  });
});

describe('practiceImprint edge guard', () => {
  const [ID0, ID1, ID2] = PRACTICE_IMPRINT_CATALOG_IDS;

  it('catalog has three ordered tiers with increasing thresholds', () => {
    assert.equal(PRACTICE_IMPRINT_CATALOG_IDS.length, 3);
    const t = PRACTICE_IMPRINT_CATALOG_IDS.map(practiceImprintMinutesThreshold);
    assert.ok(t[0] < t[1] && t[1] < t[2]);
    for (const bad of ['constructor', '__proto__', 'toString', '', undefined]) {
      assert.equal(practiceImprintMinutesThreshold(bad), 0);
    }
  });

  it('corrupt persisted payloads read as empty state', () => {
    for (const raw of ['{bad', 'null', '[]', '"str"', '42', '{"awardedIds":"x"}']) {
      assert.deepEqual(readPracticeImprintState(memoryStorage({ [PRACTICE_IMPRINT_STORAGE_KEY]: raw })), {
        awardedIds: [],
        revealedIds: [],
        awardedAt: {}
      });
    }
    assert.deepEqual(readPracticeImprintState(null).awardedIds, []);
    assert.deepEqual(readPracticeImprintState(throwingStorage()).awardedIds, []);
  });

  it('prototype keys and revealed-but-not-awarded ids are dropped', () => {
    const raw = JSON.stringify({
      awardedIds: ['constructor', '__proto__', ID1, 'toString'],
      revealedIds: [ID0, ID1, '__proto__'],
      awardedAt: JSON.parse('{"__proto__":"2026-01-01T00:00:00.000Z","constructor":"2026-01-01T00:00:00.000Z"}')
    });
    const state = readPracticeImprintState(memoryStorage({ [PRACTICE_IMPRINT_STORAGE_KEY]: raw }));
    assert.deepEqual(state.awardedIds, [ID1]);
    assert.deepEqual(state.revealedIds, [ID1]);
    assert.deepEqual(state.awardedAt, {});
    assert.equal({}.polluted, undefined);
  });

  it('corrupt awardedAt timestamps are dropped so the card never shows "NaN" (P2)', () => {
    const raw = JSON.stringify({
      awardedIds: [ID0, ID1],
      revealedIds: [],
      awardedAt: { [ID0]: 'not-a-date', [ID1]: '2026-03-04T05:06:07.000Z', [ID2]: 12345 }
    });
    const storage = memoryStorage({ [PRACTICE_IMPRINT_STORAGE_KEY]: raw });
    const state = readPracticeImprintState(storage);
    assert.equal(Object.hasOwn(state.awardedAt, ID0), false);
    assert.equal(state.awardedAt[ID1], '2026-03-04T05:06:07.000Z');
    const resolved = resolvePracticeImprint(storage, {
      lotusPondStore: fakeStores().lotusPondStore,
      practiceDaysStore: fakeStores().practiceDaysStore,
      dailyCompletionStore: fakeStores().dailyCompletionStore
    });
    const entry = resolved.menuEntries.find((e) => e.catalogId === ID0);
    assert.equal(entry.awardedAt, null);
  });

  it('season phrase falls back to today for invalid / missing dates (P2)', () => {
    const now = new Date();
    for (const bad of [new Date('bad'), undefined, null, 'yesterday', 42]) {
      for (const locale of ['en', 'zh', 'ja']) {
        const phrase = formatPracticeImprintSeasonPhrase(bad, locale);
        assert.equal(/NaN/.test(phrase), false, String(phrase));
        assert.equal(phrase, formatPracticeImprintSeasonPhrase(now, locale));
      }
    }
    assert.equal(formatPracticeImprintSeasonPhrase(new Date(2026, 0, 15), 'en'), 'Since winter 2026');
    assert.equal(formatPracticeImprintSeasonPhrase(new Date(2026, 11, 15), 'zh'), '始于 2026 年秋');
  });

  it('quota failure keeps awards readable in-session and does not re-award', () => {
    const storage = quotaStorage();
    const first = syncPracticeImprintAwards(storage, { lifetimeMinutes: 20000 });
    assert.equal(first.newlyAwardedIds.length, 3);
    assert.deepEqual(readPracticeImprintState(storage).awardedIds, [ID0, ID1, ID2]);
    const second = syncPracticeImprintAwards(storage, { lifetimeMinutes: 20000 });
    assert.deepEqual(second.newlyAwardedIds, []);
    const revealed = markPracticeImprintRevealed(storage, ID0);
    assert.deepEqual(revealed.revealedIds, [ID0]);
    assert.deepEqual(readPracticeImprintState(storage).revealedIds, [ID0]);
  });

  it('silent no-op writes are detected and awards survive reads', () => {
    const storage = memoryStorage();
    storage.setItem = () => {};
    syncPracticeImprintAwards(storage, { lifetimeMinutes: 20000 });
    assert.deepEqual(readPracticeImprintState(storage).awardedIds, [ID0, ID1, ID2]);
  });

  it('threshold boundaries: just below first tier awards nothing, exact threshold awards', () => {
    const t0 = practiceImprintMinutesThreshold(ID0);
    const below = syncPracticeImprintAwards(memoryStorage(), { lifetimeMinutes: t0 - 1 });
    assert.deepEqual(below.newlyAwardedIds, []);
    const exact = syncPracticeImprintAwards(memoryStorage(), { lifetimeMinutes: t0 });
    assert.deepEqual(exact.newlyAwardedIds, [ID0]);
  });

  it('awards never revoke when context drops; null storage still returns computed state', () => {
    const storage = memoryStorage();
    syncPracticeImprintAwards(storage, { lifetimeMinutes: 20000 });
    const after = syncPracticeImprintAwards(storage, { lifetimeMinutes: 0 });
    assert.deepEqual(after.state.awardedIds, [ID0, ID1, ID2]);
    assert.deepEqual(after.newlyAwardedIds, []);
    assert.equal(syncPracticeImprintAwards(null, undefined).newlyAwardedIds.length, 0);
    assert.equal(syncPracticeImprintAwards(null, { lifetimeMinutes: 20000 }).newlyAwardedIds.length, 3);
  });

  it('reveal ignores unknown / prototype / unawarded ids', () => {
    const storage = memoryStorage();
    for (const bad of ['constructor', '__proto__', 'nope', undefined]) {
      assert.deepEqual(markPracticeImprintRevealed(storage, bad).revealedIds, []);
    }
    assert.deepEqual(markPracticeImprintRevealed(storage, ID0).revealedIds, []);
    assert.equal(storage.map.has(PRACTICE_IMPRINT_STORAGE_KEY), false);
  });

  it('next unrevealed follows catalog order regardless of stored order', () => {
    assert.equal(nextUnrevealedPracticeImprintId({ awardedIds: [ID2, ID0, ID1], revealedIds: [] }), ID0);
    assert.equal(nextUnrevealedPracticeImprintId({ awardedIds: [ID2, ID0], revealedIds: [ID0] }), ID2);
    assert.equal(nextUnrevealedPracticeImprintId({ awardedIds: [], revealedIds: [] }), null);
  });

  it('clear resets state, including throwing storage without crashing', () => {
    const storage = memoryStorage();
    syncPracticeImprintAwards(storage, { lifetimeMinutes: 20000 });
    clearPracticeImprintState(storage);
    assert.deepEqual(readPracticeImprintState(storage).awardedIds, []);
    assert.doesNotThrow(() => clearPracticeImprintState(throwingStorage()));
    assert.doesNotThrow(() => clearPracticeImprintState(null));
  });

  it('resolve with null storage yields unawarded menu; ceremony gate needs strict booleans', () => {
    const r = resolvePracticeImprint(null);
    assert.equal(r.menuEntries.length, 3);
    assert.ok(r.menuEntries.every((e) => e.awarded === false));
    assert.equal(shouldOfferPracticeImprintAfterCeremony(), false);
    assert.equal(shouldOfferPracticeImprintAfterCeremony({ completed: 1, shouldAutoReveal: true }), false);
    assert.equal(shouldOfferPracticeImprintAfterCeremony({ completed: true, shouldAutoReveal: true }), true);
    assert.match(practiceImprintBadgeSrc(), /ui\//);
  });
});

describe('practicePaperCheckInRhythm edge guard', () => {
  const row = (dateKey, label, phase = 'end', hour = 12, sessionId = 's') => ({
    sessionId,
    ts: new Date(localIso(dateKey, hour)).getTime(),
    label,
    phase
  });

  it('invalid today keys return [] / null', () => {
    for (const bad of ['', 'nope', '2026-1-2', null, undefined, 20261222]) {
      assert.deepEqual(rollingSevenDayKeysEndingToday(bad), []);
      assert.equal(getPracticePaperCheckInRhythm([], bad), null);
    }
  });

  it('rolling window crosses year boundary and leap day', () => {
    assert.deepEqual(rollingSevenDayKeysEndingToday('2027-01-02'), [
      '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'
    ]);
    assert.deepEqual(rollingSevenDayKeysEndingToday('2028-03-02'), [
      '2028-02-25', '2028-02-26', '2028-02-27', '2028-02-28', '2028-02-29', '2028-03-01', '2028-03-02'
    ]);
  });

  it('non-array rows, start/mid phases and unlabeled rows yield null', () => {
    for (const rows of [null, undefined, {}, 'x', 5]) {
      assert.equal(getPracticePaperCheckInRhythm(rows, '2026-12-22'), null);
    }
    assert.equal(
      getPracticePaperCheckInRhythm([row('2026-12-22', 'ease', 'start'), row('2026-12-21', null)], '2026-12-22'),
      null
    );
  });

  it('same-timestamp duplicates: later row wins; out-of-window rows ignored', () => {
    const r = getPracticePaperCheckInRhythm(
      [
        row('2026-12-22', 'ease', 'end', 10, 'a'),
        row('2026-12-22', 'tired', 'end', 10, 'b'),
        row('2026-12-10', 'restless', 'end', 10, 'c'),
        row('2026-12-23', 'restless', 'end', 10, 'd')
      ],
      '2026-12-22'
    );
    assert.equal(r.slots.length, 7);
    assert.equal(r.slots[6].label, 'tired');
    assert.ok(r.slots.slice(0, 6).every((s) => s.label === null));
  });

  it('latest end check-in of the day wins regardless of array order', () => {
    const r = getPracticePaperCheckInRhythm(
      [row('2026-12-20', 'restless', 'end', 20, 'late'), row('2026-12-20', 'ease', 'end', 8, 'early')],
      '2026-12-22'
    );
    assert.equal(r.slots.find((s) => s.dateKey === '2026-12-20').label, 'restless');
  });

  it('label locale keys fall back to tired for unknown / prototype labels', () => {
    assert.equal(awakenCheckInLabelLocaleKey('ease'), 'AWAKEN_CHECKIN_LABEL_EASE');
    assert.equal(awakenCheckInLabelLocaleKey('restless'), 'AWAKEN_CHECKIN_LABEL_RESTLESS');
    for (const bad of ['constructor', '__proto__', 'toString', undefined, null]) {
      assert.equal(awakenCheckInLabelLocaleKey(bad), 'AWAKEN_CHECKIN_LABEL_TIRED');
    }
  });
});

describe('practicePaperFacts edge guard', () => {
  const TODAY = '2026-12-22';
  const ago = (n, today = TODAY) => shiftLocalDateKey(today, -n);

  it('calendar day diff handles year rollover, leap day, reverse and invalid keys', () => {
    assert.equal(localCalendarDayDiff('2026-12-31', '2027-01-01'), 1);
    assert.equal(localCalendarDayDiff('2028-02-28', '2028-03-01'), 2);
    assert.equal(localCalendarDayDiff('2027-01-01', '2026-12-31'), -1);
    assert.equal(localCalendarDayDiff('2026-05-05', '2026-05-05'), 0);
    assert.equal(localCalendarDayDiff('bad', '2026-05-05'), 0);
    assert.equal(localCalendarDayDiff(null, undefined), 0);
  });

  it('sentence: null/undefined/empty/invalid entries and invalid today fall back to line 1', () => {
    for (const days of [null, undefined, [], [null, 3, {}, { date: 5 }, 'bad']]) {
      assert.deepEqual(getPracticePaperSentence(days, TODAY), { line: 1, key: PRACTICE_PAPER_RHYTHM_KEYS[0] });
    }
    assert.equal(getPracticePaperSentence([TODAY], 'nope').line, 1);
    assert.equal(getPracticePaperSentence([TODAY], null).line, 1);
  });

  it('sentence dedups duplicate string / object day keys', () => {
    const dup = getPracticePaperSentence([TODAY, TODAY, { date: TODAY }], TODAY);
    const single = getPracticePaperSentence([TODAY], TODAY);
    assert.deepEqual(dup, single);
    assert.equal(dup.line, 2);
  });

  it('sentence accepts a Set of day keys and future-dated keys do not crash', () => {
    assert.equal(getPracticePaperSentence(new Set([ago(20), ago(1)]), TODAY).line >= 1, true);
    const fut = getPracticePaperSentence(['2027-05-01'], TODAY);
    assert.ok(PRACTICE_PAPER_RHYTHM_KEYS.includes(fut.key));
  });

  it('sentence line boundaries across month/year rollover', () => {
    const today = '2027-01-03';
    const keys = [shiftLocalDateKey(today, -30), shiftLocalDateKey(today, -1)];
    const res = getPracticePaperSentence(keys, today);
    assert.ok(res.line >= 2 && res.line <= 8);
    assert.equal(getPracticePaperSentence([shiftLocalDateKey(today, -6)], today).line, 2);
    assert.notEqual(getPracticePaperSentence([shiftLocalDateKey(today, -7)], today).line, 2);
  });

  it('sit & breath facts: empty / malformed logs are zero', () => {
    const zero = { uniqueDays: 0, lastMinutes: null, incomplete: false, olderDays: 0 };
    for (const log of [null, undefined, [], {}, { entries: 'x' }, [null, 1, 'x', { at: 5, minutes: 3 }]]) {
      assert.deepEqual(getSitBreathFacts(log, TODAY), zero);
    }
    assert.deepEqual(getSitBreathFacts([{ at: localIso(TODAY), minutes: 5 }], 'bad'), zero);
  });

  it('sit & breath facts: huge minutes clamp to 90, negative clamp to 1, non-finite dropped', () => {
    assert.equal(getSitBreathFacts([{ at: localIso(TODAY), minutes: 1e308 }], TODAY).lastMinutes, 90);
    assert.equal(getSitBreathFacts([{ at: localIso(TODAY), minutes: -5 }], TODAY).lastMinutes, 1);
    assert.equal(getSitBreathFacts([{ at: localIso(TODAY), minutes: 12.9 }], TODAY).lastMinutes, 12);
    assert.equal(getSitBreathFacts([{ at: localIso(TODAY), minutes: 'Infinity' }], TODAY).uniqueDays, 0);
    assert.equal(getSitBreathFacts([{ at: localIso(TODAY), minutes: NaN }], TODAY).uniqueDays, 0);
  });

  it('sit & breath facts: invalid / future timestamps count as older, not window days', () => {
    const bad = getSitBreathFacts([{ at: 'garbage', minutes: 5 }], TODAY);
    assert.equal(bad.uniqueDays, 0);
    const fut = getSitBreathFacts([{ at: localIso('2027-01-05'), minutes: 5 }], TODAY);
    assert.equal(fut.uniqueDays, 0);
    assert.equal(fut.olderDays, 1);
    const wrapped = getSitBreathFacts({ entries: [{ at: localIso(ago(6)), minutes: 5 }, { at: localIso(ago(6), 18), minutes: 7 }] }, TODAY);
    assert.equal(wrapped.uniqueDays, 1);
    assert.equal(wrapped.lastMinutes, 7);
  });

  it('empty locale key switches to older copy only when olderDays > 0', () => {
    assert.equal(sitBreathEmptyLocaleKey(null), 'PRACTICE_PAPER_CARD_EMPTY');
    assert.equal(sitBreathEmptyLocaleKey({ olderDays: 0 }), 'PRACTICE_PAPER_CARD_EMPTY');
    assert.equal(sitBreathEmptyLocaleKey({ olderDays: 'x' }), 'PRACTICE_PAPER_CARD_EMPTY');
    assert.equal(sitBreathEmptyLocaleKey({ olderDays: 2 }), 'PRACTICE_PAPER_CARD_EMPTY_OLDER');
  });

  it('hidden flag: round trip, missing / throwing / silent storage', () => {
    const s = memoryStorage();
    assert.equal(isPracticePaperHidden(s), false);
    assert.equal(setPracticePaperHidden(s, true), true);
    assert.equal(isPracticePaperHidden(s), true);
    assert.equal(s.getItem(PRACTICE_PAPER_HIDDEN_KEY), '1');
    assert.equal(setPracticePaperHidden(s, false), true);
    assert.equal(isPracticePaperHidden(s), false);
    assert.equal(isPracticePaperHidden(null), false);
    assert.equal(setPracticePaperHidden(null, true), false);
    assert.equal(isPracticePaperHidden(throwingStorage()), false);
    assert.equal(setPracticePaperHidden(throwingStorage(), true), false);
    assert.equal(setPracticePaperHidden(quotaStorage(), true), false);
    const silent = memoryStorage();
    silent.setItem = () => {};
    assert.equal(setPracticePaperHidden(silent, true), false);
  });
});
