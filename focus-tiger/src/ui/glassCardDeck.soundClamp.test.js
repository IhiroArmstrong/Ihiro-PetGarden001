/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  clampGlassCardDragPosition,
  clampSoundPanelDragPosition
} from './glassCardDeck.js';

const W = 240;
const H = 360;

test('E-12 Sound panel drag clamps at the extreme top-left', () => {
  const pos = clampSoundPanelDragPosition(-220, -400, W, H, 1280, 800);
  assert.deepEqual(pos, { left: 8, top: 8 });
  const narrow = clampSoundPanelDragPosition(-192, -50, W, H, 375, 812);
  assert.deepEqual(narrow, { left: 8, top: 8 });
});

test('E-12 Sound panel drag clamps at the extreme bottom-right', () => {
  assert.deepEqual(
    clampSoundPanelDragPosition(5000, 5000, W, H, 1280, 800),
    { left: 1280 - W - 8, top: 800 - H - 8 }
  );
  assert.deepEqual(
    clampSoundPanelDragPosition(5000, 5000, W, H, 375, 812),
    { left: 375 - W - 8, top: 812 - H - 8 }
  );
});

test('E-12 Sound panel larger than the viewport pins to the 8px inset', () => {
  assert.deepEqual(
    clampSoundPanelDragPosition(-100, -100, 400, 900, 375, 812),
    { left: 8, top: 8 }
  );
});

test('other glass cards keep the shared deck clamp', () => {
  assert.deepEqual(clampGlassCardDragPosition(-1000, -1000, W, 1280, 800), {
    left: -W + 48,
    top: 0
  });
  const src = readFileSync(new URL('./glassCardDeck.js', import.meta.url), 'utf8');
  assert.match(src, /drag\.card\.id === 'ambient-soundscape-panel'/);
});
