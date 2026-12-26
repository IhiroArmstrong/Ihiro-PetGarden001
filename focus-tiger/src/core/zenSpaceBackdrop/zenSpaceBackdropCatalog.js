/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Zen Space backdrop catalog (first pack): 3 default presets + 1 custom upload slot.
 * Pure data + validation + resize math. No DOM access.
 */

/** localStorage selection key (reset whitelist, reset-only: not practice-backup export). */
export const ZEN_SPACE_BACKDROP_STORAGE_KEY = 'focus-tiger.zen-space-backdrop.v1';

/** IndexedDB database holding the compressed custom backdrop blob. */
export const ZEN_SPACE_BACKDROP_DB_NAME = 'focus-tiger-zen-space-backdrop';
export const ZEN_SPACE_BACKDROP_DB_STORE = 'custom-backdrop';
export const ZEN_SPACE_BACKDROP_RECORD_ID = 'custom-backdrop';

export const ZEN_SPACE_BACKDROP_DEFAULT_MODE = 'preset-1';
export const ZEN_SPACE_BACKDROP_CUSTOM_MODE = 'custom';

export const ZEN_SPACE_BACKDROP_MODES = Object.freeze([
  'preset-1',
  'preset-2',
  'preset-3',
  'custom'
]);

/** @type {readonly { mode: string, src: string, titleKey: string }[]} */
export const ZEN_SPACE_BACKDROP_PRESETS = Object.freeze([
  Object.freeze({
    mode: 'preset-1',
    src: '/images/zen-backdrops/zen-room-1.webp',
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_1'
  }),
  Object.freeze({
    mode: 'preset-2',
    src: '/images/zen-backdrops/zen-room-2.webp',
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_2'
  }),
  Object.freeze({
    mode: 'preset-3',
    src: '/images/zen-backdrops/zen-room-3.webp',
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_3'
  })
]);

export const ZEN_SPACE_BACKDROP_MAX_INPUT_BYTES = 15 * 1024 * 1024;
export const ZEN_SPACE_BACKDROP_MAX_EDGE_PX = 1920;

export const ZEN_SPACE_BACKDROP_ERROR = Object.freeze({
  UNSUPPORTED_FORMAT: 'unsupported_format',
  FILE_TOO_LARGE: 'file_too_large',
  EMPTY_FILE: 'empty_file',
  INVALID_IMAGE: 'invalid_image',
  STORAGE_UNAVAILABLE: 'storage_unavailable',
  STORAGE_FULL: 'storage_full'
});

/** Controlled error code -> locale slice key. Never surface raw error text. */
export const ZEN_SPACE_BACKDROP_ERROR_COPY_KEYS = Object.freeze({
  unsupported_format: 'ZEN_SPACE_BACKDROP_ERR_UNSUPPORTED_FORMAT',
  file_too_large: 'ZEN_SPACE_BACKDROP_ERR_FILE_TOO_LARGE',
  empty_file: 'ZEN_SPACE_BACKDROP_ERR_EMPTY_FILE',
  invalid_image: 'ZEN_SPACE_BACKDROP_ERR_INVALID_IMAGE',
  storage_unavailable: 'ZEN_SPACE_BACKDROP_ERR_STORAGE_UNAVAILABLE',
  storage_full: 'ZEN_SPACE_BACKDROP_ERR_STORAGE_FULL'
});

export const ZEN_SPACE_BACKDROP_FALLBACK_ERROR_COPY_KEY =
  'ZEN_SPACE_BACKDROP_ERR_INVALID_IMAGE';

const ACCEPTED_MIME = Object.freeze({
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpeg',
  'image/webp': 'webp'
});

const ACCEPTED_EXT = Object.freeze({
  png: 'png',
  jpg: 'jpeg',
  jpeg: 'jpeg',
  webp: 'webp'
});

/** MIME values that carry no format information; fall back to the extension. */
const GENERIC_MIME = new Set(['', 'application/octet-stream', 'binary/octet-stream']);

/**
 * @param {unknown} mode
 * @returns {boolean}
 */
export function isZenSpaceBackdropMode(mode) {
  return typeof mode === 'string' && ZEN_SPACE_BACKDROP_MODES.includes(mode);
}

/**
 * @param {unknown} mode
 * @returns {{ mode: string, src: string, titleKey: string } | null}
 */
