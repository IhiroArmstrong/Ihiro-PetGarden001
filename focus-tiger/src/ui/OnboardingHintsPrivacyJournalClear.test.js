/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const src = readFileSync(new URL('./OnboardingHintsUI.js', import.meta.url), 'utf8');
const locale = JSON.parse(
  readFileSync(new URL('../locales/slices/growth-journal.json', import.meta.url), 'utf8')
);

test('F-151: Privacy journal delete uses confirm / cancel before clear', () => {
  assert.match(src, /stepPrivacyJournalClearConfirm/);
  assert.match(src, /_requestPrivacyGrowthJournalClear/);
  assert.match(src, /_confirmPrivacyGrowthJournalClear/);
  assert.match(src, /_cancelPrivacyGrowthJournalClear/);
  assert.match(src, /privacy-growth-journal-clear-confirm/);
  assert.match(src, /privacy-growth-journal-clear-cancel/);
  // First click only requests confirm — clearGrowthJournalEntries is not in the request path.
  const request = src.slice(
    src.indexOf('async _requestPrivacyGrowthJournalClear'),
    src.indexOf('async _cancelPrivacyGrowthJournalClear')
  );
  assert.doesNotMatch(request, /clearGrowthJournalEntries/);
  assert.match(request, /stepPrivacyJournalClearConfirm\('request'/);
  const confirm = src.slice(
    src.indexOf('async _confirmPrivacyGrowthJournalClear'),
    src.indexOf('_syncPrivacyJournalClearConfirmUi') > src.indexOf('async _confirmPrivacyGrowthJournalClear')
      ? src.indexOf('async _confirmPrivacyGrowthJournalClear') + 900
      : src.length
  );
  assert.match(confirm, /clearGrowthJournalEntries/);
});

test('F-151: en/zh/ja confirm copy keys exist', () => {
  for (const lang of ['en', 'zh', 'ja']) {
    assert.ok(locale[lang].PRIVACY_SHEET_JOURNAL_CLEAR_CONFIRM);
    assert.ok(locale[lang].PRIVACY_SHEET_JOURNAL_CLEAR_CONFIRM_BTN);
    assert.ok(locale[lang].PRIVACY_SHEET_JOURNAL_CLEAR_CANCEL_BTN);
  }
});
