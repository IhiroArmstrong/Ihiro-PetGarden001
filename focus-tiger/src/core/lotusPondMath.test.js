/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  resetGrowthMetricsConfigOverlayForTests,
  setGrowthMetricsConfigOverlay
} from './growthMetricsConfigOverlay.js';
import {
  LOTUS_POND_FIRST_BLOOM_MINUTES,
  LOTUS_POND_RING_CAPACITY,
  LOTUS_POND_SPIRAL,
  LOTUS_POND_SPIRAL_WIDE,
  bloomCountForMinutes,
  minutesToSeedQaBloomCount,
  newBloomIndices,
  spiralForViewportWidth,
  spiralSlotForBloomIndex,
  thresholdMinutesForBloom,
  LOTUS_CRYSTAL_RING_STEP_MINUTES,
  LOTUS_POND_FULL_RING_MINUTES,
  crystallizedRingCount,
  crystallizedRingProgress,
  lotusCrystalRingStepMinutes,
  lotusFullRingMinutes
} from './lotusPondMath.js';

afterEach(() => {
  resetGrowthMetricsConfigOverlayForTests();
});

describe('lotusPondMath thresholds', () => {
  it('first bloom is 25 minutes (一炷香) and early steps stay 25', () => {
    assert.equal(thresholdMinutesForBloom(1), 25);
    assert.equal(thresholdMinutesForBloom(2), 50);
    assert.equal(thresholdMinutesForBloom(3), 75);
    assert.equal(thresholdMinutesForBloom(4), 100);
    assert.equal(thresholdMinutesForBloom(5), 125);
  });

  it('later blooms use the longer step through the ring cap', () => {
    assert.equal(thresholdMinutesForBloom(6), 170);
    assert.equal(thresholdMinutesForBloom(12), 440);
    assert.equal(thresholdMinutesForBloom(13), 485);
    assert.equal(thresholdMinutesForBloom(14), 530);
    assert.equal(thresholdMinutesForBloom(15), 575);
    assert.equal(thresholdMinutesForBloom(16), 575);
  });

  it('visible count caps at 15 even when minutes keep growing', () => {
    assert.equal(bloomCountForMinutes(0), 0);
    assert.equal(bloomCountForMinutes(24), 0);
    assert.equal(bloomCountForMinutes(25), 1);
    assert.equal(bloomCountForMinutes(49), 1);
    assert.equal(bloomCountForMinutes(50), 2);
    assert.equal(bloomCountForMinutes(439), 11);
    assert.equal(bloomCountForMinutes(440), 12);
    assert.equal(bloomCountForMinutes(484), 12);
    assert.equal(bloomCountForMinutes(485), 13);
    assert.equal(bloomCountForMinutes(530), 14);
    assert.equal(bloomCountForMinutes(574), 14);
    assert.equal(bloomCountForMinutes(575), 15);
    assert.equal(bloomCountForMinutes(10_000), 15);
  });

  it('newBloomIndices is the 0-based half-open range, capped', () => {
    assert.deepEqual(newBloomIndices(0, 1), [0]);
    assert.deepEqual(newBloomIndices(11, 12), [11]);
    assert.deepEqual(newBloomIndices(12, 15), [12, 13, 14]);
    assert.deepEqual(newBloomIndices(15, 15), []);
    assert.deepEqual(newBloomIndices(15, 20), []);
    assert.deepEqual(newBloomIndices(9, 12), [9, 10, 11]);
  });
});

describe('lotusPondMath QA seed minutes', () => {
  it('seeds just below the next threshold so a 1-minute sit can birth', () => {
    assert.equal(minutesToSeedQaBloomCount(0), 24);
    assert.equal(bloomCountForMinutes(24), 0);
    assert.equal(minutesToSeedQaBloomCount(1), 49);
    assert.equal(bloomCountForMinutes(49), 1);
    assert.equal(minutesToSeedQaBloomCount(11), 439);
    assert.equal(bloomCountForMinutes(439), 11);
    assert.equal(minutesToSeedQaBloomCount(12), 484);
    assert.equal(bloomCountForMinutes(minutesToSeedQaBloomCount(12)), 12);
    assert.equal(
      minutesToSeedQaBloomCount(15),
      thresholdMinutesForBloom(LOTUS_POND_RING_CAPACITY)
    );
    assert.equal(bloomCountForMinutes(minutesToSeedQaBloomCount(15)), 15);
  });

  it('keeps first-bloom / ring constants as the documented initial values', () => {
    assert.equal(LOTUS_POND_FIRST_BLOOM_MINUTES, 25);
    assert.equal(LOTUS_POND_RING_CAPACITY, 15);
  });
});

