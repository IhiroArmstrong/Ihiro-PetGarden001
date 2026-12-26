/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Renderer practice-backup import / snapshot boundary guard (offline, pure logic).
// Covers malformed payloads, version edges, prototype-pollution keys, quota rollback,
// and the local-data emptiness gate that drives the overwrite confirmation.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  comparePracticeImportCounts,
  createPracticeExportPayload,
  hasLocalPracticeData,
  importHasDataLossRisk,
  importPracticeSnapshotAtomic,
  readLocalStoreCount,
  validatePracticeImportPayload
} from './practiceBackupLocalIo.js';
import {
  PRACTICE_BACKUP_SCHEMA_VERSION,
  PRACTICE_BACKUP_STORE_KEYS,
  isPracticeBackupStoreEmpty,
  isPracticeBackupWhitelistCompletelyEmpty,
  parsePracticeBackupSnapshotClient,
  serializePracticeBackupSnapshot
} from './practiceBackupSnapshot.js';
import {
  CUSTOM_RITUAL_STORAGE_KEY,
  createCustomRitual
} from '../customRitual/customRitualStore.js';

const DAYS_KEY = 'focus-tiger.practice-days.v1';
const INBOX_KEY = 'focus-tiger.in-app-notifications.v1';
const LAST_HOME_KEY = 'focus-tiger.last-home-practice.v1';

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

function throwingStorage(name) {
  const boom = () => {
    throw new DOMException('blocked', name);
  };
  return { getItem: boom, setItem: boom, removeItem: boom };
}

/** Storage with a total character budget, like a real localStorage quota. */
function quotaStorage(initial, limit) {
  const map = new Map(Object.entries(initial));
  const size = () => [...map].reduce((s, [k, v]) => s + k.length + v.length, 0);
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    removeItem: (k) => {
      map.delete(k);
    },
    setItem: (k, v) => {
      const next = String(v);
      const prev = map.get(k);
      map.set(k, next);
      if (size() > limit) {
        if (prev === undefined) map.delete(k);
        else map.set(k, prev);
        throw new DOMException('quota', 'QuotaExceededError');
      }
    },
    dump: () => JSON.stringify([...map.entries()].sort())
  };
}

function emptySnapshot() {
  return serializePracticeBackupSnapshot(memStorage());
}

function withCustomRitual() {
  const s = memStorage();
  const created = createCustomRitual(
    { title: 'Mine', locale: 'en', steps: [{ kind: 'prompt', text: 'Hi' }] },
    s
  );
  assert.equal(created.ok, true);
  return s;
}

