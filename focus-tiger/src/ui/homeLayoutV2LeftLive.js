/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Home v2 left column live data (M2).
 * Bottom strip reads the companion-rhythm line. Your Focus is a separate picker.
 * Calm words and the clock are copied from the existing FocusHUD nodes.
 */

import { sittingBarLiveMinutes } from './focusHudLive.js';
import { t, onLocaleChange } from '../locales/i18n.js';
import { mountHomeLayoutV2YourFocus } from './homeLayoutV2YourFocusPicker.js';
import {
  homeLayoutV2JourneyReadout,
  paintHomeLayoutV2JourneySurfaces as paintCompanionRhythmSurfaces,
  relabelCompanionRhythmStrip
} from './homeLayoutV2JourneyStrip.js';

export { homeLayoutV2JourneyReadout };

/** @type {MutationObserver | null} */
let calmObserver = null;
/** @type {Node | null} */
let observedCalmHudRoot = null;
/** @type {Node | null} */
let observedCalmStateNode = null;
/** @type {Node | null} */
let observedCalmTimeNode = null;

/**
 * @param {unknown} n
 * @returns {number}
 */
function roundCount(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return 0;
  return Math.round(v);
}

/**
 * Same completed + live blend as FocusHUD shared-sitting bar (todayCompleted + live session).
 * @param {unknown} completedMinutes
 * @param {unknown} liveSessionMinutes
 * @returns {number}
 */
export function homeV2TodayMinutesDisplayValue(completedMinutes, liveSessionMinutes) {
  const done = Math.max(0, Number(completedMinutes) || 0);
  const live = sittingBarLiveMinutes({
    liveSessionMinutes: Math.max(0, Number(liveSessionMinutes) || 0)
  });
  const total = done + live;
  if (total <= 0) return 0;
  return Math.floor(total);
}

/**
 * @typedef {{
 *   bankedLive: number,
 *   recentEndedLive: number,
 *   activeLive: number
 * }} HomeV2HeldLiveState
 */

/**
 * Track unrecorded incomplete-sit minutes separately from the active session so:
 * - heatmap / locale resyncs omitting `liveSessionMinutes` preserve live time;
 * - Rising early from a Sit (e.g. 5m of 10m) holds those minutes;
 * - completing a subsequent Breath (e.g. 1m) reconciles only the Breath session
 *   against `todayMinutes` increase instead of wiping the prior incomplete Sit;
 * - day rollover (`todayMinutes < lastTodayMinutes`) resets all held live time.
 *
 * @param {{
 *   incomingLive?: number | null,
 *   state?: Partial<HomeV2HeldLiveState> | null,
 *   heldLive?: number,
 *   todayMinutes?: number,
 *   lastTodayMinutes?: number
 * }} input
 * @returns {HomeV2HeldLiveState & { totalLive: number }}
 */
