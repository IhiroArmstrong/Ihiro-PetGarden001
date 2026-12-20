/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import {
  REMINDER_CADENCE_FIELD_RANGES,
  getMindfulReminderCadenceConfig,
  getSharedDailyReminderLimit,
  getDailyScoreCapMinutes,
  growthMetricsConfigOverlayMatchesLocalFreeze,
  parseGrowthMetricsConfigOverlay,
  resetGrowthMetricsConfigOverlayForTests,
  setGrowthMetricsConfigOverlay
} from './growthMetricsConfigOverlay.js';
import {
  ReminderQuotaManager,
  SHARED_DAILY_REMINDER_LIMIT
} from './ReminderQuotaManager.js';
import {
  ACTIVE_RECOVER_COOLDOWN_MS,
  MINDFUL_ACKNOWLEDGE_THRESHOLD_SECONDS,
  MindfulReminderController,
  STRETCH_REMINDER_THRESHOLD_SECONDS,
  STRETCH_RESET_AFTER_INACTIVE_MS
} from './MindfulReminderController.js';

afterEach(() => {
  resetGrowthMetricsConfigOverlayForTests();
});

const BASE = { schemaVersion: 1, dailyScoreCapMinutes: 240 };

const LOCAL_CADENCE = {
  mindfulAcknowledgeThresholdSeconds: 1200,
  mindfulStretchThresholdSeconds: 7200,
  stretchResetAfterInactiveMs: 1800000,
  activeRecoverCooldownMs: 180000
};

function apply(payload) {
  const parsed = parseGrowthMetricsConfigOverlay(payload);
  assert.ok(parsed, 'payload should parse');
  setGrowthMetricsConfigOverlay(parsed);
  return parsed;
}

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };
}

function createController() {
  let nowMs = 0;
  const shown = [];
  const controller = new MindfulReminderController({
    quotaManager: new ReminderQuotaManager({ storage: createStorage(), dailyLimit: 99 }),
    emotionController: {
      playEmotion() {},
      getCurrentEmotionKey: () => 'idle'
    },
    toast: {
      show(message) {
        shown.push(message);
        return true;
      }
    },
    getCopy: (key) => key,
    now: () => nowMs
  });
  return { controller, shown, setNow: (ms) => (nowMs = ms), getNow: () => nowMs };
}

test('anti-drift: overlay freeze defaults equal ReminderQuotaManager / MindfulReminderController constants', () => {
  assert.equal(SHARED_DAILY_REMINDER_LIMIT, 3);
  assert.equal(getSharedDailyReminderLimit(), SHARED_DAILY_REMINDER_LIMIT);
  assert.deepEqual(getMindfulReminderCadenceConfig(), {
    mindfulAcknowledgeThresholdSeconds: MINDFUL_ACKNOWLEDGE_THRESHOLD_SECONDS,
    mindfulStretchThresholdSeconds: STRETCH_REMINDER_THRESHOLD_SECONDS,
    stretchResetAfterInactiveMs: STRETCH_RESET_AFTER_INACTIVE_MS,
    activeRecoverCooldownMs: ACTIVE_RECOVER_COOLDOWN_MS
  });
  assert.deepEqual(getMindfulReminderCadenceConfig(), LOCAL_CADENCE);
});

test('payload without reminder fields keeps local cadence (live KV shape unchanged)', () => {
  const parsed = parseGrowthMetricsConfigOverlay({
    ...BASE,
    lotusFirstBloomMinutes: 20,
    lotusEarlyStepMinutes: 20,
    lotusEarlyBloomLast: 4,
    lotusLaterStepMinutes: 40,
    lotusRingCapacity: 15
  });
  assert.ok(parsed);
  for (const field of Object.keys(REMINDER_CADENCE_FIELD_RANGES)) {
    assert.equal(field in parsed, false);
  }
  setGrowthMetricsConfigOverlay(parsed);
  assert.equal(getDailyScoreCapMinutes(), 240);
  assert.equal(getSharedDailyReminderLimit(), 3);
  assert.deepEqual(getMindfulReminderCadenceConfig(), LOCAL_CADENCE);
});

test('valid remote reminder cadence fields are applied', () => {
  apply({
    ...BASE,
    sharedDailyReminderLimit: 5,
    mindfulAcknowledgeThresholdSeconds: 900,
    mindfulStretchThresholdSeconds: 5400,
    stretchResetAfterInactiveMs: 900000,
    activeRecoverCooldownMs: 60000
  });
  assert.equal(getSharedDailyReminderLimit(), 5);
  assert.deepEqual(getMindfulReminderCadenceConfig(), {
    mindfulAcknowledgeThresholdSeconds: 900,
    mindfulStretchThresholdSeconds: 5400,
    stretchResetAfterInactiveMs: 900000,
    activeRecoverCooldownMs: 60000
  });
});

