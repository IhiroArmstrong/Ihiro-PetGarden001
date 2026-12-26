/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Regression guards for the six core practice stores under corrupt storage,
 * restricted localStorage, quota failures, and invalid dates / timestamps.
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import {
  PracticeDaysStore,
  PRACTICE_DAYS_STORAGE_KEY,
  migratePracticeDaysEntries
} from './PracticeDaysStore.js';
import {
  FocusSessionEndStore,
  FOCUS_SESSION_END_STORAGE_KEY
} from './FocusSessionEndStore.js';
import {
  DailyCompletionStore,
  DAILY_COMPLETION_STORAGE_KEY
} from './DailyCompletionStore.js';
import {
  HonestyBridgeStore,
  HONESTY_BRIDGE_STORAGE_KEY
} from './HonestyBridgeStore.js';
import {
  recordIntention,
  INTENTION_STORAGE_KEY
} from './SessionIntentionStore.js';
import {
  appendAwakenCheckIn,
  countMidCheckInsToday,
  isSameLocalDay,
  normalizeCheckInRows,
  recordAwakenCheckIn,
  AWAKEN_CHECKIN_STORAGE_KEY
} from './awakenCheckInStore.js';

const NOW = () => new Date(2026, 11, 26, 12, 0, 0);

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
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

function quotaError() {
  const err = new Error('quota');
  err.name = 'QuotaExceededError';
  return err;
}

function quotaStorage(initial = {}) {
  const backing = memoryStorage(initial);
  return {
    map: backing.map,
    getItem(key) {
      return backing.getItem(key);
    },
    setItem() {
      throw quotaError();
    },
    removeItem() {
      throw quotaError();
    }
  };
}

function throwingReadStorage() {
  return {
    getItem() {
      const err = new Error('denied');
      err.name = 'SecurityError';
      throw err;
    },
    setItem() {
      const err = new Error('denied');
      err.name = 'SecurityError';
      throw err;
    },
    removeItem() {
      throw new Error('denied');
    }
  };
}

const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

function installLocalStorage(storage) {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: storage
  });
}

afterEach(() => {
  if (originalDescriptor) {
    Object.defineProperty(globalThis, 'localStorage', originalDescriptor);
  } else {
    delete globalThis.localStorage;
  }
  delete Object.prototype.polluted;
});

describe('PracticeDaysStore storage resilience', () => {
  const corrupt = ['{', 'null', '[]', '"string"', '123', '{}', 'true', '{"days":null}', '{"days":{}}'];

  it('falls back to an empty ledger for malformed or non-object payloads', () => {
    for (const payload of corrupt) {
      const storage = memoryStorage({ [PRACTICE_DAYS_STORAGE_KEY]: payload });
      const store = new PracticeDaysStore({ storage, now: NOW });
      assert.deepEqual(store.getPracticeDayEntries(), []);
      assert.equal(store.getRecentStreakDays(), 0);
      assert.equal(store.getRingFilled(), 0);
    }
  });

  it('drops impossible calendar dates and keeps real leap days', () => {
    const storage = memoryStorage({
      [PRACTICE_DAYS_STORAGE_KEY]: JSON.stringify({
        days: [
          '2026-13-45',
          '2026-02-30',
          'not-a-date',
          '',
          { date: '2026-00-10', totalMinutes: 4 },
          { date: '2025-02-29', totalMinutes: 8 },
          { date: '2024-02-29', totalMinutes: 6 },
          { date: '2026-12-25', totalMinutes: 5 },
          { date: '2026-12-26', totalMinutes: 7 }
        ]
      })
    });
    const store = new PracticeDaysStore({ storage, now: NOW });
    assert.deepEqual(store.getPracticedDateKeys(), [
      '2024-02-29',
      '2026-12-25',
      '2026-12-26'
    ]);
    assert.equal(store.getRecentStreakDays(), 2);
    const rewritten = JSON.parse(storage.getItem(PRACTICE_DAYS_STORAGE_KEY));
    assert.deepEqual(
      rewritten.days.map((row) => row.date),
      ['2024-02-29', '2026-12-25', '2026-12-26']
    );
  });

  it('does not treat prototype keys as practice dates or pollute Object.prototype', () => {
    const storage = memoryStorage({
      [PRACTICE_DAYS_STORAGE_KEY]:
        '{"days":[{"date":"__proto__","totalMinutes":3},{"__proto__":{"polluted":true},"date":"2026-12-26","totalMinutes":2},{"constructor":{"prototype":{"polluted":true}},"date":"prototype","totalMinutes":1}]}'
    });
    const store = new PracticeDaysStore({ storage, now: NOW });
    assert.deepEqual(store.getPracticedDateKeys(), ['2026-12-26']);
    assert.equal(Object.prototype.polluted, undefined);
    assert.equal({}.polluted, undefined);
  });

  it('sanitizes negative, NaN, and non-finite minutes without NaN totals', () => {
    const migrated = migratePracticeDaysEntries([
      { date: '2026-12-26', totalMinutes: -3 },
      { date: '2026-12-25', totalMinutes: 'nope' },
      { date: '2026-12-24', totalMinutes: 1e309 }
    ]);
    assert.deepEqual(migrated.days, [
      { date: '2026-12-24', totalMinutes: null },
      { date: '2026-12-25', totalMinutes: null },
      { date: '2026-12-26', totalMinutes: null }
    ]);
    const storage = memoryStorage();
    const store = new PracticeDaysStore({ storage, now: NOW });
    store.markToday(NaN);
    store.markToday(Infinity);
    store.markToday(-9);
    assert.deepEqual(store.getPracticeDayEntries(), [
      { date: '2026-12-26', totalMinutes: 0 }
    ]);
  });

  it('survives throwing storage and keeps markToday in memory after quota failure', () => {
    const throwing = new PracticeDaysStore({ storage: throwingReadStorage(), now: NOW });
    assert.doesNotThrow(() => throwing.markToday(12));
    assert.equal(throwing.getRecentStreakDays(), 1);

    const storage = quotaStorage({
      [PRACTICE_DAYS_STORAGE_KEY]: JSON.stringify({
        days: [{ date: '2026-12-25', totalMinutes: 4 }]
      })
    });
    const store = new PracticeDaysStore({ storage, now: NOW });
    assert.doesNotThrow(() => store.markToday(9));
    assert.deepEqual(store.getPracticeDayEntries(), [
      { date: '2026-12-25', totalMinutes: 4 },
      { date: '2026-12-26', totalMinutes: 9 }
    ]);
  });

  it('works when storage is null', () => {
    const store = new PracticeDaysStore({ storage: null, now: NOW });
    store.markToday(3);
    assert.deepEqual(store.getPracticeDayEntries(), [
      { date: '2026-12-26', totalMinutes: 3 }
    ]);
  });
});

