/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const src = readFileSync(new URL('./DailyNoticingUI.js', import.meta.url), 'utf8');

test('I-22: Daily noticing uses one glass card padding, no nested actions glass', () => {
  assert.match(src, /daily-noticing-card-styles-v2/);
  assert.match(src, /\.daily-noticing-card \{[\s\S]*padding: 16px 16px 14px/);
  const actions = src.match(/\.daily-noticing-card__actions \{[\s\S]*?\}/);
  assert.ok(actions, 'actions rule missing');
  assert.match(actions[0], /background: transparent/);
  assert.match(actions[0], /border: none/);
  assert.doesNotMatch(actions[0], /GLASS_FILL_STRONG|GLASS_SHADOW|backdrop-filter/);
});

test('I-22: Daily noticing replaces browser focus outline with soft focus-visible', () => {
  assert.match(src, /\.daily-noticing-card__btn:focus-visible/);
  assert.match(src, /\.daily-noticing-card__input:focus-visible/);
  assert.match(src, /outline: 2px solid #5c7a6c/);
  assert.match(src, /\.daily-noticing-card__btn \{[\s\S]*outline: none/);
  assert.match(src, /\.daily-noticing-card__input \{[\s\S]*outline: none/);
});
