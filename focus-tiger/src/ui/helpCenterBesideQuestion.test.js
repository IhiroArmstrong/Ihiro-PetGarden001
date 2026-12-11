/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HELP_CENTER_BESIDE_GLYPH,
  HELP_CENTER_BESIDE_GLYPH_PX
} from './helpCenterBesideGlyph.js';

const here = dirname(fileURLToPath(import.meta.url));
const hints = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');
const shell = readFileSync(join(here, 'NarrowIdleShell.js'), 'utf8');
const glyphSrc = readFileSync(join(here, 'helpCenterBesideGlyph.js'), 'utf8');

test('wide Idle mounts Help Center chrome to the right of ?', () => {
  assert.match(hints, /id = 'onboarding-hint-help-center'/);
  assert.match(hints, /idle-help-center-beside/);
  assert.match(hints, /furnitureRow\.append\(this\.helpBtn, this\.helpCenterBtn\)/);
  assert.match(hints, /onHelpCenterClose\?\.\(\)/);
  assert.match(hints, /onHelpCenterChrome \|\| this\.onHelpCenter/);
  assert.match(hints, /pinHelpChromeAboveOverlay/);
  assert.match(hints, /unpinHelpChromeAboveOverlay/);
});

test('v2 home skips pinning legacy ? / Help Center chrome to body', () => {
  assert.match(hints, /from '\.\/homeLayoutV2Switch\.js'/);
  assert.match(
    hints,
    /pinHelpChromeAboveOverlay\(\) \{[\s\S]*?if \(isHomeLayoutV2Enabled\(\)\) return;/
  );
  assert.match(
    hints,
    /body:has\(#help-center:not\(\[hidden\]\)\) \.weekly-practice-heatmap-cluster/
  );
  assert.match(hints, /body\.ft-purpose-pinned \.onboarding-hint-help/);
  assert.doesNotMatch(hints, /body:not\(\.ft-home-layout-v2\):has\(#help-center/);
});

test('narrow ActionBar mounts Help Center chrome beside ?', () => {
  assert.match(shell, /id="ft-narrow-help-center-btn"/);
  assert.match(shell, /data-proxy="help-center-beside"/);
  assert.match(shell, /onHelpCenterChrome/);
});

test('Help Center beside ? uses compass glyph (not book)', () => {
  assert.match(glyphSrc, /ft-help-center-beside-compass/);
  assert.doesNotMatch(HELP_CENTER_BESIDE_GLYPH, /M6\.2 4\.2h11\.1/);
  assert.match(hints, /from '\.\/helpCenterBesideGlyph\.js'/);
  assert.match(shell, /from '\.\/helpCenterBesideGlyph\.js'/);
});

test('row 13: compass ring fills the agreed 32px slot inside the round button', () => {
  assert.match(hints, /\.onboarding-hint-help-center \.onboarding-hint-help__glyph/);
  assert.match(hints, /margin: 0;/);
  assert.match(hints, /HELP_CENTER_BESIDE_GLYPH_PX/);
  assert.match(shell, /#ft-narrow-help-center-btn/);
  assert.match(shell, /align-items: center/);
  assert.match(shell, /HELP_CENTER_BESIDE_GLYPH_PX/);
  assert.match(HELP_CENTER_BESIDE_GLYPH, /viewBox="10 10 52 52"/);
  assert.equal(HELP_CENTER_BESIDE_GLYPH_PX, 32);
  assert.match(HELP_CENTER_BESIDE_GLYPH, /<circle cx="36" cy="36" r="24"/);
});
