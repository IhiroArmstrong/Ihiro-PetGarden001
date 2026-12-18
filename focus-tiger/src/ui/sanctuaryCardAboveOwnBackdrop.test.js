/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Unlock Sanctuary card (#yin-sanctuary-card) must paint above its own
 * blurred backdrop (#yin-sanctuary-backdrop, SUPPORT_MODAL 26) even though
 * the glass-card deck writes an inline z-index of 18/19.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Z, REGISTERED_Z_VALUES } from './zIndexLayers.js';

const src = readFileSync(new URL('./SanctuaryUnlockUI.js', import.meta.url), 'utf8');

const LIFT = /#yin-sanctuary-card\.yin-sanctuary \{([\s\S]*?)\n\s*\}/;

test('sanctuary card is lifted to SANCTUARY_CARD above its SUPPORT_MODAL backdrop', () => {
  const m = src.match(LIFT);
  assert.ok(m, 'lift rule present');
  assert.match(m[1], /z-index: \$\{Z\.SANCTUARY_CARD\} !important;/);
  assert.doesNotMatch(m[1], /z-index:\s*\d/, 'no bare z-index literal');
  assert.ok(REGISTERED_Z_VALUES.has(Z.SANCTUARY_CARD));
  // Backdrop is created with zIndex: Z.SUPPORT_MODAL.
  assert.match(src, /id: 'yin-sanctuary-backdrop',[\s\S]*?zIndex: Z\.SUPPORT_MODAL,/);
  assert.ok(Z.SANCTUARY_CARD > Z.SUPPORT_MODAL);
  // Deck inline values are GLASS_CARD (18) / GLASS_CARD_FRONT (19).
  assert.ok(Z.SANCTUARY_CARD > Z.GLASS_CARD_FRONT);
  // Toasts stay above the card.
  assert.ok(Z.SANCTUARY_CARD < Z.TOAST);
});

test('base sanctuary card rule keeps SANCTUARY_CARD and safe sizing', () => {
  const base = src.match(/\n\s*\.yin-sanctuary \{([\s\S]*?)\n\s*\}/);
  assert.ok(base, 'base rule present');
  assert.match(base[1], /z-index: \$\{Z\.SANCTUARY_CARD\};/);
  assert.match(base[1], /width: min\(400px, calc\(100vw - 40px\)\);/);
});
