/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * D5 unify (Armstrong 2026-12-20): orientation card D5 (#2301) and bottom
 * journey-strip D5 (#2304) share one four-item menu SSOT and one unlock rule
 * (>= 3 completed practices OR >= 3 practice days).
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import journeySlice from '../locales/slices/growth-journey-your-focus.json' with { type: 'json' };
import {
  D5_JOURNEY_MENU_ITEMS,
  isD5JourneyUnlocked
} from './d5JourneyMenuSsot.js';
import {
  COLD_START_GOAL_D5_CHOICE,
  getColdStartGoalSecondaryMenu,
  isColdStartGoalD5Unlocked,
  resolveColdStartGoalSecondaryAction
} from './coldStartGoalGate.js';
import { dispatchColdStartGoalSecondaryItem } from './coldStartGoalSecondaryActions.js';

const EXPECTED_KEYS = [
  'JOURNEY_MENU_ITEM_EXPLAIN',
  'JOURNEY_MENU_ITEM_LOTUS',
  'JOURNEY_MENU_ITEM_HONESTY',
  'JOURNEY_MENU_ITEM_PAPER'
];

describe('D5 menu + threshold SSOT', () => {
  it('journey strip keeps its four feature items; orientation card D5 uses four flow items', () => {
    assert.deepEqual(
      D5_JOURNEY_MENU_ITEMS.map((row) => row.labelKey),
      EXPECTED_KEYS
    );
    for (const isElectron of [true, false]) {
      const menu = getColdStartGoalSecondaryMenu(COLD_START_GOAL_D5_CHOICE, { isElectron });
      assert.equal(menu?.items.length, 4);
      assert.equal(menu?.layout, 'equal');
      assert.deepEqual(
        menu.items.map((item) => item.id),
        ['d5-marks-and-lotus', 'd5-seven-day-paper', 'd5-log-elsewhere', 'd5-five-themes']
      );
      assert.deepEqual(
        menu.items.map((item) => item.labelKey),
        [
          'COLD_START_FLOW_D5_MARKS_LOTUS_LABEL',
          'COLD_START_FLOW_D5_SEVEN_DAY_PAPER_LABEL',
          'COLD_START_FLOW_D5_LOG_ELSEWHERE_LABEL',
          'COLD_START_FLOW_D5_FIVE_THEMES_LABEL'
        ]
      );
      assert.deepEqual(resolveColdStartGoalSecondaryAction('d5-marks-and-lotus', { isElectron }), {
        type: 'd5-journey-item',
        item: 'explain'
      });
      assert.deepEqual(resolveColdStartGoalSecondaryAction('d5-seven-day-paper', { isElectron }), {
        type: 'd5-journey-item',
        item: 'paper'
      });
      assert.deepEqual(resolveColdStartGoalSecondaryAction('d5-log-elsewhere', { isElectron }), {
        type: 'd5-journey-item',
        item: 'honesty'
      });
      assert.deepEqual(resolveColdStartGoalSecondaryAction('d5-five-themes', { isElectron }), {
        type: 'your-focus'
      });
    }
  });

  it('four item labels exist in EN / ZH / JA with no English fallback in JA', () => {
    for (const locale of ['en', 'zh', 'ja']) {
      for (const key of EXPECTED_KEYS) {
        const value = journeySlice[locale]?.[key];
        assert.equal(typeof value, 'string', `${locale}.${key}`);
        assert.ok(value.trim().length > 0, `${locale}.${key}`);
        if (locale !== 'en') assert.notEqual(value, journeySlice.en[key]);
      }
    }
    for (const key of EXPECTED_KEYS) {
      assert.doesNotMatch(journeySlice.ja[key], /[A-Za-z]{3,}/);
    }
  });

  it('unlock rule: same-day 3 completed practices unlock; <3 and <3 days stays locked; 3 days unlock', () => {
    const cases = [
      [{ completedSessions: 3, practiceDays: 1 }, true],
      [{ completedSessions: 2, practiceDays: 1 }, false],
      [{ completedSessions: 0, practiceDays: 0 }, false],
      [{ completedSessions: 2, practiceDays: 2 }, false],
      [{ completedSessions: 0, practiceDays: 3 }, true],
      [{ completedPracticeCount: 3, distinctPracticeDays: 1 }, true]
    ];
    for (const [counts, expected] of cases) {
      assert.equal(isD5JourneyUnlocked(counts), expected, JSON.stringify(counts));
      // Orientation card D5
      assert.equal(isColdStartGoalD5Unlocked(counts), expected, JSON.stringify(counts));
    }
  });

  it('orientation card D5 items dispatch to the shared journey-item activator (non-DEV path)', () => {
    const calls = [];
    const menu = getColdStartGoalSecondaryMenu(COLD_START_GOAL_D5_CHOICE, { isElectron: false });
    for (const item of menu.items) {
      assert.equal(
        dispatchColdStartGoalSecondaryItem(item.id, {
          isElectron: () => false,
          activateD5JourneyItem: (id) => calls.push(id)
        }),
        true
      );
    }
    assert.deepEqual(calls, ['explain', 'paper', 'honesty']);
    const focusCalls = [];
    assert.equal(
      dispatchColdStartGoalSecondaryItem('d5-five-themes', {
        isElectron: () => false,
        openYourFocus: () => focusCalls.push('your-focus')
      }),
      true
    );
    assert.deepEqual(focusCalls, ['your-focus']);
    assert.equal(dispatchColdStartGoalSecondaryItem('d5-your-focus', {}), false);
    // Retired feature-point ids no longer resolve on the live orientation card.
    assert.equal(dispatchColdStartGoalSecondaryItem('d5-journey-lotus', {}), false);
  });
});
