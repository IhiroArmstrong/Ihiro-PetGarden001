/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Zen Space backdrop catalog: tatami day/night default + 3 room presets + 9 daytime-only
 * 0101V presets (no nightSrc; softened at evening/night by the auto night dim) + 1 custom upload slot.
 * Pure data + validation + resize math. No DOM access.
 */

/** localStorage selection key (reset whitelist, reset-only: not practice-backup export). */
export const ZEN_SPACE_BACKDROP_STORAGE_KEY = 'focus-tiger.zen-space-backdrop.v1';

/** IndexedDB database holding the compressed custom backdrop blob. */
export const ZEN_SPACE_BACKDROP_DB_NAME = 'focus-tiger-zen-space-backdrop';
export const ZEN_SPACE_BACKDROP_DB_STORE = 'custom-backdrop';
export const ZEN_SPACE_BACKDROP_RECORD_ID = 'custom-backdrop';

export const ZEN_SPACE_BACKDROP_TATAMI_MODE = 'preset-tatami';
export const ZEN_SPACE_BACKDROP_DEFAULT_MODE = ZEN_SPACE_BACKDROP_TATAMI_MODE;
export const ZEN_SPACE_BACKDROP_CUSTOM_MODE = 'custom';

export const ZEN_SPACE_BACKDROP_MODES = Object.freeze([
  'preset-tatami',
  'preset-1',
  'preset-2',
  'preset-3',
  'preset-4',
  'preset-5',
  'preset-6',
  'preset-7',
  'preset-8',
  'preset-9',
  'preset-10',
  'preset-11',
  'preset-12',
  'custom'
]);

