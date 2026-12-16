/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  getLotusEarlyBloomLast,
  getLotusEarlyStepMinutes,
  getLotusFirstBloomMinutes,
  getLotusLaterStepMinutes,
  getLotusRingCapacity
} from './growthMetricsConfigOverlay.js';

/**
 * Slice A lotus pond — cumulative lifetime minutes → visible blooms.
 *
 * Replaces the 2026-07-15 calendar pond (5/10 practice-day blooms).
 * Both first-bloom minutes and ring capacity are tunable constants;
 * do not hard-code the spiral / store around a frozen 25 / 12.
 *
 * 2026-12-16 (5173 batch P #39): cap raised 12 → 15 so the three-row,
 * five-per-row Where you are layout can fill all 15 blooms. Step rules unchanged.
 *
 * Honest cap: bloom count never exceeds RING_CAPACITY (no crowding, no
 * shrinking). Extra minutes still accrue. Crystallized gold ring = Slice B.
 */

/** First bloom aligns with 一炷香 / default sit length. */
export const LOTUS_POND_FIRST_BLOOM_MINUTES = 25;
/** Approximate flowers in the first spiral ring. */
export const LOTUS_POND_RING_CAPACITY = 15;
/** Step between blooms 2…EARLY_BLOOM_LAST. */
export const LOTUS_POND_EARLY_STEP_MINUTES = 25;
/** Last bloom that still uses the early (incense-sized) step. */
export const LOTUS_POND_EARLY_BLOOM_LAST = 5;
/** Step between later blooms through the ring cap. */
export const LOTUS_POND_LATER_STEP_MINUTES = 45;

/** Vogel / sunflower packing angle (degrees). */
export const LOTUS_POND_GOLDEN_ANGLE_DEG = 137.5;

/**
 * 12-slot ring angles (degrees). Skips bottom-center (270°) so Sit / three-ball
 * chrome stays clear; 345° fills the right-side gap for symmetry (375 QA 2026-09-13).
 */
export const LOTUS_POND_RING_ANGLES_DEG = Object.freeze([
  180, 210, 240, 345, 300, 330, 0, 30, 60, 120, 135, 150
]);

/**
 * Spiral layout inside `#sprite-overlay` (percent of overlay).
 * Tunable — Yin is not screen-centered; keep inner radius off the face
 * and outer radius inside HUD / Sit chrome.
 *
 * Narrow (≤479): overlay is zoomed and Yin fills the stage, so blooms sit on
 * one ring (equal angular spacing) of up to {@link LOTUS_POND_RING_CAPACITY}
 * around the cushion — not a filled Vogel spiral that can land on the robe.
 *
 * Wide (≥480): same packing, larger inner/outer radius so blooms sit farther
 * from Yin (wide screens made the default 17–34% ring look glued to the robe).
 */
export const LOTUS_POND_SPIRAL = Object.freeze({
  originLeftPct: 50,
  originBottomPct: 28,
  rInnerPct: 17,
  rOuterPct: 34,
  yScale: 0.68,
  /**
   * Index 0 points left (incense-side ground beside Yin).
   * 2026-08-20: -90 put bloom 0 under the cushion (§6.18).
   */
  angleOffsetDeg: 180,
  bloomWidthCss: 'min(12vw, 96px)',
  leftMinPct: 8,
  leftMaxPct: 92,
  bottomMinPct: 10,
  bottomMaxPct: 48
});

/** Wide overlay: push the ring outward so Yin does not sit on the pond. */
export const LOTUS_POND_SPIRAL_WIDE = Object.freeze({
  originLeftPct: 50,
  originBottomPct: 22,
  rInnerPct: 26,
  rOuterPct: 46,
  yScale: 0.72,
  /** Same left-side first bloom as {@link LOTUS_POND_SPIRAL} (do not keep -90). */
  angleOffsetDeg: 180,
  bloomWidthCss: 'min(7.5vw, 80px)',
  leftMinPct: 6,
  leftMaxPct: 94,
  bottomMinPct: 6,
  bottomMaxPct: 46
});

