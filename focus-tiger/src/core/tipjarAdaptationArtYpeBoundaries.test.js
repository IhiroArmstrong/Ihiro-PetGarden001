/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hasTipped, consumeTipReturnQuery } from './tipJarGate.js';
import { normalizeWorkEndPreference } from './workEndPreference.js';
import { buildYinAdaptationNotebookLines } from './yinAdaptationNotebook.js';
import {
  countTiredInRecentEndCheckIns,
  forgetYinAdaptationTuning,
  normalizeYinAdaptationState
} from './yinAdaptationStore.js';
import { visibleYinArtOwnershipFromPage } from './yinArtCollection.js';
import {
  confirmYinArtReturnQuery,
  verifyYinArtSignIn
} from './yinArtCollectionCheckout.js';
import {
  YPE_CLOUD_PERSONALIZATION_CONSENT_STORAGE_KEY,
  getActiveYpeProfileId,
  isYpeCloudPersonalizationConsentEnabled,
  setYpeCloudPersonalizationConsent
} from './ypeCloudPersonalizationConsent.js';
import { validatePersonalizationStatePack } from './ypePersonalizationPack.js';
import {
  buildYpePersonalizationSignals,
  windowStartDateKey
} from './ypePersonalizationSignals.js';

function withThrowingGlobalStorage(fn) {
  const lsDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const ssDesc = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const secErr = () => {
    const err = new Error('Storage access denied');
    err.name = 'SecurityError';
    throw err;
  };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: secErr
  });
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    get: secErr
  });
  const restore = () => {
    if (lsDesc) Object.defineProperty(globalThis, 'localStorage', lsDesc);
    else delete globalThis.localStorage;
    if (ssDesc) Object.defineProperty(globalThis, 'sessionStorage', ssDesc);
    else delete globalThis.sessionStorage;
  };
  try {
    const res = fn();
    if (res && typeof res.finally === 'function') {
      return res.finally(restore);
    }
    restore();
    return res;
  } catch (err) {
    restore();
    throw err;
  }
}

