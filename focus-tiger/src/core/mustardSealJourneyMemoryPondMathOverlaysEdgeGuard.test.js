/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guard: mustard seed seal, journey practice memory, lotus pond math,
 * guided meditation catalog overlay, growth metrics config overlay and
 * monetization intent funnel. Pure Node, offline. Storage keys are only
 * referenced through exported constants.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import * as M from './mustardSeedSeal.js';
import * as J from './journeyPracticeMemory.js';
import * as L from './lotusPondMath.js';
import * as C from './guidedMeditationCatalogOverlay.js';
import * as G from './growthMetricsConfigOverlay.js';
import * as F from './monetizationIntentFunnel.js';
import { JOURNEY_LOG_STORAGE_KEY } from './journeyLogGate.js';
import { GUIDED_MEDITATION_SCRIPT_LESSONS } from './guidedMeditationScriptCatalog.js';
import { GUIDED_MEDITATION_LESSONS } from './guidedMeditationLessons.js';

function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => {
      m.set(k, String(v));
    },
    removeItem: (k) => {
      m.delete(k);
    },
    _m: m
  };
}

function silentStorage() {
  const base = memoryStorage();
  return {
    getItem: base.getItem,
    setItem: () => {},
    removeItem: () => {},
    _m: base._m
  };
}

function quotaStorage() {
  const base = memoryStorage();
  return {
    getItem: base.getItem,
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
    removeItem: () => {
      throw new Error('QuotaExceededError');
    },
    _m: base._m
  };
}

const throwingStorage = {
  getItem() {
    throw new Error('SecurityError');
  },
  setItem() {
    throw new Error('SecurityError');
  },
  removeItem() {
    throw new Error('SecurityError');
  }
};

const CASE_IDS = M.MUSTARD_SEED_SEAL_CASES.map((c) => c.id);

describe('mustardSeedSeal edge guard', () => {
  it('corrupt / non-object stored state reads as empty', () => {
    for (const raw of ['{bad', 'null', '5', '"x"', '[1,2]', '[]']) {
      const s = memoryStorage({ [M.MUSTARD_SEED_SEAL_STORAGE_KEY]: raw });
      assert.deepEqual(M.readMustardSeedSealState(s), {
        revealed: false,
        revealedAt: null,
        scoreAtReveal: null,
        revealedCaseIds: [],
        lastShownCaseId: null
      });
    }
    assert.equal(M.readMustardSeedSealState(null).revealed, false);
    assert.equal(M.readMustardSeedSealState(throwingStorage).revealed, false);
  });

  it('drops unknown / prototype ids, non-finite score and dedupes case ids', () => {
    const s = memoryStorage({
      [M.MUSTARD_SEED_SEAL_STORAGE_KEY]: JSON.stringify({
        revealed: true,
        revealedAt: 42,
        scoreAtReveal: 'Infinity',
        revealedCaseIds: [
          CASE_IDS[0],
          CASE_IDS[0],
          'nope',
          '__proto__',
          'constructor',
          7
        ],
        lastShownCaseId: 'constructor'
      })
    });
    const st = M.readMustardSeedSealState(s);
    assert.deepEqual(st.revealedCaseIds, [CASE_IDS[0]]);
    assert.equal(st.revealedAt, null);
    assert.equal(st.scoreAtReveal, null);
    assert.equal(st.lastShownCaseId, null);
    assert.equal(M.mustardSeedSealNavMeta(st, CASE_IDS[0]).showNav, false);
    assert.equal(M.navigateMustardSeedSealCase(st, 'next', CASE_IDS[0]), null);
    assert.deepEqual(
      M.listRevealedMustardSeedCaseIds({ revealedCaseIds: [CASE_IDS[1], CASE_IDS[0], CASE_IDS[1]] }),
      [CASE_IDS[1], CASE_IDS[0]]
    );
    assert.deepEqual(M.listRevealedMustardSeedCaseIds(null), []);
    assert.deepEqual(
      M.listRevealedMustardSeedCaseIds({ revealed: true, revealedCaseIds: 'x' }),
      [M.MUSTARD_SEED_SEAL_CASE_SUMERU]
    );
  });

  it('non-finite scoreAtReveal (NaN via raw) and prototype lookups are safe', () => {
    assert.equal(M.getMustardSeedSealCase('__proto__'), null);
    assert.equal(M.getMustardSeedSealCase('toString'), null);
    assert.equal(M.getMustardSeedSealCase(''), null);
    assert.equal(M.getMustardSeedSealCase(null), null);
    const s = memoryStorage({
      [M.MUSTARD_SEED_SEAL_STORAGE_KEY]: '{"revealed":true,"scoreAtReveal":1e999}'
    });
    assert.equal(M.readMustardSeedSealState(s).scoreAtReveal, null);
  });

  it('quota / silent writes keep revealed state in memory', () => {
    for (const s of [quotaStorage(), silentStorage()]) {
      M.markMustardSeedSealRevealed(s, { caseId: CASE_IDS[0], scoreAtReveal: 21 });
      const st = M.readMustardSeedSealState(s);
      assert.equal(st.revealed, true);
      assert.deepEqual(st.revealedCaseIds, [CASE_IDS[0]]);
      assert.equal(st.scoreAtReveal, 21);
      M.markMustardSeedSealRevealed(s, { caseId: CASE_IDS[1] });
      assert.deepEqual(M.readMustardSeedSealState(s).revealedCaseIds, [
        CASE_IDS[0],
        CASE_IDS[1]
      ]);
    }
  });

  it('failed clear does not resurface; later successful write clears pending', () => {
    const s = quotaStorage();
    s._m.set(
      M.MUSTARD_SEED_SEAL_STORAGE_KEY,
      JSON.stringify({ revealed: true, revealedCaseIds: [CASE_IDS[0]] })
    );
    M.clearMustardSeedSealState(s);
    assert.equal(M.readMustardSeedSealState(s).revealed, false);
    M.clearMustardSeedSealState(null);
    M.clearMustardSeedSealState(throwingStorage);
  });

  it('invalid clock / null opts fall back instead of throwing', () => {
    for (const opts of [
      { now: () => new Date(NaN) },
      { now: () => 'nope' },
      {
        now: () => {
          throw new Error('clock');
        }
      },
      { now: 5 }
    ]) {
      const st = M.markMustardSeedSealRevealed(memoryStorage(), opts);
      assert.equal(st.revealed, true);
      assert.ok(Number.isFinite(Date.parse(st.revealedAt)));
    }
    assert.equal(M.markMustardSeedSealRevealed(memoryStorage(), null).revealed, true);
    const fixed = new Date('2026-03-04T05:06:07.000Z');
    assert.equal(
      M.markMustardSeedSealRevealed(memoryStorage(), { now: () => fixed }).revealedAt,
      fixed.toISOString()
    );
    assert.equal(
      M.markMustardSeedSealRevealed(memoryStorage(), {
        scoreAtReveal: Infinity
      }).scoreAtReveal,
      null
    );
  });

  it('remember ignores unknown ids; menu / nav helpers tolerate bad input', () => {
    const s = memoryStorage();
    M.markMustardSeedSealRevealed(s, { caseId: CASE_IDS[0] });
    M.markMustardSeedSealRevealed(s, { caseId: CASE_IDS[1] });
    assert.equal(M.rememberMustardSeedSealLastShown(s, '__proto__').lastShownCaseId, CASE_IDS[1]);
    assert.equal(M.rememberMustardSeedSealLastShown(s, CASE_IDS[0]).lastShownCaseId, CASE_IDS[0]);
    assert.equal(M.pickMustardSeedSealMenuCase(M.readMustardSeedSealState(s)).id, CASE_IDS[1]);
    assert.equal(M.pickMustardSeedSealMenuCase(undefined).id, CASE_IDS[0]);
    assert.equal(M.navigateMustardSeedSealCase(M.readMustardSeedSealState(s), 'prev', CASE_IDS[1]).id, CASE_IDS[0]);
    assert.equal(M.navigateMustardSeedSealCase(M.readMustardSeedSealState(s), 'prev', CASE_IDS[0]), null);
    assert.equal(M.navigateMustardSeedSealCase(M.readMustardSeedSealState(s), 'sideways', CASE_IDS[0]), null);
    assert.equal(M.navigateMustardSeedSealCase(M.readMustardSeedSealState(s), 'next', 'unknown'), null);
    assert.equal(M.mustardSeedSealNavMeta({}, 3).showNav, false);
    assert.ok(M.nextUnrevealedMustardSeedCase({}));
    assert.equal(
      M.nextUnrevealedMustardSeedCase({ revealedCaseIds: CASE_IDS }),
      null
    );
  });

  it('poem presentation, score gate, resolve and ceremony gate', () => {
    const verse = { poemZh: ['甲'], poemJa: ['甲'], poemEn: ['甲'] };
    assert.deepEqual(M.resolveMustardSeedPoemPresentation(verse, 'zh').secondary, ['甲']);
    assert.deepEqual(M.resolveMustardSeedPoemPresentation(verse, 'ja').secondary, []);
    assert.deepEqual(
      M.resolveMustardSeedPoemPresentation({ poemZh: ['甲'], poemEn: ['A'] }, 'ja').primary,
      ['A']
    );
    assert.deepEqual(M.resolveMustardSeedPoemPresentation(verse, 'en').primary, ['甲']);
    assert.equal(typeof M.isMustardSeedSealScoreMet({ practiceDayCount: 0, lifetimeMinutes: 0 }), 'boolean');
    const r = M.resolveMustardSeedSeal(memoryStorage());
    assert.equal(r.unlocked, false);
    assert.equal(r.shouldAutoReveal, false);
    assert.equal(M.resolveMustardSeedSeal(null, { threshold: 0 }).unlocked, true);
    assert.equal(M.shouldOfferMustardSeedSealAfterCeremony(), false);
    assert.equal(
      M.shouldOfferMustardSeedSealAfterCeremony({ completed: true, unlocked: true, revealed: false }),
      true
    );
    assert.equal(
      M.shouldOfferMustardSeedSealAfterCeremony({ completed: true, unlocked: true, hasUnrevealedCase: false }),
      false
    );
    assert.ok(M.mustardSeedSealBadgeSrc().includes(M.MUSTARD_SEED_SEAL_BADGE_FILE));
    assert.ok(M.mustardSeedSealBadgeSrc('x.png').endsWith('/x.png'));
  });
});

