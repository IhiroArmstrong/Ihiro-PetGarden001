/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Renderer-side adapter for offline neural TTS audio (Kokoro-82M, Slice 2j).
 *
 * Subscribes to the desktop bridge's neural audio channel
 * (`bridge.onNeuralTtsAudio`) and forwards decoded 24 kHz PCM plus the RMS /
 * mouth-frame envelope to an injected PCM player (Slice 2e, dependency
 * injection only — no static import). Mouth frames are normalized to
 * 'closed' | 'half' | 'open' before reaching the caller.
 *
 * - The newest `utteranceId` preempts the previous one.
 * - Late payloads / callbacks of a retired utterance are ignored.
 * - No bridge (Web build) is a silent no-op; nothing here throws.
 *
 * Not wired into any scene yet.
 */

export const NEURAL_TTS_DEFAULT_SAMPLE_RATE = 24000;
export const NEURAL_TTS_MOUTH_FRAMES = Object.freeze(['closed', 'half', 'open']);

const CLOSED = 'closed';
const RETIRED_LIMIT = 64;

/**
 * Normalize any mouth-shape value to 'closed' | 'half' | 'open'.
 * The existing lip-sync envelope vocabulary maps 'slight' -> 'half'; its widest
 * The existing lip-sync envelope vocabulary maps 'slight' -> 'half'
 * widest shape stays 'half'; 'open' is passed through. Unknown values return null.
 *
 * @param {unknown} frame
 * @returns {'closed' | 'half' | 'open' | null}
 */
export function normalizeMouthFrame(frame) {
  let value = frame;
  if (value && typeof value === 'object') {
    value = value.shape ?? value.mouth ?? value.frame ?? value.mouthFrame;
  }
  if (typeof value !== 'string') return null;
  switch (value.trim().toLowerCase()) {
    case 'closed':
    case 'close':
      return CLOSED;
    case 'slight':
      return 'half';
    case 'half':
      return 'half';
    case 'open':
    case 'wide':
      return 'open';
    default:
      return null;
  }
}

function bytesToFloat32LE(bytes) {
  const count = Math.floor(bytes.byteLength / 4);
  const out = new Float32Array(count);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < count; i += 1) out[i] = view.getFloat32(i * 4, true);
  return out;
}

function base64ToBytes(b64) {
  if (typeof b64 !== 'string') return null;
  const text = b64.trim().replace(/\s+/g, '');
  if (!text) return null;
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(text)) return null;
  const normalized = text.replace(/-/g, '+').replace(/_/g, '/');
  try {
    if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
      const buf = Buffer.from(normalized, 'base64');
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    if (typeof atob === 'function') {
      const bin = atob(normalized);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i) & 0xff;
      return out;
    }
  } catch {
    return null;
  }
  return null;
}

function samplesFromSequence(seq) {
  const out = new Float32Array(seq.length);
  for (let i = 0; i < seq.length; i += 1) {
    const n = Number(seq[i]);
    out[i] = Number.isFinite(n) ? n : 0;
  }
  return out;
}

/**
 * Decode the PCM carried by a neural audio payload into a Float32Array.
 * Supports Float32Array, ArrayBuffer (Float32 LE), numeric TypedArrays,
 * plain number arrays and `pcmBase64` (Float32 LE base64).
 *
 * @param {unknown} payload
 * @returns {{ pcm: Float32Array | null, invalid: boolean }}
 */
