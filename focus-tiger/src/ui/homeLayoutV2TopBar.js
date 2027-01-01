/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Home layout v2 · top bar (design-freeze Brief §1).
 * Each launch starts collapsed. The expand group grows left and does not
 * move the brand or the other home regions. Support Yin stays the existing
 * capsule, not a Menu row.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { Z } from './zIndexLayers.js';
import { getInAppNotificationCenterPanelRef } from '../core/inAppNotificationPanelRef.js';
import { isHomeLayoutV2Enabled } from './homeLayoutV2Switch.js';
import {
  getHomeLayoutV2NarrowIdleShell,
  getHomeLayoutV2Phase2IdleStores
} from '../core/homeLayoutV2Phase2Stores.js';
import { signedInPracticeEmailFromStorage } from './secondaryMenuRowRender.js';
import { maskEmailForAccount } from '../core/practiceBackup/maskEmailForAccount.js';
import { activateHomeLayoutV2WhereControl } from './homeLayoutV2LeftWire.js';
import { HELP_CENTER_BESIDE_GLYPH } from './helpCenterBesideGlyph.js';
import { GlobalVoiceOsBarUI } from './GlobalVoiceOsBarUI.js';

export const HOME_V2_TOPBAR_ID = 'ft-home-v2-skeleton-topbar';
export const HOME_V2_TOPBAR_STYLE_ID = 'ft-home-v2-topbar-styles';
/** Compact chip height (Brief: align with Language / Sign in). */
export const HOME_V2_TOPBAR_CHIP_HEIGHT_PX = 32;
/** Top bar chrome height (chip + vertical padding). */
export const HOME_V2_TOPBAR_HEIGHT_PX = 48;
/** Gap between top bar bottom and three-zone columns (design-freeze). */
export const HOME_V2_TOPBAR_BELOW_GAP_PX = 8;
/** Body class while H-94 Messages panel is open (lifts `#ui-overlay` above v2 side columns). */
export const HOME_V2_INBOX_OPEN_BODY_CLASS = 'ft-home-v2-inbox-open';

/** Same-tab account bind/unbind — storage events do not fire in the writing tab. */
export const PRACTICE_ACCOUNT_CHANGED_EVENT =
  'focus-tiger:practice-account-changed';

/** Tell the top bar to re-paint Sign in / avatar after login or sign-out on this page. */
export function notifyPracticeAccountChanged() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent?.(new CustomEvent(PRACTICE_ACCOUNT_CHANGED_EVENT));
}

const GLOBE_ICON = `<svg class="ft-home-v2-topbar__globe" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3 12h18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M12 3c2.4 2.8 3.6 5.7 3.6 9s-1.2 6.2-3.6 9c-2.4-2.8-3.6-5.7-3.6-9S9.6 5.8 12 3z" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`;

const VOICE_OS_MIC_ICON = `<svg class="ft-home-v2-topbar__voice-os-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M12 18v3M9 21h6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`;

const VOICE_OS_SEARCH_ICON = `<svg class="ft-home-v2-topbar__search-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.75"/><path d="M16 16l4.2 4.2" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>`;

const GEAR_ICON = `<svg class="ft-home-v2-topbar__gear" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.2 7.2 0 0 0-1.63-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54c-.59.22-1.14.53-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.71 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94L2.83 15.1a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.39.31.6.22l2.39-.96c.49.41 1.04.72 1.63.94l.36 2.54c.05.24.26.42.5.42h3.84c.24 0 .45-.18.5-.42l.36-2.54c.59-.22 1.14-.53 1.63-.94l2.39.96c.22.09.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg>`;

/** @type {(() => void) | null} */
let onSignIn = null;
/** @type {(() => void) | null} */
let onLanguage = null;
/** @type {(() => void) | null} */
let onSettings = null;
/** @type {(() => void) | null} */
let onSound = null;
/** @type {(() => void) | null} */
let onFavorites = null;
/** @type {(() => void) | null} */
let onNotifications = null;
/** @type {(() => void) | null} */
let localeUnsub = null;
let expanded = false;
let accountRefreshBound = false;
let escapeBound = false;
let lateChromeWatch = false;
let reparenting = false;
let inboxPanelWatchBound = false;
/** @type {GlobalVoiceOsBarUI | null} */
let voiceOsBar = null;

