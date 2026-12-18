/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  InAppReminderBannerController,
  isReminderBusySession,
  resolveBusySessionPolicy
} from './InAppReminderBannerController.js';
import {
  RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
  RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY
} from './returnAfterGapWelcome.js';

const CANDIDATE = {
  shouldShow: true,
  messageKey: 'reminder.gentle_waiting'
};

test('isReminderBusySession: FOCUSING / CELEBRATE / overlays', () => {
  assert.equal(isReminderBusySession({ state: 'IDLE' }), false);
  assert.equal(isReminderBusySession({ state: 'DORMANT' }), false);
  assert.equal(isReminderBusySession({ state: 'FOCUSING' }), true);
  assert.equal(isReminderBusySession({ state: 'CELEBRATE' }), true);
  assert.equal(
    isReminderBusySession({ state: 'IDLE', arrivalOpen: true }),
    true
  );
  assert.equal(
    isReminderBusySession({ state: 'IDLE', reflectionOpen: true }),
    true
  );
  assert.equal(
    isReminderBusySession({ state: 'IDLE', microRitualOpen: true }),
    true
  );
});

test('resolveBusySessionPolicy: suppress → hide; defer → defer', () => {
  assert.equal(resolveBusySessionPolicy('suppress'), 'hide');
  assert.equal(resolveBusySessionPolicy(), 'hide');
  assert.equal(resolveBusySessionPolicy('defer'), 'defer');
});

test('eligible + idle → show', () => {
  const ctrl = new InAppReminderBannerController();
  assert.deepEqual(ctrl.resolve(CANDIDATE, { isBusySession: false }), {
    action: 'show',
    messageKey: 'reminder.gentle_waiting'
  });
});

test('candidate false → hide', () => {
  const ctrl = new InAppReminderBannerController();
  assert.deepEqual(
    ctrl.resolve({ shouldShow: false, messageKey: null }),
    { action: 'hide', messageKey: null }
  );
});

test('suppress busy → hide without pending; still hide after idle return', () => {
  const ctrl = new InAppReminderBannerController({ busyPolicy: 'suppress' });
  assert.deepEqual(ctrl.resolve(CANDIDATE, { isBusySession: true }), {
    action: 'hide',
    messageKey: null
  });
  assert.equal(ctrl.pendingAfterSession, false);
  // suppress 不排队：回 Idle 仍可按候选再展示（未 dismiss）
  assert.deepEqual(ctrl.resolve(CANDIDATE, { isBusySession: false }), {
    action: 'show',
    messageKey: 'reminder.gentle_waiting'
  });
});

test('defer busy → hide+pending; idle return → show once', () => {
  const ctrl = new InAppReminderBannerController({ busyPolicy: 'defer' });
  const busy = ctrl.resolve(CANDIDATE, { isBusySession: true });
  assert.equal(busy.action, 'hide');
  assert.equal(busy.deferred, true);
  assert.equal(ctrl.pendingAfterSession, true);

  assert.deepEqual(ctrl.resolve(CANDIDATE, { isBusySession: false }), {
    action: 'show',
    messageKey: 'reminder.gentle_waiting'
  });
  assert.equal(ctrl.pendingAfterSession, false);
});

test('dismiss → hide and never show again this page session', () => {
  const ctrl = new InAppReminderBannerController();
  assert.equal(ctrl.resolve(CANDIDATE).action, 'show');

  ctrl.dismiss();
  assert.equal(ctrl.dismissedThisPageSession, true);
  assert.deepEqual(ctrl.resolve(CANDIDATE, { isBusySession: false }), {
    action: 'hide',
    messageKey: null
  });
  // 条件仍满足也不再展示
  assert.deepEqual(ctrl.resolve(CANDIDATE, { isBusySession: false }), {
    action: 'hide',
    messageKey: null
  });

  ctrl.resetPageSession();
  assert.equal(ctrl.resolve(CANDIDATE).action, 'show');
});

test('dismiss clears pending defer queue', () => {
  const ctrl = new InAppReminderBannerController({ busyPolicy: 'defer' });
  ctrl.resolve(CANDIDATE, { isBusySession: true });
  assert.equal(ctrl.pendingAfterSession, true);
  ctrl.dismiss();
  assert.equal(ctrl.pendingAfterSession, false);
  assert.equal(ctrl.resolve(CANDIDATE, { isBusySession: false }).action, 'hide');
});

test('busy session hides return welcome without writing shown storage', () => {
  const storage = new Map();
  const storageLike = {
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v)
  };
  const prev = globalThis.localStorage;
  globalThis.localStorage = storageLike;
  const ctrl = new InAppReminderBannerController();
  const candidate = {
    shouldShow: true,
    messageKey: RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
    visitKey: '2026-12-18'
  };
  assert.equal(ctrl.resolve(candidate, { isBusySession: true }).action, 'hide');
  assert.equal(storage.has(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY), false);
  globalThis.localStorage = prev;
});

test('resolve does not write return-after-gap shown storage (UI shows first)', () => {
  const storage = new Map();
  const storageLike = {
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v)
  };
  const prev = globalThis.localStorage;
  globalThis.localStorage = storageLike;

  const ctrl = new InAppReminderBannerController();
  const candidate = {
    shouldShow: true,
    messageKey: RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
    visitKey: '2026-12-18'
  };
  assert.equal(ctrl.resolve(candidate, { isBusySession: false }).action, 'show');
  assert.equal(storage.has(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY), false);

  assert.equal(ctrl.resolve(candidate, { isBusySession: true }).action, 'hide');
  assert.equal(storage.has(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY), false);

  globalThis.localStorage = prev;
});
