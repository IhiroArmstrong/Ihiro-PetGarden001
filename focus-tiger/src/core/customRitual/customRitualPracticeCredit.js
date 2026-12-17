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
export function creditSecondsForCustomRitualSteps(steps) {
  if (!Array.isArray(steps)) return 0;
  let seconds = 0;
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const kind = /** @type {{ kind?: string }} */ (step).kind;
    if (kind === 'breath') {
      const inhaleSec = Math.max(0, Math.floor(Number(step.inhaleSec) || 0));
      const holdSec = Math.max(0, Math.floor(Number(step.holdSec) || 0));
      const exhaleSec = Math.max(0, Math.floor(Number(step.exhaleSec) || 0));
      const waitSec = Math.max(0, Math.floor(Number(step.waitSec) || 0));
      const rounds = Math.max(1, Math.floor(Number(step.rounds) || 1));
      seconds += (inhaleSec + holdSec + exhaleSec + waitSec) * rounds;
      continue;
    }
    if (kind === 'silence') {
      seconds += Math.max(0, Math.floor(Number(step.durationSec) || 0));
    }
    // bell · prompt · unknown → 0
  }
  return seconds;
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
