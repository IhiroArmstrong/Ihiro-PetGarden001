/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Yin local neural TTS silent bootstrap coordinator (Slice 2f).
 *
 * Coordinates the first silent download of the Kokoro-82M model set after the
 * desktop app starts, and the hot-switch state that follows verification:
 *
 * - `start()` checks readiness first. Already verified -> `ready` and
 *   `onReady` fires once (hot-switch). Otherwise -> `preparing` while the
 *   model store downloads and verifies in the background.
 * - Failure / offline -> `offline`, then a bounded exponential backoff retry.
 *   Once `maxRetries` is exhausted no further timer is scheduled.
 * - `retry()` is the manual re-check (network back, user request). It resets
 *   the automatic retry budget.
 * - `dispose()` cancels timers, aborts the in-flight attempt signal, and
 *   makes every late completion a no-op.
 *
 * The model store (`neuralTtsModelStore.js`) is reused read-only and is
 * injectable for tests. Nothing here touches disk or network directly.
 *
 * `getPublicStatus()` is the only status meant for UI / IPC bridges. It is a
 * frozen `{ state, engine, license }` and never carries error messages,
 * stacks, file paths, or download URLs.
 *
 * Every public method is non-blocking and never throws; background work never
 * produces an unhandled rejection, so app startup is never blocked.
 */

import {
  ensureNeuralTtsModelsReady as defaultEnsureNeuralTtsModelsReady,
  getModelReadiness as defaultGetModelReadiness
} from './neuralTtsModelStore.js';

export const NEURAL_TTS_BOOTSTRAP_ENGINE = 'kokoro-82m';
export const NEURAL_TTS_BOOTSTRAP_LICENSE = 'Apache-2.0';

export const NEURAL_TTS_BOOTSTRAP_STATE = Object.freeze({
  READY: 'ready',
  PREPARING: 'preparing',
  OFFLINE: 'offline'
});

const DEFAULT_MAX_RETRIES = 5;
const DEFAULT_BASE_DELAY_MS = 30_000;
const DEFAULT_MAX_DELAY_MS = 15 * 60_000;

/**
 * @param {unknown} value
 * @param {number} fallback
 * @param {number} min
 * @returns {number}
 */
function nonNegativeInt(value, fallback, min = 0) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const n = Math.floor(value);
  return n < min ? min : n;
}

/**
 * @param {'ready' | 'preparing' | 'offline'} state
 */
function publicStatus(state) {
  return Object.freeze({
    state,
    engine: NEURAL_TTS_BOOTSTRAP_ENGINE,
    license: NEURAL_TTS_BOOTSTRAP_LICENSE
  });
}

/**
 * @param {unknown} result
 * @returns {boolean}
 */
function isReadyResult(result) {
  return Boolean(result && typeof result === 'object' && /** @type {{ ready?: unknown }} */ (result).ready === true);
}

/**
 * Call a listener without letting it crash the coordinator or leak a rejection.
 *
 * @param {unknown} fn
 * @param {unknown} arg
 */
function safeInvoke(fn, arg) {
  if (typeof fn !== 'function') return;
  try {
    const out = fn(arg);
    if (out && typeof (/** @type {{ then?: unknown }} */ (out).then) === 'function') {
      Promise.resolve(out).catch(() => {});
    }
  } catch {
    // Listener errors are intentionally swallowed.
  }
}

/**
 * Create the silent bootstrap coordinator.
 *
 * @param {{
 *   getModelReadiness?: (options?: object) => unknown,
 *   ensureNeuralTtsModelsReady?: (options?: object) => unknown,
 *   storeOptions?: Record<string, unknown>,
 *   onReady?: (payload: unknown) => unknown,
 *   onStatusChange?: (status: Readonly<{ state: string, engine: string, license: string }>) => unknown,
 *   maxRetries?: number,
 *   baseDelayMs?: number,
 *   maxDelayMs?: number,
 *   setTimeout?: (fn: () => void, ms: number) => unknown,
 *   clearTimeout?: (handle: unknown) => void,
 *   createAbortController?: () => AbortController
 * }} [options]
 */
