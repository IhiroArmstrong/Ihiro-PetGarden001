/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { CONFIDE_ROUTE } from '../confide/confideRoutes.js';
import { isPracticeBackupExportKey } from '../practiceBackup/localBackupStorageRegistry.js';
import {
  PRACTICE_BACKUP_CLOUD_V2_STORE_KEYS,
  parsePracticeBackupSnapshotClient,
  serializePracticeBackupCloudSnapshot,
  serializePracticeBackupSnapshot
} from '../practiceBackup/practiceBackupSnapshot.js';
import {
  LOCAL_SENTENCE_BACKUP_CLASS,
  LOCAL_SENTENCE_SOURCES,
  LOCAL_SENTENCE_STORAGE_KEY,
  clearLocalSentences,
  readLocalSentenceBackup,
  rememberLocalSentence,
  writeLocalSentenceBackup
} from './localSentencePolicy.js';

function memoryStorage(seed = {}) {
  /** @type {Record<string, string>} */
  const data = { ...seed };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
    removeItem(key) {
      delete data[key];
    }
  };
}

describe('row 2: 句子应默认全部保存到本机（可删、进备份、原文不上云）', () => {
  it('diary, Thought Drop, and confide originals stay on one local key', () => {
    const storage = memoryStorage();
    const lines = [
      ['diary', 'diary line stays here'],
      ['thought-drop', 'a line jotted down'],
      ['confide', 'something said to Yin']
    ];
    for (const [source, text] of lines) {
      const saved = rememberLocalSentence({
        storage,
        text,
        source,
        route: CONFIDE_ROUTE.FALLBACK,
        now: '2026-12-03T00:00:00.000Z'
      });
      assert.equal(saved.action, 'written');
    }
    const crisis = rememberLocalSentence({
      storage,
      text: 'crisis line must not be stored',
      source: 'confide',
      route: CONFIDE_ROUTE.SAFETY_REDIRECT
    });
    assert.equal(crisis.action, 'skip');
    assert.equal(crisis.reason, 'crisis');

    const entries = readLocalSentenceBackup(storage).entries;
    assert.deepEqual(
      entries.map((row) => row.source),
      ['diary', 'thought-drop', 'confide']
    );
    assert.equal(
      entries.some((row) => row.text.includes('crisis')),
      false
    );
    assert.deepEqual([...LOCAL_SENTENCE_SOURCES], [
      'diary',
      'thought-drop',
      'confide'
    ]);
    assert.equal(LOCAL_SENTENCE_BACKUP_CLASS, 'local-only-not-cloud');
  });

  it('delete clears the lines; local backup keeps them; cloud snapshot does not', () => {
    const token = 'row2-local-only-sentence-token';
    const storage = memoryStorage();
    rememberLocalSentence({
      storage,
      text: token,
      source: 'thought-drop',
      route: CONFIDE_ROUTE.FALLBACK,
      now: '2026-12-03T01:00:00.000Z'
    });

    const local = serializePracticeBackupSnapshot(storage, () => new Date('2026-12-03T02:00:00.000Z'));
    assert.match(JSON.stringify(local.localSentences), new RegExp(token));
    assert.equal(isPracticeBackupExportKey(LOCAL_SENTENCE_STORAGE_KEY), false);
    assert.equal(
      PRACTICE_BACKUP_CLOUD_V2_STORE_KEYS.includes(LOCAL_SENTENCE_STORAGE_KEY),
      false
    );

    const parsed = parsePracticeBackupSnapshotClient(local);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const restored = memoryStorage();
    writeLocalSentenceBackup(restored, parsed.snapshot.localSentences);
    assert.match(
      JSON.stringify(readLocalSentenceBackup(restored)),
      new RegExp(token)
    );

    const cloud = serializePracticeBackupCloudSnapshot(storage);
    assert.equal(JSON.stringify(cloud).includes(token), false);
    assert.equal(Object.prototype.hasOwnProperty.call(cloud, 'localSentences'), false);

    clearLocalSentences(storage);
    assert.equal(readLocalSentenceBackup(storage).entries.length, 0);
    const afterClear = serializePracticeBackupSnapshot(storage);
    assert.equal(afterClear.localSentences.entries.length, 0);
  });

  it('Thought Drop panel saves through the local-sentence policy', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const ui = readFileSync(join(here, '../../ui/ConfideToYinUI.js'), 'utf8');
    assert.match(ui, /rememberLocalSentence/);
    const noticing = readFileSync(
      join(here, '../../ui/DailyNoticingUI.js'),
      'utf8'
    );
    assert.match(
      noticing,
      /rememberLocalSentence/,
      'Daily noticing Continue must keep the typed line on this device (11/27 row 2)'
    );
    const snapshot = readFileSync(
      join(here, '../practiceBackup/practiceBackupSnapshot.js'),
      'utf8'
    );
    assert.equal(snapshot.includes('growthJournalStore'), false);
  });
});
