/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GOLD_BREATH_OMEGA,
  OSCILLATOR_COUNT,
  createNaturalFrequencies,
  createPhases,
  meanField,
  stepOscillators
} from './kuramotoField.js';
import { readPresenceFieldQuery } from './presenceFieldQuery.js';
import {
  STORAGE_KEY,
  readPresenceFieldEnabled,
  writePresenceFieldEnabled
} from './presenceFieldStore.js';

const finite = (x) => typeof x === 'number' && Number.isFinite(x);
const allFinite = (arr) => arr.every(finite);
const mid = () => 0.5;

function mem() {
  const data = new Map();
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k)
  };
}

function throwing(name) {
  const boom = () => {
    const err = new Error(name);
    err.name = name;
    throw err;
  };
  return { getItem: boom, setItem: boom, removeItem: boom };
}

// —— kuramotoField: sizing ——

test('createNaturalFrequencies clamps count to 12..24 and falls back on invalid n', () => {
  assert.equal(createNaturalFrequencies().length, OSCILLATOR_COUNT);
  assert.equal(createNaturalFrequencies(0).length, OSCILLATOR_COUNT);
  assert.equal(createNaturalFrequencies(1).length, 12);
  assert.equal(createNaturalFrequencies(-5).length, 12);
  assert.equal(createNaturalFrequencies(NaN).length, OSCILLATOR_COUNT);
  assert.equal(createNaturalFrequencies('abc').length, OSCILLATOR_COUNT);
  assert.equal(createNaturalFrequencies(Infinity).length, 24);
  assert.equal(createNaturalFrequencies(-Infinity).length, 12);
  assert.equal(createNaturalFrequencies(100).length, 24);
  assert.equal(createNaturalFrequencies(13.4).length, 13);
});

test('natural frequencies are finite and symmetric around the golden breath omega', () => {
  for (const n of [12, 16, 24]) {
    const f = createNaturalFrequencies(n);
    assert.ok(allFinite(f));
    const mean = f.reduce((a, b) => a + b, 0) / f.length;
    assert.ok(Math.abs(mean - GOLD_BREATH_OMEGA) < 1e-12);
  }
});

test('createPhases returns finite phases in [0, 2π) with clamped count', () => {
  const p = createPhases(16, () => 0.25);
  assert.equal(p.length, 16);
  assert.ok(p.every((x) => finite(x) && x >= 0 && x < Math.PI * 2));
  assert.equal(createPhases(0).length, OSCILLATOR_COUNT);
  assert.equal(createPhases(NaN).length, OSCILLATOR_COUNT);
  assert.equal(createPhases(Infinity).length, 24);
  assert.equal(createPhases(3).length, 12);
  const rnd = createPhases(24);
  assert.ok(rnd.every((x) => finite(x) && x >= 0 && x < Math.PI * 2));
});

// —— kuramotoField: mean field ——

test('meanField handles empty, single and degenerate populations without throwing', () => {
  assert.deepEqual(meanField([]), { r: 0, psi: 0 });
  const one = meanField([0.7]);
  assert.ok(Math.abs(one.r - 1) < 1e-12);
  assert.ok(Math.abs(one.psi - 0.7) < 1e-12);
  assert.ok(meanField([0, 0, 0, 0]).r > 0.999);
  assert.ok(meanField([0, Math.PI]).r < 1e-12);
  assert.ok(meanField([0, Math.PI / 2, Math.PI, -Math.PI / 2]).r < 1e-12);
});

test('meanField order parameter stays within 0..1 and is invariant to 2π shifts', () => {
  const base = [0.1, 1.3, -2.2, 4.4, 0.9];
  const shifted = base.map((x, i) => x + (i % 3) * Math.PI * 2 * (i - 1));
  const a = meanField(base);
  const b = meanField(shifted);
  assert.ok(a.r >= 0 && a.r <= 1);
  assert.ok(Math.abs(a.r - b.r) < 1e-12);
});

// —— kuramotoField: stepping ——

