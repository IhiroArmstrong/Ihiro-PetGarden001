/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Seasonal Theme chrome — soft winter wash + one-shot observational line.
 * Does not block Sit / Arrival. pointer-events: none on wash; whisper is dismissible.
 */

import { getLocale, onLocaleChange, t } from '../locales/i18n.js';
import { homeClearanceTopCss } from './homeChromeClearance.js';
import { seasonalLineText } from '../core/seasonal/christmasCorpus.js';
import { pickSeasonalLineForDay } from '../core/seasonal/seasonalCopyPools.js';
import {
  markSeasonalWhisperShown,
  shouldShowSeasonalWhisper
} from '../core/seasonal/seasonalWhisperGate.js';
import { computeSeasonWindow } from '../core/seasonal/resolveActiveSeasonalTheme.js';
import { getSeason } from '../core/seasonal/seasonalCalendar.js';
import { Z } from './zIndexLayers.js';

const WASH_ID = 'seasonal-theme-wash';
const WASH_STYLE_ID = 'seasonal-theme-wash-styles-v2';
const WHISPER_ID = 'seasonal-theme-whisper';
const WHISPER_STYLE_ID = 'seasonal-theme-whisper-styles-v2';
/** Q-40: longer calm hold so the seasonal line can be read (was 4200). */
export const SEASONAL_WHISPER_HOLD_MS = 9500;
const HOLD_MS = SEASONAL_WHISPER_HOLD_MS;

