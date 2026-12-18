/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-Y regression: corrupted (non-numeric / non-finite) persisted day counters
// must be normalized before arithmetic so '+=' never string-concatenates.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GRANT_KIND, computeFocusCoinsGrant } from './focusCoinsLedger.js';

const timed = { kind: GRANT_KIND.TIMED, reachedTarget: true, companionMode: 'stay', durationMinutes: 60 };
const COUNTERS = ['durationGranted', 'honestyGranted', 'ritualGranted', 'echoGranted', 'activeRecoverCount'];

function assertNumericDay(day) {
  for (const k of COUNTERS) {
    assert.equal(typeof day[k], 'number', `${k} should be a number, got ${JSON.stringify(day[k])}`);
    assert.ok(Number.isFinite(day[k]) && day[k] >= 0, `${k} should be finite non-negative`);
  }
}

describe('computeFocusCoinsGrant corrupted day counters', () => {
  it('string durationGranted does not concatenate and does not lock the daily cap', () => {
    let day = { durationGranted: '0' };
    const first = computeFocusCoinsGrant(timed, day, {}, {});
    assert.equal(first.points, 12);
    assertNumericDay(first.nextDay);
    day = first.nextDay;
    const second = computeFocusCoinsGrant(timed, day, {}, {});
    assert.equal(second.reason, 'ok');
    assert.equal(second.nextDay.durationGranted, 24);
  });

  it('non-numeric garbage counters are normalized to numbers', () => {
    const r = computeFocusCoinsGrant(timed, { durationGranted: 'abc', honestyGranted: {}, ritualGranted: [1] }, {}, {});
    assertNumericDay(r.nextDay);
  });

  it('Infinity counters are normalized', () => {
    const r = computeFocusCoinsGrant({ kind: GRANT_KIND.ARRIVE }, { durationGranted: Infinity, ritualGranted: Infinity }, {}, {});
    assertNumericDay(r.nextDay);
  });

  it('string activeRecoverCount increments numerically', () => {
    const r = computeFocusCoinsGrant({ kind: GRANT_KIND.ACTIVE_RECOVER }, { activeRecoverCount: '1' }, {}, {});
    assert.equal(r.nextDay.activeRecoverCount, 2);
  });

  it('normal numeric day state is unchanged in behavior', () => {
    const r = computeFocusCoinsGrant(timed, { durationGranted: 12 }, {}, {});
    assert.equal(r.points, 12);
    assert.equal(r.nextDay.durationGranted, 24);
    const capped = computeFocusCoinsGrant(timed, { durationGranted: 36 }, {}, {});
    assert.equal(capped.reason, 'daily-cap');
  });
});
