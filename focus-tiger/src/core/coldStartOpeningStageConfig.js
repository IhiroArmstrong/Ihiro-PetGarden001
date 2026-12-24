/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Cold-start frameless opening stage choreography & replaceable media adapter.
 *
 * Decouples the opening animation sequence / media source from the caption,
 * speech, skip, and curtain state machine in {@link ColdStartOpeningStageUI}.
 * Replacing the opening visuals with a custom long animation later only
 * requires swapping the sequence config or media adapter here.
 */

import { COLD_START_BRAND_LINE_EN } from './coldStartBrandLineSpeech.js';

export const COLD_START_OPENING_BRAND_LINE = COLD_START_BRAND_LINE_EN;

export const COLD_START_OPENING_SLOGAN_PARTS = Object.freeze([
  'What Makes Us Human',
  'Is Still Within Us.'
]);

export const COLD_START_OPENING_BEATS = Object.freeze({
  WAKE: 'wake',
  MANIFESTO: 'manifesto',
  BOW: 'bow'
});

/**
 * Default three-beat choreography reusing existing sprite sequences:
 * - Beat 1 (~0–1.8s): starlight-cloak-wake (fallback dormant-wake)
 * - Beat 2 (~1.8–4.8s): TTS manifesto + yinLipSyncController (speak-lip-sync)
 *   + two-sub-beat frameless slogan fade-in
 * - Beat 3 (~4.8–7.2s): lotus-chest-halo -> halo-smile-breath-bow -> curtain
 *   fade-out & seamless return to idle-breathing.
 */
export const DEFAULT_COLD_START_OPENING_SEQUENCE = Object.freeze({
  id: 'yin-three-beat-sprite-v1',
  mediaKind: 'sprite-sequence',
  brandLine: COLD_START_OPENING_BRAND_LINE,
  sloganParts: COLD_START_OPENING_SLOGAN_PARTS,
  curtainFadeMs: 420,
  beats: Object.freeze({
    wake: Object.freeze({
      id: COLD_START_OPENING_BEATS.WAKE,
      durationMs: 1800,
      primarySequence: 'starlightDormantWake',
      fallbackSequence: 'dormantWake',
      crossFadeMs: 220
    }),
    manifesto: Object.freeze({
      id: COLD_START_OPENING_BEATS.MANIFESTO,
      durationMs: 3000,
      sloganPart1DelayMs: 0,
      sloganPart2DelayMs: 900,
      waitForSpeechEndMaxMs: 5200,
      crossFadeMs: 160
    }),
    bow: Object.freeze({
      id: COLD_START_OPENING_BEATS.BOW,
      durationMs: 2400,
      steps: Object.freeze([
        Object.freeze({
          sequence: 'lotusChestHalo',
          fallbackDurationMs: 1000,
          crossFadeMs: 180
        }),
        Object.freeze({
          sequence: 'haloSmileBreathBow',
          fallbackDurationMs: 1400,
          crossFadeMs: 200
        })
      ]),
      sloganFadeOutLeadMs: 550
    })
  })
});

/**
 * Default sprite-based opening media adapter.
 *
 * Implements the replaceable adapter contract:
 *   { preload?, playBeat(beatId, beatConfig, hooks?), returnToIdle(), stop() }
 *
 * @param {object | null | undefined} emotionController
 * @param {{ setTimeout?: typeof setTimeout, clearTimeout?: typeof clearTimeout }} [timers]
 */
