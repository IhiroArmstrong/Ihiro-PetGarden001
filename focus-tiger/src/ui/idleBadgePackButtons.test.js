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
const src = readFileSync(join(here, 'idleBadgePackButtons.js'), 'utf8');

test('idle badge pack buttons keep per-badge download aria-labels', () => {
  assert.match(src, /BADGES_DOWNLOAD_ONE/);
  assert.match(src, /btn\.setAttribute\('aria-label'/);
  assert.match(src, /dataset\.testid = `yin-tip-badge-/);
});