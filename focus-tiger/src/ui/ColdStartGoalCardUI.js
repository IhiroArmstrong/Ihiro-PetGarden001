/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Cold-start goal orientation card — gentle top prompt + two-level D1–D5 menus.
 * Brief: docs/task-briefs/task-cold-start-goal-d1-d4-refresh.md (v1.2)
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  COLD_START_GOAL_PRIMARY_COPY_KEYS,
  buildColdStartGoalPrimaryChoices,
  getColdStartGoalSecondaryMenu,
  markColdStartGoalOptionsVersionSeen,
  markColdStartGoalSeen,
  setColdStartGoalSessionChoice,
  shouldShowColdStartGoalD5
} from '../core/coldStartGoalGate.js';
import { handleColdStartGoalOrientationSecondary } from './coldStartGoalOrientationWiring.js';
import { tColdStartFlowCopy } from './coldStartFlowMenuCopy.js';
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
import { mountColdStartVoiceChoice } from './coldStartVoiceChoiceUI.js';

/** Read page storage without throwing when storage access is blocked. */
function readDefaultStorage(kind) {
  try {
    return globalThis[kind] ?? null;
  } catch {
    return null;
  }
}

const STYLE_ID = 'cold-start-goal-card-styles-v2';
const FADE_MS = OVERLAY_BACKDROP_FADE_MS;
const MINDFULNESS_LEDE_KEY = 'COLD_START_GOAL_MINDFULNESS_LEDE';

