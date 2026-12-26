/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Regression guard: secondary practice stores vs corrupted localStorage,
 * throwing storage, and QuotaExceededError.
 *
 * Locks fixes for FocusEssenceStore (truthy non-boolean day/session flags,
 * negative / non-numeric day counters), RitualCompletionStore (impossible ISO
 * calendar days rolling over in Date.parse) and LotusPondStore
 * (score-eligible minutes above lifetime minutes), plus already-solid paths in
 * OnboardingHintsStore, MilestoneGlowStore and DailyWisdomStore.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  LotusPondStore,
  LOTUS_POND_STORAGE_KEY,
  normalizeLotusPondState
} from './LotusPondStore.js';
import {
  FocusEssenceStore,
  FOCUS_ESSENCE_STORAGE_KEY,
  parseFocusEssenceWallet
} from './FocusEssenceStore.js';
import {
  RitualCompletionStore,
  RITUAL_COMPLETION_STORAGE_KEY,
  normalizeRitualCompletionState
} from './RitualCompletionStore.js';
import {
  createHintsSeenStore,
  normalizeHintsSeen,
  normalizeTouchFirstToasts,
  HINT_IDS
} from './OnboardingHintsStore.js';
import {
  MilestoneGlowStore,
  MILESTONE_GLOW_STORAGE_KEY
} from './MilestoneGlowStore.js';
import {
  DailyWisdomStore,
  DAILY_WISDOM_STORAGE_KEY
} from './DailyWisdomStore.js';
import {
  GRANT_KIND,
  computeFocusEssenceGrant
} from './focusEssenceLedger.js';

const NOW = () => new Date(2026, 11, 26, 10, 0, 0);
const TODAY = '2026-12-26';

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    failWrite: false,
    failRead: false,
    getItem(key) {
      if (this.failRead) throw new Error('SecurityError');
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      if (this.failWrite) {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      values.set(key, String(value));
    },
    removeItem(key) {
      if (this.failWrite) throw new Error('QuotaExceededError');
      values.delete(key);
    }
  };
}

const CORRUPT_PAYLOADS = ['{bad', 'null', '[]', '"str"', 'true', ''];

function withThrowingLocalStorageGetter(fn) {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('SecurityError');
    }
  });
  try {
    return fn();
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else delete globalThis.localStorage;
  }
}

function withLocalStorage(storage, fn) {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: storage
  });
  try {
    return fn();
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else delete globalThis.localStorage;
  }
}

