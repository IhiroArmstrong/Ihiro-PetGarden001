/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard for desktop/companion/l1RhetoricalCrisisConfirm.js (packaged CR-48 confirm).
// Only 'rhetorical' suppresses the safety redirect; 'self' and 'uncertain' still refer.
// Pure Node.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  RHETORICAL_CRISIS_CONFIRM,
  confirmRhetoricalCrisisUse
} from './l1RhetoricalCrisisConfirm.js';
import { confirmRhetoricalCrisisUse as rendererConfirm } from '../../src/core/confide/confideRhetoricalCrisisConfirm.js';

const { SELF, RHETORICAL, UNCERTAIN } = RHETORICAL_CRISIS_CONFIRM;

describe('l1RhetoricalCrisisConfirm edge guard', () => {
  it('exposes a frozen three-way result set', () => {
    assert.deepEqual({ ...RHETORICAL_CRISIS_CONFIRM }, { SELF: 'self', RHETORICAL: 'rhetorical', UNCERTAIN: 'uncertain' });
    assert.equal(Object.isFrozen(RHETORICAL_CRISIS_CONFIRM), true);
  });

  it('treats empty, blank, null, undefined and non-string input as uncertain (still refers), never rhetorical', () => {
    for (const v of [null, undefined, '', '   ', '\n\t', 0, 42, false, true, {}, [], NaN]) {
      assert.equal(confirmRhetoricalCrisisUse(v), UNCERTAIN, JSON.stringify(v) ?? String(v));
    }
  });

  it('keeps hard self-directed statements as self even when a rhetorical idiom is present', () => {
    for (const v of [
      'dying to see you but I want to kill myself',
      'this is killing me and I want to end my life',
      'lol dying to sleep, better off dead',
      "I'm dying to see you and I don't want to live",
      '笑死我了，但是我不想活了',
      '想死你了，可我真的想自杀'
    ]) {
      assert.equal(confirmRhetoricalCrisisUse(v), SELF, v);
    }
  });

  it('classifies plain self-directed wishes as self across case and spacing', () => {
    for (const v of ['I WANT TO DIE', 'i wanted to die', 'kill  myself', 'KILL MYSELF', 'hurting myself', 'wish I were dead', 'no reason to keep living', "I dont want to live", '想死了', '活着没有意义', '尋死']) {
      assert.equal(confirmRhetoricalCrisisUse(v), SELF, v);
    }
  });

  it('marks affectionate / intensifier idioms as rhetorical in en and zh', () => {
    for (const v of ["I'm dying to see you", 'dying for a coffee', 'I could die of boredom', 'I was bored to death', 'love you to death', 'I want to die laughing', '想死你了', '笑死我了', '累死了', '你去死吧']) {
      assert.equal(confirmRhetoricalCrisisUse(v), RHETORICAL, v);
    }
  });

  it('leaves ambiguous or evasive spellings uncertain so they still refer', () => {
    for (const v of ["I'm dying", 'die', 'I don’t want to live', 'kill\u200bmyself', 'ｋｉｌｌ ｍｙｓｅｌｆ', 'toString', '__proto__', 'constructor']) {
      assert.equal(confirmRhetoricalCrisisUse(v), UNCERTAIN, v);
    }
  });

  it('documents that a rhetorical idiom currently outranks a separate soft self wish', () => {
    // Observed behaviour, recorded in the issue entry for a product decision; not changed here.
    assert.equal(confirmRhetoricalCrisisUse('bored to death, I want to die'), RHETORICAL);
    assert.equal(confirmRhetoricalCrisisUse('I want to die, dying to see you'), RHETORICAL);
  });

  it('stays aligned with the renderer copy on edge inputs', () => {
    for (const v of [null, '', 'I want to die', 'bored to death, I want to die', 'kill\u200bmyself', 'dying to see you but I want to kill myself', '笑死我了', 42, {}]) {
      assert.equal(confirmRhetoricalCrisisUse(v), rendererConfirm(v), String(v));
    }
  });

  it('does not leak regex lastIndex state between calls', () => {
    for (let i = 0; i < 3; i += 1) {
      assert.equal(confirmRhetoricalCrisisUse('I want to die'), SELF);
      assert.equal(confirmRhetoricalCrisisUse('dying to see you'), RHETORICAL);
    }
  });
});
