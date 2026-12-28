/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Cold-start Why Samatia cover: Yin speaks the English brand line
 * "What Makes Us Human Is Still Within Us." while the cover is on screen
 * (PO Armstrong 2026-12-21).
 *
 * - Uses the existing Electron macOS System TTS bridge (speakSystemTts), so the
 *   existing yinLipSyncController (subscribed to the bridge status/range) moves
 *   Yin's mouth automatically. No web-speech fallback: on web / non-macOS the
 *   product bridge is absent and this stays silent.
 * - Independent of the default-off "Voice announcements" switch (same as
 *   Confide reply speech): this line must be spoken.
 * - Never throws and never logs.
 */

import {
  getActiveSystemTtsUtteranceId,
  getSystemTtsBridge,
  mapLocaleToTtsLocale,
  speakSystemTts,
  stopSystemTts,
  subscribeSystemTtsLifecycle
} from './systemTtsBridge.js';
import { isDesktopShellRuntime } from './desktopShell.js';
import {
  resolveYinSpeechStorage,
  shouldAllowYinSpeech
} from './yinSpeaksWithYouPreference.js';

export const COLD_START_BRAND_LINE_EN = 'What Makes Us Human Is Still Within Us.';

/** @param {object} [globalObj] */
export function isColdStartBrandLineSpeechAvailable(globalObj = globalThis) {
  try {
    if (!isDesktopShellRuntime(globalObj)) return false;
    const bridge = getSystemTtsBridge(globalObj);
    return Boolean(bridge && typeof bridge.speak === 'function');
  } catch {
    return false;
  }
}

/**
 * @param {{
 *   globalObj?: object,
 *   speak?: typeof speakSystemTts,
 *   stop?: typeof stopSystemTts,
 *   getText?: () => string
 * }} [options]
 */
export function createColdStartBrandLineSpeech(options = {}) {
  const globalObj = options.globalObj ?? globalThis;
  const speak = options.speak ?? speakSystemTts;
  const stop = options.stop ?? stopSystemTts;
  const getText = typeof options.getText === 'function' ? options.getText : null;
  // T139: silent while office global mute is on, before the cold-start voice
  // choice is picked, or after the user picked Silent.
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
   * (e.g. the home greeting or a Confide reply) is speaking by then.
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
      id = getActiveSystemTtsUtteranceId?.() ?? null;
    } catch {
      id = null;
    }
    // Injected speak stubs do not drive the bridge lifecycle: keep legacy behaviour.
    if (id == null || id === previousId) return;
    stillSpeaking = true;
    ownedUtteranceId = id;
    try {
      unsubscribeLifecycle = subscribeSystemTtsLifecycle((event) => {
        if (!event || event.utteranceId !== ownedUtteranceId) return;
        if (event.type === 'speaking') return;
        stillSpeaking = false;
        releaseLifecycle();
      });
    } catch {
      unsubscribeLifecycle = null;
    }
  }

  function dispatch(myToken) {
    if (myToken !== token) return;
    if (!speechAllowed()) return;
    let text = COLD_START_BRAND_LINE_EN;
    try {
      const shown = getText ? String(getText() || '').trim() : '';
      if (shown) text = shown;
    } catch {
      /* fall back to the English constant */
    }
    let previousId = null;
    try {
      previousId = getActiveSystemTtsUtteranceId?.() ?? null;
    } catch {
      previousId = null;
    }
    try {
      active = speak({ text, locale: mapLocaleToTtsLocale('en'), globalObj }) === true;
    } catch {
      active = false;
    }
    stillSpeaking = active;
    if (active) ownCurrentUtterance(previousId);
    else releaseLifecycle();
  }

  return {
    /** Cover became visible on the first automatic cold-start open. */
    start() {
      try {
        if (active) return;
        if (!speechAllowed()) return;
        if (!isColdStartBrandLineSpeechAvailable(globalObj)) return;
        token += 1;
        const myToken = token;
        const bridge = getSystemTtsBridge(globalObj);
        if (bridge && typeof bridge.getGate === 'function') {
          Promise.resolve()
            .then(() => bridge.getGate('en-US'))
            .then((gate) => {
              if (myToken !== token) return;
              if (gate && (gate.gatePassed === false || gate.ok === false)) return;
              dispatch(myToken);
            })
            .catch(() => {
              if (myToken === token) dispatch(myToken);
            });
          return;
        }
        dispatch(myToken);
      } catch {
        /* silent */
      }
    },
    /** Skip / Continue / close / yield while the cover line may be speaking. */
    stop: stopIfActive,
    isActive() {
      return active;
    }
  };
}
