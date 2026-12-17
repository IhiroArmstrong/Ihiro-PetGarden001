/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  WHY_SAMATIA_DECK_PAGE_COUNT,
  WHY_SAMATIA_LIVE_CTA_PAGE_IDS,
  resolveWhySamatiaP1SitMinutes,
  whySamatiaLiveCtaIdForPage
} from './whySamatiaDeckActions.js';
import { FOCUS_DURATION_DEFAULT_MINUTES } from './focusDuration.js';

describe('whySamatiaDeckActions', () => {
  it('exposes five pages and four live CTAs', () => {
    assert.equal(WHY_SAMATIA_DECK_PAGE_COUNT, 5);
    assert.deepEqual(WHY_SAMATIA_LIVE_CTA_PAGE_IDS, [
      'p1-direct-sit',
      'p2-breath',
      'p3-inquiry',
      'p4-confide'
    ]);
  });

  it('maps page indices 0–3 to live CTA ids', () => {
    assert.equal(whySamatiaLiveCtaIdForPage(0), 'p1-direct-sit');
    assert.equal(whySamatiaLiveCtaIdForPage(3), 'p4-confide');
    assert.equal(whySamatiaLiveCtaIdForPage(4), null);
  });

  it('P1 sit minutes fall back to focus default when 5 is not a chip', () => {
    assert.equal(resolveWhySamatiaP1SitMinutes(), FOCUS_DURATION_DEFAULT_MINUTES);
  });
});