export function resolveHomeV2HeldLiveState({
  incomingLive,
  state,
  heldLive = 0,
  todayMinutes = 0,
  lastTodayMinutes = 0
} = {}) {
  const prevBanked = Math.max(0, Number(state?.bankedLive) || 0);
  const prevRecentEnded = Math.max(
    0,
    Number(state ? state.recentEndedLive : 0) || 0
  );
  const prevActive = Math.max(
    0,
    Number(state ? state.activeLive : heldLive) || 0
  );
  const today = Math.max(0, Number(todayMinutes) || 0);
  const lastToday = Math.max(0, Number(lastTodayMinutes) || 0);
  const liveOmitted = incomingLive == null;
  const live = liveOmitted ? 0 : Math.max(0, Number(incomingLive) || 0);

  if (today < lastToday) {
    const activeLive = liveOmitted ? 0 : live;
    return {
      bankedLive: 0,
      recentEndedLive: 0,
      activeLive,
      totalLive: activeLive
    };
  }

  if (today > lastToday) {
    let remainingDelta = today - lastToday;
    let activeLive = prevActive;
    let recentEndedLive = prevRecentEnded;

    if (activeLive > 0) {
      const used = Math.min(activeLive, remainingDelta);
      activeLive -= used;
      remainingDelta -= used;
    }
    if (remainingDelta > 0 && recentEndedLive > 0) {
      const used = Math.min(recentEndedLive, remainingDelta);
      recentEndedLive -= used;
      remainingDelta -= used;
    }
    if (!liveOmitted && live > 0) {
      activeLive = live;
    } else if (!liveOmitted && live === 0 && activeLive > 0) {
      recentEndedLive += activeLive;
      activeLive = 0;
    }
    const bankedLive = prevBanked;
    return {
      bankedLive,
      recentEndedLive,
      activeLive,
      totalLive: bankedLive + recentEndedLive + activeLive
    };
  }

  if (liveOmitted) {
    return {
      bankedLive: prevBanked,
      recentEndedLive: prevRecentEnded,
      activeLive: prevActive,
      totalLive: prevBanked + prevRecentEnded + prevActive
    };
  }

  if (live > 0) {
    if (prevActive === 0 && prevRecentEnded > 0) {
      const bankedLive = prevBanked + prevRecentEnded;
      return {
        bankedLive,
        recentEndedLive: 0,
        activeLive: live,
        totalLive: bankedLive + live
      };
    }
    if (prevActive > 0 && live + 0.25 < prevActive) {
      const bankedLive = prevBanked + prevActive;
      return {
        bankedLive,
        recentEndedLive: prevRecentEnded,
        activeLive: live,
        totalLive: bankedLive + prevRecentEnded + live
      };
    }
    return {
      bankedLive: prevBanked,
      recentEndedLive: prevRecentEnded,
      activeLive: live,
      totalLive: prevBanked + prevRecentEnded + live
    };
  }

  if (prevActive > 0) {
    const recentEndedLive = prevRecentEnded + prevActive;
    return {
      bankedLive: prevBanked,
      recentEndedLive,
      activeLive: 0,
      totalLive: prevBanked + recentEndedLive
    };
  }

  return {
    bankedLive: prevBanked,
    recentEndedLive: prevRecentEnded,
    activeLive: 0,
    totalLive: prevBanked + prevRecentEnded
  };
}

/**
 * Keep HUD shared-sitting live minutes across heatmap / locale resyncs
 * that omit `liveSessionMinutes`, and after Leave when DailyCompletion
 * has not yet recorded the sit. Not a second ledger: completed minutes
 * stay on the existing aggregate; live minutes stay the HUD live value.
 *
 * @param {{
 *   incomingLive?: number | null,
 *   state?: Partial<HomeV2HeldLiveState> | null,
 *   heldLive?: number,
 *   todayMinutes?: number,
 *   lastTodayMinutes?: number
 * }} input
 * @returns {number}
 */
export function resolveHomeV2HeldLiveMinutes(input = {}) {
  return resolveHomeV2HeldLiveState(input).totalLive;
}

/**
 * @param {unknown} minutes
 * @param {(key: string) => string} [translate]
 * @returns {string}
 */
export function formatHomeV2TodayMinutes(minutes, translate = t) {
  const n = roundCount(minutes);
  if (n === 0) return translate('HOME_V2_AGGREGATE_TODAY_READY');
  const key =
    n === 1
      ? 'HOME_V2_AGGREGATE_TODAY_MINUTES_ONE'
      : 'HOME_V2_AGGREGATE_TODAY_MINUTES';
  return translate(key).replaceAll('{minutes}', String(n));
}

/**
 * Paint the Today duration and mark the zero state for its softer typography.
 * @param {any} el
 * @param {unknown} minutes
 * @param {(key: string) => string} [translate]
 * @param {string} [formatted]
 */
export function paintHomeV2TodayMinutes(el, minutes, translate = t, formatted = formatHomeV2TodayMinutes(minutes, translate)) {
  el.textContent = formatted;
  if (el.dataset) {
    if (roundCount(minutes) === 0) el.dataset.zeroMinutes = '1';
    else delete el.dataset.zeroMinutes;
  }
}

/**
 * @param {unknown} count
 * @param {(key: string) => string} [translate]
 * @returns {string}
 */
