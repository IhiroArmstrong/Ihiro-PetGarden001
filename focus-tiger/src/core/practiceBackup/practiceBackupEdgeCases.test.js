/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Practice-backup restore / upload edge cases: gentle controlled failure
// reasons (no raw DOMException / OperationError / HTTP status / stack leak)
// and atomic rollback with zero local-data pollution on mid-restore failures.

import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';

import {
  disablePracticeBackupAndDeleteCloud,
  enablePracticeBackupOptIn,
  flushPracticeBackupUpload,
  maybeRestorePracticeBackupOnBoot,
  pullAndMergePracticeBackup,
  resetPracticeBackupSyncForTests
} from './practiceBackupSync.js';
import { readPracticeBackupOptIn } from './practiceBackupOptIn.js';
import { encryptPracticeBackupEnvelope } from './practiceBackupCryptoEnvelope.js';
import { unlockPracticeBackupKeySessionWithPassphrase } from './practiceBackupKeySession.js';
import {
  serializePracticeBackupCloudSnapshot,
  serializePracticeBackupSnapshot
} from './practiceBackupSnapshot.js';
import {
  importPracticeSnapshotAtomic,
  validatePracticeImportPayload
} from './practiceBackupLocalIo.js';
import { setPracticeBackupCloudEnabledForTests } from './practiceBackupCloudEnabled.js';
import {
  gentlePracticeBackupCloudFailureReason,
  gentlePracticeBackupStorageFailureReason
} from './practiceBackupGentleErrors.js';

const JOURNEY_KEY = 'focus-tiger.journey-log.v1';
const DAYS_KEY = 'focus-tiger.practice-days.v1';
const EMAIL = 'a@example.com';
const TOKEN = 'tok_abcdefghijklmnopqrstuvwxyz012345';
const PASS = 'correct-passphrase-123';

const RAW_LEAK_RE =
  /DOMException|OperationError|QuotaExceeded|SecurityError|HTTP\s*\d|\b5\d\d\b|Failed to fetch|AbortError|stack|<!DOCTYPE|<html|at\s+\w+\s+\(/i;

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    dump: () => JSON.stringify([...map.entries()].sort())
  };
}

function consented(initial = {}) {
  const storage = memStorage(initial);
  enablePracticeBackupOptIn(storage, { email: EMAIL, deviceToken: TOKEN });
  return storage;
}

function cloudSnapshotWith(entries) {
  const src = memStorage({
    [JOURNEY_KEY]: JSON.stringify({ entries })
  });
  return serializePracticeBackupCloudSnapshot(src);
}

function httpError(status, message, body = null) {
  const err = new Error(message ?? `HTTP ${status}`);
  err.status = status;
  err.body = body;
  return err;
}

function assertGentle(result, label) {
  assert.equal(result.ok, false, label);
  assert.equal(typeof result.reason, 'string', label);
  assert.match(result.reason, /^[a-z][a-z0-9_]*$/, `${label}: reason ${result.reason}`);
  assert.doesNotMatch(result.reason, RAW_LEAK_RE, `${label}: raw leak ${result.reason}`);
  assert.equal('stack' in result, false, label);
}