describe('validatePracticeImportPayload boundaries', () => {
  it('rejects truncated / non-object / bad-version payloads without throwing', () => {
    const base = emptySnapshot();
    const text = JSON.stringify(base);
    const cases = [
      [text.slice(0, 40), 'invalid_json'],
      ['', 'invalid_json'],
      ['null', 'not_object'],
      ['123', 'not_object'],
      ['"str"', 'not_object'],
      ['[]', 'missing_version'],
      [JSON.stringify({ ...base, schemaVersion: '12' }), 'missing_version'],
      [JSON.stringify({ ...base, schemaVersion: 0 }), 'no_migration_0_to_1'],
      [JSON.stringify({ ...base, schemaVersion: -3 }), 'no_migration_-3_to_-2'],
      [JSON.stringify({ ...base, schemaVersion: 1.5 }), 'no_migration_1.5_to_2.5'],
      [{ ...base, schemaVersion: Number.NaN }, 'schema'],
      [{ ...base, schemaVersion: Number.POSITIVE_INFINITY }, 'version_too_new'],
      [{ ...base, schemaVersion: PRACTICE_BACKUP_SCHEMA_VERSION + 1 }, 'version_too_new'],
      [{ ...base, stores: [] }, 'stores'],
      [{ ...base, stores: null }, 'stores'],
      [{ ...base, savedAt: '' }, 'savedAt']
    ];
    for (const [raw, reason] of cases) {
      let result;
      assert.doesNotThrow(() => {
        result = validatePracticeImportPayload(raw);
      }, String(reason));
      assert.equal(result.ok, false, String(reason));
      assert.equal(result.reason, reason);
      assert.equal(typeof result.messageKey, 'string');
    }
    assert.equal(validatePracticeImportPayload(text).ok, true);
  });

  it('strips __proto__ / constructor / prototype inside store values (current and legacy v1)', () => {
    const base = emptySnapshot();
    const evil = JSON.parse(JSON.stringify(base));
    const protoObj = () =>
      JSON.parse(
        '{"__proto__":{"polluted":2},"constructor":{"prototype":{"polluted":3}},"prototype":{"x":1},"keep":1}'
      );
    for (const k of Object.keys(evil.stores)) {
      if (
        k === 'focus-tiger.locale.v1' ||
        k === 'focus-tiger.companion-mode.v1' ||
        k === 'focus-tiger.presence-freetext-l3-consent.v1'
      ) {
        evil.stores[k] = k === 'focus-tiger.presence-freetext-l3-consent.v1' ? 'granted' : 'en';
      } else if (
        k === 'focus-tiger.reflections.v1' ||
        k === 'focus-tiger.intentions.v1' ||
        k === 'focus-tiger.focus-circle-witness-responded.v1'
      ) {
        evil.stores[k] = [protoObj()];
      } else if (
        k === 'focus-tiger.journey-log.v1' ||
        k === 'focus-tiger.ritual-completions.v1' ||
        k === 'focus-tiger.presence-signals.v1'
      ) {
        evil.stores[k] = Object.assign(protoObj(), { entries: [] });
      } else if (k === 'focus-tiger.practice-days.v1') {
        evil.stores[k] = Object.assign(protoObj(), { days: [] });
      } else if (k === 'focus-tiger.milestone-glow.v1') {
        evil.stores[k] = Object.assign(protoObj(), { records: [] });
      } else if (k === CUSTOM_RITUAL_STORAGE_KEY) {
        evil.stores[k] = Object.assign(protoObj(), { schemaVersion: 1, rituals: [] });
      } else {
        evil.stores[k] = protoObj();
      }
    }
    const r = validatePracticeImportPayload(JSON.stringify(evil));
    assert.equal(r.ok, true);
    const dumped = JSON.stringify(r.snapshot.stores);
    assert.equal(dumped.includes('__proto__'), false);
    assert.equal(dumped.includes('"constructor"'), false);
    assert.equal(dumped.includes('"prototype"'), false);
    assert.equal({}.polluted, undefined);

    const stores = {};
    for (const k of PRACTICE_BACKUP_STORE_KEYS) stores[k] = null;
    // v1 payload: only v1 keys are read, pollution keys inside values still stripped after migration
    const v1 = JSON.parse(
      JSON.stringify({ schemaVersion: 1, savedAt: base.savedAt, stores })
    );
    const firstV1 = Object.keys(v1.stores)[0];
    v1.stores[firstV1] = JSON.parse('{"__proto__":{"polluted":9},"entries":[],"a":1}');
    const r2 = validatePracticeImportPayload(JSON.stringify(v1));
    assert.equal(r2.ok, true);
    assert.equal(r2.snapshot.schemaVersion, PRACTICE_BACKUP_SCHEMA_VERSION);
    assert.equal(JSON.stringify(r2.snapshot.stores).includes('__proto__'), false);
    assert.equal({}.polluted, undefined);
  });

  it('rejects __proto__ as an extra top-level store key instead of adopting it', () => {
    const base = emptySnapshot();
    const evil = JSON.parse(
      JSON.stringify(base).replace('"stores":{', '"stores":{"__proto__":{"polluted":1},')
    );
    const r = parsePracticeBackupSnapshotClient(evil);
    assert.equal(r.ok, false);
    assert.equal({}.polluted, undefined);
  });
});

