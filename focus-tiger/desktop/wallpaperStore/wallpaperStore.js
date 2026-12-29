/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T153-K2a — local atomic wallpaper store for Quiet Wisdom Cards.
 *
 * Native wallpaper setting is delegated only to an injected function.
 * When that function is unavailable or fails, the saved file is revealed
 * through the injected Finder callback. This module never launches processes.
 * T153-K2b must add wallpaperStore/wallpaperStore.js to build.files and wire IPC.
 */

import defaultFs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { types } from 'node:util';

export const MAX_WALLPAPER_BYTES = 16 * 1024 * 1024;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const DATA_URL_PREFIX = 'data:image/png;base64,';
// Signature + IHDR chunk + empty-minimum IDAT chunk + IEND chunk.
const MIN_PNG_BYTES = 8 + 25 + 12 + 12;
const STORED_NAME = /^samatia-quiet-wisdom-(\d+)(?:-(\d+))?\.png$/;
const SAFE_FILENAME = /^[\p{L}\p{N}][\p{L}\p{N} ._-]*\.png$/u;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export class WallpaperStoreError extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.name = 'WallpaperStoreError';
    this.code = code;
  }
}

function fail(code, message, cause) {
  throw new WallpaperStoreError(code, message, cause === undefined ? undefined : { cause });
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasControls(value) {
  for (let i = 0; i < value.length; i += 1) {
    const c = value.charCodeAt(i);
    if (c < 32 || (c >= 127 && c <= 159)) return true;
  }
  return false;
}

function positive(value, name) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    fail('INVALID_OPTIONS', name + ' must be a positive integer');
  }
  return value;
}

function directoryPath(value, name) {
  if (typeof value !== 'string' || value.trim() === '' || hasControls(value)) {
    fail('INVALID_DIRECTORY', name + ' must be a non-empty directory path');
  }
  return path.resolve(value);
}

function isInside(dir, file) {
  const rel = path.relative(path.resolve(dir), path.resolve(file));
  return rel !== '' && rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
}

function contained(dir, name) {
  const resolved = path.resolve(dir, name);
  if (!isInside(dir, resolved) || path.dirname(resolved) !== path.resolve(dir)) {
    fail('UNSAFE_PATH', 'Wallpaper path must stay inside the wallpapers directory');
  }
  return resolved;
}

function crc32(buf, start, end) {
  let c = 0xffffffff;
  for (let i = start; i < end; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function decodeWallpaperDataUrl(dataUrl, maxBytes = MAX_WALLPAPER_BYTES) {
  positive(maxBytes, 'maxBytes');
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith(DATA_URL_PREFIX)) {
    fail('INVALID_INPUT', 'Expected a base64 PNG data URL');
  }
  const encoded = dataUrl.slice(DATA_URL_PREFIX.length);
  if (encoded.length > 4 * Math.ceil(maxBytes / 3)) {
    fail('FILE_TOO_LARGE', 'PNG exceeds the maximum allowed size');
  }
  if (
    encoded.length === 0 ||
    encoded.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) ||
    /\s/.test(encoded)
  ) {
    fail('INVALID_INPUT', 'Malformed base64 PNG data');
  }
  const decoded = Buffer.from(encoded, 'base64');
  if (decoded.length > maxBytes) fail('FILE_TOO_LARGE', 'PNG exceeds the maximum allowed size');
  if (decoded.toString('base64') !== encoded) fail('INVALID_INPUT', 'Malformed base64 PNG data');
  return decoded;
}

const VALID_DEPTHS = new Map([
  [0, [1, 2, 4, 8, 16]],
  [2, [8, 16]],
  [3, [1, 2, 4, 8]],
  [4, [8, 16]],
  [6, [8, 16]]
]);

function malformed(message = 'Malformed PNG data') {
  fail('INVALID_PNG', message);
}