describe('practice backup edge cases · gentle cloud failure reasons', () => {
  beforeEach(() => {
    resetPracticeBackupSyncForTests();
    setPracticeBackupCloudEnabledForTests(true);
  });

  const failures = [
    ['offline TypeError', () => new TypeError('Failed to fetch')],
    ['AbortError timeout', () => Object.assign(new Error('This operation was aborted'), { name: 'AbortError' })],
    ['client timeout', () => httpError(408, 'timeout')],
    ['HTTP 500', () => httpError(500)],
    ['HTTP 502 HTML body', () => httpError(502, 'HTTP 502', '<!DOCTYPE html><html>Bad gateway</html>')],
    ['HTTP 503', () => httpError(503, '<html>Service Unavailable</html>')],
    ['HTTP 504', () => httpError(504)],
    ['HTTP 401', () => httpError(401, 'unauthorized: token abc')],
    ['IPC detail with status', () => httpError(502, 'HTTP 502')],
    ['non-error throw', () => 'boom']
  ];

  for (const [label, makeErr] of failures) {
    it(`pullAndMerge maps ${label} to a controlled reason and leaves local data untouched`, async () => {
      const storage = consented({
        [JOURNEY_KEY]: JSON.stringify({ entries: [{ id: 'local-1', minutes: 3 }] }),
        'other.unrelated': 'keep'
      });
      const before = storage.dump();
      const result = await pullAndMergePracticeBackup({
        storage,
        postJson: async () => {
          throw makeErr();
        }
      });
      assertGentle(result, label);
      assert.equal(storage.dump(), before, label);
    });

    it(`boot restore maps ${label} to a controlled reason`, async () => {
      const storage = consented();
      const before = storage.dump();
      const result = await maybeRestorePracticeBackupOnBoot({
        storage,
        postJson: async () => {
          throw makeErr();
        }
      });
      assertGentle(result, label);
      assert.equal(storage.dump(), before, label);
    });

    it(`upload maps ${label} and persists only a controlled lastUploadError`, async () => {
      const storage = consented({
        [JOURNEY_KEY]: JSON.stringify({ entries: [{ id: 'local-1', minutes: 3 }] })
      });
      await unlockPracticeBackupKeySessionWithPassphrase(EMAIL, PASS, { iterations: 1000 });
      const journeyBefore = storage.getItem(JOURNEY_KEY);
      const result = await flushPracticeBackupUpload({
        storage,
        force: true,
        postJson: async () => {
          throw makeErr();
        }
      });
      assertGentle(result, label);
      const persisted = readPracticeBackupOptIn(storage).lastUploadError;
      assert.equal(typeof persisted, 'string', label);
      assert.match(persisted, /^[a-z][a-z0-9_]*$/, `${label}: persisted ${persisted}`);
      assert.doesNotMatch(persisted, RAW_LEAK_RE, label);
      assert.equal(storage.getItem(JOURNEY_KEY), journeyBefore, label);
    });

    it(`delete maps ${label} to a controlled reason`, async () => {
      const storage = consented();
      const result = await disablePracticeBackupAndDeleteCloud({
        storage,
        code: '123456',
        postJson: async () => {
          throw makeErr();
        }
      });
      assertGentle(result, label);
    });
  }

  it('classifies network, timeout and 5xx distinctly', () => {
    assert.equal(gentlePracticeBackupCloudFailureReason(new TypeError('Failed to fetch')), 'network');
    assert.equal(
      gentlePracticeBackupCloudFailureReason(Object.assign(new Error('x'), { name: 'AbortError' })),
      'timeout'
    );
    assert.equal(gentlePracticeBackupCloudFailureReason(httpError(503)), 'cloud_unavailable');
    assert.equal(gentlePracticeBackupCloudFailureReason(httpError(403)), 'cloud_rejected');
    assert.equal(gentlePracticeBackupCloudFailureReason(new Error('network')), 'network');
    assert.equal(
      gentlePracticeBackupCloudFailureReason(
        Object.assign(new Error('HTTP 410'), {
          status: 410,
          body: { error: 'practice_backup_disabled' }
        })
      ),
      'practice_backup_disabled'
    );
    const dom = new DOMException('The operation failed for an operation-specific reason', 'OperationError');
    assert.doesNotMatch(gentlePracticeBackupCloudFailureReason(dom), RAW_LEAK_RE);
    assert.equal(gentlePracticeBackupStorageFailureReason(new DOMException('quota', 'QuotaExceededError')), 'storage_full');
    assert.equal(gentlePracticeBackupStorageFailureReason(new Error('quota')), 'storage_full');
    assert.equal(gentlePracticeBackupStorageFailureReason(new Error('disk_full')), 'disk_full');
  });
});

