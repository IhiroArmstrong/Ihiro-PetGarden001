/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T70 idle desk-start invite (non-modal, z≈17).
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { AWAKEN_AUTO_DISMISS_MS } from '../core/InterventionOrchestrator.js';
import {
  DESK_START_INVITE_NOT_NOW_KEY,
  DESK_START_INVITE_PROMPT_KEY,
  DESK_START_INVITE_YES_KEY,
  fillDeskStartInvitePrompt,
  getDeskStartPreference
} from '../core/deskStartPreference.js';
import { homeClearanceTopCss } from './homeChromeClearance.js';
import { Z } from './zIndexLayers.js';

const ROOT_ID = 'desk-start-invite';
const STYLE_ID = 'desk-start-invite-styles-v1';
const FADE_MS = 380;

export class DeskStartInviteUI {
  /**
   * @param {HTMLElement} container
   * @param {object} handlers
   * @param {() => boolean} handlers.requestSlot
   * @param {() => void} handlers.releaseSlot
   * @param {() => void} handlers.onAccept
   * @param {(reason: 'dismiss'|'timeout') => void} [handlers.onDismiss]
   * @param {() => Date} [handlers.now]
   */
  constructor(container, handlers) {
    this.container = container;
    this.handlers = handlers;
    /** @type {HTMLElement | null} */
    this.root = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._holdTimer = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._fadeTimer = null;
    this._visible = false;
    /** @type {HTMLElement | null} Root left in the DOM for the fade-out after hide(). */
    this._fadingRoot = null;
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
    const preference = getDeskStartPreference();
    if (!preference) return false;
    if (this._visible) this.hide({ immediate: true });
    if (!this.handlers.requestSlot()) return false;

    const root = document.createElement('div');
    root.id = ROOT_ID;
    root.className = 'desk-start-invite';
    root.dataset.testid = ROOT_ID;
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    root.tabIndex = -1;

    const prompt = document.createElement('p');
    prompt.className = 'desk-start-invite__prompt';
    prompt.dataset.testid = 'desk-start-invite-prompt';
    root.appendChild(prompt);

    const actions = document.createElement('div');
    actions.className = 'desk-start-invite__actions';

    const yes = document.createElement('button');
    yes.type = 'button';
    yes.className = 'desk-start-invite__yes';
    yes.dataset.testid = 'desk-start-invite-yes';
    yes.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!this._isCurrentRoot(root)) return;
      this.hide({ immediate: true });
      this.handlers.onAccept?.();
    });

    const no = document.createElement('button');
    no.type = 'button';
    no.className = 'desk-start-invite__no';
    no.dataset.testid = 'desk-start-invite-dismiss';
    no.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!this._isCurrentRoot(root)) return;
      this.hide();
      this.handlers.onDismiss?.('dismiss');
    });

    actions.append(yes, no);
    root.appendChild(actions);
    if (!document.body?.classList?.contains('ft-home-layout-v2')) {
      root.style.top = homeClearanceTopCss();
    }

    this.container.appendChild(root);
    this.root = root;
    this._visible = true;
    this._refreshCopy();
    root.getBoundingClientRect();
    root.classList.add('is-visible');
    this._holdTimer = window.setTimeout(() => {
      this.hide();
      this.handlers.onDismiss?.('timeout');
    }, AWAKEN_AUTO_DISMISS_MS);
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
    const wasVisible = this._visible;
    this._visible = false;
    if (wasVisible) this.handlers.releaseSlot?.();
    if (opts.immediate) {
      root?.remove();
      this._dropFadingRoot();
      return;
    }
    if (!root) return;
    this._dropFadingRoot();
    root.classList.remove('is-visible');
    this._fadingRoot = root;
    this._fadeTimer = window.setTimeout(() => {
      root.remove();
      if (this._fadingRoot === root) this._fadingRoot = null;
      this._fadeTimer = null;
    }, FADE_MS + 40);
  }

  destroy() {
    this._unsubLocale?.();
    this.hide({ immediate: true });
  }

  _refreshCopy() {
    if (!this.root) return;
    const preference = getDeskStartPreference();
    if (!preference) return;
    const nowFn = this.handlers.now || (() => new Date());
    const prompt = this.root.querySelector('.desk-start-invite__prompt');
    const yes = this.root.querySelector('.desk-start-invite__yes');
    const no = this.root.querySelector('.desk-start-invite__no');
    if (prompt) {
      prompt.textContent = fillDeskStartInvitePrompt(
        t(DESK_START_INVITE_PROMPT_KEY),
        preference,
        nowFn()
      );
    }
    if (yes) yes.textContent = t(DESK_START_INVITE_YES_KEY);
    if (no) no.textContent = t(DESK_START_INVITE_NOT_NOW_KEY);
  }

  _injectStyles() {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .desk-start-invite {
        position: fixed;
        left: 50%;
        top: 64px;
        transform: translate(-50%, -8px);
        opacity: 0;
        z-index: ${Z.OVERLAY_DIM};
        max-width: min(380px, calc(100vw - 32px));
        padding: 12px 16px;
        border-radius: 16px;
        background: rgba(255, 250, 242, 0.92);
        border: 1px solid rgba(139, 115, 85, 0.24);
        box-shadow: 0 10px 28px rgba(44, 31, 20, 0.14);
        color: #2c1f14;
        text-align: center;
        pointer-events: auto;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
      }
      .desk-start-invite.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
      }
      .desk-start-invite__prompt {
        margin: 0 0 8px;
        font-size: 0.84rem;
        line-height: 1.4;
        font-weight: 500;
      }
      .desk-start-invite__actions {
        display: flex;
        gap: 8px;
        justify-content: center;
      }
      .desk-start-invite__yes,
      .desk-start-invite__no {
        margin: 0;
        padding: 4px 10px;
        border-radius: 999px;
        border: 1px solid rgba(139, 115, 85, 0.28);
        background: rgba(255, 252, 245, 0.7);
        color: inherit;
        font: inherit;
        font-size: 0.78rem;
        cursor: pointer;
      }
      .desk-start-invite__yes {
        font-weight: 600;
      }
      body.ft-home-layout-v2:has(#${ROOT_ID}) #ui-overlay {
        z-index: ${Z.OVERLAY_DIM};
      }
      body.ft-home-layout-v2 .desk-start-invite {
        top: calc(env(safe-area-inset-top, 0px) + var(--ft-v2-topbar-height, 48px) + 12px);
      }
    `;
    document.head.appendChild(style);
  }
}
