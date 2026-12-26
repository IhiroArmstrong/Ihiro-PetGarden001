/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFreeLocalAiTrialConsumeScript,
  companionEntitledFromStorageSnapshot,
  companionLocalAiAccessFromStorageSnapshot,
  consumeSenderFreeLocalAiTrialAfterSuccess,
  isCompanionLocalModelCached,
  senderCompanionLocalAiAccess,
  senderHasCompanionEntitlement,
  senderHasCompanionLocalAiAccess
} from './companionMainEntitlementGate.js';
import { FOCUS_TIGER_PRO_PLAN_ID } from '../../src/core/companionEntitlement.js';
import { FREE_LOCAL_AI_TRIAL_STORAGE_KEY } from '../../src/core/freeLocalAiTrialCounter.js';

const NOW = new Date('2026-12-26T04:00:00.000Z');
const now = () => NOW;

function proCache() {
  return JSON.stringify({
    subscription: {
      active: true,
      periodEndsAt: new Date(NOW.getTime() + 86400000).toISOString(),
      lastVerifiedAt: NOW.toISOString(),
      planId: FOCUS_TIGER_PRO_PLAN_ID,
      via: 'payment'
    }
  });
}

function trial(used, optedIn) {
  return JSON.stringify({ used, optedIn });
}

function snap(entitlementCache = null, companionEntitlement = null, freeLocalAiTrials = null) {
  return { ok: true, entitlementCache, companionEntitlement, freeLocalAiTrials };
}

/** Fake sender whose localStorage is a mutable map; supports the consume script. */
function fakeSender(entries) {
  const map = { ...entries };
  const storage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null),
    setItem: (k, v) => {
      map[k] = String(v);
    }
  };
  return {
    map,
    isDestroyed: () => false,
    executeJavaScript: async (script) =>
      // eslint-disable-next-line no-new-func
      new Function('localStorage', 'return ' + script + ';')(storage)
  };
}

describe('main gate · free first-3 local AI trials', () => {
  test('paid sender allowed regardless of trial state or model cache', () => {
    for (const t of [null, trial(3, false), trial(0, true)]) {
      const access = companionLocalAiAccessFromStorageSnapshot(snap(proCache(), null, t), {
        now,
        modelCached: false
      });
      assert.equal(access.allowed, true);
      assert.equal(access.via, 'paid');
    }
  });

  test('free sender without opt-in stays denied (existing behaviour)', () => {
    const s = snap(null, null, trial(0, false));
    assert.equal(companionEntitledFromStorageSnapshot(s, now), false);
    const access = companionLocalAiAccessFromStorageSnapshot(s, { now, modelCached: true });
    assert.equal(access.allowed, false);
    assert.equal(access.mayStartDownload, false);
  });

  test('free opted-in sender with trials left allowed only when model is cached', () => {
    const s = snap(null, null, trial(1, true));
    const ready = companionLocalAiAccessFromStorageSnapshot(s, { now, modelCached: true });
    assert.equal(ready.allowed, true);
    assert.equal(ready.via, 'trial');
    assert.equal(ready.trialsRemaining, 2);
    const missing = companionLocalAiAccessFromStorageSnapshot(s, { now, modelCached: false });
    assert.equal(missing.allowed, false);
    assert.equal(missing.via, 'trial-model-not-ready');
    assert.equal(missing.fallback, 'fixed-companion');
  });

  test('free sender with 3 trials used gets gentle Samatia Pro guidance', () => {
    const access = companionLocalAiAccessFromStorageSnapshot(snap(null, null, trial(3, true)), {
      now,
      modelCached: true
    });
    assert.equal(access.allowed, false);
    assert.equal(access.trialExhausted, true);
    assert.equal(access.upgradeGuidance.productName, 'Samatia Pro');
  });

  test('corrupt trial state reads as not opted in; unreadable snapshot → null', () => {
    const access = companionLocalAiAccessFromStorageSnapshot(snap(null, null, '{bad'), {
      now,
      modelCached: true
    });
    assert.equal(access.allowed, false);
    assert.equal(companionLocalAiAccessFromStorageSnapshot({ ok: false }), null);
    assert.equal(companionLocalAiAccessFromStorageSnapshot(null), null);
    assert.equal(
      companionLocalAiAccessFromStorageSnapshot({ ok: true, freeLocalAiTrials: 5 }),
      null
    );
  });

  test('sender helpers: trial allowed with cached model, denied without; paid unchanged', async () => {
    const free = fakeSender({ [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: trial(0, true) });
    assert.equal(await senderHasCompanionLocalAiAccess(free, { now, modelCached: true }), true);
    assert.equal(await senderHasCompanionLocalAiAccess(free, { now, modelCached: false }), false);
    assert.equal(
      await senderHasCompanionLocalAiAccess(free, { now, isModelCached: async () => false }),
      false
    );
    assert.equal(await senderHasCompanionEntitlement(free, { now }), false);
    const paid = fakeSender({});
    assert.equal(await senderHasCompanionLocalAiAccess(paid, { now, modelCached: true }), false);
    assert.equal(await senderCompanionLocalAiAccess(null), null);
    assert.equal(await senderHasCompanionLocalAiAccess(null), false);
  });

  test('model cache check is read-only and false for a missing file', async () => {
    assert.equal(
      await isCompanionLocalModelCached({ modelPath: '/nonexistent-ft-free-trial/model.gguf' }),
      false
    );
  });

  test('consume after success burns a trial only for trial access and ok result', async () => {
    const sender = fakeSender({ [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: trial(0, true) });
    const access = await senderCompanionLocalAiAccess(sender, { now, modelCached: true });
    assert.equal(access.via, 'trial');
    assert.deepEqual(
      await consumeSenderFreeLocalAiTrialAfterSuccess(sender, access, { ok: false }),
      { consumed: false }
    );
    assert.equal(sender.map[FREE_LOCAL_AI_TRIAL_STORAGE_KEY], trial(0, true));
    assert.deepEqual(
      await consumeSenderFreeLocalAiTrialAfterSuccess(sender, access, { ok: true }),
      { consumed: true }
    );
    assert.deepEqual(JSON.parse(sender.map[FREE_LOCAL_AI_TRIAL_STORAGE_KEY]), {
      used: 1,
      optedIn: true
    });
    const paidAccess = { via: 'paid', consumeTrialOnSuccess: false };
    assert.deepEqual(
      await consumeSenderFreeLocalAiTrialAfterSuccess(sender, paidAccess, { ok: true }),
      { consumed: false }
    );
    assert.equal(JSON.parse(sender.map[FREE_LOCAL_AI_TRIAL_STORAGE_KEY]).used, 1);
  });

  test('consume script clamps at 3 and treats corrupt state as 0 used', () => {
    const run = (raw) => {
      const map = raw === undefined ? {} : { [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: raw };
      const storage = {
        getItem: (k) => (k in map ? map[k] : null),
        setItem: (k, v) => {
          map[k] = String(v);
        }
      };
      // eslint-disable-next-line no-new-func
      const r = new Function('localStorage', 'return ' + buildFreeLocalAiTrialConsumeScript() + ';')(storage);
      return { r, stored: map[FREE_LOCAL_AI_TRIAL_STORAGE_KEY] };
    };
    assert.equal(JSON.parse(run('{bad').stored).used, 1);
    assert.equal(JSON.parse(run(trial(2, true)).stored).used, 3);
    const full = run(trial(3, true));
    assert.equal(full.r.consumed, false);
    assert.equal(JSON.parse(full.stored).used, 3);
  });
});
