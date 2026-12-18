/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Z } from './zIndexLayers.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'FocusSitAdjustUI.js'), 'utf8');

test('FocusSitAdjustUI lifts above Home Layout v2 rails (Z.DOCK > Z.CLUSTER)', () => {
  assert.ok(Z.DOCK > Z.CLUSTER, 'Z.DOCK must stack above Z.CLUSTER');
  assert.match(
    src,
    /body\.ft-home-layout-v2 #focus-sit-adjust\s*\{[\s\S]*?z-index:\s*\$\{Z\.DOCK\}/,
    'Home Layout v2 rule must raise #focus-sit-adjust to Z.DOCK'
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2 #focus-sit-adjust\s*\{[\s\S]*?top:\s*calc\(var\(--ft-home-v2-topbar-h,\s*48px\)\s*\+\s*16px\)/,
    'Wide/tablet Home Layout v2 rule must clear the 48px top bar'
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2 #focus-sit-adjust\s*\{[\s\S]*?left:\s*50%[\s\S]*?transform:\s*translateX\(-50%\)/,
    'Wide/tablet Home Layout v2 rule must center inside the center stage instead of colliding with the left rail'
  );
});

test('FocusSitAdjustUI clears narrow portrait cards and immersive buttons on <=599px / ft-narrow-shell', () => {
  assert.match(
    src,
    /body\.ft-narrow-shell #focus-sit-adjust[\s\S]*?top:\s*auto;[\s\S]*?bottom:\s*calc\(172px \+ env\(safe-area-inset-bottom, 0px\)\);[\s\S]*?z-index:\s*\$\{Z\.DOCK\}/,
    'Narrow shell rule must anchor above immersive controls at Z.DOCK'
  );
  assert.match(
    src,
    /@media \(max-width: 599px\)\s*\{[\s\S]*?body\.ft-home-layout-v2 #focus-sit-adjust\s*\{[\s\S]*?top:\s*auto;[\s\S]*?bottom:\s*calc\(172px \+ env\(safe-area-inset-bottom, 0px\)\)/,
    'Narrow media query fallback must keep #focus-sit-adjust below Yin stage and above immersive pills'
  );
});
