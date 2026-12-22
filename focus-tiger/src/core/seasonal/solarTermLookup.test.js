/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// First-pack core coverage Wave 12 · seasonal/solarTermLookup.js
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  SOLAR_TERM_DATES_BY_YEAR,
  lookupSolarTermDate,
  solarTermLookupMaxYear
} from './solarTermLookup.js';

const TERMS = ['chunfen', 'xiazhi', 'qiufen', 'dongzhi'];
const YEARS = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036];

describe('solarTermLookup · table shape', () => {
  it('contains exactly the four solar terms', () => {
    assert.deepEqual(Object.keys(SOLAR_TERM_DATES_BY_YEAR).sort(), [...TERMS].sort());
  });

  it('is deeply frozen (table and each term row)', () => {
    assert.ok(Object.isFrozen(SOLAR_TERM_DATES_BY_YEAR));
    for (const t of TERMS) assert.ok(Object.isFrozen(SOLAR_TERM_DATES_BY_YEAR[t]), t);
  });

  it('every term covers 2026–2036 with no gaps (11 years ≥ 10y runway)', () => {
    for (const t of TERMS) {
      assert.deepEqual(
        Object.keys(SOLAR_TERM_DATES_BY_YEAR[t]).map(Number).sort((a, b) => a - b),
        YEARS,
        t
      );
    }
  });

  it('every date is ISO YYYY-MM-DD, carries its own year, and falls in the expected month', () => {
    const month = { chunfen: '03', xiazhi: '06', qiufen: '09', dongzhi: '12' };
    for (const t of TERMS) {
      for (const y of YEARS) {
        const iso = SOLAR_TERM_DATES_BY_YEAR[t][y];
        assert.match(iso, /^\d{4}-\d{2}-\d{2}$/, t + ' ' + y);
        assert.equal(iso.slice(0, 4), String(y));
        assert.equal(iso.slice(5, 7), month[t], t + ' ' + y);
        const d = new Date(iso + 'T00:00:00Z');
        assert.equal(d.toISOString().slice(0, 10), iso, 'real calendar date ' + iso);
      }
    }
  });

  it('pins known anchor dates', () => {
    assert.equal(SOLAR_TERM_DATES_BY_YEAR.chunfen[2026], '2026-03-20');
    assert.equal(SOLAR_TERM_DATES_BY_YEAR.xiazhi[2026], '2026-06-21');
    assert.equal(SOLAR_TERM_DATES_BY_YEAR.qiufen[2028], '2028-09-22');
    assert.equal(SOLAR_TERM_DATES_BY_YEAR.dongzhi[2027], '2027-12-22');
    assert.equal(SOLAR_TERM_DATES_BY_YEAR.dongzhi[2036], '2036-12-21');
  });
});

describe('lookupSolarTermDate', () => {
  it('returns the table date for every term × year', () => {
    for (const t of TERMS) {
      for (const y of YEARS) {
        assert.equal(lookupSolarTermDate(t, y), SOLAR_TERM_DATES_BY_YEAR[t][y]);
      }
    }
  });

  it('accepts a numeric-string year (object key coercion)', () => {
    assert.equal(lookupSolarTermDate('chunfen', '2026'), '2026-03-20');
  });

  it('missing year → null (no guess)', () => {
    for (const y of [2025, 2037, 1999, 2100]) {
      for (const t of TERMS) assert.equal(lookupSolarTermDate(t, y), null);
    }
  });

  it('invalid year values → null', () => {
    for (const y of [NaN, undefined, null, Infinity, 2026.5, {}, []]) {
      assert.equal(lookupSolarTermDate('xiazhi', y), null, String(y));
    }
  });

  it('unknown / malformed term ids → null', () => {
    for (const t of ['', 'lichun', 'CHUNFEN', 'chunfen ', '春分', null, undefined, 42, {}, []]) {
      assert.equal(lookupSolarTermDate(t, 2026), null, String(t));
    }
  });

  it('prototype key names are not treated as terms', () => {
    for (const t of ['toString', 'constructor', '__proto__', 'hasOwnProperty', 'valueOf']) {
      assert.equal(lookupSolarTermDate(t, 2026), null, t);
    }
  });

  it('is deterministic across repeated calls', () => {
    const a = lookupSolarTermDate('qiufen', 2032);
    const b = lookupSolarTermDate('qiufen', 2032);
    assert.equal(a, b);
    assert.equal(a, '2032-09-22');
  });
});

describe('solarTermLookupMaxYear', () => {
  it('returns 2036 (farthest year in any row)', () => {
    assert.equal(solarTermLookupMaxYear(), 2036);
  });

  it('equals the max year actually present across rows', () => {
    let max = 0;
    for (const t of Object.keys(SOLAR_TERM_DATES_BY_YEAR)) {
      for (const y of Object.keys(SOLAR_TERM_DATES_BY_YEAR[t]).map(Number)) max = Math.max(max, y);
    }
    assert.equal(solarTermLookupMaxYear(), max);
  });

  it('does not mutate the table', () => {
    const before = JSON.stringify(SOLAR_TERM_DATES_BY_YEAR);
    solarTermLookupMaxYear();
    lookupSolarTermDate('dongzhi', 2030);
    assert.equal(JSON.stringify(SOLAR_TERM_DATES_BY_YEAR), before);
  });
});
