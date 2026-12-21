/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T122 (F-146) · Idle Yin staged petting — plan A.
 * Pure geometry + a DOM-free pointer state machine:
 *   nose Boop / nose Boop streak, head petting in 3 time stages (0–1s / 1–3s / >3s),
 *   tail pull. Sequence names live in one replaceable table so later art frames
 *   only need a table edit. Relates to #627.
 */

/** Reference sprite frame (idle-breathing/frame_001.png). */
export const YIN_SPRITE_FRAME_SIZE = Object.freeze({ width: 1056, height: 864 });

/** Hot zones in sprite-frame pixels. Hit priority: nose > tail > head. */
export const YIN_PETTING_ZONES = Object.freeze({
  nose: Object.freeze({ x0: 490, x1: 560, y0: 300, y1: 350 }),
  tail: Object.freeze({ x0: 695, x1: 815, y0: 380, y1: 575 }),
  head: Object.freeze({ x0: 340, x1: 700, y0: 110, y1: 295 })
});

export const YIN_PETTING_ZONE_PRIORITY = Object.freeze(['nose', 'tail', 'head']);

/**
 * Replaceable reaction table (plan A reuses existing sequences).
 * `sequence` is the sprite folder name; `playerKey` is the SpriteSequencePlayer key.
 */
export const YIN_STAGED_PETTING_SEQUENCES = Object.freeze({
  noseBoop: Object.freeze({ sequence: 'blink-smile', playerKey: 'blinkSmile', replaceWith: null }),
  noseBoopStreak: Object.freeze({ sequence: 'tilt-think', playerKey: 'tiltThink', replaceWith: 'nose-boop-helpless' }),
  headStage1: Object.freeze({ sequence: 'ear-wiggle-head-touch', playerKey: 'earWiggleHeadTouch', stage: 'light', replaceWith: null }),
  headStage2: Object.freeze({ sequence: 'blink-smile', playerKey: 'blinkSmile', stage: 'squint', replaceWith: 'pet-head-squint' }),
  headStage3: Object.freeze({
    sequence: 'blink-smile',
    playerKey: 'blinkSmile',
    stage: 'deep-relax',
    motionHint: 'gentle-sway',
    replaceWith: 'pet-head-deep-relax'
  }),
  tailPull: Object.freeze({
    sequence: 'gaze-p1-center-blink-left',
    playerKey: 'gazeP1CenterBlinkLeft',
    replaceWith: 'tail-pull-lookback-left'
  }),
  tailPullRight: Object.freeze({
    sequence: 'gaze-p3-toward-right',
    playerKey: 'gazeP3TowardRight',
    replaceWith: 'tail-pull-lookback-right'
  })
});

export const YIN_STAGED_PETTING_TIMING = Object.freeze({
  stage2AtMs: 1000,
  stage3AtMs: 3000,
  noseStreakWindowMs: 4000,
  noseStreakCount: 3,
  tapMaxTravelPx: 10,
  tailDragMinPx: 8
});

export const YIN_STAGED_PETTING_EVENT = 'samatia:yin-staged-petting';

function finite(n) {
  return typeof n === 'number' && Number.isFinite(n);
}

/**
 * `object-fit: contain` drawn rect of the sprite frame inside a container box
 * (container coordinates). Returns null for zero / invalid sizes.
 * @param {{ width: number, height: number }} container
 */
export function yinSpriteContainRect(container, frame = YIN_SPRITE_FRAME_SIZE) {
  const cw = Number(container?.width);
  const ch = Number(container?.height);
  const fw = Number(frame?.width);
  const fh = Number(frame?.height);
  if (![cw, ch, fw, fh].every((n) => finite(n) && n > 0)) return null;
  const scale = Math.min(cw / fw, ch / fh);
  const width = fw * scale;
  const height = fh * scale;
  return { left: (cw - width) / 2, top: (ch - height) / 2, width, height, scale };
}

/**
 * Map a client (viewport) point to sprite-frame pixels.
 * @param {{ x: number, y: number }} clientPoint
 * @param {{ left: number, top: number, width: number, height: number }} stageRect viewport rect of #sprite-stage
 * @returns {{ x: number, y: number } | null}
 */
export function clientPointToYinSprite(clientPoint, stageRect, frame = YIN_SPRITE_FRAME_SIZE) {
  if (!clientPoint || !stageRect) return null;
  if (![clientPoint.x, clientPoint.y, stageRect.left, stageRect.top].every(finite)) return null;
  const drawn = yinSpriteContainRect(stageRect, frame);
  if (!drawn) return null;
  return {
    x: (clientPoint.x - stageRect.left - drawn.left) / drawn.scale,
    y: (clientPoint.y - stageRect.top - drawn.top) / drawn.scale
  };
}

/** Normalized (0..1) sprite coordinates → sprite-frame pixels. */
export function normalizedToYinSprite(nx, ny, frame = YIN_SPRITE_FRAME_SIZE) {
  if (!finite(nx) || !finite(ny)) return null;
  return { x: nx * frame.width, y: ny * frame.height };
}

function inside(zone, p) {
  return p.x >= zone.x0 && p.x <= zone.x1 && p.y >= zone.y0 && p.y <= zone.y1;
}

/**
 * @param {{ x: number, y: number } | null} spritePoint
 * @returns {'nose' | 'tail' | 'head' | 'body'}
 */
export function hitTestYinPettingZone(spritePoint) {
  if (!spritePoint || !finite(spritePoint.x) || !finite(spritePoint.y)) return 'body';
  for (const name of YIN_PETTING_ZONE_PRIORITY) {
    if (inside(YIN_PETTING_ZONES[name], spritePoint)) return name;
  }
  return 'body';
}

