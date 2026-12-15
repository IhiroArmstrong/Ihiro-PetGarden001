/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noteLotusPracticeMinutesWithNotifications } from './inAppNotificationMainBridge.js';

test('noteLotusPracticeMinutesWithNotifications uses impl once (no wrapped recursion)', () => {
  let pondCalls = 0;
  const runtime = {
    store: { getScoreEligibleLifetimeMinutes: () => 0 },
    notePracticeMinutes() {
      pondCalls += 1;
      return { newBloomIndices: [] };
    }
  };
  runtime.notePracticeMinutes = (mins) => {
    pondCalls += 1;
    return { newBloomIndices: [] };
  };
  const orig = (mins) => {
    pondCalls += 1;
    return { newBloomIndices: [1] };
  };
  noteLotusPracticeMinutesWithNotifications(null, runtime, 10, null, orig);
  assert.equal(pondCalls, 1);
});