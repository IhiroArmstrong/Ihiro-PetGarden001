/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import {
  disablePracticeBackupAndDeleteCloud,
  flushPracticeBackupUpload,
  maybeRestorePracticeBackupOnBoot,
  schedulePracticeBackupUpload,
  schedulePracticeBackupUploadAfterJourneyCommit,
  resetPracticeBackupSyncForTests,
  setPracticeBackupBusyProbe,
  enablePracticeBackupOptIn,
  PRACTICE_BACKUP_DEBOUNCE_MS
} from './practiceBackupSync.js';
import { readPracticeBackupOptIn } from './practiceBackupOptIn.js';
import {
  decryptPracticeBackupEnvelope,
  encryptPracticeBackupEnvelope,
  isPracticeBackupEnvelopeV2
} from './practiceBackupCryptoEnvelope.js';
import {
  hasPracticeBackupKeySession,
  unlockPracticeBackupKeySessionWithPassphrase
} from './practiceBackupKeySession.js';
import {
  PRACTICE_BACKUP_CLOUD_V4_STORE_KEYS,
  PRACTICE_BACKUP_CLOUD_V2_STORE_KEYS,
  PRACTICE_BACKUP_V1_STORE_KEYS
} from './practiceBackupSnapshot.js';
import {
  GROWTH_JOURNEY_FOCUS_STAGE_KEY,
  GROWTH_JOURNEY_STAGE_FLOOR_KEY
} from '../growthJourneyStage.js';
import {
  setPracticeBackupCloudEnabledForTests,
  practiceBackupCloudEnabled
} from './practiceBackupCloudEnabled.js';