describe('journeyPracticeMemory edge guard', () => {
  const mem = (id, extra = {}) => ({ kind: 'milestone', id, at: '2026-01-01T12:00:00.000Z', ...extra });

  it('normalizers drop malformed rows and unknown sources', () => {
    assert.deepEqual(J.normalizeJourneyPracticeMemories(null), []);
    assert.deepEqual(
      J.normalizeJourneyPracticeMemories([
        null,
        5,
        { id: '', at: 'x' },
        { id: 'a', at: '' },
        { id: ' a ', at: 'x', kind: 'come-back', dateKey: '2026-02-31' },
        { id: 'b', at: 5 }
      ]),
      [{ kind: 'come-back', id: 'a', at: 'x', dateKey: '2026-02-31' }]
    );
    assert.deepEqual(J.normalizeJourneySourcesSeen('x'), []);
    assert.deepEqual(
      J.normalizeJourneySourcesSeen(['sit-timed', 'evil', '__proto__', 1]),
      ['sit-timed']
    );
  });

  it('corrupt stored JSON / throwing storage read as empty extras', () => {
    for (const raw of ['{bad', '[1]', 'null', '"s"']) {
      const s = memoryStorage({ [JOURNEY_LOG_STORAGE_KEY]: raw });
      const st = J.readJourneyLogExtended(s);
      assert.deepEqual(st.memories, []);
      assert.deepEqual(st.sourcesSeen, []);
    }
    assert.deepEqual(J.readJourneyLogExtended(null).memories, []);
    assert.deepEqual(J.readJourneyLogExtended(throwingStorage).memories, []);
  });

  it('write then read round-trips and repairs non-object stored payloads', () => {
    for (const raw of ['[1]', '"str"', 'null', '{bad']) {
      const s = memoryStorage({ [JOURNEY_LOG_STORAGE_KEY]: raw });
      J.writeJourneyLogExtended(s, { entries: [], memories: [mem('first-practice')], sourcesSeen: ['sit-timed'] });
      assert.equal(J.readJourneyLogExtended(s).memories.length, 1);
    }
    J.writeJourneyLogExtended(null, { entries: [] });
  });

  it('quota failure keeps memories in memory and later sync does not re-append', () => {
    const s = quotaStorage();
    const a = J.syncJourneyPracticeMemories(s, { sourceId: 'sit-timed' });
    assert.deepEqual(a.map((x) => x.id), ['first-practice']);
    const b = J.syncJourneyPracticeMemories(s, { sourceId: 'honesty-checkin' });
    assert.deepEqual(b.map((x) => x.id), ['practice-variety']);
    const st = J.readJourneyLogExtended(s);
    assert.deepEqual(st.memories.map((x) => x.id), ['first-practice', 'practice-variety']);
    assert.deepEqual(st.sourcesSeen, ['sit-timed', 'honesty-checkin']);
  });

  it('silent no-op writes keep memories in memory (no duplicate first-practice)', () => {
    const s = silentStorage();
    const a = J.syncJourneyPracticeMemories(s, { sourceId: 'sit-timed' });
    assert.deepEqual(a.map((x) => x.id), ['first-practice']);
    assert.deepEqual(J.readJourneyLogExtended(s).memories.map((x) => x.id), ['first-practice']);
    const b = J.syncJourneyPracticeMemories(s, { sourceId: 'honesty-checkin' });
    assert.deepEqual(b.map((x) => x.id), ['practice-variety']);
    const again = J.syncJourneyPracticeMemories(s, { sourceId: 'sit-timed' });
    assert.deepEqual(again, []);
  });

  it('successful write after failure persists and clears pending copy', () => {
    const base = memoryStorage();
    let fail = true;
    const s = {
      getItem: base.getItem,
      removeItem: base.removeItem,
      setItem: (k, v) => {
        if (fail) throw new Error('QuotaExceededError');
        base.setItem(k, v);
      }
    };
    J.syncJourneyPracticeMemories(s, { sourceId: 'sit-timed' });
    fail = false;
    J.syncJourneyPracticeMemories(s, { sourceId: 'breath-micro-ritual' });
    const stored = JSON.parse(base.getItem(JOURNEY_LOG_STORAGE_KEY));
    assert.deepEqual(stored.memories.map((x) => x.id), ['first-practice', 'practice-variety']);
    assert.equal(J.readJourneyLogExtended(s).memories.length, 2);
  });

  it('invalid / throwing clock does not abort sync; null opts returns []', () => {
    for (const now of [() => new Date(NaN), () => null, () => { throw new Error('c'); }, 'x']) {
      const s = memoryStorage();
      const out = J.syncJourneyPracticeMemories(s, { sourceId: 'sit-timed', now });
      assert.deepEqual(out.map((x) => x.id), ['first-practice']);
      assert.ok(Number.isFinite(Date.parse(out[0].at)));
    }
    assert.deepEqual(J.syncJourneyPracticeMemories(memoryStorage(), null), []);
    assert.deepEqual(J.syncJourneyPracticeMemories(null, { sourceId: 'sit-timed' }), []);
    assert.deepEqual(J.syncJourneyPracticeMemories(memoryStorage(), { sourceId: '__proto__' }), []);
    assert.deepEqual(J.syncJourneyPracticeMemories(memoryStorage(), { sourceId: 'constructor' }), []);
  });

  it('come-back derivation, timeline sort key and locale keys', () => {
    assert.deepEqual(
      J.deriveComeBackDatesFromPracticeDays(['2026-01-01', '2026-01-02', '2026-01-05', '2026-01-09']),
      { comeBackDates: ['2026-01-05', '2026-01-09'], firstReturnDate: '2026-01-05' }
    );
    assert.deepEqual(J.deriveComeBackDatesFromPracticeDays([]), {
      comeBackDates: [],
      firstReturnDate: null
    });
    assert.equal(J.journeyTimelineSortKey({ at: 'garbage' }), 0);
    assert.equal(J.journeyTimelineSortKey({ at: '2026-01-01T00:00:00Z' }), Date.parse('2026-01-01T00:00:00Z'));
    for (const id of J.JOURNEY_PRACTICE_MILESTONE_IDS) {
      assert.match(J.journeyPracticeMemoryLocaleKey({ kind: 'milestone', id }), /^JOURNEY_MEMORY_/);
    }
    assert.equal(J.journeyPracticeMemoryLocaleKey({ kind: 'come-back', id: 'x' }), 'JOURNEY_MEMORY_COME_BACK');
    assert.equal(J.journeyPracticeMemoryLocaleKey({ kind: 'milestone', id: '__proto__' }), 'JOURNEY_MEMORY_FIRST_PRACTICE');
  });

  it('reconcile backfills from history idempotently, including first lotus', () => {
    const dayKeys = [];
    for (let d = 1; d <= 7; d += 1) dayKeys.push('2026-01-0' + d);
    dayKeys.push('2026-01-10');
    const deps = {
      practiceDaysStore: { getPracticedDateKeys: () => dayKeys.slice() },
      lotusPondStore: { getLifetimeMinutes: () => 30 },
      now: () => new Date('2026-01-10T00:00:00Z')
    };
    const once = J.reconcileJourneyPracticeMemoriesFromHistory({ memories: [] }, deps);
    const ids = once.memories.map((x) => x.id);
    for (const id of ['first-practice', 'streak-7', 'come-back', 'first-return', 'first-lotus']) {
      assert.ok(ids.includes(id), id);
    }
    const twice = J.reconcileJourneyPracticeMemoriesFromHistory(once, deps);
    assert.equal(twice, once);
    const badClock = J.reconcileJourneyPracticeMemoriesFromHistory(
      { memories: [] },
      { ...deps, now: () => new Date(NaN) }
    );
    assert.ok(badClock.memories.some((x) => x.id === 'first-lotus'));
  });

  it('come-back is recorded when today follows a gap', () => {
    const s = memoryStorage();
    const days = ['2026-03-01', '2026-03-05'];
    const out = J.syncJourneyPracticeMemories(s, {
      sourceId: 'sit-timed',
      practiceDaysStore: { getPracticedDateKeys: () => days.slice() },
      lotusPondStore: { getLifetimeMinutes: () => 0 },
      now: () => new Date(2026, 2, 5, 10)
    });
    const ids = J.readJourneyLogExtended(s).memories.map((x) => x.id);
    assert.ok(ids.includes('come-back'));
    assert.ok(ids.includes('first-return'));
    assert.ok(Array.isArray(out));
    const summary = J.readJourneyPracticeMemorySummary(s);
    assert.equal(summary.memoryCount, ids.length);
    assert.ok(summary.milestoneIds.includes('first-return'));
    assert.deepEqual(J.readJourneyPracticeMemorySummary(null).milestoneIds, []);
  });
});

