/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CO_PRACTICE_RESEARCH_CONSENT_STORAGE_KEY,
  grantCoPracticeResearchConsent,
  readCoPracticeResearchConsent,
  revokeCoPracticeResearchConsent
} from './coPracticeResearchConsent.js';

const STUDY = '11111111-1111-4111-8111-111111111111';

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

describe('coPracticeResearchConsent storage integrity', () => {
  it('quota grant failure throws and does not claim granted', () => {
    const storage = memoryStorage();
    storage.setItem = () => {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    };
    assert.throws(
      () => grantCoPracticeResearchConsent(storage, { studyId: STUDY }),
      (err) => err && err.code === 'storage_failed'
    );
    assert.equal(readCoPracticeResearchConsent(storage).granted, false);
  });

  it('removeItem failure does not claim revoked', () => {
    const storage = memoryStorage();
    grantCoPracticeResearchConsent(storage, { studyId: STUDY });
    storage.removeItem = () => {
      const err = new Error('SecurityError');
      err.name = 'SecurityError';
      throw err;
    };
    const rev = revokeCoPracticeResearchConsent(storage);
    assert.equal(rev.revoked, false);
    assert.equal(rev.reason, 'storage_failed');
    assert.equal(readCoPracticeResearchConsent(storage).granted, true);
  });

  it('rejects array JSON consent payloads', () => {
    const storage = memoryStorage({
      [CO_PRACTICE_RESEARCH_CONSENT_STORAGE_KEY]: '[]'
    });
    assert.equal(readCoPracticeResearchConsent(storage).granted, false);
  });
});
