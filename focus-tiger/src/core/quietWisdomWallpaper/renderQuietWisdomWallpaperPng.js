/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T151-K2d — Quiet Wisdom static wallpaper offline PNG renderer.
 *
 * Purely local and offline: draws a calm warm rice-paper 16:10 wallpaper with
 * one quiet line and an optional attribution. No storage, no network, no UI
 * imports. Output PNG bytes follow the #2891 wallpaper store contract
 * (PNG signature, valid chunks, at most 16 MiB) and carry no metadata chunks.
 * When no canvas is available the renderer returns a gentle failure instead
 * of throwing.
 */

/** #2891 wallpaper store byte cap. */
export const QUIET_WISDOM_WALLPAPER_MAX_BYTES = 16 * 1024 * 1024;

export const QUIET_WISDOM_WALLPAPER_DEFAULT_WIDTH = 2560;
export const QUIET_WISDOM_WALLPAPER_DEFAULT_HEIGHT = 1600;

/**
 * Dimension bounds for a 16:10 wallpaper. #2891 only requires positive PNG
 * dimensions; these practical bounds keep the canvas allocatable and the PNG
 * comfortably under the 16 MiB cap.
 */
export const QUIET_WISDOM_WALLPAPER_MIN_WIDTH = 640;
export const QUIET_WISDOM_WALLPAPER_MAX_WIDTH = 7680;

export const QUIET_WISDOM_WALLPAPER_PALETTES = Object.freeze({
  'warm-rice': Object.freeze({
    stops: Object.freeze(['#fffaf1', '#f8efdc', '#f2e5cc']),
    ink: '#3a2f26',
    muted: '#6a5644',
    accent: 'rgba(165, 130, 46, 0.55)',
    grain: 'rgba(139, 111, 76, 0.06)',
    vignette: 'rgba(150, 116, 70, 0.10)'
  }),
  'morning-mist': Object.freeze({
    stops: Object.freeze(['#fbf8f3', '#f1ebe2', '#e7dfd3']),
    ink: '#3d342c',
    muted: '#6d5f52',
    accent: 'rgba(150, 128, 96, 0.5)',
    grain: 'rgba(120, 108, 92, 0.055)',
    vignette: 'rgba(120, 106, 88, 0.09)'
  }),
  'soft-parchment': Object.freeze({
    stops: Object.freeze(['#f9f1e1', '#f1e3c9', '#e8d6b6']),
    ink: '#3a2f26',
    muted: '#6a5644',
    accent: 'rgba(165, 130, 46, 0.62)',
    grain: 'rgba(139, 104, 60, 0.07)',
    vignette: 'rgba(146, 106, 56, 0.12)'
  })
});

/** Horizontal inset as a share of the wallpaper width (matches the K2c card presets). */
export const QUIET_WISDOM_WALLPAPER_MARGINS = Object.freeze({
  generous: 0.16,
  balanced: 0.11,
  compact: 0.07
});

export const QUIET_WISDOM_WALLPAPER_DEFAULT_PALETTE = 'warm-rice';
export const QUIET_WISDOM_WALLPAPER_DEFAULT_MARGIN = 'balanced';

const MAX_QUOTE_LENGTH = 280;
const MAX_ATTRIBUTION_LENGTH = 80;

const SERIF =
  'Georgia, "Iowan Old Style", "Songti SC", "Hiragino Mincho ProN", "Noto Serif CJK JP", "Noto Serif", serif';
const SANS = 'system-ui, -apple-system, "Hiragino Sans", "PingFang SC", sans-serif';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const DATA_URL_PREFIX = 'data:image/png;base64,';
/** Chunks needed to display the image. Everything else (text, EXIF, time) is dropped. */
const KEPT_CHUNKS = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS']);

/** @param {string} reason */
function fail(reason) {
  return Object.freeze({ ok: false, reason });
}

/** @param {any} value @param {Record<string, any>} table @param {string} fallback */
function pickPreset(value, table, fallback) {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(table, value) ? value : fallback;
}

/**
 * Resolve a 16:10 size. Invalid input falls back to 2560×1600; sizes outside
 * the bounds are clamped while keeping 16:10.
 * @param {any} width
 * @param {any} height
 */
