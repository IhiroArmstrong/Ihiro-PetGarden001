/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T148-K2: main-window side of Menu Bar background practice.
 *
 * The main window (which may be hidden in the menu bar background) drives the
 * practice timer from wall-clock deadlines and, when the practice completes or
 * is ended quietly after at least one minute, records it into the SAME existing
 * local ledger the in-window practices use (DailyCompletionStore
 * `focus-tiger.daily-completions.v1` + PracticeDaysStore). No second ledger and
 * no new storage key are created.
 *
 * Also keeps the T139 office global mute in bidirectional sync with the
 * popover mute toggle (no echo loop: reports only on actual change).
 */

import {
  isOfficeGlobalMuteEnabled,
  setOfficeGlobalMuteEnabled,
  subscribeYinSpeaksWithYouChange
} from './yinSpeaksWithYouPreference.js';

export const MENU_BAR_BACKGROUND_MODES = Object.freeze(['sit', 'breathing', 'grounding']);
export const MENU_BAR_BACKGROUND_DURATIONS = Object.freeze([2, 3, 5, 10]);
export const MENU_BAR_QUIET_END_MIN_RECORD_SEC = 60;

/**
 * Pure background practice timer (injectable clock).
 */
export function createMenuBarBackgroundPracticeTimer(options = {}) {
  const now = typeof options.now === 'function' ? options.now : () => Date.now();
  /** @type {null | { mode: string, totalSec: number, paused: boolean, endsAt: number, pausedRemainingMs: number, startedAt: number, pausedAccumMs: number, pausedAt: number | null }} */
  let session = null;

  function remainingMs() {
    if (!session) return 0;
    if (session.paused) return session.pausedRemainingMs;
    return Math.max(0, session.endsAt - now());
  }

  function elapsedSec() {
    if (!session) return 0;
    return Math.max(0, Math.floor((session.totalSec * 1000 - remainingMs()) / 1000));
  }

  function snapshot(extra = {}) {
    return {
      active: Boolean(session),
      mode: session ? session.mode : 'sit',
      paused: session ? session.paused : false,
      remainingSec: session ? Math.ceil(remainingMs() / 1000) : 0,
      totalSec: session ? session.totalSec : 0,
      elapsedSec: elapsedSec(),
      ...extra
    };
  }

  return {
    isActive: () => Boolean(session),
    snapshot,
    start(mode, durationMinutes) {
      if (session) return { ok: false, reason: 'already-active', state: snapshot() };
      const kind = MENU_BAR_BACKGROUND_MODES.includes(mode) ? mode : null;
      const minutes = Number(durationMinutes);
      if (!kind || !MENU_BAR_BACKGROUND_DURATIONS.includes(minutes)) {
        return { ok: false, reason: 'invalid', state: snapshot() };
      }
      const t = now();
      session = {
        mode: kind,
        totalSec: minutes * 60,
        paused: false,
        endsAt: t + minutes * 60_000,
        pausedRemainingMs: 0,
        startedAt: t,
        pausedAccumMs: 0,
        pausedAt: null
      };
      return { ok: true, reason: 'started', state: snapshot() };
    },
    pause() {
      if (!session || session.paused) return snapshot();
      session.pausedRemainingMs = Math.max(0, session.endsAt - now());
      session.paused = true;
      session.pausedAt = now();
      return snapshot();
    },
    resume() {
      if (!session || !session.paused) return snapshot();
      session.endsAt = now() + session.pausedRemainingMs;
      session.paused = false;
      session.pausedAt = null;
      return snapshot();
    },
    /** @returns {{ ended: boolean, completed: boolean, mode: string, elapsedSec: number, recordMinutes: number }} */
    endQuietly() {
      if (!session) return { ended: false, completed: false, mode: 'sit', elapsedSec: 0, recordMinutes: 0 };
      const elapsed = elapsedSec();
      const mode = session.mode;
      session = null;
      const recordMinutes = elapsed >= MENU_BAR_QUIET_END_MIN_RECORD_SEC ? Math.floor(elapsed / 60) : 0;
      return { ended: true, completed: false, mode, elapsedSec: elapsed, recordMinutes };
    },
    /** Call periodically; completes when the deadline passed (not while paused). */
    tick() {
      if (!session || session.paused) return null;
      if (remainingMs() > 0) return null;
      const mode = session.mode;
      const minutes = session.totalSec / 60;
      session = null;
      return { ended: true, completed: true, mode, elapsedSec: minutes * 60, recordMinutes: minutes };
    }
  };
}

/**
 * Detect an in-window practice already running, so a Menu Bar start never
 * clobbers it. Uses the debug/e2e handles main.js already exposes on window.
 * @param {any} win
 */
