/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Kokoro-82M neural TTS · Slice 2c: Electron Utility Process worker.
 *
 * Runs inside an Electron `utilityProcess` so ONNX synthesis never blocks the
 * main process or renderer frames. The worker is deliberately decoupled from
 * the ONNX engine module (built in parallel): the engine is supplied through an
 * injectable `engineFactory` / `synthesize`, or loaded lazily from a
 * configurable module path during `init`. A missing or broken engine degrades
 * to "not ready" instead of crashing the process, so the main-process adapter
 * keeps speech on `macos-speech-helper`.
 *
 * Protocol (shared with `kokoroUtilityClient.js`):
 * - inbound:  `init` | `speak` | `stop` | `status` | `dispose` (each with `requestId`)
 * - outbound: `ready` / `init-result`, `speak-start`, `speak-result`,
 *   `speak-error`, `speak-cancelled`, `status-result`, `disposed`
 *
 * The module never boots itself unless it is the entry script of an Electron
 * utility process (`process.parentPort` present and `process.argv[1]` is this
 * file), so importing it from tests is side-effect free.
 */

import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** @readonly */
export const KOKORO_UTILITY_COMMANDS = Object.freeze({
  INIT: 'init',
  SPEAK: 'speak',
  STOP: 'stop',
  STATUS: 'status',
  DISPOSE: 'dispose'
});

/** @readonly */
export const KOKORO_UTILITY_EVENTS = Object.freeze({
  READY: 'ready',
  INIT_RESULT: 'init-result',
  SPEAK_START: 'speak-start',
  SPEAK_RESULT: 'speak-result',
  SPEAK_ERROR: 'speak-error',
  SPEAK_CANCELLED: 'speak-cancelled',
  STATUS_RESULT: 'status-result',
  DISPOSED: 'disposed'
});

/** Kokoro-82M native output rate. */
export const KOKORO_DEFAULT_SAMPLE_RATE = 24000;

/** Default RMS envelope window (architecture doc: 25 ms). */
export const KOKORO_DEFAULT_ENVELOPE_WINDOW_MS = 25;

/** Default sibling engine module, loaded lazily only when configured to do so. */
export const KOKORO_DEFAULT_ENGINE_MODULE = './kokoroOnnxEngine.js';

/** @readonly */
export const KOKORO_UTILITY_WORKER_ERRORS = Object.freeze({
  ENGINE_UNAVAILABLE: 'engine_unavailable',
  ENGINE_INIT_FAILED: 'engine_init_failed',
  NOT_INITIALIZED: 'not_initialized',
  EMPTY_TEXT: 'empty_text',
  SYNTHESIS_FAILED: 'synthesis_failed',
  EMPTY_AUDIO: 'empty_audio',
  DISPOSED: 'disposed',
  UNKNOWN_COMMAND: 'unknown_command'
});

/**
 * @param {unknown} err
 * @returns {string}
 */
function errorDetail(err) {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && typeof (/** @type {any} */ (err).message) === 'string') {
    return /** @type {any} */ (err).message;
  }
  return err == null ? '' : String(err);
}

/**
 * Electron wraps utility-process messages as `{ data }`; plain ports deliver
 * the payload directly. Accept both.
 *
 * @param {unknown} event
 * @returns {any}
 */
export function unwrapUtilityMessage(event) {
  const known = new Set([...Object.values(KOKORO_UTILITY_COMMANDS), ...Object.values(KOKORO_UTILITY_EVENTS)]);
  if (
    event &&
    typeof event === 'object' &&
    'data' in /** @type {any} */ (event) &&
    !known.has(/** @type {any} */ (event).type)
  ) {
    return /** @type {any} */ (event).data;
  }
  return event;
}

/**
 * @param {unknown} value
 * @returns {Float32Array | null}
 */
function toFloat32(value) {
  if (!value) return null;
  if (value instanceof Float32Array) return value;
  if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
    try {
      return Float32Array.from(/** @type {any} */ (value));
    } catch {
      return null;
    }
  }
  if (value instanceof ArrayBuffer) return new Float32Array(value.slice(0));
  if (Array.isArray(value)) return Float32Array.from(value);
  return null;
}

