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
const skeletonSrc = readFileSync(
  join(here, 'homeLayoutV2DesignFreezeSkeleton.js'),
  'utf8'
);
const wideSrc = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
const inquirySrc = readFileSync(join(here, 'ContemplativeInquiryUI.js'), 'utf8');

describe('I-23 regression: wide Sit with a question must not expose Begin Practice', () => {
  it('v2 desktop/tablet forces the home CTA nav to display:block !important (the override that beat [hidden])', () => {
    assert.match(
      skeletonSrc,
      /ft-home-v2-desktop #ft-wide-home-ctas,[\s\S]*?ft-home-v2-tablet #ft-wide-home-ctas \{\s*display: block !important;/
    );
  });

  it('makes [hidden] on #ft-wide-home-ctas unpaint the nav, Begin Practice and idle greeting after that override', () => {
    const overrideIdx = skeletonSrc.search(
      /ft-home-v2-tablet #ft-wide-home-ctas \{\s*display: block !important;/
    );
    const hiddenIdx = skeletonSrc.search(
      /ft-home-v2-desktop #ft-wide-home-ctas\[hidden\]/ 
    );
    assert.ok(overrideIdx >= 0, 'v2 display:block override present');
    assert.ok(hiddenIdx > overrideIdx, '[hidden] rule must come after the display:block override');
    const block = skeletonSrc.slice(hiddenIdx, hiddenIdx + 700);
    assert.match(block, /ft-home-v2-tablet #ft-wide-home-ctas\[hidden\]/);
    assert.match(block, /#ft-wide-home-ctas\[hidden\] #ft-home-begin-practice/);
    assert.match(block, /#ft-wide-home-ctas\[hidden\] #ft-home-idle-greeting/);
    assert.match(block, /display: none !important;/);
    assert.match(block, /pointer-events: none !important;/);
  });

  it('wide shell still drives visibility through homeCtas.hidden (overlay-suppress hides, idle restores)', () => {
    assert.match(wideSrc, /const showHome = park && \(!this\._suppressed \|\| keepQs\);/);
    assert.match(wideSrc, /this\.homeCtas\.hidden = !showHome;/);
    assert.match(wideSrc, /\.ft-wide-home-ctas\[hidden\] \{\s*display: none !important;/);
  });

  it('I-23 sitting picture stays transparent with no backdrop (so the CTA underneath must be hidden)', () => {
    assert.match(inquirySrc, /is-sitting-picture/);
    assert.match(inquirySrc, /hideOverlayBackdrop\(this\.backdrop, \{ fadeMs: 0 \}\)/);
  });
});