describe('FocusSessionEndStore storage resilience', () => {
  it('ignores corrupt payloads and non-positive timestamps', () => {
    for (const payload of ['{', 'null', '[]', '"x"', '123', '{}', '{"lastEndedAt":"abc"}', '{"lastEndedAt":-5}', '{"lastEndedAt":0}']) {
      const storage = memoryStorage({ [FOCUS_SESSION_END_STORAGE_KEY]: payload });
      const store = new FocusSessionEndStore({ storage, now: NOW });
      assert.equal(store.getLastEndedAt(), null);
      assert.equal(store.hasAnyFocusRecordEver(), false);
    }
  });

  it('keeps huge finite timestamps finite, matching the existing store contract', () => {
    const storage = memoryStorage({
      [FOCUS_SESSION_END_STORAGE_KEY]: JSON.stringify({ lastEndedAt: 1e20 })
    });
    const store = new FocusSessionEndStore({ storage, now: NOW });
    assert.equal(store.getLastEndedAt(), 1e20);
    assert.equal(Number.isFinite(store.getLastEndedAt()), true);

    const fresh = memoryStorage();
    const writer = new FocusSessionEndStore({ storage: fresh, now: NOW });
    writer.recordSessionEnded(Number.MAX_VALUE);
    assert.equal(writer.getLastEndedAt(), Number.MAX_VALUE);
    writer.recordSessionEnded(Infinity);
    writer.recordSessionEnded(NaN);
    assert.equal(writer.getLastEndedAt(), Number.MAX_VALUE);

    writer.recordSessionEnded(1_700_000_000_000);
    assert.equal(writer.getLastEndedAt(), 1_700_000_000_000);
  });

  it('keeps the in-memory end time when reads or writes throw', () => {
    const store = new FocusSessionEndStore({ storage: throwingReadStorage(), now: NOW });
    assert.doesNotThrow(() => store.recordSessionEnded(1_700_000_000_000));
    assert.equal(store.getLastEndedAt(), 1_700_000_000_000);

    const quota = new FocusSessionEndStore({
      storage: quotaStorage({
        [FOCUS_SESSION_END_STORAGE_KEY]: JSON.stringify({ lastEndedAt: 1000 })
      }),
      now: NOW
    });
    assert.doesNotThrow(() => quota.recordSessionEnded(2000));
    assert.equal(quota.getLastEndedAt(), 2000);
  });
});

