/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// First-pack core coverage wave 2 — inAppNotificationState.js
// Mapping: USER_JOURNEY_4LAYER_MAPPING.md UJ-48 (站内消息 / Messages, F-109~F-111, F-079 多设备同步)
//          UJ-46 (数据主权 / 加密云备份恢复, F-170)
// Test-only: no production code changes.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeInAppNotificationState,
  mergeInAppNotificationStates
} from './inAppNotificationState.js';

function item(id, createdAt, extra = {}) {
  return {
    id,
    eventId: extra.eventId ?? 'LOTUS-BLOOM',
    dedupeKey: extra.dedupeKey ?? id,
    bodyKey: extra.bodyKey ?? 'IN_APP_NOTIF_BODY_LOTUS_BLOOM',
    createdAt,
    readAt: extra.readAt ?? null,
    ...('important' in extra ? { important: extra.important } : {}),
    ...('bodyParams' in extra ? { bodyParams: extra.bodyParams } : {})
  };
}

function state(partial = {}) {
  return {
    version: 1,
    items: [],
    mutedEventIds: [],
    dailyEnqueueCounts: {},
    dedupeMarks: {},
    ...partial
  };
}

const EMPTY = state();

describe('normalizeInAppNotificationState — fallback defaults', () => {
  for (const raw of [null, undefined, 0, 42, 'str', true, [], [item('a', '2026-12-01T00:00:00.000Z')]]) {
    it('returns empty state for non-object input: ' + JSON.stringify(raw), () => {
      assert.deepEqual(normalizeInAppNotificationState(raw), EMPTY);
    });
  }

  it('returns empty state for an empty object and forces version 1', () => {
    assert.deepEqual(normalizeInAppNotificationState({}), EMPTY);
    assert.equal(normalizeInAppNotificationState({ version: 99 }).version, 1);
  });

  it('ignores non-array items / mutedEventIds and non-object counters', () => {
    const out = normalizeInAppNotificationState({
      items: 'nope',
      mutedEventIds: { a: 1 },
      dailyEnqueueCounts: [],
      dedupeMarks: 'x'
    });
    // arrays are typeof object, so dailyEnqueueCounts: [] is kept as-is (documented current behavior)
    assert.deepEqual(out.items, []);
    assert.deepEqual(out.mutedEventIds, []);
    assert.deepEqual(out.dailyEnqueueCounts, []);
    assert.deepEqual(out.dedupeMarks, {});
  });

  it('drops malformed rows (non-object, missing id / eventId / bodyKey / createdAt)', () => {
    const good = item('ok', '2026-12-01T00:00:00.000Z');
    const out = normalizeInAppNotificationState({
      items: [
        null,
        'row',
        7,
        { ...good, id: '' },
        { ...good, id: 'x1', eventId: '' },
        { ...good, id: 'x2', bodyKey: '' },
        { ...good, id: 'x3', createdAt: '' },
        good
      ]
    });
    assert.equal(out.items.length, 1);
    assert.equal(out.items[0].id, 'ok');
  });

  it('coerces fields, defaults readAt to null and important to boolean', () => {
    const out = normalizeInAppNotificationState({
      items: [
        {
          id: 12,
          eventId: 'E',
          dedupeKey: 5,
          bodyKey: 'B',
          createdAt: '2026-12-02T00:00:00.000Z',
          readAt: undefined,
          important: 'yes'
        },
        {
          id: 'r',
          eventId: 'E',
          bodyKey: 'B',
          createdAt: '2026-12-02T00:00:00.000Z',
          readAt: 1700000000000,
          bodyParams: 'not-object'
        }
      ]
    });
    assert.deepEqual(out.items[0], {
      id: '12',
      eventId: 'E',
      dedupeKey: '5',
      bodyKey: 'B',
      bodyParams: undefined,
      createdAt: '2026-12-02T00:00:00.000Z',
      readAt: null,
      important: true
    });
    assert.equal(out.items[1].dedupeKey, '');
    assert.equal(out.items[1].readAt, '1700000000000');
    assert.equal(out.items[1].bodyParams, undefined);
    assert.equal(out.items[1].important, false);
  });

  it('stringifies muted ids and drops empty ones', () => {
    const out = normalizeInAppNotificationState({ mutedEventIds: ['A', '', 0, 3, null] });
    // String(x) coercion: 0 -> '0', null -> 'null' survive filter(Boolean); only '' is dropped
    assert.deepEqual(out.mutedEventIds, ['A', '0', '3', 'null']);
  });

  it('is idempotent', () => {
    const raw = {
      items: [item('a', '2026-12-01T00:00:00.000Z', { important: true, bodyParams: { n: '2' } })],
      mutedEventIds: ['M'],
      dailyEnqueueCounts: { '2026-12-01': 2 },
      dedupeMarks: { 'LOTUS-BLOOM:a': '2026-12-01T00:00:00.000Z' }
    };
    const once = normalizeInAppNotificationState(raw);
    assert.deepEqual(normalizeInAppNotificationState(once), once);
  });
});

