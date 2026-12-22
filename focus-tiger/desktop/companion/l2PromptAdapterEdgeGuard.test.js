/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard coverage for desktop/companion/l2PromptAdapter.js (L3 prompt family lead / join).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  l3PromptLead,
  joinL3PromptLines,
  resolvePromptFamilyForModelPath,
  resolveHoldPromptFamily
} from './l2PromptAdapter.js';
import { L0_PROMPT_FAMILY } from './l0Config.js';

describe('l2PromptAdapter edge guard · lead', () => {
  test('qwen gets /no_think; gemma / unknown / non-string get empty lead', () => {
    assert.equal(l3PromptLead('qwen'), '/no_think');
    assert.equal(l3PromptLead('gemma'), '');
    for (const f of [undefined, null, '', 'QWEN', 5, {}]) assert.equal(l3PromptLead(f), '');
  });
});

describe('l2PromptAdapter edge guard · join', () => {
  test('falsy parts are dropped', () => {
    assert.equal(joinL3PromptLines(['a', '', null, undefined, false, 'b'], 'gemma'), 'a\nb');
  });

  test('empty parts with qwen returns only the lead', () => {
    assert.equal(joinL3PromptLines([], 'qwen'), '/no_think');
    assert.equal(joinL3PromptLines(['', null], 'qwen'), '/no_think');
    assert.equal(joinL3PromptLines([], 'gemma'), '');
  });

  test('qwen lead precedes joined lines', () => {
    assert.equal(joinL3PromptLines(['a', 'b'], 'qwen'), '/no_think\na\nb');
  });

  test('very long part lists join without error', () => {
    const parts = Array.from({ length: 5000 }, (_, i) => 'line ' + i);
    const out = joinL3PromptLines(parts, 'gemma');
    assert.equal(out.split('\n').length, 5000);
  });

  test('non-array parts throw (callers always pass arrays)', () => {
    assert.throws(() => joinL3PromptLines(null), TypeError);
    assert.throws(() => joinL3PromptLines('ab'), TypeError);
  });
});

describe('l2PromptAdapter edge guard · family resolution', () => {
  test('non-string / blank path returns fallback', () => {
    for (const p of [null, undefined, 5, {}, '', '   ']) {
      assert.equal(resolvePromptFamilyForModelPath(p, 'fb'), 'fb');
    }
    assert.equal(resolvePromptFamilyForModelPath(null), L0_PROMPT_FAMILY);
  });

  test('basename wins; windows separators supported; case-insensitive', () => {
    assert.equal(resolvePromptFamilyForModelPath('/models/Qwen3-1.7B.gguf'), 'qwen');
    assert.equal(resolvePromptFamilyForModelPath('C:\\models\\gemma-4.gguf'), 'gemma');
    assert.equal(resolvePromptFamilyForModelPath('/qwen/dir/gemma-4.gguf'), 'gemma');
    assert.equal(resolvePromptFamilyForModelPath('/gemma/dir/QWEN3.gguf'), 'qwen');
  });

  test('ambiguous name containing both families falls back', () => {
    assert.equal(resolvePromptFamilyForModelPath('qwen-gemma.gguf', 'fb'), 'fb');
  });

  test('unknown model name returns fallback', () => {
    assert.equal(resolvePromptFamilyForModelPath('/m/llama.gguf', 'fb'), 'fb');
  });

  test('explicit valid promptFamily wins; invalid falls back to path inference', () => {
    assert.equal(resolveHoldPromptFamily({ promptFamily: 'gemma', modelPath: '/m/qwen.gguf' }), 'gemma');
    assert.equal(resolveHoldPromptFamily({ promptFamily: 'GEMMA', modelPath: '/m/qwen.gguf' }), 'qwen');
    assert.equal(resolveHoldPromptFamily({ promptFamily: 5, modelPath: '/m/gemma.gguf' }), 'gemma');
    for (const o of [null, undefined, [], 'x', 5]) assert.equal(resolveHoldPromptFamily(o), L0_PROMPT_FAMILY);
  });
});
