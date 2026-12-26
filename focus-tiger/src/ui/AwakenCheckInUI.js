/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T52 awaken micro check-in (ease / restless / tired). Local labels only.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { AWAKEN_AUTO_DISMISS_MS } from '../core/InterventionOrchestrator.js';

/**
 * End-of-session T52 check-in stays longer than the shared 10s invite timeout.
 * The mid check-in and other invites keep AWAKEN_AUTO_DISMISS_MS (locked at 10s).
 * 30s lets someone read the Reflection card and the on-device AI trial entry
 * before Ease / Restless / Tired / Skip auto-dismisses.
 */
export const AWAKEN_END_CHECKIN_AUTO_DISMISS_MS = 30_000;
import { AWAKEN_CHECKIN_LABELS } from '../core/AwakenCheckInOrchestrator.js';
import { recordAwakenCheckIn } from '../core/awakenCheckInStore.js';
import { AdaptiveNextPracticeUI } from './AdaptiveNextPracticeUI.js';
import { homeClearanceTopCss } from './homeChromeClearance.js';
import { Z } from './zIndexLayers.js';

const ROOT_ID = 'awaken-check-in';
const STYLE_ID = 'awaken-check-in-styles-v1';
const FADE_MS = 380;

/**
 * Mount end-of-session chrome just after Reflection's Q&A footer so it stays
 * above calm/wisdom tails (and visible without scrolling the card).
 * @param {HTMLElement} root
 * @returns {boolean}
 */
function mountIntoReflectionAfterFooter(root) {
  const reflection = document.getElementById('tiger-reflection-moment');
  if (!reflection) return false;
  const continueBtn = reflection.querySelector('[data-testid="reflection-continue"]');
  const footer = continueBtn?.parentElement?.parentElement;
  if (footer && footer.parentElement === reflection) {
    footer.after(root);
  } else {
    reflection.appendChild(root);
  }
  return true;
}

