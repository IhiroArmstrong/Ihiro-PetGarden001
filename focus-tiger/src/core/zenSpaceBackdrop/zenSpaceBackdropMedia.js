/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Zen Space backdrop client-side image processing.
 * Decodes PNG / JPEG / WebP, scales to max 1920px on the longer edge,
 * re-encodes as WebP (JPEG fallback). Browser APIs are feature-detected and
 * every step can be injected for Node tests. Never throws.
 */

import {
  ZEN_SPACE_BACKDROP_ERROR,
  ZEN_SPACE_BACKDROP_MAX_EDGE_PX,
  fitZenSpaceBackdropSize
} from './zenSpaceBackdropCatalog.js';

export const ZEN_SPACE_BACKDROP_WEBP_QUALITY = 0.86;
export const ZEN_SPACE_BACKDROP_JPEG_QUALITY = 0.88;

/**
 * @param {Blob} blob
 * @returns {Promise<{ source: CanvasImageSource, width: number, height: number, close?: () => void } | null>}
 */
async function defaultDecode(blob) {
  if (typeof globalThis.createImageBitmap === 'function') {
    const bmp = await globalThis.createImageBitmap(blob);
    return {
      source: bmp,
      width: bmp.width,
      height: bmp.height,
      close: () => {
        try {
          bmp.close?.();
        } catch {
          // ignore
        }
      }
    };
  }
  const urlApi = globalThis.URL;
  if (
    typeof globalThis.Image !== 'function' ||
    !urlApi ||
    typeof urlApi.createObjectURL !== 'function'
  ) {
    return null;
  }
  const url = urlApi.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new globalThis.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode_failed'));
      el.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height
    };
  } finally {
    try {
      urlApi.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }
}

/**
 * @param {number} width
 * @param {number} height
 * @returns {HTMLCanvasElement | OffscreenCanvas | null}
 */
function defaultCreateCanvas(width, height) {
  if (typeof globalThis.OffscreenCanvas === 'function') {
    try {
      return new globalThis.OffscreenCanvas(width, height);
    } catch {
      // fall through to <canvas>
    }
  }
  const doc = globalThis.document;
  if (!doc || typeof doc.createElement !== 'function') return null;
  const canvas = doc.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * @param {HTMLCanvasElement | OffscreenCanvas | any} canvas
 * @param {string} type
 * @param {number} quality
 * @returns {Promise<Blob | null>}
 */
async function defaultEncode(canvas, type, quality) {
  if (typeof canvas.convertToBlob === 'function') {
    try {
      return await canvas.convertToBlob({ type, quality });
    } catch {
      return null;
    }
  }
  if (typeof canvas.toBlob === 'function') {
    return new Promise((resolve) => {
      try {
        canvas.toBlob((blob) => resolve(blob || null), type, quality);
      } catch {
        resolve(null);
      }
    });
  }
  return null;
}

/**
 * @typedef {{
 *   decode?: (blob: Blob) => Promise<any>,
 *   createCanvas?: (width: number, height: number) => any,
 *   encode?: (canvas: any, type: string, quality: number) => Promise<Blob | null>,
 *   maxEdge?: number
 * }} ZenSpaceBackdropProcessDeps
 */

/**
 * @param {Blob} file
 * @param {ZenSpaceBackdropProcessDeps} [deps]
 * @returns {Promise<{ ok: true, blob: Blob, width: number, height: number, mime: string } | { ok: false, errorCode: string }>}
 */
export async function processZenSpaceBackdropImage(file, deps = {}) {
  const decode = deps.decode || defaultDecode;
  const createCanvas = deps.createCanvas || defaultCreateCanvas;
  const encode = deps.encode || defaultEncode;
  const maxEdge = deps.maxEdge ?? ZEN_SPACE_BACKDROP_MAX_EDGE_PX;
  let decoded = null;
  try {
    decoded = await decode(file);
    const fit = decoded
      ? fitZenSpaceBackdropSize(decoded.width, decoded.height, maxEdge)
      : null;
    if (!decoded || !decoded.source || !fit) {
      return { ok: false, errorCode: ZEN_SPACE_BACKDROP_ERROR.INVALID_IMAGE };
    }
    const canvas = createCanvas(fit.width, fit.height);
    const ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!canvas || !ctx || typeof ctx.drawImage !== 'function') {
      return { ok: false, errorCode: ZEN_SPACE_BACKDROP_ERROR.INVALID_IMAGE };
    }
    ctx.drawImage(decoded.source, 0, 0, fit.width, fit.height);
    let blob = await encode(canvas, 'image/webp', ZEN_SPACE_BACKDROP_WEBP_QUALITY);
    // Browsers without WebP encoding silently return PNG; fall back to JPEG then.
    if (!blob || blob.type !== 'image/webp') {
      const jpeg = await encode(canvas, 'image/jpeg', ZEN_SPACE_BACKDROP_JPEG_QUALITY);
      if (jpeg && jpeg.size > 0) blob = jpeg;
    }
    if (!blob || !(blob.size > 0)) {
      return { ok: false, errorCode: ZEN_SPACE_BACKDROP_ERROR.INVALID_IMAGE };
    }
    return {
      ok: true,
      blob,
      width: fit.width,
      height: fit.height,
      mime: blob.type || 'image/webp'
    };
  } catch {
    return { ok: false, errorCode: ZEN_SPACE_BACKDROP_ERROR.INVALID_IMAGE };
  } finally {
    try {
      decoded?.close?.();
    } catch {
      // ignore
    }
  }
}
