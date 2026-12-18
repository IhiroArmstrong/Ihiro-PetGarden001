/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wide home v2: the Practice Study first-sit invite ("Learn about Practice
 * Study" / "Not now") is mounted in `#ui-overlay` (z10) while the v2 top bar
 * sits on body at z14. Its inline `top` came from `homeClearanceTopCss()`
 * (~12px on wide), so the invite's upper edge was clipped under the 48px bar.
 * Contract: on `body.ft-home-layout-v2` the invite's own stylesheet pushes it
 * below the bar (48px + 8px gap), never above the existing clearance, on both
 * wide and narrow viewports. Only the invite root is targeted.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  HOME_CHROME_NARROW_MQ,
  narrowActionBarCopyClearanceTopPx
} from './homeChromeClearance.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const src = read('./PracticeStudyFirstSitInviteUI.js');

const V2_BELOW_BAR =
  /calc\(\s*env\(safe-area-inset-top, 0px\) \+ var\(--ft-v2-topbar-height, 48px\) \+\s*var\(--ft-v2-topbar-gap, 8px\)\s*\)/;

test('v2 below-topbar offset uses the shared 48px bar height + 8px gap tokens', () => {
  assert.match(src, /const v2BelowTopBar = `calc\(/);
  assert.match(src, V2_BELOW_BAR);
  const topBar = read('./homeLayoutV2TopBar.js');
  assert.match(topBar, /HOME_V2_TOPBAR_HEIGHT_PX = 48;/);
  assert.match(topBar, /HOME_V2_TOPBAR_BELOW_GAP_PX = 8;/);
});

test('wide v2: invite is pushed below the top bar and never above the wide clearance', () => {
  const wide = src.match(
    /body\.ft-home-layout-v2 #\$\{ROOT_ID\} \{\s*top: max\(\s*max\(12px, calc\(env\(safe-area-inset-top, 0px\) \+ 10px\)\),\s*\$\{v2BelowTopBar\}\s*\) !important;/
  );
  assert.ok(wide, 'missing wide v2 below-topbar rule for the invite');
  // The rule must override the inline `top` set from homeClearanceTopCss().
  assert.match(src, /root\.style\.top = homeClearanceTopCss\(\);/);
});

test('narrow v2: invite keeps the narrow ActionBar clearance and clears the v2 bar', () => {


  const mqIdx = src.indexOf('@media ${HOME_CHROME_NARROW_MQ}');
  assert.ok(mqIdx > 0, 'missing narrow media query');
  const narrow = src.slice(mqIdx);
  assert.match(narrow, /body\.ft-home-layout-v2 #\$\{ROOT_ID\} \{/);
  assert.match(narrow, /\$\{narrowActionBarCopyClearanceTopPx\(\)\}px/);
  assert.match(narrow, /\$\{v2BelowTopBar\}/);
  assert.match(narrow, /!important;/);
  assert.equal(HOME_CHROME_NARROW_MQ, '(max-width: 479px)');
  // Narrow ActionBar clearance (66px) is already below 48 + 8 = 56px.
  assert.ok(narrowActionBarCopyClearanceTopPx() >= 56);
});

test('v2 rule is injected from the invite component itself and scoped to its root', () => {
  assert.match(src, /style\.textContent \+= `\s*body\.ft-home-layout-v2 #\$\{ROOT_ID\}/);
  assert.match(src, /const ROOT_ID = 'practice-study-first-sit-invite';/);
  // The top-bar offset itself makes no z-index change: the invite keeps its
  // own tier. (The 375 overlay lift below is scoped to `#ui-overlay`.)
  const added = src.slice(
    src.indexOf('const v2BelowTopBar'),
    src.indexOf('375 phone v2')
  );
  assert.doesNotMatch(added, /z-index/);
});

const NARROW_LIFT =
  /@media \$\{HOME_CHROME_NARROW_MQ\} \{\s*body\.ft-home-layout-v2\.ft-home-v2-phone:has\(#\$\{ROOT_ID\}\) #ui-overlay \{\s*z-index: \$\{Z\.JOURNEY_LOG_DIM\};\s*\}\s*\}/;

test('375 phone v2: overlay is lifted above Calm / TODAY cards while the invite is mounted', () => {
  assert.match(src, NARROW_LIFT);
  // Phone scoping: the lift only applies inside the narrow media query.
  const liftIdx = src.search(NARROW_LIFT);
  const lastMq = src.lastIndexOf('@media ${HOME_CHROME_NARROW_MQ}', liftIdx);
  assert.ok(lastMq > 0 && lastMq > src.indexOf('375 phone v2'));
  assert.equal(HOME_CHROME_NARROW_MQ, '(max-width: 479px)');
});

test('375 phone v2: lift tier sits above the left column and idle shell, below the phone top bar', async () => {
  const { Z } = await import('./zIndexLayers.js');
  assert.ok(Z.JOURNEY_LOG_DIM > Z.CLUSTER, 'must clear Calm / TODAY (z12)');
  assert.ok(Z.JOURNEY_LOG_DIM > Z.NARROW_SHELL, 'must clear narrow idle shell (z30)');
  assert.ok(Z.JOURNEY_LOG_DIM < Z.NARROW_STAGE, 'must stay below phone top bar (z32)');
  assert.ok(Z.UI_OVERLAY < Z.CLUSTER, 'baseline overlay (z10) is below the left column');
  // Overlay baseline stays z10 in index.html so :has() release restores it.
  const html = read('../../index.html');
  assert.match(html, /#ui-overlay \{\s*position: fixed;[\s\S]*?z-index: var\(--z-ui-overlay\);/);
});

test('375 phone v2: lift is released when the invite leaves the DOM (fade removes root)', () => {
  // hide() removes the root (immediately or after the fade), so `:has(#id)`
  // stops matching and `#ui-overlay` falls back to its z10 baseline.
  assert.match(src, /root\.remove\(\);/);
  // The lift is pure CSS keyed on the invite root id; no JS class juggling.
  const lift = src.slice(src.indexOf('375 phone v2'));
  assert.doesNotMatch(lift, /classList/);
  assert.match(lift, /:has\(#\$\{ROOT_ID\}\)/);
});

test('1280 wide v2: overlay lift is not applied outside the phone media query', () => {
  const lifts = [...src.matchAll(/#ui-overlay \{/g)];
  assert.equal(lifts.length, 1, 'exactly one overlay lift rule');
  const before = src.slice(0, lifts[0].index);
  const lastMq = before.lastIndexOf('@media ${HOME_CHROME_NARROW_MQ}');
  assert.ok(lastMq > 0 && lifts[0].index - lastMq < 120);
  // Wide below-topbar rules are still present.
  assert.match(src, V2_BELOW_BAR);
});