export function isForegroundPracticeBusy(win) {
  if (!win) return false;
  try {
    if (win.__arrivalPractice?.isOpen?.() === true) return true;
    if (win.__microRitualUI?.isOpen?.() === true) return true;
    if (win.__ritualFlowUI?.isOpen?.() === true) return true;
    if (win.__sessionUiGate?.completionPending === true) return true;
    if (win.__recoverResetPractice?.isOpen?.() === true) return true;
    if (win.__guidedMeditation?.isOpen?.() === true) return true;
    const doc = win.document;
    if (doc?.querySelector?.('[data-focusing="1"]')) return true;
  } catch {
    return false;
  }
  return false;
}

/**
 * Write a finished background practice into the single existing ledger.
 * @param {any} win
 * @param {number} minutes
 * @param {string} mode
 */
export function recordBackgroundPracticeInLedger(win, minutes, mode) {
  const m = Number(minutes);
  if (!Number.isFinite(m) || m <= 0) return false;
  const daily = win?.__dailyCompletionStore;
  if (!daily || typeof daily.recordCompletion !== 'function') return false;
  const entry = daily.recordCompletion(m);
  if (!entry) return false;
  try {
    win.__practiceDaysStore?.markToday?.(m);
  } catch {
    /* practice days are secondary */
  }
  void mode;
  return true;
}

/**
 * @param {{
 *   win?: any,
 *   shell?: any,
 *   now?: () => number,
 *   setIntervalFn?: Function,
 *   clearIntervalFn?: Function,
 *   tickMs?: number
 * }} [options]
 */
export function attachMenuBarBackgroundPracticeBridge(options = {}) {
  const win = options.win ?? globalThis;
  const shell = options.shell ?? win?.desktopShell?.menuBarPractice;
  if (!shell || typeof shell.onCommand !== 'function') return () => {};

  const timer = createMenuBarBackgroundPracticeTimer({ now: options.now });
  const setIntervalFn = options.setIntervalFn ?? ((fn, ms) => win.setInterval(fn, ms));
  const clearIntervalFn = options.clearIntervalFn ?? ((id) => win.clearInterval(id));
  let intervalId = null;
  let lastReportedMute = null;
  const unsubs = [];

  function report(extra = {}) {
    try {
      void shell.reportState?.(timer.snapshot(extra));
    } catch {
      /* ignore */
    }
  }

  function stopTicking() {
    if (intervalId != null) {
      clearIntervalFn(intervalId);
      intervalId = null;
    }
  }

  function finish(result) {
    if (!result) return;
    stopTicking();
    if (result.recordMinutes > 0) {
      recordBackgroundPracticeInLedger(win, result.recordMinutes, result.mode);
    }
    report({ reason: result.completed ? 'completed' : 'ended-quietly' });
  }

  function tick() {
    const done = timer.tick();
    if (done) {
      finish(done);
      return;
    }
    if (timer.isActive()) report();
    else stopTicking();
  }

  function startTicking() {
    if (intervalId != null) return;
    intervalId = setIntervalFn(tick, options.tickMs ?? 1000);
  }

  function handleCommand(command) {
    const type = command && typeof command === 'object' ? command.type : null;
    if (type === 'start') {
      if (timer.isActive()) {
        report({ reason: 'already-active' });
        return;
      }
      if (isForegroundPracticeBusy(win)) {
        report({ busy: true, reason: 'foreground-busy' });
        return;
      }
      const res = timer.start(command.mode, command.durationMinutes);
      if (res.ok) startTicking();
      report({ reason: res.reason });
      return;
    }
    if (!timer.isActive()) {
      report();
      return;
    }
    if (type === 'pause') {
      timer.pause();
      report();
    } else if (type === 'resume') {
      timer.resume();
      report();
    } else if (type === 'end-quietly') {
      finish(timer.endQuietly());
    }
  }

  function reportMute(force = false) {
    const muted = isOfficeGlobalMuteEnabled() === true;
    if (!force && muted === lastReportedMute) return;
    lastReportedMute = muted;
    try {
      void shell.reportMute?.(muted);
    } catch {
      /* ignore */
    }
  }

  unsubs.push(shell.onCommand((command) => {
    try {
      handleCommand(command);
    } catch {
      /* never throw into IPC */
    }
  }));

  if (typeof shell.onMuteChanged === 'function') {
    unsubs.push(shell.onMuteChanged((payload) => {
      try {
        setOfficeGlobalMuteEnabled(payload?.muted === true);
      } catch {
        /* ignore */
      }
      reportMute(false);
    }));
  }

  unsubs.push(subscribeYinSpeaksWithYouChange(() => reportMute(false)));

  try {
    void shell.ready?.();
  } catch {
    /* ignore */
  }
  reportMute(true);
  report();

  return () => {
    stopTicking();
    for (const u of unsubs) {
      try {
        if (typeof u === 'function') u();
      } catch {
        /* ignore */
      }
    }
  };
}
