/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T93 D4 — Idle post-sit email restore prompt (non-modal, z≈17, no countdown).
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { homeClearanceTopCss } from './homeChromeClearance.js';
import { Z } from './zIndexLayers.js';

const ROOT_ID = 'email-journey-sit-complete-prompt';
const STYLE_ID = 'email-journey-sit-complete-prompt-styles-v1';
const FADE_MS = 380;

/**
 * Wave 5-F: higher-priority cards the post-sit email prompt must not share the
 * screen with (e.g. the Honesty bridge card "Welcome back. Yin is awake.").
 * Panels that stay mounted while closed are filtered by isShownInDom.
 */
const COMPETING_SURFACE_IDS = Object.freeze([
  'honesty-bridge-cta',
  'honesty-check-in',
  'arrival-practice',
  'micro-ritual'
]);
const COMPETING_SURFACE_SELECTOR = [
  ...COMPETING_SURFACE_IDS.map((id) => '#' + id),
  '[aria-modal="true"]'
].join(', ');

/** @param {HTMLElement | null} el */
function isShownInDom(el) {
  if (!el || el.isConnected === false) return false;
  for (let n = el; n && n.nodeType !== 9; n = n.parentElement) {
    if (n.hidden === true) return false;
    if (n.getAttribute?.('aria-hidden') === 'true') return false;
    const style = n.style;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) {
      return false;
    }
  }
  return true;
}

