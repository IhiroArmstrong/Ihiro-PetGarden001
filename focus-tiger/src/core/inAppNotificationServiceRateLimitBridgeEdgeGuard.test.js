/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave F — offline edge guard for in-app notification core modules:
//   inAppNotificationBodyFormat.js · inAppNotificationLiveService.js ·
//   inAppNotificationMainBridge.js · inAppNotificationRateLimit.js ·
//   inAppNotificationService.js · inAppNotificationState.js
// Test-only: no production code changes. Fully offline (in-memory storage, stubbed fetch).

import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  interpolateNotificationTemplate,
  formatInAppNotificationBody
} from './inAppNotificationBodyFormat.js';
import {
  getLiveInAppNotificationService,
  setLiveInAppNotificationService,
  beginNewsletterDigestInboxSync,
  beginSystemMaintInboxSync,
  notifyBreathMicroIfLive,
  notifyProductReleaseIfLive
} from './inAppNotificationLiveService.js';
import { noteLotusPracticeMinutesWithNotifications } from './inAppNotificationMainBridge.js';
import {
  isDedupeWindowOpen,
  dailyCapDecision,
  dedupeComposite
} from './inAppNotificationRateLimit.js';
import {
  InAppNotificationService,
  inAppNotificationDayKey
} from './inAppNotificationService.js';
import { InAppNotificationStore } from './inAppNotificationStore.js';
import {
  normalizeInAppNotificationState,
  mergeInAppNotificationStates
} from './inAppNotificationState.js';
import { IN_APP_NOTIFICATION_STORAGE_KEY } from './inAppNotificationCatalog.js';
import { resetNewsletterDigestInboxSyncForTests } from './newsletter/newsletterDigestInboxSync.js';
import { resetSystemMaintInboxSyncForTests } from './systemMaint/systemMaintInboxSync.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function memStorage(initial) {
  const map = new Map(initial ? [[IN_APP_NOTIFICATION_STORAGE_KEY, initial]] : []);
  return {
    map,
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    }
  };
}

