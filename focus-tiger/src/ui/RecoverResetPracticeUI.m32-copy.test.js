/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import slice from '../locales/slices/fix-5173-f16-m30-m32-q40.json' with { type: 'json' };

test('M-32 Ground Next/Done copy exists in en/zh/ja slice', () => {
  assert.equal(slice.en.RESET_GROUND_NEXT, 'Next');
  assert.equal(slice.zh.RESET_GROUND_NEXT, '下一步');
  assert.equal(slice.ja.RESET_GROUND_NEXT, '次へ');
  assert.equal(slice.en.RESET_GROUND_DONE, 'Done');
  assert.equal(slice.zh.RESET_GROUND_DONE, '完成');
  assert.equal(slice.ja.RESET_GROUND_DONE, '完了');
});
