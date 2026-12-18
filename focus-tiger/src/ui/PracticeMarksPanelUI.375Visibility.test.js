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
const src = readFileSync(join(here, 'PracticeMarksPanelUI.js'), 'utf8');

test('375 phone band elevates PracticeMarksPanelUI and its backdrop above NarrowIdleShell', () => {
  assert.match(src, /className:\s*'practice-marks-panel__backdrop'/);
  assert.match(src, /zIndex:\s*Z\.OVERLAY_DIM/);

  const phoneBlockMatch = src.match(
    /@media \(max-width: 479px\) \{([\s\S]*?)\n\s*\}\n\s*@media \(min-width: 480px\)/
  );
  assert.ok(phoneBlockMatch, 'expected @media (max-width: 479px) block');
  const phoneCss = phoneBlockMatch[1];

  assert.match(
    phoneCss,
    /\.practice-marks-panel__backdrop\s*\{[\s\S]*?z-index:\s*\$\{Z\.JOURNEY_LOG_DIM\}\s*!important;/
  );
  assert.match(
    phoneCss,
    /\.practice-marks-panel\s*\{[\s\S]*?z-index:\s*\$\{Z\.NARROW_STAGE\}\s*!important;/
  );
  assert.ok(
    Z.JOURNEY_LOG_DIM > Z.NARROW_SHELL,
    'phone backdrop must sit above NarrowIdleShell'
  );
  assert.ok(
    Z.NARROW_STAGE > Z.JOURNEY_LOG_DIM,
    'phone panel must sit above its own backdrop'
  );
  assert.match(phoneCss, /transition:\s*none;/);
});

test('PracticeMarksPanelUI hides cleanly when [hidden] and preserves 1280 wide layout', () => {
  assert.match(
    src,
    /\.practice-marks-panel\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/
  );
  assert.match(
    src,
    /@media \(min-width: 480px\)\s*\{\s*\.practice-marks-panel\s*\{[\s\S]*?left:\s*auto;[\s\S]*?right:\s*max\(24px,[\s\S]*?transform:\s*none;/
  );
});

test('PracticeMarksPanelUI supports Escape dismissal and cleans up listeners/timers', () => {
  assert.match(src, /event\.key === 'Escape'/);
  assert.match(src, /window\.addEventListener\('keydown', this\._onKeyDown\)/);
  assert.match(src, /window\.removeEventListener\('keydown', this\._onKeyDown\)/);
  assert.match(src, /window\.clearTimeout\(this\._closeTimer\)/);
});