/** Product wide/narrow home breakpoint (see RESPONSIVE_LAYOUT.md). */
export const LOTUS_POND_WIDE_MIN_PX = 480;

/**
 * @param {number} widthPx overlay or viewport width
 * @returns {typeof LOTUS_POND_SPIRAL}
 */
export function spiralForViewportWidth(widthPx) {
  const w = Number(widthPx);
  if (Number.isFinite(w) && w >= LOTUS_POND_WIDE_MIN_PX) {
    return LOTUS_POND_SPIRAL_WIDE;
  }
  return LOTUS_POND_SPIRAL;
}

/**
 * Minutes needed to earn bloom `n` (1-based). `n < 1` → 0.
 * Values above the ring cap still return the cap threshold (Slice A has
 * no bloom past the cap).
 * @param {number} n
 * @returns {number}
 */
export function thresholdMinutesForBloom(n) {
  const i = Math.floor(Number(n));
  if (!Number.isFinite(i) || i < 1) return 0;
  const ringCapacity = getLotusRingCapacity();
  const earlyBloomLast = getLotusEarlyBloomLast();
  const firstBloomMinutes = getLotusFirstBloomMinutes();
  const earlyStepMinutes = getLotusEarlyStepMinutes();
  const laterStepMinutes = getLotusLaterStepMinutes();
  const capped = Math.min(i, ringCapacity);
  if (capped <= earlyBloomLast) {
    return firstBloomMinutes + (capped - 1) * earlyStepMinutes;
  }
  const earlyLastMinutes =
    firstBloomMinutes + (earlyBloomLast - 1) * earlyStepMinutes;
  return earlyLastMinutes + (capped - earlyBloomLast) * laterStepMinutes;
}

/**
 * Visible blooms for a lifetime minute total. Never exceeds the ring cap.
 * @param {number} minutes
 * @returns {number}
 */
export function bloomCountForMinutes(minutes) {
  const m = Number(minutes);
  if (!Number.isFinite(m) || m < getLotusFirstBloomMinutes()) return 0;
  let count = 0;
  const ringCapacity = getLotusRingCapacity();
  for (let n = 1; n <= ringCapacity; n += 1) {
    if (m >= thresholdMinutesForBloom(n)) count = n;
    else break;
  }
  return count;
}

/**
 * 0-based indices of newly earned blooms when the visible count rises.
 * @param {number} previousCount
 * @param {number} nextCount
 * @returns {number[]}
 */
export function newBloomIndices(previousCount, nextCount) {
  const from = Math.max(0, Math.floor(Number(previousCount)) || 0);
  const to = Math.min(
    getLotusRingCapacity(),
    Math.max(from, Math.floor(Number(nextCount)) || 0)
  );
  /** @type {number[]} */
  const out = [];
  for (let i = from; i < to; i += 1) out.push(i);
  return out;
}

/**
 * QA seed: `N` flowers showing, and a 1-minute sit can birth `N+1`
 * (except `N === cap`, which sits exactly on the last threshold).
 * @param {number} bloomCount
 * @returns {number}
 */
export function minutesToSeedQaBloomCount(bloomCount) {
  const n = Math.floor(Number(bloomCount));
  const ringCapacity = getLotusRingCapacity();
  if (!Number.isFinite(n) || n <= 0) {
    return Math.max(0, thresholdMinutesForBloom(1) - 1);
  }
  if (n >= ringCapacity) {
    return thresholdMinutesForBloom(ringCapacity);
  }
  return Math.max(0, thresholdMinutesForBloom(n + 1) - 1);
}

/**
 * @param {{
 *   originLeftPct: number,
 *   originBottomPct: number,
 *   rInnerPct: number,
 *   rOuterPct: number,
 *   yScale: number,
 *   angleOffsetDeg: number,
 *   bloomWidthCss: string,
 *   leftMinPct: number,
 *   leftMaxPct: number,
 *   bottomMinPct: number,
 *   bottomMaxPct: number
 * }} [spiral]
 * @param {number} index 0-based bloom index
 */
/**
 * Blooms on the upper-center robe / face axis must not land on Yin.
 * @param {number} leftPct
 * @param {number} bottomPct
 * @param {typeof LOTUS_POND_SPIRAL} spiral
 */