/** Validate and copy PNG bytes. Throws WallpaperStoreError. */
export function validateWallpaperPng(input, maxBytes = MAX_WALLPAPER_BYTES) {
  positive(maxBytes, 'maxBytes');
  let bytes;
  if (typeof input === 'string') {
    bytes = decodeWallpaperDataUrl(input, maxBytes);
  } else if (Buffer.isBuffer(input) || types.isUint8Array(input)) {
    const size = input.byteLength;
    if (size > maxBytes) fail('FILE_TOO_LARGE', 'PNG exceeds the maximum allowed size');
    if (size === 0) malformed('PNG data is empty');
    bytes = Buffer.allocUnsafe(size);
    bytes.set(input);
  } else {
    fail('INVALID_INPUT', 'Expected PNG bytes or a base64 PNG data URL');
  }

  if (bytes.length > maxBytes) fail('FILE_TOO_LARGE', 'PNG exceeds the maximum allowed size');
  if (bytes.length < 8 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
    malformed('Invalid or empty PNG signature');
  }
  if (bytes.length < MIN_PNG_BYTES) malformed('PNG data is too short');

  let offset = 8;
  let index = 0;
  let hasImageData = false;
  let ended = false;
  while (offset < bytes.length) {
    if (bytes.length - offset < 12) malformed();
    const length = bytes.readUInt32BE(offset);
    if (length > bytes.length - offset - 12) malformed('Truncated PNG chunk');
    const typeStart = offset + 4;
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const type = bytes.toString('latin1', typeStart, dataStart);
    if (!/^[A-Za-z]{4}$/.test(type)) malformed();
    if (crc32(bytes, typeStart, dataEnd) !== bytes.readUInt32BE(dataEnd)) {
      malformed('PNG checksum mismatch');
    }
    if (index === 0) {
      if (type !== 'IHDR' || length !== 13) malformed('PNG must begin with IHDR');
      const width = bytes.readUInt32BE(dataStart);
      const height = bytes.readUInt32BE(dataStart + 4);
      const depth = bytes[dataStart + 8];
      const color = bytes[dataStart + 9];
      if (
        width === 0 ||
        height === 0 ||
        width > 0x7fffffff ||
        height > 0x7fffffff ||
        !VALID_DEPTHS.get(color)?.includes(depth) ||
        bytes[dataStart + 10] !== 0 ||
        bytes[dataStart + 11] !== 0 ||
        bytes[dataStart + 12] > 1
      ) {
        malformed('Invalid PNG header');
      }
    } else if (type === 'IHDR') {
      malformed('Duplicate PNG header');
    }
    if (type === 'IDAT') hasImageData = true;
    offset = dataEnd + 4;
    index += 1;
    if (type === 'IEND') {
      if (length !== 0 || offset !== bytes.length || !hasImageData) malformed('Invalid PNG ending');
      ended = true;
      break;
    }
  }
  if (!ended) malformed('PNG ending is missing');
  return bytes;
}

/** Validate an optional caller filename. The stored name remains module-controlled. */
export function validateWallpaperFilename(filename) {
  if (filename === undefined) return;
  if (
    typeof filename !== 'string' ||
    filename.length === 0 ||
    Buffer.byteLength(filename) > 255 ||
    filename.includes('/') ||
    filename.includes('\\') ||
    filename.includes('..') ||
    hasControls(filename) ||
    !filename.endsWith('.png') ||
    !SAFE_FILENAME.test(filename)
  ) {
    fail('UNSAFE_FILENAME', 'Wallpaper filename must be a safe .png basename');
  }
}

function lstatOrNull(fs, file) {
  try {
    return fs.lstatSync(file);
  } catch (error) {
    if (error && error.code === 'ENOENT') return null;
    throw error;
  }
}

function assertDirectory(fs, dir) {
  const stat = fs.lstatSync(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    fail('UNSAFE_PATH', 'Wallpapers directory must be a real directory');
  }
}

function normalizeOptions(options) {
  if (options === undefined) return {};
  if (!isObject(options)) fail('INVALID_OPTIONS', 'Expected an options object');
  return options;
}

