/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { listPorcelainCollectionObjects } from './porcelainCollectionCatalog.js';
import { FOCUS_TIGER_LOCAL_STORAGE_KEYS } from './localStateKeys.js';
import {
  QUIET_ROOM_DESK_ORNAMENTS_STORAGE_KEY,
  createMemoryDeskOrnamentsAdapter,
  createQuietRoomDeskOrnamentsStore,
  createStorageDeskOrnamentsAdapter
} from './quietRoomDeskOrnaments.js';

const ids = listPorcelainCollectionObjects().map((item) => item.id);
const [A, B, C] = ids;

function createFakeStorage(initial = {}) {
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

function withGlobalStorage(value, fn, { throws = false } = {}) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      if (throws) throw new Error('SecurityError: storage blocked');
      return value;
    }
  });
  try {
    return fn();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
}

const KEY = 'focus-tiger.quiet-room-desk-ornaments.v1';

describe('quietRoomDeskOrnaments persistence', () => {
  it('registers the storage key on the reset whitelist', () => {
    assert.equal(QUIET_ROOM_DESK_ORNAMENTS_STORAGE_KEY, KEY);
    assert.equal(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(KEY), true);
  });

  it('restores placed slots (1–3) and the hidden toggle after a reload', () => {
    const storage = createFakeStorage();
    const first = createQuietRoomDeskOrnamentsStore({ storage });
    first.setSlotArtifact(0, A);
    first.setSlotArtifact('desk-right', B);
    first.setSlotArtifact(2, C);
    first.setHidden(true);
    const saved = JSON.parse(storage.map.get(KEY));
    assert.deepEqual(saved, { v: 1, visible: false, hidden: true, slots: [A, B, C] });

    const reloaded = createQuietRoomDeskOrnamentsStore({ storage });
    assert.deepEqual(reloaded.getState(), { visible: false, slots: [A, B, C] });
    reloaded.toggleHidden();
    reloaded.clearSlot(1);
    const again = createQuietRoomDeskOrnamentsStore({ storage });
    assert.deepEqual(again.getState(), { visible: true, slots: [A, null, C] });
    again.clearAllSlots();
    assert.deepEqual(createQuietRoomDeskOrnamentsStore({ storage }).getState().slots, [null, null, null]);
  });

  it('uses globalThis.localStorage by default and honours storageKey overrides', () => {
    const storage = createFakeStorage();
    withGlobalStorage(storage, () => {
      const store = createQuietRoomDeskOrnamentsStore();
      store.setSlotArtifact(2, B);
      assert.equal(storage.map.has(KEY), true);
      assert.deepEqual(createQuietRoomDeskOrnamentsStore().getState().slots, [null, null, B]);

      storage.map.clear();
      const custom = createQuietRoomDeskOrnamentsStore({ storage, storageKey: KEY });
      custom.setSlotArtifact(0, C);
      assert.deepEqual(JSON.parse(storage.map.get(KEY)).slots, [C, null, null]);
    });
  });

  it('reads a legacy hidden-only payload', () => {
    const storage = createFakeStorage({ [KEY]: JSON.stringify({ hidden: true, slots: [A, null, null] }) });
    assert.deepEqual(createQuietRoomDeskOrnamentsStore({ storage }).getState(), {
      visible: false,
      slots: [A, null, null]
    });
  });

  it('falls back safely on corrupt or malformed payloads', () => {
    const clean = { visible: true, slots: [null, null, null] };
    for (const raw of ['{not json', 'null', '[]', '42', '"text"', '', '   ']) {
      const storage = createFakeStorage({ [KEY]: raw });
      assert.deepEqual(createQuietRoomDeskOrnamentsStore({ storage }).getState(), clean, raw);
    }
    const wrongTypes = createFakeStorage({
      [KEY]: JSON.stringify({ v: 1, visible: 'no', hidden: 'yes', slots: 'nope' })
    });
    assert.deepEqual(createQuietRoomDeskOrnamentsStore({ storage: wrongTypes }).getState(), clean);
  });

  it('normalizes out-of-bounds slots, invalid ids and duplicates', () => {
    const storage = createFakeStorage({
      [KEY]: JSON.stringify({
        v: 1,
        visible: true,
        slots: [A, A, 'porcelain.unknown', B, C, 7]
      })
    });
    assert.deepEqual(createQuietRoomDeskOrnamentsStore({ storage }).getState().slots, [A, null, null]);

    const short = createFakeStorage({ [KEY]: JSON.stringify({ slots: [null, B] }) });
    assert.deepEqual(createQuietRoomDeskOrnamentsStore({ storage: short }).getState().slots, [null, B, null]);

    const junk = createFakeStorage({ [KEY]: JSON.stringify({ slots: [42, {}, '  ', null] }) });
    assert.deepEqual(createQuietRoomDeskOrnamentsStore({ storage: junk }).getState().slots, [null, null, null]);
  });

  it('drops persisted keepsakes that are no longer owned without crashing', () => {
    const storage = createFakeStorage({ [KEY]: JSON.stringify({ v: 1, visible: true, slots: [A, B, C] }) });
    const scoped = createQuietRoomDeskOrnamentsStore({ storage, ownedArtifactIds: [A, C] });
    assert.deepEqual(scoped.getState().slots, [A, null, C]);
    const throwing = createQuietRoomDeskOrnamentsStore({
      storage,
      ownedArtifactIds: () => {
        throw new Error('owned list unavailable');
      }
    });
    assert.deepEqual(throwing.getState().slots, [null, null, null]);
    // Storage itself is not rewritten on load.
    assert.deepEqual(JSON.parse(storage.map.get(KEY)).slots, [A, B, C]);
  });

  it('degrades silently when storage is unavailable', () => {
    for (const storage of [null, undefined, {}, { getItem: 1 }]) {
      const store = createQuietRoomDeskOrnamentsStore({ storage });
      assert.equal(store.setSlotArtifact(0, A).ok, true);
      assert.equal(store.toggleVisible().visible, false);
      assert.deepEqual(store.getState(), { visible: false, slots: [A, null, null] });
    }
    withGlobalStorage(undefined, () => {
      const store = createQuietRoomDeskOrnamentsStore();
      assert.equal(store.setSlotArtifact(1, B).ok, true);
      assert.deepEqual(store.getState().slots, [null, B, null]);
    });
  });

  it('degrades silently when the localStorage getter, getItem or setItem throws', () => {
    withGlobalStorage(
      null,
      () => {
        const store = createQuietRoomDeskOrnamentsStore();
        assert.equal(store.setSlotArtifact(0, A).ok, true);
        assert.deepEqual(store.getState().slots, [A, null, null]);
      },
      { throws: true }
    );

    const readBlocked = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('SecurityError');
      }
    };
    const blocked = createQuietRoomDeskOrnamentsStore({ storage: readBlocked });
    assert.deepEqual(blocked.getState(), { visible: true, slots: [null, null, null] });
    assert.equal(blocked.setSlotArtifact(0, B).ok, true);
    assert.equal(blocked.setHidden(true).ok, true);
    assert.deepEqual(blocked.getState(), { visible: false, slots: [B, null, null] });

    const quota = {
      getItem() {
        return null;
      },
      setItem() {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
    };
    const full = createQuietRoomDeskOrnamentsStore({ storage: quota });
    assert.equal(full.setSlotArtifact(2, C).ok, true);
    assert.deepEqual(full.getState().slots, [null, null, C]);
  });

  it('keeps explicit adapters and storage: null independent of localStorage', () => {
    const adapter = createMemoryDeskOrnamentsAdapter({ visible: false, slots: [B, null, A] });
    const store = createQuietRoomDeskOrnamentsStore({ adapter, storage: createFakeStorage() });
    assert.deepEqual(store.getState(), { visible: false, slots: [B, null, A] });
    const memory = createQuietRoomDeskOrnamentsStore({ storage: null });
    memory.setSlotArtifact(0, A);
    assert.deepEqual(createQuietRoomDeskOrnamentsStore({ storage: null }).getState().slots, [null, null, null]);
    const direct = createStorageDeskOrnamentsAdapter(null);
    assert.equal(direct.load(), null);
    direct.save({ visible: true, slots: [A, null, null] });
  });

  it('rejects non-boolean setHidden without changing state', () => {
    const store = createQuietRoomDeskOrnamentsStore({ storage: null });
    assert.deepEqual(store.setHidden('yes'), { ok: false, reason: 'INVALID_HIDDEN' });
    assert.equal(store.getState().visible, true);
  });
});
