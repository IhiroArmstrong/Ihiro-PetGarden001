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
const src = readFileSync(join(here, 'customRitualPlaybackHud.js'), 'utf8');

test('playback HUD reuses sitting-shell dock and leave control', () => {
  assert.match(src, /bottom:96px/);
  assert.match(src, /custom-ritual-playback-leave/);
  assert.match(src, /CUSTOM_RITUALS_PLAYBACK_LEAVE/);
  assert.match(src, /OVERLAY_SOURCES\.CUSTOM_RITUAL/);
  assert.doesNotMatch(src, /onPracticeDay/);
});

test('playback HUD uses glass-card z-index token above the idle dock', () => {
  assert.match(src, /z-index:\s*var\(--z-glass-card\)/);
  assert.doesNotMatch(src, /z-index:\s*18/);
});