describe('DailyCompletionStore storage resilience', () => {
  it('falls back safely for corrupt payloads and drops invalid sessions', () => {
    for (const payload of ['{', 'null', '[]', '"x"', '{}', '{"dateKey":"2026-12-26"}']) {
      const storage = memoryStorage({ [DAILY_COMPLETION_STORAGE_KEY]: payload });
      const store = new DailyCompletionStore({ storage, now: NOW });
      assert.equal(store.hasCompletedToday(), false);
      assert.equal(store.getTodayTotalMinutes(), 0);
    }

    const storage = memoryStorage({
      [DAILY_COMPLETION_STORAGE_KEY]: JSON.stringify({
        dateKey: '2026-12-26',
        sessions: [
          null,
          1,
          'x',
          { completedAt: 1, durationMinutes: -2 },
          { completedAt: 'a', durationMinutes: 3 },
          { completedAt: 1e20, durationMinutes: 5 },
          { completedAt: 10, durationMinutes: 4 }
        ],
        celebrated: 'yes'
      })
    });
    const store = new DailyCompletionStore({ storage, now: NOW });
    assert.deepEqual(store.getTodaySessions(), [
      { completedAt: 1e20, durationMinutes: 5 },
      { completedAt: 10, durationMinutes: 4 }
    ]);
    assert.equal(store.getTodayTotalMinutes(), 9);
    assert.equal(Number.isFinite(store.getTodayTotalMinutes()), true);
    assert.equal(store.hasCelebratedToday(), false);
  });

  it('resets an invalid stored dateKey instead of treating it as today', () => {
    const storage = memoryStorage({
      [DAILY_COMPLETION_STORAGE_KEY]: JSON.stringify({
        dateKey: 'not-a-date',
        sessions: [{ completedAt: 1, durationMinutes: 3 }]
      })
    });
    const store = new DailyCompletionStore({ storage, now: NOW });
    assert.equal(store.hasCompletedToday(), false);
    assert.equal(store.getState().dateKey, '2026-12-26');
  });

  it('keeps today\'s completion in memory when storage throws', () => {
    const store = new DailyCompletionStore({ storage: throwingReadStorage(), now: NOW });
    assert.doesNotThrow(() => store.recordCompletion(10));
    assert.doesNotThrow(() => store.markCelebratedToday());
    assert.equal(store.getTodayTotalMinutes(), 10);
    assert.equal(store.hasCelebratedToday(), true);

    const quota = new DailyCompletionStore({
      storage: quotaStorage({
        [DAILY_COMPLETION_STORAGE_KEY]: JSON.stringify({
          dateKey: '2026-12-26',
          sessions: [{ completedAt: 5, durationMinutes: 2 }],
          celebrated: false
        })
      }),
      now: NOW
    });
    assert.doesNotThrow(() => quota.recordCompletion(8));
    assert.equal(quota.getTodayTotalMinutes(), 10);
  });

  it('ignores non-positive and non-finite durations', () => {
    const storage = memoryStorage();
    const store = new DailyCompletionStore({ storage, now: NOW });
    assert.equal(store.recordCompletion(0), null);
    assert.equal(store.recordCompletion(-1), null);
    assert.equal(store.recordCompletion(NaN), null);
    assert.equal(store.recordCompletion(Infinity), null);
    assert.equal(store.hasCompletedToday(), false);
  });
});

describe('HonestyBridgeStore storage resilience', () => {
  it('treats corrupt or mistyped payloads as not shown', () => {
    for (const payload of [
      '{',
      'null',
      '[]',
      '"x"',
      '{}',
      '{"dateKey":"2026-12-26"}',
      '{"dateKey":1,"shown":true}',
      '{"dateKey":"2026-12-26","shown":"true"}'
    ]) {
      const storage = memoryStorage({ [HONESTY_BRIDGE_STORAGE_KEY]: payload });
      const store = new HonestyBridgeStore({ storage, now: NOW });
      assert.equal(store.hasShownToday(), false);
    }
  });

  it('keeps markShown in memory after QuotaExceededError when old state exists', () => {
    const storage = quotaStorage({
      [HONESTY_BRIDGE_STORAGE_KEY]: JSON.stringify({
        dateKey: '2026-12-26',
        shown: false
      })
    });
    const store = new HonestyBridgeStore({ storage, now: NOW });
    assert.doesNotThrow(() => store.markShown());
    assert.equal(store.hasShownToday(), true);
    assert.equal(store.hasShownToday(), true);
  });

  it('does not throw when storage access throws', () => {
    const store = new HonestyBridgeStore({ storage: throwingReadStorage(), now: NOW });
    assert.doesNotThrow(() => store.markShown());
    assert.equal(store.hasShownToday(), true);
  });

  it('resets shown on the next local day', () => {
    let current = new Date(2026, 11, 26, 12);
    const storage = memoryStorage();
    const store = new HonestyBridgeStore({ storage, now: () => current });
    store.markShown();
    assert.equal(store.hasShownToday(), true);
    current = new Date(2026, 11, 27, 0, 5);
    assert.equal(store.hasShownToday(), false);
  });
});

