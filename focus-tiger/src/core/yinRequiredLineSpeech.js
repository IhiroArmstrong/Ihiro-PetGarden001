/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Lines Yin must speak aloud when they appear on screen (PO Armstrong
 * 2026-12-21): the home Yin greeting banner (four tiers, including the
 * return-after-gap welcome) — same contract as the cold-start brand line.
 *
 * - Electron macOS System TTS bridge only (speakSystemTts), so the existing
 *   yinLipSyncController moves Yin's mouth. No web-speech fallback: web /
 *   non-desktop stays silent.
 * - Independent of the default-off "Voice announcements" switch.
 * - Speaks the on-screen text in the current UI locale.
 * - stop() only stops speech this controller started, so leaving the screen
 *   never cuts off another line (e.g. a Confide reply).
 * - Never throws and never logs.
 */

import * as systemTtsBridge from './systemTtsBridge.js';
import { isDesktopShellRuntime } from './desktopShell.js';
import { getLocale } from '../locales/i18n.js';
import {
  resolveYinSpeechStorage,
  shouldAllowYinSpeech
} from './yinSpeaksWithYouPreference.js';

// Called through the module namespace (same single dispatch point as the brand
// line: newest request wins, lip sync follows the bridge).
const speakLine = systemTtsBridge.speakSystemTts;
const stopLine = systemTtsBridge.stopSystemTts;

/** @param {object} [globalObj] */
export function isYinRequiredLineSpeechAvailable(globalObj = globalThis) {
  try {
    if (!isDesktopShellRuntime(globalObj)) return false;
    const bridge = systemTtsBridge.getSystemTtsBridge(globalObj);
    return Boolean(bridge && typeof bridge.speak === 'function');
  } catch {
    return false;
  }
}

function currentLocale() {
  try {
    return getLocale() || 'en';
  } catch {
    return 'en';
  }
}

/**
 * @param {{
 *   globalObj?: object,
 *   speak?: (p: object) => boolean,
 *   stop?: (g?: object) => unknown,
 *   getLocale?: () => string,
 *   storage?: Storage | null
 * }} [options]
 */
export function createYinRequiredLineSpeech(options = {}) {
  const globalObj = options.globalObj ?? globalThis;
  const speak = options.speak ?? speakLine;
  const stop = options.stop ?? stopLine;
  const localeOf = typeof options.getLocale === 'function' ? options.getLocale : currentLocale;
  // T139 office global mute / cold-start choice gate (read live on every call).
  const speechAllowed = () => {
    try {
      return shouldAllowYinSpeech(resolveYinSpeechStorage(options.storage, options.globalObj));
    } catch {
      return true;
    }
  };

  /** Bumped on every stop / new start so a late gate result cannot speak. */
  let token = 0;
  let active = false;

  function stopIfActive() {
    token += 1;
    if (!active) {
      releaseLifecycle();
      return;
    }
    releaseLifecycle();
    active = false;
    const wasSpeaking = stillSpeaking;
    stillSpeaking = false;
    // The line already finished or was superseded: do not cut off other speech.
    if (!wasSpeaking) return;
    try {
      stop(globalObj);
    } catch {
      /* silent */
    }
  }

  /**
   * Track the utterance this controller dispatched. Once it ends — naturally
   * (done / error) or because a newer line took over (stopped) — a later
   * stop() must not call stopSystemTts, which would cut off whatever other line
   * (e.g. a Confide reply) is speaking by then.
   */
  let ownedUtteranceId = null;
  /** True while the owned utterance has not ended (natural end or superseded). */
  let stillSpeaking = false;
  let unsubscribeLifecycle = null;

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

  function ownCurrentUtterance(previousId) {
    releaseLifecycle();
    let id = null;
    try {
      id = systemTtsBridge.getActiveSystemTtsUtteranceId?.() ?? null;
    } catch {
      id = null;
    }
    // Injected speak stubs do not drive the bridge lifecycle: keep legacy behaviour.
    if (id == null || id === previousId) return;
    stillSpeaking = true;
    ownedUtteranceId = id;
    try {
      unsubscribeLifecycle = systemTtsBridge.subscribeSystemTtsLifecycle((event) => {
        if (!event || event.utteranceId !== ownedUtteranceId) return;
        if (event.type === 'speaking') return;
        stillSpeaking = false;
        releaseLifecycle();
      });
    } catch {
      unsubscribeLifecycle = null;
    }
  }

  function dispatch(myToken, text) {
    if (myToken !== token) return;
    if (!speechAllowed()) return;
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
    try {
      active =
        speak({ text, locale: systemTtsBridge.mapLocaleToTtsLocale(locale), globalObj }) === true;
    } catch {
      active = false;
    }
    stillSpeaking = active;
    if (active) ownCurrentUtterance(previousId);
    else releaseLifecycle();
  }

  return {
    /** @param {string} text on-screen sentence */
    start(text) {
      try {
        const body = String(text || '').trim();
        if (!body) return;
        if (!speechAllowed()) return;
        if (!isYinRequiredLineSpeechAvailable(globalObj)) return;
        token += 1;
        const myToken = token;
        const bridge = systemTtsBridge.getSystemTtsBridge(globalObj);
        if (bridge && typeof bridge.getGate === 'function') {
          let locale = 'en';
          try {
            locale = localeOf() || 'en';
          } catch {
            locale = 'en';
          }
          Promise.resolve()
            .then(() => bridge.getGate(systemTtsBridge.mapLocaleToTtsLocale(locale)))
            .then((gate) => {
              if (myToken !== token) return;
              if (gate && (gate.gatePassed === false || gate.ok === false)) return;
              dispatch(myToken, body);
            })
            .catch(() => {
              if (myToken === token) dispatch(myToken, body);
            });
          return;
        }
        dispatch(myToken, body);
      } catch {
        /* silent */
      }
    },
    /** The spoken screen went away (hidden / dismissed / closed). */
    stop: stopIfActive,
    isActive() {
      return active;
    }
  };
}
