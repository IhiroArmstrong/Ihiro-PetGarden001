/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Home layout v2 · design-freeze top bar (Brief §1).
 * Default collapsed expand group; Support Yin stays a top-bar capsule, not in Menu.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { Z } from './zIndexLayers.js';
import { isHomeLayoutV2Enabled } from './homeLayoutV2Switch.js';
import { getHomeLayoutV2Phase2IdleStores } from '../core/homeLayoutV2Phase2Stores.js';
import { HOME_V2_TOPBAR_EXPANDED_STORAGE_KEY } from '../core/localStateKeys.js';

export const HOME_V2_TOPBAR_ID = 'ft-home-v2-skeleton-topbar';
export const HOME_V2_TOPBAR_STYLE_ID = 'ft-home-v2-topbar-styles';
const EXPAND_STORAGE_KEY = HOME_V2_TOPBAR_EXPANDED_STORAGE_KEY;

/** @type {(() => void) | null} */
let onSignIn = null;
/** @type {(() => void) | null} */
let onLanguage = null;
/** @type {(() => void) | null} */
let onSettings = null;
/** @type {(() => void) | null} */
let localeUnsub = null;
let expanded = false;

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
 *   onSettings?: () => void
 * }} handlers
 */
export function setHomeLayoutV2TopBarHandlers(handlers = {}) {
  if (typeof handlers.onSignIn === 'function') onSignIn = handlers.onSignIn;
  if (typeof handlers.onLanguage === 'function') onLanguage = handlers.onLanguage;
  if (typeof handlers.onSettings === 'function') onSettings = handlers.onSettings;
}

/**
 * @returns {boolean}
 */
