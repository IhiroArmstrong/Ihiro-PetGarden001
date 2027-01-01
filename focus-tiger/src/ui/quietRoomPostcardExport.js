/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T131 · Vermilion-seal quiet room PNG postcard.
 *
 * Renders the current Quiet Space room (T125 circadian daylight state +
 * selected backdrop scene) onto a 1600×1000 landscape canvas and saves it as
 * a PNG. Deliberately restrained: no watermark, no score / coins / stats, no
 * streak / day count / minutes, no slogan / tagline. The marks are one small
 * vermilion `samatia` seal in the lower-right corner and, since T140, an
 * optional very light `twinsology.com` footer at the lower-left (off by
 * default since #30 K1, drawn only when `includeFooterUrl === true`).
 *
 * T140: the postcard is open to every user, free tier included. This module
 * never reads entitlement / tier state and never gates the export.
 *
 * State resolution order: explicit options (deterministic tests) → live
 * backdrop DOM (#ft-zen-space-backdrop attributes + image) → stored T125
 * preference + local clock. When no scene image is available (off-DOM, image
 * not loaded, load failure) a procedural day/night room backdrop is painted.
 */

import {
  loadCustomBackdrop,
  readFollowDaylightPreference,
  readZenSpaceBackdropSelection
} from '../core/zenSpaceBackdrop/zenSpaceBackdropStore.js';
import {
  ZEN_SPACE_BACKDROP_CUSTOM_MODE,
  ZEN_SPACE_BACKDROP_DEFAULT_MODE,
  getZenSpaceBackdropPreset
} from '../core/zenSpaceBackdrop/zenSpaceBackdropCatalog.js';
import {
  CIRCADIAN_PERIODS,
  resolveCircadianPeriod
} from '../core/zenSpaceBackdrop/circadianDaylight.js';
import { downloadCanvasPng } from '../core/dailyZenQuote.js';

export const QUIET_ROOM_POSTCARD_WIDTH = 1600;
export const QUIET_ROOM_POSTCARD_HEIGHT = 1000;
export const QUIET_ROOM_POSTCARD_FILENAME = 'samatia-quiet-room-postcard.png';
export const QUIET_ROOM_SEAL_TEXT = 'samatia';
export const QUIET_ROOM_SEAL_COLOR = '#B83B2A';
export const ZEN_SPACE_BACKDROP_ELEMENT_ID = 'ft-zen-space-backdrop';
/** T140: subtle footer URL, drawn only when the footer option is on. */
export const QUIET_ROOM_POSTCARD_FOOTER_URL = 'samatia.app';

/**
 * T140/K1: footer URL is off unless explicitly turned on (default OFF).
 * @param {{ includeFooterUrl?: boolean, footerUrl?: string }} [opts]
 * @returns {string | null}
 */
export function resolveQuietRoomPostcardFooterUrl(opts = {}) {
  if (!opts || opts.includeFooterUrl !== true) return null;
  const raw = opts && typeof opts.footerUrl === 'string' ? opts.footerUrl.trim() : '';
  return raw || QUIET_ROOM_POSTCARD_FOOTER_URL;
}

/**
 * Day/night palettes per T125 period. `neutral` is used when the user turned
 * "Follow daylight" off, so the postcard shows the room without a time tint.
 */
export const QUIET_ROOM_PALETTES = Object.freeze({
  morning: Object.freeze({
    skyTop: '#f6efe0',
    skyBottom: '#e3efe6',
    glow: 'rgba(255, 236, 200, 0.55)',
    wall: '#efe6d4',
    floor: '#c9b18d',
    floorLine: 'rgba(120, 92, 60, 0.22)',
    frame: '#8a6a48',
    ink: 'rgba(70, 58, 44, 0.55)'
  }),
  midday: Object.freeze({
    skyTop: '#eef5f4',
    skyBottom: '#f7f4ea',
    glow: 'rgba(255, 255, 245, 0.6)',
    wall: '#f1ecdf',
    floor: '#d2bd9a',
    floorLine: 'rgba(120, 92, 60, 0.2)',
    frame: '#8c7050',
    ink: 'rgba(70, 58, 44, 0.5)'
  }),
  evening: Object.freeze({
    skyTop: '#e9b27a',
    skyBottom: '#c9785a',
    glow: 'rgba(255, 196, 130, 0.6)',
    wall: '#d9b48e',
    floor: '#9c7450',
    floorLine: 'rgba(70, 44, 26, 0.28)',
    frame: '#6e4a30',
    ink: 'rgba(60, 38, 24, 0.55)'
  }),
  night: Object.freeze({
    skyTop: '#141a33',
    skyBottom: '#232a4a',
    glow: 'rgba(196, 206, 240, 0.32)',
    wall: '#2b2f4a',
    floor: '#3a3450',
    floorLine: 'rgba(200, 200, 230, 0.12)',
    frame: '#4a4668',
    ink: 'rgba(220, 222, 240, 0.45)'
  }),
  neutral: Object.freeze({
    skyTop: '#f3efe6',
    skyBottom: '#f6f2e9',
    glow: 'rgba(255, 252, 245, 0.45)',
    wall: '#f0ebdf',
    floor: '#cfba98',
    floorLine: 'rgba(120, 92, 60, 0.2)',
    frame: '#8c7050',
    ink: 'rgba(70, 58, 44, 0.5)'
  })
});

function normalizePeriod(value) {
  return CIRCADIAN_PERIODS.includes(value) ? value : null;
}

function defaultDoc(opts) {
  if (opts && 'doc' in opts) return opts.doc;
  return typeof document !== 'undefined' ? document : null;
}

/**
 * Resolve the T125 daylight state and current room scene.
 *
 * @param {{
 *   period?: string,
 *   followDaylight?: boolean,
 *   sceneMode?: string,
 *   sceneImage?: CanvasImageSource | null,
 *   sceneSrc?: string | null,
 *   doc?: Document | null,
 *   storage?: Storage | null,
 *   now?: Date | number
 * }} [opts]
 * @returns {{
 *   period: 'morning' | 'midday' | 'evening' | 'night',
 *   followDaylight: boolean,
 *   paletteKey: string,
 *   sceneMode: string,
 *   sceneSrc: string | null,
 *   sceneImage: CanvasImageSource | null,
 *   source: 'options' | 'dom' | 'store'
 * }}
 */
export function resolveQuietRoomPostcardState(opts = {}) {
  const doc = defaultDoc(opts);
  let root = null;
  try {
    root = doc && typeof doc.getElementById === 'function'
      ? doc.getElementById(ZEN_SPACE_BACKDROP_ELEMENT_ID)
      : null;
  } catch {
    root = null;
  }

  let source = 'store';
  let followDaylight;
  if (typeof opts.followDaylight === 'boolean') {
    followDaylight = opts.followDaylight;
    source = 'options';
  } else {
    const attr = root?.getAttribute?.('data-follow-daylight');
    if (attr === 'true' || attr === 'false') {
      followDaylight = attr === 'true';
      source = 'dom';
    } else {
      try {
        followDaylight = 'storage' in opts
          ? readFollowDaylightPreference(opts.storage)
          : readFollowDaylightPreference();
      } catch {
        followDaylight = true;
      }
    }
  }

  let period = normalizePeriod(opts.period);
  if (period) {
    source = 'options';
  } else {
    period = normalizePeriod(root?.getAttribute?.('data-circadian-period'));
    if (period) {
      if (source !== 'options') source = 'dom';
    } else {
      period = resolveCircadianPeriod(opts.now ?? new Date());
    }
  }

  let sceneMode = typeof opts.sceneMode === 'string' ? opts.sceneMode : null;
  if (!sceneMode) {
    try {
      sceneMode = ('storage' in opts
        ? readZenSpaceBackdropSelection(opts.storage)
        : readZenSpaceBackdropSelection()
      ).mode;
    } catch {
      sceneMode = ZEN_SPACE_BACKDROP_DEFAULT_MODE;
    }
  }

  let sceneImage = opts.sceneImage ?? null;
  if (!sceneImage && root && typeof root.querySelector === 'function') {
    try {
      const img = root.querySelector('.ft-zen-space-backdrop__image');
      const ready =
        img &&
        (img.complete === undefined || img.complete === true) &&
        (Number(img.naturalWidth) || Number(img.width) || 0) > 0;
      if (ready) sceneImage = img;
    } catch {
      sceneImage = null;
    }
  }

  let sceneSrc = opts.sceneSrc ?? null;
  if (!sceneSrc && sceneMode !== ZEN_SPACE_BACKDROP_CUSTOM_MODE) {
    sceneSrc = getZenSpaceBackdropPreset(sceneMode)?.src ?? getZenSpaceBackdropPreset(ZEN_SPACE_BACKDROP_DEFAULT_MODE)?.src ?? null;
  }

  return {
    period,
    followDaylight,
    paletteKey: followDaylight ? period : 'neutral',
    sceneMode,
    sceneSrc,
    sceneImage,
    source
  };
}

function drawCover(ctx, img, w, h) {
  const iw = Number(img.naturalWidth) || Number(img.width) || 0;
  const ih = Number(img.naturalHeight) || Number(img.height) || 0;
  if (!iw || !ih) return false;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return true;
}

function paintProceduralRoom(ctx, palette, period, w, h) {
  const horizon = Math.round(h * 0.66);

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, palette.skyTop);
  sky.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon);

  // Window / opening with soft light.
  const winW = Math.round(w * 0.34);
  const winH = Math.round(horizon * 0.62);
  const winX = Math.round(w * 0.5 - winW / 2);
  const winY = Math.round(horizon * 0.16);
  ctx.fillStyle = palette.glow;
  ctx.fillRect(winX, winY, winW, winH);
  ctx.strokeStyle = palette.frame;
  ctx.lineWidth = 6;
  ctx.strokeRect(winX, winY, winW, winH);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(winX + winW / 2, winY);
  ctx.lineTo(winX + winW / 2, winY + winH);
  ctx.moveTo(winX, winY + winH / 2);
  ctx.lineTo(winX + winW, winY + winH / 2);
  ctx.stroke();

  if (period === 'night') {
    // Quiet moon in the window.
    ctx.fillStyle = 'rgba(232, 236, 250, 0.85)';
    ctx.beginPath();
    ctx.arc(winX + winW * 0.72, winY + winH * 0.3, Math.round(h * 0.035), 0, Math.PI * 2);
    ctx.fill();
  }

  // Walls left/right of the window keep the room framing.
  ctx.fillStyle = palette.wall;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(0, 0, winX - Math.round(w * 0.06), horizon);
  ctx.fillRect(winX + winW + Math.round(w * 0.06), 0, w, horizon);
  ctx.globalAlpha = 1;

  // Tatami floor.
  ctx.fillStyle = palette.floor;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.strokeStyle = palette.floorLine;
  ctx.lineWidth = 2;
  const rows = 4;
  for (let i = 1; i <= rows; i += 1) {
    const t = i / (rows + 1);
    const y = horizon + (h - horizon) * t * t * 1.15;
    if (y >= h) break;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + i * w * 0.12, horizon);
    ctx.lineTo(w / 2 + i * w * 0.26, h);
    ctx.stroke();
  }

  // Low cushion, centred, quiet.
  ctx.fillStyle = palette.ink;
  ctx.beginPath();
  ctx.ellipse(w / 2, horizon + (h - horizon) * 0.62, w * 0.09, h * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
}

