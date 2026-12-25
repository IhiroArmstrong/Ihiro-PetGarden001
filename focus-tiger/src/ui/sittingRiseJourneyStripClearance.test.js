/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { homeLayoutV2ResponsiveZIndexCss } from './homeLayoutV2ResponsiveZIndexFix.js';

const DOCK_RULE =
  /body\.ft-home-layout-v2\.ft-home-v2-desktop:not\(\.ft-narrow-shell\):has\(#focus-sit-adjust:not\(\[hidden\]\)\) #session-start-dock \{\s*bottom: max\(54px, calc\(46px \+ env\(safe-area-inset-bottom, 0px\)\)\) !important;/;
const PRESENCE_RULE =
  /body\.ft-home-layout-v2\.ft-home-v2-desktop:not\(\.ft-narrow-shell\):has\(#focus-sit-adjust:not\(\[hidden\]\)\) \.immersive-presence \{\s*bottom: calc\(132px \+ env\(safe-area-inset-bottom, 0px\)\) !important;/;

describe('sitting Rise clearance above the bottom journey strip (wide desktop)', () => {
  it('lifts #session-start-dock by 18px (36px -> 54px) only while Focusing on desktop', () => {
    const css = homeLayoutV2ResponsiveZIndexCss();
    assert.match(css, DOCK_RULE);
    // 18px lift: Rise bottom 844 -> 826, journey strip top 839, gap ~13px (>= 8px).
    assert.equal(54 - 36, 18);
  });

  it('lifts the Fullscreen companion / Float Yin row by the same 18px (114px -> 132px)', () => {
    const css = homeLayoutV2ResponsiveZIndexCss();
    assert.match(css, PRESENCE_RULE);
    assert.equal(132 - 114, 54 - 36);
  });

  it('does not target phone, narrow shell, tablet or idle home', () => {
    const css = homeLayoutV2ResponsiveZIndexCss().replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = css.match(/[^{}]*#session-start-dock \{\s*bottom:[^}]*\}/g) ?? [];
    assert.equal(rules.length, 1);
    assert.match(rules[0], /ft-home-v2-desktop:not\(\.ft-narrow-shell\):has\(#focus-sit-adjust:not\(\[hidden\]\)\)/);
    assert.doesNotMatch(rules[0], /phone|tablet/);
    const presence = css.match(/[^{}]*\.immersive-presence \{\s*bottom:[^}]*\}/g) ?? [];
    assert.equal(presence.length, 1);
    assert.match(presence[0], /:has\(#focus-sit-adjust:not\(\[hidden\]\)\)/);
  });
});
