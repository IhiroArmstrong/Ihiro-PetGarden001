/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 11 — direct unit tests for
 * src/core/confide/confideStage2bTextConstraints.js (Confide Stage 2b live
 * hard constraints: past-recall neighbourhood must sit next to a function
 * word; frozen negative-control lines never promote;
 * N4 · UJ-22 私密倾诉 Thought Drop).
 *
 * No test file referenced this module directly; reached indirectly via
 * confideSemanticStage2b (lines 94.05% / branches 87.76% / functions 90%):
 * englishWordAligned and the English word-gap branch never executed.
 * Pure node:test, no DOM.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  CONFIDE_STAGE2B_CONSTRAINT_REASON,
  normalizeStage2bConstraintText,
  isConfideStage2bPastRecallWithoutFunctionWord,
  isConfideStage2bNegativeControlText,
  evaluateConfideStage2bTextConstraints
} from './confideStage2bTextConstraints.js';
import { STAGE2B_NEGATIVE_CONTROL_TEXTS } from './stage2bNegativeControlTexts.js';

const PAST = CONFIDE_STAGE2B_CONSTRAINT_REASON.PAST_RECALL_WITHOUT_FUNCTION_WORD;
const NEG = CONFIDE_STAGE2B_CONSTRAINT_REASON.NEGATIVE_CONTROL;

describe('CONFIDE_STAGE2B_CONSTRAINT_REASON', () => {
  it('is a frozen pair of stable reason codes', () => {
    assert.ok(Object.isFrozen(CONFIDE_STAGE2B_CONSTRAINT_REASON));
    assert.deepEqual({ ...CONFIDE_STAGE2B_CONSTRAINT_REASON }, {
      PAST_RECALL_WITHOUT_FUNCTION_WORD: 'past_recall_without_function_word',
      NEGATIVE_CONTROL: 'negative_control'
    });
  });
});

describe('normalizeStage2bConstraintText', () => {
  it('collapses whitespace and trims', () => {
    assert.equal(normalizeStage2bConstraintText('  a \n\t b  '), 'a b');
    assert.equal(normalizeStage2bConstraintText('我有点  心不在焉。'), '我有点 心不在焉。');
  });

  it('turns nullish / empty input into an empty string and stringifies others', () => {
    assert.equal(normalizeStage2bConstraintText(''), '');
    assert.equal(normalizeStage2bConstraintText(null), '');
    assert.equal(normalizeStage2bConstraintText(undefined), '');
    assert.equal(normalizeStage2bConstraintText(42), '42');
  });
});

describe('isConfideStage2bNegativeControlText', () => {
  it('matches every frozen negative-control line, ignoring surrounding / repeated whitespace', () => {
    assert.ok(STAGE2B_NEGATIVE_CONTROL_TEXTS.length > 0);
    for (const line of STAGE2B_NEGATIVE_CONTROL_TEXTS) {
      assert.equal(isConfideStage2bNegativeControlText(line), true, line);
      assert.equal(isConfideStage2bNegativeControlText('  ' + line + '  '), true, line);
    }
  });

  it('does not match ordinary lines or empty input', () => {
    for (const v of ['', '   ', null, undefined, 'hello there', '有点', 'I keep putting off things']) {
      assert.equal(isConfideStage2bNegativeControlText(v), false, String(v));
    }
  });
});