describe('FocusEssenceStore storage resilience', () => {
  it('truthy non-boolean day / session flags do not withhold grants', () => {
    for (const flag of ['false', 'true', 1, 'yes', {}]) {
      const storage = createStorage({
        [FOCUS_ESSENCE_STORAGE_KEY]: JSON.stringify({
          essenceTotal: 5,
          dateKey: TODAY,
          day: { honestyMinted: flag, microRitualGranted: flag },
          session: {
            arriveGranted: flag,
            reflectGranted: flag,
            activeRecoverGranted: flag
          }
        })
      });
      const store = new FocusEssenceStore({ storage, now: NOW });
      const snap = store.getSnapshot();
      assert.equal(snap.day.honestyMinted, false);
      assert.equal(snap.day.microRitualGranted, false);
      assert.equal(snap.session.arriveGranted, false);
      const honesty = computeFocusEssenceGrant(
        { kind: GRANT_KIND.HONESTY, durationMinutes: 20 },
        snap.day,
        snap.session
      );
      assert.ok(honesty.points > 0, 'honesty grant should not be blocked');
      const micro = computeFocusEssenceGrant(
        { kind: GRANT_KIND.MICRO_RITUAL },
        snap.day,
        snap.session
      );
      assert.ok(micro.points > 0, 'micro ritual grant should not be blocked');
      const arrive = computeFocusEssenceGrant(
        { kind: GRANT_KIND.ARRIVE },
        snap.day,
        snap.session
      );
      assert.ok(arrive.points > 0, 'arrive grant should not be blocked');
      assert.equal(snap.essenceTotal, 5);
    }
  });

  it('real boolean true flags still block repeat grants', () => {
    const wallet = parseFocusEssenceWallet(
      {
        essenceTotal: 3,
        dateKey: TODAY,
        day: { honestyMinted: true, microRitualGranted: true, hadQualifyingGrant: true },
        session: { arriveGranted: true }
      },
      TODAY
    );
    assert.equal(wallet.day.honestyMinted, true);
    assert.equal(wallet.day.microRitualGranted, true);
    assert.equal(wallet.day.hadQualifyingGrant, true);
    assert.equal(wallet.session.arriveGranted, true);
    const honesty = computeFocusEssenceGrant(
      { kind: GRANT_KIND.HONESTY, durationMinutes: 20 },
      wallet.day,
      wallet.session
    );
    assert.equal(honesty.points, 0);
  });

  it('negative / non-numeric / Infinity day counters normalize to finite non-negative ints', () => {
    const wallet = parseFocusEssenceWallet(
      {
        essenceTotal: 5,
        dateKey: TODAY,
        day: {
          durationGranted: -50,
          honestyGranted: 'abc',
          ritualGranted: Infinity,
          echoGranted: '2.9',
          activeRecoverCount: NaN
        }
      },
      TODAY
    );
    assert.equal(wallet.day.durationGranted, 0);
    assert.equal(wallet.day.honestyGranted, 0);
    assert.equal(wallet.day.ritualGranted, 0);
    assert.equal(wallet.day.echoGranted, 2);
    assert.equal(wallet.day.activeRecoverCount, 0);
  });

  it('commitGrant sanitizes caller-provided next day / session in memory', () => {
    const store = new FocusEssenceStore({ storage: createStorage(), now: NOW });
    store.commitGrant({
      points: 1,
      nextDay: { durationGranted: -4, honestyMinted: 'false' },
      nextSession: { arriveGranted: 'x' }
    });
    const snap = store.getSnapshot();
    assert.equal(snap.day.durationGranted, 0);
    assert.equal(snap.day.honestyMinted, false);
    assert.equal(snap.session.arriveGranted, false);
  });

  it('corrupt payloads, throwing reads and null storage never throw', () => {
    for (const p of CORRUPT_PAYLOADS) {
      const store = new FocusEssenceStore({
        storage: createStorage({ [FOCUS_ESSENCE_STORAGE_KEY]: p }),
        now: NOW
      });
      assert.equal(store.getTotal(), 0);
    }
    const storage = createStorage();
    storage.failRead = true;
    const store = new FocusEssenceStore({ storage, now: NOW });
    store.commitGrant({ points: 2 });
    assert.equal(store.getTotal(), 2);
    const mem = new FocusEssenceStore({ storage: null, now: NOW });
    mem.commitGrant({ points: 4 });
    assert.equal(mem.getTotal(), 4);
    withThrowingLocalStorageGetter(() => {
      const s = new FocusEssenceStore({ now: NOW });
      s.commitGrant({ points: 1 });
      assert.equal(s.getTotal(), 1);
    });
  });

  it('quota failure keeps in-memory total across reads and midnight rollover', () => {
    let t = new Date(2026, 11, 26, 23, 50, 0);
    const storage = createStorage();
    const store = new FocusEssenceStore({ storage, now: () => t });
    store.commitGrant({ points: 3 });
    storage.failWrite = true;
    store.commitGrant({ points: 4 });
    assert.equal(store.getTotal(), 7);
    t = new Date(2026, 11, 27, 0, 10, 0);
    assert.equal(store.getTotal(), 7);
  });

  it('stored __proto__ keys do not pollute prototypes', () => {
    const store = new FocusEssenceStore({
      storage: createStorage({
        [FOCUS_ESSENCE_STORAGE_KEY]:
          '{"essenceTotal":1,"dateKey":"' +
          TODAY +
          '","day":{"__proto__":{"essPolluted":1}},"session":{"__proto__":{"essPolluted":1}}}'
      }),
      now: NOW
    });
    const snap = store.getSnapshot();
    assert.equal(Object.getPrototypeOf(snap.day), Object.prototype);
    assert.equal({}.essPolluted, undefined);
  });
});

