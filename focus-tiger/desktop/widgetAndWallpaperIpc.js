/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T151-K3a — Apple Widget snapshot and Quiet Wisdom wallpaper IPC.
 * Only fixed destinations chosen by the main process are used. Responses are
 * rebuilt from allowlisted fields and never contain absolute paths or OS errors.
 */
import defaultFs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { types } from 'node:util';
import {
  APP_GROUP_ID,
  DAY_PHASES,
  buildWidgetSnapshot,
  isPrivateWidgetContent,
  normalizeWidgetTimestamp,
  resolveWidgetSnapshotPath,
  writeWidgetSnapshotAtomic
} from './widgetSnapshot/widgetSnapshot.js';
import {
  MAX_WALLPAPER_BYTES,
  WallpaperStoreError,
  applyOrRevealWallpaper,
  createWallpaperStore,
  validateWallpaperFilename,
  validateWallpaperPng
} from './wallpaperStore/wallpaperStore.js';
import { DESKTOP_CUSTOM_ORIGIN } from './ipcGuard.js';

export const WIDGET_AND_WALLPAPER_CHANNELS = Object.freeze({
  widgetWrite: 'desktop:widget-snapshot-write',
  widgetRead: 'desktop:widget-snapshot-read',
  wallpaperSave: 'desktop:quiet-wisdom-wallpaper-save',
  wallpaperApply: 'desktop:quiet-wisdom-wallpaper-apply',
  wallpaperReveal: 'desktop:quiet-wisdom-wallpaper-reveal'
});

const MAX_WIDGET_TEXT = 4096;
const STORED_NAME = /^samatia-quiet-wisdom-(\d+)(?:-(\d+))?\.png$/;
const KEPT_CHUNKS = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB']);
const SNAPSHOT_KEYS = ['lastPracticeTitle', 'lastPracticeAt', 'quote', 'dayPhase'];
const PATH_FIELDS = ['filePath', 'path', 'snapshotDir', 'homeDir', 'appGroupId', 'userDataDir', 'wallpapersDir'];
const WALLPAPER_ERRORS = new Map([
  ['INVALID_INPUT', 'invalid_payload'],
  ['FILE_TOO_LARGE', 'wallpaper_too_large'],
  ['INVALID_PNG', 'invalid_png'],
  ['UNSAFE_FILENAME', 'unsafe_filename'],
  ['UNSAFE_PATH', 'unsafe_path'],
  ['INVALID_DIRECTORY', 'unsafe_path']
]);
const OS_ERRORS = new Map([
  ['EACCES', 'permission_denied'],
  ['EPERM', 'permission_denied'],
  ['EROFS', 'permission_denied'],
  ['ENOSPC', 'disk_full'],
  ['EDQUOT', 'disk_full']
]);
const APPLY_ERRORS = new Map([
  ['invalid_file_path', 'unsafe_path'],
  ['path_outside_wallpapers', 'unsafe_path'],
  ['invalid_directory', 'unsafe_path'],
  ['invalid_file', 'unsafe_path'],
  ['file_not_found', 'wallpaper_not_found'],
  ['invalid_png', 'invalid_png'],
  ['finder_unavailable', 'finder_unavailable'],
  ['finder_reveal_failed', 'finder_reveal_failed']
]);
const FALLBACK_REASONS = new Set([
  'native_setter_unavailable',
  'native_setter_unsuccessful',
  'native_setter_error'
]);
const CARD_REVEAL_FIELDS = new Set([
  'action', 'palette', 'margin', 'quote', 'attribution', 'locale', 'aspectRatio'
]);

class IpcFailure extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.code = code;
  }
}

/** @param {string} code @returns {never} */
function fail(code) {
  throw new IpcFailure(code);
}

/** @param {any} value */
function isObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** @param {any} obj @param {string} key */
function own(obj, key) {
  return Object.hasOwn(obj, key) ? obj[key] : undefined;
}

/** @param {any} error @param {string} fallback */
function errorCodeOf(error, fallback) {
  try {
    if (error instanceof IpcFailure) return error.code;
    if (error instanceof WallpaperStoreError) {
      const mapped = WALLPAPER_ERRORS.get(error.code);
      if (mapped) return mapped;
      const causeCode = error.cause && /** @type {any} */ (error.cause).code;
      return OS_ERRORS.get(causeCode) || fallback;
    }
    return (error && OS_ERRORS.get(error.code)) || fallback;
  } catch {
    return fallback;
  }
}