test('stepOscillators with 0 or 1 oscillator stays finite', () => {
  const zero = stepOscillators([], [], { K: 3, sigma: 0.2, dt: 1 / 60, rng: mid });
  assert.deepEqual(zero, { thetas: [], r: 0, psi: 0 });
  const one = stepOscillators([0.3], [1.2], { K: 3, sigma: 0, dt: 1 / 60, rng: mid });
  assert.equal(one.thetas.length, 1);
  assert.ok(Math.abs(one.thetas[0] - (0.3 + 1.2 / 60)) < 1e-12);
  assert.ok(Math.abs(one.r - 1) < 1e-12);
});

test('stepOscillators clamps dt: NaN/0 → 1/60, negative/tiny → 0.001, huge/Infinity → 0.05', () => {
  const th = [0.2, 1.1, -0.4];
  const om = [1.5, 1.6, 1.4];
  const run = (dt) => stepOscillators(th, om, { K: 2, sigma: 0, dt, rng: mid }).thetas;
  const ref = run(1 / 60);
  for (const dt of [NaN, 0, undefined, null, 'abc']) {
    assert.deepEqual(run(dt), ref, 'dt=' + String(dt));
  }
  const tiny = run(0.001);
  for (const dt of [-1, -1e9, -Infinity, 1e-9]) {
    assert.deepEqual(run(dt), tiny, 'dt=' + String(dt));
  }
  const big = run(0.05);
  for (const dt of [1e9, Infinity, 0.5]) {
    assert.deepEqual(run(dt), big, 'dt=' + String(dt));
  }
  for (const out of [ref, tiny, big]) assert.ok(allFinite(out));
});

test('stepOscillators sanitizes K and sigma (NaN → 0, negative sigma → 0)', () => {
  const th = [0.2, 1.1, -0.4];
  const om = [1.5, 1.6, 1.4];
  const base = stepOscillators(th, om, { K: 0, sigma: 0, dt: 0.02, rng: () => 0.9 }).thetas;
  assert.deepEqual(stepOscillators(th, om, { K: NaN, sigma: NaN, dt: 0.02, rng: () => 0.9 }).thetas, base);
  assert.deepEqual(stepOscillators(th, om, { K: 0, sigma: -3, dt: 0.02, rng: () => 0.9 }).thetas, base);
  assert.deepEqual(stepOscillators(th, om, { dt: 0.02 }).thetas, base);
});

test('negative coupling is finite and disperses rather than synchronizes', () => {
  const om = [1.5, 1.55, 1.45, 1.52, 1.48, 1.5];
  let pos = [0, 1, 2, 3, 4, 5];
  let neg = pos.slice();
  let rPos = 0;
  let rNeg = 0;
  for (let i = 0; i < 3000; i += 1) {
    const a = stepOscillators(pos, om, { K: 8, sigma: 0, dt: 0.02, rng: mid });
    const b = stepOscillators(neg, om, { K: -8, sigma: 0, dt: 0.02, rng: mid });
    pos = a.thetas;
    neg = b.thetas;
    rPos = a.r;
    rNeg = b.r;
  }
  assert.ok(allFinite(pos) && allFinite(neg));
  assert.ok(rPos > 0.99, 'positive coupling should synchronize, r=' + rPos);
  assert.ok(rNeg < 0.1, 'negative coupling should disperse, r=' + rNeg);
});

test('missing omega falls back to golden breath omega', () => {
  const out = stepOscillators([0, 0], [1.5], { K: 0, sigma: 0, dt: 0.02, rng: mid });
  assert.ok(Math.abs(out.thetas[1] - GOLD_BREATH_OMEGA * 0.02) < 1e-12);
});

test('long integration (2e5 steps) keeps phases and r finite with bounded r', () => {
  let th = createPhases(16, (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })());
  const om = createNaturalFrequencies(16);
  let r = 0;
  for (let i = 0; i < 200000; i += 1) {
    const s = stepOscillators(th, om, { K: 2.5, sigma: 0.3, dt: 0.05 });
    th = s.thetas;
    r = s.r;
  }
  assert.ok(allFinite(th));
  assert.ok(finite(r) && r >= 0 && r <= 1);
});

