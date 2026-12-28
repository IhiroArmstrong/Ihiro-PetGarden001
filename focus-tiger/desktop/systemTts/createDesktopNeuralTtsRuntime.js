/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Kokoro-82M neural TTS · desktop main-process assembly (thin, testable).
 *
 * Wires the already-merged pieces together without touching them:
 *
 * - `neuralTtsSilentBootstrap.js` silently checks / downloads the model set
 *   into `modelsDir` in the background, with bounded backoff retries.
 * - `kokoroUtilityClient.js` is the `neuralEngine` contract consumed by
 *   `ttsProvider.js` (`isReady` / `getStatus` / `speak` / `stop`). Its
 *   worker runs the ONNX engine inside an Electron utility process.
 * - `systemTtsIpc.js` reads `getNeuralTtsStatus` and hands its audio push
 *   helper to `onNeuralAudioReady`, which is bound here via
 *   `bindEmitNeuralAudio`.
 *
 * Until the models are verified and the worker is initialized, the exposed
 * `neuralEngine.isReady()` is false, so `ttsProvider` keeps using the
 * existing `macos-speech-helper`. Once verification completes the worker is
 * started and the next utterance hot-switches to Kokoro-82M.
 *
 * Every public method is non-throwing. Missing `onnxruntime-node`, a failed
 * worker fork, or an offline download all degrade quietly to the system voice.
 */

import { createNeuralTtsSilentBootstrap as defaultCreateBootstrap } from './neuralTtsSilentBootstrap.js';
import { createKokoroUtilityClient as defaultCreateWorkerHost } from './kokoroUtilityClient.js';
import {
  ensureNeuralTtsModelsReady as defaultEnsureNeuralTtsModelsReady,
  getModelReadiness as defaultGetModelReadiness
} from './neuralTtsModelStore.js';

export const DESKTOP_NEURAL_TTS_ENGINE_LABEL = 'Kokoro-82M';
export const DESKTOP_NEURAL_TTS_LICENSE = 'Apache-2.0';
export const DESKTOP_NEURAL_TTS_SAMPLE_RATE = 24000;

const PUBLIC_STATES = new Set(['ready', 'preparing', 'offline']);

/**
 * @param {'ready' | 'preparing' | 'offline'} state
 */
function publicStatus(state) {
  return Object.freeze({
    state,
    engine: DESKTOP_NEURAL_TTS_ENGINE_LABEL,
    license: DESKTOP_NEURAL_TTS_LICENSE
  });
}

/**
 * @param {unknown} value
 */
function swallow(value) {
  if (value && typeof (/** @type {any} */ (value).then) === 'function') {
    Promise.resolve(value).catch(() => {});
  }
}

/**
 * Convert worker PCM (Float32Array, typed array, ArrayBuffer or number[]) into
 * a structured-clone friendly Float32Array for the renderer bridge.
 *
 * @param {unknown} pcm
 * @returns {Float32Array | null}
 */
