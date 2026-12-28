/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PAID_FEATURE_FREE_TRIALS,
  PAID_FEATURE_TRIAL_STORAGE_KEY,
  canUsePaidFeatureTrial,
  consumePaidFeatureTrial,
  getPaidFeatureTrialState,
  normalizePaidFeatureTrialMap,
  resetPaidFeatureTrial
} from './paidFeatureTrialCounter.js';
import {
  FOCUS_TIGER_LOCAL_STORAGE_KEYS,
  PAID_FEATURE_TRIAL_COUNTS_V1
} from './localStateKeys.js';
import {
  LOCAL_BACKUP_OUTSIDE_RESET_DEVICE_TRIAL_KEYS,
  LOCAL_BACKUP_EXCLUDE_ROWS,
  PRACTICE_BACKUP_EXPORT_KEYS
} from './practiceBackup/localBackupStorageRegistry.js';

const KEY = PAID_FEATURE_TRIAL_STORAGE_KEY;
const FEATURE = 'personal_rituals';

function memStorage(entries = {}) {
  const map = { ...entries };
  return {
    map,
    getItem: (k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null),
    setItem: (k, v) => {
      map[k] = String(v);
    },
    removeItem: (k) => {
      delete map[k];
    }
  };
}

function throwingStorage() {
  return {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
    removeItem: () => {
      throw new Error('SecurityError');
    }
  };
}

describe('paidFeatureTrialCounter · storage key registration', () => {
  test('default is 3 and the key is the registered samatia.* key outside reset / export', () => {
    assert.equal(DEFAULT_PAID_FEATURE_FREE_TRIALS, 3);
    assert.equal(KEY, 'samatia.paid-feature-trials.v1');
    assert.equal(KEY, PAID_FEATURE_TRIAL_COUNTS_V1);
    assert.equal(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(KEY), false);
    assert.equal(PRACTICE_BACKUP_EXPORT_KEYS.includes(KEY), false);
    assert.equal(LOCAL_BACKUP_EXCLUDE_ROWS.some((row) => row.key === KEY), false);
    assert.ok(LOCAL_BACKUP_OUTSIDE_RESET_DEVICE_TRIAL_KEYS.includes(KEY));
  });
});

describe('paidFeatureTrialCounter · 0 -> 3 boundary', () => {
  test('fresh feature has 3 remaining', () => {
    const storage = memStorage();
    assert.deepEqual(getPaidFeatureTrialState(FEATURE, { storage }), {
      featureId: FEATURE,
      used: 0,
      limit: 3,
      remaining: 3,
      exhausted: false
    });
    assert.equal(canUsePaidFeatureTrial(FEATURE, { storage }), true);
  });

  test('consuming 1 / 2 / 3 leaves 2 / 1 / 0, then refuses without going past the limit', () => {
    const storage = memStorage();
    assert.deepEqual(consumePaidFeatureTrial(FEATURE, { storage }), {
      consumed: true,
      featureId: FEATURE,
      used: 1,
      limit: 3,
      remaining: 2,
      exhausted: false
    });
    assert.equal(consumePaidFeatureTrial(FEATURE, { storage }).remaining, 1);
    const third = consumePaidFeatureTrial(FEATURE, { storage });
    assert.equal(third.consumed, true);
    assert.equal(third.used, 3);
    assert.equal(third.remaining, 0);
    assert.equal(third.exhausted, true);
    assert.equal(canUsePaidFeatureTrial(FEATURE, { storage }), false);

    const fourth = consumePaidFeatureTrial(FEATURE, { storage });
    assert.equal(fourth.consumed, false);
    assert.equal(fourth.used, 3);
    assert.deepEqual(JSON.parse(storage.getItem(KEY)), { personal_rituals: 3 });
  });

  test('custom limit is respected and invalid limits fall back to 3', () => {
    const storage = memStorage();
    assert.equal(consumePaidFeatureTrial(FEATURE, { storage, limit: 1 }).remaining, 0);
    assert.equal(consumePaidFeatureTrial(FEATURE, { storage, limit: 1 }).consumed, false);
    assert.equal(getPaidFeatureTrialState(FEATURE, { storage, limit: 5 }).remaining, 4);
    for (const limit of [-1, Number.NaN, Infinity, '2', null]) {
      assert.equal(getPaidFeatureTrialState('fresh_feature', { storage, limit }).limit, 3);
    }
    assert.equal(getPaidFeatureTrialState('fresh_feature', { storage, limit: 2.9 }).limit, 2);
    assert.equal(getPaidFeatureTrialState('fresh_feature', { storage, limit: 0 }).exhausted, true);
  });
});

