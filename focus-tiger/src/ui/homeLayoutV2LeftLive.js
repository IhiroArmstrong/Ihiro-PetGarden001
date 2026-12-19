/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Home v2 left column live data (M2).
 * Where-you-are sentence and the bottom stage strip both read
 * `growthJourneyHomeLineModel` — one stage, no second formula.
 * Calm words and the clock are copied from the existing FocusHUD nodes.
 */

import { growthJourneyHomeLineModel } from '../core/growthJourneyHomeLine.js';
import { GROWTH_JOURNEY_STAGES } from '../core/growthJourneyStage.js';
import {
  sittingBarLiveMinutes
} from './focusHudLive.js';
import { t, onLocaleChange } from '../locales/i18n.js';
import { ensureHomeLayoutV2JourneyStageTips } from './homeLayoutV2JourneyStageTips.js';

const BOTTOM_LABEL_KEYS = Object.freeze([
  'HOME_V2_JOURNEY_BEGIN_HERE',
  'HOME_V2_JOURNEY_NOTICE',
  'HOME_V2_JOURNEY_PRACTICE',
  'HOME_V2_JOURNEY_STEADY',
  'HOME_V2_JOURNEY_INTEGRATED'
]);

/** @type {MutationObserver | null} */
let calmObserver = null;
/** @type {Node | null} */
let observedCalmHudRoot = null;
/** @type {Node | null} */
let observedCalmStateNode = null;
/** @type {Node | null} */
let observedCalmTimeNode = null;

/**
 * Single journey readout for the Where card and the bottom strip.
 * @param {unknown} minutes
 * @param {unknown} floor
 * @param {(key: string) => string} [translate]
 * @returns {ReturnType<typeof growthJourneyHomeLineModel>}
 */
export function homeLayoutV2JourneyReadout(minutes, floor, translate = t) {
  return growthJourneyHomeLineModel(minutes, floor, translate);
}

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
  if (total < 1) return 1;
  return Math.round(total);
}

/**
 * Keep HUD shared-sitting live minutes across heatmap / locale resyncs
 * that omit `liveSessionMinutes`, and after Leave when DailyCompletion
 * has not yet recorded the sit. Not a second ledger: completed minutes
 * stay on the existing aggregate; live minutes stay the HUD live value.
 *
 * @param {{
 *   incomingLive?: number | null,
 *   heldLive?: number,
 *   todayMinutes?: number,
 *   lastTodayMinutes?: number
 * }} input
 * @returns {number}
 */
export function resolveHomeV2HeldLiveMinutes({
  incomingLive,
  heldLive = 0,
  todayMinutes = 0,
  lastTodayMinutes = 0
} = {}) {
  const held = Math.max(0, Number(heldLive) || 0);
  const today = Math.max(0, Number(todayMinutes) || 0);
  const lastToday = Math.max(0, Number(lastTodayMinutes) || 0);
  const liveOmitted = incomingLive == null;
  const live = liveOmitted ? 0 : Math.max(0, Number(incomingLive) || 0);
  if (today !== lastToday) {
    return liveOmitted ? 0 : live;
  }
  if (liveOmitted) return held;
  if (live > 0) return live;
  return held;
}

/**
 * @param {unknown} minutes
 * @param {(key: string) => string} [translate]
 * @returns {string}
 */
