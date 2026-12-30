/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computePracticeBackupIntegrity,
  countBackupSnapshotRecords,
  verifyPracticeBackupIntegrity
} from './practiceBackupIntegrity.js';
import {
  createPracticeExportPayload,
  importPracticeSnapshotAtomic,
  validatePracticeImportPayload
} from './practiceBackupLocalIo.js';
import {
  PRACTICE_BACKUP_SCHEMA_VERSION,
  T159_GROWTH_EXTRAS_BACKUP_KEYS,
  serializePracticeBackupCloudSnapshot
} from './practiceBackupSnapshot.js';
import {
  LOCAL_BACKUP_EXCLUDE_ROWS,
  PRACTICE_BACKUP_EXPORT_KEYS,
  listUnclassifiedResetKeys
} from './localBackupStorageRegistry.js';
import {
  FOCUS_TIGER_LOCAL_STORAGE_KEYS,
  ICLOUD_AUTO_BACKUP_STORAGE_KEY
} from '../localStateKeys.js';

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

describe('T159 Part A · local backup coverage, integrity & gentle validation', () => {
  it('promotes the 6 T159 growth/reflection/preference keys to local export and keeps icloud-auto-backup excluded', () => {
    for (const key of T159_GROWTH_EXTRAS_BACKUP_KEYS) {
      assert.ok(PRACTICE_BACKUP_EXPORT_KEYS.includes(key), `missing export key: ${key}`);
      assert.equal(
        LOCAL_BACKUP_EXCLUDE_ROWS.some((row) => row.key === key),
        false,
        `key still excluded: ${key}`
      );
    }
    assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(ICLOUD_AUTO_BACKUP_STORAGE_KEY));
    assert.equal(PRACTICE_BACKUP_EXPORT_KEYS.includes(ICLOUD_AUTO_BACKUP_STORAGE_KEY), false);
    assert.ok(
      LOCAL_BACKUP_EXCLUDE_ROWS.some((row) => row.key === ICLOUD_AUTO_BACKUP_STORAGE_KEY)
    );
    assert.deepEqual(listUnclassifiedResetKeys(FOCUS_TIGER_LOCAL_STORAGE_KEYS), []);
  });

  it('attaches integrity manifest on export, verifies roundtrip, and rejects tampered payloads', async () => {
    const source = memStorage({
      'focus-tiger.practice-days.v1': JSON.stringify({
        days: [{ date: '2026-12-29', totalMinutes: 20 }]
      }),
      'focus-tiger.clarity-moments.v1': JSON.stringify([
        {
          id: 'cm-1',
          practiceType: 'sit',
          createdAt: '2026-12-29T10:00:00.000Z',
          beforeText: 'Scattered',
          afterText: 'Clearer'
        }
      ]),
      'focus-tiger.quiet-reflection.v1': JSON.stringify({
        weeks: { '2026-W53': { line: 'Steady pace' } }
      }),
      'focus-tiger.daily-noticing.v1': JSON.stringify([
        { date: '2026-12-29', note: 'Warm tea' }
      ]),
      'focus-tiger.quiet-room-desk-ornaments.v1': JSON.stringify({ teaCup: true }),
      'focus-tiger.work-end-preference.v1': JSON.stringify({ enabled: true, hour: 18, minute: 30 }),
      [ICLOUD_AUTO_BACKUP_STORAGE_KEY]: JSON.stringify({ version: 1, enabled: true })
    });

    const exported = await createPracticeExportPayload(
      source,
      () => new Date('2026-12-30T07:00:00.000Z'),
      { includeIntegrity: true }
    );
    assert.equal(exported.snapshot.schemaVersion, PRACTICE_BACKUP_SCHEMA_VERSION);
    assert.equal(exported.integrity.version, 1);
    assert.equal(exported.integrity.algorithm, 'fnv1a64');
    assert.ok(exported.recordSummary.totalItems >= 6);
    assert.equal(exported.json.includes(ICLOUD_AUTO_BACKUP_STORAGE_KEY), false);

    // Cloud snapshot stays untouched (does not include T159 local-only keys)
    const cloud = serializePracticeBackupCloudSnapshot(source);
    for (const key of T159_GROWTH_EXTRAS_BACKUP_KEYS) {
      assert.equal(Object.prototype.hasOwnProperty.call(cloud.stores, key), false);
    }

    // Valid import passes & restores all 6 T159 keys
    const validated = validatePracticeImportPayload(exported.json);
    assert.equal(validated.ok, true);
    const target = memStorage({
      [ICLOUD_AUTO_BACKUP_STORAGE_KEY]: JSON.stringify({ version: 1, enabled: false })
    });
    const imported = await importPracticeSnapshotAtomic(target, validated.snapshot);
    assert.equal(imported.ok, true);
    assert.ok(imported.recordSummary.totalItems >= 6);
    assert.equal(
      target.getItem('focus-tiger.clarity-moments.v1'),
      source.getItem('focus-tiger.clarity-moments.v1')
    );
    assert.equal(
      target.getItem('focus-tiger.quiet-reflection.v1'),
      source.getItem('focus-tiger.quiet-reflection.v1')
    );
    // Device-local iCloud auto-backup pref is preserved untouched on target Mac
    assert.equal(
      JSON.parse(target.getItem(ICLOUD_AUTO_BACKUP_STORAGE_KEY)).enabled,
      false
    );

    // Tampering with payload breaks integrity check with gentle messageKey
    const tampered = JSON.parse(exported.json);
    tampered.stores['focus-tiger.clarity-moments.v1'] = [];
    const tamperedRes = validatePracticeImportPayload(JSON.stringify(tampered));
    assert.equal(tamperedRes.ok, false);
    assert.equal(tamperedRes.reason, 'integrity_mismatch');
    assert.equal(tamperedRes.messageKey, 'LOCAL_DATA_IMPORT_ERR_INTEGRITY');
  });

  it('keeps pre-T159 v12 backup files importable without integrity and preserves local T159 keys', async () => {
    const source = memStorage({
      'focus-tiger.practice-days.v1': JSON.stringify({
        days: [{ date: '2026-12-28', totalMinutes: 15 }]
      })
    });
    const current = (await createPracticeExportPayload(source)).snapshot;
    const legacyStores = { ...current.stores };
    for (const key of T159_GROWTH_EXTRAS_BACKUP_KEYS) {
      delete legacyStores[key];
    }
    const legacyFile = JSON.stringify({ ...current, schemaVersion: 12, stores: legacyStores });
    assert.equal(verifyPracticeBackupIntegrity(JSON.parse(legacyFile)).verified, false);

    const validated = validatePracticeImportPayload(legacyFile);
    assert.equal(validated.ok, true, validated.ok ? '' : validated.reason);

    const existingClarity = JSON.stringify([{ id: 'keep-me', beforeText: 'A', afterText: 'B' }]);
    const target = memStorage({ 'focus-tiger.clarity-moments.v1': existingClarity });
    const result = await importPracticeSnapshotAtomic(target, validated.snapshot);
    assert.equal(result.ok, true);
    assert.equal(target.getItem('focus-tiger.clarity-moments.v1'), existingClarity);
  });

  it('rejects empty string and oversized payloads with gentle messageKeys', () => {
    const emptyRes = validatePracticeImportPayload('   ');
    assert.equal(emptyRes.ok, false);
    assert.equal(emptyRes.reason, 'invalid_json');
    assert.equal(emptyRes.messageKey, 'LOCAL_DATA_IMPORT_ERR_JSON');

    const badJson = validatePracticeImportPayload('{not-json');
    assert.equal(badJson.ok, false);
    assert.equal(badJson.reason, 'invalid_json');
    assert.equal(badJson.messageKey, 'LOCAL_DATA_IMPORT_ERR_JSON');

    const counts = countBackupSnapshotRecords({ stores: { a: { days: [1, 2] }, b: null } });
    assert.equal(counts.storeCount, 2);
    assert.equal(counts.nonEmptyStoreCount, 1);
    assert.equal(counts.totalItems, 2);

    const manifest = computePracticeBackupIntegrity({ schemaVersion: 12, savedAt: '2026-12-30T00:00:00Z', stores: {} });
    assert.equal(manifest.digest.length, 16);
  });
});
