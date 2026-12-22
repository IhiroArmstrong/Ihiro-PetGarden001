/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Renderer local storage boundary guard for custom rituals, stable prefs and practice days.
// Corrupt JSON, non-object top-level values, prototype-pollution keys, missing storage,
// SecurityError on read and QuotaExceededError on write.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CUSTOM_RITUAL_STORAGE_KEY,
  createCustomRitual,
  lastCustomRitualLoadWarnings,
  readCustomRitualLibrary,
  writeCustomRitualLibrary
} from './customRitual/customRitualStore.js';
import { sanitizeCustomRitualLibraryForBackup } from './customRitual/customRitualBackup.js';
import {
  STABLE_PREFS_STORAGE_KEY,
  defaultStablePrefsState,
  readStablePrefsState,
  writeStablePrefsState
} from './stablePrefsStore.js';
import { PracticeDaysStore, PRACTICE_DAYS_STORAGE_KEY } from './PracticeDaysStore.js';

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function throwingStorage(name) {
  const boom = () => {
    throw new DOMException('blocked', name);
  };
  return { getItem: boom, setItem: boom, removeItem: boom };
}

const CORRUPT_RAWS = [
  '{bad',
  '{"schemaVersion":1,"rituals":[',
  'null',
  '[]',
  '123',
  '"str"',
  '   ',
  '{"__proto__":{"polluted":1},"schemaVersion":1,"rituals":[]}'
];

describe('customRitualStore storage boundaries', () => {
  it('falls back to an empty library on corrupt / non-object raw and never rewrites it on read', () => {
    for (const raw of CORRUPT_RAWS) {
      const s = memStorage({ [CUSTOM_RITUAL_STORAGE_KEY]: raw });
      let lib;
      assert.doesNotThrow(() => {
        lib = readCustomRitualLibrary(s);
      }, raw);
      assert.deepEqual(lib.rituals, [], raw);
      assert.equal(s.getItem(CUSTOM_RITUAL_STORAGE_KEY), raw, 'read must not rewrite ' + raw);
      assert.equal({}.polluted, undefined);
    }
  });

  it('reads a newer schema version as empty without deleting the stored library', () => {
    const future = JSON.stringify({
      schemaVersion: 999,
      rituals: [{ id: 'r1', title: 'Mine', steps: [] }]
    });
    const s = memStorage({ [CUSTOM_RITUAL_STORAGE_KEY]: future });
    assert.deepEqual(readCustomRitualLibrary(s).rituals, []);
    assert.equal(s.getItem(CUSTOM_RITUAL_STORAGE_KEY), future);
  });

  it('survives missing storage and SecurityError storage', () => {
    assert.deepEqual(readCustomRitualLibrary(null).rituals, []);
    assert.doesNotThrow(() => readCustomRitualLibrary(throwingStorage('SecurityError')));
    assert.doesNotThrow(() =>
      writeCustomRitualLibrary({ schemaVersion: 1, rituals: [] }, throwingStorage('QuotaExceededError'))
    );
    assert.doesNotThrow(() => writeCustomRitualLibrary({ schemaVersion: 1, rituals: [] }, null));
  });

  it('keeps the unsaved library readable after a quota failure, then persists on recovery', () => {
    const map = new Map();
    let fail = true;
    const s = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => {
        if (fail) throw new DOMException('quota', 'QuotaExceededError');
        map.set(k, String(v));
      },
      removeItem: (k) => map.delete(k)
    };
    const created = createCustomRitual(
      { title: 'Quota', locale: 'en', steps: [{ kind: 'prompt', text: 'Hi' }] },
      s
    );
    assert.equal(created.ok, true);
    assert.equal(readCustomRitualLibrary(s).rituals.length, 1);
    fail = false;
    writeCustomRitualLibrary(readCustomRitualLibrary(s), s);
    assert.equal(JSON.parse(map.get(CUSTOM_RITUAL_STORAGE_KEY)).rituals.length, 1);
  });

  it('sanitizeCustomRitualLibraryForBackup normalizes non-object input and strips pollution keys', () => {
    for (const raw of [null, [], 123, 'str', undefined, { schemaVersion: 999, rituals: [] }]) {
      let out;
      assert.doesNotThrow(() => {
        out = sanitizeCustomRitualLibraryForBackup(raw);
      });
      assert.deepEqual(out.library.rituals, []);
    }
    const polluted = JSON.parse(
      '{"schemaVersion":1,"__proto__":{"polluted":4},"rituals":[]}'
    );
    const out = sanitizeCustomRitualLibraryForBackup(polluted);
    assert.equal(JSON.stringify(out.library).includes('__proto__'), false);
    assert.equal({}.polluted, undefined);
  });
});

