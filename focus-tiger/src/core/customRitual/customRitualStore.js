/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Personal custom rituals library (My Practices). Isolated from ritual recipe.
 */

import {
  CUSTOM_RITUAL_LIBRARY_SOFT_LIMIT,
  CUSTOM_RITUAL_REJECT,
  buildCustomRitualFromInput,
  createEmptyCustomRitualLibrary,
  migrateAndNormalizeLibrary,
  validateStepsForWrite
} from './customRitualSchema.js';

export const CUSTOM_RITUAL_STORAGE_KEY = 'focus-tiger.custom-rituals.v1';

/** Last load/import warnings (unknown kind/fields dropped). */
export let lastCustomRitualLoadWarnings = [];

/**
 * @param {unknown} storage
 * @returns {Storage | null}
 */
function resolveStorage(storage) {
  if (storage && typeof storage.getItem === 'function') {
    return /** @type {Storage} */ (storage);
  }
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const unsavedByStore = new WeakMap();

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {import('./customRitualSchema.js').CustomRitualLibrary}
 */
export function readCustomRitualLibrary(storage) {
  const store = resolveStorage(storage);
  if (!store) {
    lastCustomRitualLoadWarnings = [];
    return createEmptyCustomRitualLibrary();
  }
  try {
    const unsaved = unsavedByStore.get(store);
    if (unsaved) {
      // Last write failed (quota / SecurityError): storage still holds the old
      // library, so serve the unsaved in-memory library instead of overwriting it.
      lastCustomRitualLoadWarnings = [];
      return cloneJson(unsaved);
    }
    const raw = store.getItem(CUSTOM_RITUAL_STORAGE_KEY);
    if (!raw) {
      lastCustomRitualLoadWarnings = [];
      return createEmptyCustomRitualLibrary();
    }
    const parsed = JSON.parse(raw);
    const result = migrateAndNormalizeLibrary(parsed);
    lastCustomRitualLoadWarnings = result.warnings ?? [];
    if (!result.library) return createEmptyCustomRitualLibrary();
    return result.library;
  } catch {
    lastCustomRitualLoadWarnings = ['parse'];
    return createEmptyCustomRitualLibrary();
  }
}

/**
 * @param {import('./customRitualSchema.js').CustomRitualLibrary} library
 * @param {Storage | null | undefined} [storage]
 * @returns {import('./customRitualSchema.js').CustomRitualLibrary}
 */
export function writeCustomRitualLibrary(library, storage) {
  const normalized = migrateAndNormalizeLibrary(library).library;
  const payload = normalized ?? createEmptyCustomRitualLibrary();
  const store = resolveStorage(storage);
  if (!store) return payload;
  try {
    const next = JSON.stringify(payload);
    if (store.getItem(CUSTOM_RITUAL_STORAGE_KEY) === next) {
      unsavedByStore.delete(store);
      return payload;
    }
    store.setItem(CUSTOM_RITUAL_STORAGE_KEY, next);
    unsavedByStore.delete(store);
  } catch {
    // quota / private mode: remember the library so the next read does not
    // fall back to the stale stored copy.
    unsavedByStore.set(store, cloneJson(payload));
  }
  return payload;
}

/**
 * @param {string} id
 * @param {Storage | null | undefined} [storage]
 * @returns {import('./customRitualSchema.js').CustomRitual | null}
 */
export function getCustomRitualById(id, storage) {
  const library = readCustomRitualLibrary(storage);
  return library.rituals.find((r) => r.id === id) ?? null;
}

/**
 * @param {unknown} input
 * @param {Storage | null | undefined} [storage]
 * @returns {import('./customRitualSchema.js').CustomRitualWriteResult}
 */
export function createCustomRitual(input, storage) {
  const library = readCustomRitualLibrary(storage);
  if (library.rituals.length >= CUSTOM_RITUAL_LIBRARY_SOFT_LIMIT) {
    return {
      ok: false,
      reason: CUSTOM_RITUAL_REJECT.LIBRARY_LIMIT,
      ritual: null,
      warnings: []
    };
  }
  const built = buildCustomRitualFromInput(input);
  if (!built.ok || !built.ritual) return built;
  if (library.rituals.some((r) => r.id === built.ritual.id)) {
    return {
      ok: false,
      reason: CUSTOM_RITUAL_REJECT.STRUCTURE,
      ritual: null,
      warnings: built.warnings
    };
  }
  library.rituals.push(built.ritual);
  writeCustomRitualLibrary(library, storage);
  return built;
}

/**
 * @param {string} id
 * @param {unknown} patch
 * @param {Storage | null | undefined} [storage]
 * @returns {import('./customRitualSchema.js').CustomRitualWriteResult}
 */
export function updateCustomRitual(id, patch, storage) {
  const library = readCustomRitualLibrary(storage);
  const index = library.rituals.findIndex((r) => r.id === id);
  if (index < 0) {
    return {
      ok: false,
      reason: CUSTOM_RITUAL_REJECT.NOT_FOUND,
      ritual: null,
      warnings: []
    };
  }
  const existing = library.rituals[index];
  const merged =
    patch && typeof patch === 'object' && !Array.isArray(patch)
      ? { ...existing, .../** @type {Record<string, unknown>} */ (patch), id }
      : existing;
  const built = buildCustomRitualFromInput(merged, {
    id: existing.id,
    createdAt: existing.createdAt
  });
  if (!built.ok || !built.ritual) return built;
  built.ritual.updatedAt = new Date().toISOString();
  library.rituals[index] = built.ritual;
  writeCustomRitualLibrary(library, storage);
  return built;
}

/**
 * @param {string} id
 * @param {Storage | null | undefined} [storage]
 * @returns {{ ok: boolean, reason: string | null }}
 */
export function deleteCustomRitual(id, storage) {
  const library = readCustomRitualLibrary(storage);
  const before = library.rituals.length;
  library.rituals = library.rituals.filter((r) => r.id !== id);
  if (library.rituals.length === before) {
    return { ok: false, reason: CUSTOM_RITUAL_REJECT.NOT_FOUND };
  }
  writeCustomRitualLibrary(library, storage);
  return { ok: true, reason: null };
}

/**
 * Persist step order (steps array order is execution order).
 * @param {string} id
 * @param {unknown} steps
 * @param {Storage | null | undefined} [storage]
 * @returns {import('./customRitualSchema.js').CustomRitualWriteResult}
 */
export function setCustomRitualSteps(id, steps, storage) {
  const library = readCustomRitualLibrary(storage);
  const index = library.rituals.findIndex((r) => r.id === id);
  if (index < 0) {
    return {
      ok: false,
      reason: CUSTOM_RITUAL_REJECT.NOT_FOUND,
      ritual: null,
      warnings: []
    };
  }
  const validated = validateStepsForWrite(steps);
  if (!validated.ok) {
    return {
      ok: false,
      reason: validated.reason,
      ritual: null,
      warnings: []
    };
  }
  const ritual = {
    ...library.rituals[index],
    steps: validated.steps,
    updatedAt: new Date().toISOString()
  };
  library.rituals[index] = ritual;
  writeCustomRitualLibrary(library, storage);
  return {
    ok: true,
    reason: null,
    ritual,
    warnings: []
  };
}