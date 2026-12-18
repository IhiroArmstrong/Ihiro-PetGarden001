/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-F · storage write-failure boundaries for scroll / seal / imprint /
// seen flags / backup & funnel opt-in.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  MINDFULNESS_SCROLL_STORAGE_KEY,
  appendMindfulnessScrollSave,
  readMindfulnessScrollHistory,
  saveMindfulnessScroll
} from './mindfulnessScroll.js';
import {
  hasSeenMomentWhisper,
  markMomentWhisperSeen,
  shouldShowMomentWhisper
} from './momentWhispersGate.js';
import {
  MONETIZATION_FUNNEL_OPT_IN_STORAGE_KEY,
  isMonetizationFunnelOptInEnabled,
  patchMonetizationFunnelUploadMeta,
  setMonetizationFunnelOptIn
} from './monetizationFunnelOptIn.js';
import {
  MUSTARD_SEED_SEAL_CASES,
  MUSTARD_SEED_SEAL_STORAGE_KEY,
  clearMustardSeedSealState,
  markMustardSeedSealRevealed,
  readMustardSeedSealState,
  rememberMustardSeedSealLastShown
} from './mustardSeedSeal.js';
import {
  readLastSeenNewsletterDigestId,
  writeLastSeenNewsletterDigestId
} from './newsletter/newsletterDigestSeen.js';
import {
  readEmailJourneySitCompletePromptState,
  recordEmailJourneySitCompletePromptDismiss
} from './practiceBackup/emailJourneySitCompletePrompt.js';
import { PRACTICE_BACKUP_OPT_IN_KEY } from './practiceBackup/practiceBackupSnapshot.js';
import {
  canPracticeBackupUpload,
  clearPracticeBackupOptIn,
  readPracticeBackupOptIn,
  writePracticeBackupOptIn
} from './practiceBackup/practiceBackupOptIn.js';
import {
  PRACTICE_IMPRINT_STORAGE_KEY,
  clearPracticeImprintState,
  markPracticeImprintRevealed,
  readPracticeImprintState,
  syncPracticeImprintAwards
} from './practiceImprint.js';

function memoryStorage(seed = {}, { failSet = false, failRemove = false, silent = false } = {}) {
  const map = new Map(Object.entries(seed));
  const quota = () => {
    const e = new Error('quota');
    e.name = 'QuotaExceededError';
    throw e;
  };
  return {
    map,
    failSet,
    failRemove,
    silent,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem(k, v) {
      if (this.failSet) quota();
      if (!this.silent) map.set(k, String(v));
    },
    removeItem(k) {
      if (this.failRemove) quota();
      map.delete(k);
    }
  };
}

const BIG_CTX = { lifetimeMinutes: 100000, practiceDayCount: 100, score: 1000 };

describe('Wave 11-F moment whispers', () => {
  it('keeps a seen flag after a failed write so the whisper does not replay', () => {
    const s = memoryStorage({}, { failSet: true });
    markMomentWhisperSeen(s, 'arrive');
    assert.equal(hasSeenMomentWhisper(s, 'arrive'), true);
    assert.equal(shouldShowMomentWhisper(s, 'arrive'), false);
    markMomentWhisperSeen(s, 'focus');
    assert.equal(hasSeenMomentWhisper(s, 'arrive'), true);
    assert.equal(hasSeenMomentWhisper(s, 'focus'), true);
  });

  it('treats a silent no-op write as failure and clears memory once persisted', () => {
    const s = memoryStorage({}, { silent: true });
    markMomentWhisperSeen(s, 'recover');
    assert.equal(hasSeenMomentWhisper(s, 'recover'), true);
    s.silent = false;
    markMomentWhisperSeen(s, 'reflect');
    const stored = JSON.parse(s.map.get('focus-tiger.moment-whispers-seen.v1'));
    assert.equal(stored.recover, true);
    assert.equal(stored.reflect, true);
  });
});

describe('Wave 11-F newsletter digest seen', () => {
  it('remembers the last seen digest id after a failed write', () => {
    const s = memoryStorage({}, { failSet: true });
    writeLastSeenNewsletterDigestId(s, 'digest-1');
    assert.equal(readLastSeenNewsletterDigestId(s), 'digest-1');
    writeLastSeenNewsletterDigestId(s, 'digest-2');
    assert.equal(readLastSeenNewsletterDigestId(s), 'digest-2');
  });

  it('yields to storage once it is rewritten by someone else', () => {
    const s = memoryStorage({}, { failSet: true });
    writeLastSeenNewsletterDigestId(s, 'digest-1');
    s.map.set('focus-tiger.newsletter-digest-seen.v1', JSON.stringify({ lastDigestId: 'other' }));
    assert.equal(readLastSeenNewsletterDigestId(s), 'other');
  });
});

