/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #32-K2e — renderer runtime bridge for Your Quiet Moments.
 *
 * Polls the optional desktop bridge `window.desktopShell?.getSystemIdleTime?.()`
 * (read-only system idle seconds, #32-K2c) and feeds each sample into the
 * #32-K1a scheduler (`createQuietMomentsScheduler`). When the scheduler decides
 * a gentle nudge is due, the runtime emits `focus-tiger:quiet-moments-nudge`
 * on the window and calls `onNudge`. It never renders UI itself.
 *
 * Fallbacks are silent: missing `desktopShell`, an older preload without
 * `getSystemIdleTime`, rejected promises or unexpected shapes simply mean
 * "no idle sample". Scheduled moments are still evaluated in that case; the
 * continuous-use (afterLongStretch) moment needs idle samples and stays quiet.
 *
 * While a practice session is active the runtime only samples activity and
 * previews (`commit: false`), so a due nudge is deferred, not consumed.
 *
 * No storage key is registered and no browser storage is touched: the
 * scheduler uses the store passed in, or the #32-K1a in-memory store.
 */

import { createQuietMomentsScheduler } from '../core/quietMoments/quietMomentsScheduler.js';

export const QUIET_MOMENTS_NUDGE_EVENT = 'focus-tiger:quiet-moments-nudge';
export const QUIET_MOMENTS_DEFAULT_POLL_INTERVAL_MS = 60 * 1000;
const MIN_POLL_INTERVAL_MS = 1000;

/** @param {unknown} value @returns {value is number} */
function validIdle(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * Normalize a `getSystemIdleTime()` result. Returns idle seconds or null.
 * @param {unknown} result
 * @returns {number | null}
 */
export function readIdleSecondsFromResult(result) {
  if (!result || typeof result !== 'object') return null;
  const r = /** @type {{ ok?: unknown, idleSeconds?: unknown }} */ (result);
  if (r.ok !== true) return null;
  return validIdle(r.idleSeconds) ? r.idleSeconds : null;
}

/**
 * Default active-session probe: the product shell marks `body.focusing`
 * while a sit is running, and exposes `window.__focusSession.isRunning()`.
 * @param {any} win
 */
export function defaultIsSessionActive(win) {
  try {
    const doc = win?.document;
    if (doc?.body?.classList?.contains?.('focusing')) return true;
    if (win?.__focusSession?.isRunning?.() === true) return true;
  } catch {
    // Treat unknown state as idle; never throw.
  }
  return false;
}

function safeCall(fn, fallback) {
  if (typeof fn !== 'function') return fallback;
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/**
 * @param {{
 *   window?: any,
 *   scheduler?: ReturnType<typeof createQuietMomentsScheduler>,
 *   store?: any,
 *   pollIntervalMs?: number,
 *   now?: () => Date | number | string,
 *   onNudge?: (trigger: any, result: any) => void,
 *   isSessionActive?: () => boolean,
 *   getDndState?: () => boolean,
 *   getGlobalMute?: () => boolean,
 *   quotaProbe?: any,
 *   quotaManager?: any,
 *   setInterval?: Function,
 *   clearInterval?: Function,
 *   autoStart?: boolean
 * }} [options]
 */
export function createQuietMomentsRuntime(options = {}) {
  const win = options.window ?? (typeof globalThis !== 'undefined' ? globalThis.window : undefined) ?? null;
  const scheduler =
    options.scheduler ??
    createQuietMomentsScheduler({
      store: options.store,
      now: options.now,
      quotaProbe: options.quotaProbe,
      quotaManager: options.quotaManager,
      getDndState: options.getDndState,
      getGlobalMute: options.getGlobalMute
    });
  const intervalMs =
    Number.isFinite(options.pollIntervalMs) && /** @type {number} */ (options.pollIntervalMs) >= MIN_POLL_INTERVAL_MS
      ? /** @type {number} */ (options.pollIntervalMs)
      : QUIET_MOMENTS_DEFAULT_POLL_INTERVAL_MS;
  const setIntervalFn = options.setInterval ?? ((fn, ms) => setInterval(fn, ms));
  const clearIntervalFn = options.clearInterval ?? ((id) => clearInterval(id));
  const isSessionActive =
    typeof options.isSessionActive === 'function'
      ? options.isSessionActive
      : () => defaultIsSessionActive(win);

  /** @type {any} */
  let timer = null;
  let destroyed = false;
  let inFlight = false;
  let generation = 0;
  /** @type {Set<(trigger: any, result: any) => void>} */
  const listeners = new Set();
  if (typeof options.onNudge === 'function') listeners.add(options.onNudge);
  /** @type {any} */
  let lastResult = null;
  let lastIdleSeconds = /** @type {number | null} */ (null);
  let desktopBridgeAvailable = false;

  function desktopShell() {
    try {
      return win?.desktopShell ?? null;
    } catch {
      return null;
    }
  }

  /** @returns {Promise<number | null>} */
  async function readIdleSeconds() {
    const shell = desktopShell();
    let fn;
    try {
      fn = shell?.getSystemIdleTime;
    } catch {
      fn = null;
    }
    if (typeof fn !== 'function') {
      desktopBridgeAvailable = false;
      return null;
    }
    desktopBridgeAvailable = true;
    try {
      const result = await fn.call(shell);
      return readIdleSecondsFromResult(result);
    } catch {
      return null;
    }
  }

  function emit(trigger, result) {
    const detail = { trigger, result };
    try {
      if (win && typeof win.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        win.dispatchEvent(new CustomEvent(QUIET_MOMENTS_NUDGE_EVENT, { detail }));
      }
    } catch {
      // Event delivery is best effort.
    }
    for (const listener of [...listeners]) {
      try {
        listener(trigger, result);
      } catch {
        // A faulty listener must not break the runtime.
      }
    }
  }

  /**
   * Read idle time once and evaluate. Resolves with a summary; never rejects.
   * @returns {Promise<{ evaluated: boolean, deferred: boolean, idleSeconds: number | null, trigger: any, result: any }>}
   */
  async function tick() {
    if (destroyed || inFlight) {
      return { evaluated: false, deferred: false, idleSeconds: lastIdleSeconds, trigger: null, result: lastResult };
    }
    inFlight = true;
    const gen = generation;
    try {
      const idleSeconds = await readIdleSeconds();
      if (destroyed || gen !== generation) {
        return { evaluated: false, deferred: false, idleSeconds, trigger: null, result: lastResult };
      }
      lastIdleSeconds = idleSeconds;
      const sessionActive = safeCall(isSessionActive, false) === true;
      /** @type {any} */
      const context = {};
      if (idleSeconds !== null) context.idleSeconds = idleSeconds;

      if (sessionActive) {
        if (idleSeconds !== null) {
          try {
            scheduler.sampleActivity({ idleSeconds });
          } catch {
            // Ignore a failed sample.
          }
        }
        let preview = null;
        try {
          preview = scheduler.preview(context);
        } catch {
          preview = null;
        }
        lastResult = preview;
        return {
          evaluated: true,
          deferred: Boolean(preview?.trigger),
          idleSeconds,
          trigger: null,
          result: preview
        };
      }

      let result = null;
      try {
        result = scheduler.evaluate(context);
      } catch {
        result = null;
      }
      lastResult = result;
      const trigger = result?.trigger ?? null;
      if (trigger) emit(trigger, result);
      return { evaluated: true, deferred: false, idleSeconds, trigger, result };
    } finally {
      inFlight = false;
    }
  }

  function start() {
    if (destroyed || timer !== null) return api;
    timer = setIntervalFn(() => {
      void tick();
    }, intervalMs);
    void tick();
    return api;
  }

  function stop() {
    if (timer !== null) {
      try {
        clearIntervalFn(timer);
      } catch {
        // ignore
      }
      timer = null;
    }
    generation += 1;
    return api;
  }

  function destroy() {
    stop();
    destroyed = true;
    listeners.clear();
    return api;
  }

  /** @param {(trigger: any, result: any) => void} listener */
  function subscribe(listener) {
    if (destroyed || typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  const api = {
    scheduler,
    store: scheduler.store,
    start,
    stop,
    destroy,
    tick,
    subscribe,
    isRunning: () => timer !== null && !destroyed,
    isDestroyed: () => destroyed,
    getLastResult: () => lastResult,
    getStatus: () => ({
      running: timer !== null && !destroyed,
      destroyed,
      desktopBridgeAvailable,
      lastIdleSeconds,
      pollIntervalMs: intervalMs
    })
  };

  if (options.autoStart !== false) start();
  return api;
}
