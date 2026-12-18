/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-D: quota / write-failure boundaries for focus duration preference,
// locale greeting daily quota, membership return confirm and local sentence backup.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FOCUS_DURATION_STORAGE_KEY,
  hasStoredFocusDurationPreference,
  loadPreferredFocusDurationMinutes,
  loadPreferredFocusDurationMode,
  savePreferredFocusDurationMinutes,
  savePreferredOpenEndedFocus
} from './focusDuration.js';
import {
  LOCALE_GREETING_STORAGE_KEY,
  markLocaleGreetingPlayed,
  resolveLocaleGreetingPlay
} from './localeGreeting.js';
import { confirmMembershipReturnQuery } from './membershipCheckout.js';
import { getEntitlementState } from './entitlement/entitlementGate.js';
import {
  LOCAL_SENTENCE_STORAGE_KEY,
  writeLocalSentenceBackup
} from './localSentence/localSentencePolicy.js';
import { importPracticeSnapshotAtomic } from './practiceBackup/practiceBackupLocalIo.js';
import {
  parsePracticeBackupSnapshotClient,
  serializePracticeBackupSnapshot
} from './practiceBackup/practiceBackupSnapshot.js';

/** writeMode: 'ok' | 'throw' | 'silent'; failKeys limits failures to those keys. */
function memStorage(seed = {}, { writeMode = 'ok', failKeys = null } = {}) {
  const m = new Map(Object.entries(seed));
  const fails = (k) => !failKeys || failKeys.includes(k);
  return {
    m,
    writeMode,
    getItem(k) {
      return m.has(k) ? m.get(k) : null;
    },
    setItem(k, v) {
      if (fails(k) && this.writeMode === 'throw') {
        throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
      }
      if (fails(k) && this.writeMode === 'silent') return;
      m.set(k, String(v));
    },
    removeItem(k) {
      m.delete(k);
    },
    key(i) {
      return [...m.keys()][i] ?? null;
    },
    get length() {
      return m.size;
    }
  };
}

describe('Wave 11-D focusDuration write failures', () => {
  for (const mode of ['throw', 'silent']) {
    it('keeps minutes and mode whose write failed (' + mode + ')', () => {
      const s = memStorage(
        { [FOCUS_DURATION_STORAGE_KEY]: JSON.stringify({ minutes: 25, mode: 'fixed' }) },
        { writeMode: mode }
      );
      savePreferredFocusDurationMinutes(45, s);
      assert.equal(loadPreferredFocusDurationMinutes(s), 45);
      assert.equal(hasStoredFocusDurationPreference(s), true);
      // Switching to open-ended must build on the unsaved 45, not the stored 25.
      s.writeMode = 'ok';
      savePreferredOpenEndedFocus(s);
      assert.equal(loadPreferredFocusDurationMode(s), 'open');
      assert.equal(loadPreferredFocusDurationMinutes(s), 45);
      assert.deepEqual(JSON.parse(s.getItem(FOCUS_DURATION_STORAGE_KEY)), {
        minutes: 45,
        mode: 'open'
      });
    });
  }

  it('keeps a failed open-ended write until storage agrees', () => {
    const s = memStorage(
      { [FOCUS_DURATION_STORAGE_KEY]: JSON.stringify({ minutes: 15, mode: 'fixed' }) },
      { writeMode: 'throw' }
    );
    savePreferredOpenEndedFocus(s);
    assert.equal(loadPreferredFocusDurationMode(s), 'open');
    assert.equal(loadPreferredFocusDurationMinutes(s), 15);
  });

  it('normal writes still persist and read back', () => {
    const s = memStorage();
    savePreferredFocusDurationMinutes(25, s);
    assert.equal(loadPreferredFocusDurationMinutes(s), 25);
    assert.equal(hasStoredFocusDurationPreference(s), true);
    savePreferredOpenEndedFocus(s);
    assert.equal(loadPreferredFocusDurationMode(s), 'open');
  });
});

