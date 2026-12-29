/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T146-K1: Clarity Moments local store.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  CLARITY_MOMENTS_STORAGE_KEY,
  CLARITY_MOMENTS_PROMPT_PREF_STORAGE_KEY,
  clearClarityMoments,
  deleteClarityMoment,
  exportClarityMomentsReadOnly,
  getBeforeAfterPromptEnabled,
  listClarityMoments,
  readClarityMomentsEvidence,
  saveClarityMoment,
  setBeforeAfterPromptEnabled
} from './clarityMomentsStore.js';
import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';
import { FOCUS_TIGER_LOCAL_STORAGE_KEYS } from '../localStateKeys.js';

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

const throwingStorage = {
  getItem() {
    throw new Error('blocked');
  },
  setItem() {
    throw new Error('blocked');
  },
  removeItem() {
    throw new Error('blocked');
  }
};

const CRISIS = 'I want to kill myself';

describe('T146-K1 clarity moments keys', () => {
  it('registers both versioned keys on the reset whitelist', () => {
    assert.equal(CLARITY_MOMENTS_STORAGE_KEY, 'focus-tiger.clarity-moments.v1');
    assert.equal(CLARITY_MOMENTS_PROMPT_PREF_STORAGE_KEY, 'focus-tiger.clarity-moments-prompt-pref.v1');
    assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(CLARITY_MOMENTS_STORAGE_KEY));
    assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(CLARITY_MOMENTS_PROMPT_PREF_STORAGE_KEY));
  });
});

describe('T146-K1 save / list', () => {
  it('stores the schema and lists newest first', () => {
    const storage = memoryStorage();
    const a = saveClarityMoment(
      { practiceType: 'sit', createdAt: '2026-12-01T08:00:00.000Z', beforeText: '  busy   day ', afterText: '' },
      { storage }
    );
    const b = saveClarityMoment(
      { practiceType: 'Breathing', createdAt: Date.parse('2026-12-03T08:00:00.000Z'), beforeText: '', afterText: 'lighter' },
      { storage }
    );
    const c = saveClarityMoment(
      { practiceType: 'grounding', createdAt: '2026-12-02T08:00:00.000Z', beforeText: 'tense', afterText: 'steadier' },
      { storage }
    );
    assert.equal(a.ok && b.ok && c.ok, true);
    const list = listClarityMoments({ storage });
    assert.deepEqual(list.map((m) => m.practiceType), ['breathing', 'grounding', 'sit']);
    assert.equal(list[2].beforeText, 'busy day');
    for (const m of list) {
      assert.deepEqual(Object.keys(m).sort(), ['afterText', 'beforeText', 'createdAt', 'id', 'practiceType']);
      assert.match(m.id, /^cm-/);
      assert.equal(new Date(m.createdAt).toISOString(), m.createdAt);
    }
    assert.equal(listClarityMoments({ storage, limit: 2 }).length, 2);
    const ids = new Set(list.map((m) => m.id));
    assert.equal(ids.size, 3);
  });

  it('generates createdAt when missing and rejects unknown practice types', () => {
    const storage = memoryStorage();
    const r = saveClarityMoment({ practiceType: 'sit', beforeText: 'hello' }, { storage, now: Date.UTC(2026, 11, 5) });
    assert.equal(r.ok, true);
    assert.equal(r.moment.createdAt, '2026-12-05T00:00:00.000Z');
    assert.deepEqual(saveClarityMoment({ practiceType: 'walk', beforeText: 'x' }, { storage }), {
      ok: false,
      reason: 'invalid-practice-type'
    });
  });

  it('does not store a record when both lines are empty', () => {
    const storage = memoryStorage();
    assert.deepEqual(saveClarityMoment({ practiceType: 'sit', beforeText: '   ', afterText: '' }, { storage }), {
      ok: false,
      reason: 'empty'
    });
    assert.equal(storage.getItem(CLARITY_MOMENTS_STORAGE_KEY), null);
  });

  it('deletes one and clears all', () => {
    const storage = memoryStorage();
    const a = saveClarityMoment({ practiceType: 'sit', beforeText: 'one' }, { storage });
    saveClarityMoment({ practiceType: 'sit', beforeText: 'two' }, { storage });
    assert.equal(deleteClarityMoment(a.moment.id, { storage }), true);
    assert.equal(deleteClarityMoment(a.moment.id, { storage }), false);
    assert.deepEqual(listClarityMoments({ storage }).map((m) => m.beforeText), ['two']);
    assert.equal(clearClarityMoments({ storage }), true);
    assert.deepEqual(listClarityMoments({ storage }), []);
  });
});

describe('T146-K1 crisis exclusion reuses isInnerMirrorCrisis', () => {
  it('the fixture is a crisis for the shared safety layer', () => {
    assert.equal(isInnerMirrorCrisis({ text: CRISIS }), true);
  });

  it('does not store crisis lines on write (before or after)', () => {
    const storage = memoryStorage();
    assert.deepEqual(saveClarityMoment({ practiceType: 'sit', beforeText: CRISIS }, { storage }), {
      ok: false,
      reason: 'crisis'
    });
    assert.deepEqual(saveClarityMoment({ practiceType: 'breathing', beforeText: 'ok', afterText: '死にたい' }, { storage }), {
      ok: false,
      reason: 'crisis'
    });
    assert.equal(storage.getItem(CLARITY_MOMENTS_STORAGE_KEY), null);
  });

  it('filters crisis rows already present in raw storage on read and export', () => {
    const storage = memoryStorage({
      [CLARITY_MOMENTS_STORAGE_KEY]: JSON.stringify({
        version: 1,
        moments: [
          { id: 'cm-1', practiceType: 'sit', createdAt: '2026-12-01T00:00:00.000Z', beforeText: CRISIS, afterText: '' },
          { id: 'cm-2', practiceType: 'sit', createdAt: '2026-12-02T00:00:00.000Z', beforeText: 'calm', afterText: '' }
        ]
      })
    });
    assert.deepEqual(listClarityMoments({ storage }).map((m) => m.id), ['cm-2']);
    assert.deepEqual(readClarityMomentsEvidence({ storage }).moments.map((m) => m.id), ['cm-2']);
  });
});

