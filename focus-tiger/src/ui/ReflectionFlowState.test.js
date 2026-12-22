/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 2 — ReflectionFlowState (pure state machine, no DOM).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  REFLECTION_QUESTION_KEYS,
  REFLECTION_ANSWER_FIELDS,
  ReflectionFlowState
} from './ReflectionFlowState.js';

test('constants: three question keys aligned with three answer fields, frozen', () => {
  assert.deepEqual([...REFLECTION_QUESTION_KEYS], ['REFLECTION_Q1', 'REFLECTION_Q2', 'REFLECTION_Q3']);
  assert.deepEqual([...REFLECTION_ANSWER_FIELDS], ['notice', 'emotion', 'nextFocus']);
  assert.equal(REFLECTION_QUESTION_KEYS.length, REFLECTION_ANSWER_FIELDS.length);
  assert.ok(Object.isFrozen(REFLECTION_QUESTION_KEYS));
  assert.ok(Object.isFrozen(REFLECTION_ANSWER_FIELDS));
});

test('fresh state starts at step 0 with null answers and is not done', () => {
  const flow = new ReflectionFlowState();
  assert.equal(flow.questionCount, 3);
  assert.equal(flow.stepIndex, 0);
  assert.deepEqual(flow.answers, [null, null, null]);
  assert.equal(flow.isDone(), false);
  assert.equal(flow.hasAnyAnswer(), false);
  assert.deepEqual(flow.getResult(), {});
});

test('answers are trimmed and mapped to notice / emotion / nextFocus in order', () => {
  const flow = new ReflectionFlowState();
  flow.submit('  breath  ');
  assert.equal(flow.stepIndex, 1);
  flow.submit('calm\n');
  flow.submit('\tsteady\t');
  assert.equal(flow.isDone(), true);
  assert.deepEqual(flow.getResult(), { notice: 'breath', emotion: 'calm', nextFocus: 'steady' });
  assert.equal(flow.hasAnyAnswer(), true);
});

test('Japanese answers are preserved verbatim after trimming', () => {
  const flow = new ReflectionFlowState();
  flow.submit('　呼吸がゆっくりになった　');
  flow.skip();
  flow.submit('明日も座りたい');
  const result = flow.getResult();
  assert.equal(result.emotion, undefined);
  assert.equal(result.nextFocus, '明日も座りたい');
  // U+3000 ideographic space is WhiteSpace per ECMAScript trim().
  assert.equal(result.notice, '呼吸がゆっくりになった');
});

test('blank, whitespace-only, missing and non-string answers count as no answer', () => {
  const flow = new ReflectionFlowState();
  flow.submit();
  flow.submit('   ');
  flow.submit(42);
  assert.equal(flow.isDone(), true);
  assert.deepEqual(flow.answers, [null, null, null]);
  assert.equal(flow.hasAnyAnswer(), false);
  assert.deepEqual(flow.getResult(), {});
  const flow2 = new ReflectionFlowState();
  flow2.submit(null);
  flow2.submit({});
  assert.deepEqual(flow2.answers.slice(0, 2), [null, null]);
});

test('skip records null for the current question and advances one step', () => {
  const flow = new ReflectionFlowState();
  flow.submit('seen');
  flow.skip();
  assert.equal(flow.stepIndex, 2);
  assert.deepEqual(flow.answers, ['seen', null, null]);
  assert.equal(flow.isDone(), false);
});

test('submit and skip after completion are ignored', () => {
  const flow = new ReflectionFlowState();
  flow.submit('a');
  flow.submit('b');
  flow.submit('c');
  flow.submit('late');
  flow.skip();
  assert.equal(flow.stepIndex, 3);
  assert.deepEqual(flow.answers, ['a', 'b', 'c']);
  assert.deepEqual(flow.getResult(), { notice: 'a', emotion: 'b', nextFocus: 'c' });
});

test('abandonRest marks the flow done and keeps earlier answers', () => {
  const flow = new ReflectionFlowState();
  flow.submit('kept');
  flow.abandonRest();
  assert.equal(flow.isDone(), true);
  assert.deepEqual(flow.answers, ['kept', null, null]);
  assert.deepEqual(flow.getResult(), { notice: 'kept' });
  flow.submit('ignored');
  assert.deepEqual(flow.getResult(), { notice: 'kept' });
});

test('abandonRest before any answer yields an empty result', () => {
  const flow = new ReflectionFlowState();
  flow.abandonRest();
  assert.equal(flow.isDone(), true);
  assert.equal(flow.hasAnyAnswer(), false);
  assert.deepEqual(flow.getResult(), {});
});

test('custom question count sizes the answer slots; extra answers beyond the field list are dropped', () => {
  const one = new ReflectionFlowState(1);
  assert.deepEqual(one.answers, [null]);
  one.submit('only');
  assert.equal(one.isDone(), true);
  assert.deepEqual(one.getResult(), { notice: 'only' });

  const five = new ReflectionFlowState(5);
  for (const a of ['1', '2', '3', '4', '5']) five.submit(a);
  assert.equal(five.isDone(), true);
  assert.deepEqual(five.getResult(), { notice: '1', emotion: '2', nextFocus: '3' });

  const zero = new ReflectionFlowState(0);
  assert.equal(zero.isDone(), true);
  zero.submit('x');
  assert.equal(zero.stepIndex, 0);
});

test('getResult returns a fresh object each call', () => {
  const flow = new ReflectionFlowState();
  flow.submit('a');
  const r1 = flow.getResult();
  r1.notice = 'mutated';
  assert.deepEqual(flow.getResult(), { notice: 'a' });
});