/** @type {readonly { mode: string, src: string, daySrc: string, nightSrc: string, titleKey: string }[]} */
export const ZEN_SPACE_BACKDROP_PRESETS = Object.freeze([
  Object.freeze({
    mode: 'preset-tatami',
    src: '/images/zen-backdrops/tatami-room.webp',
    daySrc: '/images/zen-backdrops/tatami-room.webp',
    nightSrc: '/images/zen-backdrops/tatami-room-night.webp',
    groundOffsetY: 4,
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_TATAMI'
  }),
  Object.freeze({
    mode: 'preset-1',
    src: '/images/zen-backdrops/zen-room-1.webp',
    daySrc: '/images/zen-backdrops/zen-room-1.webp',
    nightSrc: '/images/zen-backdrops/zen-room-1-night.webp',
    groundOffsetY: 0,
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_1'
  }),
  Object.freeze({
    mode: 'preset-2',
    src: '/images/zen-backdrops/zen-room-2.webp',
    daySrc: '/images/zen-backdrops/zen-room-2.webp',
    nightSrc: '/images/zen-backdrops/zen-room-2-night.webp',
    groundOffsetY: -6,
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_2'
  }),
  Object.freeze({
    mode: 'preset-3',
    src: '/images/zen-backdrops/zen-room-3.webp',
    daySrc: '/images/zen-backdrops/zen-room-3.webp',
    nightSrc: '/images/zen-backdrops/zen-room-3-night.webp',
    groundOffsetY: -4,
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_3'
  }),
  Object.freeze({
    mode: 'preset-4',
    src: '/images/zen-backdrops/backdrop-0101v-01.webp',
    daySrc: '/images/zen-backdrops/backdrop-0101v-01.webp',
    groundOffsetY: 2,
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_4'
  }),
  Object.freeze({
    mode: 'preset-5',
    src: '/images/zen-backdrops/backdrop-0101v-02.webp',
    daySrc: '/images/zen-backdrops/backdrop-0101v-02.webp',
    groundOffsetY: 0,
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_5'
  }),
  Object.freeze({
    mode: 'preset-6',
    src: '/images/zen-backdrops/backdrop-0101v-03.webp',
    daySrc: '/images/zen-backdrops/backdrop-0101v-03.webp',
    groundOffsetY: -6,
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_6'
  }),
  Object.freeze({
    mode: 'preset-7',
    src: '/images/zen-backdrops/backdrop-0101v-04.webp',
    daySrc: '/images/zen-backdrops/backdrop-0101v-04.webp',
    groundOffsetY: 0,
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_7'
  }),
  Object.freeze({
    mode: 'preset-8',
    src: '/images/zen-backdrops/backdrop-0101v-05.webp',
    daySrc: '/images/zen-backdrops/backdrop-0101v-05.webp',
    groundOffsetY: -4,
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_8'
  }),
  Object.freeze({
    mode: 'preset-9',
    src: '/images/zen-backdrops/backdrop-0101v-06.webp',
    daySrc: '/images/zen-backdrops/backdrop-0101v-06.webp',
    groundOffsetY: -8,
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_9'
  }),
  Object.freeze({
    mode: 'preset-10',
    src: '/images/zen-backdrops/backdrop-0101v-07.webp',
    daySrc: '/images/zen-backdrops/backdrop-0101v-07.webp',
    groundOffsetY: 0,
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_10'
  }),
  Object.freeze({
    mode: 'preset-11',
    src: '/images/zen-backdrops/backdrop-0101v-08.webp',
    daySrc: '/images/zen-backdrops/backdrop-0101v-08.webp',
    groundOffsetY: 2,
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_11'
  }),
  Object.freeze({
    mode: 'preset-12',
    src: '/images/zen-backdrops/backdrop-0101v-09.webp',
    daySrc: '/images/zen-backdrops/backdrop-0101v-09.webp',
    groundOffsetY: -4,
    titleKey: 'ZEN_SPACE_BACKDROP_PRESET_12'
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
 * T157-K2: circadian periods that show the warm-lantern night backdrop.
 * morning / midday (and anything unknown or missing) show the daytime window-light backdrop.
 */
export const ZEN_SPACE_BACKDROP_NIGHT_PERIODS = Object.freeze(['evening', 'night']);

/**
 * T157-K2: map a circadian period to the backdrop phase.
 * @param {unknown} period 'morning' | 'midday' | 'evening' | 'night'
 * @returns {'day' | 'night'}
 */
export function resolveZenSpaceBackdropPhase(period) {
  return typeof period === 'string' && ZEN_SPACE_BACKDROP_NIGHT_PERIODS.includes(period) ? 'night' : 'day';
}

/**
 * T157-K2: daytime window-light source of a preset (same as the legacy `src`).
 * @param {unknown} mode
 * @returns {string | null}
 */
export function getZenSpaceBackdropDaySrc(mode) {
  const preset = getZenSpaceBackdropPreset(mode);
  if (!preset) return null;
  return preset.daySrc || preset.src || null;
}

/**
 * T157-K2: nighttime warm-lantern source of a preset, or null when the mode is
 * not a default preset (e.g. `custom`) or has no night variant.
 * @param {unknown} mode
 * @returns {string | null}
 */
export function getZenSpaceBackdropNightSrc(mode) {
  const preset = getZenSpaceBackdropPreset(mode);
  return preset && typeof preset.nightSrc === 'string' && preset.nightSrc ? preset.nightSrc : null;
}

/**
 * T157-K2: resolve the preset source for a circadian period.
 * Unknown modes fall back to the tatami default; unknown / missing periods fall back to day.
 * @param {unknown} mode
 * @param {unknown} period
 * @returns {string | null}
 */
export function resolveZenSpaceBackdropSrcForPeriod(mode, period) {
  const preset =
    getZenSpaceBackdropPreset(mode) || getZenSpaceBackdropPreset(ZEN_SPACE_BACKDROP_DEFAULT_MODE);
  if (!preset) return null;
  if (resolveZenSpaceBackdropPhase(period) === 'night') {
    return getZenSpaceBackdropNightSrc(preset.mode) || getZenSpaceBackdropDaySrc(preset.mode);
  }
  return getZenSpaceBackdropDaySrc(preset.mode);
}

/**
 * @param {unknown} mode
 * @returns {{ mode: string, src: string, daySrc: string, nightSrc: string, titleKey: string } | null}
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
 * Normalize a stored / parsed selection. Unknown shapes fall back to the tatami default.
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

/**
 * Grounding calibration (desktop home): default downward shift of Yin + zabuton,
 * in CSS px, applied on top of the stage layout so the cushion rests in the
 * foreground floor zone while staying clear of the Take a Moment button.
 */
export const YIN_GROUND_BASELINE_Y_PX = 40;

/** CSS custom property carrying the active backdrop's extra grounding offset (px). */
export const YIN_GROUND_OFFSET_CSS_VAR = '--ft-yin-ground-offset-y';

/** Safe range for the custom-backdrop vertical fine tune (positive = lower). */
export const YIN_CUSTOM_GROUND_OFFSET_MIN_PX = -40;
export const YIN_CUSTOM_GROUND_OFFSET_MAX_PX = 8;
export const YIN_CUSTOM_GROUND_OFFSET_DEFAULT_PX = 0;

/** Bounds for a preset's calibrated groundOffsetY. */
export const YIN_PRESET_GROUND_OFFSET_MIN_PX = -16;
export const YIN_PRESET_GROUND_OFFSET_MAX_PX = 12;

/**
 * Clamp a custom grounding offset to the safe range. Non-finite values -> 0.
 * @param {unknown} value
 * @returns {number}
 */
export function clampYinCustomGroundOffset(value) {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isFinite(n)) return YIN_CUSTOM_GROUND_OFFSET_DEFAULT_PX;
  return Math.round(Math.min(YIN_CUSTOM_GROUND_OFFSET_MAX_PX, Math.max(YIN_CUSTOM_GROUND_OFFSET_MIN_PX, n)));
}

/**
 * Extra grounding offset for a backdrop mode.
 * Presets use their calibrated groundOffsetY; custom uses the user's clamped
 * fine tune (default 0). Unknown modes fall back to the tatami default.
 * @param {unknown} mode
 * @param {unknown} [customOffset]
 * @returns {number}
 */
export function resolveYinGroundOffsetY(mode, customOffset = 0) {
  if (mode === ZEN_SPACE_BACKDROP_CUSTOM_MODE) return clampYinCustomGroundOffset(customOffset);
  const preset = getZenSpaceBackdropPreset(mode) || getZenSpaceBackdropPreset(ZEN_SPACE_BACKDROP_DEFAULT_MODE);
  const n = preset && typeof preset.groundOffsetY === 'number' ? preset.groundOffsetY : 0;
  return Math.min(YIN_PRESET_GROUND_OFFSET_MAX_PX, Math.max(YIN_PRESET_GROUND_OFFSET_MIN_PX, n));
}
