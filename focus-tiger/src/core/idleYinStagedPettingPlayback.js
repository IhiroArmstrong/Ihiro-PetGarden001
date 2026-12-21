/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T122 (F-146) · formal playback bridge for Idle Yin tap + staged petting.
 * Receives the real runtime EmotionController / SpriteSequencePlayer from
 * main.js (never the DEV-only window.__emotionController / __spritePlayer).
 * Also owns the original plain-tap handler so main.js wiring stays short.
 * Relates to #627.
 */

import { YIN_STAGED_PETTING_SEQUENCES } from './idleYinStagedPetting.js';

/**
 * kind → formal playback route.
 * - emotion: EmotionController.playEmotion(key) — same path as the plain tap / blink.
 * - sprite: SpriteSequencePlayer.play(playerKey) for sequences that have no
 *   EmotionController key (tilt-think, single gaze segments); Idle baseline is
 *   left first and restored on completion, mirroring _playCompanionSequenceOnce.
 */
export const YIN_STAGED_PETTING_PLAYBACK = Object.freeze({
  noseBoop: Object.freeze({ route: 'emotion', key: 'blink', sequence: 'blink-smile' }),
  noseBoopStreak: Object.freeze({ route: 'sprite', key: 'tiltThink', sequence: 'tilt-think' }),
  headStage1: Object.freeze({ route: 'emotion', key: 'earWiggleHeadTouch', sequence: 'ear-wiggle-head-touch' }),
  headStage2: Object.freeze({ route: 'emotion', key: 'blink', sequence: 'blink-smile' }),
  headStage3: Object.freeze({ route: 'emotion', key: 'blink', sequence: 'blink-smile' }),
  tailPull: Object.freeze({ route: 'sprite', key: 'gazeP1CenterBlinkLeft', sequence: 'gaze-p1-center-blink-left' }),
  tailPullRight: Object.freeze({ route: 'sprite', key: 'gazeP3TowardRight', sequence: 'gaze-p3-toward-right' })
});

/** Resolve the playback route for a staged-petting event detail. */
export function resolveYinStagedPettingPlayback(detail) {
  if (!detail || typeof detail.kind !== 'string') return null;
  const right = detail.kind === 'tailPull' && detail.direction === 'right';
  const route = YIN_STAGED_PETTING_PLAYBACK[right ? 'tailPullRight' : detail.kind] || null;
  if (!route) return null;
  // Guard: the table in idleYinStagedPetting.js stays the source of sequence names.
  const spec = YIN_STAGED_PETTING_SEQUENCES[right ? 'tailPullRight' : detail.kind];
  if (spec && spec.sequence !== route.sequence) return null;
  return route;
}

/**
 * @param {object} deps
 * @param {() => boolean} deps.canPlay        canPlayIdleYinTap(...) evaluated now
 * @param {() => void} deps.syncIdleYinTap
 * @param {() => any} deps.getAnchor          () => idleYinTapAnchor
 * @param {(storage: any) => void} deps.markHintSeen
 * @param {() => any} deps.getStorage
 * @param {any} deps.emotionController
 * @param {any} [deps.spritePlayer]
 * @param {string} deps.tapEmotionKey         IDLE_YIN_TAP_EMOTION_KEY
 * @param {number} deps.crossFadeMs           CAPCUT_DISSOLVE_MS
 */
export function createIdleYinTapHandlers(deps) {
  const dissolve = () => ({
    crossFadeMs: deps.crossFadeMs,
    returnCrossFadeMs: deps.crossFadeMs,
    freezeUntilCrossFadeEnds: true,
    onComplete: () => deps.syncIdleYinTap()
  });

  const markSeen = () => {
    deps.markHintSeen(deps.getStorage());
    deps.getAnchor()?.setHintVisible?.(false);
  };

  const gate = () => {
    if (deps.canPlay()) return true;
    deps.syncIdleYinTap();
    return false;
  };

  // Head Stage 1 plays earWiggleHeadTouch (~10s pingpong), and Stage 2 plays
  // blink; both leave the idle/smiling baseline, so canPlayIdleYinTap is false
  // when the same hold reaches Stage 2 (>=1000ms) / Stage 3 (>3000ms). Those
  // later stages continue the hold's own reaction and may replace it. While any
  // other emotion plays, the closed gate still blocks.
  const HEAD_HOLD_CONTINUATION_FROM = Object.freeze({
    headStage2: Object.freeze(['earWiggleHeadTouch']),
    headStage3: Object.freeze(['earWiggleHeadTouch', 'blink'])
  });
  const headHoldContinues = (detail) => {
    const from = HEAD_HOLD_CONTINUATION_FROM[detail?.kind];
    if (!from) return false;
    const current = deps.emotionController?.getCurrentEmotionKey?.();
    return from.includes(current);
  };

  const playSpriteOnce = (playerKey) => {
    const player = deps.spritePlayer;
    const ec = deps.emotionController;
    if (!player || typeof player.play !== 'function') return false;
    const orchestrator = ec?.idleOrchestrator;
    if (orchestrator?.isActive?.()) orchestrator.stop({ clear: false });
    else player.stop?.({ clear: false });
    ec?.poseManager?.setCanvasHidden?.(true);
    const returnKey = ec?.getCurrentEmotionKey?.() === 'smiling' ? 'smiling' : 'idle';
    return Boolean(
      player.play(playerKey, {
        loop: false,
        loopMode: 'none',
        holdLastFrame: true,
        crossFadeMs: deps.crossFadeMs,
        freezeUntilCrossFadeEnds: true,
        onComplete: () => {
          ec?.playEmotion?.(returnKey, {
            crossFadeMs: deps.crossFadeMs,
            freezeUntilCrossFadeEnds: true
          });
          deps.syncIdleYinTap();
        }
      })
    );
  };

  return {
    onTap: () => {
      if (!gate()) return;
      markSeen();
      deps.emotionController.playEmotion(deps.tapEmotionKey, dissolve());
      deps.syncIdleYinTap();
    },

    onStagedPetting: (detail) => {
      const route = resolveYinStagedPettingPlayback(detail);
      if (!route) return false;
      if (!gate() && !headHoldContinues(detail)) return false;
      markSeen();
      let ok;
      if (route.route === 'emotion') {
        ok = deps.emotionController.playEmotion(route.key, dissolve()) !== false;
      } else {
        ok = playSpriteOnce(route.key);
      }
      deps.syncIdleYinTap();
      return ok;
    }
  };
}
