/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Yin local neural TTS (Slice 2b): Kokoro-82M ONNX inference engine.
 *
 * Pipeline (EN bf_emma / JA jf_alpha):
 *   text → zero-GPL G2P (`kokoroPhonemizer.js`) → framed token chunks
 *   (`kokoroVocab.js`, ≤ 510 content tokens, pad 0 at both ends)
 *   → 256-dim style slice from the voice `.bin`
 *   → ONNX Runtime (`onnxruntime-node`, loaded lazily) → 24 kHz Float32 PCM
 *   → RMS mouth envelope (`src/character/yinLipSyncEnvelope.js`).
 *
 * Zero GPL: no `kokoro-js`, no espeak-ng. No npm dependency is added;
 * `onnxruntime-node` is imported dynamically and its absence degrades to a
 * structured result.
 *
 * Every public method resolves to a structured result and never throws.
 * This module is standalone: it is not wired into `ttsProvider.js` yet.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { phonemizeForKokoro } from './kokoroPhonemizer.js';
import { KOKORO_MAX_PHONEME_TOKENS, KOKORO_PAD_TOKEN_ID } from './kokoroVocab.js';
import {
  NEURAL_TTS_DEFAULT_VOICES,
  resolveNeuralTtsVoiceForLocale
} from './neuralTtsConfig.js';
import {
  NEURAL_TTS_MODEL_FILE,
  NEURAL_TTS_VOICE_BF_EMMA,
  NEURAL_TTS_VOICE_JF_ALPHA,
  getModelReadiness,
  resolveManifestAssetPath,
  resolveNeuralTtsModelsDir
} from './neuralTtsModelStore.js';
import { buildYinLipSyncEnvelope } from '../../src/character/yinLipSyncEnvelope.js';

/** Kokoro-82M output sample rate. */
export const KOKORO_SAMPLE_RATE = 24000;

/** Style vector width of Kokoro-82M v1.0 voices. */
export const KOKORO_STYLE_DIM = 256;

/** Rows in a Kokoro-82M v1.0 voice file (one per phoneme count, 1..510). */
export const KOKORO_STYLE_ROWS = KOKORO_MAX_PHONEME_TOKENS;

/** Structured failure reasons. */
export const KOKORO_ENGINE_REASON = Object.freeze({
  EMPTY_TEXT: 'empty_text',
  UNSUPPORTED_LOCALE: 'unsupported_locale',
  UNSUPPORTED_VOICE: 'unsupported_voice',
  NO_PHONEMES: 'no_phonemes',
  MODEL_NOT_READY: 'model_not_ready',
  VOICE_STYLE_MISSING: 'voice_style_missing',
  VOICE_STYLE_INVALID: 'voice_style_invalid',
  ONNX_RUNTIME_UNAVAILABLE: 'onnx_runtime_unavailable',
  SESSION_CREATE_FAILED: 'session_create_failed',
  INFERENCE_FAILED: 'inference_failed',
  INVALID_AUDIO_OUTPUT: 'invalid_audio_output',
  CANCELLED: 'cancelled',
  DISPOSED: 'disposed'
});

/** Voice id → asset path relative to the models dir (store layout). */
export const KOKORO_VOICE_FILES = Object.freeze({
  bf_emma: NEURAL_TTS_VOICE_BF_EMMA,
  jf_alpha: NEURAL_TTS_VOICE_JF_ALPHA
});

const VOICE_ID_PATTERN = /^[a-z]{2}_[a-z0-9]+$/;

/**
 * @param {string} reason
 * @param {string} message
 * @param {Record<string, unknown>} [extra]
 */
function fail(reason, message, extra = {}) {
  return { ok: false, reason, message, ...extra };
}

/**
 * @param {unknown} err
 * @returns {string}
 */
function errorMessage(err) {
  if (err && typeof err === 'object' && typeof (/** @type {any} */ (err).message) === 'string') {
    return /** @type {any} */ (err).message;
  }
  return String(err ?? 'unknown error');
}

