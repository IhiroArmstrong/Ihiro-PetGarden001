/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T159 — Renderer bridge & device-local preference state for optional
 * iCloud Drive auto-backup. Gracefully degrades in Web mode without throwing.
 */

export const ICLOUD_AUTO_BACKUP_STORAGE_KEY = 'focus-tiger.icloud-auto-backup.v1';

/**
 * @typedef {{
 *   version: 1,
 *   enabled: boolean,
 *   lastBackupAt: string | null,
 *   lastBackupFilename: string | null,
 *   lastRecordCount: number
 * }} IcloudAutoBackupState
 */

/** @returns {IcloudAutoBackupState} */
export function defaultIcloudAutoBackupState() {
  return {
    version: 1,
    enabled: false,
    lastBackupAt: null,
    lastBackupFilename: null,
    lastRecordCount: 0
  };
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {IcloudAutoBackupState}
 */
export function readIcloudAutoBackupState(storage) {
  const base = defaultIcloudAutoBackupState();
  if (!storage) return base;
  try {
    const raw = storage.getItem(ICLOUD_AUTO_BACKUP_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return base;
    return {
      version: 1,
      enabled: parsed.enabled === true,
      lastBackupAt: typeof parsed.lastBackupAt === 'string' && parsed.lastBackupAt.trim()
        ? parsed.lastBackupAt.trim()
        : null,
      lastBackupFilename:
        typeof parsed.lastBackupFilename === 'string' && parsed.lastBackupFilename.trim()
          ? parsed.lastBackupFilename.trim()
          : null,
      lastRecordCount:
        typeof parsed.lastRecordCount === 'number' &&
        Number.isFinite(parsed.lastRecordCount) &&
        parsed.lastRecordCount >= 0
          ? Math.floor(parsed.lastRecordCount)
          : 0
    };
  } catch {
    return base;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {Partial<IcloudAutoBackupState>} patch
 * @returns {IcloudAutoBackupState}
 */
export function writeIcloudAutoBackupState(storage, patch) {
  const next = {
    ...readIcloudAutoBackupState(storage),
    ...patch,
    version: 1
  };
  next.enabled = next.enabled === true;
  if (typeof next.lastRecordCount !== 'number' || !Number.isFinite(next.lastRecordCount) || next.lastRecordCount < 0) {
    next.lastRecordCount = 0;
  }
  if (!storage) return next;
  try {
    storage.setItem(ICLOUD_AUTO_BACKUP_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

/**
 * Resolve Electron desktopShell when available.
 * @param {any} [shellOverride]
 */
function resolveDesktopShell(shellOverride) {
  if (shellOverride !== undefined) return shellOverride;
  try {
    return globalThis?.window?.desktopShell ?? null;
  } catch {
    return null;
  }
}

/**
 * True only when running inside the Electron desktop shell with T159 IPC wired.
 * @param {any} [shellOverride]
 * @returns {boolean}
 */
export function isIcloudBackupDesktopAvailable(shellOverride) {
  const shell = resolveDesktopShell(shellOverride);
  return Boolean(
    shell &&
      typeof shell.getIcloudBackupStatus === 'function' &&
      typeof shell.writeIcloudBackup === 'function' &&
      typeof shell.listIcloudBackups === 'function' &&
      typeof shell.readIcloudBackup === 'function'
  );
}

/**
 * TZ-safe compact timestamp formatter (YYYY-MM-DD HH:mm).
 * Pass `timeZone: 'UTC'` (or any IANA zone) for deterministic testing across TZs.
 * @param {string | Date | null | undefined} value
 * @param {{ timeZone?: string }} [opts]
 * @returns {string}
 */
export function formatIcloudBackupTimestamp(value, opts = {}) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      ...(opts.timeZone ? { timeZone: opts.timeZone } : {})
    }).formatToParts(date);
    const get = (type) => parts.find((p) => p.type === type)?.value || '';
    const hour = get('hour') === '24' ? '00' : get('hour');
    return `${get('year')}-${get('month')}-${get('day')} ${hour}:${get('minute')}`;
  } catch {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
  }
}

/**
 * Create a safe renderer bridge wrapping window.desktopShell iCloud backup IPC.
 * @param {{ desktopShell?: any }} [opts]
 */
export function createIcloudBackupRendererBridge(opts = {}) {
  const getShell = () => resolveDesktopShell(opts.desktopShell);

  return {
    isAvailable: () => isIcloudBackupDesktopAvailable(getShell()),

    async getStatus() {
      const shell = getShell();
      if (!isIcloudBackupDesktopAvailable(shell)) {
        return { ok: false, reason: 'desktop_only', available: false, icloudAvailable: false };
      }
      try {
        const res = await shell.getIcloudBackupStatus();
        return res && typeof res === 'object'
          ? res
          : { ok: false, reason: 'status_failed', available: false };
      } catch {
        return { ok: false, reason: 'status_failed', available: false };
      }
    },

    async writeBackup(json) {
      const shell = getShell();
      if (!isIcloudBackupDesktopAvailable(shell)) {
        return { ok: false, reason: 'desktop_only' };
      }
      try {
        const res = await shell.writeIcloudBackup({ json });
        return res && typeof res === 'object' ? res : { ok: false, reason: 'write_failed' };
      } catch {
        return { ok: false, reason: 'write_failed' };
      }
    },

    async listBackups() {
      const shell = getShell();
      if (!isIcloudBackupDesktopAvailable(shell)) {
        return { ok: false, reason: 'desktop_only', backups: [] };
      }
      try {
        const res = await shell.listIcloudBackups();
        return res && typeof res === 'object'
          ? { ...res, backups: Array.isArray(res.backups) ? res.backups : [] }
          : { ok: false, reason: 'list_failed', backups: [] };
      } catch {
        return { ok: false, reason: 'list_failed', backups: [] };
      }
    },

    async readBackup(filename) {
      const shell = getShell();
      if (!isIcloudBackupDesktopAvailable(shell)) {
        return { ok: false, reason: 'desktop_only' };
      }
      try {
        const res = await shell.readIcloudBackup(filename);
        return res && typeof res === 'object' ? res : { ok: false, reason: 'read_failed' };
      } catch {
        return { ok: false, reason: 'read_failed' };
      }
    },

    async chooseFolder() {
      const shell = getShell();
      if (!shell || typeof shell.chooseIcloudBackupFolder !== 'function') {
        return { ok: false, reason: 'desktop_only' };
      }
      try {
        const res = await shell.chooseIcloudBackupFolder();
        return res && typeof res === 'object' ? res : { ok: false, reason: 'dialog_failed' };
      } catch {
        return { ok: false, reason: 'dialog_failed' };
      }
    },

    async revealFolder() {
      const shell = getShell();
      if (!shell || typeof shell.revealIcloudBackupFolder !== 'function') {
        return { ok: false, reason: 'desktop_only' };
      }
      try {
        const res = await shell.revealIcloudBackupFolder();
        return res && typeof res === 'object' ? res : { ok: false, reason: 'reveal_failed' };
      } catch {
        return { ok: false, reason: 'reveal_failed' };
      }
    }
  };
}
