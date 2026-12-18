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
const src = readFileSync(join(here, 'customRitualsLibraryPlaybackEntry.js'), 'utf8');
const idle = readFileSync(join(here, 'customRitualsLibraryIdleSurface.js'), 'utf8');

test('start practice is attached on list and saved editor', () => {
  assert.match(src, /CUSTOM_RITUALS_START/);
  assert.match(src, /custom-rituals-editor-start/);
  assert.match(src, /onStartPractice/);
  assert.match(src, /_startFromEditor/);
  assert.match(src, /_blockIfLocked/);
  assert.match(idle, /hasCustomRitualAccess/);
  assert.match(idle, /onMembership/);
  assert.match(idle, /yin-support-membership-cta/);
  assert.match(src, /custom-rituals-list-item-\$\{ritual\.id\}/);
  assert.match(src, /custom-rituals-library-panel__list-actions/);
  assert.match(idle, /CustomRitualsLibraryPanelWithPlayback/);
  assert.match(idle, /createCustomRitualPlaybackController/);
  assert.doesNotMatch(src, /onPracticeDay/);
  assert.doesNotMatch(idle, /practiceAggregate/);
});
