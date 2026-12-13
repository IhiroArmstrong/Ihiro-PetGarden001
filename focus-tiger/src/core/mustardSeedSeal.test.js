/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computePracticeScore } from './practiceBadgeAward.js';
import {
  MUSTARD_SEED_SEAL_SCORE_THRESHOLD,
  MUSTARD_SEED_SEAL_STORAGE_KEY,
  MUSTARD_SEED_SEAL_CASE_SUMERU,
  MUSTARD_SEED_SEAL_CASE_HERO,
  MUSTARD_SEED_SEAL_CASE_NO_TRACE,
  MUSTARD_SEED_SEAL_CASE_HUNDRED_FOOT_POLE,
  MUSTARD_SEED_SEAL_CASE_GOOD_SEASON_ON_EARTH,
  MUSTARD_SEED_SEAL_CASES,
  MUSTARD_SEED_SEAL_HERO_POEM_ZH,
  MUSTARD_SEED_SEAL_HERO_ATTRIBUTION_ZH,
  MUSTARD_SEED_SEAL_NO_TRACE_POEM_ZH,
  MUSTARD_SEED_SEAL_NO_TRACE_ATTRIBUTION_ZH,
  MUSTARD_SEED_SEAL_HUNDRED_FOOT_POLE_POEM_ZH,
  MUSTARD_SEED_SEAL_HUNDRED_FOOT_POLE_ATTRIBUTION_ZH,
  MUSTARD_SEED_SEAL_GOOD_SEASON_ON_EARTH_POEM_ZH,
  MUSTARD_SEED_SEAL_GOOD_SEASON_ON_EARTH_ATTRIBUTION_ZH,
  clearMustardSeedSealState,
  getMustardSeedSealCase,
  isMustardSeedSealScoreMet,
  listRevealedMustardSeedCaseIds,
  markMustardSeedSealRevealed,
  mustardSeedSealBadgeSrc,
  mustardSeedSealNavMeta,
  navigateMustardSeedSealCase,
  nextUnrevealedMustardSeedCase,
  pickMustardSeedSealMenuCase,
  readMustardSeedSealState,
  resolveMustardSeedSeal,
  shouldOfferMustardSeedSealAfterCeremony,
  MUSTARD_SEED_SEAL_BADGE_FILE,
  MUSTARD_SEED_SEAL_BADGE_PUBLIC_DIR,
  resolveMustardSeedPoemPresentation
} from './mustardSeedSeal.js';
import {
  getMemorialSealEntry,
  memorialSealEntryToVerseCase
} from './memorialSealDirectory.js';
import { PRACTICE_DAYS_STORAGE_KEY } from './PracticeDaysStore.js';

function memoryStorage(seed = {}) {
  /** @type {Record<string, string>} */
  const map = { ...seed };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : null;
    },
    setItem(key, value) {
      map[key] = String(value);
    },
    removeItem(key) {
      delete map[key];
    }
  };
}

