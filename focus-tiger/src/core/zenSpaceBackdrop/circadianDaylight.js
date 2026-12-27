/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T125 Circadian Sanctuary: 4 local-clock daylight periods for the Quiet Space backdrop.
 * Pure offline helper. Uses the device's local clock only (no network, no geolocation).
 *
 *   morning  05:00–10:59  soft warm celadon morning glow
 *   midday   11:00–16:59  clear natural daylight
 *   evening  17:00–20:59  warm amber tea-room dusk
 *   night    21:00–04:59  quiet deep indigo moonlight (low blue-light)
 */

export const CIRCADIAN_PERIODS = Object.freeze(['morning', 'midday', 'evening', 'night']);

/** Silent re-check cadence for the local clock. */
export const CIRCADIAN_CHECK_INTERVAL_MS = 10 * 60 * 1000;

/**
 * Resolve the circadian period from a Date (local hours) or an integer hour 0..23.
 * Invalid input falls back to the current local hour.
 * @param {Date | number} [dateOrHour]
 * @returns {'morning' | 'midday' | 'evening' | 'night'}
 */
export function resolveCircadianPeriod(dateOrHour = new Date()) {
  let hour;
  if (typeof dateOrHour === 'number') {
    hour = dateOrHour;
  } else if (dateOrHour instanceof Date) {
    hour = dateOrHour.getHours();
  } else if (dateOrHour && typeof dateOrHour === 'object' && typeof dateOrHour.getHours === 'function') {
    hour = dateOrHour.getHours();
  } else {
    hour = new Date().getHours();
  }
  hour = Math.floor(Number(hour));
  if (!Number.isFinite(hour) || hour < 0 || hour > 23) {
    hour = new Date().getHours();
  }
  if (hour >= 5 && hour <= 10) return 'morning';
  if (hour >= 11 && hour <= 16) return 'midday';
  if (hour >= 17 && hour <= 20) return 'evening';
  return 'night';
}
