/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #30 K1 · Instagram 4:5 HD compositor (offline canvas only).
 *
 * Takes any source canvas / image (16:10 postcard, 1:1, 9:16 scroll, 4:5 card…)
 * and composes a 1080×1350 portrait PNG on a warm rice-paper backdrop, keeping
 * the whole source visible (contain fit, never cropped). The restrained footer
 * `Made with Samatia · twinsology.com` is drawn ONLY when `includeFooter === true`
 * (default off).
 */

export const INSTAGRAM_4X5_WIDTH = 1080;
export const INSTAGRAM_4X5_HEIGHT = 1350;
export const SOCIAL_SHARE_FOOTER_TEXT = 'Made with Samatia · twinsology.com';

export const INSTAGRAM_4X5_STYLE = Object.freeze({
  paper: '#f8f3ea',
  glow: 'rgba(255, 250, 238, 0.95)',
  edge: 'rgba(214, 190, 150, 0.22)',
  cardShadow: 'rgba(92, 67, 48, 0.16)',
  footerInk: 'rgba(92, 67, 48, 0.62)',
  padX: 72,
  padTop: 84,
  padBottom: 84,
  footerBand: 72
});

/**
 * Contain-fit a source rectangle inside a target box, centred.
 * @param {number} srcW
 * @param {number} srcH
 * @param {{ x: number, y: number, w: number, h: number }} box
 */
export function containRect(srcW, srcH, box) {
  if (!(srcW > 0) || !(srcH > 0)) return { x: box.x, y: box.y, w: box.w, h: box.h };
  const scale = Math.min(box.w / srcW, box.h / srcH);
  const w = srcW * scale;
  const h = srcH * scale;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

function sourceSize(source) {
  const w =
    Number(source?.naturalWidth) || Number(source?.videoWidth) || Number(source?.width) || 0;
  const h =
    Number(source?.naturalHeight) || Number(source?.videoHeight) || Number(source?.height) || 0;
  return { w, h };
}

/**
 * @param {{
 *   source?: CanvasImageSource | null,
 *   includeFooter?: boolean,
 *   footerText?: string,
 *   createElement?: typeof document.createElement,
 *   canvas?: HTMLCanvasElement
 * }} [opts]
 * @returns {HTMLCanvasElement | null}
 */
export function composeInstagram4x5Canvas(opts = {}) {
  const createElement =
    opts.createElement ||
    (typeof document !== 'undefined' ? document.createElement.bind(document) : null);
  const canvas = opts.canvas || (createElement ? createElement('canvas') : null);
  if (!canvas) return null;
  const W = INSTAGRAM_4X5_WIDTH;
  const H = INSTAGRAM_4X5_HEIGHT;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return null;

  const S = INSTAGRAM_4X5_STYLE;
  ctx.fillStyle = S.paper;
  ctx.fillRect(0, 0, W, H);
  if (typeof ctx.createRadialGradient === 'function') {
    try {
      const g = ctx.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.42, H * 0.62);
      g.addColorStop(0, S.glow);
      g.addColorStop(1, 'rgba(248, 243, 234, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    } catch {
      /* gradient unsupported in test doubles */
    }
  }

  const includeFooter = opts.includeFooter === true;
  const box = {
    x: S.padX,
    y: S.padTop,
    w: W - S.padX * 2,
    h: H - S.padTop - S.padBottom - (includeFooter ? S.footerBand : 0)
  };

  const source = opts.source || null;
  const { w: sw, h: sh } = sourceSize(source);
  if (source && sw > 0 && sh > 0 && typeof ctx.drawImage === 'function') {
    const r = containRect(sw, sh, box);
    ctx.save?.();
    try {
      ctx.shadowColor = S.cardShadow;
      ctx.shadowBlur = 36;
      ctx.shadowOffsetY = 14;
      ctx.fillStyle = S.paper;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    } catch {
      /* ignore */
    }
    ctx.restore?.();
    ctx.drawImage(source, r.x, r.y, r.w, r.h);
  }

  if (includeFooter) {
    const text =
      typeof opts.footerText === 'string' && opts.footerText.trim()
        ? opts.footerText.trim()
        : SOCIAL_SHARE_FOOTER_TEXT;
    ctx.fillStyle = S.footerInk;
    ctx.font = '400 26px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, W / 2, H - S.padBottom + 8);
  }
  return canvas;
}