export function createNeuralTtsSilentBootstrap(options = {}) {
  const readReadiness =
    typeof options.getModelReadiness === 'function' ? options.getModelReadiness : defaultGetModelReadiness;
  const ensureReady =
    typeof options.ensureNeuralTtsModelsReady === 'function'
      ? options.ensureNeuralTtsModelsReady
      : defaultEnsureNeuralTtsModelsReady;
  const storeOptions =
    options.storeOptions && typeof options.storeOptions === 'object' ? { ...options.storeOptions } : {};
  const maxRetries = nonNegativeInt(options.maxRetries, DEFAULT_MAX_RETRIES);
  const baseDelayMs = nonNegativeInt(options.baseDelayMs, DEFAULT_BASE_DELAY_MS);
  const maxDelayMs = Math.max(baseDelayMs, nonNegativeInt(options.maxDelayMs, DEFAULT_MAX_DELAY_MS));
  const setTimer = typeof options.setTimeout === 'function' ? options.setTimeout : (fn, ms) => setTimeout(fn, ms);
  const clearTimer =
    typeof options.clearTimeout === 'function' ? options.clearTimeout : (handle) => clearTimeout(/** @type {any} */ (handle));
  const createAbortController =
    typeof options.createAbortController === 'function' ? options.createAbortController : () => new AbortController();

  /** @type {'ready' | 'preparing' | 'offline'} */
  let state = NEURAL_TTS_BOOTSTRAP_STATE.OFFLINE;
  let started = false;
  let disposed = false;
  let inFlight = false;
  let readyNotified = false;
  let retriesUsed = 0;
  let attempts = 0;
  let generation = 0;
  /** @type {unknown} */
  let backoffHandle = null;
  let backoffScheduled = false;
  /** @type {AbortController | null} */
  let controller = null;
  /** @type {Set<(status: unknown) => unknown>} */
  const listeners = new Set();
  if (typeof options.onStatusChange === 'function') listeners.add(options.onStatusChange);

  function getPublicStatus() {
    return publicStatus(state);
  }

  /**
   * @param {'ready' | 'preparing' | 'offline'} next
   */
  function setState(next) {
    if (disposed || state === next) return;
    state = next;
    const snapshot = getPublicStatus();
    for (const listener of [...listeners]) safeInvoke(listener, snapshot);
  }

  function clearBackoff() {
    if (backoffScheduled) {
      try {
        clearTimer(backoffHandle);
      } catch {
        // ignore
      }
    }
    backoffHandle = null;
    backoffScheduled = false;
  }

  /**
   * @param {number} index zero-based retry index
   */
  function backoffDelay(index) {
    const raw = baseDelayMs * 2 ** Math.min(index, 30);
    return Math.min(raw, maxDelayMs);
  }

  /**
   * @param {unknown} payload
   */
  function becomeReady(payload) {
    clearBackoff();
    setState(NEURAL_TTS_BOOTSTRAP_STATE.READY);
    if (!readyNotified && !disposed) {
      readyNotified = true;
      safeInvoke(options.onReady, payload);
    }
  }

  function becomeOfflineAndSchedule() {
    setState(NEURAL_TTS_BOOTSTRAP_STATE.OFFLINE);
    if (disposed || backoffScheduled) return;
    if (retriesUsed >= maxRetries) return;
    const delay = backoffDelay(retriesUsed);
    retriesUsed += 1;
    backoffScheduled = true;
    try {
      backoffHandle = setTimer(() => {
        backoffHandle = null;
        backoffScheduled = false;
        if (disposed || state === NEURAL_TTS_BOOTSTRAP_STATE.READY) return;
        void runAttempt();
      }, delay);
    } catch {
      backoffHandle = null;
      backoffScheduled = false;
    }
  }

  /**
   * One readiness check + optional silent download. Never rejects.
   */
  async function runAttempt() {
    if (disposed || inFlight || state === NEURAL_TTS_BOOTSTRAP_STATE.READY) return;
    inFlight = true;
    attempts += 1;
    const myGeneration = ++generation;
    const isCurrent = () => !disposed && myGeneration === generation;

    try {
      let readiness = null;
      try {
        readiness = await readReadiness({ ...storeOptions });
      } catch {
        readiness = null;
      }
      if (!isCurrent()) return;
      if (isReadyResult(readiness)) {
        becomeReady(readiness);
        return;
      }

      setState(NEURAL_TTS_BOOTSTRAP_STATE.PREPARING);

      let localController = null;
      try {
        localController = createAbortController();
      } catch {
        localController = null;
      }
      controller = localController;
      const signal = localController && localController.signal ? localController.signal : undefined;

      let result = null;
      try {
        result = await ensureReady({ ...storeOptions, signal });
      } catch {
        result = null;
      }
      if (controller === localController) controller = null;
      if (!isCurrent()) return;
      if (signal && signal.aborted) return;

      if (isReadyResult(result)) {
        becomeReady(result);
        return;
      }
      becomeOfflineAndSchedule();
    } catch {
      if (isCurrent()) becomeOfflineAndSchedule();
    } finally {
      if (myGeneration === generation) inFlight = false;
    }
  }

  /**
   * Begin the silent bootstrap. Idempotent and non-blocking.
   * @returns {Promise<Readonly<{ state: string, engine: string, license: string }>>}
   */
  function start() {
    if (disposed) return Promise.resolve(getPublicStatus());
    if (started) return Promise.resolve(getPublicStatus());
    started = true;
    return runAttempt().then(getPublicStatus, getPublicStatus);
  }

  /**
   * Manual re-check. No-op when disposed, ready, or an attempt is running.
   * @returns {Promise<Readonly<{ state: string, engine: string, license: string }>>}
   */
  function retry() {
    if (disposed) return Promise.resolve(getPublicStatus());
    if (state === NEURAL_TTS_BOOTSTRAP_STATE.READY || inFlight) return Promise.resolve(getPublicStatus());
    started = true;
    clearBackoff();
    retriesUsed = 0;
    return runAttempt().then(getPublicStatus, getPublicStatus);
  }

  /**
   * Stop everything. Late completions can no longer change state or notify.
   */
  function dispose() {
    if (disposed) return;
    disposed = true;
    generation += 1;
    inFlight = false;
    clearBackoff();
    if (controller) {
      try {
        controller.abort();
      } catch {
        // ignore
      }
      controller = null;
    }
    listeners.clear();
  }

  /**
   * Subscribe to sanitized status changes. Returns an unsubscribe function.
   * @param {(status: Readonly<{ state: string, engine: string, license: string }>) => unknown} listener
   */
  function subscribe(listener) {
    if (typeof listener !== 'function' || disposed) return () => {};
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  /**
   * Internal diagnostics. Not part of the public UI/IPC status contract.
   */
  function getDiagnostics() {
    return Object.freeze({
      state,
      started,
      disposed,
      inFlight,
      attempts,
      retriesUsed,
      maxRetries,
      backoffScheduled
    });
  }

  return Object.freeze({ start, retry, dispose, getPublicStatus, subscribe, getDiagnostics });
}
