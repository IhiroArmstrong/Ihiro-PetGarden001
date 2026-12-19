/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { growthJourneyReturnVisitDayKey } from './growthJourneyDetail.js';
import {
  RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
  RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY,
  evaluateReturnAfterGapWelcome,
  markReturnAfterGapWelcomeShown,
  pickInAppReminderBannerCandidate
} from './returnAfterGapWelcome.js';

test('growthJourneyReturnVisitDayKey matches rhythm gap-before-return', () => {
  const beforeReturnPractice = ['2026-01-01', '2026-01-02'];
  assert.equal(
    growthJourneyReturnVisitDayKey('2026-01-05', [
      ...beforeReturnPractice,
      '2026-01-05'
    ]),
    '2026-01-05'
  );
  assert.equal(
    growthJourneyReturnVisitDayKey('2026-01-05', beforeReturnPractice),
    '2026-01-05'
  );
  assert.equal(
    growthJourneyReturnVisitDayKey('2026-01-03', beforeReturnPractice),
    null
  );
  assert.equal(
    growthJourneyReturnVisitDayKey('2026-01-02', ['2026-01-01', '2026-01-02']),
    null
  );
});

test('evaluateReturnAfterGapWelcome shows once per visit day', () => {
  const storage = new Map();
  const storageLike = {
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v)
  };
  const today = '2026-02-10';
  const practice = ['2026-02-01', '2026-02-05'];

  const first = evaluateReturnAfterGapWelcome({
    todayKey: today,
    practiceDateKeys: practice,
    storage: storageLike
  });
  assert.equal(first.shouldShow, true);
  assert.equal(first.messageKey, RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY);
  assert.equal(first.visitKey, today);

  assert.equal(storage.has(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY), false);

  markReturnAfterGapWelcomeShown(storageLike, first.visitKey);

  const second = evaluateReturnAfterGapWelcome({
    todayKey: today,
    practiceDateKeys: practice,
    storage: storageLike
  });
  assert.equal(second.shouldShow, false);

  assert.equal(
    storage.get(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY),
    today
  );
});

test('pickInAppReminderBannerCandidate prefers return welcome', () => {
  const reminder = {
    shouldShow: true,
    messageKey: 'reminder.gentle_waiting'
  };
  const ret = {
    shouldShow: true,
    messageKey: RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
    visitKey: '2026-03-01'
  };
  assert.deepEqual(pickInAppReminderBannerCandidate(reminder, ret), {
    shouldShow: true,
    messageKey: RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
    visitKey: '2026-03-01'
  });
});

test('return welcome copy must not mention streak', () => {
  assert.doesNotMatch(
    RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
    /streak/i
  );
});