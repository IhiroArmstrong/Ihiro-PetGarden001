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
const skeletonSrc = readFileSync(join(here, 'homeLayoutV2DesignFreezeSkeleton.js'), 'utf8');
const hintsSrc = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');

describe('tablet 768 home layout clearance (Wave 7-C)', () => {
  it('gives Begin Practice a compact content-sized pill on the tablet band only', () => {
    const rule = skeletonSrc.match(
      /body\.\$\{HOME_V2_SKELETON_BODY_CLASS\}\.ft-home-v2-tablet #ft-home-begin-practice \{[^}]*\}/g
    );
    const tabletPill = (rule || []).find((r) => /white-space: nowrap/.test(r));
    assert.ok(tabletPill, 'tablet Begin Practice pill rule exists');
    assert.match(tabletPill, /width: auto !important/);
    assert.match(tabletPill, /height: auto !important/);
    assert.match(tabletPill, /min-height: 56px !important/);
    assert.match(tabletPill, /border-radius: 999px !important/);
    assert.doesNotMatch(
      skeletonSrc,
      /ft-home-v2-desktop #ft-home-begin-practice \{[^}]*white-space: nowrap/,
      'desktop Begin Practice sizing untouched'
    );
  });

  it('tightens the tablet Where card so Practice Paper is reached sooner and scroll end has breathing room', () => {
    assert.match(
      skeletonSrc,
      /ft-home-v2-tablet #\$\{HOME_V2_SKELETON_LEFT_WHERE_ID\} \.ft-home-v2-design-card__body \{\s*padding-top: 8px;/,
    );
    assert.match(
      skeletonSrc,
      /ft-home-v2-tablet #\$\{HOME_V2_SKELETON_LEFT_WHERE_ID\} \.ft-home-v2-where-detail-scroll \{\s*padding-bottom: 12px;\s*scroll-padding-bottom: 12px;/,
    );
    // Base (phone) spacing unchanged.
    assert.match(
      skeletonSrc,
      /#\$\{HOME_V2_SKELETON_LEFT_WHERE_ID\} \.ft-home-v2-design-card__body \{[^}]*padding-top: 28px;/,
    );
  });

  it('shows more of the goal placeholder on tablet without touching locale copy', () => {
    assert.match(
      skeletonSrc,
      /ft-home-v2-tablet[\s\S]{0,200}input\.growth-journey-detail__goals-input \{\s*font-size: 13px !important;/,
    );
  });

  it('keeps the ? purpose card left of the right rail on the tablet band only', () => {
    const fn = hintsSrc.slice(hintsSrc.indexOf('  _positionPurposeCard() {'));
    const body = fn.slice(0, fn.indexOf('\n  }\n') + 4);
    assert.match(body, /classList\?\.contains\?\.\('ft-home-v2-tablet'\)/);
    assert.match(body, /getElementById\('ft-home-v2-right'\)/);
    assert.match(body, /purposeLeft = Math\.max\(12, maxRight - cr\.width\)/);
    assert.doesNotMatch(body, /z-index|zIndex/);
  });

  it('does not widen tablet side columns (greeting bubble would spill into the right rail)', () => {
    assert.doesNotMatch(skeletonSrc, /--ft-v2-side: clamp\(212px/);
  });
});
