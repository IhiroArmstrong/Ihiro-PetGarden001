/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pure RMS-envelope helpers for Yin's 3-frame isomorphic lip-sync overlay
 * (closed / slight / half), driven by offline neural TTS PCM
 * (Kokoro-82M outputs 24 kHz Float32 mono by default).
 *
 * Pipeline (deterministic, never throws):
 *   1. Slice the PCM into fixed windows (default 25ms) and compute each
 *      window's RMS amplitude. Non-finite samples count as 0.
 *   2. Classify each window by RMS:
 *        rms <  silenceThreshold                 → silent
 *        silenceThreshold ≤ rms < halfThreshold  → slight
 *        rms ≥ halfThreshold                     → half
 *      `slightThreshold` is the documented lower edge of the slight band and
 *      defaults to `silenceThreshold`; when raised above it, the quiet band
 *      [silenceThreshold, slightThreshold) is treated as silent.
 *   3. Pause rule: a silent run only closes the mouth once the contiguous
 *      silent time is strictly longer than `pauseCloseMs` (default 200ms).
 *      Shorter micro-dips hold the mouth shape that was showing when the dip
 *      began (smooth), and a dip that began on closed stays closed. Once a run
 *      exceeds the pause, every remaining silent window of that run is closed.
 *
 * Frame lookup by timestamp clamps before-start / after-end / NaN to closed.
 */

import { MOUTH_SHAPES } from './yinLipSyncRange.js';

export const DEFAULT_ENVELOPE_SAMPLE_RATE = 24000;
export const DEFAULT_ENVELOPE_WINDOW_MS = 25;
export const DEFAULT_ENVELOPE_SILENCE_THRESHOLD = 0.02;
export const DEFAULT_ENVELOPE_HALF_THRESHOLD = 0.12;
export const DEFAULT_ENVELOPE_PAUSE_CLOSE_MS = 200;

/** Upper bound on windows kept in one envelope (~30 min at 25ms) to bound memory. */
const MAX_ENVELOPE_WINDOWS = 72000;

/**
 * @typedef {{
 *   index: number,
 *   startMs: number,
 *   endMs: number,
 *   rms: number,
 *   silent: boolean,
 *   shape: 'closed' | 'slight' | 'half'
 * }} YinLipSyncEnvelopeFrame
 */

/**
 * @typedef {{
 *   sampleRate: number,
 *   windowMs: number,
 *   durationMs: number,
 *   pauseCloseMs: number,
 *   silenceThreshold: number,
 *   slightThreshold: number,
 *   halfThreshold: number,
 *   frames: YinLipSyncEnvelopeFrame[]
 * }} YinLipSyncEnvelope
 */