describe('RitualCompletionStore storage resilience', () => {
  it('drops stored completions stamped with impossible ISO calendar days', () => {
    const n = normalizeRitualCompletionState({
      entries: [
        { ritualId: 'morning', at: '2026-02-30T00:00:00.000Z' },
        { ritualId: 'morning', at: '2025-02-29T10:00:00.000Z' },
        { ritualId: 'morning', at: '2026-13-01T00:00:00.000Z' },
        { ritualId: 'morning', at: '2026-04-31' },
        { ritualId: 'morning', at: '2026-00-10T00:00:00.000Z' },
        { ritualId: 'morning', at: '2024-02-29T10:00:00.000Z' },
        { ritualId: 'morning', at: '2026-12-26T10:00:00.000Z' },
        { ritualId: 'morning', at: 't' }
      ]
    });
    assert.deepEqual(
      n.entries.map((e) => e.at),
      ['2024-02-29T10:00:00.000Z', '2026-12-26T10:00:00.000Z', 't']
    );
  });

  it('recordCompletion falls back to now for an impossible ISO day', () => {
    const storage = createStorage();
    const store = new RitualCompletionStore({ storage, now: NOW });
    const entry = store.recordCompletion('morning', {
      at: '2026-02-30T08:00:00.000Z'
    });
    assert.equal(entry.at, NOW().toISOString());
    assert.equal(store.getEntries().length, 1);
    const leap = store.recordCompletion('morning', {
      at: '2024-02-29T08:00:00.000Z'
    });
    assert.equal(leap.at, '2024-02-29T08:00:00.000Z');
  });

  it('corrupt payloads, throwing reads and null storage never throw', () => {
    for (const p of [...CORRUPT_PAYLOADS, '123', '{}']) {
      const store = new RitualCompletionStore({
        storage: createStorage({ [RITUAL_COMPLETION_STORAGE_KEY]: p }),
        now: NOW
      });
      assert.deepEqual(store.getEntries(), []);
    }
    const storage = createStorage();
    storage.failRead = true;
    const store = new RitualCompletionStore({ storage, now: NOW });
    store.recordCompletion('morning');
    assert.equal(store.getEntries().length, 1);
    const mem = new RitualCompletionStore({ storage: null, now: NOW });
    mem.recordCompletion('morning');
    assert.equal(mem.getEntries().length, 1);
    withThrowingLocalStorageGetter(() => {
      const s = new RitualCompletionStore({ now: NOW });
      s.recordCompletion('morning');
      assert.equal(s.getEntries().length, 1);
    });
  });

  it('quota failure keeps entries in memory until writes recover', () => {
    const storage = createStorage();
    const store = new RitualCompletionStore({ storage, now: NOW });
    store.recordCompletion('morning');
    storage.failWrite = true;
    store.recordCompletion('morning');
    assert.equal(store.getEntries().length, 2);
    storage.failRead = true;
    assert.equal(store.getEntries().length, 2);
  });
});

