/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FocusSession,
  COMPANION_MODE_STAY,
  COMPANION_MODE_STEP_AWAY,
  COMPANION_MODE_ACROSS_TOOLS,
  shouldSuppressAwayReminders,
  shouldAutoStartFocusOnModeSelect,
  canBeginFocusOnCompanionModeSelect,
  shouldBeginFocusOnArrivalReady,
  shouldBeginFocusAfterArrivalReady,
  shouldAutoStartFocusAfterArrivalNod,
  resolveCompanionHintClick,
  resolveDemoSessionMinutes,
  resolveRiseClickDuringFocus,
  DEMO_SESSION_MINUTES_DEFAULT
} from './FocusSession.js';
import { queueAdaptiveNextSitMinutes } from './adaptiveNextPractice.js';

test('elapsed time uses wall-clock timestamps, not tick accumulation', () => {
  let now = 1_000_000;
  const session = new FocusSession(1);
  session.start({ now: () => now, companionMode: COMPANION_MODE_STAY });

  now += 30_000;
  assert.equal(session.getElapsedSeconds(), 30);
  assert.ok(Math.abs(session.getFocusLevel() - 0.5) < 1e-9);

  // tick must not change the truth value
  session.tick(999);
  assert.equal(session.getElapsedSeconds(), 30);
});

test('open-ended never reaches target before the 24h cap', () => {
  let now = 0;
  const session = new FocusSession(25);
  session.setDurationMode('open');
  session.start({ now: () => now, companionMode: COMPANION_MODE_STAY });

  now += 3 * 60 * 60 * 1000;
  assert.equal(session.hasReachedTarget(), false);
  assert.ok(session.getFocusLevel() > 0 && session.getFocusLevel() < 1);
});

test('open-ended reaches target at the 24h cap', () => {
  let now = 0;
  const session = new FocusSession(25);
  session.setDurationMode('open');
  session.start({ now: () => now, companionMode: COMPANION_MODE_STAY });

  now += 24 * 60 * 60 * 1000;
  assert.equal(session.hasReachedTarget(), true);
  assert.equal(session.getElapsedSeconds(), 24 * 60 * 60);
});

test('setTargetMinutes switches back to fixed mode', () => {
  const session = new FocusSession(25);
  session.setDurationMode('open');
  session.setTargetMinutes(15);
  assert.equal(session.isOpenEnded(), false);
  assert.equal(session.targetMinutes, 15);
});

test('hasReachedTarget becomes true after target wall-clock duration', () => {
  let now = 0;
  const session = new FocusSession(1);
  session.start({ now: () => now });

  now = 59_000;
  assert.equal(session.hasReachedTarget(), false);
  now = 60_000;
  assert.equal(session.hasReachedTarget(), true);
});

test('pause freezes elapsed wall time', () => {
  let now = 0;
  const session = new FocusSession(25);
  session.start({ now: () => now });
  now = 10_000;
  session.pause();
  now = 40_000;
  assert.equal(session.getElapsedSeconds(), 10);
  session.resume();
  now = 45_000;
  assert.equal(session.getElapsedSeconds(), 15);
});

test('companionMode stepAway is readable for the active session', () => {
  const session = new FocusSession(25);
  session.start({ companionMode: COMPANION_MODE_STEP_AWAY });
  assert.equal(session.isStepAwayMode(), true);
  session.stop();
  assert.equal(session.companionMode, COMPANION_MODE_STAY);
});

test('acrossTools suppresses away reminders like stepAway', () => {
  assert.equal(shouldSuppressAwayReminders(COMPANION_MODE_STAY), false);
  assert.equal(shouldSuppressAwayReminders(COMPANION_MODE_STEP_AWAY), true);
  assert.equal(shouldSuppressAwayReminders(COMPANION_MODE_ACROSS_TOOLS), true);

  const session = new FocusSession(25);
  session.start({ companionMode: COMPANION_MODE_ACROSS_TOOLS });
  assert.equal(session.isAcrossToolsMode(), true);
});

test('Here & Now, Offline Space, and Flow State all auto-start focus when gate ready', () => {
  assert.equal(shouldAutoStartFocusOnModeSelect(COMPANION_MODE_STAY), true);
  assert.equal(
    shouldAutoStartFocusOnModeSelect(COMPANION_MODE_ACROSS_TOOLS),
    true
  );
  assert.equal(
    shouldAutoStartFocusOnModeSelect(COMPANION_MODE_STEP_AWAY),
    true
  );
});

test('Skip — begin begins focus; Choose alone opens Companion; preselect auto-mode resumes', () => {
  // 回归锁：禁止 Skip begin 后门闩就绪却仍显示 Sit（半卡态）
  assert.equal(shouldBeginFocusOnArrivalReady({ skipped: true }), true);
  assert.equal(shouldBeginFocusOnArrivalReady({ skipped: false }), false);
  assert.equal(shouldBeginFocusOnArrivalReady({}), false);
  // 先选 Flow / Here & Now → Arrival → Choose/鞠躬后必须开表，禁止再逼点 Sit
  assert.equal(
    shouldBeginFocusAfterArrivalReady({
      skipped: false,
      chose: true,
      pendingAutoStartMode: COMPANION_MODE_ACROSS_TOOLS
    }),
    true
  );
  assert.equal(
    shouldBeginFocusAfterArrivalReady({
      skipped: false,
      chose: true,
      pendingAutoStartMode: COMPANION_MODE_STAY
    }),
    true
  );
  assert.equal(
    shouldBeginFocusAfterArrivalReady({
      skipped: false,
      chose: true,
      pendingAutoStartMode: COMPANION_MODE_STEP_AWAY
    }),
    true
  );
  assert.equal(
    shouldBeginFocusAfterArrivalReady({
      skipped: false,
      chose: true,
      pendingAutoStartMode: null
    }),
    false
  );
});

