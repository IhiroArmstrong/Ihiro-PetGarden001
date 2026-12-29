/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T151-K2b — renderer bridge for Quiet Wisdom wallpaper storage (#2891).
 * Sends only a validated PNG and optional safe filenames.
 */
import { isInnerMirrorCrisis, isInnerMirrorCrisisRoute } from '../innerMirror/innerMirrorCrisis.js';

export const WALLPAPER_MAX_BYTES = 16 * 1024 * 1024;
export const WALLPAPER_FILENAME_MAX_BYTES = 255;

/** @typedef {Record<string, any>} Row */

/** @param {any} value */
function isObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** @param {any} obj @param {string} key @returns {any} */
function own(obj, key) {
  return isObject(obj) && Object.hasOwn(obj, key) ? obj[key] : undefined;
}

const PRIVATE_FLAGS = [
  'containsPrivateText', 'isPrivate', 'private', 'isCrisis', 'crisis',
  'crisisSignal', 'crisisDetected', 'hasCrisisSignal', 'isJournal', 'isConfide'
];
const TAG_FIELDS = ['source', 'kind', 'type', 'category', 'origin', 'visibility', 'tags', 'labels'];
const PRIVATE_TEXT_FIELDS = [
  'journal', 'journalText', 'journalEntry', 'journalEntries', 'diary', 'diaryText',
  'confide', 'confideText', 'innerMirror', 'innerMirrorText', 'crisisText', 'privateText'
];

/** @param {string} status @param {string} [reason] */
function statusResult(status, reason) {
  /** @type {Record<string, any>} */
  const out = { ok: status === 'synced' || status === 'applied' || status === 'skipped', status };
  if (reason) out.reason = reason;
  return Object.freeze(out);
}

class BridgeStop extends Error {
  /** @param {string} status @param {string} reason */
  constructor(status, reason) {
    super(reason);
    this.status = status;
    this.reason = reason;
  }
}

/** @param {string} status @param {string} reason @returns {never} */
function stop(status, reason) {
  throw new BridgeStop(status, reason);
}

/** @param {any} value @param {number} [depth] @returns {boolean} */
function isPrivateTag(value, depth = 0) {
  if (Array.isArray(value)) {
    if (depth >= 3) return true;
    return value.some((item) => isPrivateTag(item, depth + 1));
  }
  if (typeof value !== 'string') return false;
  const tag = value.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '');
  if (tag === 'private' || tag === 'sensitive') return true;
  if (['日记', '日記', '倾诉', '危機', '危机'].some((word) => tag.includes(word))) return true;
  return ['journal', 'diary', 'confide', 'confession', 'innermirror', 'crisis'].some((word) => tag.includes(word));
}

/** @param {any} value */
function flagActive(value) {
  if (value === undefined || value === null || value === false || value === 0 || value === '') return false;
  if (typeof value === 'string' && ['false', '0', 'no', 'none'].includes(value.trim().toLowerCase())) return false;
  return true;
}

/** @param {any} value @returns {Row[]} */
function layers(value) {
  if (!isObject(value)) return [];
  const metadata = own(value, 'metadata');
  return isObject(metadata) ? [value, metadata] : [value];
}

/** @param {any} value */
function isPrivate(value) {
  return layers(value).some(
    (row) =>
      PRIVATE_FLAGS.some((key) => flagActive(own(row, key))) ||
      TAG_FIELDS.some((key) => isPrivateTag(own(row, key)))
  );
}

/** @param {string} value */
function cleanText(value) {
  return value
    .replace(/[\t\n\v\f\r\u0085\u2028\u2029]/g, ' ')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '')
    .replace(/\s+/gu, ' ')
    .trim();
}

/** @param {any} value @returns {string} */
function comparable(value) {
  return typeof value === 'string' ? cleanText(value).toLowerCase() : '';
}

/** @param {any[]} roots */
function collectPrivateTexts(roots) {
  /** @type {string[]} */
  const found = [];
  /** @param {any} value @param {number} depth */
  const visit = (value, depth) => {
    if (typeof value === 'string') {
      const c = comparable(value);
      if (c) found.push(c);
    } else if (depth < 3 && Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1);
    } else if (depth < 3 && isObject(value)) {
      for (const key of ['text', 'content', 'title']) visit(own(value, key), depth + 1);
    }
  };
  for (const root of roots) {
    for (const row of layers(root)) {
      for (const key of PRIVATE_TEXT_FIELDS) visit(own(row, key), 0);
    }
  }
  return found;
}

