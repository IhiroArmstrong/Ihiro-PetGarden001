/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  growthJourneyDetailModel,
  growthJourneyLifetimeText,
  growthJourneyRhythmMarks,
  growthJourneyReturnVisitDayKey
} from './growthJourneyDetail.js';
import { companionRhythmTrackPosition } from './growthJourneyHomeLine.js';

const zh = Object.freeze({
  COMPANION_RHYTHM_LABEL_FIRST_STEPS: '初坐',
  COMPANION_RHYTHM_LABEL_SETTLING_IN: '渐熟',
  COMPANION_RHYTHM_LABEL_REGULAR_PACE: '常伴',
  COMPANION_RHYTHM_LABEL_LONG_COMPANION: '久伴',
  GROWTH_JOURNEY_FOCUS_TITLE_BEGIN: 'Begin',
  GROWTH_JOURNEY_FOCUS_SUB_BEGIN: 'Beginning the Journey',
  GROWTH_JOURNEY_FOCUS_BLURB_BEGIN: '愿意开始，重新认识自己。',
  GROWTH_JOURNEY_FOCUS_TITLE_NOTICE: 'Notice',
  GROWTH_JOURNEY_FOCUS_SUB_NOTICE: 'Awakening Awareness',
  GROWTH_JOURNEY_FOCUS_BLURB_NOTICE: '看见自己的情绪、念头和内在状态。',
  GROWTH_JOURNEY_FOCUS_TITLE_PRACTICE: 'Practice',
  GROWTH_JOURNEY_FOCUS_SUB_PRACTICE: 'Cultivating Practice',
  GROWTH_JOURNEY_FOCUS_BLURB_PRACTICE: '通过持续练习培养觉察。',
  GROWTH_JOURNEY_FOCUS_TITLE_STEADY: 'Steady',
  GROWTH_JOURNEY_FOCUS_SUB_STEADY: 'Finding Inner Steadiness',
  GROWTH_JOURNEY_FOCUS_BLURB_STEADY: '在变化中逐渐找到内在安稳。',
  GROWTH_JOURNEY_FOCUS_TITLE_INTEGRATED: 'Integrated',
  GROWTH_JOURNEY_FOCUS_SUB_INTEGRATED: 'Living the Practice',
  GROWTH_JOURNEY_FOCUS_BLURB_INTEGRATED: '让觉察和内在成长自然融入生活。',
  GROWTH_JOURNEY_DETAIL_HERE: '这条线记着你在这台设备上坐过的分钟。Your Focus 是你自己选择的方向。',
  GROWTH_JOURNEY_NOT_A_LEVEL:
    '这不是等级。它记下你在这台设备上坐了多久。Your Focus 是你自己选择的方向。',
  GROWTH_JOURNEY_LIFETIME_MINUTES: '累计 {minutes} 分钟',
  GROWTH_JOURNEY_LIFETIME_HOURS: '累计 {hours} 小时 {minutes} 分钟'
});

/** @param {string} key */
function translate(key) {
  return zh[key] ?? key;
}

