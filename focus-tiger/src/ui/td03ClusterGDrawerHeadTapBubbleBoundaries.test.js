/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listSecondaryChromeEntries } from '../core/idleChromeOrchestration.js';
import { injectMenuFavoritesSection } from '../core/menuFavoritesStore.js';
import {
  IDLE_YIN_TAP_HIT_LAYOUT,
  IDLE_YIN_TAP_PHONE_V2_HIT_LAYOUT,
  IDLE_YIN_TAP_WIDE_V2_HINT_LAYOUT
} from './IdleYinTapAnchorUI.js';

const here = dirname(fileURLToPath(import.meta.url));
const narrowShellSrc = readFileSync(join(here, 'NarrowIdleShell.js'), 'utf8');
const anchorSrc = readFileSync(join(here, 'IdleYinTapAnchorUI.js'), 'utf8');

test('TD-03 Cluster G: narrow drawer emits every group heading once (PRACTICE & MOMENTS, QUIET GIFTS, YOU ARE NOT ALONE, etc.)', () => {
  const entries = listSecondaryChromeEntries('narrow-drawer', {
    homeLayoutV2Enabled: true,
    reminderAvailable: true,
    workEndAvailable: true
  });
  const withFavorites = injectMenuFavoritesSection(entries, null);
  const groupLabels = withFavorites
    .filter((item) => item.kind === 'group-label')
    .map((item) => item.labelKey);

  // Must include the key sections observed in Wave 6/10/12 without duplicates.
  for (const key of [
    'MENU_GROUP_PRACTICE',
    'MENU_GROUP_RECORDS',
    'MENU_GROUP_INSPIRATION',
    'MENU_GROUP_NOT_ALONE',
    'MENU_GROUP_PREFERENCES'
  ]) {
    const count = groupLabels.filter((k) => k === key).length;
    assert.equal(count, 1, 'expected exactly one group-label for ' + key + ', got ' + count);
  }
  assert.equal(
    new Set(groupLabels).size,
    groupLabels.length,
    'duplicate group-label keys found: ' + groupLabels.join(', ')
  );

  // NarrowIdleShell must not render a second heading inside groupCard for any
  // non-Preferences group-label (already shown by .ft-narrow-sheet__group).
  assert.match(
    narrowShellSrc,
    /currentGroupKey !== 'MENU_GROUP_PREFERENCES'[\s\S]*?const groupCard = document\.createElement\('li'\);[\s\S]*?groupCard\.append\(groupCardItems\);/
  );
  assert.doesNotMatch(
    narrowShellSrc,
    /groupHead\.className = 'ft-pref-card__label'[\s\S]*?groupCard\.append\(groupHead/
  );
});

test('TD-03 Cluster G: 390×844 phone v2 forehead tap hit aligns onto Yin stage and clears TODAY + bottom CTAs', () => {
  // Legacy / desktop default stays intact.
  assert.equal(IDLE_YIN_TAP_HIT_LAYOUT.top, '30%');

  const topPct = Number(IDLE_YIN_TAP_PHONE_V2_HIT_LAYOUT.top.replace('%', ''));
  assert.ok(topPct >= 48 && topPct <= 56, 'phone v2 hit top must be 48%–56%, got ' + topPct + '%');
  assert.equal(IDLE_YIN_TAP_PHONE_V2_HIT_LAYOUT.transform, 'translate(-50%, -50%)');

  // Verify exact 390×844 pixel geometry:
  // #ft-home-v2-left ends at ~310px; Yin forehead ~425px, eyes ~450px;
  // #ft-narrow-home-idle-greeting begins at ~585px.
  const vh = 844;
  const centerY = (topPct / 100) * vh;
  const hitHeight = Math.min(210, 0.28 * vh);
  const hitTop = centerY - hitHeight / 2;
  const hitBottom = centerY + hitHeight / 2;

  assert.ok(hitTop > 310, 'phone hit top (' + hitTop + 'px) must clear TODAY card (310px)');
  assert.ok(hitBottom < 580, 'phone hit bottom (' + hitBottom + 'px) must clear bottom greeting/CTAs (580px)');
  assert.ok(hitTop < 425 && hitBottom > 460, 'phone hit (' + hitTop + '–' + hitBottom + 'px) must cover Yin forehead (425px) and eyes (450px)');

  assert.match(
    anchorSrc,
    /body\.ft-home-layout-v2\.ft-home-v2-phone \.idle-yin-tap-anchor__hit \{[\s\S]*?top: \$\{IDLE_YIN_TAP_PHONE_V2_HIT_LAYOUT\.top\};[\s\S]*?transform: \$\{IDLE_YIN_TAP_PHONE_V2_HIT_LAYOUT\.transform\};/
  );
});

test('TD-03 Cluster G: 1440 wide v2 idle tap hint sits below topbar and clears Yin forehead & eyes', () => {
  assert.match(IDLE_YIN_TAP_WIDE_V2_HINT_LAYOUT.top, /--ft-v2-top/);
  assert.equal(IDLE_YIN_TAP_WIDE_V2_HINT_LAYOUT.transform, 'translate(-50%, 0)');

  // On 1440×900 with --ft-v2-top = 56px, top = 56 + 28 = 84px.
  // Single-line pill (~40px) ends at ~124px, clearing Yin's ears (~160px) and forehead (~215px).
  const offsetMatch = IDLE_YIN_TAP_WIDE_V2_HINT_LAYOUT.top.match(/\+\s*(\d+)px/);
  assert.ok(offsetMatch, 'expected pixel offset below --ft-v2-top');
  const topAt1440 = 56 + Number(offsetMatch[1]);
  assert.ok(topAt1440 >= 72 && topAt1440 <= 96, 'wide hint top (' + topAt1440 + 'px) must sit cleanly below 56px topbar');
  assert.ok(topAt1440 + 44 < 160, 'wide hint bottom (' + (topAt1440 + 44) + 'px) must stay above Yin ears (~160px) & forehead (~215px)');

  assert.match(
    anchorSrc,
    /body\.ft-home-layout-v2\.ft-home-v2-desktop \.idle-yin-tap-anchor__hint,\s*body\.ft-home-layout-v2\.ft-home-v2-tablet \.idle-yin-tap-anchor__hint \{[\s\S]*?top: \$\{IDLE_YIN_TAP_WIDE_V2_HINT_LAYOUT\.top\};[\s\S]*?transform: \$\{IDLE_YIN_TAP_WIDE_V2_HINT_LAYOUT\.transform\};/
  );
});
