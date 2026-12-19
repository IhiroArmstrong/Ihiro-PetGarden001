/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Z } from './zIndexLayers.js';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(
  join(here, 'EmailJourneySitCompletePromptUI.js'),
  'utf8'
);

test('sit-complete prompt is overlay dim, clickable, no countdown', () => {
  assert.match(src, /ROOT_ID = 'email-journey-sit-complete-prompt'/);
  assert.match(src, /Z\.OVERLAY_DIM/);
  assert.match(src, /pointer-events:\s*auto/);
  assert.match(src, /EMAIL_JOURNEY_NOT_NOW/);
  assert.doesNotMatch(src, /AWAKEN_AUTO_DISMISS_MS/);
});

test('375 phone lifts #ui-overlay above the v2 left column while the sit-complete prompt is mounted', () => {
  const rule =
    /body\.ft-home-layout-v2\.ft-home-v2-phone:has\(#\$\{ROOT_ID\}\) #ui-overlay \{\s*z-index: \$\{Z\.PANEL\};/;
  assert.match(src, rule);
  // v2 left column (Calm / TODAY cards) is CLUSTER 12 on body; #ui-overlay is 10.
  assert.ok(Z.PANEL > Z.CLUSTER, 'lifted overlay must be above the v2 left column');
  // Keep body docks (16), narrow shell (30) and phone top bar (32) above.
  assert.ok(Z.PANEL < Z.DOCK, 'lifted overlay must stay below docks');
  assert.ok(Z.PANEL < Z.NARROW_SHELL, 'lifted overlay must stay below narrow shell');
  assert.ok(Z.PANEL < Z.NARROW_STAGE, 'lifted overlay must stay below phone top bar');
  // Wide / tablet layouts are untouched by this rule.
  assert.doesNotMatch(src, /ft-home-v2-desktop[^{]*#ui-overlay/);
  assert.doesNotMatch(src, /ft-home-v2-tablet[^{]*#ui-overlay/);
});

test('sit-complete prompt hides reminder banner on show and resyncs after dismiss', () => {
  assert.match(
    src,
    /root\.classList\.add\('is-visible'\);\s*globalThis\.__inAppReminder\?\.banner\?\.hide\?\.\(\{ silent: true \}\)/
  );
  assert.match(src, /root\.classList\.remove\('is-visible'\)/);
  assert.match(
    src,
    /queueMicrotask\(\(\) => \{\s*globalThis\.__inAppReminder\?\.sync\?\.\(\);\s*\}\)/
  );
});

test('1280 wide v2 pushes the sit-complete prompt below the top bar', () => {
  const D = String.fromCharCode(36);
  const desktopSel =
    'body.ft-home-layout-v2.ft-home-v2-desktop #' + D + '{ROOT_ID},';
  const tabletSel =
    'body.ft-home-layout-v2.ft-home-v2-tablet #' + D + '{ROOT_ID} {';
  const start = src.indexOf(desktopSel);
  assert.ok(start >= 0, 'desktop top-bar clearance selector missing');
  const tablet = src.indexOf(tabletSel, start);
  assert.ok(tablet > start, 'tablet top-bar clearance selector missing');
  const end = src.indexOf('}', src.indexOf('!important', tablet));
  const block = src.slice(start, end);
  assert.match(block, /--ft-v2-topbar-height, 48px/);
  assert.match(block, /--ft-v2-topbar-gap, 8px/);
  // Inline top from homeClearanceTopCss() must be overridden.
  assert.match(block, /!important/);
  // Phone keeps the narrow clearance it already had.
  assert.ok(
    !src.includes('ft-home-v2-phone #' + D + '{ROOT_ID}'),
    'phone prompt top must stay unchanged'
  );
});