describe('growthJourneyDetail', () => {
  it('keeps Your Focus empty and the rhythm track unreached at zero minutes', () => {
    const model = growthJourneyDetailModel({
      eligibleMinutes: 0,
      lifetimeMinutes: 0,
      translate
    });
    assert.equal(model.focusStage, null);
    assert.equal(model.milestone, null);
    assert.equal(model.nextStep, '');
    assert.equal(model.here, '这条线记着你在这台设备上坐过的分钟。Your Focus 是你自己选择的方向。');
    assert.equal(model.notALevel, '这不是等级。它记下你在这台设备上坐了多久。Your Focus 是你自己选择的方向。');
    assert.equal(model.lifetimeText, '累计 0 分钟');
    assert.equal(model.stages.length, 4);
    assert.equal(model.stages[0].label, '初坐');
    assert.equal(model.focusStages.length, 5);
    assert.equal(JSON.stringify(model).includes('%'), false);
    assert.equal(JSON.stringify(model).includes('You are here'), false);
  });

  it('pins the companion-rhythm dot at long companion', () => {
    const model = growthJourneyDetailModel({
      eligibleMinutes: 99999,
      lifetimeMinutes: 100000,
      translate
    });
    assert.equal(model.milestone, 'long_companion');
    assert.equal(model.position, 1);
    assert.equal(model.nextStep, '');
    assert.equal(model.lifetimeText, '累计 1666 小时 40 分钟');
  });

  it('uses the same dot position as the home line, including furthest mark', () => {
    const model = growthJourneyDetailModel({
      eligibleMinutes: 0,
      lifetimeMinutes: 0,
      floor: 'steady',
      translate
    });
    assert.equal(model.milestone, 'regular_pace');
    assert.equal(
      model.position,
      companionRhythmTrackPosition(0, 'regular_pace')
    );
  });

  it('records a chosen Your Focus without changing the rhythm track', () => {
    const model = growthJourneyDetailModel({
      eligibleMinutes: 0,
      lifetimeMinutes: 0,
      focusStage: 'integrated',
      translate
    });
    assert.equal(model.focusStage, 'integrated');
    assert.equal(model.milestone, null);
  });

  it('marks a calendar gap as paused, then returned', () => {
    assert.deepEqual(
      growthJourneyRhythmMarks([
        '2026-01-01',
        '2026-01-02',
        '2026-01-05',
        'not-a-date'
      ]),
      [
        { kind: 'practiced', date: '2026-01-01' },
        { kind: 'practiced', date: '2026-01-02' },
        { kind: 'paused' },
        { kind: 'returned', date: '2026-01-05' }
      ]
    );
  });

  it('return visit day key aligns with returned mark date', () => {
    const dates = ['2026-01-01', '2026-01-02', '2026-01-05'];
    assert.equal(
      growthJourneyReturnVisitDayKey('2026-01-05', dates),
      '2026-01-05'
    );
    assert.equal(
      growthJourneyReturnVisitDayKey('2026-01-04', ['2026-01-01', '2026-01-02']),
      '2026-01-04'
    );
  });

  it('does not invent a paused mark for consecutive days', () => {
    assert.deepEqual(growthJourneyRhythmMarks(['2026-03-02', '2026-03-01']), [
      { kind: 'practiced', date: '2026-03-01' },
      { kind: 'practiced', date: '2026-03-02' }
    ]);
  });

  it('formats leftover minutes under an hour', () => {
    assert.equal(
      growthJourneyLifetimeText(45, translate),
      '累计 45 分钟'
    );
  });
});

describe('growthJourneyLifetimeText English plural', () => {
  const en = Object.freeze({
    GROWTH_JOURNEY_LIFETIME_MINUTES: '{minutes} minutes altogether',
    GROWTH_JOURNEY_LIFETIME_MINUTES_ONE: '{minutes} minute altogether',
    GROWTH_JOURNEY_LIFETIME_HOURS: '{hours} h {minutes} min altogether'
  });
  /** @param {string} key */
  const translateEn = (key) => en[key] ?? key;

  it('uses plural for 0 minutes', () => {
    assert.equal(growthJourneyLifetimeText(0, translateEn), '0 minutes altogether');
  });

  it('uses singular for exactly 1 minute', () => {
    assert.equal(growthJourneyLifetimeText(1, translateEn), '1 minute altogether');
  });

  it('uses plural for 2 minutes', () => {
    assert.equal(growthJourneyLifetimeText(2, translateEn), '2 minutes altogether');
  });

  it('uses plural for 15 minutes', () => {
    assert.equal(growthJourneyLifetimeText(15, translateEn), '15 minutes altogether');
  });

  it('keeps the hours line from 60 minutes on', () => {
    assert.equal(growthJourneyLifetimeText(61, translateEn), '1 h 1 min altogether');
  });

  it('model lifetimeText is singular at 1 minute', () => {
    const model = growthJourneyDetailModel({
      eligibleMinutes: 1,
      lifetimeMinutes: 1,
      translate: translateEn
    });
    assert.equal(model.lifetimeText, '1 minute altogether');
  });
});
