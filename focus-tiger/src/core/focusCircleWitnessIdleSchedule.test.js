/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 5 — direct unit tests for
 * `focusCircleWitnessIdleSchedule.js` (UJ-26 安静共在：Quiet Together、Focus Circle).
 *
 * `main.js` calls `syncFocusCircleWitnessIdleObserverPeek(state)` on every
 * session-state change, so the sync must start the witness idle observer only
 * in IDLE and stop it (no background timer left) in every other state.
 */

import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';

import {
  shouldScheduleFocusCircleWitnessPeekForSessionState,
  syncFocusCircleWitnessIdleObserverPeek
} from './focusCircleWitnessIdleSchedule.js';
import {
  FOCUS_CIRCLE_WITNESS_PEEK_IDLE_MS,
  resetFocusCircleWitnessForTests
} from './focusCircleWitness.js';
import { FOCUS_CIRCLE_STORAGE_KEY } from './focusCircleMembership.js';

const MEMBERSHIP = {
  circleId: '11111111-1111-4111-8111-111111111111',
  memberId: '22222222-2222-4222-8222-222222222222',
  code: 'ABC234',
  memberCount: 2
};

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function memberStorage() {
  return memoryStorage({ [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP) });
}

/** Enabled witness client: member storage + injected cloud base + counting postJson. */
function enabledOpts(extra = {}) {
  const calls = [];
  return {
    calls,
    opts: {
      storage: memberStorage(),
      getBaseUrl: () => 'https://example.test',
      postJson: async (path, init) => {
        calls.push({ path, body: JSON.parse(init?.body ?? '{}') });
        return { ok: true, schemaVersion: 1, traces: [] };
      },
      ...extra
    }
  };
}

async function flush() {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

beforeEach(() => {
  resetFocusCircleWitnessForTests();
  mock.timers.enable({ apis: ['setTimeout'] });
});

afterEach(() => {
  mock.timers.reset();
  resetFocusCircleWitnessForTests();
});

describe('shouldScheduleFocusCircleWitnessPeekForSessionState', () => {
  it('is true only for the exact IDLE state', () => {
    assert.equal(shouldScheduleFocusCircleWitnessPeekForSessionState('IDLE'), true);
  });

  it('is false for every non-idle session state', () => {
    for (const state of ['FOCUSING', 'RISING', 'DORMANT', 'REFLECTION', 'ARRIVAL']) {
      assert.equal(shouldScheduleFocusCircleWitnessPeekForSessionState(state), false, state);
    }
  });

  it('is case-sensitive and does not trim', () => {
    for (const state of ['idle', 'Idle', ' IDLE', 'IDLE ']) {
      assert.equal(shouldScheduleFocusCircleWitnessPeekForSessionState(state), false, state);
    }
  });

  it('is false for empty or non-string states', () => {
    for (const state of ['', null, undefined, 0, {}]) {
      assert.equal(shouldScheduleFocusCircleWitnessPeekForSessionState(state), false);
    }
  });
});

describe('syncFocusCircleWitnessIdleObserverPeek · entering IDLE', () => {
  it('returns true in IDLE and peeks once after the default delay', async () => {
    const { calls, opts } = enabledOpts();
    assert.equal(syncFocusCircleWitnessIdleObserverPeek('IDLE', opts), true);
    assert.equal(calls.length, 0);
    mock.timers.tick(FOCUS_CIRCLE_WITNESS_PEEK_IDLE_MS - 1);
    await flush();
    assert.equal(calls.length, 0);
    mock.timers.tick(1);
    await flush();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].body.action, 'witness_peek');
  });

  it('uses the default options object when opts is omitted', () => {
    assert.equal(syncFocusCircleWitnessIdleObserverPeek('IDLE'), true);
  });

  it('honours a custom delayMs', async () => {
    const { calls, opts } = enabledOpts({ delayMs: 100 });
    syncFocusCircleWitnessIdleObserverPeek('IDLE', opts);
    mock.timers.tick(99);
    await flush();
    assert.equal(calls.length, 0);
    mock.timers.tick(1);
    await flush();
    assert.equal(calls.length, 1);
  });

  it('falls back to the default delay when delayMs is nullish', async () => {
    const { calls, opts } = enabledOpts({ delayMs: null });
    syncFocusCircleWitnessIdleObserverPeek('IDLE', opts);
    mock.timers.tick(FOCUS_CIRCLE_WITNESS_PEEK_IDLE_MS - 1);
    await flush();
    assert.equal(calls.length, 0);
    mock.timers.tick(1);
    await flush();
    assert.equal(calls.length, 1);
  });

  it('passes the caller storage through (no membership ⇒ no peek)', async () => {
    const { calls, opts } = enabledOpts({ storage: memoryStorage() });
    assert.equal(syncFocusCircleWitnessIdleObserverPeek('IDLE', opts), true);
    mock.timers.tick(60_000);
    await flush();
    assert.equal(calls.length, 0);
  });

  it('treats an explicit null storage like a missing one (default storage, no membership here)', async () => {
    const { calls, opts } = enabledOpts({ storage: null });
    assert.equal(syncFocusCircleWitnessIdleObserverPeek('IDLE', opts), true);
    mock.timers.tick(60_000);
    await flush();
    assert.equal(calls.length, 0);
  });

  it('does not schedule when the witness query flag disables the client, but still reports IDLE', async () => {
    const { calls, opts } = enabledOpts({ search: '?focusCircleWitness=0' });
    assert.equal(syncFocusCircleWitnessIdleObserverPeek('IDLE', opts), true);
    mock.timers.tick(60_000);
    await flush();
    assert.equal(calls.length, 0);
  });

  it('keeps observing on the interval after the first peek', async () => {
    const { calls, opts } = enabledOpts({ delayMs: 10, intervalMs: 50 });
    syncFocusCircleWitnessIdleObserverPeek('IDLE', opts);
    mock.timers.tick(10);
    await flush();
    assert.equal(calls.length, 1);
    mock.timers.tick(50);
    await flush();
    assert.equal(calls.length, 2);
    mock.timers.tick(50);
    await flush();
    assert.equal(calls.length, 3);
  });
});

