/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #642 P2-2: practice-imprint.v1 rides the local backup (schema v12) and the
 * reset whitelist; focus-circle-beside.v1 is reset-only and never exported.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FOCUS_TIGER_LOCAL_STORAGE_KEYS } from '../localStateKeys.js';
import { clearAllFocusTigerUserData } from '../focusTigerUserDataClear.js';
import {
  FOCUS_TIGER_LOCAL_STORAGE_KEY_LITERAL_EXCEPTIONS,
  auditFocusTigerLocalStorageKeyLiterals
} from '../localStateKeyLiteralScan.js';
import {
  PRACTICE_BACKUP_EXPORT_KEYS,
  LOCAL_BACKUP_EXCLUDE_ROWS,
  LOCAL_BACKUP_RESET_ONLY_KEYS,
  isPracticeBackupExportKey,
  listUnclassifiedResetKeys
} from './localBackupStorageRegistry.js';
import {
  PRACTICE_BACKUP_SCHEMA_VERSION,
  PRACTICE_BACKUP_STORE_KEYS,
  isPracticeBackupWhitelistCompletelyEmpty,
  parsePracticeBackupSnapshotClient,
  serializePracticeBackupCloudSnapshot,
  validatePracticeBackupStoreValue
} from './practiceBackupSnapshot.js';
import {
  createPracticeExportPayload,
  importPracticeSnapshotAtomic,
  validatePracticeImportPayload
} from './practiceBackupLocalIo.js';
import {
  PRACTICE_IMPRINT_STORAGE_KEY,
  readPracticeImprintState
} from '../practiceImprint.js';
import { BESIDE_SNAPSHOT_STORAGE_KEY, readBesideSnapshot } from '../focusCircleBeside.js';

const IMPRINT = 'focus-tiger.practice-imprint.v1';
const BESIDE = 'focus-tiger.focus-circle-beside.v1';

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    keys: () => [...map.keys()]
  };
}

const imprintState = {
  awardedIds: ['imprint-minutes-600', 'imprint-minutes-3000'],
  revealedIds: ['imprint-minutes-600'],
  awardedAt: {
    'imprint-minutes-600': '2026-12-01T08:00:00.000Z',
    'imprint-minutes-3000': '2026-12-20T08:00:00.000Z'
  }
};

const besideState = {
  unused: ['ABCD2345', 'EFGH6789'],
  remaining: 3,
  invitedWasHere: false,
  invitedWasHereName: null,
  besideSeatedCount: 1
};

