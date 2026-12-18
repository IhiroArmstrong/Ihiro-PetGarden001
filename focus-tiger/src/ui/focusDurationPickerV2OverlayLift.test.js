/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 9-J: 768x1024 Focus duration picker edges clipped by Home v2 side columns.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { Z } from './zIndexLayers.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'FocusDurationPickerUI.js'), 'utf8');

describe('FocusDurationPickerUI home v2 overlay lift (Wave 9-J)', () => {
  it('lifts #ui-overlay to the panel tier while the picker is mounted on tablet / desktop v2', () => {
    assert.match(
      src,
      /body\.ft-home-layout-v2\.ft-home-v2-tablet:has\(#focus-duration-picker\) #ui-overlay/
    );
    assert.match(
      src,
      /body\.ft-home-layout-v2\.ft-home-v2-desktop:has\(#focus-duration-picker\) #ui-overlay/
    );
    assert.match(src, /z-index: \$\{Z\.PANEL\};/);
  });

  it('panel tier sits above v2 side columns (12) and top bar (14), below docks / modals (16+)', () => {
    assert.ok(Z.PANEL > Z.CLUSTER, 'above side columns');
    assert.ok(Z.PANEL > Z.WITNESS, 'above top bar tier');
    assert.ok(Z.PANEL < Z.DOCK, 'below centre dock / modal tier');
  });

  it('does not change the phone band stacking and injects the style once from the constructor', () => {
    assert.doesNotMatch(src, /ft-home-v2-phone:has\(#focus-duration-picker\)/);
    assert.match(src, /injectV2OverlayLiftStyles\(\);/);
    assert.match(src, /document\.getElementById\(V2_OVERLAY_LIFT_STYLE_ID\)\) return;/);
  });

  it('uses no bare numeric z-index literal and keeps the existing absolute panel positioning', () => {
    assert.doesNotMatch(src, /z-index:\s*\d/);
    assert.match(src, /'position:absolute'/);
    assert.match(src, /`z-index:\$\{Z\.PANEL\}`/);
  });

  it('still mounts the picker inside #ui-overlay', () => {
    assert.match(src, /document\.getElementById\('ui-overlay'\) \|\| document\.body/);
  });
});
