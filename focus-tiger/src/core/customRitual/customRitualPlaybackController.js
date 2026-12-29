/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { AMBIENT_TRACK_OFF } from '../../audio/AmbientSoundscapeController.js';
import { canPlayAmbientTrack } from '../../audio/ambientEntitlement.js';
import { isUserAmbientTrackId } from '../../audio/UserAmbientLibrary.js';
import { resolveCustomRitualAmbientForPlay } from './customRitualBackup.js';
import { applyCustomRitualCompletion } from './customRitualCompletion.js';
import {
  createCustomRitualPlayback,
  evaluateCustomRitualStart
} from './customRitualPlayback.js';

const TICK_MS = 250;

/**
 * @returns {import('../../audio/AmbientSoundscapeController.js').AmbientSoundscapeController | null}
 */
function resolveAmbientHost() {
  if (typeof window === 'undefined') return null;
  return (
    window.__ftAmbientSoundscape ||
    window.__ambientSoundscape ||
    null
  );
}

/**
 * @returns {import('../../audio/SessionCueController.js').SessionCueController | null}
 */
function resolveCueHost() {
  if (typeof window === 'undefined') return null;
  return window.__ftSessionCues || window.__sessionCues || null;
}

/**
 * Whole-session ambient: play only when the ritual names a track.
 * Missing / unplayable ids degrade to silence (no crash, no default fill-in).
 * @param {string | null} ambientSoundId
 */
async function startAmbient(ambientSoundId, isStillActive = () => true) {
  if (!ambientSoundId || ambientSoundId === AMBIENT_TRACK_OFF) return;
  if (!isStillActive()) return;
  const ambient = resolveAmbientHost();
  if (!ambient?.playTrackEphemeral) return;
  try {
    if (isUserAmbientTrackId(ambientSoundId)) {
      let knownUserIds = [];
      if (typeof ambient.listKnownUserTrackIds === 'function') {
        knownUserIds = await ambient.listKnownUserTrackIds();
      } else if (typeof ambient._userLibrary?.listMeta === 'function') {
        const meta = await ambient._userLibrary.listMeta();
        knownUserIds = Array.isArray(meta)
          ? meta.map((row) => row?.id).filter((id) => isUserAmbientTrackId(id))
          : [];
      }
      if (!isStillActive()) return;
      const resolved = resolveCustomRitualAmbientForPlay(ambientSoundId, {
        userTrackIds: Array.isArray(knownUserIds) ? knownUserIds : []
      });
      if (resolved.muted || !resolved.playId) return;
    }
    if (!isStillActive()) return;
    if (
      !canPlayAmbientTrack(ambientSoundId, {
        storage: ambient._storage
      })
    ) {
      return;
    }
    await ambient.playTrackEphemeral(ambientSoundId);
    if (!isStillActive()) {
      stopAmbient();
    }
  } catch {
    // missing buffer / entitlement / missing user-* file → silent
  }
}

function stopAmbient() {
  const ambient = resolveAmbientHost();
  try {
    ambient?.stopPlaybackEphemeral?.();
  } catch {
    // ignore
  }
}

/**
 * @param {'open' | 'interval' | 'close'} role
 */
function playBell(role) {
  const cues = resolveCueHost();
  const ambient = resolveAmbientHost();
  if (!cues) return;
  try {
    if (role === 'open') cues.playStart?.({ ambient });
    else if (role === 'close') cues.playEnd?.({ ambient });
    else cues.playInterval?.({ ambient });
  } catch {
    // missing sample → silent
  }
}

function applySittingChrome(active) {
  if (typeof window === 'undefined') return;
  try {
    window.__companionModePicker?.setMicroRitualActive?.(active);
    window.__companionModePicker?.setIdleChromeVisible?.(!active);
    if (active) window.__companionModePicker?.hide?.();
  } catch {
    // chrome optional
  }
  if (typeof document === 'undefined') return;
  const dock = document.getElementById?.('session-start-dock');
  if (dock) dock.hidden = Boolean(active);
  const sit = document.getElementById?.('focus-button');
  if (sit && 'disabled' in sit) {
    sit.disabled = active;
  }
}

/**
 * @param {{
 *   hud: {
 *     show: (view: object) => void,
 *     hide: () => void,
 *     isOpen: () => boolean
 *   },
 *   onFinished?: () => void,
 *   onSessionEnd?: (info: { view: object, ritual: object, elapsedSeconds: number }) => void,
 *   onPracticeDay?: (payload: { durationMinutes: number, sourceId: string }) => void,
 *   dailyCompletionStore?: object | null,
 *   practiceDaysStore?: object | null,
 *   lotusPondStore?: object | null,
 *   storage?: Storage | null,
 *   now?: () => Date,
 *   onReflectionSubmit?: (payload: {
 *     text: string,
 *     step: object | null,
 *     stepIndex: number,
 *     ritualId: string,
 *     skipped: boolean,
 *     completedAt: string
 *   }) => void,
 *   interactiveReflection?: boolean
 * }} deps
 *
 * T152-K1 reflection: the optional closing reflection only waits for the user
 * when the host opts in with interactiveReflection: true (and wires the HUD
 * submit / skip handlers). Otherwise it is skipped silently so a host without
 * reflection controls can never stall before completion / credit.
 */
