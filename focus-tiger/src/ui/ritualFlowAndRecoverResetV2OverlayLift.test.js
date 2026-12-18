/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ritualFlowV2OverlayLiftCss } from './RitualFlowUI.js';
import { Z } from './zIndexLayers.js';

const here = dirname(fileURLToPath(import.meta.url));
const ritualSrc = readFileSync(join(here, 'RitualFlowUI.js'), 'utf8');
const recoverSrc = readFileSync(join(here, 'RecoverResetPracticeUI.js'), 'utf8');

test('RitualFlowUI lifts #ui-overlay above v2 rails, wide dock, and narrow shell while mounted', () => {
  const css = ritualFlowV2OverlayLiftCss();
  assert.match(
    css,
    new RegExp(
      'body\\.ft-home-layout-v2\\.ft-home-v2-desktop:has\\(#ritual-flow\\) #ui-overlay,\\s*' +
        'body\\.ft-home-layout-v2\\.ft-home-v2-tablet:has\\(#ritual-flow\\) #ui-overlay \\{\\s*' +
        'z-index: ' +
        Z.GLASS_CARD_FRONT +
        ';'
    )
  );
  assert.match(
    css,
    new RegExp(
      'body\\.ft-home-layout-v2\\.ft-home-v2-phone:has\\(#ritual-flow\\) #ui-overlay \\{\\s*' +
        'z-index: ' +
        Z.JOURNEY_LOG_DIM +
        ';'
    )
  );
  assert.match(
    css,
    new RegExp(
      'body\\.ft-home-layout-v2:has\\(#ritual-flow\\) #ritual-flow \\{[\\s\\S]*z-index: ' +
        Z.GLASS_CARD +
        ' !important;[\\s\\S]*max-height: calc\\(100vh - 160px\\);[\\s\\S]*overflow-y: auto;'
    )
  );
  assert.ok(Z.GLASS_CARD > Z.DOCK, '#ritual-flow inside #ui-overlay must sit above #session-start-dock (Z.DOCK)');
  assert.ok(Z.GLASS_CARD_FRONT > Z.DOCK, 'desktop/tablet lift must beat wide home dock');
  assert.ok(Z.GLASS_CARD_FRONT > Z.CLUSTER, 'desktop/tablet lift must beat v2 side columns');
  assert.ok(Z.JOURNEY_LOG_DIM > Z.NARROW_SHELL, 'phone lift must beat NarrowIdleShell');
});

test('RitualFlowUI uses Z tokens (no bare z-index literals) and injects overlay lift style', () => {
  assert.match(ritualSrc, /OVERLAY_LIFT_STYLE_ID/);
  assert.match(ritualSrc, /this\._ensureStyles\(\)/);
  assert.match(ritualSrc, /z-index: \$\{Z\.GLASS_CARD_FRONT\}/);
  assert.match(ritualSrc, /z-index: \$\{Z\.JOURNEY_LOG_DIM\}/);
});

test('RecoverResetPracticeUI lifts #ui-overlay above v2 desktop/tablet side rails while mounted', () => {
  assert.match(
    recoverSrc,
    /body\.ft-home-layout-v2\.ft-home-v2-desktop:has\(#\$\{ROOT_ID\}\) #ui-overlay,\s*body\.ft-home-layout-v2\.ft-home-v2-tablet:has\(#\$\{ROOT_ID\}\) #ui-overlay \{\s*z-index: \$\{Z\.GLASS_CARD_FRONT\};/
  );
  assert.ok(Z.GLASS_CARD_FRONT > Z.CLUSTER, 'tablet/desktop lift must clear z12 side rails');
  assert.ok(Z.GLASS_CARD_FRONT > Z.DOCK, 'tablet/desktop lift must clear z16 wide CTA dock');
});
