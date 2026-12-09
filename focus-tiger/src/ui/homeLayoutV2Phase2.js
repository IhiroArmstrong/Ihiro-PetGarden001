/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Home layout v2 Phase 2: left aggregate readout, bottom H-03 strip, favorites shortcut.
 * Default off — sync is no-op when `homeLayoutV2` is disabled.
 */

import { readGrowthJourneyStageFloor } from '../core/growthJourneyStage.js';
import { getHomeLayoutV2Phase2IdleStores } from '../core/homeLayoutV2Phase2Stores.js';
import { paintGrowthJourneyHomeLine } from '../core/growthJourneyHomeLine.js';
import { hasMenuFavorites } from '../core/menuFavoritesStore.js';
import { resolvePracticeAggregate } from '../core/practiceAggregate.js';
import { t, onLocaleChange } from '../locales/i18n.js';
import { Z } from './zIndexLayers.js';
import {
  HOME_LAYOUT_V2_REGION_IDS,
  isHomeLayoutV2Enabled
} from './homeLayoutV2.js';
import { syncHomeLayoutV2DesignFreezeSkeleton } from './homeLayoutV2DesignFreezeSkeleton.js';

export const HOME_V2_LEFT_AGGREGATE_ID = 'ft-home-v2-left-aggregate';
export const HOME_V2_FAVORITES_SHORTCUT_ID = 'ft-home-v2-favorites-shortcut';
export const HOME_V2_JOURNEY_BOTTOM_VISIBLE_CLASS =
  'ft-home-v2-journey-bottom-visible';

const PHASE2_STYLE_ID = 'ft-home-layout-v2-phase2-styles';
const CTA_HOST_IDS = Object.freeze([
  'ft-wide-home-ctas',
  'ft-narrow-home-ctas'
]);

/** @type {(() => void) | null} */
let onOpenJourney = null;
/** @type {(() => void) | null} */
let onOpenFavorites = null;
/** @type {(() => void) | null} */
let localeUnsub = null;

/** @type {HTMLElement | null} */
let journeyRow = null;
/** @type {HTMLElement | null} */
let journeyText = null;
/** @type {HTMLElement | null} */
let journeyDot = null;
/** @type {HTMLButtonElement | null} */
let favoritesBtn = null;
/** @type {Parameters<typeof syncHomeLayoutV2Phase2>[0] | null} */
let lastSyncOpts = null;

/**
 * @param {{ onOpenJourney?: () => void, onOpenFavorites?: () => void }} handlers
 */
export function setHomeLayoutV2Phase2Handlers(handlers = {}) {
  if (typeof handlers.onOpenJourney === 'function') {
    onOpenJourney = handlers.onOpenJourney;
  }
  if (typeof handlers.onOpenFavorites === 'function') {
    onOpenFavorites = handlers.onOpenFavorites;
  }
}

/**
 * @param {number} n
 * @returns {number}
 */
function roundMinutes(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return 0;
  return Math.round(v);
}

/**
 * @param {import('../core/practiceAggregate.js').PracticeAggregate} aggregate
 * @returns {string}
 */
function formatLeftAggregateLine(aggregate) {
  const today = roundMinutes(aggregate.todayMinutes);
  const days = Number(aggregate.practiceDayCount) || 0;
  const lifetime = roundMinutes(aggregate.scoreEligibleLifetimeMinutes);
  const todayPart = t('HOME_V2_AGGREGATE_TODAY_MINUTES').replaceAll(
    '{minutes}',
    String(today)
  );
  const daysPart = t('HOME_V2_AGGREGATE_PRACTICE_DAYS').replaceAll(
    '{count}',
    String(days)
  );
  const lifetimePart = t('HOME_V2_AGGREGATE_LIFETIME_MINUTES').replaceAll(
    '{minutes}',
    String(lifetime)
  );
  return `${todayPart} · ${daysPart} · ${lifetimePart}`;
}

/**
 * @param {HTMLElement | null} left
 * @param {boolean} show
 * @param {import('../core/practiceAggregate.js').PracticeAggregate | null} aggregate
 */
function syncLeftAggregate(left, show, aggregate) {
  if (!left) return;
  let el = document.getElementById(HOME_V2_LEFT_AGGREGATE_ID);
  if (!show || !aggregate) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('p');
    el.id = HOME_V2_LEFT_AGGREGATE_ID;
    el.className = 'ft-home-v2-left-aggregate';
    el.dataset.testid = HOME_V2_LEFT_AGGREGATE_ID;
    const heading = document.getElementById('ft-home-v2-left-heading');
    if (heading?.nextSibling) {
      left.insertBefore(el, heading.nextSibling);
    } else {
      left.appendChild(el);
    }
  }
  el.textContent = formatLeftAggregateLine(aggregate);
  el.hidden = false;
}

