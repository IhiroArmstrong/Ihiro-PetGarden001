/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T127 companion scene speech helper (Sit with a Question, session settling /
 * gentle rising, and K2 scenes).
 *
 * Guardrails (Brief T127 §5 + PO 2026-12-27 2=A):
 * - Gated by "Yin speaks with you" (default ON, persisted locally).
 * - Electron desktop System TTS bridge only (lip-sync follows bridge lifecycle);
 *   web / non-desktop stays completely silent and never throws.
 * - EN & JA speak aloud; ZH stays text-only until a native Chinese voice exists
 *   so we never force an English voice onto Chinese copy.
 * - Supports single-line playback and sequential playback with a gentle pause
 *   (e.g. Sit with a Question intro -> ~750ms pause -> question).
 * - Owns only utterances it dispatched: stop() never cuts off an unrelated line
 *   such as a Confide reply, and turning the preference OFF immediately stops
 *   any active or paused sequence.
 */

import * as systemTtsBridge from './systemTtsBridge.js';
import { isDesktopShellRuntime } from './desktopShell.js';
import { getLocale, t } from '../locales/i18n.js';
import {
  isYinSpeaksWithYouEnabled,
  resolveYinSpeechStorage,
  shouldAllowYinSpeech,
  subscribeYinSpeaksWithYouChange
} from './yinSpeaksWithYouPreference.js';
import { installOfflineWhisperEasterEgg } from './offlineWhisperEasterEgg.js';

// T131: passively observe speech lifecycle for the offline whisper easter egg.
// Idempotent, never throws, and does not change this helper's own playback.
try {
  installOfflineWhisperEasterEgg();
} catch {
  /* silent */
}

const speakLine = systemTtsBridge.speakSystemTts;
const stopLine = systemTtsBridge.stopSystemTts;

export const DEFAULT_YIN_SCENE_PAUSE_MS = 750;

/**
 * Whether Yin's scene voice should speak aloud in the given UI locale.
 * EN and JA speak; ZH is text-only (no native ZH TTS voice in first pack).
 *
 * @param {string | null | undefined} locale
 * @returns {boolean}
 */
export function isLocaleSupportedForYinSceneSpeech(locale) {
  const id = String(locale || 'en').trim().toLowerCase();
  if (!id) return true;
  if (id === 'zh' || id.startsWith('zh-') || id.startsWith('zh_')) return false;
  return true;
}

/**
 * @param {object} [globalObj]
 * @returns {boolean}
 */
export function isYinSceneSpeechAvailable(globalObj = globalThis) {
  try {
    if (!isDesktopShellRuntime(globalObj)) return false;
    const bridge = systemTtsBridge.getSystemTtsBridge(globalObj);
    return Boolean(bridge && typeof bridge.speak === 'function');
  } catch {
    return false;
  }
}

function readCurrentLocale() {
  try {
    return getLocale() || 'en';
  } catch {
    return 'en';
  }
}

/**
 * @param {{
 *   globalObj?: object,
 *   storage?: Storage | null,
 *   speak?: (payload: object) => boolean,
 *   stop?: (g?: object) => unknown,
 *   getLocale?: () => string,
 *   isEnabled?: () => boolean,
 *   setTimer?: (fn: () => void, ms: number) => unknown,
 *   clearTimer?: (id: unknown) => void
 * }} [options]
 */