export function toNeuralPcmFloat32(pcm) {
  try {
    if (!pcm) return null;
    if (pcm instanceof Float32Array) return pcm;
    if (ArrayBuffer.isView(pcm)) {
      const view = /** @type {ArrayBufferView} */ (pcm);
      if (view instanceof Uint8Array || view instanceof Uint8ClampedArray) {
        if (view.byteLength % 4 !== 0) return null;
        const copy = new Uint8Array(view.byteLength);
        copy.set(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
        return new Float32Array(copy.buffer);
      }
      return Float32Array.from(/** @type {any} */ (view));
    }
    if (pcm instanceof ArrayBuffer) {
      if (pcm.byteLength % 4 !== 0) return null;
      return new Float32Array(pcm.slice(0));
    }
    if (Array.isArray(pcm)) return Float32Array.from(pcm, (v) => (Number.isFinite(Number(v)) ? Number(v) : 0));
    return null;
  } catch {
    return null;
  }
}

/**
 * @param {{
 *   modelsDir?: string,
 *   createBootstrap?: (options: Record<string, unknown>) => any,
 *   startBootstrap?: (options: Record<string, unknown>) => any,
 *   createWorkerHost?: (options: Record<string, unknown>) => any,
 *   createModelStore?: () => { getModelReadiness?: Function, ensureNeuralTtsModelsReady?: Function } | null,
 *   bootstrapOptions?: Record<string, unknown>,
 *   workerHostOptions?: Record<string, unknown>,
 *   emitNeuralAudio?: (payload: unknown) => unknown,
 *   logger?: { warn?: Function, info?: Function } | null,
 *   createAbortController?: () => AbortController
 * }} [options]
 */
export function createDesktopNeuralTtsRuntime(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const modelsDir = typeof opts.modelsDir === 'string' && opts.modelsDir.trim() ? opts.modelsDir.trim() : undefined;
  const logger = opts.logger && typeof opts.logger === 'object' ? opts.logger : null;

  const createBootstrap =
    typeof opts.createBootstrap === 'function'
      ? opts.createBootstrap
      : typeof opts.startBootstrap === 'function'
        ? opts.startBootstrap
        : defaultCreateBootstrap;
  const createWorkerHost =
    typeof opts.createWorkerHost === 'function' ? opts.createWorkerHost : defaultCreateWorkerHost;

  let store = null;
  if (typeof opts.createModelStore === 'function') {
    try {
      store = opts.createModelStore() || null;
    } catch {
      store = null;
    }
  }
  const readReadiness =
    store && typeof store.getModelReadiness === 'function'
      ? store.getModelReadiness.bind(store)
      : defaultGetModelReadiness;
  const ensureReady =
    store && typeof store.ensureNeuralTtsModelsReady === 'function'
      ? store.ensureNeuralTtsModelsReady.bind(store)
      : defaultEnsureNeuralTtsModelsReady;

  const makeController =
    typeof opts.createAbortController === 'function' ? opts.createAbortController : () => new AbortController();
  /** @type {AbortController | null} */
  let abortController = null;
  try {
    abortController = makeController();
  } catch {
    abortController = null;
  }

  let disposed = false;
  let started = false;
  let bootstrapAttemptUsed = false;
  /** @type {AbortController[]} */
  const retryControllers = [];
  /** 'idle' | 'starting' | 'ready' | 'failed' */
  let workerPhase = 'idle';
  let utteranceSeq = 0;
  /** @type {((payload: unknown) => unknown) | null} */
  let emitFn = typeof opts.emitNeuralAudio === 'function' ? opts.emitNeuralAudio : null;

  function logQuietly(message) {
    try {
      logger?.warn?.(message);
    } catch {
      /* logging must never break the runtime */
    }
  }

  function emit(payload) {
    const fn = emitFn;
    if (typeof fn !== 'function' || disposed) return false;
    try {
      swallow(fn(payload));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Worker audio -> renderer. Resolves immediately: playback happens in the
   * renderer, so the main process never waits on it.
   *
   * @param {Record<string, any>} audio
   * @param {{ request?: Record<string, unknown> }} [ctx]
   */
  function forwardAudio(audio, ctx) {
    try {
      const record = audio && typeof audio === 'object' ? audio : {};
      const pcm = toNeuralPcmFloat32(record.pcm);
      const envelope = Array.isArray(record.envelope)
        ? record.envelope.map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0))
        : [];
      utteranceSeq += 1;
      const request = ctx && typeof ctx === 'object' ? ctx.request : null;
      emit({
        utteranceId: 'neural-' + utteranceSeq,
        pcm,
        sampleRate: Number(record.sampleRate) > 0 ? Number(record.sampleRate) : DESKTOP_NEURAL_TTS_SAMPLE_RATE,
        rmsEnvelope: envelope,
        envelopeWindowMs: Number(record.envelopeWindowMs) > 0 ? Number(record.envelopeWindowMs) : null,
        durationMs: Number(record.durationMs) > 0 ? Number(record.durationMs) : null,
        locale: request && typeof request.locale === 'string' ? request.locale : null,
        voiceId: request && typeof request.voiceId === 'string' ? request.voiceId : null,
        done: true,
        cancelled: false
      });
    } catch {
      /* audio forwarding failures must not break synthesis */
    }
  }

  /** @type {any} */
  let host = null;
  try {
    host = createWorkerHost({
      modelsReady: false,
      playAudio: forwardAudio,
      initPayload: modelsDir ? { modelsDir } : {},
      ...(opts.workerHostOptions && typeof opts.workerHostOptions === 'object' ? opts.workerHostOptions : {})
    });
  } catch (err) {
    host = null;
    workerPhase = 'failed';
    logQuietly('[neural-tts] worker host unavailable; staying on system voice');
    void err;
  }

  function hostReady() {
    if (!host || disposed) return false;
    try {
      return typeof host.isReady === 'function' ? host.isReady() === true : false;
    } catch {
      return false;
    }
  }

  function hostState() {
    try {
      const snap = host && typeof host.getStatus === 'function' ? host.getStatus() : null;
      return snap && typeof snap === 'object' ? snap : null;
    } catch {
      return null;
    }
  }

  /**
   * Called by the bootstrap once models are verified. Starts the worker.
   * @param {unknown} payload readiness result from the model store
   */
  async function onModelsReady(payload) {
    if (disposed || !host) return;
    workerPhase = 'starting';
    try {
      const info =
        payload && typeof payload === 'object'
          ? { .../** @type {Record<string, unknown>} */ (payload), ...(modelsDir ? { modelsDir } : {}) }
          : { ready: true, ...(modelsDir ? { modelsDir } : {}) };
      if (typeof host.notifyModelsReady === 'function') {
        await host.notifyModelsReady(info);
      }
      if (disposed) return;
      workerPhase = hostReady() ? 'ready' : 'failed';
      if (workerPhase === 'failed') logQuietly('[neural-tts] worker not ready; staying on system voice');
    } catch {
      if (!disposed) workerPhase = 'failed';
    }
  }

  /** @type {any} */
  let bootstrap = null;
  try {
    bootstrap = createBootstrap({
      getModelReadiness: readReadiness,
      ensureNeuralTtsModelsReady: ensureReady,
      storeOptions: modelsDir ? { modelsDir } : {},
      onReady: onModelsReady,
      createAbortController: () => {
        // Reuse the runtime controller for the first attempt; later retries get
        // fresh controllers that are still aborted by dispose().
        if (abortController && !abortController.signal.aborted && !bootstrapAttemptUsed) {
          bootstrapAttemptUsed = true;
          return abortController;
        }
        const next = makeController();
        retryControllers.push(next);
        return next;
      },
      ...(opts.bootstrapOptions && typeof opts.bootstrapOptions === 'object' ? opts.bootstrapOptions : {})
    });
  } catch {
    bootstrap = null;
    logQuietly('[neural-tts] bootstrap unavailable; staying on system voice');
  }

  function bootstrapState() {
    try {
      const snap = bootstrap && typeof bootstrap.getPublicStatus === 'function' ? bootstrap.getPublicStatus() : null;
      const state = snap && typeof snap === 'object' ? snap.state : null;
      return typeof state === 'string' && PUBLIC_STATES.has(state) ? state : 'offline';
    } catch {
      return 'offline';
    }
  }

  /**
   * Sanitized status for `desktop:system-tts-neural-status`.
   */
  function getNeuralTtsStatus() {
    try {
      if (disposed || !bootstrap) return publicStatus('offline');
      const state = bootstrapState();
      if (state !== 'ready') {
        if (!started && state === 'offline') return publicStatus('preparing');
        return publicStatus(/** @type {any} */ (state));
      }
      if (hostReady()) return publicStatus('ready');
      if (workerPhase === 'failed') return publicStatus('offline');
      const snap = hostState();
      if (snap && (snap.state === 'degraded' || snap.crashLoop === true)) return publicStatus('offline');
      return publicStatus('preparing');
    } catch {
      return publicStatus('offline');
    }
  }

  /**
   * Low-priority background start. Idempotent, never rejects.
   */
  function start() {
    if (disposed || started || !bootstrap) return Promise.resolve(getNeuralTtsStatus());
    started = true;
    try {
      return Promise.resolve(bootstrap.start()).then(getNeuralTtsStatus, () => getNeuralTtsStatus());
    } catch {
      return Promise.resolve(getNeuralTtsStatus());
    }
  }

  /**
   * `neuralEngine` handed to `attachSystemTtsIpc` -> `createTtsProvider`.
   * `isReady()` is sampled on every speak, so the hot-switch needs no restart.
   */
  const neuralEngine = Object.freeze({
    isReady() {
      if (disposed) return false;
      if (bootstrapState() !== 'ready') return false;
      return hostReady();
    },
    getStatus() {
      return getNeuralTtsStatus();
    },
    speak(request, callbacks) {
      if (disposed || !host || typeof host.speak !== 'function' || !neuralEngine.isReady()) {
        const result = { ok: false, phase: 'error', error: 'not_ready', fallback: true };
        try {
          callbacks?.onError?.(result);
        } catch {
          /* ignore */
        }
        return Promise.resolve(result);
      }
      try {
        return Promise.resolve(host.speak(request, callbacks)).then(
          (value) => value ?? { ok: true },
          () => ({ ok: false, phase: 'error', error: 'neural_failed', fallback: true })
        );
      } catch {
        return Promise.resolve({ ok: false, phase: 'error', error: 'neural_failed', fallback: true });
      }
    },
    stop() {
      try {
        return host && typeof host.stop === 'function' ? host.stop() : { ok: true, phase: 'stopped' };
      } catch {
        return { ok: true, phase: 'stopped' };
      }
    }
  });

  /**
   * Matches `attachSystemTtsIpc({ onNeuralAudioReady })`: receives the IPC
   * push helper for `desktop:system-tts-neural-audio`.
   * @param {(payload: unknown) => unknown} fn
   */
  function bindEmitNeuralAudio(fn) {
    if (typeof fn === 'function') emitFn = fn;
  }

  /**
   * Idempotent shutdown: abort in-flight downloads (so no `.part` is left),
   * stop bootstrap retries and release the worker process.
   */
  function dispose() {
    if (disposed) return;
    disposed = true;
    try {
      abortController?.abort();
    } catch {
      /* ignore */
    }
    for (const controller of retryControllers.splice(0)) {
      try {
        controller?.abort?.();
      } catch {
        /* ignore */
      }
    }
    try {
      bootstrap?.dispose?.();
    } catch {
      /* ignore */
    }
    try {
      host?.stop?.();
    } catch {
      /* ignore */
    }
    try {
      swallow(host?.dispose?.());
    } catch {
      /* ignore */
    }
    emitFn = null;
  }

  function getAbortSignal() {
    return abortController ? abortController.signal : null;
  }

  return Object.freeze({
    start,
    dispose,
    getNeuralTtsStatus,
    bindEmitNeuralAudio,
    neuralEngine,
    getAbortSignal
  });
}