function syncVoiceOsTopBarButton(open) {
  const bar = document.getElementById(HOME_V2_TOPBAR_ID);
  for (const sel of ['[data-testid="ft-home-v2-topbar-voice-os"]', '[data-testid="ft-home-v2-topbar-search"]']) {
    const btn = bar?.querySelector?.(sel);
    if (!btn) continue;
    btn.classList?.toggle?.('is-active', Boolean(open));
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
}

function ensureVoiceOsBar() {
  if (voiceOsBar || typeof document === 'undefined' || !document.body) return voiceOsBar;
  voiceOsBar = new GlobalVoiceOsBarUI({
    mountParent: document.body,
    doc: document,
    win: typeof window !== 'undefined' ? window : globalThis,
    onOpenChange: (open) => syncVoiceOsTopBarButton(open)
  });
  return voiceOsBar;
}

function toggleVoiceOsBar() {
  const bar = ensureVoiceOsBar();
  bar?.toggle();
}

function openVoiceOsSearchBar() {
  const bar = ensureVoiceOsBar();
  if (!bar) return;
  bar.open();
  bar.focusInput?.();
}

/**
 * @param {HTMLElement} parent
 * @param {HTMLElement[]} nodes
 */
function appendNodes(parent, ...nodes) {
  if (typeof parent.append === 'function') parent.append(...nodes);
  else for (const n of nodes) parent.appendChild(n);
}

/**
 * @param {{
 *   onSignIn?: () => void,
 *   onLanguage?: () => void,
 *   onSettings?: () => void,
 *   onSound?: () => void,
 *   onFavorites?: () => void,
 *   onNotifications?: () => void
 * }} handlers
 */
export function setHomeLayoutV2TopBarHandlers(handlers = {}) {
  if (typeof handlers.onSignIn === 'function') onSignIn = handlers.onSignIn;
  if (typeof handlers.onLanguage === 'function') onLanguage = handlers.onLanguage;
  if (typeof handlers.onSettings === 'function') onSettings = handlers.onSettings;
  if (typeof handlers.onSound === 'function') onSound = handlers.onSound;
  if (typeof handlers.onFavorites === 'function') onFavorites = handlers.onFavorites;
  if (typeof handlers.onNotifications === 'function') {
    onNotifications = handlers.onNotifications;
  }
}

let topBarEntryHandlersInstalled = false;

/** Wire top-bar taps to wide idle chrome once phase-2 stores exist. */
export function installHomeLayoutV2TopBarEntryHandlers() {
  if (topBarEntryHandlersInstalled) return;
  const wide = getHomeLayoutV2Phase2IdleStores()?.wide;
  if (!wide) return;
  setHomeLayoutV2TopBarHandlers({
    onSignIn: () => wide.proxyMenuItem('account'),
    onLanguage: () => wide.handlers?.onLanguage?.(),
    onSettings: () => wide.openPreferencesCatalog(),
    onSound: () => wide.proxyMenuItem('sound'),
    onFavorites: () => wide.openMenuGroup('MENU_GROUP_MY_FAVORITES'),
    onNotifications: () => {
      // Prefer the inbox panel directly. Wide proxy is a no-op when wide chrome
      // is suppressed on narrow, which made the top-bar bell look dead.
      document.getElementById('ft-narrow-options-drawer')
        ?.querySelector?.('[data-role="close"]')
        ?.click?.();
      const panel = getInAppNotificationCenterPanelRef();
      if (panel && typeof panel.open === 'function') {
        panel.open();
        return;
      }
      wide.proxyMenuItem('notifications');
    }
  });
  topBarEntryHandlersInstalled = true;
}

function wideStores() {
  return getHomeLayoutV2Phase2IdleStores()?.wide ?? null;
}

function dismissOrphanWideMoreBackdrop() {
  const menu = document.getElementById('ft-wide-more-menu');
  const backdrop = document.getElementById('ft-wide-more-backdrop');
  if (!backdrop || backdrop.hidden) return;
  if (menu?.hidden === false) return;
  backdrop.hidden = true;
  backdrop.classList.remove('is-visible');
}

function openFavorites() {
  dismissOrphanWideMoreBackdrop();
  if (onFavorites) onFavorites();
  else wideStores()?.openMenuGroup?.('MENU_GROUP_MY_FAVORITES');
}

function openLanguage() {
  dismissOrphanWideMoreBackdrop();
  if (onLanguage) onLanguage();
  else wideStores()?.handlers?.onLanguage?.();
}

/** Phone widths use the narrow Sit options drawer; the wide ⋯ menu will not open. */
const NARROW_SETTINGS_MAX_WIDTH_PX = 479;

function openNarrowPreferencesGroup() {
  if (typeof window === 'undefined') return false;
  if (!Number.isFinite(window.innerWidth)) return false;
  if (window.innerWidth > NARROW_SETTINGS_MAX_WIDTH_PX) return false;
  const narrow = getHomeLayoutV2NarrowIdleShell();
  if (typeof narrow?.openSheetToPreferencesGroup !== 'function') return false;
  narrow.openSheetToPreferencesGroup();
  return true;
}

function openSettings() {
  dismissOrphanWideMoreBackdrop();
  if (openNarrowPreferencesGroup()) return;
  if (onSettings) onSettings();
  else wideStores()?.openPreferencesCatalog?.();
}

function openSupport() {
  const fab = document.getElementById('yin-support-fab');
  fab?.click?.();
}

function openSound() {
  dismissOrphanWideMoreBackdrop();
  if (onSound) onSound();
  else wideStores()?.proxyMenuItem?.('sound');
}

function openSignIn() {
  dismissOrphanWideMoreBackdrop();
  if (onSignIn) {
    onSignIn();
    return;
  }
  const wide = wideStores();
  if (wide?.proxyMenuItem) wide.proxyMenuItem('account');
}

function openNotifications() {
  dismissOrphanWideMoreBackdrop();
  document.getElementById('ft-narrow-options-drawer')
    ?.querySelector?.('[data-role="close"]')
    ?.click?.();
  if (onNotifications) {
    onNotifications();
    return;
  }
  const panel = getInAppNotificationCenterPanelRef();
  if (panel && typeof panel.open === 'function') {
    panel.open();
    return;
  }
  wideStores()?.proxyMenuItem?.('notifications');
}

/**
 * @param {HTMLElement} el
 * @param {string} targetId
 */
function bindTopBarWhereControl(el, targetId) {
  if (!el || el.dataset?.ftWhereBound === '1') return;
  if (el.dataset) el.dataset.ftWhereBound = '1';
  el.addEventListener?.('click', (event) => {
    event.preventDefault?.();
    event.stopPropagation?.();
    activateHomeLayoutV2WhereControl(targetId);
  });
}

/**
 * @returns {void}
 */
function ensureTopBarStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(HOME_V2_TOPBAR_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = HOME_V2_TOPBAR_STYLE_ID;
  style.textContent = `
    body.ft-home-layout-v2 {
      --ft-v2-topbar-height: ${HOME_V2_TOPBAR_HEIGHT_PX}px;
      --ft-v2-topbar-gap: ${HOME_V2_TOPBAR_BELOW_GAP_PX}px;
    }
    body.ft-home-layout-v2 #${HOME_V2_TOPBAR_ID} {
      position: fixed;
      left: 0;
      right: 0;
      top: 0;
      z-index: ${Z.CLUSTER + 2};
      display: flex;
      align-items: center;
      height: var(--ft-v2-topbar-height);
      min-height: var(--ft-v2-topbar-height);
      max-height: var(--ft-v2-topbar-height);
      padding: 0 max(12px, env(safe-area-inset-right, 0px)) 0
        max(12px, env(safe-area-inset-left, 0px));
      box-sizing: border-box;
      pointer-events: none;
      background: rgba(255, 252, 245, 0.42);
      border-bottom: 1px solid rgba(139, 115, 85, 0.12);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      flex: 0 0 auto;
      pointer-events: auto;
      position: relative;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__logo {
      width: 36px;
      height: 36px;
      flex: 0 0 auto;
      object-fit: contain;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__wordmark {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 650;
      letter-spacing: 0.02em;
      color: #2f4a3e;
    }
    /* Brand tagline: subtle single line beside Samatia, inside the brand row so it fades with the top bar (T120). */
    body.ft-home-layout-v2 .ft-home-v2-topbar__brand-divider {
      width: 1px;
      height: 12px;
      background: rgba(44, 31, 20, 0.18);
      flex-shrink: 0;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__brand-tagline {
      margin: 0;
      font-size: 12.5px;
      font-weight: 400;
      line-height: 1.2;
      color: rgba(44, 31, 20, 0.56);
      background: none;
      border: 0;
      white-space: nowrap;
      flex-shrink: 0;
    }
    /* Below 1100px the tagline would crowd the right-side controls: hide it and its divider. */
    @media (max-width: 1099px) {
      body.ft-home-layout-v2 .ft-home-v2-topbar__brand-divider,
      body.ft-home-layout-v2 .ft-home-v2-topbar__brand-tagline {
        display: none;
      }
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__tools {
      position: absolute;
      right: max(12px, env(safe-area-inset-right, 0px));
      top: 0;
      height: var(--ft-v2-topbar-height);
      display: inline-flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      width: max-content;
      pointer-events: auto;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__toggle,
    body.ft-home-layout-v2 .ft-home-v2-topbar__chip,
    body.ft-home-layout-v2 .ft-home-v2-topbar__note,
    body.ft-home-layout-v2 #ft-wide-more-btn,
    body.ft-home-layout-v2 #ft-home-v2-topbar-notif-slot .ft-in-app-notifications-btn {
      box-sizing: border-box;
      min-width: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      min-height: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__toggle {
      position: relative;
      width: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      height: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      padding: 0;
      border-radius: 999px;
      border: 1px solid rgba(139, 115, 85, 0.18);
      background: rgba(255, 252, 245, 0.72);
      color: rgba(74, 58, 40, 0.88);
      font-size: 1.05rem;
      line-height: 1;
      cursor: pointer;
      box-shadow:
        0 1px 0 rgba(255, 255, 255, 0.9) inset,
        0 2px 0 rgba(165, 130, 85, 0.12),
        0 2px 6px rgba(44, 31, 20, 0.06);
    }
    body.ft-home-layout-v2:not(.ft-home-v2-topbar-expanded) .ft-home-v2-topbar__toggle.is-unread::after {
      content: '';
      position: absolute;
      top: 6px;
      right: 6px;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #d23b3b;
      box-shadow: 0 0 0 1.5px rgba(255, 252, 245, 0.95);
      pointer-events: none;
    }
    body.ft-home-layout-v2 #ft-home-v2-topbar-notifications.is-unread::after,
    body.ft-home-layout-v2 #ft-home-v2-topbar-notif-slot .ft-in-app-notifications-btn.is-unread:not(:has(.ft-in-app-notifications-dot))::after {
      content: '';
      position: absolute;
      top: 6px;
      right: 6px;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #d23b3b;
      box-shadow: 0 0 0 1.5px rgba(255, 252, 245, 0.95);
      pointer-events: none;
    }
    body.ft-home-layout-v2 #ft-home-v2-topbar-notifications {
      position: relative;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__group {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: nowrap;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__group--expand[hidden] {
      display: none !important;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__chip {
      box-sizing: border-box;
      height: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      min-height: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      padding: 0 12px;
      border-radius: 999px;
      border: 1px solid rgba(139, 115, 85, 0.16);
      background: rgba(255, 252, 245, 0.78);
      color: rgba(74, 58, 40, 0.92);
      font-size: 0.76rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__chip:active,
    body.ft-home-layout-v2 .ft-home-v2-topbar__toggle:active,
    body.ft-home-layout-v2 .ft-home-v2-topbar__note:active {
      transform: scale(0.96);
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__chip.icon-only,
    body.ft-home-layout-v2 .ft-home-v2-topbar__note {
      width: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      min-width: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      height: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      line-height: 1;
      border-radius: 999px;
      border: 1px solid rgba(139, 115, 85, 0.16);
      background: rgba(255, 252, 245, 0.78);
      color: rgba(74, 58, 40, 0.92);
      cursor: pointer;
      box-shadow:
        0 1px 0 rgba(255, 255, 255, 0.9) inset,
        0 2px 0 rgba(165, 130, 85, 0.12),
        0 2px 6px rgba(44, 31, 20, 0.06);
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__gear,
    body.ft-home-layout-v2 .ft-home-v2-topbar__globe,
    body.ft-home-layout-v2 .ft-home-v2-topbar__compass svg {
      width: 18px;
      height: 18px;
      flex: 0 0 auto;
      display: block;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__compass {
      font-size: 0;
      line-height: 0;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__hint-help {
      font-size: 17px;
      font-weight: 650;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__lang {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__avatar {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: #2f4a3e;
      color: #fffaf3;
      font-size: 0.85rem;
      font-weight: 700;
    }
    body.ft-home-layout-v2 #ft-wide-more {
      position: static !important;
      top: auto !important;
      right: auto !important;
      width: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      height: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      overflow: visible;
      flex: 0 0 auto;
    }
    body.ft-home-layout-v2 #ft-wide-more .ft-wide-more__edge-zone {
      display: none !important;
    }
    /*
     * Focusing edge-recall (T47, locked contract focusing-wide-more-edge-recall):
     * v2 parks ⋯ in the top bar and hid the edge hit zone, so the opacity-0 ⋯
     * could never be recalled by pointer. Restore the zone only while
     * edge-recall is active, and make the wrap its containing block again
     * (v2 sets the wrap to position: static).
     */
    body.ft-home-layout-v2 #ft-wide-more.is-edge-recall {
      position: relative !important;
    }
    body.ft-home-layout-v2 #ft-wide-more.is-edge-recall .ft-wide-more__edge-zone {
      display: block !important;
    }
    body.ft-home-layout-v2 #ft-wide-more-btn {
      width: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      height: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      min-width: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      min-height: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      font-size: 14px;
      letter-spacing: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    body.ft-home-layout-v2 #yin-support-fab,
    body.ft-home-layout-v2 [data-testid='yin-support-fab'] {
      display: none !important;
    }
    body.ft-home-layout-v2 #ft-home-v2-topbar-support-slot:empty {
      display: none;
    }
    body.ft-home-layout-v2 #ft-home-v2-topbar-notif-slot .ft-in-app-notifications-btn {
      position: relative !important;
      display: inline-flex !important;
      align-items: center;
      justify-content: center;
      width: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      height: ${HOME_V2_TOPBAR_CHIP_HEIGHT_PX}px;
      padding: 0;
      font-size: 0;
      color: rgba(74, 58, 40, 0.92);
    }
    body.ft-home-layout-v2 #ft-home-v2-topbar-notif-slot .ft-in-app-notifications-btn::before {
      content: '🔔';
      font-size: 18px;
      line-height: 1;
    }
    body.ft-home-layout-v2 #ft-home-v2-topbar-notif-slot .ft-in-app-notifications-dot {
      background: #d23b3b;
      width: 8px;
      height: 8px;
      top: 8px;
      right: 8px;
      box-shadow: 0 0 0 1.5px rgba(255, 252, 245, 0.95);
    }
    body.ft-home-layout-v2:not(.ft-home-v2-topbar-expanded) #ft-in-app-notifications-btn {
      display: none !important;
    }
    body.ft-home-layout-v2 .ambient-soundscape__mute,
    body.ft-home-layout-v2 #ambient-soundscape > .ambient-soundscape__fab {
      display: none !important;
    }
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-left,
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-right,
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-left,
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-right {
      top: calc(var(--ft-v2-topbar-height) + var(--ft-v2-topbar-gap));
    }
    /* #ui-overlay is z10; v2 side columns are z12 on body — lift overlay while Messages is open. */
    body.ft-home-layout-v2.${HOME_V2_INBOX_OPEN_BODY_CLASS} #ui-overlay {
      z-index: ${Z.PANEL};
    }
    body.ft-home-layout-v2.ft-home-v2-desktop #in-app-notification-center-panel.is-open,
    body.ft-home-layout-v2.ft-home-v2-tablet #in-app-notification-center-panel.is-open {
      right: calc(max(var(--ft-v2-pad), env(safe-area-inset-right, 0px)) + var(--ft-v2-side) + 12px);
      width: min(380px, calc(100vw - 48px - var(--ft-v2-side)));
    }
    /* Sign in lives only on the v2 top bar (not Menu / Preferences top). */
    body.ft-home-layout-v2 .ft-wide-more__sign-in-pin {
      display: none !important;
    }
    body.ft-home-layout-v2 #ft-wide-more-menu [data-testid="idle-account-email-restore"] {
      display: none !important;
    }
    /*
     * Phone band: the narrow idle shell (z NARROW_SHELL) paints over the v2 top bar,
     * so the expand toggle could not be reached. Lift the bar above that shell.
     */
    body.ft-home-layout-v2.ft-home-v2-phone #${HOME_V2_TOPBAR_ID} {
      z-index: ${Z.NARROW_STAGE};
    }
    body.ft-home-layout-v2.ft-home-v2-phone #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__brand,
    body.ft-home-layout-v2.ft-home-v2-phone #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__tools,
    body.ft-home-layout-v2.ft-home-v2-phone #${HOME_V2_TOPBAR_ID} button {
      pointer-events: auto;
    }
    /*
     * Narrow expanded top bar: the expand group grows left past the brand and
     * covers "Samatia". Keep brand + toggle + persist chips on row 1 and move
     * the expanded chips to their own row 2, so nothing overlaps.
     */
    @media (max-width: 560px) {
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} {
        height: auto;
        max-height: none;
        min-height: calc(var(--ft-v2-topbar-height) + 40px);
        align-items: flex-start;
        flex-wrap: nowrap;
        padding-bottom: 8px;
      }
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__brand {
        height: var(--ft-v2-topbar-height);
      }
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__tools {
        position: static;
        display: flex;
        flex: 1 1 0;
        min-width: 0;
        height: auto;
        margin-left: auto;
        flex-wrap: wrap;
        justify-content: flex-end;
        align-items: center;
        row-gap: 6px;
      }
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__group--expand {
        position: absolute;
        left: max(12px, env(safe-area-inset-left, 0px));
        right: max(12px, env(safe-area-inset-right, 0px));
        top: var(--ft-v2-topbar-height);
        width: auto;
        order: 10;
        justify-content: flex-start;
        flex-wrap: wrap;
        row-gap: 6px;
        margin-top: 0;
      }
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__toggle,
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__group--persist {
        margin-top: 8px;
        margin-bottom: 8px;
      }
      /*
       * Narrow: the wide ⋯ menu button is hidden, but its slot still reserved
       * 32px + gap, pushing the collapsed cluster left over "Samatia".
       * Drop the slot while the ⋯ button is hidden so the full brand shows.
       */
      body.ft-home-layout-v2 #ft-home-v2-topbar-menu-slot:not(:has(#ft-wide-more-btn:not([hidden]))) {
        display: none;
      }
      /*
       * Narrow collapsed: Japanese 「サインイン」 (~86px) is wider than English
       * "Sign in" (~65px) / Chinese 「登录」. With gap:6 the absolute-right tools
       * cluster shifts left and covers "Samatia" (gap went negative at 375).
       * Tighten tools gaps + Sign-in padding only under 560px; keep a clear
       * positive brand↔toggle gap without changing wide layout.
       */
      body.ft-home-layout-v2 #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__tools,
      body.ft-home-layout-v2 #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__group {
        gap: 4px;
      }
      body.ft-home-layout-v2 #${HOME_V2_TOPBAR_ID} [data-testid="ft-home-v2-topbar-sign-in"]:not(.is-account) {
        padding-left: 8px;
        padding-right: 8px;
      }
      body.ft-home-layout-v2 #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__brand {
        gap: 8px;
      }
      body.ft-home-layout-v2 #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__wordmark {
        letter-spacing: 0;
      }
      /*
       * Narrow expanded: with that slot gone, toggle + persist chips fit on
       * row 1 again; keep them there instead of wrapping onto the expand row
       * (which covered Language / Support Yin and the Settings gear).
       */
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__tools {
        flex-wrap: nowrap;
      }
      /* Keep the expand row (incl. Messages bell) on one line at 375. */
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__group--expand {
        gap: 3px;
      }
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__group--expand .ft-home-v2-topbar__chip {
        padding-left: 8px;
        padding-right: 8px;
      }
      /* Support panel clears the two-row expanded bar (no top-corner slice or scroll-behind). */
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #yin-support-modal {
        top: calc(var(--ft-v2-topbar-height) + 52px) !important;
        max-height: calc(100dvh - var(--ft-v2-topbar-height) - 64px) !important;
      }
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #yin-support-modal.is-visible {
        transform: translate(-50%, 0) scale(1) !important;
      }
    }
    /*
     * TD-03 SC-10 L779: on the phone band the wide ⋯ button is hidden by CSS
     * (not the [hidden] attribute), so its slot still reserved ~32px + gap and
     * pushed the collapsed ‹ toggle left over the end of "Samatia". The ⋯
     * menu is never shown on phones, so drop the slot outright.
     */
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-topbar-menu-slot {
      display: none;
    }
    /*
     * TD-03 SC-02: 561-900px (768 tablet) expanded top bar — the expand group
     * grows left over the brand and truncates "Samatia" to "Samat". Same
     * two-row layout as phones: brand + toggle + persist chips on row 1, the
     * expanded chips on row 2.
     */
    @media (min-width: 561px) and (max-width: 900px) {
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} {
        height: auto;
        max-height: none;
        min-height: calc(var(--ft-v2-topbar-height) + 40px);
        align-items: flex-start;
        flex-wrap: nowrap;
        padding-bottom: 8px;
      }
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__brand {
        height: var(--ft-v2-topbar-height);
        flex: 0 0 auto;
      }
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__wordmark {
        overflow: visible;
        text-overflow: clip;
        white-space: nowrap;
      }
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__tools {
        position: static;
        display: flex;
        flex: 1 1 0;
        min-width: 0;
        height: auto;
        margin-left: auto;
        flex-wrap: nowrap;
        justify-content: flex-end;
        align-items: center;
      }
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__group--expand {
        position: absolute;
        left: max(12px, env(safe-area-inset-left, 0px));
        right: max(12px, env(safe-area-inset-right, 0px));
        top: var(--ft-v2-topbar-height);
        width: auto;
        order: 10;
        justify-content: flex-start;
        flex-wrap: wrap;
        row-gap: 6px;
        margin-top: 0;
      }
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__toggle,
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #${HOME_V2_TOPBAR_ID} .ft-home-v2-topbar__group--persist {
        margin-top: 8px;
        margin-bottom: 8px;
      }
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #yin-support-modal {
        top: calc(var(--ft-v2-topbar-height) + 52px) !important;
        max-height: calc(100dvh - var(--ft-v2-topbar-height) - 64px) !important;
      }
      body.ft-home-layout-v2.ft-home-v2-topbar-expanded #yin-support-modal.is-visible {
        transform: translate(-50%, 0) scale(1) !important;
      }
    }
  `;
  document.head.appendChild(style);
}

/**
 * @param {HTMLElement} bar
 */
function ensureTopBarDom(bar) {
  if (typeof bar.querySelector === 'function' && bar.querySelector('.ft-home-v2-topbar__brand')) return;
  if (typeof bar.querySelector !== 'function' && bar.childElementCount > 0) return;

  const brand = document.createElement('div');
  brand.className = 'ft-home-v2-topbar__brand';
  brand.dataset.ftLayoutAnchor = 'brand';
  const logo = document.createElement('img');
  logo.className = 'ft-home-v2-topbar__logo';
  logo.src = '/brand/logo-hands-sage.svg';
  logo.alt = '';
  logo.width = 36;
  logo.height = 36;
  logo.decoding = 'async';
  const word = document.createElement('p');
  word.className = 'ft-home-v2-topbar__wordmark';
  word.textContent = t('APP_TITLE');
  const brandDivider = document.createElement('span');
  brandDivider.className = 'ft-home-v2-topbar__brand-divider';
  brandDivider.dataset.testid = 'ft-home-v2-topbar-brand-divider';
  brandDivider.setAttribute('aria-hidden', 'true');
  const brandTagline = document.createElement('span');
  brandTagline.className = 'ft-home-v2-topbar__brand-tagline';
  brandTagline.dataset.testid = 'ft-home-v2-topbar-brand-tagline';
  brandTagline.textContent = t('HOME_TOPBAR_BRAND_TAGLINE');
  appendNodes(brand, logo, word, brandDivider, brandTagline);

  const tools = document.createElement('div');
  tools.className = 'ft-home-v2-topbar__tools';

  const expandGroup = document.createElement('div');
  expandGroup.className = 'ft-home-v2-topbar__group ft-home-v2-topbar__group--expand';
  expandGroup.id = 'ft-home-v2-topbar-expand-group';
  expandGroup.dataset.testid = 'ft-home-v2-topbar-expand-group';
  expandGroup.hidden = true;

  const compassBtn = document.createElement('button');
  compassBtn.type = 'button';
  compassBtn.className = 'ft-home-v2-topbar__note ft-home-v2-topbar__compass';
  compassBtn.dataset.testid = 'ft-home-v2-topbar-help-center';
  compassBtn.innerHTML = HELP_CENTER_BESIDE_GLYPH;
  bindTopBarWhereControl(compassBtn, 'onboarding-hint-help-center');

  const searchBtn = document.createElement('button');
  searchBtn.type = 'button';
  searchBtn.className = 'ft-home-v2-topbar__note ft-home-v2-topbar__search';
  searchBtn.dataset.testid = 'ft-home-v2-topbar-search';
  searchBtn.setAttribute('aria-expanded', 'false');
  searchBtn.innerHTML = VOICE_OS_SEARCH_ICON;
  searchBtn.addEventListener?.('click', () => openVoiceOsSearchBar());

  const voiceOsBtn = document.createElement('button');
  voiceOsBtn.type = 'button';
  voiceOsBtn.className = 'ft-home-v2-topbar__note ft-home-v2-topbar__voice-os';
  voiceOsBtn.dataset.testid = 'ft-home-v2-topbar-voice-os';
  voiceOsBtn.setAttribute('aria-expanded', 'false');
  voiceOsBtn.innerHTML = VOICE_OS_MIC_ICON;
  voiceOsBtn.addEventListener?.('click', () => toggleVoiceOsBar());

  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = 'ft-home-v2-topbar__chip';
  favBtn.dataset.testid = 'ft-home-v2-topbar-favorites';
  favBtn.addEventListener?.('click', () => openFavorites());

  const langBtn = document.createElement('button');
  langBtn.type = 'button';
  langBtn.className = 'ft-home-v2-topbar__chip ft-home-v2-topbar__lang';
  langBtn.dataset.testid = 'ft-home-v2-topbar-language';
  const langGlyph = document.createElement('span');
  langGlyph.className = 'ft-home-v2-topbar__globe-wrap';
  langGlyph.innerHTML = GLOBE_ICON;
  const langLabel = document.createElement('span');
  langLabel.className = 'ft-home-v2-topbar__lang-label';
  appendNodes(langBtn, langGlyph, langLabel);
  langBtn.addEventListener?.('click', () => openLanguage());

  const supportSlot = document.createElement('span');
  supportSlot.id = 'ft-home-v2-topbar-support-slot';
  supportSlot.dataset.testid = 'ft-home-v2-topbar-support-slot';
  const supportBtn = document.createElement('button');
  supportBtn.type = 'button';
  supportBtn.className = 'ft-home-v2-topbar__chip ft-home-v2-topbar__support';
  supportBtn.dataset.testid = 'ft-home-v2-topbar-support';
  supportBtn.addEventListener?.('click', () => openSupport());
  supportSlot.appendChild(supportBtn);

  const notifSlot = document.createElement('span');
  notifSlot.id = 'ft-home-v2-topbar-notif-slot';
  notifSlot.dataset.testid = 'ft-home-v2-topbar-notif-slot';
  const notifFallback = document.createElement('button');
  notifFallback.type = 'button';
  notifFallback.id = 'ft-home-v2-topbar-notifications';
  notifFallback.className = 'ft-home-v2-topbar__note';
  notifFallback.dataset.testid = 'ft-home-v2-topbar-notifications';
  notifFallback.textContent = '🔔';
  notifFallback.addEventListener?.('click', () => openNotifications());
  notifSlot.appendChild(notifFallback);

  appendNodes(expandGroup, compassBtn, favBtn, langBtn, supportSlot, notifSlot);

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'ft-home-v2-topbar__toggle';
  toggle.dataset.testid = 'ft-home-v2-topbar-toggle';
  toggle.setAttribute('aria-controls', 'ft-home-v2-topbar-expand-group');
  toggle.addEventListener?.('click', () => setExpanded(!expanded));

  const persistGroup = document.createElement('div');
  persistGroup.className = 'ft-home-v2-topbar__group ft-home-v2-topbar__group--persist';
  persistGroup.dataset.testid = 'ft-home-v2-topbar-persist-group';
  persistGroup.dataset.ftLayoutAnchor = 'persist';

  const hintHelpBtn = document.createElement('button');
  hintHelpBtn.type = 'button';
  hintHelpBtn.className = 'ft-home-v2-topbar__note ft-home-v2-topbar__hint-help';
  hintHelpBtn.dataset.testid = 'ft-home-v2-topbar-hint-help';
  hintHelpBtn.textContent = '?';
  bindTopBarWhereControl(hintHelpBtn, 'onboarding-hint-help');

  const signInBtn = document.createElement('button');
  signInBtn.type = 'button';
  signInBtn.className = 'ft-home-v2-topbar__chip';
  signInBtn.dataset.testid = 'ft-home-v2-topbar-sign-in';
  signInBtn.addEventListener?.('click', () => openSignIn());

  const soundBtn = document.createElement('button');
  soundBtn.type = 'button';
  soundBtn.className = 'ft-home-v2-topbar__note';
  soundBtn.dataset.testid = 'ft-home-v2-topbar-sound';
  soundBtn.textContent = '♪';
  soundBtn.addEventListener?.('click', () => openSound());

  const settingsBtn = document.createElement('button');
  settingsBtn.type = 'button';
  settingsBtn.className = 'ft-home-v2-topbar__chip icon-only';
  settingsBtn.dataset.testid = 'ft-home-v2-topbar-settings';
  settingsBtn.innerHTML = GEAR_ICON;
  settingsBtn.addEventListener?.('click', () => openSettings());

  const menuSlot = document.createElement('span');
  menuSlot.id = 'ft-home-v2-topbar-menu-slot';
  menuSlot.dataset.testid = 'ft-home-v2-topbar-menu-slot';

  appendNodes(persistGroup, hintHelpBtn, voiceOsBtn, searchBtn, signInBtn, soundBtn, settingsBtn, menuSlot);
  appendNodes(tools, expandGroup, toggle, persistGroup);
  appendNodes(bar, brand, tools);
}

/**
 * @param {boolean} next
 */
function setExpanded(next) {
  expanded = Boolean(next);
  document.body?.classList?.toggle?.('ft-home-v2-topbar-expanded', expanded);
  const bar = document.getElementById(HOME_V2_TOPBAR_ID);
  if (typeof bar?.querySelector === 'function') {
    const expandGroup = bar.querySelector('.ft-home-v2-topbar__group--expand');
    const toggle = bar.querySelector('.ft-home-v2-topbar__toggle');
    if (expandGroup) expandGroup.hidden = !expanded;
    if (toggle) {
      toggle.textContent = expanded ? '›' : '‹';
      toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      toggle.setAttribute(
        'aria-label',
        t(expanded ? 'HOME_V2_TOPBAR_COLLAPSE' : 'HOME_V2_TOPBAR_EXPAND')
      );
    }
  }
  reparentChromeIntoTopBar();
  syncUnreadDot();
}

/**
 * @returns {boolean}
 */
/**
 * A [role=dialog] only owns Esc while it is actually shown. Closed dialogs stay
 * mounted: some are hidden via the [hidden] attribute on an ancestor (e.g. the
 * Language panel's role=dialog node lives inside hidden #language-preference),
 * others via a class that sets display:none. Treating those as open made Esc
 * never collapse the expanded top bar (TD-03 SC-02 L346).
 * @param {Element} dialog
 * @returns {boolean}
 */
function isDialogShown(dialog) {
  if (!dialog) return false;
  if (dialog.hidden) return false;
  if (dialog.getAttribute?.('aria-hidden') === 'true') return false;
  if (typeof dialog.closest === 'function') {
    if (dialog.closest('[hidden]')) return false;
    if (dialog.closest('[aria-hidden="true"]')) return false;
  } else {
    for (let node = dialog.parentElement; node; node = node.parentElement) {
      if (node.hidden) return false;
      if (node.getAttribute?.('aria-hidden') === 'true') return false;
    }
  }
  const view =
    dialog.ownerDocument?.defaultView ??
    (typeof window !== 'undefined' ? window : null);
  if (typeof view?.getComputedStyle === 'function') {
    try {
      const style = view.getComputedStyle(dialog);
      if (style && (style.display === 'none' || style.visibility === 'hidden')) {
        return false;
      }
    } catch {
      /* ignore */
    }
  }
  return true;
}

function overlayOwnsEscape() {
  const menu = document.getElementById('ft-wide-more-menu');
  if (menu && menu.hidden === false) return true;
  const support = document.getElementById('yin-support-modal');
  if (support?.classList?.contains?.('is-visible')) return true;
  const lang = document.getElementById('language-preference-panel');
  if (lang && lang.hidden === false) return true;
  const notif = document.getElementById('in-app-notification-center-panel');
  if (notif?.classList?.contains?.('is-open')) return true;
  const soundPanel = document.querySelector?.('.ambient-soundscape__panel');
  if (soundPanel && soundPanel.hidden === false) return true;
  const dialogs = document.querySelectorAll?.('[role="dialog"]') ?? [];
  for (const dialog of dialogs) {
    if (!isDialogShown(dialog)) continue;
    return true;
  }
  return false;
}

/**
 * @param {KeyboardEvent} event
 */
function onEscapeKey(event) {
  if (event.key !== 'Escape' || !expanded) return;
  if (overlayOwnsEscape()) return;
  event.preventDefault?.();
  setExpanded(false);
}

function bindEscape() {
  if (escapeBound || typeof document === 'undefined') return;
  escapeBound = true;
  document.addEventListener?.('keydown', onEscapeKey);
}

function syncUnreadDot() {
  const notif =
    document.getElementById('ft-in-app-notifications-btn') ||
    document.getElementById('ft-narrow-in-app-notifications-row');
  const bar = document.getElementById(HOME_V2_TOPBAR_ID);
  const toggle =
    typeof bar?.querySelector === 'function'
      ? bar.querySelector('.ft-home-v2-topbar__toggle')
      : null;
  const on = Boolean(notif?.querySelector?.('.ft-in-app-notifications-dot'));
  toggle?.classList?.toggle?.('is-unread', on);
  // Expanded top-bar bell (real btn or fallback) must carry the red unread dot too.
  const fallback = document.getElementById('ft-home-v2-topbar-notifications');
  fallback?.classList?.toggle?.('is-unread', on);
  notif?.classList?.toggle?.('is-unread', on);
}

function watchLateChrome() {
  if (lateChromeWatch || typeof MutationObserver !== 'function' || !document.body) return;
  lateChromeWatch = true;
  const observer = new MutationObserver(() => {
    if (reparenting || !document.getElementById(HOME_V2_TOPBAR_ID)) return;
    reparenting = true;
    reparentChromeIntoTopBar();
    bindInboxPanelWatch();
    reparenting = false;
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

function syncInboxOpenBodyClass() {
  const panel = document.getElementById('in-app-notification-center-panel');
  const open =
    Boolean(panel) &&
    panel.hidden === false &&
    panel.classList.contains('is-open');
  document.body?.classList?.toggle?.(HOME_V2_INBOX_OPEN_BODY_CLASS, open);
}

function bindInboxPanelWatch() {
  if (inboxPanelWatchBound || typeof MutationObserver !== 'function') return;
  const panel = document.getElementById('in-app-notification-center-panel');
  if (!panel) return;
  inboxPanelWatchBound = true;
  syncInboxOpenBodyClass();
  const observer = new MutationObserver(() => syncInboxOpenBodyClass());
  observer.observe(panel, {
    attributes: true,
    attributeFilter: ['class', 'hidden']
  });
}

function watchUnreadDot() {
  const notif =
    document.getElementById('ft-in-app-notifications-btn') ||
    document.getElementById('ft-narrow-in-app-notifications-row');
  syncUnreadDot();
  if (!notif || notif.dataset.ftTopbarUnreadWatch === '1') return;
  notif.dataset.ftTopbarUnreadWatch = '1';
  if (typeof MutationObserver !== 'function') return;
  const observer = new MutationObserver(() => syncUnreadDot());
  observer.observe(notif, { childList: true, subtree: true });
}

/**
 * @returns {void}
 */
function reparentChromeIntoTopBar() {
  const bar = document.getElementById(HOME_V2_TOPBAR_ID);
  if (!bar) return;

  const notifSlot = document.getElementById('ft-home-v2-topbar-notif-slot');
  const notifBtn = document.getElementById('ft-in-app-notifications-btn');
  const notifFallback = document.getElementById('ft-home-v2-topbar-notifications');
  if (notifSlot && notifBtn && notifBtn.parentElement !== notifSlot) {
    notifSlot.appendChild(notifBtn);
  }
  if (notifFallback) {
    // Keep fallback clickable when the real btn is connected but CSS-hidden
    // (collapsed top bar / narrow media). Otherwise the slot has no target.
    const btnInSlot = Boolean(notifBtn?.isConnected && notifBtn.parentElement === notifSlot);
    // Module `expanded` mirrors body.ft-home-v2-topbar-expanded (setExpanded); stub DOMs may lack classList.contains.
    notifFallback.hidden = btnInSlot && expanded;
  }

  const menuSlot = document.getElementById('ft-home-v2-topbar-menu-slot');
  const moreWrap = document.getElementById('ft-wide-more');
  if (menuSlot && moreWrap && moreWrap.parentElement !== menuSlot) {
    menuSlot.appendChild(moreWrap);
  }
  const moreBtn = document.getElementById('ft-wide-more-btn');
  if (moreBtn && !moreBtn.getAttribute?.('aria-label')) {
    moreBtn.setAttribute('aria-label', t('WIDE_MORE_ARIA'));
  }
  watchUnreadDot();
}

/**
 * @returns {void}
 */
function paintTopBarLabels() {
  const bar = document.getElementById(HOME_V2_TOPBAR_ID);
  if (!bar || typeof bar.querySelector !== 'function') return;
  const fav = bar.querySelector('[data-testid="ft-home-v2-topbar-favorites"]');
  if (fav) {
    const label = t('MENU_GROUP_MY_FAVORITES');
    fav.textContent = label;
    fav.setAttribute('aria-label', label);
  }
  const lang = bar.querySelector('[data-testid="ft-home-v2-topbar-language"]');
  if (lang) {
    const label = t('HOME_V2_TOPBAR_LANGUAGE');
    const text = lang.querySelector?.('.ft-home-v2-topbar__lang-label');
    if (text) text.textContent = label;
    lang.setAttribute('aria-label', label);
  }
  const support = bar.querySelector('[data-testid="ft-home-v2-topbar-support"]');
  if (support) {
    const label = t('SUPPORT_FAB_LABEL');
    support.textContent = label;
    support.setAttribute('aria-label', t('SUPPORT_FAB_ARIA'));
  }
  const settings = bar.querySelector('[data-testid="ft-home-v2-topbar-settings"]');
  if (settings) settings.setAttribute('aria-label', t('HOME_V2_TOPBAR_SETTINGS'));
  const sound = bar.querySelector('[data-testid="ft-home-v2-topbar-sound"]');
  if (sound) sound.setAttribute('aria-label', t('SOUND_MENU_LABEL'));
  const hintHelp = bar.querySelector('[data-testid="ft-home-v2-topbar-hint-help"]');
  if (hintHelp) hintHelp.setAttribute('aria-label', t('HINT_HELP_ARIA'));
  const helpCenter = bar.querySelector('[data-testid="ft-home-v2-topbar-help-center"]');
  if (helpCenter) helpCenter.setAttribute('aria-label', t('HELP_CENTER_BESIDE_ARIA'));
  const search = bar.querySelector('[data-testid="ft-home-v2-topbar-search"]');
  if (search) {
    search.setAttribute('aria-label', t('VOICE_OS_TOPBAR_SEARCH_ARIA'));
    search.setAttribute('data-tooltip', t('VOICE_OS_TOPBAR_SEARCH_HINT'));
  }
  const voiceOs = bar.querySelector('[data-testid="ft-home-v2-topbar-voice-os"]');
  if (voiceOs) voiceOs.setAttribute('aria-label', t('VOICE_OS_TOPBAR_BTN_ARIA'));
  const notifFallback = bar.querySelector('[data-testid="ft-home-v2-topbar-notifications"]');
  if (notifFallback) {
    notifFallback.setAttribute('aria-label', t('IN_APP_NOTIF_ENTRY_LABEL'));
  }
  const signIn = bar.querySelector('[data-testid="ft-home-v2-topbar-sign-in"]');
  if (signIn) paintSignIn(signIn);
  const word = bar.querySelector('.ft-home-v2-topbar__wordmark');
  if (word) word.textContent = t('APP_TITLE');
  const brandTagline = bar.querySelector('.ft-home-v2-topbar__brand-tagline');
  if (brandTagline) brandTagline.textContent = t('HOME_TOPBAR_BRAND_TAGLINE');
  const toggle = bar.querySelector('.ft-home-v2-topbar__toggle');
  if (toggle) {
    toggle.setAttribute(
      'aria-label',
      t(expanded ? 'HOME_V2_TOPBAR_COLLAPSE' : 'HOME_V2_TOPBAR_EXPAND')
    );
  }
}

/**
 * @param {HTMLElement} signIn
 */
function paintSignIn(signIn) {
  const email = signedInPracticeEmailFromStorage(globalThis.localStorage ?? null);
  if (!email) {
    signIn.classList.remove('is-account');
    signIn.textContent = t('HOME_V2_TOPBAR_SIGN_IN');
    signIn.setAttribute('aria-label', t('HOME_V2_TOPBAR_SIGN_IN'));
    return;
  }
  signIn.classList.add('is-account');
  const initial = email.trim().charAt(0).toUpperCase();
  signIn.textContent = '';
  const avatar = document.createElement('span');
  avatar.className = 'ft-home-v2-topbar__avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = initial;
  signIn.appendChild(avatar);
  signIn.setAttribute('aria-label', maskEmailForAccount(email));
}

function bindAccountRefresh() {
  if (accountRefreshBound || typeof window === 'undefined') return;
  accountRefreshBound = true;
  window.addEventListener?.('focus', () => paintTopBarLabels());
  window.addEventListener?.('storage', () => paintTopBarLabels());
  window.addEventListener?.(PRACTICE_ACCOUNT_CHANGED_EVENT, () => paintTopBarLabels());
}

/**
 * @param {boolean} [enabled]
 */
export function syncHomeLayoutV2TopBar(enabled) {
  if (typeof document === 'undefined') return;
  const on = enabled === undefined ? isHomeLayoutV2Enabled() : Boolean(enabled);
  if (!on) {
    document.body?.classList?.remove?.('ft-home-v2-topbar-expanded');
    document.body?.classList?.remove?.(HOME_V2_INBOX_OPEN_BODY_CLASS);
    document.getElementById(HOME_V2_TOPBAR_ID)?.remove();
    voiceOsBar?.destroy();
    voiceOsBar = null;
    expanded = false;
    inboxPanelWatchBound = false;
    return;
  }

  ensureTopBarStyles();
  let bar = document.getElementById(HOME_V2_TOPBAR_ID);
  const created = !bar;
  if (!bar) {
    bar = document.createElement('header');
    bar.id = HOME_V2_TOPBAR_ID;
    bar.dataset.testid = HOME_V2_TOPBAR_ID;
    if (typeof document.body?.prepend === 'function') document.body.prepend(bar);
    else document.body?.appendChild(bar);
  }
  ensureTopBarDom(bar);
  ensureVoiceOsBar();
  installHomeLayoutV2TopBarEntryHandlers();
  if (!localeUnsub) {
    localeUnsub = onLocaleChange(() => paintTopBarLabels());
  }
  bindEscape();
  bindAccountRefresh();
  watchLateChrome();
  bindInboxPanelWatch();
  if (created) expanded = false;
  setExpanded(expanded);
  paintTopBarLabels();
}
