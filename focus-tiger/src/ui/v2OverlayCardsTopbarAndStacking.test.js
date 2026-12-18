/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const uiDir = dirname(fileURLToPath(import.meta.url));
const readUi = (name) => readFileSync(join(uiDir, name), 'utf8');

test('WorkEndInviteUI lifts #ui-overlay and clears 48px v2 topbar under Home Layout v2', () => {
  const src = readUi('WorkEndInviteUI.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2:has\(#\$\{ROOT_ID\}\) #ui-overlay \{\s*z-index: \$\{Z\.OVERLAY_DIM\};/
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2 \.work-end-invite \{\s*top: calc\(env\(safe-area-inset-top, 0px\) \+ var\(--ft-v2-topbar-height, 48px\) \+ 12px\);/
  );
  assert.match(
    src,
    /if \(!document\.body\?\.classList\?\.contains\('ft-home-layout-v2'\)\) \{\s*root\.style\.top = homeClearanceTopCss\(\);/
  );
});

test('TransitionMomentUI lifts #ui-overlay and clears 48px v2 topbar under Home Layout v2', () => {
  const src = readUi('TransitionMomentUI.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2:has\(#\$\{ROOT_ID\}\) #ui-overlay \{\s*z-index: \$\{Z\.OVERLAY_DIM\};/
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2 \.transition-moment-whisper \{\s*top: calc\(env\(safe-area-inset-top, 0px\) \+ var\(--ft-v2-topbar-height, 48px\) \+ 12px\);/
  );
  assert.match(
    src,
    /if \(!document\.body\?\.classList\?\.contains\('ft-home-layout-v2'\)\) \{\s*root\.style\.top = homeClearanceTopCss\(\);/
  );
});

test('InAppReminderBannerUI lifts #ui-overlay only while visible and clears 48px v2 topbar', () => {
  const src = readUi('InAppReminderBannerUI.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2:has\(#in-app-reminder-banner\.is-visible\) #ui-overlay \{\s*z-index: \$\{Z\.OVERLAY_DIM\};/
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2 \.in-app-reminder-banner \{\s*top: calc\(env\(safe-area-inset-top, 0px\) \+ var\(--ft-v2-topbar-height, 48px\) \+ 12px\);/
  );
});

test('OpenEndedNudgeUI lifts #ui-overlay and centers below 48px v2 topbar away from left column', () => {
  const src = readUi('OpenEndedNudgeUI.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2:has\(#\$\{ROOT_ID\}\) #ui-overlay \{\s*z-index: \$\{Z\.OVERLAY_DIM\};/
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2 \.open-ended-nudge \{\s*top: calc\(env\(safe-area-inset-top, 0px\) \+ var\(--ft-v2-topbar-height, 48px\) \+ 14px\);\s*left: 50%;\s*transform: translateX\(-50%\);/
  );
});

test('CalmActionArriveCardUI lifts #ui-overlay and clears narrow CTA row on phone v2', () => {
  const src = readUi('CalmActionArriveCardUI.js');
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-phone:has\(#\$\{ROOT_ID\}\) #ui-overlay \{\s*z-index: \$\{Z\.OVERLAY_DIM\};/
  );
  assert.match(
    src,
    /body\.ft-home-layout-v2\.ft-home-v2-phone \.calm-action-arrive-card \{\s*bottom: max\(292px, calc\(env\(safe-area-inset-bottom, 0px\) \+ 276px\)\);/
  );
});

test('MustardSeedSealCardUI raises backdrop and card above narrow shell on 375', () => {
  const src = readUi('MustardSeedSealCardUI.js');
  assert.match(
    src,
    /body\.ft-narrow-shell \.mustard-seed-seal-card__backdrop \{\s*z-index: \$\{Z\.JOURNEY_LOG_DIM\};/
  );
  assert.match(
    src,
    /body\.ft-narrow-shell \.mustard-seed-seal-card \{\s*z-index: \$\{Z\.NARROW_STAGE\};/
  );
});
