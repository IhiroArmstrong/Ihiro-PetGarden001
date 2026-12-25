/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T107 suggestion chips + observational back-reference + T85 local helpfulness
 * inside Reflection (no new overlay z, no extra consent popup).
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  ADAPTIVE_NEXT_INVITE_KIND,
  ADAPTIVE_NEXT_PRACTICE_IDS,
  adaptiveNextCopyKey,
  isAdaptiveNextHourlyInviteUsed,
  queueAdaptiveNextSitMinutes,
  readAdaptiveCoPracticeContext,
  readAdaptiveNextPracticeState,
  resolveAdaptiveObservationalBackRef,
  selectAdaptiveNextPractice,
  writeAdaptiveNextPracticeState
} from '../core/adaptiveNextPractice.js';
import { resolveCoPracticeContinueSlot } from '../core/coPracticeContinueSlot.js';
import { loadPreferredFocusDurationMinutes } from '../core/focusDuration.js';
import {
  INVITE_OUTCOME_VALUES,
  recordInviteOutcome
} from '../core/inviteOutcomeStore.js';
import {
  LOCAL_HELPFULNESS_MAX_SCORE,
  LOCAL_HELPFULNESS_MIN_SCORE,
  markLocalHelpfulnessSkippedToday,
  shouldPromptLocalHelpfulness,
  writeLocalHelpfulnessScore
} from '../core/localHelpfulnessStore.js';
import {
  applyInviteOutcomeForAdaptation,
  isInviteKindAdaptationPaused,
  isYinAdaptationEnabled,
  resolveAdaptedFocusDurationHighlightMinutes,
  shouldSuggestLowerFocusDuration
} from '../core/yinAdaptationStore.js';

/** Read the page localStorage without throwing when storage access is blocked. */
function readDefaultLocalStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage ?? null : null;
  } catch {
    return null;
  }
}

function isFocusSessionActive() {
  try {
    if (document.body?.classList?.contains('focusing')) return true;
    return globalThis.window?.__focusSession?.isRunning?.() === true;
  } catch {
    return false;
  }
}

const ROOT_ID = 'adaptive-next-practice';
const STYLE_ID = 'adaptive-next-practice-styles-v1';
const FADE_MS = 280;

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

