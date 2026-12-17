/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import slice from '../locales/slices/fix-5173-f16-m30-m32-q40.json' with { type: 'json' };

const here = dirname(fileURLToPath(import.meta.url));

test('F-16 Write your own hides the 6-option grid and offers Back to options', () => {
  const src = readFileSync(join(here, 'ArrivalPracticeUI.js'), 'utf8');
  assert.match(src, /if \(!this\._showTyped\)/);
  assert.match(src, /arrival-choose-icon-grid/);
  assert.match(src, /ARRIVAL_CHOOSE_BACK_TO_OPTIONS/);
  assert.match(src, /arrival-choose-typed-toggle/);
  // Grid append is gated; typed toggle always present.
  assert.ok(src.indexOf('arrival-choose-icon-grid') < src.indexOf('arrival-choose-typed-toggle'));
});

test('F-16 Back to options copy exists in en/zh/ja slice', () => {
  assert.equal(slice.en.ARRIVAL_CHOOSE_BACK_TO_OPTIONS, 'Back to options');
  assert.equal(slice.zh.ARRIVAL_CHOOSE_BACK_TO_OPTIONS, '返回选项');
  assert.equal(slice.ja.ARRIVAL_CHOOSE_BACK_TO_OPTIONS, '選択肢に戻る');
});