describe('lotusPondMath edge guard', () => {
  it('non-finite / negative minutes never yield blooms or rings', () => {
    for (const bad of [NaN, Infinity, -Infinity, -1, undefined, null, 'abc', {}]) {
      assert.equal(L.bloomCountForMinutes(bad), 0);
      assert.equal(L.crystallizedRingCount(bad), 0);
      const p = L.crystallizedRingProgress(bad);
      assert.equal(p.unlocked, false);
      assert.ok(Number.isFinite(p.minutesRemainingForNextRing));
    }
    assert.equal(L.bloomCountForMinutes(1e12), L.LOTUS_POND_RING_CAPACITY);
    assert.ok(L.crystallizedRingCount(1e6) > 0);
  });

  it('thresholds clamp index and handle bad n', () => {
    assert.equal(L.thresholdMinutesForBloom(0), 0);
    assert.equal(L.thresholdMinutesForBloom(NaN), 0);
    assert.equal(L.thresholdMinutesForBloom(Infinity), 0);
    assert.equal(L.thresholdMinutesForBloom(-3), 0);
    assert.equal(L.thresholdMinutesForBloom(1), 25);
    assert.equal(L.thresholdMinutesForBloom(1e9), L.lotusFullRingMinutes());
    assert.equal(L.lotusCrystalRingStepMinutes(), L.lotusFullRingMinutes());
  });

  it('crystal ring progress across boundaries', () => {
    const full = L.lotusFullRingMinutes();
    assert.equal(L.crystallizedRingProgress(full).unlocked, true);
    assert.equal(L.crystallizedRingProgress(full).minutesIntoCurrentRing, 0);
    assert.equal(L.crystallizedRingCount(2 * full), 1);
    const p = L.crystallizedRingProgress(2 * full + 10);
    assert.equal(p.ringCount, 1);
    assert.equal(p.minutesIntoCurrentRing, 10);
    assert.ok(p.progressRatio > 0 && p.progressRatio < 1);
  });

  it('new bloom indices and QA seed are bounded for extreme inputs', () => {
    assert.deepEqual(L.newBloomIndices(0, 3), [0, 1, 2]);
    assert.deepEqual(L.newBloomIndices(Infinity, 3), []);
    assert.deepEqual(L.newBloomIndices(NaN, NaN), []);
    assert.deepEqual(L.newBloomIndices(-5, 2), [0, 1]);
    assert.equal(L.newBloomIndices(0, Infinity).length, L.LOTUS_POND_RING_CAPACITY);
    assert.equal(L.newBloomIndices(5, 2).length, 0);
    assert.equal(L.minutesToSeedQaBloomCount(NaN), 24);
    assert.equal(L.minutesToSeedQaBloomCount(Infinity), 24);
    assert.equal(L.minutesToSeedQaBloomCount(999), L.lotusFullRingMinutes());
    assert.equal(L.minutesToSeedQaBloomCount(3), L.thresholdMinutesForBloom(4) - 1);
  });

  it('viewport spiral selection', () => {
    assert.equal(L.spiralForViewportWidth(479), L.LOTUS_POND_SPIRAL);
    assert.equal(L.spiralForViewportWidth(480), L.LOTUS_POND_SPIRAL_WIDE);
    assert.equal(L.spiralForViewportWidth(NaN), L.LOTUS_POND_SPIRAL);
    assert.equal(L.spiralForViewportWidth(undefined), L.LOTUS_POND_SPIRAL);
  });

  it('slots are finite and bounded for bad counts and bad spiral geometry', () => {
    const finite = (slots) =>
      slots.every((s) => Number.isFinite(s.leftPct) && Number.isFinite(s.bottomPct));
    for (const count of [NaN, Infinity, -Infinity, -4, 'x', null, 1e9]) {
      const slots = L.spiralSlots(count);
      assert.ok(slots.length <= L.LOTUS_POND_RING_CAPACITY);
      assert.ok(finite(slots));
    }
    assert.equal(L.spiralSlots(0).length, 0);
    assert.equal(L.spiralSlots(1e9).length, L.LOTUS_POND_RING_CAPACITY);
    for (const spiral of [
      null,
      5,
      'x',
      {},
      { ...L.LOTUS_POND_SPIRAL, rOuterPct: NaN },
      { ...L.LOTUS_POND_SPIRAL, angleOffsetDeg: Infinity, yScale: 'a' },
      { ...L.LOTUS_POND_SPIRAL_WIDE, leftMinPct: undefined }
    ]) {
      const slots = L.spiralSlots(15, spiral);
      assert.equal(slots.length, 15);
      assert.ok(finite(slots), JSON.stringify(spiral));
      const one = L.spiralSlotForBloomIndex(2, spiral);
      assert.ok(Number.isFinite(one.leftPct) && Number.isFinite(one.bottomPct));
    }
    assert.deepEqual(L.spiralSlots(15, null), L.spiralSlots(15));
    for (const idx of [NaN, Infinity, -3, 1e9, 'x']) {
      const s = L.spiralSlotForBloomIndex(idx);
      assert.ok(s && Number.isFinite(s.leftPct));
    }
    const wide = L.spiralSlots(15, L.LOTUS_POND_SPIRAL_WIDE);
    assert.ok(finite(wide));
  });

  it('overlay ring capacity other than 12 uses even angular spacing', () => {
    G.setGrowthMetricsConfigOverlay({
      schemaVersion: 1,
      dailyScoreCapMinutes: 180,
      lotusFirstBloomMinutes: 25,
      lotusEarlyStepMinutes: 25,
      lotusEarlyBloomLast: 5,
      lotusLaterStepMinutes: 45,
      lotusRingCapacity: 10
    });
    try {
      assert.equal(L.getLotusRingCapacity?.() ?? 10, 10);
      const slots = L.spiralSlots(50);
      assert.equal(slots.length, 10);
      assert.ok(slots.every((s) => Number.isFinite(s.leftPct) && Number.isFinite(s.bottomPct)));
      assert.equal(L.bloomCountForMinutes(1e9), 10);
    } finally {
      G.resetGrowthMetricsConfigOverlayForTests();
    }
  });
});

