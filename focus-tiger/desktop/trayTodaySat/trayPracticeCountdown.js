/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T148-K2: pure tray title coordination between a running Menu Bar practice
 * countdown and the existing trayTodaySat presentation. No Electron import.
 */

/**
 * Concise menu-bar countdown, e.g. 272 -> "4:32".
 * @param {unknown} remainingSec
 * @returns {string}
 */
export function formatTrayCountdown(remainingSec) {
  const n = Number(remainingSec);
  const safe = Number.isFinite(n) ? Math.max(0, Math.ceil(n)) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Normalize a practice snapshot coming from the main window.
 * @param {any} raw
 */
export function normalizeMenuBarPracticeState(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const modes = ['sit', 'breathing', 'grounding'];
  const mode = modes.includes(src.mode) ? src.mode : 'sit';
  const totalSec = Number.isFinite(Number(src.totalSec)) ? Math.max(0, Math.floor(Number(src.totalSec))) : 0;
  const remainingSec = Number.isFinite(Number(src.remainingSec))
    ? Math.max(0, Math.ceil(Number(src.remainingSec)))
    : totalSec;
  return {
    active: src.active === true,
    mode,
    paused: src.paused === true,
    remainingSec,
    totalSec,
    busy: src.busy === true,
    reason: typeof src.reason === 'string' ? src.reason : null
  };
}

/**
 * Decide the tray title.
 * - practice running (or paused): gentle countdown replaces the today-sat title;
 * - practice idle: hand back the untouched today-sat presentation.
 *
 * @param {{ practice?: any, basePresentation: { title?: string, tooltip?: string, menuLabel?: string | null } }} input
 */
export function coordinateTrayTitle(input) {
  const base = input?.basePresentation ?? { title: '', tooltip: '', menuLabel: null };
  const practice = normalizeMenuBarPracticeState(input?.practice);
  if (!practice.active) {
    return { ...base, source: 'today-sat' };
  }
  return {
    ...base,
    title: formatTrayCountdown(practice.remainingSec),
    source: 'practice-countdown'
  };
}
