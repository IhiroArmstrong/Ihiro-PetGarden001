/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FREE_LOCAL_AI_TRIAL_LIMIT,
  FREE_LOCAL_AI_TRIAL_STORAGE_KEY,
  consumeFreeLocalAiTrial,
  hasFreeLocalAiTrialOptIn,
  hasRemainingFreeLocalAiTrial,
  readFreeLocalAiTrialState,
  readFreeLocalAiTrialsUsed,
  recordFreeLocalAiTrialOptIn,
  remainingFreeLocalAiTrials,
  resetFreeLocalAiTrials
} from './freeLocalAiTrialCounter.js';
import {
  FREE_LOCAL_AI_TRIAL_EXHAUSTED_GUIDANCE,
  consumeCompanionLocalAiTrialAfterSuccess,
  isCompanionEntitled,
  resolveCompanionLocalAiAccess,
  writeCompanionEntitlementCache
} from './companionEntitlement.js';
import { applyEntitlementPatch } from './entitlement/entitlementGate.js';
import { FOCUS_TIGER_PRO_PLAN_ID } from './companionEntitlement.js';

function memStorage(entries = {}) {
  const map = { ...entries };
  return {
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

function proStorage() {
  const storage = memStorage();
  applyEntitlementPatch(
    {
      subscription: {
        active: true,
        periodEndsAt: new Date(Date.now() + 86400000).toISOString(),
        planId: FOCUS_TIGER_PRO_PLAN_ID,
        via: 'payment'
      }
    },
    { storage, markVerified: true }
  );
  return storage;
}

function addonStorage() {
  const storage = memStorage();
  writeCompanionEntitlementCache(storage, {
    active: true,
    itemId: 'companion.addon.lifetime',
    via: 'payment'
  });
  return storage;
}

describe('freeLocalAiTrialCounter', () => {
  test('limit is 3 and a fresh user has 3 remaining', () => {
    const s = memStorage();
    assert.equal(FREE_LOCAL_AI_TRIAL_LIMIT, 3);
    assert.equal(readFreeLocalAiTrialsUsed(s), 0);
    assert.equal(remainingFreeLocalAiTrials(s), 3);
    assert.equal(hasRemainingFreeLocalAiTrial(s), true);
    assert.equal(hasFreeLocalAiTrialOptIn(s), false);
  });

  test('consuming 1 / 2 / 3 leaves 2 / 1 / 0 and clamps at 0', () => {
    const s = memStorage();
    assert.deepEqual(consumeFreeLocalAiTrial(s), { consumed: true, used: 1, remaining: 2 });
    assert.deepEqual(consumeFreeLocalAiTrial(s), { consumed: true, used: 2, remaining: 1 });
    assert.deepEqual(consumeFreeLocalAiTrial(s), { consumed: true, used: 3, remaining: 0 });
    assert.deepEqual(consumeFreeLocalAiTrial(s), { consumed: false, used: 3, remaining: 0 });
    assert.equal(hasRemainingFreeLocalAiTrial(s), false);
  });

  test('opt-in is stored alongside the count and survives consumes', () => {
    const s = memStorage();
    assert.equal(recordFreeLocalAiTrialOptIn(s), true);
    consumeFreeLocalAiTrial(s);
    assert.deepEqual(readFreeLocalAiTrialState(s), { used: 1, optedIn: true });
    resetFreeLocalAiTrials(s);
    assert.deepEqual(readFreeLocalAiTrialState(s), { used: 0, optedIn: false });
  });

  test('missing / corrupt / out-of-range storage reads as 0 used, not opted in', () => {
    assert.deepEqual(readFreeLocalAiTrialState(null), { used: 0, optedIn: false });
    assert.deepEqual(readFreeLocalAiTrialState(undefined), { used: 0, optedIn: false });
    assert.deepEqual(readFreeLocalAiTrialState(throwingStorage()), { used: 0, optedIn: false });
    for (const raw of ['{bad', '[]', '"str"', '42', '{"used":"x"}', '{"used":null}']) {
      const s = memStorage({ [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: raw });
      assert.equal(readFreeLocalAiTrialsUsed(s), 0, raw);
    }
    assert.equal(
      readFreeLocalAiTrialsUsed(memStorage({ [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: '{"used":99}' })),
      3
    );
    assert.equal(
      readFreeLocalAiTrialsUsed(memStorage({ [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: '{"used":-4}' })),
      0
    );
    assert.equal(
      readFreeLocalAiTrialsUsed(memStorage({ [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: '{"used":1.8}' })),
      1
    );
  });

  test('writes never throw when storage is unavailable', () => {
    assert.equal(consumeFreeLocalAiTrial(null).consumed, false);
    assert.equal(consumeFreeLocalAiTrial(throwingStorage()).consumed, false);
    assert.equal(recordFreeLocalAiTrialOptIn(throwingStorage()), false);
    assert.equal(resetFreeLocalAiTrials(throwingStorage()), false);
  });

  test('storage key stays outside the focus-tiger.*.v1 reset-whitelist pattern', () => {
    assert.equal(/^focus-tiger\.[a-z0-9.-]+\.v1$/.test(FREE_LOCAL_AI_TRIAL_STORAGE_KEY), false);
  });
});

describe('resolveCompanionLocalAiAccess · free first-3 local AI trials', () => {
  test('paid Pro and lifetime add-on are allowed and never burn trials', () => {
    for (const storage of [proStorage(), addonStorage()]) {
      const access = resolveCompanionLocalAiAccess({ storage, search: '', qaHarnessAllowed: false });
      assert.equal(access.allowed, true);
      assert.equal(access.via, 'paid');
      assert.equal(access.consumeTrialOnSuccess, false);
      const r = consumeCompanionLocalAiTrialAfterSuccess(access, {
        storage,
        generationSucceeded: true
      });
      assert.equal(r.consumed, false);
      assert.equal(readFreeLocalAiTrialsUsed(storage), 0);
    }
  });

  test('free user without explicit opt-in is not allowed and may not start a download', () => {
    const storage = memStorage();
    const access = resolveCompanionLocalAiAccess({
      storage,
      search: '',
      qaHarnessAllowed: false,
      modelReady: true
    });
    assert.equal(access.allowed, false);
    assert.equal(access.via, 'trial-not-opted-in');
    assert.equal(access.mayStartDownload, false);
    assert.equal(access.fallback, 'fixed-companion');
    assert.equal(access.trialsRemaining, 3);
    // Existing paid rule unchanged for free users.
    assert.equal(isCompanionEntitled({ storage, search: '', qaHarnessAllowed: false }), false);
  });

  test('free user with opt-in but model not ready / downloading falls back without burning a trial', () => {
    for (const modelPhase of [null, 'downloading', 'idle']) {
      const storage = memStorage();
      recordFreeLocalAiTrialOptIn(storage);
      const access = resolveCompanionLocalAiAccess({
        storage,
        search: '',
        qaHarnessAllowed: false,
        modelReady: false,
        modelPhase
      });
      assert.equal(access.allowed, false);
      assert.equal(access.fallback, 'fixed-companion');
      assert.equal(access.mayStartDownload, true);
      assert.equal(
        access.via,
        modelPhase === 'downloading' ? 'trial-model-downloading' : 'trial-model-not-ready'
      );
      const r = consumeCompanionLocalAiTrialAfterSuccess(access, {
        storage,
        generationSucceeded: false
      });
      assert.equal(r.consumed, false);
      assert.equal(remainingFreeLocalAiTrials(storage), 3);
    }
  });

  test('explicit opt-in flag on the call counts as opt-in', () => {
    const storage = memStorage();
    const access = resolveCompanionLocalAiAccess({
      storage,
      search: '',
      qaHarnessAllowed: false,
      userInitiatedLocalAiTrial: true,
      modelReady: true
    });
    assert.equal(access.allowed, true);
    assert.equal(access.via, 'trial');
  });

  test('free opted-in user with ready model gets 3 real trials, consumed only on success', () => {
    const storage = memStorage();
    recordFreeLocalAiTrialOptIn(storage);
    for (let i = 0; i < 3; i += 1) {
      const access = resolveCompanionLocalAiAccess({
        storage,
        search: '',
        qaHarnessAllowed: false,
        modelReady: true
      });
      assert.equal(access.allowed, true, 'trial ' + (i + 1));
      assert.equal(access.via, 'trial');
      assert.equal(access.trialsRemaining, 3 - i);
      // Failed generation does not burn a trial.
      assert.equal(
        consumeCompanionLocalAiTrialAfterSuccess(access, { storage, generationSucceeded: false })
          .consumed,
        false
      );
      assert.equal(remainingFreeLocalAiTrials(storage), 3 - i);
      assert.equal(
        consumeCompanionLocalAiTrialAfterSuccess(access, { storage, generationSucceeded: true })
          .consumed,
        true
      );
    }
    assert.equal(remainingFreeLocalAiTrials(storage), 0);
  });

  test('after 3 trials: gentle Samatia Pro upgrade guidance, no hard error, fallback continues', () => {
    const storage = memStorage({
      [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: JSON.stringify({ used: 3, optedIn: true })
    });
    const access = resolveCompanionLocalAiAccess({
      storage,
      search: '',
      qaHarnessAllowed: false,
      modelReady: true,
      userInitiatedLocalAiTrial: true
    });
    assert.equal(access.allowed, false);
    assert.equal(access.trialExhausted, true);
    assert.equal(access.via, 'trial-exhausted');
    assert.equal(access.fallback, 'fixed-companion');
    assert.equal(access.mayStartDownload, false);
    assert.deepEqual(access.upgradeGuidance, FREE_LOCAL_AI_TRIAL_EXHAUSTED_GUIDANCE);
    assert.equal(access.upgradeGuidance.productName, 'Samatia Pro');
    assert.equal(access.upgradeGuidance.titleKey, 'SUPPORT_PRO_TITLE');
    assert.equal(access.upgradeGuidance.blocking, false);
    const text = JSON.stringify(access);
    assert.equal(/Focus Tiger|FocusTiger|フォーカス/.test(text), false);
    assert.equal('error' in access, false);
  });

  test('corrupt trial storage is treated as a fresh free user (no crash)', () => {
    const storage = memStorage({ [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: '{bad' });
    const access = resolveCompanionLocalAiAccess({ storage, search: '', qaHarnessAllowed: false });
    assert.equal(access.trialsRemaining, 3);
    assert.equal(access.allowed, false);
  });
});
