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
import { resolvePracticeAggregate } from '../core/practiceAggregate.js';
import { t, onLocaleChange, getLocale } from '../locales/i18n.js';
import {
  applyWhereCardScrollTop,
  captureWhereCardScrollPreservingUserHold,
  heldWhereCardScrollTop,
  resetWhereCardScrollHoldForTests
} from './homeV2WhereScrollHold.js';
import { Z } from './zIndexLayers.js';
import {
  HOME_LAYOUT_V2_REGION_IDS,
  isHomeLayoutV2Enabled
} from './homeLayoutV2Switch.js';
import { syncHomeLayoutV2DesignFreezeSkeleton } from './homeLayoutV2DesignFreezeSkeleton.js';
import {
  syncHomeV2LeftQuietReflection,
  unmountHomeV2LeftQuietReflection
} from './homeV2LeftQuietReflectionMount.js';
import {
  syncHomeV2LeftQuietCircle,
  unmountHomeV2LeftQuietCircle
} from './homeV2LeftQuietCircleMount.js';
import { mountHomeV2TodayPanelHoverHelp } from './homeLayoutV2TodayPanelHelp.js';
import { mountHomeV2CalmPanelHoverHelp } from './homeLayoutV2CalmPanelHelp.js';
import { installHomeLayoutV2TopBarEntryHandlers } from './homeLayoutV2TopBar.js';
import { HOME_V2_SKELETON_LEFT_TODAY_ID } from './homeLayoutV2DesignFreezeSkeleton.js';
import { homeLayoutV2JourneyStageTipStyles } from './homeLayoutV2JourneyStageTips.js';
import {
  buildCompanionRhythmStrip,
  relabelCompanionRhythmStrip
} from './homeLayoutV2JourneyStrip.js';
import { syncHomeLayoutV2JourneyMenu } from './homeLayoutV2JourneyMenu.js';
import {
  formatHomeV2PracticeDays,
  formatHomeV2TodayMinutes,
  paintHomeV2TodayMinutes,
  homeLayoutV2JourneyReadout,
  homeV2TodayMinutesDisplayValue,
  paintHomeLayoutV2JourneySurfaces,
  resolveHomeV2HeldLiveMinutes,
  resolveHomeV2HeldLiveState,
  syncHomeLayoutV2CalmFace,
  syncHomeLayoutV2WeekDots,
  watchHomeLayoutV2CalmFace
} from './homeLayoutV2LeftLive.js';
import {
  resolveFocusHudLiveView,
  sittingBarLiveMinutes
} from './focusHudLive.js';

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
let journeyFill = null;
/** @type {HTMLButtonElement | null} */
let favoritesBtn = null;
/** @type {Parameters<typeof syncHomeLayoutV2Phase2>[0] | null} */
let lastSyncOpts = null;
/** Last HUD shared-sitting live minutes (kept across heatmap / locale). */
let heldLiveSessionMinutes = 0;
/** Structured live hold separating prior ended incomplete sits from active session. */
let heldLiveSessionState = { bankedLive: 0, recentEndedLive: 0, activeLive: 0 };
/** `aggregate.todayMinutes` from the previous sync (day roll / record). */
let lastTodayMinutesForHold = 0;
/** @type {Parameters<typeof syncHomeLayoutV2Phase2>[0] | null} */
let lastJourneyDetailRefreshOpts = null;

/**
 * Whether embedded Where journey copy must refresh (skip HUD-only Today ticks).
 * @param {Parameters<typeof syncHomeLayoutV2Phase2>[0] | null} prev
 * @param {Parameters<typeof syncHomeLayoutV2Phase2>[0] | null} next
 */
