
/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 7 — direct unit tests for
 * focusCircleWitnessPhrases.js (UJ-26 安静共在：Quiet Together、Focus Circle、
 * 请人坐旁边、社区；F-022 感到世上还有人在坐 / F-023 用暗号和熟人安静同坐).
 *
 * Frozen Gentle Witness phrase pool shared by FocusCircleWitnessLeaveUI.
 * The cloud keeps its own copy (cloud/src/lib/focusCircleWitnessPhrases.ts)
 * and rejects witness_leave / witness_respond with any key outside the pool
 * (400 bad_phrase), so the client pool must stay identical to the cloud pool
 * and every key must have localized copy.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  FOCUS_CIRCLE_WITNESS_LEAVE_PHRASE_KEYS,
  FOCUS_CIRCLE_WITNESS_RESPOND_PHRASE_KEYS,
  isWitnessLeavePhraseKey,
  isWitnessRespondPhraseKey
} from './focusCircleWitnessPhrases.js';

const LEAVE = FOCUS_CIRCLE_WITNESS_LEAVE_PHRASE_KEYS;
const RESPOND = FOCUS_CIRCLE_WITNESS_RESPOND_PHRASE_KEYS;

function cloudPool(name) {
  const src = readFileSync(new URL('../../cloud/src/lib/focusCircleWitnessPhrases.ts', import.meta.url), 'utf8');
  const m = src.match(new RegExp('export const ' + name + '[^=]*=\\s*Object\\.freeze\\(\\[([\\s\\S]*?)\\]'));
  assert.ok(m, 'cloud pool ' + name + ' not found');
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
}

function locale(lang) {
  return JSON.parse(readFileSync(new URL('../locales/' + lang + '.json', import.meta.url), 'utf8'));
}

describe('focusCircleWitnessPhrases · pool shape', () => {
  it('leave pool is the frozen 7-key sequence LEAVE_1..LEAVE_7', () => {
    assert.deepEqual([...LEAVE], [1, 2, 3, 4, 5, 6, 7].map((n) => 'FOCUS_CIRCLE_WITNESS_LEAVE_' + n));
    assert.equal(Object.isFrozen(LEAVE), true);
  });

  it('respond pool is the frozen 5-key sequence RESPOND_1..RESPOND_5', () => {
    assert.deepEqual([...RESPOND], [1, 2, 3, 4, 5].map((n) => 'FOCUS_CIRCLE_WITNESS_RESPOND_' + n));
    assert.equal(Object.isFrozen(RESPOND), true);
  });

  it('pools contain no duplicates and are disjoint', () => {
    assert.equal(new Set(LEAVE).size, LEAVE.length);
    assert.equal(new Set(RESPOND).size, RESPOND.length);
    assert.deepEqual(LEAVE.filter((k) => RESPOND.includes(k)), []);
  });

  it('mutating a frozen pool throws and leaves it unchanged', () => {
    assert.throws(() => {
      LEAVE.push('X');
    }, TypeError);
    assert.equal(LEAVE.length, 7);
  });
});

describe('focusCircleWitnessPhrases · leave / respond validators', () => {
  it('accepts every leave key as leave and not as respond', () => {
    for (const k of LEAVE) {
      assert.equal(isWitnessLeavePhraseKey(k), true, k);
      assert.equal(isWitnessRespondPhraseKey(k), false, k);
    }
  });

  it('accepts every respond key as respond and not as leave', () => {
    for (const k of RESPOND) {
      assert.equal(isWitnessRespondPhraseKey(k), true, k);
      assert.equal(isWitnessLeavePhraseKey(k), false, k);
    }
  });

  it('rejects out-of-range, unknown and differently-cased keys', () => {
    for (const k of [
      'FOCUS_CIRCLE_WITNESS_LEAVE_0',
      'FOCUS_CIRCLE_WITNESS_LEAVE_8',
      'FOCUS_CIRCLE_WITNESS_RESPOND_6',
      'FOCUS_CIRCLE_WITNESS_LEAVE_',
      'focus_circle_witness_leave_1',
      'FOCUS_CIRCLE_WITNESS_LEAVE_1 ',
      ' FOCUS_CIRCLE_WITNESS_LEAVE_1',
      ''
    ]) {
      assert.equal(isWitnessLeavePhraseKey(k), false, JSON.stringify(k));
      assert.equal(isWitnessRespondPhraseKey(k), false, JSON.stringify(k));
    }
  });

  it('rejects non-string inputs without throwing', () => {
    for (const k of [null, undefined, 1, {}, [], ['FOCUS_CIRCLE_WITNESS_LEAVE_1']]) {
      assert.equal(isWitnessLeavePhraseKey(k), false);
      assert.equal(isWitnessRespondPhraseKey(k), false);
    }
  });

  it('does not treat inherited Object keys as phrase keys', () => {
    for (const k of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
      assert.equal(isWitnessLeavePhraseKey(k), false, k);
      assert.equal(isWitnessRespondPhraseKey(k), false, k);
    }
  });

  it('is idempotent across repeated calls', () => {
    for (let i = 0; i < 3; i += 1) {
      assert.equal(isWitnessLeavePhraseKey('FOCUS_CIRCLE_WITNESS_LEAVE_3'), true);
      assert.equal(isWitnessRespondPhraseKey('FOCUS_CIRCLE_WITNESS_RESPOND_5'), true);
    }
  });
});

describe('focusCircleWitnessPhrases · client / cloud / locale parity', () => {
  it('client leave pool matches the cloud copy exactly', () => {
    assert.deepEqual([...LEAVE], cloudPool('FOCUS_CIRCLE_WITNESS_LEAVE_PHRASE_KEYS'));
  });

  it('client respond pool matches the cloud copy exactly', () => {
    assert.deepEqual([...RESPOND], cloudPool('FOCUS_CIRCLE_WITNESS_RESPOND_PHRASE_KEYS'));
  });

  for (const lang of ['en', 'ja', 'zh']) {
    it('every pool key has non-empty ' + lang + ' copy', () => {
      const dict = locale(lang);
      for (const k of [...LEAVE, ...RESPOND]) {
        assert.equal(typeof dict[k], 'string', lang + ':' + k);
        assert.ok(dict[k].trim().length > 0, lang + ':' + k);
      }
    });
  }
});