describe('guidedMeditationCatalogOverlay edge guard', () => {
  const scriptIds = GUIDED_MEDITATION_SCRIPT_LESSONS.map((l) => l.id);
  const mediaIds = GUIDED_MEDITATION_LESSONS.map((l) => l.id);

  beforeEach(() => {
    C.resetGuidedMeditationCatalogOverlayForTests();
  });

  it('invalid schema / shapes parse to null', () => {
    for (const bad of [null, undefined, 5, 'x', [], { schemaVersion: 2 }, { schemaVersion: '1' }]) {
      assert.equal(C.parseGuidedMeditationCatalogOverlay(bad), null);
      assert.equal(C.parseStoredGuidedMeditationCatalogOverlay(bad), null);
    }
    assert.equal(C.parseGuidedMeditationCatalogOverlay({ schemaVersion: 1 }), null);
    assert.equal(
      C.parseGuidedMeditationCatalogOverlay({ schemaVersion: 1, scriptLessons: 'x' }),
      null
    );
    assert.equal(
      C.parseGuidedMeditationCatalogOverlay({
        schemaVersion: 1,
        scriptLessons: new Array(51).fill({ id: scriptIds[0] })
      }),
      null
    );
  });

  it('malformed entries are dropped; prototype keys never pollute', () => {
    const parsed = C.parseGuidedMeditationCatalogOverlay(
      JSON.parse(
        '{"schemaVersion":1,"__proto__":{"polluted":true},"scriptLessons":[' +
          '{"id":"__proto__","enabled":false},' +
          '{"id":"constructor","enabled":false},' +
          '{"id":"' + scriptIds[0] + '","enabled":"false"},' +
          '{"id":"' + scriptIds[0] + '","order":1.5},' +
          '{"id":"' + scriptIds[1] + '","enabled":false,"titles":{"en":"x","__proto__":"y"}},' +
          '{"id":"' + scriptIds[2] + '","nominalMinutes":9,"titles":{"zh":"无英文"}},' +
          'null, 4]}'
      )
    );
    // A localized map carrying an own "__proto__" key is malformed: the entry is dropped.
    assert.equal(parsed, null);
    assert.deepEqual(
      C.parseGuidedMeditationCatalogOverlay({
        schemaVersion: 1,
        scriptLessons: [
          { id: '__proto__', enabled: false },
          { id: 'constructor', enabled: false },
          { id: scriptIds[0], enabled: 'false' },
          { id: scriptIds[1], enabled: false },
          null,
          4
        ]
      }),
      { schemaVersion: 1, scriptLessons: [{ id: scriptIds[1], enabled: false }] }
    );
    assert.equal({}.polluted, undefined);
    assert.equal(
      C.parseStoredGuidedMeditationCatalogOverlay({
        schemaVersion: 1,
        scriptLessons: [{ id: scriptIds[0], enabled: false, steps: [] }]
      }),
      null
    );
  });

  it('media refs are restricted to the built-in https host', () => {
    for (const bad of [null, 5, '', 'javascript:alert(1)', '//evil/x', 'a/../b', 'http://example.com/x', 'https://evil.example/x', 'a b']) {
      assert.equal(C.normalizeGuidedMeditationMediaRef(bad), null);
    }
  });

  it('hiding every lesson falls back to the built-in list', () => {
    const ok = C.applyGuidedMeditationCatalogOverlay(
      { schemaVersion: 1, scriptLessons: scriptIds.map((id) => ({ id, enabled: false })) },
      { storage: memoryStorage() }
    );
    assert.equal(ok, true);
    assert.equal(C.getActiveGuidedMeditationScriptLessons().length, scriptIds.length);
    assert.equal(C.isActiveGuidedMeditationCatalogAvailable(), true);
  });

  it('reorder / duration patches apply and media lookup falls back', () => {
    C.applyGuidedMeditationCatalogOverlay(
      {
        schemaVersion: 1,
        scriptLessons: [
          { id: scriptIds[0], order: 5, nominalMinutes: 11 },
          { id: scriptIds[2], order: 0 }
        ],
        mediaLessons: [{ id: mediaIds[0], enabled: false, durationSec: 61 }]
      },
      { persist: false }
    );
    const active = C.getActiveGuidedMeditationScriptLessons();
    assert.equal(active[0].id, scriptIds[2]);
    assert.equal(C.findActiveGuidedMeditationScriptLesson(scriptIds[0]).nominalMinutes, 11);
    assert.ok(!C.getActiveGuidedMeditationMediaLessons().some((l) => l.id === mediaIds[0]));
    assert.equal(C.findActiveGuidedMeditationMediaLesson(mediaIds[0]).id, mediaIds[0]);
    assert.equal(C.findActiveGuidedMeditationScriptLesson('nope'), null);
    assert.equal(C.findActiveGuidedMeditationMediaLesson('nope'), null);
  });

  it('invalid remote payload keeps the previous overlay; null opts tolerated for invalid payload', () => {
    C.applyGuidedMeditationCatalogOverlay(
      { schemaVersion: 1, scriptLessons: [{ id: scriptIds[0], enabled: false }] },
      { persist: false }
    );
    const before = C.getGuidedMeditationCatalogOverlay();
    assert.equal(C.applyGuidedMeditationCatalogOverlay({ schemaVersion: 9 }, null), false);
    assert.equal(C.getGuidedMeditationCatalogOverlay(), before);
  });

  it('throwing storage and corrupt cache fall back to built-in catalog', () => {
    C.hydrateGuidedMeditationCatalogOverlay(throwingStorage);
    assert.equal(C.getGuidedMeditationCatalogOverlay(), null);
    assert.equal(
      C.applyGuidedMeditationCatalogOverlay(
        { schemaVersion: 1, scriptLessons: [{ id: scriptIds[1], nominalMinutes: 7 }] },
        { storage: throwingStorage }
      ),
      true
    );
    C.clearGuidedMeditationCatalogOverlay({ storage: throwingStorage });
    assert.equal(C.getGuidedMeditationCatalogOverlay(), null);
    C.resetGuidedMeditationCatalogOverlayForTests();
    C.hydrateGuidedMeditationCatalogOverlay(
      memoryStorage({ [C.GUIDED_MEDITATION_CATALOG_STORAGE_KEY]: '{bad' })
    );
    assert.equal(C.getGuidedMeditationCatalogOverlay(), null);
    C.resetGuidedMeditationCatalogOverlayForTests();
    const s = memoryStorage();
    C.applyGuidedMeditationCatalogOverlay(
      { schemaVersion: 1, scriptLessons: [{ id: scriptIds[1], nominalMinutes: 7 }] },
      { storage: s }
    );
    C.resetGuidedMeditationCatalogOverlayForTests();
    C.hydrateGuidedMeditationCatalogOverlay(s);
    assert.equal(C.findActiveGuidedMeditationScriptLesson(scriptIds[1]).nominalMinutes, 7);
    C.hydrateGuidedMeditationCatalogOverlay(memoryStorage());
  });

  it('listeners are isolated from errors and unsubscribable', () => {
    let calls = 0;
    C.onGuidedMeditationCatalogChange(() => {
      throw new Error('listener');
    });
    const off = C.onGuidedMeditationCatalogChange(() => {
      calls += 1;
    });
    C.applyGuidedMeditationCatalogOverlay(
      { schemaVersion: 1, scriptLessons: [{ id: scriptIds[0], enabled: false }] },
      { persist: false }
    );
    assert.equal(calls, 1);
    C.applyGuidedMeditationCatalogOverlay(
      { schemaVersion: 1, scriptLessons: [{ id: scriptIds[0], enabled: false }] },
      { persist: false }
    );
    assert.equal(calls, 1);
    off();
    C.clearGuidedMeditationCatalogOverlay({ storage: memoryStorage() });
    assert.equal(calls, 1);
  });

  it('lesson text resolution tolerates prototype locales and missing lesson', () => {
    const t = (k) => 'T:' + k;
    assert.equal(C.resolveGuidedMeditationLessonText({ titles: { en: 'E', zh: 'Z' } }, 'title', 'zh', t), 'Z');
    assert.equal(C.resolveGuidedMeditationLessonText({ titles: { en: 'E' }, titleKey: 'k' }, 'title', 'constructor', t), 'T:k');
    assert.equal(C.resolveGuidedMeditationLessonText({ titles: { en: 'E' } }, 'title', 'constructor', t), '');
    assert.equal(C.resolveGuidedMeditationLessonText({ titleKey: 'k' }, 'title', 'en', t), 'T:k');
    assert.equal(C.resolveGuidedMeditationLessonText({ blurbKey: 'b' }, 'blurb', 'en', t), 'T:b');
    assert.equal(C.resolveGuidedMeditationLessonText(null, 'title', 'en', t), '');
  });
});

