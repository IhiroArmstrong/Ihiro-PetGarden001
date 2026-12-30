/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T159 — Quiet, throttled auto-backup controller for iCloud Drive / chosen
 * folder. Never blocks UI and never throws uncaught errors.
 */

import { createPracticeExportPayload } from './practiceBackupLocalIo.js';
import { countBackupSnapshotRecords } from './practiceBackupIntegrity.js';
import {
  createIcloudBackupRendererBridge,
  readIcloudAutoBackupState,
  writeIcloudAutoBackupState
} from './icloudBackupRendererBridge.js';

export const ICLOUD_AUTO_BACKUP_MIN_INTERVAL_MS = 15 * 60 * 1000;

/**
 * @param {{
 *   storage: Storage | null | undefined,
 *   bridge?: ReturnType<typeof createIcloudBackupRendererBridge>,
 *   now?: () => Date,
 *   minIntervalMs?: number,
 *   onBackupCompleted?: (result: { filename: string, savedAtIso: string, recordCount: number }) => void
 * }} opts
 */
export function createIcloudAutoBackupController(opts) {
  const storage = opts.storage;
  const bridge = opts.bridge || createIcloudBackupRendererBridge();
  const now = opts.now || (() => new Date());
  const minIntervalMs =
    typeof opts.minIntervalMs === 'number' && opts.minIntervalMs >= 0
      ? opts.minIntervalMs
      : ICLOUD_AUTO_BACKUP_MIN_INTERVAL_MS;

  let inFlight = false;
  let lastAttemptMs = 0;

  /**
   * Run a backup immediately (manual button or forced trigger).
   */
  async function runNow() {
    if (!bridge.isAvailable()) {
      return { ok: false, reason: 'desktop_only' };
    }
    if (inFlight) {
      return { ok: false, reason: 'in_flight' };
    }
    inFlight = true;
    try {
      const stamp = now();
      lastAttemptMs = stamp.getTime();
      const { snapshot, json } = await createPracticeExportPayload(storage, () => stamp, { includeIntegrity: true });
      const counts = countBackupSnapshotRecords(snapshot);
      const writeRes = await bridge.writeBackup(json);
      if (!writeRes.ok) {
        return writeRes;
      }
      const savedAtIso = writeRes.savedAtIso || stamp.toISOString();
      const filename = writeRes.filename || '';
      writeIcloudAutoBackupState(storage, {
        lastBackupAt: savedAtIso,
        lastBackupFilename: filename,
        lastRecordCount: counts.totalItems
      });
      opts.onBackupCompleted?.({
        filename,
        savedAtIso,
        recordCount: counts.totalItems
      });
      return {
        ok: true,
        filename,
        savedAtIso,
        recordCount: counts.totalItems,
        activeFolderLabel: writeRes.activeFolderLabel || ''
      };
    } catch {
      return { ok: false, reason: 'write_failed' };
    } finally {
      inFlight = false;
    }
  }

  /**
   * Trigger a quiet auto-backup only when enabled and past the throttle window.
   */
  async function maybeAutoBackup() {
    if (!bridge.isAvailable()) {
      return { ok: false, skipped: true, reason: 'desktop_only' };
    }
    const state = readIcloudAutoBackupState(storage);
    if (!state.enabled) {
      return { ok: false, skipped: true, reason: 'disabled' };
    }
    const nowMs = now().getTime();
    const lastSavedMs = state.lastBackupAt ? Date.parse(state.lastBackupAt) : 0;
    const referenceMs = Math.max(lastAttemptMs, Number.isFinite(lastSavedMs) ? lastSavedMs : 0);
    if (referenceMs > 0 && nowMs - referenceMs < minIntervalMs) {
      return { ok: false, skipped: true, reason: 'throttled' };
    }
    return runNow();
  }

  return {
    runNow,
    maybeAutoBackup,
    isEnabled: () => readIcloudAutoBackupState(storage).enabled,
    setEnabled: (enabled) => writeIcloudAutoBackupState(storage, { enabled: Boolean(enabled) })
  };
}
