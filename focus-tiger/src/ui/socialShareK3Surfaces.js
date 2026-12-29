/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #30 K3 · Share-card builders for the second batch of social share surfaces:
 * A Quiet Line, Digital Wallpapers, Quiet Room Postcard, Art Collection chosen
 * piece card (public preview only) and Custom Ritual share links.
 *
 * Every builder returns a canvas for `openSocialShareSheet({ renderCanvas })`
 * and draws the brand footer ONLY when `includeFooter === true` (default OFF).
 * Nothing here uploads, persists, or touches paid HD artwork bytes.
 */

import { SOCIAL_SHARE_FOOTER_TEXT } from '../core/socialShare/instagram4x5Composer.js';
import {
  loadQuietLineBackdropImage,
  pickDailyZenQuoteBackdropSrc,
  renderDailyZenQuoteCanvas,
  resolveDailyZenQuote
} from '../core/dailyZenQuote.js';
import { resolveBrandYinWaySeal } from '../core/brandYinWaySeal.js';
import { findDigitalWallpaperById } from '../core/digitalWallpapersCatalog.js';
import {
  ART_CHOSEN_PIECE_CARD,
  artChosenPieceCardLines,
  loadArtChosenPieceImage,
  paintArtChosenPieceCard
} from '../core/artChosenPieceCard.js';
import { buildQuietRoomPostcardCanvas } from './quietRoomPostcardExport.js';
import { CUSTOM_RITUAL_PUBLIC_SHARE_PAGE_URL } from '../core/customRitual/customRitualShareClient.js';
import { t as translate, getLocale } from '../locales/i18n.js';
import slice from '../locales/slices/social-share-k3.json' with { type: 'json' };

export const SOCIAL_SHARE_K3_WALLPAPER_CARD = Object.freeze({
  width: 1080,
  height: 1350,
  paper: '#f4eee3'
});

export const SOCIAL_SHARE_K3_RITUAL_CARD = Object.freeze({
  width: 1080,
  height: 1350,
  paper: '#f4eee3',
  ink: '#3b2a1c',
  inkMuted: 'rgba(92,67,48,0.88)',
  padX: 96
});

function langOf(locale) {
  const tag = String(locale || 'en').toLowerCase();
  return tag.startsWith('ja') ? 'ja' : tag.startsWith('zh') ? 'zh' : 'en';
}

/** Read a K3 slice string (direct slice import; no frozen JSON / index change). */
export function socialShareK3Text(key, locale) {
  let loc = locale;
  if (!loc) {
    try {
      loc = getLocale();
    } catch {
      loc = 'en';
    }
  }
  const table = slice[langOf(loc)] || slice.en;
  return table[key] ?? slice.en[key] ?? '';
}