/** @param {string} errorCode */
function failure(errorCode) {
  return { ok: false, status: 'failed', errorCode };
}

/** @param {any} value @param {() => any} action */
function checked(value, action) {
  if (!isObject(value)) fail('invalid_payload');
  try {
    return action();
  } catch (error) {
    if (error instanceof IpcFailure || error instanceof WallpaperStoreError) throw error;
    return fail('invalid_payload');
  }
}

/** @param {any} payload */
function active(payload) {
  for (const row of [payload, own(payload, 'metadata')]) {
    if (!isObject(row)) continue;
    for (const key of ['confirmed', 'userConfirmed', 'userSaved']) {
      const value = own(row, key);
      if (value !== undefined && value !== true) return 'unconfirmed';
    }
    for (const key of ['draft', 'isDraft', 'pending', 'unconfirmed', 'deleted']) {
      const value = own(row, key);
      if (value !== undefined && value !== null && value !== false) return 'unconfirmed';
    }
    if (own(row, 'semanticCrisis') === true) return 'private_content';
  }
  if (isPrivateWidgetContent(payload)) return 'private_content';
  for (const key of ['card', 'spec']) {
    const nested = own(payload, key);
    if (isObject(nested) && isPrivateWidgetContent(nested)) return 'private_content';
  }
  return null;
}

/** @param {any} payload */
function assertShareable(payload) {
  const blocked = active(payload);
  if (blocked) fail(blocked);
  for (const key of PATH_FIELDS) {
    if (Object.hasOwn(payload, key)) fail('invalid_payload');
  }
}

/** @param {any} value */
function projectSnapshot(value) {
  const clean = buildWidgetSnapshot(value, new Date(0));
  clean.dayPhase = value.dayPhase;
  return {
    lastPracticeTitle: clean.lastPracticeTitle,
    lastPracticeAt: clean.lastPracticeAt,
    quote: clean.quote,
    dayPhase: clean.dayPhase
  };
}

/** @param {any} payload @param {Date} now */
function sanitizeWidget(payload, now) {
  return checked(payload, () => {
    assertShareable(payload);
    for (const key of ['lastPracticeTitle', 'quote']) {
      const value = own(payload, key);
      if (value !== undefined && value !== null) {
        if (typeof value !== 'string' || value.length > MAX_WIDGET_TEXT) fail('invalid_payload');
      }
    }
    const at = own(payload, 'lastPracticeAt');
    let lastPracticeAt = null;
    if (at !== undefined && at !== null) {
      if (typeof at !== 'string' || at.length > 40) fail('invalid_timestamp');
      lastPracticeAt = normalizeWidgetTimestamp(at);
      if (!lastPracticeAt) fail('invalid_timestamp');
    }
    const phase = own(payload, 'dayPhase');
    // The Apple Widget card sends null before the user has any snapshot.
    if (phase !== undefined && phase !== null && !DAY_PHASES.includes(phase)) {
      fail('invalid_day_phase');
    }
    // Pass the original only to the existing sanitizer so private metadata can
    // still redact matching text; it returns a fresh four-field object.
    const clean = buildWidgetSnapshot(payload, now);
    clean.lastPracticeAt = clean.lastPracticeAt && lastPracticeAt ? lastPracticeAt : null;
    if (phase !== undefined && phase !== null) clean.dayPhase = phase;
    return clean;
  });
}

/** @param {any} payload */
function sanitizeWallpaper(payload) {
  return checked(payload, () => {
    assertShareable(payload);
    for (const key of Object.keys(payload)) {
      if (key !== 'data' && key !== 'filename' && key !== 'filenameHint') fail('invalid_payload');
    }
    const filename = own(payload, 'filename');
    const filenameHint = own(payload, 'filenameHint');
    validateWallpaperFilename(filename);
    validateWallpaperFilename(filenameHint);
    const data = own(payload, 'data');
    if (data && typeof data === 'object' && types.isUint8Array(data)) {
      if (types.isSharedArrayBuffer(/** @type {Uint8Array} */ (data).buffer)) fail('invalid_payload');
    }
    const bytes = validateWallpaperPng(data, MAX_WALLPAPER_BYTES);
    /** @type {Buffer[]} */
    const kept = [bytes.subarray(0, 8)];
    for (let offset = 8; offset < bytes.length; ) {
      const end = offset + 12 + bytes.readUInt32BE(offset);
      const type = bytes.toString('latin1', offset + 4, offset + 8);
      if (KEPT_CHUNKS.has(type)) kept.push(bytes.subarray(offset, end));
      else if (type[0] === type[0].toUpperCase()) fail('invalid_png');
      offset = end;
    }
    return { data: Buffer.concat(kept), options: { filename, filenameHint } };
  });
}