describe('LotusPondStore storage resilience', () => {
  it('clamps corrupted score-eligible minutes above lifetime minutes', () => {
    const state = normalizeLotusPondState({
      lifetimeMinutes: 10,
      scoreEligibleLifetimeMinutes: 1e9
    });
    assert.equal(state.scoreEligibleLifetimeMinutes, 10);
    const store = new LotusPondStore({
      storage: createStorage({
        [LOTUS_POND_STORAGE_KEY]: JSON.stringify({
          lifetimeMinutes: 10,
          scoreEligibleLifetimeMinutes: 1e9
        })
      }),
      now: NOW
    });
    assert.equal(store.getScoreEligibleLifetimeMinutes(), 10);
  });

  it('keeps legitimate grandfathered and capped eligible minutes', () => {
    assert.equal(
      normalizeLotusPondState({ lifetimeMinutes: 250 }).scoreEligibleLifetimeMinutes,
      250
    );
    assert.equal(
      normalizeLotusPondState({
        lifetimeMinutes: 250,
        scoreEligibleLifetimeMinutes: 200
      }).scoreEligibleLifetimeMinutes,
      200
    );
    assert.equal(normalizeLotusPondState(42).lifetimeMinutes, 42);
    assert.equal(normalizeLotusPondState(42).scoreEligibleLifetimeMinutes, 42);
  });

  it('negative / Infinity / NaN eligible minutes fall back to lifetime', () => {
    for (const bad of [-5, Infinity, NaN, 'abc']) {
      const s = normalizeLotusPondState({
        lifetimeMinutes: 30,
        scoreEligibleLifetimeMinutes: bad
      });
      assert.equal(s.scoreEligibleLifetimeMinutes, 30);
    }
  });

  it('corrupt payloads and throwing reads never throw; quota keeps memory', () => {
    for (const p of [...CORRUPT_PAYLOADS, '{}']) {
      const store = new LotusPondStore({
        storage: createStorage({ [LOTUS_POND_STORAGE_KEY]: p }),
        now: NOW
      });
      assert.equal(store.getLifetimeMinutes(), 0);
    }
    const storage = createStorage();
    storage.failRead = true;
    const store = new LotusPondStore({ storage, now: NOW });
    store.addMinutes(12);
    assert.equal(store.getLifetimeMinutes(), 12);
    storage.failRead = false;
    storage.failWrite = true;
    store.addMinutes(8);
    assert.equal(store.getLifetimeMinutes(), 20);
    withThrowingLocalStorageGetter(() => {
      const s = new LotusPondStore({ now: NOW });
      s.addMinutes(5);
      assert.equal(s.getLifetimeMinutes(), 5);
    });
  });

  it('stored __proto__ payload does not pollute prototypes', () => {
    const store = new LotusPondStore({
      storage: createStorage({
        [LOTUS_POND_STORAGE_KEY]:
          '{"__proto__":{"lifetimeMinutes":999,"lotusPolluted":1},"lifetimeMinutes":7}'
      }),
      now: NOW
    });
    assert.equal(store.getLifetimeMinutes(), 7);
    assert.equal({}.lotusPolluted, undefined);
  });
});

describe('wrong-shape valid JSON keeps in-memory state', () => {
  it('MilestoneGlowStore keeps played records when storage becomes [] / string / null', () => {
    for (const bad of ['[]', '"x"', 'null', '5']) {
      const storage = createStorage();
      const store = new MilestoneGlowStore({ storage, now: NOW });
      store.markPlayed('streak-7');
      storage.values.set(MILESTONE_GLOW_STORAGE_KEY, bad);
      assert.deepEqual([...store.getPlayedIds()], ['streak-7'], bad);
    }
  });

  it('RitualCompletionStore keeps entries when storage becomes [] / string / null', () => {
    for (const bad of ['[]', '"x"', 'null', '5']) {
      const storage = createStorage();
      const store = new RitualCompletionStore({ storage, now: NOW });
      store.recordCompletion('morning');
      storage.values.set(RITUAL_COMPLETION_STORAGE_KEY, bad);
      assert.equal(store.getEntries().length, 1, bad);
    }
  });

  it('a removed key still reads as empty for MilestoneGlowStore', () => {
    const storage = createStorage();
    const store = new MilestoneGlowStore({ storage, now: NOW });
    store.markPlayed('streak-7');
    storage.values.delete(MILESTONE_GLOW_STORAGE_KEY);
    assert.deepEqual([...store.getPlayedIds()], []);
  });
});