export function resolveQuietWisdomWallpaperSize(width, height) {
  const wGiven = width !== undefined && width !== null;
  const hGiven = height !== undefined && height !== null;
  let w = QUIET_WISDOM_WALLPAPER_DEFAULT_WIDTH;
  if (wGiven || hGiven) {
    const wNum = wGiven ? Number(width) : NaN;
    const hNum = hGiven ? Number(height) : NaN;
    const wOk = wGiven && Number.isFinite(wNum) && wNum > 0;
    const hOk = hGiven && Number.isFinite(hNum) && hNum > 0;
    if (wGiven && hGiven) {
      if (wOk && hOk && Math.abs(wNum / hNum - 1.6) <= 0.01) w = wNum;
    } else if (wGiven) {
      if (wOk) w = wNum;
    } else if (hOk) {
      w = hNum * 1.6;
    }
  }
  w = Math.round(w / 16) * 16;
  w = Math.min(QUIET_WISDOM_WALLPAPER_MAX_WIDTH, Math.max(QUIET_WISDOM_WALLPAPER_MIN_WIDTH, w));
  return { width: w, height: (w / 16) * 10 };
}

/** @param {any} value @param {number} max */
function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  const text = value
    .replace(/[\t\v\f\r\u0085\u2028\u2029]/g, ' ')
    .replace(/\r?\n/g, '\n')
    .replace(/[\u0000-\u0008\u000e-\u001f\u007f-\u009f]/g, '')
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/gu, ' ').trim())
    .join('\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
  const chars = Array.from(text);
  return chars.length > max ? chars.slice(0, max).join('').trimEnd() : text;
}

/** @param {any} locale */
function normalizeLocale(locale) {
  if (typeof locale !== 'string') return 'en';
  const lower = locale.trim().toLowerCase();
  if (lower.startsWith('ja')) return 'ja';
  if (lower.startsWith('zh')) return 'zh';
  return 'en';
}

/** @param {string} value @returns {string[]} */
function graphemes(value) {
  const Seg = /** @type {any} */ (Intl).Segmenter;
  if (typeof Seg === 'function') {
    return Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(value), (/** @type {any} */ p) => p.segment);
  }
  return Array.from(value);
}

const CJK =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff00-\uffef]/u;
const NO_LINE_START =
  /^[、。，．！？：；）］｝」』】〉》〕ーぁぃぅぇぉっゃゅょァィゥェォッャュョ・,.!?;:)\]}]$/u;
