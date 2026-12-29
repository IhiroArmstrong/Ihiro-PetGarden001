/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Home layout v2 (Phase 1a): QA/dev switch + three-band container skeleton.
 * Default on (PO 2026-12-12). `?homeLayout=off` / stored `'0'` → legacy v1. Query `?homeLayout=v2` forces on.
 * Not practice-backup memory.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { syncHomeLayoutV2DesignFreezeSkeleton } from './homeLayoutV2DesignFreezeSkeleton.js';
import { mountHomeV2TodayPanelHoverHelp } from './homeLayoutV2TodayPanelHelp.js';
import { mountHomeV2CalmPanelHoverHelp } from './homeLayoutV2CalmPanelHelp.js';
import { suppressHomeLayoutV2IdleDockChrome } from './homeLayoutV2IdleDockSuppress.js';
import { injectHomeLayoutV2ResponsiveZIndexFix } from './homeLayoutV2ResponsiveZIndexFix.js';
import {
  injectHomeLayoutV2ZenSpacePolish,
  removeHomeLayoutV2ZenSpacePolish
} from './homeLayoutV2ZenSpacePolish.js';
import { syncHomeLayoutV2IdleRecede } from './homeLayoutV2IdleRecede.js';
import {
  HOME_LAYOUT_V2_QUERY_ON,
  HOME_LAYOUT_V2_QUERY_PARAM,
  HOME_LAYOUT_V2_REGION_IDS,
  HOME_LAYOUT_V2_STORAGE_KEY,
  isHomeLayoutV2Enabled
} from './homeLayoutV2Switch.js';
import { Z } from './zIndexLayers.js';

export {
  HOME_LAYOUT_V2_QUERY_ON,
  HOME_LAYOUT_V2_QUERY_PARAM,
  HOME_LAYOUT_V2_REGION_IDS,
  HOME_LAYOUT_V2_STORAGE_KEY,
  isHomeLayoutV2Enabled,
  suppressHomeLayoutV2IdleDockChrome
};

export const HOME_V2_HONESTY_LOG_ID = 'ft-home-v2-honesty-log';
export const HOME_V2_LEFT_HEADING_ID = 'ft-home-v2-left-heading';

/** @type {(() => void) | null} */
let honestyLogClickHandler = null;
/** @type {(() => void) | null} */
let localeUnsub = null;

export const HOME_LAYOUT_V2_BODY_CLASS = 'ft-home-layout-v2';
export const HOME_LAYOUT_V2_BAND_PHONE = 'ft-home-v2-phone';
export const HOME_LAYOUT_V2_BAND_TABLET = 'ft-home-v2-tablet';
export const HOME_LAYOUT_V2_BAND_DESKTOP = 'ft-home-v2-desktop';
export const HOME_LAYOUT_V2_THREE_COL_MIN_PX = 900;
export const HOME_LAYOUT_V2_WIDE_SHELL_MIN_PX = 480;
/**
 * Horizontal inset of `#sprite-stage` in `SpriteSequencePlayer` (percent).
 * v2 desktop side columns stay outside this gutter so the face box stays clear.
 */
export const HOME_LAYOUT_V2_SPRITE_STAGE_SIDE_INSET_PCT = 11;

const STYLE_ID = 'ft-home-layout-v2-styles';
const LEFT_NODE_IDS = Object.freeze([
  'focus-hud',
  'weekly-practice-heatmap-cluster'
]);
const CENTER_MARK_IDS = Object.freeze([
  'ft-wide-home-ctas',
  'ft-narrow-home-ctas'
]);
const RIGHT_NODE_IDS = Object.freeze(['ft-home-zone-memories']);

/** @type {Map<HTMLElement, { parent: Node | null, next: Node | null }>} */
const nodeHomes = new Map();
let resizeBound = false;
let homeLayoutV2ChromeNotifyFp = '';

/**
 * @param {number} widthPx
 * @returns {'phone' | 'tablet' | 'desktop'}
 */