function homeV2JourneyDetailDirty(prev, next) {
  if (!next) return false;
  if (!prev) return true;
  return (
    prev.locale !== next.locale ||
    Boolean(prev.chromeVisible) !== Boolean(next.chromeVisible) ||
    Number(prev.eligibleMinutes) !== Number(next.eligibleMinutes) ||
    prev.stageFloor !== next.stageFloor ||
    Number(prev.aggregate?.todayMinutes) !== Number(next.aggregate?.todayMinutes) ||
    Boolean(prev.aggregate?.todayCompleted) !== Boolean(next.aggregate?.todayCompleted) ||
    Number(prev.aggregate?.lifetimeMinutes) !== Number(next.aggregate?.lifetimeMinutes)
  );
}
let heldHomeV2WhereScrollTop = 0;

function captureHomeV2WhereScrollEl(scroll) {
  if (!scroll) return;
  heldHomeV2WhereScrollTop = captureWhereCardScrollPreservingUserHold(scroll);
}

function restoreHomeV2WhereScrollEl(scroll) {
  if (!scroll) return;
  const apply = () => {
    const saved = heldWhereCardScrollTop();
    heldHomeV2WhereScrollTop = saved;
    if (saved <= 0) return;
    applyWhereCardScrollTop(scroll, saved);
  };
  apply();
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => requestAnimationFrame(apply));
  }
}



function isSameHomeV2Phase2SyncOpts(prev, next) {
  if (!prev || !next) return false;
  return JSON.stringify(prev) === JSON.stringify(next);
}
function isHomeV2LiveTodayOnlyTick(prev, next) {
  if (!prev || !next) return false;
  return (
    prev.locale === next.locale &&
    Boolean(prev.chromeVisible) === Boolean(next.chromeVisible) &&
    Number(prev.eligibleMinutes) === Number(next.eligibleMinutes) &&
    prev.stageFloor === next.stageFloor &&
    Number(prev.aggregate?.todayMinutes) === Number(next.aggregate?.todayMinutes) &&
    Boolean(prev.aggregate?.todayCompleted) === Boolean(next.aggregate?.todayCompleted) &&
    Number(prev.aggregate?.lifetimeMinutes) === Number(next.aggregate?.lifetimeMinutes) &&
    Boolean(prev.homeCtasVisible) === Boolean(next.homeCtasVisible) &&
    Number(prev.liveSessionMinutes) !== Number(next.liveSessionMinutes)
  );
}

function queryHomeV2WhereScrollEl() {
  return (
    document
      .getElementById('ft-home-v2-skeleton-left-where')
      ?.querySelector?.('.ft-home-v2-where-detail-scroll') ?? null
  );
}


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
 * @param {import('../core/practiceAggregate.js').PracticeAggregate} aggregate
 * @returns {{ minutes: string, days: string, minutesValue: number }}
 */
function formatLeftAggregateParts(aggregate, liveSessionMinutes = 0) {
  const minutes = homeV2TodayMinutesDisplayValue(
    aggregate.todayMinutes,
    liveSessionMinutes
  );
  return {
    minutes: formatHomeV2TodayMinutes(minutes, t),
    minutesValue: minutes,
    days: formatHomeV2PracticeDays(aggregate.practiceDayCount, t)
  };
}

/**
 * @param {HTMLElement | null} left
 * @param {boolean} show
 * @param {import('../core/practiceAggregate.js').PracticeAggregate | null} aggregate
 */