export function formatHomeV2PracticeDays(count, translate = t) {
  const n = roundCount(count);
  const key =
    n === 1
      ? 'HOME_V2_AGGREGATE_PRACTICE_DAYS_ONE'
      : 'HOME_V2_AGGREGATE_PRACTICE_DAYS';
  return translate(key).replaceAll('{count}', String(n));
}

/**
 * @param {ReturnType<typeof homeLayoutV2JourneyReadout>} model
 * @param {Document | { querySelector?: Function, getElementById?: Function }} [doc]
 * @param {(key: string) => string} [translate]
 */
export function paintHomeLayoutV2JourneySurfaces(model, doc = document, translate = t) {
  paintCompanionRhythmSurfaces(model, doc, translate);
  const whereCard = doc.getElementById?.('ft-home-v2-skeleton-left-where');
  const body = whereCard?.querySelector?.('.ft-home-v2-design-card__body');
  if (body && typeof document !== 'undefined') {
    mountHomeLayoutV2YourFocus(body, {
      translate,
      doc: typeof doc.getElementById === 'function' ? doc : document
    });
  }
}

/** @type {(() => void) | null} */
let localeRepaintUnsub = null;

function firstNumber(text) {
  const m = String(text ?? '').match(/\d+/);
  return m ? Number(m[0]) : 0;
}

/**
 * TD-03 SC-09 L965/L1328: after switching language (e.g. to 日本語) the Home v2
 * left column kept English for the Calm face, "0 min", "0 practice days",
 * the Where sentence, and the five bottom journey stage labels. Repaint those
 * labels in the new locale from the values already on screen.
 * @param {Document | any} [doc]
 * @param {(key: string) => string} [translate]
 */
export function repaintHomeLayoutV2LocaleLabels(doc = document, translate = t) {
  if (!doc) return;
  syncHomeLayoutV2CalmFace(doc);
  const calmName = doc.querySelector?.('.ft-home-v2-calm-copy strong');
  const hudState = doc.getElementById?.('hud-state');
  if (calmName && !(hudState?.textContent?.trim?.())) {
    calmName.textContent = translate('STATE_IDLE');
  }

  const minEl = doc.querySelector?.('.ft-home-v2-today-min');
  if (minEl) paintHomeV2TodayMinutes(minEl, firstNumber(minEl.textContent), translate);
  const daysEl = doc.querySelector?.('.ft-home-v2-today-days');
  if (daysEl) daysEl.textContent = formatHomeV2PracticeDays(firstNumber(daysEl.textContent), translate);

  const where = doc.querySelector?.('.ft-home-v2-where-copy');
  if (where) {
    where.textContent = translate('HOME_V2_WHERE_COPY');
  }

  const strip = doc.querySelector?.('.ft-home-v2-journey-strip');
  if (strip) {
    relabelCompanionRhythmStrip(strip, translate);
  }
  const whereCard = doc.getElementById?.('ft-home-v2-skeleton-left-where');
  const body = whereCard?.querySelector?.('.ft-home-v2-design-card__body');
  if (body) {
    mountHomeLayoutV2YourFocus(body, {
      translate,
      doc: typeof doc.getElementById === 'function' ? doc : document
    });
  }
}

/**
 * Subscribe once so a live language switch repaints Home v2 left/journey labels.
 * @returns {void}
 */
export function watchHomeLayoutV2LocaleLabels() {
  if (localeRepaintUnsub || typeof onLocaleChange !== 'function') return;
  localeRepaintUnsub = onLocaleChange(() => {
    if (typeof document === 'undefined') return;
    repaintHomeLayoutV2LocaleLabels(document, t);
  });
}

/**
 * @param {Document | { getElementById?: Function, querySelector?: Function }} [doc]
 */
