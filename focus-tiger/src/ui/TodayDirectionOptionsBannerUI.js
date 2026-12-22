/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Options refresh nudge — #ui-overlay top banner (non-modal).
 * Brief: docs/task-briefs/task-today-direction-help-entry-and-options-version.md
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { Z } from './zIndexLayers.js';

const FADE_MS = 280;
const HOME_V2_BANNER_VISIBLE_BODY_CLASS = 'ft-home-v2-direction-banner-visible';

/** Phase 1 P2：提示条无人操作时自动收起的停留时长。 */
export const TODAY_DIRECTION_OPTIONS_BANNER_AUTO_DISMISS_MS = 10000;

const OVERLAY_OR_MENU_SELECTOR = [
  '[role="dialog"]',
  '[aria-modal="true"]',
  '[role="menu"]',
  '#ft-wide-more-menu',
  '#ft-wide-more-radial'
].join(', ');

function isElementShown(el) {
  for (let node = el; node; node = node.parentElement) {
    if (node.hidden === true) return false;
    if (node.getAttribute?.('aria-hidden') === 'true') return false;
    const style = node.style;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) {
      return false;
    }
  }
  return true;
}

/**
 * 页面上是否有已打开的浮层 / 模态框 / 菜单（提示条自身除外）。
 * @param {Document | null | undefined} doc
 * @param {HTMLElement | null | undefined} selfEl
 * @returns {boolean}
 */
export function hasOpenOverlayOrMenu(doc, selfEl = null) {
  if (!doc || typeof doc.querySelectorAll !== 'function') return false;
  const narrowShell = doc.getElementById?.('ft-narrow-idle-shell');
  if (narrowShell?.classList?.contains?.('is-sheet-open')) return true;
  if (doc.body?.classList?.contains?.('ft-wide-more-radial-open')) return true;
  let nodes;
  try {
    nodes = doc.querySelectorAll(OVERLAY_OR_MENU_SELECTOR);
  } catch {
    return false;
  }
  for (const el of nodes) {
    if (selfEl && (el === selfEl || selfEl.contains?.(el))) continue;
    if (isElementShown(el)) return true;
  }
  return false;
}

