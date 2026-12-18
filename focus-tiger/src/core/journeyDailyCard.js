/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Journey row → PNG daily card. Free. Not Daily Wisdom. Not a social deep link.
 * Same-day Quiet Line text wins; otherwise a short stable line for that date.
 */

import { downloadCanvasPng, readDailyZenQuotePoolV2 } from './dailyZenQuote.js';

/** Upper bound for still image loading; stalled loads export without art. */
export const IMAGE_LOAD_TIMEOUT_MS = 8000;

export const JOURNEY_DAILY_CARD_STILL =
  '/ui/tiger-badge-silver-gold-rim-sparkle.png';

/** Independent of the Daily Wisdom pool (English defaults for tests). */
export const JOURNEY_DAILY_CARD_FALLBACK_LINES = Object.freeze([
  'A quiet day, kept.',
  'Minutes sat. Nothing extra.',
  'This day stayed with Yin.',
  'One sitting, written down.'
]);

export const JOURNEY_DAILY_CARD_FALLBACK_KEYS = Object.freeze([
  'JOURNEY_DAILY_CARD_FALLBACK_0',
  'JOURNEY_DAILY_CARD_FALLBACK_1',
  'JOURNEY_DAILY_CARD_FALLBACK_2',
  'JOURNEY_DAILY_CARD_FALLBACK_3'
]);

/**
 * @param {(key: string) => string} [translate]
 * @returns {readonly string[]}
 */
export function journeyDailyCardFallbackLines(translate) {
  if (typeof translate !== 'function') return JOURNEY_DAILY_CARD_FALLBACK_LINES;
  return JOURNEY_DAILY_CARD_FALLBACK_KEYS.map((key) => {
    const text = translate(key);
    return text && text !== key ? text : JOURNEY_DAILY_CARD_FALLBACK_LINES[0];
  });
}

/**
 * @param {{ dateKey?: string, sameDayQuietLine?: string, fallbackLines?: readonly string[] }} input
 */
export function quoteForJourneyDailyCard({
  dateKey,
  sameDayQuietLine,
  fallbackLines
} = {}) {
  const line = typeof sameDayQuietLine === 'string' ? sameDayQuietLine.trim() : '';
  if (line) return line;
  const lines =
    fallbackLines && fallbackLines.length > 0
      ? fallbackLines
      : JOURNEY_DAILY_CARD_FALLBACK_LINES;
  const key = String(dateKey || '');
  let n = 0;
  for (let i = 0; i < key.length; i += 1) n = (n + key.charCodeAt(i)) % lines.length;
  return lines[n];
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} dateKey
 * @param {(key: string) => string} translate
 */
export function sameDayQuietLineText(storage, dateKey, translate) {
  const pool = readDailyZenQuotePoolV2(storage);
  if (!pool || pool.dateKey !== dateKey || !pool.key) return '';
  const text = translate(pool.key);
  if (!text || text === pool.key) return '';
  return text;
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{
 *   dateKey: string,
 *   minutes: number,
 *   quote: string,
 *   minutesLabel?: string,
 *   image?: CanvasImageSource | null
 * }} card
 */
export function paintJourneyDailyCard(ctx, card) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = '#e8dfd2';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  let textTop = 180;
  if (card.image) {
    const iw = card.image.naturalWidth || card.image.width || 420;
    const ih = card.image.naturalHeight || card.image.height || 420;
    const maxW = Math.min(w - 160, 360);
    const maxH = 340;
    const scale = Math.min(maxW / iw, maxH / ih);
    const dw = Math.max(1, iw * scale);
    const dh = Math.max(1, ih * scale);
    const y = 64;
    ctx.drawImage(card.image, (w - dw) / 2, y, dw, dh);
    textTop = y + dh + 64;
  }
  const cx = w / 2;
  ctx.fillStyle = '#2c1f14';
  ctx.font = '600 42px system-ui, sans-serif';
  ctx.fillText(String(card.dateKey || ''), cx, textTop);
  ctx.font = '400 32px system-ui, sans-serif';
  const minutesLabel =
    typeof card.minutesLabel === 'string' && card.minutesLabel.trim()
      ? card.minutesLabel
      : `${Number.isFinite(Number(card.minutes)) ? Number(card.minutes) : 0} min`;
  ctx.fillText(minutesLabel, cx, textTop + 58);
  ctx.font = '400 28px "Iowan Old Style", Palatino, serif';
  const quote = String(card.quote || '');
  const max = w - 140;
  let line = '';
  let y = textTop + 128;
  for (const word of quote.split(/\s+/)) {
    if (!word) continue;
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > max) {
      ctx.fillText(line, cx, y);
      y += 40;
      line = word;
    } else {
      line = next;
    }
  }
  if (line) ctx.fillText(line, cx, y);
  ctx.font = '400 22px system-ui, sans-serif';
  ctx.fillText('Samatia', cx, h - 70);
  ctx.textAlign = 'left';
}

/**
 * @param {{
 *   dateKey: string,
 *   minutes: number,
 *   quote: string,
 *   image?: CanvasImageSource | null,
 *   createCanvas?: () => HTMLCanvasElement,
 *   download?: typeof downloadCanvasPng
 * }} opts
 */
/**
 * @param {string} src
 * @returns {Promise<HTMLImageElement | null>}
 */
export function loadDailyCardStill(src) {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    let timer = null;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      if (timer != null) clearTimeout(timer);
      resolve(value);
    };
    // A stalled request may fire neither load nor error; never hang the export.
    timer = setTimeout(() => finish(null), IMAGE_LOAD_TIMEOUT_MS);
    try {
      const img = new Image();
      img.onload = () => finish(img);
      img.onerror = () => finish(null);
      img.src = src;
    } catch {
      finish(null);
    }
  });
}

export async function saveJourneyDailyCard(opts = {}) {
  opts = opts || {};
  const createCanvas =
    opts.createCanvas ||
    (typeof document !== 'undefined'
      ? () => document.createElement('canvas')
      : null);
  if (!createCanvas) return false;
  const canvas = createCanvas();
  canvas.width = 720;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  try {
    paintJourneyDailyCard(ctx, opts);
    const filename = journeyDailyCardFilename(opts);
    const download = opts.download || downloadCanvasPng;
    return await download(canvas, filename);
  } catch {
    // Tainted canvas / export failure: report failure so the button resets.
    return false;
  }
}

/**
 * Same calendar day can hold more than one sitting. The clock stamp keeps
 * the second download from replacing the first file.
 * @param {{ dateKey?: string, at?: string, kind?: string }} opts
 */
export function journeyDailyCardFilename(opts = {}) {
  const day = String(opts.dateKey || 'day').replace(/[^\d-]/g, '') || 'day';
  const kind = String(opts.kind || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
  const when = opts.at ? new Date(opts.at) : new Date();
  const d = Number.isNaN(when.getTime()) ? new Date() : when;
  const pad = (n, width = 2) => String(n).padStart(width, '0');
  const stamp = `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}${pad(d.getMilliseconds(), 3)}`;
  return `focus-tiger-daily-card-${day}${kind ? `-${kind}` : ''}-${stamp}.png`;
}