describe('syncFocusCircleWitnessIdleObserverPeek · leaving IDLE and repeated syncs', () => {
  it('returns false outside IDLE and leaves no timer', async () => {
    const { calls, opts } = enabledOpts({ delayMs: 10 });
    assert.equal(syncFocusCircleWitnessIdleObserverPeek('FOCUSING', opts), false);
    mock.timers.tick(60_000);
    await flush();
    assert.equal(calls.length, 0);
  });

  it('stops a running observer when the session leaves IDLE', async () => {
    const { calls, opts } = enabledOpts({ delayMs: 10, intervalMs: 20 });
    syncFocusCircleWitnessIdleObserverPeek('IDLE', opts);
    mock.timers.tick(10);
    await flush();
    assert.equal(calls.length, 1);
    assert.equal(syncFocusCircleWitnessIdleObserverPeek('FOCUSING', opts), false);
    mock.timers.tick(10_000);
    await flush();
    assert.equal(calls.length, 1);
  });

  it('cancels a pending first peek when leaving IDLE before the delay', async () => {
    const { calls, opts } = enabledOpts({ delayMs: 100 });
    syncFocusCircleWitnessIdleObserverPeek('IDLE', opts);
    mock.timers.tick(50);
    syncFocusCircleWitnessIdleObserverPeek('RISING', opts);
    mock.timers.tick(10_000);
    await flush();
    assert.equal(calls.length, 0);
  });

  it('repeated IDLE syncs restart rather than stack the observer', async () => {
    const { calls, opts } = enabledOpts({ delayMs: 10, intervalMs: 1000 });
    for (let i = 0; i < 5; i += 1) {
      assert.equal(syncFocusCircleWitnessIdleObserverPeek('IDLE', opts), true);
    }
    mock.timers.tick(10);
    await flush();
    assert.equal(calls.length, 1);
    mock.timers.tick(1000);
    await flush();
    assert.equal(calls.length, 2);
  });

  it('IDLE → non-IDLE → IDLE cycle resumes observing cleanly', async () => {
    const { calls, opts } = enabledOpts({ delayMs: 10, intervalMs: 1000 });
    syncFocusCircleWitnessIdleObserverPeek('IDLE', opts);
    syncFocusCircleWitnessIdleObserverPeek('FOCUSING', opts);
    syncFocusCircleWitnessIdleObserverPeek('IDLE', opts);
    mock.timers.tick(10);
    await flush();
    assert.equal(calls.length, 1);
  });

  it('repeated non-IDLE syncs are idempotent', () => {
    for (let i = 0; i < 3; i += 1) {
      assert.equal(syncFocusCircleWitnessIdleObserverPeek('DORMANT'), false);
    }
  });
});
