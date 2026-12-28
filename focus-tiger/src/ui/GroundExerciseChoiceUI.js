/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Idle menu → Ground exercise choice layer (Feel the Ground / Look Around).
 * T133-K1: line-drawn SVG icons instead of system emoji; each card names when
 * it helps and that it takes about a minute. Cards are warm cream frosted
 * glass (shared secondary tokens); Close stays a quiet ghost button.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { OVERLAY_OUTSIDE_DISMISS } from '../core/overlaySlotContractRegistry.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import {
  OVERLAY_BACKDROP_FADE_MS,
  createOverlayBackdrop,
  hideOverlayBackdrop,
  showOverlayBackdrop
} from './overlayBackdrop.js';
import { RESET_ROUTES } from './resetPracticeRoutes.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import { Z } from './zIndexLayers.js';
import {
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

/** @typedef {import('./resetPracticeRoutes.js').ResetRoute} ResetRoute */

const STYLE_ID = 'ground-exercise-choice-styles-v2';
const FADE_MS = OVERLAY_BACKDROP_FADE_MS;

const SVG_OPEN =
  '<svg class="ground-exercise-choice__icon-svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';

/** Minimal line icons in the Quiet Space style (no system emoji). */
export const GROUND_EXERCISE_CHOICE_ICONS = Object.freeze({
  // Ground: a seated figure resting on a steady horizon line.
  [RESET_ROUTES.GROUND]:
    SVG_OPEN +
    '<circle cx="12" cy="5.5" r="2.2"/><path d="M12 8.4v4.2"/><path d="M8.2 15.2c0-1.8 1.7-2.8 3.8-2.8s3.8 1 3.8 2.8"/><path d="M6.4 15.2h11.2"/><path d="M3.5 19h17"/></svg>',
  // Look around: an open eye above a soft horizon.
  [RESET_ROUTES.LOOK]:
    SVG_OPEN +
    '<path d="M2.8 12s3.4-5.4 9.2-5.4S21.2 12 21.2 12s-3.4 5.4-9.2 5.4S2.8 12 2.8 12Z"/><circle cx="12" cy="12" r="2.4"/><path d="M5 19.5h14"/></svg>'
});

/**
 * @type {readonly { route: ResetRoute, labelKey: string, sceneKey: string, durationKey: string }[]}
 */
const CHOICES = Object.freeze([
  {
    route: RESET_ROUTES.GROUND,
    labelKey: 'GROUND_EXERCISE_FEEL_LABEL',
    sceneKey: 'T133_GROUND_CHOICE_FEEL_SCENE',
    durationKey: 'T133_GROUND_CHOICE_DURATION'
  },
  {
    route: RESET_ROUTES.LOOK,
    labelKey: 'GROUND_EXERCISE_LOOK_LABEL',
    sceneKey: 'T133_GROUND_CHOICE_LOOK_SCENE',
    durationKey: 'T133_GROUND_CHOICE_DURATION'
  }
]);

/**
 * 375 phone home v2: #ground-exercise-choice lives inside #ui-overlay (z10),
 * below the v2 left column (CLUSTER 12), narrow home CTAs (DOCK 16), and narrow
 * idle shell (NARROW_SHELL 30). Lift #ui-overlay to JOURNEY_LOG_DIM (31) —
 * above home chrome and below the phone top bar (NARROW_STAGE 32) — only while
 * the panel is open, and clamp height within the safe phone viewport.
 */
export function groundExerciseChoiceNarrowLayerCss() {
  return `
      .ground-exercise-choice[hidden] {
        display: none !important;
      }
      @media (max-width: 479px) {
        body.ft-home-layout-v2.ft-home-v2-phone:has(#ground-exercise-choice:not([hidden])) #ui-overlay {
          z-index: ${Z.JOURNEY_LOG_DIM};
        }
        body.ft-home-layout-v2.ft-home-v2-phone #ground-exercise-choice {
          bottom: calc(env(safe-area-inset-bottom, 0px) + 16vh);
          max-height: calc(
            100dvh - env(safe-area-inset-top, 0px) - var(--ft-v2-topbar-height, 48px) -
              var(--ft-v2-topbar-gap, 8px) - env(safe-area-inset-bottom, 0px) - 24px
          );
          overflow-y: auto;
        }
      }
  `;
}

export class GroundExerciseChoiceUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {(route: ResetRoute) => void} [handlers.onSelect]
   * @param {() => void} [handlers.onOpen]
   * @param {() => void} [handlers.onClose]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._open = false;
    /** One choice per open; reset on the next open. */
    this._choiceLocked = false;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._hideTimer = null;
    /** @type {(() => void) | null} */
    this._popEscapeLayer = null;

    this.backdrop = createOverlayBackdrop(mountRoot, {
      id: 'ground-exercise-choice-backdrop',
      testId: 'ground-exercise-choice-backdrop',
      zIndex: Z.OVERLAY_DIM,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
      onDismiss: () => this.close()
    });

    this.root = createGlassCard({
      id: 'ground-exercise-choice',
      className: 'ground-exercise-choice',
      deck: true
    });
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'ground-exercise-choice-title');
    this.root.dataset.testid = 'ground-exercise-choice';

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'ground-exercise-choice-title';
    this.titleEl.className = 'ground-exercise-choice__title';

    this.actions = document.createElement('div');
    this.actions.className = 'ground-exercise-choice__actions';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className =
      'ground-exercise-choice__btn ground-exercise-choice__btn--ghost';
    this.closeBtn.dataset.testid = 'ground-exercise-choice-close';
    this.closeBtn.addEventListener('click', () => this.close());

    this.actions.appendChild(this.closeBtn);
    this.root.append(this.titleEl, this.actions);
    mountRoot.appendChild(this.root);

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._refreshTexts());
    this._refreshTexts();
  }

  /** @returns {boolean} */
  isOpen() {
    return this._open;
  }

  open() {
    if (this._open) {
      this._refreshTexts();
      return;
    }
    this._open = true;
    this._choiceLocked = false;
    this._clearHideTimer();
    this._popEscapeLayer?.();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'ground-exercise-choice',
      dismiss: () => this.close()
    });
    showOverlayBackdrop(this.backdrop);
    this.root.hidden = false;
    this.root.getBoundingClientRect();
    this.root.classList.add('is-visible');
    this._refreshTexts();
    const firstChoice = this.actions.querySelector(
      '.ground-exercise-choice__btn--choice'
    );
    (firstChoice || this.closeBtn).focus({ preventScroll: true });
    this.handlers.onOpen?.();
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    hideOverlayBackdrop(this.backdrop);
    this.root.classList.remove('is-visible');
    this._clearHideTimer();
    this._hideTimer = window.setTimeout(() => {
      this._hideTimer = null;
      if (!this._open) this.root.hidden = true;
    }, FADE_MS + 40);
    this.handlers.onClose?.();
  }

  _clearHideTimer() {
    if (this._hideTimer) window.clearTimeout(this._hideTimer);
    this._hideTimer = null;
  }

  destroy() {
    this._clearHideTimer();
    this._unsubLocale?.();
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    this.backdrop.remove();
    this.root.remove();
  }

  _refreshTexts() {
    this.titleEl.textContent = t('GROUND_EXERCISE_MENU_LABEL');
    const closeLabel = t('GROUND_EXERCISE_CLOSE');
    this.closeBtn.textContent = closeLabel;
    this.closeBtn.setAttribute('aria-label', closeLabel);

    this.actions
      .querySelectorAll('.ground-exercise-choice__btn--choice')
      .forEach((btn) => btn.remove());

    const insertBefore = this.closeBtn;
    for (const choice of CHOICES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'ground-exercise-choice__btn ground-exercise-choice__btn--choice';
      btn.dataset.route = choice.route;
      btn.dataset.testid = `ground-exercise-${choice.route}`;
      const label = t(choice.labelKey);
      const scene = t(choice.sceneKey);
      const duration = t(choice.durationKey);
      btn.setAttribute('aria-label', `${label}. ${scene} ${duration}`);
      btn.innerHTML =
        `<span class="ground-exercise-choice__emoji ground-exercise-choice__icon" aria-hidden="true">${GROUND_EXERCISE_CHOICE_ICONS[choice.route]}</span>` +
        '<span class="ground-exercise-choice__text">' +
        `<span class="ground-exercise-choice__label">${label}</span>` +
        `<span class="ground-exercise-choice__scene" data-testid="ground-exercise-${choice.route}-scene">${scene}</span>` +
        `<span class="ground-exercise-choice__duration" data-testid="ground-exercise-${choice.route}-duration">${duration}</span>` +
        '</span>';
      btn.addEventListener('click', () => {
        if (!this._open || this._choiceLocked) return;
        this._choiceLocked = true;
        this.handlers.onSelect?.(choice.route);
      });
      this.actions.insertBefore(btn, insertBefore);
    }
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .ground-exercise-choice {
        position: fixed;
        left: 50%;
        bottom: calc(env(safe-area-inset-bottom, 0px) + 18vh);
        transform: translateX(-50%) translateY(12px);
        width: min(92vw, 380px);
        z-index: ${Z.GLASS_CARD};
        opacity: 0;
        pointer-events: none;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
      }
      .ground-exercise-choice.is-visible {
        opacity: 1;
        pointer-events: auto;
        transform: translateX(-50%) translateY(0);
      }
      .ground-exercise-choice__title {
        margin: 0 0 12px;
        text-align: center;
        font-size: 1.05rem;
        font-weight: 600;
        color: var(--ft-text-primary, #2c2418);
      }
      .ground-exercise-choice__actions {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 16px;
        border-radius: ${GLASS_RADIUS};
        background: ${GLASS_FILL_STRONG};
        border: ${GLASS_BORDER};
        box-shadow: ${GLASS_SHADOW};
        backdrop-filter: ${GLASS_BLUR_CSS};
      }
      .ground-exercise-choice__btn {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        width: 100%;
        min-height: 48px;
        border: none;
        border-radius: 12px;
        font-size: 1rem;
        cursor: pointer;
      }
      .ground-exercise-choice__btn--choice {
        justify-content: flex-start;
        gap: 14px;
        padding: 12px 14px;
        text-align: left;
        background: ${SECONDARY_BTN_BG};
        border: 1px solid ${SECONDARY_BTN_BORDER};
        color: ${SECONDARY_BTN_TEXT};
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        transition: background 160ms ease, transform 160ms ease;
      }
      .ground-exercise-choice__btn--choice:hover {
        background: ${SECONDARY_BTN_BG_HOVER};
      }
      .ground-exercise-choice__btn--choice:active {
        transform: scale(0.98);
      }
      .ground-exercise-choice__btn--choice:focus-visible,
      .ground-exercise-choice__btn--ghost:focus-visible {
        outline: 2px solid rgba(165, 130, 46, 0.7);
        outline-offset: 2px;
      }
      .ground-exercise-choice__btn--ghost {
        background: transparent;
        color: var(--ft-text-muted, #6b5f52);
      }
      .ground-exercise-choice__emoji {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 auto;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background: rgba(255, 252, 245, 0.7);
        border: 1px solid rgba(165, 130, 46, 0.28);
        color: rgb(142, 110, 33);
        line-height: 1;
      }
      .ground-exercise-choice__icon-svg {
        display: block;
      }
      .ground-exercise-choice__text {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .ground-exercise-choice__label {
        font-size: 1rem;
        font-weight: 600;
        line-height: 1.35;
      }
      .ground-exercise-choice__scene {
        font-size: 0.82rem;
        line-height: 1.45;
        color: rgba(44, 31, 20, 0.78);
      }
      .ground-exercise-choice__duration {
        font-size: 0.76rem;
        line-height: 1.4;
        letter-spacing: 0.02em;
        color: rgb(142, 110, 33);
      }
      .ground-exercise-choice:lang(ja) .ground-exercise-choice__label,
      .ground-exercise-choice:lang(ja) .ground-exercise-choice__scene,
      .ground-exercise-choice:lang(ja) .ground-exercise-choice__duration,
      .ground-exercise-choice:lang(ja) .ground-exercise-choice__title {
        word-break: auto-phrase;
        overflow-wrap: anywhere;
        line-break: strict;
      }
      @media (prefers-reduced-motion: reduce) {
        .ground-exercise-choice,
        .ground-exercise-choice__btn--choice {
          transition: none;
        }
        .ground-exercise-choice__btn--choice:active {
          transform: none;
        }
      }
      ${groundExerciseChoiceNarrowLayerCss()}
    `;
    document.head.appendChild(style);
  }
}