describe('practice backup edge cases · decrypt / payload boundaries leave local data untouched', () => {
  beforeEach(() => {
    resetPracticeBackupSyncForTests();
    setPracticeBackupCloudEnabledForTests(true);
  });

  async function encryptedCloud() {
    return encryptPracticeBackupEnvelope(
      cloudSnapshotWith([{ id: 'cloud-1', at: '2026-01-02T00:00:00.000Z', minutes: 2 }]),
      PASS,
      { iterations: 1000 }
    );
  }

  it('wrong passphrase returns wrong_passphrase without DOMException / OperationError leak', async () => {
    const storage = consented({
      [JOURNEY_KEY]: JSON.stringify({ entries: [{ id: 'local-1', minutes: 3 }] })
    });
    const before = storage.dump();
    const envelope = await encryptedCloud();
    const result = await pullAndMergePracticeBackup({
      storage,
      envelope,
      passphrase: 'wrong-passphrase-xyz',
      cryptoOpts: { minIterations: 1000 }
    });
    assert.equal(result.reason, 'wrong_passphrase');
    assertGentle(result, 'wrong passphrase');
    assert.equal(storage.dump(), before);
  });

  it('corrupted / truncated ciphertext returns a controlled reason', async () => {
    const envelope = await encryptedCloud();
    const flip = envelope.ct.slice(0, -4) + (envelope.ct.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    const cases = [
      ['flipped ct', { ...envelope, ct: flip }],
      ['truncated ct', { ...envelope, ct: envelope.ct.slice(0, 10) }],
      ['bad base64 ct', { ...envelope, ct: '!!!not base64!!!' }],
      ['bad iv', { ...envelope, iv: 'zz' }],
      ['missing ct', (() => { const e = { ...envelope }; delete e.ct; return e; })()]
    ];
    for (const [label, env] of cases) {
      const storage = consented({
        [JOURNEY_KEY]: JSON.stringify({ entries: [{ id: 'local-1', minutes: 3 }] })
      });
      const before = storage.dump();
      const result = await pullAndMergePracticeBackup({
        storage,
        envelope: env,
        passphrase: PASS,
        cryptoOpts: { minIterations: 1000 }
      });
      assertGentle(result, label);
      assert.equal(storage.dump(), before, label);
    }
  });

  it('unsupported envelope version is rejected with a controlled reason', async () => {
    const envelope = await encryptedCloud();
    const storage = consented({
      [JOURNEY_KEY]: JSON.stringify({ entries: [{ id: 'local-1', minutes: 3 }] })
    });
    const before = storage.dump();
    // v3 envelope is not recognized as v2 → treated as plain snapshot → parse fails.
    const result = await pullAndMergePracticeBackup({
      storage,
      postJson: async () => ({ ok: true, envelope: { ...envelope, v: 3 } }),
      passphrase: PASS
    });
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'unsupported_version');
    assertGentle(result, 'future envelope');
    assert.equal(storage.dump(), before);

    const direct = await pullAndMergePracticeBackup({
      storage,
      envelope: { ...envelope, v: 99 },
      passphrase: PASS
    });
    assert.equal(direct.ok, false);
    assert.equal(direct.reason, 'unsupported_version');
    assertGentle(direct, 'future envelope direct');
    assert.equal(storage.dump(), before);
  });

  it('future snapshot schema, malformed and empty cloud payloads are rejected without writes', async () => {
    const good = cloudSnapshotWith([{ id: 'cloud-1', minutes: 2 }]);
    const payloads = [
      ['future schema', { ok: true, snapshot: { ...good, schemaVersion: 999 } }],
      ['empty object snapshot', { ok: true, snapshot: {} }],
      ['stores array', { ok: true, snapshot: { ...good, stores: [] } }],
      ['stores missing', { ok: true, snapshot: { ...good, stores: undefined } }],
      ['non-object body string', 'not json'],
      ['null body', null],
      ['truncated envelope object', { ok: true, envelope: { v: 2, ct: 'abc' } }]
    ];
    for (const [label, body] of payloads) {
      const storage = consented({
        [JOURNEY_KEY]: JSON.stringify({ entries: [{ id: 'local-1', minutes: 3 }] })
      });
      const before = storage.dump();
      const result = await pullAndMergePracticeBackup({ storage, postJson: async () => body, passphrase: PASS });
      if (!result.ok) assertGentle(result, label);
      assert.equal(storage.dump(), before, label);

      const empty = consented();
      const emptyBefore = empty.dump();
      const boot = await maybeRestorePracticeBackupOnBoot({ storage: empty, postJson: async () => body, passphrase: PASS });
      if (!boot.ok) assertGentle(boot, 'boot ' + label);
      assert.equal(empty.dump(), emptyBefore, 'boot ' + label);
    }
  });

  it('prototype-pollution keys in a cloud snapshot never pollute Object.prototype', async () => {
    const good = cloudSnapshotWith([{ id: 'cloud-1', minutes: 2 }]);
    const json = JSON.stringify({ ok: true, snapshot: good }).replace(
      `"${JOURNEY_KEY}":{`,
      `"${JOURNEY_KEY}":{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},`
    );
    const body = JSON.parse(json);
    const storage = consented({
      [JOURNEY_KEY]: JSON.stringify({ entries: [{ id: 'local-1', minutes: 3 }] })
    });
    await pullAndMergePracticeBackup({ storage, postJson: async () => body });
    assert.equal({}.polluted, undefined);
    assert.equal(Object.prototype.polluted, undefined);
  });
});

