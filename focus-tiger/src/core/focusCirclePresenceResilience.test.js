/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FOCUS_CIRCLE_STORAGE_KEY,
  FOCUS_CIRCLE_SCHEMA_VERSION
} from './focusCircleMembership.js';
import {
  FOCUS_CIRCLE_IDLE_BACKOFF_MAX_MS,
  FOCUS_CIRCLE_IDLE_OBSERVER_PEEK_MS,
  FOCUS_CIRCLE_PRESENCE_SNAPSHOT_STORAGE_KEY,
  clearFocusCirclePresenceSnapshot,
  getFocusCircleIdleBackoffMs,
  getFocusCircleIdleConsecutiveFailures,
  getFocusCirclePresenceConnectionState,
  getFocusCircleSittingOthersSnapshot,
  getFocusCircleSittingPeersSnapshot,
  peekFocusCirclePresence,
  readPersistedFocusCirclePresenceSnapshot,
  resetFocusCirclePresenceForTests,
  writePersistedFocusCirclePresenceSnapshot
} from './focusCirclePresence.js';
import {
  noteCloudPresenceNetworkFailure,
  resetCloudPresenceDegradedHintForTests,
  setCloudPresenceDegradedHintNotifier,
  setCloudPresenceInlineStatusActiveProbe
} from './cloudPresenceDegradedHint.js';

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

const MEMBERSHIP = {
  circleId: '11111111-1111-4111-8111-111111111111',
  memberId: '22222222-2222-4222-8222-222222222222',
  code: 'ABC234',
  memberCount: 3
};

describe('T126-K1 focusCirclePresence weak-network resilience', () => {
  it('computes exponential backoff sequence and caps at 60s', () => {
    assert.equal(getFocusCircleIdleBackoffMs(0), FOCUS_CIRCLE_IDLE_OBSERVER_PEEK_MS);
    assert.equal(getFocusCircleIdleBackoffMs(1), 10_000);
    assert.equal(getFocusCircleIdleBackoffMs(2), 20_000);
    assert.equal(getFocusCircleIdleBackoffMs(3), 40_000);
    assert.equal(getFocusCircleIdleBackoffMs(4), FOCUS_CIRCLE_IDLE_BACKOFF_MAX_MS);
    assert.equal(getFocusCircleIdleBackoffMs(9), FOCUS_CIRCLE_IDLE_BACKOFF_MAX_MS);
  });

  it('persists snapshot locally, keeps it on first failure, and resets backoff on recovery', async () => {
    resetFocusCirclePresenceForTests();
    const storage = memoryStorage({
      [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP)
    });

    // Seed persisted snapshot (e.g. from prior session before reload)
    writePersistedFocusCirclePresenceSnapshot(storage, {
      sittingOthers: 2,
      hereTodayOthers: 1,
      sittingPeers: [{ memberId: 'peer-1', nickname: 'Sora', badgeKey: 'yin' }],
      nowMs: Date.now()
    });

    // First peek fails due to offline/weak network
    const failed = await peekFocusCirclePresence({
      storage,
      getBaseUrl: () => 'https://cloud.test',
      postJson: async () => {
        throw new Error('offline');
      }
    });
    assert.equal(failed.ok, false);
    assert.equal(failed.reason, 'network');
    assert.equal(getFocusCirclePresenceConnectionState(), 'reconnecting');
    assert.equal(getFocusCircleIdleConsecutiveFailures(), 1);
    // Cached snapshot hydrated and preserved!
    assert.equal(getFocusCircleSittingOthersSnapshot(), 2);
    assert.equal(getFocusCircleSittingPeersSnapshot()[0]?.nickname, 'Sora');

    // Second consecutive failure increments backoff count
    await peekFocusCirclePresence({
      storage,
      getBaseUrl: () => 'https://cloud.test',
      postJson: async () => {
        throw new Error('still offline');
      }
    });
    assert.equal(getFocusCircleIdleConsecutiveFailures(), 2);
    assert.equal(getFocusCircleSittingOthersSnapshot(), 2);

    // Network recovers -> backoff resets to 0, state becomes live, storage updated
    const recovered = await peekFocusCirclePresence({
      storage,
      getBaseUrl: () => 'https://cloud.test',
      postJson: async () => ({
        ok: true,
        schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
        sittingOthers: 1,
        hereTodayOthers: 0,
        sittingPeers: [{ memberId: 'peer-2', nickname: 'Ken' }]
      })
    });
    assert.equal(recovered.ok, true);
    assert.equal(getFocusCirclePresenceConnectionState(), 'live');
    assert.equal(getFocusCircleIdleConsecutiveFailures(), 0);
    assert.equal(getFocusCircleSittingOthersSnapshot(), 1);
    assert.equal(getFocusCircleSittingPeersSnapshot()[0]?.nickname, 'Ken');

    const persisted = readPersistedFocusCirclePresenceSnapshot(storage);
    assert.equal(persisted?.sittingOthers, 1);
    assert.equal(persisted?.sittingPeers[0]?.nickname, 'Ken');

    clearFocusCirclePresenceSnapshot(storage);
    assert.equal(storage.getItem(FOCUS_CIRCLE_PRESENCE_SNAPSHOT_STORAGE_KEY), null);
    assert.equal(getFocusCircleSittingOthersSnapshot(), null);
  });

  it('ignores stale or wrong-circle persisted snapshots safely', () => {
    const storage = memoryStorage({
      [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP)
    });
    writePersistedFocusCirclePresenceSnapshot(storage, {
      sittingOthers: 3,
      hereTodayOthers: 0,
      nowMs: 1_000
    });
    assert.equal(
      readPersistedFocusCirclePresenceSnapshot(storage, {
        nowMs: 1_000 + 25 * 60 * 60 * 1000
      }),
      null
    );
    storage.setItem(FOCUS_CIRCLE_PRESENCE_SNAPSHOT_STORAGE_KEY, '{bad json');
    assert.equal(readPersistedFocusCirclePresenceSnapshot(storage), null);
  });

  it('suppresses duplicate degraded toast when Focus Circle inline status is active', () => {
    resetCloudPresenceDegradedHintForTests();
    const storage = memoryStorage({
      [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP)
    });
    let toasted = 0;
    setCloudPresenceDegradedHintNotifier(() => {
      toasted += 1;
    });
    setCloudPresenceInlineStatusActiveProbe(() => true);

    const r1 = noteCloudPresenceNetworkFailure({
      storage,
      getBaseUrl: () => 'https://cloud.test',
      source: 'focus-circle'
    });
    const r2 = noteCloudPresenceNetworkFailure({
      storage,
      getBaseUrl: () => 'https://cloud.test',
      source: 'focus-circle'
    });
    assert.equal(r1.reason, 'inline_status_active');
    assert.equal(r2.reason, 'inline_status_active');
    assert.equal(toasted, 0);

    resetCloudPresenceDegradedHintForTests();
  });
});