describe('isConfideStage2bPastRecallWithoutFunctionWord — English', () => {
  it('flags a recall neighbourhood with no function word', () => {
    for (const t of ['I remember the past', 'I used to sit every morning', 'thinking about the past', 'I remember it a b c d', 'I remember it a b c d e']) {
      assert.equal(isConfideStage2bPastRecallWithoutFunctionWord(t), true, t);
    }
  });

  it('passes when a function word is nearby in the same clause (either order, case-insensitive)', () => {
    for (const t of ['I remember where my practice log is', 'log used to', 'remember — log', 'Remember LOG', 'the past is here and log', 'remember log one two three four']) {
      assert.equal(isConfideStage2bPastRecallWithoutFunctionWord(t), false, t);
    }
  });

  it('requires English word alignment for both neighbourhood and function words', () => {
    // "remembering" / "records" / "logbook" are not whole-word matches
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('remembering records'), false);
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('remember records'), true);
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('I remember my logbook'), true);
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('preremember things'), false);
  });

  it('does not match across clause boundaries', () => {
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('do you remember, where is my log'), true);
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('I remember. where is the log'), true);
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('remember? log'), true);
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('used to; log'), true);
  });

  it('returns false when no recall neighbourhood appears', () => {
    for (const t of ['where is my log', 'hello', 'practice record']) {
      assert.equal(isConfideStage2bPastRecallWithoutFunctionWord(t), false, t);
    }
  });
});

describe('isConfideStage2bPastRecallWithoutFunctionWord — Chinese / Han', () => {
  it('flags recall neighbourhoods without a nearby function word', () => {
    for (const t of ['还能打开 以前', '以前还能打开', '最近老是想起以前的朋友']) {
      assert.equal(isConfideStage2bPastRecallWithoutFunctionWord(t), true, t);
    }
  });

  it('passes when a function word is nearby', () => {
    for (const t of ['以前 想 打开记录', '还能打开以前的记录', '以前的记录在哪里', '过去的练习', '记得 导出', '以前　记录']) {
      assert.equal(isConfideStage2bPastRecallWithoutFunctionWord(t), false, t);
    }
  });

  it('treats overlapping neighbourhood/function spans (还记得 contains 记得) as nearby', () => {
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('还记得'), false);
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('我还记得'), false);
  });

  it('treats 还能打开 as a function phrase only when 记录 / 练习 is present', () => {
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('以前还能打开'), true);
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('以前还能打开记录'), false);
  });

  it('counts Han characters in the gap against the 8-character limit', () => {
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('以前一二三四五六七八记录'), false);
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('以前一二三四五六七八九记录'), true);
    // gap without Han is measured in whitespace-separated words
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('remember a b c d e log'), true);
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('log a b c d e remember'), true);
  });
});

describe('isConfideStage2bPastRecallWithoutFunctionWord — empty input', () => {
  it('returns false for empty, blank or nullish input', () => {
    for (const v of ['', '   ', null, undefined, '，。！？']) {
      assert.equal(isConfideStage2bPastRecallWithoutFunctionWord(v), false, String(v));
    }
  });
});

describe('evaluateConfideStage2bTextConstraints', () => {
  it('rejects negative-control lines first', () => {
    assert.deepEqual(evaluateConfideStage2bTextConstraints('有点烦'), { ok: false, reason: NEG });
    assert.deepEqual(evaluateConfideStage2bTextConstraints('有点烦 '), { ok: false, reason: NEG });
    // negative control wins even when the past-recall rule would also fire
    assert.deepEqual(evaluateConfideStage2bTextConstraints('以前的事不想再提了'), { ok: false, reason: NEG });
  });

  it('rejects past recall without a function word', () => {
    assert.deepEqual(evaluateConfideStage2bTextConstraints('I remember the past'), { ok: false, reason: PAST });
    assert.deepEqual(evaluateConfideStage2bTextConstraints('以前 記録'), { ok: false, reason: PAST });
  });

  it('accepts ordinary lines, recall with a function word, and empty input', () => {
    for (const t of ['I remember where my practice log is', '以前的记录在哪里', 'hello', '', '   ', null, undefined]) {
      assert.deepEqual(evaluateConfideStage2bTextConstraints(t), { ok: true, reason: null }, String(t));
    }
  });

  it('is deterministic across repeated calls', () => {
    const t = 'I remember the past';
    assert.deepEqual(evaluateConfideStage2bTextConstraints(t), evaluateConfideStage2bTextConstraints(t));
  });
});