export function homeLayoutV2Band(widthPx) {
  const width = Number(widthPx);
  if (!Number.isFinite(width) || width <= 479) return 'phone';
  if (width < HOME_LAYOUT_V2_THREE_COL_MIN_PX) return 'tablet';
  return 'desktop';
}

/**
 * Today's right rail (H-20) paints at ≥480. v2 only keeps a right *column* at ≥900.
 * @param {boolean} enabled
 * @param {number} widthPx
 * @returns {boolean}
 */
export function homeLayoutV2IsRightColumn(enabled, widthPx) {
  if (!enabled) return Number(widthPx) >= HOME_LAYOUT_V2_WIDE_SHELL_MIN_PX;
  return Number(widthPx) >= HOME_LAYOUT_V2_THREE_COL_MIN_PX;
}

/**
 * @param {boolean} enabled
 * @param {number} widthPx
 * @returns {boolean}
 */
export function homeLayoutV2IsThreeColumn(enabled, widthPx) {
  return Boolean(enabled) && homeLayoutV2Band(widthPx) === 'desktop';
}

/**
 * 480–899 under v2: stacked 上中下, no right column.
 * @param {boolean} enabled
 * @param {number} widthPx
 * @returns {boolean}
 */
export function homeLayoutV2IsStacked(enabled, widthPx) {
  if (!enabled) return Number(widthPx) < HOME_LAYOUT_V2_WIDE_SHELL_MIN_PX;
  return homeLayoutV2Band(widthPx) !== 'desktop';
}

/**
 * @param {number} [widthPx]
 * @returns {number}
 */
function viewportWidth(widthPx) {
  if (Number.isFinite(widthPx)) return widthPx;
  if (typeof window !== 'undefined' && Number.isFinite(window.innerWidth)) {
    return window.innerWidth;
  }
  return 0;
}

/**
 * @returns {void}
 */
function injectStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    #ft-home-v2-left,
    #ft-home-v2-center,
    #ft-home-v2-right,
    #ft-home-v2-journey {
      pointer-events: none;
    }
    #ft-home-v2-left > *,
    #ft-home-v2-center > *,
    #ft-home-v2-right > * {
      pointer-events: auto;
    }
    #ft-home-v2-journey[hidden] {
      display: none !important;
    }
    /* Fixed layers ignore their parent. Pull them into the v2 boxes. */
    body.ft-home-layout-v2 #focus-hud,
    body.ft-home-layout-v2 #weekly-practice-heatmap-cluster,
    body.ft-home-layout-v2 #ft-home-zone-memories {
      position: relative !important;
      left: auto !important;
      right: auto !important;
      top: auto !important;
      bottom: auto !important;
      transform: none !important;
      margin: 0 !important;
      width: 100% !important;
      max-width: 100% !important;
    }
    body.ft-home-layout-v2.ft-home-v2-desktop {
      --ft-v2-side: clamp(232px, 22vw, 280px);
      --ft-v2-pad: 16px;
      --ft-v2-top: calc(var(--ft-v2-topbar-height, 48px) + var(--ft-v2-topbar-gap, 8px));
      --ft-v2-bottom: calc(88px + env(safe-area-inset-bottom, 0px));
      --ft-v2-center-dock: 120px;
    }
    body.ft-home-layout-v2.ft-home-v2-tablet {
      --ft-v2-side: clamp(196px, 26vw, 240px);
      --ft-v2-pad: 12px;
      --ft-v2-top: calc(var(--ft-v2-topbar-height, 48px) + var(--ft-v2-topbar-gap, 8px));
      --ft-v2-bottom: calc(88px + env(safe-area-inset-bottom, 0px));
      --ft-v2-center-dock: 112px;
    }
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-left {
      position: fixed;
      left: max(var(--ft-v2-pad), env(safe-area-inset-left, 0px));
      top: var(--ft-v2-top);
      bottom: var(--ft-v2-bottom);
      width: var(--ft-v2-side);
      max-height: none;
      overflow: visible;
      z-index: ${Z.CLUSTER};
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 0;
      border: none;
      background: transparent;
      box-shadow: none;
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
    }
    body.ft-home-layout-v2 #${HOME_V2_LEFT_HEADING_ID} {
      margin: 0 0 4px;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: rgba(74, 58, 40, 0.72);
    }
    body.ft-home-layout-v2 #${HOME_V2_HONESTY_LOG_ID} {
      margin-top: 6px;
      padding: 6px 10px;
      border-radius: 999px;
      border: 1px solid rgba(139, 115, 85, 0.2);
      background: rgba(255, 252, 245, 0.65);
      color: rgba(74, 58, 40, 0.92);
      font-size: 0.78rem;
      font-weight: 600;
      text-align: left;
      cursor: pointer;
      width: 100%;
      box-sizing: border-box;
    }
    body.ft-home-layout-v2 #${HOME_V2_HONESTY_LOG_ID}:active {
      transform: scale(0.99);
    }
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-right #ft-home-zone-memories {
      width: 100%;
      max-width: 100%;
      transform: none;
      top: auto;
      padding: 10px 12px;
      border-radius: 16px;
      background: rgba(255, 252, 245, 0.38);
      border: 1px solid rgba(139, 115, 85, 0.12);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }
    body.ft-home-layout-v2 .ft-home-cta-caption {
      display: block;
      margin-top: 4px;
      max-width: 72px;
      font-size: 0.62rem;
      font-weight: 650;
      line-height: 1.15;
      text-align: center;
      color: rgba(74, 58, 40, 0.88);
      pointer-events: none;
    }
    body.ft-home-layout-v2 .ft-home-try-another {
      margin-top: 4px;
      padding: 0;
      border: none;
      background: transparent;
      color: rgba(92, 74, 56, 0.88);
      font-size: 0.78rem;
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 2px;
      cursor: pointer;
    }
    body.ft-home-layout-v2 .ft-home-try-another[hidden] {
      display: none !important;
    }
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-right {
      position: fixed;
      right: max(var(--ft-v2-pad), env(safe-area-inset-right, 0px));
      top: var(--ft-v2-top);
      bottom: var(--ft-v2-bottom);
      width: var(--ft-v2-side);
      max-height: none;
      overflow: visible;
      z-index: ${Z.CLUSTER};
      transform: none;
      display: flex;
      flex-direction: column;
    }
    body.ft-home-layout-v2 #yin-support-fab,
    body.ft-home-layout-v2 [data-testid='yin-support-fab'] {
      z-index: ${Z.IDLE_FAB};
      pointer-events: auto;
    }
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-wide-home-ctas,
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-wide-home-ctas {
      position: fixed !important;
      left: 50% !important;
      bottom: calc(var(--ft-v2-bottom) + 16px) !important;
      transform: translateX(-50%) !important;
      width: min(420px, 42vw) !important;
      z-index: ${Z.DOCK};
    }
    body.ft-home-layout-v2 #sprite-stage {
      top: calc(var(--ft-v2-top, 64px) + 8px) !important;
      left: calc(var(--ft-v2-pad, 16px) + var(--ft-v2-side, 240px) + 20px) !important;
      right: calc(var(--ft-v2-pad, 16px) + var(--ft-v2-side, 240px) + 20px) !important;
      bottom: calc(var(--ft-v2-bottom, 88px) + var(--ft-v2-center-dock, 120px)) !important;
    }
    /* Overlay dim stays z17 (Z.OVERLAY_DIM). Do not raise #sprite-overlay (z3).
       Docked Help Center must not frost the midline companion. */
    /* 5173 #4: legacy left-side Confide ear duplicates the right-rail Thought Drop. */
    body.ft-home-layout-v2 #confide-ear-chrome {
      display: none !important;
    }
    body.ft-home-layout-v2 #ft-narrow-confide-btn {
      display: none !important;
    }
    /* Phone band hides the right rail (Thought Drop row), and the narrow ActionBar
       Confide ear sits under the v2 topbar, so phones get their own ear entry
       (#ft-home-v2-phone-confide-entry) in the gap under the topbar, left side. */
    #ft-home-v2-phone-confide-entry {
      display: none;
    }
    body.ft-home-layout-v2.ft-home-v2-phone.ft-narrow-idle
      #ft-home-v2-phone-confide-entry:not([hidden]) {
      position: fixed;
      left: max(12px, env(safe-area-inset-left, 0px));
      top: calc(var(--ft-v2-topbar-height, 48px) + 4px);
      z-index: ${Z.NARROW_STAGE};
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      padding: 0;
      border-radius: 50%;
      border: 1px solid rgba(139, 115, 85, 0.22);
      background: rgba(255, 252, 245, 0.78);
      box-shadow: 0 4px 14px rgba(44, 31, 20, 0.08);
      cursor: pointer;
      pointer-events: auto;
    }
    body.ft-home-layout-v2.ft-home-v2-phone.ft-narrow-idle
      #ft-home-v2-phone-confide-entry:focus-visible {
      outline: 2px solid rgba(92, 122, 108, 0.55);
      outline-offset: 2px;
    }
    #ft-home-v2-phone-confide-entry img {
      display: block;
      width: 30px;
      height: 30px;
      object-fit: contain;
      pointer-events: none;
      opacity: 0.8;
    }
    body:has(#confide-to-yin-card.is-visible) #ft-home-v2-phone-confide-entry {
      display: none !important;
    }
    body.ft-home-layout-v2 #help-center-backdrop {
      background: transparent !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-left {
      position: fixed;
      left: max(var(--ft-v2-pad), env(safe-area-inset-left, 0px));
      top: var(--ft-v2-top);
      bottom: var(--ft-v2-bottom);
      width: var(--ft-v2-side);
      max-height: none;
      overflow: visible;
      z-index: ${Z.CLUSTER};
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 0;
      border: none;
      background: transparent;
      box-shadow: none;
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
    }
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-right {
      position: fixed;
      right: max(var(--ft-v2-pad), env(safe-area-inset-right, 0px));
      top: var(--ft-v2-top);
      bottom: var(--ft-v2-bottom);
      width: var(--ft-v2-side);
      max-height: none;
      overflow: visible;
      z-index: ${Z.CLUSTER};
      transform: none;
      display: flex;
      flex-direction: column;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-left {
      position: fixed;
      left: 12px;
      right: 12px;
      top: 64px;
      width: auto;
      max-height: min(38vh, 280px);
      overflow: auto;
      z-index: ${Z.CLUSTER};
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-right {
      position: fixed;
      left: 12px;
      right: 12px;
      top: auto;
      bottom: calc(76px + env(safe-area-inset-bottom, 0px));
      width: auto;
      max-height: min(28vh, 240px);
      overflow: auto;
      z-index: ${Z.CLUSTER};
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-wide-home-ctas {
      position: fixed !important;
      left: 50% !important;
      top: auto !important;
      bottom: calc(28vh + 88px) !important;
      transform: translateX(-50%) !important;
      width: min(420px, 92vw) !important;
      z-index: ${Z.DOCK};
    }
    body.ft-home-layout-v2 #yin-coin-panel:not(.is-visible),
    body.ft-home-layout-v2 #yin-coin-panel:not(.is-visible) *,
    body.ft-home-layout-v2 #yin-coin-panel[hidden],
    body.ft-home-layout-v2 #yin-coin-panel[hidden] *,
    body.ft-home-layout-v2 .yin-coin-panel__mark,
    body.ft-home-layout-v2 #yin-tip-kindness-badges,
    body.ft-home-layout-v2 #yin-tip-kindness-badges *,
    body.ft-home-layout-v2 .yin-coin-panel__ceremonial-mark,
    body.ft-home-layout-v2 #language-preference-fab,
    body.ft-home-layout-v2 .language-pref__fab,
    body.ft-home-layout-v2 #ft-sanctuary-nav-compass-fab,
    body.ft-home-layout-v2 .ft-sanctuary-nav-compass-fab,
    body.ft-home-layout-v2.ft-wide-home-ctas .ft-sanctuary-nav-compass-fab {
      display: none !important;
      visibility: hidden !important;
      opacity: 0 !important;
      pointer-events: none !important;
      width: 0 !important;
      height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      overflow: hidden !important;
      clip-path: inset(50%) !important;
    }
    html[data-ft-home-v2-coin="off"] #yin-coin-panel:not(.is-visible),
    html[data-ft-home-v2-coin="off"] #yin-coin-panel-backdrop:not(.is-visible),
    html[data-ft-home-v2-coin="off"] img[src*="yin-coin-mark"] {
      display: none !important;
      visibility: hidden !important;
      opacity: 0 !important;
      pointer-events: none !important;
      max-width: 0 !important;
      max-height: 0 !important;
    }
    html[data-ft-home-v2-coin="off"] #yin-coin-panel.is-visible img[src*="yin-coin-mark"] {
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
      max-width: none !important;
      max-height: none !important;
    }
    /* 矮窗口仍保留侧栏（线框三列），只允许内部滚动。 */
    @media (max-height: 720px) {
      body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-left,
      body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-right,
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-left,
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-right {
        overflow: auto;
      }
    }
`;
  document.head.appendChild(style);
}

/**
 * @param {string} id
 * @param {string} slot
 * @param {{ hidden?: boolean }} [spec]
 * @returns {HTMLElement | null}
 */
/**
 * @param {(() => void) | null} handler
 * @returns {void}
 */
export function setHomeV2HonestyLogHandler(handler) {
  honestyLogClickHandler = handler;
}

/**
 * @param {HTMLElement | null} left
 * @returns {void}
 */
function syncHomeV2LeftChrome(left) {
  if (!left || typeof left.appendChild !== 'function') return;
  if (isHomeLayoutV2Enabled()) {
    document.getElementById(HOME_V2_LEFT_HEADING_ID)?.remove();
    document.getElementById(HOME_V2_HONESTY_LOG_ID)?.remove();
    return;
  }
  let heading = document.getElementById(HOME_V2_LEFT_HEADING_ID);
  if (!heading) {
    heading = document.createElement('p');
    heading.id = HOME_V2_LEFT_HEADING_ID;
    heading.className = 'ft-home-v2-left-heading';
    heading.dataset.testid = HOME_V2_LEFT_HEADING_ID;
    if (typeof left.insertBefore === 'function' && left.firstChild) {
      left.insertBefore(heading, left.firstChild);
    } else {
      left.appendChild(heading);
    }
  }
  heading.textContent = t('HOME_V2_LEFT_TODAY_HEADING');

  let btn = document.getElementById(HOME_V2_HONESTY_LOG_ID);
  if (!btn) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = HOME_V2_HONESTY_LOG_ID;
    btn.className = 'ft-home-v2-honesty-log';
    btn.dataset.testid = HOME_V2_HONESTY_LOG_ID;
    if (typeof btn.addEventListener === 'function') {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        honestyLogClickHandler?.();
      });
    }
    left.appendChild(btn);
  }
  btn.textContent = t('HOME_HONESTY_LOG_TODAY');
  btn.hidden = false;
}

/**
 * @param {string} id
 * @param {string} slot
 * @param {{ hidden?: boolean }} [spec]
 * @returns {HTMLElement | null}
 */
function ensureRegion(id, slot, spec = {}) {
  if (typeof document === 'undefined') return null;
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    el.dataset.testid = id;
    el.dataset.ftHomeV2Region = slot;
    document.body.appendChild(el);
  }
  el.hidden = Boolean(spec.hidden);
  return el;
}

/**
 * @param {HTMLElement} el
 * @param {HTMLElement} container
 * @returns {void}
 */
function adoptNode(el, container) {
  if (!el || !container) return;
  if (el.parentElement === container) return;
  if (!nodeHomes.has(el)) {
    nodeHomes.set(el, {
      parent: el.parentElement,
      next: el.nextSibling
    });
  }
  container.appendChild(el);
}

/**
 * @returns {void}
 */
function restoreAdoptedNodes() {
  for (const [el, home] of nodeHomes) {
    if (!el.isConnected && !home.parent) continue;
    const parent = home.parent;
    if (!parent) {
      el.remove();
      continue;
    }
    if (home.next && home.next.parentNode === parent) {
      parent.insertBefore(el, home.next);
    } else {
      parent.appendChild(el);
    }
  }
  nodeHomes.clear();
}

/**
 * @returns {void}
 */
function removeRegions() {
  if (typeof document === 'undefined') return;
  for (const id of Object.values(HOME_LAYOUT_V2_REGION_IDS)) {
    document.getElementById(id)?.remove();
  }
  for (const id of CENTER_MARK_IDS) {
    document.getElementById(id)?.removeAttribute('data-ft-home-v2-region');
  }
}

export const HOME_V2_PHONE_CONFIDE_ENTRY_ID = 'ft-home-v2-phone-confide-entry';

let phoneConfideObserver = null;
let phoneConfideLocaleUnsub = null;

/**
 * Phone home v2 has no right-rail Thought Drop, and the narrow ActionBar Confide
 * ear is hidden on Web product path by the ear mount gate and covered by the v2
 * topbar. Mount a phone-only ear entry that opens Thought Drop through the same
 * right-rail path (fromHomeV2RightRail). Visibility is CSS-scoped to
 * ft-home-v2-phone + ft-narrow-idle.
 * @param {boolean} enabled
 * @returns {void}
 */
function syncHomeV2PhoneConfideEntry(enabled) {
  if (typeof document === 'undefined' || !document.body) return;
  let btn = document.getElementById(HOME_V2_PHONE_CONFIDE_ENTRY_ID);
  if (!enabled) {
    btn?.remove();
    phoneConfideObserver?.disconnect?.();
    phoneConfideObserver = null;
    return;
  }
  if (!btn) {
    if (
      typeof document.createElement !== 'function' ||
      typeof document.body.appendChild !== 'function'
    ) {
      return;
    }
    btn = document.createElement('button');
    if (!btn || typeof btn.addEventListener !== 'function') return;
    btn.type = 'button';
    btn.id = HOME_V2_PHONE_CONFIDE_ENTRY_ID;
    btn.dataset.testid = HOME_V2_PHONE_CONFIDE_ENTRY_ID;
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-controls', 'confide-to-yin-card');
    const img = document.createElement('img');
    img.src = '/icons/icon-confide-to-yin.png';
    img.alt = '';
    img.width = 30;
    img.height = 30;
    img.draggable = false;
    img.decoding = 'async';
    btn.appendChild(img);
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const confideUi =
        typeof globalThis !== 'undefined' ? globalThis.__confideToYin : null;
      if (confideUi && typeof confideUi.open === 'function') {
        confideUi.open({ fromHomeV2RightRail: true });
      }
    });
    document.body.appendChild(btn);
  }
  const refresh = () => {
    const row = document.getElementById('ft-home-v2-skeleton-right-thought-drop');
    btn.hidden = Boolean(row && row.hidden);
    const label = t('HOME_V2_RIGHT_THOUGHT_DROP');
    btn.setAttribute('aria-label', label);
  };
  refresh();
  if (!phoneConfideObserver && typeof MutationObserver === 'function') {
    phoneConfideObserver = new MutationObserver(() => {
      if (document.getElementById(HOME_V2_PHONE_CONFIDE_ENTRY_ID)) refresh();
    });
    phoneConfideObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden']
    });
  }
  if (!phoneConfideLocaleUnsub) {
    phoneConfideLocaleUnsub = onLocaleChange(() => {
      if (document.getElementById(HOME_V2_PHONE_CONFIDE_ENTRY_ID)) {
        syncHomeV2PhoneConfideEntry(isHomeLayoutV2Enabled());
      }
    });
  }
}

/**
 * @param {{ search?: string, storage?: Storage | null, widthPx?: number }} [options]
 * @returns {{ enabled: boolean, band: 'phone' | 'tablet' | 'desktop' }}
 */
export function applyHomeLayoutV2Chrome(options = {}) {
  const enabled = isHomeLayoutV2Enabled(options);
  const width = viewportWidth(options.widthPx);
  const band = homeLayoutV2Band(width);

  if (typeof document !== 'undefined') {
    const body = document.body;
    body?.classList.toggle(HOME_LAYOUT_V2_BODY_CLASS, enabled);
    body?.classList.toggle(HOME_LAYOUT_V2_BAND_PHONE, enabled && band === 'phone');
    body?.classList.toggle(HOME_LAYOUT_V2_BAND_TABLET, enabled && band === 'tablet');
    body?.classList.toggle(
      HOME_LAYOUT_V2_BAND_DESKTOP,
      enabled && band === 'desktop'
    );

    if (enabled) {
      injectStyles();
      const left = ensureRegion(HOME_LAYOUT_V2_REGION_IDS.left, 'left');
      ensureRegion(HOME_LAYOUT_V2_REGION_IDS.center, 'center');
      const right = ensureRegion(HOME_LAYOUT_V2_REGION_IDS.right, 'right');
      ensureRegion(HOME_LAYOUT_V2_REGION_IDS.journey, 'journey', {
        hidden: true
      });
      if (left) {
        syncHomeV2LeftChrome(left);
        for (const id of LEFT_NODE_IDS) {
          const node = document.getElementById(id);
          if (node) adoptNode(node, left);
        }
      }
      if (!localeUnsub) {
        localeUnsub = onLocaleChange(() => {
          if (!isHomeLayoutV2Enabled()) return;
          const leftEl = document.getElementById(HOME_LAYOUT_V2_REGION_IDS.left);
          syncHomeV2LeftChrome(leftEl);
        });
      }
      if (right) {
        for (const id of RIGHT_NODE_IDS) {
          const node = document.getElementById(id);
          if (node && node.parentElement === right) {
            nodeHomes.delete(node);
            document.body.appendChild(node);
          }
        }
      }
      for (const id of CENTER_MARK_IDS) {
        document
          .getElementById(id)
          ?.setAttribute('data-ft-home-v2-region', 'center');
      }
    } else {
      document.getElementById(HOME_V2_HONESTY_LOG_ID)?.remove();
      document.getElementById(HOME_V2_LEFT_HEADING_ID)?.remove();
      restoreAdoptedNodes();
      removeRegions();
    }
  }

  if (!resizeBound && typeof window !== 'undefined') {
    resizeBound = true;
    window.addEventListener('resize', () => applyHomeLayoutV2Chrome());
  }

  if (typeof document !== 'undefined' && typeof document.dispatchEvent === 'function') {
    const notifyFp = `${enabled}|${band}`;
    if (notifyFp !== homeLayoutV2ChromeNotifyFp) {
      homeLayoutV2ChromeNotifyFp = notifyFp;
      document.dispatchEvent(new CustomEvent('focus-tiger:home-layout-v2-chrome'));
    }
  }

  syncHomeLayoutV2DesignFreezeSkeleton(enabled);
  if (enabled) {
    mountHomeV2TodayPanelHoverHelp();
    mountHomeV2CalmPanelHoverHelp();
  }
  if (enabled) suppressHomeLayoutV2IdleDockChrome();
  if (enabled) injectHomeLayoutV2ResponsiveZIndexFix();
  else if (typeof document !== 'undefined') {
    document.getElementById('ft-home-v2-responsive-zindex-r41-styles')?.remove();
  }
  if (enabled) injectHomeLayoutV2ZenSpacePolish();
  else removeHomeLayoutV2ZenSpacePolish();
  if (typeof document !== 'undefined') syncHomeV2PhoneConfideEntry(enabled);
  syncHomeLayoutV2IdleRecede(enabled);

  return { enabled, band };
}

/**
 * Axis-aligned overlap (viewport px). Used by 1d regression tests — H-26 excluded at call site.
 *
 * @param {{ left: number, top: number, right: number, bottom: number }} a
 * @param {{ left: number, top: number, right: number, bottom: number }} b
 * @returns {boolean}
 */
export function homeLayoutV2RectsOverlap(a, b) {
  const gap = 0.5;
  return (
    a.left < b.right - gap &&
    a.right > b.left + gap &&
    a.top < b.bottom - gap &&
    a.bottom > b.top + gap
  );
}
