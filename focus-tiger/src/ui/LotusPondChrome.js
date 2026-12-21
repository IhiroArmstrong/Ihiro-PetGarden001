/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Persistent lotus blooms inside Where you are (`#growth-journey-lotus-row`).
 * Idle Yin stage must never host the pond.
 * Texture must be the incense lotus (`/textures/lotus.png`), never
 * lotus-front-rising / lotus-chest-halo frames.
 */

import {
  applyWhereCardScrollTop,
  heldWhereCardScrollTop,
  rememberWhereCardScrollTop
} from './homeV2WhereScrollHold.js';

/** Half of the retired Idle width `min(12vw, 96px)`. */
export const LOTUS_ROW_BLOOM_WIDTH_CSS = 'min(6vw, 48px)';

export class LotusPondChrome {
  constructor() {
    /** @type {HTMLElement | null} */
    this.root = null;
  }

  /**
   * @param {HTMLElement | null} rowEl `#growth-journey-lotus-row`
   */
  attach(rowEl) {
    this.root = rowEl || null;
  }

  /**
   * @param {number} count
   * @param {string} src
   */
  renderQuiet(count, src) {
    if (!this.root) return;
    const n = Math.max(0, Math.floor(Number(count)) || 0);
    const existing = this.getPlantedCount();
    if (n === 0) {
      if (existing === 0 && this.root.hidden) return;
    } else if (existing === n && !this.root.hidden) {
      return;
    }
    /** @type {HTMLElement | null} */
    const scrollHost = this.root.closest?.('.ft-home-v2-where-detail-scroll') ?? null;
    const savedScrollTop = scrollHost
      ? rememberWhereCardScrollTop(scrollHost.scrollTop)
      : 0;
    this.root.replaceChildren();
    this.root.hidden = n === 0;
    for (let i = 0; i < n; i += 1) {
      this.plantBloom(i, src, { quiet: true });
    }
    if (!scrollHost) return;
    const restore = () => {
      const held = heldWhereCardScrollTop();
      applyWhereCardScrollTop(scrollHost, held > 0 ? held : savedScrollTop);
    };
    restore();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => requestAnimationFrame(restore));
    }
  }

  /**
   * @param {number} index 0-based
   * @param {string} src de-watermarked incense lotus
   * @param {{ quiet?: boolean }} [opts]
   */
  plantBloom(index, src, opts = {}) {
    if (!this.root) return;
    const i = Math.floor(Number(index));
    if (!Number.isFinite(i) || i < 0) return;
    if (this.root.querySelector(`[data-lotus-index="${i}"]`)) return;
    const quiet = opts.quiet === true;
    this.root.hidden = false;
    const el = document.createElement('img');
    el.className = 'lotus-pond-bloom';
    el.dataset.lotusIndex = String(i);
    el.alt = '';
    el.draggable = false;
    el.src = src;
    el.style.cssText = [
      'flex:1 1 0',
      'min-width:0',
      `max-width:${LOTUS_ROW_BLOOM_WIDTH_CSS}`,
      'width:auto',
      'height:auto',
      'transform-origin:50% 100%',
      `transform:scale(${quiet ? 1 : 0.58})`,
      `opacity:${quiet ? 1 : 0}`,
      'pointer-events:none',
      'user-select:none',
      'filter:drop-shadow(0 4px 8px rgba(120,80,40,.18))'
    ].join(';');
    this.root.appendChild(el);
    if (quiet) return;
    requestAnimationFrame(() => {
      el.style.transition =
        'opacity 900ms cubic-bezier(0.22, 1, 0.36, 1), transform 900ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.opacity = '1';
      el.style.transform = 'scale(1)';
    });
  }

  /** @returns {number} */
  getPlantedCount() {
    if (!this.root) return 0;
    return this.root.querySelectorAll('.lotus-pond-bloom').length;
  }
}

/**
 * Slice B (T123) reserved Where you are mount for crystallized gold rings.
 * The real art lotus-crystal-ring.png is not shipped; until it is, this id
 * is reserved only and no element is created for it.
 */
export const LOTUS_CRYSTAL_RING_MOUNT_ID = 'growth-journey-lotus-rings';
/** Real Slice B art, not yet in the repo. Never substitute a CSS/SVG ring. */
export const LOTUS_CRYSTAL_RING_ART_SRC = '/textures/lotus-crystal-ring.png';

/**
 * Read-only mount descriptor for Slice B. Pure data: creates no nodes, no
 * CSS circle, no SVG, and writes nothing to the DOM. artReady stays false
 * until the real art ships and a later knife renders it.
 * @param {{ unlocked?: boolean, ringCount?: number } | null | undefined} progress
 * @returns {{
 *   mountId: string,
 *   artSrc: string,
 *   artReady: false,
 *   rendersPlaceholder: false,
 *   unlocked: boolean,
 *   ringCount: number
 * }}
 */
export function lotusCrystalRingMountState(progress) {
  const p = progress && typeof progress === 'object' ? progress : {};
  const n = Math.floor(Number(p.ringCount));
  return {
    mountId: LOTUS_CRYSTAL_RING_MOUNT_ID,
    artSrc: LOTUS_CRYSTAL_RING_ART_SRC,
    artReady: false,
    rendersPlaceholder: false,
    unlocked: p.unlocked === true,
    ringCount: Number.isFinite(n) && n > 0 ? n : 0
  };
}
