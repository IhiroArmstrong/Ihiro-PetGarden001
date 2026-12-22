/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 11 — direct unit tests for
 * src/core/seasonal/seasonalClock.js (seasonal theme clock helpers:
 * ?mockDate= QA override + language→region sniff; home seasonal chrome).
 *
 * Previously only reached indirectly via seasonalTheme.test.js
 * (lines 89.47% / branches 33.33% / functions 75%): the parse catch path,
 * dateFromMockIso and sniffRegionFromLanguage were never executed directly.
 * Pure node:test, no DOM.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  parseMockDateIso,
  dateFromMockIso,
  resolveSeasonalNow,
  sniffRegionFromLanguage
} from './seasonalClock.js';

describe('parseMockDateIso', () => {
  it('reads mockDate from a query string with or without the leading ?', () => {
    assert.equal(parseMockDateIso('?mockDate=2026-12-25'), '2026-12-25');
    assert.equal(parseMockDateIso('mockDate=2026-12-25'), '2026-12-25');
    assert.equal(parseMockDateIso('?product=1&mockDate=2026-10-31&x=2'), '2026-10-31');
  });

  it('returns null when mockDate is missing, empty or not YYYY-MM-DD', () => {
    for (const s of ['', '?', '?product=1', '?mockDate=', '?mockDate=2026-1-2', '?mockDate=2026/12/25', '?mockDate=20261225', '?mockDate=2026-12-25T00:00', '?MockDate=2026-12-25']) {
      assert.equal(parseMockDateIso(s), null, s);
    }
  });

  it('tolerates non-string inputs that stringify harmlessly', () => {
    assert.equal(parseMockDateIso(undefined), null);
    assert.equal(parseMockDateIso(null), null);
    assert.equal(parseMockDateIso(123), null);
    assert.equal(parseMockDateIso(Symbol('mockDate=2026-12-25')), null);
  });

  it('returns null when URLSearchParams construction throws (catch path)', () => {
    const Original = globalThis.URLSearchParams;
    globalThis.URLSearchParams = class {
      constructor() {
        throw new Error('forced');
      }
    };
    try {
      assert.equal(parseMockDateIso('?mockDate=2026-12-25'), null);
    } finally {
      globalThis.URLSearchParams = Original;
    }
    assert.equal(parseMockDateIso('?mockDate=2026-12-25'), '2026-12-25');
  });

  it('is idempotent for the same search string', () => {
    const s = '?mockDate=2027-01-01';
    assert.equal(parseMockDateIso(s), parseMockDateIso(s));
  });
});

describe('dateFromMockIso', () => {
  it('builds 17:00Z on the given day', () => {
    const d = dateFromMockIso('2026-12-25');
    assert.ok(d instanceof Date);
    assert.equal(d.toISOString(), '2026-12-25T17:00:00.000Z');
  });

  it('returns null for missing or malformed input', () => {
    for (const v of ['', null, undefined, '2026-1-1', 'yesterday', '2026-12-25 ', 20261225]) {
      assert.equal(dateFromMockIso(v), null, String(v));
    }
  });

  it('returns null for an out-of-range month that yields an Invalid Date', () => {
    assert.equal(dateFromMockIso('2026-13-01'), null);
    assert.equal(dateFromMockIso('2026-00-10'), null);
  });

  it('documents that an out-of-range day rolls over instead of failing', () => {
    // Current behaviour: JS Date normalises 2026-02-30 → 2026-03-02.
    assert.equal(dateFromMockIso('2026-02-30').toISOString(), '2026-03-02T17:00:00.000Z');
  });
});

describe('resolveSeasonalNow', () => {
  const fallback = new Date('2020-06-15T01:02:03.000Z');

  it('uses the mock date when present and valid', () => {
    assert.equal(resolveSeasonalNow('?mockDate=2026-12-25', fallback).toISOString(), '2026-12-25T17:00:00.000Z');
  });

  it('returns the fallback when no mock date is present', () => {
    assert.equal(resolveSeasonalNow('', fallback), fallback);
    assert.equal(resolveSeasonalNow('?product=1', fallback), fallback);
    assert.equal(resolveSeasonalNow(undefined, fallback), fallback);
  });

  it('returns the fallback when the mock date parses but is an invalid calendar date', () => {
    assert.equal(resolveSeasonalNow('?mockDate=2026-13-01', fallback), fallback);
  });

  it('defaults to the current time when no fallback is given', () => {
    const before = Date.now();
    const d = resolveSeasonalNow('');
    const after = Date.now();
    assert.ok(d instanceof Date);
    assert.ok(d.getTime() >= before && d.getTime() <= after);
  });
});

describe('sniffRegionFromLanguage', () => {
  it('extracts the uppercased region subtag for - and _ separators', () => {
    assert.equal(sniffRegionFromLanguage('en-US'), 'US');
    assert.equal(sniffRegionFromLanguage('ja-JP'), 'JP');
    assert.equal(sniffRegionFromLanguage('ja_jp'), 'JP');
    assert.equal(sniffRegionFromLanguage('en-gb'), 'GB');
    assert.equal(sniffRegionFromLanguage('zh-Hans-CN'), 'CN');
  });

  it('returns null when there is no trailing two-letter region', () => {
    for (const v of ['en', 'ja', '', 'en-US-x', 'en-419', 'en-U', 'en-U1']) {
      assert.equal(sniffRegionFromLanguage(v), null, v);
    }
  });

  it('returns null for missing or non-string inputs', () => {
    assert.equal(sniffRegionFromLanguage(), null);
    assert.equal(sniffRegionFromLanguage(undefined), null);
    assert.equal(sniffRegionFromLanguage(null), null);
    assert.equal(sniffRegionFromLanguage(5), null);
  });
});