function readExpandedPref() {
  try {
    return globalThis.localStorage?.getItem(EXPAND_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * @param {boolean} next
 */
function writeExpandedPref(next) {
  try {
    globalThis.localStorage?.setItem(EXPAND_STORAGE_KEY, next ? '1' : '0');
  } catch {
    /* ignore */
  }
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
    body.ft-home-layout-v2 #${HOME_V2_TOPBAR_ID} {
      position: fixed;
      left: 0;
      right: 0;
      top: 0;
      z-index: ${Z.CLUSTER + 2};
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-height: 56px;
      padding: 8px max(12px, env(safe-area-inset-right, 0px)) 8px
        max(12px, env(safe-area-inset-left, 0px));
      box-sizing: border-box;
      pointer-events: none;
      background: rgba(255, 252, 245, 0.42);
      border-bottom: 1px solid rgba(139, 115, 85, 0.12);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }
    body.ft-home-layout-v2 #${HOME_V2_TOPBAR_ID} > * {
      pointer-events: auto;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      flex: 0 1 auto;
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
    body.ft-home-layout-v2 .ft-home-v2-topbar__tools {
      display: inline-flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      flex: 1 1 auto;
      min-width: 0;
      flex-wrap: nowrap;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__expand,
    body.ft-home-layout-v2 .ft-home-v2-topbar__collapse {
      position: relative;
      width: 32px;
      height: 32px;
      padding: 0;
      border-radius: 999px;
      border: 1px solid rgba(139, 115, 85, 0.18);
      background: rgba(255, 252, 245, 0.72);
      color: rgba(74, 58, 40, 0.88);
      font-size: 0.9rem;
      line-height: 1;
      cursor: pointer;
      box-shadow:
        0 1px 0 rgba(255, 255, 255, 0.9) inset,
        0 2px 0 rgba(165, 130, 85, 0.12),
        0 2px 6px rgba(44, 31, 20, 0.06);
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__expand::after {
      content: '';
      position: absolute;
      top: 3px;
      right: 3px;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #e8a04a;
      box-shadow: 0 0 0 1.5px rgba(255, 252, 245, 0.95);
      pointer-events: none;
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
      min-height: 32px;
      padding: 6px 10px;
      border-radius: 999px;
      border: 1px solid rgba(139, 115, 85, 0.16);
      background: rgba(255, 252, 245, 0.78);
      color: rgba(74, 58, 40, 0.92);
      font-size: 0.76rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    body.ft-home-layout-v2 .ft-home-v2-topbar__chip.icon-only {
      width: 32px;
      min-width: 32px;
      height: 32px;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      line-height: 1;
      box-shadow:
        0 1px 0 rgba(255, 255, 255, 0.9) inset,
        0 2px 0 rgba(165, 130, 85, 0.12),
        0 2px 6px rgba(44, 31, 20, 0.06);
    }
    body.ft-home-layout-v2 [data-testid='ft-home-v2-topbar-settings'] {
      font-size: 17px;
    }
    body.ft-home-layout-v2 #ft-home-v2-topbar-sound-slot {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 auto;
    }
    body.ft-home-layout-v2 #ft-home-v2-topbar-sound-slot .ambient-soundscape__fab {
      width: 32px;
      min-width: 32px;
      height: 32px;
      min-height: 32px;
      padding: 0;
      border-radius: 999px;
      border: 1px solid rgba(139, 115, 85, 0.16);
      background: rgba(255, 252, 245, 0.78);
      color: rgba(74, 58, 40, 0.92);
      font-size: 1.05rem;
      line-height: 1;
      letter-spacing: 0;
      box-shadow: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    body.ft-home-layout-v2 #ft-wide-more {
      position: static !important;
      top: auto !important;
      right: auto !important;
      width: 32px;
      height: 32px;
      overflow: visible;
      flex: 0 0 auto;
    }
    body.ft-home-layout-v2 #ft-wide-more .ft-wide-more__edge-zone {
      display: none !important;
    }
    body.ft-home-layout-v2 #ft-wide-more-btn {
      width: 32px;
      height: 32px;
      font-size: 16px;
      letter-spacing: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    body.ft-home-layout-v2.ft-home-v2-topbar-expanded #yin-support-fab,
    body.ft-home-layout-v2.ft-home-v2-topbar-expanded [data-testid='yin-support-fab'] {
      position: static !important;
      top: auto !important;
      right: auto !important;
      max-width: min(200px, 28vw);
      margin: 0;
    }
    body.ft-home-layout-v2:not(.ft-home-v2-topbar-expanded) #yin-support-fab,
    body.ft-home-layout-v2:not(.ft-home-v2-topbar-expanded) [data-testid='yin-support-fab'] {
      display: none !important;
    }
    body.ft-home-layout-v2 #ft-home-v2-topbar-support-slot:empty {
      display: none;
    }
    body.ft-home-layout-v2 #ft-in-app-notifications-btn {
      position: static !important;
      display: inline-flex !important;
    }
    body.ft-home-layout-v2:not(.ft-home-v2-topbar-expanded) #ft-in-app-notifications-btn {
      display: none !important;
    }
    body.ft-home-layout-v2 .ambient-soundscape__mute {
      display: none !important;
    }
    body.ft-home-layout-v2 #ambient-soundscape .ambient-soundscape__fab {
      position: static !important;
      left: auto !important;
      top: auto !important;
      right: auto !important;
      margin: 0;
    }
    @media (min-width: 480px) {
      body.ft-home-layout-v2 #ft-home-v2-topbar-sound-slot .ambient-soundscape__fab {
        position: static !important;
        left: auto !important;
        top: auto !important;
        width: 32px !important;
        height: 32px !important;
        min-height: 32px !important;
        margin: 0 !important;
        padding: 0 !important;
        opacity: 1 !important;
        visibility: visible !important;
        pointer-events: auto !important;
        z-index: auto !important;
      }
    }
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-left,
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-right,
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-left,
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-right {
      top: 64px;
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
  appendNodes(brand, logo, word);

  const tools = document.createElement('div');
  tools.className = 'ft-home-v2-topbar__tools';

  const expandBtn = document.createElement('button');
  expandBtn.type = 'button';
  expandBtn.className = 'ft-home-v2-topbar__expand';
  expandBtn.dataset.testid = 'ft-home-v2-topbar-expand';
  expandBtn.setAttribute('aria-label', t('HOME_V2_TOPBAR_EXPAND'));
  expandBtn.textContent = '‹';
  expandBtn.addEventListener?.('click', () => setExpanded(true));

  const collapseBtn = document.createElement('button');
  collapseBtn.type = 'button';
  collapseBtn.className = 'ft-home-v2-topbar__collapse';
  collapseBtn.dataset.testid = 'ft-home-v2-topbar-collapse';
  collapseBtn.setAttribute('aria-label', t('HOME_V2_TOPBAR_COLLAPSE'));
  collapseBtn.textContent = '›';
  collapseBtn.hidden = true;
  collapseBtn.addEventListener?.('click', () => setExpanded(false));

  const expandGroup = document.createElement('div');
  expandGroup.className = 'ft-home-v2-topbar__group ft-home-v2-topbar__group--expand';
  expandGroup.dataset.testid = 'ft-home-v2-topbar-expand-group';
  expandGroup.hidden = true;

  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = 'ft-home-v2-topbar__chip';
  favBtn.dataset.testid = 'ft-home-v2-topbar-favorites';
  favBtn.addEventListener?.('click', () => {
    getHomeLayoutV2Phase2IdleStores()?.wide?.openMenuGroup?.(
      'MENU_GROUP_MY_FAVORITES'
    );
  });

  const langBtn = document.createElement('button');
  langBtn.type = 'button';
  langBtn.className = 'ft-home-v2-topbar__chip';
  langBtn.dataset.testid = 'ft-home-v2-topbar-language';
  langBtn.addEventListener?.('click', () => onLanguage?.());

  const supportSlot = document.createElement('span');
  supportSlot.id = 'ft-home-v2-topbar-support-slot';
  supportSlot.dataset.testid = 'ft-home-v2-topbar-support-slot';

  const notifSlot = document.createElement('span');
  notifSlot.id = 'ft-home-v2-topbar-notif-slot';
  notifSlot.dataset.testid = 'ft-home-v2-topbar-notif-slot';

  appendNodes(expandGroup, favBtn, langBtn, supportSlot, notifSlot);

  const persistGroup = document.createElement('div');
  persistGroup.className = 'ft-home-v2-topbar__group ft-home-v2-topbar__group--persist';
  persistGroup.dataset.testid = 'ft-home-v2-topbar-persist-group';

  const signInBtn = document.createElement('button');
  signInBtn.type = 'button';
  signInBtn.className = 'ft-home-v2-topbar__chip';
  signInBtn.dataset.testid = 'ft-home-v2-topbar-sign-in';
  signInBtn.addEventListener?.('click', () => onSignIn?.());

  const soundSlot = document.createElement('span');
  soundSlot.id = 'ft-home-v2-topbar-sound-slot';
  soundSlot.dataset.testid = 'ft-home-v2-topbar-sound-slot';

  const settingsBtn = document.createElement('button');
  settingsBtn.type = 'button';
  settingsBtn.className = 'ft-home-v2-topbar__chip icon-only';
  settingsBtn.dataset.testid = 'ft-home-v2-topbar-settings';
  settingsBtn.textContent = '⚙';
  settingsBtn.setAttribute('aria-label', t('HOME_V2_TOPBAR_SETTINGS'));
  settingsBtn.addEventListener?.('click', () => onSettings?.());

  const menuSlot = document.createElement('span');
  menuSlot.id = 'ft-home-v2-topbar-menu-slot';
  menuSlot.dataset.testid = 'ft-home-v2-topbar-menu-slot';

  appendNodes(persistGroup, signInBtn, soundSlot, settingsBtn, menuSlot);

  appendNodes(tools, expandBtn, expandGroup, collapseBtn, persistGroup);
  appendNodes(bar, brand, tools);
}