export function createCustomRitualPlaybackController(deps) {
  /** @type {ReturnType<typeof createCustomRitualPlayback> | null} */
  let session = null;
  /** @type {ReturnType<typeof setInterval> | null} */
  let timer = null;
  let ritualId = null;
  let sessionToken = 0;
  let sessionStartedAtMs = 0;

  /**
   * Queue #15: report how a session ended (completed or left early) so the
   * Focus Circle witness offer can decide. Never lets a listener break playback.
   * @param {object} view
   * @param {object} ritual
   */
  function notifySessionEnd(view, ritual) {
    if (typeof deps.onSessionEnd !== 'function') return;
    try {
      const elapsedSeconds = Math.max(
        0,
        Math.floor((Date.now() - sessionStartedAtMs) / 1000)
      );
      deps.onSessionEnd({ view, ritual, elapsedSeconds });
    } catch {
      /* witness offer is best-effort */
    }
  }

  function clearTimer() {
    if (timer != null) {
      clearInterval(timer);
      timer = null;
    }
  }

  function finishSession() {
    sessionToken += 1;
    clearTimer();
    stopAmbient();
    applySittingChrome(false);
    session = null;
    ritualId = null;
    deps.hud.hide();
    deps.onFinished?.();
  }

  /**
   * When the host has no reflection UI, pass reflection steps as skipped so the
   * ritual always reaches completion (and its credit) without user input.
   */
  function autoSkipReflection(view) {
    let current = view;
    let guard = 0;
    while (
      session &&
      deps.interactiveReflection !== true &&
      current &&
      current.kind === 'reflection' &&
      current.awaitingReflection === true &&
      !current.completed &&
      !current.leftEarly &&
      guard < 16
    ) {
      guard += 1;
      current = session.skipReflection();
      if (session && !current.completed && !current.leftEarly) paint(current);
    }
    return current;
  }

  function paint(view) {
    deps.hud.show(view);
  }

  return {
    isOpen() {
      return Boolean(session) && deps.hud.isOpen();
    },
    /**
     * @param {import('./customRitualSchema.js').CustomRitual} ritual
     * @param {{ draft?: boolean }} [opts]
     * @returns {{ ok: true } | { ok: false, reason: string }}
     */
    start(ritual, opts = {}) {
      const gate = evaluateCustomRitualStart(ritual, opts);
      if (!gate.ok) return gate;
      if (session) {
        session.leave();
        clearTimer();
        stopAmbient();
      }
      sessionToken += 1;
      const myToken = sessionToken;
      ritualId = ritual.id;
      sessionStartedAtMs = Date.now();
      applySittingChrome(true);
      session = createCustomRitualPlayback(ritual, {
        onBell: playBell,
        onAdvance: paint,
        onComplete: (view) => {
          if (!view?.completed) paint(view);
          applyCustomRitualCompletion({
            view,
            ritual,
            onPracticeDay: deps.onPracticeDay,
            dailyCompletionStore: deps.dailyCompletionStore,
            practiceDaysStore: deps.practiceDaysStore,
            lotusPondStore: deps.lotusPondStore,
            storage: deps.storage,
            now: deps.now
          });
          notifySessionEnd(view, ritual);
          finishSession();
        },
        onLeave: (view) => {
          notifySessionEnd(view, ritual);
          finishSession();
        },
        onReflectionSubmit: (payload) => {
          if (typeof deps.onReflectionSubmit !== 'function') return;
          deps.onReflectionSubmit(payload);
        }
      });
      let view = session.start();
      view = autoSkipReflection(view);
      if (!session || myToken !== sessionToken || view.completed || view.leftEarly) {
        return { ok: true };
      }
      void startAmbient(ritual.ambientSoundId, () => myToken === sessionToken);
      paint(view);
      clearTimer();
      timer = setInterval(() => {
        if (!session) return;
        autoSkipReflection(session.tick());
      }, TICK_MS);
      return { ok: true };
    },
    continuePrompt() {
      if (!session) return;
      autoSkipReflection(session.continuePrompt());
    },
    /** T152-K1 reflection submit (one line). No-op outside a reflection step. */
    submitReflection(text) {
      if (!session) return;
      session.submitReflection(text);
    },
    /** T152-K1 one-tap skip of the optional reflection. */
    skipReflection() {
      if (!session) return;
      session.skipReflection();
    },
    /** T152-K1 skip of the current grounding step. */
    skipStep() {
      if (!session) return;
      autoSkipReflection(session.skipStep());
    },
    pause() {
      session?.pause();
    },
    resume() {
      session?.resume();
    },
    leave() {
      if (!session) {
        finishSession();
        return;
      }
      session.leave();
    },
    getRitualId() {
      return ritualId;
    }
  };
}
