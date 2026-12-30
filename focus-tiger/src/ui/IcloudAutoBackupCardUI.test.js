/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { t159Copy } from './IcloudAutoBackupCardUI.js';
import slice from '../locales/slices/t159-backup-polish-and-icloud.json' with { type: 'json' };

const here = dirname(fileURLToPath(import.meta.url));
const cardSrc = readFileSync(join(here, 'IcloudAutoBackupCardUI.js'), 'utf8');
const localDataUiSrc = readFileSync(join(here, 'LocalPracticeDataUI.js'), 'utf8');

describe('T159 · IcloudAutoBackupCardUI & LocalPracticeDataUI integration', () => {
  it('mounts IcloudAutoBackupCardUI inside LocalPracticeDataUI with clean destroy and restore hook', () => {
    assert.match(localDataUiSrc, /new IcloudAutoBackupCardUI/);
    assert.ok(localDataUiSrc.includes('onRestoreJson: (json) => this.loadBackupTextForRestore(json)'));
    assert.ok(localDataUiSrc.includes('this._icloudAutoBackupCardUI?.destroy()'));
    assert.ok(localDataUiSrc.includes('loadBackupTextForRestore(text)'));
  });

  it('uses warm ochre-gold primary and warm frosted beige secondary button tokens, no position: fixed, no title attrs', () => {
    assert.match(cardSrc, /PRIMARY_BTN_BG/);
    assert.match(cardSrc, /SECONDARY_BTN_BG/);
    assert.doesNotMatch(cardSrc, /position:s*fixed/i);
    assert.doesNotMatch(cardSrc, /.titles*=/);
    assert.doesNotMatch(cardSrc, /setAttribute\(['"]title['"]/);
    assert.ok(cardSrc.includes(':lang(ja)'));
  });

  it('provides complete EN, JA, and ZH copy with zero religious words or Badge in EN', () => {
    const enKeys = Object.keys(slice.en).sort();
    assert.deepEqual(Object.keys(slice.ja).sort(), enKeys);
    assert.deepEqual(Object.keys(slice.zh).sort(), enKeys);
    for (const key of enKeys) {
      const enVal = slice.en[key];
      assert.equal(typeof enVal, 'string');
      assert.doesNotMatch(enVal, /\b(buddha|buddhism|dharma|sutra|karma|zen|monk|temple|prayer|god|sacred|badge)\b/i);
    }
    assert.equal(
      t159Copy('T159_EXPORT_DONE_COUNT', { count: 7, time: '2026-12-30 15:00' }, 'en'),
      'Backup saved (7 items · 2026-12-30 15:00).'
    );
    assert.equal(
      t159Copy('T159_ICLOUD_CARD_TITLE', {}, 'ja'),
      'iCloud Driveへの自動バックアップ'
    );
  });
});