export function decodePcmPayload(payload) {
  if (!payload || typeof payload !== 'object') return { pcm: null, invalid: true };
  const raw = payload.pcm;
  if (raw != null) {
    if (raw instanceof ArrayBuffer) {
      if (raw.byteLength === 0 || raw.byteLength % 4 !== 0) return { pcm: null, invalid: true };
      return { pcm: bytesToFloat32LE(new Uint8Array(raw)), invalid: false };
    }
    if (ArrayBuffer.isView(raw) && !(raw instanceof DataView)) {
      if (raw.length === 0) return { pcm: null, invalid: true };
      if (raw instanceof Float32Array) return { pcm: raw, invalid: false };
      return { pcm: samplesFromSequence(raw), invalid: false };
    }
    if (Array.isArray(raw)) {
      if (raw.length === 0) return { pcm: null, invalid: true };
      return { pcm: samplesFromSequence(raw), invalid: false };
    }
    return { pcm: null, invalid: true };
  }
  if (payload.pcmBase64 != null) {
    const bytes = base64ToBytes(payload.pcmBase64);
    if (!bytes || bytes.byteLength === 0 || bytes.byteLength % 4 !== 0) {
      return { pcm: null, invalid: true };
    }
    return { pcm: bytesToFloat32LE(bytes), invalid: false };
  }
  return { pcm: null, invalid: false };
}

function normalizeUtteranceId(id) {
  if (typeof id === 'string') return id.length > 0 ? id : null;
  if (typeof id === 'number' && Number.isFinite(id)) return String(id);
  return null;
}

