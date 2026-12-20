/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// #40: on Mac widescreen Home V2 the seasonal wash at z 0 was painted over by
// the opaque center stage (z 1) and side rails (z 12). Lock the desktop lift.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Z } from './zIndexLayers.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'SeasonalThemeChromeUI.js'), 'utf8');

test('#40 wash base stays z 0 with pointer-events none', () => {
  assert.match(src, /\.seasonal-theme-wash \{[^}]*z-index: \$\{Z\.WASH\};[^}]*pointer-events: none;/);
  assert.equal(Z.WASH, 0);
});

test('#40 desktop Home V2 lifts wash above center stage and rails, below overlay/whisper', () => {
  const block = src.match(/@media \(min-width: 900px\) \{[\s\S]*?\n        \}/);
  assert.ok(block, 'desktop media block missing');
  const css = block[0];
  assert.match(
    css,
    /html\[data-seasonal-theme\] body\.ft-home-layout-v2\.ft-home-v2-desktop \.seasonal-theme-wash \{\s*position: fixed;\s*z-index: \$\{Z\.CIRCLE\};/
  );
  assert.ok(Z.CIRCLE > Z.CLUSTER, 'wash must sit above side rails (CLUSTER 12)');
  assert.ok(Z.CIRCLE > Z.LOCAL, 'wash must sit above center stage (LOCAL 1)');
  assert.ok(Z.CIRCLE < Z.PANEL, 'wash must stay below #ui-overlay on Home V2 desktop (PANEL 15)');
  assert.ok(Z.CIRCLE < Z.OVERLAY_DIM, 'wash must stay below seasonal whisper (17)');
  // The lift never hides the layer or makes it clickable.
  assert.doesNotMatch(css, /display:\s*none|visibility:\s*hidden|pointer-events:\s*auto/);
});

test('#40 desktop winter wash uses a cool, translucent tint', () => {
  assert.match(src, /winter-quiet-wash"\] \{\s*background:\s*radial-gradient\(ellipse 90% 55% at 50% 8%, rgba\(214, 228, 240, 0\.34\)/);
});
