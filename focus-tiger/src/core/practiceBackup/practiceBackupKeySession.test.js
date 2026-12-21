/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import {
  clearPracticeBackupKeySession,
  getPracticeBackupKeySession,
  hasPracticeBackupKeySession,
  onPracticeBackupKeySessionChange,
  resetPracticeBackupKeySessionForTests,
  unlockPracticeBackupKeySessionWithPassphrase
} from './practiceBackupKeySession.js';

describe('practiceBackupKeySession · T121', () => {
  beforeEach(() => {
    resetPracticeBackupKeySessionForTests();
  });

  it('holds derived non-extractable key in memory only and never touches localStorage/sessionStorage', async () => {
    let storageTouched = false;
    const prevLocal = globalThis.localStorage;
    const prevSession = globalThis.sessionStorage;
    const trap = {
      getItem: () => {
        storageTouched = true;
        return null;
      },
      setItem: () => {
        storageTouched = true;
      },
      removeItem: () => {
        storageTouched = true;
      }
    };
    Object.defineProperty(globalThis, 'localStorage', { value: trap, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { value: trap, configurable: true });

    try {
      assert.equal(hasPracticeBackupKeySession('User@Example.COM'), false);
      const rec = await unlockPracticeBackupKeySessionWithPassphrase(
        '  User@Example.COM ',
        'memory-only-pass',
        { iterations: 1000 }
      );
      assert.equal(rec.email, 'user@example.com');
      assert.equal(rec.key.extractable, false);
      assert.equal(hasPracticeBackupKeySession('user@example.com'), true);
      assert.equal(getPracticeBackupKeySession('USER@example.com')?.key, rec.key);
      assert.equal(storageTouched, false);

      clearPracticeBackupKeySession('user@example.com');
      assert.equal(hasPracticeBackupKeySession('user@example.com'), false);
      assert.equal(storageTouched, false);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: prevLocal, configurable: true });
      Object.defineProperty(globalThis, 'sessionStorage', { value: prevSession, configurable: true });
    }
  });

  it('notifies subscribers on set and clear and supports unsubscribe', async () => {
    let events = 0;
    const unsub = onPracticeBackupKeySessionChange(() => {
      events += 1;
    });
    await unlockPracticeBackupKeySessionWithPassphrase('a@example.com', 'passphrase-123', {
      iterations: 1000
    });
    assert.equal(events, 1);
    clearPracticeBackupKeySession('a@example.com');
    assert.equal(events, 2);
    unsub();
    await unlockPracticeBackupKeySessionWithPassphrase('a@example.com', 'passphrase-123', {
      iterations: 1000
    });
    assert.equal(events, 2);
  });
});