function isYinExclusionZone(leftPct, bottomPct, spiral) {
  return (
    Math.abs(leftPct - spiral.originLeftPct) < 12 &&
    bottomPct > spiral.originBottomPct + 6
  );
}

/** Bottom-center Sit / three-ball dock — blooms must not cover it (375). */
function isSitChromeExclusionZone(leftPct, bottomPct, spiral) {
  return (
    Math.abs(leftPct - spiral.originLeftPct) < 14 &&
    bottomPct <= spiral.originBottomPct - 12
  );
}

/**
 * @param {number} ringCapacity
 * @returns {readonly number[] | null}
 */
function ringAnglesForCapacity(ringCapacity) {
  if (ringCapacity === LOTUS_POND_RING_ANGLES_DEG.length) {
    return LOTUS_POND_RING_ANGLES_DEG;
  }
  return null;
}

/**
 * @param {number} leftPct
 * @param {number} bottomPct
 * @param {Array<{ leftPct: number, bottomPct: number }>} placed
 */
function collidesWithPlaced(leftPct, bottomPct, placed) {
  for (const prev of placed) {
    const dx = leftPct - prev.leftPct;
    const dy = bottomPct - prev.bottomPct;
    if (dx * dx + dy * dy <= 4) return true;
  }
  return false;
}

/**
 * @param {number} count
 * @param {typeof LOTUS_POND_SPIRAL} [spiral]
 */
export function spiralSlots(count = LOTUS_POND_RING_CAPACITY, spiral = LOTUS_POND_SPIRAL) {
  const ringCapacity = getLotusRingCapacity();
  const n = Math.min(ringCapacity, Math.max(0, Math.floor(Number(count)) || 0));
  const explicitAngles = ringAnglesForCapacity(ringCapacity);
  const stepDeg = 360 / ringCapacity;
  const r = spiral.rOuterPct;
  /** @type {Array<{ index: number, leftPct: number, bottomPct: number, widthCss: string }>} */
  const placed = [];
  for (let i = 0; i < n; i += 1) {
    let angleDeg = explicitAngles
      ? explicitAngles[i]
      : spiral.angleOffsetDeg + i * stepDeg;
    let slot = null;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const rad = (angleDeg * Math.PI) / 180;
      const leftPct = clamp(
        spiral.originLeftPct + r * Math.cos(rad),
        spiral.leftMinPct,
        spiral.leftMaxPct
      );
      const bottomPct = clamp(
        spiral.originBottomPct + r * spiral.yScale * Math.sin(rad),
        spiral.bottomMinPct,
        spiral.bottomMaxPct
      );
      if (
        isYinExclusionZone(leftPct, bottomPct, spiral) ||
        isSitChromeExclusionZone(leftPct, bottomPct, spiral) ||
        collidesWithPlaced(leftPct, bottomPct, placed)
      ) {
        angleDeg += stepDeg / 2;
        continue;
      }
      slot = {
        index: i,
        leftPct,
        bottomPct,
        widthCss: spiral.bloomWidthCss
      };
      break;
    }
    if (!slot) {
      const rad = (angleDeg * Math.PI) / 180;
      slot = {
        index: i,
        leftPct: clamp(
          spiral.originLeftPct + r * Math.cos(rad),
          spiral.leftMinPct,
          spiral.leftMaxPct
        ),
        bottomPct: clamp(
          spiral.originBottomPct + r * spiral.yScale * Math.sin(rad),
          spiral.bottomMinPct,
          spiral.bottomMaxPct
        ),
        widthCss: spiral.bloomWidthCss
      };
    }
    placed.push(slot);
  }
  return placed;
}

export function spiralSlotForBloomIndex(index, spiral = LOTUS_POND_SPIRAL) {
  const i = Math.max(0, Math.floor(Number(index)) || 0);
  const slots = spiralSlots(i + 1, spiral);
  return slots[i] ?? slots[slots.length - 1];
}

/**
 * @param {number} value
 * @param {number} min
 * @param {number} max
 */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