describe('practice backup edge cases · local import boundaries', () => {
  it('empty / truncated / non-object import payloads are rejected with message keys', () => {
    for (const raw of ['', '   ', '{', '{}', 'null', '[]', JSON.stringify({ stores: {} })]) {
      const r = validatePracticeImportPayload(raw);
      assert.equal(r.ok, false, JSON.stringify(raw));
      assert.match(r.reason, /^[a-z][a-z0-9_-]*$/, r.reason);
      assert.match(r.messageKey, /^LOCAL_DATA_IMPORT_ERR_/, r.messageKey);
    }
  });

  it('mid-import QuotaExceededError rolls back exactly and reports storage_full', async () => {
    const storage = memStorage({
      [JOURNEY_KEY]: JSON.stringify({ entries: [{ id: 'local-1', minutes: 5 }] }),
      [DAYS_KEY]: JSON.stringify({ days: [{ date: '2026-01-01', totalMinutes: 25 }] }),
      'other.unrelated': 'keep-me'
    });
    const snapshot = serializePracticeBackupSnapshot(storage);
    snapshot.stores[JOURNEY_KEY] = { entries: [{ id: 'new-1', minutes: 50 }] };
    snapshot.stores[DAYS_KEY] = { days: [{ date: '2026-02-01', totalMinutes: 99 }] };
    snapshot.stores['focus-tiger.lotus-pond.v1'] = { lifetimeMinutes: 77 };
    const before = storage.dump();
    const originalSet = storage.setItem.bind(storage);
    let writes = 0;
    storage.setItem = (k, v) => {
      writes += 1;
      if (writes === 3) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      originalSet(k, v);
    };
    const failed = await importPracticeSnapshotAtomic(storage, snapshot);
    storage.setItem = originalSet;
    assert.equal(failed.ok, false);
    assert.equal(failed.reason, 'storage_full');
    assert.doesNotMatch(failed.reason, RAW_LEAK_RE);
    assert.equal(storage.dump(), before);
  });

  it('SecurityError mid-import reports storage_unavailable and keeps prior data', async () => {
    const storage = memStorage({
      [JOURNEY_KEY]: JSON.stringify({ entries: [{ id: 'local-1', minutes: 5 }] })
    });
    const snapshot = serializePracticeBackupSnapshot(storage);
    snapshot.stores[DAYS_KEY] = { days: [{ date: '2026-02-01', totalMinutes: 9 }] };
    const before = storage.dump();
    const originalSet = storage.setItem.bind(storage);
    storage.setItem = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    const failed = await importPracticeSnapshotAtomic(storage, snapshot);
    storage.setItem = originalSet;
    assert.equal(failed.ok, false);
    assert.equal(failed.reason, 'storage_unavailable');
    assert.equal(storage.dump(), before);
  });
});

