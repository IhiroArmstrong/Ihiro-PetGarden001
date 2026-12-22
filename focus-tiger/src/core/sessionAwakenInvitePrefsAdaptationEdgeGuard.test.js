/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards for the last six unaudited src/core stores:
 * SessionIntentionStore, awakenCheckInStore, inviteOutcomeStore,
 * menuFavoritesStore, stablePrefsStore, yinAdaptationStore.
 * Fully offline: in-memory localStorage stub, no network, no DOM.
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import {
  INTENTION_STORAGE_KEY,
  recordIntention,
  trimIntentions
} from './SessionIntentionStore.js';
import {
  AWAKEN_CHECKIN_STORAGE_KEY,
  appendAwakenCheckIn,
  normalizeCheckInRows,
  recordAwakenCheckIn
} from './awakenCheckInStore.js';
import {
  INVITE_OUTCOME_STORAGE_KEY,
  clearInviteOutcomeRecords,
  readInviteOutcomeRecords,
  recordInviteOutcome
} from './inviteOutcomeStore.js';
import {
  MENU_FAVORITES_STORAGE_KEY,
  normalizeMenuFavoritesState,
  readMenuFavoritesState,
  toggleMenuFavorite
} from './menuFavoritesStore.js';
import {
  STABLE_PREFS_STORAGE_KEY,
  defaultStablePrefsState,
  readStablePrefsState,
  writeStablePrefsState
} from './stablePrefsStore.js';
import {
  YIN_ADAPTATION_STORAGE_KEY,
  applyInviteOutcomeForAdaptation,
  isInviteKindAdaptationPaused,
  readYinAdaptationState,
  setYinAdaptationEnabled,
  writeYinAdaptationState
} from './yinAdaptationStore.js';

function quotaError() {
  return Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
}

function makeStorage() {
  const map = new Map();
  const ctl = { failWrites: false };
  const storage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (ctl.failWrites) throw quotaError();
      map.set(String(k), String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    clear: () => map.clear(),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    }
  };
  return { storage, ctl, map };
}

let env;
let originalDescriptor;

beforeEach(() => {
  env = makeStorage();
  originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: env.storage
  });
  // Module-level unsaved copies are keyed by storage key; a successful write
  // clears any copy left by a previous quota test.
  writeYinAdaptationState(readYinAdaptationState());
  clearInviteOutcomeRecords();
});

afterEach(() => {
  if (originalDescriptor) {
    Object.defineProperty(globalThis, 'localStorage', originalDescriptor);
  } else {
    delete globalThis.localStorage;
  }
});

const readJson = (key) => JSON.parse(env.map.get(key) ?? 'null');

describe('SessionIntentionStore edge guard', () => {
  it('recovers from corrupt JSON and non-array payloads', () => {
    env.map.set(INTENTION_STORAGE_KEY, '{bad');
    assert.equal(recordIntention('a')?.text, 'a');
    assert.deepEqual(readJson(INTENTION_STORAGE_KEY).map((r) => r.text), ['a']);
    env.map.set(INTENTION_STORAGE_KEY, '{"a":1}');
    recordIntention('b');
    assert.deepEqual(readJson(INTENTION_STORAGE_KEY).map((r) => r.text), ['b']);
  });

  it('ignores empty / whitespace intentions without touching storage', () => {
    assert.equal(recordIntention('   '), null);
    assert.equal(recordIntention(null), null);
    assert.equal(env.map.has(INTENTION_STORAGE_KEY), false);
  });

  it('falls back to now for non-finite clock values', () => {
    for (const bad of [Infinity, -Infinity, NaN, 9e15]) {
      const entry = recordIntention('x', { now: () => bad });
      assert.ok(Number.isFinite(entry.timestamp));
      assert.ok(Number.isFinite(new Date(entry.timestamp).getTime()));
    }
    const stored = readJson(INTENTION_STORAGE_KEY);
    assert.ok(stored.every((r) => typeof r.timestamp === 'number'));
  });

  it('keeps only the latest five and tolerates bad maxEntries', () => {
    for (let i = 0; i < 7; i += 1) recordIntention('i' + i);
    assert.deepEqual(
      readJson(INTENTION_STORAGE_KEY).map((r) => r.text),
      ['i2', 'i3', 'i4', 'i5', 'i6']
    );
    assert.deepEqual(trimIntentions('nope', { text: 'z' }), [{ text: 'z' }]);
    assert.deepEqual(trimIntentions([], { text: 'z' }, 0), []);
    assert.deepEqual(trimIntentions([], { text: 'z' }, NaN), [{ text: 'z' }]);
  });

  it('quota failure does not throw and keeps previously saved intentions', () => {
    recordIntention('kept');
    env.ctl.failWrites = true;
    assert.doesNotThrow(() => recordIntention('lost'));
    env.ctl.failWrites = false;
    assert.deepEqual(readJson(INTENTION_STORAGE_KEY).map((r) => r.text), ['kept']);
  });
});

