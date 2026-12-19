/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  companionRhythmTrackPosition,
  growthJourneyHomeLineModel
} from './growthJourneyHomeLine.js';
import { GROWTH_JOURNEY_INTEGRATED_MINUTES } from './growthJourneyStage.js';

const here = dirname(fileURLToPath(import.meta.url));

/** @param {string} key */
function echo(key) {
  return key;
}

test('unreached minutes have no You-are-here sentence', () => {
  const line = growthJourneyHomeLineModel(0, null, echo);
  assert.equal(line.milestone, null);
  assert.equal(line.text, '');
  assert.equal(line.cardSentence, '');
  assert.ok(line.position < 0.3);
  assert.equal(String(line.text).includes('YOU_ARE_HERE'), false);
});

test('long companion pins the fill at the end', () => {
  const line = growthJourneyHomeLineModel(
    GROWTH_JOURNEY_INTEGRATED_MINUTES,
    null,
    echo
  );
  assert.equal(line.milestone, 'long_companion');
  assert.equal(line.position, 1);
  assert.equal(line.text, 'COMPANION_RHYTHM_LABEL_LONG_COMPANION');
  assert.equal(line.text.includes('YOU_ARE_HERE'), false);
});

test('a higher furthest mark keeps the fill from walking back', () => {
  const line = growthJourneyHomeLineModel(0, 'steady', echo);
  assert.equal(line.milestone, 'regular_pace');
  assert.equal(line.text, 'COMPANION_RHYTHM_LABEL_REGULAR_PACE');
  assert.ok(line.position >= 0.6);
  assert.equal(
    companionRhythmTrackPosition(0, 'regular_pace'),
    line.position
  );
});

test('en ja zh share the companion-rhythm label keys', () => {
  const keys = [
    'COMPANION_RHYTHM_LABEL_FIRST_STEPS',
    'COMPANION_RHYTHM_LABEL_SETTLING_IN',
    'COMPANION_RHYTHM_LABEL_REGULAR_PACE',
    'COMPANION_RHYTHM_LABEL_LONG_COMPANION',
    'YOUR_FOCUS_PROMPT'
  ];
  const dict = JSON.parse(
    readFileSync(
      join(here, '../locales/slices/growth-journey-your-focus.json'),
      'utf8'
    )
  );
  for (const locale of ['en', 'zh', 'ja']) {
    for (const key of keys) {
      assert.equal(typeof dict[locale][key], 'string', `${locale} ${key}`);
      assert.ok(dict[locale][key].length > 0, `${locale} ${key}`);
    }
  }
  assert.equal(dict.zh.YOUR_FOCUS_PROMPT, '你想从哪里开始？随时可改');
  assert.equal(dict.zh.COMPANION_RHYTHM_LABEL_FIRST_STEPS, '初坐');
  assert.equal(dict.en.YOUR_FOCUS_PROMPT.includes('You are here'), false);
});