describe('practice backup edge cases · cloud restore atomic rollback', () => {
  beforeEach(() => {
    resetPracticeBackupSyncForTests();
    setPracticeBackupCloudEnabledForTests(true);
  });

  function quotaOnNthSet(storage, n) {
    const originalSet = storage.setItem.bind(storage);
    let writes = 0;
    storage.setItem = (k, v) => {
      writes += 1;
      if (writes === n) {
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      }
      originalSet(k, v);
    };
    return () => {
      storage.setItem = originalSet;
    };
  }

  function multiStoreCloud() {
    const src = memStorage({
      [JOURNEY_KEY]: JSON.stringify({
        entries: [{ id: 'cloud-1', at: '2026-01-02T00:00:00.000Z', minutes: 20, arrive: true, reflect: false }]
      }),
      [DAYS_KEY]: JSON.stringify({ days: [{ date: '2026-01-02', totalMinutes: 20 }] }),
      'focus-tiger.lotus-pond.v1': JSON.stringify({ lifetimeMinutes: 300 }),
      'focus-tiger.reflections.v1': JSON.stringify([{ id: 'r1', text: 'cloud' }])
    });
    return serializePracticeBackupCloudSnapshot(src);
  }

  for (const n of [1, 2, 3]) {
    it(`pullAndMerge: QuotaExceededError on cloud write #${n} restores the exact prior localStorage`, async () => {
      const storage = consented({
        [JOURNEY_KEY]: JSON.stringify({
          entries: [{ id: 'local-1', at: '2026-01-01T00:00:00.000Z', minutes: 5, arrive: false, reflect: false }]
        }),
        [DAYS_KEY]: JSON.stringify({ days: [{ date: '2026-01-01', totalMinutes: 5 }] }),
        'other.unrelated': 'keep-me'
      });
      const before = storage.dump();
      const restore = quotaOnNthSet(storage, n);
      const result = await pullAndMergePracticeBackup({
        storage,
        postJson: async () => ({ ok: true, snapshot: multiStoreCloud() })
      });
      restore();
      assert.equal(result.ok, false, 'n=' + n);
      assert.equal(result.reason, 'storage_full', 'n=' + n);
      assert.equal(storage.dump(), before, 'n=' + n);
    });
  }

  it('boot restore: QuotaExceededError mid-write leaves the fresh device exactly as before', async () => {
    const storage = consented();
    const before = storage.dump();
    const restore = quotaOnNthSet(storage, 2);
    const result = await maybeRestorePracticeBackupOnBoot({
      storage,
      postJson: async () => ({ ok: true, snapshot: multiStoreCloud() })
    });
    restore();
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'storage_full');
    assert.equal(storage.dump(), before);
  });

  it('successful cloud merge still works after the atomic wrapper', async () => {
    const storage = consented({
      [JOURNEY_KEY]: JSON.stringify({
        entries: [{ id: 'local-1', at: '2026-01-01T00:00:00.000Z', minutes: 5, arrive: false, reflect: false }]
      })
    });
    const result = await pullAndMergePracticeBackup({
      storage,
      postJson: async () => ({ ok: true, snapshot: multiStoreCloud() })
    });
    assert.equal(result.ok, true);
    assert.ok(storage.getItem('focus-tiger.lotus-pond.v1')?.includes('300'));
  });
});