export class EmailJourneySitCompletePromptUI {
  /**
   * @param {HTMLElement} container
   * @param {object} handlers
   * @param {() => boolean} handlers.requestSlot
   * @param {() => void} handlers.releaseSlot
   * @param {() => void} handlers.onSave
   * @param {() => void} [handlers.onDismiss]
   */
  constructor(container, handlers) {
    this.container = container;
    this.handlers = handlers;
    /** @type {HTMLElement | null} */
    this.root = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._fadeTimer = null;
    this._visible = false;
    /** @type {HTMLElement | null} Root left in the DOM for the fade-out after hide(). */
    this._fadingRoot = null;
    /** Logically wanted but held back while a competing card is on screen. */
    this._yielding = false;
    /** @type {MutationObserver | null} */
    this._yieldObserver = null;
    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => {
      if (this._visible && this.root) this._refreshCopy();
    });
  }

  /** @returns {boolean} */
  isVisible() {
    return this._visible;
  }

  /** @returns {boolean} */
  tryShow() {
    if (this._visible) this.hide({ immediate: true });
    if (!this.handlers.requestSlot()) return false;
    this._visible = true;
    this._startYieldWatch();
    if (this._isCompetingShown()) {
      // Competing card (Honesty bridge etc.) is up: hold the slot but stay
      // unmounted; the observer mounts the prompt once that card is gone.
      this._yielding = true;
      return true;
    }
    this._mount();
    return true;
  }

  _mount() {
    this._yielding = false;
    const root = document.createElement('div');
    root.id = ROOT_ID;
    root.className = 'email-journey-sit-complete-prompt';
    root.dataset.testid = ROOT_ID;
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    root.tabIndex = -1;

    const prompt = document.createElement('p');
    prompt.className = 'email-journey-sit-complete-prompt__prompt';
    prompt.dataset.testid = 'email-journey-sit-complete-prompt-copy';
    root.appendChild(prompt);

    const actions = document.createElement('div');
    actions.className = 'email-journey-sit-complete-prompt__actions';

    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'email-journey-sit-complete-prompt__save';
    save.dataset.testid = 'email-journey-sit-complete-prompt-save';
    save.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!this._isCurrentRoot(root)) return;
      this.hide({ immediate: true });
      this.handlers.onSave?.();
    });

    const notNow = document.createElement('button');
    notNow.type = 'button';
    notNow.className = 'email-journey-sit-complete-prompt__not-now';
    notNow.dataset.testid = 'email-journey-sit-complete-prompt-not-now';
    notNow.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!this._isCurrentRoot(root)) return;
      this.hide();
      this.handlers.onDismiss?.();
    });

    actions.append(save, notNow);
    root.appendChild(actions);
    root.style.top = homeClearanceTopCss();

    this.container.appendChild(root);
    this.root = root;
    this._refreshCopy();
    root.getBoundingClientRect();
    root.classList.add('is-visible');
    globalThis.__inAppReminder?.banner?.hide?.({ silent: true });
    return true;
  }

  /**
   * The fading root stays mounted (pointer-events:auto) for FADE_MS after hide();
   * its buttons must not accept or dismiss again, nor cancel the fade timer.
   * @param {HTMLElement} root
   */
  _isCurrentRoot(root) {
    return this._visible && this.root === root;
  }

  _dropFadingRoot() {
    if (this._fadingRoot) {
      this._fadingRoot.remove();
      this._fadingRoot = null;
    }
  }

  /**
   * @param {{ immediate?: boolean }} [opts]
   */
  hide(opts = {}) {
    if (this._fadeTimer) {
      clearTimeout(this._fadeTimer);
      this._fadeTimer = null;
    }
    const root = this.root;
    this.root = null;
    const wasVisible = this._visible;
    this._visible = false;
    this._yielding = false;
    if (wasVisible) this.handlers.releaseSlot?.();
    if (!root) {
      if (opts.immediate) this._dropFadingRoot();
      if (wasVisible) {
        queueMicrotask(() => {
          globalThis.__inAppReminder?.sync?.();
        });
      }
      return;
    }
    if (opts.immediate) {
      root?.remove();
      this._dropFadingRoot();
      if (wasVisible) {
        queueMicrotask(() => {
          globalThis.__inAppReminder?.sync?.();
        });
      }
      return;
    }
    if (!root) return;
    this._dropFadingRoot();
    root.classList.remove('is-visible');
    if (wasVisible) {
      queueMicrotask(() => {
        globalThis.__inAppReminder?.sync?.();
      });
    }
    this._fadingRoot = root;
    this._fadeTimer = window.setTimeout(() => {
      root.remove();
      if (this._fadingRoot === root) this._fadingRoot = null;
      this._fadeTimer = null;
    }, FADE_MS + 40);
  }

  destroy() {
    this._stopYieldWatch();
    this._unsubLocale?.();
    this.hide({ immediate: true });
  }

  /** @returns {boolean} */
  _isCompetingShown() {
    if (typeof document === 'undefined') return false;
    if (typeof document.querySelectorAll === 'function') {
      for (const el of document.querySelectorAll(COMPETING_SURFACE_SELECTOR)) {
        if (el.id === ROOT_ID || el.closest?.('#' + ROOT_ID)) continue;
        if (isShownInDom(el)) return true;
      }
      return false;
    }
    return COMPETING_SURFACE_IDS.some((id) =>
      isShownInDom(document.getElementById?.(id))
    );
  }

  _reconcileYield() {
    if (!this._visible) return;
    if (this._isCompetingShown()) {
      if (this.root) {
        // Shown first, competing card opened after: step aside without
        // releasing the slot or recording a dismissal.
        if (this._fadeTimer) {
          clearTimeout(this._fadeTimer);
          this._fadeTimer = null;
        }
        this.root.remove();
        this.root = null;
      }
      this._yielding = true;
      return;
    }
    if (this._yielding && !this.root) this._mount();
  }

  _startYieldWatch() {
    if (this._yieldObserver) return;
    if (typeof MutationObserver !== 'function' || typeof document === 'undefined') {
      return;
    }
    const target = document.body || document.documentElement;
    if (!target) return;
    this._yieldObserver = new MutationObserver(() => this._reconcileYield());
    this._yieldObserver.observe(target, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden', 'style', 'aria-hidden', 'aria-modal', 'id']
    });
  }

  _stopYieldWatch() {
    this._yieldObserver?.disconnect();
    this._yieldObserver = null;
  }

  _refreshCopy() {
    if (!this.root) return;
    const prompt = this.root.querySelector(
      '.email-journey-sit-complete-prompt__prompt'
    );
    const save = this.root.querySelector(
      '.email-journey-sit-complete-prompt__save'
    );
    const notNow = this.root.querySelector(
      '.email-journey-sit-complete-prompt__not-now'
    );
    if (prompt) prompt.textContent = t('EMAIL_JOURNEY_SIT_PROMPT');
    if (save) save.textContent = t('EMAIL_JOURNEY_MENU_LABEL');
    if (notNow) notNow.textContent = t('EMAIL_JOURNEY_NOT_NOW');
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .email-journey-sit-complete-prompt {
        position: absolute;
        left: 50%;
        top: max(12px, env(safe-area-inset-top, 0px));
        bottom: auto;
        z-index: ${Z.OVERLAY_DIM};
        max-width: min(320px, calc(100vw - 40px));
        margin: 0;
        padding: 12px 14px 14px;
        border: 1px solid rgba(196, 165, 116, 0.35);
        border-radius: 18px;
        background: rgba(255, 252, 245, 0.92);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        color: #3a2e22;
        font: inherit;
        text-align: center;
        opacity: 0;
        transform: translate(-50%, 8px);
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: auto;
      }
      .email-journey-sit-complete-prompt.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
      }
      .email-journey-sit-complete-prompt__prompt {
        margin: 0 0 10px;
        font-size: 14px;
        line-height: 1.45;
        white-space: pre-wrap;
      }
      .email-journey-sit-complete-prompt__actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        justify-content: center;
      }
      .email-journey-sit-complete-prompt__save,
      .email-journey-sit-complete-prompt__not-now {
        border: 1px solid rgba(120, 95, 60, 0.35);
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.75);
        color: inherit;
        font: inherit;
        font-size: 13px;
        padding: 6px 12px;
        cursor: pointer;
      }
      .email-journey-sit-complete-prompt__save {
        background: rgba(196, 165, 116, 0.28);
      }
      .email-journey-sit-complete-prompt__save:active:not(:disabled),
      .email-journey-sit-complete-prompt__not-now:active:not(:disabled) {
        transform: translateY(1px);
      }
      /*
       * 375 phone v2: the prompt lives in #ui-overlay (z10) while the v2 left
       * column (#ft-home-v2-left, body, z CLUSTER 12) stacks the Calm / TODAY
       * cards over the top of the home stage, so they painted over this prompt
       * and swallowed its Save / Not now clicks. While the prompt is mounted,
       * lift #ui-overlay to the panel tier (15) — above the v2 columns (12),
       * still below body docks (16) and the narrow shell (30) / phone top bar
       * (32). :has() stops matching once the prompt leaves the DOM, so the
       * overlay returns to z10 by itself. Same approach as the flower-blow
       * welcome bubble.
       */
      body.ft-home-layout-v2.ft-home-v2-phone:has(#${ROOT_ID}) #ui-overlay {
        z-index: ${Z.PANEL};
      }
      /*
       * 1280 wide v2: the v2 top bar (body, z14) covers #ui-overlay (z10), and
       * the inline top from homeClearanceTopCss() (~12px wide) puts this prompt
       * under the ~48px bar, hiding its title line. Push it below the bar on
       * desktop / tablet (same offset as the flower-blow welcome bubble).
       * !important beats the inline top. Phone keeps its narrow clearance.
       */
      body.ft-home-layout-v2.ft-home-v2-desktop #${ROOT_ID},
      body.ft-home-layout-v2.ft-home-v2-tablet #${ROOT_ID} {
        top: max(
          max(12px, calc(env(safe-area-inset-top, 0px) + 10px)),
          calc(
            env(safe-area-inset-top, 0px) + var(--ft-v2-topbar-height, 48px) +
              var(--ft-v2-topbar-gap, 8px)
          )
        ) !important;
      }
    `;
    document.head.appendChild(style);
  }
}
