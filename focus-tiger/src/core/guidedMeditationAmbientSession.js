/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { getLiveInAppNotificationService } from './inAppNotificationLiveService.js';
import { wireGuidedMedNewNotification } from './inAppNotificationWiring.js';

/**
 * @param {{ isAudiblePlaying?: () => boolean } | null | undefined} ctrl
 * @returns {boolean}
 */
export function shouldOfferGuidedMeditationMusic(ctrl) {
  if (!ctrl || typeof ctrl.isAudiblePlaying !== 'function') return true;
  return !ctrl.isAudiblePlaying();
}

/**
 * Same gesture as Sit: session + preferred track without persisting enabled:true.
 * @param {{
 *   startSession?: () => void,
 *   startSittingMusic?: (opts?: object) => Promise<void>
 * } | null | undefined} ctrl
 * @returns {Promise<boolean>} true when a start was attempted
 */
export async function startGuidedMeditationEphemeralMusic(ctrl) {
  if (!ctrl) return false;
  ctrl.startSession?.();
  if (typeof ctrl.startSittingMusic !== 'function') {
    // Nothing will play, and the caller is told "not started", so it will never
    // release this session. Undo the session we just opened.
    endSessionQuietly(ctrl);
    return false;
  }
  try {
    await ctrl.startSittingMusic({ force: true });
    return true;
  } catch {
    // Playback failed (offline / decode / blocked audio). The caller treats
    // false as "music never started" and skips the later release, so end the
    // session here instead of leaving it active in the background.
    endSessionQuietly(ctrl);
    return false;
  }
}

function endSessionQuietly(ctrl) {
  if (!ctrl || typeof ctrl.endSession !== 'function') return;
  try {
    ctrl.endSession();
  } catch {
    /* cleanup must never surface a raw audio error */
  }
}

/**
 * @param {boolean} ephemeralStarted
 * @param {{ endSession?: () => void } | null | undefined} ctrl
 */
export function endGuidedMeditationEphemeralMusic(ephemeralStarted, ctrl) {
  if (!ephemeralStarted || !ctrl || typeof ctrl.endSession !== 'function') return;
  ctrl.endSession();
}

/**
 * @param {{
 *   bootAmbientHints: { ambientSoundscape: object },
 *   idleChrome: { syncMuteVisual: (o: { musicOn: boolean }) => void },
 *   noteGuidedMeditationPracticeDay: (payload: object) => void,
 *   syncIdleYinTap: () => void
 * }} ctx
 */
export function createGuidedMeditationUIHandlers(ctx) {
  const {
    bootAmbientHints,
    idleChrome,
    noteGuidedMeditationPracticeDay,
    syncIdleYinTap
  } = ctx;
  const getAmbientSoundscapeUI = () => globalThis.__ambientSoundscapeUI;
  return {
    onClose: () => syncIdleYinTap(),
    onPracticeDay: (payload) => {
      noteGuidedMeditationPracticeDay(payload);
      wireGuidedMedNewNotification(
        getLiveInAppNotificationService(),
        payload?.lessonId
      );
    },
    getAmbient: () => bootAmbientHints.ambientSoundscape,
    shouldOfferMusic: () =>
      shouldOfferGuidedMeditationMusic(bootAmbientHints.ambientSoundscape),
    onRequestMusic: async () => {
      const ctrl = bootAmbientHints.ambientSoundscape;
      const ui = getAmbientSoundscapeUI();
      if (!ui) return false;
      ui.setSessionActive(true);
      let ok = false;
      try {
        ok = await startGuidedMeditationEphemeralMusic(ctrl);
      } catch {
        ok = false;
      }
      if (ok) {
        ui.renderAfterAudition?.();
        idleChrome.syncMuteVisual({ musicOn: ui.wantsMusicOn() });
      } else {
        // Music did not start: do not leave the sound panel marked session-active.
        try {
          ui.setSessionActive(false);
        } catch {
          /* ignore */
        }
      }
      return Boolean(ok);
    },
    onReleaseEphemeralMusic: () => {
      endGuidedMeditationEphemeralMusic(
        true,
        bootAmbientHints.ambientSoundscape
      );
      const ui = getAmbientSoundscapeUI();
      if (!ui) return;
      ui.setSessionActive(false);
      ui.renderAfterAudition?.();
      idleChrome.syncMuteVisual({ musicOn: ui.wantsMusicOn() });
    }
  };
}