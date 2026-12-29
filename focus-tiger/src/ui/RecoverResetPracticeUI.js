/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Ground exercise micro-practices — Feel the Ground / Look Around (Idle menu).
 *
 * T133-K1: one spacious step card at a time, a soft settling halo and quiet
 * progress dots (no countdown numbers). The user can tap Next at their own
 * pace, or let the calm auto-advance carry them. Next / Done use the shared
 * warm ochre gold primary tokens. Yin is present sparingly: one short line at
 * the opening and one at the close, through the T127 scene-speech guardrails
 * ("Yin speaks with you", desktop bridge only, EN/JA only), and silent
 * otherwise.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  maybeSpeakPracticeAnnouncement,
  resetPracticeAnnouncementCue
} from '../core/systemTtsAnnouncements.js';
import { createYinSceneLineSpeech } from '../core/yinSceneLineSpeech.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import { homeClearanceBottomCss } from './homeChromeClearance.js';
import { shouldIgnoreOutsideDismissTarget } from './outsideDismissGuard.js';
import { RESET_ROUTES } from './resetPracticeRoutes.js';
import {
  createClarityPracticeSession,
  offerClarityBeforePrompt,
  mountClarityAfterInCompletion
} from './clarityMomentsPracticeWiring.js';
import { Z } from './zIndexLayers.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT
} from './buttonStyles.js';

const ROOT_ID = 'recover-reset-practice';
const STYLE_ID = 'recover-reset-practice-styles-v2';
const FADE_MS = 320;
const LOOK_STEP_MS = 9_000;

/** @typedef {import('./resetPracticeRoutes.js').ResetRoute} ResetRoute */

/** @type {readonly { key: string, durationMs: number }[]} */
const GROUND_PHASES = Object.freeze([
  { key: 'RESET_GROUND_INTRO', durationMs: 13_000 },
  { key: 'RESET_GROUND_FEET', durationMs: 13_000 },
  { key: 'RESET_GROUND_SEAT', durationMs: 13_000 },
  { key: 'RESET_GROUND_HERE', durationMs: 13_000 }
]);

/** @type {readonly string[]} */
const LOOK_STEPS = Object.freeze([
  'RESET_LOOK_INTRO',
  'RESET_LOOK_SEE',
  'RESET_LOOK_TOUCH',
  'RESET_LOOK_HEAR',
  'RESET_LOOK_SMELL',
  'RESET_LOOK_ONE'
]);

/** Opening / closing companion lines (T127 guardrails decide whether they are spoken). */
export const T133_GROUNDING_VOICE_CUES = Object.freeze({
  [RESET_ROUTES.GROUND]: Object.freeze({
    open: 'T133_GROUND_VOICE_OPEN',
    close: 'T133_GROUND_VOICE_CLOSE'
  }),
  [RESET_ROUTES.LOOK]: Object.freeze({
    open: 'T133_LOOK_VOICE_OPEN',
    close: 'T133_LOOK_VOICE_CLOSE'
  })
});

/**
 * @param {number} total
 * @param {number} current index of the active step; >= total marks the close
 * @returns {string}
 */
function progressDotsHtml(total, current) {
  const dots = [];
  for (let i = 0; i < total; i += 1) {
    const state = i < current ? ' is-done' : i === current ? ' is-current' : '';
    dots.push(`<span class="recover-reset-practice__dot${state}"></span>`);
  }
  return `<div class="recover-reset-practice__progress" data-testid="recover-reset-progress" aria-hidden="true">${dots.join('')}</div>`;
}

