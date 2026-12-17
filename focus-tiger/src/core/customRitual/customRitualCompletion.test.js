/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DailyCompletionStore } from '../DailyCompletionStore.js';
import { LotusPondStore } from '../LotusPondStore.js';
import { PracticeDaysStore } from '../PracticeDaysStore.js';
import { PRACTICE_BASELINE_SOURCE_IDS } from '../practiceAggregate.js';
import { resolvePracticeAggregate } from '../practiceAggregate.js';
import { RITUAL_IDS } from '../RitualFlow.js';
import { applyCustomRitualCompletion } from './customRitualCompletion.js';
import { createCustomRitualPlaybackController } from './customRitualPlaybackController.js';
import { CUSTOM_RITUAL_SOURCE_ID } from './customRitualPracticeCredit.js';

const here = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(here, '..');

function createStorage() {
  /** @type {Record<string, string>} */
  const map = {};
  return {
    getItem: (k) => (k in map ? map[k] : null),
    setItem: (k, v) => {
      map[k] = String(v);
    },
    removeItem: (k) => {
      delete map[k];
    },
    clear: () => {
      for (const k of Object.keys(map)) delete map[k];
    }
  };
}

function ritualWithCredit() {
  return {
    id: 'crt_p1d_1',
    title: 'Credit path',
    locale: 'en',
    origin: 'user',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ambientSoundId: null,
    steps: [
      { kind: 'bell', role: 'open' },
      {
        kind: 'breath',
        inhaleSec: 30,
        holdSec: 0,
        exhaleSec: 30,
        waitSec: 0,
        rounds: 1
      },
      { kind: 'prompt', text: 'Soft.' },
      { kind: 'silence', durationSec: 60 }
    ]
  };
}

test('completed custom ritual writes custom-ritual baseline minutes and today', () => {
  const storage = createStorage();
  const now = () => new Date(2026, 11, 17, 12, 0, 0);
  const daily = new DailyCompletionStore({ storage, now });
  const practiceDays = new PracticeDaysStore({ storage, now });
  const lotus = new LotusPondStore({ storage, now });
  const ritual = ritualWithCredit();
  // 30+30 breath + 60 silence = 120s → 2 minutes
  const result = applyCustomRitualCompletion({
    view: { completed: true, leftEarly: false },
    ritual,
    dailyCompletionStore: daily,
    practiceDaysStore: practiceDays,
    lotusPondStore: lotus,
    storage,
    now
  });
  assert.equal(result.recorded, true);
  assert.equal(result.sourceId, CUSTOM_RITUAL_SOURCE_ID);
  assert.equal(result.durationMinutes, 2);
  assert.equal(daily.hasCompletedToday(), true);
  assert.equal(daily.getTodayTotalMinutes(), 2);
  assert.equal(lotus.getLifetimeMinutes(), 2);
  const aggregate = resolvePracticeAggregate({
    lotusPondStore: lotus,
    practiceDaysStore: practiceDays,
    dailyCompletionStore: daily
  });
  assert.equal(aggregate.todayCompleted, true);
  assert.equal(aggregate.todayMinutes, 2);
  assert.equal(aggregate.practiceDayCount, 1);
  assert.ok(PRACTICE_BASELINE_SOURCE_IDS.includes('custom-ritual'));
});

test('leftEarly does not write aggregate, today, or minutes', () => {
  const storage = createStorage();
  const now = () => new Date(2026, 11, 17, 12, 0, 0);
  const daily = new DailyCompletionStore({ storage, now });
  const practiceDays = new PracticeDaysStore({ storage, now });
  const lotus = new LotusPondStore({ storage, now });
  const result = applyCustomRitualCompletion({
    view: { completed: false, leftEarly: true },
    ritual: ritualWithCredit(),
    dailyCompletionStore: daily,
    practiceDaysStore: practiceDays,
    lotusPondStore: lotus,
    storage,
    now
  });
  assert.equal(result.recorded, false);
  assert.equal(daily.hasCompletedToday(), false);
  assert.equal(daily.getTodayTotalMinutes(), 0);
  assert.equal(lotus.getLifetimeMinutes(), 0);
  assert.equal(practiceDays.getPracticedDateKeys().length, 0);
});