describe('Wave 11-D localeGreeting write failures', () => {
  for (const mode of ['throw', 'silent']) {
    it('does not replay a greeting whose mark failed (' + mode + ')', () => {
      const s = memStorage({}, { writeMode: mode });
      assert.equal(markLocaleGreetingPlayed({ locale: 'ja', storage: s }), true);
      assert.equal(
        resolveLocaleGreetingPlay({ locale: 'ja', sessionState: 'IDLE', storage: s }).play,
        false
      );
      // Marking another locale must not drop the unsaved ja mark.
      markLocaleGreetingPlayed({ locale: 'en', storage: s });
      assert.equal(
        resolveLocaleGreetingPlay({ locale: 'ja', sessionState: 'IDLE', storage: s }).play,
        false
      );
      assert.equal(
        resolveLocaleGreetingPlay({ locale: 'en', sessionState: 'IDLE', storage: s }).play,
        false
      );
      s.writeMode = 'ok';
      assert.equal(markLocaleGreetingPlayed({ locale: 'ja', storage: s }), false);
      markLocaleGreetingPlayed({ locale: 'en', storage: s });
    });
  }

  it('drops unsaved marks from a previous day', () => {
    const s = memStorage({}, { writeMode: 'throw' });
    const d1 = () => new Date('2026-12-18T10:00:00');
    const d2 = () => new Date('2026-12-19T10:00:00');
    markLocaleGreetingPlayed({ locale: 'ja', storage: s, now: d1 });
    assert.equal(
      resolveLocaleGreetingPlay({ locale: 'ja', sessionState: 'IDLE', storage: s, now: d1 }).play,
      false
    );
    assert.equal(
      resolveLocaleGreetingPlay({ locale: 'ja', sessionState: 'IDLE', storage: s, now: d2 }).play,
      true
    );
  });
});

describe('Wave 11-D membership return confirm write failure', () => {
  it('reports failure when the entitlement cache write does not land', async () => {
    const s = memStorage({}, { writeMode: 'throw' });
    const res = await confirmMembershipReturnQuery({
      storage: s,
      getSearch: () => '?membership_session=cs_test_quota',
      replaceUrl: () => {},
      postJson: async () => ({
        active: true,
        periodEndsAt: '2027-01-01T00:00:00.000Z',
        email: 'a@b.c',
        deviceToken: 'x'.repeat(20)
      })
    });
    assert.equal(res.outcome, 'failed');
    assert.equal(res.unlocked, false);
    assert.equal(getEntitlementState({ storage: s }).subscription.entitled, false);
  });

  it('still reports success when the cache is persisted', async () => {
    const s = memStorage();
    const res = await confirmMembershipReturnQuery({
      storage: s,
      getSearch: () => '?membership_session=cs_test_ok',
      replaceUrl: () => {},
      postJson: async () => ({ active: true, periodEndsAt: '2027-01-01T00:00:00.000Z' })
    });
    assert.equal(res.outcome, 'success');
    assert.equal(res.unlocked, true);
  });
});

describe('Wave 11-D local sentence backup write failure', () => {
  for (const mode of ['throw', 'silent']) {
    it('throws when the restored sentences are not stored (' + mode + ')', () => {
      const s = memStorage({}, { writeMode: mode });
      assert.throws(
        () =>
          writeLocalSentenceBackup(s, {
            entries: [{ at: '2026-12-10T00:00:00.000Z', source: 'diary', text: 'hello' }]
          }),
        /local_sentence_backup_write_failed/
      );
    });
  }

  it('atomic import fails and rolls back instead of reporting ok', async () => {
    const s = memStorage({
      [LOCAL_SENTENCE_STORAGE_KEY]: JSON.stringify({
        entries: [{ at: '2026-12-01T00:00:00.000Z', source: 'diary', text: 'old one' }]
      })
    });
    const snapshot = parsePracticeBackupSnapshotClient(
      serializePracticeBackupSnapshot(s)
    ).snapshot;
    snapshot.localSentences = {
      entries: [{ at: '2026-12-10T00:00:00.000Z', source: 'confide', text: 'backup sentence' }]
    };
    s.writeMode = 'ok';
    const failing = {
      ...s,
      m: s.m,
      getItem: (k) => s.getItem(k),
      removeItem: (k) => s.removeItem(k),
      setItem(k, v) {
        if (k === LOCAL_SENTENCE_STORAGE_KEY) {
          throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
        }
        s.m.set(k, String(v));
      }
    };
    const res = await importPracticeSnapshotAtomic(failing, snapshot);
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'local_sentence_backup_write_failed');
    assert.match(s.getItem(LOCAL_SENTENCE_STORAGE_KEY), /old one/);
  });

  it('returns state when the write lands', () => {
    const s = memStorage();
    const state = writeLocalSentenceBackup(s, {
      entries: [{ at: '2026-12-10T00:00:00.000Z', source: 'diary', text: 'hello' }]
    });
    assert.equal(state.entries.length, 1);
  });
});