export class RecoverResetPracticeUI {
  /**
   * @param {HTMLElement} container
   * @param {object} deps
   * @param {() => boolean} deps.requestSlot
   * @param {() => void} deps.releaseSlot
   * @param {() => void} [deps.onClose]
   * @param {() => void} [deps.onPracticeStart]
   * @param {() => void} [deps.onPracticeEnd]
   * @param {{ start: (text: string) => boolean, stop: () => void, destroy?: () => void }} [deps.yinSceneSpeech]
   */
  constructor(container, { requestSlot, releaseSlot, onClose, onPracticeStart, onPracticeEnd, yinSceneSpeech }) {
    this.container = container;
    this.requestSlot = requestSlot;
    this.releaseSlot = releaseSlot;
    this.onClose = onClose;
    this.onPracticeStart = onPracticeStart;
    this.onPracticeEnd = onPracticeEnd;
    this._yinSceneSpeech = yinSceneSpeech ?? null;
    this._ownsYinSceneSpeech = !yinSceneSpeech;
    /** @type {HTMLElement | null} */
    this.root = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._phaseTimer = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._fadeTimer = null;
    /** @type {HTMLElement | null} node still fading out after hide() */
    this._fadingRoot = null;
    /** @type {(() => void) | null} */
    this._popEscapeLayer = null;
    this._visible = false;
    /** @type {ResetRoute | null} */
    this._activeRoute = null;
    this._groundPhaseIndex = 0;
    this._lookStepIndex = 0;
    this._boundOutsideDismiss = this._handleOutsideDismiss.bind(this);
    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => {
      if (this._visible && this.root) this._refreshVisibleCopy();
    });
  }

  /** @returns {boolean} */
  isVisible() {
    return this._visible;
  }

  resetSession() {
    this.hide({ immediate: true });
  }

  /**
   * @param {ResetRoute} route
   * @returns {boolean}
   */
  show(route) {
    if (route !== RESET_ROUTES.GROUND && route !== RESET_ROUTES.LOOK) return false;
    if (this._visible) this.hide({ immediate: true });
    if (!this.requestSlot()) return false;
    // Reopening during the previous fade-out: drop the fading node so two
    // roots never share the same id while the old one fades.
    this._removeFadingRoot();

    const root = document.createElement('div');
    root.id = ROOT_ID;
    root.className = 'recover-reset-practice';
    root.dataset.testid = ROOT_ID;
    root.dataset.route = route;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-live', 'polite');
    root.setAttribute('aria-label', t('GROUND_EXERCISE_MENU_LABEL'));

    const panel = document.createElement('div');
    panel.className = 'recover-reset-practice__panel';
    root.appendChild(panel);

    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'recover-reset-practice__dismiss';
    dismiss.dataset.testid = 'recover-reset-practice-dismiss';
    dismiss.setAttribute('aria-label', t('RESET_DISMISS') || 'Close');
    dismiss.textContent = '✕';
    dismiss.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this._finishPractice();
    });
    root.appendChild(dismiss);

    root.style.bottom = homeClearanceBottomCss();
    root.style.top = 'auto';

    this.container.appendChild(root);
    this.root = root;
    this._visible = true;
    this._activeRoute = route;
    resetPracticeAnnouncementCue();
    this._popEscapeLayer?.();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: ROOT_ID,
      dismiss: () => this._finishPractice()
    });
    this.onPracticeStart?.();

    document.addEventListener('pointerdown', this._boundOutsideDismiss, true);
    root.getBoundingClientRect();
    root.classList.add('is-visible');

    if (route === RESET_ROUTES.GROUND) {
      this._groundPhaseIndex = 0;
      this._claritySession = createClarityPracticeSession('grounding');
      this._clarityBeforePending = true;
      panel.replaceChildren();
      offerClarityBeforePrompt(this._claritySession, panel, () => {
        this._clarityBeforePending = false;
        if (this._visible && this._activeRoute === RESET_ROUTES.GROUND) {
          this._startGroundPractice(panel);
        }
      });
    } else {
      this._lookStepIndex = 0;
      this._startLookPractice(panel);
    }
    this._speakCue('open');
    return true;
  }

  /**
   * @param {{ immediate?: boolean }} [opts]
   */
  hide(opts = {}) {
    // Already fading out with nothing visible: a repeated non-immediate hide
    // must not cancel the pending removal and strand the fading node.
    if (!opts.immediate && !this.root && this._fadingRoot) return;
    this._clearPhaseTimer();
    if (this._fadeTimer) {
      clearTimeout(this._fadeTimer);
      this._fadeTimer = null;
    }
    document.removeEventListener('pointerdown', this._boundOutsideDismiss, true);

    const root = this.root;
    this.root = null;
    const wasVisible = this._visible;
    this._visible = false;
    this._activeRoute = null;
    if (wasVisible) {
      this._popEscapeLayer?.();
      this._popEscapeLayer = null;
      this._stopSpeech();
      this.releaseSlot();
      this.onPracticeEnd?.();
    }
    if (opts.immediate) this._removeFadingRoot();
    if (!root) return;
    if (opts.immediate) {
      root.remove();
      return;
    }
    root.classList.remove('is-visible');
    this._fadingRoot = root;
    this._fadeTimer = window.setTimeout(() => {
      this._fadeTimer = null;
      root.remove();
      if (this._fadingRoot === root) this._fadingRoot = null;
    }, FADE_MS + 40);
  }

  /** Remove a node left mid fade-out (reopen / destroy must not orphan it). */
  _removeFadingRoot() {
    if (this._fadingRoot) {
      this._fadingRoot.remove();
      this._fadingRoot = null;
    }
  }

  destroy() {
    this._unsubLocale?.();
    this.hide({ immediate: true });
    this._removeFadingRoot();
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    if (this._ownsYinSceneSpeech && this._yinSceneSpeech) {
      try {
        this._yinSceneSpeech.destroy?.();
      } catch {
        /* silent */
      }
    }
    this._yinSceneSpeech = null;
  }

  _finishPractice() {
    this.hide();
    this.onClose?.();
  }

  /** Lazily create the T127 helper so constructing the panel never touches audio. */
  _speech() {
    if (!this._yinSceneSpeech && this._ownsYinSceneSpeech) {
      try {
        this._yinSceneSpeech = createYinSceneLineSpeech();
      } catch {
        this._yinSceneSpeech = null;
      }
    }
    return this._yinSceneSpeech;
  }

  /**
   * Speak one short companion line. Never throws; silent when the preference
   * is off, on web / without a desktop voice bridge, or for ZH.
   * @param {'open' | 'close'} moment
   */
  _speakCue(moment) {
    const route = this._activeRoute;
    const cues = route ? T133_GROUNDING_VOICE_CUES[route] : null;
    if (!cues) return false;
    try {
      const speech = this._speech();
      if (!speech || typeof speech.start !== 'function') return false;
      speech.stop?.();
      const spoke = speech.start(t(cues[moment])) === true;
      if (!spoke && moment === 'close') {
        // Keep the existing end-of-practice announcement path (A9 end-voice
        // contract) when the T127 companion line stayed silent.
        maybeSpeakPracticeAnnouncement({ text: t(cues.close), cueId: cues.close });
      }
      return spoke;
    } catch {
      return false;
    }
  }

  _stopSpeech() {
    try {
      this._yinSceneSpeech?.stop?.();
    } catch {
      /* silent */
    }
  }

  /**
   * @param {HTMLElement} panel
   */
  _startGroundPractice(panel) {
    const renderPhase = () => {
      if (!this.root || this._activeRoute !== RESET_ROUTES.GROUND) return;
      const phase = GROUND_PHASES[this._groundPhaseIndex];
      if (!phase) {
        // M-32: outro stays open until the user taps Done (no auto-close).
        panel.innerHTML = `
        <span class="recover-reset-practice__halo" aria-hidden="true"></span>
        ${progressDotsHtml(GROUND_PHASES.length, GROUND_PHASES.length)}
        <p class="recover-reset-practice__copy recover-reset-practice__copy--outro" data-testid="recover-reset-outro">${t('RESET_GROUND_OUTRO')}</p>
        <button type="button" class="recover-reset-practice__next recover-reset-practice__next--primary" data-testid="recover-reset-ground-done">${t('RESET_GROUND_DONE')}</button>
      `;
        this.root.classList.add('is-settled');
        this._speakCue('close');
        if (this._claritySession) {
          mountClarityAfterInCompletion(this._claritySession, panel);
        }
        const doneBtn = panel.querySelector('[data-testid="recover-reset-ground-done"]');
        doneBtn?.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          this._finishPractice();
        });
        return;
      }
      // M-32: Next button (Look Around pattern) + calmer auto-advance pacing.
      panel.innerHTML = `
        <span class="recover-reset-practice__halo" aria-hidden="true"></span>
        ${progressDotsHtml(GROUND_PHASES.length, this._groundPhaseIndex)}
        <p class="recover-reset-practice__copy">${t(phase.key)}</p>
        <button type="button" class="recover-reset-practice__next recover-reset-practice__next--primary" data-testid="recover-reset-ground-next">${t('RESET_GROUND_NEXT')}</button>
      `;
      this.root.classList.remove('is-settled');
      const nextBtn = panel.querySelector('[data-testid="recover-reset-ground-next"]');
      nextBtn?.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this._advanceGroundPhase(renderPhase);
      });
      this._phaseTimer = window.setTimeout(
        () => this._advanceGroundPhase(renderPhase),
        phase.durationMs
      );
    };
    renderPhase();
  }

  /**
   * @param {() => void} renderPhase
   */
  _advanceGroundPhase(renderPhase) {
    this._clearPhaseTimer();
    this._groundPhaseIndex += 1;
    renderPhase();
  }

  /**
   * @param {HTMLElement} panel
   */
  _startLookPractice(panel) {
    const renderStep = () => {
      if (!this.root || this._activeRoute !== RESET_ROUTES.LOOK) return;
      const key = LOOK_STEPS[this._lookStepIndex];
      if (!key) {
        panel.innerHTML = `
        <span class="recover-reset-practice__halo" aria-hidden="true"></span>
        ${progressDotsHtml(LOOK_STEPS.length, LOOK_STEPS.length)}
        <p class="recover-reset-practice__copy recover-reset-practice__copy--outro" data-testid="recover-reset-outro">${t('RESET_LOOK_OUTRO')}</p>`;
        this.root.classList.add('is-settled');
        this._speakCue('close');
        this._phaseTimer = window.setTimeout(() => this._finishPractice(), 2_500);
        return;
      }
      const isLast = this._lookStepIndex >= LOOK_STEPS.length - 1;
      panel.innerHTML = `
        <span class="recover-reset-practice__halo" aria-hidden="true"></span>
        ${progressDotsHtml(LOOK_STEPS.length, this._lookStepIndex)}
        <p class="recover-reset-practice__copy">${t(key)}</p>
        ${isLast ? '' : `<button type="button" class="recover-reset-practice__next recover-reset-practice__next--primary" data-testid="recover-reset-look-next">${t('RESET_LOOK_NEXT')}</button>`}
      `;
      this.root.classList.remove('is-settled');
      const nextBtn = panel.querySelector('.recover-reset-practice__next');
      nextBtn?.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this._advanceLookStep(renderStep);
      });
      if (!isLast) {
        this._phaseTimer = window.setTimeout(
          () => this._advanceLookStep(renderStep),
          LOOK_STEP_MS
        );
      } else {
        this._phaseTimer = window.setTimeout(() => this._advanceLookStep(renderStep), LOOK_STEP_MS);
      }
    };
    renderStep();
  }

  /**
   * @param {() => void} renderStep
   */
  _advanceLookStep(renderStep) {
    this._clearPhaseTimer();
    this._lookStepIndex += 1;
    renderStep();
  }

  _refreshVisibleCopy() {
    if (!this.root || !this._activeRoute) return;
    this.root.setAttribute('aria-label', t('GROUND_EXERCISE_MENU_LABEL'));
    const dismiss = this.root.querySelector('.recover-reset-practice__dismiss');
    if (dismiss) dismiss.setAttribute('aria-label', t('RESET_DISMISS') || 'Close');
    const panel = this.root.querySelector('.recover-reset-practice__panel');
    if (!panel) return;
    if (this._activeRoute === RESET_ROUTES.GROUND) {
      const phase = GROUND_PHASES[this._groundPhaseIndex];
      const copy = panel.querySelector('.recover-reset-practice__copy');
      if (phase) {
        if (copy) copy.textContent = t(phase.key);
        const nextBtn = panel.querySelector('[data-testid="recover-reset-ground-next"]');
        if (nextBtn) nextBtn.textContent = t('RESET_GROUND_NEXT');
      } else if (copy) {
        copy.textContent = t('RESET_GROUND_OUTRO');
        const doneBtn = panel.querySelector('[data-testid="recover-reset-ground-done"]');
        if (doneBtn) doneBtn.textContent = t('RESET_GROUND_DONE');
      }
    } else if (this._activeRoute === RESET_ROUTES.LOOK) {
      const key = LOOK_STEPS[this._lookStepIndex];
      const copy = panel.querySelector('.recover-reset-practice__copy');
      if (copy) copy.textContent = key ? t(key) : t('RESET_LOOK_OUTRO');
      const nextBtn = panel.querySelector('.recover-reset-practice__next');
      if (nextBtn) nextBtn.textContent = t('RESET_LOOK_NEXT');
    }
  }

  _clearPhaseTimer() {
    if (this._phaseTimer) {
      clearTimeout(this._phaseTimer);
      this._phaseTimer = null;
    }
  }

  /** @param {PointerEvent} ev */
  _handleOutsideDismiss(ev) {
    if (!this._visible || !this.root) return;
    const target = ev.target;
    if (!(target instanceof Node)) return;
    if (this.root.contains(target)) return;
    if (shouldIgnoreOutsideDismissTarget(target)) return;
    this._finishPractice();
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .recover-reset-practice {
        position: absolute;
        left: 50%;
        bottom: 72px;
        top: auto;
        z-index: ${Z.OVERLAY_DIM};
        width: min(420px, calc(100vw - 28px));
        margin: 0;
        padding: 0;
        opacity: 0;
        transform: translate(-50%, 14px);
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: auto;
      }
      .recover-reset-practice.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
      }
      .recover-reset-practice__panel {
        position: relative;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 30px 26px 26px;
        border: 1px solid rgba(196, 165, 116, 0.3);
        border-radius: 22px;
        background: rgba(255, 252, 245, 0.92);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        color: #3a2e22;
        box-shadow: 0 10px 28px rgba(58, 46, 34, 0.1);
      }
      .recover-reset-practice__halo {
        position: absolute;
        left: 50%;
        top: 46%;
        width: 220px;
        height: 220px;
        margin: -110px 0 0 -110px;
        border-radius: 50%;
        pointer-events: none;
        background: radial-gradient(circle, rgba(196, 165, 116, 0.26) 0%, rgba(196, 165, 116, 0.10) 45%, rgba(196, 165, 116, 0) 72%);
        animation: recover-reset-settle 7.5s ease-in-out infinite;
      }
      .recover-reset-practice.is-settled .recover-reset-practice__halo {
        background: radial-gradient(circle, rgba(165, 130, 46, 0.24) 0%, rgba(165, 130, 46, 0.08) 48%, rgba(165, 130, 46, 0) 74%);
      }
      @keyframes recover-reset-settle {
        0%, 100% { transform: scale(0.92); opacity: 0.7; }
        50% { transform: scale(1.06); opacity: 1; }
      }
      .recover-reset-practice__progress {
        position: relative;
        display: flex;
        gap: 8px;
        justify-content: center;
        margin: 0 0 18px;
      }
      .recover-reset-practice__dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: rgba(139, 115, 85, 0.22);
        transition: background 400ms ease, transform 400ms ease;
      }
      .recover-reset-practice__dot.is-done {
        background: rgba(165, 130, 46, 0.5);
      }
      .recover-reset-practice__dot.is-current {
        background: rgb(165, 130, 46);
        transform: scale(1.3);
      }
      .recover-reset-practice__copy {
        position: relative;
        margin: 0;
        max-width: 30ch;
        font-size: 1.02rem;
        line-height: 1.7;
        text-align: center;
        letter-spacing: 0.01em;
      }
      .recover-reset-practice__copy--outro {
        color: #2c2418;
      }
      .recover-reset-practice__next {
        position: relative;
        display: block;
        margin: 22px auto 0;
        min-width: 132px;
        min-height: 44px;
        padding: 10px 24px;
        border-radius: 999px;
        font: inherit;
        font-size: 0.92rem;
        cursor: pointer;
      }
      .recover-reset-practice__next--primary {
        border: 1px solid ${PRIMARY_BTN_BORDER};
        background: ${PRIMARY_BTN_BG};
        color: ${PRIMARY_BTN_TEXT};
        box-shadow: 0 4px 12px rgba(142, 110, 33, 0.22);
        transition: background 160ms ease;
      }
      .recover-reset-practice__next--primary:hover {
        background: ${PRIMARY_BTN_BG_HOVER};
      }
      .recover-reset-practice__next:active {
        transform: translateY(1px);
      }
      .recover-reset-practice__next:focus-visible,
      .recover-reset-practice__dismiss:focus-visible {
        outline: 2px solid rgba(165, 130, 46, 0.7);
        outline-offset: 2px;
      }
      .recover-reset-practice__dismiss {
        position: absolute;
        top: 6px;
        right: 8px;
        z-index: ${Z.GLASS_CARD};
        border: 0;
        background: transparent;
        color: rgba(58, 46, 34, 0.5);
        font-size: 17px;
        cursor: pointer;
        padding: 4px 6px;
        line-height: 1;
      }
      .recover-reset-practice__dismiss:active {
        transform: translateY(1px);
      }
      .recover-reset-practice:lang(ja) .recover-reset-practice__copy,
      .recover-reset-practice:lang(ja) .recover-reset-practice__next {
        word-break: auto-phrase;
        overflow-wrap: anywhere;
        line-break: strict;
      }
      @media (prefers-reduced-motion: reduce) {
        .recover-reset-practice,
        .recover-reset-practice__dot,
        .recover-reset-practice__next--primary {
          transition: none;
        }
        .recover-reset-practice__halo {
          animation: none;
          transform: scale(1);
          opacity: 0.85;
        }
        .recover-reset-practice__next:active {
          transform: none;
        }
      }
      body.ft-home-layout-v2.ft-home-v2-desktop:has(#${ROOT_ID}) #ui-overlay,
      body.ft-home-layout-v2.ft-home-v2-tablet:has(#${ROOT_ID}) #ui-overlay {
        z-index: ${Z.GLASS_CARD_FRONT};
      }
    `;
    document.head.appendChild(style);
  }
}