describe('paidFeatureTrialCounter · per-feature isolation', () => {
  test('consuming one feature does not touch another', () => {
    const storage = memStorage();
    consumePaidFeatureTrial(FEATURE, { storage });
    consumePaidFeatureTrial(FEATURE, { storage });
    consumePaidFeatureTrial('other_feature', { storage });
    assert.equal(getPaidFeatureTrialState(FEATURE, { storage }).used, 2);
    assert.equal(getPaidFeatureTrialState('other_feature', { storage }).used, 1);
    assert.equal(getPaidFeatureTrialState('never_used', { storage }).used, 0);
    assert.deepEqual(JSON.parse(storage.getItem(KEY)), {
      personal_rituals: 2,
      other_feature: 1
    });
  });

  test('feature ids are trimmed', () => {
    const storage = memStorage();
    consumePaidFeatureTrial('  personal_rituals ', { storage });
    assert.equal(getPaidFeatureTrialState(FEATURE, { storage }).used, 1);
    assert.equal(getPaidFeatureTrialState(' personal_rituals', { storage }).featureId, FEATURE);
  });
});

describe('paidFeatureTrialCounter · corrupt or unavailable storage', () => {
  test('corrupt / non-object JSON reads as 0 used', () => {
    for (const raw of ['{bad', '[]', '"str"', '42', 'null', 'true']) {
      const storage = memStorage({ [KEY]: raw });
      assert.equal(getPaidFeatureTrialState(FEATURE, { storage }).used, 0, raw);
      assert.equal(consumePaidFeatureTrial(FEATURE, { storage }).consumed, true, raw);
      assert.equal(getPaidFeatureTrialState(FEATURE, { storage }).used, 1, raw);
    }
  });

  test('negative / NaN / string / object counts read as 0; floats floor; huge counts clamp', () => {
    const storage = memStorage({
      [KEY]: JSON.stringify({
        personal_rituals: -2,
        neg_float: -0.5,
        nan_value: null,
        str_value: '2',
        obj_value: { used: 2 },
        float_value: 1.8,
        huge_value: 99
      })
    });
    for (const id of ['personal_rituals', 'neg_float', 'nan_value', 'str_value', 'obj_value']) {
      assert.equal(getPaidFeatureTrialState(id, { storage }).used, 0, id);
    }
    assert.equal(getPaidFeatureTrialState('float_value', { storage }).used, 1);
    const huge = getPaidFeatureTrialState('huge_value', { storage });
    assert.equal(huge.used, 3);
    assert.equal(huge.remaining, 0);
    assert.equal(consumePaidFeatureTrial('huge_value', { storage }).consumed, false);
  });

  test('normalize handles __proto__ keys without polluting prototypes', () => {
    const map = normalizePaidFeatureTrialMap('{"__proto__": 2}');
    assert.equal(Object.getPrototypeOf(map), null);
    assert.equal({}.polluted, undefined);
  });

  test('throwing storage never crashes and does not report a consumed trial', () => {
    const storage = throwingStorage();
    assert.equal(getPaidFeatureTrialState(FEATURE, { storage }).remaining, 3);
    assert.equal(canUsePaidFeatureTrial(FEATURE, { storage }), true);
    assert.equal(consumePaidFeatureTrial(FEATURE, { storage }).consumed, false);
    assert.equal(resetPaidFeatureTrial(FEATURE, { storage }), false);
    assert.equal(resetPaidFeatureTrial(null, { storage }), false);
  });

  test('missing storage never crashes', () => {
    for (const storage of [null, undefined, {}]) {
      assert.equal(getPaidFeatureTrialState(FEATURE, { storage }).remaining, 3);
      assert.equal(consumePaidFeatureTrial(FEATURE, { storage }).consumed, false);
      assert.equal(resetPaidFeatureTrial(FEATURE, { storage }), false);
    }
  });

  test('no global localStorage (SSR) is safe', () => {
    const had = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage');
    const original = globalThis.localStorage;
    try {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        get() {
          throw new Error('SecurityError');
        }
      });
      assert.equal(getPaidFeatureTrialState(FEATURE).remaining, 3);
      assert.equal(consumePaidFeatureTrial(FEATURE).consumed, false);
      assert.equal(resetPaidFeatureTrial(), false);
    } finally {
      if (had) {
        Object.defineProperty(globalThis, 'localStorage', {
          configurable: true,
          value: original,
          writable: true
        });
      } else {
        delete globalThis.localStorage;
      }
    }
  });
});