describe('OnboardingHintsStore storage resilience', () => {
  it('normalize helpers return {} for null, primitives and arrays', () => {
    for (const raw of [null, undefined, 3, 'x', [], true]) {
      assert.deepEqual(normalizeHintsSeen(raw), {});
      assert.deepEqual(normalizeTouchFirstToasts(raw), {});
    }
  });

  it('default storage tolerates corrupt JSON, throwing getter and quota failure', () => {
    withLocalStorage(
      {
        getItem() {
          return '{bad';
        },
        setItem() {
          throw new Error('QuotaExceededError');
        }
      },
      () => {
        const store = createHintsSeenStore();
        assert.deepEqual(store.getAll(), {});
        const id = HINT_IDS[0];
        assert.equal(store.markSeen(id), true);
        assert.equal(store.isSeen(id), true);
      }
    );
    withThrowingLocalStorageGetter(() => {
      const store = createHintsSeenStore();
      const id = HINT_IDS[0];
      store.markSeen(id);
      assert.equal(store.isSeen(id), true);
    });
  });

  it('prototype-like keys are ignored and do not pollute', () => {
    const raw = JSON.parse(
      '{"__proto__":{"done":true},"constructor":"done","prototype":"done"}'
    );
    let written = null;
    const store = createHintsSeenStore(
      () => raw,
      (v) => {
        written = v;
      }
    );
    assert.deepEqual(store.getAll(), {});
    assert.equal(store.isSeen('__proto__'), false);
    assert.equal(store.markSeen('__proto__'), false);
    assert.equal(store.consumeTouchFirstToast('__proto__'), true);
    assert.equal(store.consumeTouchFirstToast('__proto__'), false);
    assert.equal({}.done, undefined);
    assert.equal(Object.getPrototypeOf(written), Object.prototype);
  });

  it('non-object read results start empty', () => {
    for (const raw of [null, 'str', 5, []]) {
      const store = createHintsSeenStore(
        () => raw,
        () => {}
      );
      assert.deepEqual(store.getAll(), {});
    }
  });
});

describe('MilestoneGlowStore storage resilience', () => {
  it('corrupt payloads, throwing reads and null storage never throw', () => {
    for (const p of [...CORRUPT_PAYLOADS, '123', '{}', '{"records":"x"}']) {
      const store = new MilestoneGlowStore({
        storage: createStorage({ [MILESTONE_GLOW_STORAGE_KEY]: p }),
        now: NOW
      });
      assert.deepEqual(store.getRecords(), []);
    }
    const storage = createStorage();
    storage.failRead = true;
    const store = new MilestoneGlowStore({ storage, now: NOW });
    assert.equal(store.markPlayed('streak-7'), true);
    assert.deepEqual([...store.getPlayedIds()], ['streak-7']);
    const mem = new MilestoneGlowStore({ storage: null, now: NOW });
    mem.markPlayed('streak-7');
    assert.equal(mem.getRecords().length, 1);
    withThrowingLocalStorageGetter(() => {
      const s = new MilestoneGlowStore({ now: NOW });
      s.markPlayed('streak-7');
      assert.equal(s.getRecords().length, 1);
    });
  });

  it('quota failure keeps played records in memory across reads', () => {
    const storage = createStorage({
      [MILESTONE_GLOW_STORAGE_KEY]: JSON.stringify({ records: [] })
    });
    const store = new MilestoneGlowStore({ storage, now: NOW });
    storage.failWrite = true;
    assert.equal(store.markPlayed('streak-7'), true);
    assert.deepEqual([...store.getPlayedIds()], ['streak-7']);
    assert.equal(store.markPlayed('streak-7'), false);
    storage.failWrite = false;
    assert.equal(store.markPlayed('streak-21'), true);
    const reloaded = new MilestoneGlowStore({ storage, now: NOW });
    assert.deepEqual([...reloaded.getPlayedIds()].sort(), ['streak-21', 'streak-7']);
  });

  it('drops malformed records, dedupes, and keeps prototype-like ids as plain ids', () => {
    const store = new MilestoneGlowStore({
      storage: createStorage({
        [MILESTONE_GLOW_STORAGE_KEY]:
          '{"records":[null,5,{"id":""},{"id":"__proto__"},{"id":"a"},{"id":"a"},{"id":"b","origin":{"__proto__":{"glowPolluted":1}}}]}'
      }),
      now: NOW
    });
    assert.deepEqual(
      store.getRecords().map((r) => r.id),
      ['__proto__', 'a', 'b']
    );
    assert.equal({}.glowPolluted, undefined);
  });

  it('getRecords returns copies', () => {
    const store = new MilestoneGlowStore({ storage: null, now: NOW });
    store.markPlayed('streak-7');
    const recs = store.getRecords();
    recs.length = 0;
    assert.equal(store.getRecords().length, 1);
  });
});

