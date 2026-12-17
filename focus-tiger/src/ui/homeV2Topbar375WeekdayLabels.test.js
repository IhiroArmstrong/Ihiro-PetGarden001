/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const topBarSrc = readFileSync(join(here, 'homeLayoutV2TopBar.js'), 'utf8');
const phase2Src = readFileSync(join(here, 'homeLayoutV2Phase2.js'), 'utf8');

describe('home v2 · 375 expanded top bar and weekday labels', () => {
  it('lifts the phone top bar above the narrow idle shell so the toggle is reachable', () => {
    assert.match(
      topBarSrc,
      /body\.ft-home-layout-v2\.ft-home-v2-phone #\$\{HOME_V2_TOPBAR_ID\} \{\s*z-index: \$\{Z\.NARROW_STAGE\};/
    );
  });

  it('moves the expanded chips to a second row on narrow widths only while expanded', () => {
    const block = topBarSrc.slice(topBarSrc.indexOf('@media (max-width: 560px)'));
    assert.ok(block.length > 0);
    assert.match(block, /ft-home-v2-topbar-expanded #\$\{HOME_V2_TOPBAR_ID\} \{/);
    assert.match(
      block,
      /ft-home-v2-topbar-expanded #\$\{HOME_V2_TOPBAR_ID\} \.ft-home-v2-topbar__group--expand \{\s*position: absolute;/
    );
    assert.match(block, /flex-wrap: nowrap;/);
    // Desktop rules stay outside the narrow media block.
    assert.doesNotMatch(topBarSrc.slice(0, topBarSrc.indexOf('@media (max-width: 560px)')), /group--expand \{\s*position: absolute/);
  });

  it('re-mirrors weekday labels on phase2 early-return paths', () => {
    const calls = phase2Src.match(/syncHomeLayoutV2WeekDots\(document\)/g) ?? [];
    assert.ok(calls.length >= 4, `expected >= 4 mirror calls, got ${calls.length}`);
    assert.match(
      phase2Src,
      /if \(frameKey === lastHeatmapPhase2FrameKey\) \{[\s\S]*?syncHomeLayoutV2WeekDots\(document\);[\s\S]*?return;/
    );
  });
});