/**
 * Resolve language + voice. Explicit voice wins when it is a known default
 * voice or a well-formed Kokoro voice id; otherwise the locale decides.
 *
 * @param {{ locale?: unknown, lang?: unknown, voice?: unknown, voiceId?: unknown }} request
 * @returns {{ ok: true, lang: 'en' | 'ja', voiceId: string, g2pLocale: string } | { ok: false, reason: string, message: string }}
 */
export function resolveKokoroVoice(request = {}) {
  const requestedVoice = request.voiceId ?? request.voice;
  if (requestedVoice !== undefined && requestedVoice !== null && requestedVoice !== '') {
    if (typeof requestedVoice !== 'string' || !VOICE_ID_PATTERN.test(requestedVoice.trim().toLowerCase())) {
      return { ok: false, reason: KOKORO_ENGINE_REASON.UNSUPPORTED_VOICE, message: 'voice id is not a Kokoro voice id' };
    }
    const voiceId = requestedVoice.trim().toLowerCase();
    if (voiceId.startsWith('jf') || voiceId.startsWith('jm')) {
      return { ok: true, lang: 'ja', voiceId, g2pLocale: 'ja' };
    }
    if (voiceId.startsWith('b')) {
      return { ok: true, lang: 'en', voiceId, g2pLocale: 'en-gb' };
    }
    if (voiceId.startsWith('a')) {
      return { ok: true, lang: 'en', voiceId, g2pLocale: 'en-us' };
    }
    return { ok: false, reason: KOKORO_ENGINE_REASON.UNSUPPORTED_VOICE, message: 'voice language is not supported (EN / JA only)' };
  }
  const locale = request.locale ?? request.lang ?? 'en';
  const mapped = resolveNeuralTtsVoiceForLocale(locale);
  if (!mapped) {
    return { ok: false, reason: KOKORO_ENGINE_REASON.UNSUPPORTED_LOCALE, message: 'locale is not supported by the neural engine (EN / JA only)' };
  }
  const lang = mapped.voiceId === NEURAL_TTS_DEFAULT_VOICES.ja.voiceId ? 'ja' : 'en';
  return { ok: true, lang, voiceId: mapped.voiceId, g2pLocale: mapped.g2pLocale };
}

/**
 * Relative voice asset path for a voice id.
 * @param {string} voiceId
 * @returns {string}
 */
export function kokoroVoiceRelativePath(voiceId) {
  return KOKORO_VOICE_FILES[voiceId] || `voices/${voiceId}.bin`;
}

/**
 * Decode a voice style file (raw little-endian Float32, row-major
 * [rows][1?][256]) into a Float32Array view.
 *
 * @param {unknown} bytes Buffer / Uint8Array
 * @returns {{ ok: true, data: Float32Array, rows: number } | { ok: false, reason: string, message: string }}
 */
export function decodeKokoroVoiceStyle(bytes) {
  if (!bytes || !(bytes instanceof Uint8Array)) {
    return { ok: false, reason: KOKORO_ENGINE_REASON.VOICE_STYLE_INVALID, message: 'voice style file is not binary data' };
  }
  if (bytes.byteLength === 0 || bytes.byteLength % (KOKORO_STYLE_DIM * 4) !== 0) {
    return { ok: false, reason: KOKORO_ENGINE_REASON.VOICE_STYLE_INVALID, message: 'voice style file size is not a whole number of 256-float rows' };
  }
  const floats = new Float32Array(bytes.byteLength / 4);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < floats.length; i += 1) floats[i] = view.getFloat32(i * 4, true);
  for (let i = 0; i < floats.length; i += 1) {
    if (!Number.isFinite(floats[i])) {
      return { ok: false, reason: KOKORO_ENGINE_REASON.VOICE_STYLE_INVALID, message: 'voice style file contains non-finite values' };
    }
  }
  return { ok: true, data: floats, rows: floats.length / KOKORO_STYLE_DIM };
}

/**
 * Pick the 256-dim style row for a phoneme count.
 *
 * Kokoro convention (kokoro / kokoro-onnx): a voice pack holds one style
 * vector per phoneme count, and `n` phonemes use row `n - 1`. The row is
 * clamped into `[0, rows - 1]` so short or oversized inputs stay safe.
 *
 * @param {Float32Array} data decoded voice file
 * @param {number} phonemeCount content tokens (excluding the two pads)
 * @returns {{ style: Float32Array, row: number, clamped: boolean }}
 */
