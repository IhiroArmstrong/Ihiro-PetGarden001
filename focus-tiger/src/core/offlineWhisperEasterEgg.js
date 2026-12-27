/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T131 · Offline / airplane-mode whisper easter egg.
 *
 * When the device is offline (navigator.onLine === false) and local neural
 * speech or a Local AI reply is spoken for the first time in this session,
 * Yin whispers one quiet line once the current utterance has finished:
 *   EN  No signal needed here.
 *   JA  圏外でも、ここは開いています。
 *   ZH  无需连网，这里始终安静开着。
 *
 * Guardrails:
 * - Session-only in-memory dedupe (no localStorage key, nothing persisted).
 * - Never interrupts: the whisper waits for the renderer's speech lifecycle
 *   to report the triggering utterance as 'done' and for no other utterance
 *   to be active. If the line was stopped / superseded / errored, the whisper
 *   is deferred to the next line that finishes naturally.
 * - Reuses the existing renderer speech dispatch (systemTtsBridge.speakSystemTts)
 *   and never touches desktop/systemTts/*.
 * - ZH stays text-only, matching the Yin scene speech policy (no native ZH
 *   voice in the first pack), so the egg is consumed silently for ZH.
 * - Observes speech passively through subscribeSystemTtsLifecycle; it never
 *   wraps or replaces speak/stop.
 */

import {
  getActiveSystemTtsUtteranceId,
  mapLocaleToTtsLocale,
  speakSystemTts,
  subscribeSystemTtsLifecycle
} from './systemTtsBridge.js';
import { getLocale } from '../locales/i18n.js';

export const OFFLINE_WHISPER_LINES = Object.freeze({
  en: 'No signal needed here.',
  ja: '圏外でも、ここは開いています。',
  zh: '无需连网，这里始终安静开着。'
});

/** Gentle beat between the finished line and the whisper. */
export const OFFLINE_WHISPER_DELAY_MS = 600;

/**
 * @param {string | null | undefined} locale
 * @returns {'en' | 'ja' | 'zh'}
 */
export function normalizeOfflineWhisperLocale(locale) {
  const id = String(locale || 'en').trim().toLowerCase();
  if (id === 'zh' || id.startsWith('zh-') || id.startsWith('zh_')) return 'zh';
  if (id === 'ja' || id.startsWith('ja-') || id.startsWith('ja_')) return 'ja';
  return 'en';
}

/**
 * @param {string | null | undefined} locale
 * @returns {string}
 */
export function offlineWhisperLineForLocale(locale) {
  return OFFLINE_WHISPER_LINES[normalizeOfflineWhisperLocale(locale)];
}

/**
 * Graceful offline check: only an explicit `onLine === false` counts.
 * @param {object} [globalObj]
 * @returns {boolean}
 */
export function isNavigatorOffline(globalObj = globalThis) {
  try {
    const nav = globalObj && typeof globalObj === 'object' ? globalObj.navigator : undefined;
    if (!nav && typeof navigator !== 'undefined') return navigator.onLine === false;
    return Boolean(nav) && nav.onLine === false;
  } catch {
    return false;
  }
}

function readLocaleSafe() {
  try {
    return getLocale() || 'en';
  } catch {
    return 'en';
  }
}

/**
 * @param {{
 *   globalObj?: object,
 *   isOffline?: () => boolean,
 *   getLocale?: () => string,
 *   speak?: (payload: object) => boolean,
 *   subscribe?: (listener: (event: object) => void) => () => void,
 *   getActiveUtteranceId?: () => number | null,
 *   setTimer?: (fn: () => void, ms: number) => unknown,
 *   clearTimer?: (id: unknown) => void,
 *   delayMs?: number
 * }} [options]
 */