describe('mustardSeedSeal', () => {
  it('badge src uses dedicated mustard-seed-seal public dir', () => {
    assert.equal(
      MUSTARD_SEED_SEAL_BADGE_FILE,
      'yin-badge-square-gold-on-silver-alt.png'
    );
    assert.equal(
      mustardSeedSealBadgeSrc(),
      `${MUSTARD_SEED_SEAL_BADGE_PUBLIC_DIR}/${MUSTARD_SEED_SEAL_BADGE_FILE}`
    );
    assert.match(
      mustardSeedSealBadgeSrc(),
      /^\/ui\/support\/mustard-seed-seal\//
    );
  });

  it('score threshold matches unified practice score (21)', () => {
    assert.equal(MUSTARD_SEED_SEAL_SCORE_THRESHOLD, 21);
    assert.equal(
      computePracticeScore({ practiceDayCount: 15, lifetimeMinutes: 360 }),
      21
    );
    assert.equal(
      isMustardSeedSealScoreMet({
        practiceDayCount: 15,
        lifetimeMinutes: 360
      }),
      true
    );
    assert.equal(
      isMustardSeedSealScoreMet({
        practiceDayCount: 14,
        lifetimeMinutes: 359
      }),
      false
    );
  });

  it('catalog has five mustard-seed verse cases', () => {
    assert.equal(MUSTARD_SEED_SEAL_CASES.length, 5);
    assert.equal(MUSTARD_SEED_SEAL_CASES[0].id, MUSTARD_SEED_SEAL_CASE_SUMERU);
    assert.equal(MUSTARD_SEED_SEAL_CASES[1].id, MUSTARD_SEED_SEAL_CASE_HERO);
    assert.equal(MUSTARD_SEED_SEAL_CASES[2].id, MUSTARD_SEED_SEAL_CASE_NO_TRACE);
    assert.equal(
      MUSTARD_SEED_SEAL_CASES[3].id,
      MUSTARD_SEED_SEAL_CASE_HUNDRED_FOOT_POLE
    );
    assert.equal(
      MUSTARD_SEED_SEAL_CASES[4].id,
      MUSTARD_SEED_SEAL_CASE_GOOD_SEASON_ON_EARTH
    );
    assert.deepEqual(MUSTARD_SEED_SEAL_HERO_POEM_ZH, [
      '山海奇雲風幡舞，',
      '紅塵如電亦如露。',
      '芥子無量納須彌，',
      '英雄豈是池中物。'
    ]);
    assert.equal(
      MUSTARD_SEED_SEAL_HERO_ATTRIBUTION_ZH,
      '樂五齋七言歌行'
    );
    assert.deepEqual(MUSTARD_SEED_SEAL_NO_TRACE_POEM_ZH, [
      '乾坤縱橫九萬里，',
      '芥子唯微納須彌。',
      '英雄何需青龍手，',
      '所向無痕皆披靡。'
    ]);
    assert.equal(
      MUSTARD_SEED_SEAL_NO_TRACE_ATTRIBUTION_ZH,
      '樂五齋詩稿'
    );
    assert.equal(
      getMustardSeedSealCase(MUSTARD_SEED_SEAL_CASE_NO_TRACE)?.poemZh.length,
      4
    );
    assert.deepEqual(MUSTARD_SEED_SEAL_HUNDRED_FOOT_POLE_POEM_ZH, [
      '百尺竿頭不動人，',
      '雖然得入未為真；',
      '百尺竿頭須進步，',
      '十方世界現全身。'
    ]);
    assert.equal(
      MUSTARD_SEED_SEAL_HUNDRED_FOOT_POLE_ATTRIBUTION_ZH,
      '長沙景岑禪師'
    );
    assert.deepEqual(MUSTARD_SEED_SEAL_GOOD_SEASON_ON_EARTH_POEM_ZH, [
      '春有百花秋有月，',
      '夏有涼風冬有雪。',
      '若無閒事掛心頭，',
      '便是人間好時節。'
    ]);
    assert.equal(
      MUSTARD_SEED_SEAL_GOOD_SEASON_ON_EARTH_ATTRIBUTION_ZH,
      '無門慧開禪師'
    );
  });

  it('shouldOffer only on completed + unlocked + pending case', () => {
    assert.equal(
      shouldOfferMustardSeedSealAfterCeremony({
        completed: true,
        unlocked: true,
        revealed: false
      }),
      true
    );
    assert.equal(
      shouldOfferMustardSeedSealAfterCeremony({
        completed: false,
        unlocked: true,
        revealed: false
      }),
      false
    );
    assert.equal(
      shouldOfferMustardSeedSealAfterCeremony({
        completed: true,
        unlocked: true,
        revealed: true
      }),
      false
    );
    assert.equal(
      shouldOfferMustardSeedSealAfterCeremony({
        completed: true,
        unlocked: true,
        revealed: true,
        hasUnrevealedCase: true
      }),
      true
    );
    assert.equal(
      shouldOfferMustardSeedSealAfterCeremony({
        completed: true,
        unlocked: false,
        revealed: false
      }),
      false
    );
  });

  it('legacy revealed without case ids still auto-offers case 2', () => {
    const revealed = { revealed: true, revealedAt: '2026-08-11T00:00:00.000Z' };
    assert.deepEqual(listRevealedMustardSeedCaseIds(revealed), [
      MUSTARD_SEED_SEAL_CASE_SUMERU
    ]);
    assert.equal(
      nextUnrevealedMustardSeedCase(revealed)?.id,
      MUSTARD_SEED_SEAL_CASE_HERO
    );
  });

  it('legacy storage JSON without revealedCaseIds still offers case 2', () => {
    const richDays = [];
    for (let i = 1; i <= 21; i += 1) {
      const d = String(i).padStart(2, '0');
      richDays.push({ date: `2026-07-${d}`, totalMinutes: 60 });
    }
    const storage = memoryStorage({
      [PRACTICE_DAYS_STORAGE_KEY]: JSON.stringify({ days: richDays }),
      [MUSTARD_SEED_SEAL_STORAGE_KEY]: JSON.stringify({
        revealed: true,
        revealedAt: '2026-08-11T00:00:00.000Z',
        scoreAtReveal: 21
      })
    });
    const resolved = resolveMustardSeedSeal(storage);
    assert.equal(resolved.revealed, true);
    assert.equal(resolved.shouldAutoReveal, true);
    assert.equal(resolved.nextCase?.id, MUSTARD_SEED_SEAL_CASE_HERO);
  });

  it('in-card nav stays within revealed list and stops at boundaries', () => {
    const twoRevealed = {
      revealed: true,
      revealedCaseIds: [
        MUSTARD_SEED_SEAL_CASE_SUMERU,
        MUSTARD_SEED_SEAL_CASE_HERO
      ]
    };
    assert.deepEqual(
      mustardSeedSealNavMeta(twoRevealed, MUSTARD_SEED_SEAL_CASE_SUMERU),
      { showNav: true, canPrev: false, canNext: true }
    );
    assert.deepEqual(
      mustardSeedSealNavMeta(twoRevealed, MUSTARD_SEED_SEAL_CASE_HERO),
      { showNav: true, canPrev: true, canNext: false }
    );
    assert.equal(
      navigateMustardSeedSealCase(
        twoRevealed,
        'next',
        MUSTARD_SEED_SEAL_CASE_SUMERU
      )?.id,
      MUSTARD_SEED_SEAL_CASE_HERO
    );
    assert.equal(
      navigateMustardSeedSealCase(
        twoRevealed,
        'prev',
        MUSTARD_SEED_SEAL_CASE_HERO
      )?.id,
      MUSTARD_SEED_SEAL_CASE_SUMERU
    );
    assert.equal(
      navigateMustardSeedSealCase(
        twoRevealed,
        'prev',
        MUSTARD_SEED_SEAL_CASE_SUMERU
      ),
      null
    );
    assert.equal(
      navigateMustardSeedSealCase(
        twoRevealed,
        'next',
        MUSTARD_SEED_SEAL_CASE_HERO
      ),
      null
    );

    const oneRevealed = {
      revealed: true,
      revealedCaseIds: [MUSTARD_SEED_SEAL_CASE_SUMERU]
    };
    assert.deepEqual(
      mustardSeedSealNavMeta(oneRevealed, MUSTARD_SEED_SEAL_CASE_SUMERU),
      { showNav: false, canPrev: false, canNext: false }
    );
  });

  it('menu pick cycles revealed cases', () => {
    const both = {
      revealed: true,
      revealedCaseIds: [
        MUSTARD_SEED_SEAL_CASE_SUMERU,
        MUSTARD_SEED_SEAL_CASE_HERO
      ],
      lastShownCaseId: MUSTARD_SEED_SEAL_CASE_SUMERU
    };
    assert.equal(
      pickMustardSeedSealMenuCase(both).id,
      MUSTARD_SEED_SEAL_CASE_HERO
    );
    assert.equal(
      pickMustardSeedSealMenuCase({
        ...both,
        lastShownCaseId: MUSTARD_SEED_SEAL_CASE_HERO
      }).id,
      MUSTARD_SEED_SEAL_CASE_SUMERU
    );
  });

  it('resolve: below threshold → no auto; each case auto-reveals once', () => {
    const storage = memoryStorage({
      [PRACTICE_DAYS_STORAGE_KEY]: JSON.stringify({
        days: [{ date: '2026-08-01', totalMinutes: 25 }]
      })
    });
    const low = resolveMustardSeedSeal(storage);
    assert.equal(low.unlocked, false);
    assert.equal(low.shouldAutoReveal, false);

    const richDays = [];
    for (let i = 1; i <= 21; i += 1) {
      const d = String(i).padStart(2, '0');
      richDays.push({ date: `2026-07-${d}`, totalMinutes: 60 });
    }
    storage.setItem(
      PRACTICE_DAYS_STORAGE_KEY,
      JSON.stringify({ days: richDays })
    );
    const high = resolveMustardSeedSeal(storage);
    assert.ok(high.score >= 21);
    assert.equal(high.unlocked, true);
    assert.equal(high.shouldAutoReveal, true);

    markMustardSeedSealRevealed(storage, { scoreAtReveal: high.score });
    const afterFirst = resolveMustardSeedSeal(storage);
    assert.equal(afterFirst.revealed, true);
    assert.equal(afterFirst.nextCase?.id, MUSTARD_SEED_SEAL_CASE_HERO);
    assert.equal(afterFirst.shouldAutoReveal, true);
    assert.equal(readMustardSeedSealState(storage).revealed, true);
    assert.deepEqual(afterFirst.revealedCaseIds, [
      MUSTARD_SEED_SEAL_CASE_SUMERU
    ]);

    markMustardSeedSealRevealed(storage, {
      caseId: MUSTARD_SEED_SEAL_CASE_HERO
    });
    const afterSecond = resolveMustardSeedSeal(storage);
    assert.equal(afterSecond.shouldAutoReveal, true);
    assert.equal(afterSecond.nextCase?.id, MUSTARD_SEED_SEAL_CASE_NO_TRACE);
    assert.deepEqual(afterSecond.revealedCaseIds, [
      MUSTARD_SEED_SEAL_CASE_SUMERU,
      MUSTARD_SEED_SEAL_CASE_HERO
    ]);

    markMustardSeedSealRevealed(storage, {
      caseId: MUSTARD_SEED_SEAL_CASE_NO_TRACE
    });
    const afterThird = resolveMustardSeedSeal(storage);
    assert.equal(afterThird.shouldAutoReveal, true);
    assert.equal(afterThird.nextCase?.id, MUSTARD_SEED_SEAL_CASE_HUNDRED_FOOT_POLE);

    markMustardSeedSealRevealed(storage, {
      caseId: MUSTARD_SEED_SEAL_CASE_HUNDRED_FOOT_POLE
    });
    const afterFourth = resolveMustardSeedSeal(storage);
    assert.equal(afterFourth.shouldAutoReveal, true);
    assert.equal(
      afterFourth.nextCase?.id,
      MUSTARD_SEED_SEAL_CASE_GOOD_SEASON_ON_EARTH
    );

    markMustardSeedSealRevealed(storage, {
      caseId: MUSTARD_SEED_SEAL_CASE_GOOD_SEASON_ON_EARTH
    });
    const afterAll = resolveMustardSeedSeal(storage);
    assert.equal(afterAll.shouldAutoReveal, false);
    assert.equal(afterAll.nextCase, null);
    assert.deepEqual(afterAll.revealedCaseIds, [
      MUSTARD_SEED_SEAL_CASE_SUMERU,
      MUSTARD_SEED_SEAL_CASE_HERO,
      MUSTARD_SEED_SEAL_CASE_NO_TRACE,
      MUSTARD_SEED_SEAL_CASE_HUNDRED_FOOT_POLE,
      MUSTARD_SEED_SEAL_CASE_GOOD_SEASON_ON_EARTH
    ]);

    clearMustardSeedSealState(storage);
    assert.equal(storage.getItem(MUSTARD_SEED_SEAL_STORAGE_KEY), null);
  });

  it('ja archive seal without poemJa prefers English over Chinese', () => {
    const entry = getMemorialSealEntry('ca-04-empty-room');
    const withoutJa = { ...memorialSealEntryToVerseCase(entry), poemJa: [] };
    const { primary, secondary } = resolveMustardSeedPoemPresentation(
      withoutJa,
      'ja'
    );
    assert.ok(primary.length > 0);
    assert.deepEqual(secondary, []);
  });

  it('ja archive seal with poemJa uses Japanese primary and English secondary', () => {
    const entry = getMemorialSealEntry('ca-03-morning-field');
    assert.ok(entry?.poemJa?.length);
    const verse = memorialSealEntryToVerseCase(entry);
    const { primary, secondary } = resolveMustardSeedPoemPresentation(verse, 'ja');
    assert.ok(primary.join('\n').includes('菊'));
    assert.deepEqual(secondary, verse.poemEn);
  });
});
