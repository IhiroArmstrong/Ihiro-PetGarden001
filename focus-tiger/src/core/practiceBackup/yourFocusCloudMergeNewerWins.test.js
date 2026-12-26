/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  GROWTH_JOURNEY_FOCUS_STAGE_KEY,
  sanitizeGrowthJourneyFocusStageValue,
  writeGrowthJourneyFocusStage
} from '../growthJourneyStage.js';
import { mergePracticeBackupCloudStoreValue } from './practiceBackupCloudMerge.js';

const FOCUS_KEY = 'focus-tiger.growth-journey-focus-stage.v1';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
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

function readStored(storage) {
  return JSON.parse(storage.getItem(GROWTH_JOURNEY_FOCUS_STAGE_KEY));
}

describe('Your Focus updatedAt write and sanitize', () => {
  it('writes a finite positive integer updatedAt for a chosen stage', () => {
    const storage = createMemoryStorage();
    const before = Date.now();
    assert.equal(writeGrowthJourneyFocusStage(storage, 'steady'), 'steady');
    const after = Date.now();
    const stored = readStored(storage);
    assert.equal(stored.focusStage, 'steady');
    assert.equal(typeof stored.updatedAt, 'number');
    assert.equal(Number.isInteger(stored.updatedAt), true);
    assert.equal(stored.updatedAt > 0, true);
    assert.equal(stored.updatedAt >= Math.trunc(before), true);
    assert.equal(stored.updatedAt <= Math.trunc(after) + 1, true);
  });

  it('writes updatedAt for an explicit null unselected stage', () => {
    const storage = createMemoryStorage();
    assert.equal(
      writeGrowthJourneyFocusStage(storage, null, { updatedAt: 1_700_000_000_000 }),
      null
    );
    assert.deepEqual(readStored(storage), {
      focusStage: null,
      updatedAt: 1_700_000_000_000
    });
  });

  it('accepts options.now and ignores an invalid explicit timestamp', () => {
    const storage = createMemoryStorage();
    writeGrowthJourneyFocusStage(storage, 'begin', { now: 1_700_000_000_111 });
    assert.deepEqual(readStored(storage), {
      focusStage: 'begin',
      updatedAt: 1_700_000_000_111
    });

    writeGrowthJourneyFocusStage(storage, 'practice', {
      updatedAt: 0,
      now: 1_700_000_000_222
    });
    assert.deepEqual(readStored(storage), {
      focusStage: 'practice',
      updatedAt: 1_700_000_000_222
    });
  });

  it('keeps the two-argument call and does not write an invalid stage', () => {
    const storage = createMemoryStorage();
    assert.equal(writeGrowthJourneyFocusStage(storage, 'integrated'), 'integrated');
    assert.equal(readStored(storage).focusStage, 'integrated');
    const before = storage.getItem(GROWTH_JOURNEY_FOCUS_STAGE_KEY);
    assert.equal(writeGrowthJourneyFocusStage(storage, 'invalid'), null);
    assert.equal(storage.getItem(GROWTH_JOURNEY_FOCUS_STAGE_KEY), before);
  });

  it('preserves a valid positive integer updatedAt and drops invalid ones', () => {
    assert.deepEqual(
      sanitizeGrowthJourneyFocusStageValue({
        focusStage: 'practice',
        updatedAt: 1_700_000_000_000
      }),
      { focusStage: 'practice', updatedAt: 1_700_000_000_000 }
    );

    for (const bad of [0, -1, 1.5, '1700000000000', Number.NaN, Number.POSITIVE_INFINITY, null]) {
      assert.deepEqual(
        sanitizeGrowthJourneyFocusStageValue({
          focusStage: 'practice',
          updatedAt: bad
        }),
        { focusStage: 'practice' }
      );
    }
  });

  it('stays backward-compatible with legacy records that have no updatedAt', () => {
    assert.deepEqual(sanitizeGrowthJourneyFocusStageValue({ focusStage: 'begin' }), {
      focusStage: 'begin'
    });
    assert.deepEqual(
      sanitizeGrowthJourneyFocusStageValue({
        focusStage: 'steady',
        reflection: 'calm',
        extra: 'dropped'
      }),
      { focusStage: 'steady', reflection: 'calm' }
    );
    assert.deepEqual(sanitizeGrowthJourneyFocusStageValue('steady'), {
      focusStage: 'steady'
    });
  });
});

describe('Your Focus cloud merge newer wins', () => {
  const localNewer = { focusStage: 'integrated', updatedAt: 2000 };
  const cloudOlder = { focusStage: 'begin', updatedAt: 1000 };
  const localOlder = { focusStage: 'begin', updatedAt: 1000 };
  const cloudNewer = { focusStage: 'integrated', updatedAt: 2000 };
  const localTie = { focusStage: 'practice', updatedAt: 1500 };
  const cloudTie = { focusStage: 'steady', updatedAt: 1500 };

  it('keeps the local choice when local updatedAt is newer', () => {
    assert.equal(
      mergePracticeBackupCloudStoreValue(FOCUS_KEY, localNewer, cloudOlder),
      localNewer
    );
  });

  it('keeps the cloud choice when cloud updatedAt is newer', () => {
    assert.equal(
      mergePracticeBackupCloudStoreValue(FOCUS_KEY, localOlder, cloudNewer),
      cloudNewer
    );
  });

  it('falls back to cloud when timestamps are equal', () => {
    assert.equal(
      mergePracticeBackupCloudStoreValue(FOCUS_KEY, localTie, cloudTie),
      cloudTie
    );
  });

  it('falls back to cloud when only local has updatedAt', () => {
    const local = { focusStage: 'integrated', updatedAt: 2000 };
    const cloud = { focusStage: 'begin' };
    assert.equal(mergePracticeBackupCloudStoreValue(FOCUS_KEY, local, cloud), cloud);
  });

  it('falls back to cloud when only cloud has updatedAt', () => {
    const local = { focusStage: 'integrated' };
    const cloud = { focusStage: 'begin', updatedAt: 1000 };
    assert.equal(mergePracticeBackupCloudStoreValue(FOCUS_KEY, local, cloud), cloud);
  });

  it('falls back to cloud when neither side has updatedAt', () => {
    const local = { focusStage: 'integrated' };
    const cloud = { focusStage: 'begin' };
    assert.equal(mergePracticeBackupCloudStoreValue(FOCUS_KEY, local, cloud), cloud);
  });

  it('treats an invalid updatedAt as missing and falls back to cloud', () => {
    const local = { focusStage: 'integrated', updatedAt: 0 };
    const cloud = { focusStage: 'begin', updatedAt: 1000 };
    assert.equal(mergePracticeBackupCloudStoreValue(FOCUS_KEY, local, cloud), cloud);
  });

  it('keeps local when cloud is null', () => {
    const local = { focusStage: 'integrated', updatedAt: 2000 };
    assert.equal(mergePracticeBackupCloudStoreValue(FOCUS_KEY, local, null), local);
    assert.equal(mergePracticeBackupCloudStoreValue(FOCUS_KEY, null, null), null);
  });
});