test('zero-credit complete follows store no-op for minutes and today sessions', () => {
  const storage = createStorage();
  const now = () => new Date(2026, 11, 17, 12, 0, 0);
  const daily = new DailyCompletionStore({ storage, now });
  const practiceDays = new PracticeDaysStore({ storage, now });
  const lotus = new LotusPondStore({ storage, now });
  const result = applyCustomRitualCompletion({
    view: { completed: true, leftEarly: false },
    ritual: {
      ...ritualWithCredit(),
      steps: [
        { kind: 'bell', role: 'open' },
        { kind: 'prompt', text: 'Only words.' }
      ]
    },
    dailyCompletionStore: daily,
    practiceDaysStore: practiceDays,
    lotusPondStore: lotus,
    storage,
    now
  });
  assert.equal(result.recorded, true);
  assert.equal(result.durationMinutes, 0);
  assert.equal(daily.hasCompletedToday(), false);
  assert.equal(lotus.getLifetimeMinutes(), 0);
  assert.deepEqual(practiceDays.getPracticedDateKeys().length, 1);
  assert.equal(practiceDays.getPracticeDayEntries()[0].totalMinutes, 0);
});

test('controller leave skips write; finishing the last prompt writes', () => {
  const storage = createStorage();
  const now = () => new Date(2026, 11, 17, 12, 0, 0);
  const daily = new DailyCompletionStore({ storage, now });
  const practiceDays = new PracticeDaysStore({ storage, now });
  const lotus = new LotusPondStore({ storage, now });
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  globalThis.window = {};
  globalThis.document = { getElementById() { return null; } };
  const hud = {
    show() {},
    hide() {},
    isOpen() {
      return true;
    }
  };
  try {
    const left = createCustomRitualPlaybackController({
      hud,
      dailyCompletionStore: daily,
      practiceDaysStore: practiceDays,
      lotusPondStore: lotus,
      storage,
      now
    });
    left.start({
      id: 'crt_leave',
      title: 'Leave',
      locale: 'en',
      origin: 'user',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      ambientSoundId: null,
      steps: [{ kind: 'prompt', text: 'Stay.' }]
    });
    left.leave();
    assert.equal(daily.hasCompletedToday(), false);
    assert.equal(lotus.getLifetimeMinutes(), 0);

    const done = createCustomRitualPlaybackController({
      hud,
      dailyCompletionStore: daily,
      practiceDaysStore: practiceDays,
      lotusPondStore: lotus,
      storage,
      now
    });
    done.start({
      id: 'crt_done',
      title: 'Done',
      locale: 'en',
      origin: 'user',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      ambientSoundId: null,
      steps: [
        { kind: 'bell', role: 'open' },
        { kind: 'prompt', text: 'End.' }
      ]
    });
    done.continuePrompt();
    assert.equal(daily.hasCompletedToday(), false);
    assert.equal(lotus.getLifetimeMinutes(), 0);
    assert.equal(practiceDays.getPracticedDateKeys().length, 1);
  } finally {
    globalThis.window = previousWindow;
    globalThis.document = previousDocument;
  }
});

test('legacy RitualFlow remains excluded from baseline aggregate sources', () => {
  assert.equal(PRACTICE_BASELINE_SOURCE_IDS.includes('ritual-flow'), false);
  assert.ok(PRACTICE_BASELINE_SOURCE_IDS.includes('custom-ritual'));
  assert.deepEqual(
    [...Object.values(RITUAL_IDS)].sort(),
    ['emotional-reset', 'morning', 'work-transition']
  );
  const ritualFlowSrc = readFileSync(join(srcRoot, 'RitualFlow.js'), 'utf8');
  assert.match(ritualFlowSrc, /does not call completeMicroRitual/);
  assert.doesNotMatch(ritualFlowSrc, /custom-ritual/);
  const ritualFlowUi = readFileSync(join(srcRoot, '../ui/RitualFlowUI.js'), 'utf8');
  assert.match(
    ritualFlowUi,
    /never calls completeMicroRitual/
  );
});
