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

  it('desktop reclaims left-rail card and goals heading slack so the first goals line is not clipped at 1280x800', () => {
    assert.match(
      src,
      /\.ft-home-v2-desktop #\$\{HOME_V2_SKELETON_LEFT_CALM_ID\},\s*body\.\$\{HOME_V2_SKELETON_BODY_CLASS\}\.ft-home-v2-desktop #\$\{HOME_V2_SKELETON_LEFT_TODAY_ID\} \{\s*padding: 10px 16px;/
    );
    assert.match(
      src,
      /\.ft-home-v2-desktop #\$\{HOME_V2_SKELETON_LEFT_WHERE_ID\} \.growth-journey-detail__goals \{\s*margin-top: 8px;\s*padding-top: 8px;/
    );
    assert.match(
      src,
      /\.ft-home-v2-desktop #\$\{HOME_V2_SKELETON_LEFT_WHERE_ID\} \.growth-journey-detail__goals-title \{\s*margin-bottom: 4px;/
    );
  });
});
