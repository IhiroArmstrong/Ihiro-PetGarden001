/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// First-pack core coverage Wave 12 · seasonal/seasonalCopyPools.js
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { isSeasonalCopyPoolOk, pickSeasonalLineForDay } from './seasonalCopyPools.js';
import { CHRISTMAS_CORPUS, pickChristmasLineForDay } from './christmasCorpus.js';
import { HALLOWEEN_CORPUS, pickHalloweenLineForDay } from './halloweenCorpus.js';
import { NEW_YEAR_CORPUS, pickNewYearLineForDay } from './newYearCorpus.js';
import { THANKSGIVING_CORPUS, pickThanksgivingLineForDay } from './thanksgivingCorpus.js';

const POOLS = [
  ['christmas', CHRISTMAS_CORPUS, pickChristmasLineForDay, '2026-12-24'],
  ['halloween', HALLOWEEN_CORPUS, pickHalloweenLineForDay, '2026-10-31'],
  ['thanksgiving', THANKSGIVING_CORPUS, pickThanksgivingLineForDay, '2026-11-26'],
  ['new-year', NEW_YEAR_CORPUS, pickNewYearLineForDay, '2026-12-31']
];

describe('isSeasonalCopyPoolOk', () => {
  it('returns true when no pool is configured (nullish / empty id)', () => {
    for (const id of [null, undefined, '']) assert.equal(isSeasonalCopyPoolOk(id), true, String(id));
  });

  it('returns true for each registered pool whose corpus is reviewed ok', () => {
    for (const [id] of POOLS) assert.equal(isSeasonalCopyPoolOk(id), true, id);
  });

  it('returns false for unknown ids', () => {
    for (const id of ['easter', 'CHRISTMAS', 'christmas ', 'new_year', 'newyear']) {
      assert.equal(isSeasonalCopyPoolOk(id), false, id);
    }
  });

  it('falsy non-string ids behave like no pool (0 / false / [])', () => {
    for (const id of [0, false, []]) assert.equal(isSeasonalCopyPoolOk(id), true, String(id));
  });

  it('truthy non-string ids are stringified and treated as unknown', () => {
    for (const id of [1, {}, true]) assert.equal(isSeasonalCopyPoolOk(id), false, String(id));
  });

  it('returns a strict boolean', () => {
    for (const id of [null, 'christmas', 'nope']) assert.equal(typeof isSeasonalCopyPoolOk(id), 'boolean');
  });
});

describe('pickSeasonalLineForDay', () => {
  it('returns null when no pool is configured', () => {
    for (const id of [null, undefined, '', 0]) {
      assert.equal(pickSeasonalLineForDay(id, '2026-12-24'), null, String(id));
    }
  });

  it('delegates to the matching corpus picker for each registered pool', () => {
    for (const [id, corpus, pick, day] of POOLS) {
      const line = pickSeasonalLineForDay(id, day);
      assert.equal(line, pick(day), id);
      assert.ok(corpus.includes(line), id);
    }
  });

  it('is stable for the same pool and day, and varies across days', () => {
    for (const [id] of POOLS) {
      assert.equal(pickSeasonalLineForDay(id, '2026-12-10'), pickSeasonalLineForDay(id, '2026-12-10'));
      const seen = new Set();
      for (let d = 1; d <= 28; d++) {
        seen.add(pickSeasonalLineForDay(id, '2026-12-' + String(d).padStart(2, '0')).id);
      }
      assert.ok(seen.size > 1, id + ' should rotate');
    }
  });

  it('returns null for unknown ids', () => {
    for (const id of ['easter', 'CHRISTMAS', 'new_year', 1, {}]) {
      assert.equal(pickSeasonalLineForDay(id, '2026-12-24'), null, String(id));
    }
  });

  it('passes nullish dayIso through to the corpus picker', () => {
    assert.equal(pickSeasonalLineForDay('christmas', null), pickChristmasLineForDay(null));
    assert.equal(pickSeasonalLineForDay('halloween', undefined), pickHalloweenLineForDay(undefined));
  });
});

describe('seasonalCopyPools · prototype-key observation (current behavior)', () => {
  // Wave 11 recorded that prototype key names resolve to Object.prototype members
  // and throw TypeError instead of returning false / null. Locked here as-is.
  it('prototype key ids throw TypeError in both functions', () => {
    for (const id of ['toString', 'constructor', '__proto__', 'hasOwnProperty', 'valueOf']) {
      assert.throws(() => isSeasonalCopyPoolOk(id), TypeError, id);
      assert.throws(() => pickSeasonalLineForDay(id, '2026-12-24'), TypeError, id);
    }
  });
});
