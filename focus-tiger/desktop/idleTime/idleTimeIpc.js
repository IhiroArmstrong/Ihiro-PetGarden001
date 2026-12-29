/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #32-K2c — read-only IPC for the system idle time reader (#32-K2b).
 *
 * One invoke reads the current idle seconds once. Failures return the fixed
 * structured fallback from idleTimeReader.js; no error message or stack ever
 * crosses IPC.
 */

export const IDLE_TIME_IPC_CHANNEL = 'desktop:idle-time-get';

const FAILURE_REASONS = new Set(['unavailable', 'read-failed', 'invalid-value']);

/**
 * @param {{ read?: () => unknown } | null | undefined} reader
 * @returns {{ ok: true, idleSeconds: number } | { ok: false, idleSeconds: null, reason: string }}
 */
export function readIdleTimeForIpc(reader) {
  let result;
  try {
    if (!reader || typeof reader.read !== 'function') {
      return { ok: false, idleSeconds: null, reason: 'unavailable' };
    }
    result = reader.read();
  } catch {
    return { ok: false, idleSeconds: null, reason: 'read-failed' };
  }
  if (result && typeof result === 'object') {
    const r = /** @type {{ ok?: unknown, idleSeconds?: unknown, reason?: unknown }} */ (result);
    if (
      r.ok === true &&
      typeof r.idleSeconds === 'number' &&
      Number.isFinite(r.idleSeconds) &&
      r.idleSeconds >= 0
    ) {
      return { ok: true, idleSeconds: r.idleSeconds };
    }
    if (r.ok === false && typeof r.reason === 'string' && FAILURE_REASONS.has(r.reason)) {
      return { ok: false, idleSeconds: null, reason: r.reason };
    }
  }
  return { ok: false, idleSeconds: null, reason: 'invalid-value' };
}

/**
 * @param {{ ipcMain: { handle: (channel: string, fn: () => unknown) => unknown }, reader: { read?: () => unknown } | null | undefined }} deps
 */
export function attachIdleTimeIpc(deps) {
  deps.ipcMain.handle(IDLE_TIME_IPC_CHANNEL, () => readIdleTimeForIpc(deps.reader));
}