/**
 * @param {boolean} next
 */
function setExpanded(next) {
  expanded = Boolean(next);
  writeExpandedPref(expanded);
  document.body?.classList?.toggle?.('ft-home-v2-topbar-expanded', expanded);
  const bar = document.getElementById(HOME_V2_TOPBAR_ID);
  if (typeof bar?.querySelector === 'function') {
    const expandGroup = bar.querySelector('.ft-home-v2-topbar__group--expand');
    const expandBtn = bar.querySelector('.ft-home-v2-topbar__expand');
    const collapseBtn = bar.querySelector('.ft-home-v2-topbar__collapse');
    if (expandGroup) expandGroup.hidden = !expanded;
    if (expandBtn) expandBtn.hidden = expanded;
    if (collapseBtn) collapseBtn.hidden = !expanded;
  }
  reparentChromeIntoTopBar();
}

/**
 * @returns {void}
 */
function reparentChromeIntoTopBar() {
  const bar = document.getElementById(HOME_V2_TOPBAR_ID);
  if (!bar) return;

  const supportSlot = document.getElementById('ft-home-v2-topbar-support-slot');
  const fab = document.getElementById('yin-support-fab');
  if (supportSlot && fab && expanded && fab.parentElement !== supportSlot) {
    supportSlot.appendChild(fab);
  }

  const notifSlot = document.getElementById('ft-home-v2-topbar-notif-slot');
  const notifBtn = document.getElementById('ft-in-app-notifications-btn');
  if (notifSlot && notifBtn && expanded && notifBtn.parentElement !== notifSlot) {
    notifSlot.appendChild(notifBtn);
  }

  const soundSlot = document.getElementById('ft-home-v2-topbar-sound-slot');
  const soundBtn =
    typeof document.querySelector === 'function'
      ? document.querySelector('#ambient-soundscape .ambient-soundscape__fab')
      : null;
  if (soundSlot && soundBtn && soundBtn.parentElement !== soundSlot) {
    soundSlot.appendChild(soundBtn);
  }

  const menuSlot = document.getElementById('ft-home-v2-topbar-menu-slot');
  const moreWrap = document.getElementById('ft-wide-more');
  if (menuSlot && moreWrap && moreWrap.parentElement !== menuSlot) {
    menuSlot.appendChild(moreWrap);
  }
}