describe('#642 P2-2 backup registry: imprint + beside', () => {
  it('classifies imprint as export and beside as reset-only', () => {
    assert.equal(PRACTICE_IMPRINT_STORAGE_KEY, IMPRINT);
    assert.equal(BESIDE_SNAPSHOT_STORAGE_KEY, BESIDE);
    assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(IMPRINT));
    assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(BESIDE));
    assert.ok(PRACTICE_BACKUP_EXPORT_KEYS.includes(IMPRINT));
    assert.ok(PRACTICE_BACKUP_STORE_KEYS.includes(IMPRINT));
    assert.equal(isPracticeBackupExportKey(IMPRINT), true);
    assert.equal(isPracticeBackupExportKey(BESIDE), false);
    assert.equal(PRACTICE_BACKUP_EXPORT_KEYS.includes(BESIDE), false);
    assert.ok(LOCAL_BACKUP_RESET_ONLY_KEYS.includes(BESIDE));
    assert.ok(LOCAL_BACKUP_EXCLUDE_ROWS.some((row) => row.key === BESIDE));
    assert.equal(LOCAL_BACKUP_EXCLUDE_ROWS.some((row) => row.key === IMPRINT), false);
    assert.deepEqual(listUnclassifiedResetKeys(FOCUS_TIGER_LOCAL_STORAGE_KEYS), []);
    assert.equal(PRACTICE_BACKUP_SCHEMA_VERSION, 12);
  });

  it('removes both keys from the shrink-only literal exception list', () => {
    assert.equal(FOCUS_TIGER_LOCAL_STORAGE_KEY_LITERAL_EXCEPTIONS.includes(IMPRINT), false);
    assert.equal(FOCUS_TIGER_LOCAL_STORAGE_KEY_LITERAL_EXCEPTIONS.includes(BESIDE), false);
    const audit = auditFocusTigerLocalStorageKeyLiterals();
    assert.equal(audit.ok, true, audit.unregistered.join(', '));
  });

  it('roundtrips imprint revealedIds / awardedAt through export and import, without beside codes', async () => {
    const source = memStorage({
      [IMPRINT]: JSON.stringify(imprintState),
      [BESIDE]: JSON.stringify(besideState),
      'focus-tiger.practice-days.v1': JSON.stringify({ days: [{ date: '2026-12-20', totalMinutes: 30 }] })
    });
    const payload = await createPracticeExportPayload(source, () => new Date('2026-12-26T00:00:00Z'));
    assert.equal(payload.snapshot.schemaVersion, 12);
    assert.deepEqual(payload.snapshot.stores[IMPRINT], imprintState);
    assert.equal(Object.prototype.hasOwnProperty.call(payload.snapshot.stores, BESIDE), false);
    assert.equal(payload.json.includes(BESIDE), false);
    assert.equal(payload.json.includes('ABCD2345'), false);

    const cloud = serializePracticeBackupCloudSnapshot(source);
    assert.equal(Object.prototype.hasOwnProperty.call(cloud.stores, IMPRINT), false);
    assert.equal(Object.prototype.hasOwnProperty.call(cloud.stores, BESIDE), false);

    const validated = validatePracticeImportPayload(payload.json);
    assert.equal(validated.ok, true, validated.ok ? '' : validated.reason);

    const target = memStorage({ [BESIDE]: JSON.stringify({ ...besideState, remaining: 1 }) });
    const result = await importPracticeSnapshotAtomic(target, validated.snapshot);
    assert.equal(result.ok, true, result.ok ? '' : result.reason);
    const restored = readPracticeImprintState(target);
    assert.deepEqual(restored.revealedIds, ['imprint-minutes-600']);
    assert.deepEqual([...restored.awardedIds].sort(), [...imprintState.awardedIds].sort());
    assert.deepEqual(restored.awardedAt, imprintState.awardedAt);
    // Beside codes on the target device are untouched by import.
    assert.equal(readBesideSnapshot(target)?.remaining, 1);
  });

  it('still imports a schema v12 backup written before imprint joined the whitelist', async () => {
    const source = memStorage({
      'focus-tiger.practice-days.v1': JSON.stringify({ days: [{ date: '2026-12-20', totalMinutes: 30 }] })
    });
    const current = (await createPracticeExportPayload(source)).snapshot;
    const stores = { ...current.stores };
    delete stores[IMPRINT];
    delete stores['focus-tiger.reflection-moments.v1'];
    delete stores['focus-tiger.quiet-moments.v1'];
    delete stores['focus-tiger.apple-focus.v1'];
    delete stores['focus-tiger.quiet-wisdom-collection.v1'];
    delete stores['focus-tiger.clarity-moments.v1'];
    delete stores['focus-tiger.clarity-moments-prompt-pref.v1'];
    delete stores['focus-tiger.quiet-reflection.v1'];
    delete stores['focus-tiger.daily-noticing.v1'];
    delete stores['focus-tiger.quiet-room-desk-ornaments.v1'];
    delete stores['focus-tiger.work-end-preference.v1'];
    const earlier = { ...current, schemaVersion: 12, stores };
    const validated = validatePracticeImportPayload(JSON.stringify(earlier));
    assert.equal(validated.ok, true, validated.ok ? '' : validated.reason);
    assert.equal(validated.snapshot.schemaVersion, 12);
    assert.equal(validated.snapshot.stores[IMPRINT], null);

    const target = memStorage();
    const result = await importPracticeSnapshotAtomic(target, validated.snapshot);
    assert.equal(result.ok, true, result.ok ? '' : result.reason);
    assert.equal(target.getItem('focus-tiger.practice-days.v1'), source.getItem('focus-tiger.practice-days.v1'));

    // An earlier v12 file that also carries the beside key is still rejected.
    const withBeside = { ...earlier, stores: { ...stores, [BESIDE]: besideState } };
    assert.equal(validatePracticeImportPayload(JSON.stringify(withBeside)).ok, false);
    // An earlier v12 file missing some other key is still rejected.
    const missingOther = { ...stores };
    delete missingOther['focus-tiger.locale.v1'];
    assert.equal(
      validatePracticeImportPayload(JSON.stringify({ ...earlier, stores: missingOther })).ok,
      false
    );
  });

  it('rejects a backup payload that smuggles the beside key, and malformed imprint shapes', async () => {
    const source = memStorage({ [IMPRINT]: JSON.stringify(imprintState) });
    const current = (await createPracticeExportPayload(source)).snapshot;
    const smuggled = {
      ...current,
      stores: { ...current.stores, [BESIDE]: besideState }
    };
    const rejected = validatePracticeImportPayload(JSON.stringify(smuggled));
    assert.equal(rejected.ok, false);

    const parsedSmuggled = parsePracticeBackupSnapshotClient(smuggled);
    assert.equal(parsedSmuggled.ok, false);

    assert.equal(validatePracticeBackupStoreValue(IMPRINT, imprintState), true);
    assert.equal(validatePracticeBackupStoreValue(IMPRINT, null), true);
    assert.equal(validatePracticeBackupStoreValue(IMPRINT, []), false);
    assert.equal(validatePracticeBackupStoreValue(IMPRINT, 'x'), false);
    assert.equal(validatePracticeBackupStoreValue(IMPRINT, { revealedIds: 'bad' }), false);
    assert.equal(validatePracticeBackupStoreValue(IMPRINT, { awardedAt: [] }), false);

    const malformed = {
      ...current,
      stores: { ...current.stores, [IMPRINT]: { revealedIds: 'bad' } }
    };
    assert.equal(validatePracticeImportPayload(JSON.stringify(malformed)).ok, false);
  });

  it('treats a device holding only imprint state as non-empty', () => {
    assert.equal(
      isPracticeBackupWhitelistCompletelyEmpty(memStorage({ [IMPRINT]: JSON.stringify(imprintState) })),
      false
    );
    assert.equal(
      isPracticeBackupWhitelistCompletelyEmpty(
        memStorage({ [IMPRINT]: JSON.stringify({ awardedIds: [], revealedIds: [], awardedAt: {} }) })
      ),
      true
    );
  });

  it('clears both imprint and beside on local data reset', async () => {
    const storage = memStorage({
      [IMPRINT]: JSON.stringify(imprintState),
      [BESIDE]: JSON.stringify(besideState),
      'other.unrelated': 'keep-me'
    });
    const session = memStorage();
    const { clearedLocalKeys } = await clearAllFocusTigerUserData({
      storage,
      sessionStorage: session,
      globalObj: {}
    });
    assert.ok(clearedLocalKeys.includes(IMPRINT));
    assert.ok(clearedLocalKeys.includes(BESIDE));
    assert.equal(storage.getItem(IMPRINT), null);
    assert.equal(storage.getItem(BESIDE), null);
    assert.equal(storage.getItem('other.unrelated'), 'keep-me');
  });
});