describe('awakenCheckInStore edge guard', () => {
  const rows = () => normalizeCheckInRows(readJson(AWAKEN_CHECKIN_STORAGE_KEY) ?? []);

  it('recordAwakenCheckIn keeps the row when ts is non-finite (regression)', () => {
    recordAwakenCheckIn('ease', { sessionId: 'a', phase: 'mid', ts: 1000 });
    for (const bad of [Infinity, -Infinity]) {
      assert.equal(
        recordAwakenCheckIn('tired', { sessionId: 'b', phase: 'end', ts: bad }),
        true
      );
    }
    const stored = readJson(AWAKEN_CHECKIN_STORAGE_KEY);
    assert.ok(stored.every((r) => typeof r.ts === 'number' && Number.isFinite(r.ts)));
    assert.equal(rows().length, 3);
  });

  it('appendAwakenCheckIn keeps rows with NaN / Infinity ts (regression)', () => {
    appendAwakenCheckIn({ sessionId: 'n', ts: NaN, label: 'ease', phase: 'mid' });
    appendAwakenCheckIn({ sessionId: 'i', ts: Infinity, label: 'tired', phase: 'end' });
    assert.equal(rows().length, 2);
  });

  it('drops malformed stored rows and survives corrupt JSON', () => {
    env.map.set(
      AWAKEN_CHECKIN_STORAGE_KEY,
      JSON.stringify([
        null,
        3,
        { sessionId: 1, ts: 1 },
        { sessionId: 'x', ts: null, label: 'ease' },
        { sessionId: 'y', ts: 5, label: 'angry' },
        { sessionId: 'ok', ts: 5, label: null, phase: 'mid' }
      ])
    );
    assert.deepEqual(rows().map((r) => r.sessionId), ['ok']);
    env.map.set(AWAKEN_CHECKIN_STORAGE_KEY, '{bad');
    assert.equal(appendAwakenCheckIn({ sessionId: 'z', ts: 9, label: 'ease', phase: 'mid' }), true);
    assert.deepEqual(rows().map((r) => r.sessionId), ['z']);
  });

  it('caps the ledger at 240 rows', () => {
    for (let i = 0; i < 245; i += 1) {
      appendAwakenCheckIn({ sessionId: 's' + i, ts: 1000 + i, label: 'ease', phase: 'mid' });
    }
    const list = rows();
    assert.equal(list.length, 240);
    assert.equal(list[0].sessionId, 's5');
  });

  it('quota failure reports false and does not throw', () => {
    env.ctl.failWrites = true;
    assert.equal(recordAwakenCheckIn('ease', { sessionId: 'q', phase: 'mid' }), false);
  });
});

