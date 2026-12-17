/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import slice from '../locales/slices/fix-5173-m33-m34-m31.json' with { type: 'json' };
import {
  GROWTH_JOURNAL_STORAGE_KEY,
  appendGrowthJournalEntry,
  listLocalDiaryEntries
} from '../core/growthJournal/growthJournalStore.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'JourneyLogUI.js'), 'utf8');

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

describe('M-31 Daily noticing notes in Journey Log (Records)', () => {
  it('Journey Log mounts a read-only diary section and refreshes it', () => {
    assert.match(src, /listLocalDiaryEntries/);
    assert.match(src, /_refreshDiaryNotes/);
    assert.match(src, /journey-log-diary/);
    assert.match(src, /DAILY_NOTICING_NOTES_TITLE/);
    assert.match(src, /DAILY_NOTICING_NOTES_EMPTY/);
    assert.match(src, /journey-log-diary-row/);
  });

  it('slice copy exists in en/zh/ja', () => {
    assert.equal(slice.en.DAILY_NOTICING_NOTES_TITLE, 'Daily noticing notes');
    assert.equal(slice.zh.DAILY_NOTICING_NOTES_TITLE, '每日觉察记录');
    assert.equal(slice.ja.DAILY_NOTICING_NOTES_TITLE, '日々の気づきメモ');
    assert.ok(slice.en.DAILY_NOTICING_NOTES_EMPTY);
    assert.ok(slice.zh.DAILY_NOTICING_NOTES_EMPTY);
    assert.ok(slice.ja.DAILY_NOTICING_NOTES_EMPTY);
  });

  it('listLocalDiaryEntries returns only diary rows, newest first, read-only key', () => {
    const storage = memoryStorage();
    appendGrowthJournalEntry(storage, {
      text: 'older diary',
      source: 'diary',
      at: '2026-12-01T10:00:00.000Z'
    });
    appendGrowthJournalEntry(storage, {
      text: 'confide noise',
      source: 'confide',
      at: '2026-12-02T10:00:00.000Z'
    });
    appendGrowthJournalEntry(storage, {
      text: 'newer diary',
      source: 'diary',
      at: '2026-12-03T10:00:00.000Z'
    });
    const rows = listLocalDiaryEntries(storage);
    assert.deepEqual(
      rows.map((r) => r.text),
      ['newer diary', 'older diary']
    );
    assert.equal(
      storage.getItem(GROWTH_JOURNAL_STORAGE_KEY)?.includes('newer diary'),
      true
    );
  });

  it('empty diary list is empty array (empty-state path)', () => {
    const storage = memoryStorage();
    assert.deepEqual(listLocalDiaryEntries(storage), []);
  });
});


describe('M-31 Journey Log diary render paths', () => {
  it('empty path hides list and shows empty copy key; rows path builds diary-row nodes', () => {
    assert.match(
      src,
      /if \(!rows\.length\) \{[\s\S]*diaryEmpty\.hidden = false[\s\S]*diaryList\.hidden = true/
    );
    assert.match(
      src,
      /diaryEmpty\.hidden = true[\s\S]*diaryList\.hidden = false[\s\S]*journey-log-diary-row/
    );
    assert.match(src, /rows\.slice\(0, 12\)/);
  });
});