/**
 * @returns {void}
 */
function ensurePhase2Styles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(PHASE2_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = PHASE2_STYLE_ID;
  style.textContent = `
    body.ft-home-layout-v2 #${HOME_V2_LEFT_AGGREGATE_ID} {
      margin: 0 0 6px;
      font-size: 0.76rem;
      line-height: 1.35;
      color: rgba(74, 58, 40, 0.88);
    }
    body.ft-home-layout-v2 #ft-home-v2-journey:not([hidden]) {
      position: fixed;
      left: max(12px, env(safe-area-inset-left, 0px));
      right: max(12px, env(safe-area-inset-right, 0px));
      bottom: max(10px, env(safe-area-inset-bottom, 0px));
      z-index: ${Z.CLUSTER};
      padding: 8px 12px;
      border-radius: 14px;
      background: rgba(255, 252, 245, 0.48);
      border: 1px solid rgba(139, 115, 85, 0.12);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      pointer-events: auto;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-journey:not([hidden]),
    body.ft-home-layout-v2.ft-home-v2-tablet #ft-home-v2-journey:not([hidden]) {
      bottom: calc(26vh + 12px);
    }
    body.ft-home-layout-v2 #ft-home-v2-journey .growth-journey-home-line {
      width: 100%;
      pointer-events: auto;
    }
    body.ft-home-layout-v2.${HOME_V2_JOURNEY_BOTTOM_VISIBLE_CLASS}
      #weekly-practice-heatmap-cluster > .growth-journey-home-line {
      display: none !important;
    }
    body.ft-home-layout-v2 .${HOME_V2_FAVORITES_SHORTCUT_ID} {
      display: block;
      margin: 6px auto 0;
      padding: 0;
      border: none;
      background: transparent;
      color: rgba(92, 74, 56, 0.9);
      font-size: 0.78rem;
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 2px;
      cursor: pointer;
    }
    body.ft-home-layout-v2 .${HOME_V2_FAVORITES_SHORTCUT_ID}[hidden] {
      display: none !important;
    }
  `;
  document.head.appendChild(style);
}

/**
 * @param {boolean} show
 * @param {unknown} eligibleMinutes
 * @param {unknown} stageFloor
 */
function syncBottomJourney(show, eligibleMinutes, stageFloor) {
  const host = document.getElementById(HOME_LAYOUT_V2_REGION_IDS.journey);
  if (!host || !isHomeLayoutV2Enabled()) {
    document.body?.classList.remove(HOME_V2_JOURNEY_BOTTOM_VISIBLE_CLASS);
    return;
  }
  if (!show) {
    host.hidden = true;
    document.body?.classList.remove(HOME_V2_JOURNEY_BOTTOM_VISIBLE_CLASS);
    return;
  }
  ensurePhase2Styles();
  host.hidden = false;
  document.body?.classList.add(HOME_V2_JOURNEY_BOTTOM_VISIBLE_CLASS);

  if (!journeyRow) {
    journeyRow = document.createElement('button');
    journeyRow.type = 'button';
    journeyRow.className = 'growth-journey-home-line';
    journeyRow.dataset.testid = 'ft-home-v2-journey-strip';
    journeyText = document.createElement('span');
    journeyText.className = 'growth-journey-home-line__text';
    const track = document.createElement('span');
    track.className = 'growth-journey-home-line__track';
    track.setAttribute('aria-hidden', 'true');
    journeyDot = document.createElement('span');
    journeyDot.className = 'growth-journey-home-line__dot';
    track.appendChild(journeyDot);
    journeyRow.append(journeyText, track);
    journeyRow.addEventListener('click', () => onOpenJourney?.());
    host.replaceChildren(journeyRow);
  }

  paintGrowthJourneyHomeLine(
    { journeyRow, journeyText, journeyDot },
    eligibleMinutes,
    stageFloor,
    t
  );
  journeyRow.hidden = false;
  journeyRow.setAttribute('aria-hidden', 'false');
}

/**
 * @param {boolean} show
 * @param {boolean} homeCtasVisible
 */
function syncFavoritesShortcut(show, homeCtasVisible) {
  const visible =
    show &&
    homeCtasVisible &&
    isHomeLayoutV2Enabled() &&
    hasMenuFavorites();

  for (const hostId of CTA_HOST_IDS) {
    const host = document.getElementById(hostId);
    if (!host) continue;
    let btn = host.querySelector(`.${HOME_V2_FAVORITES_SHORTCUT_ID}`);
    if (!visible) {
      btn?.remove();
      continue;
    }
    ensurePhase2Styles();
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = HOME_V2_FAVORITES_SHORTCUT_ID;
      btn.id =
        hostId === 'ft-narrow-home-ctas'
          ? `${HOME_V2_FAVORITES_SHORTCUT_ID}-narrow`
          : HOME_V2_FAVORITES_SHORTCUT_ID;
      btn.dataset.testid = HOME_V2_FAVORITES_SHORTCUT_ID;
      btn.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        onOpenFavorites?.();
      });
      host.appendChild(btn);
    }
    btn.textContent = t('MENU_GROUP_MY_FAVORITES');
    btn.hidden = false;
  }

  if (!visible) {
    favoritesBtn = null;
    return;
  }
  favoritesBtn = document.getElementById(HOME_V2_FAVORITES_SHORTCUT_ID);
}