const NO_LINE_END = /^[（［｛「『【〈《〔(\[{]$/u;

/** @param {any} ctx @param {string} value */
function measure(ctx, value) {
  if (ctx && typeof ctx.measureText === 'function') {
    try {
      const m = ctx.measureText(value);
      if (m && Number.isFinite(m.width)) return m.width;
    } catch {
      /* fall through to estimate */
    }
  }
  const size = Number((/(\d+(?:\.\d+)?)px/.exec((ctx && ctx.font) || '') || [0, 32])[1]) || 32;
  let width = 0;
  for (const ch of graphemes(value)) width += CJK.test(ch) ? size : size * 0.52;
  return width;
}

/**
 * Tokenize into wrap units: spaces, single CJK graphemes, and latin words.
 * @param {string} paragraph
 */
function tokenize(paragraph) {
  /** @type {string[]} */
  const tokens = [];
  let word = '';
  const flush = () => {
    if (word) tokens.push(word);
    word = '';
  };
  for (const ch of graphemes(paragraph)) {
    if (/[ \t]/u.test(ch)) {
      flush();
      if (tokens[tokens.length - 1] !== ' ') tokens.push(' ');
    } else if (CJK.test(ch)) {
      flush();
      tokens.push(ch);
    } else {
      word += ch;
    }
  }
  flush();
  return tokens;
}

/**
 * Wrap text to maxWidth. Returns null when it needs more than maxLines.
 * @param {any} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @param {number} maxLines
 * @returns {string[] | null}
 */
export function wrapQuietWisdomWallpaperText(ctx, text, maxWidth, maxLines) {
  /** @type {string[]} */
  const lines = [];
  for (const paragraph of text.split('\n')) {
    const tokens = tokenize(paragraph);
    let line = '';
    for (let i = 0; i < tokens.length; i += 1) {
      let token = tokens[i];
      if (token === ' ') {
        if (line) line += ' ';
        continue;
      }
      const candidate = line + token;
      if (!line.trim() || measure(ctx, candidate.trimEnd()) <= maxWidth) {
        line = candidate;
        continue;
      }
      // Keep closing punctuation off the start of a line, and opening brackets off the end.
      if (NO_LINE_START.test(token) && line.trim()) {
        line += token;
        continue;
      }
      let carry = '';
      const trimmed = line.trimEnd();
      const lastChars = graphemes(trimmed);
      if (lastChars.length > 1 && NO_LINE_END.test(lastChars[lastChars.length - 1])) {
        carry = lastChars[lastChars.length - 1];
        line = lastChars.slice(0, -1).join('');
      }
      lines.push(line.trim());
      if (lines.length >= maxLines) return null;
      line = carry;
      // Break an over-long latin word by grapheme.
      if (measure(ctx, token) > maxWidth && !CJK.test(token)) {
        for (const ch of graphemes(token)) {
          if (line && measure(ctx, line + ch) > maxWidth) {
            lines.push(line);
            if (lines.length >= maxLines) return null;
            line = '';
          }
          line += ch;
        }
        continue;
      }
      line += token;
    }
    lines.push(line.trim());
    if (lines.length > maxLines) return null;
  }
  return lines;
}

/**
 * @param {any} ctx
 * @param {string} quote
 * @param {number} maxWidth
 * @param {number} maxHeight
 * @param {number} unit
 */
function layoutQuote(ctx, quote, maxWidth, maxHeight, unit) {
  if (!quote) return { lines: [], fontSize: 0, lineHeight: 0 };
  const maxSize = Math.round(92 * unit);
  const minSize = Math.round(30 * unit);
  /** @param {number} size */
  const attempt = (size) => {
    ctx.font = '400 ' + size + 'px ' + SERIF;
    const lineHeight = Math.round(size * 1.5);
    const maxLines = Math.max(1, Math.floor(maxHeight / lineHeight));
    const lines = wrapQuietWisdomWallpaperText(ctx, quote, maxWidth, maxLines);
    if (!lines || lines.length * lineHeight > maxHeight) return null;
    return { lines, fontSize: size, lineHeight };
  };
  const largest = attempt(maxSize);
  if (largest) return largest;
  let lo = minSize;
  let hi = maxSize - 1;
  let best = attempt(minSize);
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const result = attempt(mid);
    if (result) {
      best = result;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (best) return best;
  // Extremely long text at minimum size: keep what fits.
  ctx.font = '400 ' + minSize + 'px ' + SERIF;
  const lineHeight = Math.round(minSize * 1.5);
  const maxLines = Math.max(1, Math.floor(maxHeight / lineHeight));
  const lines = wrapQuietWisdomWallpaperText(ctx, quote, maxWidth, Number.MAX_SAFE_INTEGER) || [];
  return { lines: lines.slice(0, maxLines), fontSize: minSize, lineHeight };
}

/** @param {any} ctx @param {number} W @param {number} H @param {any} palette @param {number} unit @param {number} inset */
function paintPaper(ctx, W, H, palette, unit, inset) {
  ctx.fillStyle = palette.stops[1];
  ctx.fillRect(0, 0, W, H);
  if (typeof ctx.createLinearGradient === 'function') {
    const g = ctx.createLinearGradient(0, 0, W * 0.35, H);
    g.addColorStop(0, palette.stops[0]);
    g.addColorStop(0.55, palette.stops[1]);
    g.addColorStop(1, palette.stops[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (typeof ctx.createRadialGradient === 'function') {
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.44, 10, W * 0.5, H * 0.44, Math.max(W, H) * 0.62);
    glow.addColorStop(0, 'rgba(255, 253, 246, 0.55)');
    glow.addColorStop(1, 'rgba(255, 253, 246, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    const vignette = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.45, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, palette.vignette);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  // Deterministic paper grain: the same input always paints the same wallpaper.
  let seed = 1514;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  ctx.fillStyle = palette.grain;
  const grains = Math.round(1400 * unit * unit);
  for (let i = 0; i < grains; i += 1) {
    ctx.fillRect(random() * W, random() * H, (0.8 + random() * 2.2) * unit, (0.6 + random() * 1.2) * unit);
  }

  // Quiet inner frame, set in from the chosen margin.
  const frame = Math.max(24 * unit, inset * 0.42);
  ctx.strokeStyle = palette.accent.replace(/[\d.]+\)$/, '0.22)');
  ctx.lineWidth = Math.max(1, 1.4 * unit);
  ctx.strokeRect(frame, frame, W - frame * 2, H - frame * 2);
}

/** Small warm seal accent: a soft rounded square with a lighter inset line. */
/** @param {any} ctx @param {number} x @param {number} y @param {number} size @param {string} color */
function paintSealAccent(ctx, x, y, size, color) {
  ctx.save();
  ctx.fillStyle = color;
  const half = size / 2;
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x - half, y - half, size, size, size * 0.18);
    ctx.fill();
  } else {
    ctx.fillRect(x - half, y - half, size, size);
  }
  ctx.strokeStyle = 'rgba(255, 250, 238, 0.8)';
  ctx.lineWidth = Math.max(1, size * 0.05);
  ctx.strokeRect(x - half * 0.68, y - half * 0.68, size * 0.68, size * 0.68);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// PNG helpers
// ---------------------------------------------------------------------------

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

/** @param {string} encoded @returns {Uint8Array | null} */
function fromBase64(encoded) {
  try {
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

/**
 * Validate PNG structure and drop metadata chunks (tEXt, zTXt, iTXt, eXIf, tIME, ...).
 * @param {Uint8Array} bytes
 * @returns {{ ok: true, bytes: Uint8Array, width: number, height: number } | { ok: false, reason: string }}
 */
export function sanitizeQuietWisdomWallpaperPng(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 57) return { ok: false, reason: 'invalid-png' };
  if (PNG_SIGNATURE.some((b, i) => bytes[i] !== b)) return { ok: false, reason: 'invalid-png' };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  /** @type {Uint8Array[]} */
  const kept = [bytes.subarray(0, 8)];
  let total = 8;
  let offset = 8;
  let index = 0;
  let hasImageData = false;
  let ended = false;
  let width = 0;
  let height = 0;
  while (offset < bytes.length) {
    if (bytes.length - offset < 12) return { ok: false, reason: 'invalid-png' };
    const length = view.getUint32(offset);
    if (length > bytes.length - offset - 12) return { ok: false, reason: 'invalid-png' };
    const dataStart = offset + 8;
    const end = dataStart + length;
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
    if (!/^[A-Za-z]{4}$/.test(type) || crc32(bytes, offset + 4, end) !== view.getUint32(end)) {
      return { ok: false, reason: 'invalid-png' };
    }
    if (index === 0) {
      if (type !== 'IHDR' || length !== 13) return { ok: false, reason: 'invalid-png' };
      width = view.getUint32(dataStart);
      height = view.getUint32(dataStart + 4);
      if (width === 0 || height === 0) return { ok: false, reason: 'invalid-png' };
    } else if (type === 'IHDR') {
      return { ok: false, reason: 'invalid-png' };
    }
    if (type === 'IDAT') hasImageData = true;
    if (type === 'IEND') {
      if (length !== 0 || end + 4 !== bytes.length || !hasImageData) return { ok: false, reason: 'invalid-png' };
      ended = true;
    }
    if (KEPT_CHUNKS.has(type)) {
      const part = bytes.subarray(offset, end + 4);
      kept.push(part);
      total += part.length;
    } else if (type[0] === type[0].toUpperCase()) {
      // Unknown critical chunk: not a PNG we can vouch for.
      return { ok: false, reason: 'invalid-png' };
    }
    offset = end + 4;
    index += 1;
    if (ended) break;
  }
  if (!ended) return { ok: false, reason: 'invalid-png' };
  if (total === bytes.length) return { ok: true, bytes, width, height };
  const out = new Uint8Array(total);
  let position = 0;
  for (const part of kept) {
    out.set(part, position);
    position += part.length;
  }
  return { ok: true, bytes: out, width, height };
}

/** @param {any} canvas @returns {Uint8Array | null} */
function readCanvasPng(canvas) {
  if (typeof canvas.toDataURL !== 'function') return null;
  const url = canvas.toDataURL('image/png');
  if (typeof url !== 'string' || !url.startsWith(DATA_URL_PREFIX)) return null;
  return fromBase64(url.slice(DATA_URL_PREFIX.length));
}

/** @param {number} width @param {number} height */
function defaultCanvasFactory(width, height) {
  if (typeof document !== 'undefined' && document && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    if (canvas) {
      canvas.width = width;
      canvas.height = height;
      return canvas;
    }
  }
  if (typeof OffscreenCanvas === 'function') {
    const canvas = new OffscreenCanvas(width, height);
    // OffscreenCanvas has no toDataURL; only use it when the PNG can be read back synchronously.
    if (typeof (/** @type {any} */ (canvas).toDataURL) === 'function') return canvas;
  }
  return null;
}

/**
 * Render a Quiet Wisdom static wallpaper PNG.
 *
 * @param {{
 *   palette?: string,
 *   margin?: string,
 *   quote?: string,
 *   attribution?: string,
 *   locale?: string,
 *   width?: number,
 *   height?: number,
 *   canvasFactory?: (width: number, height: number) => any
 * }} [options]
 * @returns {Readonly<Record<string, any>>}
 */
export function renderQuietWisdomWallpaperPng(options = {}) {
  try {
    const opts = options && typeof options === 'object' ? options : {};
    const palette = pickPreset(opts.palette, QUIET_WISDOM_WALLPAPER_PALETTES, QUIET_WISDOM_WALLPAPER_DEFAULT_PALETTE);
    const margin = pickPreset(opts.margin, QUIET_WISDOM_WALLPAPER_MARGINS, QUIET_WISDOM_WALLPAPER_DEFAULT_MARGIN);
    const locale = normalizeLocale(opts.locale);
    const quote = cleanText(opts.quote, MAX_QUOTE_LENGTH);
    const attribution = cleanText(opts.attribution, MAX_ATTRIBUTION_LENGTH).replace(/\n/g, ' ');
    const { width, height } = resolveQuietWisdomWallpaperSize(opts.width, opts.height);

    const factory = typeof opts.canvasFactory === 'function' ? opts.canvasFactory : defaultCanvasFactory;
    let canvas;
    try {
      canvas = factory(width, height);
    } catch {
      return fail(typeof opts.canvasFactory === 'function' ? 'render-failed' : 'canvas-unavailable');
    }
    if (!canvas || typeof canvas.getContext !== 'function') return fail('canvas-unavailable');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return fail('canvas-unavailable');

    const W = width;
    const H = height;
    const unit = H / 1600;
    const inset = W * QUIET_WISDOM_WALLPAPER_MARGINS[/** @type {'generous'} */ (margin)];
    const paletteSpec = QUIET_WISDOM_WALLPAPER_PALETTES[/** @type {'warm-rice'} */ (palette)];

    paintPaper(ctx, W, H, paletteSpec, unit, inset);

    const maxWidth = W - inset * 2;
    const attributionSize = Math.round(34 * unit);
    const dividerGap = Math.round(64 * unit);
    const blockBottomReserve = attribution ? attributionSize * 2 + dividerGap : dividerGap;
    const textTop = H * 0.2;
    const textBottom = H * 0.72 - blockBottomReserve * 0.4;
    const layout = layoutQuote(ctx, quote, maxWidth, textBottom - textTop, unit);

    const quoteHeight = layout.lines.length * layout.lineHeight;
    const blockHeight = quoteHeight + dividerGap + (attribution ? attributionSize * 1.6 : 0);
    // Slightly above centre keeps the line calm and leaves room for the desktop dock.
    const blockTop = H * 0.47 - blockHeight / 2;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (layout.lines.length) {
      ctx.fillStyle = paletteSpec.ink;
      ctx.font = '400 ' + layout.fontSize + 'px ' + SERIF;
      layout.lines.forEach((line, i) => {
        ctx.fillText(line, W / 2, blockTop + layout.lineHeight * (i + 0.5), maxWidth);
      });
    }

    const dividerY = blockTop + quoteHeight + dividerGap * 0.55;
    const dividerHalf = Math.round(56 * unit);
    ctx.fillStyle = paletteSpec.accent;
    ctx.fillRect(W / 2 - dividerHalf, dividerY, dividerHalf * 2 - Math.round(18 * unit), Math.max(1, 1.6 * unit));
    paintSealAccent(ctx, W / 2 + dividerHalf - Math.round(6 * unit), dividerY + Math.round(1 * unit), Math.round(14 * unit), paletteSpec.accent);

    if (attribution) {
      ctx.fillStyle = paletteSpec.muted;
      ctx.font = '400 ' + attributionSize + 'px ' + SANS;
      ctx.fillText(attribution, W / 2, dividerY + dividerGap * 0.6 + attributionSize * 0.5, maxWidth);
    }

    const raw = readCanvasPng(canvas);
    if (!raw) return fail('png-export-unavailable');
    const clean = sanitizeQuietWisdomWallpaperPng(raw);
    if (!clean.ok) return fail(clean.reason);
    if (clean.width !== W || clean.height !== H) return fail('dimension-mismatch');
    if (clean.bytes.length > QUIET_WISDOM_WALLPAPER_MAX_BYTES) return fail('png-too-large');
    const base64 = toBase64(clean.bytes);
    return Object.freeze({
      ok: true,
      dataUrl: DATA_URL_PREFIX + base64,
      base64,
      bytes: clean.bytes,
      byteLength: clean.bytes.length,
      width: W,
      height: H,
      mimeType: 'image/png',
      palette,
      margin,
      locale,
      lines: Object.freeze(layout.lines.slice())
    });
  } catch {
    return fail('render-failed');
  }
}

export default renderQuietWisdomWallpaperPng;
