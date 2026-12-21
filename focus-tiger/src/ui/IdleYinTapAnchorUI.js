/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Idle · tap Yin — invisible hit over the cub (no glow / no toast).
 * Plays earWiggleHeadTouch via handlers; hidden when not armed.
 */

import { onLocaleChange, t } from '../locales/i18n.js';
import { Z } from './zIndexLayers.js';
import { avoidHomeChromeForIdleYinTapHint } from './idleYinTapHintHomeChromeAvoid.js';
import {
  YIN_STAGED_PETTING_EVENT,
  clientPointToYinSprite,
  createIdleYinStagedPettingController,
  hitTestYinPettingZone
} from '../core/idleYinStagedPetting.js';

const STYLE_ID = 'idle-yin-tap-anchor-styles-v1';
const ROOT_ID = 'idle-yin-tap-anchor';

/**
 * Forehead + upper torso hit (viewport %). Yin sprite sits in `#sprite-stage`
 * (top 6% / bottom 20%); the cub's forehead is above the old Recover-copied
 * 46% body oval. Keep below Sit dock (z 16).
 */
export const IDLE_YIN_TAP_HIT_LAYOUT = Object.freeze({
  top: '30%',
  width: 'min(168px, 40vw)',
  height: 'min(280px, 44vh)',
  transform: 'translate(-50%, -28%)'
});

/**
 * Home Layout v2 phone (`375×812` / `390×844`): `#ft-home-v2-left` (Calm + TODAY)
 * occupies the upper ~36% band while `#sprite-stage` sits below it with Yin's
 * forehead centered near 50–54% viewport height. Align the hit box onto Yin's
 * head + upper torso so forehead taps register cleanly without overlapping
 * `TODAY` above or the greeting / `Begin Practice` dock below.
 */
export const IDLE_YIN_TAP_PHONE_V2_HIT_LAYOUT = Object.freeze({
  top: '52%',
  width: 'min(176px, 48vw)',
  height: 'min(210px, 28vh)',
  transform: 'translate(-50%, -50%)'
});

/**
 * Home Layout v2 desktop / tablet (`1440×900` / `1280×800`): keep the first-run
 * tap hint in the clear whitespace near the top of the center stage card,
 * below the v2 topbar and above Yin's ears/forehead/eyes.
 */
export const IDLE_YIN_TAP_WIDE_V2_HINT_LAYOUT = Object.freeze({
  top: 'calc(var(--ft-v2-top, 56px) + 28px)',
  maxWidth: 'min(360px, calc(100vw - 48px))',
  transform: 'translate(-50%, 0)'
});

/**
 * @param {HTMLElement} container typically `#ui-overlay`
 * @param {object} [handlers]
 * @param {() => { ok?: boolean } | void} [handlers.onTap]
 */
