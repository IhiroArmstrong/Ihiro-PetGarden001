/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  dispatchWhySamatiaDeckLiveCta,
  isColdStartBrowseChoice
} from './whySamatiaDeckColdStartHandlers.js';

describe('whySamatiaDeckColdStartHandlers', () => {
  it('dispatches P1–P4 live CTAs to wired handlers', () => {
    const calls = [];
    const deps = {
      beginDirectSit: (mode, minutes) => calls.push(['direct', mode, minutes]),
      beginMicroRitualMinutes: (minutes) => calls.push(['micro', minutes]),
      openContemplativeInquiry: () => calls.push(['inquiry']),
      openConfide: () => calls.push(['confide'])
    };
    assert.equal(dispatchWhySamatiaDeckLiveCta('p1-direct-sit', deps), true);
    assert.equal(dispatchWhySamatiaDeckLiveCta('p2-breath', deps), true);
    assert.equal(dispatchWhySamatiaDeckLiveCta('p3-inquiry', deps), true);
    assert.equal(dispatchWhySamatiaDeckLiveCta('p4-confide', deps), true);
    assert.equal(calls.length, 4);
  });

  it('browse choice is detected for P5 dismiss', () => {
    assert.equal(isColdStartBrowseChoice('browse'), true);
    assert.equal(isColdStartBrowseChoice('mindfulness'), false);
  });
});