describe('lotusPondMath spiral slots', () => {
  it('first bloom sits left of Yin, not down the cushion axis', () => {
    const first = spiralSlotForBloomIndex(0);
    const { originLeftPct, originBottomPct } = LOTUS_POND_SPIRAL;
    assert.ok(
      first.leftPct < originLeftPct - 10,
      `first bloom should be left of Yin (leftPct=${first.leftPct})`
    );
    const underCushion =
      Math.abs(first.leftPct - originLeftPct) < 8 &&
      first.bottomPct < originBottomPct - 6;
    assert.equal(
      underCushion,
      false,
      `first bloom must not sit under the cushion (left=${first.leftPct}, bottom=${first.bottomPct})`
    );
  });

  it('early blooms stay on the ring beside Yin, not on the robe center', () => {
    const second = spiralSlotForBloomIndex(1);
    const third = spiralSlotForBloomIndex(2);
    const { originLeftPct, originBottomPct } = LOTUS_POND_SPIRAL;
    for (const slot of [second, third]) {
      const onRobe =
        Math.abs(slot.leftPct - originLeftPct) < 12 &&
        slot.bottomPct > originBottomPct + 6;
      assert.equal(
        onRobe,
        false,
        `bloom ${slot.index} must not sit on Yin (left=${slot.leftPct}, bottom=${slot.bottomPct})`
      );
    }
    assert.ok(second.leftPct < originLeftPct, 'second bloom stays left of center');
    assert.ok(third.leftPct < originLeftPct, 'third bloom stays left of center');
  });

  it('full ring avoids the upper-center robe slot', () => {
    const slots = Array.from({ length: 12 }, (_, i) =>
      spiralSlotForBloomIndex(i)
    );
    const { originLeftPct, originBottomPct } = LOTUS_POND_SPIRAL;
    for (const slot of slots) {
      const onRobe =
        Math.abs(slot.leftPct - originLeftPct) < 12 &&
        slot.bottomPct > originBottomPct + 6;
      assert.equal(onRobe, false, `slot ${slot.index} on robe center`);
    }
  });

  it('full ring clears bottom-center Sit dock on 375 (no bloom over three balls)', () => {
    const slots = Array.from({ length: 12 }, (_, i) =>
      spiralSlotForBloomIndex(i)
    );
    const { originLeftPct, originBottomPct } = LOTUS_POND_SPIRAL;
    for (const slot of slots) {
      const onSitDock =
        Math.abs(slot.leftPct - originLeftPct) < 14 &&
        slot.bottomPct <= originBottomPct - 12;
      assert.equal(onSitDock, false, `slot ${slot.index} blocks Sit dock`);
    }
  });

  // Retired Idle spiral (blooms now live in the Where you are row). With cap 15 the
  // 12-angle table no longer applies, so equal spacing puts index 3 at leftPct 67.
  it('fourth bloom (index 3) sits on the right, not bottom center', () => {
    const slot = spiralSlotForBloomIndex(3);
    const { originLeftPct } = LOTUS_POND_SPIRAL;
    assert.ok(
      slot.leftPct > originLeftPct + 14,
      `fourth bloom should be on the right (leftPct=${slot.leftPct})`
    );
    assert.ok(
      Math.abs(slot.leftPct - originLeftPct) > 14,
      'fourth bloom must not sit on bottom-center axis'
    );
  });

  it('12 slots share one width and stay distinct (no shrinking / crowding)', () => {
    const slots = Array.from({ length: 12 }, (_, i) =>
      spiralSlotForBloomIndex(i)
    );
    const widths = new Set(slots.map((s) => s.widthCss));
    assert.equal(widths.size, 1);
    for (let i = 0; i < slots.length; i += 1) {
      for (let j = i + 1; j < slots.length; j += 1) {
        const dx = slots[i].leftPct - slots[j].leftPct;
        const dy = slots[i].bottomPct - slots[j].bottomPct;
        assert.ok(
          dx * dx + dy * dy > 1,
          `slots ${i} and ${j} too close`
        );
      }
    }
  });

  it('wide spiral is farther from origin than the narrow ring', () => {
    assert.equal(spiralForViewportWidth(375), LOTUS_POND_SPIRAL);
    assert.equal(spiralForViewportWidth(480), LOTUS_POND_SPIRAL_WIDE);
    assert.ok(LOTUS_POND_SPIRAL_WIDE.rInnerPct > LOTUS_POND_SPIRAL.rInnerPct);
    assert.ok(LOTUS_POND_SPIRAL_WIDE.rOuterPct > LOTUS_POND_SPIRAL.rOuterPct);
  });

  it('wide first bloom also sits left of Yin, not down the cushion axis', () => {
    const first = spiralSlotForBloomIndex(0, LOTUS_POND_SPIRAL_WIDE);
    const { originLeftPct, originBottomPct } = LOTUS_POND_SPIRAL_WIDE;
    assert.ok(
      first.leftPct < originLeftPct - 10,
      `wide first bloom should be left of Yin (leftPct=${first.leftPct})`
    );
    const underCushion =
      Math.abs(first.leftPct - originLeftPct) < 8 &&
      first.bottomPct < originBottomPct - 6;
    assert.equal(
      underCushion,
      false,
      `wide first bloom must not sit under the cushion (left=${first.leftPct}, bottom=${first.bottomPct})`
    );
  });
});

