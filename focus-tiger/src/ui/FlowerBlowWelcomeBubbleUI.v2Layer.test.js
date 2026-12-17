/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 5173 narrow home v2: the flower-blow welcome bubble lives in `#ui-overlay`
 * (z10) while the v2 left column sits on body at z12, so the column painted
 * over the bubble. Contract: while the bubble is mounted on home v2,
 * `#ui-overlay` is lifted above the v2 columns but stays below the landscape
 * hint / docks and the modal tiers.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Z } from './zIndexLayers.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

const RULE =
  /body\.ft-home-layout-v2:has\(#\$\{ROOT_ID\}\) #ui-overlay \{\s*z-index: \$\{Z\.([A-Z_]+)\};\s*\}/;

test('welcome bubble lifts #ui-overlay above v2 columns only while mounted', () => {
  const src = read('./FlowerBlowWelcomeBubbleUI.js');
  const m = src.match(RULE);
  assert.ok(m, 'missing :has(#flower-blow-welcome-bubble) overlay lift rule');
  // Rule is injected into the bubble's own stylesheet.
  assert.match(src, /style\.textContent \+= `\s*body\.ft-home-layout-v2:has/);
  const lift = Z[m[1]];
  assert.equal(typeof lift, 'number');
  // Above v2 side columns (CLUSTER = 12) and the default overlay tier (10).
  assert.ok(lift > Z.CLUSTER, `lift ${lift} must be > CLUSTER ${Z.CLUSTER}`);
  assert.ok(lift > Z.UI_OVERLAY);
  // Below landscape suggest / docks (16) and modal tiers (17+).
  assert.ok(lift < Z.DOCK, `lift ${lift} must be < DOCK ${Z.DOCK}`);
  assert.ok(lift < Z.OVERLAY_DIM);
  assert.ok(lift < Z.GLASS_CARD);
  assert.ok(lift < Z.SUPPORT_MODAL);
});

test('landscape suggest stays on the dock tier so it is never under the lifted overlay', () => {
  const src = read('./LandscapeSuggestUI.js');
  assert.match(src, /z-index: \$\{Z\.DOCK\};/);
});
