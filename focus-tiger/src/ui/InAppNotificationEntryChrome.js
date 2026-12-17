/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { Z } from './zIndexLayers.js';

const STYLE_ID = 'ft-in-app-notification-entry-chrome-v1';

/**
 * H-94 · Notifications entry (wide top bar + narrow helper row).
 */
export class InAppNotificationEntryChrome {
  /**
   * @param {{
   *   onOpen: () => void,
   *   mountWideBefore?: HTMLElement | null,
   *   mountNarrowParent?: HTMLElement | null
   * }} opts
   */
  constructor(opts) {
    this.onOpen = opts.onOpen;
    this._dot = false;
    this._offLocale = null;

    this.wideBtn = document.createElement('button');
    this.wideBtn.type = 'button';
    this.wideBtn.id = 'ft-in-app-notifications-btn';
    this.wideBtn.className = 'ft-in-app-notifications-btn';
    this.wideBtn.dataset.testid = 'yin-in-app-notifications-entry';
    this.wideBtn.addEventListener('click', () => this.onOpen());

    this.narrowRow = document.createElement('button');
    this.narrowRow.type = 'button';
    this.narrowRow.id = 'ft-narrow-in-app-notifications-row';
    this.narrowRow.className = 'ft-narrow-in-app-notifications-row';
    this.narrowRow.dataset.testid = 'yin-in-app-notifications-entry-narrow';
    this.narrowRow.addEventListener('click', () => this.onOpen());

    if (opts.mountWideBefore?.parentNode) {
      opts.mountWideBefore.parentNode.insertBefore(this.wideBtn, opts.mountWideBefore);
    }
    opts.mountNarrowParent?.appendChild(this.narrowRow);

    this._injectStyles();
    this._offLocale = onLocaleChange(() => this._paintLabels());
    this._paintLabels();
    this.setUnreadDot(false);
  }

  /**
   * @param {boolean} show
   */
  setUnreadDot(show) {
    this._dot = Boolean(show);
    for (const btn of [this.wideBtn, this.narrowRow]) {
      let dot = btn.querySelector(':scope > .ft-in-app-notifications-dot');
      if (!this._dot) {
        dot?.remove();
        continue;
      }
      if (!dot) {
        dot = document.createElement('span');
        dot.className = 'ft-in-app-notifications-dot';
        dot.setAttribute('aria-hidden', 'true');
        btn.appendChild(dot);
      }
    }
  }

  _paintLabels() {
    const label = t('IN_APP_NOTIF_ENTRY_LABEL');
    for (const btn of [this.wideBtn, this.narrowRow]) {
      let text = btn.querySelector(':scope > .ft-in-app-notifications-label');
      if (!text) {
        text = document.createElement('span');
        text.className = 'ft-in-app-notifications-label';
        btn.insertBefore(text, btn.firstChild);
      }
      text.textContent = label;
      btn.setAttribute('aria-label', label);
    }
    // textContent used to wipe the unread dot child — re-apply after label paint.
    this.setUnreadDot(this._dot);
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .ft-in-app-notifications-btn {
        position: relative;
        z-index: ${Z.IDLE_FAB};
        border: 0;
        border-radius: 999px;
        padding: 6px 12px;
        font-size: 0.82rem;
        font-weight: 600;
        cursor: pointer;
        color: rgba(74, 58, 40, 0.88);
        background: rgba(252, 248, 240, 0.82);
        box-shadow: 0 2px 10px rgba(40, 28, 12, 0.08);
      }
      .ft-in-app-notifications-btn:hover,
      .ft-in-app-notifications-btn:focus-visible {
        background: rgba(255, 252, 246, 0.95);
      }
      .ft-in-app-notifications-dot {
        position: absolute;
        top: 4px;
        right: 4px;
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: rgba(72, 128, 104, 0.9);
        pointer-events: none;
      }
      .ft-narrow-in-app-notifications-row {
        display: none;
        position: relative;
        width: 100%;
        margin: 0 0 8px;
        padding: 10px 14px;
        text-align: left;
        font-size: 0.92rem;
        font-weight: 600;
        border: 0;
        border-radius: 12px;
        cursor: pointer;
        color: rgba(74, 58, 40, 0.9);
        background: rgba(252, 248, 240, 0.9);
      }
      @media (max-width: 479px) {
        .ft-narrow-in-app-notifications-row { display: block; }
      }
      @media (min-width: 480px) {
        .ft-in-app-notifications-btn { display: inline-flex; align-items: center; }
      }
      @media (max-width: 479px) {
        .ft-in-app-notifications-btn { display: none; }
      }
    `;
    document.head.appendChild(style);
  }

  destroy() {
    this._offLocale?.();
    this.wideBtn.remove();
    this.narrowRow.remove();
  }
}