function makeCanvas(createElement, width, height) {
  const create =
    createElement ||
    (typeof document !== 'undefined' ? document.createElement.bind(document) : null);
  if (!create) return null;
  const canvas = create('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * Draw the opt-in brand footer near the bottom edge. No-op unless opted in.
 * @param {HTMLCanvasElement} canvas
 * @param {boolean} includeFooter
 */
export function drawSocialShareK3Footer(canvas, includeFooter) {
  if (includeFooter !== true || !canvas) return canvas;
  try {
    const ctx = canvas.getContext?.('2d');
    if (!ctx) return canvas;
    const w = Number(canvas.width) || 0;
    const h = Number(canvas.height) || 0;
    const size = Math.max(18, Math.round(w * 0.022));
    ctx.save?.();
    ctx.font = `400 ${size}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = 'rgba(92, 67, 48, 0.62)';
    ctx.textAlign = 'center';
    ctx.fillText(SOCIAL_SHARE_FOOTER_TEXT, w / 2, h - Math.round(size * 0.9));
    ctx.restore?.();
  } catch {
    /* footer is decorative */
  }
  return canvas;
}

export function quietLineShareFilename(dateKey) {
  return `samatia-quiet-line-${String(dateKey || '').trim() || 'today'}.png`;
}

export function wallpaperShareFilename(id) {
  return `samatia-wallpaper-${String(id || '').trim() || 'still'}.png`;
}

export function artChosenPieceShareFilename(sheetId) {
  return `samatia-art-piece-${String(sheetId || '').trim() || 'piece'}.png`;
}

export const QUIET_ROOM_POSTCARD_SHARE_FILENAME = 'samatia-quiet-room-postcard.png';
export const CUSTOM_RITUAL_SHARE_CARD_FILENAME = 'samatia-practice-share.png';

/**
 * A Quiet Line share card: same composition as Save image.
 * @param {{ includeFooter?: boolean } & Record<string, any>} [opts]
 */
export async function buildQuietLineShareCanvas(opts = {}) {
  const resolved = resolveDailyZenQuote(opts);
  const read = opts.t || translate;
  const backdropSrc = pickDailyZenQuoteBackdropSrc(resolved.dateKey);
  let image = opts.backdropImage || null;
  if (!image && backdropSrc) {
    image = await loadQuietLineBackdropImage(backdropSrc, opts);
  }
  const canvas = renderDailyZenQuoteCanvas({
    quoteText: resolved.text,
    title: read('DAILY_ZEN_QUOTE_CARD_TITLE'),
    footer: resolveBrandYinWaySeal({ t: read }),
    dateKey: resolved.dateKey,
    locale: resolved.locale,
    backdropImage: image,
    createElement: opts.createElement
  });
  return drawSocialShareK3Footer(canvas, opts.includeFooter === true);
}

/**
 * Wallpaper share card: the still fitted (contain) on warm paper, 4:5.
 * The original full-resolution wallpaper download is untouched.
 */
export async function buildDigitalWallpaperShareCanvas(opts = {}) {
  const still = findDigitalWallpaperById(opts.id);
  if (!still) return null;
  const { width, height, paper } = SOCIAL_SHARE_K3_WALLPAPER_CARD;
  const canvas = makeCanvas(opts.createElement, width, height);
  if (!canvas) return null;
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return null;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  let image = opts.image || null;
  if (!image) image = await loadQuietLineBackdropImage(still.src, opts);
  const srcW = Number(image?.naturalWidth) || Number(image?.width) || 0;
  const srcH = Number(image?.naturalHeight) || Number(image?.height) || 0;
  if (image && srcW > 0 && srcH > 0 && typeof ctx.drawImage === 'function') {
    const pad = 48;
    const scale = Math.min((width - pad * 2) / srcW, (height - pad * 2) / srcH);
    const dw = Math.round(srcW * scale);
    const dh = Math.round(srcH * scale);
    ctx.drawImage(image, Math.round((width - dw) / 2), Math.round((height - dh) / 2), dw, dh);
  }
  return drawSocialShareK3Footer(canvas, opts.includeFooter === true);
}

/**
 * Quiet Room Postcard share card. The postcard's own subtle URL footer follows
 * the share sheet's opt-in toggle (default OFF).
 */
export async function buildQuietRoomPostcardShareCanvas(opts = {}) {
  const build = opts.buildCanvas || buildQuietRoomPostcardCanvas;
  const { includeFooter, buildCanvas, ...rest } = opts;
  const out = await build({ ...rest, includeFooterUrl: includeFooter === true });
  const canvas = out?.canvas || null;
  return canvas;
}

/**
 * Chosen piece share card. ALWAYS drawn from the public preview
 * (`previewSrc`); callers must never pass paid HD bytes here.
 */
export async function buildArtChosenPieceShareCanvas(opts = {}) {
  if (opts.owned !== true) return null;
  const sheetId = typeof opts.sheetId === 'string' ? opts.sheetId.trim() : '';
  if (!sheetId) return null;
  const canvas = makeCanvas(
    opts.createElement || (opts.createCanvas ? () => opts.createCanvas() : null),
    ART_CHOSEN_PIECE_CARD.width,
    ART_CHOSEN_PIECE_CARD.height
  );
  if (!canvas) return null;
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return null;
  const lines = artChosenPieceCardLines(opts);
  let image = opts.image || null;
  if (!image && opts.previewSrc) {
    try {
      image = await loadArtChosenPieceImage(opts.previewSrc, opts);
    } catch {
      image = null;
    }
  }
  paintArtChosenPieceCard(ctx, {
    ...lines,
    footer: resolveBrandYinWaySeal({ t: opts.t || translate }),
    image
  });
  return drawSocialShareK3Footer(canvas, opts.includeFooter === true);
}

/**
 * Public https link for posting a shared practice. Always the marketing
 * landing page, never a packaged-app (`focus-tiger://`) or dev origin.
 * Accepts a share id or any existing share URL carrying `practiceShare=`.
 */
export function publicCustomRitualShareUrl(shareIdOrUrl) {
  const raw = String(shareIdOrUrl || '').trim();
  if (!raw) return '';
  let id = raw;
  const m = raw.match(/[?&]practiceShare=([^&#\s]+)/);
  if (m) {
    try {
      id = decodeURIComponent(m[1]);
    } catch {
      id = m[1];
    }
  } else if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith('/')) {
    return '';
  }
  id = id.trim();
  if (!id) return '';
  return `${CUSTOM_RITUAL_PUBLIC_SHARE_PAGE_URL}?practiceShare=${encodeURIComponent(id)}`;
}

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  const joiner = /[\u3040-\u30ff\u3400-\u9fff]/.test(String(text || '')) ? '' : ' ';
  const units = joiner ? words : Array.from(String(text || ''));
  for (const unit of units) {
    const next = line ? line + joiner + unit : unit;
    if (ctx.measureText && ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = unit;
      if (lines.length >= maxLines) break;
    } else {
      line = next;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

/**
 * Clean ritual share card: eyebrow, practice title, step labels, public link.
 * Only the practice title / step labels the user chose to share publicly.
 */
export function buildCustomRitualShareCardCanvas(opts = {}) {
  const { width, height, paper, ink, inkMuted, padX } = SOCIAL_SHARE_K3_RITUAL_CARD;
  const canvas = makeCanvas(opts.createElement, width, height);
  if (!canvas) return null;
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return null;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = inkMuted;
  ctx.font = '500 30px system-ui, -apple-system, sans-serif';
  ctx.fillText(socialShareK3Text('SOCIAL_SHARE_K3_RITUAL_CARD_EYEBROW', opts.locale), padX, 190);

  ctx.fillStyle = ink;
  ctx.font = '600 60px "Iowan Old Style", "Palatino Linotype", Palatino, serif';
  let y = 290;
  for (const line of wrapLines(ctx, opts.title || '', width - padX * 2, 3)) {
    ctx.fillText(line, padX, y);
    y += 76;
  }

  const steps = Array.isArray(opts.stepLabels) ? opts.stepLabels.filter(Boolean) : [];
  ctx.font = '400 36px system-ui, -apple-system, sans-serif';
  y += 40;
  steps.slice(0, 6).forEach((label, i) => {
    ctx.fillStyle = inkMuted;
    ctx.fillText(String(i + 1) + '.', padX, y);
    ctx.fillStyle = ink;
    const [first] = wrapLines(ctx, String(label), width - padX * 2 - 64, 1);
    ctx.fillText(first || String(label), padX + 64, y);
    y += 60;
  });

  const url = publicCustomRitualShareUrl(opts.url || opts.shareId);
  if (url) {
    ctx.fillStyle = inkMuted;
    ctx.font = '400 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(url.replace(/^https:\/\//, ''), padX, height - 150);
  }
  return drawSocialShareK3Footer(canvas, opts.includeFooter === true);
}
