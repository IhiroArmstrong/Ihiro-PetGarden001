/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DESK_START_INVITE_DAY_STORAGE_KEY,
  DESK_START_PREFERENCE_STORAGE_KEY,
  evaluateDeskStartInvite,
  fillDeskStartInvitePrompt,
  getDeskStartPreference,
  markDeskStartInviteShownForDate,
  normalizeDeskStartPreference,
  setDeskStartPreference
} from './deskStartPreference.js';
import { WORK_END_PREFERENCE_STORAGE_KEY } from './workEndPreference.js';
import { REMINDER_PREFERENCE_STORAGE_KEY } from './reminderPreference.js';
import { FOCUS_TIGER_LOCAL_STORAGE_KEYS } from './localStateKeys.js';
import { LOCAL_BACKUP_RESET_ONLY_KEYS } from './practiceBackup/localBackupStorageRegistry.js';
import {
  INVITE_OUTCOME_KINDS,
  INVITE_OUTCOME_VALUES,
  normalizeInviteOutcomeRows
} from './inviteOutcomeStore.js';
import { listPreferenceCenterSubgroups } from './preferencesCenterCatalog.js';
import { readPreferenceCenterStatus } from './preferencesCenterStatus.js';
import {
  PREFERENCE_SHEET_EMBED_SELECTORS,
  shouldEmbedPreferenceInSheet
} from './preferenceSheetEmbed.js';
import { getLocalDateKey } from '../utils/localDate.js';

const here = dirname(fileURLToPath(import.meta.url));
const deskStartSlice = JSON.parse(
  readFileSync(join(here, '../locales/slices/desk-start.json'), 'utf8')
);

function memoryStorage() {
  /** @type {Map<string, string>} */
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    }
  };
}

