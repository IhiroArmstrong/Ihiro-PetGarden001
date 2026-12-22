/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guards for six local persistence stores: DailyCompletionStore,
// PracticeDaysStore, RitualCompletionStore, LotusPondStore, MilestoneGlowStore,
// inAppNotificationStore. Pure Node, offline, no mock.module.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  DailyCompletionStore,
  DAILY_COMPLETION_STORAGE_KEY
} from './DailyCompletionStore.js';
import {
  PracticeDaysStore,
  PRACTICE_DAYS_STORAGE_KEY,
  PRACTICE_DAYS_MAX_ENTRIES
} from './PracticeDaysStore.js';
import {
  RitualCompletionStore,
  RITUAL_COMPLETION_STORAGE_KEY
} from './RitualCompletionStore.js';
import {
  LotusPondStore,
  LOTUS_POND_STORAGE_KEY
} from './LotusPondStore.js';
import {
  MilestoneGlowStore,
  MILESTONE_GLOW_STORAGE_KEY
} from './MilestoneGlowStore.js';
import { InAppNotificationStore } from './inAppNotificationStore.js';
import { IN_APP_NOTIFICATION_STORAGE_KEY } from './inAppNotificationCatalog.js';
import { getLocalDateKey } from '../utils/localDate.js';

function createStorage(seed) {
  const values = new Map(seed ? Object.entries(seed) : []);
  return {
    values,
    failWrite: false,
    throwRead: false,
    getItem(k) {
      if (this.throwRead) throw new Error('SecurityError');
      return values.has(k) ? values.get(k) : null;
    },
    setItem(k, v) {
      if (this.failWrite) {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      values.set(k, String(v));
    },
    removeItem(k) {
      values.delete(k);
    }
  };
}

const NOW = () => new Date(2026, 11, 22, 10);
const TODAY = getLocalDateKey(NOW());

function notif(id, extra = {}) {
  return {
    id,
    eventId: 'e',
    dedupeKey: 'd',
    bodyKey: 'b',
    createdAt: '2026-12-22T00:00:00.000Z',
    readAt: null,
    ...extra
  };
}
const META = {
  dayKey: TODAY,
  dedupeComposite: 'e:u',
  dedupeIso: '2026-12-22T01:00:00.000Z',
  dailyCountAfter: 1
};

describe('DailyCompletionStore edge guard', () => {
  it('recovers from corrupt JSON and keeps recording', () => {
    const storage = createStorage({ [DAILY_COMPLETION_STORAGE_KEY]: '{bad' });
    const store = new DailyCompletionStore({ storage, now: NOW });
    assert.equal(store.hasCompletedToday(), false);
    assert.ok(store.recordCompletion(10));
    assert.equal(store.getTodaySessions().length, 1);
  });

  it('drops stored sessions with non-finite, negative or non-positive minutes', () => {
    const storage = createStorage({
      [DAILY_COMPLETION_STORAGE_KEY]:
        '{"dateKey":"' +
        TODAY +
        '","sessions":[{"completedAt":1,"durationMinutes":1e309},{"completedAt":1,"durationMinutes":-5},{"completedAt":1e309,"durationMinutes":5},{"completedAt":1,"durationMinutes":5},null,"x"]}'
    });
    const store = new DailyCompletionStore({ storage, now: NOW });
    assert.deepEqual(
      store.getTodaySessions().map((s) => s.durationMinutes),
      [5]
    );
    assert.equal(store.getTodayTotalMinutes(), 5);
  });

  it('rejects Infinity / NaN / negative durations without writing', () => {
    const storage = createStorage();
    const store = new DailyCompletionStore({ storage, now: NOW });
    assert.equal(store.recordCompletion(Infinity), null);
    assert.equal(store.recordCompletion(NaN), null);
    assert.equal(store.recordCompletion(-3), null);
    assert.equal(store.hasCompletedToday(), false);
  });

  it('keeps today total finite when huge stored minutes overflow the sum', () => {
    const storage = createStorage({
      [DAILY_COMPLETION_STORAGE_KEY]: JSON.stringify({
        dateKey: TODAY,
        sessions: [
          { completedAt: 1, durationMinutes: 1e308 },
          { completedAt: 1, durationMinutes: 1e308 }
        ]
      })
    });
    const store = new DailyCompletionStore({ storage, now: NOW });
    const total = store.getTodayTotalMinutes();
    assert.equal(Number.isFinite(total), true);
    assert.equal(total, 1e308);
  });

  it('treats prototype-like dateKey as another day without polluting prototypes', () => {
    const storage = createStorage({
      [DAILY_COMPLETION_STORAGE_KEY]:
        '{"dateKey":"__proto__","sessions":[{"completedAt":1,"durationMinutes":5}],"constructor":{"x":1}}'
    });
    const store = new DailyCompletionStore({ storage, now: NOW });
    assert.equal(store.hasCompletedToday(), false);
    assert.equal(store.getState().dateKey, TODAY);
    assert.equal(Object.prototype.x, undefined);
  });

  it('keeps runtime sessions after quota failure and persists once writes recover', () => {
    const storage = createStorage();
    const store = new DailyCompletionStore({ storage, now: NOW });
    storage.failWrite = true;
    store.recordCompletion(10);
    store.recordCompletion(15);
    assert.equal(store.getTodaySessions().length, 2);
    assert.equal(store.getTodayTotalMinutes(), 25);
    storage.failWrite = false;
    store.markCelebratedToday();
    const reloaded = new DailyCompletionStore({ storage, now: NOW });
    assert.equal(reloaded.getTodaySessions().length, 2);
    assert.equal(reloaded.hasCelebratedToday(), true);
  });

  it('does not throw when storage.getItem throws', () => {
    const storage = createStorage();
    storage.throwRead = true;
    const store = new DailyCompletionStore({ storage, now: NOW });
    assert.equal(store.hasCompletedToday(), false);
    store.recordCompletion(5);
    assert.equal(store.getTodaySessions().length, 1);
  });

  it('returns copies so callers cannot mutate stored sessions', () => {
    const store = new DailyCompletionStore({ storage: null, now: NOW });
    store.recordCompletion(5);
    const sessions = store.getTodaySessions();
    sessions[0].durationMinutes = 999;
    sessions.length = 0;
    assert.equal(store.getTodayTotalMinutes(), 5);
    assert.equal(store.getTodaySessions().length, 1);
  });
});

describe('PracticeDaysStore edge guard', () => {
  it('recovers from corrupt JSON on next markToday', () => {
    const storage = createStorage({ [PRACTICE_DAYS_STORAGE_KEY]: '{bad' });
    const store = new PracticeDaysStore({ storage, now: NOW });
    assert.deepEqual(store.getPracticedDateKeys(), []);
    store.markToday(5);
    assert.deepEqual(store.getPracticeDayEntries(), [
      { date: TODAY, totalMinutes: 5 }
    ]);
  });

  it('skips corrupt date keys and non-object rows', () => {
    const storage = createStorage({
      [PRACTICE_DAYS_STORAGE_KEY]: JSON.stringify({
        days: ['2026-1-2', { date: 20261222 }, null, 7, { date: TODAY, totalMinutes: 3 }]
      })
    });
    const store = new PracticeDaysStore({ storage, now: NOW });
    assert.deepEqual(store.getPracticeDayEntries(), [
      { date: TODAY, totalMinutes: 3 }
    ]);
  });

  it('merges legacy string + object duplicate for the same day without doubling', () => {
    const storage = createStorage({
      [PRACTICE_DAYS_STORAGE_KEY]: JSON.stringify({
        days: [TODAY, { date: TODAY, totalMinutes: 15 }]
      })
    });
    const store = new PracticeDaysStore({ storage, now: NOW });
    assert.deepEqual(store.getPracticeDayEntries(), [
      { date: TODAY, totalMinutes: 15 }
    ]);
  });

  it('does not turn duplicate-day minutes into null on overflow', () => {
    const storage = createStorage({
      [PRACTICE_DAYS_STORAGE_KEY]: JSON.stringify({
        days: [
          { date: TODAY, totalMinutes: 1e308 },
          { date: TODAY, totalMinutes: 1e308 }
        ]
      })
    });
    const store = new PracticeDaysStore({ storage, now: NOW });
    const [row] = store.getPracticeDayEntries();
    assert.equal(row.totalMinutes, 1e308);
    const reloaded = new PracticeDaysStore({ storage, now: NOW });
    assert.equal(reloaded.getPracticeDayEntries()[0].totalMinutes, 1e308);
  });

  it('does not turn today minutes into null when markToday overflows', () => {
    const storage = createStorage({
      [PRACTICE_DAYS_STORAGE_KEY]: JSON.stringify({
        days: [{ date: TODAY, totalMinutes: 1e308 }]
      })
    });
    const store = new PracticeDaysStore({ storage, now: NOW });
    store.markToday(1e308);
    assert.equal(store.getPracticeDayEntries()[0].totalMinutes, 1e308);
    const persisted = JSON.parse(storage.values.get(PRACTICE_DAYS_STORAGE_KEY));
    assert.equal(persisted.days[0].totalMinutes, 1e308);
  });

  it('ignores Infinity / NaN / negative markToday minutes but still lights the day', () => {
    const store = new PracticeDaysStore({ storage: createStorage(), now: NOW });
    store.markToday(Infinity);
    store.markToday(NaN);
    store.markToday(-4);
    assert.deepEqual(store.getPracticeDayEntries(), [
      { date: TODAY, totalMinutes: 0 }
    ]);
  });

  it('caps stored days at the max entries window', () => {
    const days = [];
    for (let i = 0; i < PRACTICE_DAYS_MAX_ENTRIES + 5; i += 1) {
      const d = new Date(2026, 5, 1 + i);
      days.push({ date: getLocalDateKey(d), totalMinutes: 1 });
    }
    const storage = createStorage({
      [PRACTICE_DAYS_STORAGE_KEY]: JSON.stringify({ days })
    });
    const store = new PracticeDaysStore({ storage, now: NOW });
    store.markToday(2);
    assert.equal(store.getPracticeDayEntries().length, PRACTICE_DAYS_MAX_ENTRIES);
    assert.ok(store.getPracticedDateKeys().includes(TODAY));
  });

  it('keeps minutes in memory after quota failure and across reads', () => {
    const storage = createStorage();
    const store = new PracticeDaysStore({ storage, now: NOW });
    storage.failWrite = true;
    store.markToday(12);
    assert.equal(store.getPracticeDayEntries()[0].totalMinutes, 12);
    store.markToday(3);
    assert.equal(store.getPracticeDayEntries()[0].totalMinutes, 15);
    storage.failWrite = false;
    store.reloadFromStorage();
    store.markToday(1);
    const reloaded = new PracticeDaysStore({ storage, now: NOW });
    assert.equal(reloaded.getPracticeDayEntries()[0].totalMinutes, 16);
  });

  it('returns [] for invalid getLastNDays arguments', () => {
    const store = new PracticeDaysStore({ storage: createStorage(), now: NOW });
    assert.deepEqual(store.getLastNDays(NaN), []);
    assert.deepEqual(store.getLastNDays(-1), []);
    assert.deepEqual(store.getLastNDays(Infinity), []);
  });
});

describe('RitualCompletionStore edge guard', () => {
  it('falls back to now when meta.at is not a non-empty string', () => {
    const storage = createStorage();
    const store = new RitualCompletionStore({ storage, now: NOW });
    const entry = store.recordCompletion('morning', { at: 12345 });
    assert.equal(entry.at, NOW().toISOString());
    assert.equal(store.getEntries()[0].at, NOW().toISOString());
    store.recordCompletion('morning', { at: '' });
    assert.equal(store.getEntries()[1].at, NOW().toISOString());
    const reloaded = new RitualCompletionStore({ storage, now: NOW });
    assert.ok(reloaded.getEntries().every((e) => e.at === NOW().toISOString()));
  });

  it('keeps explicit string timestamps', () => {
    const store = new RitualCompletionStore({ storage: createStorage(), now: NOW });
    store.recordCompletion('morning', { at: '2026-08-10T04:00:00.000Z' });
    assert.equal(store.getEntries()[0].at, '2026-08-10T04:00:00.000Z');
  });

  it('ignores array selections instead of storing index keys', () => {
    const store = new RitualCompletionStore({ storage: createStorage(), now: NOW });
    store.recordCompletion('morning', { selections: ['a'] });
    assert.deepEqual(store.getEntries()[0].selections, {});
  });

  it('rejects prototype-key ritual ids and keeps __proto__ selection as own key', () => {
    const storage = createStorage({
      [RITUAL_COMPLETION_STORAGE_KEY]:
        '{"entries":[{"ritualId":"__proto__","at":"x"},{"ritualId":"constructor","at":"x"}]}'
    });
    const store = new RitualCompletionStore({ storage, now: NOW });
    assert.deepEqual(store.getEntries(), []);
    assert.equal(store.recordCompletion('__proto__'), null);
    const entry = store.recordCompletion('morning', {
      selections: JSON.parse('{"__proto__":"x","a":"b"}')
    });
    assert.equal(Object.getPrototypeOf(entry.selections), Object.prototype);
    assert.equal(Object.prototype.x, undefined);
  });

  it('recovers from corrupt JSON', () => {
    const storage = createStorage({ [RITUAL_COMPLETION_STORAGE_KEY]: '{bad' });
    const store = new RitualCompletionStore({ storage, now: NOW });
    assert.deepEqual(store.getEntries(), []);
    store.recordCompletion('morning');
    assert.equal(store.getEntries().length, 1);
  });

  it('keeps entries in memory after quota failure', () => {
    const storage = createStorage();
    const store = new RitualCompletionStore({ storage, now: NOW });
    storage.failWrite = true;
    store.recordCompletion('morning');
    store.recordCompletion('emotional-reset');
    assert.equal(store.getEntries().length, 2);
    storage.failWrite = false;
    store.recordCompletion('work-transition');
    const reloaded = new RitualCompletionStore({ storage, now: NOW });
    assert.equal(reloaded.getEntries().length, 3);
  });

  it('returns copies from getEntries', () => {
    const store = new RitualCompletionStore({ storage: null, now: NOW });
    store.recordCompletion('morning');
    const entries = store.getEntries();
    entries.length = 0;
    assert.equal(store.getEntries().length, 1);
  });
});

describe('LotusPondStore edge guard', () => {
  it('reads Infinity / negative / string lifetime as 0', () => {
    for (const raw of [
      '{"lifetimeMinutes": 1e309}',
      '{"lifetimeMinutes": -5}',
      '{"lifetimeMinutes": "abc"}',
      '[1,2]',
      '{bad'
    ]) {
      const store = new LotusPondStore({
        storage: createStorage({ [LOTUS_POND_STORAGE_KEY]: raw })
      });
      assert.equal(store.getLifetimeMinutes(), 0, raw);
    }
  });

  it('does not wipe lifetime minutes when addMinutes overflows', () => {
    const storage = createStorage({
      [LOTUS_POND_STORAGE_KEY]: '{"lifetimeMinutes": 1e308}'
    });
    const store = new LotusPondStore({ storage, now: NOW });
    const result = store.addMinutes(1e308);
    assert.equal(result.nextMinutes, 1e308);
    assert.equal(store.getLifetimeMinutes(), 1e308);
    const persisted = JSON.parse(storage.values.get(LOTUS_POND_STORAGE_KEY));
    assert.equal(persisted.lifetimeMinutes, 1e308);
    const reloaded = new LotusPondStore({ storage, now: NOW });
    assert.equal(reloaded.getLifetimeMinutes(), 1e308);
  });

  it('keeps score-eligible minutes finite after overflow', () => {
    const storage = createStorage({
      [LOTUS_POND_STORAGE_KEY]:
        '{"lifetimeMinutes": 10, "scoreEligibleLifetimeMinutes": 1e308}'
    });
    const store = new LotusPondStore({ storage, now: NOW });
    store.addMinutes(1e308);
    assert.equal(Number.isFinite(store.getScoreEligibleLifetimeMinutes()), true);
    assert.equal(Number.isFinite(store.getLifetimeMinutes()), true);
  });

  it('ignores Infinity / NaN / negative addMinutes deltas', () => {
    const storage = createStorage({
      [LOTUS_POND_STORAGE_KEY]: '{"lifetimeMinutes": 30}'
    });
    const store = new LotusPondStore({ storage, now: NOW });
    store.addMinutes(Infinity);
    store.addMinutes(NaN);
    store.addMinutes(-10);
    assert.equal(store.getLifetimeMinutes(), 30);
  });

  it('keeps lifetime in memory after quota failure', () => {
    const storage = createStorage({
      [LOTUS_POND_STORAGE_KEY]: '{"lifetimeMinutes": 30}'
    });
    const store = new LotusPondStore({ storage, now: NOW });
    storage.failWrite = true;
    store.addMinutes(10);
    assert.equal(store.getLifetimeMinutes(), 40);
    store.addMinutes(5);
    assert.equal(store.getLifetimeMinutes(), 45);
    storage.failWrite = false;
    store.addMinutes(5);
    const reloaded = new LotusPondStore({ storage, now: NOW });
    assert.equal(reloaded.getLifetimeMinutes(), 50);
  });

  it('does not throw when storage.getItem throws', () => {
    const storage = createStorage();
    storage.throwRead = true;
    const store = new LotusPondStore({ storage });
    assert.equal(store.getLifetimeMinutes(), 0);
  });
});

describe('MilestoneGlowStore edge guard', () => {
  it('drops corrupt / duplicate ids and keeps the first record', () => {
    const storage = createStorage({
      [MILESTONE_GLOW_STORAGE_KEY]:
        '{"records":[{"id":"a","journey_id":"j1"},{"id":"a","journey_id":"j2"},{"id":"  "},{"id":5},null,7]}'
    });
    const store = new MilestoneGlowStore({ storage });
    assert.deepEqual(store.getRecords(), [{ id: 'a', journey_id: 'j1' }]);
  });

  it('handles prototype-like ids without pollution or double record', () => {
    const store = new MilestoneGlowStore({ storage: createStorage() });
    assert.equal(store.markPlayed('__proto__'), true);
    assert.equal(store.markPlayed('__proto__'), false);
    assert.equal(store.markPlayed('constructor'), true);
    assert.equal(store.markPlayed(''), false);
    assert.deepEqual(
      store.getRecords().map((r) => r.id),
      ['__proto__', 'constructor']
    );
    assert.equal(Object.getPrototypeOf(store.getRecords()[0]), Object.prototype);
  });

  it('recovers from corrupt JSON without losing runtime records', () => {
    const storage = createStorage();
    const store = new MilestoneGlowStore({ storage });
    store.markPlayed('streak-7');
    storage.values.set(MILESTONE_GLOW_STORAGE_KEY, '{bad');
    assert.deepEqual([...store.getPlayedIds()], ['streak-7']);
  });

  it('keeps claimed glow in memory after quota failure', () => {
    const storage = createStorage();
    const store = new MilestoneGlowStore({ storage });
    store.markPlayed('streak-7');
    storage.failWrite = true;
    assert.equal(store.markPlayed('streak-21'), true);
    assert.equal(store.markPlayed('streak-21'), false);
    assert.deepEqual([...store.getPlayedIds()], ['streak-7', 'streak-21']);
    storage.failWrite = false;
    store.markPlayed('streak-100');
    const reloaded = new MilestoneGlowStore({ storage });
    assert.deepEqual(
      [...reloaded.getPlayedIds()],
      ['streak-7', 'streak-21', 'streak-100']
    );
  });

  it('returns record copies', () => {
    const store = new MilestoneGlowStore({ storage: createStorage() });
    store.markPlayed('streak-7', { journey_id: 'j' });
    const records = store.getRecords();
    records[0].id = 'changed';
    assert.equal(store.getRecords()[0].id, 'streak-7');
  });

  it('does not throw when storage.getItem throws', () => {
    const storage = createStorage();
    storage.throwRead = true;
    const store = new MilestoneGlowStore({ storage });
    assert.deepEqual(store.getRecords(), []);
  });
});

describe('InAppNotificationStore edge guard', () => {
  it('recovers from corrupt JSON', () => {
    const storage = createStorage({ [IN_APP_NOTIFICATION_STORAGE_KEY]: '{bad' });
    const store = new InAppNotificationStore({ storage });
    assert.deepEqual(store.listItems(), []);
    store.appendItem(notif('a'), META);
    assert.equal(store.listItems().length, 1);
  });

  it('dedupes duplicate ids and carries read state to the kept copy', () => {
    const storage = createStorage({
      [IN_APP_NOTIFICATION_STORAGE_KEY]: JSON.stringify({
        items: [
          notif('a'),
          notif('a', { readAt: '2026-12-22T02:00:00.000Z' }),
          notif('b')
        ]
      })
    });
    const store = new InAppNotificationStore({ storage });
    const items = store.listItems();
    assert.deepEqual(items.map((x) => x.id).sort(), ['a', 'b']);
    assert.equal(items.find((x) => x.id === 'a').readAt, '2026-12-22T02:00:00.000Z');
    store.markRead('b');
    assert.equal(store.hasUnreadDot(), false);
  });

  it('trims an oversized stored queue to the 200 cap, keeping newest', () => {
    const items = Array.from({ length: 250 }, (_, i) =>
      notif('i' + i, {
        createdAt: new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString()
      })
    );
    const storage = createStorage({
      [IN_APP_NOTIFICATION_STORAGE_KEY]: JSON.stringify({ items })
    });
    const store = new InAppNotificationStore({ storage });
    const listed = store.listItems();
    assert.equal(listed.length, 200);
    assert.equal(listed.some((x) => x.id === 'i249'), true);
    assert.equal(listed.some((x) => x.id === 'i0'), false);
  });

  it('caps the queue at 200 after repeated appends', () => {
    const store = new InAppNotificationStore({ storage: createStorage() });
    for (let i = 0; i < 205; i += 1) {
      store.appendItem(
        notif('n' + i, {
          createdAt: new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString()
        }),
        META
      );
    }
    assert.equal(store.listItems().length, 200);
    assert.equal(store.listItems().some((x) => x.id === 'n0'), false);
  });

  it('repairs array dedupeMarks so dedupe marks persist', () => {
    const storage = createStorage({
      [IN_APP_NOTIFICATION_STORAGE_KEY]: JSON.stringify({
        items: [],
        dedupeMarks: [],
        dailyEnqueueCounts: []
      })
    });
    const store = new InAppNotificationStore({ storage });
    store.appendItem(notif('a'), META);
    assert.equal(store.getDedupeMarkIso('e:u'), META.dedupeIso);
    assert.equal(store.getDailyCount(TODAY), 1);
    const reloaded = new InAppNotificationStore({ storage });
    assert.equal(reloaded.getDedupeMarkIso('e:u'), META.dedupeIso);
  });

  it('keeps prototype-like keys contained', () => {
    const storage = createStorage({
      [IN_APP_NOTIFICATION_STORAGE_KEY]:
        '{"items":[],"dailyEnqueueCounts":{"__proto__":5},"dedupeMarks":{"__proto__":"x"}}'
    });
    const store = new InAppNotificationStore({ storage });
    store.appendItem(notif('a'), META);
    assert.equal(Object.getPrototypeOf(store.getState().dailyEnqueueCounts), Object.prototype);
    assert.equal({}.polluted, undefined);
  });

  it('keeps appended items in memory after quota failure (no false loss)', () => {
    const storage = createStorage();
    const store = new InAppNotificationStore({ storage });
    storage.failWrite = true;
    const item = store.appendItem(notif('a'), META);
    assert.equal(item.id, 'a');
    assert.equal(store.listItems().length, 1);
    store.appendItem(notif('b'), META);
    assert.equal(store.listItems().length, 2);
    assert.equal(store.markRead('a'), true);
    storage.failWrite = false;
    store.markRead('b');
    const reloaded = new InAppNotificationStore({ storage });
    assert.equal(reloaded.listItems().length, 2);
    assert.equal(reloaded.hasUnreadDot(), false);
  });

  it('does not throw when storage.getItem throws', () => {
    const storage = createStorage();
    storage.throwRead = true;
    const store = new InAppNotificationStore({ storage });
    assert.deepEqual(store.listItems(), []);
  });
});
