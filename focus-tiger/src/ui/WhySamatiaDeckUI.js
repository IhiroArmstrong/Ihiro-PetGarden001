/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  COLD_START_GOAL_CHOICES,
  markColdStartGoalSeen,
  setColdStartGoalSessionChoice
} from '../core/coldStartGoalGate.js';
import {
  WHY_SAMATIA_DECK_PAGE_COUNT,
  whySamatiaLiveCtaIdForPage
} from '../core/whySamatiaDeckActions.js';
import { OVERLAY_OUTSIDE_DISMISS } from '../core/overlaySlotContractRegistry.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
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
import { Z } from './zIndexLayers.js';

const STYLE_ID = 'why-samatia-deck-styles-v1';
const FADE_MS = OVERLAY_BACKDROP_FADE_MS;
const SWIPE_THRESHOLD_PX = 48;
const WHEEL_DELTA_THRESHOLD = 28;

const CHOICE_LABEL_KEYS = Object.freeze({
  mindfulness: 'COLD_START_GOAL_MINDFULNESS',
  breath: 'COLD_START_GOAL_BREATH',
  'study-work': 'COLD_START_GOAL_STUDY',
  browse: 'COLD_START_GOAL_BROWSE'
});

const CHOICE_HINT_KEYS = Object.freeze({
  mindfulness: 'COLD_START_GOAL_MINDFULNESS_HINT'
});

const PAGE_COPY_KEYS = Object.freeze([
  {
    title: 'WHY_SAMATIA_DECK_P1_TITLE',
    body: 'WHY_SAMATIA_DECK_P1_BODY',
    cta: 'WHY_SAMATIA_DECK_P1_CTA'
  },
  {
    title: 'WHY_SAMATIA_DECK_P2_TITLE',
    body: 'WHY_SAMATIA_DECK_P2_BODY',
    cta: 'WHY_SAMATIA_DECK_P2_CTA'
  },
  {
    title: 'WHY_SAMATIA_DECK_P3_TITLE',
    body: 'WHY_SAMATIA_DECK_P3_BODY',
    cta: 'WHY_SAMATIA_DECK_P3_CTA'
  },
  {
    title: 'WHY_SAMATIA_DECK_P4_TITLE',
    body: 'WHY_SAMATIA_DECK_P4_BODY',
    cta: 'WHY_SAMATIA_DECK_P4_CTA'
  },
  {
    title: 'WHY_SAMATIA_DECK_P5_TITLE',
    body: 'WHY_SAMATIA_DECK_P5_BODY'
  }
]);