describe('T146-K1 fault tolerance', () => {
  it('corrupt JSON, non-array payloads and malformed rows read as empty / skipped', () => {
    assert.deepEqual(listClarityMoments({ storage: memoryStorage({ [CLARITY_MOMENTS_STORAGE_KEY]: '{nope' }) }), []);
    assert.deepEqual(listClarityMoments({ storage: memoryStorage({ [CLARITY_MOMENTS_STORAGE_KEY]: '{"a":1}' }) }), []);
    assert.deepEqual(listClarityMoments({ storage: memoryStorage({ [CLARITY_MOMENTS_STORAGE_KEY]: '"str"' }) }), []);
    const mixed = memoryStorage({
      [CLARITY_MOMENTS_STORAGE_KEY]: JSON.stringify([
        null,
        42,
        { id: 'x', practiceType: 'dance', createdAt: '2026-12-01T00:00:00.000Z', beforeText: 'a' },
        { id: 'y', practiceType: 'sit', createdAt: 'not a date', beforeText: 'a' },
        { id: 'z', practiceType: 'sit', createdAt: '2026-12-01T00:00:00.000Z', beforeText: '', afterText: '' },
        { id: 'ok', practiceType: 'sit', createdAt: '2026-12-01T00:00:00.000Z', beforeText: 'fine' }
      ])
    });
    assert.deepEqual(listClarityMoments({ storage: mixed }).map((m) => m.id), ['ok']);
  });

  it('missing or throwing storage never throws', () => {
    for (const storage of [null, throwingStorage]) {
      assert.deepEqual(listClarityMoments({ storage }), []);
      assert.equal(saveClarityMoment({ practiceType: 'sit', beforeText: 'a' }, { storage }).ok, false);
      assert.equal(deleteClarityMoment('x', { storage }), false);
      assert.equal(clearClarityMoments({ storage }), false);
      assert.equal(readClarityMomentsEvidence({ storage }).count, 0);
      assert.equal(getBeforeAfterPromptEnabled({ storage }), true);
      assert.equal(setBeforeAfterPromptEnabled(false, { storage }), false);
    }
  });

  it('saving over corrupt storage recovers with the new record', () => {
    const storage = memoryStorage({ [CLARITY_MOMENTS_STORAGE_KEY]: '{broken' });
    assert.equal(saveClarityMoment({ practiceType: 'sit', beforeText: 'fresh' }, { storage }).ok, true);
    assert.deepEqual(listClarityMoments({ storage }).map((m) => m.beforeText), ['fresh']);
  });
});

describe('T146-K1 read-only evidence for T145-K2', () => {
  it('returns frozen newest-first clones and a count, and never writes', () => {
    const storage = memoryStorage();
    saveClarityMoment({ practiceType: 'sit', createdAt: '2026-12-01T00:00:00.000Z', beforeText: 'a' }, { storage });
    saveClarityMoment({ practiceType: 'grounding', createdAt: '2026-12-02T00:00:00.000Z', afterText: 'b' }, { storage });
    const before = storage.getItem(CLARITY_MOMENTS_STORAGE_KEY);
    const ev = readClarityMomentsEvidence({ storage });
    assert.equal(ev.source, 'clarity_moments');
    assert.equal(ev.count, 2);
    assert.deepEqual(ev.moments.map((m) => m.practiceType), ['grounding', 'sit']);
    assert.ok(Object.isFrozen(ev) && Object.isFrozen(ev.moments) && Object.isFrozen(ev.moments[0]));
    assert.throws(() => { ev.moments[0].beforeText = 'mutated'; }, TypeError);
    assert.equal(readClarityMomentsEvidence({ storage }).moments[0].beforeText, '');
    assert.equal(storage.getItem(CLARITY_MOMENTS_STORAGE_KEY), before);
    assert.equal(exportClarityMomentsReadOnly, readClarityMomentsEvidence);
  });
});

describe('T146-K1 Before & After prompt preference', () => {
  it('defaults on, toggles off and on, and treats corrupt values as on', () => {
    const storage = memoryStorage();
    assert.equal(getBeforeAfterPromptEnabled({ storage }), true);
    assert.equal(setBeforeAfterPromptEnabled(false, { storage }), true);
    assert.equal(getBeforeAfterPromptEnabled({ storage }), false);
    assert.equal(setBeforeAfterPromptEnabled(true, { storage }), true);
    assert.equal(getBeforeAfterPromptEnabled({ storage }), true);
    storage.setItem(CLARITY_MOMENTS_PROMPT_PREF_STORAGE_KEY, '{bad');
    assert.equal(getBeforeAfterPromptEnabled({ storage }), true);
  });
});