/**
 * Only the main window's top-level product document may use these channels.
 * @param {{ getMainWindow: () => any, isDevMode?: () => boolean }} deps
 */
export function createWidgetAndWallpaperSenderGuard({ getMainWindow, isDevMode = () => false }) {
  return (/** @type {any} */ event) => {
    try {
      const win = getMainWindow?.();
      if (!win || win.isDestroyed?.()) return false;
      const wc = win.webContents;
      if (!wc || wc.isDestroyed?.() || event?.sender !== wc) return false;
      const frame = event.senderFrame;
      if (!frame || frame !== wc.mainFrame || typeof frame.url !== 'string') return false;
      const url = new URL(frame.url);
      if (url.username || url.password) return false;
      const origin = frame.url.startsWith(DESKTOP_CUSTOM_ORIGIN + '/') || frame.url === DESKTOP_CUSTOM_ORIGIN;
      if (isDevMode()) return url.protocol === 'http:' && url.host === '127.0.0.1:5173';
      return origin && url.protocol === 'focus-tiger:' && url.host === 'app';
    } catch {
      return false;
    }
  };
}

/**
 * Launch the signed NSWorkspace helper embedded in Samatia.app/Contents/MacOS.
 * @param {{ execPath?: string, execFileImpl?: Function }} [options]
 */
export function createMacWallpaperSetter({ execPath = process.execPath, execFileImpl = execFile } = {}) {
  const helper = path.join(path.dirname(execPath), 'samatia-wallpaper-helper');
  return (/** @type {string} */ filePath) =>
    new Promise((resolve) => {
      try {
        execFileImpl(
          helper,
          ['--screen', 'main', filePath],
          { shell: false, timeout: 10000, maxBuffer: 64 * 1024, windowsHide: true },
          (/** @type {any} */ error) => resolve(!error)
        );
      } catch {
        resolve(false);
      }
    });
}

/**
 * @param {object} deps
 * @param {{ handle: Function }} deps.ipcMain
 * @param {() => string} deps.getUserDataDir
 * @param {(event: any) => boolean} deps.isTrustedSender
 * @param {() => string} [deps.getHomeDir]
 * @param {string} [deps.appGroupId]
 * @param {(filePath: string) => any} [deps.showItemInFolder]
 * @param {(filePath: string) => any} [deps.nativeSetter]
 * @param {string} [deps.platform]
 * @param {string} [deps.execPath]
 * @param {Function} [deps.execFileImpl]
 * @param {any} [deps.fs]
 * @param {() => Date} [deps.clock]
 */
