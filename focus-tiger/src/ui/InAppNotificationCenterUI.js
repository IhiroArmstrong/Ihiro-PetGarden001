/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t, onLocaleChange, listLoadedDictionaries } from '../locales/i18n.js';
import { Z } from './zIndexLayers.js';
import { formatInAppNotificationBody } from '../core/inAppNotificationBodyFormat.js';
import { listDefaultOnEventIdsForPrefs } from '../core/inAppNotificationWiring.js';
import { inAppNotificationKindLabelKey } from '../core/inAppNotificationCatalog.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';

const STYLE_ID = 'ft-in-app-notification-center-ui-v1';

/**
 * Close (×) button name for assistive tech. There is no generic `CLOSE` key yet,
 * and t() echoes a missing key back, so fall through to the shared Close labels
 * (TIP_CLOSE: Close / 关闭 / 閉じる) and finally to 'Close'. Never the panel title.
 */
function localeKeyLoaded(key) {
  const dicts = listLoadedDictionaries() || {};
  return Object.values(dicts).some(
    (dict) => dict && Object.hasOwn(dict, key) && Boolean(dict[key])
  );
}

export function notificationCloseAriaLabel(translate = t, hasKey = localeKeyLoaded) {
  for (const key of ['CLOSE', 'TIP_CLOSE']) {
    // Skip keys no dictionary defines, so t() does not log a missing-key warning.
    if (!hasKey(key)) continue;
    const value = translate(key);
    if (typeof value === 'string' && value.trim() && value !== key) {
      return value;
    }
  }
  return 'Close';
}

/**
 * @typedef {{
 *   service: import('../core/inAppNotificationService.js').InAppNotificationService,
 *   onRequestClose?: () => void
 * }} InAppNotificationCenterHandlers
 */

export class InAppNotificationCenterUI {
  /**
   * @param {HTMLElement} parent
   * @param {InAppNotificationCenterHandlers} handlers
   */
  constructor(parent, handlers) {
    this.parent = parent;
    this.handlers = handlers;
    this._open = false;
    this._offLocale = null;

    this.root = document.createElement('section');
    this.root.id = 'in-app-notification-center-panel';
    this.root.className = 'in-app-notification-center';
    this.root.dataset.ftGlassCard = '1';
    this.root.dataset.testid = 'in-app-notification-center-panel';
    this.root.hidden = true;
    this.root.style.zIndex = String(Z.GLASS_CARD);

    this.head = document.createElement('div');
    this.head.className = 'in-app-notification-center__head';
    this.head.dataset.ftGlassDragChrome = '1';

    this.titleEl = document.createElement('h2');
    this.titleEl.className = 'in-app-notification-center__title';

    this.markAllBtn = document.createElement('button');
    this.markAllBtn.type = 'button';
    this.markAllBtn.className = 'in-app-notification-center__mark-all';
    this.markAllBtn.dataset.testid = 'in-app-notification-mark-all';
    this.markAllBtn.addEventListener('click', () => {
      this.handlers.service.markAllRead();
      this._renderList();
    });

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'in-app-notification-center__close';
    this.closeBtn.dataset.testid = 'in-app-notification-close';
    this.closeBtn.textContent = '×';
    this.closeBtn.addEventListener('click', () => this.close());

    this.head.append(this.titleEl, this.markAllBtn, this.closeBtn);

    this.listEl = document.createElement('ul');
    this.listEl.className = 'in-app-notification-center__list';
    this.listEl.dataset.testid = 'in-app-notification-list';

    this.muteSection = document.createElement('div');
    this.muteSection.className = 'in-app-notification-center__mute';
    this.muteTitle = document.createElement('p');
    this.muteTitle.className = 'in-app-notification-center__mute-title';
    this.muteList = document.createElement('div');
    this.muteList.className = 'in-app-notification-center__mute-list';
    this.muteSection.append(this.muteTitle, this.muteList);

    this.root.append(this.head, this.listEl, this.muteSection);
    this.parent.appendChild(this.root);
    this._injectStyles();
    this._offLocale = onLocaleChange(() => this._paintCopy());
    this._paintCopy();
    this._renderMuteToggles();
  }

  isOpen() {
    return this._open;
  }