export class SeasonalThemeChromeUI {
  /**
   * @param {object} opts
   * @param {HTMLElement} opts.appEl `#app`
   * @param {HTMLElement} opts.overlayEl `#ui-overlay`
   * @param {Storage | null} [opts.storage]
   */
  constructor({ appEl, overlayEl, storage = null }) {
    this.appEl = appEl;
    this.overlayEl = overlayEl;
    this.storage =
      storage ??
      (typeof localStorage !== 'undefined' ? localStorage : null);
    /** @type {HTMLElement | null} */
    this._wash = null;
    /** @type {HTMLElement | null} */
    this._whisper = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._holdTimer = null;
    /** @type {string | null} */
    this._activeSeasonId = null;
    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => {
      if (this._whisper && this._whisper.dataset.lineId) {
        /* locale change mid-whisper: leave text; next day picks again */
      }
    });
  }

  /**
   * @param {import('../core/seasonal/resolveActiveSeasonalTheme.js').ActiveSeasonalTheme | null} active
   * @param {{ now?: Date, busy?: boolean }} [opts]
   */
  sync(active, opts = {}) {
    const busy = Boolean(opts.busy);
    const now = opts.now || new Date();

    if (!active) {
      this.clear();
      return;
    }

    this._activeSeasonId = active.seasonId;
    this.appEl?.setAttribute('data-seasonal-theme', active.seasonId);
    document.documentElement.dataset.seasonalTheme = active.seasonId;
    this._ensureWash(active.assets?.background || 'winter-quiet-wash');

    if (busy) return;

    const season = getSeason(active.seasonId);
    const window = season ? computeSeasonWindow(season, now) : null;
    const dayIso = window?.todayIso || active.anchorDateIso;
    if (
      !shouldShowSeasonalWhisper(this.storage, active.seasonId, dayIso)
    ) {
      return;
    }

    const copyPoolId = active.assets?.copyPoolId;
    if (copyPoolId) {
      const line = pickSeasonalLineForDay(copyPoolId, dayIso);
      if (!line) return;
      this._showWhisper(seasonalLineText(line, getLocale()), line.id);
      markSeasonalWhisperShown(this.storage, active.seasonId, dayIso);
    }
  }

  clear() {
    this._activeSeasonId = null;
    this.appEl?.removeAttribute('data-seasonal-theme');
    delete document.documentElement.dataset.seasonalTheme;
    if (this._wash) {
      this._wash.remove();
      this._wash = null;
    }
    this.hideWhisper({ immediate: true });
  }

  /**
   * @param {string} backgroundKey
   */
  _ensureWash(backgroundKey) {
    if (!this.appEl) return;
    if (!this._wash) {
      const el = document.createElement('div');
      el.id = WASH_ID;
      el.className = 'seasonal-theme-wash';
      el.dataset.testid = 'seasonal-theme-wash';
      el.setAttribute('aria-hidden', 'true');
      this.appEl.appendChild(el);
      this._wash = el;
    }
    this._wash.dataset.background = backgroundKey;
    this._wash.classList.add('is-visible');
  }

  /**
   * @param {string} text
   * @param {string} lineId
   */
  _showWhisper(text, lineId) {
    if (!this.overlayEl || !text) return;
    this.hideWhisper({ immediate: true });

    const root = document.createElement('div');
    root.id = WHISPER_ID;
    root.className = 'seasonal-theme-whisper';
    root.dataset.testid = 'seasonal-theme-whisper';
    root.dataset.lineId = lineId;
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    root.style.top = homeClearanceTopCss();

    const lineEl = document.createElement('span');
    lineEl.className = 'seasonal-theme-whisper__text';
    lineEl.textContent = text;

    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'seasonal-theme-whisper__dismiss';
    dismiss.dataset.testid = 'seasonal-theme-whisper-dismiss';
    dismiss.setAttribute('aria-label', t('SEASONAL_WHISPER_DISMISS_ARIA'));
    dismiss.textContent = '×';
    dismiss.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this.hideWhisper();
    });

    root.append(lineEl, dismiss);
    // Soft dismiss: tap the pill body (not only ×).
    root.addEventListener('click', (ev) => {
      if (ev.target === dismiss) return;
      ev.preventDefault();
      ev.stopPropagation();
      this.hideWhisper();
    });
    this.overlayEl.appendChild(root);
    this._whisper = root;
    root.getBoundingClientRect();
    root.classList.add('is-visible');
    this._holdTimer = window.setTimeout(() => this.hideWhisper(), HOLD_MS);
  }

  /**
   * @param {{ immediate?: boolean }} [opts]
   */
  hideWhisper(opts = {}) {
    if (this._holdTimer) {
      clearTimeout(this._holdTimer);
      this._holdTimer = null;
    }
    const el = this._whisper;
    this._whisper = null;
    if (!el) return;
    if (opts.immediate) {
      el.remove();
      return;
    }
    el.classList.remove('is-visible');
    window.setTimeout(() => el.remove(), 360);
  }

  dispose() {
    this._unsubLocale?.();
    this.clear();
  }

  _injectStyles() {
    if (typeof document === 'undefined') return;
    if (!document.getElementById(WASH_STYLE_ID)) {
      const s = document.createElement('style');
      s.id = WASH_STYLE_ID;
      s.textContent = `
        .seasonal-theme-wash {
          position: absolute;
          inset: 0;
          z-index: ${Z.WASH};
          pointer-events: none;
          opacity: 0;
          transition: opacity 0.9s ease;
          background:
            radial-gradient(ellipse 80% 55% at 50% 18%, rgba(255, 248, 235, 0.36), transparent 70%),
            radial-gradient(ellipse 70% 50% at 50% 100%, rgba(180, 205, 220, 0.24), transparent 65%);
        }
        .seasonal-theme-wash.is-visible { opacity: 1; }
        /*
         * #40: on Mac widescreen Home V2 the opaque center stage (z 1) and the
         * side rails (z 12) paint over the wash at z 0, so the seasonal tint was
         * invisible. Lift the wash to the circle band (13), above the rails (12);
         * the top bar (14) stays above it, and it stays below #ui-overlay on this layout
         * (15, carries the whisper at 17) and every panel / menu / modal.
         * pointer-events stays none.
         */
        @media (min-width: 900px) {
          html[data-seasonal-theme] body.ft-home-layout-v2.ft-home-v2-desktop .seasonal-theme-wash {
            position: fixed;
            z-index: ${Z.CIRCLE};
          }
          html[data-seasonal-theme] body.ft-home-layout-v2.ft-home-v2-desktop .seasonal-theme-wash[data-background="winter-quiet-wash"] {
            background:
              radial-gradient(ellipse 90% 55% at 50% 8%, rgba(214, 228, 240, 0.34), transparent 70%),
              radial-gradient(ellipse 80% 50% at 50% 100%, rgba(150, 180, 205, 0.26), transparent 64%),
              linear-gradient(rgba(196, 214, 230, 0.12), rgba(196, 214, 230, 0.12));
          }
        }
        .seasonal-theme-wash[data-background="winter-quiet-wash"] {
          background:
            radial-gradient(ellipse 85% 50% at 50% 12%, rgba(255, 250, 240, 0.46), transparent 68%),
            radial-gradient(ellipse 75% 45% at 50% 100%, rgba(170, 195, 215, 0.28), transparent 62%);
        }
        .seasonal-theme-wash[data-background="autumn-gratitude-wash"] {
          background:
            radial-gradient(ellipse 82% 48% at 50% 14%, rgba(255, 236, 210, 0.42), transparent 66%),
            radial-gradient(ellipse 72% 42% at 50% 100%, rgba(195, 155, 115, 0.24), transparent 60%);
        }
        .seasonal-theme-wash[data-background="autumn-twilight-wash"] {
          background:
            radial-gradient(ellipse 80% 46% at 50% 16%, rgba(210, 185, 225, 0.36), transparent 64%),
            radial-gradient(ellipse 74% 44% at 50% 100%, rgba(120, 95, 130, 0.22), transparent 58%);
        }
        .seasonal-theme-wash[data-background="winter-turn-wash"] {
          background:
            radial-gradient(ellipse 84% 50% at 50% 14%, rgba(245, 250, 255, 0.40), transparent 66%),
            radial-gradient(ellipse 76% 46% at 50% 100%, rgba(160, 180, 210, 0.22), transparent 60%);
        }
      `;
      document.head.appendChild(s);
    }
    if (!document.getElementById(WHISPER_STYLE_ID)) {
      const s = document.createElement('style');
      s.id = WHISPER_STYLE_ID;
      s.textContent = `
        .seasonal-theme-whisper {
          position: fixed;
          left: 50%;
          transform: translateX(-50%) translateY(-6px);
          z-index: ${Z.OVERLAY_DIM};
          display: flex;
          align-items: flex-start;
          gap: 8px;
          max-width: min(88vw, 340px);
          margin: 0;
          padding: 10px 12px 10px 14px;
          border: none;
          border-radius: 14px;
          background: rgba(255, 252, 247, 0.88);
          color: #3a3228;
          font: 400 13px/1.45 Georgia, 'Times New Roman', serif;
          letter-spacing: 0.01em;
          box-shadow: 0 6px 20px rgba(40, 50, 60, 0.08);
          cursor: pointer;
          opacity: 0;
          transition: opacity 0.35s ease, transform 0.35s ease;
          pointer-events: auto;
          box-sizing: border-box;
        }
        .seasonal-theme-whisper.is-visible {
          opacity: 1;
          transform: translateX(-50%) translateY(0);
        }
        body.ft-home-layout-v2 .seasonal-theme-whisper {
          top: calc(var(--ft-v2-top, 56px) + 8px) !important;
        }
        body.ft-home-layout-v2.ft-home-v2-phone:has(#${WHISPER_ID}.is-visible) #ui-overlay {
          z-index: ${Z.NARROW_REMINDER};
        }
        .seasonal-theme-whisper__text {
          flex: 1 1 auto;
          min-width: 0;
          text-align: left;
        }
        .seasonal-theme-whisper__dismiss {
          flex: 0 0 auto;
          margin: -2px -4px 0 0;
          padding: 2px 6px;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: rgba(58, 50, 40, 0.55);
          font: 400 16px/1 Georgia, 'Times New Roman', serif;
          cursor: pointer;
        }
        .seasonal-theme-whisper__dismiss:hover,
        .seasonal-theme-whisper__dismiss:focus-visible {
          color: rgba(58, 50, 40, 0.85);
          outline: none;
        }
      `;
      document.head.appendChild(s);
    }
  }
}