describe('paidFeatureTrialCounter · reset', () => {
  test('resetting one feature keeps the others', () => {
    const storage = memStorage();
    consumePaidFeatureTrial(FEATURE, { storage });
    consumePaidFeatureTrial('other_feature', { storage });
    assert.equal(resetPaidFeatureTrial(FEATURE, { storage }), true);
    assert.equal(getPaidFeatureTrialState(FEATURE, { storage }).used, 0);
    assert.equal(getPaidFeatureTrialState('other_feature', { storage }).used, 1);
    assert.deepEqual(JSON.parse(storage.getItem(KEY)), { other_feature: 1 });
  });

  test('resetting the last feature removes the key', () => {
    const storage = memStorage();
    consumePaidFeatureTrial(FEATURE, { storage });
    assert.equal(resetPaidFeatureTrial(FEATURE, { storage }), true);
    assert.equal(storage.getItem(KEY), null);
  });

  test('omitted or null featureId clears every feature', () => {
    for (const call of [
      (storage) => resetPaidFeatureTrial(null, { storage }),
      (storage) => resetPaidFeatureTrial(undefined, { storage }),
      (storage) => resetPaidFeatureTrial()
    ]) {
      const storage = memStorage();
      consumePaidFeatureTrial(FEATURE, { storage });
      consumePaidFeatureTrial('other_feature', { storage });
      const had = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage');
      const original = globalThis.localStorage;
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage, writable: true });
      try {
        assert.equal(call(storage), true);
      } finally {
        if (had) {
          Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: original, writable: true });
        } else {
          delete globalThis.localStorage;
        }
      }
      assert.equal(storage.getItem(KEY), null);
      assert.equal(getPaidFeatureTrialState(FEATURE, { storage }).remaining, 3);
      assert.equal(getPaidFeatureTrialState('other_feature', { storage }).remaining, 3);
    }
  });
});

describe('paidFeatureTrialCounter · invalid featureId', () => {
  test('empty / non-string ids are refused safely and never written', () => {
    const storage = memStorage();
    for (const bad of ['', '   ', 42, {}, []]) {
      const state = getPaidFeatureTrialState(bad, { storage });
      assert.equal(state.featureId, null);
      assert.equal(state.remaining, 0);
      assert.equal(state.exhausted, true);
      assert.equal(canUsePaidFeatureTrial(bad, { storage }), false);
      assert.equal(consumePaidFeatureTrial(bad, { storage }).consumed, false);
      assert.equal(resetPaidFeatureTrial(bad, { storage }), false);
    }
    assert.equal(storage.getItem(KEY), null);
  });
});
