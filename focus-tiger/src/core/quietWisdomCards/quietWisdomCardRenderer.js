/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T153-K1 · Quiet Wisdom Cards.
 *
 * Purely local, offline renderer. The only quote on a card is the user's own
 * words. No practice metrics, no storage, no network. Brand footer is opt-in.
 */

import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';
import { downloadCanvasPng, exportCanvasPng } from '../socialShare/canvasPngExport.js';
import {
  INSTAGRAM_4X5_HEIGHT,
  INSTAGRAM_4X5_WIDTH,
  SOCIAL_SHARE_FOOTER_TEXT
} from '../socialShare/instagram4x5Composer.js';

export const QUIET_WISDOM_ASPECT_RATIOS = Object.freeze({
  '4:5': Object.freeze({ width: INSTAGRAM_4X5_WIDTH, height: INSTAGRAM_4X5_HEIGHT }),
  '16:10': Object.freeze({ width: 2560, height: 1600 })
});

export const QUIET_WISDOM_FOOTER_TEXT = SOCIAL_SHARE_FOOTER_TEXT;

const SERIF =
  'Georgia, "Iowan Old Style", "Songti SC", "Hiragino Mincho ProN", "Noto Serif CJK JP", "Noto Serif", serif';
const SANS = 'system-ui, -apple-system, "Hiragino Sans", "PingFang SC", sans-serif';

/** @param {{ text?: string, aspectRatio?: string, includeFooter?: boolean, checkCrisis?: (o: { text: string }) => boolean }} [opts] */
export function buildQuietWisdomCardSpec(opts = {}) {
  const raw = opts?.text;
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text) return { ok: false, reason: 'empty_text' };
  try {
    if (isInnerMirrorCrisis({ text })) return { ok: false, reason: 'crisis_blocked' };
    // An additional check may only restrict further; it can never bypass the shared guard.
    if (opts.checkCrisis && opts.checkCrisis({ text: raw })) {
      return { ok: false, reason: 'crisis_blocked' };
    }
  } catch {
    return { ok: false, reason: 'crisis_blocked' };
  }
  const aspectRatio = opts.aspectRatio ?? '4:5';
  if (
    typeof aspectRatio !== 'string' ||
    !Object.prototype.hasOwnProperty.call(QUIET_WISDOM_ASPECT_RATIOS, aspectRatio)
  ) {
    return { ok: false, reason: 'invalid_aspect_ratio' };
  }
  const size = QUIET_WISDOM_ASPECT_RATIOS[/** @type {'4:5' | '16:10'} */ (aspectRatio)];
  return {
    ok: true,
    spec: Object.freeze({
      text,
      aspectRatio,
      width: size.width,
      height: size.height,
      includeFooter: opts.includeFooter === true,
      footerText: opts.includeFooter === true ? QUIET_WISDOM_FOOTER_TEXT : null
    })
  };
}

/**
 * @param {{ aspectRatio?: string, date?: Date | string | number }} [opts]
 * @returns {string}
 */
export function buildQuietWisdomFilename(opts = {}) {
  const ratio = opts?.aspectRatio === '16:10' ? '16x10' : '4x5';
  let d = opts?.date == null ? new Date() : new Date(opts.date);
  if (Number.isNaN(d.getTime())) d = new Date();
  const ymd =
    String(d.getFullYear()).padStart(4, '0') +
    String(d.getMonth() + 1).padStart(2, '0') +
    String(d.getDate()).padStart(2, '0');
  return `samatia-quiet-wisdom-${ratio}-${ymd}.png`;
}

/** @param {string} value @returns {string[]} */
function graphemes(value) {
  const Seg = /** @type {any} */ (Intl).Segmenter;
  if (typeof Seg === 'function') {
    return Array.from(
      new Seg(undefined, { granularity: 'grapheme' }).segment(value),
      (/** @type {any} */ part) => part.segment
    );
  }
  return Array.from(value);
}

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff00-\uffef]/u;
const NO_LINE_START = /^[、。，．！？：；）］｝」』】〉》〕ーぁぃぅぇぉっゃゅょァィゥェォッャュョ,.!?;:)]$/u;

/** @param {any} ctx @param {string} value */
function measure(ctx, value) {
  if (typeof ctx.measureText === 'function') return ctx.measureText(value).width;
  let width = 0;
  const size = Number((/(\d+(?:\.\d+)?)px/.exec(ctx.font || '') || [0, 32])[1]);
  for (const ch of graphemes(value)) width += CJK.test(ch) ? size : size * 0.55;
  return width;
}

