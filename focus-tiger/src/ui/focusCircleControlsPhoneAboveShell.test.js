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
const src = readFileSync(join(here, 'FocusCircleControlsUI.js'), 'utf8');

test('phone: focus circle panel is lifted above the narrow idle shell (z 30)', () => {
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-phone #focus-circle-panel\.focus-circle-panel \{\s*z-index: \$\{Z\.NARROW_STAGE\} !important;/
  );
  assert.match(src, /import \{ Z \} from '\.\/zIndexLayers\.js';/);
  assert.ok(Z.NARROW_STAGE > Z.NARROW_SHELL, 'NARROW_STAGE must sit above NARROW_SHELL');
});
