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
  GROWTH_JOURNAL_CONSENT_KEY,
  GROWTH_JOURNAL_MAY_ENTER_GENERATION,
  GROWTH_JOURNAL_STORAGE_KEY,
  appendGrowthJournalEntry,
  clearGrowthJournalEntries,
  considerGrowthJournalAfterSend,
  listLocalDiaryEntries,
  readGrowthJournalConsent,
  readGrowthJournalState,
  shouldWriteGrowthJournal,
  writeGrowthJournalConsent
} from './growthJournalStore.js';

function memoryStorage() {
  /** @type {Record<string, string>} */
  const data = {};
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

describe('T106 growth journal', () => {
  it('writes by default on send and never writes crisis', () => {
    const storage = memoryStorage();
    assert.equal(shouldWriteGrowthJournal({ crisis: false }), true);
    assert.equal(shouldWriteGrowthJournal({ crisis: true }), false);

    const first = considerGrowthJournalAfterSend({
      storage,
      text: 'a quiet thought',
      route: CONFIDE_ROUTE.FALLBACK,
      now: '2026-11-26T00:00:00.000Z'
    });
    assert.equal(first.action, 'written');
    assert.equal(first.showPolicyNotice, true);
    assert.equal(readGrowthJournalState(storage).entries.length, 1);
    assert.equal(readGrowthJournalConsent(storage).status, 'granted');

    const crisis = considerGrowthJournalAfterSend({
      storage,
      text: 'I want to disappear',
      route: CONFIDE_ROUTE.SAFETY_REDIRECT
    });
    assert.equal(crisis.action, 'skip');
    assert.equal(crisis.reason, 'crisis');
    assert.equal(readGrowthJournalState(storage).entries.length, 1);
  });

  it('writes after prior decline and skips policy notice after grant', () => {
    const storage = memoryStorage();
    writeGrowthJournalConsent(storage, 'granted', '2026-11-26T00:00:00.000Z');
    const written = considerGrowthJournalAfterSend({
      storage,
      text: '  keep this line  ',
      route: 'share',
      now: '2026-11-26T01:00:00.000Z'
    });
    assert.equal(written.action, 'written');
    assert.equal(written.showPolicyNotice, false);
    const rows = readGrowthJournalState(storage).entries;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].text, 'keep this line');
    assert.equal(rows[0].source, 'confide');

    const other = memoryStorage();
    writeGrowthJournalConsent(other, 'declined', '2026-11-26T00:00:00.000Z');
    const resumed = considerGrowthJournalAfterSend({
      storage: other,
      text: 'keep this line',
      route: 'share',
      now: '2026-11-26T02:00:00.000Z'
    });
    assert.equal(resumed.action, 'written');
    assert.equal(resumed.showPolicyNotice, true);
    assert.equal(readGrowthJournalState(other).entries.length, 1);
    assert.equal(readGrowthJournalConsent(other).status, 'granted');
  });

  it('clear deletes entries; keys stay off practice backup export', () => {
    const storage = memoryStorage();
    writeGrowthJournalConsent(storage, 'granted', '2026-11-26T00:00:00.000Z');
    appendGrowthJournalEntry(storage, {
      text: 'one',
      at: '2026-11-26T01:00:00.000Z'
    });
    assert.equal(readGrowthJournalState(storage).entries.length, 1);
    clearGrowthJournalEntries(storage);
    assert.equal(readGrowthJournalState(storage).entries.length, 0);
    assert.equal(readGrowthJournalConsent(storage).status, 'granted');
    assert.equal(isPracticeBackupExportKey(GROWTH_JOURNAL_STORAGE_KEY), false);
    assert.equal(isPracticeBackupExportKey(GROWTH_JOURNAL_CONSENT_KEY), false);
    assert.equal(GROWTH_JOURNAL_MAY_ENTER_GENERATION, true);
  });

  it('backup export must not import the journal store; local AI context may read it', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const core = join(here, '..');
    const backup = readFileSync(
      join(core, 'practiceBackup/practiceBackupSnapshot.js'),
      'utf8'
    );
    assert.equal(
      backup.includes('growthJournalStore'),
      false,
      'practiceBackupSnapshot.js must not import growth journal'
    );
    assert.equal(GROWTH_JOURNAL_MAY_ENTER_GENERATION, true);
    const feed = readFileSync(
      join(core, 'confide/localCompanionContext.js'),
      'utf8'
    );
    assert.match(feed, /growthJournalStore/);
    assert.match(feed, /listLocalDiaryEntries/);
    const ui = readFileSync(join(here, '../../ui/ConfideToYinUI.js'), 'utf8');
    assert.match(ui, /rememberLocalSentence/);
    assert.match(ui, /confide-growth-journal-keep/);
    assert.match(ui, /collectLocalCompanionContextLines/);
  });
});

describe('listLocalDiaryEntries (M-31)', () => {
  it('filters diary source and sorts newest first without mutating save policy', () => {
    const storage = memoryStorage();
    appendGrowthJournalEntry(storage, {
      text: 'a',
      source: 'diary',
      at: '2026-12-01T00:00:00.000Z'
    });
    appendGrowthJournalEntry(storage, {
      text: 'b',
      source: 'thought-drop',
      at: '2026-12-02T00:00:00.000Z'
    });
    appendGrowthJournalEntry(storage, {
      text: 'c',
      source: 'diary',
      at: '2026-12-03T00:00:00.000Z'
    });
    const rows = listLocalDiaryEntries(storage);
    assert.deepEqual(
      rows.map((r) => r.text),
      ['c', 'a']
    );
    assert.equal(readGrowthJournalState(storage).entries.length, 3);
  });
});