/** @param {string} text */
function prepareParagraphs(text) {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((paragraph) => {
      /** @type {string[]} */
      const tokens = [];
      let word = '';
      const flush = () => {
        if (word) tokens.push(word);
        word = '';
      };
      for (const ch of graphemes(paragraph)) {
        if (/\s/u.test(ch)) {
          flush();
          if (tokens[tokens.length - 1] !== ' ') tokens.push(' ');
        } else if (CJK.test(ch) || /\p{Extended_Pictographic}/u.test(ch)) {
          flush();
          tokens.push(ch);
        } else {
          word += ch;
        }
      }
      flush();
      return tokens;
    });
}

/**
 * @param {any} ctx
 * @param {string[][]} paragraphs
 * @param {number} maxWidth
 * @param {number} maxLines
 */
function wrap(ctx, paragraphs, maxWidth, maxLines) {
  /** @type {string[]} */
  const lines = [];
  for (const tokens of paragraphs) {
    let line = '';
    for (const token of tokens) {
      if (token === ' ') {
        if (line && !line.endsWith(' ')) line += ' ';
        continue;
      }
      if (measure(ctx, (line + token).trimEnd()) <= maxWidth) {
        line += token;
        continue;
      }
      if (line.trim() && NO_LINE_START.test(token) && measure(ctx, line + token) <= maxWidth * 1.06) {
        line += token;
        continue;
      }
      if (line.trim()) {
        lines.push(line.trimEnd());
        line = '';
      }
      if (measure(ctx, token) <= maxWidth) {
        line = token;
      } else {
        for (const ch of graphemes(token)) {
          if (line && measure(ctx, line + ch) > maxWidth) {
            lines.push(line);
            line = '';
            if (lines.length > maxLines) return null;
          }
          line += ch;
        }
      }
      if (lines.length > maxLines) return null;
    }
    lines.push(line.trimEnd());
    if (lines.length > maxLines) return null;
  }
  return lines;
}

/** @param {any} ctx @param {any} spec */
function layoutText(ctx, spec) {
  const W = spec.width;
  const H = spec.height;
  const wide = spec.aspectRatio === '16:10';
  const u = wide ? H / 1200 : W / 1080;
  const maxWidth = wide ? W * 0.72 : W - 220 * u;
  const top = (wide ? 150 : 190) * u;
  const bottom = H - (wide ? 330 : 400) * u;
  const maxHeight = bottom - top;
  const maxSize = Math.round((wide ? 76 : 78) * u);
  const minSize = Math.round(24 * u);
  if (spec.text.length > 6000) return null;
  const paragraphs = prepareParagraphs(spec.text);

  /** @param {number} size */
  const attempt = (size) => {
    ctx.font = `400 ${size}px ${SERIF}`;
    const lineHeight = Math.round(size * 1.48);
    const maxLines = Math.floor(maxHeight / lineHeight);
    const lines = wrap(ctx, paragraphs, maxWidth, maxLines);
    if (!lines || lines.length * lineHeight > maxHeight) return null;
    return { lines, fontSize: size, lineHeight, centerY: (top + bottom) / 2 };
  };

  const largest = attempt(maxSize);
  if (largest) return largest;
  const smallest = attempt(minSize);
  if (!smallest) return null;
  let lo = minSize;
  let hi = maxSize - 1;
  let best = smallest;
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
  return best;
}