/**
 * Deterministic RMS envelope over fixed windows.
 *
 * @param {Float32Array | null} pcm
 * @param {number} sampleRate
 * @param {number} windowMs
 * @returns {number[]}
 */
export function computeRmsEnvelope(pcm, sampleRate, windowMs = KOKORO_DEFAULT_ENVELOPE_WINDOW_MS) {
  if (!pcm || !pcm.length || !(sampleRate > 0)) return [];
  const windowSize = Math.max(1, Math.round((sampleRate * windowMs) / 1000));
  const out = [];
  for (let start = 0; start < pcm.length; start += windowSize) {
    const end = Math.min(pcm.length, start + windowSize);
    let sum = 0;
    for (let i = start; i < end; i += 1) {
      const v = Number.isFinite(pcm[i]) ? pcm[i] : 0;
      sum += v * v;
    }
    out.push(Math.sqrt(sum / (end - start)));
  }
  return out;
}

/**
 * Normalize whatever the engine returns into a transport-safe audio payload.
 *
 * @param {unknown} raw
 * @param {{ envelopeWindowMs?: number }} [opts]
 */
export function normalizeSynthesisResult(raw, opts = {}) {
  if (raw == null) return { ok: false, error: KOKORO_UTILITY_WORKER_ERRORS.EMPTY_AUDIO };
  if (typeof raw === 'object' && !(raw instanceof Float32Array) && !ArrayBuffer.isView(raw) && !(raw instanceof ArrayBuffer)) {
    const record = /** @type {Record<string, any>} */ (raw);
    if (record.ok === false) {
      return {
        ok: false,
        error: typeof record.error === 'string' ? record.error : KOKORO_UTILITY_WORKER_ERRORS.SYNTHESIS_FAILED,
        detail: typeof record.detail === 'string' ? record.detail : ''
      };
    }
  }
  const record =
    raw && typeof raw === 'object' && !ArrayBuffer.isView(raw) && !(raw instanceof ArrayBuffer) && !Array.isArray(raw)
      ? /** @type {Record<string, any>} */ (raw)
      : null;
  const pcm = record ? toFloat32(record.pcm ?? record.samples ?? record.audio) : toFloat32(raw);
  const wav = record && record.wav ? record.wav : null;
  if ((!pcm || pcm.length === 0) && !wav) {
    return { ok: false, error: KOKORO_UTILITY_WORKER_ERRORS.EMPTY_AUDIO };
  }
  const sampleRate =
    record && Number(record.sampleRate) > 0 ? Number(record.sampleRate) : KOKORO_DEFAULT_SAMPLE_RATE;
  const durationMs =
    record && Number.isFinite(Number(record.durationMs)) && record.durationMs != null
      ? Number(record.durationMs)
      : pcm
        ? Math.round((pcm.length / sampleRate) * 1000)
        : null;
  let envelope = record && Array.isArray(record.envelope) ? record.envelope.map(Number) : null;
  const envelopeWindowMs =
    record && Number(record.envelopeWindowMs) > 0
      ? Number(record.envelopeWindowMs)
      : opts.envelopeWindowMs || KOKORO_DEFAULT_ENVELOPE_WINDOW_MS;
  if (!envelope && pcm) envelope = computeRmsEnvelope(pcm, sampleRate, envelopeWindowMs);
  return {
    ok: true,
    pcm: pcm || null,
    wav: wav || null,
    sampleRate,
    durationMs,
    envelope: envelope || [],
    envelopeWindowMs
  };
}

/**
 * Resolve a lazily loaded engine module into `{ engine?, synthesize? }`.
 *
 * @param {Record<string, any>} mod
 * @param {Record<string, any>} initPayload
 */
async function engineFromModule(mod, initPayload) {
  if (!mod || typeof mod !== 'object') return null;
  const factoryNames = ['createKokoroOnnxEngine', 'createKokoroEngine', 'createEngine'];
  for (const name of factoryNames) {
    if (typeof mod[name] === 'function') {
      const engine = await mod[name](initPayload);
      return engine ?? null;
    }
  }
  if (typeof mod.default === 'function') {
    const engine = await mod.default(initPayload);
    return engine ?? null;
  }
  if (typeof mod.synthesize === 'function') return mod;
  if (mod.default && typeof mod.default === 'object') return mod.default;
  return null;
}