export class WhySamatiaDeckUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      (typeof localStorage !== 'undefined' ? localStorage : null);
    this._sessionStorage =
      handlers.sessionStorage ??
      (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    this._open = false;
    /** @type {boolean} Manual reopen (e.g. ? purpose card) — must not rewrite cold-start seen. */
    this._manual = false;
    this._page = 0;
    this._pointerStartX = null;

    this.backdrop = createOverlayBackdrop(mountRoot, {
      id: 'why-samatia-deck-backdrop',
      testId: 'why-samatia-deck-backdrop',
      zIndex: Z.OVERLAY_DIM,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_IGNORE,
      onDismiss: () => {}
    });

    this.root = createGlassCard({
      id: 'why-samatia-deck-card',
      className: 'why-samatia-deck-card',
      deck: true
    });
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.dataset.testid = 'why-samatia-deck-card';

    this.skipBtn = document.createElement('button');
    this.skipBtn.type = 'button';
    this.skipBtn.className = 'why-samatia-deck__skip';
    this.skipBtn.dataset.testid = 'why-samatia-deck-skip';
    this.skipBtn.addEventListener('click', () => this._handleSkip());

    this.viewport = document.createElement('div');
    this.viewport.className = 'why-samatia-deck__viewport';

    this.track = document.createElement('div');
    this.track.className = 'why-samatia-deck__track';
    this.viewport.appendChild(this.track);

    this._pagePanels = [];
    for (let i = 0; i < WHY_SAMATIA_DECK_PAGE_COUNT; i += 1) {
      const panel = document.createElement('section');
      panel.className = 'why-samatia-deck__page';
      panel.dataset.page = String(i);
      panel.hidden = true;
      this._pagePanels.push(panel);
      this.track.appendChild(panel);
    }

    this.dotsEl = document.createElement('div');
    this.dotsEl.className = 'why-samatia-deck__dots';
    this.dotsEl.setAttribute('role', 'tablist');
    this._dotButtons = [];
    for (let i = 0; i < WHY_SAMATIA_DECK_PAGE_COUNT; i += 1) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'why-samatia-deck__dot';
      dot.dataset.testid = `why-samatia-deck-dot-${i}`;
      dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-label', `${i + 1}`);
      dot.addEventListener('click', () => this._setPage(i));
      this._dotButtons.push(dot);
      this.dotsEl.appendChild(dot);
    }

    this.root.append(this.skipBtn, this.viewport, this.dotsEl);
    mountRoot.appendChild(this.root);

    this._onKeyDown = (event) => {
      if (!this._open) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        this._handleSkip();
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        this._setPage(Math.min(WHY_SAMATIA_DECK_PAGE_COUNT - 1, this._page + 1));
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        this._setPage(Math.max(0, this._page - 1));
      }
    };
    document.addEventListener('keydown', this._onKeyDown);

    this._onWheel = (event) => {
      if (!this._open) return;
      const delta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
      if (Math.abs(delta) < WHEEL_DELTA_THRESHOLD) return;
      event.preventDefault();
      if (delta > 0) {
        this._setPage(Math.min(WHY_SAMATIA_DECK_PAGE_COUNT - 1, this._page + 1));
      } else {
        this._setPage(Math.max(0, this._page - 1));
      }
    };
    this.root.addEventListener('wheel', this._onWheel, { passive: false });

    this._onPointerDown = (event) => {
      if (!this._open) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      this._pointerStartX = event.clientX;
    };
    this._onPointerUp = (event) => {
      if (!this._open || this._pointerStartX == null) return;
      const dx = event.clientX - this._pointerStartX;
      this._pointerStartX = null;
      if (Math.abs(dx) < SWIPE_THRESHOLD_PX) return;
      if (dx < 0) {
        this._setPage(Math.min(WHY_SAMATIA_DECK_PAGE_COUNT - 1, this._page + 1));
      } else {
        this._setPage(Math.max(0, this._page - 1));
      }
    };
    this.viewport.addEventListener('pointerdown', this._onPointerDown);
    this.viewport.addEventListener('pointerup', this._onPointerUp);
    this.viewport.addEventListener('pointercancel', () => {
      this._pointerStartX = null;
    });

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._refreshTexts());
    this._buildPageDom();
    this._refreshTexts();
  }

  isOpen() {
    return this._open;
  }

  getPageIndex() {
    return this._page;
  }

  /**
   * @param {{ manual?: boolean }} [options]
   */
  open(options = {}) {
    this._manual = Boolean(options.manual);
    if (this._open) {
      this._refreshTexts();
      return;
    }
    this._open = true;
    this._page = 0;
    showOverlayBackdrop(this.backdrop);
    this.root.hidden = false;
    this.root.getBoundingClientRect();
    this.root.classList.add('is-visible');
    this._syncPageVisibility();
    this.skipBtn.focus({ preventScroll: true });
    this.handlers.onOpen?.();
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this._manual = false;
    hideOverlayBackdrop(this.backdrop);
    this.root.classList.remove('is-visible');
    window.setTimeout(() => {
      if (!this._open) this.root.hidden = true;
    }, FADE_MS + 40);
    this.handlers.onClose?.();
  }

  destroy() {
    this._unsubLocale?.();
    document.removeEventListener('keydown', this._onKeyDown);
    this.backdrop.remove();
    this.root.remove();
  }

  _handleSkip() {
    if (!this._manual) {
      markColdStartGoalSeen(this._storage);
    }
    this.close();
    this.handlers.onSkip?.();
  }

  _markColdStartSeenIfAuto() {
    if (!this._manual) {
      markColdStartGoalSeen(this._storage);
    }
  }

  _setPage(index) {
    const next = Math.max(0, Math.min(WHY_SAMATIA_DECK_PAGE_COUNT - 1, index));
    if (next === this._page) return;
    this._page = next;
    this._syncPageVisibility();
    this._refreshLiveCtaState();
  }

  _syncPageVisibility() {
    for (let i = 0; i < this._pagePanels.length; i += 1) {
      const on = i === this._page;
      this._pagePanels[i].hidden = !on;
      this._dotButtons[i].classList.toggle('is-active', on);
      this._dotButtons[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    this.root.setAttribute(
      'aria-labelledby',
      `why-samatia-deck-page-title-${this._page}`
    );
  }

  _buildPageDom() {
    for (let i = 0; i < PAGE_COPY_KEYS.length; i += 1) {
      const panel = this._pagePanels[i];
      panel.innerHTML = '';
      const title = document.createElement('h2');
      title.className = 'why-samatia-deck__title';
      title.id = `why-samatia-deck-page-title-${i}`;
      const body = document.createElement('p');
      body.className = 'why-samatia-deck__body';
      panel.append(title, body);

      if (i < 4) {
        const cta = document.createElement('button');
        cta.type = 'button';
        cta.className = 'why-samatia-deck__cta';
        cta.dataset.testid = `why-samatia-deck-p${i + 1}-cta`;
        cta.dataset.ctaId = whySamatiaLiveCtaIdForPage(i) ?? '';
        cta.addEventListener('click', () => this._handleLiveCta(i));
        panel.appendChild(cta);
      }

      if (i === 4) {
        const begin = document.createElement('p');
        begin.className = 'why-samatia-deck__begin-title';
        begin.dataset.testid = 'why-samatia-deck-p5-begin-title';
        panel.appendChild(begin);
        const options = document.createElement('div');
        options.className = 'why-samatia-deck__options';
        options.setAttribute('role', 'listbox');
        options.dataset.testid = 'why-samatia-deck-p5-options';
        for (const id of COLD_START_GOAL_CHOICES) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'why-samatia-deck__option';
          btn.dataset.choice = id;
          btn.dataset.testid = `cold-start-goal-${id}`;
          btn.setAttribute('role', 'option');
          btn.addEventListener('click', () => this._handleGoalChoice(id));
          options.appendChild(btn);
        }
        panel.appendChild(options);
      }
    }
  }

  _handleLiveCta(pageIndex) {
    const ctaId = whySamatiaLiveCtaIdForPage(pageIndex);
    if (!ctaId) return;
    if (pageIndex === 3) {
      const enabled = this.handlers.isConfideCtaEnabled?.() !== false;
      if (!enabled) return;
    }
    this._markColdStartSeenIfAuto();
    this.close();
    this.handlers.onLiveCta?.(ctaId);
  }

  _handleGoalChoice(choice) {
    const manual = this._manual;
    if (manual && choice === 'browse') {
      this.close();
      return;
    }
    this._markColdStartSeenIfAuto();
    setColdStartGoalSessionChoice(this._sessionStorage, choice);
    if (choice === 'browse') {
      this.handlers.onBrowse?.();
    }
    this.close();
    this.handlers.onGoalChoice?.(choice);
  }

  _refreshLiveCtaState() {
    const panel = this._pagePanels[3];
    const cta = panel?.querySelector('.why-samatia-deck__cta');
    if (!cta) return;
    const enabled = this.handlers.isConfideCtaEnabled?.() !== false;
    cta.disabled = !enabled;
    cta.textContent = enabled
      ? t('WHY_SAMATIA_DECK_P4_CTA')
      : t('WHY_SAMATIA_DECK_P4_WAITING');
  }

  _refreshTexts() {
    this.skipBtn.textContent = t('WHY_SAMATIA_DECK_SKIP');
    this.dotsEl.setAttribute('aria-label', t('WHY_SAMATIA_DECK_DOTS_ARIA'));
    this.root.setAttribute('aria-label', t('WHY_SAMATIA_DECK_PAGE_ARIA'));

    for (let i = 0; i < PAGE_COPY_KEYS.length; i += 1) {
      const keys = PAGE_COPY_KEYS[i];
      const panel = this._pagePanels[i];
      const title = panel.querySelector('.why-samatia-deck__title');
      const body = panel.querySelector('.why-samatia-deck__body');
      if (title) title.textContent = t(keys.title);
      if (body) body.textContent = t(keys.body);
      if (keys.cta) {
        const cta = panel.querySelector('.why-samatia-deck__cta');
        if (cta && i !== 3) cta.textContent = t(keys.cta);
      }
      if (i === 4) {
        const begin = panel.querySelector('.why-samatia-deck__begin-title');
        if (begin) begin.textContent = t('WHY_SAMATIA_DECK_P5_BEGIN_TITLE');
        const options = panel.querySelector('.why-samatia-deck__options');
        if (options) {
          options.setAttribute('aria-label', t('COLD_START_GOAL_OPTIONS_ARIA'));
          for (const id of COLD_START_GOAL_CHOICES) {
            const btn = options.querySelector(`[data-choice="${id}"]`);
            if (!btn) continue;
            btn.innerHTML = '';
            const label = document.createElement('span');
            label.className = 'why-samatia-deck__option-label';
            label.textContent = t(CHOICE_LABEL_KEYS[id]);
            btn.appendChild(label);
            const hintKey = CHOICE_HINT_KEYS[id];
            if (hintKey) {
              const hint = document.createElement('span');
              hint.className = 'why-samatia-deck__option-hint';
              hint.textContent = t(hintKey);
              btn.appendChild(hint);
            }
          }
        }
      }
    }
    this._refreshLiveCtaState();
    this._syncPageVisibility();
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .why-samatia-deck-card {
        position: fixed;
        left: 50%;
        bottom: max(96px, env(safe-area-inset-bottom, 0px) + 72px);
        z-index: ${Z.GLASS_CARD};
        width: min(420px, calc(100vw - 32px));
        max-height: min(72vh, 540px);
        overflow: hidden;
        transform: translate(-50%, 10px);
        padding: 14px 16px 12px;
        box-sizing: border-box;
        color: #2c1f14;
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        border-radius: ${GLASS_RADIUS};
        box-shadow: ${GLASS_SHADOW};
        opacity: 0;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: none;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .why-samatia-deck-card.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
        pointer-events: auto;
      }
      .why-samatia-deck__skip {
        align-self: flex-end;
        margin: 0;
        padding: 6px 10px;
        border: none;
        border-radius: 8px;
        background: transparent;
        color: inherit;
        font: inherit;
        font-size: 0.88rem;
        cursor: pointer;
        opacity: 0.82;
      }
      .why-samatia-deck__skip:hover,
      .why-samatia-deck__skip:focus-visible {
        opacity: 1;
        outline: 2px solid rgba(44, 31, 20, 0.25);
        outline-offset: 2px;
      }
      .why-samatia-deck__viewport {
        flex: 1;
        min-height: 0;
        overflow: auto;
        touch-action: pan-y;
      }
      .why-samatia-deck__title {
        margin: 0 0 8px;
        font-size: 1.05rem;
        font-weight: 600;
        line-height: 1.35;
      }
      .why-samatia-deck__body {
        margin: 0 0 12px;
        font-size: 0.92rem;
        line-height: 1.45;
        opacity: 0.9;
      }
      .why-samatia-deck__begin-title {
        margin: 10px 0 8px;
        font-size: 0.98rem;
        font-weight: 600;
      }
      .why-samatia-deck__cta {
        width: 100%;
        padding: 12px 14px;
        border: 1px solid rgba(44, 31, 20, 0.14);
        border-radius: 12px;
        background: rgba(255, 252, 246, 0.82);
        color: inherit;
        font: inherit;
        font-size: 0.95rem;
        text-align: center;
        cursor: pointer;
      }
      .why-samatia-deck__cta:disabled {
        opacity: 0.55;
        cursor: default;
      }
      .why-samatia-deck__options {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .why-samatia-deck__option {
        width: 100%;
        padding: 10px 12px;
        border: 1px solid rgba(44, 31, 20, 0.14);
        border-radius: 12px;
        background: rgba(255, 252, 246, 0.72);
        color: inherit;
        font: inherit;
        font-size: 0.92rem;
        text-align: left;
        cursor: pointer;
      }
      .why-samatia-deck__option-label { display: block; }
      .why-samatia-deck__option-hint {
        display: block;
        margin-top: 4px;
        font-size: 0.8rem;
        opacity: 0.72;
      }
      .why-samatia-deck__dots {
        display: flex;
        justify-content: center;
        gap: 8px;
        padding-top: 4px;
      }
      .why-samatia-deck__dot {
        width: 8px;
        height: 8px;
        padding: 0;
        border: none;
        border-radius: 50%;
        background: rgba(44, 31, 20, 0.22);
        cursor: pointer;
      }
      .why-samatia-deck__dot.is-active {
        background: rgba(44, 31, 20, 0.62);
        transform: scale(1.15);
      }
    `;
    document.head.appendChild(style);
  }
}