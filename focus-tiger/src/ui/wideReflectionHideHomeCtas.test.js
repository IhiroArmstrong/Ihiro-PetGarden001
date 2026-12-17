/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { homeLayoutV2ResponsiveZIndexCss } from './homeLayoutV2ResponsiveZIndexFix.js';

describe('fix/wide-reflection-hide-home-ctas', () => {
  const css = homeLayoutV2ResponsiveZIndexCss();

  it('lifts #ui-overlay above the wide dock while #tiger-reflection-moment is mounted', () => {
    assert.match(
      css,
      /body\.ft-home-layout-v2:has\(#tiger-reflection-moment\) #ui-overlay \{\s*z-index: 19 !important;/
    );
  });

  it('makes wide home CTAs (greeting + Begin Practice) unpainted and non-interactive while Reflection is mounted', () => {
    const block = css.match(
      /body\.ft-home-layout-v2:has\(#tiger-reflection-moment\) #ft-wide-home-ctas,[\s\S]*?\}/
    );
    assert.ok(block, 'wide home CTA hide rule missing');
    assert.match(block[0], /#ft-wide-home-ctas #ft-home-begin-practice/);
    assert.match(block[0], /#ft-wide-home-ctas #ft-home-idle-greeting/);
    assert.match(block[0], /visibility:\s*hidden\s*!important/);
    assert.match(block[0], /pointer-events:\s*none\s*!important/);
    assert.match(block[0], /opacity:\s*0\s*!important/);
  });

  it('is keyed on the Reflection element so home CTAs come back once Reflection is removed', () => {
    // TigerReflectionMoment._teardownDom() removes #tiger-reflection-moment,
    // so every :has(#tiger-reflection-moment) rule stops matching on exit.
    const tiger = readFileSync(new URL('./TigerReflectionMoment.js', import.meta.url), 'utf8');
    assert.match(tiger, /_teardownDom\(\) \{[\s\S]*this\.root\?\.remove\(\)/);
    assert.doesNotMatch(css, /ft-wide-reflection-hide/);
  });

  it('does not touch the design-freeze [hidden] rule owned by fix/i23-wide-sit-hide-begin-practice', () => {
    const skeleton = readFileSync(
      new URL('./homeLayoutV2DesignFreezeSkeleton.js', import.meta.url),
      'utf8'
    );
    assert.doesNotMatch(skeleton, /wide-reflection-hide/);
  });
});