export function createWallpaperStore(config = {}) {
  const {
    userDataDir,
    maxFiles,
    maxBytes = MAX_WALLPAPER_BYTES,
    fs = defaultFs,
    clock = () => Date.now(),
    nativeSetter,
    showItemInFolder
  } = normalizeOptions(config);

  const userDir = directoryPath(userDataDir, 'userDataDir');
  const wallpapersDir = path.join(userDir, 'wallpapers');
  positive(maxBytes, 'maxBytes');
  if (maxFiles !== undefined) positive(maxFiles, 'maxFiles');
  if (typeof clock !== 'function') fail('INVALID_OPTIONS', 'clock must be a function');
  if (!isObject(fs)) fail('INVALID_OPTIONS', 'fs must be a filesystem adapter');

  function prune(keepPath) {
    const pruned = [];
    if (maxFiles === undefined) return pruned;
    if (!lstatOrNull(fs, wallpapersDir)) return pruned;
    assertDirectory(fs, wallpapersDir);
    const candidates = [];
    for (const name of fs.readdirSync(wallpapersDir)) {
      const match = STORED_NAME.test(name) && name.endsWith('.png') ? name : null;
      if (!match) continue;
      const file = contained(wallpapersDir, name);
      const stat = lstatOrNull(fs, file);
      if (!stat || !stat.isFile() || stat.isSymbolicLink()) continue;
      const parts = name.slice('samatia-quiet-wisdom-'.length, -'.png'.length).split('-');
      candidates.push({
        file,
        name,
        mtime: stat.mtimeMs,
        timestamp: Number(parts[0]),
        suffix: parts[1] === undefined ? 0 : Number(parts[1])
      });
    }
    candidates.sort((a, b) => {
      if (a.file === keepPath) return b.file === keepPath ? 0 : 1;
      if (b.file === keepPath) return -1;
      return (
        a.mtime - b.mtime ||
        a.timestamp - b.timestamp ||
        a.suffix - b.suffix ||
        (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
      );
    });
    const removeCount = Math.max(0, candidates.length - maxFiles);
    for (let i = 0; i < removeCount; i += 1) {
      assertDirectory(fs, wallpapersDir);
      const file = candidates[i].file;
      if (!isInside(wallpapersDir, file)) fail('UNSAFE_PATH', 'Refusing to prune outside wallpapers directory');
      const stat = lstatOrNull(fs, file);
      if (!stat || !stat.isFile() || stat.isSymbolicLink()) continue;
      fs.unlinkSync(file);
      pruned.push(file);
    }
    return pruned;
  }

  async function save(data, options = {}) {
    const opts = normalizeOptions(options);
    validateWallpaperFilename(opts.filename);
    validateWallpaperFilename(opts.filenameHint);
    const bytes = validateWallpaperPng(data, maxBytes);

    let time;
    try {
      const value = clock();
      time = value instanceof Date ? value.getTime() : value;
    } catch (error) {
      fail('INVALID_CLOCK', 'Unable to read wallpaper clock', error);
    }
    if (!Number.isSafeInteger(time) || time < 0) fail('INVALID_CLOCK', 'Invalid wallpaper timestamp');

    const base = 'samatia-quiet-wisdom-' + String(time);
    let filePath;
    let tmpPath = null;
    let ownsTemp = false;
    let fd = null;
    try {
      fs.mkdirSync(wallpapersDir, { recursive: true, mode: 0o700 });
      assertDirectory(fs, wallpapersDir);

      const choose = () => {
        for (let suffix = 0; ; suffix += 1) {
          const name = base + (suffix === 0 ? '' : '-' + suffix) + '.png';
          const candidate = contained(wallpapersDir, name);
          if (!lstatOrNull(fs, candidate)) return candidate;
        }
      };
      choose();

      tmpPath = contained(
        wallpapersDir,
        '.samatia-quiet-wisdom.' + process.pid + '.' + randomBytes(12).toString('hex') + '.tmp'
      );
      fd = fs.openSync(tmpPath, 'wx', 0o600);
      ownsTemp = true;
      fs.writeFileSync(fd, bytes);
      fs.fsyncSync(fd);
      const closing = fd;
      fd = null;
      fs.closeSync(closing);

      assertDirectory(fs, wallpapersDir);
      filePath = choose();
      fs.renameSync(tmpPath, filePath);
      ownsTemp = false;
    } catch (error) {
      if (fd !== null) {
        try {
          fs.closeSync(fd);
        } catch {
          // Preserve the original write error.
        }
        fd = null;
      }
      let cleanupError;
      if (ownsTemp && tmpPath) {
        try {
          fs.unlinkSync(tmpPath);
          ownsTemp = false;
        } catch (cleanup) {
          if (!cleanup || cleanup.code !== 'ENOENT') cleanupError = cleanup;
        }
      }
      if (error instanceof WallpaperStoreError && !cleanupError) throw error;
      const wrapped = new WallpaperStoreError('WRITE_FAILED', 'Unable to save wallpaper PNG', { cause: error });
      if (cleanupError) wrapped.cleanupError = cleanupError;
      throw wrapped;
    }

    let pruned = [];
    let retentionError;
    try {
      pruned = prune(filePath);
    } catch {
      // The new image is safely stored; report pruning failure separately.
      retentionError = 'RETENTION_FAILED';
    }
    const result = {
      ok: true,
      filePath,
      fileName: path.basename(filePath),
      bytes: bytes.length,
      pruned
    };
    if (retentionError) result.retentionError = retentionError;
    return result;
  }

  return Object.freeze({
    wallpapersDir,
    saveWallpaperPng: save,
    prune: async () => prune(),
    applyOrRevealWallpaper: async (options = {}) => {
      try {
        const opts = normalizeOptions(options);
        return await applyOrRevealWallpaper({
          nativeSetter,
          showItemInFolder,
          ...opts,
          wallpapersDir,
          fs
        });
      } catch {
        return { ok: false, method: 'failed', filePath: null, reason: 'invalid_arguments' };
      }
    }
  });
}

/**
 * Save PNG bytes to <userDataDir>/wallpapers.
 * Always generates samatia-quiet-wisdom-<timestamp>[-n].png.
 * Optional filename / filenameHint values are validated, never used as paths.
 */
export async function saveWallpaperPng(options = {}) {
  const opts = normalizeOptions(options);
  const store = createWallpaperStore(opts);
  return store.saveWallpaperPng(opts.data, {
    filename: opts.filename,
    filenameHint: opts.filenameHint
  });
}

function nativeSucceeded(result) {
  return result === true || (isObject(result) && result.ok === true);
}

function validateApplyPath(filePath, wallpapersDir, fs) {
  if (
    typeof filePath !== 'string' ||
    filePath.trim() === '' ||
    hasControls(filePath) ||
    filePath.includes('\\') ||
    path.extname(filePath) !== '.png'
  ) {
    return { reason: 'invalid_file_path' };
  }
  const resolved = path.resolve(filePath);
  let dir;
  if (wallpapersDir !== undefined) {
    try {
      dir = directoryPath(wallpapersDir, 'wallpapersDir');
    } catch {
      return { reason: 'invalid_directory' };
    }
    const segments = filePath.split(path.sep);
    if (segments.includes('..') || !isInside(dir, resolved)) return { reason: 'path_outside_wallpapers' };
    try {
      assertDirectory(fs, dir);
    } catch {
      return { reason: 'invalid_directory' };
    }
  }

  let stat;
  try {
    stat = fs.lstatSync(resolved);
  } catch {
    return { reason: 'file_not_found' };
  }
  if (!stat.isFile() || stat.isSymbolicLink()) return { reason: 'invalid_file' };
  if (stat.size < MIN_PNG_BYTES) return { reason: 'invalid_png' };

  try {
    if (dir !== undefined) {
      const realDir = fs.realpathSync(dir);
      const realFile = fs.realpathSync(resolved);
      if (!isInside(realDir, realFile)) return { reason: 'path_outside_wallpapers' };
    }
    const header = Buffer.alloc(8);
    const fd = fs.openSync(resolved, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
    try {
      const count = fs.readSync(fd, header, 0, 8, 0);
      if (count !== 8 || !header.equals(PNG_SIGNATURE)) return { reason: 'invalid_png' };
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return { reason: 'invalid_file' };
  }
  return { filePath: resolved };
}

/** Apply through an injected native setter, otherwise reveal the file in Finder. */
export async function applyOrRevealWallpaper(options = {}) {
  let inputPath = null;
  try {
    const opts = normalizeOptions(options);
    const { filePath, wallpapersDir, nativeSetter, showItemInFolder, fs = defaultFs } = opts;
    if (typeof filePath === 'string') inputPath = filePath;
    const checked = validateApplyPath(filePath, wallpapersDir, fs);
    if (checked.reason) {
      return { ok: false, method: 'failed', filePath: inputPath, reason: checked.reason };
    }
    const target = checked.filePath;
    let fallbackReason = 'native_setter_unavailable';
    if (typeof nativeSetter === 'function') {
      try {
        const result = await nativeSetter(target);
        if (nativeSucceeded(result)) return { ok: true, method: 'native', filePath: target };
        fallbackReason = 'native_setter_unsuccessful';
      } catch {
        fallbackReason = 'native_setter_error';
      }
    }

    if (typeof showItemInFolder !== 'function') {
      return {
        ok: false,
        method: 'failed',
        filePath: target,
        reason: 'finder_unavailable',
        fallbackReason
      };
    }
    try {
      const revealed = await showItemInFolder(target);
      if (revealed === false || (isObject(revealed) && revealed.ok === false)) {
        return {
          ok: false,
          method: 'failed',
          filePath: target,
          reason: 'finder_reveal_failed',
          fallbackReason
        };
      }
      return { ok: true, method: 'finder_reveal', filePath: target, fallbackReason };
    } catch {
      return {
        ok: false,
        method: 'failed',
        filePath: target,
        reason: 'finder_reveal_failed',
        fallbackReason
      };
    }
  } catch {
    return { ok: false, method: 'failed', filePath: inputPath, reason: 'invalid_arguments' };
  }
}