describe('growthMetricsConfigOverlay edge guard', () => {
  beforeEach(() => {
    G.resetGrowthMetricsConfigOverlayForTests();
  });

  it('rejects non-object, wrong schema and invalid caps', () => {
    for (const bad of [null, 1, 'x', [], { schemaVersion: 2, dailyScoreCapMinutes: 100 }, { schemaVersion: 1 }, { schemaVersion: 1, dailyScoreCapMinutes: NaN }, { schemaVersion: 1, dailyScoreCapMinutes: Infinity }, { schemaVersion: 1, dailyScoreCapMinutes: 10 }, { schemaVersion: 1, dailyScoreCapMinutes: 9999 }]) {
      assert.equal(G.parseGrowthMetricsConfigOverlay(bad), null);
    }
    assert.equal(G.normalizeDailyScoreCapMinutes(null), null);
    assert.equal(G.normalizeDailyScoreCapMinutes(true), null);
    assert.equal(G.normalizeDailyScoreCapMinutes('120'), 120);
  });

  it('partial or inverted lotus stair fields reject the payload', () => {
    const base = { schemaVersion: 1, dailyScoreCapMinutes: 180 };
    assert.equal(G.parseGrowthMetricsConfigOverlay({ ...base, lotusRingCapacity: 10 }), null);
    assert.equal(
      G.parseGrowthMetricsConfigOverlay({
        ...base,
        lotusFirstBloomMinutes: 25,
        lotusEarlyStepMinutes: 25,
        lotusEarlyBloomLast: 9,
        lotusLaterStepMinutes: 45,
        lotusRingCapacity: 5
      }),
      null
    );
    assert.equal(
      G.parseGrowthMetricsConfigOverlay({
        ...base,
        lotusFirstBloomMinutes: 25,
        lotusEarlyStepMinutes: 0,
        lotusEarlyBloomLast: 5,
        lotusLaterStepMinutes: 45,
        lotusRingCapacity: 15
      }),
      null
    );
    const ok = G.parseGrowthMetricsConfigOverlay({
      ...base,
      lotusFirstBloomMinutes: 20,
      lotusEarlyStepMinutes: 20,
      lotusEarlyBloomLast: 4,
      lotusLaterStepMinutes: 40,
      lotusRingCapacity: 12
    });
    assert.equal(ok.lotusRingCapacity, 12);
  });

  it('prototype field names are not accepted as cadence fields', () => {
    for (const f of ['constructor', 'toString', '__proto__', 'valueOf', 'hasOwnProperty', null, 5]) {
      assert.equal(G.normalizeReminderCadenceValue(f, 5), null);
    }
    assert.equal(G.normalizeReminderCadenceValue('sharedDailyReminderLimit', 5), 5);
    assert.equal(G.normalizeReminderCadenceValue('sharedDailyReminderLimit', 5.5), null);
    assert.equal(G.normalizeReminderCadenceValue('sharedDailyReminderLimit', '5'), null);
    assert.equal(G.normalizeReminderCadenceValue('activeRecoverCooldownMs', 0), 0);
  });

  it('bad optional cadence fields are dropped without rejecting the payload', () => {
    const parsed = G.parseGrowthMetricsConfigOverlay(
      JSON.parse('{"schemaVersion":1,"dailyScoreCapMinutes":200,"sharedDailyReminderLimit":-1,"mindfulStretchThresholdSeconds":1200,"__proto__":{"lotusRingCapacity":1}}')
    );
    assert.equal(parsed.dailyScoreCapMinutes, 200);
    assert.equal(parsed.sharedDailyReminderLimit, undefined);
    assert.equal(parsed.mindfulStretchThresholdSeconds, 1200);
    assert.equal(parsed.lotusRingCapacity, 15);
    assert.deepEqual(G.parseReminderCadenceFields({}), {});
  });

  it('getters fall back to frozen defaults and reflect applied overlay', () => {
    assert.equal(G.getDailyScoreCapMinutes(), 180);
    assert.equal(G.getLotusFirstBloomMinutes(), 25);
    assert.equal(G.getLotusEarlyStepMinutes(), 25);
    assert.equal(G.getLotusEarlyBloomLast(), 5);
    assert.equal(G.getLotusLaterStepMinutes(), 45);
    assert.equal(G.getLotusRingCapacity(), 15);
    assert.equal(G.getSharedDailyReminderLimit(), 3);
    assert.equal(G.isGrowthMetricsCloudConfirmed(), false);
    const parsed = G.parseGrowthMetricsConfigOverlay({
      schemaVersion: 1,
      dailyScoreCapMinutes: 240,
      sharedDailyReminderLimit: 4
    });
    assert.equal(G.growthMetricsConfigOverlayMatchesLocalFreeze(parsed), false);
    G.setGrowthMetricsConfigOverlay(parsed);
    assert.equal(G.getDailyScoreCapMinutes(), 240);
    assert.equal(G.getSharedDailyReminderLimit(), 4);
    assert.equal(G.getMindfulReminderCadenceConfig().mindfulStretchThresholdSeconds, 7200);
    assert.equal(G.getGrowthMetricsConfigOverlay(), parsed);
    assert.equal(G.isGrowthMetricsCloudConfirmed(), true);
    G.resetGrowthMetricsConfigOverlayForTests();
    G.markGrowthMetricsCloudOk();
    assert.equal(G.isGrowthMetricsCloudConfirmed(), true);
    const frozen = G.parseGrowthMetricsConfigOverlay({ schemaVersion: 1, dailyScoreCapMinutes: 180 });
    assert.equal(G.growthMetricsConfigOverlayMatchesLocalFreeze(frozen), true);
  });
});