export class ColdStartGoalCardUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {(choice: string) => void} [handlers.onChoice]
   * @param {(itemId: string, direction: string) => void} [handlers.onSecondarySelect]
   * @param {() => void} [handlers.onBrowse]
   * @param {() => void} [handlers.onOpen]
   * @param {() => void} [handlers.onClose]
   * @param {() => boolean} [handlers.isElectron]
   * @param {() => boolean} [handlers.isD5Unlocked]
   * @param {() => boolean} [handlers.isConfideReady]
   * @param {Storage | null} [handlers.storage]
   * @param {Storage | null} [handlers.sessionStorage]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      readDefaultStorage('localStorage');
    this._sessionStorage =
      handlers.sessionStorage ??
      readDefaultStorage('sessionStorage');
    this._open = false;
    /** @type {boolean} Manual re-open from menu/home — skip seen; browse dismisses only. */
    this._manual = false;
    /** @type {string | null} Active level-2 direction id, or null for level 1. */
    this._activeDirection = null;

    this.backdrop = createOverlayBackdrop(mountRoot, {
      id: 'cold-start-goal-backdrop',
      testId: 'cold-start-goal-backdrop',
      zIndex: Z.OVERLAY_DIM,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
      onDismiss: () => this._dismissOutsideOrEsc()
    });

    this.root = createGlassCard({
      id: 'cold-start-goal-card',
      className: 'cold-start-goal-card',
      deck: true
    });
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'cold-start-goal-title');
    this.root.dataset.testid = 'cold-start-goal-card';

    this.backBtn = document.createElement('button');
    this.backBtn.type = 'button';
    this.backBtn.className = 'cold-start-goal-card__back';
    this.backBtn.dataset.testid = 'cold-start-goal-back';
    this.backBtn.hidden = true;
    this.backBtn.addEventListener('click', () => {
      if (!this._activeDirection) return;
      this._activeDirection = null;
      this._refreshTexts();
      const firstBtn = this.optionsEl.querySelector('button');
      firstBtn?.focus?.({ preventScroll: true });
    });

    this.titleEl = document.createElement('h2');
    this.titleEl.id = 'cold-start-goal-title';
    this.titleEl.className = 'cold-start-goal-card__title';
    this.titleEl.dataset.testid = 'cold-start-goal-title';

    this.ledeEl = document.createElement('p');
    this.ledeEl.id = 'cold-start-goal-mindfulness-lede';
    this.ledeEl.className = 'cold-start-goal-card__lede';
    this.ledeEl.dataset.testid = 'cold-start-goal-mindfulness-lede';
    this.ledeEl.hidden = true;

    this.optionsEl = document.createElement('div');
    this.optionsEl.className = 'cold-start-goal-card__options';
    this.optionsEl.setAttribute('role', 'listbox');
    this.optionsEl.setAttribute(
      'aria-label',
      t('COLD_START_GOAL_OPTIONS_ARIA')
    );

    this.root.append(this.backBtn, this.titleEl, this.ledeEl, this.optionsEl);
    mountRoot.appendChild(this.root);

    // T139: if the voice choice is still owed (opening skipped / not shown),
    // offer it on the first-run orientation card too.
    this._voiceChoice = null;
    try {
      this._voiceChoice = mountColdStartVoiceChoice(this.root, {
        storage: this._storage,
        placement: 'card'
      });
    } catch {
      this._voiceChoice = null;
    }

    this._onKeyDown = (event) => {
      if (!this._open) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        this._dismissOutsideOrEsc();
      }
    };
    document.addEventListener('keydown', this._onKeyDown);

    this._onDocPointer = (event) => {
      if (!this._open) return;
      const target = /** @type {Node} */ (event.target);
      if (this.root.contains(target)) return;
      this._dismissOutsideOrEsc();
    };
    document.addEventListener('pointerdown', this._onDocPointer, true);

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._refreshTexts());
    this._refreshTexts();
  }

  /** @returns {boolean} */
  isOpen() {
    return this._open;
  }

  /** @returns {string | null} */
  getActiveDirection() {
    return this._activeDirection;
  }

  _isElectronShell() {
    if (typeof this.handlers.isElectron === 'function') {
      return Boolean(this.handlers.isElectron());
    }
    return Boolean(globalThis.desktopShell?.isDesktop);
  }

  _isD5Unlocked() {
    if (typeof this.handlers.isD5Unlocked === 'function') {
      return Boolean(this.handlers.isD5Unlocked());
    }
    return shouldShowColdStartGoalD5(this._storage);
  }

  /**
   * Returns true if another visible modal/dialog is already open on screen so
   * automatic delayed cold-start offers yield instead of covering it.
   * @returns {boolean}
   */
  /**
   * A dialog closed through an ancestor (e.g. #language-preference[hidden]
   * wrapping #language-preference-panel) is not on screen, even though the
   * dialog node itself carries no hidden / aria-hidden.
   * @param {Element} el
   * @returns {boolean}
   */
  _isRenderedOnScreen(el) {
    const view =
      el.ownerDocument?.defaultView ??
      (typeof window !== 'undefined' ? window : null);
    let node = el.parentElement;
    while (node && node.nodeType === 1) {
      if (node.hidden === true) return false;
      if (node.getAttribute?.('aria-hidden') === 'true') return false;
      if (view && typeof view.getComputedStyle === 'function') {
        try {
          const cs = view.getComputedStyle(node);
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) {
            return false;
          }
        } catch {
          /* ignore */
        }
      }
      node = node.parentElement;
    }
    if (typeof el.getClientRects === 'function') {
      try {
        if (el.getClientRects().length === 0) return false;
      } catch {
        /* ignore */
      }
    }
    return true;
  }

  _hasOtherVisibleModalOpen() {
    if (typeof document === 'undefined' || !document.querySelectorAll) {
      return false;
    }
    const candidates = document.querySelectorAll(
      '[role="dialog"]:not([hidden]), [aria-modal="true"]:not([hidden])'
    );
    for (const el of candidates) {
      if (!el || el === this.root || this.root.contains(el)) continue;
      if (el.hidden) continue;
      if (el.getAttribute?.('aria-hidden') === 'true') continue;
      if (!this._isRenderedOnScreen(el)) continue;
      return true;
    }
    return false;
  }

  /**
   * @param {{ manual?: boolean }} [options]
   * @returns {boolean}
   */
  open(options = {}) {
    if (!options.manual && !this._open && this._hasOtherVisibleModalOpen()) {
      return false;
    }
    this._manual = Boolean(options.manual);
    this._activeDirection = null;
    if (this._open) {
      this._refreshTexts();
      return true;
    }
    this._open = true;
    showOverlayBackdrop(this.backdrop);
    this.root.hidden = false;
    this.root.getBoundingClientRect();
    this.root.classList.add('is-visible');
    this._refreshTexts();
    try {
      if (!this._manual) this._voiceChoice?.sync?.();
      else this._voiceChoice?.hide?.();
    } catch {
      /* optional */
    }
    const firstBtn = this.optionsEl.querySelector('button');
    firstBtn?.focus?.({ preventScroll: true });
    this.handlers.onOpen?.();
    return true;
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this._manual = false;
    this._activeDirection = null;
    this._syncMindfulnessLede();
    hideOverlayBackdrop(this.backdrop);
    this.root.classList.remove('is-visible');
    window.setTimeout(() => {
      if (!this._open) this.root.hidden = true;
    }, FADE_MS + 40);
    this.handlers.onClose?.();
  }

  _dismissOutsideOrEsc() {
    if (!this._open) return;
    if (this._activeDirection) {
      // Closing from level 2 without selecting an item must NOT treat the direction as completed.
      this.close();
      return;
    }
    this._dismissWithChoice('browse');
  }

  /**
   * @param {string} choice
   */
  _dismissWithChoice(choice) {
    if (!this._open) return;
    const manual = this._manual;
    if (manual && choice === 'browse') {
      this.close();
      return;
    }
    if (!manual) {
      markColdStartGoalSeen(this._storage);
    }
    setColdStartGoalSessionChoice(this._sessionStorage, choice, this._storage);
    this.close();
    this.handlers.onChoice?.(choice);
  }

  /**
   * @param {string} itemId
   * @param {string} direction
   */
  _completeSecondaryChoice(itemId, direction) {
    if (!this._open) return;
    const manual = this._manual;
    if (!manual) {
      markColdStartGoalSeen(this._storage);
    }
    markColdStartGoalOptionsVersionSeen(this._storage);
    setColdStartGoalSessionChoice(this._sessionStorage, direction, this._storage);
    this.close();
    if (typeof this.handlers.onSecondarySelect === 'function') {
      this.handlers.onSecondarySelect(itemId, direction);
    } else {
      handleColdStartGoalOrientationSecondary(itemId, direction);
    }
  }

  destroy() {
    this._unsubLocale?.();
    document.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('pointerdown', this._onDocPointer, true);
    this.backdrop.remove();
    this.root.remove();
  }

  _syncMindfulnessLede() {
    const show = this._open && !this._manual && !this._activeDirection;
    if (show) {
      this.ledeEl.textContent = t(MINDFULNESS_LEDE_KEY);
      this.ledeEl.hidden = false;
      this.root.setAttribute(
        'aria-describedby',
        'cold-start-goal-mindfulness-lede'
      );
      return;
    }
    this.ledeEl.hidden = true;
    this.ledeEl.textContent = '';
    this.root.removeAttribute('aria-describedby');
  }

  _refreshTexts() {
    this._syncMindfulnessLede();
    this.optionsEl.setAttribute('aria-label', t('COLD_START_GOAL_OPTIONS_ARIA'));
    this.optionsEl.innerHTML = '';

    const isElectron = this._isElectronShell();
    const canChoose =
      typeof this.handlers.onSecondarySelect === 'function' ||
      typeof this.handlers.onChoice === 'function';

    if (this._activeDirection) {
      const menu = getColdStartGoalSecondaryMenu(this._activeDirection, {
        isElectron
      });
      if (menu) {
        this.root.dataset.level = '2';
        this.root.dataset.direction = menu.direction;
        this.backBtn.hidden = false;
        this.backBtn.textContent = `← ${t('COLD_START_ORIENT_BACK')}`;
        this.titleEl.textContent = t(menu.titleKey);
        this.optionsEl.dataset.layout = menu.layout;

        for (const item of menu.items) {
          const btn = document.createElement('button');
          btn.type = 'button';
          const tier =
            menu.layout === 'primary-plus-secondary'
              ? item.primary
                ? 'primary'
                : 'secondary'
              : 'equal';
          btn.className = `cold-start-goal-card__option cold-start-goal-card__option--${tier}`;
          btn.dataset.secondaryId = item.id;
          btn.dataset.tier = tier;
          btn.dataset.testid = `cold-start-goal-secondary-${item.id}`;
          btn.setAttribute('role', 'option');

          const isConfideWaiting =
            item.id === 'd4-thought-drop' &&
            typeof this.handlers.isConfideReady === 'function' &&
            this.handlers.isConfideReady() === false;

          const label = document.createElement('span');
          label.className = 'cold-start-goal-card__option-label';
          label.textContent = isConfideWaiting && item.waitingLabelKey
            ? tColdStartFlowCopy(item.waitingLabelKey)
            : tColdStartFlowCopy(item.labelKey);
          btn.appendChild(label);

          if (item.subtitleKey) {
            const sub = document.createElement('span');
            sub.className = 'cold-start-goal-card__option-hint';
            sub.textContent = tColdStartFlowCopy(item.subtitleKey);
            btn.appendChild(sub);
          }

          btn.disabled = !canChoose || isConfideWaiting;
          btn.addEventListener('click', () => {
            if (btn.disabled) return;
            this._completeSecondaryChoice(item.id, menu.direction);
          });
          this.optionsEl.appendChild(btn);
        }
        return;
      }
      this._activeDirection = null;
    }

    this.root.dataset.level = '1';
    delete this.root.dataset.direction;
    this.backBtn.hidden = true;
    this.titleEl.textContent = t('COLD_START_GOAL_TITLE');
    delete this.optionsEl.dataset.layout;

    const choices = buildColdStartGoalPrimaryChoices({
      isElectron,
      d5Unlocked: this._isD5Unlocked()
    });

    for (const id of choices) {
      const copy = COLD_START_GOAL_PRIMARY_COPY_KEYS[id];
      if (!copy) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cold-start-goal-card__option';
      btn.dataset.choice = id;
      btn.dataset.testid = `cold-start-goal-${id}`;
      btn.setAttribute('role', 'option');

      const label = document.createElement('span');
      label.className = 'cold-start-goal-card__option-label';
      label.textContent = t(copy.labelKey);
      btn.appendChild(label);

      if (copy.subtitleKey) {
        const hint = document.createElement('span');
        hint.className = 'cold-start-goal-card__option-hint';
        hint.textContent = t(copy.subtitleKey);
        btn.appendChild(hint);
      }

      btn.disabled = !canChoose;
      btn.addEventListener('click', () => {
        if (id === 'browse') {
          this.handlers.onBrowse?.();
          this._dismissWithChoice('browse');
          return;
        }
        this._activeDirection = id;
        this._refreshTexts();
        const firstSubBtn = this.optionsEl.querySelector('button');
        firstSubBtn?.focus?.({ preventScroll: true });
      });
      this.optionsEl.appendChild(btn);
    }
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .cold-start-goal-card {
        position: fixed;
        left: 50%;
        bottom: max(96px, env(safe-area-inset-bottom, 0px) + 72px);
        z-index: ${Z.GLASS_CARD};
        width: min(420px, calc(100vw - 32px));
        max-height: min(74vh, 560px);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        transform: translate(-50%, 10px);
        padding: 18px 18px 16px;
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
      }
      .cold-start-goal-card.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
        pointer-events: auto;
      }
      .cold-start-goal-card__back {
        display: inline-flex;
        align-items: center;
        margin: 0 0 8px;
        padding: 4px 8px 4px 2px;
        border: none;
        border-radius: 8px;
        background: transparent;
        color: rgba(44, 31, 20, 0.72);
        font: inherit;
        font-size: 0.84rem;
        font-weight: 500;
        cursor: pointer;
        transition: color 140ms ease, background 140ms ease;
      }
      .cold-start-goal-card__back:hover,
      .cold-start-goal-card__back:focus-visible {
        color: #2c1f14;
        background: rgba(44, 31, 20, 0.06);
        outline: none;
      }
      .cold-start-goal-card__title {
        margin: 0 0 10px;
        font-size: 1.08rem;
        font-weight: 600;
        letter-spacing: 0.01em;
        line-height: 1.35;
      }
      .cold-start-goal-card__lede {
        margin: 0 0 12px;
        font-size: 0.86rem;
        font-weight: 400;
        line-height: 1.45;
        letter-spacing: 0.01em;
        opacity: 0.86;
      }
      .cold-start-goal-card__options {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
        overflow-x: hidden;
        overflow-y: auto;
        gap: 8px;
      }
      .cold-start-goal-card[data-level='2'] {
        max-height: min(88vh, 680px);
      }
      .cold-start-goal-card__back {
        flex-shrink: 0;
      }
      .cold-start-goal-card__option-label {
        display: block;
        font-weight: 500;
      }
      .cold-start-goal-card__option-hint {
        display: block;
        margin-top: 3px;
        font-size: 0.8rem;
        line-height: 1.35;
        opacity: 0.72;
      }
      .cold-start-goal-card__option {
        width: 100%;
        padding: 11px 14px;
        border: 1px solid rgba(44, 31, 20, 0.14);
        border-radius: 12px;
        background: rgba(255, 252, 246, 0.74);
        color: inherit;
        font: inherit;
        font-size: 0.94rem;
        text-align: left;
        cursor: pointer;
        transition: background 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
      }
      .cold-start-goal-card__option:hover:not(:disabled),
      .cold-start-goal-card__option:focus-visible {
        background: rgba(255, 252, 246, 0.96);
        border-color: rgba(44, 31, 20, 0.28);
        outline: none;
      }
      .cold-start-goal-card__option--primary {
        padding: 13px 15px;
        border: 1px solid rgba(176, 122, 42, 0.55);
        background: linear-gradient(135deg, rgba(226, 178, 94, 0.34), rgba(247, 224, 175, 0.52));
        box-shadow: 0 2px 10px rgba(145, 98, 28, 0.12);
      }
      .cold-start-goal-card__option--primary .cold-start-goal-card__option-label {
        font-weight: 600;
      }
      .cold-start-goal-card__option--primary:hover:not(:disabled),
      .cold-start-goal-card__option--primary:focus-visible {
        background: linear-gradient(135deg, rgba(226, 178, 94, 0.46), rgba(247, 224, 175, 0.68));
        border-color: rgba(162, 108, 30, 0.75);
      }
      .cold-start-goal-card__option--secondary {
        padding: 9px 13px;
        border-color: rgba(44, 31, 20, 0.1);
        background: rgba(255, 252, 246, 0.48);
        font-size: 0.9rem;
      }
      .cold-start-goal-card__option--equal {
        padding: 11px 14px;
        border-color: rgba(44, 31, 20, 0.14);
        background: rgba(255, 252, 246, 0.74);
      }
      .cold-start-goal-card__option:disabled {
        opacity: 0.55;
        cursor: default;
      }
    `;
    document.head.appendChild(style);
  }
}
