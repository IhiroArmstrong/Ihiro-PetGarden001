/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-C: quota / write-failure and blocked-storage boundaries for desktop
// checkout pending, contemplative archive seals and the cloud presence hint.

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
  DESKTOP_CHECKOUT_PENDING_STORAGE_KEY,
  clearDesktopCheckoutPending,
  markDesktopCheckoutPending,
  readDesktopCheckoutPending
} from './desktopCheckoutPending.js';
import {
  CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY,
  clearContemplativeArchiveSealState,
  markContemplativeArchiveSealRevealed,
  readContemplativeArchiveSealState,
  resolveContemplativeArchiveSeal
} from './contemplativeArchiveSeal.js';
import {
  CLOUD_PRESENCE_HINT_SESSION_KEY,
  noteCloudPresenceNetworkFailure,
  noteCloudPresenceNetworkSuccess,
  resetCloudPresenceDegradedHintForTests,
  setCloudPresenceDegradedHintNotifier
} from './cloudPresenceDegradedHint.js';

/** Storage whose writes throw, silently drop, or work; reads can be blocked too. */
function memStorage({ writeMode = 'ok', readThrows = false } = {}) {
  const m = new Map();
  return {
    m,
    writeMode,
    readThrows,
    getItem(k) {
      if (this.readThrows) throw Object.assign(new Error('denied'), { name: 'SecurityError' });
      return m.has(k) ? m.get(k) : null;
    },
    setItem(k, v) {
      if (this.writeMode === 'throw') throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
      if (this.writeMode === 'silent') return;
      m.set(k, String(v));
    },
    removeItem(k) {
      if (this.writeMode === 'throw') throw Object.assign(new Error('denied'), { name: 'SecurityError' });
      m.delete(k);
    }
  };
}

const prevSession = globalThis.sessionStorage;
const prevShell = globalThis.desktopShell;
afterEach(() => {
  if (prevSession === undefined) delete globalThis.sessionStorage;
  else globalThis.sessionStorage = prevSession;
  if (prevShell === undefined) delete globalThis.desktopShell;
  else globalThis.desktopShell = prevShell;
  resetCloudPresenceDegradedHintForTests();
});

describe('Wave 11-C desktopCheckoutPending write failures', () => {
  for (const mode of ['throw', 'silent']) {
    it('keeps a pending marker whose write failed (' + mode + ')', () => {
      globalThis.desktopShell = { isDesktop: true };
      const ss = memStorage({ writeMode: mode });
      globalThis.sessionStorage = ss;
      markDesktopCheckoutPending('pro', 'cs_test_abc123');
      assert.equal(ss.m.has(DESKTOP_CHECKOUT_PENDING_STORAGE_KEY), false);
      const pending = readDesktopCheckoutPending();
      assert.equal(pending?.kind, 'pro');
      assert.equal(pending?.sessionId, 'cs_test_abc123');
    });

    it('does not resurrect a cleared marker when remove failed (' + mode + ')', () => {
      globalThis.desktopShell = { isDesktop: true };
      const ss = memStorage();
      globalThis.sessionStorage = ss;
      markDesktopCheckoutPending('membership', 'cs_test_zzz999');
      assert.equal(readDesktopCheckoutPending()?.kind, 'membership');
      ss.writeMode = mode;
      clearDesktopCheckoutPending();
      assert.equal(readDesktopCheckoutPending(), null);
      ss.writeMode = 'ok';
      markDesktopCheckoutPending('tea', '');
      assert.equal(readDesktopCheckoutPending()?.kind, 'tea');
    });
  }

  it('serves the unsaved marker while sessionStorage reads throw', () => {
    globalThis.desktopShell = { isDesktop: true };
    const ss = memStorage({ writeMode: 'throw' });
    globalThis.sessionStorage = ss;
    markDesktopCheckoutPending('sanctuary', '');
    ss.readThrows = true;
    assert.equal(readDesktopCheckoutPending()?.kind, 'sanctuary');
  });

  it('still expires an unsaved marker after the pending window', () => {
    globalThis.desktopShell = { isDesktop: true };
    const ss = memStorage({ writeMode: 'throw' });
    globalThis.sessionStorage = ss;
    const t0 = new Date('2026-12-18T00:00:00.000Z');
    markDesktopCheckoutPending('pro', '', () => t0);
    assert.equal(readDesktopCheckoutPending(() => t0)?.kind, 'pro');
    const later = new Date(t0.getTime() + 3 * 60 * 60 * 1000);
    assert.equal(readDesktopCheckoutPending(() => later), null);
  });
});