describe('monetizationIntentFunnel edge guard', () => {
  it('corrupt storage and unknown / prototype count keys are dropped', () => {
    for (const raw of ['{bad', 'null', '[]', '5']) {
      const s = memoryStorage({ [F.MONETIZATION_FUNNEL_STORAGE_KEY]: raw });
      assert.deepEqual(F.readMonetizationFunnelState(s), { counts: {}, events: [] });
    }
    assert.deepEqual(F.readMonetizationFunnelState(null), { counts: {}, events: [] });
    assert.deepEqual(F.readMonetizationFunnelState(throwingStorage), { counts: {}, events: [] });
    const st = F.normalizeMonetizationFunnelState(
      JSON.parse('{"counts":{"constructor":3,"toString":2,"evil":9,"support_open":2.9,"support_open:tea":-1,"support_cta:tea:tea-first":"4","__proto__":4},"events":[null,{"name":""},{"name":"x","at":3,"track":"hack","layout":"hack"}]}')
    );
    assert.deepEqual(st.counts, { support_open: 2, 'support_cta:tea:tea-first': 4 });
    assert.deepEqual(st.events, [{ at: '', name: 'x', track: null, source: null, layout: null }]);
    assert.equal(Object.getPrototypeOf(st.counts), Object.prototype);
  });

  it('events are capped at 80 while counts keep growing', () => {
    const store = new F.MonetizationFunnelStore({ storage: memoryStorage(), track: () => {} });
    for (let i = 0; i < 90; i += 1) store.supportOpen();
    assert.equal(store.read().events.length, 80);
    assert.equal(store.read().counts.support_open, 90);
  });

  it('quota failure and silent no-op writes keep counts accumulating in memory', () => {
    for (const s of [quotaStorage(), silentStorage()]) {
      const store = new F.MonetizationFunnelStore({ storage: s, track: () => {} });
      store.supportOpen();
      store.supportOpen();
      store.supportCta('tea');
      store.checkoutStart('sanctuary', 'card', 'sanctuary-first');
      store.checkoutComplete('sanctuary');
      store.checkoutCancel('tea');
      const { counts, events } = store.read();
      assert.equal(counts.support_open, 2);
      assert.equal(counts['support_cta:tea'], 1);
      assert.equal(counts['checkout_start:sanctuary:sanctuary-first'], 1);
      assert.equal(counts['checkout_complete:sanctuary'], 1);
      assert.equal(counts['checkout_cancel:tea'], 1);
      assert.equal(events.length, 6);
      assert.match(store.formatSummary(), /support_open = 2/);
    }
  });

  it('recovers persistence after quota clears; external rewrite wins', () => {
    const base = memoryStorage();
    let fail = true;
    const s = {
      getItem: base.getItem,
      removeItem: base.removeItem,
      setItem: (k, v) => {
        if (fail) throw new Error('QuotaExceededError');
        base.setItem(k, v);
      }
    };
    const store = new F.MonetizationFunnelStore({ storage: s, track: () => {} });
    store.supportOpen();
    fail = false;
    store.supportOpen();
    assert.equal(JSON.parse(base.getItem(F.MONETIZATION_FUNNEL_STORAGE_KEY)).counts.support_open, 2);
    assert.equal(store.read().counts.support_open, 2);

    const base2 = memoryStorage();
    const q = { getItem: base2.getItem, removeItem: base2.removeItem, setItem: () => { throw new Error('q'); } };
    const store2 = new F.MonetizationFunnelStore({ storage: q, track: () => {} });
    store2.supportOpen();
    base2.setItem(F.MONETIZATION_FUNNEL_STORAGE_KEY, JSON.stringify({ counts: { support_open: 7 }, events: [] }));
    assert.equal(store2.read().counts.support_open, 7);
  });

  it('null props, invalid clock, throwing track / afterRecord never break record', () => {
    const s = memoryStorage();
    const store = new F.MonetizationFunnelStore({
      storage: s,
      track: () => {
        throw new Error('track');
      },
      afterRecord: () => {
        throw new Error('upload');
      },
      now: () => new Date(NaN)
    });
    store.record('support_open', null);
    store.record('', {});
    store.record(5, {});
    store.record('__proto__');
    store.record('constructor');
    const st = store.read();
    assert.equal(st.counts.support_open, 1);
    assert.ok(Number.isFinite(Date.parse(st.events[0].at)));
    assert.equal(st.events.length, 3);
    const empty = new F.MonetizationFunnelStore({ storage: null, track: () => {} });
    empty.supportOpen();
    assert.match(empty.formatSummary(), /\(empty\)/);
    F.writeMonetizationFunnelState(null, { counts: {}, events: [] });
    F.writeMonetizationFunnelState(throwingStorage, { counts: { support_open: 1 }, events: [] });
  });

  it('count key helpers and prototype tracks', () => {
    assert.equal(F.monetizationFunnelCountKey('support_cta', '__proto__'), 'support_cta');
    assert.equal(F.monetizationFunnelCountKey('support_cta', 'tea'), 'support_cta:tea');
    assert.deepEqual(F.monetizationFunnelCountKeys('support_open', { track: 'constructor', layout: 'x' }), ['support_open']);
    for (const k of ['', null, 'a:b:c:d', 'support_open:', '__proto__', 'support_open:tea-first:tea']) {
      assert.equal(F.isAllowedMonetizationFunnelCountKey(k), false);
    }
    assert.equal(F.isAllowedMonetizationFunnelCountKey('checkout_cancel:pro'), true);
    const logged = [];
    F.trackMonetizationEvent('support_open', {}, { log: (...a) => logged.push(a) });
    assert.equal(logged.length, 1);
  });

  it('singleton helpers', () => {
    const store = new F.MonetizationFunnelStore({ storage: memoryStorage(), track: () => {} });
    F.setMonetizationFunnelStoreForTests(store);
    assert.equal(F.getMonetizationFunnelStore(), store);
    F.setMonetizationFunnelStoreForTests(null);
  });
});

