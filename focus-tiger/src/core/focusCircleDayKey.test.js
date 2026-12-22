/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// First-pack core coverage wave 3 — focusCircleDayKey (UJ-26 Focus Circle local day key).

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getViewerTimeZone, toLocalDayKey } from './focusCircleDayKey.js';

const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
// 2026-12-21T16:30Z = 2026-12-22 00:30 in Asia/Shanghai / Tokyo.
const T = Date.UTC(2026, 11, 21, 16, 30);

describe('focusCircleDayKey · getViewerTimeZone', () => {
  it('returns a non-empty IANA-like string', () => {
    const tz = getViewerTimeZone();
    assert.equal(typeof tz, 'string');
    assert.ok(tz.length > 0);
  });

  it('matches Intl resolvedOptions when Intl works', () => {
    const expected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (typeof expected === 'string' && expected) {
      assert.equal(getViewerTimeZone(), expected);
    }
  });

  it('falls back to UTC when Intl throws', () => {
    const orig = Intl.DateTimeFormat;
    try {
      Intl.DateTimeFormat = function () {
        throw new Error('intl unavailable');
      };
      assert.equal(getViewerTimeZone(), 'UTC');
    } finally {
      Intl.DateTimeFormat = orig;
    }
  });

  it('falls back to UTC when resolved timeZone is empty or not a string', () => {
    const orig = Intl.DateTimeFormat;
    for (const bad of ['', undefined, 42, null]) {
      try {
        Intl.DateTimeFormat = function () {
          return { resolvedOptions: () => ({ timeZone: bad }) };
        };
        assert.equal(getViewerTimeZone(), 'UTC', String(bad));
      } finally {
        Intl.DateTimeFormat = orig;
      }
    }
  });
});

describe('focusCircleDayKey · toLocalDayKey local calendar', () => {
  it('uses the viewer local day, not the UTC day, across midnight boundaries', () => {
    assert.equal(toLocalDayKey(T, 'UTC'), '2026-12-21');
    assert.equal(toLocalDayKey(T, 'Asia/Shanghai'), '2026-12-22');
    assert.equal(toLocalDayKey(T, 'Asia/Tokyo'), '2026-12-22');
    assert.equal(toLocalDayKey(T, 'America/Los_Angeles'), '2026-12-21');
    assert.equal(toLocalDayKey(T, 'Pacific/Kiritimati'), '2026-12-22');
  });

  it('rolls the year in the viewer zone (Tokyo new year vs UTC still Dec 31)', () => {
    assert.equal(toLocalDayKey(Date.UTC(2026, 11, 31, 15, 0), 'Asia/Tokyo'), '2027-01-01');
    assert.equal(toLocalDayKey(Date.UTC(2026, 11, 31, 14, 59), 'Asia/Tokyo'), '2026-12-31');
  });

  it('can be the previous year west of UTC', () => {
    assert.equal(toLocalDayKey(Date.UTC(2026, 0, 1, 2, 0), 'America/Los_Angeles'), '2025-12-31');
  });

  it('handles half-hour offsets (Asia/Kolkata +05:30)', () => {
    assert.equal(toLocalDayKey(Date.UTC(2026, 5, 1, 18, 20), 'Asia/Kolkata'), '2026-06-01');
    assert.equal(toLocalDayKey(Date.UTC(2026, 5, 1, 18, 40), 'Asia/Kolkata'), '2026-06-02');
  });

  it('stays on the same local day across the US spring-forward DST jump', () => {
    // 2026-03-08 02:00 local jumps to 03:00 in America/New_York.
    assert.equal(toLocalDayKey(Date.UTC(2026, 2, 8, 6, 30), 'America/New_York'), '2026-03-08');
    assert.equal(toLocalDayKey(Date.UTC(2026, 2, 8, 7, 30), 'America/New_York'), '2026-03-08');
    assert.equal(toLocalDayKey(Date.UTC(2026, 2, 8, 4, 59), 'America/New_York'), '2026-03-07');
  });

  it('zero-pads month and day', () => {
    assert.equal(toLocalDayKey(Date.UTC(2026, 0, 5, 0, 0), 'UTC'), '2026-01-05');
  });

  it('always returns YYYY-MM-DD for valid timestamps', () => {
    for (const tz of ['UTC', 'Asia/Shanghai', 'Europe/Berlin', 'Australia/Sydney']) {
      for (const ms of [0, T, Date.UTC(2026, 6, 15, 12)]) {
        assert.match(toLocalDayKey(ms, tz), DAY_KEY_RE);
      }
    }
  });

  it('is idempotent for the same inputs', () => {
    const a = toLocalDayKey(T, 'Asia/Tokyo');
    const b = toLocalDayKey(T, 'Asia/Tokyo');
    assert.equal(a, b);
  });

  it('accepts a Date object (coerced via Date constructor)', () => {
    assert.equal(toLocalDayKey(new Date(T), 'UTC'), '2026-12-21');
  });
});

describe('focusCircleDayKey · defaults and fallbacks', () => {
  it('defaults ms to now and timeZone to the viewer zone', () => {
    const before = Date.now();
    const key = toLocalDayKey();
    const after = Date.now();
    const tz = getViewerTimeZone();
    const candidates = new Set([toLocalDayKey(before, tz), toLocalDayKey(after, tz)]);
    assert.ok(candidates.has(key), key + ' not in ' + [...candidates].join(','));
  });

  it('defaults timeZone to the viewer zone when only ms is given', () => {
    assert.equal(toLocalDayKey(T), toLocalDayKey(T, getViewerTimeZone()));
  });

  it('falls back to the UTC ISO date for an invalid time zone', () => {
    assert.equal(toLocalDayKey(T, 'Not/AZone'), new Date(T).toISOString().slice(0, 10));
  });

  it('falls back to the UTC ISO date for empty or null time zone', () => {
    const utc = new Date(T).toISOString().slice(0, 10);
    assert.equal(toLocalDayKey(T, ''), utc);
    assert.equal(toLocalDayKey(T, null), utc);
  });

  it('treats null ms as epoch 0 (Date coercion), documenting current behavior', () => {
    assert.equal(toLocalDayKey(null, 'UTC'), '1970-01-01');
  });

  it('falls back to today for non-finite / unparsable ms instead of throwing RangeError', () => {
    for (const bad of [NaN, Infinity, -Infinity, 'abc', 8.64e15 + 1]) {
      const before = new Date().toISOString().slice(0, 10);
      let key;
      assert.doesNotThrow(() => {
        key = toLocalDayKey(bad, 'UTC');
      }, String(bad));
      const after = new Date().toISOString().slice(0, 10);
      assert.ok(key === before || key === after, String(bad) + ' -> ' + key);
    }
  });

  it('observation: a numeric string ms is parsed as a date string, not epoch ms', () => {
    // '123' is read by Date as the year 123 (not epoch ms 123 → 1970-01-01).
    assert.notEqual(toLocalDayKey('123', 'UTC'), toLocalDayKey(123, 'UTC'));
    assert.equal(toLocalDayKey(123, 'UTC'), '1970-01-01');
    assert.match(toLocalDayKey('123', 'UTC'), /^12[23]-/);
  });
});