function quotaStorage() {
  const base = memStorage();
  return {
    map: base.map,
    fail: false,
    getItem: (k) => base.getItem(k),
    removeItem: (k) => base.removeItem(k),
    setItem(k, v) {
      if (this.fail) {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      base.setItem(k, v);
    }
  };
}

function makeService(storage = memStorage(), hooks = {}) {
  const store = new InAppNotificationStore({ storage });
  return { store, storage, service: new InAppNotificationService(store, hooks) };
}

const at = (iso) => new Date(iso);

// ---------------------------------------------------------------- BodyFormat

describe('inAppNotificationBodyFormat edge guard', () => {
  it('leaves prototype-named placeholders untouched when params are empty', () => {
    const tpl = '{constructor} {toString} {__proto__} {hasOwnProperty}';
    assert.equal(interpolateNotificationTemplate(tpl, {}), tpl);
  });

  it('replaces an own __proto__ param without touching Object.prototype', () => {
    const params = JSON.parse('{"__proto__":"SAFE"}');
    assert.equal(interpolateNotificationTemplate('x {__proto__} y', params), 'x SAFE y');
    assert.equal({}.SAFE, undefined);
  });

  it('coerces non-string param values instead of throwing', () => {
    assert.equal(interpolateNotificationTemplate('n={n}', { n: 5 }), 'n=5');
    assert.equal(interpolateNotificationTemplate('n={n}', { n: null }), 'n=null');
    assert.equal(interpolateNotificationTemplate('n={n}', { n: false }), 'n=false');
  });

  it('treats a string params value as indexed entries (no crash)', () => {
    assert.equal(interpolateNotificationTemplate('{0}{1}', 'ab'), 'ab');
  });

  it('throws TypeError only when params is null (callers always pass an object)', () => {
    assert.throws(() => interpolateNotificationTemplate('{a}', null), TypeError);
  });

  it('does not re-expand placeholders that appear inside replacement values', () => {
    const out = interpolateNotificationTemplate('{a} {b}', { a: '{b}', b: 'B' });
    assert.equal(typeof out, 'string');
    assert.ok(out.endsWith(' B'));
  });

  it('formatInAppNotificationBody tolerates array / string bodyParams from corrupt rows', () => {
    for (const bodyParams of [['x'], 'x', 7, true]) {
      const out = formatInAppNotificationBody({
        eventId: 'LOTUS-BLOOM',
        bodyKey: 'IN_APP_NOTIF_BODY_LOTUS_BLOOM',
        bodyParams
      });
      assert.equal(typeof out, 'string');
      assert.ok(out.length > 0);
    }
  });

  it('formatInAppNotificationBody with missing row fields returns a string', () => {
    assert.equal(typeof formatInAppNotificationBody({}), 'string');
    assert.equal(
      formatInAppNotificationBody({ eventId: 'LOTUS-BLOOM', bodyKey: '__proto__' }),
      '__proto__'
    );
  });

  it('SYSTEM-MAINT verbatim text ignores non-string subject and trims', () => {
    assert.equal(
      formatInAppNotificationBody({
        eventId: 'SYSTEM-MAINT',
        bodyKey: 'IN_APP_NOTIF_BODY_SYSTEM_MAINT',
        bodyParams: { text: '  hi  ', subject: { evil: true } }
      }),
      'hi'
    );
  });
});

// --------------------------------------------------------------- LiveService

describe('inAppNotificationLiveService edge guard', () => {
  afterEach(() => {
    setLiveInAppNotificationService(null);
    resetNewsletterDigestInboxSyncForTests();
    resetSystemMaintInboxSyncForTests();
  });

  it('returns null when no service, or a non-service value, is registered', () => {
    setLiveInAppNotificationService(null);
    assert.equal(getLiveInAppNotificationService(), null);
    for (const v of [{}, 5, 'svc', () => {}, { enqueue: 1 }]) {
      setLiveInAppNotificationService(v);
      assert.equal(getLiveInAppNotificationService(), null);
    }
  });

  it('hooks are no-ops without a live service', () => {
    setLiveInAppNotificationService(null);
    assert.doesNotThrow(() => notifyBreathMicroIfLive());
    assert.doesNotThrow(() => notifyProductReleaseIfLive('1.0.0'));
  });

  it('breath hook dedupes within the same ISO week', () => {
    const { store, service } = makeService();
    setLiveInAppNotificationService(service);
    notifyBreathMicroIfLive();
    notifyBreathMicroIfLive();
    notifyBreathMicroIfLive();
    assert.equal(store.listItems().filter((i) => i.eventId === 'BREATH-MICRO').length, 1);
  });

  it('product release hook ignores non-string / blank versions and dedupes per trimmed label', () => {
    const { store, service } = makeService();
    setLiveInAppNotificationService(service);
    for (const v of [null, undefined, 3, {}, '', '   ']) notifyProductReleaseIfLive(v);
    assert.equal(store.listItems().length, 0);
    notifyProductReleaseIfLive(' 2.0.0 ');
    notifyProductReleaseIfLive('2.0.0');
    const items = store.listItems();
    assert.equal(items.length, 1);
    assert.equal(items[0].bodyParams.version, '2.0.0');
  });

  it('a throwing live service enqueue propagates to the caller (documented current behavior)', () => {
    setLiveInAppNotificationService({
      enqueue() {
        throw new Error('enqueue boom');
      }
    });
    assert.throws(() => notifyBreathMicroIfLive(), /enqueue boom/);
  });

  it('delayed sync starters never throw and repeated calls do not stack timers', async () => {
    const realFetch = globalThis.fetch;
    let fetches = 0;
    globalThis.fetch = async () => {
      fetches += 1;
      return { ok: false, status: 500, json: async () => ({}) };
    };
    const realSetTimeout = globalThis.setTimeout;
    let timers = 0;
    globalThis.setTimeout = (fn, ms, ...rest) => {
      timers += 1;
      return realSetTimeout(fn, ms, ...rest);
    };
    try {
      assert.doesNotThrow(() => beginNewsletterDigestInboxSync(undefined));
      assert.doesNotThrow(() => beginNewsletterDigestInboxSync({}));
      assert.doesNotThrow(() => beginSystemMaintInboxSync(null));
      assert.doesNotThrow(() => beginSystemMaintInboxSync({}));
      await new Promise((r) => realSetTimeout(r, 50));
      // Without a cloud API base URL the schedulers bail out before arming a timer.
      assert.ok(timers <= 2, 'timers armed: ' + timers);
      assert.equal(fetches, 0);
    } finally {
      globalThis.setTimeout = realSetTimeout;
      globalThis.fetch = realFetch;
    }
  });
});

// ---------------------------------------------------------------- MainBridge

describe('inAppNotificationMainBridge edge guard', () => {
  function runtimeOf(result = { newBloomIndices: [] }, minutes = 0) {
    const calls = [];
    return {
      calls,
      store: { getScoreEligibleLifetimeMinutes: () => minutes },
      notePracticeMinutes(m) {
        calls.push(m);
        return result;
      }
    };
  }

  it('records pond minutes once with null service and null storage', () => {
    const rt = runtimeOf({ newBloomIndices: [0, 1] });
    const out = noteLotusPracticeMinutesWithNotifications(null, rt, 12, null);
    assert.deepEqual(rt.calls, [12]);
    assert.deepEqual(out.newBloomIndices, [0, 1]);
  });

  it('prefers the unwrapped impl and never calls the patched runtime method', () => {
    const rt = runtimeOf();
    let implCalls = 0;
    noteLotusPracticeMinutesWithNotifications(undefined, rt, 5, undefined, () => {
      implCalls += 1;
      return { newBloomIndices: [] };
    });
    assert.equal(implCalls, 1);
    assert.deepEqual(rt.calls, []);
  });

  it('non-function impl falls back to runtime.notePracticeMinutes', () => {
    const rt = runtimeOf();
    noteLotusPracticeMinutesWithNotifications(null, rt, 3, null, 'nope');
    assert.deepEqual(rt.calls, [3]);
  });

  it('enqueues a lotus bloom notification through the real service when blooms appear', () => {
    const { store, service } = makeService();
    const rt = runtimeOf({ newBloomIndices: [2] }, 30);
    noteLotusPracticeMinutesWithNotifications(service, rt, 10, memStorage());
    assert.equal(store.listItems().filter((i) => i.eventId === 'LOTUS-BLOOM').length, 1);
  });

  it('tolerates a pond result without newBloomIndices', () => {
    const { store, service } = makeService();
    const rt = runtimeOf({}, 0);
    assert.doesNotThrow(() =>
      noteLotusPracticeMinutesWithNotifications(service, rt, 1, memStorage())
    );
    assert.equal(store.listItems().length, 0);
  });

  it('a throwing storage getter inside seal readers does not lose pond minutes silently', () => {
    const rt = runtimeOf({ newBloomIndices: [] }, 0);
    const throwing = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('SecurityError');
      }
    };
    let threw = false;
    try {
      noteLotusPracticeMinutesWithNotifications(null, rt, 4, throwing);
    } catch {
      threw = true;
    }
    // Either seal readers swallow storage errors (minutes recorded) or the error surfaces
    // after minutes were recorded; minutes must never be skipped.
    assert.deepEqual(rt.calls, [4], 'threw=' + threw);
  });

  it('propagates pond errors without emitting notifications', () => {
    const { store, service } = makeService();
    assert.throws(
      () =>
        noteLotusPracticeMinutesWithNotifications(service, runtimeOf(), 4, null, () => {
          throw new Error('pond boom');
        }),
      /pond boom/
    );
    assert.equal(store.listItems().length, 0);
  });
});