test('stepOscillators does not mutate its input arrays', () => {
  const th = [0.1, 0.2];
  const om = [1, 1];
  stepOscillators(th, om, { K: 1, sigma: 0.1, dt: 0.02, rng: mid });
  assert.deepEqual(th, [0.1, 0.2]);
  assert.deepEqual(om, [1, 1]);
});

// —— presenceFieldQuery ——

test('readPresenceFieldQuery accepts only exact "1" and is case-sensitive', () => {
  assert.deepEqual(readPresenceFieldQuery('?presenceField=1'), { forceOn: true, debug: false });
  assert.deepEqual(readPresenceFieldQuery('presenceField=1'), { forceOn: true, debug: false });
  assert.deepEqual(readPresenceFieldQuery('?presenceFieldDebug=1'), { forceOn: false, debug: true });
  assert.deepEqual(readPresenceFieldQuery('?presenceField=1&presenceFieldDebug=1'), { forceOn: true, debug: true });
  for (const s of ['?presenceField=true', '?presenceField=01', '?presenceField=', '?presenceField=0', '?PresenceField=1', '?presencefield=1']) {
    assert.equal(readPresenceFieldQuery(s).forceOn, false, s);
  }
});

test('readPresenceFieldQuery falls back to off for empty, malformed and non-string input', () => {
  const off = { forceOn: false, debug: false };
  for (const s of ['', '?', '??=', '?&&&', '?%', '?%E0%A4%A', '?foo=bar', null, 123, {}, ['presenceField=1'], true]) {
    assert.deepEqual(readPresenceFieldQuery(s), off, JSON.stringify(s));
  }
  assert.deepEqual(readPresenceFieldQuery('?presenceField=%31'), { forceOn: true, debug: false });
  assert.deepEqual(readPresenceFieldQuery('?x=1#presenceField=1').forceOn, false);
});

test('readPresenceFieldQuery(undefined) reads location.search when present', () => {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'location');
  const prev = globalThis.location;
  try {
    globalThis.location = { search: '?presenceField=1' };
    assert.deepEqual(readPresenceFieldQuery(undefined), { forceOn: true, debug: false });
    globalThis.location = { search: '' };
    assert.deepEqual(readPresenceFieldQuery(undefined), { forceOn: false, debug: false });
  } finally {
    if (had) globalThis.location = prev;
    else delete globalThis.location;
  }
});

// —— presenceFieldStore ——

test('presence field store: only the literal "1" reads as enabled', () => {
  for (const v of ['0', 'true', ' 1', '1 ', '', 'null', '{bad json', '[1]']) {
    const s = mem();
    s.setItem(STORAGE_KEY, v);
    assert.equal(readPresenceFieldEnabled(s), false, JSON.stringify(v));
  }
  const s = mem();
  s.setItem(STORAGE_KEY, '1');
  assert.equal(readPresenceFieldEnabled(s), true);
  assert.equal(readPresenceFieldEnabled(mem()), false);
});

test('presence field store: null/undefined storage and throwing storage never throw', () => {
  assert.equal(readPresenceFieldEnabled(null), false);
  assert.equal(readPresenceFieldEnabled(undefined), false);
  assert.equal(writePresenceFieldEnabled(null, true), false);
  assert.equal(writePresenceFieldEnabled(undefined, false), false);
  for (const name of ['SecurityError', 'QuotaExceededError']) {
    const s = throwing(name);
    assert.equal(readPresenceFieldEnabled(s), false);
    assert.equal(writePresenceFieldEnabled(s, true), false);
    assert.equal(writePresenceFieldEnabled(s, false), false);
  }
});

test('presence field store: write/read round trip and reset to default removes the key', () => {
  const s = mem();
  assert.equal(writePresenceFieldEnabled(s, true), true);
  assert.equal(readPresenceFieldEnabled(s), true);
  assert.equal(writePresenceFieldEnabled(s, false), true);
  assert.equal(readPresenceFieldEnabled(s), false);
  assert.equal(s.data.has(STORAGE_KEY), false);
  writePresenceFieldEnabled(s, true);
  writePresenceFieldEnabled(s, true);
  assert.equal(readPresenceFieldEnabled(s), true);
});
