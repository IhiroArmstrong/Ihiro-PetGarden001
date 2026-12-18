/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { AcrossToolsIdleGuard } from './AcrossToolsIdleGuard.js';

test('AcrossToolsIdleGuard fires once after threshold without activity', () => {
  let now = 0;
  let idleCount = 0;
  const listeners = new Map();
  const doc = {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type) || [];
      listeners.set(
        type,
        list.filter((x) => x !== fn)
      );
    }
  };

  const guard = new AcrossToolsIdleGuard({
    thresholdMs: 1_000,
    now: () => now,
    documentRef: doc,
    windowRef: { addEventListener() {}, removeEventListener() {} }
  });

  // Patch setInterval for deterministic ticks
  const originalSetInterval = globalThis.setInterval;
  const originalClearInterval = globalThis.clearInterval;
  let intervalFn = null;
  globalThis.setInterval = (fn) => {
    intervalFn = fn;
    return 1;
  };
  globalThis.clearInterval = () => {
    intervalFn = null;
  };

  try {
    guard.start({ onIdle: () => idleCount++ });
    now = 500;
    intervalFn();
    assert.equal(idleCount, 0);
    now = 1_500;
    intervalFn();
    assert.equal(idleCount, 1);
    now = 5_000;
    intervalFn();
    assert.equal(idleCount, 1);
  } finally {
    guard.stop();
    globalThis.setInterval = originalSetInterval;
    globalThis.clearInterval = originalClearInterval;
  }
});

test('AcrossToolsIdleGuard pointer activity resets the idle clock', () => {
  let now = 0;
  let idleCount = 0;
  const listeners = new Map();
  const doc = {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type) || [];
      listeners.set(
        type,
        list.filter((x) => x !== fn)
      );
    }
  };

  const guard = new AcrossToolsIdleGuard({
    thresholdMs: 1_000,
    now: () => now,
    documentRef: doc,
    windowRef: { addEventListener() {}, removeEventListener() {} }
  });

  const originalSetInterval = globalThis.setInterval;
  const originalClearInterval = globalThis.clearInterval;
  let intervalFn = null;
  globalThis.setInterval = (fn) => {
    intervalFn = fn;
    return 1;
  };
  globalThis.clearInterval = () => {
    intervalFn = null;
  };

  try {
    guard.start({ onIdle: () => idleCount++ });
    now = 800;
    intervalFn();
    assert.equal(idleCount, 0);
    for (const fn of listeners.get('keydown') || []) fn();
    now = 1_600;
    intervalFn();
    assert.equal(idleCount, 0);
    now = 2_600;
    intervalFn();
    assert.equal(idleCount, 1);
  } finally {
    guard.stop();
    globalThis.setInterval = originalSetInterval;
    globalThis.clearInterval = originalClearInterval;
  }
});

test('AcrossToolsIdleGuard rejects invalid thresholdMs and recovers from clock regression', () => {
  let now = 10_000;
  let idleCount = 0;
  const doc = { addEventListener() {}, removeEventListener() {} };
  const win = { addEventListener() {}, removeEventListener() {} };

  const originalSetInterval = globalThis.setInterval;
  const originalClearInterval = globalThis.clearInterval;
  let intervalFn = null;
  globalThis.setInterval = (fn) => {
    intervalFn = fn;
    return 1;
  };
  globalThis.clearInterval = () => {
    intervalFn = null;
  };

  try {
    const nanGuard = new AcrossToolsIdleGuard({
      thresholdMs: Number.NaN,
      now: () => now,
      documentRef: doc,
      windowRef: win
    });
    nanGuard.start({ onIdle: () => idleCount++ });
    now = 15_000;
    intervalFn();
    assert.equal(idleCount, 0, 'NaN thresholdMs must fall back to default, not fire immediately');
    nanGuard.stop();

    const clockGuard = new AcrossToolsIdleGuard({
      thresholdMs: 1_000,
      now: () => now,
      documentRef: doc,
      windowRef: win
    });
    now = 10_000;
    clockGuard.start({ onIdle: () => idleCount++ });
    // Wall clock jumps backwards by 5 seconds
    now = 5_000;
    intervalFn();
    assert.equal(idleCount, 0);
    // 1 second after the regressed clock should trigger idle instead of waiting 6 seconds
    now = 6_000;
    intervalFn();
    assert.equal(idleCount, 1);
    clockGuard.stop();
  } finally {
    globalThis.setInterval = originalSetInterval;
    globalThis.clearInterval = originalClearInterval;
  }
});
