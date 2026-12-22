/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// U1 P2: wide home greeting + Begin Practice painted over the duration picker.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { homeLayoutV2ResponsiveZIndexCss } from './homeLayoutV2ResponsiveZIndexFix.js';

const BEGIN = 'body.ft-home-layout-v2:has(#focus-duration-picker) #ft-wide-home-ctas #ft-home-begin-practice';
const GREETING = 'body.ft-home-layout-v2:has(#focus-duration-picker) #ft-wide-home-ctas #ft-home-idle-greeting';

function ruleBlockFor(css, selector) {
  const idx = css.indexOf(selector);
  assert.notEqual(idx, -1, `missing selector: ${selector}`);
  const open = css.indexOf('{', idx);
  const close = css.indexOf('}', open);
  return css.slice(open, close);
}

describe('U1 P2 duration picker vs wide home CTAs', () => {
  it('hides the wide home Begin Practice and greeting while #focus-duration-picker is mounted', () => {
    const css = homeLayoutV2ResponsiveZIndexCss();
    assert.ok(css.includes(BEGIN), 'Begin Practice selector present');
    assert.ok(css.includes(GREETING), 'idle greeting selector present');
    for (const sel of [BEGIN, GREETING]) {
      const block = ruleBlockFor(css, sel);
      assert.match(block, /visibility:\s*hidden !important/);
      assert.match(block, /pointer-events:\s*none !important/);
      assert.match(block, /opacity:\s*0 !important/);
    }
  });

  it('keeps the existing wide Reflection rule (no regression)', () => {
    const css = homeLayoutV2ResponsiveZIndexCss();
    for (const sel of [
      'body.ft-home-layout-v2:has(#tiger-reflection-moment) #ft-wide-home-ctas,',
      'body.ft-home-layout-v2:has(#tiger-reflection-moment) #ft-wide-home-ctas #ft-home-begin-practice,',
      'body.ft-home-layout-v2:has(#tiger-reflection-moment) #ft-wide-home-ctas #ft-home-idle-greeting {'
    ]) {
      assert.ok(css.includes(sel), `reflection selector present: ${sel}`);
    }
    const block = ruleBlockFor(
      css,
      'body.ft-home-layout-v2:has(#tiger-reflection-moment) #ft-wide-home-ctas #ft-home-idle-greeting'
    );
    assert.match(block, /visibility:\s*hidden !important/);
    assert.match(block, /pointer-events:\s*none !important/);
    assert.match(block, /opacity:\s*0 !important/);
  });

  it('does not change the glass fill or the picker overlay lift, and the picker leaves the DOM on close', () => {
    const css = homeLayoutV2ResponsiveZIndexCss();
    assert.doesNotMatch(css, /#focus-duration-picker[^{]*\{[^}]*background/);
    const pickerSrc = readFileSync(new URL('./FocusDurationPickerUI.js', import.meta.url), 'utf8');
    assert.match(pickerSrc, /root\.id = 'focus-duration-picker'/);
    assert.match(pickerSrc, /this\.root\?\.remove\(\)/);
    const ctaSrc = readFileSync(new URL('./WideIdleMoreMenu.js', import.meta.url), 'utf8');
    assert.match(ctaSrc, /'ft-wide-home-ctas'/);
    assert.match(ctaSrc, /id="ft-home-begin-practice"/);
    assert.match(ctaSrc, /id="ft-home-idle-greeting"/);
  });
});
