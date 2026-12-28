/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const src = readFileSync(
  new URL('./GrowthJourneyDetailUI.js', import.meta.url),
  'utf8'
);

test('journey rhythm keeps returned and paused in separate marks', () => {
  assert.match(src, /growth-journey-detail__mark/);
  assert.match(src, /growth-journey-detail__mark \+ \.growth-journey-detail__mark::before/);
  assert.doesNotMatch(src, /this\.rhythmEl\.append\(dot, returned\)/);
});

test('row 9: not-a-level line sits under the track, before the sitting-line sentence', () => {
  assert.match(src, /growth-journey-detail-not-level/);
  assert.match(
    src,
    /this\.track,\s*this\.notLevelEl,\s*this\.hereEl,/s
  );
  assert.match(src, /this\.notLevelEl\.textContent = model\.notALevel/);
});

test('lotus row sits between the next step and lifetime, never wraps', () => {
  assert.match(
    src,
    /this\.nextEl,\s*this\.lotusRow,\s*this\.lifetimeEl/s
  );
  assert.match(src, /id = 'growth-journey-lotus-row'/);
  assert.match(src, /flex-wrap: nowrap/);
});

test('Growth Journey omits co-practice contract host', () => {
  assert.doesNotMatch(src, /co-practice-contract/);
  assert.doesNotMatch(src, /buildCoPracticeContractRows/);
});

test('practice paper hangs under the rhythm, as one Sit & Breath card', () => {
  assert.match(
    src,
    /this\.rhythmEl,\s*this\.goalsEl,\s*this\.notebookEl,\s*this\.paperEl,\s*this\.closeBtn/s
  );
  assert.match(src, /practice-paper-sit-breath/);
  assert.match(src, /practice-paper-check-in-rhythm/);
  assert.doesNotMatch(src, /arrive\s*===\s*true/);
});

test('practice paper taps stop glass-card drag on pointerdown', () => {
  assert.match(
    src,
    /this\.paperEl\.addEventListener\('pointerdown',\s*\(event\)\s*=>\s*\{\s*event\.stopPropagation\(\);/s
  );
});

test('Where you are has no T58/T62 setting checkboxes', () => {
  assert.doesNotMatch(src, /yin-adaptation-toggle/);
  assert.doesNotMatch(src, /practice-paper-evening-consent/);
  assert.doesNotMatch(src, /practice-paper-evening-confirm/);
});

test('T136-K1b: v2 Where embed places goals, notebook and paper inside the compact drawer', () => {
  assert.match(src, /_placeV2WhereSections\(scroll\)/);
  assert.match(
    src,
    /if \(HOME_V2_WHERE_DRAWER_KEYS\.includes\(key\)\) continue;/s
  );
  assert.match(src, /releaseHomeV2WhereMoreDrawer\(this\._v2WhereScrollHost, this\.root, this\.closeBtn\)/);
  // Dialog order itself is unchanged: rhythm, goals, notebook, paper.
  assert.match(
    src,
    /this\.rhythmEl,\s*this\.goalsEl,\s*this\.notebookEl,\s*this\.paperEl,\s*this\.closeBtn/s
  );
});