/** @param {string} raw @param {string} shown @param {string[]} privateTexts */
function duplicatesPrivate(raw, shown, privateTexts) {
  const original = comparable(raw);
  const displayed = shown.toLowerCase();
  return privateTexts.some(
    (secret) =>
      original.includes(secret) ||
      displayed.includes(secret) ||
      (original.length >= 12 && secret.includes(original))
  );
}

/** @type {readonly string[]} */
const REMOVED_STATUSES = [
  'draft', 'pending', 'pending_confirmation', 'awaiting_confirmation', 'unconfirmed',
  'unsaved', 'suggested', 'proposed', 'deleted', 'declined', 'rejected', 'skipped',
  'dismissed', 'conflict', 'contradicted', 'contradictory', 'crisis'
];

/** @param {any} value */
function explicitlyConfirmed(value) {
  return ['confirmed', 'userConfirmed', 'userSaved'].some((key) => own(value, key) === true);
}

/** @param {Row} value */
function unconfirmed(value) {
  for (const row of layers(value)) {
    for (const key of ['confirmed', 'userConfirmed', 'userSaved']) {
      const flag = own(row, key);
      if (flag !== undefined && flag !== true) return true;
    }
    for (const key of ['unconfirmed', 'pending', 'draft', 'isDraft', 'deleted', 'declined', 'rejected', 'skipped', 'contradicted', 'contradictory']) {
      if (flagActive(own(row, key))) return true;
    }
    const status = own(row, 'status');
    if (typeof status === 'string') {
      const normalized = status.toLowerCase().replace(/[\s-]+/g, '_');
      if (REMOVED_STATUSES.includes(normalized)) return true;
    }
    const needsConfirmation =
      flagActive(own(row, 'generated')) ||
      TAG_FIELDS.some((key) => {
        const tag = own(row, key);
        const list = Array.isArray(tag) ? tag : [tag];
        return list.some(
          (item) =>
            typeof item === 'string' &&
            ['reflection', 'observation', 'generated', 'ai', 'suggestion', 'draft', 'pending', 'unconfirmed', 'reflectioncompanionpattern'].includes(
              item.toLowerCase().replace(/[^a-z0-9]/g, '')
            )
        );
      });
    if (needsConfirmation && !explicitlyConfirmed(value)) return true;
  }
  return false;
}

/** @param {any} result */
function blockedBy(result) {
  if (result && typeof result.then === 'function') {
    Promise.resolve(result).catch(() => {});
  }
  return result !== false;
}

/**
 * Resolve safety checks. Additional checks can only restrict the shared guard.
 * @param {Row} state
 * @param {Row} options
 */
function createSafety(state, options) {
  const locale = ['en', 'ja', 'zh'].includes(own(state, 'locale')) ? own(state, 'locale') : 'en';

  /** @param {string} text */
  function checkText(text) {
    try {
      /** @type {Row} */
      const input = { text, locale };
      if (blockedBy(isInnerMirrorCrisis(/** @type {any} */ (input)))) stop('blocked', 'crisis');
      if (options.crisisChecker !== undefined) {
        if (typeof options.crisisChecker !== 'function' || blockedBy(options.crisisChecker(input))) {
          stop('blocked', 'crisis');
        }
      }
    } catch {
      stop('blocked', 'crisis');
    }
  }

  /** @param {any} value */
  function inspect(value) {
    if (typeof value === 'string') {
      checkText(value);
      const cleaned = cleanText(value);
      if (cleaned !== value) checkText(cleaned);
      const visible = cleaned.replace(/[\u200b-\u200d\u2060\ufeff]/g, '');
      if (visible !== cleaned) checkText(visible);
      return;
    }
    for (const row of layers(value)) {
      const route = own(row, 'route');
      try {
        const crisisRoute = isInnerMirrorCrisisRoute(route);
        if (blockedBy(crisisRoute)) stop('blocked', 'crisis');
        if (options.routeChecker !== undefined) {
          if (typeof options.routeChecker !== 'function' || blockedBy(options.routeChecker(route))) {
            stop('blocked', 'crisis');
          }
        }
      } catch {
        stop('blocked', 'crisis');
      }
      if (
        ['isCrisis', 'crisis', 'crisisSignal', 'crisisDetected', 'hasCrisisSignal', 'semanticCrisis'].some((key) =>
          flagActive(own(row, key))
        ) ||
        own(row, 'status') === 'crisis' ||
        own(row, 'verdict') === 'late_crisis'
      ) {
        stop('blocked', 'crisis');
      }
      for (const key of TAG_FIELDS) {
        const tag = own(row, key);
        const list = Array.isArray(tag) ? tag.flat(2) : [tag];
        if (list.some((item) => typeof item === 'string' && /crisis|危机|危機/i.test(item))) {
          stop('blocked', 'crisis');
        }
      }
      for (const key of [...PRIVATE_TEXT_FIELDS, 'originalText', 'userText']) {
        const attached = own(row, key);
        if (typeof attached === 'string') inspect(attached);
        else if (isObject(attached)) {
          for (const sub of ['text', 'content', 'title']) {
            const part = own(attached, sub);
            if (typeof part === 'string') inspect(part);
          }
        }
      }
    }
  }
  return { checkText, inspect };
}

