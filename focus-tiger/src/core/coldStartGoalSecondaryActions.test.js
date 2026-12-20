/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dispatchColdStartGoalSecondaryItem } from './coldStartGoalSecondaryActions.js';

describe('coldStartGoalSecondaryActions', () => {
  it('dispatches D1–D5 secondary items to existing product handlers on Electron', () => {
    /** @type {string[]} */
    const calls = [];
    const deps = {
      isElectron: () => true,
      beginDirectSit: (mode, minutes) => calls.push(`direct-sit:${mode}:${minutes}`),
      beginMicroRitualMinutes: (m) => calls.push(`micro-ritual:${m}`),
      openCompanionModePicker: () => calls.push('companion-mode'),
      openDurationPicker: () => calls.push('duration-picker'),
      openDesktopShortcuts: () => calls.push('desktop-shortcuts'),
      openTransitionRitual: () => calls.push('transition-ritual'),
      openFiveMomentsCompass: () => calls.push('five-moments'),
      openMyPractices: () => calls.push('my-practices'),
      openArrivalPractice: () => calls.push('arrival'),
      openGuidedMeditation: () => calls.push('guided-meditation'),
      openContemplativeInquiry: () => calls.push('contemplative-inquiry'),
      openDailyNoticing: () => calls.push('daily-noticing'),
      openConfide: () => calls.push('confide'),
      openQuietTogether: () => calls.push('quiet-together'),
      openInnerMirror: () => calls.push('inner-mirror'),
      openCoPracticeContract: () => calls.push('co-practice-contract'),
      openGrowthJourneyDetail: () => calls.push('growth-journey-detail'),
      openJourneyLog: () => calls.push('journey-log'),
      openPracticeMarks: () => calls.push('practice-marks'),
      activateD5JourneyItem: (item) => calls.push(`d5-journey:${item}`)
    };

    assert.equal(dispatchColdStartGoalSecondaryItem('d1-direct-sit', deps), true);
    assert.equal(dispatchColdStartGoalSecondaryItem('d1-desktop-shortcuts', deps), true);
    assert.equal(dispatchColdStartGoalSecondaryItem('d2-micro-ritual', deps), true);
    assert.equal(dispatchColdStartGoalSecondaryItem('d2-transition-ritual', deps), true);
    assert.equal(dispatchColdStartGoalSecondaryItem('d3-arrival', deps), true);
    assert.equal(dispatchColdStartGoalSecondaryItem('d4-thought-drop', deps), true);
    assert.equal(dispatchColdStartGoalSecondaryItem('d5-journey-explain', deps), true);
    assert.equal(dispatchColdStartGoalSecondaryItem('unknown-item', deps), false);

    assert.deepEqual(calls, [
      'direct-sit:acrossTools:25',
      'desktop-shortcuts',
      'micro-ritual:1',
      'transition-ritual',
      'arrival',
      'confide',
      'd5-journey:explain'
    ]);
  });

  it('blocks Electron-only items (Confide / desktop shortcuts) on Web shell', () => {
    let called = false;
    const webDeps = {
      isElectron: () => false,
      openConfide: () => {
        called = true;
      },
      openDesktopShortcuts: () => {
        called = true;
      }
    };
    assert.equal(dispatchColdStartGoalSecondaryItem('d4-thought-drop', webDeps), false);
    assert.equal(dispatchColdStartGoalSecondaryItem('d1-desktop-shortcuts', webDeps), false);
    assert.equal(called, false);
  });
});
