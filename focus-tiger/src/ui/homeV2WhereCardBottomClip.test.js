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
  it('tall wide desktop (1440x900) tightens gaps above Add goal so the whole button fits the default empty state', () => {
    const block = src.match(/@media \(min-height: 861px\) \{[\s\S]*?\n    \}/);
    assert.ok(block, 'tall desktop media block present');
    const b = block[0];
    assert.match(b, /\.ft-home-v2-desktop #\$\{HOME_V2_SKELETON_LEFT_WHERE_ID\} \.ft-home-v2-where-detail-scroll \{\s*gap: 4px;/);
    assert.match(b, /\.growth-journey-detail__rhythm \{\s*margin-bottom: 6px;/);
    assert.match(b, /\.growth-journey-detail__goals-empty \{\s*margin-bottom: 6px;/);
    assert.match(b, /\.growth-journey-detail__goals-form \{\s*gap: 6px;/);
  });
});

// T136-K1b: the compact Where drawer keeps the scroll container, so the bottom
// breathing-room rules above still apply once Goals / Notebook / Papers open.
it('T136-K1b: compact Where keeps stage + lotus in the scroll and tucks goals/notebook/paper into one drawer', () => {
  const detail = readFileSync(
    fileURLToPath(new URL('./GrowthJourneyDetailUI.js', import.meta.url)),
    'utf8'
  );
  const drawer = readFileSync(
    fileURLToPath(new URL('./homeV2WhereMoreDrawer.js', import.meta.url)),
    'utf8'
  );
  assert.match(
    detail,
    /HOME_V2_WHERE_DRAWER_KEYS = Object\.freeze\(\[\s*'goalsEl',\s*'notebookEl',\s*'paperEl',\s*'localNotesEl'\s*\]/s
  );
  assert.match(detail, /ensureHomeV2WhereMoreDrawer\(/);
  assert.match(drawer, /drawer\.hidden = !open;/);
  assert.match(drawer, /openByScroll\.get\(scroll\) === true/);
  assert.match(detail, /ft-home-v2-where-detail-scroll/);
});
