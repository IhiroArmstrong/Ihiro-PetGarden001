/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong Hao Hoh. All rights reserved.
 */

/**
 * While this app is open and in a circle, tell the cloud we are still here.
 * Quit or a dropped connection stops the heartbeat; the count falls off after
 * the server TTL. Sitting lanterns are a different signal.
 *
 * Background network:
 * 1. First beat is delayed so it does not overlap Arrival / the first Idle breath.
 * 2. The stored count is rewritten only when the number changed.
 * 3. The request is not awaited by any animation.
 */

import {
  isFocusCircleClientEnabled,
  postFocusCircle,
  readFocusCircleMembership,
  writeFocusCircleMembership
} from './focusCircleMembership.js';

/**
 * Default localStorage, or null when access is blocked (SecurityError) — never throws.
 * @returns {Storage | null}
 */
function safeDefaultLocalStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export const FOCUS_CIRCLE_ONLINE_START_DELAY_MS = 4_000;
export const FOCUS_CIRCLE_ONLINE_INTERVAL_MS = 15_000;

/**
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {number} [opts.startDelayMs]
 * @param {number} [opts.intervalMs]
 * @param {typeof postFocusCircle} [opts.postCircle]
 * @param {() => boolean} [opts.isHidden]
 * @param {typeof setTimeout} [opts.setTimer]
 * @param {typeof clearTimeout} [opts.clearTimer]
 * @param {typeof setInterval} [opts.setIntervalTimer]
 * @param {typeof clearInterval} [opts.clearIntervalTimer]
 * @param {EventTarget} [opts.target]
 */
export function startFocusCircleOnlinePresence(opts = {}) {
  const safeOpts = opts && typeof opts === 'object' ? opts : {};
  const storage = safeOpts.storage ?? safeDefaultLocalStorage();
  const postCircle = safeOpts.postCircle ?? postFocusCircle;
  const rawStartDelay = Number(safeOpts.startDelayMs);
  const startDelayMs =
    safeOpts.startDelayMs !== undefined &&
    Number.isFinite(rawStartDelay) &&
    rawStartDelay >= 0
      ? rawStartDelay
      : FOCUS_CIRCLE_ONLINE_START_DELAY_MS;
  const rawInterval = Number(safeOpts.intervalMs);
  const intervalMs =
    safeOpts.intervalMs !== undefined &&
    Number.isFinite(rawInterval) &&
    rawInterval > 0
      ? rawInterval
      : FOCUS_CIRCLE_ONLINE_INTERVAL_MS;
  const isHidden = safeOpts.isHidden ?? (() => globalThis.document?.hidden === true);
  const setTimer = safeOpts.setTimer ?? globalThis.setTimeout.bind(globalThis);
  const clearTimer = safeOpts.clearTimer ?? globalThis.clearTimeout?.bind(globalThis);
  const setIntervalTimer =
    safeOpts.setIntervalTimer ?? globalThis.setInterval.bind(globalThis);
  const clearIntervalTimer =
    safeOpts.clearIntervalTimer ?? globalThis.clearInterval?.bind(globalThis);
  const target = safeOpts.target ?? globalThis;

  let startId = null;
  let intervalId = null;
  let stopped = false;
  let heartbeatInFlight = false;

  const beat = async (action) => {
    if (stopped) return;
    if (action === 'online_heartbeat' && heartbeatInFlight) return;
    if (!isFocusCircleClientEnabled({ search: safeOpts.search ?? '' })) return;
    const membership = readFocusCircleMembership(storage);
    if (!membership) return;
    if (action === 'online_heartbeat' && isHidden()) return;
    if (action === 'online_heartbeat') heartbeatInFlight = true;
    let result;
    try {
      result = await postCircle({
        action,
        circleId: membership.circleId,
        memberId: membership.memberId,
        search: safeOpts.search
      });
    } catch {
      // Injected / unexpected rejection must not surface as an unhandled rejection.
      return;
    } finally {
      if (action === 'online_heartbeat') heartbeatInFlight = false;
    }
    if (stopped) return;
    if (action !== 'online_heartbeat' || !result?.ok || !result.membership) return;
    // The user may have left or switched circles while the heartbeat was in flight;
    // never resurrect or overwrite a membership that is no longer the one we beat for.
    const current = readFocusCircleMembership(storage);
    if (
      !current ||
      current.circleId !== membership.circleId ||
      current.memberId !== membership.memberId
    ) {
      return;
    }
    writeFocusCircleMembership(storage, {
      ...current,
      memberCount: result.membership.memberCount
    });
  };

  const onPageHide = () => {
    void beat('online_leave');
  };
  target?.addEventListener?.('pagehide', onPageHide);

  startId = setTimer(() => {
    startId = null;
    if (stopped) return;
    void beat('online_heartbeat');
    intervalId = setIntervalTimer(() => {
      void beat('online_heartbeat');
    }, intervalMs);
  }, startDelayMs);

  return () => {
    if (stopped) return;
    stopped = true;
    if (startId !== null) {
      clearTimer?.(startId);
      startId = null;
    }
    if (intervalId !== null) {
      clearIntervalTimer?.(intervalId);
      intervalId = null;
    }
    target?.removeEventListener?.('pagehide', onPageHide);
  };
}
