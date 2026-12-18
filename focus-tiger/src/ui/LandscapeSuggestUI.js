/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Non-modal portrait hint. Does not cover Sit / ? / Sound.
 * z-index 16 — under menus and the help chip (Z_INDEX.md).
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  readLandscapeSuggestDismissed,
  shouldShowLandscapeSuggest,
  writeLandscapeSuggestDismissed
} from '../core/landscapeSuggestGate.js';
import { Z } from './zIndexLayers.js';

const WELCOME_BUBBLE_ID = 'flower-blow-welcome-bubble';

export class LandscapeSuggestUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {{ storage?: Storage | null }} [opts]
   */
  constructor(mountRoot, opts = {}) {
    this._storage = opts.storage ?? null;
    this.root = document.createElement('div');
    this.root.id = 'ft-landscape-suggest';
    this.root.className = 'ft-landscape-suggest';
    this.root.hidden = true;
    this.root.dataset.testid = 'landscape-suggest';

    this.body = document.createElement('p');
    this.body.className = 'ft-landscape-suggest__body';

    this.dismissBtn = document.createElement('button');
    this.dismissBtn.type = 'button';
    this.dismissBtn.className = 'ft-landscape-suggest__dismiss';
    this.dismissBtn.dataset.testid = 'landscape-suggest-dismiss';
    this.dismissBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      writeLandscapeSuggestDismissed(this._storage);
      this.root.hidden = true;
      this.root.setAttribute('aria-hidden', 'true');
    });

    this.root.append(this.body, this.dismissBtn);
    mountRoot.appendChild(this.root);
    this._unsub = onLocaleChange(() => this._refreshCopy());
    this._injectStyles();
    this._refreshCopy();
    /** Last media passed to sync(); null until the first sync. */
    this._media = null;
    this._welcomeObserver = null;
    this._startWelcomeBubbleWatch();
  }

  /**
   * 375 cold start: the flower-blow welcome bubble and this hint both sit near
   * the top, so the hint is deferred while `#flower-blow-welcome-bubble` is on
   * screen and shown once the bubble is removed (after its fade) or hidden.
   * Watches the DOM so mount order does not matter and `main.js` stays untouched.
   */
  _startWelcomeBubbleWatch() {
    if (typeof MutationObserver !== 'function' || typeof document === 'undefined') {
      return;
    }
    const target = document.body || document.documentElement;
    if (!target) return;
    this._welcomeObserver = new MutationObserver(() => this._applyVisibility());
    this._welcomeObserver.observe(target, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden', 'style', 'aria-hidden', 'id']
    });
  }

  /** @returns {boolean} */
  _isWelcomeBubblePresent() {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') {
      return false;
    }
    const bubble = document.getElementById(WELCOME_BUBBLE_ID);
    if (!bubble || bubble.isConnected === false) return false;
    if (bubble.hidden === true) return false;
    if (bubble.getAttribute?.('aria-hidden') === 'true') return false;
    const style = bubble.style;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) {
      return false;
    }
    return true;
  }

  _applyVisibility() {
    if (!this._media) return;
    const eligible = shouldShowLandscapeSuggest({
      narrow: this._media.narrow,
      portrait: this._media.portrait,
      dismissed: readLandscapeSuggestDismissed(this._storage)
    });
    const show = eligible && !this._isWelcomeBubblePresent();
    if (this.root.hidden !== !show) this.root.hidden = !show;
    const aria = show ? 'false' : 'true';
    if (this.root.getAttribute?.('aria-hidden') !== aria) {
      this.root.setAttribute('aria-hidden', aria);
    }
    if (show) this._refreshCopy();
  }

  /**
   * @param {{ narrow: boolean, portrait: boolean }} media
   */
  sync(media) {
    this._media = {
      narrow: media.narrow === true,
      portrait: media.portrait === true
    };
    this._applyVisibility();
  }

  destroy() {
    this._welcomeObserver?.disconnect();
    this._welcomeObserver = null;
    this._unsub?.();
    this.root.remove();
  }

  _refreshCopy() {
    // Assign only on change: rewriting identical text replaces the text nodes,
    // which is a childList mutation that would re-trigger the welcome-bubble
    // observer and spin forever.
    const body = t('HINT_LANDSCAPE_SUGGEST_BODY');
    const dismiss = t('HINT_LANDSCAPE_SUGGEST_DISMISS');
    if (this.body.textContent !== body) this.body.textContent = body;
    if (this.dismissBtn.textContent !== dismiss) {
      this.dismissBtn.textContent = dismiss;
    }
  }

  _injectStyles() {
    if (document.getElementById('ft-landscape-suggest-styles')) return;
    const style = document.createElement('style');
    style.id = 'ft-landscape-suggest-styles';
    style.textContent = `
      .ft-landscape-suggest {
        position: fixed;
        top: 64px;
        left: 50%;
        transform: translateX(-50%);
        z-index: ${Z.DOCK};
        display: flex;
        align-items: center;
        gap: 10px;
        max-width: min(92vw, 420px);
        margin: 0;
        padding: 10px 12px;
        pointer-events: auto;
        background: #e8dfd2;
        color: #2c1f14;
        border-radius: 12px;
        box-shadow: 0 6px 18px rgba(44, 31, 20, 0.12);
      }
      .ft-landscape-suggest[hidden] { display: none; }
      /*
       * TD-03 SC-10 L833: on the Home v2 phone band the "Calm 00:00" card is the
       * full-width first card of #ft-home-v2-left (top 64px, bottom ~174px) and
       * the TODAY card follows (~186-310px). The fixed top:64px hint covered the
       * Calm card. Drop it into the empty upper band of the companion stage
       * (below TODAY, above Yin's head) so it clears the top bar and Calm card
       * without reaching Begin Practice / the home balls.
       */
      body.ft-home-layout-v2.ft-home-v2-phone .ft-landscape-suggest {
        top: calc(
          env(safe-area-inset-top, 0px) + var(--ft-v2-topbar-height, 48px) + 272px
        );
      }
      body.ft-home-layout-v2.ft-home-v2-phone.ft-home-v2-topbar-expanded .ft-landscape-suggest {
        top: calc(
          env(safe-area-inset-top, 0px) + var(--ft-v2-topbar-height, 48px) + 312px
        );
      }
      /*
       * Yield to open function panels / drawers. The hint is a body-level
       * fixed layer (z 16); panels mounted inside #ui-overlay (z 10, or 15
       * while Messages is open) can never paint above it, so on 375 the hint
       * floated over the Messages header and "Mark all read". While any such
       * surface is open the hint steps aside (visibility only — the JS-owned
       * hidden attribute, Got it persistence and the welcome-bubble defer are
       * untouched) and comes back when the surface closes.
       */
      body:has(#in-app-notification-center-panel.is-open) .ft-landscape-suggest,
      body:has(.ft-narrow-idle-shell.is-sheet-open) .ft-landscape-suggest,
      body:has(.ft-overlay-backdrop.is-visible:not([hidden])) .ft-landscape-suggest,
      body:has([aria-modal="true"]:not([hidden]):not([aria-hidden="true"])) .ft-landscape-suggest {
        visibility: hidden;
        pointer-events: none;
      }
      .ft-landscape-suggest__body {
        margin: 0;
        font-size: 13px;
        line-height: 1.4;
      }
      .ft-landscape-suggest__dismiss {
        flex: none;
        border: 0;
        border-radius: 8px;
        padding: 6px 10px;
        background: #f7f1e8;
        color: inherit;
        cursor: pointer;
      }
      .ft-landscape-suggest__dismiss:active {
        transform: scale(0.98);
      }
    `;
    document.head.appendChild(style);
  }
}