/**
 * @param {{
 *   chromeVisible: boolean,
 *   aggregate: import('../core/practiceAggregate.js').PracticeAggregate | null,
 *   eligibleMinutes: unknown,
 *   stageFloor: unknown,
 *   homeCtasVisible?: boolean
 * }} opts
 */
export function syncHomeLayoutV2Phase2(opts) {
  if (typeof document === 'undefined') return;
  lastSyncOpts = { ...opts };
  const v2 = isHomeLayoutV2Enabled();
  const show = Boolean(v2 && opts.chromeVisible);
  const homeCtasVisible =
    opts.homeCtasVisible !== undefined ? Boolean(opts.homeCtasVisible) : show;

  if (!v2) {
    document.getElementById(HOME_V2_LEFT_AGGREGATE_ID)?.remove();
    document
      .querySelectorAll(`.${HOME_V2_FAVORITES_SHORTCUT_ID}`)
      .forEach((el) => el.remove());
    const journeyHost = document.getElementById(HOME_LAYOUT_V2_REGION_IDS.journey);
    if (journeyHost) journeyHost.hidden = true;
    document.body?.classList.remove(HOME_V2_JOURNEY_BOTTOM_VISIBLE_CLASS);
    return;
  }

  if (!localeUnsub) {
    localeUnsub = onLocaleChange(() => {
      if (!isHomeLayoutV2Enabled() || !lastSyncOpts) return;
      syncHomeLayoutV2Phase2(lastSyncOpts);
    });
  }

  ensurePhase2Styles();
  const left = document.getElementById(HOME_LAYOUT_V2_REGION_IDS.left);
  syncLeftAggregate(left, show, opts.aggregate);
  syncBottomJourney(show, opts.eligibleMinutes, opts.stageFloor);
  syncFavoritesShortcut(show, homeCtasVisible);
  syncHomeLayoutV2DesignFreezeSkeleton(v2);
}

/** @type {(() => void) | null} */
let boundOpenJourney = null;
let phase2HandlersInstalled = false;
let heatmapListenerBound = false;

/**
 * @returns {void}
 */
function ensureHeatmapPhase2Listener() {
  if (heatmapListenerBound || typeof document === 'undefined') return;
  heatmapListenerBound = true;
  document.addEventListener('focus-tiger:weekly-heatmap-rendered', (event) => {
    const detail = /** @type {CustomEvent} */ (event).detail;
    if (!detail?.heatmap) return;
    syncHomeLayoutV2Phase2AfterHeatmap(detail.heatmap, {
      chromeVisible: Boolean(detail.chromeVisible)
    });
  });
}
ensureHeatmapPhase2Listener();

/**
 * @param {{ openJourney?: () => void }} heatmap
 * @param {{ chromeVisible: boolean }} frame
 */
export function syncHomeLayoutV2Phase2AfterHeatmap(heatmap, frame) {
  const stores = getHomeLayoutV2Phase2IdleStores();
  if (!stores) return;

  if (!phase2HandlersInstalled) {
    boundOpenJourney =
      typeof heatmap.openJourney === 'function'
        ? () => heatmap.openJourney()
        : null;
    setHomeLayoutV2Phase2Handlers({
      onOpenJourney: () => boundOpenJourney?.(),
      onOpenFavorites: () =>
        stores.wide?.openMenuGroup?.('MENU_GROUP_MY_FAVORITES')
    });
    phase2HandlersInstalled = true;
  }

  const aggregate = resolvePracticeAggregate({
    lotusPondStore: stores.lotusPondStore,
    practiceDaysStore: stores.practiceDaysStore,
    dailyCompletionStore: stores.dailyCompletionStore
  });
  const storage = globalThis.localStorage ?? null;
  const wideHomeCtas =
    typeof document !== 'undefined'
      ? document.getElementById('ft-wide-home-ctas')
      : null;

  syncHomeLayoutV2Phase2({
    chromeVisible: frame.chromeVisible,
    homeCtasVisible:
      frame.chromeVisible && Boolean(wideHomeCtas && !wideHomeCtas.hidden),
    aggregate,
    eligibleMinutes: aggregate.scoreEligibleLifetimeMinutes,
    stageFloor: readGrowthJourneyStageFloor(storage)
  });
}