/**
 * DOM-free pointer state machine.
 *
 * @param {object} [opts]
 * @param {() => boolean} [opts.canInteract] Idle gate (canPlayIdleYinTap via anchor armed state)
 * @param {(detail: object) => void} [opts.onTrigger]
 * @param {() => number} [opts.now]
 * @param {(fn: () => void, ms: number) => any} [opts.setTimer]
 * @param {(id: any) => void} [opts.clearTimer]
 */
export function createIdleYinStagedPettingController(opts = {}) {
  const canInteract = typeof opts.canInteract === 'function' ? opts.canInteract : () => true;
  const onTrigger = typeof opts.onTrigger === 'function' ? opts.onTrigger : () => {};
  const now = typeof opts.now === 'function' ? opts.now : () => Date.now();
  const setTimer = opts.setTimer || ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = opts.clearTimer || ((id) => clearTimeout(id));
  const T = { ...YIN_STAGED_PETTING_TIMING, ...(opts.timing || {}) };

  /** @type {null | { zone: string, x: number, y: number, startAt: number, travel: number, dx: number, stage: number, moved: boolean }} */
  let active = null;
  let timers = [];
  /** @type {number[]} */
  let noseBoops = [];

  const allowed = () => {
    try {
      return canInteract() !== false;
    } catch {
      return false;
    }
  };

  const clearTimers = () => {
    for (const id of timers) clearTimer(id);
    timers = [];
  };

  const emit = (kind, extra = {}) => {
    const key = kind === 'tailPull' && extra.direction === 'right' ? 'tailPullRight' : kind;
    const spec = YIN_STAGED_PETTING_SEQUENCES[key] || YIN_STAGED_PETTING_SEQUENCES[kind];
    const detail = { kind, ...spec, ...extra };
    onTrigger(detail);
    return detail;
  };

  const reset = () => {
    clearTimers();
    active = null;
  };

  const advanceHead = (stage) => {
    if (!active || active.zone !== 'head') return;
    if (!allowed()) {
      reset();
      return;
    }
    if (active.stage >= stage) return;
    active.stage = stage;
    emit(stage === 2 ? 'headStage2' : 'headStage3', { stage });
  };

  /** Head stage for an elapsed hold (ms). */
  const headStageForElapsed = (ms) => (ms > T.stage3AtMs ? 3 : ms >= T.stage2AtMs ? 2 : 1);

  return {
    pointerdown(p) {
      reset();
      if (!allowed()) return { handled: false, blocked: true };
      const zone = p?.zone || hitTestYinPettingZone(p?.spritePoint);
      if (zone !== 'nose' && zone !== 'tail' && zone !== 'head') return { handled: false, zone: 'body' };
      active = {
        zone,
        x: Number(p.clientX) || 0,
        y: Number(p.clientY) || 0,
        startAt: now(),
        travel: 0,
        dx: 0,
        stage: 0,
        moved: false
      };
      if (zone === 'head') {
        active.stage = 1;
        emit('headStage1', { stage: 1 });
        timers.push(setTimer(() => advanceHead(2), T.stage2AtMs));
        timers.push(setTimer(() => advanceHead(3), T.stage3AtMs + 1));
      }
      return { handled: true, zone };
    },

    pointermove(p) {
      if (!active) return { handled: false };
      if (!allowed()) {
        reset();
        return { handled: false, blocked: true };
      }
      const dx = (Number(p?.clientX) || 0) - active.x;
      const dy = (Number(p?.clientY) || 0) - active.y;
      const d = Math.hypot(dx, dy);
      if (d > active.travel) {
        active.travel = d;
        active.dx = dx;
      }
      if (active.zone === 'tail' && !active.moved && active.travel >= T.tailDragMinPx) {
        active.moved = true;
      }
      return { handled: true };
    },

    pointerup(p) {
      if (!active) return { handled: false };
      if (p && finite(p.clientX) && finite(p.clientY)) this.pointermove(p);
      const g = active;
      if (!g) return { handled: false, blocked: true };
      const elapsed = Math.max(0, now() - g.startAt);
      reset();
      if (!allowed()) return { handled: false, blocked: true };

      if (g.zone === 'nose') {
        if (g.travel > T.tapMaxTravelPx) return { handled: true, zone: 'nose', skipped: 'drag' };
        const t = now();
        noseBoops = noseBoops.filter((ts) => t - ts <= T.noseStreakWindowMs);
        noseBoops.push(t);
        if (noseBoops.length >= T.noseStreakCount) {
          noseBoops = [];
          return { handled: true, zone: 'nose', detail: emit('noseBoopStreak', { streak: T.noseStreakCount }) };
        }
        return { handled: true, zone: 'nose', detail: emit('noseBoop', { streak: noseBoops.length }) };
      }

      if (g.zone === 'tail') {
        const direction = g.dx < 0 ? 'left' : 'right';
        return {
          handled: true,
          zone: 'tail',
          detail: emit('tailPull', { direction, dragged: g.travel >= T.tailDragMinPx })
        };
      }

      // head: stages fired during the hold; catch up if timers were throttled.
      const reached = Math.max(g.stage, headStageForElapsed(elapsed));
      for (let s = g.stage + 1; s <= reached; s += 1) {
        emit(s === 2 ? 'headStage2' : 'headStage3', { stage: s });
      }
      return { handled: true, zone: 'head', stage: reached, elapsedMs: elapsed, released: true };
    },

    pointercancel() {
      const had = Boolean(active);
      reset();
      return { handled: had };
    },

    isActive() {
      return Boolean(active);
    },

    getNoseBoopCount() {
      const t = now();
      return noseBoops.filter((ts) => t - ts <= T.noseStreakWindowMs).length;
    },

    dispose() {
      reset();
      noseBoops = [];
    }
  };
}