describe('Wave 11-F email journey sit prompt', () => {
  it('keeps forever-dismiss after a failed write and reports false', () => {
    const s = memoryStorage({}, { failSet: true });
    assert.equal(recordEmailJourneySitCompletePromptDismiss(s), false);
    assert.equal(readEmailJourneySitCompletePromptState(s).dismissed, true);
  });

  it('reports false on silent no-op writes', () => {
    const s = memoryStorage({}, { silent: true });
    assert.equal(recordEmailJourneySitCompletePromptDismiss(s), false);
    assert.equal(readEmailJourneySitCompletePromptState(s).dismissed, true);
    const ok = memoryStorage();
    assert.equal(recordEmailJourneySitCompletePromptDismiss(ok), true);
  });
});

describe('Wave 11-F mindfulness scroll', () => {
  it('does not throw on quota failure and keeps the unsaved save row', async () => {
    const s = memoryStorage({}, { failSet: true });
    assert.equal(appendMindfulnessScrollSave(s, { id: 'scroll-a' }), true);
    assert.deepEqual(readMindfulnessScrollHistory(s).map((r) => r.id), ['scroll-a']);
    assert.equal(appendMindfulnessScrollSave(s, { id: 'scroll-a' }), false);
    appendMindfulnessScrollSave(s, { id: 'scroll-b' });
    assert.deepEqual(readMindfulnessScrollHistory(s).map((r) => r.id), ['scroll-a', 'scroll-b']);
    const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 1 }) : () => {}) });
    const result = await saveMindfulnessScroll({
      draft: { eligible: true, lifetimeMinutes: 10, score: 1, from: '', to: '', line: '' },
      storage: s,
      title: 't',
      subtitle: 's',
      createCanvas: () => ({ width: 0, height: 0, getContext: () => ctx }),
      download: async () => true
    });
    assert.equal(result.ok, true);
  });

  it('persists earlier unsaved rows on the next successful write', () => {
    const s = memoryStorage({}, { failSet: true });
    appendMindfulnessScrollSave(s, { id: 'scroll-a' });
    s.failSet = false;
    appendMindfulnessScrollSave(s, { id: 'scroll-b' });
    const stored = JSON.parse(s.map.get(MINDFULNESS_SCROLL_STORAGE_KEY));
    assert.deepEqual(stored.saves.map((r) => r.id), ['scroll-a', 'scroll-b']);
    assert.deepEqual(readMindfulnessScrollHistory(s).map((r) => r.id), ['scroll-a', 'scroll-b']);
  });
});

describe('Wave 11-F mustard seed seal', () => {
  const c0 = MUSTARD_SEED_SEAL_CASES[0].id;
  const c1 = MUSTARD_SEED_SEAL_CASES[1].id;

  it('keeps revealed cases after failed writes', () => {
    const s = memoryStorage({}, { failSet: true });
    markMustardSeedSealRevealed(s, { caseId: c0 });
    assert.equal(readMustardSeedSealState(s).revealed, true);
    markMustardSeedSealRevealed(s, { caseId: c1 });
    assert.deepEqual(readMustardSeedSealState(s).revealedCaseIds, [c0, c1]);
    rememberMustardSeedSealLastShown(s, c0);
    assert.equal(readMustardSeedSealState(s).lastShownCaseId, c0);
  });

  it('does not resurface old state after a failed clear', () => {
    const s = memoryStorage(
      { [MUSTARD_SEED_SEAL_STORAGE_KEY]: JSON.stringify({ revealed: true, revealedCaseIds: [c0] }) },
      { failRemove: true }
    );
    clearMustardSeedSealState(s);
    assert.equal(readMustardSeedSealState(s).revealed, false);
    s.failRemove = false;
    clearMustardSeedSealState(s);
    assert.equal(readMustardSeedSealState(s).revealed, false);
  });

  it('writes pending reveals once storage accepts writes again', () => {
    const s = memoryStorage({}, { silent: true });
    markMustardSeedSealRevealed(s, { caseId: c0 });
    assert.deepEqual(readMustardSeedSealState(s).revealedCaseIds, [c0]);
    s.silent = false;
    markMustardSeedSealRevealed(s, { caseId: c1 });
    const stored = JSON.parse(s.map.get(MUSTARD_SEED_SEAL_STORAGE_KEY));
    assert.deepEqual(stored.revealedCaseIds, [c0, c1]);
  });
});

