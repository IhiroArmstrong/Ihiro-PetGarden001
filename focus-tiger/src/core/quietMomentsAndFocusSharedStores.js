/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #32-K2g + T150-K1i — one shared, device-local persistent store per feature for
 * Your Quiet Moments and the Apple Focus companion.
 *
 * The Preferences cards (preferencesQuietNudgeAndMacFocusMount.js), the renderer
 * runtime bridges (boot/boot-quiet-moments-and-focus-runtime.js) and the toast
 * bootstrap (ui/quietMomentsAndFocusBootstrap.js) all read and write the same
 * store instance, backed by the #2922 persistent adapters. A change made in
 * Preferences is therefore written to storage and seen by the runtime on its
 * next evaluation, and subscribers are told about it right away.
 *
 * Storage keys come from the adapters (registered in localStateKeys.js); no key
 * literal appears here. When storage is unavailable the adapters read back the
 * safe "off" state and writes report failure without throwing.
 */

import { createQuietMomentsStore } from '../core/quietMoments/quietMomentsStore.js';
import { createFocusCompanionStore } from '../core/focusCompanion/focusCompanionState.js';
import { createPersistentQuietMomentsAdapter } from '../core/quietMomentsPersistentAdapter.js';
import { createPersistentFocusCompanionAdapter } from '../core/focusCompanionPersistentAdapter.js';

/** @type {any} */
let sharedQuietMomentsStore = null;
/** @type {any} */
let sharedFocusCompanionStore = null;
/** @type {Set<(change: { source: string, method: string, state: any }) => void>} */
const listeners = new Set();

/** Methods that change stored state. */
const QUIET_MUTATORS = ['save', 'update', 'setEnabled', 'updateMoment', 'setMomentEnabled', 'setLongStretchThreshold', 'setQuietHours', 'clear'];
const FOCUS_MUTATORS = ['setMode', 'setEnabled', 'dismissWorkToOffPrompt', 'reset'];

function emit(source, method, store) {
  let state = null;
  try {
    state = store.getState();
  } catch {
    state = null;
  }
  for (const listener of [...listeners]) {
    try {
      listener({ source, method, state });
    } catch {
      // A faulty listener must not break the writer.
    }
  }
}

/** Wrap mutating methods so every successful call notifies subscribers. */
function observe(store, methods, source) {
  for (const method of methods) {
    const original = store[method];
    if (typeof original !== 'function') continue;
    store[method] = (...args) => {
      const result = original.apply(store, args);
      emit(source, method, store);
      return result;
    };
  }
  return store;
}

/**
 * @param {{ storage?: any }} [options] storage override (tests); defaults to globalThis.localStorage.
 */
export function getSharedQuietMomentsStore(options = {}) {
  if (!sharedQuietMomentsStore) {
    const adapter = createPersistentQuietMomentsAdapter(
      Object.prototype.hasOwnProperty.call(options, 'storage') ? { storage: options.storage } : {}
    );
    sharedQuietMomentsStore = observe(createQuietMomentsStore(adapter), QUIET_MUTATORS, 'quiet-moments');
  }
  return sharedQuietMomentsStore;
}

/**
 * @param {{ storage?: any }} [options] storage override (tests); defaults to globalThis.localStorage.
 */
export function getSharedFocusCompanionStore(options = {}) {
  if (!sharedFocusCompanionStore) {
    const adapter = createPersistentFocusCompanionAdapter(
      Object.prototype.hasOwnProperty.call(options, 'storage') ? { storage: options.storage } : {}
    );
    sharedFocusCompanionStore = observe(createFocusCompanionStore({ adapter }), FOCUS_MUTATORS, 'apple-focus');
  }
  return sharedFocusCompanionStore;
}

/**
 * Subscribe to changes written through either shared store.
 * @param {(change: { source: string, method: string, state: any }) => void} listener
 * @returns {() => void} unsubscribe
 */
export function subscribeSharedQuietMomentsAndFocusStores(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Test helper: forget the shared instances and subscribers. */
export function resetSharedQuietMomentsAndFocusStoresForTests() {
  sharedQuietMomentsStore = null;
  sharedFocusCompanionStore = null;
  listeners.clear();
}
