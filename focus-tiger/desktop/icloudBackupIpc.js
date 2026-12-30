/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T159 — Optional auto-backup to the user's own macOS iCloud Drive folder
 * (or user-chosen local folder). 100% local privacy, zero cloud server.
 *
 * Security invariants:
 * - Never creates fake ~/Library/Mobile Documents/com~apple~CloudDocs if
 *   iCloud Drive is disabled on the Mac.
 * - Renderer cannot supply arbitrary filesystem paths; active folder is either
 *   the resolved iCloud Drive Samatia Backups folder or a directory explicitly
 *   chosen by the user via Electron's native openDirectory dialog and saved in
 *   userDataDir/icloud-backup-config.json.
 * - Filenames for read are strict basenames (*.json, no path separators or ..),
 *   verified with realpath/resolve containment and lstat regular-file checks.
 * - Writes are atomic (same-dir temp file + rename) with rolling retention
 *   (latest MAX_RETAINED_BACKUPS files) and bounded JSON payload size.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

export const ICLOUD_BACKUP_CHANNELS = Object.freeze({
  status: 'desktop:icloud-backup-status',
  write: 'desktop:icloud-backup-write',
  list: 'desktop:icloud-backup-list',
  read: 'desktop:icloud-backup-read',
  chooseFolder: 'desktop:icloud-backup-choose-folder',
  revealFolder: 'desktop:icloud-backup-reveal-folder'
});

export const ICLOUD_CLOUDDOCS_REL = path.join(
  'Library',
  'Mobile Documents',
  'com~apple~CloudDocs'
);
export const ICLOUD_BACKUP_SUBDIR = 'Samatia Backups';
export const ICLOUD_BACKUP_CONFIG_FILENAME = 'icloud-backup-config.json';
export const MAX_BACKUP_JSON_BYTES = 16 * 1024 * 1024;
export const MAX_RETAINED_BACKUPS = 10;
export const MAX_LISTED_BACKUPS = 50;

const BACKUP_FILE_PREFIX = 'samatia-backup-';
const SAFE_JSON_BASENAME_RE = /^[A-Za-z0-9._-]{1,180}\.json$/;

/**
 * Resolve standard macOS iCloud Drive CloudDocs root & Samatia Backups subdir.
 * @param {string} [homeDir]
 */
export function resolveDefaultIcloudPaths(homeDir = os.homedir()) {
  const safeHome = typeof homeDir === 'string' && homeDir.trim() ? path.resolve(homeDir) : os.homedir();
  const cloudDocsDir = path.join(safeHome, ICLOUD_CLOUDDOCS_REL);
  const backupDir = path.join(cloudDocsDir, ICLOUD_BACKUP_SUBDIR);
  return { cloudDocsDir, backupDir };
}

/**
 * Check whether an existing directory is accessible & writable (never creates it).
 * @param {string} dirPath
 * @returns {boolean}
 */
