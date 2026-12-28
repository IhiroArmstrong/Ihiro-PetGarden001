/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { listPorcelainCollectionObjects } from './porcelainCollectionCatalog.js';
import {
  DESK_ORNAMENT_SLOT_COUNT,
  DESK_ORNAMENT_SLOTS,
  createDefaultDeskOrnamentsState,
  createMemoryDeskOrnamentsAdapter,
  createQuietRoomDeskOrnamentsStore,
  normalizeDeskOrnamentsState,
  resolveDeskOrnamentSlotIndex
} from './quietRoomDeskOrnaments.js';

const here = dirname(fileURLToPath(import.meta.url));
const ids = listPorcelainCollectionObjects().map((item) => item.id);
const [A, B, C, D] = ids;

function withLocalStorageTrap(fn) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let touched = 0;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      touched += 1;
      throw new Error('localStorage must not be touched');
    }
  });
  try {
    fn();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
  return touched;
}

describe('quietRoomDeskOrnaments core (T130)', () => {
  it('defines three fixed slots with semantic ids', () => {
    assert.equal(DESK_ORNAMENT_SLOT_COUNT, 3);
    assert.deepEqual(DESK_ORNAMENT_SLOTS.map((s) => s.id), ['desk-left', 'desk-right', 'windowsill']);
    assert.equal(resolveDeskOrnamentSlotIndex(2), 2);
    assert.equal(resolveDeskOrnamentSlotIndex('1'), 1);
    assert.equal(resolveDeskOrnamentSlotIndex('windowsill'), 2);
    assert.equal(resolveDeskOrnamentSlotIndex(3), -1);
    assert.equal(resolveDeskOrnamentSlotIndex(-1), -1);
    assert.equal(resolveDeskOrnamentSlotIndex('desk'), -1);
    assert.deepEqual(createDefaultDeskOrnamentsState(), { visible: true, slots: [null, null, null] });
  });

  it('places keepsakes in slots and resolves catalog objects', () => {
    const store = createQuietRoomDeskOrnamentsStore();
    assert.equal(store.setSlotArtifact(0, A).ok, true);
    assert.equal(store.setSlotArtifact('desk-right', B).ok, true);
    assert.equal(store.setSlotArtifact('2', C).ok, true);
    assert.deepEqual(store.getState().slots, [A, B, C]);
    const resolved = store.getResolvedSlots();
    assert.equal(resolved.length, 3);
    assert.equal(resolved[1].slotId, 'desk-right');
    assert.equal(resolved[2].artifact.id, C);
    assert.match(resolved[0].artifact.src, /^\/ui\/collection-objects\//);
  });

  it('rejects invalid slots and unknown keepsakes without changing state', () => {
    const store = createQuietRoomDeskOrnamentsStore();
    assert.deepEqual(store.setSlotArtifact(5, A), { ok: false, reason: 'INVALID_SLOT' });
    assert.deepEqual(store.setSlotArtifact(0, 'porcelain.nope'), { ok: false, reason: 'UNKNOWN_ARTIFACT' });
    assert.deepEqual(store.setSlotArtifact(0, ''), { ok: false, reason: 'INVALID_ARTIFACT' });
    assert.equal(store.clearSlot('nope').ok, false);
    assert.equal(store.setVisible('yes').ok, false);
    assert.deepEqual(store.getState().slots, [null, null, null]);
  });

  it('moves a keepsake instead of letting it occupy two slots', () => {
    const store = createQuietRoomDeskOrnamentsStore();
    store.setSlotArtifact(0, A);
    store.setSlotArtifact(1, B);
    const moved = store.setSlotArtifact('windowsill', A);
    assert.equal(moved.ok, true);
    assert.equal(moved.movedFrom, 0);
    assert.deepEqual(store.getState().slots, [null, B, A]);
  });

  it('clears one slot and all slots', () => {
    const store = createQuietRoomDeskOrnamentsStore();
    store.setSlotArtifact(0, A);
    store.setSlotArtifact(1, B);
    store.setSlotArtifact(2, C);
    store.clearSlot('desk-right');
    assert.deepEqual(store.getState().slots, [A, null, C]);
    store.clearAllSlots();
    assert.deepEqual(store.getState().slots, [null, null, null]);
  });

  it('toggles the master visibility switch', () => {
    const store = createQuietRoomDeskOrnamentsStore();
    assert.equal(store.getState().visible, true);
    assert.equal(store.toggleVisible().visible, false);
    store.setVisible(true);
    assert.equal(store.getState().visible, true);
    store.setSlotArtifact(0, A);
    store.setVisible(false);
    assert.deepEqual(store.getState().slots, [A, null, null]);
  });

  it('only allows bonded keepsakes when an owned list is injected', () => {
    let owned = [A, B];
    const store = createQuietRoomDeskOrnamentsStore({ ownedArtifactIds: () => owned });
    assert.equal(store.setSlotArtifact(0, A).ok, true);
    assert.deepEqual(store.setSlotArtifact(1, C), { ok: false, reason: 'NOT_OWNED' });
    owned = [A, B, C];
    assert.equal(store.setSlotArtifact(1, C).ok, true);
    store.setOwnedArtifactIds(new Set([D]));
    assert.equal(store.setSlotArtifact(2, A).reason, 'NOT_OWNED');
    assert.equal(store.setSlotArtifact(2, D).ok, true);
  });

  it('supports an injected catalog resolver', () => {
    const store = createQuietRoomDeskOrnamentsStore({
      catalogResolver: (id) => (id === 'custom-1' ? { id: 'custom-1', src: '/x.png' } : null)
    });
    assert.equal(store.setSlotArtifact(0, 'custom-1').ok, true);
    assert.equal(store.setSlotArtifact(1, A).reason, 'UNKNOWN_ARTIFACT');
  });

  it('notifies subscribers and unsubscribes', () => {
    const store = createQuietRoomDeskOrnamentsStore();
    const seen = [];
    const off = store.subscribe((state) => seen.push(state.slots[0]));
    store.setSlotArtifact(0, A);
    store.setSlotArtifact(0, A);
    off();
    store.setSlotArtifact(0, B);
    assert.deepEqual(seen, [A]);
    assert.equal(store.listenerCount(), 0);
  });

  it('reads and writes through an injected adapter', () => {
    const adapter = createMemoryDeskOrnamentsAdapter({ visible: false, slots: [B, null, A] });
    const store = createQuietRoomDeskOrnamentsStore({ adapter });
    assert.deepEqual(store.getState(), { visible: false, slots: [B, null, A] });
    store.setSlotArtifact(1, C);
    assert.deepEqual(adapter.load(), { visible: false, slots: [B, C, A] });
    const again = createQuietRoomDeskOrnamentsStore({ adapter });
    assert.deepEqual(again.getState().slots, [B, C, A]);
  });

  it('falls back safely on corrupt adapter data and adapter errors', () => {
    const corrupt = createQuietRoomDeskOrnamentsStore({
      adapter: { load: () => ({ visible: 'nope', slots: [A, A, 'porcelain.unknown', 42] }), save() {} }
    });
    assert.deepEqual(corrupt.getState(), { visible: true, slots: [A, null, null] });
    const broken = createQuietRoomDeskOrnamentsStore({
      adapter: {
        load() {
          throw new Error('bad');
        },
        save() {
          throw new Error('bad');
        }
      },
      initialState: { slots: [null, C, null] }
    });
    assert.deepEqual(broken.getState().slots, [null, C, null]);
    assert.equal(broken.setSlotArtifact(0, A).ok, true);
    assert.deepEqual(normalizeDeskOrnamentsState('garbage'), createDefaultDeskOrnamentsState());
    assert.deepEqual(normalizeDeskOrnamentsState([A]), createDefaultDeskOrnamentsState());
  });

  it('storage: null stays in-memory and never touches localStorage; source has no DOM access', () => {
    const touched = withLocalStorageTrap(() => {
      const store = createQuietRoomDeskOrnamentsStore({ storage: null });
      store.setSlotArtifact(0, A);
      store.toggleVisible();
      store.clearAllSlots();
    });
    assert.equal(touched, 0);
    const source = readFileSync(join(here, 'quietRoomDeskOrnaments.js'), 'utf8');
    assert.doesNotMatch(source, /document\./);
    assert.match(source, /QUIET_ROOM_DESK_ORNAMENTS_STORAGE_KEY/);
  });
});
