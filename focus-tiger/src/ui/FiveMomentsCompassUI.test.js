/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'FiveMomentsCompassUI.js'), 'utf8');

test('Compass moment chips and card buttons have :active press (Z Reflect)', () => {
  assert.match(src, /\.five-moments-compass__moment:active:not\(:disabled\)/);
  assert.match(src, /\.five-moments-compass__btn:active/);
  assert.match(src, /\.five-moments-compass__sitting-template:active/);
});

test('Tune my sitting omits Session sound (5173 #10–13)', () => {
  assert.doesNotMatch(src, /ritual-recipe-sound/);
  assert.doesNotMatch(src, /recipeEditSoundRow/);
});

test('J-24 prompt dropdown uses plain-language labels, not raw ids', () => {
  assert.match(src, /promptLabelKeyForId/);
  assert.match(src, /opt\.textContent = labelKey \? t\(labelKey\) : pid/);
  assert.doesNotMatch(
    src,
    /opt\.value = pid;\s*opt\.textContent = pid/
  );
});

test('J-25 sitting companion settings show gentle hints', () => {
  assert.match(src, /RITUAL_SITTING_STYLE_HINT/);
  assert.match(src, /RITUAL_RECIPE_EDIT_HINT/);
  assert.match(src, /five-moments-sitting-templates-hint/);
  assert.match(src, /ritual-recipe-edit-hint/);
  assert.match(src, /overflow-wrap: anywhere/);
});
