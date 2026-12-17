/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// FIX-12: 375 narrow home — 3 quick balls stack icon over centred caption in a
// 3-column grid, and Yin + cushion shift up so "Whenever you are ready." is clear.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { homeLayoutV2ResponsiveZIndexCss } from './homeLayoutV2ResponsiveZIndexFix.js';

function fix12Block(css) {
  const start = css.indexOf('FIX-12');
  assert.ok(start > 0, 'FIX-12 trailing block present');
  return css.slice(start);
}

describe('FIX-12 narrow home CTA layout (375)', () => {
  it('is a trailing block scoped to the phone band (<=479px) only', () => {
    const css = homeLayoutV2ResponsiveZIndexCss();
    const block = fix12Block(css);
    assert.match(block, /@media \(max-width: 479px\)/);
    // appended after the pre-existing rules (zero-conflict trailing block)
    assert.ok(css.indexOf('FIX-12') > css.indexOf('confide-to-yin__memory-consent[hidden]'));
    // every selector in the block is phone-scoped
    const selectors = block
      .split('\n')
      .filter((l) => /\{\s*$/.test(l) && !/@media/.test(l) && !/^\s*>/.test(l));
    assert.ok(selectors.length >= 3, String(selectors.length));
    for (const s of selectors) assert.match(s, /ft-home-v2-phone/);
  });

  it('lays the 3 quick balls out as an even 3-column grid', () => {
    const block = fix12Block(homeLayoutV2ResponsiveZIndexCss());
    assert.match(block, /\.ft-narrow-home-ctas__row \{\s*display: grid !important;\s*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\) !important;/);
  });

  it('stacks icon above a centred caption and keeps hidden balls hidden', () => {
    const block = fix12Block(homeLayoutV2ResponsiveZIndexCss());
    assert.match(block, /\.ft-narrow-home-ctas__btn\.is-asset:not\(\[hidden\]\)/);
    assert.match(block, /flex-direction: column !important;/);
    assert.match(block, /> \.ft-home-cta-caption \{[\s\S]*?max-width: 100% !important;[\s\S]*?text-align: center !important;/);
    assert.doesNotMatch(block, /\.ft-narrow-home-ctas__btn\.is-asset\[hidden\]/);
  });

  it('shifts Yin + cushion up on narrow so the greeting clears the cushion', () => {
    const block = fix12Block(homeLayoutV2ResponsiveZIndexCss());
    assert.match(
      block,
      /body\.ft-home-layout-v2\.ft-home-v2-phone\.ft-narrow-shell #sprite-stage \{\s*transform: translateY\(-22px\) !important;/
    );
    assert.match(block, /#ft-narrow-home-idle-greeting \{[\s\S]*?left: 16px !important;[\s\S]*?right: 16px !important;/);
  });
});
