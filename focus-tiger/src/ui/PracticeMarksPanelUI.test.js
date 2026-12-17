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
const src = readFileSync(join(here, 'PracticeMarksPanelUI.js'), 'utf8');

test('Practice marks panel reads idle badge pack and shows empty state', () => {
  assert.match(src, /syncAndReadIdleBadgePack/);
  assert.match(src, /practice-marks-panel-empty/);
  assert.match(src, /PRACTICE_MARKS_PANEL_EMPTY/);
  assert.match(src, /fillIdleBadgePackRow/);
  assert.match(src, /practice-marks-panel__hint/);
  assert.match(src, /PRACTICE_MARKS_PANEL_DOWNLOAD_HINT/);
  assert.match(src, /hintEl\.hidden = !hasBadges/);
  assert.doesNotMatch(src, /TIP_BADGES_DOWNLOAD_HINT/);
});