export function createOfflineWhisperEasterEgg(options = {}) {
  const globalObj = options.globalObj ?? globalThis;
  const isOffline =
    typeof options.isOffline === 'function'
      ? options.isOffline
      : () => isNavigatorOffline(globalObj);
  const localeOf = typeof options.getLocale === 'function' ? options.getLocale : readLocaleSafe;
  const speak = typeof options.speak === 'function' ? options.speak : speakSystemTts;
  const subscribe =
    typeof options.subscribe === 'function' ? options.subscribe : subscribeSystemTtsLifecycle;
  const activeIdOf =
    typeof options.getActiveUtteranceId === 'function'
      ? options.getActiveUtteranceId
      : getActiveSystemTtsUtteranceId;
  const scheduleTimer =
    typeof options.setTimer === 'function' ? options.setTimer : (fn, ms) => setTimeout(fn, ms);
  const cancelTimer =
    typeof options.clearTimer === 'function' ? options.clearTimer : (id) => clearTimeout(id);
  const delayMs =
    typeof options.delayMs === 'number' ? Math.max(0, options.delayMs) : OFFLINE_WHISPER_DELAY_MS;

  let whispered = false;
  let pending = false;
  let whisperUtteranceId = null;
  let dispatchingWhisper = false;
  let timerId = null;
  let unsubscribe = null;

  function clearPendingTimer() {
    if (timerId == null) return;
    const id = timerId;
    timerId = null;
    try {
      cancelTimer(id);
    } catch {
      /* silent */
    }
  }

  function activeId() {
    try {
      return activeIdOf() ?? null;
    } catch {
      return null;
    }
  }

  function deliver() {
    timerId = null;
    if (whispered || !pending) return;
    if (activeId() != null) return; // something started again: wait for its end
    let offline = false;
    try {
      offline = isOffline() === true;
    } catch {
      offline = false;
    }
    if (!offline) {
      pending = false;
      return;
    }
    let locale = 'en';
    try {
      locale = localeOf() || 'en';
    } catch {
      locale = 'en';
    }
    const lang = normalizeOfflineWhisperLocale(locale);
    if (lang === 'zh') {
      // text-only locale: consume quietly, never force an EN voice
      pending = false;
      whispered = true;
      return;
    }
    let spoke = false;
    dispatchingWhisper = true;
    try {
      spoke =
        speak({
          text: OFFLINE_WHISPER_LINES[lang],
          locale: mapLocaleToTtsLocale(lang),
          globalObj
        }) === true;
    } catch {
      spoke = false;
    } finally {
      dispatchingWhisper = false;
    }
    // If no voice could speak it, keep the egg for the next finished line.
    pending = !spoke;
    whispered = spoke;
  }

  // Self-heal: a lifecycle reset elsewhere (tests) may drop our listener while
  // we still believe we are installed. Re-subscribing is harmless otherwise.
  function ensureSubscribed() {
    if (!unsubscribe) return;
    try {
      unsubscribe();
    } catch {
      /* silent */
    }
    unsubscribe = null;
    try {
      unsubscribe = subscribe(onLifecycle) || (() => {});
    } catch {
      unsubscribe = null;
    }
  }

  function onLifecycle(event) {
    if (!event || whispered) return;
    if (dispatchingWhisper) {
      if (event.type === 'speaking') whisperUtteranceId = event.utteranceId;
      return;
    }
    if (whisperUtteranceId != null && event.utteranceId === whisperUtteranceId) return;

    if (event.type === 'speaking') {
      clearPendingTimer();
      let offline = false;
      try {
        offline = isOffline() === true;
      } catch {
        offline = false;
      }
      if (offline) pending = true;
      return;
    }
    if (event.type === 'done') {
      if (!pending) return;
      clearPendingTimer();
      timerId = scheduleTimer(deliver, delayMs);
    }
    // 'stopped' / 'error': keep pending; the whisper waits for a natural end.
  }

  return {
    install() {
      if (unsubscribe) {
        ensureSubscribed();
        return true;
      }
      try {
        unsubscribe = subscribe(onLifecycle) || (() => {});
      } catch {
        unsubscribe = null;
        return false;
      }
      return true;
    },
    uninstall() {
      clearPendingTimer();
      if (!unsubscribe) return;
      const off = unsubscribe;
      unsubscribe = null;
      try {
        off();
      } catch {
        /* silent */
      }
    },
    /** Test helper: forget the session dedupe and any pending whisper. */
    reset() {
      clearPendingTimer();
      whispered = false;
      pending = false;
      whisperUtteranceId = null;
    },
    hasWhispered() {
      return whispered;
    },
    isPending() {
      return pending;
    },
    isInstalled() {
      return unsubscribe != null;
    }
  };
}

/** Session singleton (module memory only). */
export const offlineWhisperEasterEgg = createOfflineWhisperEasterEgg();

/**
 * Idempotently start observing speech for the offline whisper.
 * @returns {boolean}
 */
export function installOfflineWhisperEasterEgg() {
  return offlineWhisperEasterEgg.install();
}

export function resetOfflineWhisperEasterEggForTests() {
  offlineWhisperEasterEgg.reset();
}