describe('importPracticeSnapshotAtomic boundaries', () => {
  it('returns no_storage for missing storage', async () => {
    const r = await importPracticeSnapshotAtomic(null, emptySnapshot());
    assert.deepEqual(r, { ok: false, reason: 'no_storage' });
  });

  it('reports failure (no uncaught throw) when storage throws SecurityError', async () => {
    const r = await importPracticeSnapshotAtomic(
      throwingStorage('SecurityError'),
      emptySnapshot()
    );
    assert.equal(r.ok, false);
  });

  it('rolls back prior data when quota is exceeded mid-import', async () => {
    const big = emptySnapshot();
    big.stores[DAYS_KEY] = {
      days: Array.from({ length: 90 }, (_, i) => ({ date: '2026-01-01', totalMinutes: i }))
    };
    big.stores['focus-tiger.journey-log.v1'] = {
      entries: Array.from({ length: 300 }, (_, i) => ({ text: 'x'.repeat(50), i }))
    };
    const snapshot = validatePracticeImportPayload(JSON.stringify(big)).snapshot;
    for (const limit of [200, 600, 1500]) {
      const init = {
        [DAYS_KEY]: JSON.stringify({ days: [{ date: '2025-12-01', totalMinutes: 7 }] }),
        'focus-tiger.lotus-pond.v1': '{"lifetimeMinutes":42}',
        'other.unrelated': 'keep-me'
      };
      const q = quotaStorage(init, limit);
      const before = q.dump();
      const r = await importPracticeSnapshotAtomic(q, snapshot);
      assert.equal(r.ok, false, 'limit ' + limit);
      assert.equal(q.dump(), before, 'prior data preserved at limit ' + limit);
    }
    const roomy = quotaStorage({ [DAYS_KEY]: '[]' }, 100000);
    assert.equal((await importPracticeSnapshotAtomic(roomy, snapshot)).ok, true);
  });

  it('does not destroy data before failing on an unvalidated snapshot without stores', async () => {
    const s = memStorage({ [DAYS_KEY]: 'KEEP' });
    await assert.rejects(() => importPracticeSnapshotAtomic(s, { schemaVersion: 12 }));
    assert.equal(s.getItem(DAYS_KEY), 'KEEP');
  });
});

describe('local data emptiness gate (overwrite confirmation)', () => {
  it('recognizes v10-v11 whitelist keys as local data', () => {
    const cases = [
      [CUSTOM_RITUAL_STORAGE_KEY, { schemaVersion: 1, rituals: [{ id: 'a' }] }, false],
      [CUSTOM_RITUAL_STORAGE_KEY, { schemaVersion: 1, rituals: [] }, true],
      [INBOX_KEY, { items: [{ id: 'n1' }] }, false],
      [INBOX_KEY, { items: [] }, true],
      [LAST_HOME_KEY, { kind: 'sit' }, false],
      [LAST_HOME_KEY, { kind: '' }, true]
    ];
    for (const [key, value, empty] of cases) {
      const s = memStorage({ [key]: JSON.stringify(value) });
      assert.equal(isPracticeBackupStoreEmpty(s, key), empty, key + ' ' + JSON.stringify(value));
      assert.equal(isPracticeBackupWhitelistCompletelyEmpty(s), empty);
      assert.equal(hasLocalPracticeData(s), !empty);
    }
  });

  it('requires overwrite confirmation when the only local data is custom rituals', () => {
    const s = withCustomRitual();
    assert.equal(hasLocalPracticeData(s), true);
  });

  it('still treats a fresh device as empty', () => {
    assert.equal(hasLocalPracticeData(memStorage()), false);
    assert.equal(
      hasLocalPracticeData(memStorage({ [CUSTOM_RITUAL_STORAGE_KEY]: '{bad json' })),
      true,
      'unparsable non-empty raw still counts as data'
    );
  });
});

describe('count / export helpers tolerate corrupt or blocked storage', () => {
  it('does not throw on corrupt JSON, SecurityError storage, or null storage', async () => {
    const snap = emptySnapshot();
    const bad = memStorage({ [DAYS_KEY]: '{bad', 'focus-tiger.lotus-pond.v1': '[]' });
    assert.doesNotThrow(() => comparePracticeImportCounts(bad, snap));
    assert.doesNotThrow(() => importHasDataLossRisk(bad, snap));
    assert.equal(Number.isFinite(readLocalStoreCount(bad, DAYS_KEY)), true);
    const sec = throwingStorage('SecurityError');
    assert.equal(readLocalStoreCount(sec, DAYS_KEY), 0);
    assert.doesNotThrow(() => comparePracticeImportCounts(sec, snap));
    assert.doesNotThrow(() => comparePracticeImportCounts(null, snap));
    assert.equal(hasLocalPracticeData(sec), false);
    await assert.doesNotReject(() => createPracticeExportPayload(null));
    await assert.doesNotReject(() => createPracticeExportPayload(sec));
  });
});
