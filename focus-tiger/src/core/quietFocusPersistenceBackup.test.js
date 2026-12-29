/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createPersistentQuietMomentsAdapter,
  createSafeOffQuietMomentsState
} from './quietMomentsPersistentAdapter.js';
import { createQuietMomentsStore } from './quietMoments/quietMomentsStore.js';
import {
  createPersistentFocusCompanionAdapter,
  createSafeOffFocusCompanionState
} from './focusCompanionPersistentAdapter.js';
import { createFocusCompanionStore } from './focusCompanion/focusCompanionState.js';

const QUIET = 'focus-tiger.quiet-moments.v1';
const FOCUS = 'focus-tiger.apple-focus.v1';

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); }
  };
}

function configuredSource() {
  const source = memoryStorage();
  const quiet = createQuietMomentsStore(createPersistentQuietMomentsAdapter({ storage: source }));
  quiet.setEnabled(true);
  quiet.setLongStretchThreshold(90);
  const focus = createFocusCompanionStore({ adapter: createPersistentFocusCompanionAdapter({ storage: source }) });
  focus.setEnabled(true);
  focus.setMode('work');
  return source;
}

test('local backup exports and restores Quiet Moments and Apple Focus settings; cloud excludes them', async () => {
  const { createPracticeExportPayload, validatePracticeImportPayload, importPracticeSnapshotAtomic } =
    await import('./practiceBackup/practiceBackupLocalIo.js');
  const snapshotModule = await import('./practiceBackup/practiceBackupSnapshot.js');
  const source = configuredSource();

  const payload = await createPracticeExportPayload(source);
  assert.equal(payload.snapshot.stores[QUIET].enabled, true);
  assert.equal(payload.snapshot.stores[QUIET].longStretchThresholdMinutes, 90);
  assert.equal(payload.snapshot.stores[FOCUS].enabled, true);
  assert.equal(payload.snapshot.stores[FOCUS].mode, 'work');

  const validated = validatePracticeImportPayload(payload.json);
  assert.equal(validated.ok, true, validated.ok ? '' : validated.reason);
  const target = memoryStorage();
  assert.equal((await importPracticeSnapshotAtomic(target, validated.snapshot)).ok, true);
  const quietBack = createQuietMomentsStore(createPersistentQuietMomentsAdapter({ storage: target })).getState();
  assert.equal(quietBack.enabled, true);
  assert.equal(quietBack.longStretchThresholdMinutes, 90);
  const focusBack = createFocusCompanionStore({ adapter: createPersistentFocusCompanionAdapter({ storage: target }) }).getState();
  assert.equal(focusBack.enabled, true);
  assert.equal(focusBack.mode, 'work');

  const cloud = snapshotModule.serializePracticeBackupCloudSnapshot(source);
  assert.equal(Object.prototype.hasOwnProperty.call(cloud.stores, QUIET), false);
  assert.equal(Object.prototype.hasOwnProperty.call(cloud.stores, FOCUS), false);
});

test('corrupt settings inside a backup restore as the safe off state', async () => {
  const { createPracticeExportPayload, validatePracticeImportPayload, importPracticeSnapshotAtomic } =
    await import('./practiceBackup/practiceBackupLocalIo.js');
  const payload = await createPracticeExportPayload(configuredSource());
  const tampered = JSON.parse(payload.json);
  tampered.stores[QUIET] = { version: 99, enabled: true };
  tampered.stores[FOCUS] = { version: 1, mode: 'work' };
  const parsed = validatePracticeImportPayload(JSON.stringify(tampered));
  assert.equal(parsed.ok, true, parsed.ok ? '' : parsed.reason);
  assert.deepEqual(parsed.snapshot.stores[QUIET], createSafeOffQuietMomentsState());
  assert.equal(parsed.snapshot.stores[FOCUS].enabled, false);

  const target = memoryStorage();
  assert.equal((await importPracticeSnapshotAtomic(target, parsed.snapshot)).ok, true);
  assert.equal(createQuietMomentsStore(createPersistentQuietMomentsAdapter({ storage: target })).getState().enabled, false);
  assert.equal(createFocusCompanionStore({ adapter: createPersistentFocusCompanionAdapter({ storage: target }) }).getState().enabled, false);

  const bad = JSON.parse(payload.json);
  bad.stores[FOCUS] = 'not an object';
  assert.equal(validatePracticeImportPayload(JSON.stringify(bad)).ok, false);
});

test('backups written before these keys existed restore without changing current device settings', async () => {
  const { createPracticeExportPayload, validatePracticeImportPayload, importPracticeSnapshotAtomic } =
    await import('./practiceBackup/practiceBackupLocalIo.js');
  const snapshotModule = await import('./practiceBackup/practiceBackupSnapshot.js');
  for (const removeOlder of [false, true]) {
    const legacy = JSON.parse((await createPracticeExportPayload(memoryStorage())).json);
    delete legacy.stores[QUIET];
    delete legacy.stores[FOCUS];
    delete legacy.stores['focus-tiger.quiet-wisdom-collection.v1'];
    if (removeOlder) {
      delete legacy.stores['focus-tiger.reflection-moments.v1'];
      delete legacy.stores['focus-tiger.practice-imprint.v1'];
    }
    const parsed = validatePracticeImportPayload(JSON.stringify(legacy));
    assert.equal(parsed.ok, true, parsed.ok ? '' : parsed.reason);

    const existing = configuredSource();
    const beforeQuiet = existing.getItem(QUIET);
    const beforeFocus = existing.getItem(FOCUS);
    assert.equal((await importPracticeSnapshotAtomic(existing, parsed.snapshot)).ok, true);
    assert.equal(existing.getItem(QUIET), beforeQuiet);
    assert.equal(existing.getItem(FOCUS), beforeFocus);

    snapshotModule.writePracticeBackupStoresRaw(existing, parsed.snapshot);
    assert.equal(existing.getItem(QUIET), beforeQuiet);
    assert.equal(existing.getItem(FOCUS), beforeFocus);
  }

  // A backup missing only one of the two new keys is still rejected.
  const half = JSON.parse((await createPracticeExportPayload(memoryStorage())).json);
  delete half.stores[FOCUS];
  assert.equal(validatePracticeImportPayload(JSON.stringify(half)).ok, false);
});