  open() {
    this._open = true;
    this._popEscapeLayer?.();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'in-app-notification-center',
      dismiss: () => this.close()
    });
    this.root.hidden = false;
    this.root.classList.add('is-open');
    this._renderList();
    this._renderMuteToggles();
  }

  close() {
    this._open = false;
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    this.root.hidden = true;
    this.root.classList.remove('is-open');
    this.handlers.onRequestClose?.();
  }

  refresh() {
    if (!this._open) return;
    this._renderList();
    this._renderMuteToggles();
  }

  _paintCopy() {
    this.titleEl.textContent = t('IN_APP_NOTIF_PANEL_TITLE');
    this.markAllBtn.textContent = t('IN_APP_NOTIF_MARK_ALL_READ');
    this.muteTitle.textContent = t('IN_APP_NOTIF_MUTE_SECTION');
    this.closeBtn.setAttribute('aria-label', notificationCloseAriaLabel());
  }

  _renderList() {
    const items = this.handlers.service.store.listItems();
    this.listEl.replaceChildren();
    if (items.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'in-app-notification-center__empty';
      empty.textContent = t('IN_APP_NOTIF_EMPTY');
      this.listEl.appendChild(empty);
      return;
    }
    for (const row of items) {
      const li = document.createElement('li');
      li.className = 'in-app-notification-center__item';
      if (!row.readAt) li.classList.add('is-unread');
      li.dataset.testid = 'in-app-notification-item';
      li.dataset.eventId = row.eventId;

      if (row.important) {
        li.classList.add('is-important');
        const badge = document.createElement('span');
        badge.className = 'in-app-notification-center__important';
        badge.textContent = t('IN_APP_NOTIF_LABEL_IMPORTANT');
        li.appendChild(badge);
      }

      const body = document.createElement('p');
      body.className = 'in-app-notification-center__body';
      body.textContent = formatInAppNotificationBody(row);

      li.appendChild(body);
      li.addEventListener('click', () => {
        this.handlers.service.markRead(row.id);
        li.classList.remove('is-unread');
      });
      this.listEl.appendChild(li);
    }
  }

  _renderMuteToggles() {
    const muted = this.handlers.service.store.getMutedEventIds();
    this.muteList.replaceChildren();
    for (const eventId of listDefaultOnEventIdsForPrefs()) {
      const label = document.createElement('label');
      label.className = 'in-app-notification-center__mute-row';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = muted.has(eventId);
      input.dataset.eventId = eventId;
      const span = document.createElement('span');
      span.textContent = t(inAppNotificationKindLabelKey(eventId));
      input.addEventListener('change', () => {
        this.handlers.service.setEventMuted(eventId, input.checked);
      });
      label.append(input, span);
      this.muteList.appendChild(label);
    }
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .in-app-notification-center {
        position: fixed;
        top: clamp(72px, 12vh, 120px);
        right: clamp(12px, 3vw, 28px);
        width: min(380px, calc(100vw - 24px));
        max-height: min(70vh, 520px);
        display: flex;
        flex-direction: column;
        border-radius: 16px;
        background: rgba(252, 248, 240, 0.94);
        box-shadow: 0 12px 40px rgba(40, 28, 12, 0.18);
        border: 1px solid rgba(120, 96, 64, 0.12);
        overflow: hidden;
        pointer-events: auto;
      }
      .in-app-notification-center[hidden] { display: none !important; }
      .in-app-notification-center__head {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 12px 12px 8px;
        border-bottom: 1px solid rgba(120, 96, 64, 0.1);
      }
      .in-app-notification-center__title {
        flex: 1;
        margin: 0;
        font-size: 1rem;
        font-weight: 600;
      }
      .in-app-notification-center__mark-all {
        font-size: 0.78rem;
        border: 0;
        background: transparent;
        color: rgba(74, 58, 40, 0.75);
        cursor: pointer;
        text-decoration: underline;
      }
      .in-app-notification-center__close {
        width: 32px;
        height: 32px;
        border: 0;
        border-radius: 999px;
        background: transparent;
        font-size: 1.4rem;
        line-height: 1;
        cursor: pointer;
      }
      .in-app-notification-center__list {
        list-style: none;
        margin: 0;
        padding: 8px 0;
        overflow: auto;
        flex: 1;
      }
      .in-app-notification-center__item {
        padding: 10px 14px;
        cursor: pointer;
        border-bottom: 1px solid rgba(120, 96, 64, 0.06);
      }
      .in-app-notification-center__item.is-unread {
        background: rgba(186, 214, 196, 0.22);
      }
      .in-app-notification-center__important {
        display: inline-block;
        margin-bottom: 4px;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 0.72rem;
        letter-spacing: 0.03em;
        color: rgba(74, 58, 40, 0.75);
        background: rgba(160, 120, 72, 0.12);
      }
      .in-app-notification-center__item.is-unread::before {
        content: '';
        display: inline-block;
        width: 6px;
        height: 6px;
        margin-right: 8px;
        border-radius: 999px;
        background: rgba(72, 128, 104, 0.85);
        vertical-align: middle;
      }
      .in-app-notification-center__body {
        margin: 0;
        font-size: 0.9rem;
        line-height: 1.45;
        color: rgba(50, 40, 28, 0.92);
      }
      .in-app-notification-center__empty {
        padding: 20px 16px;
        color: rgba(74, 58, 40, 0.7);
        font-size: 0.9rem;
      }
      .in-app-notification-center__mute {
        border-top: 1px solid rgba(120, 96, 64, 0.1);
        padding: 8px 12px 12px;
      }
      .in-app-notification-center__mute-title {
        margin: 0 0 6px;
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: rgba(74, 58, 40, 0.55);
      }
      .in-app-notification-center__mute-row {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.82rem;
        margin: 4px 0;
      }
      @media (max-width: 479px) {
        .in-app-notification-center {
          left: 12px;
          right: 12px;
          width: auto;
        }
      }
    `;
    document.head.appendChild(style);
  }

  destroy() {
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    this._offLocale?.();
    this.root.remove();
  }
}

