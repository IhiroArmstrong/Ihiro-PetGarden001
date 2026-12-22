/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Preferences · backup & restore panel (⋯ / drawer → Preferences).
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { LocalPracticeDataUI } from './LocalPracticeDataUI.js';
import { dispatchPracticeDataImported } from '../core/practiceBackup/practiceBackupLocalIo.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';
import { wirePreferenceSheetEmbedClose } from '../core/preferenceSheetEmbed.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';

const STYLE_ID = 'local-practice-data-panel-ui-v1';
const FADE_MS = 220;

export class LocalPracticeDataPanelUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onOpen]
   * @param {() => void} [handlers.onClose]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._open = false;

    this.root = createGlassCard({
      id: 'local-practice-data-panel',
      className: 'local-practice-data-panel',
      deck: true
    });
    this.root.hidden = true;
    this.root.dataset.testid = 'local-practice-data-panel';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');

    this.titleEl = document.createElement('p');
    this.titleEl.className = 'local-practice-data-panel__title';

    this.blurbEl = document.createElement('p');
    this.blurbEl.className = 'local-practice-data-panel__blurb';

    this.dataMount = document.createElement('div');
    this.dataMount.className = 'local-practice-data-panel__mount';
    this.dataMount.dataset.testid = 'local-practice-data-panel-mount';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'local-practice-data-panel__close';
    this.closeBtn.addEventListener('click', () => this.closePanel());

    this.root.append(this.titleEl, this.blurbEl, this.dataMount, this.closeBtn);
    mountRoot.appendChild(this.root);
    wirePreferenceSheetEmbedClose(this.root, () => this.closePanel({ immediate: true }));

    this._localPracticeDataUI = new LocalPracticeDataUI(this.dataMount, {
      storage: globalThis.localStorage,
      onImported: () => {
        dispatchPracticeDataImported();
      }
    });

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._refreshTexts());
    this._refreshTexts();
  }

  destroy() {
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    this._unsubLocale?.();
    this._localPracticeDataUI.destroy();
    this.root.remove();
  }

  isOpen() {
    return this._open;
  }

  openPanel() {
    if (this._open) return;
    this._open = true;
    this._popEscapeLayer?.();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'local-practice-data-panel',
      dismiss: () => this.closePanel()
    });
    this.root.hidden = false;
    // Interactive only while open: the close fade must not accept stray clicks.
    this.root.style.pointerEvents = 'auto';
    this.root.getBoundingClientRect();
    this.root.style.opacity = '1';
    this.root.style.transform = 'translate(-50%, 0)';
    this.handlers.onOpen?.();
  }

  /**
   * @param {{ immediate?: boolean }} [opts]
   */
  closePanel(opts = {}) {
    if (!this._open) return;
    this._open = false;
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    this.root.style.pointerEvents = 'none';
    if (opts.immediate) {
      this.root.hidden = true;
      this.root.style.opacity = '0';
      this.root.style.transform = 'translate(-50%, 8px)';
      this.handlers.onClose?.();
      return;
    }
    this.root.style.opacity = '0';
    this.root.style.transform = 'translate(-50%, 8px)';
    window.setTimeout(() => {
      if (!this._open) this.root.hidden = true;
    }, FADE_MS);
    this.handlers.onClose?.();
  }

  _refreshTexts() {
    this.titleEl.textContent = t('LOCAL_BACKUP_PANEL_TITLE');
    this.blurbEl.textContent = t('LOCAL_BACKUP_PANEL_BLURB');
    this.closeBtn.textContent = t('LOCAL_BACKUP_PANEL_CLOSE');
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .local-practice-data-panel {
        position: fixed;
        left: 50%;
        bottom: 18%;
        z-index: ${Z.DOCK};
        width: min(480px, calc(100vw - 32px));
        padding: 16px 18px;
        ${GLASS_BORDER};
        border-radius: ${GLASS_RADIUS};
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        box-shadow: ${GLASS_SHADOW};
        transform: translate(-50%, 8px);
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        opacity: 0;
        pointer-events: none;
        max-height: min(78vh, calc(100dvh - 120px));
        overflow: auto;
        color: #4a3a28;
      }
      .local-practice-data-panel__title {
        margin: 0 0 6px;
        font-weight: 650;
        font-size: 15px;
      }
      .local-practice-data-panel__blurb {
        margin: 0 0 10px;
        font-size: 13px;
        line-height: 1.45;
      }
      .local-practice-data-panel__close {
        margin-top: 12px;
        font: inherit;
        font-size: 13px;
        padding: 8px 12px;
        border-radius: 12px;
        border: 1px solid rgba(139,115,85,.22);
        background: rgba(255,252,245,.85);
        color: #4a3a28;
        cursor: pointer;
      }
      body.ft-wide-stage-local-backup .local-practice-data-panel,
      body.ft-narrow-stage-local-backup .local-practice-data-panel {
        opacity: 1;
        pointer-events: auto;
        transform: translate(-50%, 0);
      }
    `;
    document.head.appendChild(style);
  }
}
