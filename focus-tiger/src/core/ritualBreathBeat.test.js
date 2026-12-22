/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 6 — direct unit tests for
 * `ritualBreathBeat.js` (UJ-11 清晨 / 收工 / 情绪复位仪式：RitualFlow 呼吸步骤；
 * 兼 UJ-01 Arrival 呼吸、UJ-09 短呼吸复位).
 *
 * `RitualFlowUI` imports the inhale/exhale beat helpers only through this
 * shared module, so the re-export must stay identical to `MicroRitual.js`
 * and keep the same phase semantics (2.5 s inhale / 2.5 s exhale).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import * as ritualBreathBeat from './ritualBreathBeat.js';
import * as microRitual from './MicroRitual.js';

const {
  MICRO_RITUAL_BREATH_PHASE_MS,
  isInhalePhase,
  shouldCompleteMicroRitualByWallClock
} = ritualBreathBeat;

describe('ritualBreathBeat re-export contract', () => {
  it('exports exactly the three shared breath helpers', () => {
    assert.deepEqual(Object.keys(ritualBreathBeat).sort(), [
      'MICRO_RITUAL_BREATH_PHASE_MS',
      'isInhalePhase',
      'shouldCompleteMicroRitualByWallClock'
    ]);
  });

  it('re-exports the same function objects as MicroRitual (no divergent copy)', () => {
    assert.equal(ritualBreathBeat.isInhalePhase, microRitual.isInhalePhase);
    assert.equal(
      ritualBreathBeat.shouldCompleteMicroRitualByWallClock,
      microRitual.shouldCompleteMicroRitualByWallClock
    );
    assert.equal(
      ritualBreathBeat.MICRO_RITUAL_BREATH_PHASE_MS,
      microRitual.MICRO_RITUAL_BREATH_PHASE_MS
    );
  });

  it('uses a 2.5 second breath phase', () => {
    assert.equal(MICRO_RITUAL_BREATH_PHASE_MS, 2500);
  });
});

describe('isInhalePhase through ritualBreathBeat', () => {
  it('starts on inhale at elapsed 0', () => {
    assert.equal(isInhalePhase(0), true);
  });

  it('stays on inhale until just before the first phase boundary', () => {
    assert.equal(isInhalePhase(MICRO_RITUAL_BREATH_PHASE_MS - 1), true);
  });

  it('switches to exhale exactly at the first phase boundary', () => {
    assert.equal(isInhalePhase(MICRO_RITUAL_BREATH_PHASE_MS), false);
  });

  it('stays on exhale until just before the second boundary', () => {
    assert.equal(isInhalePhase(2 * MICRO_RITUAL_BREATH_PHASE_MS - 1), false);
  });

  it('returns to inhale at the second boundary and alternates afterwards', () => {
    assert.equal(isInhalePhase(2 * MICRO_RITUAL_BREATH_PHASE_MS), true);
    assert.equal(isInhalePhase(3 * MICRO_RITUAL_BREATH_PHASE_MS + 10), false);
    assert.equal(isInhalePhase(4 * MICRO_RITUAL_BREATH_PHASE_MS + 10), true);
  });

  it('honours a custom phase length', () => {
    assert.equal(isInhalePhase(999, 1000), true);
    assert.equal(isInhalePhase(1000, 1000), false);
    assert.equal(isInhalePhase(2000, 1000), true);
  });

  it('clamps negative elapsed time to inhale', () => {
    assert.equal(isInhalePhase(-10_000), true);
  });

  it('treats non-numeric / NaN elapsed time as 0 (inhale)', () => {
    assert.equal(isInhalePhase(Number.NaN), true);
    assert.equal(isInhalePhase(undefined), true);
    assert.equal(isInhalePhase('abc'), true);
  });

  it('accepts numeric strings for elapsed time', () => {
    assert.equal(isInhalePhase('3000'), false);
  });

  it('falls back to the default phase for zero / NaN / non-numeric phase lengths', () => {
    assert.equal(isInhalePhase(2500, 0), false);
    assert.equal(isInhalePhase(2500, Number.NaN), false);
    assert.equal(isInhalePhase(2500, 'nope'), false);
    assert.equal(isInhalePhase(1000, 0), true);
  });

  it('clamps a negative phase length to 1 ms instead of the default (current behaviour)', () => {
    // Number(-5) is truthy, so the default is not used; Math.max(1, -5) => 1 ms phase.
    assert.equal(isInhalePhase(2500, -5), true);
    assert.equal(isInhalePhase(1, -5), false);
    assert.equal(isInhalePhase(2, -5), true);
  });

  it('never divides by zero for a sub-1 ms positive phase', () => {
    const v = isInhalePhase(10, 0.5);
    assert.equal(typeof v, 'boolean');
    // phase lengths below 1 ms are raised to 1 ms
    assert.equal(isInhalePhase(0.5, 0.5), true);
    assert.equal(isInhalePhase(1, 0.5), false);
  });
});

describe('shouldCompleteMicroRitualByWallClock through ritualBreathBeat', () => {
  it('is false before the duration elapses', () => {
    assert.equal(shouldCompleteMicroRitualByWallClock(1000, 5000, 5999), false);
  });

  it('is true exactly when the duration elapses', () => {
    assert.equal(shouldCompleteMicroRitualByWallClock(1000, 5000, 6000), true);
  });

  it('is true after the duration elapses', () => {
    assert.equal(shouldCompleteMicroRitualByWallClock(1000, 5000, 60_000), true);
  });

  it('is false for null or undefined start', () => {
    assert.equal(shouldCompleteMicroRitualByWallClock(null, 5000, 99_999), false);
    assert.equal(shouldCompleteMicroRitualByWallClock(undefined, 5000, 99_999), false);
  });

  it('is false for a non-finite start', () => {
    assert.equal(shouldCompleteMicroRitualByWallClock(Number.NaN, 5000, 99_999), false);
    assert.equal(shouldCompleteMicroRitualByWallClock(Infinity, 5000, 99_999), false);
  });

  it('is false for non-positive or non-numeric durations', () => {
    assert.equal(shouldCompleteMicroRitualByWallClock(0, 0, 99_999), false);
    assert.equal(shouldCompleteMicroRitualByWallClock(0, -1, 99_999), false);
    assert.equal(shouldCompleteMicroRitualByWallClock(0, Number.NaN, 99_999), false);
    assert.equal(shouldCompleteMicroRitualByWallClock(0, undefined, 99_999), false);
  });

  it('accepts numeric-string durations', () => {
    assert.equal(shouldCompleteMicroRitualByWallClock(0, '100', 100), true);
  });

  it('uses Date.now() when now is omitted', () => {
    assert.equal(shouldCompleteMicroRitualByWallClock(Date.now() - 10_000, 1000), true);
    assert.equal(shouldCompleteMicroRitualByWallClock(Date.now(), 60_000), false);
  });

  it('treats a start of 0 as a valid start', () => {
    assert.equal(shouldCompleteMicroRitualByWallClock(0, 100, 100), true);
  });
});
