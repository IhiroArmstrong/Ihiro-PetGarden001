/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { stepPrivacyJournalClearConfirm } from './privacyJournalClearConfirm.js';

test('F-151: first click enters confirm without deleting', async () => {
  let cleared = 0;
  const next = await stepPrivacyJournalClearConfirm(
    'request',
    { pending: false },
    { clearEntries: () => { cleared += 1; } }
  );
  assert.equal(next.pending, true);
  assert.equal(cleared, 0);
});

test('F-151: Cancel exits confirm without deleting', async () => {
  let cleared = 0;
  const next = await stepPrivacyJournalClearConfirm(
    'cancel',
    { pending: true },
    { clearEntries: () => { cleared += 1; } }
  );
  assert.equal(next.pending, false);
  assert.equal(cleared, 0);
});

test('F-151: Confirm deletes the saved journal records', async () => {
  let cleared = 0;
  const next = await stepPrivacyJournalClearConfirm(
    'confirm',
    { pending: true },
    { clearEntries: () => { cleared += 1; } }
  );
  assert.equal(next.pending, false);
  assert.equal(cleared, 1);
});
