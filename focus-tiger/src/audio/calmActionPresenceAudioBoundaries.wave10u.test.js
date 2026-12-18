/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 10-U: session cue preference must survive failed persists within the session.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SESSION_CUE_PREF_STORAGE_KEY,
  readSessionCuePref,
  writeSessionCuePrefEnabled,
  writeSessionIntervalMs,
  writeCueVolume
} from './sessionCuePreference.js';
import { SessionCueController } from './SessionCueController.js';

function createStorage({ failWrites = false } = {}) {
  const map = new Map();
  return {
    failWrites,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem(k, v) {
      if (this.failWrites) {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      map.set(k, String(v));
    },
    removeItem: (k) => map.delete(k),
    raw: (k) => (map.has(k) ? map.get(k) : null)
  };
}

test('wave10u: quota-failed interval choice survives later cue writes', () => {
  const storage = createStorage({ failWrites: true });
  const cues = new SessionCueController({ storage, mountToDocument: false });
  cues.setIntervalMs(180_000);
  assert.equal(cues.getIntervalMs(), 180_000);

  cues.setEnabled(true);
  assert.equal(cues.isEnabled(), true);
  assert.equal(cues.getIntervalMs(), 180_000, 'master toggle must not revert unsaved interval');

  cues.setVolume(0.7);
  assert.equal(cues.getIntervalMs(), 180_000, 'volume change must not revert unsaved interval');
  assert.equal(cues.isEnabled(), true, 'volume change must not revert unsaved master toggle');
  assert.equal(cues.getVolume(), 0.7);

  cues.reloadPref();
  assert.equal(cues.getIntervalMs(), 180_000);
  assert.equal(cues.isEnabled(), true);
});

test('wave10u: successful persist clears the unsaved copy and stores merged pref', () => {
  const storage = createStorage({ failWrites: true });
  writeSessionIntervalMs(storage, 300_000);
  writeSessionCuePrefEnabled(storage, true);
  assert.equal(readSessionCuePref(storage).sessionIntervalMs, 300_000);

  storage.failWrites = false;
  const saved = writeCueVolume(storage, 0.5);
  assert.equal(saved.sessionIntervalMs, 300_000);
  const persisted = JSON.parse(storage.raw(SESSION_CUE_PREF_STORAGE_KEY));
  assert.equal(persisted.sessionIntervalMs, 300_000);
  assert.equal(persisted.cueVolume, 0.5);

  // After a successful write, storage is authoritative again.
  storage.setItem(
    SESSION_CUE_PREF_STORAGE_KEY,
    JSON.stringify({ sessionIntervalMs: 0, cueVolume: 0.5 })
  );
  assert.equal(readSessionCuePref(storage).sessionIntervalMs, 0);
});

test('wave10u: corrupt stored value still falls back to defaults', () => {
  const storage = createStorage();
  storage.setItem(SESSION_CUE_PREF_STORAGE_KEY, '{not json');
  assert.equal(readSessionCuePref(storage).sessionIntervalMs, 0);
  storage.setItem(SESSION_CUE_PREF_STORAGE_KEY, '[1,2]');
  assert.equal(readSessionCuePref(storage).focusAwarenessCardEnabled, true);
});