describe('DailyWisdomStore storage resilience', () => {
  const pool = [{ id: 'q1' }, { id: 'q2' }, { id: 'q3' }, { id: 'q4' }];

  it('corrupt payloads, throwing reads and null storage never throw', () => {
    for (const p of [...CORRUPT_PAYLOADS, '123', '{}']) {
      const store = new DailyWisdomStore({
        storage: createStorage({ [DAILY_WISDOM_STORAGE_KEY]: p })
      });
      assert.deepEqual(store.getState(), { dateKey: '', quoteId: '', recentIds: [] });
      assert.ok(store.resolveQuoteId(TODAY, pool));
    }
    const storage = createStorage();
    storage.failRead = true;
    const store = new DailyWisdomStore({ storage });
    const id = store.resolveQuoteId(TODAY, pool);
    assert.equal(store.resolveQuoteId(TODAY, pool), id);
    const mem = new DailyWisdomStore({ storage: null });
    assert.ok(mem.resolveQuoteId(TODAY, pool));
    withThrowingLocalStorageGetter(() => {
      const s = new DailyWisdomStore();
      assert.ok(s.resolveQuoteId(TODAY, pool));
    });
  });

  it('wrong field types are normalized', () => {
    const store = new DailyWisdomStore({
      storage: createStorage({
        [DAILY_WISDOM_STORAGE_KEY]: JSON.stringify({
          dateKey: 5,
          quoteId: ['q1'],
          recentIds: ['q1', 2, null, '', 'q2']
        })
      })
    });
    assert.deepEqual(store.getState(), { dateKey: '', quoteId: '', recentIds: ['q1', 'q2'] });
  });

  it('quota failure keeps same-day lock and advances across days in memory', () => {
    const storage = createStorage();
    const store = new DailyWisdomStore({ storage });
    storage.failWrite = true;
    const first = store.resolveQuoteId(TODAY, pool);
    assert.equal(store.resolveQuoteId(TODAY, pool), first);
    const next = store.resolveQuoteId('2026-12-27', pool);
    assert.notEqual(next, first);
    assert.equal(store.resolveQuoteId('2026-12-27', pool), next);
  });

  it('impossible stored date key is simply another day; prototype keys do not pollute', () => {
    const store = new DailyWisdomStore({
      storage: createStorage({
        [DAILY_WISDOM_STORAGE_KEY]:
          '{"dateKey":"2026-02-30","quoteId":"q1","recentIds":["q1"],"__proto__":{"wisdomPolluted":1}}'
      })
    });
    const id = store.resolveQuoteId(TODAY, pool);
    assert.ok(pool.some((p) => p.id === id));
    assert.equal(store.getState().dateKey, TODAY);
    assert.equal({}.wisdomPolluted, undefined);
  });
});
