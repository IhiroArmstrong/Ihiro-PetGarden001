/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Home layout v2 (Phase 1a): QA/dev switch + three-band container skeleton.
 * Default off. Query `?homeLayout=v2` wins over local storage.
 * Not practice-backup memory.
 */

import { Z } from './zIndexLayers.js';

export const HOME_LAYOUT_V2_STORAGE_KEY = 'focus-tiger.home-layout-v2.v1';
export const HOME_LAYOUT_V2_QUERY_PARAM = 'homeLayout';
export const HOME_LAYOUT_V2_QUERY_ON = 'v2';
export const HOME_LAYOUT_V2_BODY_CLASS = 'ft-home-layout-v2';
export const HOME_LAYOUT_V2_BAND_PHONE = 'ft-home-v2-phone';
export const HOME_LAYOUT_V2_BAND_TABLET = 'ft-home-v2-tablet';
export const HOME_LAYOUT_V2_BAND_DESKTOP = 'ft-home-v2-desktop';
export const HOME_LAYOUT_V2_THREE_COL_MIN_PX = 900;
export const HOME_LAYOUT_V2_WIDE_SHELL_MIN_PX = 480;

export const HOME_LAYOUT_V2_REGION_IDS = Object.freeze({
  left: 'ft-home-v2-left',
  center: 'ft-home-v2-center',
  right: 'ft-home-v2-right',
  journey: 'ft-home-v2-journey'
});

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

/**
 * @param {string} [search]
 * @returns {string | null}
 */
function queryHomeLayoutValue(search) {
  const raw =
    search ??
    (typeof window !== 'undefined' ? window.location.search : '');
  try {
    return new URLSearchParams(String(raw).replace(/^\?/, '')).get(
      HOME_LAYOUT_V2_QUERY_PARAM
    );
  } catch {
    return null;
  }
}

/**
 * @returns {Storage | null}
 */
function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Query param beats local storage. Missing both → off.
 * @param {{ search?: string, storage?: Storage | null }} [options]
 * @returns {boolean}
 */
export function isHomeLayoutV2Enabled(options = {}) {
  const q = queryHomeLayoutValue(options.search);
  if (q === HOME_LAYOUT_V2_QUERY_ON) return true;
  if (q === 'off' || q === 'v1') return false;
  try {
    const storage =
      options.storage === undefined ? defaultStorage() : options.storage;
    return storage?.getItem(HOME_LAYOUT_V2_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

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
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-left {
      position: fixed;
      left: max(12px, env(safe-area-inset-left, 0px));
      top: 72px;
      width: min(240px, 28vw);
      z-index: ${Z.CLUSTER};
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-right {
      position: fixed;
      right: max(12px, env(safe-area-inset-right, 0px));
      top: 72px;
      width: min(240px, 28vw);
      z-index: ${Z.CLUSTER};
      transform: none;
    }
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-wide-home-ctas {
      position: fixed !important;
      left: 50% !important;
      bottom: 8% !important;
      transform: translateX(-50%) !important;
      width: min(420px, 46vw) !important;
      z-index: ${Z.DOCK};
    }
    /* 上：阿寅 + 主按钮（中间留空给精灵）。中：状态一行。下：预览列表。 */
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-left,
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-left {
      position: fixed;
      left: 12px;
      right: 12px;
      top: 8px;
      width: auto;
      max-height: 72px;
      overflow: hidden;
      z-index: ${Z.CLUSTER};
      display: flex;
      flex-direction: row;
      flex-wrap: nowrap;
      align-items: center;
      gap: 8px;
    }
    body.ft-home-layout-v2.ft-home-v2-tablet #focus-hud,
    body.ft-home-layout-v2.ft-home-v2-phone #focus-hud {
      flex: 0 0 auto;
      max-width: 42%;
      max-height: 72px;
      overflow: hidden;
    }
    body.ft-home-layout-v2.ft-home-v2-tablet #weekly-practice-heatmap-cluster,
    body.ft-home-layout-v2.ft-home-v2-phone #weekly-practice-heatmap-cluster {
      flex: 1 1 auto;
      max-height: 72px;
      overflow: hidden;
    }
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-right,
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-right {
      position: fixed;
      left: 12px;
      right: 12px;
      top: auto;
      bottom: max(12px, env(safe-area-inset-bottom, 0px));
      width: auto;
      transform: none;
      z-index: ${Z.CLUSTER};
      max-height: 26vh;
      overflow: auto;
    }
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-zone-memories,
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-zone-memories {
      max-height: 26vh;
      overflow: auto;
    }
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-wide-home-ctas,
    body.ft-home-layout-v2.ft-home-v2-phone #ft-wide-home-ctas {
      position: fixed !important;
      left: 50% !important;
      top: auto !important;
      bottom: calc(26vh + 20px) !important;
      transform: translateX(-50%) !important;
      width: min(420px, 92vw) !important;
      z-index: ${Z.DOCK};
    }
    /* 矮窗口：不铺侧栏，避免挡住脸（沿用现网退化）。 */
    @media (max-height: 620px) {
      body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-left,
      body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-right,
      body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-left,
      body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-right {
        display: none !important;
      }
      body.ft-home-layout-v2.ft-home-v2-tablet #ft-wide-home-ctas,
      body.ft-home-layout-v2.ft-home-v2-phone #ft-wide-home-ctas {
        bottom: 8% !important;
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
        for (const id of LEFT_NODE_IDS) {
          const node = document.getElementById(id);
          if (node) adoptNode(node, left);
        }
      }
      if (right) {
        for (const id of RIGHT_NODE_IDS) {
          const node = document.getElementById(id);
          if (node) adoptNode(node, right);
        }
      }
      for (const id of CENTER_MARK_IDS) {
        document
          .getElementById(id)
          ?.setAttribute('data-ft-home-v2-region', 'center');
      }
    } else {
      restoreAdoptedNodes();
      removeRegions();
    }
  }

  if (!resizeBound && typeof window !== 'undefined') {
    resizeBound = true;
    window.addEventListener('resize', () => applyHomeLayoutV2Chrome());
  }

  return { enabled, band };
}