describe('stablePrefsStore storage boundaries', () => {
  it('normalizes corrupt / mistyped persisted prefs to defaults', () => {
    const raws = [
      '{bad',
      'null',
      '[]',
      '123',
      '"s"',
      '{"focusVoteWindow":"x","focusSuppressUntil":"abc","breathMinutes":{"minutes":"Infinity"}}',
      '{"__proto__":{"polluted":7}}',
      '{"focusMinutes":{"kind":"fixed","minutes":1e309}}'
    ];
    const defaults = defaultStablePrefsState();
    for (const raw of raws) {
      const s = memStorage({ [STABLE_PREFS_STORAGE_KEY]: raw });
      let state;
      assert.doesNotThrow(() => {
        state = readStablePrefsState(s);
      }, raw);
      assert.deepEqual(state.focusVoteWindow, [], raw);
      assert.equal(state.focusSuppressUntil, 0, raw);
      assert.equal(Number.isFinite(state.focusSuppressUntil), true);
      assert.equal({}.polluted, undefined);
    }
    assert.deepEqual(readStablePrefsState(memStorage()), defaults);
  });

  it('returns defaults on SecurityError and false on quota failure without throwing', () => {
    assert.doesNotThrow(() => readStablePrefsState(throwingStorage('SecurityError')));
    assert.equal(
      writeStablePrefsState(defaultStablePrefsState(), throwingStorage('QuotaExceededError')),
      false
    );
    assert.equal(writeStablePrefsState(defaultStablePrefsState(), null), false);
  });
});

describe('PracticeDaysStore storage boundaries', () => {
  const now = () => new Date('2026-01-05T10:00:00');

  it('ignores corrupt / mistyped persisted days without throwing or polluting prototypes', () => {
    for (const raw of ['{bad', 'null', '[]', '123', '{"days":"x"}']) {
      const s = memStorage({ [PRACTICE_DAYS_STORAGE_KEY]: raw });
      const store = new PracticeDaysStore({ storage: s, now });
      assert.deepEqual(store.getPracticeDayEntries(), [], raw);
    }
    const mixed = memStorage({
      [PRACTICE_DAYS_STORAGE_KEY]:
        '{"days":[null,1,"2026-01-01",{"date":"2026-01-02","totalMinutes":"NaN"},{"date":"bad"},{"__proto__":{"polluted":1},"date":"2026-01-03"}]}'
    });
    const store = new PracticeDaysStore({ storage: mixed, now });
    assert.deepEqual(
      store.getPracticeDayEntries().map((d) => d.date),
      ['2026-01-01', '2026-01-02', '2026-01-03']
    );
    assert.equal({}.polluted, undefined);
  });

  it('keeps working in memory when storage throws or is missing', () => {
    const store = new PracticeDaysStore({ storage: throwingStorage('SecurityError'), now });
    assert.doesNotThrow(() => store.markToday(5));
    assert.equal(store.getPracticeDayEntries().length, 1);
    const none = new PracticeDaysStore({ storage: null, now });
    assert.doesNotThrow(() => none.markToday(5));
    assert.equal(none.getPracticeDayEntries().length, 1);
  });

  it('keeps marked minutes in memory when setItem hits quota', () => {
    const s = memStorage();
    s.setItem = () => {
      throw new DOMException('quota', 'QuotaExceededError');
    };
    const store = new PracticeDaysStore({ storage: s, now });
    store.markToday(12);
    assert.equal(store.getPracticeDayEntries()[0].totalMinutes, 12);
  });
});
