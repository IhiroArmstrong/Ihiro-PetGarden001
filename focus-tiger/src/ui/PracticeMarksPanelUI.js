/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Records menu · practice / kindness / Sanctuary marks (idle badge pack).
 * Home v2 hides the beside-Yin strip; this panel is the durable catalog surface.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { onEntitlementChange } from '../core/entitlement/entitlementGate.js';
import { syncAndReadIdleBadgePack } from '../core/idlePracticeBadges.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import { OVERLAY_OUTSIDE_DISMISS } from '../core/overlaySlotContractRegistry.js';
import {
  createOverlayBackdrop,
  hideOverlayBackdrop,
  showOverlayBackdrop
} from './overlayBackdrop.js';
import {
  fillIdleBadgePackRow,
  openKeepsakeSocialShare
} from './idleBadgePackButtons.js';
import { attachKeepsakeShareButtons } from './socialShareK2Surfaces.js';
import { Z } from './zIndexLayers.js';
import { mountPracticeMarksPanelHoverHelp } from './practiceMarksPanelHoverHelp.js';

const STYLE_ID = 'practice-marks-panel-styles-v1';
const FADE_MS = 220;

/**
 * @param {'sanctuary' | 'tip' | 'practice'} kind
 */
function titleKeyForPack(kind) {
  if (kind === 'sanctuary') return 'SANCTUARY_BADGES_BESIDE_LABEL';
  if (kind === 'tip') return 'TIP_BADGES_BESIDE_LABEL';
  return 'PRACTICE_BADGES_BESIDE_LABEL';
}

