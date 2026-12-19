/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const SRC_PATH = new URL('./homeLayoutV2TopBar.js', import.meta.url);

describe('homeLayoutV2TopBar expanded-bar #yin-support-modal clearance', () => {
  it('positions #yin-support-modal below the two-row expanded topbar on phone and tablet bands', () => {
    const src = readFileSync(SRC_PATH, 'utf8');
    const topMatches = src.match(
      /body\.ft-home-layout-v2\.ft-home-v2-topbar-expanded #yin-support-modal \{[\s\S]*?top: calc\(var\(--ft-v2-topbar-height\) \+ 52px\) !important;[\s\S]*?max-height: calc\(100dvh - var\(--ft-v2-topbar-height\) - 64px\) !important;[\s\S]*?\}/g
    );
    assert.equal(topMatches?.length, 2, 'both phone (<=560px) and tablet (561-900px) media blocks offset #yin-support-modal');

    const transformMatches = src.match(
      /body\.ft-home-layout-v2\.ft-home-v2-topbar-expanded #yin-support-modal\.is-visible \{[\s\S]*?transform: translate\(-50%, 0\) scale\(1\) !important;[\s\S]*?\}/g
    );
    assert.equal(transformMatches?.length, 2, 'both media blocks anchor visible #yin-support-modal at top instead of vertical-centering behind the topbar');

    assert.doesNotMatch(
      src,
      /#yin-support-modal \{[\s\S]*?padding-top: calc\(var\(--ft-v2-topbar-height\) \+ 40px\)/,
      'legacy padding-top workaround that left modal top border behind topbar is removed'
    );
  });
});
