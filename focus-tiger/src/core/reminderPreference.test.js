/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  REMINDER_GENTLE_WAITING_MESSAGE_KEY,
  REMINDER_DAILY_BLURB_MESSAGE_KEY,
  REMINDER_PAST_TIME_NOTE_KEY,
  REMINDER_PRACTICED_TODAY_NOTE_KEY,
  REMINDER_PREFERENCE_STORAGE_KEY,
  evaluateInAppReminderBanner,
  getReminderPreference,
  resolveReminderPreferencePanelNotes,
  setReminderPreference,
  noteInAppReminderBannerDisplayed,
  shouldNoteInAppReminderBannerDisplayed
} from './reminderPreference.js';
import {
  RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
  RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY
} from './returnAfterGapWelcome.js';

function createStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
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

test('get/set reminder preference round-trips; null clears (no enabled field)', () => {
  const storage = createStorage();
  assert.equal(getReminderPreference({ storage }), null);

  assert.equal(setReminderPreference({ hour: 9, minute: 30 }, { storage }), true);
  assert.deepEqual(getReminderPreference({ storage }), { hour: 9, minute: 30 });

  assert.equal(setReminderPreference(null, { storage }), true);
  assert.equal(getReminderPreference({ storage }), null);
  assert.equal(storage.getItem(REMINDER_PREFERENCE_STORAGE_KEY), null);
});

test('presence means on: unrecognized extra fields ignored, shape stays { hour, minute }', () => {
  const storage = createStorage({
    [REMINDER_PREFERENCE_STORAGE_KEY]: JSON.stringify({
      hour: 8,
      minute: 15,
      enabled: false
    })
  });
  // 存在即代表已开启；不读取/不保留 enabled 字段
  assert.deepEqual(getReminderPreference({ storage }), { hour: 8, minute: 15 });
});

test('unset reminder time → banner candidate does not show', () => {
  const storage = createStorage();
  const result = evaluateInAppReminderBanner({
    storage,
    now: () => new Date(2026, 6, 22, 18, 0),
    hasCompletedToday: () => false
  });
  assert.deepEqual(result, { shouldShow: false, messageKey: null });
});

test('cleared (null) preference → banner candidate does not show', () => {
  const storage = createStorage();
  setReminderPreference({ hour: 9, minute: 0 }, { storage });
  setReminderPreference(null, { storage });

  const result = evaluateInAppReminderBanner({
    storage,
    now: () => new Date(2026, 6, 22, 18, 0),
    hasCompletedToday: () => false
  });
  assert.deepEqual(result, { shouldShow: false, messageKey: null });
});

test('before reminder time → banner candidate does not show', () => {
  const storage = createStorage();
  setReminderPreference({ hour: 20, minute: 0 }, { storage });

  const result = evaluateInAppReminderBanner({
    storage,
    now: () => new Date(2026, 6, 22, 19, 59),
    hasCompletedToday: () => false
  });
  assert.deepEqual(result, { shouldShow: false, messageKey: null });
});

test('already completed today → banner candidate does not show', () => {
  const storage = createStorage();
  setReminderPreference({ hour: 9, minute: 0 }, { storage });

  const result = evaluateInAppReminderBanner({
    storage,
    now: () => new Date(2026, 6, 22, 18, 0),
    hasCompletedToday: () => true
  });
  assert.deepEqual(result, { shouldShow: false, messageKey: null });
});

test('SC-03: a due reminder keeps home clear and preserves the saved reminder', () => {
  const storage = createStorage();
  setReminderPreference({ hour: 9, minute: 0 }, { storage });

  const result = evaluateInAppReminderBanner({
    storage,
    now: () => new Date(2026, 6, 22, 9, 0),
    hasCompletedToday: () => false
  });
  assert.deepEqual(result, {
    shouldShow: false,
    messageKey: null
  });
  assert.equal(result.messageKey, null);
  assert.equal(getReminderPreference({ storage }).hour, 9);
  assert.equal(getReminderPreference({ storage }).minute, 0);
});