describe('deskStartPreference (T70)', () => {
  it('normalize rejects invalid shapes and accepts valid HH:MM', () => {
    assert.equal(normalizeDeskStartPreference(null), null);
    assert.equal(normalizeDeskStartPreference({ hour: 24, minute: 0 }), null);
    assert.equal(normalizeDeskStartPreference({ hour: 8, minute: 60 }), null);
    assert.equal(normalizeDeskStartPreference({ hour: '9', minute: 0 }), null);
    assert.deepEqual(normalizeDeskStartPreference({ hour: 9, minute: 15 }), {
      hour: 9,
      minute: 15
    });
  });

  it('set/get round trip, clear, and never writes work-end or reminder keys', () => {
    const storage = memoryStorage();
    assert.equal(setDeskStartPreference({ hour: 8, minute: 30 }, { storage }), true);
    assert.deepEqual(getDeskStartPreference({ storage }), { hour: 8, minute: 30 });
    assert.equal(storage.getItem(WORK_END_PREFERENCE_STORAGE_KEY), null);
    assert.equal(storage.getItem(REMINDER_PREFERENCE_STORAGE_KEY), null);
    assert.equal(setDeskStartPreference(null, { storage }), true);
    assert.equal(getDeskStartPreference({ storage }), null);
  });

  it('fills trilingual invite prompt templates with target and now clocks', () => {
    const pref = { hour: 9, minute: 0 };
    const now = new Date(2026, 11, 21, 9, 5, 0);
    for (const lang of ['en', 'zh', 'ja']) {
      const filled = fillDeskStartInvitePrompt(
        deskStartSlice[lang].DESK_START_INVITE_PROMPT,
        pref,
        now
      );
      assert.ok(filled.includes('09:00'), `${lang} missing target 09:00`);
      assert.ok(filled.includes('09:05'), `${lang} missing now 09:05`);
      assert.equal(filled.includes('{{target}}'), false);
      assert.equal(filled.includes('{{now}}'), false);
    }
  });

  it('evaluates invite with auto-yield during focusing/reflection/pause and once-per-day dedupe', () => {
    const storage = memoryStorage();
    const at859 = () => new Date(2026, 11, 21, 8, 59, 0);
    const at900 = () => new Date(2026, 11, 21, 9, 0, 0);
    const nextDay900 = () => new Date(2026, 11, 22, 9, 0, 0);

    assert.deepEqual(evaluateDeskStartInvite({ now: at900, storage }), {
      shouldShow: false,
      reason: 'no-preference'
    });

    setDeskStartPreference({ hour: 9, minute: 0 }, { storage });

    assert.deepEqual(evaluateDeskStartInvite({ now: at859, storage }), {
      shouldShow: false,
      reason: 'before-time'
    });
    assert.deepEqual(
      evaluateDeskStartInvite({ now: at900, storage, focusing: true }),
      { shouldShow: false, reason: 'focusing' }
    );
    assert.deepEqual(
      evaluateDeskStartInvite({ now: at900, storage, sessionBusy: true }),
      { shouldShow: false, reason: 'session-busy' }
    );
    assert.deepEqual(
      evaluateDeskStartInvite({ now: at900, storage, inviteVisible: true }),
      { shouldShow: false, reason: 'already-visible' }
    );
    assert.deepEqual(
      evaluateDeskStartInvite({ now: at900, storage, adaptationPaused: true }),
      { shouldShow: false, reason: 'adaptation-pause' }
    );
    assert.deepEqual(evaluateDeskStartInvite({ now: at900, storage }), {
      shouldShow: true
    });

    markDeskStartInviteShownForDate(getLocalDateKey(at900()), { storage });
    assert.deepEqual(evaluateDeskStartInvite({ now: at900, storage }), {
      shouldShow: false,
      reason: 'daily-cap'
    });
    assert.deepEqual(evaluateDeskStartInvite({ now: nextDay900, storage }), {
      shouldShow: true
    });
  });

  it('registers storage keys in localStateKeys and LOCAL_BACKUP_RESET_ONLY_KEYS', () => {
    assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(DESK_START_PREFERENCE_STORAGE_KEY));
    assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(DESK_START_INVITE_DAY_STORAGE_KEY));
    assert.ok(LOCAL_BACKUP_RESET_ONLY_KEYS.includes(DESK_START_PREFERENCE_STORAGE_KEY));
    assert.ok(LOCAL_BACKUP_RESET_ONLY_KEYS.includes(DESK_START_INVITE_DAY_STORAGE_KEY));
  });

  it('registers DESK_START in T57 INVITE_OUTCOME_KINDS', () => {
    assert.equal(INVITE_OUTCOME_KINDS.DESK_START, 'desk-start');
    const rows = normalizeInviteOutcomeRows([
      {
        kind: INVITE_OUTCOME_KINDS.DESK_START,
        outcome: INVITE_OUTCOME_VALUES.DISMISSED,
        ts: Date.now()
      }
    ]);
    assert.equal(rows.length, 1);
  });

  it('places desk-start immediately after work-end in Preferences Center 01 · Your Experience', () => {
    const groups = listPreferenceCenterSubgroups({
      workEndAvailable: true,
      deskStartAvailable: true
    });
    const expRows = groups[0].rows;
    const workEndIdx = expRows.findIndex((r) => r.proxy === 'work-end');
    const deskStartIdx = expRows.findIndex((r) => r.proxy === 'desk-start');
    assert.ok(workEndIdx >= 0);
    assert.equal(deskStartIdx, workEndIdx + 1);
    assert.equal(expRows[deskStartIdx].testId, 'idle-desk-start');
  });

  it('reports Preferences Center trailing status and embeds in preferenceSheetEmbed + product-shell', () => {
    const storage = memoryStorage();
    const t = (k) => (k === 'PREF_CENTER_STATUS_OFF' ? 'Off' : k);
    assert.equal(readPreferenceCenterStatus('desk-start', { t, storage }), 'Off');
    setDeskStartPreference({ hour: 8, minute: 45 }, { storage });
    assert.equal(readPreferenceCenterStatus('desk-start', { t, storage }), '08:45');
    assert.equal(shouldEmbedPreferenceInSheet('desk-start'), true);
    assert.equal(
      PREFERENCE_SHEET_EMBED_SELECTORS['desk-start'],
      '#desk-start-preference-panel'
    );
    const productShellSrc = readFileSync(
      join(here, '../../e2e/helpers/product-shell.js'),
      'utf8'
    );
    assert.match(productShellSrc, /'desk-start': '#desk-start-preference-toggle'/);
  });
});
