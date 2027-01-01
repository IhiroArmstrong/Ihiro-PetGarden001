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
// ---- Four-tier home Yin greeting ----
import { tInLocale } from '../locales/i18n.js';
import greetingSlice from '../locales/slices/return-after-gap-welcome.json' with { type: 'json' };
import {
  HOME_YIN_GREETING_TIERS,
  HOME_YIN_GREETING_TIER_COPY_KEYS
} from './returnAfterGapWelcome.js';
import {
  evaluateInAppReminderBanner,
  noteInAppReminderBannerDisplayed
} from './reminderPreference.js';

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, String(v)),
    has: (k) => m.has(k)
  };
}

function withPracticeStore(fn) {
  const prev = globalThis.__practiceDaysStore;
  globalThis.__practiceDaysStore = { getPracticedDateKeys: () => [] };
  try {
    return fn();
  } finally {
    globalThis.__practiceDaysStore = prev;
  }
}

const COPY_FOR = {
  return_after_gap: 'RETURN_AFTER_GAP_WELCOME',
  practiced_today: 'HOME_YIN_GREETING_PRACTICED_TODAY',
  returning_today_unpracticed: 'HOME_YIN_GREETING_RETURNING_TODAY_UNPRACTICED',
  first_visit: 'HOME_YIN_GREETING_FIRST_VISIT'
};

function renderedIn(locale) {
  return tInLocale(locale, RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY);
}

test('four tiers: classification by practice history', () => {
  withPracticeStore(() => {
    const today = '2026-05-10';
    const cases = [
      [[], HOME_YIN_GREETING_TIERS.FIRST_VISIT],
      [['2026-05-10'], HOME_YIN_GREETING_TIERS.PRACTICED_TODAY],
      [['2026-05-09'], HOME_YIN_GREETING_TIERS.RETURNING_TODAY_UNPRACTICED],
      // practiced today right after a consecutive day → tier 3
      [['2026-05-09', '2026-05-10'], HOME_YIN_GREETING_TIERS.PRACTICED_TODAY],
      // gap >= 2 days keeps tier 4 (PR #2241 rule)
      [['2026-05-08'], HOME_YIN_GREETING_TIERS.RETURN_AFTER_GAP],
      [['2026-05-01'], HOME_YIN_GREETING_TIERS.RETURN_AFTER_GAP],
      // practiced today after a gap → still tier 4 (PR #2241 rule kept)
      [['2026-05-01', '2026-05-10'], HOME_YIN_GREETING_TIERS.RETURN_AFTER_GAP]
    ];
    for (const [practice, tier] of cases) {
      const r = evaluateReturnAfterGapWelcome({
        todayKey: today,
        practiceDateKeys: practice,
        storage: memStorage()
      });
      assert.equal(r.shouldShow, true, JSON.stringify(practice));
      assert.equal(r.tier, tier, JSON.stringify(practice));
      assert.equal(r.messageKey, RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY);
      assert.equal(r.visitKey, today);
    }
    // returned after gap and already practiced today → still tier 4
    const back = evaluateReturnAfterGapWelcome({
      todayKey: today,
      practiceDateKeys: ['2026-05-05', '2026-05-10'],
      storage: memStorage()
    });
    assert.equal(back.tier, HOME_YIN_GREETING_TIERS.RETURN_AFTER_GAP);
  });
});

test('four tiers: rendered copy follows tier in EN / ZH / JA', () => {
  withPracticeStore(() => {
    const today = '2026-05-10';
    const cases = [
      [[], 'first_visit'],
      [['2026-05-09'], 'returning_today_unpracticed'],
      [['2026-05-10'], 'practiced_today'],
      [['2026-05-02'], 'return_after_gap']
    ];
    for (const [practice, tier] of cases) {
      evaluateReturnAfterGapWelcome({
        todayKey: today,
        practiceDateKeys: practice,
        storage: memStorage()
      });
      for (const locale of ['en', 'zh', 'ja']) {
        assert.equal(
          renderedIn(locale),
          greetingSlice[locale][COPY_FOR[tier]],
          tier + ' / ' + locale
        );
      }
    }
  });
});

test('four tiers: slice has EN / ZH / JA copy and JA has no English fallback', () => {
  for (const tier of Object.values(HOME_YIN_GREETING_TIERS)) {
    const key = HOME_YIN_GREETING_TIER_COPY_KEYS[tier];
    for (const locale of ['en', 'zh', 'ja']) {
      assert.equal(typeof greetingSlice[locale][key], 'string');
      assert.ok(greetingSlice[locale][key].length > 0);
    }
    assert.match(greetingSlice.ja[key], /[\u3040-\u30FF\u4E00-\u9FFF]/);
    assert.doesNotMatch(greetingSlice.ja[key], /[A-Za-z]{3,}/);
    for (const locale of ['en', 'zh', 'ja']) {
      assert.doesNotMatch(greetingSlice[locale][key], /streak|连续|連続/i);
    }
  }
});

test('four tiers: one line per natural day across tiers, next day allowed', () => {
  withPracticeStore(() => {
    const storage = memStorage();
    const first = evaluateReturnAfterGapWelcome({
      todayKey: '2026-05-10',
      practiceDateKeys: [],
      storage
    });
    assert.equal(first.tier, 'first_visit');
    assert.equal(storage.has(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY), false);
    // banner painted → existing note path records the day (same message key)
    // UI passes candidate=null, so note re-derives visitKey from the real clock;
    // pass the candidate here to pin the test day.
    noteInAppReminderBannerDisplayed(
      { visitKey: first.visitKey },
      RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
      storage
    );
    assert.equal(storage.getItem(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY), first.visitKey);

    const laterSameDay = evaluateReturnAfterGapWelcome({
      todayKey: '2026-05-10',
      practiceDateKeys: ['2026-05-10'],
      storage
    });
    assert.equal(laterSameDay.shouldShow, false);

    const nextDay = evaluateReturnAfterGapWelcome({
      todayKey: '2026-05-11',
      practiceDateKeys: ['2026-05-10'],
      storage
    });
    assert.equal(nextDay.shouldShow, true);
    assert.equal(nextDay.tier, 'returning_today_unpracticed');
  });
});

test('SC-03: first visit keeps automatic greeting off the home stage', () => {
  withPracticeStore(() => {
    const storage = memStorage();
    const now = () => new Date(2026, 4, 10, 12, 0, 0);
    const prevStore = globalThis.__practiceDaysStore;
    globalThis.__practiceDaysStore = { getPracticedDateKeys: () => [] };
    const c = evaluateInAppReminderBanner({
      now,
      storage,
      hasCompletedToday: () => false
    });
    assert.equal(c.shouldShow, false);
    assert.equal(c.messageKey, null);
    assert.equal(c.visitKey, undefined);
    assert.equal(storage.getItem('focus-tiger.return-after-gap-welcome-shown.v1'), null);
    globalThis.__practiceDaysStore = prevStore;
  });
});

test('four tiers: without practice-days store lower tiers stay silent', () => {
  const prev = globalThis.__practiceDaysStore;
  delete globalThis.__practiceDaysStore;
  try {
    const r = evaluateReturnAfterGapWelcome({
      todayKey: '2026-05-10',
      practiceDateKeys: [],
      storage: memStorage()
    });
    assert.equal(r.shouldShow, false);
  } finally {
    globalThis.__practiceDaysStore = prev;
  }
});
