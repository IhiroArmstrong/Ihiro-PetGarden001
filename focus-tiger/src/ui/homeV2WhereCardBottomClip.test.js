/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

describe('wide Where you are card bottom clip', () => {
  const src = readFileSync(
    fileURLToPath(new URL('./homeLayoutV2DesignFreezeSkeleton.js', import.meta.url)),
    'utf8'
  );

  it('desktop reclaims the gap under the Where title so the consent line fits', () => {
    assert.match(
      src,
      /\.ft-home-v2-desktop #\$\{HOME_V2_SKELETON_LEFT_WHERE_ID\} \.ft-home-v2-design-card__body \{\s*padding-top: 8px;/
    );
  });

  it('desktop Where scroll keeps bottom breathing room at scroll end', () => {
    assert.match(
      src,
      /\.ft-home-v2-desktop #\$\{HOME_V2_SKELETON_LEFT_WHERE_ID\} \.ft-home-v2-where-detail-scroll \{\s*padding-bottom: 12px;\s*scroll-padding-bottom: 12px;/
    );
  });

  it('keeps the base (narrow/tablet) Where body spacing unchanged', () => {
    assert.match(
      src,
      /#\$\{HOME_V2_SKELETON_LEFT_WHERE_ID\} \.ft-home-v2-design-card__body \{[\s\S]*?padding-top: 28px;[\s\S]*?padding-bottom: 6px;/
    );
  });
});