describe('Wave 11-F practice imprint', () => {
  it('does not re-award after a failed persist', () => {
    const s = memoryStorage({}, { failSet: true });
    const first = syncPracticeImprintAwards(s, BIG_CTX);
    assert.ok(first.newlyAwardedIds.length > 0);
    const second = syncPracticeImprintAwards(s, BIG_CTX);
    assert.deepEqual(second.newlyAwardedIds, []);
    assert.deepEqual(readPracticeImprintState(s).awardedIds, first.newlyAwardedIds);
  });

  it('keeps revealed imprint after a failed write', () => {
    const s = memoryStorage({}, { failSet: true });
    const { newlyAwardedIds } = syncPracticeImprintAwards(s, BIG_CTX);
    markPracticeImprintRevealed(s, newlyAwardedIds[0]);
    assert.ok(readPracticeImprintState(s).revealedIds.includes(newlyAwardedIds[0]));
  });

  it('does not resurface old imprint state after a failed clear', () => {
    const ok = memoryStorage();
    const { newlyAwardedIds } = syncPracticeImprintAwards(ok, BIG_CTX);
    const s = memoryStorage(
      { [PRACTICE_IMPRINT_STORAGE_KEY]: ok.map.get(PRACTICE_IMPRINT_STORAGE_KEY) },
      { failRemove: true }
    );
    clearPracticeImprintState(s);
    assert.deepEqual(readPracticeImprintState(s).awardedIds, []);
    assert.ok(newlyAwardedIds.length > 0);
  });
});

describe('Wave 11-F practice backup opt-in', () => {
  const bound = JSON.stringify({
    enabled: true,
    consentedAt: '2026-01-01T00:00:00.000Z',
    email: 'a@b.c',
    deviceToken: 'tok'
  });

  it('honours a disable whose write failed', () => {
    const s = memoryStorage({ [PRACTICE_BACKUP_OPT_IN_KEY]: bound }, { failSet: true });
    writePracticeBackupOptIn(s, { ...readPracticeBackupOptIn(s), enabled: false });
    const state = readPracticeBackupOptIn(s);
    assert.equal(state.enabled, false);
    assert.equal(canPracticeBackupUpload(state), false);
  });

  it('honours a clear that failed', () => {
    const s = memoryStorage({ [PRACTICE_BACKUP_OPT_IN_KEY]: bound }, { failRemove: true });
    clearPracticeBackupOptIn(s);
    assert.equal(readPracticeBackupOptIn(s).enabled, false);
  });

  it('keeps a later metadata patch on top of the unsaved disable', () => {
    const s = memoryStorage({ [PRACTICE_BACKUP_OPT_IN_KEY]: bound }, { failSet: true });
    writePracticeBackupOptIn(s, { ...readPracticeBackupOptIn(s), enabled: false });
    writePracticeBackupOptIn(s, { ...readPracticeBackupOptIn(s), lastUploadError: 'x' });
    const state = readPracticeBackupOptIn(s);
    assert.equal(state.enabled, false);
    assert.equal(state.lastUploadError, 'x');
  });
});

describe('Wave 11-F monetization funnel opt-in', () => {
  const on = JSON.stringify({ enabled: true, consentedAt: '2026-01-01T00:00:00.000Z', clientId: 'c1' });

  it('honours an opt-out whose write failed, including upload meta patches', () => {
    const s = memoryStorage({ [MONETIZATION_FUNNEL_OPT_IN_STORAGE_KEY]: on }, { failSet: true });
    assert.equal(setMonetizationFunnelOptIn(s, false).enabled, false);
    assert.equal(isMonetizationFunnelOptInEnabled(s), false);
    patchMonetizationFunnelUploadMeta(s, { error: 'e' });
    assert.equal(isMonetizationFunnelOptInEnabled(s), false);
  });

  it('keeps an opt-in whose write silently did not land, until storage accepts it', () => {
    const s = memoryStorage({}, { silent: true });
    setMonetizationFunnelOptIn(s, true);
    assert.equal(isMonetizationFunnelOptInEnabled(s), true);
    s.silent = false;
    patchMonetizationFunnelUploadMeta(s, { at: '2026-02-02T00:00:00.000Z' });
    const stored = JSON.parse(s.map.get(MONETIZATION_FUNNEL_OPT_IN_STORAGE_KEY));
    assert.equal(stored.enabled, true);
    assert.equal(isMonetizationFunnelOptInEnabled(s), true);
  });
});
