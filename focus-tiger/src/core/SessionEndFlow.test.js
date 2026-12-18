/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  REFLECTION_FREE_TEXT_RETENTION_DAYS,
  REFLECTION_STORAGE_KEY,
  SessionEndFlow,
  pruneExpiredReflectionBundles,
  trimReflections
} from './SessionEndFlow.js';
import { readPresenceSignals } from './presenceSignalsGate.js';

function mockStorage() {
  /** @type {Record<string, string>} */
  const data = {};
  return {
    getItem(k) {
      return data[k] ?? null;
    },
    setItem(k, v) {
      data[k] = v;
    }
  };
}

describe('SessionEndFlow reflection retention', () => {
  it('pruneExpiredReflectionBundles drops bundles older than retention days', () => {
    const ref = new Date(2026, 7, 25, 12, 0, 0);
    const oldMs = ref.getTime() - (REFLECTION_FREE_TEXT_RETENTION_DAYS + 1) * 86400000;
    const freshMs = ref.getTime() - 2 * 86400000;
    const pruned = pruneExpiredReflectionBundles(
      [
        { createdAt: oldMs, notice: 'old' },
        { createdAt: freshMs, emotion: 'still here' }
      ],
      ref
    );
    assert.equal(pruned.length, 1);
    assert.equal(pruned[0].emotion, 'still here');
  });

  it('trimReflections prunes before appending', () => {
    const ref = new Date(2026, 7, 25);
    const oldMs = ref.getTime() - (REFLECTION_FREE_TEXT_RETENTION_DAYS + 5) * 86400000;
    const saved = trimReflections(
      [{ createdAt: oldMs, notice: 'gone' }],
      { createdAt: ref.getTime(), notice: 'new' }
    );
    assert.equal(saved.length, 1);
    assert.equal(saved[0].notice, 'new');
  });
});

describe('SessionEndFlow presence dual-write', () => {
  it('onDone appends reflection freeText rows to presence-signals', () => {
    const storage = mockStorage();
    const original = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: storage
    });
    try {
      /** @type {import('../ui/TigerReflectionMoment.js').TigerReflectionMoment} */
      const reflectionMoment = {
        onDone: null,
        open: () => {}
      };
      const flow = new SessionEndFlow({
        reflectionMoment,
        now: () => new Date('2026-11-20T18:00:00.000Z').getTime()
      });
      reflectionMoment.onDone?.(
        { notice: 'wind', emotion: 'soft tired' },
        true
      );
      const presence = readPresenceSignals(storage).entries;
      assert.equal(presence.length, 2);
      assert.ok(
        presence.some((row) => row.source === 'reflection_q1' && row.freeText === 'wind')
      );
      assert.ok(
        presence.some(
          (row) => row.source === 'reflection_q2' && row.freeText === 'soft tired'
        )
      );
      const raw = storage.getItem(REFLECTION_STORAGE_KEY);
      assert.ok(raw);
      const bundles = JSON.parse(raw);
      assert.equal(bundles.length, 1);
      assert.equal(bundles[0].notice, 'wind');
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: original
      });
    }
  });
});

describe('SessionEndFlow boundary hardening', () => {
  it('trimReflections handles maxEntries <= 0 without returning full history', () => {
    const now = Date.now();
    const saved = trimReflections(
      [{ createdAt: now, notice: 'old' }],
      { createdAt: now, notice: 'new' },
      0
    );
    assert.deepEqual(saved, []);
  });

  it('onDone does not throw when localStorage getter throws SecurityError', () => {
    const originalDesc = Object.getOwnPropertyDescriptor(
      globalThis,
      'localStorage'
    );
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      }
    });
    try {
      const reflectionMoment = { onDone: null, open: () => {} };
      new SessionEndFlow({
        reflectionMoment,
        now: () => new Date('2026-11-20T18:00:00.000Z').getTime()
      });
      assert.doesNotThrow(() => {
        reflectionMoment.onDone?.({ notice: 'quiet' }, true);
      });
    } finally {
      if (originalDesc) {
        Object.defineProperty(globalThis, 'localStorage', originalDesc);
      } else {
        delete globalThis.localStorage;
      }
    }
  });

  it('onSessionEnded works when window is undefined and clears _pendingTimer after firing', () => {
    const scheduled = [];
    const prevSetTimeout = globalThis.setTimeout;
    const prevClearTimeout = globalThis.clearTimeout;
    const prevWindow = globalThis.window;
    globalThis.window = undefined;
    globalThis.setTimeout = (fn, ms) => {
      scheduled.push({ fn, ms });
      return scheduled.length;
    };
    globalThis.clearTimeout = () => {};

    try {
      let opened = 0;
      const flow = new SessionEndFlow({
        reflectionMoment: {
          onDone: null,
          open: () => {
            opened += 1;
          }
        }
      });
      flow.onSessionEnded({ completed: true, elapsedSeconds: 60 });
      assert.equal(scheduled.length, 1);
      scheduled[0].fn();
      assert.equal(opened, 1);
      assert.equal(flow._pendingTimer, null);
    } finally {
      globalThis.setTimeout = prevSetTimeout;
      globalThis.clearTimeout = prevClearTimeout;
      globalThis.window = prevWindow;
    }
  });
});
