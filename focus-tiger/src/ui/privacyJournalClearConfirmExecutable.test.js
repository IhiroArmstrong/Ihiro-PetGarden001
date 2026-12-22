/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 6 — privacyJournalClearConfirm executable edge guard
// (complements the 3 happy-path cases in privacyJournalClearConfirm.test.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { stepPrivacyJournalClearConfirm } from './privacyJournalClearConfirm.js';

test('request always enters confirm, even from a pending or malformed state', async () => {
  assert.deepEqual(await stepPrivacyJournalClearConfirm('request'), { pending: true });
  assert.deepEqual(await stepPrivacyJournalClearConfirm('request', { pending: true }), { pending: true });
  assert.deepEqual(await stepPrivacyJournalClearConfirm('request', null), { pending: true });
});

test('request and cancel never invoke clearEntries', async () => {
  let cleared = 0;
  const hooks = { clearEntries: () => { cleared += 1; } };
  await stepPrivacyJournalClearConfirm('request', { pending: false }, hooks);
  await stepPrivacyJournalClearConfirm('cancel', { pending: true }, hooks);
  assert.equal(cleared, 0);
});

test('cancel from a non-pending state stays not pending', async () => {
  assert.deepEqual(await stepPrivacyJournalClearConfirm('cancel', { pending: false }), { pending: false });
  assert.deepEqual(await stepPrivacyJournalClearConfirm('cancel'), { pending: false });
});

test('confirm without a clearEntries hook still exits confirm', async () => {
  assert.deepEqual(await stepPrivacyJournalClearConfirm('confirm', { pending: true }), { pending: false });
  assert.deepEqual(
    await stepPrivacyJournalClearConfirm('confirm', { pending: true }, { clearEntries: 'not-a-function' }),
    { pending: false }
  );
});

test('confirm awaits an async clearEntries before resolving', async () => {
  const order = [];
  const next = await stepPrivacyJournalClearConfirm('confirm', { pending: true }, {
    clearEntries: async () => {
      await new Promise((r) => setTimeout(r, 5));
      order.push('cleared');
    }
  });
  order.push('resolved');
  assert.deepEqual(order, ['cleared', 'resolved']);
  assert.deepEqual(next, { pending: false });
});

test('confirm propagates a failing clearEntries and does not report success', async () => {
  await assert.rejects(
    stepPrivacyJournalClearConfirm('confirm', { pending: true }, {
      clearEntries: async () => { throw new Error('quota'); }
    }),
    /quota/
  );
});

test('confirm does not itself require a pending state (caller gates it)', async () => {
  let cleared = 0;
  const next = await stepPrivacyJournalClearConfirm('confirm', { pending: false }, {
    clearEntries: () => { cleared += 1; }
  });
  assert.equal(cleared, 1);
  assert.deepEqual(next, { pending: false });
});

test('unknown actions preserve the current pending flag, coerced to boolean', async () => {
  let cleared = 0;
  const hooks = { clearEntries: () => { cleared += 1; } };
  assert.deepEqual(await stepPrivacyJournalClearConfirm('noop', { pending: true }, hooks), { pending: true });
  assert.deepEqual(await stepPrivacyJournalClearConfirm('noop', { pending: false }, hooks), { pending: false });
  assert.deepEqual(await stepPrivacyJournalClearConfirm(undefined, { pending: 'yes' }, hooks), { pending: true });
  assert.deepEqual(await stepPrivacyJournalClearConfirm('REQUEST', { pending: 1 }, hooks), { pending: true });
  assert.deepEqual(await stepPrivacyJournalClearConfirm('noop', null, hooks), { pending: false });
  assert.deepEqual(await stepPrivacyJournalClearConfirm('noop', undefined, hooks), { pending: false });
  assert.deepEqual(await stepPrivacyJournalClearConfirm('noop', {}, hooks), { pending: false });
  assert.equal(cleared, 0);
});

test('returned state is a fresh object and does not mutate the input state', async () => {
  const state = Object.freeze({ pending: false });
  const next = await stepPrivacyJournalClearConfirm('request', state);
  assert.notEqual(next, state);
  assert.deepEqual(state, { pending: false });
  const kept = await stepPrivacyJournalClearConfirm('noop', state);
  assert.notEqual(kept, state);
});

test('full choreography: request → cancel → request → confirm clears exactly once', async () => {
  let cleared = 0;
  const hooks = { clearEntries: () => { cleared += 1; } };
  let s = { pending: false };
  s = await stepPrivacyJournalClearConfirm('request', s, hooks);
  assert.equal(s.pending, true);
  s = await stepPrivacyJournalClearConfirm('cancel', s, hooks);
  assert.equal(s.pending, false);
  assert.equal(cleared, 0);
  s = await stepPrivacyJournalClearConfirm('request', s, hooks);
  s = await stepPrivacyJournalClearConfirm('confirm', s, hooks);
  assert.equal(s.pending, false);
  assert.equal(cleared, 1);
});