export function selectKokoroStyleVector(data, phonemeCount) {
  const rows = Math.floor(data.length / KOKORO_STYLE_DIM);
  const n = Number.isFinite(Number(phonemeCount)) ? Math.floor(Number(phonemeCount)) : 1;
  const wanted = n - 1;
  const row = Math.min(Math.max(wanted, 0), Math.max(rows - 1, 0));
  return {
    style: Float32Array.from(data.subarray(row * KOKORO_STYLE_DIM, (row + 1) * KOKORO_STYLE_DIM)),
    row,
    clamped: row !== wanted
  };
}

/**
 * Extract the waveform tensor from a session.run result.
 * Prefers `waveform`, then `audio`, then the first output.
 *
 * @param {unknown} outputs
 * @returns {Float32Array | null}
 */
export function extractKokoroWaveform(outputs) {
  if (!outputs || typeof outputs !== 'object') return null;
  const record = /** @type {Record<string, any>} */ (outputs);
  let tensor = record.waveform ?? record.audio ?? null;
  if (!tensor) {
    const firstKey = Object.keys(record)[0];
    tensor = firstKey ? record[firstKey] : null;
  }
  const data = tensor && typeof tensor === 'object' && 'data' in tensor ? tensor.data : tensor;
  if (data instanceof Float32Array) return data;
  if (ArrayBuffer.isView(data) && typeof data !== 'string' && !(data instanceof DataView)) {
    return Float32Array.from(/** @type {any} */ (data));
  }
  if (Array.isArray(data)) return Float32Array.from(data, (v) => (Number.isFinite(Number(v)) ? Number(v) : 0));
  return null;
}

/**
 * @param {unknown} speed
 * @returns {number}
 */
function normalizeSpeed(speed) {
  const n = Number(speed);
  if (!Number.isFinite(n) || n <= 0) return 1;
  return Math.min(Math.max(n, 0.5), 2);
}

/**
 * Create a Kokoro ONNX inference engine.
 *
 * @param {{
 *   modelsDir?: string,
 *   userDataDir?: string,
 *   modelStore?: { getModelReadiness?: (options?: any) => Promise<any> | any },
 *   loadRuntime?: () => Promise<any>,
 *   createInferenceSession?: (modelPath: string, runtime: any) => Promise<any>,
 *   createTensor?: (type: string, data: any, dims: number[], runtime: any) => any,
 *   readVoiceStyleFile?: (filePath: string) => Promise<Uint8Array>,
 *   phonemize?: typeof phonemizeForKokoro,
 *   buildEnvelope?: typeof buildYinLipSyncEnvelope,
 *   jaTokenizer?: Function,
 *   speed?: number
 * }} [options]
 */