describe('inviteOutcomeStore edge guard', () => {
  it('rejects prototype keys and unknown kinds / outcomes', () => {
    for (const k of ['__proto__', 'constructor', 'prototype', 'nope']) {
      assert.equal(recordInviteOutcome(k, 'accepted', 1), false);
    }
    assert.equal(recordInviteOutcome('away', '__proto__', 1), false);
    assert.deepEqual(readInviteOutcomeRecords(), []);
    assert.equal({}.accepted, undefined);
  });

  it('filters prototype-key and non-numeric rows from stored data', () => {
    env.map.set(
      INVITE_OUTCOME_STORAGE_KEY,
      JSON.stringify([
        { kind: '__proto__', outcome: 'accepted', ts: 1 },
        { kind: 'away', outcome: 'accepted', ts: '5' },
        { kind: 'away', outcome: 'ignored', ts: 7 }
      ])
    );
    assert.deepEqual(readInviteOutcomeRecords().map((r) => r.ts), [7]);
  });

  it('non-finite ts is reported as failure and does not poison later writes', () => {
    recordInviteOutcome('away', 'dismissed', 1000);
    assert.equal(recordInviteOutcome('away', 'ignored', Infinity), false);
    assert.equal(recordInviteOutcome('away', 'accepted', 2000), true);
    assert.deepEqual(readInviteOutcomeRecords().map((r) => r.ts), [1000, 2000]);
  });

  it('quota failure returns false and keeps session records until a later write', () => {
    env.ctl.failWrites = true;
    assert.equal(recordInviteOutcome('extend', 'dismissed', 1000), false);
    assert.equal(readInviteOutcomeRecords().length, 1);
    env.ctl.failWrites = false;
    assert.equal(recordInviteOutcome('extend', 'accepted', 2000), true);
    assert.equal(readInviteOutcomeRecords().length, 2);
  });

  it('clear reports failure under quota and succeeds afterwards', () => {
    recordInviteOutcome('away', 'accepted', 1);
    env.ctl.failWrites = true;
    assert.equal(clearInviteOutcomeRecords(), false);
    env.ctl.failWrites = false;
    assert.equal(clearInviteOutcomeRecords(), true);
    assert.deepEqual(readInviteOutcomeRecords(), []);
  });

  it('corrupt JSON reads as empty', () => {
    env.map.set(INVITE_OUTCOME_STORAGE_KEY, '{bad');
    assert.deepEqual(readInviteOutcomeRecords(), []);
  });
});

describe('menuFavoritesStore edge guard', () => {
  it('dedupes, trims, drops non-strings and caps at 8', () => {
    const ids = ['a', ' a ', '', '  ', 4, null, '__proto__', ...Array.from({ length: 10 }, (_, i) => 'x' + i)];
    const out = normalizeMenuFavoritesState({ itemIds: ids }).itemIds;
    assert.equal(out.length, 8);
    assert.deepEqual(out.slice(0, 3), ['a', '__proto__', 'x0']);
    assert.deepEqual(normalizeMenuFavoritesState({ itemIds: 'a' }), { itemIds: [] });
    assert.deepEqual(normalizeMenuFavoritesState(null), { itemIds: [] });
  });

  it('corrupt JSON reads as empty and toggle still works', () => {
    env.map.set(MENU_FAVORITES_STORAGE_KEY, '{bad');
    assert.deepEqual(readMenuFavoritesState(env.storage), { itemIds: [] });
    assert.deepEqual(toggleMenuFavorite('a', env.storage), { favorited: true, added: true });
    assert.deepEqual(toggleMenuFavorite('a', env.storage), { favorited: false, removed: true });
  });

  it('reports full at the cap without evicting existing favorites', () => {
    for (let i = 0; i < 8; i += 1) toggleMenuFavorite('f' + i, env.storage);
    assert.deepEqual(toggleMenuFavorite('f9', env.storage), { favorited: false, full: true });
    assert.equal(readMenuFavoritesState(env.storage).itemIds.length, 8);
    assert.deepEqual(toggleMenuFavorite('', env.storage), { favorited: false });
  });

  it('quota failure does not throw and leaves stored favorites intact', () => {
    toggleMenuFavorite('a', env.storage);
    env.ctl.failWrites = true;
    assert.doesNotThrow(() => toggleMenuFavorite('b', env.storage));
    env.ctl.failWrites = false;
    assert.deepEqual(readMenuFavoritesState(env.storage).itemIds, ['a']);
  });
});