export function isExistingWritableDir(dirPath) {
  if (typeof dirPath !== 'string' || !dirPath.trim()) return false;
  try {
    const stat = fs.statSync(dirPath);
    if (!stat.isDirectory()) return false;
    fs.accessSync(dirPath, fs.constants.R_OK | fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Reject root or sensitive OS directories as a custom backup destination.
 * @param {string} dirPath
 * @returns {boolean}
 */
export function isAllowedCustomBackupDir(dirPath) {
  if (typeof dirPath !== 'string' || !dirPath.trim()) return false;
  if (dirPath.includes('\0')) return false;
  const resolved = path.resolve(dirPath);
  const parsed = path.parse(resolved);
  if (resolved === parsed.root) return false;
  const blockedPrefixes = ['/System', '/Library', '/bin', '/sbin', '/usr', '/etc', '/private/etc'];
  for (const prefix of blockedPrefixes) {
    if (resolved === prefix || resolved.startsWith(prefix + path.sep)) return false;
  }
  return isExistingWritableDir(resolved);
}

/**
 * Validate backup filename for read operations (strict basename, .json only).
 * @param {unknown} filename
 * @returns {string | null}
 */
export function sanitizeBackupBasename(filename) {
  if (typeof filename !== 'string') return null;
  const trimmed = filename.trim();
  if (!trimmed || trimmed.includes('/') || trimmed.includes('\\') || trimmed.includes('..') || trimmed.includes('\0')) {
    return null;
  }
  if (trimmed.startsWith('.')) return null;
  if (!SAFE_JSON_BASENAME_RE.test(trimmed)) return null;
  return trimmed;
}

/**
 * Build rolling backup filename: samatia-backup-YYYY-MM-DD-HHmmss.json
 * @param {Date} [now]
 */
export function buildIcloudBackupFilename(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = now.getFullYear();
  const m = pad(now.getMonth() + 1);
  const d = pad(now.getDate());
  const hh = pad(now.getHours());
  const mm = pad(now.getMinutes());
  const ss = pad(now.getSeconds());
  return `${BACKUP_FILE_PREFIX}${y}-${m}-${d}-${hh}${mm}${ss}.json`;
}

/**
 * Create a testable, pure-Node controller for iCloud Drive / custom folder backup.
 * @param {{
 *   getUserDataDir: () => string,
 *   getHomeDir?: () => string,
 *   now?: () => Date,
 *   maxRetained?: number,
 *   maxBytes?: number
 * }} deps
 */
export function createIcloudBackupStore(deps) {
  const getUserDataDir = deps.getUserDataDir;
  const getHomeDir = deps.getHomeDir || (() => os.homedir());
  const now = deps.now || (() => new Date());
  const maxRetained = Number.isInteger(deps.maxRetained) && deps.maxRetained >= 1
    ? deps.maxRetained
    : MAX_RETAINED_BACKUPS;
  const maxBytes = Number.isInteger(deps.maxBytes) && deps.maxBytes >= 1024
    ? deps.maxBytes
    : MAX_BACKUP_JSON_BYTES;

  function configPath() {
    return path.join(getUserDataDir(), ICLOUD_BACKUP_CONFIG_FILENAME);
  }

  function readCustomDir() {
    try {
      const raw = fs.readFileSync(configPath(), 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.customDir === 'string' && parsed.customDir.trim()) {
        return path.resolve(parsed.customDir.trim());
      }
      return null;
    } catch {
      return null;
    }
  }

  function writeCustomDir(customDir) {
    const userDataDir = getUserDataDir();
    fs.mkdirSync(userDataDir, { recursive: true });
    const target = configPath();
    const tmp = path.join(
      userDataDir,
      `.icloud-backup-config-${crypto.randomBytes(6).toString('hex')}.tmp`
    );
    const payload = JSON.stringify(
      { version: 1, customDir: customDir ? path.resolve(customDir) : null },
      null,
      2
    );
    fs.writeFileSync(tmp, payload, 'utf8');
    fs.renameSync(tmp, target);
  }

  function resolveActiveLocation() {
    const { cloudDocsDir, backupDir: icloudBackupDir } = resolveDefaultIcloudPaths(getHomeDir());
    const icloudAvailable = isExistingWritableDir(cloudDocsDir);
    const customDir = readCustomDir();
    const customValid = customDir ? isAllowedCustomBackupDir(customDir) : false;

    if (customValid && customDir) {
      return {
        icloudAvailable,
        icloudBackupDir,
        activeDir: customDir,
        isCustomDir: true,
        activeFolderLabel: path.basename(customDir) || customDir,
        available: true
      };
    }
    return {
      icloudAvailable,
      icloudBackupDir,
      activeDir: icloudAvailable ? icloudBackupDir : null,
      isCustomDir: false,
      activeFolderLabel: ICLOUD_BACKUP_SUBDIR,
      available: icloudAvailable
    };
  }

  function listBackupsInDir(dirPath) {
    if (!dirPath || !isExistingWritableDir(dirPath)) return [];
    let entries;
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch {
      return [];
    }
    const items = [];
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const safeName = sanitizeBackupBasename(entry.name);
      if (!safeName) continue;
      const fullPath = path.join(dirPath, safeName);
      try {
        const lstat = fs.lstatSync(fullPath);
        if (!lstat.isFile() || lstat.isSymbolicLink()) continue;
        if (lstat.size <= 0 || lstat.size > maxBytes) continue;
        items.push({
          filename: safeName,
          sizeBytes: lstat.size,
          mtimeMs: lstat.mtimeMs,
          mtimeIso: new Date(lstat.mtimeMs).toISOString()
        });
      } catch {
        // skip unreadable file
      }
    }
    items.sort((a, b) => b.mtimeMs - a.mtimeMs || b.filename.localeCompare(a.filename));
    return items.slice(0, MAX_LISTED_BACKUPS).map(({ filename, sizeBytes, mtimeIso }) => ({
      filename,
      sizeBytes,
      mtimeIso
    }));
  }

  function pruneOldRollingBackups(dirPath) {
    try {
      const files = listBackupsInDir(dirPath).filter((item) =>
        item.filename.startsWith(BACKUP_FILE_PREFIX)
      );
      if (files.length <= maxRetained) return;
      for (const stale of files.slice(maxRetained)) {
        try {
          fs.unlinkSync(path.join(dirPath, stale.filename));
        } catch {
          // best-effort prune
        }
      }
    } catch {
      // best-effort prune
    }
  }

  function getStatus() {
    const loc = resolveActiveLocation();
    const backups = loc.activeDir ? listBackupsInDir(loc.activeDir) : [];
    return {
      ok: true,
      icloudAvailable: loc.icloudAvailable,
      available: loc.available,
      isCustomDir: loc.isCustomDir,
      activeDir: loc.activeDir,
      activeFolderLabel: loc.activeFolderLabel,
      icloudBackupDir: loc.icloudBackupDir,
      backupCount: backups.length,
      latestBackup: backups[0] || null
    };
  }

  function setCustomDir(dirPath) {
    if (!isAllowedCustomBackupDir(dirPath)) {
      return { ok: false, reason: 'invalid_folder' };
    }
    const resolved = path.resolve(dirPath);
    try {
      writeCustomDir(resolved);
    } catch {
      return { ok: false, reason: 'config_write_failed' };
    }
    return { ok: true, ...getStatus() };
  }

  function writeBackup(payload) {
    const loc = resolveActiveLocation();
    if (!loc.available || !loc.activeDir) {
      return { ok: false, reason: 'folder_unavailable' };
    }
    const json = typeof payload === 'string' ? payload : payload?.json;
    if (typeof json !== 'string' || !json.trim()) {
      return { ok: false, reason: 'empty_payload' };
    }
    const byteLength = Buffer.byteLength(json, 'utf8');
    if (byteLength > maxBytes) {
      return { ok: false, reason: 'payload_too_large' };
    }
    let parsed;
    try {
      parsed = JSON.parse(json);
    } catch {
      return { ok: false, reason: 'invalid_json' };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, reason: 'invalid_json' };
    }

    try {
      fs.mkdirSync(loc.activeDir, { recursive: true });
    } catch {
      return { ok: false, reason: 'folder_unavailable' };
    }

    const stamp = now();
    let filename = buildIcloudBackupFilename(stamp);
    let finalPath = path.join(loc.activeDir, filename);
    if (fs.existsSync(finalPath)) {
      const suffix = crypto.randomBytes(2).toString('hex');
      filename = filename.replace(/\.json$/, `-${suffix}.json`);
      finalPath = path.join(loc.activeDir, filename);
    }

    const tmpPath = path.join(
      loc.activeDir,
      `.${filename}.${crypto.randomBytes(4).toString('hex')}.tmp`
    );
    try {
      fs.writeFileSync(tmpPath, json, 'utf8');
      fs.renameSync(tmpPath, finalPath);
    } catch {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // ignore temp cleanup failure
      }
      return { ok: false, reason: 'write_failed' };
    }

    pruneOldRollingBackups(loc.activeDir);
    return {
      ok: true,
      filename,
      sizeBytes: byteLength,
      savedAtIso: stamp.toISOString(),
      activeDir: loc.activeDir,
      activeFolderLabel: loc.activeFolderLabel
    };
  }

  function listBackups() {
    const loc = resolveActiveLocation();
    if (!loc.available || !loc.activeDir) {
      return { ok: false, reason: 'folder_unavailable', backups: [] };
    }
    return {
      ok: true,
      activeDir: loc.activeDir,
      activeFolderLabel: loc.activeFolderLabel,
      backups: listBackupsInDir(loc.activeDir)
    };
  }

  function readBackup(filename) {
    const loc = resolveActiveLocation();
    if (!loc.available || !loc.activeDir) {
      return { ok: false, reason: 'folder_unavailable' };
    }
    let targetName = filename ? sanitizeBackupBasename(filename) : null;
    if (filename && !targetName) {
      return { ok: false, reason: 'invalid_filename' };
    }
    if (!targetName) {
      const backups = listBackupsInDir(loc.activeDir);
      if (backups.length === 0) {
        return { ok: false, reason: 'no_backups' };
      }
      targetName = backups[0].filename;
    }

    const resolvedDir = path.resolve(loc.activeDir);
    const candidatePath = path.resolve(resolvedDir, targetName);
    if (!candidatePath.startsWith(resolvedDir + path.sep)) {
      return { ok: false, reason: 'path_escape' };
    }
    try {
      const lstat = fs.lstatSync(candidatePath);
      if (!lstat.isFile() || lstat.isSymbolicLink()) {
        return { ok: false, reason: 'not_regular_file' };
      }
      if (lstat.size <= 0) {
        return { ok: false, reason: 'empty_file' };
      }
      if (lstat.size > maxBytes) {
        return { ok: false, reason: 'file_too_large' };
      }
      const realDir = fs.realpathSync(resolvedDir);
      const realFile = fs.realpathSync(candidatePath);
      if (!realFile.startsWith(realDir + path.sep)) {
        return { ok: false, reason: 'path_escape' };
      }
      const json = fs.readFileSync(realFile, 'utf8');
      return {
        ok: true,
        filename: targetName,
        json,
        sizeBytes: lstat.size,
        mtimeIso: new Date(lstat.mtimeMs).toISOString()
      };
    } catch {
      return { ok: false, reason: 'read_failed' };
    }
  }

  function resolveRevealTarget() {
    const loc = resolveActiveLocation();
    if (!loc.available || !loc.activeDir) {
      return { ok: false, reason: 'folder_unavailable' };
    }
    try {
      fs.mkdirSync(loc.activeDir, { recursive: true });
    } catch {
      return { ok: false, reason: 'folder_unavailable' };
    }
    const backups = listBackupsInDir(loc.activeDir);
    if (backups.length > 0) {
      return {
        ok: true,
        kind: 'file',
        targetPath: path.join(loc.activeDir, backups[0].filename)
      };
    }
    return {
      ok: true,
      kind: 'dir',
      targetPath: loc.activeDir
    };
  }

  return {
    getStatus,
    setCustomDir,
    writeBackup,
    listBackups,
    readBackup,
    resolveRevealTarget
  };
}

