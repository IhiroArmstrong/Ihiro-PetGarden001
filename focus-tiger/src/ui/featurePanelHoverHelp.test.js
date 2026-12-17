/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'featurePanelHoverHelp.js'), 'utf8');

test('panel hover help hides with opacity, not display none', () => {
  assert.match(src, /opacity: 0/);
  assert.match(src, /pointer-events: none/);
  assert.doesNotMatch(src, /display:\s*none/);
  assert.match(src, /:hover.*opacity: 1/s);
  assert.match(src, /:focus-within.*opacity: 1/s);
});

test('panel hover help uses a distinct class from onboarding-hint-help', () => {
  assert.match(src, /ft-feature-panel-hover-help/);
  assert.doesNotMatch(src, /className = 'onboarding-hint-help/);
});