function positiveOr(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function nonNegativeOr(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/**
 * Normalize thresholds so 0 ≤ silence ≤ slight ≤ half, falling back per field.
 */
function resolveThresholds(options) {
  const silenceThreshold = nonNegativeOr(
    options.silenceThreshold,
    DEFAULT_ENVELOPE_SILENCE_THRESHOLD
  );
  let halfThreshold = nonNegativeOr(options.halfThreshold, DEFAULT_ENVELOPE_HALF_THRESHOLD);
  if (halfThreshold < silenceThreshold) halfThreshold = silenceThreshold;
  let slightThreshold = nonNegativeOr(options.slightThreshold, silenceThreshold);
  if (slightThreshold < silenceThreshold) slightThreshold = silenceThreshold;
  if (slightThreshold > halfThreshold) slightThreshold = halfThreshold;
  return { silenceThreshold, slightThreshold, halfThreshold };
}

/**
 * Map one RMS amplitude to a raw (pre-pause-rule) mouth shape.
 *
 * @param {number} rms
 * @param {{ silenceThreshold?: number, slightThreshold?: number, halfThreshold?: number }} [options]
 * @returns {'closed' | 'slight' | 'half'}
 */
export function mapRmsToYinMouthShape(rms, options = {}) {
  const value = Number(rms);
  if (!Number.isFinite(value)) return MOUTH_SHAPES.CLOSED;
  const { slightThreshold, halfThreshold } = resolveThresholds(options ?? {});
  if (value < slightThreshold) return MOUTH_SHAPES.CLOSED;
  if (value >= halfThreshold && halfThreshold > slightThreshold) return MOUTH_SHAPES.HALF;
  if (value >= halfThreshold && halfThreshold === slightThreshold) return MOUTH_SHAPES.HALF;
  return MOUTH_SHAPES.SLIGHT;
}

function isSampleSequence(value) {
  if (!value || typeof value === 'string') return false;
  if (ArrayBuffer.isView(value) && !(value instanceof DataView)) return true;
  return Array.isArray(value);
}

function emptyEnvelope(meta) {
  return {
    sampleRate: meta.sampleRate,
    windowMs: meta.windowMs,
    durationMs: 0,
    pauseCloseMs: meta.pauseCloseMs,
    silenceThreshold: meta.silenceThreshold,
    slightThreshold: meta.slightThreshold,
    halfThreshold: meta.halfThreshold,
    frames: []
  };
}

/**
 * Build a mouth-shape envelope from PCM samples.
 *
 * @param {Float32Array | ArrayLike<number> | null | undefined} pcm
 * @param {{
 *   sampleRate?: number,
 *   windowMs?: number,
 *   silenceThreshold?: number,
 *   slightThreshold?: number,
 *   halfThreshold?: number,
 *   pauseCloseMs?: number
 * }} [options]
 * @returns {YinLipSyncEnvelope}
 */
export function buildYinLipSyncEnvelope(pcm, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const sampleRate = positiveOr(opts.sampleRate, DEFAULT_ENVELOPE_SAMPLE_RATE);
  const windowMs = positiveOr(opts.windowMs, DEFAULT_ENVELOPE_WINDOW_MS);
  const pauseCloseMs = nonNegativeOr(opts.pauseCloseMs, DEFAULT_ENVELOPE_PAUSE_CLOSE_MS);
  const thresholds = resolveThresholds(opts);
  const meta = { sampleRate, windowMs, pauseCloseMs, ...thresholds };

  if (!isSampleSequence(pcm)) return emptyEnvelope(meta);
  const length = Number(pcm.length);
  if (!Number.isFinite(length) || length <= 0) return emptyEnvelope(meta);

  let windowSamples = Math.round((sampleRate * windowMs) / 1000);
  if (!Number.isFinite(windowSamples) || windowSamples < 1) windowSamples = 1;

  const windowCount = Math.min(Math.ceil(length / windowSamples), MAX_ENVELOPE_WINDOWS);
  const msPerSample = 1000 / sampleRate;
  /** @type {YinLipSyncEnvelopeFrame[]} */
  const frames = [];

  let silenceRunMs = 0;
  let heldShape = MOUTH_SHAPES.CLOSED;
  let lastOpenShape = MOUTH_SHAPES.CLOSED;

  for (let w = 0; w < windowCount; w += 1) {
    const from = w * windowSamples;
    const to = Math.min(length, from + windowSamples);
    let sumSq = 0;
    for (let i = from; i < to; i += 1) {
      const s = Number(pcm[i]);
      if (Number.isFinite(s)) sumSq += s * s;
    }
    const count = Math.max(1, to - from);
    const rms = Math.sqrt(sumSq / count);
    const raw = mapRmsToYinMouthShape(rms, thresholds);
    const startMs = from * msPerSample;
    const endMs = to * msPerSample;
    const silent = raw === MOUTH_SHAPES.CLOSED;

    let shape;
    if (!silent) {
      silenceRunMs = 0;
      shape = raw;
      lastOpenShape = raw;
    } else {
      if (silenceRunMs === 0) {
        // Dip begins: remember what the mouth was showing.
        heldShape = lastOpenShape;
      }
      silenceRunMs += endMs - startMs;
      // Strictly longer than the pause → closed; micro-dips hold.
      shape = silenceRunMs > pauseCloseMs + 1e-9 ? MOUTH_SHAPES.CLOSED : heldShape;
      if (shape === MOUTH_SHAPES.CLOSED) lastOpenShape = MOUTH_SHAPES.CLOSED;
    }

    frames.push({ index: w, startMs, endMs, rms, silent, shape });
  }

  const durationMs = Math.min(length, windowCount * windowSamples) * msPerSample;
  return { ...meta, durationMs, frames };
}

/**
 * Look up the mouth shape at a millisecond offset into the envelope.
 * Returns 'closed' for null / malformed envelopes, NaN, negative, or
 * at/after the end of the audio.
 *
 * @param {YinLipSyncEnvelope | null | undefined} envelope
 * @param {number} timeMs
 * @returns {'closed' | 'slight' | 'half'}
 */
export function sampleYinLipSyncEnvelopeAtMs(envelope, timeMs) {
  const t = Number(timeMs);
  if (!Number.isFinite(t) || t < 0) return MOUTH_SHAPES.CLOSED;
  const frames = envelope && typeof envelope === 'object' ? envelope.frames : null;
  if (!Array.isArray(frames) || frames.length === 0) return MOUTH_SHAPES.CLOSED;
  const durationMs = Number(envelope.durationMs);
  if (Number.isFinite(durationMs) && t >= durationMs) return MOUTH_SHAPES.CLOSED;

  // Binary search for the last frame whose startMs ≤ t.
  let lo = 0;
  let hi = frames.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const start = Number(frames[mid]?.startMs);
    if (start <= t) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (found < 0) return MOUTH_SHAPES.CLOSED;
  const shape = frames[found]?.shape;
  return shape === MOUTH_SHAPES.SLIGHT || shape === MOUTH_SHAPES.HALF
    ? shape
    : MOUTH_SHAPES.CLOSED;
}

/**
 * Look up the mouth shape at a timestamp in seconds.
 *
 * @param {YinLipSyncEnvelope | null | undefined} envelope
 * @param {number} timeSec
 * @returns {'closed' | 'slight' | 'half'}
 */
export function sampleYinLipSyncEnvelopeAtSec(envelope, timeSec) {
  const s = Number(timeSec);
  if (!Number.isFinite(s)) return MOUTH_SHAPES.CLOSED;
  return sampleYinLipSyncEnvelopeAtMs(envelope, s * 1000);
}

/**
 * Reduce an envelope to the shape-change cues a player needs to schedule,
 * honoring the same minimum switch interval as the `onRange` path (95ms).
 * A cue is emitted only when the shape differs from the last accepted shape
 * and at least `debounceMs` has passed since the last accepted change.
 * Changes skipped by the debounce are picked up by the next window once the
 * interval has elapsed, so the mouth never lags by more than one window
 * beyond the debounce.
 *
 * @param {YinLipSyncEnvelope | null | undefined} envelope
 * @param {{ debounceMs?: number }} [options]
 * @returns {Array<{ atMs: number, shape: 'closed' | 'slight' | 'half' }>}
 */
export function planYinLipSyncEnvelopeCues(envelope, options = {}) {
  const frames = envelope && typeof envelope === 'object' ? envelope.frames : null;
  if (!Array.isArray(frames) || frames.length === 0) return [];
  const debounceMs = nonNegativeOr(options?.debounceMs, 95);
  const cues = [];
  let current = MOUTH_SHAPES.CLOSED;
  /** @type {number | null} */
  let lastChangeMs = null;
  for (const frame of frames) {
    const shape =
      frame?.shape === MOUTH_SHAPES.SLIGHT || frame?.shape === MOUTH_SHAPES.HALF
        ? frame.shape
        : MOUTH_SHAPES.CLOSED;
    if (shape === current) continue;
    const atMs = Number(frame?.startMs) || 0;
    if (lastChangeMs != null && atMs - lastChangeMs < debounceMs) continue;
    cues.push({ atMs, shape });
    current = shape;
    lastChangeMs = atMs;
  }
  const durationMs = Number(envelope.durationMs);
  if (current !== MOUTH_SHAPES.CLOSED && Number.isFinite(durationMs)) {
    cues.push({ atMs: durationMs, shape: MOUTH_SHAPES.CLOSED });
  }
  return cues;
}