export function createSpriteOpeningMediaAdapter(emotionController, timers = {}) {
  const setTimer = timers.setTimeout ?? ((fn, ms) => globalThis.setTimeout(fn, ms));
  const clearTimer = timers.clearTimeout ?? ((id) => globalThis.clearTimeout(id));
  /** @type {Set<any>} */
  const pendingTimers = new Set();
  let runToken = 0;

  function clearPendingTimers() {
    for (const id of pendingTimers) {
      try {
        clearTimer(id);
      } catch {
        /* ignore */
      }
    }
    pendingTimers.clear();
  }

  function schedule(fn, ms) {
    const id = setTimer(() => {
      pendingTimers.delete(id);
      fn();
    }, ms);
    pendingTimers.add(id);
    return id;
  }

  function getSpritePlayer() {
    return emotionController?.spritePlayer ?? null;
  }

  function prepareSpriteStage() {
    try {
      emotionController?._leaveIdleBaseline?.({ clear: false });
      emotionController?._use2DMainline?.();
      emotionController?.dynamicMotion?.setBreathingEnabled?.(true);
    } catch {
      /* optional controller hooks */
    }
  }

  function tryPlaySequence(sequenceName, options = {}) {
    const player = getSpritePlayer();
    if (!player || typeof player.play !== 'function') return false;
    if (player.manifest && !player.manifest[sequenceName]) return false;
    try {
      return player.play(sequenceName, options) === true;
    } catch {
      return false;
    }
  }

  return {
    id: 'sprite-opening-media-adapter',
    preload(sequence = DEFAULT_COLD_START_OPENING_SEQUENCE) {
      const player = getSpritePlayer();
      if (!player || typeof player.preload !== 'function') {
        return Promise.resolve();
      }
      const names = [];
      const wake = sequence?.beats?.wake;
      if (wake?.primarySequence) names.push(wake.primarySequence);
      if (wake?.fallbackSequence) names.push(wake.fallbackSequence);
      const bowSteps = sequence?.beats?.bow?.steps ?? [];
      for (const step of bowSteps) {
        if (step?.sequence) names.push(step.sequence);
      }
      const available = player.manifest
        ? names.filter((n) => Boolean(player.manifest[n]))
        : names;
      if (available.length === 0) return Promise.resolve();
      return Promise.resolve()
        .then(() => player.preload(available))
        .catch(() => {});
    },

    playBeat(beatId, beatConfig = {}, hooks = {}) {
      clearPendingTimers();
      runToken += 1;
      const myToken = runToken;

      if (beatId === COLD_START_OPENING_BEATS.WAKE) {
        prepareSpriteStage();
        const primary = beatConfig.primarySequence || 'starlightDormantWake';
        const fallback = beatConfig.fallbackSequence || 'dormantWake';
        const crossFadeMs = Number(beatConfig.crossFadeMs) || 220;
        const playedPrimary = tryPlaySequence(primary, { crossFadeMs });
        if (playedPrimary) {
          return { started: true, sequence: primary, usedFallback: false };
        }
        const playedFallback = tryPlaySequence(fallback, { crossFadeMs });
        if (playedFallback) {
          return { started: true, sequence: fallback, usedFallback: true };
        }
        return { started: false, sequence: null, usedFallback: true };
      }

      if (beatId === COLD_START_OPENING_BEATS.MANIFESTO) {
        // Keep the awake tiger steady on stage; yinLipSyncController subscribes
        // to the System TTS bridge and overlays speak-lip-sync frames 1:1 with
        // zero conflict against the underlying sprite.
        return { started: true, sequence: 'speak-lip-sync', usedFallback: false };
      }

      if (beatId === COLD_START_OPENING_BEATS.BOW) {
        prepareSpriteStage();
        const steps = Array.isArray(beatConfig.steps) ? beatConfig.steps : [];
        if (steps.length === 0) {
          return { started: false, sequence: null, usedFallback: false };
        }
        const first = steps[0];
        const second = steps[1] ?? null;
        let secondStarted = false;

        const startSecond = () => {
          if (myToken !== runToken || secondStarted) return;
          secondStarted = true;
          if (!second?.sequence) {
            hooks.onStepComplete?.(first.sequence);
            return;
          }
          tryPlaySequence(second.sequence, {
            crossFadeMs: Number(second.crossFadeMs) || 200
          });
          hooks.onStepComplete?.(first.sequence);
        };

        const startedFirst = tryPlaySequence(first.sequence, {
          crossFadeMs: Number(first.crossFadeMs) || 180,
          onComplete: () => startSecond()
        });

        if (startedFirst) {
          if (second?.sequence) {
            const guardMs = Math.max(
              300,
              Number(first.fallbackDurationMs) || 1000
            );
            schedule(() => startSecond(), guardMs + 200);
          }
          return { started: true, sequence: first.sequence, usedFallback: false };
        }

        if (second?.sequence) {
          const startedSecond = tryPlaySequence(second.sequence, {
            crossFadeMs: Number(second.crossFadeMs) || 200
          });
          return {
            started: startedSecond,
            sequence: startedSecond ? second.sequence : null,
            usedFallback: true
          };
        }
        return { started: false, sequence: null, usedFallback: true };
      }

      return { started: false, sequence: null, usedFallback: false };
    },

    returnToIdle() {
      clearPendingTimers();
      runToken += 1;
      try {
        if (typeof emotionController?.playEmotion === 'function') {
          emotionController.playEmotion('idle');
          return true;
        }
        const player = getSpritePlayer();
        if (player && typeof player.play === 'function') {
          return player.play('idleBreathing') === true;
        }
      } catch {
        /* non-fatal */
      }
      return false;
    },

    stop() {
      clearPendingTimers();
      runToken += 1;
    }
  };
}