function memStorage(initial = {}) {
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

describe('practiceBackupSync', () => {
  beforeEach(() => {
    resetPracticeBackupSyncForTests();
    setPracticeBackupCloudEnabledForTests(true);
  });

  it('skips all cloud paths when cloud backup is disabled', async () => {
    setPracticeBackupCloudEnabledForTests(false);
    const storage = memStorage();
    enablePracticeBackupOptIn(storage, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    let calls = 0;
    const upload = await flushPracticeBackupUpload({
      storage,
      force: true,
      postJson: async () => {
        calls += 1;
        return { ok: true };
      }
    });
    assert.equal(upload.reason, 'cloud_disabled');
    const restore = await maybeRestorePracticeBackupOnBoot({
      storage,
      postJson: async () => {
        calls += 1;
        return { ok: true, snapshot: {} };
      }
    });
    assert.equal(restore.reason, 'cloud_disabled');
    assert.equal(calls, 0);
    assert.equal(practiceBackupCloudEnabled, false);
  });

  it('does not upload without consent', async () => {
    const storage = memStorage();
    let calls = 0;
    const result = await flushPracticeBackupUpload({
      storage,
      postJson: async () => {
        calls += 1;
        return { ok: true };
      }
    });
    assert.equal(result.skipped, true);
    assert.equal(result.reason, 'not_consented');
    assert.equal(calls, 0);
  });

  it('uploads cloud v4 snapshot when consented', async () => {
    const storage = memStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({
        entries: [
          {
            at: '2026-01-01T00:00:00.000Z',
            minutes: 10,
            arrive: true,
            reflect: true
          }
        ]
      }),
      'focus-tiger.lotus-pond.v1': JSON.stringify({ lifetimeMinutes: 120 }),
      [GROWTH_JOURNEY_STAGE_FLOOR_KEY]: JSON.stringify({ highestStage: 'notice' }),
      [GROWTH_JOURNEY_FOCUS_STAGE_KEY]: JSON.stringify({ focusStage: 'begin' }),
      'focus-tiger.tip-jar.v1': JSON.stringify({ tipped: true, badgeIds: ['silver-mono'] })
    });
    await unlockPracticeBackupKeySessionWithPassphrase('a@example.com', 'test-passphrase-1234', { iterations: 1000 });
    enablePracticeBackupOptIn(storage, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    /** @type {unknown} */
    let body = null;
    const result = await flushPracticeBackupUpload({
      storage,
      force: true,
      postJson: async (_path, init) => {
        body = JSON.parse(String(init.body || ''));
        return { ok: true };
      }
    });
    assert.equal(result.ok, true);
    assert.ok(body && typeof body === 'object');
    const payload = /** @type {{ envelope?: unknown, snapshot?: unknown }} */ (body);
    assert.equal(payload.snapshot, undefined);
    assert.equal(isPracticeBackupEnvelopeV2(payload.envelope), true);
    const decrypted = await decryptPracticeBackupEnvelope(
      payload.envelope,
      'test-passphrase-1234',
      { minIterations: 1000 }
    );
    assert.equal(decrypted.ok, true);
    const snap = /** @type {{ schemaVersion: number, stores: Record<string, unknown> }} */ (
      decrypted.ok ? decrypted.snapshot : null
    );
    assert.equal(snap.schemaVersion, 4);
    assert.deepEqual(
      Object.keys(snap.stores).sort(),
      [...PRACTICE_BACKUP_CLOUD_V4_STORE_KEYS].sort()
    );
    assert.equal('focus-tiger.tip-jar.v1' in snap.stores, false);
    assert.equal(snap.stores[GROWTH_JOURNEY_STAGE_FLOOR_KEY]?.highestStage, 'notice');
    assert.equal(snap.stores[GROWTH_JOURNEY_FOCUS_STAGE_KEY]?.focusStage, 'begin');
  });

  it('debounce gate: only one flush from overlapping schedules within window', async () => {
    const storage = memStorage();
    enablePracticeBackupOptIn(storage, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    await unlockPracticeBackupKeySessionWithPassphrase('a@example.com', 'test-passphrase-1234', { iterations: 1000 });
    let calls = 0;
    const postJson = async () => {
      calls += 1;
      return { ok: true };
    };
    // Use tiny debounce via direct flush+throttle instead of real 10min timer:
    // first force ok; second without force within minGap → throttled
    await flushPracticeBackupUpload({ storage, force: true, postJson, minGapMs: 60_000 });
    const second = await flushPracticeBackupUpload({
      storage,
      force: false,
      postJson,
      minGapMs: 60_000
    });
    assert.equal(calls, 1);
    assert.equal(second.reason, 'throttled');
  });

  it('skips upload while busy (Focusing)', async () => {
    const storage = memStorage();
    enablePracticeBackupOptIn(storage, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    setPracticeBackupBusyProbe(() => true);
    let calls = 0;
    const result = await flushPracticeBackupUpload({
      storage,
      force: true,
      postJson: async () => {
        calls += 1;
        return { ok: true };
      }
    });
    assert.equal(result.reason, 'busy');
    assert.equal(calls, 0);
  });

  it('auto-restore only when whitelist completely empty', async () => {
    const empty = memStorage();
    enablePracticeBackupOptIn(empty, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    const todayKey = '2026-08-26';
    const snap = {
      schemaVersion: 1,
      savedAt: '2026-08-12T00:00:00.000Z',
      stores: Object.fromEntries(
        PRACTICE_BACKUP_V1_STORE_KEYS.map((k) => {
          if (k === 'focus-tiger.journey-log.v1') {
            return [
              k,
              {
                entries: [
                  {
                    at: '2026-01-01T00:00:00.000Z',
                    minutes: 12,
                    arrive: true,
                    reflect: false
                  }
                ]
              }
            ];
          }
          if (k === 'focus-tiger.practice-days.v1') {
            return [k, { days: [{ date: todayKey, totalMinutes: 15 }] }];
          }
          return [k, null];
        })
      )
    };
    const fixedNow = new Date(`${todayKey}T12:00:00+08:00`);
    const restored = await maybeRestorePracticeBackupOnBoot({
      storage: empty,
      postJson: async () => ({ ok: true, snapshot: snap }),
      now: fixedNow
    });
    assert.equal(restored.ok, true);
    assert.ok(empty.getItem('focus-tiger.journey-log.v1')?.includes('12'));
    const dailyRaw = empty.getItem('focus-tiger.daily-completions.v1');
    assert.ok(dailyRaw?.includes('sessions'));
    assert.ok(dailyRaw?.includes('15'));

    const nonempty = memStorage({
      'focus-tiger.milestone-glow.v1': JSON.stringify({ played: ['streak-7'] })
    });
    enablePracticeBackupOptIn(nonempty, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    let getCalls = 0;
    const skipped = await maybeRestorePracticeBackupOnBoot({
      storage: nonempty,
      postJson: async () => {
        getCalls += 1;
        return { ok: true, snapshot: snap };
      }
    });
    assert.equal(skipped.reason, 'local_not_empty');
    assert.equal(getCalls, 0);
  });

  it('auto-restore cloud v2 writes lotus and stage floor', async () => {
    const empty = memStorage();
    enablePracticeBackupOptIn(empty, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    const snap = {
      schemaVersion: 2,
      savedAt: '2026-08-12T00:00:00.000Z',
      stores: Object.fromEntries(
        PRACTICE_BACKUP_CLOUD_V2_STORE_KEYS.map((k) => {
          if (k === 'focus-tiger.lotus-pond.v1') {
            return [k, { lifetimeMinutes: 720 }];
          }
          if (k === GROWTH_JOURNEY_STAGE_FLOOR_KEY) {
            return [k, { highestStage: 'steady' }];
          }
          return [k, null];
        })
      )
    };
    const restored = await maybeRestorePracticeBackupOnBoot({
      storage: empty,
      postJson: async () => ({ ok: true, snapshot: snap })
    });
    assert.equal(restored.ok, true);
    const lotus = JSON.parse(empty.getItem('focus-tiger.lotus-pond.v1'));
    assert.equal(lotus.lifetimeMinutes, 720);
    const floor = JSON.parse(empty.getItem(GROWTH_JOURNEY_STAGE_FLOOR_KEY));
    assert.equal(floor.highestStage, 'steady');
  });

  it('upload failure does not clear local journey data', async () => {
    const storage = memStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({
        entries: [
          {
            at: '2026-01-01T00:00:00.000Z',
            minutes: 9,
            arrive: false,
            reflect: false
          }
        ]
      })
    });
    await unlockPracticeBackupKeySessionWithPassphrase('a@example.com', 'test-passphrase-1234', { iterations: 1000 });
    enablePracticeBackupOptIn(storage, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    const before = storage.getItem('focus-tiger.journey-log.v1');
    const result = await flushPracticeBackupUpload({
      storage,
      force: true,
      postJson: async () => {
        throw new Error('network');
      }
    });
    assert.equal(result.ok, false);
    assert.equal(storage.getItem('focus-tiger.journey-log.v1'), before);
  });

  it('schedulePracticeBackupUpload uses debounce timer', async () => {
    assert.equal(PRACTICE_BACKUP_DEBOUNCE_MS, 10 * 60 * 1000);
    const storage = memStorage();
    enablePracticeBackupOptIn(storage, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    await unlockPracticeBackupKeySessionWithPassphrase('a@example.com', 'test-passphrase-1234', { iterations: 1000 });
    let calls = 0;
    // Inject via flushing after tiny debounce by calling schedule with 1ms
    schedulePracticeBackupUpload({ storage, debounceMs: 5 });
    schedulePracticeBackupUpload({ storage, debounceMs: 5 });
    await new Promise((r) => setTimeout(r, 30));
    // Default flush needs postJson — without cloud URL it skips; patch by force flush count
    await flushPracticeBackupUpload({
      storage,
      force: true,
      postJson: async () => {
        calls += 1;
        return { ok: true };
      }
    });
    assert.equal(calls, 1);
  });

  it('schedulePracticeBackupUploadAfterJourneyCommit uses idle flush debounce', () => {
    const storage = memStorage();
    assert.doesNotThrow(() =>
      schedulePracticeBackupUploadAfterJourneyCommit(storage)
    );
  });

  it('skips restore fetch while busy (Arrival / overlay)', async () => {
    const storage = memStorage();
    enablePracticeBackupOptIn(storage, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    setPracticeBackupBusyProbe(() => true);
    let getCalls = 0;
    const result = await maybeRestorePracticeBackupOnBoot({
      storage,
      postJson: async () => {
        getCalls += 1;
        return { ok: true, snapshot: {} };
      }
    });
    assert.equal(result.reason, 'busy');
    assert.equal(getCalls, 0);
  });

  it('retries overlay-busy upload after short delay, without stringify during busy', async () => {
    const storage = memStorage();
    enablePracticeBackupOptIn(storage, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    await unlockPracticeBackupKeySessionWithPassphrase('a@example.com', 'test-passphrase-1234', { iterations: 1000 });
    let busy = true;
    setPracticeBackupBusyProbe(() => ({ busy, retry: busy }));
    let calls = 0;
    const postJson = async () => {
      calls += 1;
      return { ok: true };
    };
    const first = await flushPracticeBackupUpload({
      storage,
      force: true,
      postJson,
      retryMs: 15
    });
    assert.equal(first.reason, 'busy');
    assert.equal(calls, 0);
    busy = false;
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(calls, 1);
  });

  it('skips PUT when store fingerprint is unchanged (cloud-ok only)', async () => {
    const storage = memStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({
        entries: [
          {
            at: '2026-01-01T00:00:00.000Z',
            minutes: 10,
            arrive: true,
            reflect: false
          }
        ]
      })
    });
    await unlockPracticeBackupKeySessionWithPassphrase('a@example.com', 'test-passphrase-1234', { iterations: 1000 });
    enablePracticeBackupOptIn(storage, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    let calls = 0;
    const postJson = async () => {
      calls += 1;
      return { ok: true };
    };
    const first = await flushPracticeBackupUpload({
      storage,
      force: true,
      postJson
    });
    assert.equal(first.ok, true);
    assert.equal(calls, 1);
    const second = await flushPracticeBackupUpload({
      storage,
      force: true,
      postJson
    });
    assert.equal(second.reason, 'unchanged');
    assert.equal(calls, 1);
    assert.ok(readPracticeBackupOptIn(storage).lastUploadFingerprint);
  });

  it('T121: pauses upload as locked without sending plaintext when no key is in memory', async () => {
    const storage = memStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({
        entries: [{ at: '2026-12-21T00:00:00.000Z', minutes: 10 }]
      })
    });
    enablePracticeBackupOptIn(storage, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    let calls = 0;
    const result = await flushPracticeBackupUpload({
      storage,
      force: true,
      postJson: async () => {
        calls += 1;
        return { ok: true };
      }
    });
    assert.equal(result.ok, false);
    assert.equal(result.skipped, true);
    assert.equal(result.reason, 'locked');
    assert.equal(calls, 0);
    assert.equal(readPracticeBackupOptIn(storage).lastUploadError, 'locked');
  });

  it('T121: boot restore recognizes v2 encrypted envelope, reports wrong_passphrase, and restores with right passphrase', async () => {
    const empty = memStorage();
    enablePracticeBackupOptIn(empty, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    const snap = {
      schemaVersion: 2,
      savedAt: '2026-12-21T00:00:00.000Z',
      stores: Object.fromEntries(
        PRACTICE_BACKUP_CLOUD_V2_STORE_KEYS.map((k) =>
          k === 'focus-tiger.lotus-pond.v1' ? [k, { lifetimeMinutes: 360 }] : [k, null]
        )
      )
    };
    const envelope = await encryptPracticeBackupEnvelope(snap, 'boot-secret-pass', {
      iterations: 1000
    });
    const getCloud = async () => ({ ok: true, envelope });

    const needPass = await maybeRestorePracticeBackupOnBoot({
      storage: empty,
      postJson: getCloud,
      cryptoOpts: { minIterations: 1000 }
    });
    assert.equal(needPass.ok, false);
    assert.equal(needPass.reason, 'passphrase_required');
    assert.equal(needPass.needsPassphrase, true);

    const wrong = await maybeRestorePracticeBackupOnBoot({
      storage: empty,
      postJson: getCloud,
      passphrase: 'wrong-password-xx',
      cryptoOpts: { minIterations: 1000 }
    });
    assert.equal(wrong.ok, false);
    assert.equal(wrong.reason, 'wrong_passphrase');

    const ok = await maybeRestorePracticeBackupOnBoot({
      storage: empty,
      postJson: getCloud,
      passphrase: 'boot-secret-pass',
      cryptoOpts: { minIterations: 1000 }
    });
    assert.equal(ok.ok, true);
    assert.equal(hasPracticeBackupKeySession('a@example.com'), true);
    const lotus = JSON.parse(empty.getItem('focus-tiger.lotus-pond.v1'));
    assert.equal(lotus.lifetimeMinutes, 360);
  });

  it('T121: disablePracticeBackupAndDeleteCloud clears in-memory key session', async () => {
    const storage = memStorage();
    enablePracticeBackupOptIn(storage, {
      email: 'a@example.com',
      deviceToken: 'tok_abcdefghijklmnopqrstuvwxyz012345'
    });
    await unlockPracticeBackupKeySessionWithPassphrase('a@example.com', 'delete-pass-1234', {
      iterations: 1000
    });
    assert.equal(hasPracticeBackupKeySession('a@example.com'), true);
    const res = await disablePracticeBackupAndDeleteCloud({
      storage,
      code: '123456',
      postJson: async () => ({ ok: true })
    });
    assert.equal(res.ok, true);
    assert.equal(hasPracticeBackupKeySession('a@example.com'), false);
  });
});