test('invalid reminder fields fall back per field and never break cap / lotus parsing', () => {
  const parsed = apply({
    ...BASE,
    sharedDailyReminderLimit: 0,
    mindfulAcknowledgeThresholdSeconds: 30,
    mindfulStretchThresholdSeconds: '5400',
    stretchResetAfterInactiveMs: 90000.5,
    activeRecoverCooldownMs: 60000
  });
  assert.equal(parsed.dailyScoreCapMinutes, 240);
  assert.equal(parsed.lotusRingCapacity, 15);
  assert.equal(getSharedDailyReminderLimit(), 3);
  assert.deepEqual(getMindfulReminderCadenceConfig(), {
    ...LOCAL_CADENCE,
    activeRecoverCooldownMs: 60000
  });

  apply({ ...BASE, sharedDailyReminderLimit: 13, activeRecoverCooldownMs: -1 });
  assert.equal(getSharedDailyReminderLimit(), 3);
  assert.equal(getMindfulReminderCadenceConfig().activeRecoverCooldownMs, 180000);

  apply({ ...BASE, sharedDailyReminderLimit: null, mindfulAcknowledgeThresholdSeconds: Number.NaN });
  assert.equal(getSharedDailyReminderLimit(), 3);
  assert.equal(getMindfulReminderCadenceConfig().mindfulAcknowledgeThresholdSeconds, 1200);
});

test('range boundaries are inclusive', () => {
  for (const [field, { min, max }] of Object.entries(REMINDER_CADENCE_FIELD_RANGES)) {
    for (const ok of [min, max]) {
      const parsed = parseGrowthMetricsConfigOverlay({ ...BASE, [field]: ok });
      assert.equal(parsed[field], ok, field + ' accepts ' + ok);
    }
  }
});

test('freeze match accounts for reminder cadence overrides', () => {
  const same = parseGrowthMetricsConfigOverlay({
    schemaVersion: 1,
    dailyScoreCapMinutes: 180,
    sharedDailyReminderLimit: 3
  });
  assert.equal(growthMetricsConfigOverlayMatchesLocalFreeze(same), true);
  const cadenceFork = parseGrowthMetricsConfigOverlay({
    schemaVersion: 1,
    dailyScoreCapMinutes: 180,
    sharedDailyReminderLimit: 4
  });
  assert.equal(growthMetricsConfigOverlayMatchesLocalFreeze(cadenceFork), false);
});

test('ReminderQuotaManager without explicit dailyLimit follows remote limit', () => {
  const manager = new ReminderQuotaManager({
    storage: createStorage(),
    now: () => new Date(2026, 11, 20, 12)
  });
  assert.equal(manager.dailyLimit, 3);
  apply({ ...BASE, sharedDailyReminderLimit: 1 });
  assert.equal(manager.dailyLimit, 1);
  assert.equal(manager.tryConsume(), true);
  assert.equal(manager.tryConsume(), false);
  assert.equal(manager.getRemaining(), 0);
});

test('ReminderQuotaManager with explicit dailyLimit ignores remote limit', () => {
  apply({ ...BASE, sharedDailyReminderLimit: 1 });
  const manager = new ReminderQuotaManager({ storage: createStorage(), dailyLimit: 3 });
  assert.equal(manager.dailyLimit, 3);
});

test('MindfulReminderController honours remote acknowledge / stretch thresholds', () => {
  apply({
    ...BASE,
    mindfulAcknowledgeThresholdSeconds: 600,
    mindfulStretchThresholdSeconds: 1800
  });
  const { controller, shown } = createController();
  controller.startSession();
  controller.update(599);
  assert.deepEqual(shown, []);
  controller.update(1);
  assert.deepEqual(shown, ['MINDFUL_FOCUS_MILESTONE']);
  controller.update(1200);
  assert.deepEqual(shown, ['MINDFUL_FOCUS_MILESTONE', 'STRETCH_REMINDER']);
});

test('MindfulReminderController honours remote stretch reset-after-inactive', () => {
  apply({ ...BASE, stretchResetAfterInactiveMs: 60000 });
  const { controller, setNow } = createController();
  controller.startSession();
  controller.update(1000);
  assert.equal(controller.activeStretchSeconds, 1000);
  controller.stopSession();
  setNow(61000);
  controller.startSession();
  assert.equal(controller.activeStretchSeconds, 0);
});

test('MindfulReminderController honours remote active Recover cooldown', () => {
  apply({ ...BASE, activeRecoverCooldownMs: 60000 });
  const { controller, setNow } = createController();
  controller.startSession();
  assert.equal(controller.triggerActiveRecover().ok, true);
  setNow(30000);
  const blocked = controller.triggerActiveRecover();
  assert.equal(blocked.ok, false);
  assert.equal(blocked.remainingMs, 30000);
  setNow(60000);
  assert.equal(controller.isActiveRecoverAvailable(), true);
});

test('MindfulReminderController keeps local cadence when overlay absent', () => {
  const { controller, shown } = createController();
  controller.startSession();
  controller.update(1199);
  assert.deepEqual(shown, []);
  controller.update(1);
  assert.deepEqual(shown, ['MINDFUL_FOCUS_MILESTONE']);
});