function safeCall(fn, ...args) {
  if (typeof fn !== 'function') return true;
  try {
    fn(...args);
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {{
 *   bridge?: { onNeuralTtsAudio?: (cb: (payload: unknown) => void) => unknown } | null,
 *   player?: { play?: (input: object) => unknown, stop?: () => unknown } | null,
 *   onMouthFrame?: (frame: 'closed' | 'half' | 'open') => void,
 *   onStateChange?: (state: object) => void
 * }} [options]
 */
export function createNeuralTtsRendererAdapter(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const bridge = opts.bridge;
  const player = opts.player && typeof opts.player === 'object' ? opts.player : null;
  const externalMouth = typeof opts.onMouthFrame === 'function' ? opts.onMouthFrame : null;
  const externalState = typeof opts.onStateChange === 'function' ? opts.onStateChange : null;

  let status = 'idle';
  let activeUtteranceId = null;
  let mouthFrame = CLOSED;
  let playbackToken = 0;
  let anonCounter = 0;
  let disposed = false;
  let unsubscribe = null;
  let hasBridge = false;
  const retired = new Set();
  const retiredOrder = [];

  function snapshot() {
    return Object.freeze({ status, activeUtteranceId, mouthFrame, hasBridge });
  }

  function emitState() {
    safeCall(externalState, snapshot());
  }

  function emitMouth(frame) {
    const normalized = normalizeMouthFrame(frame) ?? CLOSED;
    mouthFrame = normalized;
    const ok = safeCall(externalMouth, normalized);
    if (!ok && normalized !== CLOSED) {
      mouthFrame = CLOSED;
      safeCall(externalMouth, CLOSED);
    }
  }

  function stopPlayer() {
    if (!player || typeof player.stop !== 'function') return;
    try {
      const r = player.stop();
      if (r && typeof r.then === 'function') Promise.resolve(r).catch(() => {});
    } catch {
      // ignore
    }
  }

  function retire(id) {
    if (id == null || retired.has(id)) return;
    retired.add(id);
    retiredOrder.push(id);
    if (retiredOrder.length > RETIRED_LIMIT) retired.delete(retiredOrder.shift());
  }

  /** Move to idle (or disposed), dropping the active utterance and closing the mouth. */
  function settleIdle() {
    retire(activeUtteranceId);
    activeUtteranceId = null;
    if (!disposed) status = 'idle';
    emitMouth(CLOSED);
    emitState();
  }

  function finishIfCurrent(token) {
    if (disposed || token !== playbackToken || status !== 'playing') return;
    playbackToken += 1;
    settleIdle();
  }

  function startPlayback(utteranceId, pcm, sampleRate, payload) {
    playbackToken += 1;
    const token = playbackToken;
    activeUtteranceId = utteranceId;
    status = 'playing';
    emitState();

    const isCurrent = () => !disposed && token === playbackToken && status === 'playing';

    const guardedMouth = (frame) => {
      if (!isCurrent()) return;
      const normalized = normalizeMouthFrame(frame);
      if (!normalized) return;
      emitMouth(normalized);
    };

    if (!player || typeof player.play !== 'function') {
      finishIfCurrent(token);
      return;
    }

    const input = {
      utteranceId,
      pcm,
      sampleRate,
      rmsEnvelope: payload.rmsEnvelope ?? null,
      mouthFrames: payload.mouthFrames ?? null,
      onMouthFrame: guardedMouth,
      onEnded: () => finishIfCurrent(token),
      onEnd: () => finishIfCurrent(token),
      onError: () => finishIfCurrent(token)
    };

    let result;
    try {
      result = player.play(input);
    } catch {
      finishIfCurrent(token);
      return;
    }
    if (result && typeof result.then === 'function') {
      Promise.resolve(result).then(
        (value) => {
          // A resolved promise means playback finished (Slice 2e resolves on
          // natural end, stop or failure). `played: false` is a failure too.
          void value;
          finishIfCurrent(token);
        },
        () => finishIfCurrent(token)
      );
    }
  }

  function handlePayload(payload) {
    if (disposed) return;
    try {
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return;

      const id = normalizeUtteranceId(payload.utteranceId);
      if (id != null && retired.has(id) && id !== activeUtteranceId) return;

      if (payload.cancelled === true) {
        if (id != null && activeUtteranceId != null && id !== activeUtteranceId) return;
        if (status !== 'playing') return;
        playbackToken += 1;
        stopPlayer();
        settleIdle();
        return;
      }

      const decoded = decodePcmPayload(payload);
      if (decoded.invalid) return;

      let sampleRate = NEURAL_TTS_DEFAULT_SAMPLE_RATE;
      if (payload.sampleRate != null) {
        const sr = Number(payload.sampleRate);
        if (!Number.isFinite(sr) || sr <= 0) return;
        sampleRate = sr;
      }

      const pcm = decoded.pcm;
      if (!pcm) {
        if (payload.done !== true) return;
        if (id != null && activeUtteranceId != null && id !== activeUtteranceId) return;
        if (status === 'playing') {
          playbackToken += 1;
          stopPlayer();
          settleIdle();
        }
        return;
      }

      const sameUtterance =
        status === 'playing' && id != null && activeUtteranceId != null && id === activeUtteranceId;

      if (status === 'playing') {
        // New utterance preempts; same utterance replaces its previous segment.
        if (!sameUtterance) retire(activeUtteranceId);
        playbackToken += 1;
        stopPlayer();
        if (!sameUtterance) {
          emitMouth(CLOSED);
        }
      }

      const effectiveId = id ?? `anon-${(anonCounter += 1)}`;
      startPlayback(effectiveId, pcm, sampleRate, payload);
    } catch {
      try {
        if (!disposed) {
          playbackToken += 1;
          stopPlayer();
          settleIdle();
        }
      } catch {
        // ignore
      }
    }
  }

  if (bridge && typeof bridge.onNeuralTtsAudio === 'function') {
    try {
      const ret = bridge.onNeuralTtsAudio(handlePayload);
      hasBridge = true;
      if (typeof ret === 'function') unsubscribe = ret;
      else if (ret && typeof ret === 'object' && typeof ret.unsubscribe === 'function') {
        unsubscribe = () => ret.unsubscribe();
      } else if (typeof bridge.offNeuralTtsAudio === 'function') {
        unsubscribe = () => bridge.offNeuralTtsAudio(handlePayload);
      }
    } catch {
      hasBridge = false;
      unsubscribe = null;
    }
  }

  function stop() {
    if (disposed) return;
    playbackToken += 1;
    stopPlayer();
    settleIdle();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    playbackToken += 1;
    stopPlayer();
    if (typeof unsubscribe === 'function') {
      try {
        unsubscribe();
      } catch {
        // ignore
      }
    }
    unsubscribe = null;
    retire(activeUtteranceId);
    activeUtteranceId = null;
    status = 'disposed';
    emitMouth(CLOSED);
    emitState();
  }

  return {
    stop,
    dispose,
    getState: snapshot,
    /** Feed a payload directly (relay / tests); same guards as the bridge path. */
    handlePayload
  };
}