/** @param {Row} base @param {Row} next */
function mergeOptions(base, next) {
  const merged = { ...base, ...next };
  if (Object.hasOwn(next, 'desktopShell') || Object.hasOwn(next, 'windowObj')) {
    delete merged.desktopShell;
    delete merged.windowObj;
    if (Object.hasOwn(next, 'desktopShell')) merged.desktopShell = next.desktopShell;
    if (Object.hasOwn(next, 'windowObj')) merged.windowObj = next.windowObj;
  }
  return merged;
}

/** @param {Row} options */
function target(options) {
  if (Object.hasOwn(options, 'desktopShell')) {
    return { kind: 'injected', shell: options.desktopShell, win: undefined };
  }
  if (Object.hasOwn(options, 'windowObj')) {
    return { kind: 'window', shell: options.windowObj?.desktopShell, win: options.windowObj };
  }
  if (typeof window !== 'undefined') {
    return { kind: 'global', shell: /** @type {any} */ (window).desktopShell, win: window };
  }
  return { kind: 'none', shell: undefined, win: undefined };
}

/** @param {any} error */
function fromError(error) {
  if (error instanceof BridgeStop) return statusResult(error.status, error.reason);
  return statusResult('invalid', 'invalid_state');
}

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const DATA_URL_PREFIX = 'data:image/png;base64,';
const SAFE_FILENAME = /^[\p{L}\p{N}][\p{L}\p{N} ._-]*\.png$/u;
/** @type {Record<string, number[]>} */
const VALID_DEPTHS = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
// Keep only chunks needed to render the image; discard text and other metadata.
const KEPT_CHUNKS = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB']);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/** @param {Uint8Array} bytes @param {number} start @param {number} end */
function crc32(bytes, start, end) {
  let c = 0xffffffff;
  for (let i = start; i < end; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** @param {Uint8Array} bytes */
function toBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

/** @param {any} input @returns {Uint8Array} */
function decode(input) {
  if (typeof input === 'string') {
    if (!input.startsWith(DATA_URL_PREFIX)) return stop('invalid', 'invalid_png');
    const encoded = input.slice(DATA_URL_PREFIX.length);
    if (encoded.length > 4 * Math.ceil(WALLPAPER_MAX_BYTES / 3)) return stop('invalid', 'png_too_large');
    if (!encoded || encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
      return stop('invalid', 'invalid_png');
    }
    /** @type {Uint8Array} */
    let bytes;
    try {
      const binary = atob(encoded);
      bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    } catch {
      return stop('invalid', 'invalid_png');
    }
    if (bytes.length > WALLPAPER_MAX_BYTES) return stop('invalid', 'png_too_large');
    if (toBase64(bytes) !== encoded) return stop('invalid', 'invalid_png');
    return bytes;
  }
  if (ArrayBuffer.isView(input) && Object.prototype.toString.call(input) === '[object Uint8Array]') {
    const view = /** @type {Uint8Array} */ (input);
    if (view.byteLength > WALLPAPER_MAX_BYTES) return stop('invalid', 'png_too_large');
    const copy = new Uint8Array(view.byteLength);
    copy.set(view);
    return copy;
  }
  return stop('invalid', 'invalid_png');
}

/** @param {any} input @returns {Uint8Array} */
function sanitizePng(input) {
  const bytes = decode(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 57 || SIGNATURE.some((byte, i) => bytes[i] !== byte)) {
    return stop('invalid', 'invalid_png');
  }
  /** @type {Uint8Array[]} */
  const kept = [bytes.subarray(0, 8)];
  let total = 8;
  let offset = 8;
  let index = 0;
  let hasImageData = false;
  let ended = false;

  while (offset < bytes.length) {
    if (bytes.length - offset < 12) return stop('invalid', 'invalid_png');
    const length = view.getUint32(offset);
    if (length > bytes.length - offset - 12) return stop('invalid', 'invalid_png');
    const dataStart = offset + 8;
    const end = dataStart + length;
    const type = String.fromCharCode(...bytes.subarray(offset + 4, dataStart));
    if (!/^[A-Za-z]{4}$/.test(type) || crc32(bytes, offset + 4, end) !== view.getUint32(end)) {
      return stop('invalid', 'invalid_png');
    }
    if (index === 0) {
      if (type !== 'IHDR' || length !== 13) return stop('invalid', 'invalid_png');
      const width = view.getUint32(dataStart);
      const height = view.getUint32(dataStart + 4);
      const depth = bytes[dataStart + 8];
      const color = bytes[dataStart + 9];
      if (
        width === 0 || height === 0 || width > 0x7fffffff || height > 0x7fffffff ||
        !Object.hasOwn(VALID_DEPTHS, String(color)) || !VALID_DEPTHS[color].includes(depth) ||
        bytes[dataStart + 10] !== 0 || bytes[dataStart + 11] !== 0 || bytes[dataStart + 12] > 1
      ) {
        return stop('invalid', 'invalid_png');
      }
    } else if (type === 'IHDR') {
      return stop('invalid', 'invalid_png');
    }
    if (type === 'IDAT') hasImageData = true;
    if (type === 'IEND') {
      if (length !== 0 || end + 4 !== bytes.length || !hasImageData) return stop('invalid', 'invalid_png');
      ended = true;
    }
    if (KEPT_CHUNKS.has(type)) {
      const part = bytes.subarray(offset, end + 4);
      kept.push(part);
      total += part.length;
    } else if (type[0] === type[0].toUpperCase()) {
      return stop('invalid', 'invalid_png');
    }
    offset = end + 4;
    index += 1;
    if (ended) break;
  }
  if (!ended) return stop('invalid', 'invalid_png');
  if (total === bytes.length) return bytes;
  const out = new Uint8Array(total);
  let position = 0;
  for (const part of kept) {
    out.set(part, position);
    position += part.length;
  }
  return out;
}

/** @param {any} filename */
function validFilename(filename) {
  if (
    typeof filename !== 'string' || !filename ||
    new TextEncoder().encode(filename).length > WALLPAPER_FILENAME_MAX_BYTES ||
    filename.includes('/') || filename.includes('\\') || filename.includes('..') ||
    !filename.endsWith('.png') || !SAFE_FILENAME.test(filename)
  ) {
    return false;
  }
  for (let i = 0; i < filename.length; i += 1) {
    const c = filename.charCodeAt(i);
    if (c < 32 || (c >= 127 && c <= 159)) return false;
  }
  return true;
}

/** @param {any} state @param {Row} options */
function assemble(state, options) {
  if (!isObject(state) || !isObject(options)) return stop('invalid', 'invalid_state');
  const safety = createSafety(state, options);
  safety.inspect(state);

  /** @type {Row[]} */
  const cards = [];
  for (const key of ['card', 'spec']) {
    const card = own(state, key);
    if (card !== undefined) {
      if (!isObject(card)) return stop('invalid', 'invalid_state');
      cards.push(card);
      safety.inspect(card);
    }
  }

  /** @type {string[]} */
  const texts = [];
  for (const row of [state, ...cards]) {
    for (const key of ['text', 'quote']) {
      const value = own(row, key);
      if (value === undefined) continue;
      if (typeof value !== 'string') return stop('invalid', 'invalid_text');
      safety.inspect(value);
      const cleaned = cleanText(value);
      if (cleaned) texts.push(value);
    }
  }

  const names = ['filename', 'filenameHint'].filter((key) => own(state, key) !== undefined);
  for (const key of names) {
    if (typeof own(state, key) === 'string') safety.inspect(own(state, key));
  }

  if (isPrivate(state) || cards.some(isPrivate)) return stop('blocked', 'private_content');
  if (
    !explicitlyConfirmed(state) ||
    unconfirmed(state) ||
    cards.some(unconfirmed)
  ) {
    return stop('blocked', 'unconfirmed');
  }
  if (!texts.length) return stop('invalid', 'missing_content');

  for (const key of ['aspect', 'aspectRatio']) {
    for (const row of [state, ...cards]) {
      const aspect = own(row, key);
      if (aspect !== undefined && aspect !== '4:5' && aspect !== '16:10') {
        return stop('invalid', 'invalid_aspect');
      }
    }
  }

  const privateTexts = collectPrivateTexts([state, ...cards]);
  if (texts.some((text) => duplicatesPrivate(text, cleanText(text), privateTexts))) {
    return stop('blocked', 'private_content');
  }

  /** @type {Record<string, string>} */
  const filenames = {};
  for (const key of names) {
    const name = own(state, key);
    if (!validFilename(name)) return stop('invalid', 'unsafe_filename');
    const stem = name.slice(0, -4);
    if (duplicatesPrivate(name, name, privateTexts) || duplicatesPrivate(stem, stem, privateTexts)) {
      return stop('blocked', 'private_content');
    }
    filenames[key] = name;
  }

  const data = own(state, 'data');
  const dataUrl = own(state, 'dataUrl');
  let image;
  if (data !== undefined) {
    image = sanitizePng(data);
    if (dataUrl !== undefined) {
      const other = sanitizePng(dataUrl);
      if (other.length !== image.length || other.some((byte, i) => byte !== image[i])) {
        return stop('invalid', 'conflicting_images');
      }
    }
  } else {
    image = sanitizePng(dataUrl);
  }
  return Object.freeze({ data: image, ...filenames });
}

/**
 * Build a Quiet Wisdom wallpaper payload, or null if it is unsafe or invalid.
 * Requires explicit confirmation and the text rendered into the PNG so that
 * content can be checked before it reaches the desktop.
 * @param {any} state
 * @param {{ crisisChecker?: (input: any) => boolean, routeChecker?: (route: any) => boolean }} [options]
 */
export function buildQuietWisdomWallpaperPayload(state, options = {}) {
  try {
    return assemble(state, options);
  } catch {
    return null;
  }
}

/**
 * @param {any} state
 * @param {{ desktopShell?: any, windowObj?: any, crisisChecker?: (input: any) => boolean, routeChecker?: (route: any) => boolean }} [options]
 */
export async function applyQuietWisdomWallpaper(state, options = {}) {
  /** @type {any} */
  let payload;
  /** @type {any} */
  let destination;
  try {
    payload = assemble(state, options);
  } catch (error) {
    return fromError(error);
  }
  try {
    destination = target(options);
    if (typeof destination.shell?.applyQuietWisdomWallpaper !== 'function') {
      return statusResult('unavailable', 'desktop_shell_unavailable');
    }
  } catch {
    return statusResult('failed', 'desktop_bridge_failed');
  }
  try {
    /** @type {any} */
    let result;
    if (destination.kind === 'global') {
      result = await /** @type {any} */ (window).desktopShell?.applyQuietWisdomWallpaper?.(payload);
    } else if (destination.kind === 'window') {
      result = await destination.win?.desktopShell?.applyQuietWisdomWallpaper?.(payload);
    } else {
      result = await destination.shell?.applyQuietWisdomWallpaper?.(payload);
    }
    if (result === false || (result && typeof result === 'object' && result.ok === false)) {
      return statusResult('failed', 'desktop_apply_failed');
    }
    if (result && typeof result === 'object' && result.method === 'finder_reveal') {
      return statusResult('applied', 'finder_reveal');
    }
    return statusResult('applied');
  } catch {
    return statusResult('failed', 'desktop_bridge_failed');
  }
}

/**
 * @param {{ readState?: () => any, desktopShell?: any, windowObj?: any, crisisChecker?: (input: any) => boolean, routeChecker?: (route: any) => boolean }} [config]
 */
export function createQuietWisdomWallpaperRendererBridge(config = {}) {
  const base = isObject(config) ? { ...config } : {};
  return Object.freeze({
    /** @param {any} [state] @param {Row} [overrides] */
    async apply(state, overrides = {}) {
      try {
        const options = mergeOptions(base, overrides);
        let current = state;
        if (current === undefined && typeof base.readState === 'function') {
          current = await base.readState();
        }
        return await applyQuietWisdomWallpaper(current, options);
      } catch {
        return statusResult('failed', 'state_read_failed');
      }
    }
  });
}
