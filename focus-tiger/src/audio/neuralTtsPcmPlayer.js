/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Renderer-side 24 kHz PCM player for offline neural TTS (Kokoro-82M) with
 * lip-sync envelope synchronization (Slice 2e).
 *
 * - Plays Float32 PCM through AudioBufferSourceNode -> GainNode -> destination,
 *   with a gentle head/tail fade to avoid click/pop artifacts.
 * - Drives `onMouthFrame(shape, elapsedMs)` from the real playback clock
 *   (`audioContext.currentTime - startTime`) using the existing
 *   `yinLipSyncEnvelope.js` envelope (closed / slight / half), read-only.
 * - `play()` preempts the current utterance; `enqueue()` appends segments
 *   that play back-to-back. `stop()` mutes, stops, clears the queue and
 *   closes the mouth.
 * - Never throws: missing AudioContext, a throwing factory, empty/invalid PCM
 *   or an invalid sample rate resolve to `{ played: false, reason }`.
 *
 * Not wired into any scene yet; callers own mute / volume policy.
 */

import {
  buildYinLipSyncEnvelope,
  sampleYinLipSyncEnvelopeAtMs
} from '../character/yinLipSyncEnvelope.js';

export const DEFAULT_NEURAL_TTS_SAMPLE_RATE = 24000;
export const DEFAULT_NEURAL_TTS_FADE_MS = 8;
export const DEFAULT_NEURAL_TTS_VOLUME = 1;
export const MOUTH_CLOSED = 'closed';

const STOP_RAMP_SEC = 0.005;
const FALLBACK_FRAME_MS = 16;

function isFinitePositive(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0;
}

export function clampNeuralTtsVolume(value, fallback = DEFAULT_NEURAL_TTS_VOLUME) {
  const n = Number(value);
  if (value == null || value === '' || !Number.isFinite(n)) {
    const f = Number(fallback);
    return Number.isFinite(f) ? Math.min(1, Math.max(0, f)) : DEFAULT_NEURAL_TTS_VOLUME;
  }
  return Math.min(1, Math.max(0, n));
}

/**
 * Convert supported PCM inputs to a Float32Array copy.
 * Accepts Float32Array, other numeric typed arrays / ArrayLike, or an
 * ArrayBuffer holding Float32 samples. Returns null when unusable.
 *
 * @param {unknown} input
 * @returns {Float32Array | null}
 */
export function toNeuralTtsFloat32Pcm(input) {
  let seq = input;
  if (seq instanceof ArrayBuffer) {
    if (seq.byteLength < 4 || seq.byteLength % 4 !== 0) return null;
    try {
      seq = new Float32Array(seq);
    } catch {
      return null;
    }
  }
  if (!seq || typeof seq === 'string') return null;
  if (seq instanceof DataView) return null;
  const isView = ArrayBuffer.isView(seq);
  if (!isView && !Array.isArray(seq)) return null;
  const length = Number(seq.length);
  if (!Number.isFinite(length) || length <= 0) return null;
  const out = new Float32Array(length);
  let finiteCount = 0;
  for (let i = 0; i < length; i += 1) {
    const s = Number(seq[i]);
    if (Number.isFinite(s)) {
      out[i] = s;
      finiteCount += 1;
    } else {
      out[i] = 0;
    }
  }
  if (finiteCount === 0) return null;
  return out;
}

function clampSample(v) {
  if (!Number.isFinite(v)) return 0;
  return v > 1 ? 1 : v < -1 ? -1 : v;
}

/**
 * Gentle cosine head/tail fade. Returns a fresh Float32Array; the caller's
 * buffer is never mutated. Fade length is clamped to half the clip.
 *
 * @param {Float32Array | ArrayLike<number>} pcm
 * @param {number} [sampleRate]
 * @param {number} [fadeMs]
 * @returns {Float32Array}
 */
