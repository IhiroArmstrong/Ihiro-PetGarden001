/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Mid-session awareness card — soft observational line at Focusing bottom.
 * Repeatable every interval beat; does NOT touch Moment Whisper seen store.
 */

import { COPY_POOLS, t, onLocaleChange } from '../locales/i18n.js';
import { homeClearanceBottomCss } from './homeChromeClearance.js';
import { createGlassCard } from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';

const ROOT_ID = 'focus-awareness-card';
const STYLE_ID = 'focus-awareness-card-styles-v3';
const HOLD_MS = 4000;
const FADE_MS = 380;
const POOL_KEY = 'FOCUS_AWARENESS';

export class FocusAwarenessCardUI {
  /**
   * @param {HTMLElement} container typically `#ui-overlay`
   */
  constructor(container) {
    this.container = container;
    /** @type {HTMLElement | null} */
    this.root = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._holdTimer = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._fadeTimer = null;
    this._visible = false;
    /** @type {string | null} */
    this._activeCopyKey = null;
    /** Session-local rotation (not lifetime seen). */
    this._poolIndex = 0;
    /** @type {keyof typeof COPY_POOLS | null} */
    this._sessionPoolKey = null;
    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => {
      if (this._visible && this.root && this._activeCopyKey) {
        this.root.textContent = t(this._activeCopyKey);
      }
    });
  }

  /** @returns {boolean} */
  isVisible() {
    return this._visible;
  }

  /** Reset pool cursor between Focus sessions. */
  resetSession() {
    this._poolIndex = 0;
    this._sessionPoolKey = null;
    this.hide({ immediate: true });
  }

  /**
   * @param {keyof typeof COPY_POOLS | null} poolKey
   */
  setSessionPoolKey(poolKey) {
    this._sessionPoolKey = poolKey;
    this._poolIndex = 0;
  }

  /**
   * @param {{ busy?: boolean }} [opts]
   * @returns {boolean} true if shown
   */
  tryShow(opts = {}) {
    if (opts.busy === true) return false;

    const poolName = this._sessionPoolKey ?? POOL_KEY;
    const keys = COPY_POOLS[poolName];
    if (!keys || keys.length === 0) return false;
    const copyKey = keys[this._poolIndex % keys.length];
    this._poolIndex += 1;
    const text = t(copyKey);
    if (!text) return false;

    this.hide({ immediate: true });

    const root = createGlassCard({
      id: ROOT_ID,
      className: 'focus-awareness-card',
      deck: false,
      doc: this.container.ownerDocument
    });
    root.dataset.testid = 'focus-awareness-card';
    root.setAttribute('role', 'button');
    root.tabIndex = 0;
    root.setAttribute('aria-live', 'polite');
    root.textContent = text;
    const dismiss = () => this.hide();
    root.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      dismiss();
    });
    root.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      ev.preventDefault();
      ev.stopPropagation();
      dismiss();
    });

    root.style.bottom = homeClearanceBottomCss();
    root.style.top = 'auto';

    this.container.appendChild(root);
    this.root = root;
    this._visible = true;
    this._activeCopyKey = copyKey;

    root.getBoundingClientRect();
    root.classList.add('is-visible');

    this._holdTimer = window.setTimeout(() => this.hide(), HOLD_MS);
    return true;
  }

  /**
   * @param {{ immediate?: boolean }} [opts]
   */
  hide(opts = {}) {
    if (this._holdTimer) {
      clearTimeout(this._holdTimer);
      this._holdTimer = null;
    }
    if (this._fadeTimer) {
      clearTimeout(this._fadeTimer);
      this._fadeTimer = null;
    }
    const root = this.root;
    this.root = null;
    this._visible = false;
    this._activeCopyKey = null;
    if (!root) return;
    if (opts.immediate) {
      root.remove();
      return;
    }
    root.classList.remove('is-visible');
    this._fadeTimer = window.setTimeout(() => {
      root.remove();
    }, FADE_MS + 40);
  }

  destroy() {
    this._unsubLocale?.();
    this.hide({ immediate: true });
  }

  _injectStyles() {
    for (const staleId of [
      'focus-awareness-card-styles-v1',
      'focus-awareness-card-styles-v2'
    ]) {
      document.getElementById(staleId)?.remove();
    }
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .focus-awareness-card {
        position: absolute;
        left: 50%;
        bottom: 88px;
        top: auto;
        z-index: ${Z.OVERLAY_DIM};
        max-width: min(320px, calc(100vw - 48px));
        margin: 0;
        padding: 10px 16px;
        color: #3a2e22;
        font: inherit;
        font-size: 0.84rem;
        font-weight: 450;
        letter-spacing: 0.02em;
        line-height: 1.45;
        text-align: center;
        cursor: pointer;
        opacity: 0;
        transform: translate(-50%, 10px);
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: auto;
      }
      .focus-awareness-card.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
      }
    `;
    document.head.appendChild(style);
  }
}