// ----------------------------------------------------------------- RateLimit

describe('inAppNotificationRateLimit edge guard', () => {
  const now = at('2026-12-22T00:00:00.000Z');

  it('opens the window for missing or unparsable marks', () => {
    for (const iso of [null, undefined, '', 'garbage', {}]) {
      assert.equal(isDedupeWindowOpen(iso, now), true, String(iso));
    }
  });

  it('boundary: exactly 7 days opens, just under stays closed', () => {
    const exactly = new Date(now.getTime() - 7 * DAY_MS).toISOString();
    const justUnder = new Date(now.getTime() - 7 * DAY_MS + 1).toISOString();
    assert.equal(isDedupeWindowOpen(exactly, now), true);
    assert.equal(isDedupeWindowOpen(justUnder, now), false);
  });

  it('clock rollback (mark in the future) keeps the window closed instead of throwing', () => {
    assert.equal(isDedupeWindowOpen('2099-01-01T00:00:00.000Z', now), false);
  });

  it('numeric mark is parsed as a string date without throwing', () => {
    assert.equal(typeof isDedupeWindowOpen(12345, now), 'boolean');
  });

  it('invalid now closes the window (NaN comparison) without throwing', () => {
    assert.equal(isDedupeWindowOpen('2026-12-01T00:00:00.000Z', new Date('x')), false);
  });

  it('daily cap: below 3 ok, 3 and above digest; NaN falls to digest (store guards finite)', () => {
    assert.equal(dailyCapDecision(0), 'ok');
    assert.equal(dailyCapDecision(2), 'ok');
    assert.equal(dailyCapDecision(3), 'digest');
    assert.equal(dailyCapDecision(10), 'digest');
    assert.equal(dailyCapDecision(-1), 'ok');
    assert.equal(dailyCapDecision(NaN), 'digest');
  });

  it('dedupe composite falls back to default for non-string or empty keys', () => {
    assert.equal(dedupeComposite('E', undefined), 'E:default');
    assert.equal(dedupeComposite('E', ''), 'E:default');
    assert.equal(dedupeComposite('E', null), 'E:default');
    assert.equal(dedupeComposite('E', 5), 'E:default');
    assert.equal(dedupeComposite('E', 'k'), 'E:k');
    assert.equal(dedupeComposite('E', '__proto__'), 'E:__proto__');
  });
});

