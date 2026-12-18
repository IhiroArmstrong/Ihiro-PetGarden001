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
import { growthJourneyTrackPosition } from './growthJourneyStage.js';

const zh = Object.freeze({
  GROWTH_JOURNEY_STAGE_BEGIN: '起始',
  GROWTH_JOURNEY_STAGE_NOTICE: '看见',
  GROWTH_JOURNEY_STAGE_PRACTICE: '练习',
  GROWTH_JOURNEY_STAGE_STEADY: '安稳',
  GROWTH_JOURNEY_STAGE_INTEGRATED: '融入',
  GROWTH_JOURNEY_YOU_ARE_HERE: '你在这里',
  GROWTH_JOURNEY_DETAIL_HERE: '你现在在这条坐过的线上。',
  GROWTH_JOURNEY_NOT_A_LEVEL:
    '这不是等级，只标这台机器上坐过多少。',
  GROWTH_JOURNEY_NEXT_BEGIN: '今天来练一次',
  GROWTH_JOURNEY_NEXT_NOTICE: '再回来练一次',
  GROWTH_JOURNEY_NEXT_PRACTICE: '慢慢来，不赶',
  GROWTH_JOURNEY_NEXT_STEADY: '照常来练一会儿',
  GROWTH_JOURNEY_LIFETIME_MINUTES: '累计 {minutes} 分钟',
  GROWTH_JOURNEY_LIFETIME_HOURS: '累计 {hours} 小时 {minutes} 分钟'
});

/** @param {string} key */
function translate(key) {
  return zh[key] ?? key;
}

describe('growthJourneyDetail', () => {
  it('shows Begin and a next step when minutes are zero', () => {
    const model = growthJourneyDetailModel({
      eligibleMinutes: 0,
      lifetimeMinutes: 0,
      translate
    });
    assert.equal(model.stage, 'begin');
    assert.equal(model.position, 0);
    assert.equal(model.here, '你现在在这条坐过的线上。');
    assert.equal(model.notALevel, '这不是等级，只标这台机器上坐过多少。');
    assert.equal(model.nextStep, '今天来练一次');
    assert.equal(model.lifetimeText, '累计 0 分钟');
    assert.equal(model.stages.length, 5);
    assert.equal(JSON.stringify(model).includes('%'), false);
  });

  it('omits the next step at Integrated and pins the dot', () => {
    const model = growthJourneyDetailModel({
      eligibleMinutes: 99999,
      lifetimeMinutes: 100000,
      translate
    });
    assert.equal(model.stage, 'integrated');
    assert.equal(model.position, 1);
    assert.equal(model.nextStep, '');
    assert.equal(model.lifetimeText, '累计 1666 小时 40 分钟');
  });

  it('uses the same dot position as the home line, including the floor', () => {
    const model = growthJourneyDetailModel({
      eligibleMinutes: 0,
      lifetimeMinutes: 0,
      floor: 'steady',
      translate
    });
    assert.equal(model.stage, 'steady');
    assert.equal(model.position, growthJourneyTrackPosition(0, 'steady'));
    assert.equal(model.nextStep, '照常来练一会儿');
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