export class TodayDirectionOptionsBannerUI {
  /**
   * @param {HTMLElement} overlayRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onCta]
   * @param {() => void} [handlers.onDismiss]
   */
  constructor(overlayRoot, handlers = {}) {
    this.handlers = handlers;
    this._visible = false;
    this._hideTimer = null;
    this._autoDismissTimer = null;
    /** 本页会话内已自动收起 / 因浮层收起：sync 再调 show() 也不再弹出。 */
    this._suppressedForSession = false;
    this._overlayObserver = null;

    this.element = document.createElement('div');
    this.element.id = 'today-direction-options-banner';
    this.element.className = 'today-direction-options-banner';
    this.element.dataset.testid = 'today-direction-options-banner';
    this.element.setAttribute('role', 'status');
    this.element.setAttribute('aria-live', 'polite');
    this.element.hidden = true;

    this.messageEl = document.createElement('p');
    this.messageEl.className = 'today-direction-options-banner__message';

    this.ctaBtn = document.createElement('button');
    this.ctaBtn.type = 'button';
    this.ctaBtn.className = 'today-direction-options-banner__cta';
    this.ctaBtn.dataset.testid = 'today-direction-options-banner-cta';
    this.ctaBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      // hide() keeps the banner mounted for the fade-out with pointer-events:auto.
      if (!this._visible) return;
      this.handlers.onCta?.();
    });

    this.dismissBtn = document.createElement('button');
    this.dismissBtn.type = 'button';
    this.dismissBtn.className = 'today-direction-options-banner__dismiss';
    this.dismissBtn.dataset.testid = 'today-direction-options-banner-dismiss';
    this.dismissBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!this._visible) return;
      this.handlers.onDismiss?.();
    });

    this.element.append(this.messageEl, this.ctaBtn, this.dismissBtn);
    overlayRoot.appendChild(this.element);

    this._unsubLocale = onLocaleChange(() => this._refreshCopy());
    this._injectStyles();
    this._refreshCopy();
  }

  isVisible() {
    return this._visible;
  }

  show() {
    if (this._suppressedForSession) return;
    if (hasOpenOverlayOrMenu(document, this.element)) {
      // 浮层 / 菜单已打开：不在其上方弹出，本会话不再提示。
      this._suppressedForSession = true;
      if (this._visible) this.hide({ silent: true });
      return;
    }
    window.clearTimeout(this._hideTimer);
    this._hideTimer = null;
    this._refreshCopy();
    this.element.hidden = false;
    this._visible = true;
    if (document.body?.classList?.contains?.('ft-home-layout-v2')) {
      document.body.classList.add(HOME_V2_BANNER_VISIBLE_BODY_CLASS);
    }
    requestAnimationFrame(() => {
      this.element.classList.add('is-visible');
    });
    // 重复触发：重置自动收起计时，避免旧 timer 提前收起或泄漏。
    this._armAutoDismiss();
    this._watchOverlays();
  }

  _armAutoDismiss() {
    this._clearAutoDismiss();
    this._autoDismissTimer = window.setTimeout(() => {
      this._autoDismissTimer = null;
      if (!this._visible) return;
      this._suppressedForSession = true;
      this.hide();
    }, TODAY_DIRECTION_OPTIONS_BANNER_AUTO_DISMISS_MS);
  }

  _clearAutoDismiss() {
    if (this._autoDismissTimer != null) {
      window.clearTimeout(this._autoDismissTimer);
      this._autoDismissTimer = null;
    }
  }

  _watchOverlays() {
    if (this._overlayObserver || typeof MutationObserver !== 'function') return;
    const doc = document;
    if (!doc?.body && !doc?.documentElement) return;
    this._overlayObserver = new MutationObserver(() => {
      if (!this._visible) return;
      if (hasOpenOverlayOrMenu(doc, this.element)) {
        this._suppressedForSession = true;
        this.hide({ silent: true });
      }
    });
    this._overlayObserver.observe(doc.body || doc.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['hidden', 'aria-hidden', 'style', 'class', 'open']
    });
  }

  _unwatchOverlays() {
    this._overlayObserver?.disconnect?.();
    this._overlayObserver = null;
  }

  /**
   * @param {{ immediate?: boolean, silent?: boolean }} [opts]
   */
  hide({ immediate = false, silent = false } = {}) {
    window.clearTimeout(this._hideTimer);
    this._hideTimer = null;
    this._clearAutoDismiss();
    this._unwatchOverlays();
    const wasVisible = this._visible;
    this._visible = false;
    document.body?.classList?.remove?.(HOME_V2_BANNER_VISIBLE_BODY_CLASS);
    this.element.classList.remove('is-visible');
    if (wasVisible) {
      queueMicrotask(() => {
        globalThis.__inAppReminder?.sync?.();
      });
    }
    if (immediate || silent) {
      this.element.hidden = true;
      return;
    }
    this._hideTimer = window.setTimeout(() => {
      if (!this._visible) this.element.hidden = true;
      this._hideTimer = null;
    }, FADE_MS);
  }

  dispose() {
    window.clearTimeout(this._hideTimer);
    this._clearAutoDismiss();
    this._unwatchOverlays();
    this._unsubLocale();
    this.element.remove();
  }

  _refreshCopy() {
    this.messageEl.textContent = t('TODAY_DIRECTION_OPTIONS_REFRESH_BANNER');
    this.ctaBtn.textContent = t('TODAY_DIRECTION_OPTIONS_REFRESH_CTA');
    this.dismissBtn.textContent = t('TODAY_DIRECTION_OPTIONS_REFRESH_DISMISS');
    this.dismissBtn.setAttribute(
      'aria-label',
      t('TODAY_DIRECTION_OPTIONS_REFRESH_DISMISS')
    );
  }

  _injectStyles() {
    let style = document.getElementById('today-direction-options-banner-styles');
    if (!style) {
      style = document.createElement('style');
      style.id = 'today-direction-options-banner-styles';
      document.head.appendChild(style);
    }
    style.textContent = `
      .today-direction-options-banner {
        position: absolute;
        top: max(16px, env(safe-area-inset-top, 0px));
        left: 50%;
        z-index: ${Z.DOCK};
        display: flex;
        align-items: center;
        gap: 8px;
        max-width: min(420px, calc(100vw - 120px));
        padding: 10px 12px 10px 14px;
        border-radius: 18px;
        border: 1px solid rgba(139, 115, 85, 0.14);
        background: rgba(255, 252, 245, 0.62);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: 0 4px 18px rgba(44, 31, 20, 0.06);
        color: #4a3a28;
        font-family: var(--font-family, system-ui, sans-serif);
        font-size: 14px;
        line-height: 1.45;
        pointer-events: auto;
        transform: translate(-50%, -6px);
        opacity: 0;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
      }
      body.ft-home-layout-v2.${HOME_V2_BANNER_VISIBLE_BODY_CLASS} #ui-overlay {
        z-index: ${Z.PANEL};
      }
      body.ft-home-layout-v2.ft-home-v2-desktop .today-direction-options-banner,
      body.ft-home-layout-v2.ft-home-v2-tablet .today-direction-options-banner {
        top: calc(
          env(safe-area-inset-top, 0px) + var(--ft-v2-topbar-height, 48px) +
            var(--ft-v2-topbar-gap, 8px) + 4px
        );
        left: max(var(--ft-v2-pad, 16px), env(safe-area-inset-left, 0px));
        right: auto;
        transform: none;
        max-width: min(360px, calc(var(--ft-v2-side, 232px) - 8px));
        z-index: ${Z.HINT_BUBBLE};
        flex-wrap: wrap;
        align-items: flex-start;
        gap: 6px 8px;
        padding: 10px 12px;
        border-radius: 16px;
        border: 1px solid rgba(139, 115, 85, 0.34);
        background: #fcf9f2;
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
        box-shadow: 0 6px 18px rgba(44, 31, 20, 0.14);
        color: rgba(44, 31, 20, 0.92);
        isolation: isolate;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop
        .today-direction-options-banner__message,
      body.ft-home-layout-v2.ft-home-v2-tablet
        .today-direction-options-banner__message {
        flex: 1 1 100%;
        min-width: 0;
        font-size: 13px;
        line-height: 1.4;
        font-weight: 550;
        color: rgba(44, 31, 20, 0.94);
      }
      body.ft-home-layout-v2.ft-home-v2-desktop .today-direction-options-banner__cta,
      body.ft-home-layout-v2.ft-home-v2-tablet .today-direction-options-banner__cta {
        padding: 7px 12px;
        border: 1px solid rgba(139, 115, 85, 0.38);
        background: rgba(181, 98, 58, 0.14);
        color: rgba(44, 31, 20, 0.95);
        font-weight: 650;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop .today-direction-options-banner__dismiss,
      body.ft-home-layout-v2.ft-home-v2-tablet .today-direction-options-banner__dismiss {
        padding: 7px 10px;
        border: 1px solid rgba(139, 115, 85, 0.22);
        background: rgba(255, 252, 245, 0.95);
        color: rgba(44, 31, 20, 0.88);
        font-weight: 600;
      }
      @media (max-height: 720px) {
        body.ft-home-layout-v2.${HOME_V2_BANNER_VISIBLE_BODY_CLASS}.ft-home-v2-desktop .today-direction-options-banner,
        body.ft-home-layout-v2.${HOME_V2_BANNER_VISIBLE_BODY_CLASS}.ft-home-v2-tablet .today-direction-options-banner {
          padding: 6px 10px;
          gap: 3px 8px;
        }
        body.ft-home-layout-v2.${HOME_V2_BANNER_VISIBLE_BODY_CLASS}.ft-home-v2-desktop
          .today-direction-options-banner__message,
        body.ft-home-layout-v2.${HOME_V2_BANNER_VISIBLE_BODY_CLASS}.ft-home-v2-tablet
          .today-direction-options-banner__message {
          line-height: 1.25;
          font-size: 12.5px;
        }
        body.ft-home-layout-v2.${HOME_V2_BANNER_VISIBLE_BODY_CLASS}.ft-home-v2-desktop .today-direction-options-banner__cta,
        body.ft-home-layout-v2.${HOME_V2_BANNER_VISIBLE_BODY_CLASS}.ft-home-v2-tablet .today-direction-options-banner__cta,
        body.ft-home-layout-v2.${HOME_V2_BANNER_VISIBLE_BODY_CLASS}.ft-home-v2-desktop .today-direction-options-banner__dismiss,
        body.ft-home-layout-v2.${HOME_V2_BANNER_VISIBLE_BODY_CLASS}.ft-home-v2-tablet .today-direction-options-banner__dismiss {
          padding: 4px 10px;
        }
        body.ft-home-layout-v2.${HOME_V2_BANNER_VISIBLE_BODY_CLASS} #ft-home-v2-skeleton-left-where {
          padding-bottom: 2px;
        }
        body.ft-home-layout-v2.${HOME_V2_BANNER_VISIBLE_BODY_CLASS} #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body {
          padding-top: 2px;
          padding-bottom: 0;
        }
        body.ft-home-layout-v2.${HOME_V2_BANNER_VISIBLE_BODY_CLASS} #ft-home-v2-skeleton-left-where .ft-home-v2-where-detail-scroll {
          gap: 2px;
          margin-top: 0;
        }
      }
      body.ft-narrow-shell.ft-narrow-idle .today-direction-options-banner,
      body.ft-narrow-shell.ft-narrow-park .today-direction-options-banner {
        top: calc(env(safe-area-inset-top, 0px) + 58px);
        z-index: ${Z.HINT_BUBBLE};
        max-width: min(360px, calc(100vw - 24px));
      }
      body.ft-narrow-shell.ft-narrow-idle .in-app-reminder-banner.is-visible
        ~ .today-direction-options-banner.is-visible,
      body.ft-narrow-shell.ft-narrow-park .in-app-reminder-banner.is-visible
        ~ .today-direction-options-banner.is-visible {
        top: calc(env(safe-area-inset-top, 0px) + 118px);
      }
      .today-direction-options-banner.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
      }
      body.ft-home-layout-v2.ft-home-v2-desktop
        .today-direction-options-banner.is-visible,
      body.ft-home-layout-v2.ft-home-v2-tablet
        .today-direction-options-banner.is-visible {
        transform: none;
      }

      .today-direction-options-banner[hidden] {
        display: none !important;
      }
      .today-direction-options-banner__message {
        margin: 0;
        flex: 1;
        text-align: left;
      }
      .today-direction-options-banner__cta {
        flex: 0 0 auto;
        padding: 6px 12px;
        border: none;
        border-radius: 999px;
        background: rgba(139, 115, 85, 0.16);
        color: #4a3a28;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
      }
      .today-direction-options-banner__cta:hover {
        background: rgba(139, 115, 85, 0.24);
      }
      .today-direction-options-banner__dismiss {
        flex: 0 0 auto;
        padding: 6px 8px;
        border: none;
        border-radius: 999px;
        background: transparent;
        color: rgba(74, 58, 40, 0.72);
        font-size: 13px;
        cursor: pointer;
        white-space: nowrap;
      }
      .today-direction-options-banner__dismiss:hover {
        background: rgba(139, 115, 85, 0.1);
      }
    `;
  }
}
