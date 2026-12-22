/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 4 — reflectionEchoCopy executable edge coverage (complements reflectionEchoCopy.test.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  REFLECTION_ECHO_KEYS,
  shouldShowReflectionEcho,
  localDateSeed,
  pickReflectionEchoKey,
  formatLocalDateYmd
} from './reflectionEchoCopy.js';
import { t, setLocale, getLocale } from '../locales/i18n.js';

test('echo key pool is frozen, unique and seven observational lines', () => {
  assert.equal(Object.isFrozen(REFLECTION_ECHO_KEYS), true);
  assert.equal(REFLECTION_ECHO_KEYS.length, 7);
  assert.equal(new Set(REFLECTION_ECHO_KEYS).size, 7);
});

test('shouldShowReflectionEcho rejects non-string inputs', () => {
  for (const v of [undefined, 0, 1, {}, [], true]) assert.equal(shouldShowReflectionEcho(v), false);
  assert.equal(shouldShowReflectionEcho('\n はい \t'), true);
  assert.equal(shouldShowReflectionEcho('\n\t '), false);
});

test('localDateSeed parses YYYY-MM-DD and returns 0 for malformed input', () => {
  assert.equal(localDateSeed('2026-08-07'), 2026 * 372 + 8 * 31 + 7);
  for (const bad of ['', null, undefined, '2026/08/07', '26-08-07', '2026-8-7', '2026-08-07T00:00', 'abc']) {
    assert.equal(localDateSeed(bad), 0, String(bad));
  }
  assert.equal(localDateSeed(20260807), 0);
});

test('localDateSeed changes across consecutive days', () => {
  assert.equal(localDateSeed('2026-08-08') - localDateSeed('2026-08-07'), 1);
});

test('pickReflectionEchoKey with no args uses defaults and stays in pool', () => {
  const k = pickReflectionEchoKey();
  assert.ok(REFLECTION_ECHO_KEYS.includes(k));
  assert.equal(pickReflectionEchoKey({}), k);
});

test('pickReflectionEchoKey returns null for empty or missing custom pool', () => {
  assert.equal(pickReflectionEchoKey({ keys: [] }), null);
  assert.equal(pickReflectionEchoKey({ keys: null }), null);
});

test('pickReflectionEchoKey tolerates non-numeric salt and malformed date', () => {
  const base = pickReflectionEchoKey({ localDate: '2026-08-07', salt: 0 });
  assert.equal(pickReflectionEchoKey({ localDate: '2026-08-07', salt: 'x' }), base);
  assert.equal(pickReflectionEchoKey({ localDate: '2026-08-07', salt: NaN }), base);
  assert.equal(pickReflectionEchoKey({ localDate: '2026-08-07', salt: '2' }), pickReflectionEchoKey({ localDate: '2026-08-07', salt: 2 }));
  assert.equal(pickReflectionEchoKey({ localDate: 'bad', salt: 0 }), REFLECTION_ECHO_KEYS[0]);
});

test('pickReflectionEchoKey handles negative salt without negative index', () => {
  for (let s = -20; s < 0; s++) {
    const k = pickReflectionEchoKey({ localDate: '2026-01-01', salt: s });
    assert.ok(REFLECTION_ECHO_KEYS.includes(k), 'salt ' + s);
  }
});

test('pickReflectionEchoKey cycles through the whole pool over salts', () => {
  const seen = new Set();
  for (let s = 0; s < 7; s++) seen.add(pickReflectionEchoKey({ localDate: '2026-12-22', salt: s }));
  assert.equal(seen.size, 7);
  const custom = ['A', 'B', 'C'];
  for (let s = 0; s < 9; s++) assert.ok(custom.includes(pickReflectionEchoKey({ localDate: '2026-12-22', salt: s, keys: custom })));
});

test('formatLocalDateYmd zero-pads month and day and defaults to now', () => {
  assert.equal(formatLocalDateYmd(() => new Date(2026, 0, 5, 0, 0, 0)), '2026-01-05');
  assert.equal(formatLocalDateYmd(() => new Date(2026, 11, 31, 23, 59, 59)), '2026-12-31');
  assert.match(formatLocalDateYmd(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(localDateSeed(formatLocalDateYmd(() => new Date(2026, 2, 9))) > 0, true);
});

test('every echo key resolves to non-empty en and ja copy', () => {
  const prev = getLocale();
  try {
    for (const loc of ['en', 'ja']) {
      setLocale(loc, { persist: false });
      const texts = REFLECTION_ECHO_KEYS.map((k) => t(k));
      for (const [i, s] of texts.entries()) {
        assert.equal(typeof s, 'string');
        assert.ok(s.trim().length > 0, loc + ' ' + REFLECTION_ECHO_KEYS[i]);
        assert.notEqual(s, REFLECTION_ECHO_KEYS[i], loc + ' missing ' + REFLECTION_ECHO_KEYS[i]);
      }
      if (loc === 'ja') assert.ok(texts.some((s) => /[\u3040-\u30ff\u4e00-\u9fff]/.test(s)));
    }
  } finally {
    setLocale(prev, { persist: false });
  }
});