export class IdleYinTapAnchorUI {
  constructor(container, handlers = {}) {
    this.handlers = handlers;
    /** @type {boolean} */
    this._armed = false;

    this.root = document.createElement('div');
    this.root.id = ROOT_ID;
    this.root.className = 'idle-yin-tap-anchor';
    this.root.hidden = true;
    this.root.dataset.testid = ROOT_ID;
    this.root.setAttribute('aria-hidden', 'true');

    this.hit = document.createElement('button');
    this.hit.type = 'button';
    this.hit.className = 'idle-yin-tap-anchor__hit';
    this.hit.dataset.testid = 'idle-yin-tap-hit';

    this.hint = document.createElement('p');
    this.hint.className = 'idle-yin-tap-anchor__hint';
    this.hint.dataset.testid = 'idle-yin-tap-hint';
    this.hint.hidden = true;
    this.hint.setAttribute('role', 'status');

    this.root.append(this.hit, this.hint);
    container.appendChild(this.root);

    this._injectStyles();
    this._syncCopy();
    this._unsubLocale = onLocaleChange(() => this._syncCopy());

    this.hit.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!this._armed) return;
      this.handlers.onTap?.();
    });

    this._bindStagedPetting();
  }

  /**
   * T122 (F-146) plan A: nose Boop / staged head petting / tail pull.
   * Document-level pointer listeners (the tail zone sits outside the forehead
   * hit button). Gated by the same armed state as the plain tap, which main
   * derives from canPlayIdleYinTap. Reactions are surfaced through
   * handlers.onStagedPetting and a bubbling CustomEvent
   * ('samatia:yin-staged-petting'); main.js is untouched.
   */
  _bindStagedPetting() {
    this._stagedSuppressClick = false;
    this._stagedPointerId = null;
    this._stagedController = createIdleYinStagedPettingController({
      // An in-progress staged gesture keeps running even if the anchor is
      // disarmed meanwhile (Stage 1 playback itself disarms it). New presses
      // are still refused by the isArmed() check in _stagedOnDown.
      canInteract: () => this.isArmed() || Boolean(this._stagedController?.isActive()),
      onTrigger: (detail) => this._onStagedPettingTrigger(detail)
    });
    const zoneAt = (event) => {
      const stage = document.getElementById('sprite-stage');
      if (!stage || typeof stage.getBoundingClientRect !== 'function') return 'body';
      const rect = stage.getBoundingClientRect();
      return hitTestYinPettingZone(
        clientPointToYinSprite({ x: event.clientX, y: event.clientY }, rect)
      );
    };
    const foreignControl = (target) => {
      if (!target || target === this.hit || typeof target.closest !== 'function') return false;
      return Boolean(
        target.closest('button, a, input, textarea, select, [role="button"], [role="dialog"], [role="menu"]')
      );
    };
    this._stagedOnDown = (event) => {
      this._stagedSuppressClick = false;
      if (event.isPrimary === false) return;
      if (event.button != null && event.button !== 0) return;
      if (!this.isArmed() || foreignControl(event.target)) return;
      const res = this._stagedController.pointerdown({
        zone: zoneAt(event),
        clientX: event.clientX,
        clientY: event.clientY
      });
      this._stagedPointerId = res.handled ? event.pointerId ?? null : null;
      if (res.handled) this._stagedSuppressClick = true;
    };
    this._stagedOnMove = (event) => {
      if (this._stagedPointerId == null && !this._stagedController.isActive()) return;
      this._stagedController.pointermove({ clientX: event.clientX, clientY: event.clientY });
    };
    this._stagedOnUp = (event) => {
      if (!this._stagedController.isActive()) return;
      this._stagedController.pointerup({ clientX: event.clientX, clientY: event.clientY });
      this._stagedPointerId = null;
      // A release outside the hit button fires no click; don't let the
      // suppression swallow a later keyboard (Enter/Space) tap.
      setTimeout(() => {
        this._stagedSuppressClick = false;
      }, 0);
      this._setStagedSway(false);
      this._applyDeferredStagedDisarm();
    };
    this._stagedOnCancel = () => {
      this._stagedController.pointercancel();
      this._stagedPointerId = null;
      this._setStagedSway(false);
      this._applyDeferredStagedDisarm();
    };
    this.hit.addEventListener(
      'click',
      (event) => {
        if (!this._stagedSuppressClick) return;
        this._stagedSuppressClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      },
      true
    );
    document.addEventListener('pointerdown', this._stagedOnDown, true);
    document.addEventListener('pointermove', this._stagedOnMove, true);
    document.addEventListener('pointerup', this._stagedOnUp, true);
    document.addEventListener('pointercancel', this._stagedOnCancel, true);
  }

  _onStagedPettingTrigger(detail) {
    if (detail?.motionHint === 'gentle-sway') this._setStagedSway(true);
    this.setHintVisible(false);
    this.handlers.onStagedPetting?.(detail);
    this.root.dispatchEvent(
      new CustomEvent(YIN_STAGED_PETTING_EVENT, { detail, bubbles: true })
    );
  }

  _setStagedSway(on) {
    const stage = document.getElementById('sprite-stage');
    if (!stage) return;
    stage.classList.toggle('ft-yin-gentle-sway', Boolean(on));
  }

  _unbindStagedPetting() {
    if (!this._stagedOnDown) return;
    document.removeEventListener('pointerdown', this._stagedOnDown, true);
    document.removeEventListener('pointermove', this._stagedOnMove, true);
    document.removeEventListener('pointerup', this._stagedOnUp, true);
    document.removeEventListener('pointercancel', this._stagedOnCancel, true);
    this._stagedController?.dispose();
    this._setStagedSway(false);
  }

  /**
   * @param {boolean} armed
   */
  setArmed(armed) {
    this._armed = Boolean(armed);
    // Stage 1 playback makes canPlayIdleYinTap false, so main disarms the
    // anchor right after a head press. Cancelling / hiding here would end the
    // hold before Stage 2 (>=1000ms) and Stage 3 (>3000ms) can fire. Record
    // the disarmed state (new presses are refused) but let the active gesture
    // run until it genuinely ends; then apply the deferred hidden state.
    if (!this._armed && this._stagedController?.isActive()) {
      if (this.hint) {
        this.hint.hidden = true;
        this._clearHintLayout();
      }
      return;
    }
    this._syncVisibility();
  }

  /** Hide the anchor once a staged gesture ended while it was disarmed. */
  _applyDeferredStagedDisarm() {
    if (!this._armed && !this._stagedController?.isActive()) this._syncVisibility();
  }

  isArmed() {
    return this._armed && !this.root.hidden;
  }

  /**
   * First-run jade bubble above the forehead hit. Hidden after first tap.
   * @param {boolean} show
   */
  setHintVisible(show) {
    if (!this.hint) return;
    const on = Boolean(show) && this._armed;
    this.hint.hidden = !on;
    if (on) this._scheduleHintLayout();
    else this._clearHintLayout();
  }

  isHintVisible() {
    return Boolean(this.hint) && !this.hint.hidden;
  }

  dispose() {
    this._unbindStagedPetting();
    this._applyDeferredStagedDisarm();
    this._unsubLocale?.();
    this._teardownHintLayoutListeners();
    this.root.remove();
  }


  _scheduleHintLayout() {
    this._ensureHintLayoutListeners();
    const run = () => this._layoutHint();
    // Sync first paint when layout is already available (tests / warm Idle).
    run();
    if (typeof requestAnimationFrame === 'function') {
      if (this._hintLayoutRaf) cancelAnimationFrame(this._hintLayoutRaf);
      this._hintLayoutRaf = requestAnimationFrame(() => {
        this._hintLayoutRaf = 0;
        run();
      });
    }
    // TODAY / landscape can mount a tick later on cold Idle — remeasure twice.
    if (typeof setTimeout === 'function') {
      clearTimeout(this._hintLayoutT0);
      clearTimeout(this._hintLayoutT1);
      this._hintLayoutT0 = setTimeout(run, 120);
      this._hintLayoutT1 = setTimeout(run, 400);
    }
  }

  _clearHintLayout() {
    if (this._hintLayoutRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._hintLayoutRaf);
      this._hintLayoutRaf = 0;
    }
    if (typeof clearTimeout === 'function') {
      clearTimeout(this._hintLayoutT0);
      clearTimeout(this._hintLayoutT1);
      this._hintLayoutT0 = 0;
      this._hintLayoutT1 = 0;
    }
    if (!this.hint) return;
    this.hint.style.top = '';
    this.hint.style.left = '';
    this.hint.style.transform = '';
    this.hint.style.maxWidth = '';
  }

  _ensureHintLayoutListeners() {
    if (this._hintLayoutListening) return;
    this._hintLayoutListening = true;
    this._onHintViewportChange = () => {
      if (!this.isHintVisible()) return;
      this._scheduleHintLayout();
    };
    window.addEventListener('resize', this._onHintViewportChange);
    // Landscape "Got it" / TODAY reflow can clear obstacles without a resize.
    if (typeof MutationObserver === 'function') {
      this._hintMutationObserver = new MutationObserver(() => {
        if (!this.isHintVisible()) return;
        this._layoutHint();
      });
      const watch = (el) => {
        if (!el) return;
        this._hintMutationObserver.observe(el, {
          attributes: true,
          attributeFilter: ['hidden', 'aria-hidden', 'class', 'style']
        });
      };
      watch(document.getElementById('ft-landscape-suggest'));
      watch(document.getElementById('ft-home-v2-skeleton-left-today'));
      watch(document.getElementById('ft-home-v2-left'));
    }
  }

  _teardownHintLayoutListeners() {
    if (this._hintLayoutRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._hintLayoutRaf);
      this._hintLayoutRaf = 0;
    }
    if (typeof clearTimeout === 'function') {
      clearTimeout(this._hintLayoutT0);
      clearTimeout(this._hintLayoutT1);
      this._hintLayoutT0 = 0;
      this._hintLayoutT1 = 0;
    }
    if (this._onHintViewportChange) {
      window.removeEventListener('resize', this._onHintViewportChange);
      this._onHintViewportChange = null;
    }
    this._hintMutationObserver?.disconnect?.();
    this._hintMutationObserver = null;
    this._hintLayoutListening = false;
  }

  /**
   * Measure landscape + TODAY chrome and drop the tip below them when they
   * cover the default ~30% band (375 home v2 phone). Wide layouts that do
   * not overlap keep the CSS default.
   */
  _layoutHint() {
    if (!this.hint || this.hint.hidden || !this._armed) return;
    // Reset inline overrides so getBoundingClientRect reflects CSS defaults.
    this.hint.style.top = '';
    this.hint.style.left = '';
    this.hint.style.transform = '';
    this.hint.style.maxWidth = '';

    const rect = this.hint.getBoundingClientRect();
    if (!(rect.width > 0) || !(rect.height > 0)) return;

    /** @type {DOMRect[]} */
    const obstacles = [];
    for (const id of ['ft-landscape-suggest', 'ft-home-v2-skeleton-left-today']) {
      const el = document.getElementById(id);
      if (!el || el.hidden) continue;
      if (el.getAttribute('aria-hidden') === 'true') continue;
      try {
        if (getComputedStyle(el).visibility === 'hidden') continue;
      } catch {
        // jsdom / headless without layout
      }
      const box = el.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) obstacles.push(box);
    }

    const moved = avoidHomeChromeForIdleYinTapHint({
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      obstacles,
      viewportWidth: window.innerWidth || 0,
      viewportHeight: window.innerHeight || 0
    });
    if (!moved) return;

    const rootBox = this.root.getBoundingClientRect();
    const localTop = moved.top - rootBox.top;
    const localLeft = moved.left - rootBox.left + rect.width / 2;
    this.hint.style.top = `${Math.round(localTop)}px`;
    this.hint.style.left = `${Math.round(localLeft)}px`;
    // CSS default uses translate(-50%, calc(-100% - 10px)); after an absolute
    // top/left write we only need the horizontal centering nudge.
    this.hint.style.transform = 'translate(-50%, 0)';
    this.hint.style.maxWidth = `min(280px, calc(100vw - 32px))`;
  }

  _syncCopy() {
    const label = t('IDLE_YIN_TAP_ARIA');
    this.hit.setAttribute('aria-label', label);
    if (this.hint) this.hint.textContent = t('IDLE_YIN_TAP_HINT');
  }

  _syncVisibility() {
    const show = this._armed;
    this.root.hidden = !show;
    this.root.setAttribute('aria-hidden', show ? 'false' : 'true');
    if (!show && this.hint) {
      this.hint.hidden = true;
      this._clearHintLayout();
    }
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .idle-yin-tap-anchor {
        position: absolute;
        inset: 0;
        z-index: ${Z.CLUSTER};
        pointer-events: none;
      }
      .idle-yin-tap-anchor__hit {
        position: absolute;
        left: 50%;
        top: ${IDLE_YIN_TAP_HIT_LAYOUT.top};
        width: ${IDLE_YIN_TAP_HIT_LAYOUT.width};
        height: ${IDLE_YIN_TAP_HIT_LAYOUT.height};
        transform: ${IDLE_YIN_TAP_HIT_LAYOUT.transform};
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: 48% 48% 42% 42%;
        background: transparent;
        cursor: pointer;
        pointer-events: auto;
        -webkit-tap-highlight-color: transparent;
      }
      .idle-yin-tap-anchor__hit:focus-visible {
        outline: 2px solid rgba(196, 154, 74, 0.45);
        outline-offset: 4px;
      }
      .idle-yin-tap-anchor__hint {
        position: absolute;
        left: 50%;
        top: ${IDLE_YIN_TAP_HIT_LAYOUT.top};
        z-index: ${Z.LOCAL};
        max-width: min(280px, calc(100vw - 48px));
        margin: 0;
        padding: 10px 16px;
        transform: translate(-50%, calc(-100% - 10px));
        text-align: center;
        pointer-events: none;
        color: #2c2c2e;
        font-size: 14px;
        font-weight: 560;
        line-height: 1.45;
        letter-spacing: 0.01em;
        background: rgba(255, 255, 255, 0.90);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(255, 255, 255, 0.72);
        border-radius: 20px;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.08), 0 2px 6px rgba(0, 0, 0, 0.04);
      }
      /*
       * Messages (in-app notification center) is a translucent glass card.
       * The idle hint bubble is centred on Yin and reaches past the card's
       * left edge, so it both pokes out and shows through the card.
       * Hide only the bubble while Messages is open; it returns on close.
       */
      body:has(#in-app-notification-center-panel.is-open:not([hidden]))
        .idle-yin-tap-anchor__hint {
        display: none !important;
      }
      /*
       * Home greeting banner (#in-app-reminder-banner) sits over Yin's head
       * band and is translucent, so the idle hint bubble below it pokes out
       * and shows through. Hide only the bubble while the banner is on screen
       * (including its fade-out, until [hidden] is restored); it returns on
       * close. Visibility only: the JS-owned hidden attribute and the seen
       * flag are untouched, and the bubble has no auto-hide timer.
       */
      body:has(#in-app-reminder-banner:not([hidden]))
        .idle-yin-tap-anchor__hint {
        display: none !important;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop .idle-yin-tap-anchor__hint,
      body.ft-home-layout-v2.ft-home-v2-tablet .idle-yin-tap-anchor__hint {
        top: ${IDLE_YIN_TAP_WIDE_V2_HINT_LAYOUT.top};
        max-width: ${IDLE_YIN_TAP_WIDE_V2_HINT_LAYOUT.maxWidth};
        transform: ${IDLE_YIN_TAP_WIDE_V2_HINT_LAYOUT.transform};
      }
      @media (max-width: 479px) {
        .idle-yin-tap-anchor__hit {
          width: min(156px, 46vw);
          height: min(260px, 42vh);
        }
        .idle-yin-tap-anchor__hint {
          max-width: min(260px, calc(100vw - 32px));
          padding: 8px 14px;
          font-size: 13px;
        }
      }
      body.ft-home-layout-v2.ft-home-v2-phone .idle-yin-tap-anchor__hit {
        top: ${IDLE_YIN_TAP_PHONE_V2_HIT_LAYOUT.top};
        width: ${IDLE_YIN_TAP_PHONE_V2_HIT_LAYOUT.width};
        height: ${IDLE_YIN_TAP_PHONE_V2_HIT_LAYOUT.height};
        transform: ${IDLE_YIN_TAP_PHONE_V2_HIT_LAYOUT.transform};
      }
      /* T122 staged petting · plan A deep-relax approximation (stage 3). */
      #sprite-stage.ft-yin-gentle-sway {
        animation: ft-yin-gentle-sway 2.4s ease-in-out infinite;
      }
      @keyframes ft-yin-gentle-sway {
        0%, 100% { translate: 0 0; }
        50% { translate: 4px 0; }
      }
    `;
    document.head.appendChild(style);
  }
}