export function formatHomeV2TodayMinutes(minutes, translate = t) {
  const n = roundCount(minutes);
  const key =
    n === 1
      ? 'HOME_V2_AGGREGATE_TODAY_MINUTES_ONE'
      : 'HOME_V2_AGGREGATE_TODAY_MINUTES';
  return translate(key).replaceAll('{minutes}', String(n));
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
 * @param {(key: string) => string} translate
 * @returns {string}
 */
function hereSuffix(translate) {
  const full = translate('HOME_V2_JOURNEY_BEGIN_HERE');
  const cut = full.indexOf(' · ');
  if (cut >= 0) return full.slice(cut + 3);
  return translate('GROWTH_JOURNEY_YOU_ARE_HERE');
}

/**
 * @param {ReturnType<typeof growthJourneyHomeLineModel>} model
 * @param {Document | { querySelector?: Function, getElementById?: Function }} [doc]
 * @param {(key: string) => string} [translate]
 */
export function paintHomeLayoutV2JourneySurfaces(model, doc = document, translate = t) {
  if (!model || !doc) return;
  const where = doc.querySelector?.('.ft-home-v2-where-copy');
  if (where) {
    where.textContent = model.cardSentence;
    if (where.dataset) {
      where.dataset.journeyBound = '1';
      where.dataset.journeyStage = model.stage;
    }
  }
  const whereCard = doc.getElementById?.('ft-home-v2-skeleton-left-where');
  if (whereCard?.dataset) whereCard.dataset.journeyStage = model.stage;

  const strip = doc.querySelector?.('.ft-home-v2-journey-strip');
  if (strip) {
    if (strip.dataset) strip.dataset.journeyStage = model.stage;
    const items = strip.querySelectorAll?.('.ft-home-v2-journey-stages li') ?? [];
    const here = hereSuffix(translate);
    const stageIndex = GROWTH_JOURNEY_STAGES.indexOf(model.stage);
    items.forEach((li, i) => {
      const stage = GROWTH_JOURNEY_STAGES[i];
      if (!stage) return;
      if (li.dataset) li.dataset.journeyStage = stage;
      const current = i === stageIndex;
      li.classList?.toggle?.('is-here', current);
      if (model.stage === 'begin') {
        li.textContent = translate(BOTTOM_LABEL_KEYS[i]);
      } else if (current) {
        const label = translate(`GROWTH_JOURNEY_STAGE_${stage.toUpperCase()}`);
        li.textContent = `${label} · ${here}`;
      } else if (stage === 'begin') {
        li.textContent = translate('GROWTH_JOURNEY_STAGE_BEGIN');
      } else {
        li.textContent = translate(BOTTOM_LABEL_KEYS[i]);
      }
    });
    ensureHomeLayoutV2JourneyStageTips(doc, translate);
  }

  const fill = doc.querySelector?.('.ft-home-v2-journey-track__fill');
  if (fill?.style) {
    const pct = Math.max(
      12,
      Math.min(100, Math.round((Number(model.position) || 0.12) * 100))
    );
    fill.style.width = `${pct}%`;
  }
}

const NEXT_STEP_KEY_BY_STAGE = Object.freeze({
  begin: 'GROWTH_JOURNEY_NEXT_BEGIN',
  notice: 'GROWTH_JOURNEY_NEXT_NOTICE',
  practice: 'GROWTH_JOURNEY_NEXT_PRACTICE',
  steady: 'GROWTH_JOURNEY_NEXT_STEADY'
});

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
  if (minEl) minEl.textContent = formatHomeV2TodayMinutes(firstNumber(minEl.textContent), translate);
  const daysEl = doc.querySelector?.('.ft-home-v2-today-days');
  if (daysEl) daysEl.textContent = formatHomeV2PracticeDays(firstNumber(daysEl.textContent), translate);

  const where = doc.querySelector?.('.ft-home-v2-where-copy');
  if (where) {
    if (where.dataset?.journeyBound === '1') {
      const stage = where.dataset.journeyStage || 'begin';
      const nextKey = NEXT_STEP_KEY_BY_STAGE[stage];
      where.textContent = nextKey ? translate(nextKey) : translate('GROWTH_JOURNEY_YOU_ARE_HERE');
    } else {
      where.textContent = translate('HOME_V2_WHERE_COPY');
    }
  }

  const strip = doc.querySelector?.('.ft-home-v2-journey-strip');
  if (strip) {
    const items = strip.querySelectorAll?.('.ft-home-v2-journey-stages li') ?? [];
    const currentStage = strip.dataset?.journeyStage || 'begin';
    const stageIndex = GROWTH_JOURNEY_STAGES.indexOf(currentStage);
    const here = hereSuffix(translate);
    items.forEach((li, i) => {
      const stage = GROWTH_JOURNEY_STAGES[i];
      if (!stage) return;
      const current = i === stageIndex;
      if (currentStage === 'begin') {
        li.textContent = translate(BOTTOM_LABEL_KEYS[i]);
      } else if (current) {
        const label = translate(`GROWTH_JOURNEY_STAGE_${stage.toUpperCase()}`);
        li.textContent = `${label} · ${here}`;
      } else if (stage === 'begin') {
        li.textContent = translate('GROWTH_JOURNEY_STAGE_BEGIN');
      } else {
        li.textContent = translate(BOTTOM_LABEL_KEYS[i]);
      }
    });
    ensureHomeLayoutV2JourneyStageTips(doc, translate);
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
