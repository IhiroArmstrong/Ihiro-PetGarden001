/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Idle companion unload grace: shell hidden or Confide closed → unload after delay.
 * Focusing still uses immediate unload in l1Runtime (no grace).
 */

import { getDesktopShellBridge } from './desktopShell.js';

/** Product-locked grace (2026-09-06). */
export const COMPANION_UNLOAD_GRACE_MS = 60_000;

/**
 * @param {{
 *   unload?: () => void | Promise<unknown>,
 *   graceMs?: number,
 *   setTimer?: (fn: () => void, ms: number) => unknown,
 *   clearTimer?: (id: unknown) => void
 * }} [opts]
 */
export function createCompanionUnloadScheduler(opts = {}) {
  const requestedGraceMs = Number(opts.graceMs ?? COMPANION_UNLOAD_GRACE_MS);
  // Non-finite / negative delays would make setTimeout fire immediately (no grace).
  const graceMs =
    Number.isFinite(requestedGraceMs) && requestedGraceMs >= 0
      ? requestedGraceMs
      : COMPANION_UNLOAD_GRACE_MS;
  const setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = opts.clearTimer ?? ((id) => clearTimeout(id));
  const unload = opts.unload ?? (() => {});

  /** @type {unknown} */
  let timerId = null;

  function cancel() {
    if (timerId == null) return;
    clearTimer(timerId);
    timerId = null;
  }

  function schedule() {
    if (timerId != null) return;
    let fired = false;
    const id = setTimer(() => {
      fired = true;
      timerId = null;
      try {
        // unload() is still invoked synchronously; a synchronous throw is isolated too.
        void Promise.resolve(unload()).catch(() => {});
      } catch {
        // ignore synchronous unload failure
      }
    }, graceMs);
    // A timer that fired synchronously is no longer scheduled.
    if (!fired) timerId = id;
  }

  function isScheduled() {
    return timerId != null;
  }

  return { schedule, cancel, isScheduled };
}

/**
 * Shell hidden → schedule; visible → cancel. Does not replace AttentionSignals wiring.
 *
 * @param {{ schedule?: () => void, cancel?: () => void } | null | undefined} scheduler
 * @param {ReturnType<typeof getDesktopShellBridge>} [shell]
 * @returns {() => void}
 */
export function bindDesktopCompanionShellUnload(
  scheduler,
  shell = getDesktopShellBridge()
) {
  if (!scheduler || !shell || typeof shell.onShellVisibility !== 'function') {
    return () => {};
  }

  const onPayload = (payload) => {
    if (payload?.hidden === true) {
      scheduler.schedule?.();
      return;
    }
    if (payload?.hidden === false) {
      scheduler.cancel?.();
    }
  };

  let disposed = false;
  let sawLiveEvent = false;
  const unsub = shell.onShellVisibility((payload) => {
    if (disposed) return;
    sawLiveEvent = true;
    onPayload(payload);
  });
  if (typeof shell.getShellVisibility === 'function') {
    void Promise.resolve(shell.getShellVisibility())
      .then((payload) => {
        // The snapshot is async (IPC). If a live visibility event already arrived,
        // or the binding was removed, the stale snapshot must not override it.
        if (disposed || sawLiveEvent) return;
        onPayload(payload);
      })
      .catch(() => {});
  }
  return () => {
    disposed = true;
    if (typeof unsub === 'function') unsub();
  };
}
