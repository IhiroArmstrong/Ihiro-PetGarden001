/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  PRACTICE_DAYS_STORAGE_KEY,
  PracticeDaysStore
} from './PracticeDaysStore.js';
import {
  REMINDER_QUOTA_STORAGE_KEY,
  ReminderQuotaManager,
  SHARED_DAILY_REMINDER_LIMIT
} from './ReminderQuotaManager.js';
import {
  RITUAL_COMPLETION_STORAGE_KEY,
  RitualCompletionStore
} from './RitualCompletionStore.js';
import {
  MILESTONE_GLOW_STORAGE_KEY,
  MilestoneGlowStore
} from './MilestoneGlowStore.js';
import {
  AWAKEN_CHECKIN_STORAGE_KEY,
  appendAwakenCheckIn,
  localDayKey
} from './awakenCheckInStore.js';
import { getLocalDateKey } from '../utils/localDate.js';
import { getStorage, setStorage } from '../utils/Storage.js';

function createFailingWriteStorage(seed = {}, failWrites = false) {
  const values = new Map(Object.entries(seed));
  let shouldFailWrite = failWrites;
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      if (shouldFailWrite) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
    setFailWrite(flag) {
      shouldFailWrite = flag;
    },
    _values: values
  };
}

describe('getLocalDateKey and localDayKey guards', () => {
  it('returns YYYY-MM-DD for a valid local Date', () => {
    const key = getLocalDateKey(new Date(2026, 11, 18, 15, 30, 0));
    assert.equal(key, '2026-12-18');
    assert.equal(localDayKey(new Date(2026, 11, 18, 15, 30, 0)), '2026-12-18');
  });

  it('falls back to now for null, Invalid Date, and non-date garbage (no throw / no NaN-NaN-NaN)', () => {
    const today = getLocalDateKey(new Date());
    assert.equal(getLocalDateKey(null), today);
    assert.equal(getLocalDateKey(new Date(Number.NaN)), today);
    assert.equal(getLocalDateKey('not-a-date'), today);
    assert.equal(localDayKey(null), today);
    assert.equal(localDayKey(new Date(Number.NaN)), today);
    assert.match(getLocalDateKey(undefined), /^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('ReminderQuotaManager dailyLimit and QuotaExceeded resilience', () => {
  it('sanitizes NaN / Infinity / negative dailyLimit instead of bypassing the cap', () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -3, 'nope']) {
      const manager = new ReminderQuotaManager({
        dailyLimit: /** @type {any} */ (bad),
        storage: null
      });
      assert.equal(manager.dailyLimit, SHARED_DAILY_REMINDER_LIMIT);
      assert.equal(manager.tryConsume(), true);
      assert.equal(manager.tryConsume(), true);
      assert.equal(manager.tryConsume(), true);
      assert.equal(manager.tryConsume(), false);
    }
  });

  it('preserves in-memory consume count when setItem throws QuotaExceededError', () => {
    const storage = createFailingWriteStorage({
      [REMINDER_QUOTA_STORAGE_KEY]: JSON.stringify({
        dateKey: '2026-12-18',
        count: 1
      })
    });
    const manager = new ReminderQuotaManager({
      storage,
      now: () => new Date(2026, 11, 18, 10, 0, 0)
    });
    assert.equal(manager.getState().count, 1);

    storage.setFailWrite(true);
    assert.equal(manager.tryConsume(), true);
    assert.equal(manager.getState().count, 2);
    assert.equal(manager.tryConsume(), true);
    assert.equal(manager.getState().count, 3);
    assert.equal(manager.tryConsume(), false);
    assert.equal(manager.getRemaining(), 0);
  });
});

describe('PracticeDaysStore / RitualCompletionStore / MilestoneGlowStore QuotaExceeded', () => {
  it('PracticeDaysStore keeps markToday minutes in memory after QuotaExceededError', () => {
    const storage = createFailingWriteStorage({
      [PRACTICE_DAYS_STORAGE_KEY]: JSON.stringify({
        days: [{ date: '2026-12-17', totalMinutes: 10 }]
      })
    });
    const store = new PracticeDaysStore({
      storage,
      now: () => new Date(2026, 11, 18, 9, 0, 0)
    });
    storage.setFailWrite(true);
    store.markToday(25);
    assert.deepEqual(store.getPracticeDayEntries(), [
      { date: '2026-12-17', totalMinutes: 10 },
      { date: '2026-12-18', totalMinutes: 25 }
    ]);
    // subsequent read must not revert to stale storage
    store.markToday(5);
    assert.equal(
      store.getPracticeDayEntries().find((d) => d.date === '2026-12-18')
        ?.totalMinutes,
      30
    );
  });

  it('RitualCompletionStore keeps recorded entries after QuotaExceededError', () => {
    const storage = createFailingWriteStorage();
    const store = new RitualCompletionStore({
      storage,
      now: () => new Date(2026, 11, 18, 9, 0, 0)
    });
    storage.setFailWrite(true);
    const entry = store.recordCompletion('morning', {
      selections: { pace: 'slow' }
    });
    assert.ok(entry);
    assert.equal(store.getEntries().length, 1);
    assert.equal(store.getEntries()[0].ritualId, 'morning');
    // second write still appends in memory
    store.recordCompletion('morning', { selections: { pace: 'steady' } });
    assert.equal(store.getEntries().length, 2);
  });

  it('MilestoneGlowStore keeps claimed glow after QuotaExceededError', () => {
    const storage = createFailingWriteStorage();
    const store = new MilestoneGlowStore({ storage });
    storage.setFailWrite(true);
    assert.equal(store.markPlayed('streak-7'), true);
    assert.equal(store.getPlayedIds().has('streak-7'), true);
    assert.equal(store.markPlayed('streak-7'), false);
    assert.deepEqual(
      store.getRecords().map((r) => r.id),
      ['streak-7']
    );
  });
});

describe('Storage.setStorage reports QuotaExceeded failure', () => {
  it('returns false when localStorage.setItem throws and true on success', () => {
    const previous = globalThis.localStorage;
    const values = new Map();
    let fail = false;
    globalThis.localStorage = {
      getItem(key) {
        return values.has(key) ? values.get(key) : null;
      },
      setItem(key, value) {
        if (fail) {
          const err = new Error('QuotaExceededError');
          err.name = 'QuotaExceededError';
          throw err;
        }
        values.set(key, String(value));
      },
      removeItem(key) {
        values.delete(key);
      }
    };

    try {
      assert.equal(setStorage('k', { a: 1 }), true);
      assert.deepEqual(getStorage('k', null), { a: 1 });
      fail = true;
      assert.equal(setStorage('k', { a: 2 }), false);
      assert.deepEqual(getStorage('k', null), { a: 1 });
      assert.equal(
        appendAwakenCheckIn(
          {
            sessionId: 's1',
            ts: Date.now(),
            label: 'ease',
            phase: 'mid'
          },
          AWAKEN_CHECKIN_STORAGE_KEY
        ),
        false
      );
    } finally {
      globalThis.localStorage = previous;
    }
  });
});