export function getZenSpaceBackdropPreset(mode) {
  return ZEN_SPACE_BACKDROP_PRESETS.find((p) => p.mode === mode) ?? null;
}

/**
 * @param {unknown} code
 * @returns {string}
 */
export function zenSpaceBackdropErrorCopyKey(code) {
  if (typeof code === 'string' && Object.prototype.hasOwnProperty.call(ZEN_SPACE_BACKDROP_ERROR_COPY_KEYS, code)) {
    return ZEN_SPACE_BACKDROP_ERROR_COPY_KEYS[code];
  }
  return ZEN_SPACE_BACKDROP_FALLBACK_ERROR_COPY_KEY;
}

/**
 * @param {unknown} name
 * @returns {string}
 */
function extensionOf(name) {
  if (typeof name !== 'string') return '';
  const base = name.split(/[\\/]/).pop() || '';
  const dot = base.lastIndexOf('.');
  if (dot < 0 || dot === base.length - 1) return '';
  return base.slice(dot + 1).toLowerCase();
}

/**
 * Validate a user-picked file before decoding.
 * Accepts PNG / JPEG / WebP by MIME type, falling back to the filename
 * extension only when the MIME type is missing or generic.
 * @param {{ type?: unknown, name?: unknown, size?: unknown } | null | undefined} file
 * @returns {{ ok: true, format: 'png' | 'jpeg' | 'webp' } | { ok: false, errorCode: string }}
 */
export function validateZenSpaceBackdropFile(file) {
  if (!file || typeof file !== 'object') {
    return { ok: false, errorCode: ZEN_SPACE_BACKDROP_ERROR.EMPTY_FILE };
  }
  const size = Number(file.size);
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, errorCode: ZEN_SPACE_BACKDROP_ERROR.EMPTY_FILE };
  }
  if (size > ZEN_SPACE_BACKDROP_MAX_INPUT_BYTES) {
    return { ok: false, errorCode: ZEN_SPACE_BACKDROP_ERROR.FILE_TOO_LARGE };
  }
  const mime = typeof file.type === 'string' ? file.type.trim().toLowerCase() : '';
  if (!GENERIC_MIME.has(mime)) {
    const format = ACCEPTED_MIME[mime];
    if (!format) {
      return { ok: false, errorCode: ZEN_SPACE_BACKDROP_ERROR.UNSUPPORTED_FORMAT };
    }
    return { ok: true, format };
  }
  const ext = extensionOf(file.name);
  const format = ACCEPTED_EXT[ext];
  if (!format) {
    return { ok: false, errorCode: ZEN_SPACE_BACKDROP_ERROR.UNSUPPORTED_FORMAT };
  }
  return { ok: true, format };
}

/**
 * Scale (width, height) down so the longer edge is at most maxEdge.
 * Never upscales. Preserves aspect ratio.
 * @param {number} width
 * @param {number} height
 * @param {number} [maxEdge]
 * @returns {{ width: number, height: number, scale: number } | null}
 */
export function fitZenSpaceBackdropSize(width, height, maxEdge = ZEN_SPACE_BACKDROP_MAX_EDGE_PX) {
  const w = Number(width);
  const h = Number(height);
  const edge = Number(maxEdge);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  if (!Number.isFinite(edge) || edge <= 0) return null;
  const scale = Math.min(1, edge / Math.max(w, h));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
    scale
  };
}

/**
 * Normalize a stored / parsed selection. Unknown shapes fall back to preset-1.
 * @param {unknown} raw
 * @returns {{ mode: string, hasCustom: boolean, updatedAt?: number }}
 */
export function sanitizeZenSpaceBackdropSelection(raw) {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      value = null;
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { mode: ZEN_SPACE_BACKDROP_DEFAULT_MODE, hasCustom: false };
  }
  const hasCustom = value.hasCustom === true;
  let mode = isZenSpaceBackdropMode(value.mode) ? value.mode : ZEN_SPACE_BACKDROP_DEFAULT_MODE;
  if (mode === ZEN_SPACE_BACKDROP_CUSTOM_MODE && !hasCustom) {
    mode = ZEN_SPACE_BACKDROP_DEFAULT_MODE;
  }
  /** @type {{ mode: string, hasCustom: boolean, updatedAt?: number }} */
  const out = { mode, hasCustom };
  const ts = Number(value.updatedAt);
  if (Number.isFinite(ts) && ts > 0) out.updatedAt = Math.floor(ts);
  return out;
}