describe('SessionIntentionStore storage resilience', () => {
  it('recovers from corrupt payloads and does not throw on quota or denied storage', () => {
    const storage = memoryStorage({ [INTENTION_STORAGE_KEY]: '{bad' });
    installLocalStorage(storage);
    const entry = recordIntention('hello', { now: () => 1000 });
    assert.equal(entry.text, 'hello');
    assert.deepEqual(JSON.parse(storage.getItem(INTENTION_STORAGE_KEY)), [
      { text: 'hello', source: 'typed', timestamp: 1000 }
    ]);

    installLocalStorage(quotaStorage({
      [INTENTION_STORAGE_KEY]: JSON.stringify([
        { text: 'kept', source: 'typed', timestamp: 1 }
      ])
    }));
    assert.doesNotThrow(() => recordIntention('lost', { now: () => 2000 }));

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        const err = new Error('denied');
        err.name = 'SecurityError';
        throw err;
      }
    });
    assert.doesNotThrow(() => recordIntention('private', { now: () => 3000 }));
  });

  it('falls back to now for non-finite or out-of-range clocks and ignores empty text', () => {
    const storage = memoryStorage();
    installLocalStorage(storage);
    assert.equal(recordIntention('   '), null);
    for (const bad of [NaN, Infinity, -Infinity, 1e20]) {
      const entry = recordIntention('t', { now: () => bad });
      assert.ok(Number.isFinite(entry.timestamp));
      assert.ok(Number.isFinite(new Date(entry.timestamp).getTime()));
    }
  });
});

describe('awakenCheckInStore storage resilience', () => {
  beforeEach(() => {
    installLocalStorage(memoryStorage());
  });

  it('drops malformed rows and out-of-range timestamps', () => {
    const rows = normalizeCheckInRows([
      null,
      1,
      { sessionId: 1, ts: 1 },
      { sessionId: 'x', ts: null, label: 'ease' },
      { sessionId: 'y', ts: 5, label: 'angry' },
      { sessionId: 'far', ts: 1e20, label: 'ease', phase: 'mid' },
      { sessionId: 'inf', ts: Infinity, label: 'ease', phase: 'mid' },
      { sessionId: 'nan', ts: NaN, label: 'ease', phase: 'mid' },
      { sessionId: 'ok', ts: 5, label: null, phase: 'mid' }
    ]);
    assert.deepEqual(rows.map((row) => row.sessionId), ['ok']);
    assert.deepEqual(normalizeCheckInRows(null), []);
    assert.deepEqual(normalizeCheckInRows({}), []);
  });

  it('does not count an out-of-range timestamp as a mid check-in today', () => {
    const ref = new Date(2026, 11, 26, 18, 0, 0);
    assert.equal(isSameLocalDay(1e20, ref), false);
    assert.equal(isSameLocalDay(Infinity, ref), false);
    assert.equal(isSameLocalDay(NaN, ref), false);
    assert.equal(
      countMidCheckInsToday(
        [{ sessionId: 'far', ts: 1e20, label: 'ease', phase: 'mid' }],
        ref
      ),
      0
    );
    assert.equal(
      countMidCheckInsToday(
        [{ sessionId: 'ok', ts: ref.getTime(), label: 'ease', phase: 'mid' }],
        ref
      ),
      1
    );
  });

  it('sanitizes non-finite write timestamps and reports quota failure', () => {
    const storage = memoryStorage();
    installLocalStorage(storage);
    assert.equal(
      appendAwakenCheckIn({ sessionId: 'n', ts: NaN, label: 'ease', phase: 'mid' }),
      true
    );
    assert.equal(
      appendAwakenCheckIn({ sessionId: 'far', ts: 1e20, label: 'tired', phase: 'end' }),
      true
    );
    const stored = JSON.parse(storage.getItem(AWAKEN_CHECKIN_STORAGE_KEY));
    assert.equal(stored.length, 2);
    assert.ok(stored.every((row) => Number.isFinite(row.ts) && Number.isFinite(new Date(row.ts).getTime())));

    installLocalStorage(quotaStorage());
    assert.equal(
      recordAwakenCheckIn('ease', { sessionId: 'q', phase: 'mid' }),
      false
    );
  });

  it('survives corrupt JSON already in storage', () => {
    const storage = memoryStorage({ [AWAKEN_CHECKIN_STORAGE_KEY]: '{bad' });
    installLocalStorage(storage);
    assert.equal(
      appendAwakenCheckIn({ sessionId: 'z', ts: 9, label: 'ease', phase: 'mid' }),
      true
    );
    const stored = JSON.parse(storage.getItem(AWAKEN_CHECKIN_STORAGE_KEY));
    assert.deepEqual(stored.map((row) => row.sessionId), ['z']);
  });
});