function syncLeftAggregate(left, show, aggregate, liveSessionMinutes = 0) {
  if (!left) return;
  let el = document.getElementById(HOME_V2_LEFT_AGGREGATE_ID);
  if (!show) {
    el?.remove();
    return;
  }
  if (!aggregate) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('p');
    el.id = HOME_V2_LEFT_AGGREGATE_ID;
    el.className = 'ft-home-v2-left-aggregate';
    el.dataset.testid = HOME_V2_LEFT_AGGREGATE_ID;
    const todayBody = document
      .getElementById(HOME_V2_SKELETON_LEFT_TODAY_ID)
      ?.querySelector('.ft-home-v2-design-card__body');
    if (todayBody) {
      todayBody.appendChild(el);
    } else {
      left.appendChild(el);
    }
  }
  const parts = formatLeftAggregateParts(aggregate, liveSessionMinutes);
  el.replaceChildren?.();
  if (typeof el.replaceChildren !== 'function') {
    el.textContent = '';
  }
  let minEl = el.querySelector?.('.ft-home-v2-today-min');
  let daysEl = el.querySelector?.('.ft-home-v2-today-days');
  if (!minEl) {
    minEl = document.createElement('p');
    minEl.className = 'ft-home-v2-today-min';
    el.appendChild(minEl);
  }
  if (!daysEl) {
    daysEl = document.createElement('p');
    daysEl.className = 'ft-home-v2-today-days';
    el.appendChild(daysEl);
  }
  paintHomeV2TodayMinutes(minEl, parts.minutesValue, t, parts.minutes);
  daysEl.textContent = parts.days;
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
    body.ft-home-layout-v2.ft-home-layout-v2 #${HOME_V2_SKELETON_LEFT_TODAY_ID} .ft-home-v2-today-min[data-zero-minutes="1"],
    body.ft-home-v2-design-freeze.ft-home-v2-desktop.ft-home-layout-v2 #${HOME_V2_SKELETON_LEFT_TODAY_ID} .ft-home-v2-today-min[data-zero-minutes="1"] {
      max-width: 100%;
      font-size: 1.125rem;
      font-weight: 600;
      line-height: 1.6;
      letter-spacing: 0;
      white-space: normal;
      overflow-wrap: break-word;
      word-break: normal;
      color: rgba(74, 58, 40, 0.88);
    }
    body.ft-home-layout-v2 #${HOME_V2_LEFT_AGGREGATE_ID} {
      margin: 0;
      color: rgba(74, 58, 40, 0.88);
    }
    body.ft-home-layout-v2 #ft-home-v2-journey:not([hidden]) {
      position: fixed;
      left: max(16px, env(safe-area-inset-left, 0px));
      right: max(16px, env(safe-area-inset-right, 0px));
      bottom: max(10px, env(safe-area-inset-bottom, 0px));
      z-index: ${Z.CLUSTER};
      padding: 10px 18px 12px;
      border-radius: 18px;
      background: rgba(255, 252, 245, 0.62);
      border: 1px solid rgba(139, 115, 85, 0.12);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }
    ${homeLayoutV2JourneyStageTipStyles()}
    body.ft-home-layout-v2 .ft-home-v2-journey-stages {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
      width: 100%;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-stages li {
      flex: 1 1 0;
      min-width: 0;
      font-size: 0.72rem;
      font-weight: 600;
      color: rgba(74, 58, 40, 0.55);
      text-align: center;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-stages li:first-child {
      text-align: left;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-stages li.is-here {
      color: rgba(74, 58, 40, 0.88);
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-stages li:last-child {
      text-align: right;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-track {
      display: block;
      position: relative;
      height: 3px;
      margin: 8px 0 0;
      border-radius: 99px;
      background: rgba(139, 115, 85, 0.18);
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-track__fill {
      display: block;
      height: 100%;
      border-radius: 99px;
      background: #8a6a3d;
      width: 18%;
    }
    body.ft-home-layout-v2.ft-home-v2-phone #ft-home-v2-journey:not([hidden]) {
      bottom: max(10px, env(safe-area-inset-bottom, 0px));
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
 * @param {ReturnType<typeof homeLayoutV2JourneyReadout> | null} model
 */
function syncBottomJourney(show, model, practiceDayCount = 0) {
  // Single-layer `.ft-home-v2-journey-strip` — four companion-rhythm marks.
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

  if (!journeyRow || journeyRow.dataset?.companionRhythm !== '1') {
    journeyRow = buildCompanionRhythmStrip(host, t);
    journeyFill = journeyRow.querySelector('.ft-home-v2-journey-track__fill');
    host.replaceChildren(journeyRow);
  } else if (typeof journeyRow.querySelector === 'function') {
    relabelCompanionRhythmStrip(journeyRow, t);
    journeyFill = journeyRow.querySelector('.ft-home-v2-journey-track__fill');
  }

  if (journeyFill && model) {
    const pct = Math.max(12, Math.min(100, Math.round((model.position || 0.12) * 100)));
    journeyFill.style.width = `${pct}%`;
  }
  journeyRow.hidden = false;
  syncHomeLayoutV2JourneyMenu({
    doc: document,
    practiceDayCount,
    translate: t,
    visible: true
  });
}

/**
 * @param {boolean} show
 * @param {boolean} homeCtasVisible
 */
function syncFavoritesShortcut(show, homeCtasVisible) {
  void show;
  void homeCtasVisible;
  for (const hostId of CTA_HOST_IDS) {
    const host = document.getElementById(hostId);
  if (!host) continue;
    host.querySelector(`.${HOME_V2_FAVORITES_SHORTCUT_ID}`)?.remove();
  }
  favoritesBtn = null;
}

/**
 * @param {{
 *   chromeVisible: boolean,
 *   aggregate: import('../core/practiceAggregate.js').PracticeAggregate | null,
 *   eligibleMinutes: unknown,
 *   stageFloor: unknown,
 *   homeCtasVisible?: boolean,
 *   liveSessionMinutes?: number
 * }} opts
 */
export function syncHomeLayoutV2Phase2(opts) {
  if (typeof document === 'undefined') return;
  const v2 = isHomeLayoutV2Enabled();
  const stores = getHomeLayoutV2Phase2IdleStores();
  const journeyDetail = stores?.growthJourneyDetailUI;
  const showChrome = Boolean(v2 && opts.chromeVisible);
  const whereScrollEl = v2 ? queryHomeV2WhereScrollEl() : null;
  captureHomeV2WhereScrollEl(whereScrollEl);
  const showToday = Boolean(v2);
  const todayMinutes = Math.max(0, Number(opts.aggregate?.todayMinutes) || 0);
  const nextHeldState = resolveHomeV2HeldLiveState({
    incomingLive: Object.prototype.hasOwnProperty.call(opts, 'liveSessionMinutes')
      ? Math.max(0, Number(opts.liveSessionMinutes) || 0)
      : null,
    state: heldLiveSessionState,
    heldLive: heldLiveSessionMinutes,
    todayMinutes,
    lastTodayMinutes: lastTodayMinutesForHold
  });
  heldLiveSessionState = {
    bankedLive: nextHeldState.bankedLive,
    recentEndedLive: nextHeldState.recentEndedLive,
    activeLive: nextHeldState.activeLive
  };
  const liveSessionMinutes = resolveHomeV2HeldLiveMinutes({
    incomingLive: null,
    state: heldLiveSessionState,
    todayMinutes,
    lastTodayMinutes: todayMinutes
  });
  heldLiveSessionMinutes = liveSessionMinutes;
  lastTodayMinutesForHold = todayMinutes;
  const prevSyncOpts = lastSyncOpts;
  const nextSyncOpts = { ...opts, liveSessionMinutes, locale: getLocale() };
  if (v2 && prevSyncOpts && isSameHomeV2Phase2SyncOpts(prevSyncOpts, nextSyncOpts)) {
    captureHomeV2WhereScrollEl(queryHomeV2WhereScrollEl());
    restoreHomeV2WhereScrollEl(queryHomeV2WhereScrollEl());
    if (showChrome) syncHomeLayoutV2WeekDots(document);
    syncHomeV2LeftQuietReflection(document);
    syncHomeV2LeftQuietCircle(document);
    return;
  }
  lastSyncOpts = nextSyncOpts;
  if (
    v2 &&
    prevSyncOpts &&
    isHomeV2LiveTodayOnlyTick(prevSyncOpts, lastSyncOpts)
  ) {
    captureHomeV2WhereScrollEl(queryHomeV2WhereScrollEl());
    const leftFast = document.getElementById(HOME_LAYOUT_V2_REGION_IDS.left);
    syncLeftAggregate(leftFast, showToday, opts.aggregate, liveSessionMinutes);
    restoreHomeV2WhereScrollEl(queryHomeV2WhereScrollEl());
    if (showChrome) syncHomeLayoutV2WeekDots(document);
    syncHomeV2LeftQuietReflection(document);
    syncHomeV2LeftQuietCircle(document);
    return;
  }
  const homeCtasVisible =
    opts.homeCtasVisible !== undefined ? Boolean(opts.homeCtasVisible) : showChrome;

  if (!v2) {
    heldLiveSessionMinutes = 0;
    lastTodayMinutesForHold = 0;
    document.getElementById(HOME_V2_LEFT_AGGREGATE_ID)?.remove();
    document
      .querySelectorAll(`.${HOME_V2_FAVORITES_SHORTCUT_ID}`)
      .forEach((el) => el.remove());
    const journeyHost = document.getElementById(HOME_LAYOUT_V2_REGION_IDS.journey);
    if (journeyHost) journeyHost.hidden = true;
    document.body?.classList.remove(HOME_V2_JOURNEY_BOTTOM_VISIBLE_CLASS);
    unmountHomeV2LeftQuietReflection(document);
    unmountHomeV2LeftQuietCircle(document);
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
  syncLeftAggregate(left, showToday, opts.aggregate, liveSessionMinutes);
  const journeyModel = showChrome
    ? homeLayoutV2JourneyReadout(opts.eligibleMinutes, opts.stageFloor, t)
    : null;
  syncBottomJourney(
    showChrome,
    journeyModel,
    opts.aggregate?.practiceDayCount
  );
  syncFavoritesShortcut(showChrome, homeCtasVisible);
  syncHomeLayoutV2DesignFreezeSkeleton(v2);
  if (v2) {
    mountHomeV2TodayPanelHoverHelp();
    mountHomeV2CalmPanelHoverHelp();
  }
  if (showChrome && journeyModel) {
    paintHomeLayoutV2JourneySurfaces(journeyModel, document, t);
    syncHomeLayoutV2JourneyMenu({
      doc: document,
      practiceDayCount: opts.aggregate?.practiceDayCount,
      translate: t,
      visible: true
    });
    syncHomeLayoutV2CalmFace(document);
    watchHomeLayoutV2CalmFace(document);
    syncHomeLayoutV2WeekDots(document);
  }
  if (showToday) {
    const detail = journeyDetail;
    const whereBody = document
      .getElementById('ft-home-v2-skeleton-left-where')
      ?.querySelector?.('.ft-home-v2-design-card__body');
    if (detail && whereBody) {
      detail.mountIntoHomeV2Where(whereBody);
      if (homeV2JourneyDetailDirty(lastJourneyDetailRefreshOpts, lastSyncOpts)) {
        detail.refreshIfOpen();
        lastJourneyDetailRefreshOpts = { ...lastSyncOpts };
      }
    }
  }
  restoreHomeV2WhereScrollEl(whereScrollEl);
  // T136-K1b: A Quiet Reflection sits in the lower left rail under Where you are.
  syncHomeV2LeftQuietReflection(document);
  // T154-K2b: The Quiet Circle sits directly after A Quiet Reflection, above the journey bar.
  syncHomeV2LeftQuietCircle(document);
}

/**
 * Live Today minutes while Focusing / shared-sitting (same cadence as FocusHUD).
 * @param {number} liveSessionMinutes
 */
export function syncHomeLayoutV2Phase2LiveToday(liveSessionMinutes) {
  if (!isHomeLayoutV2Enabled() || !lastSyncOpts) return;
  syncHomeLayoutV2Phase2({
    ...lastSyncOpts,
    liveSessionMinutes: Math.max(0, Number(liveSessionMinutes) || 0)
  });
}

/** @returns {void} */
export function resetHomeLayoutV2Phase2ForTests() {
  lastSyncOpts = null;
  lastJourneyDetailRefreshOpts = null;
  heldHomeV2WhereScrollTop = 0;
  resetWhereCardScrollHoldForTests();
  heldLiveSessionMinutes = 0;
  lastTodayMinutesForHold = 0;
  lastHeatmapPhase2FrameKey = '';
}

/** @type {(() => void) | null} */
let boundOpenJourney = null;
let phase2HandlersInstalled = false;
let heatmapListenerBound = false;
/** @type {string} */
let lastHeatmapPhase2FrameKey = '';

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
    installHomeLayoutV2TopBarEntryHandlers();
    phase2HandlersInstalled = true;
  }

  const aggregate = resolvePracticeAggregate({
    lotusPondStore: stores.lotusPondStore,
    practiceDaysStore: stores.practiceDaysStore,
    dailyCompletionStore: stores.dailyCompletionStore
  });
  const heatmapRoot = typeof document !== 'undefined' ? document.getElementById('weekly-practice-heatmap') : null;
  const heatSig = heatmapRoot
    ? Array.from(heatmapRoot.querySelectorAll?.('.weekly-practice-heatmap__cell') ?? [])
        .map((cell) => `${cell.dataset?.lit ?? ''}:${cell.dataset?.today ?? ''}`)
        .join('|')
    : '';
  const frameKey = [
    getLocale(),
    frame.chromeVisible ? '1' : '0',
    aggregate.scoreEligibleLifetimeMinutes,
    aggregate.todayMinutes,
    aggregate.practiceDayCount,
    heatSig
  ].join('~');
  if (frameKey === lastHeatmapPhase2FrameKey) {
    restoreHomeV2WhereScrollEl(queryHomeV2WhereScrollEl());
    // Weekday labels can land after the frame key settled; mirroring is idempotent.
    if (isHomeLayoutV2Enabled() && frame.chromeVisible) {
      syncHomeLayoutV2WeekDots(document);
    }
    return;
  }
  lastHeatmapPhase2FrameKey = frameKey;
  const storage = globalThis.localStorage ?? null;
  const wideHomeCtas =
    typeof document !== 'undefined'
      ? document.getElementById('ft-wide-home-ctas')
      : null;

  // Omit liveSessionMinutes so heatmap redraw cannot wipe HUD live sit minutes.
  syncHomeLayoutV2Phase2({
    chromeVisible: frame.chromeVisible,
    homeCtasVisible:
      frame.chromeVisible && Boolean(wideHomeCtas && !wideHomeCtas.hidden),
    aggregate,
    eligibleMinutes: aggregate.scoreEligibleLifetimeMinutes,
    stageFloor: readGrowthJourneyStageFloor(storage)
  });
}
if (typeof document !== 'undefined') {
  document.addEventListener('focus-tiger:focus-hud-rendered', (event) => {
    const detail = /** @type {CustomEvent} */ (event).detail;
    if (!detail) return;
    const live = resolveFocusHudLiveView({
      state: detail.state,
      sessionElapsedSeconds: detail.sessionElapsedSeconds,
      sessionFocusLevel: detail.sessionFocusLevel,
      liveElapsedSeconds: detail.liveElapsedSeconds,
      treatAsFocusing: detail.treatAsFocusing,
      focusLevelOverride: detail.focusLevelOverride
    });
    const liveMin = sittingBarLiveMinutes({
      liveSessionMinutes: live.liveSessionMinutes,
      countLiveSessionMinutes: detail.countLiveSessionMinutes
    });
    syncHomeLayoutV2Phase2LiveToday(liveMin);
  });
}
