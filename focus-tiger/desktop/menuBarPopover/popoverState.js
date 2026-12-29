/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { normalizePopoverLocale } from './popoverCopy.js';

export const MENU_BAR_DURATION_OPTIONS = Object.freeze([2, 3, 5, 10]);
export const DEFAULT_MENU_BAR_DURATION = 3;
export const MENU_BAR_ACTIONS = Object.freeze(['sit', 'breathing', 'grounding', 'confide']);

/**
 * @param {unknown} value
 * @returns {2 | 3 | 5 | 10}
 */
export function normalizeMenuBarDuration(value) {
  const n = Number(value);
  if (MENU_BAR_DURATION_OPTIONS.includes(n)) return /** @type {2 | 3 | 5 | 10} */ (n);
  return DEFAULT_MENU_BAR_DURATION;
}

/**
 * @param {unknown} action
 * @returns {'sit' | 'breathing' | 'grounding' | 'confide' | null}
 */
export function normalizeMenuBarAction(action) {
  const key = String(action || '').trim().toLowerCase();
  if (MENU_BAR_ACTIONS.includes(key)) {
    return /** @type {'sit' | 'breathing' | 'grounding' | 'confide'} */ (key);
  }
  return null;
}

/**
 * Map a 2x2 grid action to the canonical samatia:// deep link (T149-K1 contract).
 *
 * @param {unknown} action
 * @param {unknown} [durationMinutes]
 * @returns {string | null}
 */
export function buildMenuBarActionDeepLink(action, durationMinutes = DEFAULT_MENU_BAR_DURATION) {
  const kind = normalizeMenuBarAction(action);
  if (!kind) return null;
  const minutes = normalizeMenuBarDuration(durationMinutes);
  if (kind === 'sit') return `samatia://practice?start=sit&minutes=${minutes}`;
  if (kind === 'breathing') return `samatia://practice?start=breathing&minutes=${minutes}`;
  if (kind === 'grounding') return 'samatia://practice?start=grounding';
  return 'samatia://practice?start=confide';
}

/**
 * Format remaining seconds as MM:SS.
 *
 * @param {unknown} remainingSec
 * @returns {string}
 */
export function formatCountdown(remainingSec) {
  const safe = Number.isFinite(Number(remainingSec)) ? Math.max(0, Math.floor(Number(remainingSec))) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Normalize an incoming session snapshot for T148-K2 background runner integration.
 *
 * @param {any} raw
 */
function normalizeSession(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = normalizeMenuBarAction(raw.kind) ?? 'sit';
  const totalSec = Number.isFinite(Number(raw.totalSec))
    ? Math.max(0, Math.floor(Number(raw.totalSec)))
    : DEFAULT_MENU_BAR_DURATION * 60;
  const remainingSec = Number.isFinite(Number(raw.remainingSec))
    ? Math.max(0, Math.floor(Number(raw.remainingSec)))
    : totalSec;
  return {
    kind,
    label: typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : null,
    remainingSec,
    totalSec,
    paused: Boolean(raw.paused),
    startedAt: Number.isFinite(Number(raw.startedAt)) ? Number(raw.startedAt) : null
  };
}

/**
 * Clean state controller contract for the Menu Bar Popover.
 * T148-K1 owns shell state, duration pill, mute sync, and active-session view;
 * T148-K2 plugs background timers and single-ledger recording into setSessionState / subscribe.
 *
 * @param {{
 *   locale?: string,
 *   durationMinutes?: number,
 *   muted?: boolean,
 *   session?: { kind?: string, label?: string | null, remainingSec?: number, totalSec?: number, paused?: boolean, startedAt?: number | null } | null
 * }} [initial]
 */
export function createMenuBarPopoverStateController(initial = {}) {
  const initialSession = normalizeSession(initial.session);
  let state = {
    mode: initialSession ? 'active' : 'idle',
    locale: normalizePopoverLocale(initial.locale),
    durationMinutes: normalizeMenuBarDuration(initial.durationMinutes),
    muted: Boolean(initial.muted),
    session: initialSession
  };

  /** @type {Set<(snapshot: typeof state) => void>} */
  const listeners = new Set();

  function snapshot() {
    return {
      mode: state.mode,
      locale: state.locale,
      durationMinutes: state.durationMinutes,
      muted: state.muted,
      session: state.session ? { ...state.session } : null
    };
  }

  function emit() {
    const snap = snapshot();
    for (const fn of listeners) {
      try {
        fn(snap);
      } catch {
        /* listener fault isolated */
      }
    }
    return snap;
  }

  return {
    getState: snapshot,
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setLocale(locale) {
      const next = normalizePopoverLocale(locale);
      if (next === state.locale) return snapshot();
      state = { ...state, locale: next };
      return emit();
    },
    setDurationMinutes(minutes) {
      const next = normalizeMenuBarDuration(minutes);
      if (next === state.durationMinutes) return snapshot();
      state = { ...state, durationMinutes: next };
      return emit();
    },
    cycleDurationMinutes() {
      const idx = MENU_BAR_DURATION_OPTIONS.indexOf(state.durationMinutes);
      const next = MENU_BAR_DURATION_OPTIONS[(idx + 1) % MENU_BAR_DURATION_OPTIONS.length];
      state = { ...state, durationMinutes: next };
      return emit();
    },
    setMuted(muted) {
      const next = Boolean(muted);
      if (next === state.muted) return snapshot();
      state = { ...state, muted: next };
      return emit();
    },
    toggleMuted() {
      state = { ...state, muted: !state.muted };
      return emit();
    },
    setSessionState(sessionOrNull) {
      const nextSession = normalizeSession(sessionOrNull);
      state = {
        ...state,
        mode: nextSession ? 'active' : 'idle',
        session: nextSession
      };
      return emit();
    },
    pauseSession() {
      if (!state.session || state.session.paused) return snapshot();
      state = {
        ...state,
        session: { ...state.session, paused: true }
      };
      return emit();
    },
    resumeSession() {
      if (!state.session || !state.session.paused) return snapshot();
      state = {
        ...state,
        session: { ...state.session, paused: false }
      };
      return emit();
    },
    togglePauseSession() {
      if (!state.session) return snapshot();
      state = {
        ...state,
        session: { ...state.session, paused: !state.session.paused }
      };
      return emit();
    },
    endSessionQuietly() {
      if (!state.session && state.mode === 'idle') return snapshot();
      state = {
        ...state,
        mode: 'idle',
        session: null
      };
      return emit();
    }
  };
}
