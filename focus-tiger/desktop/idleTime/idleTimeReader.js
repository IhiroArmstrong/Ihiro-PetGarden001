/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #32-K2b — read-only system idle time.
 *
 * The caller injects powerMonitor. Each call reads the current value once;
 * nothing is polled, subscribed to, cached, or stored.
 */

/**
 * @typedef {{ getSystemIdleTime: () => number }} PowerMonitorLike
 * @typedef {'unavailable' | 'read-failed' | 'invalid-value'} IdleTimeFailureReason
 * @typedef {{ ok: true, idleSeconds: number } | { ok: false, idleSeconds: null, reason: IdleTimeFailureReason }} IdleTimeResult
 */

/**
 * @param {IdleTimeFailureReason} reason
 * @returns {IdleTimeResult}
 */
function fail(reason) {
  return { ok: false, idleSeconds: null, reason };
}

/**
 * @param {PowerMonitorLike | null | undefined} powerMonitor
 * @returns {IdleTimeResult}
 */
export function readIdleTime(powerMonitor) {
  let value;
  try {
    if (powerMonitor == null || typeof powerMonitor.getSystemIdleTime !== 'function') {
      return fail('unavailable');
    }
    value = powerMonitor.getSystemIdleTime();
  } catch {
    return fail('read-failed');
  }

  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    // An unexpected rejected native promise must not crash the caller.
    if (value instanceof Promise) Promise.prototype.then.call(value, undefined, () => {});
    return fail('invalid-value');
  }
  return { ok: true, idleSeconds: value === 0 ? 0 : value };
}

/**
 * @param {{ powerMonitor?: PowerMonitorLike | null }} [options]
 * @returns {{ read: () => IdleTimeResult }}
 */
export function createIdleTimeReader(options = {}) {
  let powerMonitor = null;
  try {
    powerMonitor = options ? options.powerMonitor ?? null : null;
  } catch {
    powerMonitor = null;
  }
  return Object.freeze({
    read: () => readIdleTime(powerMonitor)
  });
}