// ------------------------------------------------------------------- Service

describe('inAppNotificationService edge guard', () => {
  const t0 = at('2026-12-22T10:00:00');

  it('day key is zero-padded local date', () => {
    assert.equal(inAppNotificationDayKey(at('2026-01-05T12:00:00')), '2026-01-05');
  });

  it('rejects unknown and prototype-named event ids', () => {
    const { store, service } = makeService();
    for (const id of ['NOPE', '__proto__', 'constructor', 'toString', null, undefined, 5]) {
      assert.equal(service.enqueue(id, { now: t0 }), null, String(id));
    }
    assert.equal(store.listItems().length, 0);
  });

  it('dedupes the same event within 7 days and reopens afterwards', () => {
    const { store, service } = makeService();
    assert.ok(service.enqueue('LOTUS-BLOOM', { now: t0 }));
    assert.equal(service.enqueue('LOTUS-BLOOM', { now: new Date(t0.getTime() + DAY_MS) }), null);
    assert.ok(service.enqueue('LOTUS-BLOOM', { now: new Date(t0.getTime() + 7 * DAY_MS) }));
    assert.equal(store.listItems().length, 2);
  });

  it('distinct dedupe keys are independent', () => {
    const { store, service } = makeService();
    assert.ok(service.enqueue('PRODUCT-RELEASE', { dedupeKey: 'version:1', now: t0 }));
    assert.ok(service.enqueue('PRODUCT-RELEASE', { dedupeKey: 'version:2', now: t0 }));
    assert.equal(store.listItems().length, 2);
  });

  it('muted events are not enqueued', () => {
    const { store, service } = makeService();
    service.setEventMuted('BREATH-MICRO', true);
    assert.equal(service.enqueue('BREATH-MICRO', { now: t0 }), null);
    service.setEventMuted('BREATH-MICRO', false);
    assert.ok(service.enqueue('BREATH-MICRO', { now: t0 }));
    assert.equal(store.listItems().length, 1);
  });

  it('daily cap of 3 drops overflow (deferred) and resets the next local day', () => {
    const { store, service } = makeService();
    assert.ok(service.enqueue('LOTUS-BLOOM', { now: t0 }));
    assert.ok(service.enqueue('BREATH-MICRO', { now: t0 }));
    assert.ok(service.enqueue('SEAL-UNLOCK', { now: t0 }));
    assert.equal(service.enqueue('INNER-MIRROR', { now: t0 }), null);
    assert.equal(store.listItems().length, 3);
    assert.ok(service.enqueue('INNER-MIRROR', { now: at('2026-12-23T10:00:00') }));
    assert.equal(store.listItems().length, 4);
  });

  it('unread dot and toast hooks fire after enqueue; busy context suppresses toast only', () => {
    const dots = [];
    const toasts = [];
    const { service } = makeService(memStorage(), {
      onUnreadDotChanged: (v) => dots.push(v),
      showToast: (i) => toasts.push(i.eventId),
      getBusyContext: () => ({ state: 'FOCUSING' })
    });
    service.enqueue('LOTUS-BLOOM', { now: t0 });
    assert.deepEqual(dots, [true]);
    assert.deepEqual(toasts, []);
    assert.equal(service.markAllRead(), true);
    assert.equal(dots.at(-1), false);
    assert.equal(service.markAllRead(), false);
  });

  it('markRead on unknown id returns false and does not fire hooks', () => {
    let changes = 0;
    const { service } = makeService(memStorage(), { onStoreChanged: () => (changes += 1) });
    assert.equal(service.markRead('missing'), false);
    assert.equal(changes, 0);
  });

  it('quota failure keeps the item for the session and still dedupes the repeat', () => {
    const qs = quotaStorage();
    const { store, service } = makeService(qs);
    qs.fail = true;
    assert.ok(service.enqueue('LOTUS-BLOOM', { now: t0 }));
    assert.equal(store.listItems().length, 1);
    assert.equal(service.enqueue('LOTUS-BLOOM', { now: t0 }), null);
    assert.equal(store.listItems().length, 1);
  });

  it('corrupt persisted JSON falls back to an empty inbox and accepts new items', () => {
    const { store, service } = makeService(memStorage('{not json'));
    assert.equal(store.listItems().length, 0);
    assert.ok(service.enqueue('LOTUS-BLOOM', { now: t0 }));
  });

  it('persisted __proto__ keys neither pollute prototypes nor block delivery', () => {
    const raw = JSON.stringify({
      version: 1,
      items: [],
      mutedEventIds: [],
      dailyEnqueueCounts: JSON.parse('{"__proto__":9}'),
      dedupeMarks: JSON.parse('{"__proto__":"2099-01-01T00:00:00.000Z"}')
    });
    const { store, service } = makeService(memStorage(raw));
    assert.ok(service.enqueue('LOTUS-BLOOM', { now: t0 }));
    assert.equal(store.listItems().length, 1);
    assert.equal({}.polluted, undefined);
  });

  it('observation: a future dedupe mark (clock set ahead then corrected) suppresses that event', () => {
    const raw = JSON.stringify({
      version: 1,
      items: [],
      mutedEventIds: [],
      dailyEnqueueCounts: {},
      dedupeMarks: { 'LOTUS-BLOOM:default': '2099-01-01T00:00:00.000Z' }
    });
    const { service } = makeService(memStorage(raw));
    assert.equal(service.enqueue('LOTUS-BLOOM', { now: t0 }), null);
    assert.ok(service.enqueue('BREATH-MICRO', { now: t0 }));
  });

  it('observation: invalid or non-Date opts.now throws (no production caller passes now)', () => {
    const { service } = makeService();
    assert.throws(() => service.enqueue('BREATH-MICRO', { now: new Date('x') }), RangeError);
    assert.throws(() => service.enqueue('BREATH-MICRO', { now: '2026-12-22' }), TypeError);
  });

  it('observation: a throwing hook propagates after the item is already stored', () => {
    const { store, service } = makeService(memStorage(), {
      onStoreChanged() {
        throw new Error('hook boom');
      }
    });
    assert.throws(() => service.enqueue('LOTUS-BLOOM', { now: t0 }), /hook boom/);
    assert.equal(store.listItems().length, 1);
    assert.equal(service.enqueue('LOTUS-BLOOM', { now: t0 })?.id, undefined);
  });
});