function tintSceneForDaylight(ctx, paletteKey, w, h) {
  const tint = {
    morning: 'rgba(255, 226, 184, 0.16)',
    midday: null,
    evening: 'rgba(214, 122, 70, 0.24)',
    night: 'rgba(18, 24, 58, 0.46)',
    neutral: null
  }[paletteKey];
  if (!tint) return;
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h);
}

/**
 * One restrained vermilion square seal with the `samatia` mark.
 */
export function drawQuietRoomVermilionSeal(ctx, w, h) {
  const size = Math.round(h * 0.11);
  const margin = Math.round(h * 0.06);
  const x = w - margin - size;
  const y = h - margin - size;
  ctx.save?.();
  ctx.globalAlpha = 0.88;
  ctx.fillStyle = QUIET_ROOM_SEAL_COLOR;
  const r = Math.round(size * 0.08);
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, r);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, size, size);
  }
  // Thin inner border, carved-seal feel.
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = '#F8EFE3';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + size * 0.09, y + size * 0.09, size * 0.82, size * 0.82);

  ctx.globalAlpha = 0.95;
  ctx.fillStyle = '#F8EFE3';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(size * 0.2)}px "Iowan Old Style", "Palatino Linotype", Palatino, serif`;
  ctx.fillText(QUIET_ROOM_SEAL_TEXT, x + size / 2, y + size / 2);
  ctx.restore?.();
}

/**
 * T140: restrained small footer URL at the lower-left, vertically centred on
 * the seal so it reads as a quiet companion mark, never a banner.
 */
export function drawQuietRoomPostcardFooterUrl(ctx, w, h, text, paletteKey = 'neutral') {
  if (!text) return;
  const size = Math.round(h * 0.11);
  const margin = Math.round(h * 0.06);
  const sealCenterY = h - margin - size / 2;
  const night = paletteKey === 'night';
  ctx.save?.();
  ctx.globalAlpha = night ? 0.62 : 0.5;
  ctx.fillStyle = night ? '#F3EEE4' : '#4a3a28';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '400 ' + Math.max(12, Math.round(h * 0.024)) + 'px "Iowan Old Style", "Palatino Linotype", Palatino, serif';
  if ('letterSpacing' in ctx) {
    try {
      ctx.letterSpacing = '1px';
    } catch {
      /* ignore */
    }
  }
  ctx.fillText(text, margin, sealCenterY);
  ctx.restore?.();
}

function createCanvasDefault(opts) {
  if (typeof opts.createCanvas === 'function') return opts.createCanvas();
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    return document.createElement('canvas');
  }
  return null;
}

/**
 * Render the postcard onto a canvas.
 *
 * @param {Parameters<typeof resolveQuietRoomPostcardState>[0] & {
 *   canvas?: HTMLCanvasElement,
 *   createCanvas?: () => HTMLCanvasElement,
 *   width?: number,
 *   height?: number,
 *   state?: ReturnType<typeof resolveQuietRoomPostcardState>,
 *   includeFooterUrl?: boolean,
 *   footerUrl?: string
 * }} [opts]
 * @returns {{ canvas: HTMLCanvasElement | null, state: object, usedSceneImage: boolean, footerUrl?: string | null, includeFooterUrl?: boolean }}
 */
export function renderQuietRoomPostcardCanvas(opts = {}) {
  const state = opts.state ?? resolveQuietRoomPostcardState(opts);
  const canvas = opts.canvas ?? createCanvasDefault(opts);
  if (!canvas || typeof canvas.getContext !== 'function') {
    return { canvas: null, state, usedSceneImage: false };
  }
  const w = opts.width ?? QUIET_ROOM_POSTCARD_WIDTH;
  const h = opts.height ?? QUIET_ROOM_POSTCARD_HEIGHT;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { canvas: null, state, usedSceneImage: false };

  const palette = QUIET_ROOM_PALETTES[state.paletteKey] ?? QUIET_ROOM_PALETTES.neutral;
  let usedSceneImage = false;
  if (state.sceneImage) {
    try {
      usedSceneImage = drawCover(ctx, state.sceneImage, w, h);
    } catch {
      usedSceneImage = false;
    }
    if (usedSceneImage) tintSceneForDaylight(ctx, state.paletteKey, w, h);
  }
  if (!usedSceneImage) {
    paintProceduralRoom(ctx, palette, state.followDaylight ? state.period : 'midday', w, h);
  }

  drawQuietRoomVermilionSeal(ctx, w, h);
  const footerUrl = resolveQuietRoomPostcardFooterUrl(opts);
  drawQuietRoomPostcardFooterUrl(ctx, w, h, footerUrl, state.paletteKey);
  return { canvas, state, usedSceneImage, footerUrl, includeFooterUrl: footerUrl !== null };
}

async function loadSceneImage(src, opts) {
  if (!src) return null;
  if (typeof opts.loadImage === 'function') {
    try {
      return (await opts.loadImage(src)) || null;
    } catch {
      return null;
    }
  }
  const ImageCtor = opts.Image || (typeof Image !== 'undefined' ? Image : null);
  if (!ImageCtor) return null;
  return new Promise((resolve) => {
    try {
      const img = new ImageCtor();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    } catch {
      resolve(null);
    }
  });
}

async function loadCustomSceneImage(opts) {
  const loadCustomScene =
    typeof opts.loadCustomScene === 'function'
      ? opts.loadCustomScene
      : async () => {
          const row = await loadCustomBackdrop('storage' in opts ? { storage: opts.storage } : {});
          return row?.blob ?? null;
        };
  try {
    const blob = await loadCustomScene();
    if (!blob) return null;
    if (typeof opts.blobToImage === 'function') return (await opts.blobToImage(blob)) || null;
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null;
    const url = URL.createObjectURL(blob);
    try {
      return await loadSceneImage(url, opts);
    } finally {
      try {
        URL.revokeObjectURL?.(url);
      } catch {
        /* ignore */
      }
    }
  } catch {
    return null;
  }
}

/**
 * Resolve state, load the scene image when possible, and render.
 * @returns {Promise<{ canvas: HTMLCanvasElement | null, state: object, usedSceneImage: boolean }>}
 */
export async function buildQuietRoomPostcardCanvas(opts = {}) {
  const state = resolveQuietRoomPostcardState(opts);
  if (!state.sceneImage) {
    if (state.sceneMode === ZEN_SPACE_BACKDROP_CUSTOM_MODE) {
      state.sceneImage = await loadCustomSceneImage(opts);
    } else {
      state.sceneImage = await loadSceneImage(state.sceneSrc, opts);
    }
  }
  return renderQuietRoomPostcardCanvas({ ...opts, state });
}

/**
 * @returns {Promise<string>} PNG data URL, or '' when unavailable.
 */
export async function buildQuietRoomPostcardDataUrl(opts = {}) {
  try {
    const { canvas } = await buildQuietRoomPostcardCanvas(opts);
    if (!canvas || typeof canvas.toDataURL !== 'function') return '';
    return canvas.toDataURL('image/png') || '';
  } catch {
    return '';
  }
}

/**
 * Render and trigger a PNG download. Never throws.
 * @returns {Promise<{ ok: boolean, filename: string, usedSceneImage: boolean, period: string, followDaylight: boolean }>}
 */
export async function downloadQuietRoomPostcardPng(opts = {}) {
  const filename = opts.filename || QUIET_ROOM_POSTCARD_FILENAME;
  try {
    const { canvas, state, usedSceneImage } = await buildQuietRoomPostcardCanvas(opts);
    if (!canvas) {
      return { ok: false, filename, usedSceneImage: false, period: state.period, followDaylight: state.followDaylight };
    }
    const ok = await downloadCanvasPng(canvas, filename, opts);
    return { ok: ok === true, filename, usedSceneImage, period: state.period, followDaylight: state.followDaylight };
  } catch {
    return { ok: false, filename, usedSceneImage: false, period: 'midday', followDaylight: true };
  }
}

export const exportQuietRoomPostcardPng = downloadQuietRoomPostcardPng;