/** Small seated tiger cub, drawn entirely with offline vector paths. */
/** @param {any} ctx @param {number} x @param {number} y @param {number} scale */
function drawYin(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.fillStyle = 'rgba(222, 190, 143, 0.22)';
  ctx.beginPath();
  ctx.arc(0, -4, 76, 0, Math.PI * 2);
  ctx.fill();

  const fur = '#c8995d';
  const ink = '#80603e';

  // Curled tail
  ctx.strokeStyle = fur;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(25, 43);
  ctx.bezierCurveTo(66, 55, 72, 25, 57, 12);
  ctx.stroke();

  // Body
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(0, 27, 32, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6e8cd';
  ctx.beginPath();
  ctx.ellipse(0, 33, 17, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  for (const side of [-1, 1]) {
    ctx.fillStyle = fur;
    ctx.beginPath();
    ctx.moveTo(side * 42, -23);
    ctx.quadraticCurveTo(side * 47, -65, side * 13, -45);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#efd3b0';
    ctx.beginPath();
    ctx.moveTo(side * 36, -33);
    ctx.quadraticCurveTo(side * 38, -53, side * 21, -42);
    ctx.closePath();
    ctx.fill();
  }

  // Head
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(0, -20, 46, 35, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft muzzle
  ctx.fillStyle = '#f8ecd5';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 11, -8, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.6;
  // Forehead and cheek stripes
  ctx.beginPath();
  ctx.moveTo(0, -53);
  ctx.lineTo(0, -41);
  ctx.moveTo(-13, -50);
  ctx.lineTo(-10, -42);
  ctx.moveTo(13, -50);
  ctx.lineTo(10, -42);
  for (const side of [-1, 1]) {
    ctx.moveTo(side * 44, -25);
    ctx.lineTo(side * 33, -23);
    ctx.moveTo(side * 42, -14);
    ctx.lineTo(side * 33, -15);
    ctx.moveTo(side * 30, 28);
    ctx.lineTo(side * 21, 30);
    ctx.moveTo(side * 28, 40);
    ctx.lineTo(side * 20, 40);
  }
  // Closed, restful eyes
  ctx.lineWidth = 3;
  ctx.moveTo(-27, -25);
  ctx.quadraticCurveTo(-19, -17, -11, -25);
  ctx.moveTo(11, -25);
  ctx.quadraticCurveTo(19, -17, 27, -25);
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(-5, -13);
  ctx.lineTo(5, -13);
  ctx.quadraticCurveTo(0, -5, -5, -13);
  ctx.fill();

  // Paws
  ctx.fillStyle = '#d5aa70';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 17, 57, 15, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** @param {any} ctx @param {number} x @param {number} y @param {number} u */
function drawSeal(ctx, x, y, u) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.035);
  ctx.scale(u, u);
  ctx.fillStyle = '#B83B2A';
  ctx.fillRect(-62, -29, 124, 58);
  ctx.strokeStyle = 'rgba(255, 250, 238, 0.86)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-56, -23, 112, 46);
  ctx.fillStyle = '#fffaf0';
  ctx.font = `600 23px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Samatia', 0, 1, 104);
  ctx.restore();
}

/** @param {any} ctx @param {any} spec @param {any} layout */
function paint(ctx, spec, layout) {
  const W = spec.width;
  const H = spec.height;
  const wide = spec.aspectRatio === '16:10';
  const u = wide ? H / 1200 : W / 1080;

  ctx.fillStyle = '#f7f0e3';
  ctx.fillRect(0, 0, W, H);
  if (typeof ctx.createLinearGradient === 'function') {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#fcf7ec');
    g.addColorStop(0.52, '#f6eedf');
    g.addColorStop(1, '#efe2cb');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (typeof ctx.createRadialGradient === 'function') {
    const glow = ctx.createRadialGradient(W * 0.46, H * 0.36, 20, W * 0.46, H * 0.36, Math.max(W, H) * 0.65);
    glow.addColorStop(0, 'rgba(255, 253, 245, 0.72)');
    glow.addColorStop(1, 'rgba(255, 253, 245, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  // Deterministic paper grain keeps previews and exports identical.
  let seed = 153;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  ctx.fillStyle = 'rgba(139, 111, 76, 0.065)';
  for (let i = 0; i < 1100; i += 1) {
    const x = random() * W;
    const y = random() * H;
    ctx.fillRect(x, y, (0.8 + random() * 2.2) * u, (0.6 + random() * 1.2) * u);
  }

  ctx.strokeStyle = 'rgba(151, 120, 82, 0.32)';
  ctx.lineWidth = 1.5 * u;
  ctx.strokeRect(40 * u, 40 * u, W - 80 * u, H - 80 * u);
  ctx.strokeStyle = 'rgba(151, 120, 82, 0.16)';
  ctx.lineWidth = 1 * u;
  ctx.strokeRect(51 * u, 51 * u, W - 102 * u, H - 102 * u);

  ctx.fillStyle = '#493827';
  ctx.font = `400 ${layout.fontSize}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const startY = layout.centerY - ((layout.lines.length - 1) * layout.lineHeight) / 2;
  layout.lines.forEach((/** @type {string} */ line, /** @type {number} */ i) => {
    ctx.fillText(line, W / 2, startY + i * layout.lineHeight);
  });

  // Thin decorative divider above the lower motif.
  const dividerY = H - (wide ? 300 : 350) * u;
  ctx.fillStyle = 'rgba(151, 120, 82, 0.35)';
  ctx.fillRect(W / 2 - 36 * u, dividerY, 72 * u, 1.4 * u);

  drawYin(ctx, W / 2, H - (wide ? 188 : 220) * u, (wide ? 1.0 : 1.12) * u);

  drawSeal(ctx, W - (wide ? 190 : 170) * u, H - (wide ? 165 : 185) * u, u);

  if (spec.includeFooter === true) {
    ctx.fillStyle = 'rgba(92, 67, 48, 0.72)';
    ctx.font = `400 ${Math.round(22 * u)}px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(QUIET_WISDOM_FOOTER_TEXT, W / 2, H - 82 * u);
  }
}

/**
 * Render into the supplied canvas or a newly created one.
 * @param {Parameters<typeof buildQuietWisdomCardSpec>[0] & {
 *   canvas?: HTMLCanvasElement | any,
 *   createElement?: (tag: string) => any
 * }} [opts]
 * @returns {any}
 */
export function renderQuietWisdomCard(opts = {}) {
  const built = buildQuietWisdomCardSpec(opts);
  const clearExisting = () => {
    if (opts?.canvas) {
      try {
        const c = opts.canvas.getContext?.('2d');
        c?.clearRect?.(0, 0, opts.canvas.width, opts.canvas.height);
      } catch {
        /* ignore */
      }
    }
  };
  if (!built.ok || !built.spec) {
    clearExisting();
    return built;
  }
  const spec = built.spec;
  try {
    const createElement =
      opts.createElement ||
      (typeof document !== 'undefined' ? document.createElement.bind(document) : null);
    const canvas = opts.canvas || (createElement ? createElement('canvas') : null);
    if (!canvas) return { ok: false, reason: 'canvas_unavailable' };
    const ctx = canvas.getContext?.('2d');
    if (!ctx) return { ok: false, reason: 'canvas_unavailable' };
    const layout = layoutText(ctx, spec);
    if (!layout) {
      ctx.clearRect?.(0, 0, canvas.width, canvas.height);
      return { ok: false, reason: 'text_too_long' };
    }
    canvas.width = spec.width;
    canvas.height = spec.height;
    ctx.clearRect?.(0, 0, spec.width, spec.height);
    ctx.save();
    try {
      paint(ctx, spec, layout);
    } finally {
      ctx.restore();
    }
    return { ok: true, canvas, spec, layout };
  } catch {
    clearExisting();
    return { ok: false, reason: 'render_failed' };
  }
}

/**
 * Encode a freshly rendered HD PNG without downloading.
 * @param {Parameters<typeof renderQuietWisdomCard>[0] & {
 *   date?: Date | string | number,
 *   deps?: import('../socialShare/canvasPngExport.js').CanvasPngDeps
 * }} [opts]
 */
export async function exportQuietWisdomCardPng(opts = {}) {
  const rendered = renderQuietWisdomCard({ ...opts, canvas: undefined });
  if (!rendered.ok) return rendered;
  try {
    const png = await exportCanvasPng(rendered.canvas, opts.deps || {});
    if (!png.blob) return { ok: false, reason: 'export_failed' };
    return {
      ok: true,
      ...png,
      spec: rendered.spec,
      filename: buildQuietWisdomFilename({
        aspectRatio: rendered.spec.aspectRatio,
        date: opts.date
      })
    };
  } catch {
    return { ok: false, reason: 'export_failed' };
  }
}

/**
 * Save a freshly rendered HD PNG locally.
 * @param {Parameters<typeof exportQuietWisdomCardPng>[0]} [opts]
 */
export async function downloadQuietWisdomCardPng(opts = {}) {
  const rendered = renderQuietWisdomCard({ ...opts, canvas: undefined });
  if (!rendered.ok) return rendered;
  const filename = buildQuietWisdomFilename({
    aspectRatio: rendered.spec.aspectRatio,
    date: opts.date
  });
  try {
    const downloaded = await downloadCanvasPng(rendered.canvas, filename, opts.deps || {});
    if (!downloaded) return { ok: false, reason: 'export_failed' };
    return { ok: true, downloaded: true, filename, canvas: rendered.canvas, spec: rendered.spec };
  } catch {
    return { ok: false, reason: 'export_failed' };
  }
}
