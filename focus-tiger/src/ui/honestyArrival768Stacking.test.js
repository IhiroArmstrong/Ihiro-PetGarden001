/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  HONESTY_BACKDROP_ID,
  honestyNarrowLayerCss
} from './HonestyCheckInUI.js';
import {
  ARRIVAL_TABLET_LAYER_STYLE_ID,
  arrivalTabletLayerCss
} from './ArrivalPracticeUI.js';
import { Z } from './zIndexLayers.js';

const arrivalSrc = readFileSync(new URL('./ArrivalPracticeUI.js', import.meta.url), 'utf8');

test('768 tablet Honesty panel lifts #ui-overlay above side columns (CLUSTER) and dock CTAs (DOCK) while mounted', () => {
  const css = honestyNarrowLayerCss();
  assert.match(css, /@media \(min-width: 480px\) and \(max-width: 899px\)/);
  const lift = css.match(
    /body\.ft-home-layout-v2\.ft-home-v2-tablet:has\(#honesty-check-in\) #ui-overlay \{\s*z-index: (\d+);/
  );
  assert.ok(lift, 'tablet-scoped :has(#honesty-check-in) overlay lift rule');
  const z = Number(lift[1]);
  assert.equal(z, Z.JOURNEY_LOG_DIM);
  assert.ok(z > Z.CLUSTER, 'above left/right columns (CLUSTER 12)');
  assert.ok(z > Z.DOCK, 'above bottom CTAs / dock (DOCK 16)');
});

test('768 tablet Honesty backdrop clears the 48px top bar and panel constrains max-height', () => {
  const css = honestyNarrowLayerCss();
  const bd = css.match(
    new RegExp(
      'body\\.ft-home-layout-v2\\.ft-home-v2-tablet #' + HONESTY_BACKDROP_ID + ' \\{([\\s\\S]*?)\\}'
    )
  );
  assert.ok(bd, 'tablet backdrop rule');
  assert.match(bd[1], /top: var\(--ft-v2-topbar-height, 48px\);/);
  const bdZ = bd[1].match(/z-index: (\d+);/);
  assert.ok(bdZ && Number(bdZ[1]) < Z.PANEL, 'backdrop stays below panel');

  const panel = css.match(
    /body\.ft-home-layout-v2\.ft-home-v2-tablet #honesty-check-in \{([\s\S]*?)\}/
  );
  assert.ok(panel, 'tablet honesty panel clearance rule');
  assert.match(panel[1], /max-height: calc\(100dvh - var\(--ft-v2-topbar-height, 48px\)/);
  assert.match(panel[1], /overflow-y: auto;/);
});

test('768 tablet Arrival panel lifts #ui-overlay above side columns and dock CTAs while mounted', () => {
  assert.equal(ARRIVAL_TABLET_LAYER_STYLE_ID, 'arrival-practice-tablet-layer-styles');
  const css = arrivalTabletLayerCss();
  assert.match(css, /@media \(min-width: 480px\) and \(max-width: 899px\)/);
  const lift = css.match(
    /body\.ft-home-layout-v2\.ft-home-v2-tablet:has\(#arrival-practice\) #ui-overlay \{\s*z-index: (\d+);/
  );
  assert.ok(lift, 'tablet-scoped :has(#arrival-practice) overlay lift rule');
  const z = Number(lift[1]);
  assert.equal(z, Z.JOURNEY_LOG_DIM);
  assert.ok(z > Z.CLUSTER, 'above left/right columns (CLUSTER 12)');
  assert.ok(z > Z.DOCK, 'above bottom CTAs / dock (DOCK 16)');

  const panel = css.match(
    /body\.ft-home-layout-v2\.ft-home-v2-tablet #arrival-practice \{([\s\S]*?)\}/
  );
  assert.ok(panel, 'tablet arrival panel clearance rule');
  assert.match(panel[1], /max-height: calc\(100dvh - var\(--ft-v2-topbar-height, 48px\)/);
  assert.match(panel[1], /overflow-y: auto;/);
});

test('ArrivalPracticeUI injects tablet layer styles when mounting root and removes root on hide', () => {
  assert.match(arrivalSrc, /_ensureRoot\(\) \{\s*if \(this\.root\) return;\s*ensureArrivalTabletLayerStyles\(\);/);
  assert.match(arrivalSrc, /this\.root\.remove\(\);\s*this\.root = null;/);
});
