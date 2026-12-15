/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import {
  LAST_HOME_PRACTICE_STORAGE_KEY,
  readLastHomePracticeKind,
  writeLastHomePracticeKind,
  consumePendingLastHomePracticeWrite,
  setPendingLastHomePracticeWrite,
  resolveAvailableLastHomePracticeKind
} from './lastHomePractice.js';

describe('lastHomePractice storage', () => {
  /** @type {Map<string, string>} */
  let map;

  beforeEach(() => {
    map = new Map();
    setPendingLastHomePracticeWrite(null);
  });

  /** @returns {Storage} */
  function memStorage() {
    return {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => {
        map.set(k, String(v));
      },
      removeItem: (k) => {
        map.delete(k);
      }
    };
  }

  it('defaults to sit when missing', () => {
    assert.equal(readLastHomePracticeKind(memStorage()), 'sit');
  });

  it('round-trips valid kinds', () => {
    const s = memStorage();
    writeLastHomePracticeKind('quickstart', s);
    assert.equal(readLastHomePracticeKind(s), 'quickstart');
    assert.equal(
      s.getItem(LAST_HOME_PRACTICE_STORAGE_KEY),
      JSON.stringify({ kind: 'quickstart' })
    );
  });

  it('rejects invalid stored kinds', () => {
    const s = memStorage();
    s.setItem(LAST_HOME_PRACTICE_STORAGE_KEY, JSON.stringify({ kind: 'ritual' }));
    assert.equal(readLastHomePracticeKind(s), 'sit');
  });

  it('pending write consumes once', () => {
    setPendingLastHomePracticeWrite('micro-ritual');
    assert.equal(consumePendingLastHomePracticeWrite('sit'), 'micro-ritual');
    assert.equal(consumePendingLastHomePracticeWrite('sit'), 'sit');
  });

  it('resolve falls back to sit for unknown', () => {
    assert.equal(
      resolveAvailableLastHomePracticeKind(
        /** @type {import('./lastHomePractice.js').LastHomePracticeKind} */ (
          'bogus'
        )
      ),
      'sit'
    );
  });
});