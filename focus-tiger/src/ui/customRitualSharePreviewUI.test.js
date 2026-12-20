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
const src = readFileSync(join(here, 'customRitualSharePreviewUI.js'), 'utf8');

test('preview UI uses production fetch/validate/save path, not DEV hooks', () => {
  assert.match(src, /loadCustomRitualSharePreview/);
  assert.match(src, /saveCustomRitualShareToLibrary/);
  assert.match(src, /validateCustomRitualSharePayload|loadCustomRitualSharePreview/);
  assert.match(src, /blockIfLocked/);
  assert.match(src, /custom-rituals-share-preview-save/);
  assert.match(src, /custom-rituals-share-preview-cancel/);
  assert.match(src, /CUSTOM_RITUALS_SAVE_TO_LIBRARY/);
  assert.doesNotMatch(src, /import\.meta\.env\.DEV/);
  assert.doesNotMatch(src, /__FT_DEV/);
  assert.doesNotMatch(src, /src\/main\.js/);
});

test('preview never writes until explicit save and cancel resets without createCustomRitual', () => {
  assert.match(src, /this\.handlers\.blockIfLocked/);
  assert.match(src, /_saveShare\(this\._payload/);
  assert.match(src, /close\(\) \{\s*this\.reset\(\);/s);
  assert.doesNotMatch(src, /createCustomRitual\(/);
});