export function syncHomeLayoutV2CalmFace(doc = document) {
  if (!doc) return;
  const state = doc.getElementById?.('hud-state');
  const time = doc.getElementById?.('hud-time');
  const name = doc.querySelector?.('.ft-home-v2-calm-copy strong');
  const clock = doc.querySelector?.('.ft-home-v2-calm-copy span');
  const stateText = state?.textContent?.trim?.() ?? '';
  const timeText = time?.textContent?.trim?.() ?? '';
  if (name && stateText) name.textContent = stateText;
  if (clock && timeText) clock.textContent = timeText;
}

/**
 * @param {Document} [doc]
 */
export function watchHomeLayoutV2CalmFace(doc = document) {
  if (typeof MutationObserver !== 'function' || !doc?.getElementById) {
    return;
  }
  const hudRoot = doc.getElementById('focus-hud');
  const state = doc.getElementById('hud-state');
  const time = doc.getElementById('hud-time');
  if (!hudRoot && !state && !time) return;
  if (
    calmObserver &&
    observedCalmHudRoot === hudRoot &&
    observedCalmStateNode === state &&
    observedCalmTimeNode === time
  ) {
    return;
  }
  calmObserver?.disconnect?.();
  calmObserver = new MutationObserver(() => syncHomeLayoutV2CalmFace(doc));
  observedCalmHudRoot = hudRoot;
  observedCalmStateNode = state;
  observedCalmTimeNode = time;
  const targets = hudRoot ? [hudRoot] : [state, time];
  for (const node of targets) {
    if (!node) continue;
    calmObserver.observe(node, {
      childList: true,
      characterData: true,
      subtree: true
    });
  }
}

/**
 * Copy weekday labels and lit/today marks from the existing heatmap.
 * @param {Document | { getElementById?: Function, querySelector?: Function }} [doc]
 */
let lastHomeV2WeekDotsSig = "";

export function syncHomeLayoutV2WeekDots(doc = document) {
  if (!doc?.getElementById || !doc.querySelector) return;
  const heatmap = doc.getElementById('weekly-practice-heatmap');
  const list = doc.querySelector('.ft-home-v2-week-dots');
  if (!heatmap || !list || heatmap.hidden) return;
  const days = heatmap.querySelectorAll?.('.weekly-practice-heatmap__day') ?? [];
  const dots = list.querySelectorAll?.('li') ?? [];
  if (!days.length || days.length !== dots.length) return;
  days.forEach((day, i) => {
    const li = dots[i];
    const dow =
      day.querySelector?.('.weekly-practice-heatmap__dow')?.textContent?.trim?.() ?? '';
    const cap = li.querySelector?.('.weekly-practice-heatmap__dow');
    if (cap && dow) cap.textContent = dow;
    const srcCell = day.querySelector?.('.weekly-practice-heatmap__cell');
    const today =
      day.dataset?.today === '1' || srcCell?.dataset?.today === '1';
    const lit = srcCell?.dataset?.lit === '1';
    let mirrorCell = li.querySelector?.('.ft-home-v2-week-cell');
    if (!mirrorCell) {
      mirrorCell = li.querySelector?.('.weekly-practice-heatmap__cell');
    }
    if (mirrorCell?.dataset) {
      mirrorCell.dataset.lit = lit ? '1' : '0';
      mirrorCell.dataset.today = today ? '1' : '0';
    }
    li.classList?.toggle?.('is-today', today);
    li.classList?.toggle?.('is-lit', lit);
    if (cap?.classList) {
      cap.classList.toggle('weekly-practice-heatmap__dow--today', today);
    }
  });
}

/**
 * Click the existing help or help-center control. Compass uses the help-center button.
 * @param {string} targetId
 * @param {{ getElementById?: Function }} [doc]
 * @returns {boolean}
 */
export function activateHomeLayoutV2WhereControl(targetId, doc = document) {
  const target = doc?.getElementById?.(targetId);
  if (typeof target?.click !== 'function') return false;
  target.click();
  return true;
}

/** @returns {void} */
export function resetHomeLayoutV2LeftLiveForTests() {
  calmObserver?.disconnect?.();
  calmObserver = null;
  observedCalmHudRoot = null;
  observedCalmStateNode = null;
  observedCalmTimeNode = null;
  localeRepaintUnsub?.();
  localeRepaintUnsub = null;
}