describe('stablePrefsStore edge guard', () => {
  it('corrupt JSON and non-object payloads fall back to defaults', () => {
    env.map.set(STABLE_PREFS_STORAGE_KEY, '{bad');
    assert.deepEqual(readStablePrefsState(env.storage), defaultStablePrefsState());
    env.map.set(STABLE_PREFS_STORAGE_KEY, '[1,2]');
    assert.deepEqual(readStablePrefsState(env.storage), defaultStablePrefsState());
  });

  it('drops non-finite vote timestamps and suppress values; ignores prototype keys', () => {
    env.map.set(
      STABLE_PREFS_STORAGE_KEY,
      '{"focusSuppressUntil":1e999,"focusVoteWindow":[{"kind":"fixed","minutes":25,"at":1e999},{"kind":"fixed","minutes":25,"at":5}],"__proto__":{"polluted":true}}'
    );
    const s = readStablePrefsState(env.storage);
    assert.equal(s.focusSuppressUntil, 0);
    assert.deepEqual(s.focusVoteWindow.map((v) => v.at), [5]);
    assert.equal({}.polluted, undefined);
  });

  it('quota failure returns false and keeps the unpersisted state in memory', () => {
    env.ctl.failWrites = true;
    const next = { ...defaultStablePrefsState(), focusAwaitingVote: true };
    assert.equal(writeStablePrefsState(next, env.storage), false);
    assert.equal(readStablePrefsState(env.storage).focusAwaitingVote, true);
    env.ctl.failWrites = false;
    assert.equal(writeStablePrefsState(readStablePrefsState(env.storage), env.storage), true);
    assert.equal(JSON.parse(env.map.get(STABLE_PREFS_STORAGE_KEY)).focusAwaitingVote, true);
  });
});

describe('yinAdaptationStore edge guard', () => {
  it('corrupt JSON / arrays fall back to defaults; prototype keys are dropped', () => {
    env.map.set(YIN_ADAPTATION_STORAGE_KEY, '{bad');
    assert.equal(readYinAdaptationState().enabled, true);
    env.map.set(YIN_ADAPTATION_STORAGE_KEY, '[1]');
    assert.deepEqual(readYinAdaptationState().kindState, {});
    env.map.set(
      YIN_ADAPTATION_STORAGE_KEY,
      '{"kindState":{"__proto__":{"consecutiveDismissed":9},"away":{"consecutiveDismissed":"Infinity","pausedUntil":1e999}},"suspendedRules":{"constructor":true}}'
    );
    const s = readYinAdaptationState();
    assert.deepEqual(Object.keys(s.kindState), ['away']);
    assert.deepEqual(s.kindState.away, { consecutiveDismissed: 0, consecutiveIgnored: 0, pausedUntil: 0 });
    assert.deepEqual(s.suspendedRules, {});
    assert.equal({}.consecutiveDismissed, undefined);
    applyInviteOutcomeForAdaptation('__proto__', 'dismissed', 1);
    assert.equal({}.consecutiveDismissed, undefined);
  });

  it('quota failure reports false instead of fake success (regression)', () => {
    env.ctl.failWrites = true;
    assert.equal(writeYinAdaptationState({ ...readYinAdaptationState(), enabled: false }), false);
  });

  it('quota failure keeps adaptation changes for the session (regression)', () => {
    applyInviteOutcomeForAdaptation('away', 'dismissed', 1000);
    env.ctl.failWrites = true;
    applyInviteOutcomeForAdaptation('away', 'dismissed', 1001);
    applyInviteOutcomeForAdaptation('away', 'dismissed', 1002);
    assert.equal(isInviteKindAdaptationPaused('away', 1003), true);
    setYinAdaptationEnabled(false);
    assert.equal(readYinAdaptationState().enabled, false);
  });

  it('a later successful write persists the kept session state', () => {
    env.ctl.failWrites = true;
    applyInviteOutcomeForAdaptation('extend', 'dismissed', 1000);
    applyInviteOutcomeForAdaptation('extend', 'dismissed', 1001);
    env.ctl.failWrites = false;
    applyInviteOutcomeForAdaptation('extend', 'ignored', 1002);
    const stored = JSON.parse(env.map.get(YIN_ADAPTATION_STORAGE_KEY));
    assert.equal(stored.kindState.extend.consecutiveDismissed, 2);
    assert.equal(stored.kindState.extend.consecutiveIgnored, 1);
  });

  it('an external storage change drops the unsaved session copy', () => {
    env.ctl.failWrites = true;
    setYinAdaptationEnabled(false);
    assert.equal(readYinAdaptationState().enabled, false);
    env.ctl.failWrites = false;
    env.map.set(YIN_ADAPTATION_STORAGE_KEY, JSON.stringify({ enabled: true, legacyPrefSeeded: true }));
    const s = readYinAdaptationState();
    assert.equal(s.enabled, true);
    assert.equal(s.legacyPrefSeeded, true);
  });
});