export function createYinSceneLineSpeech(options = {}) {
  const globalObj = options.globalObj ?? globalThis;
  const speak = options.speak ?? speakLine;
  const stop = options.stop ?? stopLine;
  const localeOf =
    typeof options.getLocale === 'function' ? options.getLocale : readCurrentLocale;
  const checkEnabled =
    typeof options.isEnabled === 'function'
      ? options.isEnabled
      : () => isYinSpeaksWithYouEnabled(options.storage);
  const scheduleTimer =
    typeof options.setTimer === 'function'
      ? options.setTimer
      : (fn, ms) => setTimeout(fn, ms);
  const cancelTimer =
    typeof options.clearTimer === 'function'
      ? options.clearTimer
      : (id) => clearTimeout(id);

  let token = 0;
  let active = false;
  let stillSpeaking = false;
  let ownedUtteranceId = null;
  let unsubscribeLifecycle = null;
  let pauseTimerId = null;

  function clearPauseTimer() {
    if (pauseTimerId != null) {
      const id = pauseTimerId;
      pauseTimerId = null;
      try {
        cancelTimer(id);
      } catch {
        /* silent */
      }
    }
  }

  function releaseLifecycle() {
    ownedUtteranceId = null;
    if (unsubscribeLifecycle) {
      const off = unsubscribeLifecycle;
      unsubscribeLifecycle = null;
      try {
        off();
      } catch {
        /* silent */
      }
    }
  }

  function stopIfActive() {
    token += 1;
    clearPauseTimer();
    if (!active) {
      releaseLifecycle();
      return;
    }
    releaseLifecycle();
    active = false;
    const wasSpeaking = stillSpeaking;
    stillSpeaking = false;
    if (!wasSpeaking) return;
    try {
      stop(globalObj);
    } catch {
      /* silent */
    }
  }

  const unsubPref = subscribeYinSpeaksWithYouChange((enabled) => {
    if (!enabled) stopIfActive();
  });

  function ownCurrentUtterance(previousId, onDone) {
    releaseLifecycle();
    let id = null;
    try {
      id = systemTtsBridge.getActiveSystemTtsUtteranceId?.() ?? null;
    } catch {
      id = null;
    }
    if (id == null || id === previousId) return false;
    stillSpeaking = true;
    ownedUtteranceId = id;
    try {
      unsubscribeLifecycle = systemTtsBridge.subscribeSystemTtsLifecycle((event) => {
        if (!event || event.utteranceId !== ownedUtteranceId) return;
        if (event.type === 'speaking') return;
        stillSpeaking = false;
        releaseLifecycle();
        if (event.type === 'done' && typeof onDone === 'function') {
          onDone();
        } else {
          active = false;
        }
      });
      return true;
    } catch {
      unsubscribeLifecycle = null;
      return false;
    }
  }

  function canSpeakNow() {
    // T139: office global mute / cold-start choice gate applies even when a
    // caller injects its own isEnabled().
    try {
      if (!shouldAllowYinSpeech(resolveYinSpeechStorage(options.storage, options.globalObj))) {
        return false;
      }
    } catch {
      /* never throw from a speech gate */
    }
    if (!checkEnabled()) return false;
    if (!isYinSceneSpeechAvailable(globalObj)) return false;
    let locale = 'en';
    try {
      locale = localeOf() || 'en';
    } catch {
      locale = 'en';
    }
    return isLocaleSupportedForYinSceneSpeech(locale);
  }

  /**
   * @param {number} myToken
   * @param {string[]} lines
   * @param {number} index
   * @param {number} pauseMs
   */
  function dispatchStep(myToken, lines, index, pauseMs) {
    if (myToken !== token) return false;
    if (!canSpeakNow()) {
      active = false;
      stillSpeaking = false;
      return false;
    }
    const text = lines[index];
    if (!text) {
      active = false;
      stillSpeaking = false;
      return false;
    }

    let locale = 'en';
    try {
      locale = localeOf() || 'en';
    } catch {
      locale = 'en';
    }

    let previousId = null;
    try {
      previousId = systemTtsBridge.getActiveSystemTtsUtteranceId?.() ?? null;
    } catch {
      previousId = null;
    }

    let finishedHandled = false;
    const handleStepDone = () => {
      if (finishedHandled || myToken !== token) return;
      finishedHandled = true;
      stillSpeaking = false;
      const nextIndex = index + 1;
      if (nextIndex >= lines.length) {
        active = false;
        releaseLifecycle();
        return;
      }
      if (!canSpeakNow()) {
        active = false;
        releaseLifecycle();
        return;
      }
      const delay = Math.max(0, Number(pauseMs) || 0);
      if (delay <= 0) {
        dispatchStep(myToken, lines, nextIndex, pauseMs);
        return;
      }
      pauseTimerId = scheduleTimer(() => {
        pauseTimerId = null;
        if (myToken !== token) return;
        dispatchStep(myToken, lines, nextIndex, pauseMs);
      }, delay);
    };

    let spoke = false;
    try {
      spoke =
        speak({
          text,
          locale: systemTtsBridge.mapLocaleToTtsLocale(locale),
          globalObj,
          onFinished: handleStepDone
        }) === true;
    } catch {
      spoke = false;
    }

    active = spoke;
    stillSpeaking = spoke;
    if (spoke) {
      ownCurrentUtterance(previousId, handleStepDone);
    } else {
      releaseLifecycle();
    }
    return spoke;
  }

  /**
   * @param {string[]} rawLines
   * @param {{ pauseMs?: number }} [opts]
   * @returns {boolean}
   */
  function startSequence(rawLines, opts = {}) {
    try {
      const lines = (Array.isArray(rawLines) ? rawLines : [rawLines])
        .map((item) => String(item || '').trim())
        .filter(Boolean);
      if (lines.length === 0) return false;
      if (!canSpeakNow()) return false;

      clearPauseTimer();
      releaseLifecycle();
      token += 1;
      const myToken = token;
      const pauseMs =
        typeof opts.pauseMs === 'number' ? opts.pauseMs : DEFAULT_YIN_SCENE_PAUSE_MS;

      const bridge = systemTtsBridge.getSystemTtsBridge(globalObj);
      if (bridge && typeof bridge.getGate === 'function') {
        let locale = 'en';
        try {
          locale = localeOf() || 'en';
        } catch {
          locale = 'en';
        }
        active = true;
        Promise.resolve()
          .then(() => bridge.getGate(systemTtsBridge.mapLocaleToTtsLocale(locale)))
          .then((gate) => {
            if (myToken !== token) return;
            if (gate && (gate.gatePassed === false || gate.ok === false)) {
              active = false;
              return;
            }
            dispatchStep(myToken, lines, 0, pauseMs);
          })
          .catch(() => {
            if (myToken === token) dispatchStep(myToken, lines, 0, pauseMs);
          });
        return true;
      }

      return dispatchStep(myToken, lines, 0, pauseMs);
    } catch {
      return false;
    }
  }

  return {
    /** @param {string} text */
    start(text) {
      return startSequence([text], { pauseMs: 0 });
    },
    startSequence,
    stop: stopIfActive,
    destroy() {
      stopIfActive();
      unsubPref();
    },
    isActive() {
      return active;
    }
  };
}

/**
 * Thin session-transition companion speech helper for main.js (T127-K1 Scene 3):
 * - Session start: one brief settling line from Yin ("Let your shoulders drop...").
 * - Session end: one gentle rising line AFTER the end bowl chime finishes.
 *
 * @param {{
 *   getText: (key: string) => string,
 *   speech?: ReturnType<typeof createYinSceneLineSpeech>,
 *   storage?: Storage | null,
 *   globalObj?: object
 * }} options
 */
export function createYinSessionTransitionSpeech(options) {
  const getText = options.getText;
  const speech =
    options.speech ??
    createYinSceneLineSpeech({
      storage: options.storage,
      globalObj: options.globalObj
    });

  return {
    speakSitSettle() {
      try {
        return speech.start(getText('YIN_SCENE_SIT_SETTLE'));
      } catch {
        return false;
      }
    },
    speakSitRise() {
      try {
        return speech.start(getText('YIN_SCENE_SIT_RISE'));
      } catch {
        return false;
      }
    },
    stop() {
      speech.stop();
    },
    destroy() {
      speech.destroy();
    }
  };
}

export const yinSessionTransitionSpeech = createYinSessionTransitionSpeech({
  getText: t
});