/**
 * @returns {void}
 */
function paintTopBarLabels() {
  const bar = document.getElementById(HOME_V2_TOPBAR_ID);
  if (!bar) return;
  if (typeof bar.querySelector !== 'function') return;
  const fav = bar.querySelector('[data-testid="ft-home-v2-topbar-favorites"]');
  if (fav) fav.textContent = t('MENU_GROUP_MY_FAVORITES');
  const lang = bar.querySelector('[data-testid="ft-home-v2-topbar-language"]');
  if (lang) {
    lang.textContent = t('HOME_V2_TOPBAR_LANGUAGE');
    lang.setAttribute('aria-label', t('HOME_V2_TOPBAR_LANGUAGE'));
  }
  const signIn = bar.querySelector('[data-testid="ft-home-v2-topbar-sign-in"]');
  if (signIn) signIn.textContent = t('HOME_V2_TOPBAR_SIGN_IN');
  const word = bar.querySelector('.ft-home-v2-topbar__wordmark');
  if (word) word.textContent = t('APP_TITLE');
}

/**
 * @param {boolean} enabled
 */
export function syncHomeLayoutV2TopBar(enabled) {
  if (typeof document === 'undefined') return;
  const on = enabled === undefined ? isHomeLayoutV2Enabled() : Boolean(enabled);
  if (!on) {
    document.body?.classList?.remove?.('ft-home-v2-topbar-expanded');
    document.getElementById(HOME_V2_TOPBAR_ID)?.remove();
    return;
  }

  ensureTopBarStyles();
  let bar = document.getElementById(HOME_V2_TOPBAR_ID);
  if (!bar) {
    bar = document.createElement('header');
    bar.id = HOME_V2_TOPBAR_ID;
    bar.dataset.testid = HOME_V2_TOPBAR_ID;
    if (typeof document.body?.prepend === "function") { document.body.prepend(bar); } else { document.body?.appendChild(bar); }
  }
  ensureTopBarDom(bar);
  if (!localeUnsub) {
    localeUnsub = onLocaleChange(() => paintTopBarLabels());
  }
  expanded = readExpandedPref();
  setExpanded(expanded);
  paintTopBarLabels();
}