export function createKokoroOnnxEngine(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const store = opts.modelStore && typeof opts.modelStore === 'object' ? opts.modelStore : null;
  const readinessFn = store && typeof store.getModelReadiness === 'function'
    ? (o) => store.getModelReadiness(o)
    : getModelReadiness;
  const loadRuntime = typeof opts.loadRuntime === 'function'
    ? opts.loadRuntime
    : () => import('onnxruntime-node');
  const readVoiceStyleFile = typeof opts.readVoiceStyleFile === 'function'
    ? opts.readVoiceStyleFile
    : (filePath) => fs.readFile(filePath);
  const phonemize = typeof opts.phonemize === 'function' ? opts.phonemize : phonemizeForKokoro;
  const buildEnvelope = typeof opts.buildEnvelope === 'function' ? opts.buildEnvelope : buildYinLipSyncEnvelope;
  const defaultSpeed = normalizeSpeed(opts.speed ?? 1);

  let runtime = null;
  let runtimePromise = null;
  /** @type {Promise<any> | null} */
  let sessionPromise = null;
  let session = null;
  let disposed = false;
  /** Generation counter: bumped by stop() / dispose() / a newer synthesize(). */
  let generation = 0;
  let inFlight = 0;
  /** @type {Map<string, Promise<any>>} */
  const styleCache = new Map();

  async function getRuntime() {
    if (runtime) return runtime;
    if (!runtimePromise) {
      runtimePromise = Promise.resolve()
        .then(() => loadRuntime())
        .then((mod) => {
          const resolved = mod && mod.default && !mod.Tensor && !mod.InferenceSession ? mod.default : mod;
          if (!resolved || (!resolved.InferenceSession && typeof opts.createInferenceSession !== 'function')) {
            throw new Error('onnxruntime-node did not expose InferenceSession');
          }
          runtime = resolved;
          return resolved;
        })
        .catch((err) => {
          runtimePromise = null;
          throw err;
        });
    }
    return runtimePromise;
  }

  async function getSession(modelPath) {
    if (session) return session;
    if (!sessionPromise) {
      sessionPromise = (async () => {
        let rt = runtime;
        if (!rt && (typeof opts.createInferenceSession !== 'function' || typeof opts.createTensor !== 'function')) {
          rt = await getRuntime();
        } else if (!rt && typeof opts.createInferenceSession === 'function') {
          try {
            rt = await getRuntime();
          } catch {
            rt = null; // injected session factory may not need the runtime
          }
        }
        const created = typeof opts.createInferenceSession === 'function'
          ? await opts.createInferenceSession(modelPath, rt)
          : await rt.InferenceSession.create(modelPath);
        if (!created || typeof created.run !== 'function') {
          throw new Error('inference session has no run()');
        }
        return created;
      })()
        .then((created) => {
          if (disposed) {
            releaseSession(created);
            throw Object.assign(new Error('engine disposed'), { kokoroDisposed: true });
          }
          session = created;
          return created;
        })
        .catch((err) => {
          sessionPromise = null;
          throw err;
        });
    }
    return sessionPromise;
  }

  function releaseSession(target) {
    if (!target) return;
    try {
      const released = typeof target.release === 'function' ? target.release() : undefined;
      if (released && typeof released.catch === 'function') released.catch(() => {});
    } catch {
      /* ignore release errors */
    }
    try {
      if (typeof target.dispose === 'function' && typeof target.release !== 'function') target.dispose();
    } catch {
      /* ignore */
    }
  }

  function makeTensor(type, data, dims) {
    if (typeof opts.createTensor === 'function') return opts.createTensor(type, data, dims, runtime);
    if (!runtime || typeof runtime.Tensor !== 'function') {
      throw new Error('onnxruntime Tensor constructor unavailable');
    }
    return new runtime.Tensor(type, data, dims);
  }

  async function loadStyle(modelsDir, voiceId) {
    const rel = kokoroVoiceRelativePath(voiceId);
    const resolved = resolveManifestAssetPath(modelsDir, rel);
    if (!resolved.ok) {
      return { ok: false, reason: KOKORO_ENGINE_REASON.VOICE_STYLE_MISSING, message: resolved.reason };
    }
    const key = resolved.absolutePath;
    if (!styleCache.has(key)) {
      styleCache.set(key, (async () => {
        let bytes;
        try {
          bytes = await readVoiceStyleFile(key);
        } catch (err) {
          const code = err && typeof err === 'object' ? /** @type {any} */ (err).code : '';
          if (code === 'ENOENT' || code === 'ENOTDIR') {
            return { ok: false, reason: KOKORO_ENGINE_REASON.VOICE_STYLE_MISSING, message: `voice style file is missing: ${rel}` };
          }
          return { ok: false, reason: KOKORO_ENGINE_REASON.VOICE_STYLE_MISSING, message: `voice style file is unreadable: ${rel}` };
        }
        return decodeKokoroVoiceStyle(bytes);
      })().then((result) => {
        if (!result.ok) styleCache.delete(key);
        return result;
      }));
    }
    return styleCache.get(key);
  }

  function tokenInputName(activeSession) {
    const names = Array.isArray(activeSession?.inputNames) ? activeSession.inputNames : null;
    if (names && names.includes('input_ids')) return 'input_ids';
    if (names && names.includes('tokens')) return 'tokens';
    return 'input_ids';
  }

  /**
   * @param {unknown} text
   * @param {{ locale?: string, lang?: string, voice?: string, voiceId?: string, speed?: number }} [request]
   */
  async function synthesize(text, request = {}) {
    const req = request && typeof request === 'object' ? request : {};
    if (disposed) return fail(KOKORO_ENGINE_REASON.DISPOSED, 'engine has been disposed');
    if (typeof text !== 'string' || !text.trim()) {
      return fail(KOKORO_ENGINE_REASON.EMPTY_TEXT, 'nothing to synthesize');
    }
    const voice = resolveKokoroVoice(req);
    if (!voice.ok) return fail(voice.reason, voice.message);

    // A new utterance supersedes any older in-flight one.
    generation += 1;
    const myGeneration = generation;
    inFlight += 1;
    const cancelled = () => disposed
      ? fail(KOKORO_ENGINE_REASON.DISPOSED, 'engine has been disposed')
      : fail(KOKORO_ENGINE_REASON.CANCELLED, 'synthesis was cancelled');
    const stale = () => disposed || myGeneration !== generation;

    try {
      let readiness;
      try {
        readiness = await readinessFn({
          modelsDir: opts.modelsDir,
          userDataDir: opts.userDataDir
        });
      } catch (err) {
        readiness = { ready: false, status: 'storage_unavailable', reason: errorMessage(err) };
      }
      if (stale()) return cancelled();
      if (!readiness || readiness.ready !== true) {
        const missing = Array.isArray(readiness?.missingAssets) ? readiness.missingAssets : [];
        const corrupt = Array.isArray(readiness?.corruptAssets) ? readiness.corruptAssets : [];
        const voiceRel = kokoroVoiceRelativePath(voice.voiceId);
        const modelBad = missing.includes(NEURAL_TTS_MODEL_FILE) || corrupt.includes(NEURAL_TTS_MODEL_FILE);
        const voiceBad = !modelBad && (missing.includes(voiceRel) || corrupt.includes(voiceRel));
        return fail(
          voiceBad ? KOKORO_ENGINE_REASON.VOICE_STYLE_MISSING : KOKORO_ENGINE_REASON.MODEL_NOT_READY,
          `neural TTS assets are not ready (${readiness?.status ?? 'unknown'})`,
          { storeStatus: readiness?.status ?? null }
        );
      }
      const modelsDir = typeof readiness.modelsDir === 'string' && readiness.modelsDir
        ? readiness.modelsDir
        : resolveNeuralTtsModelsDir({ modelsDir: opts.modelsDir, userDataDir: opts.userDataDir });

      let phonemized;
      try {
        phonemized = phonemize(text, {
          lang: voice.g2pLocale,
          voice: voice.voiceId,
          ...(typeof opts.jaTokenizer === 'function' ? { jaTokenizer: opts.jaTokenizer } : {})
        });
      } catch (err) {
        return fail(KOKORO_ENGINE_REASON.NO_PHONEMES, `phonemizer failed: ${errorMessage(err)}`);
      }
      const chunks = Array.isArray(phonemized?.chunks)
        ? phonemized.chunks.filter((c) => Array.isArray(c?.tokenIds) && c.tokenIds.length > 2)
        : [];
      if (!chunks.length) return fail(KOKORO_ENGINE_REASON.NO_PHONEMES, 'text produced no Kokoro phonemes');

      const styleFile = await loadStyle(modelsDir, voice.voiceId);
      if (stale()) return cancelled();
      if (!styleFile.ok) return fail(styleFile.reason, styleFile.message);

      let activeSession;
      try {
        activeSession = await getSession(path.join(modelsDir, NEURAL_TTS_MODEL_FILE));
      } catch (err) {
        if (stale()) return cancelled();
        if (typeof opts.createInferenceSession !== 'function' && !runtime) {
          return fail(KOKORO_ENGINE_REASON.ONNX_RUNTIME_UNAVAILABLE, `onnxruntime-node is unavailable: ${errorMessage(err)}`);
        }
        return fail(KOKORO_ENGINE_REASON.SESSION_CREATE_FAILED, `could not create inference session: ${errorMessage(err)}`);
      }
      if (stale()) return cancelled();

      const speed = normalizeSpeed(req.speed ?? defaultSpeed);
      const inputName = tokenInputName(activeSession);
      /** @type {Float32Array[]} */
      const pieces = [];
      const styleRows = [];
      for (const chunk of chunks) {
        const ids = chunk.tokenIds.slice(0, KOKORO_MAX_PHONEME_TOKENS + 2);
        if (ids[0] !== KOKORO_PAD_TOKEN_ID) ids.unshift(KOKORO_PAD_TOKEN_ID);
        if (ids[ids.length - 1] !== KOKORO_PAD_TOKEN_ID) ids.push(KOKORO_PAD_TOKEN_ID);
        const contentLen = ids.length - 2;
        const picked = selectKokoroStyleVector(styleFile.data, contentLen);
        styleRows.push(picked.row);
        let outputs;
        try {
          const feeds = {
            [inputName]: makeTensor('int64', BigInt64Array.from(ids, (v) => BigInt(v)), [1, ids.length]),
            style: makeTensor('float32', picked.style, [1, KOKORO_STYLE_DIM]),
            speed: makeTensor('float32', Float32Array.from([speed]), [1])
          };
          outputs = await activeSession.run(feeds);
        } catch (err) {
          if (stale()) return cancelled();
          return fail(KOKORO_ENGINE_REASON.INFERENCE_FAILED, `ONNX inference failed: ${errorMessage(err)}`);
        }
        if (stale()) return cancelled();
        const wave = extractKokoroWaveform(outputs);
        if (!wave) return fail(KOKORO_ENGINE_REASON.INVALID_AUDIO_OUTPUT, 'ONNX output did not contain a waveform');
        pieces.push(wave);
      }

      const total = pieces.reduce((sum, p) => sum + p.length, 0);
      const pcm = new Float32Array(total);
      let offset = 0;
      for (const piece of pieces) {
        pcm.set(piece, offset);
        offset += piece.length;
      }
      let envelope;
      try {
        envelope = buildEnvelope(pcm, { sampleRate: KOKORO_SAMPLE_RATE });
      } catch {
        envelope = null;
      }
      const frames = Array.isArray(envelope?.frames) ? envelope.frames : [];
      return {
        ok: true,
        pcm,
        sampleRate: KOKORO_SAMPLE_RATE,
        durationMs: (pcm.length / KOKORO_SAMPLE_RATE) * 1000,
        rmsEnvelope: frames.map((f) => f.rms),
        mouthFrames: frames,
        envelope,
        lang: voice.lang,
        voiceId: voice.voiceId,
        speed,
        chunkCount: chunks.length,
        styleRows,
        phonemes: typeof phonemized.phonemes === 'string' ? phonemized.phonemes : ''
      };
    } catch (err) {
      if (stale()) return cancelled();
      return fail(KOKORO_ENGINE_REASON.INFERENCE_FAILED, `synthesis failed: ${errorMessage(err)}`);
    } finally {
      inFlight = Math.max(0, inFlight - 1);
    }
  }

  /** Cancel in-flight synthesis. Never throws. */
  function stop() {
    const hadInFlight = inFlight > 0;
    generation += 1;
    return { ok: false, reason: KOKORO_ENGINE_REASON.CANCELLED, message: 'synthesis was cancelled', cancelledInFlight: hadInFlight };
  }

  /** Release the ONNX session and caches. Idempotent. Never throws. */
  async function dispose() {
    const already = disposed;
    disposed = true;
    generation += 1;
    const target = session;
    session = null;
    sessionPromise = null;
    styleCache.clear();
    runtime = null;
    runtimePromise = null;
    releaseSession(target);
    return { ok: true, disposed: true, alreadyDisposed: already };
  }

  return {
    synthesize,
    stop,
    dispose,
    isDisposed: () => disposed,
    getState: () => ({ disposed, inFlight, generation, sessionLoaded: Boolean(session) })
  };
}