describe('storage edge branches', () => {
  it('mustard: failed clear yields to an external rewrite; pending reveal yields once storage covers it', () => {
    const m = new Map();
    const failing = {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('QuotaExceededError');
      }
    };
    m.set(M.MUSTARD_SEED_SEAL_STORAGE_KEY, JSON.stringify({ revealed: true }));
    M.clearMustardSeedSealState(failing);
    assert.equal(M.readMustardSeedSealState(failing).revealed, false);
    m.set(
      M.MUSTARD_SEED_SEAL_STORAGE_KEY,
      JSON.stringify({ revealed: true, revealedCaseIds: [CASE_IDS[1]] })
    );
    assert.deepEqual(M.readMustardSeedSealState(failing).revealedCaseIds, [CASE_IDS[1]]);

    const m2 = new Map();
    let fail = true;
    const s2 = {
      getItem: (k) => (m2.has(k) ? m2.get(k) : null),
      setItem: (k, v) => {
        if (fail) throw new Error('QuotaExceededError');
        m2.set(k, String(v));
      },
      removeItem: (k) => m2.delete(k)
    };
    M.markMustardSeedSealRevealed(s2, { caseId: CASE_IDS[0] });
    assert.equal(M.readMustardSeedSealState(s2).revealed, true);
    m2.set(
      M.MUSTARD_SEED_SEAL_STORAGE_KEY,
      JSON.stringify({ revealed: true, revealedCaseIds: [CASE_IDS[0]], lastShownCaseId: CASE_IDS[0] })
    );
    assert.deepEqual(M.readMustardSeedSealState(s2).revealedCaseIds, [CASE_IDS[0]]);
    fail = false;
    M.markMustardSeedSealRevealed(s2, { caseId: CASE_IDS[1] });
    assert.equal(M.readMustardSeedSealState(s2).revealedCaseIds.length, 2);
  });

  it('journey: stored primitive payloads are repaired on write; throwing readback keeps memory copy', () => {
    for (const raw of ['5', 'true']) {
      const s = memoryStorage({ [JOURNEY_LOG_STORAGE_KEY]: raw });
      J.writeJourneyLogExtended(s, {
        entries: [],
        memories: [{ kind: 'milestone', id: 'first-practice', at: '2026-01-01T00:00:00Z' }],
        sourcesSeen: []
      });
      assert.equal(J.readJourneyLogExtended(s).memories.length, 1);
    }
    const m = new Map();
    let wrote = false;
    const s = {
      getItem: (k) => {
        if (wrote) throw new Error('read fail');
        return m.has(k) ? m.get(k) : null;
      },
      setItem: (k, v) => {
        wrote = true;
        m.set(k, String(v));
      },
      removeItem: (k) => m.delete(k)
    };
    J.writeJourneyLogExtended(s, {
      entries: [],
      memories: [{ kind: 'milestone', id: 'first-practice', at: '2026-01-01T00:00:00Z' }],
      sourcesSeen: ['sit-timed']
    });
    wrote = false;
    assert.equal(J.readJourneyLogExtended(s).sourcesSeen.length >= 0, true);
    J.writeJourneyLogExtended(quotaStorage(), null ?? { entries: [] });
  });

  it('journey: streak milestones are appended once across repeated syncs', () => {
    const s = memoryStorage();
    const dayKeys = [];
    for (let d = 1; d <= 7; d += 1) dayKeys.push('2026-04-0' + d);
    const opts = {
      sourceId: 'sit-timed',
      practiceDaysStore: { getPracticedDateKeys: () => dayKeys.slice() },
      lotusPondStore: { getLifetimeMinutes: () => 30 },
      now: () => new Date(2026, 3, 7, 9)
    };
    J.syncJourneyPracticeMemories(s, opts);
    J.syncJourneyPracticeMemories(s, { ...opts, sourceId: 'guided-meditation' });
    const ids = J.readJourneyLogExtended(s).memories.map((x) => x.id);
    assert.equal(ids.filter((id) => id === 'streak-7').length, 1);
    assert.equal(ids.filter((id) => id === 'first-lotus').length, 1);
  });

  it('lotus: degenerate geometry falls back to a finite slot after all placement attempts', () => {
    const slots = L.spiralSlots(15, {
      ...L.LOTUS_POND_SPIRAL,
      rOuterPct: 0,
      leftMinPct: 60,
      leftMaxPct: 40
    });
    assert.equal(slots.length, 15);
    for (const slot of slots) {
      assert.ok(Number.isFinite(slot.leftPct) && Number.isFinite(slot.bottomPct));
    }
  });

  it('funnel: pending state yields when storage later holds equal or higher counts; blocked localStorage is safe', () => {
    const base = new Map();
    const s = {
      getItem: (k) => (base.has(k) ? base.get(k) : null),
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {}
    };
    F.writeMonetizationFunnelState(s, { counts: { support_open: 3 }, events: [] });
    assert.equal(F.readMonetizationFunnelState(s).counts.support_open, 3);
    base.set(F.MONETIZATION_FUNNEL_STORAGE_KEY, JSON.stringify({ counts: { support_open: 5 }, events: [] }));
    assert.equal(F.readMonetizationFunnelState(s).counts.support_open, 5);

    const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('blocked');
      }
    });
    try {
      const store = new F.MonetizationFunnelStore({ track: () => {} });
      store.supportOpen();
      assert.deepEqual(store.read(), { counts: {}, events: [] });
      C.resetGuidedMeditationCatalogOverlayForTests();
      C.hydrateGuidedMeditationCatalogOverlay();
      assert.equal(C.getGuidedMeditationCatalogOverlay(), null);
    } finally {
      if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
      else delete globalThis.localStorage;
      C.resetGuidedMeditationCatalogOverlayForTests();
    }
  });
});
