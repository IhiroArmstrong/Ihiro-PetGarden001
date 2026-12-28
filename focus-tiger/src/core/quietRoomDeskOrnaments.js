/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T130 Quiet Room desk ornaments (Armstrong 2026-12-28).
 * Three fixed slots for 1–3 bonded keepsakes: slot 0 desk left, slot 1 desk
 * right, slot 2 windowsill. Pure core module: no DOM, no browser storage, no
 * storage keys. Persistence is an injected adapter; the default is in-memory.
 * A keepsake never occupies two slots at once (placing it moves it).
 */

import { getPorcelainCollectionObjectById } from './porcelainCollectionCatalog.js';

export const DESK_ORNAMENT_SLOT_COUNT = 3;

/** @type {ReadonlyArray<Readonly<{ index: number, id: string, nameKey: string }>>} */
export const DESK_ORNAMENT_SLOTS = Object.freeze([
  Object.freeze({ index: 0, id: 'desk-left', nameKey: 'QUIET_ROOM_DESK_ORNAMENT_SLOT_DESK_LEFT' }),
  Object.freeze({ index: 1, id: 'desk-right', nameKey: 'QUIET_ROOM_DESK_ORNAMENT_SLOT_DESK_RIGHT' }),
  Object.freeze({ index: 2, id: 'windowsill', nameKey: 'QUIET_ROOM_DESK_ORNAMENT_SLOT_WINDOWSILL' })
]);

export const DESK_ORNAMENT_SLOT_IDS = Object.freeze(DESK_ORNAMENT_SLOTS.map((slot) => slot.id));

/**
 * Resolve a slot reference (index 0..2, numeric string, or semantic id) to an index.
 * @param {number | string} slot
 * @returns {number} index, or -1 when invalid
 */
export function resolveDeskOrnamentSlotIndex(slot) {
  if (typeof slot === 'number') {
    return Number.isInteger(slot) && slot >= 0 && slot < DESK_ORNAMENT_SLOT_COUNT ? slot : -1;
  }
  if (typeof slot === 'string') {
    const trimmed = slot.trim();
    const byId = DESK_ORNAMENT_SLOTS.find((entry) => entry.id === trimmed);
    if (byId) return byId.index;
    if (/^[0-2]$/.test(trimmed)) return Number(trimmed);
  }
  return -1;
}

/** @returns {{ visible: boolean, slots: Array<string | null> }} */
export function createDefaultDeskOrnamentsState() {
  return { visible: true, slots: [null, null, null] };
}

function defaultResolveArtifact(id) {
  return getPorcelainCollectionObjectById(id);
}

/**
 * Normalize arbitrary persisted data into a valid state.
 * Unknown ids, non-strings, and duplicate ids are dropped (first slot wins).
 * @param {unknown} raw
 * @param {(id: string) => unknown} [resolveArtifact]
 * @returns {{ visible: boolean, slots: Array<string | null> }}
 */
export function normalizeDeskOrnamentsState(raw, resolveArtifact = defaultResolveArtifact) {
  const state = createDefaultDeskOrnamentsState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return state;
  if (typeof raw.visible === 'boolean') state.visible = raw.visible;
  const slots = Array.isArray(raw.slots) ? raw.slots : [];
  const seen = new Set();
  for (let i = 0; i < DESK_ORNAMENT_SLOT_COUNT; i += 1) {
    const value = slots[i];
    if (typeof value !== 'string' || !value.trim()) continue;
    const id = value.trim();
    if (seen.has(id)) continue;
    let resolved = null;
    try {
      resolved = resolveArtifact(id);
    } catch {
      resolved = null;
    }
    if (!resolved) continue;
    seen.add(id);
    state.slots[i] = id;
  }
  return state;
}

/**
 * In-memory persistence adapter (default). Never touches browser storage.
 * @param {unknown} [initial]
 */
export function createMemoryDeskOrnamentsAdapter(initial) {
  let stored = initial === undefined ? null : cloneSafe(initial);
  return {
    load() {
      return stored === null ? null : cloneSafe(stored);
    },
    save(state) {
      stored = cloneSafe(state);
    }
  };
}

function cloneSafe(value) {
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return null;
  }
}

function toOwnedSet(owned) {
  if (owned === undefined || owned === null) return null;
  const list = typeof owned === 'function' ? safeCall(owned) : owned;
  if (list instanceof Set) return new Set([...list].map(String));
  if (Array.isArray(list)) return new Set(list.map(String));
  return new Set();
}

function safeCall(fn) {
  try {
    return fn();
  } catch {
    return [];
  }
}

/**
 * @param {{
 *   adapter?: { load?: () => unknown, save?: (state: unknown) => void } | null,
 *   initialState?: unknown,
 *   resolveArtifact?: (id: string) => unknown,
 *   catalogResolver?: (id: string) => unknown,
 *   ownedArtifactIds?: Iterable<string> | (() => Iterable<string>) | null
 * }} [options]
 */
