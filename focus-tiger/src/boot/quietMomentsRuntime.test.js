/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUIET_MOMENTS_NUDGE_EVENT,
  createQuietMomentsRuntime,
  defaultIsSessionActive,
  readIdleSecondsFromResult
} from './quietMomentsRuntime.js';
import { createQuietMomentsStore } from '../core/quietMoments/quietMomentsStore.js';

// 2026-12-28 is a Monday.
const monday = (hour, minute = 0) => new Date(2026, 11, 28, hour, minute, 0);

function fakeWindow(desktopShell) {
  const events = [];
  const listeners = new Map();
  return {
    desktopShell,
    events,
    body: null,
    dispatchEvent(ev) {
      events.push(ev);
      return true;
    },
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    removeEventListener(type) {
      listeners.delete(type);
    }
  };
}

function fakeTimers() {
  const timers = new Map();
  let next = 1;
  return {
    timers,
    setInterval(fn, ms) {
      const id = next++;
      timers.set(id, { fn, ms });
      return id;
    },
    clearInterval(id) {
      timers.delete(id);
    }
  };
}

test('readIdleSecondsFromResult accepts only ok results with finite non-negative seconds', () => {
  assert.equal(readIdleSecondsFromResult({ ok: true, idleSeconds: 12 }), 12);
  assert.equal(readIdleSecondsFromResult({ ok: true, idleSeconds: 0 }), 0);
  assert.equal(readIdleSecondsFromResult({ ok: false, idleSeconds: null, reason: 'unavailable' }), null);
  assert.equal(readIdleSecondsFromResult({ ok: true, idleSeconds: -1 }), null);
  assert.equal(readIdleSecondsFromResult({ ok: true, idleSeconds: NaN }), null);
  assert.equal(readIdleSecondsFromResult({ ok: true, idleSeconds: '5' }), null);
  assert.equal(readIdleSecondsFromResult(null), null);
  assert.equal(readIdleSecondsFromResult(42), null);
});

test('missing desktopShell degrades silently and still evaluates scheduled moments', async () => {
  const win = fakeWindow(undefined);
  const rt = createQuietMomentsRuntime({ window: win, autoStart: false, now: () => monday(8, 45) });
  const out = await rt.tick();
  assert.equal(out.evaluated, true);
  assert.equal(out.idleSeconds, null);
  assert.equal(out.trigger?.momentId, 'beforeWork');
  assert.equal(rt.getStatus().desktopBridgeAvailable, false);
  rt.destroy();
});

test('older preload without getSystemIdleTime, rejected promises and bad shapes never throw', async () => {
  for (const shell of [
    {},
    { getSystemIdleTime: () => Promise.reject(new Error('boom')) },
    { getSystemIdleTime: () => { throw new Error('sync boom'); } },
    { getSystemIdleTime: async () => undefined },
    { getSystemIdleTime: async () => ({ ok: true, idleSeconds: 'x' }) },
    { getSystemIdleTime: 'not a function' }
  ]) {
    const rt = createQuietMomentsRuntime({ window: fakeWindow(shell), autoStart: false, now: () => monday(13) });
    const out = await rt.tick();
    assert.equal(out.idleSeconds, null);
    rt.destroy();
  }
});

test('idle samples feed the continuous-use counter in the #32-K1a store', async () => {
  let clock = monday(13, 0);
  let idle = 2;
  const store = createQuietMomentsStore();
  const win = fakeWindow({ getSystemIdleTime: async () => ({ ok: true, idleSeconds: idle }) });
  const rt = createQuietMomentsRuntime({ window: win, store, autoStart: false, now: () => clock });
  await rt.tick();
  clock = monday(13, 30);
  await rt.tick();
  clock = monday(14, 1);
  const out = await rt.tick();
  assert.ok(store.getState().activity.activeSeconds >= 60 * 60);
  assert.equal(out.trigger?.momentId, 'afterLongStretch');
  rt.destroy();
});