describe('lotusPondMath remote overlay', () => {
  it('uses growth-metrics overlay when lotus stair coefficients differ from freeze', () => {
    setGrowthMetricsConfigOverlay({
      schemaVersion: 1,
      dailyScoreCapMinutes: 180,
      lotusFirstBloomMinutes: 20,
      lotusEarlyStepMinutes: 20,
      lotusEarlyBloomLast: 4,
      lotusLaterStepMinutes: 40,
      lotusRingCapacity: 10
    });
    assert.equal(thresholdMinutesForBloom(1), 20);
    assert.equal(thresholdMinutesForBloom(2), 40);
    assert.equal(thresholdMinutesForBloom(5), 120);
    assert.equal(bloomCountForMinutes(19), 0);
    assert.equal(bloomCountForMinutes(20), 1);
    assert.equal(bloomCountForMinutes(39), 1);
    assert.equal(bloomCountForMinutes(40), 2);
  });
});

describe('lotusPondMath Slice B crystallized rings (T123)', () => {
  it('derives the full-ring threshold and step from the 15th bloom threshold (575), no second magic number', () => {
    assert.equal(LOTUS_POND_RING_CAPACITY, 15);
    assert.equal(thresholdMinutesForBloom(15), 575);
    assert.equal(lotusFullRingMinutes(), thresholdMinutesForBloom(15));
    assert.equal(lotusCrystalRingStepMinutes(), thresholdMinutesForBloom(15));
    assert.equal(LOTUS_POND_FULL_RING_MINUTES, 575);
    assert.equal(LOTUS_CRYSTAL_RING_STEP_MINUTES, 575);
  });

  it('counts rings: 0..574 → 0, 575..1149 → 0, 1150 → 1, 1725 → 2', () => {
    for (const m of [0, 1, 574, 575, 576, 1149]) {
      assert.equal(crystallizedRingCount(m), 0, String(m));
    }
    assert.equal(crystallizedRingCount(1150), 1);
    assert.equal(crystallizedRingCount(1724), 1);
    assert.equal(crystallizedRingCount(1725), 2);
    assert.equal(crystallizedRingCount(575 + 575 * 7), 7);
  });

  it('returns 0 for negative, NaN, non-finite and non-numeric input', () => {
    for (const bad of [-1, -5750, NaN, Infinity, -Infinity, undefined, null, 'abc', {}]) {
      assert.equal(crystallizedRingCount(bad), 0, String(bad));
      const p = crystallizedRingProgress(bad);
      assert.equal(p.unlocked, false, String(bad));
      assert.equal(p.ringCount, 0, String(bad));
    }
  });

  it('progress before the pond is full stays locked and counts down to the first ring', () => {
    assert.deepEqual(crystallizedRingProgress(0), {
      unlocked: false,
      ringCount: 0,
      fullRingMinutes: 575,
      stepMinutes: 575,
      minutesIntoCurrentRing: 0,
      minutesRemainingForNextRing: 1150,
      progressRatio: 0
    });
    const p = crystallizedRingProgress(574);
    assert.equal(p.unlocked, false);
    assert.equal(p.minutesRemainingForNextRing, 576);
  });

  it('progress after the pond is full tracks the next ring', () => {
    const at575 = crystallizedRingProgress(575);
    assert.equal(at575.unlocked, true);
    assert.equal(at575.ringCount, 0);
    assert.equal(at575.minutesIntoCurrentRing, 0);
    assert.equal(at575.minutesRemainingForNextRing, 575);

    const mid = crystallizedRingProgress(800);
    assert.equal(mid.unlocked, true);
    assert.equal(mid.ringCount, 0);
    assert.equal(mid.minutesIntoCurrentRing, 225);
    assert.equal(mid.minutesRemainingForNextRing, 350);
    assert.ok(Math.abs(mid.progressRatio - 225 / 575) < 1e-12);

    const at1149 = crystallizedRingProgress(1149);
    assert.equal(at1149.ringCount, 0);
    assert.equal(at1149.minutesIntoCurrentRing, 574);
    assert.equal(at1149.minutesRemainingForNextRing, 1);

    const at1150 = crystallizedRingProgress(1150);
    assert.equal(at1150.ringCount, 1);
    assert.equal(at1150.minutesIntoCurrentRing, 0);
    assert.equal(at1150.minutesRemainingForNextRing, 575);
    assert.equal(at1150.progressRatio, 0);

    const at1725 = crystallizedRingProgress(1725);
    assert.equal(at1725.ringCount, 2);
    assert.equal(at1725.minutesIntoCurrentRing, 0);
  });
});