export class PracticeMarksPanelUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {Storage | null} [handlers.storage]
   * @param {() => void} [handlers.onOpen]
   * @param {() => void} [handlers.onClose]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      (typeof localStorage !== 'undefined' ? localStorage : null);
    this._open = false;
    this._closeTimer = null;
    this._onKeyDown = (event) => {
      if (event.key === 'Escape' && this._open) {
        this.close();
      }
    };

    this.backdrop = createOverlayBackdrop(mountRoot, {
      className: 'practice-marks-panel__backdrop',
      testId: 'practice-marks-panel-backdrop',
      zIndex: Z.OVERLAY_DIM,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
      onDismiss: () => this.close()
    });

    this.root = createGlassCard({
      id: 'practice-marks-panel',
      className: 'practice-marks-panel',
      deck: true
    });
    this.root.hidden = true;
    this.root.dataset.testid = 'practice-marks-panel';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'practice-marks-panel-title');

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'practice-marks-panel-title';
    this.titleEl.className = 'practice-marks-panel__title';

    this.rowEl = document.createElement('div');
    this.rowEl.className = 'practice-marks-panel__row';
    this.rowEl.dataset.testid = 'practice-marks-panel-badges';

    this.hintEl = document.createElement('p');
    this.hintEl.className = 'practice-marks-panel__hint';
    this.hintEl.dataset.testid = 'practice-marks-panel-download-hint';

    this.emptyEl = document.createElement('p');
    this.emptyEl.className = 'practice-marks-panel__empty';
    this.emptyEl.dataset.testid = 'practice-marks-panel-empty';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'practice-marks-panel__close';
    this.closeBtn.addEventListener('click', () => this.close());

    this.root.append(
      this.titleEl,
      this.rowEl,
      this.hintEl,
      this.emptyEl,
      this.closeBtn
    );
    mountRoot.appendChild(this.root);

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._refreshTexts());
    this._unsubEntitlement = onEntitlementChange(() => {
      if (this._open) this._renderBadges();
    });
    this._refreshTexts();
  }

  isOpen() {
    return this._open;
  }

  open() {
    if (this._open) return;
    if (this._closeTimer != null) {
      window.clearTimeout(this._closeTimer);
      this._closeTimer = null;
    }
    this._open = true;
    showOverlayBackdrop(this.backdrop);
    this.root.hidden = false;
    this._renderBadges();
    this.root.getBoundingClientRect();
    this.root.classList.add('is-visible');
    window.addEventListener('keydown', this._onKeyDown);
    this.handlers.onOpen?.();
    mountPracticeMarksPanelHoverHelp();
  }

  close() {
    if (!this._open) return;
    this._open = false;
    window.removeEventListener('keydown', this._onKeyDown);
    hideOverlayBackdrop(this.backdrop);
    this.root.classList.remove('is-visible');
    if (this._closeTimer != null) {
      window.clearTimeout(this._closeTimer);
    }
    this._closeTimer = window.setTimeout(() => {
      this._closeTimer = null;
      if (!this._open) this.root.hidden = true;
    }, FADE_MS);
    this.handlers.onClose?.();
  }

  _refreshTexts() {
    this.emptyEl.textContent = t('PRACTICE_MARKS_PANEL_EMPTY');
    this.hintEl.textContent = t('PRACTICE_MARKS_PANEL_DOWNLOAD_HINT');
    this.closeBtn.textContent = t('PRACTICE_MARKS_PANEL_CLOSE');
    if (this._open) this._renderBadges();
  }

  _renderBadges() {
    const pack = syncAndReadIdleBadgePack(this._storage);
    this.titleEl.textContent = t(titleKeyForPack(pack.kind));
    const rendered = fillIdleBadgePackRow(this.rowEl, pack, {
      btnClass: 'practice-marks-panel__badge-btn',
      imgClass: 'practice-marks-panel__badge-img'
    });
    // #30 K2: Share under each keepsake; tapping the badge still saves the original PNG.
    attachKeepsakeShareButtons(this.rowEl, {
      kind: pack.kind,
      testIdPrefix: 'practice-marks-share',
      open: (info) => openKeepsakeSocialShare(info, this.handlers?.openShareSheet)
    });
    const hasBadges = rendered.length > 0;
    this.rowEl.hidden = !hasBadges;
    this.hintEl.hidden = !hasBadges;
    this.emptyEl.hidden = hasBadges;
  }

  destroy() {
    if (this._closeTimer != null) {
      window.clearTimeout(this._closeTimer);
      this._closeTimer = null;
    }
    window.removeEventListener('keydown', this._onKeyDown);
    this._unsubLocale?.();
    this._unsubEntitlement?.();
    this.backdrop.remove();
    this.root.remove();
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .practice-marks-panel {
        position: fixed;
        z-index: ${Z.GLASS_CARD};
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: min(360px, calc(100vw - 48px));
        max-height: min(80vh, 520px);
        overflow-y: auto;
        padding: 20px 18px 16px;
        border-radius: ${GLASS_RADIUS};
        border: ${GLASS_BORDER};
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        box-shadow: ${GLASS_SHADOW};
        color: #4a3426;
        opacity: 0;
        pointer-events: none;
        transition: opacity ${FADE_MS}ms ease;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .practice-marks-panel[hidden] {
        display: none !important;
      }
      .practice-marks-panel.is-visible {
        opacity: 1;
        pointer-events: auto;
      }
      .practice-marks-panel__title {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 600;
        line-height: 1.35;
      }
      .practice-marks-panel__row {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        justify-content: flex-start;
      }
      .practice-marks-panel__badge-btn {
        appearance: none;
        margin: 0;
        padding: 0;
        border: none;
        background: transparent;
        cursor: pointer;
        border-radius: 50%;
        line-height: 0;
      }
      .practice-marks-panel__badge-btn:hover {
        transform: scale(1.06);
      }
      .practice-marks-panel__badge-img {
        width: 48px;
        height: 48px;
        object-fit: contain;
        border-radius: 50%;
        display: block;
        background: rgba(255, 252, 245, 0.55);
        box-shadow: 0 1px 0 rgba(255,255,255,.5) inset;
      }
      .practice-marks-panel__hint {
        margin: 0;
        font-size: 0.85rem;
        line-height: 1.4;
        color: rgba(74, 52, 38, 0.72);
      }
      .practice-marks-panel__empty {
        margin: 0;
        font-size: 0.92rem;
        line-height: 1.45;
        color: rgba(74, 52, 38, 0.78);
      }
      .practice-marks-panel__close {
        align-self: flex-end;
        margin-top: 4px;
        appearance: none;
        border: none;
        background: rgba(255, 252, 245, 0.5);
        border-radius: 999px;
        padding: 8px 16px;
        font: inherit;
        cursor: pointer;
        color: inherit;
      }
      @media (max-width: 479px) {
        .practice-marks-panel__backdrop {
          z-index: ${Z.JOURNEY_LOG_DIM} !important;
          transition: none;
        }
        .practice-marks-panel {
          z-index: ${Z.NARROW_STAGE} !important;
          max-height: min(76dvh, 520px);
          transition: none;
        }
        .practice-marks-panel.is-visible {
          opacity: 1;
          pointer-events: auto;
        }
      }
      @media (min-width: 480px) {
        .practice-marks-panel {
          left: auto;
          right: max(24px, env(safe-area-inset-right, 0px));
          top: max(96px, 12vh);
          transform: none;
        }
      }
    `;
    document.head.appendChild(style);
  }
}
