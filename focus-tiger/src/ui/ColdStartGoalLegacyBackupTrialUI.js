/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Trial popup of the ORIGINAL (ac8afe6c8) cold-start orientation card and its
 * D1–D5 feature-point secondary menus. Opened only from the Help Center
 * search-only backup entry.
 *
 * Sandbox: this module never imports coldStartGoalGate.js, never writes
 * localStorage / sessionStorage and never dispatches a product action. Picking
 * a secondary item, "Just looking around", Escape, the close button or the
 * backdrop only closes the trial; the caller restores focus to Help Center.
 */

import {
  LEGACY_BACKUP_PRIMARY_COPY,
  buildLegacyBackupPrimaryChoices,
  getLegacyBackupSecondaryMenu
} from '../core/coldStartGoalLegacyBackupSnapshot.js';
import { legacyBackupText } from './coldStartGoalLegacyBackupCopy.js';
import { onLocaleChange } from '../locales/i18n.js';
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';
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

const STYLE_ID = 'cold-start-goal-legacy-backup-trial-styles';
const FADE_MS = OVERLAY_BACKDROP_FADE_MS;

/** Trial sits above Help Center (backdrop 17 / card 18). */
export const LEGACY_BACKUP_TRIAL_BACKDROP_Z = Z.SUPPORT_DIM;
export const LEGACY_BACKUP_TRIAL_CARD_Z = Z.SUPPORT_MODAL;

export class ColdStartGoalLegacyBackupTrialUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => boolean} [handlers.isElectron]
   * @param {() => boolean} [handlers.isD5Unlocked]
   * @param {(reason: string, detail?: { itemId?: string, direction?: string }) => void} [handlers.onClose]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._open = false;
    /** @type {string | null} */
    this._activeDirection = null;
    /** @type {(() => void) | null} */
    this._popEscapeLayer = null;
    /** @type {{ reason: string, itemId?: string, direction?: string } | null} */
    this.lastClose = null;

    this.backdrop = createOverlayBackdrop(mountRoot, {
      id: 'cold-start-goal-legacy-backup-backdrop',
      testId: 'cold-start-goal-legacy-backup-backdrop',
      zIndex: LEGACY_BACKUP_TRIAL_BACKDROP_Z,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
      onDismiss: () => this.close('backdrop')
    });

    this.root = createGlassCard({
      id: 'cold-start-goal-legacy-backup-card',
      className: 'cold-start-goal-card cold-start-goal-legacy-backup-card'
    });
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'cold-start-goal-legacy-backup-title');
    this.root.dataset.testid = 'cold-start-goal-legacy-backup-card';

    this.badgeEl = document.createElement('p');
    this.badgeEl.className = 'cold-start-goal-legacy-backup-card__badge';
    this.badgeEl.dataset.testid = 'cold-start-goal-legacy-backup-badge';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'cold-start-goal-legacy-backup-card__close';
    this.closeBtn.dataset.testid = 'cold-start-goal-legacy-backup-close';
    this.closeBtn.addEventListener('click', () => this.close('close-button'));

    this.topRow = document.createElement('div');
    this.topRow.className = 'cold-start-goal-legacy-backup-card__top';
    this.topRow.append(this.badgeEl, this.closeBtn);

    this.backBtn = document.createElement('button');
    this.backBtn.type = 'button';
    this.backBtn.className = 'cold-start-goal-card__back';
    this.backBtn.dataset.testid = 'cold-start-goal-legacy-backup-back';
    this.backBtn.hidden = true;
    this.backBtn.addEventListener('click', () => {
      if (!this._activeDirection) return;
      this._activeDirection = null;
      this._refreshTexts();
      this.optionsEl.querySelector('button')?.focus?.({ preventScroll: true });
    });

    this.titleEl = document.createElement('h2');
    this.titleEl.id = 'cold-start-goal-legacy-backup-title';
    this.titleEl.className = 'cold-start-goal-card__title';
    this.titleEl.dataset.testid = 'cold-start-goal-legacy-backup-title';

    this.ledeEl = document.createElement('p');
    this.ledeEl.className = 'cold-start-goal-card__lede';
    this.ledeEl.dataset.testid = 'cold-start-goal-legacy-backup-lede';
    this.ledeEl.hidden = true;

    this.optionsEl = document.createElement('div');
    this.optionsEl.className = 'cold-start-goal-card__options';
    this.optionsEl.setAttribute('role', 'listbox');

    this.root.append(this.topRow, this.backBtn, this.titleEl, this.ledeEl, this.optionsEl);
    mountRoot.appendChild(this.root);

    this._onKeyDown = (event) => {
      if (!this._open || event.key !== 'Escape') return;
      // Fallback when the shared Escape stack is not driving dismissal.
      event.preventDefault?.();
      event.stopPropagation?.();
      this.close('escape');
    };
    document.addEventListener('keydown', this._onKeyDown);

    this._onDocPointer = (event) => {
      if (!this._open) return;
      const target = /** @type {Node} */ (event.target);
      if (this.root.contains(target) || target === this.backdrop) return;
      this.close('outside');
    };
    document.addEventListener('pointerdown', this._onDocPointer, true);

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => {
      if (this._open) this._refreshTexts();
    });
  }

  isTrialOpen() {
    return this._open;
  }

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
    return false;
  }

  open() {
    this._activeDirection = null;
    if (this._open) {
      this._refreshTexts();
      return true;
    }
    this._open = true;
    this.lastClose = null;
    showOverlayBackdrop(this.backdrop);
    this.root.hidden = false;
    this.root.getBoundingClientRect();
    this.root.classList.add('is-visible');
    ensureOverlayEscapeListener();
    this._popEscapeLayer?.();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'cold-start-goal-legacy-backup-trial',
      dismiss: () => this.close('escape')
    });
    this._refreshTexts();
    this.optionsEl.querySelector('button')?.focus?.({ preventScroll: true });
    return true;
  }

  /**
   * @param {string} [reason]
   * @param {{ itemId?: string, direction?: string }} [detail]
   */
  close(reason = 'close', detail = {}) {
    if (!this._open) return;
    this._open = false;
    this._activeDirection = null;
    this.lastClose = { reason, ...detail };
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    hideOverlayBackdrop(this.backdrop);
    this.root.classList.remove('is-visible');
    const root = this.root;
    globalThis.setTimeout(() => {
      if (!this._open) root.hidden = true;
    }, FADE_MS + 40);
    this.handlers.onClose?.(reason, detail);
  }

  destroy() {
    this._unsubLocale?.();
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    document.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('pointerdown', this._onDocPointer, true);
    this.backdrop.remove();
    this.root.remove();
  }

  _refreshTexts() {
    const tx = legacyBackupText;
    this.badgeEl.textContent = tx('CSGLB_TRIAL_BADGE');
    this.closeBtn.textContent = '×';
    this.closeBtn.setAttribute('aria-label', tx('CSGLB_TRIAL_CLOSE'));
    this.optionsEl.setAttribute('aria-label', tx('CSGLB_OPTIONS_ARIA'));
    this.optionsEl.replaceChildren();
    const isElectron = this._isElectronShell();

    if (this._activeDirection) {
      const menu = getLegacyBackupSecondaryMenu(this._activeDirection, { isElectron });
      if (menu) {
        this.root.dataset.level = '2';
        this.root.dataset.direction = menu.direction;
        this.backBtn.hidden = false;
        this.backBtn.textContent = `← ${tx('CSGLB_BACK')}`;
        this.titleEl.textContent = tx(menu.titleKey);
        this.ledeEl.hidden = true;
        this.ledeEl.textContent = '';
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
          btn.dataset.testid = `cold-start-goal-legacy-backup-secondary-${item.id}`;
          btn.setAttribute('role', 'option');

          const label = document.createElement('span');
          label.className = 'cold-start-goal-card__option-label';
          label.textContent = tx(item.labelKey);
          btn.appendChild(label);

          if (item.subtitleKey) {
            const sub = document.createElement('span');
            sub.className = 'cold-start-goal-card__option-hint';
            sub.textContent = tx(item.subtitleKey);
            btn.appendChild(sub);
          }

          btn.addEventListener('click', () => {
            // Trial only: never dispatch the original action, never persist.
            this.close('secondary-select', { itemId: item.id, direction: menu.direction });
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
    this.titleEl.textContent = tx('CSGLB_TITLE');
    this.ledeEl.textContent = tx('CSGLB_MINDFULNESS_LEDE');
    this.ledeEl.hidden = false;
    delete this.optionsEl.dataset.layout;

    const choices = buildLegacyBackupPrimaryChoices({
      isElectron,
      d5Unlocked: this._isD5Unlocked()
    });

    for (const id of choices) {
      const copy = LEGACY_BACKUP_PRIMARY_COPY[id];
      if (!copy) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cold-start-goal-card__option';
      btn.dataset.choice = id;
      btn.dataset.testid = `cold-start-goal-legacy-backup-${id}`;
      btn.setAttribute('role', 'option');

      const label = document.createElement('span');
      label.className = 'cold-start-goal-card__option-label';
      label.textContent = tx(copy.labelKey);
      btn.appendChild(label);

      if (copy.subtitleKey) {
        const hint = document.createElement('span');
        hint.className = 'cold-start-goal-card__option-hint';
        hint.textContent = tx(copy.subtitleKey);
        btn.appendChild(hint);
      }

      btn.addEventListener('click', () => {
        if (id === 'browse') {
          // Original: straight to home. Trial: close and return to Help Center.
          this.close('browse');
          return;
        }
        this._activeDirection = id;
        this._refreshTexts();
        this.optionsEl.querySelector('button')?.focus?.({ preventScroll: true });
      });
      this.optionsEl.appendChild(btn);
    }
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .cold-start-goal-legacy-backup-card {
        position: fixed;
        left: 50%;
        bottom: max(96px, env(safe-area-inset-bottom, 0px) + 72px);
        z-index: ${LEGACY_BACKUP_TRIAL_CARD_Z};
        width: min(420px, calc(100vw - 32px));
        max-height: min(78vh, 600px);
        overflow: auto;
        transform: translate(-50%, 10px);
        padding: 14px 18px 16px;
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
        font-family: var(--ft-font-ui, system-ui, sans-serif);
      }
      .cold-start-goal-legacy-backup-card.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
        pointer-events: auto;
      }
      .cold-start-goal-legacy-backup-card__top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 6px;
      }
      .cold-start-goal-legacy-backup-card__badge {
        margin: 0;
        font-size: 0.76rem;
        line-height: 1.3;
        opacity: 0.7;
      }
      .cold-start-goal-legacy-backup-card__close {
        border: none;
        background: transparent;
        color: inherit;
        font: inherit;
        font-size: 1.2rem;
        line-height: 1;
        padding: 2px 6px;
        border-radius: 8px;
        cursor: pointer;
        opacity: 0.72;
      }
      .cold-start-goal-legacy-backup-card__close:hover,
      .cold-start-goal-legacy-backup-card__close:focus-visible {
        opacity: 1;
        background: rgba(44, 31, 20, 0.06);
        outline: none;
      }
      .cold-start-goal-legacy-backup-card .cold-start-goal-card__back {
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
      }
      .cold-start-goal-legacy-backup-card .cold-start-goal-card__title {
        margin: 0 0 10px;
        font-size: 1.08rem;
        font-weight: 600;
        letter-spacing: 0.01em;
        line-height: 1.35;
      }
      .cold-start-goal-legacy-backup-card .cold-start-goal-card__lede {
        margin: 0 0 12px;
        font-size: 0.86rem;
        line-height: 1.45;
        opacity: 0.86;
      }
      .cold-start-goal-legacy-backup-card .cold-start-goal-card__options {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .cold-start-goal-legacy-backup-card .cold-start-goal-card__option-label {
        display: block;
        font-weight: 500;
      }
      .cold-start-goal-legacy-backup-card .cold-start-goal-card__option-hint {
        display: block;
        margin-top: 3px;
        font-size: 0.8rem;
        line-height: 1.35;
        opacity: 0.72;
      }
      .cold-start-goal-legacy-backup-card .cold-start-goal-card__option {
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
      }
      .cold-start-goal-legacy-backup-card .cold-start-goal-card__option--primary {
        padding: 13px 15px;
        border: 1px solid rgba(176, 122, 42, 0.55);
        background: linear-gradient(135deg, rgba(226, 178, 94, 0.34), rgba(247, 224, 175, 0.52));
        box-shadow: 0 2px 10px rgba(145, 98, 28, 0.12);
      }
      .cold-start-goal-legacy-backup-card .cold-start-goal-card__option--primary .cold-start-goal-card__option-label {
        font-weight: 600;
      }
      .cold-start-goal-legacy-backup-card .cold-start-goal-card__option--secondary {
        padding: 9px 13px;
        border-color: rgba(44, 31, 20, 0.1);
        background: rgba(255, 252, 246, 0.48);
        font-size: 0.9rem;
      }
    `;
    document.head.appendChild(style);
  }
}