test('Choose 鞠躬后：三模式记忆皆自动开表', () => {
  assert.equal(
    shouldAutoStartFocusAfterArrivalNod({
      chose: true,
      storedMode: COMPANION_MODE_STAY
    }),
    true
  );
  assert.equal(
    shouldAutoStartFocusAfterArrivalNod({
      chose: true,
      storedMode: COMPANION_MODE_ACROSS_TOOLS
    }),
    true
  );
  assert.equal(
    shouldAutoStartFocusAfterArrivalNod({
      chose: true,
      storedMode: COMPANION_MODE_STEP_AWAY
    }),
    true
  );
  assert.equal(
    shouldAutoStartFocusAfterArrivalNod({
      chose: false,
      storedMode: COMPANION_MODE_STAY
    }),
    false
  );
});

test('auto-start mode still requires Arrival gate before beginFocus', () => {
  assert.equal(
    canBeginFocusOnCompanionModeSelect({
      mode: COMPANION_MODE_STAY,
      arrivalGateReady: true
    }),
    true
  );
  assert.equal(
    canBeginFocusOnCompanionModeSelect({
      mode: COMPANION_MODE_ACROSS_TOOLS,
      arrivalGateReady: true
    }),
    true
  );
  // 回归锁：Rise 后 / 未过 Arrival 时 Here & Now 不得静默「选了却不开计时」
  assert.equal(
    canBeginFocusOnCompanionModeSelect({
      mode: COMPANION_MODE_STAY,
      arrivalGateReady: false
    }),
    false
  );
  // Offline Space：跳过 Arrival，门闩未就绪亦可 begin
  assert.equal(
    canBeginFocusOnCompanionModeSelect({
      mode: COMPANION_MODE_STEP_AWAY,
      arrivalGateReady: false
    }),
    true
  );
  assert.equal(
    canBeginFocusOnCompanionModeSelect({
      mode: COMPANION_MODE_STEP_AWAY,
      arrivalGateReady: true
    }),
    true
  );
  assert.equal(
    canBeginFocusOnCompanionModeSelect({
      mode: COMPANION_MODE_STAY,
      arrivalGateReady: true,
      isFocusing: true
    }),
    false
  );
});

test('companion hint click never silently no-ops when idle and visible', () => {
  assert.equal(
    resolveCompanionHintClick({
      idleVisible: true,
      postSessionOverlay: false
    }),
    'toggle'
  );
  assert.equal(
    resolveCompanionHintClick({
      idleVisible: true,
      postSessionOverlay: false
    }),
    'toggle'
  );
  assert.equal(
    resolveCompanionHintClick({
      idleVisible: true,
      postSessionOverlay: true
    }),
    'ignore'
  );
  assert.equal(
    resolveCompanionHintClick({
      idleVisible: false,
      postSessionOverlay: false
    }),
    'ignore'
  );
});

test('setTargetMinutes updates goal before start', () => {
  const session = new FocusSession(25);
  session.setTargetMinutes(45);
  assert.equal(session.targetMinutes, 45);
  session.setTargetMinutes(0);
  assert.equal(session.targetMinutes, 45);
});

test('T107 queued suggestion minutes apply on start once', () => {
  const data = {};
  const original = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => data[k] ?? null,
      setItem: (k, v) => {
        data[k] = String(v);
      },
      removeItem: (k) => {
        delete data[k];
      }
    }
  });
  try {
    queueAdaptiveNextSitMinutes(15);
    const session = new FocusSession(25);
    session.start({ companionMode: COMPANION_MODE_STAY });
    assert.equal(session.targetMinutes, 15);
    const again = new FocusSession(25);
    again.start({ companionMode: COMPANION_MODE_STAY });
    assert.equal(again.targetMinutes, 25);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: original
    });
  }
});

test('resolveDemoSessionMinutes defaults to 1; ?sessionMinutes=5 for Re-focus tab tests', () => {
  assert.equal(resolveDemoSessionMinutes(''), DEMO_SESSION_MINUTES_DEFAULT);
  assert.equal(resolveDemoSessionMinutes('?product=1'), 1);
  assert.equal(resolveDemoSessionMinutes('?sessionMinutes=5'), 5);
  assert.equal(resolveDemoSessionMinutes('?sessionMinutes=5&product=1'), 5);
  assert.equal(resolveDemoSessionMinutes('?sessionMinutes=0'), 1);
  assert.equal(resolveDemoSessionMinutes('?sessionMinutes=999'), 90);
  assert.equal(resolveDemoSessionMinutes('?sessionMinutes=nope'), 1);
});

test('resolveRiseClickDuringFocus: ignore celebrate; complete when target reached; else incomplete', () => {
  assert.equal(
    resolveRiseClickDuringFocus({
      completionPending: true,
      state: 'FOCUSING',
      hasReachedTarget: true
    }),
    'ignore'
  );
  assert.equal(
    resolveRiseClickDuringFocus({
      completionPending: false,
      state: 'CELEBRATE',
      hasReachedTarget: true
    }),
    'ignore'
  );
  assert.equal(
    resolveRiseClickDuringFocus({
      completionPending: false,
      state: 'FOCUSING',
      hasReachedTarget: true
    }),
    'complete'
  );
  assert.equal(
    resolveRiseClickDuringFocus({
      completionPending: false,
      state: 'FOCUSING',
      hasReachedTarget: false
    }),
    'incomplete'
  );
});
