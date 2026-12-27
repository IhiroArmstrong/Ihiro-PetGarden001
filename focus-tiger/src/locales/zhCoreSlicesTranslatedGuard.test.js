/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const slicesDir = join(dirname(fileURLToPath(import.meta.url)), 'slices');
const HAN = /[\u4e00-\u9fff]/;

/** zh keys that previously still held the English source string. */
const TARGETS = [
  ['home-layout-v2-design-freeze.json', 'HOME_V2_WHERE_COPY'],
  ['cold-start-quiet-sit.json', 'COLD_START_GOAL_MINDFULNESS'],
  ['cold-start-quiet-sit.json', 'COLD_START_GOAL_MINDFULNESS_HINT'],
  ['cold-start-quiet-sit.json', 'COLD_START_DIRECT_SIT_HINT'],
  ['cold-start-goal-legacy-backup.json', 'CSGLB_OPTIONS_ARIA'],
  ['free-user-paid-feature-notice.json', 'FREE_USER_PAID_FEATURE_NOTICE_LEAD'],
  ['growth-journey-your-focus.json', 'GROWTH_JOURNEY_FOCUS_SUB_BEGIN'],
  ['growth-journey-your-focus.json', 'GROWTH_JOURNEY_FOCUS_SUB_PRACTICE'],
  ['growth-journey-your-focus.json', 'GROWTH_JOURNEY_FOCUS_SUB_STEADY']
];

const CORE_SLICES = [
  'home-layout-v2-design-freeze.json',
  'cold-start-quiet-sit.json',
  'cold-start-goal-legacy-backup.json',
  'free-user-paid-feature-notice.json',
  'growth-journey-your-focus.json'
];

test('nine core-slice zh strings are Chinese and no longer equal the English source', () => {
  assert.equal(TARGETS.length, 9);
  for (const [file, key] of TARGETS) {
    const slice = JSON.parse(readFileSync(join(slicesDir, file), 'utf8'));
    const zh = slice.zh?.[key];
    const en = slice.en?.[key];
    assert.equal(typeof zh, 'string', `${file} zh.${key} missing`);
    assert.ok(zh.trim().length > 0, `${file} zh.${key} is empty`);
    assert.match(zh, HAN, `${file} zh.${key} has no Chinese characters: ${zh}`);
    assert.notEqual(zh, en, `${file} zh.${key} still equals English`);
  }
});

test('every zh key in the five core slices is non-empty Chinese and does not equal its English source', () => {
  let checked = 0;
  for (const file of CORE_SLICES) {
    const slice = JSON.parse(readFileSync(join(slicesDir, file), 'utf8'));
    const zh = slice.zh ?? {};
    const keys = Object.keys(zh);
    assert.ok(keys.length > 0, `${file} zh section is empty`);
    for (const key of Object.keys(slice.en ?? {})) {
      assert.ok(Object.hasOwn(zh, key), `${file} zh.${key} missing`);
    }
    for (const key of keys) {
      const value = zh[key];
      const en = slice.en?.[key];
      assert.equal(typeof value, 'string', `${file} zh.${key} is not a string`);
      assert.ok(value.trim().length > 0, `${file} zh.${key} is empty`);
      assert.match(value, HAN, `${file} zh.${key} has no Chinese characters: ${value}`);
      assert.notEqual(value, en, `${file} zh.${key} still equals English`);
      checked += 1;
    }
  }
  assert.ok(checked >= TARGETS.length, `expected to check every zh key, checked ${checked}`);
});