test('a due nudge emits the window event and notifies subscribers once', async () => {
  const win = fakeWindow(undefined);
  const seen = [];
  const rt = createQuietMomentsRuntime({
    window: win,
    autoStart: false,
    now: () => monday(18, 30),
    onNudge: (trigger) => seen.push(trigger.momentId)
  });
  const sub = [];
  rt.subscribe((trigger) => sub.push(trigger.momentId));
  await rt.tick();
  await rt.tick();
  assert.deepEqual(seen, ['afterWork']);
  assert.deepEqual(sub, ['afterWork']);
  assert.equal(win.events.length, 1);
  assert.equal(win.events[0].type, QUIET_MOMENTS_NUDGE_EVENT);
  assert.equal(win.events[0].detail.trigger.momentId, 'afterWork');
  rt.destroy();
});

test('quiet hours and the enabled flag from the core suppress nudges', async () => {
  const store = createQuietMomentsStore();
  store.setQuietHours({ start: '18:00', end: '19:00' });
  const rt = createQuietMomentsRuntime({ window: fakeWindow(undefined), store, autoStart: false, now: () => monday(18, 30) });
  const out = await rt.tick();
  assert.equal(out.trigger, null);
  rt.destroy();

  const store2 = createQuietMomentsStore();
  store2.setEnabled(false);
  const rt2 = createQuietMomentsRuntime({ window: fakeWindow(undefined), store: store2, autoStart: false, now: () => monday(18, 30) });
  assert.equal((await rt2.tick()).trigger, null);
  rt2.destroy();
});

test('an active practice session defers the nudge without consuming it', async () => {
  let active = true;
  const store = createQuietMomentsStore();
  const rt = createQuietMomentsRuntime({
    window: fakeWindow(undefined),
    store,
    autoStart: false,
    now: () => monday(18, 30),
    isSessionActive: () => active
  });
  const deferred = await rt.tick();
  assert.equal(deferred.deferred, true);
  assert.equal(deferred.trigger, null);
  assert.equal(store.getState().history.afterWork, undefined);
  active = false;
  const fired = await rt.tick();
  assert.equal(fired.trigger?.momentId, 'afterWork');
  rt.destroy();
});

test('defaultIsSessionActive reads body.focusing and __focusSession safely', () => {
  assert.equal(defaultIsSessionActive(null), false);
  assert.equal(defaultIsSessionActive({ document: { body: { classList: { contains: (c) => c === 'focusing' } } } }), true);
  assert.equal(defaultIsSessionActive({ __focusSession: { isRunning: () => true } }), true);
  assert.equal(defaultIsSessionActive({ __focusSession: { isRunning: () => { throw new Error('x'); } } }), false);
});

test('start polls on an interval, start is idempotent, stop and destroy clear the timer', async () => {
  const ft = fakeTimers();
  const rt = createQuietMomentsRuntime({
    window: fakeWindow(undefined),
    autoStart: false,
    now: () => monday(13),
    setInterval: ft.setInterval,
    clearInterval: ft.clearInterval,
    pollIntervalMs: 5000
  });
  rt.start();
  rt.start();
  assert.equal(ft.timers.size, 1);
  assert.equal([...ft.timers.values()][0].ms, 5000);
  assert.equal(rt.isRunning(), true);
  rt.stop();
  assert.equal(ft.timers.size, 0);
  rt.start();
  assert.equal(ft.timers.size, 1);
  rt.destroy();
  assert.equal(ft.timers.size, 0);
  assert.equal(rt.isDestroyed(), true);
  rt.start();
  assert.equal(ft.timers.size, 0);
});

test('a tick that resolves after destroy does not emit', async () => {
  let resolveIdle;
  const win = fakeWindow({ getSystemIdleTime: () => new Promise((res) => { resolveIdle = res; }) });
  const seen = [];
  const rt = createQuietMomentsRuntime({ window: win, autoStart: false, now: () => monday(18, 30), onNudge: (t) => seen.push(t) });
  const pending = rt.tick();
  rt.destroy();
  resolveIdle({ ok: true, idleSeconds: 1 });
  const out = await pending;
  assert.equal(out.evaluated, false);
  assert.deepEqual(seen, []);
});
