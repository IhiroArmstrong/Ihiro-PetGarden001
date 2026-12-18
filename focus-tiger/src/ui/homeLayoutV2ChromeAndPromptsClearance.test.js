/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readUi = (name) => fs.readFileSync(path.join(__dirname, name), 'utf8');

const TARGET_FILES = [
  'AwakenInviteUI.js',
  'SeasonalThemeChromeUI.js',
  'EmailJourneyEmptyLibraryChipUI.js',
  'SoftUpdatePromptUI.js',
  'FocusCircleBesideSeatsChrome.js',
  'FocusCirclePresenceChrome.js',
  'FocusCircleWitnessChrome.js',
  'MindflowNebulaChromeUI.js'
];

test('all 8 Home v2 chrome & prompt files avoid raw numeric z-index literals', () => {
  for (const file of TARGET_FILES) {
    const src = readUi(file);
    assert.doesNotMatch(
      src,
      /z-index\s*:\s*-?\d+/,
      `${file} must use Z.* tokens instead of raw z-index literals`
    );
  }
});

test('AwakenInviteUI clears 48px Home v2 top bar and elevates #ui-overlay on phone', () => {
  const src = readUi('AwakenInviteUI.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2\s+\.awaken-invite\s*\{[\s\S]*?top:\s*calc\(var\(--ft-v2-top,\s*56px\)\s*\+\s*8px\)/
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-phone:has\(#\$\{ROOT_ID\}\.is-visible\)\s+#ui-overlay\s*\{[\s\S]*?z-index:\s*\$\{Z\.NARROW_REMINDER\}/
  );
});

test('SeasonalThemeChromeUI whisper clears 48px Home v2 top bar and elevates #ui-overlay on phone', () => {
  const src = readUi('SeasonalThemeChromeUI.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2\s+\.seasonal-theme-whisper\s*\{[\s\S]*?top:\s*calc\(var\(--ft-v2-top,\s*56px\)\s*\+\s*8px\)\s*!important/
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-phone:has\(#\$\{WHISPER_ID\}\.is-visible\)\s+#ui-overlay\s*\{[\s\S]*?z-index:\s*\$\{Z\.NARROW_REMINDER\}/
  );
});

test('EmailJourneyEmptyLibraryChipUI clears Begin Practice on wide and narrow Home CTAs on phone', () => {
  const src = readUi('EmailJourneyEmptyLibraryChipUI.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-desktop\s+\.email-journey-empty-library-chip,[\s\S]*?bottom:\s*calc\(var\(--ft-v2-bottom,\s*88px\)\s*\+\s*136px\)/
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-phone\s+\.email-journey-empty-library-chip\s*\{[\s\S]*?bottom:\s*calc\(272px\s*\+\s*env\(safe-area-inset-bottom,\s*0px\)\)/
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-phone:has\(#\$\{ROOT_ID\}:not\(\[hidden\]\)\)\s+#ui-overlay\s*\{[\s\S]*?z-index:\s*\$\{Z\.NARROW_REMINDER\}/
  );
});

test('SoftUpdatePromptUI clears left rail on wide/tablet and bottom CTAs on phone', () => {
  const src = readUi('SoftUpdatePromptUI.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-desktop\s+\.ft-soft-update-prompt-wrap,[\s\S]*?var\(--ft-v2-side,\s*232px\)/
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-phone\s+\.ft-soft-update-prompt-wrap\s*\{[\s\S]*?top:\s*calc\(var\(--ft-v2-top,\s*56px\)\s*\+\s*6px\)[\s\S]*?z-index:\s*\$\{Z\.HINT_BUBBLE\}/
  );
});

test('FocusCircleBesideSeatsChrome clears Home v2 left rail on desktop and tablet', () => {
  const src = readUi('FocusCircleBesideSeatsChrome.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-desktop\s+\.focus-circle-beside-seats,[\s\S]*?var\(--ft-v2-side,\s*232px\)/
  );
});

test('FocusCirclePresenceChrome centers in Home v2 center stage across all 3 bands', () => {
  const src = readUi('FocusCirclePresenceChrome.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-desktop\s+\.focus-circle-presence,[\s\S]*?left:\s*50%[\s\S]*?bottom:\s*calc\(var\(--ft-v2-bottom,\s*88px\)\s*\+\s*160px\)/
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-phone\s+\.focus-circle-presence\s*\{[\s\S]*?left:\s*50%[\s\S]*?bottom:\s*calc\(258px/
  );
});

test('FocusCircleWitnessChrome centers in Home v2 center stage and stays clickable on phone', () => {
  const src = readUi('FocusCircleWitnessChrome.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-desktop\s+\.focus-circle-witness,[\s\S]*?left:\s*50%[\s\S]*?bottom:\s*calc\(var\(--ft-v2-bottom,\s*88px\)\s*\+\s*206px\)/
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-phone\s+\.focus-circle-witness\s*\{[\s\S]*?z-index:\s*\$\{Z\.HINT_BUBBLE\}/
  );
});

test('MindflowNebulaChromeUI clears Home v2 right rail on desktop/tablet and bottom CTAs on phone', () => {
  const src = readUi('MindflowNebulaChromeUI.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-desktop\s+\.mindflow-nebula-chrome,[\s\S]*?var\(--ft-v2-side,\s*232px\)/
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-phone\s+\.mindflow-nebula-chrome\s*\{[\s\S]*?bottom:\s*calc\(256px[\s\S]*?z-index:\s*\$\{Z\.FX\}/
  );
});
