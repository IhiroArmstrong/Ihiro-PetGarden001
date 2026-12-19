/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Z } from './zIndexLayers.js';

const src = readFileSync(new URL('./FocusCoinsPanelUI.js', import.meta.url), 'utf8');

test('FocusCoinsPanelUI lifts backdrop and panel above NARROW_SHELL on narrow viewports (<=767px)', () => {
  const mediaMatch = src.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n      \}/);
  assert.ok(mediaMatch, 'expected @media (max-width: 767px) narrow stacking rule');
  const block = mediaMatch[1];

  assert.match(block, /#yin-coin-panel-backdrop \{[\s\S]*?z-index: \$\{Z\.JOURNEY_LOG_DIM\} !important;/);
  assert.match(block, /\.yin-coin-panel \{[\s\S]*?z-index: \$\{Z\.NARROW_REMINDER\};/);
  assert.match(block, /max-height: min\(72vh, calc\(100dvh - 136px\), 640px\);/);

  assert.ok(Z.JOURNEY_LOG_DIM > Z.NARROW_SHELL, 'narrow backdrop stays above narrow idle shell CTAs');
  assert.ok(Z.JOURNEY_LOG_DIM < Z.NARROW_STAGE, 'narrow backdrop stays below phone topbar');
  assert.ok(Z.NARROW_REMINDER > Z.JOURNEY_LOG_DIM, 'narrow panel stays above its backdrop');
  assert.ok(Z.NARROW_REMINDER > Z.NARROW_SHELL, 'narrow panel stays above narrow idle shell CTAs');
});

test('FocusCoinsPanelUI keeps desktop default glass-card z-index tokens intact', () => {
  assert.match(src, /zIndex: Z\.OVERLAY_DIM/);
  assert.match(src, /\.yin-coin-panel \{[\s\S]*?z-index: \$\{Z\.GLASS_CARD\};/);
});

test('FocusCoinsPanelUI keeps all four collection tabs visible without horizontal clipping (develop 2-col grid supersedes #2197 flex-wrap)', () => {
  const tabsMatch = src.match(/\.yin-coin-panel__tabs \{([\s\S]*?)\}/);
  assert.ok(tabsMatch, 'expected .yin-coin-panel__tabs CSS rule');
  assert.match(tabsMatch[1], /display: grid;/);
  assert.match(tabsMatch[1], /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.doesNotMatch(tabsMatch[1], /overflow-x: auto;/);

  const tabMatch = src.match(/\.yin-coin-panel__tab \{([\s\S]*?)\}/);
  assert.ok(tabMatch, 'expected .yin-coin-panel__tab CSS rule');
  assert.match(tabMatch[1], /min-width: 0;/);
  assert.match(tabMatch[1], /text-align: center;/);
  assert.match(tabMatch[1], /white-space: normal;/);
  assert.doesNotMatch(tabMatch[1], /flex: 1 0 auto;/);
});
