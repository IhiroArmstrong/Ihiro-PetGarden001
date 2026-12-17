/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { FOCUS_TIGER_LOCAL_STORAGE_KEYS } from '../localStateKeys.js';
import {
  PRACTICE_BACKUP_EXPORT_KEYS,
  LOCAL_BACKUP_NAMED_EXCLUDE_ROWS
} from '../practiceBackup/localBackupStorageRegistry.js';
import {
  PRACTICE_BACKUP_SCHEMA_VERSION,
  serializePracticeBackupSnapshot,
  writePracticeBackupStoresRaw
} from '../practiceBackup/practiceBackupSnapshot.js';
import { migrateAndNormalizeLibrary } from './customRitualSchema.js';
import {
  backupPayloadContainsUserAudioBytes,
  resolveCustomRitualAmbientForPlay,
  sanitizeCustomRitualLibraryForBackup
} from './customRitualBackup.js';
import { CUSTOM_RITUAL_STORAGE_KEY } from './customRitualStore.js';

function mem(initial = {}) {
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

test('reset whitelist and backup export include custom-rituals.v1', () => {
  assert.equal(
    FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(CUSTOM_RITUAL_STORAGE_KEY),
    true
  );
  assert.equal(
    PRACTICE_BACKUP_EXPORT_KEYS.includes(CUSTOM_RITUAL_STORAGE_KEY),
    true
  );
  assert.equal(
    LOCAL_BACKUP_NAMED_EXCLUDE_ROWS.some(
      (row) => row.key === CUSTOM_RITUAL_STORAGE_KEY
    ),
    false
  );
  assert.equal(PRACTICE_BACKUP_SCHEMA_VERSION, 11);
});

test('export snapshot keeps ritual JSON and official soundId, strips user audio bytes', () => {
  const storage = mem({
    [CUSTOM_RITUAL_STORAGE_KEY]: JSON.stringify({
      schemaVersion: 1,
      rituals: [
        {
          id: 'crt_user_desk',
          title: 'Desk',
          locale: 'en',
          origin: 'user',
          createdAt: '2026-12-17T00:00:00.000Z',
          updatedAt: '2026-12-17T00:00:00.000Z',
          ambientSoundId: 'rain',
          audioBytes: 'AAAABBBB',
          steps: [{ kind: 'bell', role: 'open' }]
        },
        {
          id: 'crt_user_upload',
          title: 'Upload',
          locale: 'en',
          origin: 'user',
          createdAt: '2026-12-17T00:00:00.000Z',
          updatedAt: '2026-12-17T00:00:00.000Z',
          ambientSoundId: 'user-abc',
          audioData: 'data:audio/mpeg;base64,AAAA',
          steps: [{ kind: 'prompt', text: 'Breathe.' }]
        }
      ]
    })
  });
  const snap = serializePracticeBackupSnapshot(storage);
  assert.ok(snap.stores[CUSTOM_RITUAL_STORAGE_KEY]);
  assert.equal('focus-tiger.ritual-recipe.v1' in snap.stores, false);
  const library = snap.stores[CUSTOM_RITUAL_STORAGE_KEY];
  assert.equal(library.rituals[0].ambientSoundId, 'rain');
  assert.equal(library.rituals[1].ambientSoundId, 'user-abc');
  assert.equal(backupPayloadContainsUserAudioBytes(library), false);
  assert.equal(library.rituals[0].audioBytes, undefined);
  assert.equal(library.rituals[1].audioData, undefined);
});

test('restore with missing user-* audio mutes without throwing', () => {
  const restored = sanitizeCustomRitualLibraryForBackup({
    schemaVersion: 1,
    rituals: [
      {
        id: 'crt_user_missing',
        title: 'Missing file',
        locale: 'en',
        origin: 'user',
        createdAt: '2026-12-17T00:00:00.000Z',
        updatedAt: '2026-12-17T00:00:00.000Z',
        ambientSoundId: 'user-gone',
        steps: [{ kind: 'bell', role: 'open' }]
      }
    ]
  });
  const play = resolveCustomRitualAmbientForPlay(
    restored.library.rituals[0].ambientSoundId,
    { userTrackIds: [] }
  );
  assert.equal(play.muted, true);
  assert.equal(play.playId, null);
  assert.doesNotThrow(() =>
    resolveCustomRitualAmbientForPlay('user-gone', { userTrackIds: [] })
  );
});

test('unknown kind and fields are dropped on restore without crash', () => {
  const result = migrateAndNormalizeLibrary({
    schemaVersion: 1,
    extra: true,
    rituals: [
      {
        id: 'crt_fwd',
        title: 'Forward',
        locale: 'en',
        origin: 'user',
        mystery: 'nope',
        ambientSoundId: 'rain',
        steps: [
          { kind: 'chips', prompt: 'how are you' },
          { kind: 'ambient', soundId: 'rain' },
          { kind: 'bell', role: 'open' },
          { kind: 'prompt', text: 'Stay.' }
        ]
      }
    ]
  });
  assert.equal(result.ok, true);
  assert.ok(result.warnings.includes('dropped_unknown_step_kind'));
  assert.ok(result.warnings.includes('dropped_ambient_step_kind'));
  assert.equal(result.library.rituals[0].steps.length, 2);
  assert.deepEqual(
    result.library.rituals[0].steps.map((s) => s.kind),
    ['bell', 'prompt']
  );
});

test('writePracticeBackupStoresRaw sanitizes imported custom-rituals', () => {
  const storage = mem();
  const snapshot = {
    schemaVersion: 11,
    savedAt: '2026-12-17T00:00:00.000Z',
    stores: Object.fromEntries(
      PRACTICE_BACKUP_EXPORT_KEYS.map((key) => [key, null])
    )
  };
  snapshot.stores[CUSTOM_RITUAL_STORAGE_KEY] = {
    schemaVersion: 1,
    rituals: [
      {
        id: 'crt_imp',
        title: 'Imported',
        locale: 'en',
        origin: 'user',
        createdAt: '2026-12-17T00:00:00.000Z',
        updatedAt: '2026-12-17T00:00:00.000Z',
        ambientSoundId: 'user-xyz',
        audioBytes: 'SECRET',
        steps: [{ kind: 'prompt', text: 'Hello' }]
      }
    ]
  };
  writePracticeBackupStoresRaw(storage, snapshot);
  const raw = JSON.parse(storage.getItem(CUSTOM_RITUAL_STORAGE_KEY));
  assert.equal(raw.rituals[0].ambientSoundId, 'user-xyz');
  assert.equal(raw.rituals[0].audioBytes, undefined);
  assert.equal(backupPayloadContainsUserAudioBytes(raw), false);
});