/**
 * Attach T159 iCloud Drive backup IPC handlers to Electron ipcMain.
 * @param {{
 *   ipcMain: { handle: (channel: string, fn: Function) => void },
 *   getUserDataDir: () => string,
 *   getHomeDir?: () => string,
 *   isTrustedSender?: (event: unknown) => boolean,
 *   chooseDirectory?: () => Promise<{ canceled: boolean, filePaths: string[] }>,
 *   showItemInFolder?: (filePath: string) => void,
 *   openPath?: (dirPath: string) => Promise<string> | void,
 *   now?: () => Date
 * }} deps
 */
export function attachIcloudBackupIpc(deps) {
  const {
    ipcMain,
    isTrustedSender = () => true,
    chooseDirectory,
    showItemInFolder,
    openPath
  } = deps;
  const store = createIcloudBackupStore({
    getUserDataDir: deps.getUserDataDir,
    getHomeDir: deps.getHomeDir,
    now: deps.now
  });

  const guard = (event) => {
    try {
      return isTrustedSender(event) === true;
    } catch {
      return false;
    }
  };

  ipcMain.handle(ICLOUD_BACKUP_CHANNELS.status, (event) => {
    if (!guard(event)) return { ok: false, reason: 'untrusted_sender' };
    return store.getStatus();
  });

  ipcMain.handle(ICLOUD_BACKUP_CHANNELS.write, (event, payload) => {
    if (!guard(event)) return { ok: false, reason: 'untrusted_sender' };
    return store.writeBackup(payload);
  });

  ipcMain.handle(ICLOUD_BACKUP_CHANNELS.list, (event) => {
    if (!guard(event)) return { ok: false, reason: 'untrusted_sender', backups: [] };
    return store.listBackups();
  });

  ipcMain.handle(ICLOUD_BACKUP_CHANNELS.read, (event, filename) => {
    if (!guard(event)) return { ok: false, reason: 'untrusted_sender' };
    return store.readBackup(typeof filename === 'string' ? filename : undefined);
  });

  ipcMain.handle(ICLOUD_BACKUP_CHANNELS.chooseFolder, async (event) => {
    if (!guard(event)) return { ok: false, reason: 'untrusted_sender' };
    if (typeof chooseDirectory !== 'function') {
      return { ok: false, reason: 'dialog_unavailable' };
    }
    try {
      const picked = await chooseDirectory();
      if (!picked || picked.canceled || !Array.isArray(picked.filePaths) || !picked.filePaths[0]) {
        return { ok: false, canceled: true, reason: 'canceled' };
      }
      return store.setCustomDir(picked.filePaths[0]);
    } catch {
      return { ok: false, reason: 'dialog_failed' };
    }
  });

  ipcMain.handle(ICLOUD_BACKUP_CHANNELS.revealFolder, async (event) => {
    if (!guard(event)) return { ok: false, reason: 'untrusted_sender' };
    const target = store.resolveRevealTarget();
    if (!target.ok) return target;
    try {
      if (target.kind === 'file' && typeof showItemInFolder === 'function') {
        showItemInFolder(target.targetPath);
        return { ok: true, revealed: target.targetPath };
      }
      if (typeof openPath === 'function') {
        const err = await openPath(target.targetPath);
        if (typeof err === 'string' && err.trim()) {
          return { ok: false, reason: 'reveal_failed' };
        }
        return { ok: true, revealed: target.targetPath };
      }
      if (typeof showItemInFolder === 'function') {
        showItemInFolder(target.targetPath);
        return { ok: true, revealed: target.targetPath };
      }
      return { ok: false, reason: 'reveal_unavailable' };
    } catch {
      return { ok: false, reason: 'reveal_failed' };
    }
  });

  return store;
}
