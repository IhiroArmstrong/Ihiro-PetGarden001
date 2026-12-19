/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  HONESTY_BRIDGE_BACKDROP_ID,
  honestyBridgeNarrowLayerCss
} from './HonestyBridgeCtaUI.js';
import { Z } from './zIndexLayers.js';

const src = readFileSync(new URL('./HonestyBridgeCtaUI.js', import.meta.url), 'utf8');

test('375 Honesty bridge CTA lifts #ui-overlay above the phone left column and narrow idle shell only while mounted', () => {
  const css = honestyBridgeNarrowLayerCss();
  assert.match(css, /@media \(max-width: 479px\)/);
  const lift =
    /body\.ft-home-layout-v2\.ft-home-v2-phone:has\(#honesty-bridge-cta\) #ui-overlay \{\s*z-index: (\d+);/;
  const m = css.match(lift);
  assert.ok(m, 'phone-scoped :has(#honesty-bridge-cta) overlay lift rule');
  assert.equal(Number(m[1]), Z.JOURNEY_LOG_DIM);
  // Above #ft-home-v2-left (CLUSTER 12) and #ft-narrow-idle-shell (NARROW_SHELL 30),
  // below the phone top bar (NARROW_STAGE 32).
  assert.ok(Number(m[1]) > Z.CLUSTER);
  assert.ok(Number(m[1]) > Z.NARROW_SHELL);
  assert.ok(Number(m[1]) < Z.NARROW_STAGE);
});

test('375 Honesty bridge CTA ships a full-viewport backdrop under the card, hidden elsewhere', () => {
  const css = honestyBridgeNarrowLayerCss();
  assert.equal(HONESTY_BRIDGE_BACKDROP_ID, 'honesty-bridge-cta-backdrop');
  assert.match(css, /#honesty-bridge-cta-backdrop \{\s*display: none;\s*\}/);
  const bd = css.match(
    /body\.ft-home-layout-v2\.ft-home-v2-phone #honesty-bridge-cta-backdrop \{([\s\S]*?)\}/
  );
  assert.ok(bd, 'phone backdrop rule');
  assert.match(bd[1], /position: fixed;/);
  assert.match(bd[1], /inset: 0;/);
  assert.match(bd[1], /pointer-events: auto;/);
  const z = bd[1].match(/z-index: (\d+);/);
  assert.ok(z);
  assert.equal(Number(z[1]), Z.WITNESS);
  assert.ok(Number(z[1]) < Z.GLASS_CARD, 'backdrop stays below the bridge card (GLASS_CARD 18)');
});

test('Honesty bridge CTA mounts and removes its backdrop with the card root', () => {
  assert.match(src, /ensureHonestyBridgeNarrowLayerStyles\(\);\s*this\._ensureBackdrop\(\);/);
  assert.match(src, /backdrop\.id = HONESTY_BRIDGE_BACKDROP_ID;/);
  assert.match(src, /this\.backdrop\?\.remove\(\);\s*this\.backdrop = null;/);
  assert.ok(src.includes('z-index:\${Z.GLASS_CARD}'), 'bridge card keeps its own GLASS_CARD tier');
});