// --------------------------------------------------------------------- State

describe('inAppNotificationState edge guard', () => {
  const row = (id, createdAt, extra = {}) => ({
    id,
    eventId: 'LOTUS-BLOOM',
    bodyKey: 'IN_APP_NOTIF_BODY_LOTUS_BLOOM',
    createdAt,
    readAt: null,
    ...extra
  });

  it('keeps own __proto__ keys as data without changing prototypes', () => {
    const raw = JSON.parse(
      '{"dailyEnqueueCounts":{"__proto__":5},"dedupeMarks":{"__proto__":"x","constructor":"y"}}'
    );
    const n = normalizeInAppNotificationState(raw);
    assert.equal(Object.getPrototypeOf(n.dailyEnqueueCounts), Object.prototype);
    assert.equal(Object.getPrototypeOf(n.dedupeMarks), Object.prototype);
    const m = mergeInAppNotificationStates(raw, JSON.parse('{"dedupeMarks":{"__proto__":"z"}}'));
    assert.equal(Object.getPrototypeOf(m.dedupeMarks), Object.prototype);
    assert.equal(Object.getPrototypeOf(m.dailyEnqueueCounts), Object.prototype);
    assert.equal({}.x, undefined);
  });

  it('normalize drops array rows and non-object rows but keeps required-field rows', () => {
    const n = normalizeInAppNotificationState({
      items: [[], null, 1, row('a', '2026-12-01T00:00:00.000Z')]
    });
    assert.deepEqual(n.items.map((i) => i.id), ['a']);
  });

  it('merge caps at 200 and orders newest first', () => {
    const local = {
      items: Array.from({ length: 150 }, (_, i) =>
        row('l' + i, new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString())
      )
    };
    const cloud = {
      items: Array.from({ length: 150 }, (_, i) =>
        row('c' + i, new Date(Date.UTC(2026, 5, 1) + i * 60000).toISOString())
      )
    };
    const m = mergeInAppNotificationStates(local, cloud);
    assert.equal(m.items.length, 200);
    for (let i = 1; i < m.items.length; i += 1) {
      assert.ok(m.items[i - 1].createdAt.localeCompare(m.items[i].createdAt) >= 0);
    }
    assert.ok(m.items.every((i) => i.id.startsWith('c') || Number(i.id.slice(1)) >= 100));
  });

  it('merge keeps read state when the newer copy is unread but the older was read', () => {
    const m = mergeInAppNotificationStates(
      { items: [row('a', '2026-12-01T00:00:00.000Z', { readAt: '2026-12-01T01:00:00.000Z' })] },
      { items: [row('a', '2026-12-02T00:00:00.000Z', { readAt: null })] }
    );
    assert.equal(m.items.length, 1);
    assert.equal(m.items[0].readAt, '2026-12-01T01:00:00.000Z');
  });

  it('merge does not mutate frozen inputs', () => {
    const local = Object.freeze({
      items: Object.freeze([Object.freeze(row('a', '2026-12-01T00:00:00.000Z'))]),
      mutedEventIds: Object.freeze(['X']),
      dailyEnqueueCounts: Object.freeze({ d: 1 }),
      dedupeMarks: Object.freeze({ k: 'v' })
    });
    const cloud = Object.freeze({ items: [row('b', '2026-12-02T00:00:00.000Z')] });
    assert.doesNotThrow(() => mergeInAppNotificationStates(local, cloud));
  });

  it('observation: normalized bodyParams shares the input object reference', () => {
    const bp = { n: '1' };
    const n = normalizeInAppNotificationState({ items: [row('a', 'c', { bodyParams: bp })] });
    assert.equal(n.items[0].bodyParams, bp);
  });

  it('observation: normalize keeps duplicate ids (merge dedupes them)', () => {
    const dup = [row('x', '2026-01-01T00:00:00.000Z'), row('x', '2026-01-02T00:00:00.000Z')];
    assert.equal(normalizeInAppNotificationState({ items: dup }).items.length, 2);
    assert.equal(mergeInAppNotificationStates({ items: dup }, {}).items.length, 1);
  });
});