export class AdaptiveNextPracticeUI {
  /**
   * @param {HTMLElement} overlayContainer
   * @param {{ getActions?: () => {
   *   closeReflection?: () => void,
   *   beginSitMinutes?: (minutes: number) => void,
   *   continueSlot?: () => void,
   *   openGround?: () => void,
   *   openSitWithQuestion?: () => void
   * } }} [handlers]
   */
  constructor(overlayContainer, handlers = {}) {
    this.overlayContainer = overlayContainer;
    this.handlers = handlers;
    /** @type {HTMLElement | null} */
    this.root = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._fadeTimer = null;
    /** @type {HTMLElement | null} node still fading out after hide() */
    this._fadingRoot = null;
    this._visible = false;
    /** @type {{ practiceId: string, minutes: number | null, invite: boolean } | null} */
    this._offer = null;
    /** @type {{ key: string, goal?: string, focusTitleKey?: string } | null} */
    this._backRef = null;
    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => {
      if (this._visible && this.root) this._refreshCopy();
    });
  }

  chipIsShown() {
    return this._visible;
  }

  /**
   * @param {{ reason: string, phase: string, label?: string | null }} evt
   */
  afterEndCheckIn(evt) {
    if (!evt || evt.phase !== 'end') return false;
    this.hide({ immediate: true });
    // Reopening during the previous fade-out: drop the fading node so two
    // roots never share the same id while the old one fades.
    this._removeFadingRoot();
    const storage = readDefaultLocalStorage();
    const state = readAdaptiveNextPracticeState();
    const coPracticeContext = readAdaptiveCoPracticeContext({ storage });
    const shorter = shouldSuggestLowerFocusDuration(storage)
      ? resolveAdaptedFocusDurationHighlightMinutes(storage)
      : null;
    const endLabel =
      evt.label === 'ease' || evt.label === 'restless' || evt.label === 'tired'
        ? evt.label
        : null;
    const offer = selectAdaptiveNextPractice({
      adaptationEnabled: isYinAdaptationEnabled(),
      invitePaused: isInviteKindAdaptationPaused(ADAPTIVE_NEXT_INVITE_KIND),
      hourlyInviteUsed: isAdaptiveNextHourlyInviteUsed(state),
      endLabel,
      reason: evt.reason === 'pick' ? 'pick' : evt.reason === 'timeout' ? 'timeout' : 'dismiss',
      catalog: {
        continueSlot: Boolean(resolveCoPracticeContinueSlot(storage)),
        sameDurationMinutes: loadPreferredFocusDurationMinutes(storage),
        shorterMinutes: shorter,
        pauseFirst: true,
        ground: true,
        sitWithQuestion: true,
        deskAnchor: coPracticeContext.hasDeskStartAnchor
      },
      lastOffer: state,
      coPracticeContext
    });
    if (!offer) return false;
    return this._show(offer, endLabel, coPracticeContext);
  }

  /**
   * @param {{ immediate?: boolean }} [opts]
   */
  hide(opts = {}) {
    // Already fading out with nothing visible: a repeated non-immediate hide
    // must not cancel the pending removal and strand the fading node.
    if (!opts.immediate && !this.root && this._fadingRoot) return;
    if (this._fadeTimer) {
      clearTimeout(this._fadeTimer);
      this._fadeTimer = null;
    }
    const root = this.root;
    this.root = null;
    this._visible = false;
    this._offer = null;
    this._backRef = null;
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
  }

  /**
   * @param {{ practiceId: string, minutes: number | null, invite: boolean }} offer
   * @param {string | null} label
   * @param {ReturnType<typeof readAdaptiveCoPracticeContext> | null} [coPracticeContext]
   */
  _show(offer, label, coPracticeContext = null) {
    if (!document.getElementById('tiger-reflection-moment')) return false;

    const storage = readDefaultLocalStorage();
    const backRef = resolveAdaptiveObservationalBackRef(
      coPracticeContext,
      label === 'ease' || label === 'restless' || label === 'tired' ? label : null
    );

    const root = document.createElement('div');
    root.id = ROOT_ID;
    root.className = 'adaptive-next-practice';
    root.dataset.testid = ROOT_ID;
    root.dataset.practiceId = offer.practiceId;
    root.setAttribute('role', 'group');

    if (backRef) {
      const backRefEl = document.createElement('p');
      backRefEl.className = 'adaptive-next-practice__backref';
      backRefEl.dataset.testid = 'adaptive-next-practice-backref';
      root.appendChild(backRefEl);
    }

    const prompt = document.createElement('p');
    prompt.className = 'adaptive-next-practice__prompt';
    prompt.dataset.testid = 'adaptive-next-practice-prompt';
    root.appendChild(prompt);

    const actions = document.createElement('div');
    actions.className = 'adaptive-next-practice__actions';

    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'adaptive-next-practice__chip';
    chip.dataset.testid = 'adaptive-next-practice-chip';
    chip.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      // Ignore clicks on a card that is already fading out / hidden.
      if (!this._visible || this.root !== root) return;
      this._accept(offer);
    });
    actions.appendChild(chip);

    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'adaptive-next-practice__skip';
    skip.dataset.testid = 'adaptive-next-practice-not-now';
    skip.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      // Ignore clicks on a card that is already fading out / hidden.
      if (!this._visible || this.root !== root) return;
      recordInviteOutcome(
        ADAPTIVE_NEXT_INVITE_KIND,
        INVITE_OUTCOME_VALUES.DISMISSED
      );
      applyInviteOutcomeForAdaptation(
        ADAPTIVE_NEXT_INVITE_KIND,
        INVITE_OUTCOME_VALUES.DISMISSED
      );
      this.hide({ immediate: true });
    });
    actions.appendChild(skip);
    root.appendChild(actions);

    if (shouldPromptLocalHelpfulness({ storage, focusing: isFocusSessionActive() })) {
      const helpfulnessWrap = document.createElement('div');
      helpfulnessWrap.className = 'adaptive-next-practice__helpfulness';
      helpfulnessWrap.dataset.testid = 'adaptive-next-practice-helpfulness';

      const q = document.createElement('p');
      q.className = 'adaptive-next-practice__helpfulness-q';
      q.dataset.testid = 'adaptive-next-practice-helpfulness-question';
      helpfulnessWrap.appendChild(q);

      const rateRow = document.createElement('div');
      rateRow.className = 'adaptive-next-practice__helpfulness-actions';

      for (
        let score = LOCAL_HELPFULNESS_MIN_SCORE;
        score <= LOCAL_HELPFULNESS_MAX_SCORE;
        score += 1
      ) {
        const rateBtn = document.createElement('button');
        rateBtn.type = 'button';
        rateBtn.className = 'adaptive-next-practice__helpfulness-rate';
        rateBtn.dataset.score = String(score);
        rateBtn.dataset.testid = `adaptive-helpfulness-rate-${score}`;
        rateBtn.textContent = String(score);
        rateBtn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (!this._visible || this.root !== root) return;
          writeLocalHelpfulnessScore(score, { storage: readDefaultLocalStorage() });
          helpfulnessWrap.remove();
        });
        rateRow.appendChild(rateBtn);
      }

      const skipHelp = document.createElement('button');
      skipHelp.type = 'button';
      skipHelp.className = 'adaptive-next-practice__helpfulness-skip';
      skipHelp.dataset.testid = 'adaptive-helpfulness-skip';
      skipHelp.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (!this._visible || this.root !== root) return;
        markLocalHelpfulnessSkippedToday();
        helpfulnessWrap.remove();
      });
      rateRow.appendChild(skipHelp);

      helpfulnessWrap.appendChild(rateRow);
      root.appendChild(helpfulnessWrap);
    }

    if (!mountIntoReflectionAfterFooter(root)) return false;
    this.root = root;
    this._visible = true;
    this._offer = offer;
    this._backRef = backRef;
    writeAdaptiveNextPracticeState({
      lastOfferId: offer.practiceId,
      lastOfferTs: Date.now(),
      lastLabel: label,
      lastMinutes: offer.minutes
    });
    this._refreshCopy();
    root.getBoundingClientRect();
    root.classList.add('is-visible');
    return true;
  }

  /**
   * @param {{ practiceId: string, minutes: number | null }} offer
   */
  _accept(offer) {
    recordInviteOutcome(
      ADAPTIVE_NEXT_INVITE_KIND,
      INVITE_OUTCOME_VALUES.ACCEPTED
    );
    applyInviteOutcomeForAdaptation(
      ADAPTIVE_NEXT_INVITE_KIND,
      INVITE_OUTCOME_VALUES.ACCEPTED
    );
    this.hide({ immediate: true });
    if (offer.practiceId === ADAPTIVE_NEXT_PRACTICE_IDS.PAUSE_FIRST) {
      return;
    }
    window.__reflectionMoment?.close?.();
    if (offer.practiceId === ADAPTIVE_NEXT_PRACTICE_IDS.CONTINUE_SLOT) {
      document.getElementById('co-practice-continue-slot')?.click();
      return;
    }
    if (
      offer.practiceId === ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION ||
      offer.practiceId === ADAPTIVE_NEXT_PRACTICE_IDS.SHORTER_DURATION
    ) {
      const minutes = Number(offer.minutes);
      if (Number.isFinite(minutes) && minutes > 0) {
        queueAdaptiveNextSitMinutes(minutes);
      }
      document.getElementById('btn-focus')?.click();
      return;
    }
    if (offer.practiceId === ADAPTIVE_NEXT_PRACTICE_IDS.GROUND) {
      document.querySelector('[data-proxy="ground-exercise"]')?.click();
      return;
    }
    if (offer.practiceId === ADAPTIVE_NEXT_PRACTICE_IDS.SIT_WITH_QUESTION) {
      document.querySelector('[data-proxy="contemplative-inquiry"]')?.click();
      return;
    }
    if (offer.practiceId === ADAPTIVE_NEXT_PRACTICE_IDS.DESK_ANCHOR) {
      document.getElementById('desk-start-preference-toggle')?.click();
    }
  }

  _refreshCopy() {
    if (!this.root || !this._offer) return;
    const backRefEl = this.root.querySelector('.adaptive-next-practice__backref');
    if (backRefEl && this._backRef) {
      let line = t(this._backRef.key);
      if (this._backRef.goal) {
        line = line.replace(/\{\{goal\}\}/g, this._backRef.goal);
      }
      if (this._backRef.focusTitleKey) {
        line = line.replace(/\{\{focus\}\}/g, t(this._backRef.focusTitleKey));
      }
      backRefEl.textContent = line;
    }
    const prompt = this.root.querySelector('.adaptive-next-practice__prompt');
    const chip = this.root.querySelector('.adaptive-next-practice__chip');
    const skip = this.root.querySelector('.adaptive-next-practice__skip');
    if (prompt) prompt.textContent = t('ADAPTIVE_NEXT_PROMPT');
    if (chip) chip.textContent = t(adaptiveNextCopyKey(this._offer.practiceId));
    if (skip) skip.textContent = t('ADAPTIVE_NEXT_NOT_NOW');

    const helpQ = this.root.querySelector('.adaptive-next-practice__helpfulness-q');
    if (helpQ) helpQ.textContent = t('ADAPTIVE_HELPFULNESS_QUESTION');
    const helpSkip = this.root.querySelector('.adaptive-next-practice__helpfulness-skip');
    if (helpSkip) helpSkip.textContent = t('ADAPTIVE_HELPFULNESS_SKIP');
    const rateBtns = this.root.querySelectorAll('.adaptive-next-practice__helpfulness-rate');
    for (const btn of rateBtns) {
      const score = btn.dataset?.score || btn.textContent || '';
      btn.setAttribute(
        'aria-label',
        t('ADAPTIVE_HELPFULNESS_RATE_LABEL').replace(/\{\{score\}\}/g, score)
      );
    }
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .adaptive-next-practice {
        position: relative;
        margin: 12px 0 0;
        padding: 12px 0 0;
        border-top: 1px solid rgba(139, 115, 85, 0.18);
        text-align: center;
        opacity: 0;
        transform: translateY(6px);
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
      }
      .adaptive-next-practice.is-visible {
        opacity: 1;
        transform: translateY(0);
      }
      .adaptive-next-practice__backref {
        margin: 0 0 6px;
        font-size: 0.78rem;
        line-height: 1.45;
        opacity: 0.85;
      }
      .adaptive-next-practice__prompt {
        margin: 0 0 8px;
        font-size: 0.82rem;
        line-height: 1.4;
        font-weight: 500;
      }
      .adaptive-next-practice__actions {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        justify-content: center;
        align-items: center;
      }
      .adaptive-next-practice__chip,
      .adaptive-next-practice__skip {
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
      .adaptive-next-practice__skip {
        font-weight: 500;
        background: transparent;
        border-color: transparent;
        text-decoration: underline;
        text-underline-offset: 2px;
      }
      .adaptive-next-practice__helpfulness {
        margin: 10px 0 0;
        padding: 8px 0 0;
        border-top: 1px dashed rgba(139, 115, 85, 0.16);
      }
      .adaptive-next-practice__helpfulness-q {
        margin: 0 0 6px;
        font-size: 0.75rem;
        line-height: 1.4;
        opacity: 0.84;
      }
      .adaptive-next-practice__helpfulness-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        justify-content: center;
        align-items: center;
      }
      .adaptive-next-practice__helpfulness-rate {
        margin: 0;
        min-width: 26px;
        height: 24px;
        padding: 0 6px;
        border-radius: 999px;
        border: 1px solid rgba(139, 115, 85, 0.26);
        background: rgba(255, 252, 245, 0.65);
        color: inherit;
        font: inherit;
        font-size: 0.74rem;
        cursor: pointer;
      }
      .adaptive-next-practice__helpfulness-skip {
        margin: 0 0 0 4px;
        padding: 2px 6px;
        border: 1px solid transparent;
        background: transparent;
        color: inherit;
        font: inherit;
        font-size: 0.74rem;
        text-decoration: underline;
        text-underline-offset: 2px;
        cursor: pointer;
        opacity: 0.8;
      }
    `;
    document.head.appendChild(style);
  }
}