export function createQuietRoomDeskOrnamentsStore(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const resolveArtifact =
    typeof opts.resolveArtifact === 'function'
      ? opts.resolveArtifact
      : typeof opts.catalogResolver === 'function'
        ? opts.catalogResolver
        : defaultResolveArtifact;
  const adapter =
    opts.adapter && typeof opts.adapter === 'object' ? opts.adapter : createMemoryDeskOrnamentsAdapter();
  let ownedSource = opts.ownedArtifactIds ?? null;

  let loaded = null;
  try {
    loaded = typeof adapter.load === 'function' ? adapter.load() : null;
  } catch {
    loaded = null;
  }
  let state =
    loaded && typeof loaded === 'object'
      ? normalizeDeskOrnamentsState(loaded, resolveArtifact)
      : normalizeDeskOrnamentsState(opts.initialState, resolveArtifact);

  const listeners = new Set();

  function snapshot() {
    return { visible: state.visible, slots: [...state.slots] };
  }

  function persist() {
    try {
      if (typeof adapter.save === 'function') adapter.save(snapshot());
    } catch {
      // Persistence is best effort; in-memory state stays authoritative.
    }
  }

  function emit() {
    const snap = snapshot();
    for (const listener of [...listeners]) {
      try {
        listener(snap);
      } catch {
        // One failing listener must not break the others.
      }
    }
  }

  function commit(next) {
    const changed =
      next.visible !== state.visible || next.slots.some((value, i) => value !== state.slots[i]);
    if (!changed) return false;
    state = next;
    persist();
    emit();
    return true;
  }

  function isOwned(id) {
    const owned = toOwnedSet(ownedSource);
    return owned === null || owned.has(id);
  }

  function lookup(id) {
    try {
      return resolveArtifact(id) || null;
    } catch {
      return null;
    }
  }

  const api = {
    getState: snapshot,

    getResolvedSlots() {
      return DESK_ORNAMENT_SLOTS.map((slot) => {
        const artifactId = state.slots[slot.index];
        return {
          index: slot.index,
          slotId: slot.id,
          nameKey: slot.nameKey,
          artifactId,
          artifact: artifactId ? lookup(artifactId) : null
        };
      });
    },

    /** True when an owned list (array, Set, or function) scopes which keepsakes may be placed. */
    isOwnershipScoped() {
      return toOwnedSet(ownedSource) !== null;
    },

    isArtifactAllowed(artifactId) {
      if (typeof artifactId !== 'string' || !artifactId.trim()) return false;
      const id = artifactId.trim();
      return Boolean(lookup(id)) && isOwned(id);
    },

    setOwnedArtifactIds(next) {
      ownedSource = next ?? null;
      return true;
    },

    /**
     * @returns {{ ok: boolean, reason?: string, movedFrom?: number | null, changed?: boolean }}
     */
    setSlotArtifact(slot, artifactId) {
      const index = resolveDeskOrnamentSlotIndex(slot);
      if (index < 0) return { ok: false, reason: 'INVALID_SLOT' };
      if (typeof artifactId !== 'string' || !artifactId.trim()) {
        return { ok: false, reason: 'INVALID_ARTIFACT' };
      }
      const id = artifactId.trim();
      if (!lookup(id)) return { ok: false, reason: 'UNKNOWN_ARTIFACT' };
      if (!isOwned(id)) return { ok: false, reason: 'NOT_OWNED' };
      const next = snapshot();
      let movedFrom = null;
      for (let i = 0; i < DESK_ORNAMENT_SLOT_COUNT; i += 1) {
        if (i !== index && next.slots[i] === id) {
          next.slots[i] = null;
          movedFrom = i;
        }
      }
      next.slots[index] = id;
      const changed = commit(next);
      return { ok: true, movedFrom, changed };
    },

    clearSlot(slot) {
      const index = resolveDeskOrnamentSlotIndex(slot);
      if (index < 0) return { ok: false, reason: 'INVALID_SLOT' };
      const next = snapshot();
      next.slots[index] = null;
      return { ok: true, changed: commit(next) };
    },

    clearAllSlots() {
      const next = snapshot();
      next.slots = [null, null, null];
      return { ok: true, changed: commit(next) };
    },

    setVisible(visible) {
      if (typeof visible !== 'boolean') return { ok: false, reason: 'INVALID_VISIBLE' };
      const next = snapshot();
      next.visible = visible;
      return { ok: true, changed: commit(next) };
    },

    toggleVisible() {
      const next = snapshot();
      next.visible = !next.visible;
      commit(next);
      return { ok: true, visible: next.visible };
    },

    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    listenerCount() {
      return listeners.size;
    }
  };

  return api;
}
