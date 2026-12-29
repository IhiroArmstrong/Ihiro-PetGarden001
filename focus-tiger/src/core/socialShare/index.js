/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #30 K1 · Unified offline social share orchestration.
 *
 * Zero cloud upload, zero third-party API, zero new localStorage keys.
 * Sharing is always user-initiated; the brand footer is off unless opted in.
 */

import {
  canvasToPngBlob,
  copyCanvasOrBlobToClipboard,
  downloadCanvasPng,
  downloadPngBlob
} from './canvasPngExport.js';
import {
  SOCIAL_SHARE_FOOTER_TEXT,
  composeInstagram4x5Canvas
} from './instagram4x5Composer.js';
import {
  SOCIAL_SHARE_COMPOSE_PLATFORMS,
  SOCIAL_SHARE_PLATFORMS,
  buildSocialShareComposeUrl,
  isStrictHttpsUrl,
  openExternalHttps
} from './socialShareIntent.js';

export {
  canvasToPngBlob,
  copyCanvasOrBlobToClipboard,
  downloadCanvasPng,
  downloadPngBlob
} from './canvasPngExport.js';
export {
  INSTAGRAM_4X5_HEIGHT,
  INSTAGRAM_4X5_WIDTH,
  SOCIAL_SHARE_FOOTER_TEXT,
  composeInstagram4x5Canvas,
  containRect
} from './instagram4x5Composer.js';
export {
  SOCIAL_SHARE_COMPOSE_PLATFORMS,
  SOCIAL_SHARE_PLATFORMS,
  buildLinkedInShareUrl,
  buildRedditSubmitUrl,
  buildSocialShareComposeUrl,
  buildThreadsIntentUrl,
  buildXIntentUrl,
  isStrictHttpsUrl,
  openExternalHttps
} from './socialShareIntent.js';

export const SOCIAL_SHARE_ACTIONS = Object.freeze([
  ...SOCIAL_SHARE_COMPOSE_PLATFORMS,
  'instagram',
  'save',
  'copy'
]);

/** Footer is opt-in everywhere. */
export const SOCIAL_SHARE_FOOTER_DEFAULT = false;

/**
 * Resolve the card canvas for a given footer choice.
 * `renderCanvas({ includeFooter })` lets a surface redraw its own footer;
 * otherwise `canvas` is used as-is.
 */
async function resolveSourceCanvas(opts, includeFooter) {
  if (typeof opts.renderCanvas === 'function') {
    const out = await opts.renderCanvas({ includeFooter });
    if (out) return out.canvas || out;
  }
  return opts.canvas || null;
}

/**
 * Draw the opt-in footer onto a copy of the source card (bottom band overlay).
 */
function withFooterOverlay(source, opts) {
  const createElement =
    opts.createElement ||
    (typeof document !== 'undefined' ? document.createElement.bind(document) : null);
  if (!createElement || !source) return source;
  try {
    const w = Number(source.width) || 0;
    const h = Number(source.height) || 0;
    if (!(w > 0 && h > 0)) return source;
    const canvas = createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext?.('2d');
    if (!ctx) return source;
    ctx.drawImage(source, 0, 0, w, h);
    const size = Math.max(18, Math.round(w * 0.022));
    ctx.font = `400 ${size}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = 'rgba(92, 67, 48, 0.62)';
    ctx.textAlign = 'center';
    ctx.fillText(SOCIAL_SHARE_FOOTER_TEXT, w / 2, h - Math.round(size * 0.9));
    return canvas;
  } catch {
    return source;
  }
}

/**
 * Build the canvas that will be shared for an action.
 * @returns {Promise<HTMLCanvasElement | null>}
 */
export async function buildSocialShareCanvas(action, opts = {}) {
  const includeFooter = opts.includeFooter === true;
  const source = await resolveSourceCanvas(opts, includeFooter);
  if (!source) return null;
  if (action === 'instagram') {
    return composeInstagram4x5Canvas({
      source,
      includeFooter,
      createElement: opts.createElement
    });
  }
  // Surfaces that redraw themselves (`renderCanvas`) own their footer.
  if (includeFooter && typeof opts.renderCanvas !== 'function' && opts.overlayFooter !== false) {
    return withFooterOverlay(source, opts);
  }
  return source;
}

function safeFilename(name, suffix = '') {
  const base = String(name || 'samatia-share.png').replace(/[^\w.-]+/g, '-');
  const png = base.toLowerCase().endsWith('.png') ? base : `${base}.png`;
  return suffix ? png.replace(/\.png$/i, `-${suffix}.png`) : png;
}

/**
 * Run one share action.
 * @param {'x'|'linkedin'|'reddit'|'threads'|'instagram'|'save'|'copy'} action
 * @param {{
 *   canvas?: HTMLCanvasElement,
 *   renderCanvas?: (o: { includeFooter: boolean }) => Promise<any> | any,
 *   includeFooter?: boolean,
 *   title?: string, text?: string, url?: string, filename?: string,
 *   deps?: object
 * }} [opts]
 */
export async function runSocialShareAction(action, opts = {}) {
  const deps = opts.deps || {};
  const includeFooter = opts.includeFooter === true;
  if (!SOCIAL_SHARE_ACTIONS.includes(action)) {
    return { ok: false, action, reason: 'unknown_action', includeFooter };
  }
  let canvas = null;
  try {
    canvas = await buildSocialShareCanvas(action, opts);
  } catch {
    canvas = null;
  }
  if (!canvas) return { ok: false, action, reason: 'no_canvas', includeFooter };

  if (SOCIAL_SHARE_COMPOSE_PLATFORMS.includes(action)) {
    const copiedImage = await copyCanvasOrBlobToClipboard(canvas, deps);
    const composeUrl = buildSocialShareComposeUrl(action, {
      title: opts.title,
      text: opts.text,
      url: opts.url
    });
    const opened = await openExternalHttps(composeUrl, deps);
    return {
      ok: opened.ok || copiedImage,
      action,
      platform: action,
      copiedImage,
      openedUrl: opened.ok ? opened.url : '',
      openedVia: opened.via,
      hint: 'cmd-v',
      includeFooter,
      canvas
    };
  }

  if (action === 'instagram') {
    const copiedImage = await copyCanvasOrBlobToClipboard(canvas, deps);
    const downloaded = await downloadCanvasPng(
      canvas,
      safeFilename(opts.filename, 'instagram-4x5'),
      deps
    );
    return {
      ok: copiedImage || downloaded,
      action,
      platform: 'instagram',
      aspect: '4:5',
      width: canvas.width,
      height: canvas.height,
      copiedImage,
      downloaded,
      hint: 'instagram-4x5',
      includeFooter,
      canvas
    };
  }

  if (action === 'save') {
    const downloaded = await downloadCanvasPng(canvas, safeFilename(opts.filename), deps);
    return { ok: downloaded, action, downloaded, includeFooter, canvas };
  }

  // copy
  const copiedImage = await copyCanvasOrBlobToClipboard(canvas, deps);
  return { ok: copiedImage, action, copiedImage, includeFooter, canvas };
}

export { canvasToPngBlob as toPngBlob, downloadPngBlob as savePngBlob, isStrictHttpsUrl as isHttpsShareUrl };