export class AwakenCheckInUI {
  /**
   * @param {HTMLElement} overlayContainer
   * @param {object} handlers
   * @param {() => boolean} [handlers.requestMidSlot]
   * @param {() => void} [handlers.releaseMidSlot]
   * @param {(reason: 'dismiss'|'timeout'|'pick', phase: 'mid'|'end') => void} [handlers.onClose]
   */
  constructor(overlayContainer, handlers = {}) {
    this.overlayContainer = overlayContainer;
    this.handlers = handlers;
    /** @type {HTMLElement | null} */
    this.root = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._holdTimer = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._fadeTimer = null;
    /** @type {HTMLElement | null} Node still in the DOM while its fade-out runs. */
    this._fadingRoot = null;
    this._visible = false;
    /** @type {'mid' | 'end' | null} */
    this._phase = null;
    /** @type {string | null} */
    this._sessionId = null;
    this.nextPracticeUI = new AdaptiveNextPracticeUI(overlayContainer);
    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => {
      if (this._visible && this.root) this._refreshCopy();
    });
  }

  isVisible() {
    return this._visible;
  }

  /**
   * @param {{ phase: 'mid' | 'end', sessionId: string }} opts
   * @returns {boolean}
   */
  tryShow(opts) {
    const phase = opts.phase === 'end' ? 'end' : 'mid';
    const sessionId =
      typeof opts.sessionId === 'string' && opts.sessionId ? opts.sessionId : '';
    if (!sessionId) return false;
    // Also clears a node still fading out from the previous hide().
    this.hide({ immediate: true });

    /** @type {HTMLElement | null} */
    let parent = this.overlayContainer;
    let endMountPending = false;
    if (phase === 'end') {
      if (!document.getElementById('tiger-reflection-moment')) return false;
      parent = null;
      endMountPending = true;
    } else if (!this.handlers.requestMidSlot?.()) {
      return false;
    }

    const root = document.createElement('div');
    root.id = ROOT_ID;
    root.className = `awaken-check-in awaken-check-in--${phase}`;
    root.dataset.testid = ROOT_ID;
    root.dataset.phase = phase;
    root.setAttribute('role', 'group');
    root.setAttribute('aria-live', 'polite');

    const prompt = document.createElement('p');
    prompt.className = 'awaken-check-in__prompt';
    prompt.dataset.testid = 'awaken-check-in-prompt';
    root.appendChild(prompt);

    const actions = document.createElement('div');
    actions.className = 'awaken-check-in__actions';

    for (const label of AWAKEN_CHECKIN_LABELS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'awaken-check-in__choice';
      btn.dataset.testid = `awaken-check-in-${label}`;
      btn.dataset.label = label;
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (!this._visible || this.root !== root) return;
        btn.classList.add('is-selected');
        recordAwakenCheckIn(label, { sessionId, phase });
        this.hide({ immediate: true });
        this.handlers.onClose?.('pick', phase, label);
        this.nextPracticeUI.afterEndCheckIn({
          reason: 'pick',
          phase,
          label
        });
      });
      actions.appendChild(btn);
    }

    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'awaken-check-in__skip';
    skip.dataset.testid = 'awaken-check-in-skip';
    skip.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!this._visible || this.root !== root) return;
      this.hide();
      this.handlers.onClose?.('dismiss', phase);
      this.nextPracticeUI.afterEndCheckIn({
        reason: 'dismiss',
        phase,
        label: null
      });
    });
    actions.appendChild(skip);

    root.appendChild(actions);

    if (phase === 'mid') {
      root.style.top = homeClearanceTopCss();
    }

    if (endMountPending) {
      if (!mountIntoReflectionAfterFooter(root)) return false;
    } else {
      parent.appendChild(root);
    }
    this.root = root;
    this._visible = true;
    this._phase = phase;
    this._sessionId = sessionId;
    this._refreshCopy();
    root.getBoundingClientRect();
    root.classList.add('is-visible');
    this._holdTimer = window.setTimeout(() => {
      this.hide();
      this.handlers.onClose?.('timeout', phase);
      this.nextPracticeUI.afterEndCheckIn({
        reason: 'timeout',
        phase,
        label: null
      });
    }, phase === 'end'
      ? AWAKEN_END_CHECKIN_AUTO_DISMISS_MS
      : AWAKEN_AUTO_DISMISS_MS);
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
    const root = this.root;
    const phase = this._phase;
    this.root = null;
    const wasVisible = this._visible;
    this._visible = false;
    this._phase = null;
    this._sessionId = null;
    if (wasVisible && phase === 'mid') this.handlers.releaseMidSlot?.();
    if (!root) {
      // Already fading out: keep the fade removal unless the caller wants it gone now.
      if (opts.immediate) this._finishFade();
      return;
    }
    this._finishFade();
    if (opts.immediate) {
      root.remove();
      return;
    }
    root.classList.remove('is-visible');
    this._fadingRoot = root;
    this._fadeTimer = window.setTimeout(() => {
      this._fadeTimer = null;
      this._fadingRoot = null;
      root.remove();
    }, FADE_MS + 40);
  }

  /** Remove a node left fading out by an earlier hide(), and cancel its timer. */
  _finishFade() {
    if (this._fadeTimer) {
      clearTimeout(this._fadeTimer);
      this._fadeTimer = null;
    }
    this._fadingRoot?.remove();
    this._fadingRoot = null;
  }

  destroy() {
    this._unsubLocale?.();
    this.nextPracticeUI?.destroy();
    this.hide({ immediate: true });
  }

  _refreshCopy() {
    if (!this.root) return;
    const prompt = this.root.querySelector('.awaken-check-in__prompt');
    const skip = this.root.querySelector('.awaken-check-in__skip');
    if (prompt) {
      prompt.textContent = t(
        this._phase === 'end'
          ? 'AWAKEN_CHECKIN_END_PROMPT'
          : 'AWAKEN_CHECKIN_MID_PROMPT'
      );
    }
    for (const label of AWAKEN_CHECKIN_LABELS) {
      const btn = this.root.querySelector(`[data-label="${label}"]`);
      if (btn) {
        btn.textContent = t(
          label === 'ease'
            ? 'AWAKEN_CHECKIN_LABEL_EASE'
            : label === 'restless'
              ? 'AWAKEN_CHECKIN_LABEL_RESTLESS'
              : 'AWAKEN_CHECKIN_LABEL_TIRED'
        );
      }
    }
    if (skip) skip.textContent = t('AWAKEN_CHECKIN_SKIP');
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .awaken-check-in--mid {
        position: absolute;
        left: 50%;
        top: max(12px, env(safe-area-inset-top, 0px));
        bottom: auto;
        z-index: ${Z.OVERLAY_DIM};
        max-width: min(320px, calc(100vw - 48px));
        margin: 0;
        padding: 10px 14px 12px;
        border: 1px solid rgba(196, 165, 116, 0.35);
        border-radius: 18px;
        background: rgba(255, 252, 245, 0.88);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        color: #3a2e22;
        font: inherit;
        text-align: center;
        opacity: 0;
        transform: translate(-50%, 8px);
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: auto;
        box-shadow: none;
      }
      .awaken-check-in--end {
        position: relative;
        margin: 14px 0 0;
        padding: 12px 0 0;
        border-top: 1px solid rgba(139, 115, 85, 0.18);
        text-align: center;
        opacity: 0;
        transform: translateY(6px);
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
      }
      .awaken-check-in--mid.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
      }
      .awaken-check-in--end.is-visible {
        opacity: 1;
        transform: translateY(0);
      }
      .awaken-check-in__prompt {
        margin: 0 0 8px;
        font-size: 0.82rem;
        line-height: 1.4;
        font-weight: 500;
      }
      .awaken-check-in__actions {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        justify-content: center;
        align-items: center;
      }
      .awaken-check-in__choice,
      .awaken-check-in__skip {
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
      .awaken-check-in__choice.is-selected {
        font-weight: 600;
        border-color: rgba(180, 120, 70, 0.55);
        background: rgba(255, 248, 235, 0.95);
      }
      .awaken-check-in__skip {
        font-weight: 500;
        background: transparent;
        border-color: transparent;
        text-decoration: underline;
        text-underline-offset: 2px;
      }
    `;
    document.head.appendChild(style);
  }
}
