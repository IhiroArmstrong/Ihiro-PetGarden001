/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * P1d credit: wall-clock breath + silence duration only.
 * Bell and prompt steps are 0 seconds (Brief §2 P2 / §3.1).
 */

export const CUSTOM_RITUAL_SOURCE_ID = 'custom-ritual';

/**
 * @param {unknown} steps
 * @returns {number}
 */
function safeNonNegInt(value, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
}

function safePositiveInt(value, fallback = 1) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.floor(n);
}

export function creditSecondsForCustomRitualSteps(steps) {
  if (!Array.isArray(steps)) return 0;
  let seconds = 0;
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const kind = /** @type {{ kind?: string }} */ (step).kind;
    if (kind === 'breath') {
      const inhaleSec = safeNonNegInt(step.inhaleSec, 0);
      const holdSec = safeNonNegInt(step.holdSec, 0);
      const exhaleSec = safeNonNegInt(step.exhaleSec, 0);
      const waitSec = safeNonNegInt(step.waitSec, 0);
      const rounds = safePositiveInt(step.rounds, 1);
      const delta = (inhaleSec + holdSec + exhaleSec + waitSec) * rounds;
      if (Number.isFinite(delta) && Number.isFinite(seconds + delta)) {
        seconds += delta;
      }
      continue;
    }
    if (kind === 'silence' || kind === 'grounding') {
      // T152-K1: grounding counts like silence (planned duration).
      const delta = safeNonNegInt(step.durationSec, 0);
      if (Number.isFinite(seconds + delta)) {
        seconds += delta;
      }
    }
    // bell · prompt · reflection · unknown → 0
    // T152-K1: the optional closing reflection never adds practice minutes,
    // whether the user writes a line or skips it.
  }
  return Number.isFinite(seconds) ? seconds : 0;
}

/**
 * Ledger minutes: round wall-clock seconds to the nearest minute
 * (same `Math.round(sec / 60)` shape as Guided / Confide facts).
 * Zero credited seconds stay 0 — DailyCompletionStore and lotus ignore
 * non-positive minutes; PracticeDaysStore.markToday(0) still lights the day.
 *
 * @param {unknown} steps
 * @returns {number}
 */
export function customRitualDurationMinutes(steps) {
  const seconds = creditSecondsForCustomRitualSteps(steps);
  if (seconds <= 0) return 0;
  return Math.max(0, Math.round(seconds / 60));
}