test('panel notes: daily blurb always; past time soft note when enabled and not completed', () => {
  const notes = resolveReminderPreferencePanelNotes({
    enabled: true,
    preference: { hour: 9, minute: 0 },
    now: () => new Date(2026, 6, 22, 16, 4),
    hasCompletedToday: () => false
  });
  assert.equal(notes.dailyBlurbKey, REMINDER_DAILY_BLURB_MESSAGE_KEY);
  assert.equal(notes.statusNoteKey, REMINDER_PAST_TIME_NOTE_KEY);
});

test('panel notes: practiced today wins over past-time note; time still editable (UI)', () => {
  const notes = resolveReminderPreferencePanelNotes({
    enabled: true,
    preference: { hour: 9, minute: 0 },
    now: () => new Date(2026, 6, 22, 16, 4),
    hasCompletedToday: () => true
  });
  assert.equal(notes.dailyBlurbKey, REMINDER_DAILY_BLURB_MESSAGE_KEY);
  assert.equal(notes.statusNoteKey, REMINDER_PRACTICED_TODAY_NOTE_KEY);
});

test('panel notes: future time + not completed → no status soft note', () => {
  const notes = resolveReminderPreferencePanelNotes({
    enabled: true,
    preference: { hour: 20, minute: 0 },
    now: () => new Date(2026, 6, 22, 16, 4),
    hasCompletedToday: false
  });
  assert.equal(notes.statusNoteKey, null);
});

test('panel notes: disabled → no status soft note even if past', () => {
  const notes = resolveReminderPreferencePanelNotes({
    enabled: false,
    preference: { hour: 9, minute: 0 },
    now: () => new Date(2026, 6, 22, 16, 4),
    hasCompletedToday: false
  });
  assert.equal(notes.statusNoteKey, null);
});

test('noteInAppReminderBannerDisplayed marks visitKey once for return welcome', () => {
  const storage = createStorage();
  const visitKey = '2026-12-18';
  noteInAppReminderBannerDisplayed(
    { visitKey },
    RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
    storage
  );
  assert.equal(storage.getItem(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY), visitKey);
  noteInAppReminderBannerDisplayed(
    { visitKey },
    RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
    storage
  );
  assert.equal(storage.getItem(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY), visitKey);
});

test('shouldNoteInAppReminderBannerDisplayed skips covered or unpainted banner', () => {
  const banner = {
    hidden: false,
    classList: { contains: (name) => name === 'is-visible' }
  };
  assert.equal(shouldNoteInAppReminderBannerDisplayed(banner, {
    querySelector: () => null
  }), true);
  assert.equal(shouldNoteInAppReminderBannerDisplayed(banner, {
    querySelector: () => ({
      hidden: false,
      classList: { contains: (name) => name === 'is-visible' }
    })
  }), false);
  assert.equal(
    shouldNoteInAppReminderBannerDisplayed(
      { hidden: true, classList: { contains: () => true } },
      { querySelector: () => null }
    ),
    false
  );
});

test('noteInAppReminderBannerDisplayed does not write when caller skips commit', () => {
  const storage = createStorage();
  const banner = {
    hidden: false,
    classList: { contains: (name) => name === 'is-visible' }
  };
  const coveringDoc = {
    querySelector: () => ({
      hidden: false,
      classList: { contains: (name) => name === 'is-visible' }
    })
  };
  assert.equal(shouldNoteInAppReminderBannerDisplayed(banner, coveringDoc), false);
  assert.equal(storage.getItem(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY), null);
});

test('noteInAppReminderBannerDisplayed ignores gentle reminder key', () => {
  const storage = createStorage();
  noteInAppReminderBannerDisplayed(
    { visitKey: '2026-12-18' },
    REMINDER_GENTLE_WAITING_MESSAGE_KEY,
    storage
  );
  assert.equal(storage.getItem(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY), null);
});
