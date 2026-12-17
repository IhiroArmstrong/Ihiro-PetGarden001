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
import { SEASONAL_WHISPER_HOLD_MS } from './SeasonalThemeChromeUI.js';

const here = dirname(fileURLToPath(import.meta.url));

test('Q-40 seasonal wash alphas are stronger and style sheet is v2', () => {
  const src = readFileSync(join(here, 'SeasonalThemeChromeUI.js'), 'utf8');
  assert.match(src, /seasonal-theme-wash-styles-v2/);
  assert.match(src, /rgba\(255, 250, 240, 0\.46\)/);
  assert.match(src, /rgba\(170, 195, 215, 0\.28\)/);
  // Old faint winter alphas must be gone.
  assert.equal(src.includes('rgba(255, 250, 240, 0.28)'), false);
  assert.equal(src.includes('rgba(170, 195, 215, 0.16)'), false);
});

test('Q-40 whisper hold is lengthened and exposes a dismiss control', () => {
  assert.ok(SEASONAL_WHISPER_HOLD_MS >= 9000);
  const src = readFileSync(join(here, 'SeasonalThemeChromeUI.js'), 'utf8');
  assert.match(src, /seasonal-theme-whisper-dismiss/);
  assert.match(src, /SEASONAL_WHISPER_DISMISS_ARIA/);
  assert.equal(src.includes('HOLD_MS = 4200'), false);
});

test('Q-40 dismiss aria copy exists in en/zh/ja slice', () => {
  assert.ok(slice.en.SEASONAL_WHISPER_DISMISS_ARIA.length > 0);
  assert.ok(slice.zh.SEASONAL_WHISPER_DISMISS_ARIA.length > 0);
  assert.ok(slice.ja.SEASONAL_WHISPER_DISMISS_ARIA.length > 0);
});