/**
 * @param {unknown} engineOrFn
 */
function synthesizeOf(engineOrFn) {
  if (typeof engineOrFn === 'function') return { engine: null, synthesize: engineOrFn };
  if (engineOrFn && typeof engineOrFn === 'object' && typeof (/** @type {any} */ (engineOrFn).synthesize) === 'function') {
    return { engine: engineOrFn, synthesize: (/** @type {any} */ (engineOrFn).synthesize).bind(engineOrFn) };
  }
  return null;
}

/**
 * Create the worker message handler. Pure and in-process testable: pass any
 * `port` with `postMessage` and either `on('message', cb)` or `addEventListener`.
 *
 * @param {{
 *   port: { postMessage: (msg: unknown) => void, on?: Function, addEventListener?: Function, start?: Function },
 *   engineFactory?: (init: Record<string, any>) => unknown,
 *   synthesize?: (request: Record<string, any>, ctx: Record<string, any>) => unknown,
 *   engineModulePath?: string | null,
 *   importModule?: (specifier: string) => Promise<any>,
 *   envelopeWindowMs?: number,
 *   exit?: (code: number) => void
 * }} options
 */
export function createKokoroUtilityWorkerHandler(options) {
  const port = options?.port;
  if (!port || typeof port.postMessage !== 'function') {
    throw new TypeError('createKokoroUtilityWorkerHandler requires a port with postMessage');
  }
  const importModule = options.importModule || ((specifier) => import(specifier));
  const envelopeWindowMs = options.envelopeWindowMs || KOKORO_DEFAULT_ENVELOPE_WINDOW_MS;

  let state = 'idle';
  let engine = null;
  /** @type {((request: Record<string, any>, ctx: Record<string, any>) => unknown) | null} */
  let synthesizeFn = null;
  let lastError = null;
  let disposed = false;
  let generation = 0;
  /** @type {{ requestId: unknown, controller: AbortController } | null} */
  let active = null;

  function post(message) {
    if (disposed && message.type !== KOKORO_UTILITY_EVENTS.DISPOSED) return;
    try {
      port.postMessage(message);
    } catch {
      /* a closed port must not crash the worker */
    }
  }

  function statusSnapshot() {
    return {
      state,
      ready: state === 'ready' || state === 'speaking',
      engineLoaded: Boolean(synthesizeFn),
      activeRequestId: active ? active.requestId : null,
      lastError
    };
  }

  function cancelActive() {
    const current = active;
    active = null;
    if (!current) return null;
    try {
      current.controller.abort();
    } catch {
      /* ignore */
    }
    if (engine && typeof (/** @type {any} */ (engine).stop) === 'function') {
      try {
        /** @type {any} */ (engine).stop();
      } catch {
        /* ignore */
      }
    }
    return current.requestId;
  }

  async function resolveEngine(initPayload) {
    if (typeof options.synthesize === 'function') {
      return { engine: null, synthesize: options.synthesize };
    }
    if (typeof options.engineFactory === 'function') {
      return synthesizeOf(await options.engineFactory(initPayload));
    }
    const modulePath =
      (typeof initPayload.engineModulePath === 'string' && initPayload.engineModulePath) ||
      options.engineModulePath ||
      null;
    if (!modulePath) return null;
    let specifier = modulePath;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(modulePath) && (modulePath.startsWith('.') || path.isAbsolute(modulePath))) {
      const absolute = path.isAbsolute(modulePath)
        ? modulePath
        : path.resolve(path.dirname(new URL(import.meta.url).pathname), modulePath);
      specifier = pathToFileURL(absolute).href;
    }
    const mod = await importModule(specifier);
    return synthesizeOf(await engineFromModule(mod, initPayload));
  }

  async function handleInit(message) {
    const requestId = message.requestId ?? null;
    if (disposed) {
      post({ type: KOKORO_UTILITY_EVENTS.INIT_RESULT, requestId, ok: false, error: KOKORO_UTILITY_WORKER_ERRORS.DISPOSED });
      return;
    }
    cancelActive();
    generation += 1;
    const myGeneration = generation;
    state = 'initializing';
    const initPayload = message.payload && typeof message.payload === 'object' ? message.payload : {};
    try {
      const resolved = await resolveEngine(initPayload);
      if (!resolved) {
        throw Object.assign(new Error('Kokoro engine is not available'), {
          code: KOKORO_UTILITY_WORKER_ERRORS.ENGINE_UNAVAILABLE
        });
      }
      if (resolved.engine && typeof (/** @type {any} */ (resolved.engine).init) === 'function') {
        await /** @type {any} */ (resolved.engine).init(initPayload);
      }
      if (myGeneration !== generation || disposed) return;
      engine = resolved.engine;
      synthesizeFn = resolved.synthesize;
      if (engine && typeof (/** @type {any} */ (engine).isReady) === 'function') {
        const ready = await /** @type {any} */ (engine).isReady();
        if (myGeneration !== generation || disposed) return;
        if (ready === false) {
          throw Object.assign(new Error('Kokoro engine reported not ready'), {
            code: KOKORO_UTILITY_WORKER_ERRORS.ENGINE_INIT_FAILED
          });
        }
      }
      state = 'ready';
      lastError = null;
      post({ type: KOKORO_UTILITY_EVENTS.INIT_RESULT, requestId, ok: true, status: statusSnapshot() });
      post({ type: KOKORO_UTILITY_EVENTS.READY, requestId, status: statusSnapshot() });
    } catch (err) {
      if (myGeneration !== generation || disposed) return;
      engine = null;
      synthesizeFn = null;
      state = 'unavailable';
      const code =
        err && typeof err === 'object' && typeof (/** @type {any} */ (err).code) === 'string'
          ? (/** @type {any} */ (err).code)
          : KOKORO_UTILITY_WORKER_ERRORS.ENGINE_INIT_FAILED;
      lastError = { code, detail: errorDetail(err) };
      post({
        type: KOKORO_UTILITY_EVENTS.INIT_RESULT,
        requestId,
        ok: false,
        error: code,
        detail: errorDetail(err),
        status: statusSnapshot()
      });
    }
  }

  async function handleSpeak(message) {
    const requestId = message.requestId ?? null;
    if (disposed) {
      post({ type: KOKORO_UTILITY_EVENTS.SPEAK_ERROR, requestId, error: KOKORO_UTILITY_WORKER_ERRORS.DISPOSED });
      return;
    }
    if (!synthesizeFn || (state !== 'ready' && state !== 'speaking')) {
      post({ type: KOKORO_UTILITY_EVENTS.SPEAK_ERROR, requestId, error: KOKORO_UTILITY_WORKER_ERRORS.NOT_INITIALIZED });
      return;
    }
    const request = message.request && typeof message.request === 'object' ? message.request : {};
    if (typeof request.text !== 'string' || !request.text.trim()) {
      post({ type: KOKORO_UTILITY_EVENTS.SPEAK_ERROR, requestId, error: KOKORO_UTILITY_WORKER_ERRORS.EMPTY_TEXT });
      return;
    }
    // A new utterance supersedes any still-running one.
    const superseded = cancelActive();
    if (superseded != null) {
      post({ type: KOKORO_UTILITY_EVENTS.SPEAK_CANCELLED, requestId: superseded });
    }
    const controller = new AbortController();
    const entry = { requestId, controller };
    active = entry;
    state = 'speaking';
    post({ type: KOKORO_UTILITY_EVENTS.SPEAK_START, requestId });
    const startedAt = Date.now();
    try {
      const raw = await synthesizeFn(request, { signal: controller.signal, requestId });
      if (active !== entry || controller.signal.aborted || disposed) return; // stale: dropped
      const normalized = normalizeSynthesisResult(raw, { envelopeWindowMs });
      active = null;
      state = 'ready';
      if (!normalized.ok) {
        lastError = { code: normalized.error, detail: normalized.detail || '' };
        post({
          type: KOKORO_UTILITY_EVENTS.SPEAK_ERROR,
          requestId,
          error: normalized.error,
          detail: normalized.detail || ''
        });
        return;
      }
      post({
        type: KOKORO_UTILITY_EVENTS.SPEAK_RESULT,
        requestId,
        ok: true,
        pcm: normalized.pcm,
        wav: normalized.wav,
        sampleRate: normalized.sampleRate,
        durationMs: normalized.durationMs,
        envelope: normalized.envelope,
        envelopeWindowMs: normalized.envelopeWindowMs,
        synthesisMs: Date.now() - startedAt
      });
    } catch (err) {
      if (active !== entry || controller.signal.aborted || disposed) return; // stale: dropped
      active = null;
      state = 'ready';
      lastError = { code: KOKORO_UTILITY_WORKER_ERRORS.SYNTHESIS_FAILED, detail: errorDetail(err) };
      post({
        type: KOKORO_UTILITY_EVENTS.SPEAK_ERROR,
        requestId,
        error: KOKORO_UTILITY_WORKER_ERRORS.SYNTHESIS_FAILED,
        detail: errorDetail(err)
      });
    }
  }

  function handleStop(message) {
    const requestId = message.requestId ?? null;
    if (!active) return;
    if (requestId != null && active.requestId !== requestId) return;
    const cancelledId = cancelActive();
    if (state === 'speaking') state = 'ready';
    post({ type: KOKORO_UTILITY_EVENTS.SPEAK_CANCELLED, requestId: cancelledId });
  }

  async function releaseEngine() {
    const current = engine;
    engine = null;
    synthesizeFn = null;
    if (current && typeof (/** @type {any} */ (current).dispose) === 'function') {
      try {
        await /** @type {any} */ (current).dispose();
      } catch {
        /* ignore */
      }
    }
  }

  async function handleDispose(message) {
    const requestId = message.requestId ?? null;
    cancelActive();
    generation += 1;
    await releaseEngine();
    state = 'disposed';
    try {
      port.postMessage({ type: KOKORO_UTILITY_EVENTS.DISPOSED, requestId });
    } catch {
      /* ignore */
    }
    disposed = true;
    if (typeof options.exit === 'function') {
      try {
        options.exit(0);
      } catch {
        /* ignore */
      }
    }
  }

  /**
   * @param {unknown} rawMessage
   */
  async function handleMessage(rawMessage) {
    const message = unwrapUtilityMessage(rawMessage);
    if (!message || typeof message !== 'object') return;
    switch (message.type) {
      case KOKORO_UTILITY_COMMANDS.INIT:
        await handleInit(message);
        return;
      case KOKORO_UTILITY_COMMANDS.SPEAK:
        await handleSpeak(message);
        return;
      case KOKORO_UTILITY_COMMANDS.STOP:
        handleStop(message);
        return;
      case KOKORO_UTILITY_COMMANDS.STATUS:
        post({ type: KOKORO_UTILITY_EVENTS.STATUS_RESULT, requestId: message.requestId ?? null, status: statusSnapshot() });
        return;
      case KOKORO_UTILITY_COMMANDS.DISPOSE:
        await handleDispose(message);
        return;
      default:
        post({
          type: KOKORO_UTILITY_EVENTS.SPEAK_ERROR,
          requestId: message.requestId ?? null,
          error: KOKORO_UTILITY_WORKER_ERRORS.UNKNOWN_COMMAND
        });
    }
  }

  const listener = (event) => {
    handleMessage(event).catch(() => {
      /* handler errors are reported as protocol events, never thrown */
    });
  };
  if (typeof port.on === 'function') port.on('message', listener);
  else if (typeof port.addEventListener === 'function') {
    port.addEventListener('message', listener);
    if (typeof port.start === 'function') port.start();
  }

  return {
    handleMessage,
    getStatus: statusSnapshot
  };
}

/**
 * True when this module is the entry script of an Electron utility process.
 */
export function isKokoroUtilityWorkerEntry(proc = process) {
  if (!proc || !/** @type {any} */ (proc).parentPort) return false;
  const entry = Array.isArray(proc.argv) ? proc.argv[1] : null;
  if (!entry) return false;
  try {
    return pathToFileURL(path.resolve(entry)).href === import.meta.url;
  } catch {
    return false;
  }
}

if (isKokoroUtilityWorkerEntry()) {
  createKokoroUtilityWorkerHandler({
    port: /** @type {any} */ (process).parentPort,
    engineModulePath: process.env.SAMATIA_KOKORO_ENGINE_MODULE || KOKORO_DEFAULT_ENGINE_MODULE,
    exit: (code) => process.exit(code)
  });
}