export function attachWidgetAndWallpaperIpc({
  ipcMain,
  getUserDataDir,
  isTrustedSender,
  getHomeDir,
  appGroupId = APP_GROUP_ID,
  showItemInFolder,
  nativeSetter,
  platform = process.platform,
  execPath = process.execPath,
  execFileImpl = execFile,
  fs = defaultFs,
  clock = () => new Date()
}) {
  const widgetPath = () =>
    resolveWidgetSnapshotPath({
      homeDir: getHomeDir ? getHomeDir() : undefined,
      appGroupId
    });

  function readStoredWidget() {
    const target = widgetPath();
    let raw;
    try {
      const stat = fs.lstatSync(target);
      if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 64 * 1024) {
        fail('widget_read_failed');
      }
      raw = fs.readFileSync(target, 'utf8');
    } catch (error) {
      if (error && /** @type {any} */ (error).code === 'ENOENT') {
        return { exists: false, snapshot: null, canonical: false };
      }
      throw error;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!isObject(parsed) || !DAY_PHASES.includes(parsed.dayPhase)) {
        return { exists: true, snapshot: null, canonical: false };
      }
      const snapshot = projectSnapshot(parsed);
      const canonical =
        Object.keys(parsed).length === SNAPSHOT_KEYS.length &&
        SNAPSHOT_KEYS.every((key) => /** @type {any} */ (snapshot)[key] === parsed[key]);
      return { exists: true, snapshot, canonical };
    } catch {
      return { exists: true, snapshot: null, canonical: false };
    }
  }

  /** @param {string} filePath */
  const reveal = (filePath) => {
    if (typeof showItemInFolder !== 'function') return false;
    return showItemInFolder(filePath);
  };

  function createStore() {
    const userDataDir = getUserDataDir();
    return createWallpaperStore({
      userDataDir,
      fs,
      clock,
      showItemInFolder: typeof showItemInFolder === 'function' ? reveal : undefined,
      nativeSetter: resolveNativeSetter()
    });
  }

  function resolveNativeSetter() {
    if (typeof nativeSetter === 'function') return nativeSetter;
    if (platform !== 'darwin') return undefined;
    const helper = path.join(path.dirname(execPath), 'samatia-wallpaper-helper');
    try {
      fs.accessSync(helper, fs.constants.X_OK);
    } catch {
      return undefined;
    }
    return createMacWallpaperSetter({ execPath, execFileImpl });
  }

  /** @type {string | null} */
  let lastWallpaper = null;
  /** @type {Promise<any>} */
  let queue = Promise.resolve();

  /** @param {() => any} task @returns {Promise<any>} */
  function serialize(task) {
    const result = queue.then(task);
    queue = result.catch(() => {});
    return result;
  }

  /**
   * @param {any} store
   * @param {any} payload
   */
  async function save(store, payload) {
    const saved = await store.saveWallpaperPng(payload.data, payload.options);
    if (!saved || saved.ok !== true || typeof saved.fileName !== 'string' || !STORED_NAME.test(saved.fileName)) {
      return fail('wallpaper_save_failed');
    }
    lastWallpaper = saved.fileName;
    return {
      filePath: saved.filePath,
      response: {
        ok: true,
        status: 'saved',
        fileName: saved.fileName,
        bytes: Number.isSafeInteger(saved.bytes) ? saved.bytes : payload.data.length
      }
    };
  }

  /** @param {any} store @param {string | null} requested */
  function locate(store, requested) {
    const dir = store.wallpapersDir;
    if (requested !== null) return path.join(dir, requested);
    if (lastWallpaper) {
      const candidate = path.join(dir, lastWallpaper);
      try {
        fs.lstatSync(candidate);
        return candidate;
      } catch (error) {
        if (/** @type {any} */ (error)?.code !== 'ENOENT') throw error;
        lastWallpaper = null;
      }
    }
    let names;
    try {
      const stat = fs.lstatSync(dir);
      if (!stat.isDirectory() || stat.isSymbolicLink()) fail('unsafe_path');
      names = fs.readdirSync(dir);
    } catch (error) {
      if (/** @type {any} */ (error)?.code === 'ENOENT') return fail('wallpaper_not_found');
      throw error;
    }
    /** @type {any[]} */
    const files = [];
    for (const name of names) {
      const match = STORED_NAME.exec(name);
      if (!match) continue;
      const file = path.join(dir, name);
      const stat = fs.lstatSync(file);
      if (!stat.isFile() || stat.isSymbolicLink()) continue;
      files.push({ file, mtime: stat.mtimeMs, time: Number(match[1]), suffix: Number(match[2] || 0) });
    }
    files.sort((a, b) => b.time - a.time || b.suffix - a.suffix || b.mtime - a.mtime);
    if (!files.length) return fail('wallpaper_not_found');
    return files[0].file;
  }

  /** @param {any} result */
  function applyResponse(result) {
    if (result && result.ok === true && (result.method === 'native' || result.method === 'finder_reveal')) {
      /** @type {Record<string, any>} */
      const out = { ok: true, status: 'applied', method: result.method };
      if (typeof result.filePath === 'string') {
        const name = path.basename(result.filePath);
        if (STORED_NAME.test(name)) out.fileName = name;
      }
      if (result.method === 'finder_reveal' && FALLBACK_REASONS.has(result.fallbackReason)) {
        out.fallbackReason = result.fallbackReason;
      }
      return out;
    }
    return failure((result && APPLY_ERRORS.get(result.reason)) || 'wallpaper_apply_failed');
  }

  /** @param {any} payload */
  function storedName(payload) {
    const name = own(payload, 'fileName');
    if (typeof name !== 'string' || name.length > 255 || !STORED_NAME.test(name)) {
      return fail('unsafe_filename');
    }
    return name;
  }

  /** @param {any[]} args */
  function revealRequest(args) {
    const payload = args[0];
    if (payload === undefined) return null;
    return checked(payload, () => {
      assertShareable(payload);
      const keys = Object.keys(payload);
      if (keys.length === 1 && keys[0] === 'fileName') return storedName(payload);
      if (keys.length === 0) return null;
      // The existing Quiet Wisdom card sends its preview description when asking
      // to reveal the most recently saved wallpaper. Descriptions are ignored.
      if (own(payload, 'action') !== 'reveal') return fail('invalid_payload');
      for (const key of keys) {
        if (!CARD_REVEAL_FIELDS.has(key)) return fail('invalid_payload');
        const value = own(payload, key);
        if (value !== null && (typeof value !== 'string' || value.length > MAX_WIDGET_TEXT)) {
          return fail('invalid_payload');
        }
      }
      return null;
    });
  }

  /**
   * @param {string} channel
   * @param {string} fallback
   * @param {number} maxArgs
   * @param {(args: any[]) => any} action
   */
  function register(channel, fallback, maxArgs, action) {
    ipcMain.handle(channel, async (/** @type {any} */ event, /** @type {any[]} */ ...args) => {
      try {
        let trusted = false;
        try {
          trusted = typeof isTrustedSender === 'function' && isTrustedSender(event) === true;
        } catch {
          trusted = false;
        }
        if (!trusted) return failure('untrusted_sender');
        if (args.length > maxArgs) return failure('invalid_payload');
        return await action(args);
      } catch (error) {
        return failure(errorCodeOf(error, fallback));
      }
    });
  }

  const c = WIDGET_AND_WALLPAPER_CHANNELS;

  register(c.widgetWrite, 'widget_write_failed', 1, ([payload]) => {
    const now = clock();
    const snapshot = sanitizeWidget(payload, now);
    const target = widgetPath();
    /** @type {any} */
    let previous = null;
    try {
      previous = readStoredWidget();
    } catch (error) {
      // A damaged or oversized regular file may be replaced by an atomic write.
      if (!(error instanceof IpcFailure)) throw error;
      const stat = fs.lstatSync(target);
      if (!stat.isFile() || stat.isSymbolicLink()) throw error;
    }
    if (
      previous?.canonical &&
      SNAPSHOT_KEYS.every((key) => previous.snapshot[key] === /** @type {any} */ (snapshot)[key])
    ) {
      return { ok: true, status: 'skipped', written: false, reason: 'unchanged', snapshot };
    }
    const saved = writeWidgetSnapshotAtomic(target, snapshot, fs);
    return { ok: true, status: 'synced', written: true, snapshot: projectSnapshot(saved) };
  });

  register(c.widgetRead, 'widget_read_failed', 0, () => {
    const stored = readStoredWidget();
    return { ok: true, status: stored.snapshot ? 'available' : 'empty', snapshot: stored.snapshot };
  });

  register(c.wallpaperSave, 'wallpaper_save_failed', 1, ([payload]) => {
    const clean = sanitizeWallpaper(payload);
    return serialize(async () => (await save(createStore(), clean)).response);
  });

  register(c.wallpaperApply, 'wallpaper_apply_failed', 1, ([payload]) => {
    if (isObject(payload) && Object.hasOwn(payload, 'fileName')) {
      const name = checked(payload, () => {
        assertShareable(payload);
        if (Object.keys(payload).length !== 1) return fail('invalid_payload');
        return storedName(payload);
      });
      return serialize(async () => {
        const store = createStore();
        return applyResponse(await store.applyOrRevealWallpaper({ filePath: locate(store, name) }));
      });
    }
    const clean = sanitizeWallpaper(payload);
    return serialize(async () => {
      let store;
      let saved;
      try {
        store = createStore();
        saved = await save(store, clean);
      } catch (error) {
        return failure(errorCodeOf(error, 'wallpaper_save_failed'));
      }
      return applyResponse(await store.applyOrRevealWallpaper({ filePath: saved.filePath }));
    });
  });

  register(c.wallpaperReveal, 'finder_reveal_failed', 1, (args) => {
    const requested = revealRequest(args);
    return serialize(async () => {
      const store = createStore();
      const filePath = locate(store, requested);
      const result = await applyOrRevealWallpaper({
        filePath,
        wallpapersDir: store.wallpapersDir,
        fs,
        showItemInFolder: typeof showItemInFolder === 'function' ? reveal : undefined
      });
      if (result.ok === true && result.method === 'finder_reveal') {
        return {
          ok: true,
          status: 'revealed',
          method: 'finder_reveal',
          fileName: path.basename(filePath)
        };
      }
      return failure(APPLY_ERRORS.get(/** @type {any} */ (result).reason) || 'finder_reveal_failed');
    });
  });
}