describe('mergeInAppNotificationStates — cloud restore union (T93 D1 / T115)', () => {
  it('returns empty state when both sides are missing or corrupt', () => {
    assert.deepEqual(mergeInAppNotificationStates(undefined, null), EMPTY);
    assert.deepEqual(mergeInAppNotificationStates('bad', 5), EMPTY);
  });

  it('keeps local-only state when cloud is missing', () => {
    const local = state({
      items: [item('a', '2026-12-01T00:00:00.000Z')],
      mutedEventIds: ['X'],
      dailyEnqueueCounts: { '2026-12-01': 1 },
      dedupeMarks: { k: '2026-12-01T00:00:00.000Z' }
    });
    assert.deepEqual(mergeInAppNotificationStates(local, null), normalizeInAppNotificationState(local));
  });

  it('unions distinct items from both devices, newest first', () => {
    const local = state({ items: [item('a', '2026-12-01T00:00:00.000Z')] });
    const cloud = state({
      items: [item('c', '2026-12-03T00:00:00.000Z'), item('b', '2026-12-02T00:00:00.000Z')]
    });
    const out = mergeInAppNotificationStates(local, cloud);
    assert.deepEqual(out.items.map((i) => i.id), ['c', 'b', 'a']);
  });

  it('dedupes by id and keeps the newer copy', () => {
    const local = state({ items: [item('a', '2026-12-01T00:00:00.000Z', { bodyKey: 'OLD' })] });
    const cloud = state({ items: [item('a', '2026-12-05T00:00:00.000Z', { bodyKey: 'NEW' })] });
    const out = mergeInAppNotificationStates(local, cloud);
    assert.equal(out.items.length, 1);
    assert.equal(out.items[0].bodyKey, 'NEW');
  });

  it('on equal createdAt the cloud copy wins (processed second, >=)', () => {
    const ts = '2026-12-01T00:00:00.000Z';
    const local = state({ items: [item('a', ts, { bodyKey: 'LOCAL' })] });
    const cloud = state({ items: [item('a', ts, { bodyKey: 'CLOUD' })] });
    assert.equal(mergeInAppNotificationStates(local, cloud).items[0].bodyKey, 'CLOUD');
  });

  it('never resurrects unread: read on either device stays read', () => {
    const readAt = '2026-12-02T08:00:00.000Z';
    // newer copy unread, older copy read
    const local = state({ items: [item('a', '2026-12-01T00:00:00.000Z', { readAt })] });
    const cloud = state({ items: [item('a', '2026-12-03T00:00:00.000Z')] });
    assert.equal(mergeInAppNotificationStates(local, cloud).items[0].readAt, readAt);
    // newer copy read, older copy unread
    const local2 = state({ items: [item('b', '2026-12-01T00:00:00.000Z')] });
    const cloud2 = state({ items: [item('b', '2026-12-03T00:00:00.000Z', { readAt })] });
    assert.equal(mergeInAppNotificationStates(local2, cloud2).items[0].readAt, readAt);
  });

  it('caps merged inbox at 200 items, dropping the oldest', () => {
    const mk = (prefix, n, offset) =>
      Array.from({ length: n }, (_, i) => {
        const t = new Date(Date.UTC(2026, 0, 1) + (offset + i) * 60000).toISOString();
        return item(prefix + i, t);
      });
    const local = state({ items: mk('L', 150, 0) });
    const cloud = state({ items: mk('C', 150, 150) });
    const out = mergeInAppNotificationStates(local, cloud);
    assert.equal(out.items.length, 200);
    const ids = new Set(out.items.map((i) => i.id));
    assert.ok(ids.has('C149'), 'newest kept');
    assert.ok(!ids.has('L0'), 'oldest dropped');
    for (let i = 1; i < out.items.length; i++) {
      assert.ok(out.items[i - 1].createdAt >= out.items[i].createdAt, 'sorted desc');
    }
  });

  it('unions muted event ids without duplicates', () => {
    const out = mergeInAppNotificationStates(
      state({ mutedEventIds: ['A', 'B'] }),
      state({ mutedEventIds: ['B', 'C'] })
    );
    assert.deepEqual([...out.mutedEventIds].sort(), ['A', 'B', 'C']);
  });

  it('takes the max daily enqueue count per day key (daily cap cannot be reset by restore)', () => {
    const out = mergeInAppNotificationStates(
      state({ dailyEnqueueCounts: { '2026-12-01': 3, '2026-12-02': 1 } }),
      state({ dailyEnqueueCounts: { '2026-12-01': 1, '2026-12-02': 4, '2026-12-03': 2 } })
    );
    assert.deepEqual(out.dailyEnqueueCounts, {
      '2026-12-01': 3,
      '2026-12-02': 4,
      '2026-12-03': 2
    });
  });

  it('treats non-numeric cloud daily counts as 0', () => {
    const out = mergeInAppNotificationStates(
      state({ dailyEnqueueCounts: { d: 2 } }),
      state({ dailyEnqueueCounts: { d: 'abc', e: 'bad' } })
    );
    assert.equal(out.dailyEnqueueCounts.d, 2);
    assert.equal(out.dailyEnqueueCounts.e, 0);
  });

  it('keeps the latest dedupe mark per composite key', () => {
    const out = mergeInAppNotificationStates(
      state({
        dedupeMarks: {
          newerLocal: '2026-12-05T00:00:00.000Z',
          newerCloud: '2026-12-01T00:00:00.000Z',
          same: '2026-12-03T00:00:00.000Z'
        }
      }),
      state({
        dedupeMarks: {
          newerLocal: '2026-12-02T00:00:00.000Z',
          newerCloud: '2026-12-06T00:00:00.000Z',
          same: '2026-12-03T00:00:00.000Z',
          cloudOnly: '2026-12-04T00:00:00.000Z'
        }
      })
    );
    assert.deepEqual(out.dedupeMarks, {
      newerLocal: '2026-12-05T00:00:00.000Z',
      newerCloud: '2026-12-06T00:00:00.000Z',
      same: '2026-12-03T00:00:00.000Z',
      cloudOnly: '2026-12-04T00:00:00.000Z'
    });
  });

  it('is idempotent when merging a state with itself', () => {
    const s = state({
      items: [
        item('a', '2026-12-01T00:00:00.000Z', { readAt: '2026-12-01T01:00:00.000Z' }),
        item('b', '2026-12-02T00:00:00.000Z')
      ],
      mutedEventIds: ['A'],
      dailyEnqueueCounts: { '2026-12-01': 2 },
      dedupeMarks: { k: '2026-12-01T00:00:00.000Z' }
    });
    // merge sorts newest-first; normalize preserves stored order, so compare against the sorted normalized form
    const expected = normalizeInAppNotificationState(s);
    expected.items = [...expected.items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    assert.deepEqual(mergeInAppNotificationStates(s, s), expected);
    assert.deepEqual(mergeInAppNotificationStates(mergeInAppNotificationStates(s, s), s), expected);
  });

  it('does not mutate its inputs', () => {
    const local = state({ items: [item('a', '2026-12-01T00:00:00.000Z')], mutedEventIds: ['A'] });
    const cloud = state({ items: [item('a', '2026-12-02T00:00:00.000Z')], mutedEventIds: ['B'] });
    const l0 = structuredClone(local);
    const c0 = structuredClone(cloud);
    mergeInAppNotificationStates(local, cloud);
    assert.deepEqual(local, l0);
    assert.deepEqual(cloud, c0);
  });

  it('drops malformed rows coming from the cloud before merging', () => {
    const out = mergeInAppNotificationStates(
      state({ items: [item('a', '2026-12-01T00:00:00.000Z')] }),
      { items: [{ id: 'broken' }, null, item('b', '2026-12-02T00:00:00.000Z')] }
    );
    assert.deepEqual(out.items.map((i) => i.id), ['b', 'a']);
  });
});
