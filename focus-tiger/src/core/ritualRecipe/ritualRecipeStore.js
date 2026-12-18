/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Local current ritual recipe. Independent of practice backup.
 */

import {
  createDefaultSittingRecipe,
  migrateAndNormalizeRecipe,
  normalizeRitualRecipe
} from './ritualRecipeSchema.js';

export const RITUAL_RECIPE_STORAGE_KEY = 'focus-tiger.ritual-recipe.v1';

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
 * @returns {import('./ritualRecipeSchema.js').RitualRecipe}
 */
export function readRitualRecipe(storage) {
  const store = resolveStorage(storage);
  if (!store) return createDefaultSittingRecipe();
  try {
    const unsaved = unsavedByStore.get(store);
    if (unsaved) {
      // Last write failed (quota / SecurityError): keep the unsaved recipe
      // instead of re-reading the stale stored copy.
      return cloneJson(unsaved);
    }
    const raw = store.getItem(RITUAL_RECIPE_STORAGE_KEY);
    if (!raw) return createDefaultSittingRecipe();
    const parsed = JSON.parse(raw);
    const result = migrateAndNormalizeRecipe(parsed, {
      regenerateId: false,
      forceUserAuthor: false
    });
    if (!result.ok || !result.recipe) return createDefaultSittingRecipe();
    return result.recipe;
  } catch {
    return createDefaultSittingRecipe();
  }
}

/**
 * @param {unknown} recipe
 * @param {Storage | null | undefined} [storage]
 * @returns {import('./ritualRecipeSchema.js').RitualRecipe}
 */
export function writeRitualRecipe(recipe, storage) {
  const normalized = normalizeRitualRecipe(
    /** @type {import('./ritualRecipeSchema.js').RitualRecipe} */ (recipe)
  );
  const store = resolveStorage(storage);
  if (!store) return normalized;
  try {
    const next = JSON.stringify(normalized);
    if (store.getItem(RITUAL_RECIPE_STORAGE_KEY) === next) {
      unsavedByStore.delete(store);
      return normalized;
    }
    store.setItem(RITUAL_RECIPE_STORAGE_KEY, next);
    unsavedByStore.delete(store);
  } catch {
    // quota / private mode: remember the recipe so the next read or edit does
    // not start from the stale stored copy.
    unsavedByStore.set(store, cloneJson(normalized));
  }
  return normalized;
}
