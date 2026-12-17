/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

describe('Where you are restore copy wiring', () => {
  const src = readFileSync(
    fileURLToPath(new URL('./GrowthJourneyDetailUI.js', import.meta.url)),
    'utf8'
  );

  it('shows sitting-minutes track hint and 7-day empty copy', () => {
    assert.match(src, /GROWTH_JOURNEY_TRACK_HINT/);
    assert.match(src, /sitBreathEmptyLocaleKey/);
    assert.match(src, /growth-journey-detail-track-hint/);
  });

  it('preserves v2 Where scroll position across refresh', () => {
    assert.match(src, /_captureV2WhereScroll/);
    assert.match(src, /_restoreV2WhereScroll/);
    assert.match(src, /_v2WhereScrollTopMemory/);
    assert.match(src, /noteWhereCardUserScroll/);
    assert.match(src, /_startV2WhereScrollPinLoop/);
    assert.match(src, /addEventListener\?\.\('scroll'/);
    assert.doesNotMatch(src, /if \(top > 0\) \{\s*this\._v2WhereScrollTopMemory/);
    assert.doesNotMatch(src, /_v2WhereScrollHost\.scrollIntoView/);
  });

  it('K-28 Add goal shows consent hint when local-only is unchecked', () => {
    assert.match(src, /GROWTH_STATE_GOALS_CONSENT_HINT/);
    assert.match(src, /growth-state-goals-consent-hint/);
    assert.match(src, /consentHint\.hidden = false/);
  });
});

