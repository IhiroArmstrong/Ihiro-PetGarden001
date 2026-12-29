/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #30 K1 · Shared offline canvas → PNG export helpers.
 *
 * Extracted from `dailyZenQuote.js` (`downloadCanvasPng`) so every keepsake
 * surface can hand the same PNG to a download, to the clipboard, or to the
 * unified social share sheet. Purely local: no upload, no network, no storage.
 */

/**
 * @typedef {{
 *   createElement?: typeof document.createElement,
 *   createObjectURL?: (blob: Blob) => string,
 *   revokeObjectURL?: (url: string) => void,
 *   toBlob?: (canvas: HTMLCanvasElement, type?: string) => Promise<Blob | null>,
 *   clipboard?: { write?: (items: unknown[]) => Promise<void> },
 *   ClipboardItem?: typeof ClipboardItem
 * }} CanvasPngDeps
 */

function defaultCreateElement(deps) {
  return (
    deps.createElement ||
    (typeof document !== 'undefined'
      ? document.createElement.bind(document)
      : null)
  );
}

/**
 * Render a canvas to a PNG Blob (null when unavailable).
 * @param {HTMLCanvasElement} canvas
 * @param {CanvasPngDeps} [deps]
 * @returns {Promise<Blob | null>}
 */
export async function canvasToPngBlob(canvas, deps = {}) {
  if (!canvas) return null;
  const toBlob =
    deps.toBlob ||
    ((c, type = 'image/png') =>
      new Promise((resolve) => {
        if (typeof c.toBlob === 'function') {
          c.toBlob((b) => resolve(b), type);
        } else {
          resolve(null);
        }
      }));
  try {
    const blob = await toBlob(canvas, 'image/png');
    if (blob && typeof blob.size === 'number' ? blob.size >= 0 : Boolean(blob)) {
      if (blob instanceof Blob || typeof blob === 'object') return blob;
    }
  } catch {
    /* fall through to data URL */
  }
  try {
    if (typeof canvas.toDataURL === 'function' && typeof fetch === 'function') {
      const dataUrl = canvas.toDataURL('image/png');
      if (dataUrl && dataUrl.startsWith('data:')) {
        const comma = dataUrl.indexOf(',');
        const bin = atob(dataUrl.slice(comma + 1));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
        return new Blob([bytes], { type: 'image/png' });
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * PNG data URL for previews ('' when unavailable).
 * @param {HTMLCanvasElement | null | undefined} canvas
 * @returns {string}
 */
export function canvasToPngDataUrl(canvas) {
  try {
    if (canvas && typeof canvas.toDataURL === 'function') {
      return canvas.toDataURL('image/png') || '';
    }
  } catch {
    /* tainted canvas */
  }
  return '';
}

/**
 * Trigger a local download of a PNG Blob.
 * @param {Blob} blob
 * @param {string} filename
 * @param {CanvasPngDeps} [deps]
 * @returns {boolean}
 */
export function downloadPngBlob(blob, filename, deps = {}) {
  const createElement = defaultCreateElement(deps);
  if (!createElement || !blob) return false;
  const createObjectURL =
    deps.createObjectURL ||
    ((b) =>
      typeof URL !== 'undefined' && URL.createObjectURL
        ? URL.createObjectURL(b)
        : '');
  const revokeObjectURL =
    deps.revokeObjectURL ||
    ((url) => {
      if (typeof URL !== 'undefined' && URL.revokeObjectURL) {
        URL.revokeObjectURL(url);
      }
    });
  const url = createObjectURL(blob);
  if (!url) return false;
  const a = createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.click();
  revokeObjectURL(url);
  return true;
}

/**
 * Trigger a PNG download from a canvas (save-image v1; not social share).
 * Behaviour is identical to the original `dailyZenQuote.js` implementation,
 * which now re-exports this function.
 * @param {HTMLCanvasElement} canvas
 * @param {string} filename
 * @param {CanvasPngDeps} [deps]
 * @returns {Promise<boolean>}
 */
export async function downloadCanvasPng(canvas, filename, deps = {}) {
  const createElement = defaultCreateElement(deps);
  if (!createElement) return false;

  const toBlob =
    deps.toBlob ||
    ((c, type = 'image/png') =>
      new Promise((resolve) => {
        if (typeof c.toBlob === 'function') {
          c.toBlob((b) => resolve(b), type);
        } else {
          resolve(null);
        }
      }));

  const blob = await toBlob(canvas, 'image/png');
  if (!blob) {
    // Fallback data URL path for test doubles without toBlob
    const dataUrl =
      typeof canvas.toDataURL === 'function'
        ? canvas.toDataURL('image/png')
        : '';
    if (!dataUrl) return false;
    const a = createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.rel = 'noopener';
    a.click();
    return true;
  }

  const createObjectURL =
    deps.createObjectURL ||
    ((b) =>
      typeof URL !== 'undefined' && URL.createObjectURL
        ? URL.createObjectURL(b)
        : '');
  const revokeObjectURL =
    deps.revokeObjectURL ||
    ((url) => {
      if (typeof URL !== 'undefined' && URL.revokeObjectURL) {
        URL.revokeObjectURL(url);
      }
    });

  const url = createObjectURL(blob);
  if (!url) return false;
  const a = createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.click();
  revokeObjectURL(url);
  return true;
}

/**
 * Copy a PNG (canvas or Blob) to the system clipboard as `image/png`.
 * Returns false (never throws) when the clipboard image API is unavailable.
 * @param {HTMLCanvasElement | Blob} source
 * @param {CanvasPngDeps} [deps]
 * @returns {Promise<boolean>}
 */
export async function copyCanvasOrBlobToClipboard(source, deps = {}) {
  if (!source) return false;
  const clipboard =
    deps.clipboard ||
    (typeof navigator !== 'undefined' ? navigator.clipboard : null);
  const Item =
    deps.ClipboardItem ||
    (typeof globalThis !== 'undefined' ? globalThis.ClipboardItem : null);
  if (!clipboard || typeof clipboard.write !== 'function' || typeof Item !== 'function') {
    return false;
  }
  try {
    const blob =
      typeof Blob !== 'undefined' && source instanceof Blob
        ? source
        : await canvasToPngBlob(/** @type {HTMLCanvasElement} */ (source), deps);
    if (!blob) return false;
    await clipboard.write([new Item({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Export a canvas as `{ blob, dataUrl, canvas }` without downloading.
 * @param {HTMLCanvasElement} canvas
 * @param {CanvasPngDeps} [deps]
 */
export async function exportCanvasPng(canvas, deps = {}) {
  const blob = await canvasToPngBlob(canvas, deps);
  return { blob, dataUrl: canvasToPngDataUrl(canvas), canvas };
}