export function applyGentleEdgeFade(pcm, sampleRate = DEFAULT_NEURAL_TTS_SAMPLE_RATE, fadeMs = DEFAULT_NEURAL_TTS_FADE_MS) {
  const src = toNeuralTtsFloat32Pcm(pcm) ?? new Float32Array(0);
  const length = src.length;
  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 1) out[i] = clampSample(src[i]);
  if (length === 0) return out;

  const rate = isFinitePositive(sampleRate) ? Number(sampleRate) : DEFAULT_NEURAL_TTS_SAMPLE_RATE;
  const ms = Number(fadeMs);
  const fade = Number.isFinite(ms) && ms > 0 ? ms : 0;
  let fadeSamples = Math.round((rate * fade) / 1000);
  fadeSamples = Math.min(fadeSamples, Math.floor(length / 2));
  if (fadeSamples <= 0) return out;

  for (let i = 0; i < fadeSamples; i += 1) {
    const g = 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeSamples);
    out[i] *= g;
    const j = length - 1 - i;
    out[j] *= g;
  }
  return out;
}

/**
 * Build the lip-sync envelope in yinLipSyncEnvelope.js's exact format.
 *
 * @param {Float32Array | ArrayLike<number>} pcm
 * @param {number} [sampleRate]
 * @param {object} [opts]
 */
export function extractLipSyncEnvelopeFromPcm(pcm, sampleRate = DEFAULT_NEURAL_TTS_SAMPLE_RATE, opts = {}) {
  const extra = opts && typeof opts === 'object' ? opts : {};
  const rate = isFinitePositive(sampleRate) ? Number(sampleRate) : DEFAULT_NEURAL_TTS_SAMPLE_RATE;
  return buildYinLipSyncEnvelope(pcm, { ...extra, sampleRate: rate });
}

function defaultCreateAudioContext() {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (typeof Ctor !== 'function') return null;
  return new Ctor();
}

function defaultRequestFrame(cb) {
  if (typeof globalThis.requestAnimationFrame === 'function') {
    return { kind: 'raf', id: globalThis.requestAnimationFrame(cb) };
  }
  return { kind: 'timeout', id: setTimeout(cb, FALLBACK_FRAME_MS) };
}

function defaultCancelFrame(handle) {
  if (!handle) return;
  if (handle.kind === 'raf' && typeof globalThis.cancelAnimationFrame === 'function') {
    globalThis.cancelAnimationFrame(handle.id);
  } else {
    clearTimeout(handle.id);
  }
}

function safeCall(fn, ...args) {
  if (typeof fn !== 'function') return;
  try {
    fn(...args);
  } catch {
    // Listener errors must not break playback.
  }
}

/**
 * @param {{
 *   createAudioContext?: () => any,
 *   requestFrame?: (cb: () => void) => any,
 *   cancelFrame?: (handle: any) => void,
 *   volume?: number,
 *   fadeMs?: number,
 *   sampleRate?: number,
 *   onMouthFrame?: (shape: string, elapsedMs: number) => void,
 *   onEnd?: (info: object) => void,
 *   closeContextOnDestroy?: boolean
 * }} [options]
 */