describe('Wave 11-C contemplativeArchiveSeal write failures', () => {
  for (const mode of ['throw', 'silent']) {
    it('keeps revealed seals after a failed write and merges them on the next mark (' + mode + ')', () => {
      const st = memStorage({ writeMode: mode });
      const ret = markContemplativeArchiveSealRevealed(st, 'ca-01-old-pond');
      assert.deepEqual(ret.revealedEntryIds, ['ca-01-old-pond']);
      assert.deepEqual(readContemplativeArchiveSealState(st).revealedEntryIds, ['ca-01-old-pond']);
      st.writeMode = 'ok';
      markContemplativeArchiveSealRevealed(st, 'ca-02-cherry-blossoms');
      assert.deepEqual(readContemplativeArchiveSealState(st).revealedEntryIds, [
        'ca-01-old-pond',
        'ca-02-cherry-blossoms'
      ]);
      assert.ok(st.m.get(CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY).includes('ca-01-old-pond'));
    });
  }

  it('does not auto-offer a seal again after its reveal failed to persist', () => {
    const st = memStorage();
    const days = Array.from({ length: 30 }, (_, i) => '2026-11-' + String(i + 1).padStart(2, '0'));
    st.m.set('focus-tiger.practice-days.v1', JSON.stringify({ days }));
    st.m.set(
      'focus-tiger.lotus-pond.v1',
      JSON.stringify({ lifetimeMinutes: 3000, scoreEligibleLifetimeMinutes: 3000 })
    );
    st.writeMode = 'throw';
    const before = resolveContemplativeArchiveSeal(st);
    assert.ok(before.nextEntry, 'seed unlocks at least one archive seal');
    markContemplativeArchiveSealRevealed(st, before.nextEntry.id);
    const after = resolveContemplativeArchiveSeal(st);
    assert.notEqual(after.nextEntry?.id, before.nextEntry.id);
  });

  it('clear drops an unsaved revealed state', () => {
    const st = memStorage({ writeMode: 'throw' });
    markContemplativeArchiveSealRevealed(st, 'ca-01-old-pond');
    clearContemplativeArchiveSealState(st);
    assert.deepEqual(readContemplativeArchiveSealState(st).revealedEntryIds, []);
  });
});

describe('Wave 11-C cloudPresenceDegradedHint blocked sessionStorage', () => {
  it('does not throw and notifies at most once when sessionStorage throws', () => {
    const blocked = memStorage({ readThrows: true, writeMode: 'throw' });
    let notified = 0;
    setCloudPresenceDegradedHintNotifier(() => {
      notified += 1;
    });
    const opts = {
      storage: memStorage(),
      getBaseUrl: () => 'https://example.test',
      search: '',
      sessionStorage: blocked
    };
    noteCloudPresenceNetworkSuccess();
    noteCloudPresenceNetworkFailure(opts);
    assert.doesNotThrow(() => noteCloudPresenceNetworkFailure(opts));
    assert.equal(notified, 1);
    assert.doesNotThrow(() => noteCloudPresenceNetworkFailure(opts));
    assert.equal(notified, 1);
  });

  it('still honours a stored shown flag', () => {
    const ss = memStorage();
    ss.m.set(CLOUD_PRESENCE_HINT_SESSION_KEY, '1');
    let notified = 0;
    setCloudPresenceDegradedHintNotifier(() => {
      notified += 1;
    });
    const opts = { storage: memStorage(), getBaseUrl: () => 'https://example.test', search: '', sessionStorage: ss };
    noteCloudPresenceNetworkFailure(opts);
    noteCloudPresenceNetworkFailure(opts);
    assert.equal(notified, 0);
  });
});