describe('Wave 11-L: tipJar, workEnd, yinAdaptation, yinArt, YPE storage & parse boundaries', () => {
  it('tipJarGate: hasTipped and consumeTipReturnQuery survive SecurityError on global localStorage', () => {
    withThrowingGlobalStorage(() => {
      assert.equal(hasTipped(), false);
      const res = consumeTipReturnQuery({ search: '' });
      assert.equal(res.consumed, false);
    });
  });

  it('workEndPreference: normalizeWorkEndPreference rejects null/empty-string/boolean/array coercions to 00:00', () => {
    assert.equal(normalizeWorkEndPreference({ hour: null, minute: null }), null);
    assert.equal(normalizeWorkEndPreference({ hour: '', minute: '' }), null);
    assert.equal(normalizeWorkEndPreference({ hour: false, minute: false }), null);
    assert.equal(normalizeWorkEndPreference({ hour: true, minute: 0 }), null);
    assert.equal(normalizeWorkEndPreference([]), null);
  });

  it('yinAdaptationNotebook: buildYinAdaptationNotebookLines ignores non-finite now instead of producing NaN dates', () => {
    const storage = {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {}
    };
    assert.doesNotThrow(() => buildYinAdaptationNotebookLines(null));
    const lines = buildYinAdaptationNotebookLines({ storage, now: Infinity });
    assert.ok(Array.isArray(lines));
  });

  it('yinAdaptationStore: forgetYinAdaptationTuning survives SecurityError, countTired guards <=0/NaN, normalize blocks proto & Infinity', () => {
    withThrowingGlobalStorage(() => {
      assert.doesNotThrow(() => forgetYinAdaptationTuning());
    });

    const storage = {
      getItem: () =>
        JSON.stringify([
          { phase: 'end', label: 'tired', ts: 1 },
          { phase: 'end', label: 'tired', ts: 2 }
        ]),
      setItem: () => {},
      removeItem: () => {}
    };
    assert.equal(countTiredInRecentEndCheckIns(storage, 0), 0);
    assert.equal(countTiredInRecentEndCheckIns(storage, -2), 0);
    assert.equal(countTiredInRecentEndCheckIns(storage, Number.NaN), 0);

    const parsed = JSON.parse(
      '{"kindState":{"__proto__":{"pausedUntil":999},"away":{"consecutiveDismissed":null,"pausedUntil":1e309}},"suspendedRules":{"__proto__":true}}'
    );
    const norm = normalizeYinAdaptationState(parsed);
    assert.equal(Object.prototype.hasOwnProperty.call(norm.kindState, '__proto__'), false);
    assert.equal(norm.kindState.away.pausedUntil, 0);
    assert.equal(Object.prototype.hasOwnProperty.call(norm.suspendedRules, '__proto__'), false);
    assert.equal(normalizeYinAdaptationState([]).enabled, true);
  });

  it('yinArtCollection: visibleYinArtOwnershipFromPage survives SecurityError on global storages', () => {
    withThrowingGlobalStorage(() => {
      assert.deepEqual(visibleYinArtOwnershipFromPage(), {});
    });
  });

  it('yinArtCollectionCheckout: confirmYinArtReturnQuery and verifyYinArtSignIn survive SecurityError on global storages', async () => {
    await withThrowingGlobalStorage(async () => {
      const q = await confirmYinArtReturnQuery({ getSearch: () => '' });
      assert.equal(q.consumed, false);
      const v = await verifyYinArtSignIn({
        email: 'a@b.com',
        code: '123456',
        postJson: async () => ({ signedIn: false })
      });
      assert.equal(v.ok, false);
    });
  });

  it('ypeCloudPersonalizationConsent: disabling consent fails closed when setItem throws QuotaExceededError', () => {
    const map = new Map();
    let failSet = false;
    const storage = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => {
        if (failSet) {
          const err = new Error('QuotaExceededError');
          err.name = 'QuotaExceededError';
          throw err;
        }
        map.set(k, String(v));
      },
      removeItem: (k) => {
        map.delete(k);
      }
    };
    const enabled = setYpeCloudPersonalizationConsent(storage, true);
    assert.equal(enabled.enabled, true);
    assert.ok(getActiveYpeProfileId(storage));

    failSet = true;
    const disabled = setYpeCloudPersonalizationConsent(storage, false);
    assert.equal(disabled.enabled, false);
    assert.equal(isYpeCloudPersonalizationConsentEnabled(storage), false);
    assert.equal(getActiveYpeProfileId(storage), null);
    assert.equal(map.has(YPE_CLOUD_PERSONALIZATION_CONSENT_STORAGE_KEY), false);
  });

  it('ypeCloudPersonalizationConsent: disabling consent still fails closed when both setItem and removeItem throw', () => {
    const map = new Map();
    let lockStorage = false;
    const storage = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => {
        if (lockStorage) throw new Error('ReadOnly');
        map.set(k, String(v));
      },
      removeItem: (k) => {
        if (lockStorage) throw new Error('ReadOnly');
        map.delete(k);
      }
    };
    setYpeCloudPersonalizationConsent(storage, true);
    lockStorage = true;
    setYpeCloudPersonalizationConsent(storage, false);
    assert.equal(isYpeCloudPersonalizationConsentEnabled(storage), false);
    assert.equal(getActiveYpeProfileId(storage), null);
  });

  it('ypePersonalizationPack: rejects unparseable timestamps and boolean packVersion', () => {
    const base = {
      schemaVersion: 1,
      packVersion: 1,
      issuedAt: '2026-08-26T00:00:00.000Z',
      expiresAt: '2099-01-01T00:00:00.000Z',
      companionStyle: 'quiet',
      patternInsights: []
    };
    assert.equal(
      validatePersonalizationStatePack({ ...base, expiresAt: 'not-a-date' }).ok,
      false
    );
    assert.equal(
      validatePersonalizationStatePack({ ...base, issuedAt: 'not-a-date' }).ok,
      false
    );
    assert.equal(
      validatePersonalizationStatePack({ ...base, packVersion: true }).ok,
      false
    );
  });

  it('ypePersonalizationSignals: survives corrupt journey-log JSON and guards non-finite windowDays', () => {
    const storage = {
      getItem: (k) => (k === 'focus-tiger.journey-log.v1' ? '{corrupt-json' : null),
      setItem: () => {},
      removeItem: () => {}
    };
    const res = buildYpePersonalizationSignals(
      storage,
      () => new Date('2026-08-26T12:00:00Z')
    );
    assert.equal(res.windowCompletionCount, 0);
    assert.equal(res.signals.reflection_frequency, 0);
    assert.equal(windowStartDateKey('2026-08-26', Number.NaN), '2026-07-28');
    assert.equal(windowStartDateKey('2026-08-26', 0), '2026-07-28');
  });
});