export function createNeuralTtsPcmPlayer(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const createAudioContext =
    typeof opts.createAudioContext === 'function' ? opts.createAudioContext : defaultCreateAudioContext;
  const requestFrame = typeof opts.requestFrame === 'function' ? opts.requestFrame : defaultRequestFrame;
  const cancelFrame = typeof opts.cancelFrame === 'function' ? opts.cancelFrame : defaultCancelFrame;
  const defaultSampleRate = isFinitePositive(opts.sampleRate)
    ? Number(opts.sampleRate)
    : DEFAULT_NEURAL_TTS_SAMPLE_RATE;
  const fadeMs = Number.isFinite(Number(opts.fadeMs)) && Number(opts.fadeMs) >= 0
    ? Number(opts.fadeMs)
    : DEFAULT_NEURAL_TTS_FADE_MS;

  let volume = clampNeuralTtsVolume(opts.volume);
  let ctx = null;
  let ctxOwned = false;
  let destroyed = false;
  let generation = 0;
  /** @type {null | { source: any, gain: any, envelope: any, startTime: number, durationSec: number, frameHandle: any, resolve: Function, settled: boolean, onMouthFrame: Function, onEnd: Function, lastShape: string | null, segmentIndex: number }} */
  let active = null;
  /** @type {Array<{ pcm: Float32Array, sampleRate: number, volume: number | null, fadeMs: number, envelopeOpts: object, onMouthFrame: Function, onEnd: Function, resolve: Function }>} */
  let queue = [];
  let segmentCounter = 0;
  let starting = false;

  function emitMouth(shape, elapsedMs, listener) {
    safeCall(listener ?? opts.onMouthFrame, shape, elapsedMs);
  }

  function ensureContext() {
    if (ctx) return { ok: true };
    let created;
    try {
      created = createAudioContext();
    } catch {
      return { ok: false, reason: 'audio-context-error' };
    }
    if (!created || typeof created.createBuffer !== 'function' || typeof created.createBufferSource !== 'function') {
      return { ok: false, reason: 'no-audio-context' };
    }
    ctx = created;
    ctxOwned = true;
    return { ok: true };
  }

  async function resumeIfNeeded() {
    try {
      if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        await Promise.resolve(ctx.resume()).catch(() => {});
      }
    } catch {
      // ignore
    }
  }

  function cancelActiveFrame(seg) {
    if (seg && seg.frameHandle != null) {
      try {
        cancelFrame(seg.frameHandle);
      } catch {
        // ignore
      }
      seg.frameHandle = null;
    }
  }

  function disconnectSegment(seg) {
    try {
      seg.source.onended = null;
    } catch {
      // ignore
    }
    try {
      seg.source.disconnect();
    } catch {
      // ignore
    }
    try {
      seg.gain.disconnect();
    } catch {
      // ignore
    }
  }

  function settle(seg, info) {
    if (!seg || seg.settled) return;
    seg.settled = true;
    safeCall(seg.onEnd ?? opts.onEnd, info);
    try {
      seg.resolve({ played: true, ...info });
    } catch {
      // ignore
    }
  }

  function currentElapsedMs(seg) {
    const now = Number(ctx?.currentTime);
    if (!Number.isFinite(now)) return 0;
    return Math.max(0, (now - seg.startTime) * 1000);
  }

  function tick(seg, gen) {
    if (gen !== generation || active !== seg) return;
    seg.frameHandle = null;
    const elapsedMs = currentElapsedMs(seg);
    if (elapsedMs >= seg.durationSec * 1000 - 1e-6) {
      finishNaturally(seg, gen);
      return;
    }
    const shape = sampleYinLipSyncEnvelopeAtMs(seg.envelope, elapsedMs);
    if (shape !== seg.lastShape) {
      seg.lastShape = shape;
      emitMouth(shape, elapsedMs, seg.onMouthFrame);
    }
    scheduleFrame(seg, gen);
  }

  function scheduleFrame(seg, gen) {
    try {
      seg.frameHandle = requestFrame(() => tick(seg, gen));
    } catch {
      seg.frameHandle = null;
    }
  }

  function finishNaturally(seg, gen) {
    if (gen !== generation || active !== seg) return;
    active = null;
    cancelActiveFrame(seg);
    try {
      seg.source.stop();
    } catch {
      // already stopped
    }
    disconnectSegment(seg);
    const durationMs = seg.durationSec * 1000;
    seg.lastShape = MOUTH_CLOSED;
    emitMouth(MOUTH_CLOSED, durationMs, seg.onMouthFrame);
    const hasNext = queue.length > 0;
    settle(seg, {
      completed: true,
      stopped: false,
      segmentIndex: seg.segmentIndex,
      durationMs,
      queueRemaining: queue.length
    });
    if (hasNext && gen === generation) {
      const next = queue.shift();
      startSegment(next, gen).catch(() => {});
    }
  }

  function stopActive(reason) {
    const seg = active;
    if (!seg) return;
    active = null;
    cancelActiveFrame(seg);
    const elapsedMs = currentElapsedMs(seg);
    try {
      const g = seg.gain?.gain;
      const now = Number(ctx?.currentTime) || 0;
      if (g && typeof g.cancelScheduledValues === 'function') {
        g.cancelScheduledValues(now);
        if (typeof g.setValueAtTime === 'function') g.setValueAtTime(g.value ?? volume, now);
        if (typeof g.linearRampToValueAtTime === 'function') g.linearRampToValueAtTime(0, now + STOP_RAMP_SEC);
      } else if (g) {
        g.value = 0;
      }
    } catch {
      // ignore
    }
    try {
      seg.source.stop();
    } catch {
      // ignore
    }
    disconnectSegment(seg);
    seg.lastShape = MOUTH_CLOSED;
    emitMouth(MOUTH_CLOSED, elapsedMs, seg.onMouthFrame);
    settle(seg, {
      completed: false,
      stopped: true,
      reason,
      segmentIndex: seg.segmentIndex,
      elapsedMs
    });
  }

  function clearQueue(reason) {
    const pending = queue;
    queue = [];
    for (const item of pending) {
      safeCall(item.onEnd ?? opts.onEnd, {
        completed: false,
        stopped: true,
        reason,
        queued: true
      });
      try {
        item.resolve({ played: false, reason: 'stopped-before-start', stopReason: reason });
      } catch {
        // ignore
      }
    }
  }

  async function startSegment(item, gen) {
    const ready = ensureContext();
    if (!ready.ok) {
      try {
        item.resolve({ played: false, reason: ready.reason });
      } catch {
        // ignore
      }
      return;
    }
    starting = true;
    try {
      await resumeIfNeeded();
    } finally {
      starting = false;
    }
    if (gen !== generation || destroyed) {
      try {
        item.resolve({ played: false, reason: 'stopped-before-start' });
      } catch {
        // ignore
      }
      return;
    }
    let source;
    let gain;
    try {
      const buffer = ctx.createBuffer(1, item.pcm.length, item.sampleRate);
      if (typeof buffer.copyToChannel === 'function') {
        buffer.copyToChannel(item.pcm, 0);
      } else {
        buffer.getChannelData(0).set(item.pcm);
      }
      source = ctx.createBufferSource();
      source.buffer = buffer;
      gain = ctx.createGain();
      const segVolume = item.volume == null ? volume : clampNeuralTtsVolume(item.volume, volume);
      if (gain.gain) gain.gain.value = segVolume;
      source.connect(gain);
      gain.connect(ctx.destination);
    } catch {
      try {
        item.resolve({ played: false, reason: 'audio-context-error' });
      } catch {
        // ignore
      }
      return;
    }

    const seg = {
      source,
      gain,
      envelope: extractLipSyncEnvelopeFromPcm(item.pcm, item.sampleRate, item.envelopeOpts),
      startTime: Number(ctx.currentTime) || 0,
      durationSec: item.pcm.length / item.sampleRate,
      frameHandle: null,
      resolve: item.resolve,
      settled: false,
      onMouthFrame: item.onMouthFrame,
      onEnd: item.onEnd,
      lastShape: null,
      segmentIndex: segmentCounter++
    };
    active = seg;
    source.onended = () => {
      if (active === seg) finishNaturally(seg, gen);
    };
    try {
      source.start(0);
    } catch {
      active = null;
      disconnectSegment(seg);
      try {
        item.resolve({ played: false, reason: 'audio-context-error' });
      } catch {
        // ignore
      }
      return;
    }
    // Emit the opening mouth shape immediately from the real clock (t = 0).
    const shape = sampleYinLipSyncEnvelopeAtMs(seg.envelope, currentElapsedMs(seg));
    seg.lastShape = shape;
    emitMouth(shape, currentElapsedMs(seg), seg.onMouthFrame);
    scheduleFrame(seg, gen);
  }

  function normalizeRequest(input, callOpts) {
    const o = callOpts && typeof callOpts === 'object' ? callOpts : {};
    let pcmInput = input;
    let rateInput = o.sampleRate;
    if (input && typeof input === 'object' && !ArrayBuffer.isView(input) && !Array.isArray(input) && !(input instanceof ArrayBuffer)) {
      pcmInput = input.pcm;
      if (rateInput == null && input.sampleRate != null) rateInput = input.sampleRate;
    }
    if (rateInput != null && !isFinitePositive(rateInput)) {
      return { ok: false, reason: 'invalid-sample-rate' };
    }
    const pcm = toNeuralTtsFloat32Pcm(pcmInput);
    if (!pcm) return { ok: false, reason: 'empty-pcm' };
    const sampleRate = rateInput != null ? Number(rateInput) : defaultSampleRate;
    const segFade = Number.isFinite(Number(o.fadeMs)) && Number(o.fadeMs) >= 0 ? Number(o.fadeMs) : fadeMs;
    return {
      ok: true,
      item: {
        pcm: applyGentleEdgeFade(pcm, sampleRate, segFade),
        sampleRate,
        volume: o.volume == null ? null : clampNeuralTtsVolume(o.volume, volume),
        fadeMs: segFade,
        envelopeOpts: o.envelope && typeof o.envelope === 'object' ? o.envelope : {},
        onMouthFrame: typeof o.onMouthFrame === 'function' ? o.onMouthFrame : null,
        onEnd: typeof o.onEnd === 'function' ? o.onEnd : null
      }
    };
  }

  function submit(input, callOpts, mode) {
    return new Promise((resolve) => {
      if (destroyed) {
        resolve({ played: false, reason: 'destroyed' });
        return;
      }
      const norm = normalizeRequest(input, callOpts);
      if (!norm.ok) {
        resolve({ played: false, reason: norm.reason });
        return;
      }
      const ready = ensureContext();
      if (!ready.ok) {
        resolve({ played: false, reason: ready.reason });
        return;
      }
      const item = { ...norm.item, resolve };
      const queued = mode === 'queue' || callOpts?.queue === true || callOpts?.mode === 'queue';
      if (queued && (active || starting || queue.length > 0)) {
        queue.push(item);
        return;
      }
      if (!queued) {
        generation += 1;
        stopActive('preempted');
        clearQueue('preempted');
      }
      const gen = generation;
      startSegment(item, gen).catch(() => {
        resolve({ played: false, reason: 'audio-context-error' });
      });
    });
  }

  return {
    /** Start immediately, preempting any current utterance and clearing the queue. */
    play(input, callOpts = {}) {
      return submit(input, callOpts, 'play');
    },
    /** Append after the current utterance (starts immediately when idle). */
    enqueue(input, callOpts = {}) {
      return submit(input, callOpts, 'queue');
    },
    /** Immediately mute/stop, clear the queue and close the mouth. */
    stop() {
      generation += 1;
      const wasPlaying = Boolean(active) || queue.length > 0;
      stopActive('stopped');
      clearQueue('stopped');
      if (!active) {
        // Ensure mouth is closed even when idle.
        if (!wasPlaying) emitMouth(MOUTH_CLOSED, 0, null);
      }
      return { stopped: wasPlaying };
    },
    setVolume(v) {
      volume = clampNeuralTtsVolume(v, volume);
      if (active?.gain?.gain) {
        try {
          active.gain.gain.value = volume;
        } catch {
          // ignore
        }
      }
      return volume;
    },
    getVolume() {
      return volume;
    },
    isPlaying() {
      return Boolean(active);
    },
    getQueueLength() {
      return queue.length;
    },
    destroy() {
      generation += 1;
      stopActive('destroyed');
      clearQueue('destroyed');
      destroyed = true;
      if (ctx && ctxOwned && opts.closeContextOnDestroy !== false && typeof ctx.close === 'function') {
        try {
          Promise.resolve(ctx.close()).catch(() => {});
        } catch {
          // ignore
        }
      }
      ctx = null;
    }
  };
}
