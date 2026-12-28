/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Kokoro-82M neural TTS · Slice 2c: main-process adapter for the Utility
 * Process worker.
 *
 * `createKokoroUtilityClient()` implements the `neuralEngine` contract that
 * `ttsProvider.js` (Slice 1a) already consumes:
 *
 * - `isReady()` — `true` only when models are verified, the worker is alive
 *   and initialized, and the engine is not degraded. Never throws. The
 *   provider samples it on every `speak()`, so a hot-switch after the silent
 *   first download applies to the next utterance without restarting the app.
 * - `getStatus()` — structured snapshot.
 * - `speak(request, callbacks)` — resolves `{ ok, phase, ... }`; failures
 *   resolve `{ ok: false, phase: 'error' }` (never reject) so the provider
 *   falls back to `macos-speech-helper` inside the same session.
 * - `stop()` — cancels the in-flight synthesis / playback.
 * - `dispose()` — shuts the worker down and settles pending work.
 *
 * Timeouts, worker crashes and IPC failures mark the engine degraded and
 * settle the in-flight utterance as failed; nothing here blocks or throws into
 * the main process. Recovery is controlled: only `notifyModelsReady()` or
 * `refreshStatus()` re-forks, and repeated failures trip a crash-loop guard.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isNeuralTtsModelReady } from './neuralTtsConfig.js';
import {
  KOKORO_UTILITY_COMMANDS,
  KOKORO_UTILITY_EVENTS,
  unwrapUtilityMessage
} from './kokoroUtilityWorker.js';

export const KOKORO_UTILITY_DEFAULT_TIMEOUT_MS = 15000;
export const KOKORO_UTILITY_DEFAULT_INIT_TIMEOUT_MS = 20000;
export const KOKORO_UTILITY_DEFAULT_MAX_FAILURES = 3;

/** @readonly */
export const KOKORO_UTILITY_CLIENT_STATE = Object.freeze({
  IDLE: 'idle',
  STARTING: 'starting',
  READY: 'ready',
  SPEAKING: 'speaking',
  DEGRADED: 'degraded',
  DISPOSED: 'disposed'
});

/** @readonly */
export const KOKORO_UTILITY_DEGRADED_REASONS = Object.freeze({
  TIMEOUT: 'synthesis_timeout',
  INIT_TIMEOUT: 'init_timeout',
  WORKER_EXIT: 'worker_exit',
  WORKER_ERROR: 'worker_error',
  FORK_FAILED: 'fork_failed',
  INIT_FAILED: 'init_failed',
  POST_FAILED: 'post_failed',
  CRASH_LOOP: 'crash_loop'
});

const WORKER_ENTRY_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'kokoroUtilityWorker.js');

/**
 * @param {unknown} err
 */
function errorDetail(err) {
  if (err instanceof Error) return err.message;
  return err == null ? '' : String(err);
}

/**
 * Default fork: Electron `utilityProcess.fork`, resolved lazily so plain Node
 * (unit tests, scripts) never needs Electron.
 *
 * @param {string} modulePath
 * @param {string[]} args
 * @param {Record<string, unknown>} options
 */
async function defaultForkUtilityProcess(modulePath, args, options) {
  const electron = await import('electron');
  const utilityProcess = electron?.utilityProcess ?? electron?.default?.utilityProcess;
  if (!utilityProcess || typeof utilityProcess.fork !== 'function') {
    throw new Error('Electron utilityProcess is unavailable');
  }
  return utilityProcess.fork(modulePath, args, options);
}

/**
 * @param {{
 *   forkUtilityProcess?: (modulePath: string, args: string[], options: Record<string, unknown>) => any,
 *   workerPath?: string,
 *   workerArgs?: string[],
 *   workerOptions?: Record<string, unknown>,
 *   engineModulePath?: string | null,
 *   initPayload?: Record<string, unknown>,
 *   timeoutMs?: number,
 *   initTimeoutMs?: number,
 *   maxConsecutiveFailures?: number,
 *   modelsReady?: boolean,
 *   playAudio?: (audio: Record<string, unknown>, ctx: { signal: AbortSignal, request: Record<string, unknown> }) => unknown,
 *   setTimeoutFn?: typeof setTimeout,
 *   clearTimeoutFn?: typeof clearTimeout
 * }} [options]
 */
export function createKokoroUtilityClient(options = {}) {
  const forkFn = typeof options.forkUtilityProcess === 'function' ? options.forkUtilityProcess : defaultForkUtilityProcess;
  const workerPath = options.workerPath || WORKER_ENTRY_PATH;
  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : KOKORO_UTILITY_DEFAULT_TIMEOUT_MS;
  const initTimeoutMs =
    Number(options.initTimeoutMs) > 0 ? Number(options.initTimeoutMs) : KOKORO_UTILITY_DEFAULT_INIT_TIMEOUT_MS;
  const maxFailures =
    Number(options.maxConsecutiveFailures) > 0
      ? Number(options.maxConsecutiveFailures)
      : KOKORO_UTILITY_DEFAULT_MAX_FAILURES;
  const setTimeoutFn = options.setTimeoutFn || setTimeout;
  const clearTimeoutFn = options.clearTimeoutFn || clearTimeout;
  const playAudio = typeof options.playAudio === 'function' ? options.playAudio : null;

  let state = options.modelsReady ? KOKORO_UTILITY_CLIENT_STATE.IDLE : KOKORO_UTILITY_CLIENT_STATE.IDLE;
  let modelsReady = options.modelsReady === true;
  /** @type {Record<string, unknown> | null} */
  let modelInfo = null;
  let disposed = false;
  let workerAlive = false;
  let initialized = false;
  let consecutiveFailures = 0;
  let crashLoop = false;
  /** @type {string | null} */
  let degradedReason = null;
  /** @type {{ code: string, detail: string } | null} */
  let lastError = null;
  let seq = 0;
  let workerGeneration = 0;
  /** @type {any} */
  let child = null;
  /** @type {Promise<boolean> | null} */
  let startPromise = null;
  /** @type {{ requestId: string, resolve: (v: any) => void, reject: (e: any) => void, timer: any } | null} */
  let pendingInit = null;
  /** @type {any} */
  let activeSpeak = null;
  /** @type {any} */
  let activePlayback = null;

  function clearTimer(timer) {
    if (timer != null) {
      try {
        clearTimeoutFn(timer);
      } catch {
        /* ignore */
      }
    }
  }

  function safeCall(fn, arg) {
    if (typeof fn !== 'function') return;
    try {
      fn(arg);
    } catch {
      /* consumer errors must not break speech */
    }
  }

  function postToWorker(message) {
    if (!child || !workerAlive) return false;
    try {
      child.postMessage(message);
      return true;
    } catch (err) {
      lastError = { code: KOKORO_UTILITY_DEGRADED_REASONS.POST_FAILED, detail: errorDetail(err) };
      return false;
    }
  }

  function killWorkerQuietly() {
    const current = child;
    child = null;
    workerAlive = false;
    initialized = false;
    workerGeneration += 1;
    if (!current) return;
    try {
      if (typeof current.kill === 'function') current.kill();
    } catch {
      /* ignore */
    }
  }

  function settleInit(ok, info) {
    const pending = pendingInit;
    pendingInit = null;
    if (!pending) return;
    clearTimer(pending.timer);
    pending.resolve({ ok, ...(info || {}) });
  }

  function stopPlaybackQuietly() {
    const playback = activePlayback;
    activePlayback = null;
    if (!playback) return;
    try {
      playback.controller.abort();
    } catch {
      /* ignore */
    }
    if (playback.handle && typeof playback.handle.stop === 'function') {
      try {
        playback.handle.stop();
      } catch {
        /* ignore */
      }
    }
  }

  /**
   * Settle the in-flight utterance exactly once.
   * @param {Record<string, any>} result
   * @param {'done' | 'error' | 'cancelled'} kind
   */
  function settleSpeak(entry, result, kind) {
    if (!entry || entry.settled) return;
    entry.settled = true;
    clearTimer(entry.timer);
    if (activeSpeak === entry) activeSpeak = null;
    if (state === KOKORO_UTILITY_CLIENT_STATE.SPEAKING) {
      state = initialized && workerAlive ? KOKORO_UTILITY_CLIENT_STATE.READY : state;
    }
    if (kind === 'done') {
      safeCall(entry.callbacks.onDone, result);
      safeCall(entry.callbacks.onEnd, result);
    } else if (kind === 'error') {
      safeCall(entry.callbacks.onError, result);
    }
    entry.resolve(result);
  }

  function markDegraded(reason, detail) {
    consecutiveFailures += 1;
    if (consecutiveFailures >= maxFailures) {
      crashLoop = true;
      degradedReason = KOKORO_UTILITY_DEGRADED_REASONS.CRASH_LOOP;
    } else {
      degradedReason = reason;
    }
    lastError = { code: reason, detail: detail || '' };
    state = KOKORO_UTILITY_CLIENT_STATE.DEGRADED;
  }

  /**
   * Worker became unhealthy: kill it, settle pending init/speak as failures.
   */
  function failWorker(reason, detail) {
    if (disposed) return;
    killWorkerQuietly();
    settleInit(false, { error: reason });
    markDegraded(reason, detail);
    if (activeSpeak) {
      stopPlaybackQuietly();
      settleSpeak(
        activeSpeak,
        { ok: false, phase: 'error', error: reason, detail: detail || '', fallback: true },
        'error'
      );
    }
  }

  function onWorkerMessage(generation, raw) {
    if (generation !== workerGeneration || disposed) return;
    const message = unwrapUtilityMessage(raw);
    if (!message || typeof message !== 'object') return;
    switch (message.type) {
      case KOKORO_UTILITY_EVENTS.INIT_RESULT: {
        if (!pendingInit || (message.requestId != null && message.requestId !== pendingInit.requestId)) return;
        if (message.ok) {
          initialized = true;
          settleInit(true);
        } else {
          initialized = false;
          settleInit(false, { error: message.error || KOKORO_UTILITY_DEGRADED_REASONS.INIT_FAILED, detail: message.detail });
        }
        return;
      }
      case KOKORO_UTILITY_EVENTS.READY:
        return;
      case KOKORO_UTILITY_EVENTS.SPEAK_START: {
        const entry = activeSpeak;
        if (!entry || entry.cancelled || message.requestId !== entry.requestId) return;
        if (!entry.started) {
          entry.started = true;
          safeCall(entry.callbacks.onStart, { requestId: entry.requestId });
        }
        return;
      }
      case KOKORO_UTILITY_EVENTS.SPEAK_RESULT: {
        const entry = activeSpeak;
        if (!entry || entry.cancelled || entry.settled || message.requestId !== entry.requestId) return; // stale
        // Keep the timeout armed through playback so a stuck player also degrades.
        void deliverAudio(entry, message);
        return;
      }
      case KOKORO_UTILITY_EVENTS.SPEAK_ERROR: {
        const entry = activeSpeak;
        if (!entry || entry.cancelled || entry.settled || message.requestId !== entry.requestId) return;
        settleSpeak(
          entry,
          { ok: false, phase: 'error', error: message.error || 'synthesis_failed', detail: message.detail || '', fallback: true },
          'error'
        );
        return;
      }
      case KOKORO_UTILITY_EVENTS.SPEAK_CANCELLED: {
        const entry = activeSpeak;
        if (!entry || message.requestId !== entry.requestId) return;
        settleSpeak(entry, { ok: true, phase: 'stopped' }, 'cancelled');
        return;
      }
      case KOKORO_UTILITY_EVENTS.STATUS_RESULT:
        if (message.status && typeof message.status === 'object' && message.status.ready === false && initialized) {
          initialized = false;
        }
        return;
      default:
        return;
    }
  }

  async function deliverAudio(entry, message) {
    const audio = {
      pcm: message.pcm ?? null,
      wav: message.wav ?? null,
      sampleRate: message.sampleRate ?? null,
      durationMs: message.durationMs ?? null,
      envelope: Array.isArray(message.envelope) ? message.envelope : [],
      envelopeWindowMs: message.envelopeWindowMs ?? null
    };
    safeCall(entry.callbacks.onAudio, audio);
    if (!entry.started) {
      entry.started = true;
      safeCall(entry.callbacks.onStart, { requestId: entry.requestId });
    }
    if (playAudio) {
      const controller = new AbortController();
      const playback = { controller, handle: null };
      activePlayback = playback;
      try {
        const returned = playAudio(audio, { signal: controller.signal, request: entry.request });
        if (returned && typeof returned === 'object' && typeof returned.then !== 'function') {
          playback.handle = returned;
          if (returned.finished) await returned.finished;
        } else {
          await returned;
        }
      } catch (err) {
        if (activePlayback === playback) activePlayback = null;
        if (entry.cancelled || entry.settled) return;
        settleSpeak(
          entry,
          { ok: false, phase: 'error', error: 'playback_failed', detail: errorDetail(err), fallback: true },
          'error'
        );
        return;
      }
      if (activePlayback === playback) activePlayback = null;
    }
    if (entry.cancelled || entry.settled) return;
    consecutiveFailures = 0;
    settleSpeak(
      entry,
      {
        ok: true,
        phase: 'finished',
        engine: 'kokoro-neural',
        durationMs: audio.durationMs,
        sampleRate: audio.sampleRate,
        audio
      },
      'done'
    );
  }

  function attachChild(nextChild, generation) {
    const on = (event, handler) => {
      if (typeof nextChild.on === 'function') nextChild.on(event, handler);
      else if (typeof nextChild.addListener === 'function') nextChild.addListener(event, handler);
    };
    on('message', (raw) => {
      try {
        onWorkerMessage(generation, raw);
      } catch {
        /* protocol errors must not crash the main process */
      }
    });
    on('exit', (code) => {
      if (generation !== workerGeneration || disposed) return;
      const wasBusy = Boolean(activeSpeak) || Boolean(pendingInit);
      if (!wasBusy && code === 0 && state !== KOKORO_UTILITY_CLIENT_STATE.SPEAKING) {
        // Clean exit while idle: just mark unavailable, no failure counted.
        child = null;
        workerAlive = false;
        initialized = false;
        if (state === KOKORO_UTILITY_CLIENT_STATE.READY) state = KOKORO_UTILITY_CLIENT_STATE.IDLE;
        return;
      }
      failWorker(KOKORO_UTILITY_DEGRADED_REASONS.WORKER_EXIT, 'exit code ' + String(code));
    });
    // Utility processes may emit 'error' on spawn failure; swallow to avoid uncaught exceptions.
    on('error', (err) => {
      if (generation !== workerGeneration || disposed) return;
      failWorker(KOKORO_UTILITY_DEGRADED_REASONS.WORKER_ERROR, errorDetail(err));
    });
  }

  async function startWorker() {
    if (disposed || !modelsReady) return false;
    if (initialized && workerAlive) return true;
    if (crashLoop) return false;
    if (startPromise) return startPromise;
    startPromise = (async () => {
      state = KOKORO_UTILITY_CLIENT_STATE.STARTING;
      killWorkerQuietly();
      const generation = workerGeneration;
      let forked;
      try {
        forked = await forkFn(workerPath, options.workerArgs || [], {
          serviceName: 'samatia-kokoro-tts',
          ...(options.workerOptions || {})
        });
      } catch (err) {
        if (generation !== workerGeneration || disposed) return false;
        markDegraded(KOKORO_UTILITY_DEGRADED_REASONS.FORK_FAILED, errorDetail(err));
        return false;
      }
      if (generation !== workerGeneration || disposed) {
        try {
          forked?.kill?.();
        } catch {
          /* ignore */
        }
        return false;
      }
      if (!forked || typeof forked.postMessage !== 'function') {
        markDegraded(KOKORO_UTILITY_DEGRADED_REASONS.FORK_FAILED, 'fork returned no utility process');
        return false;
      }
      child = forked;
      workerAlive = true;
      attachChild(forked, generation);

      const requestId = 'init-' + ++seq;
      const initResult = await new Promise((resolve) => {
        const timer = setTimeoutFn(() => {
          if (pendingInit && pendingInit.requestId === requestId) {
            pendingInit = null;
            resolve({ ok: false, error: KOKORO_UTILITY_DEGRADED_REASONS.INIT_TIMEOUT });
          }
        }, initTimeoutMs);
        pendingInit = { requestId, resolve, reject: () => {}, timer };
        const payload = {
          ...(options.initPayload || {}),
          ...(modelInfo || {}),
          ...(options.engineModulePath ? { engineModulePath: options.engineModulePath } : {})
        };
        if (!postToWorker({ type: KOKORO_UTILITY_COMMANDS.INIT, requestId, payload })) {
          settleInit(false, { error: KOKORO_UTILITY_DEGRADED_REASONS.POST_FAILED });
        }
      });
      if (generation !== workerGeneration || disposed) return false;
      if (!initResult.ok) {
        killWorkerQuietly();
        markDegraded(
          initResult.error === KOKORO_UTILITY_DEGRADED_REASONS.INIT_TIMEOUT
            ? KOKORO_UTILITY_DEGRADED_REASONS.INIT_TIMEOUT
            : KOKORO_UTILITY_DEGRADED_REASONS.INIT_FAILED,
          initResult.detail || initResult.error || ''
        );
        return false;
      }
      degradedReason = null;
      state = KOKORO_UTILITY_CLIENT_STATE.READY;
      return true;
    })().finally(() => {
      startPromise = null;
    });
    return startPromise;
  }

  function isReady() {
    try {
      return (
        !disposed &&
        modelsReady &&
        workerAlive &&
        initialized &&
        !crashLoop &&
        (state === KOKORO_UTILITY_CLIENT_STATE.READY || state === KOKORO_UTILITY_CLIENT_STATE.SPEAKING)
      );
    } catch {
      return false;
    }
  }

  function getStatus() {
    return {
      ready: isReady(),
      status: isReady() ? 'ready' : modelsReady ? 'unavailable' : 'not_downloaded',
      state: disposed ? KOKORO_UTILITY_CLIENT_STATE.DISPOSED : state,
      workerAlive,
      initialized,
      modelsReady,
      activeRequestId: activeSpeak ? activeSpeak.requestId : null,
      degradedReason,
      lastError,
      consecutiveFailures,
      crashLoop,
      sha256Verified: modelsReady
    };
  }

  /**
   * @param {{ text: string, locale?: string, voiceId?: string, g2pLocale?: string }} request
   * @param {{ onStart?: Function, onDone?: Function, onEnd?: Function, onError?: Function, onAudio?: Function, onRange?: Function }} [callbacks]
   */
  function speak(request, callbacks = {}) {
    const cbs = callbacks && typeof callbacks === 'object' ? callbacks : {};
    return new Promise((resolve) => {
      if (!isReady()) {
        const result = {
          ok: false,
          phase: 'error',
          error: disposed ? 'disposed' : degradedReason || 'not_ready',
          fallback: true
        };
        safeCall(cbs.onError, result);
        resolve(result);
        return;
      }
      if (activeSpeak) {
        // Supersede a previous utterance that is still running.
        const previous = activeSpeak;
        previous.cancelled = true;
        stopPlaybackQuietly();
        postToWorker({ type: KOKORO_UTILITY_COMMANDS.STOP, requestId: previous.requestId });
        settleSpeak(previous, { ok: true, phase: 'stopped', superseded: true }, 'cancelled');
      }
      const entry = {
        requestId: 'speak-' + ++seq,
        request: request && typeof request === 'object' ? { ...request } : { text: '' },
        callbacks: cbs,
        resolve,
        settled: false,
        cancelled: false,
        started: false,
        timer: null
      };
      activeSpeak = entry;
      state = KOKORO_UTILITY_CLIENT_STATE.SPEAKING;
      entry.timer = setTimeoutFn(() => {
        if (entry.settled || activeSpeak !== entry) return;
        postToWorker({ type: KOKORO_UTILITY_COMMANDS.STOP, requestId: entry.requestId });
        entry.cancelled = true;
        // A hung synthesis must not be reused: tear the worker down and degrade.
        killWorkerQuietly();
        markDegraded(KOKORO_UTILITY_DEGRADED_REASONS.TIMEOUT, 'synthesis exceeded ' + timeoutMs + 'ms');
        settleSpeak(
          entry,
          { ok: false, phase: 'error', error: KOKORO_UTILITY_DEGRADED_REASONS.TIMEOUT, fallback: true },
          'error'
        );
      }, timeoutMs);
      if (!postToWorker({ type: KOKORO_UTILITY_COMMANDS.SPEAK, requestId: entry.requestId, request: entry.request })) {
        entry.cancelled = true;
        failWorker(KOKORO_UTILITY_DEGRADED_REASONS.POST_FAILED, lastError?.detail || '');
        settleSpeak(
          entry,
          { ok: false, phase: 'error', error: KOKORO_UTILITY_DEGRADED_REASONS.POST_FAILED, fallback: true },
          'error'
        );
      }
    });
  }

  function stop() {
    const entry = activeSpeak;
    stopPlaybackQuietly();
    if (!entry) return { ok: true, phase: 'stopped' };
    entry.cancelled = true;
    postToWorker({ type: KOKORO_UTILITY_COMMANDS.STOP, requestId: entry.requestId });
    settleSpeak(entry, { ok: true, phase: 'stopped' }, 'cancelled');
    return { ok: true, phase: 'stopped' };
  }

  /**
   * Called after the silent first download + SHA256 verification completes.
   * Forks and initializes the worker lazily; resolves with the status snapshot.
   *
   * @param {unknown} [info]
   */
  async function notifyModelsReady(info) {
    if (disposed) return getStatus();
    if (info === undefined || info === null) {
      modelsReady = true;
    } else if (typeof info === 'object') {
      modelInfo = { ...info };
      const record = /** @type {Record<string, unknown>} */ (info);
      modelsReady =
        isNeuralTtsModelReady(record) ||
        (record.ready === true && record.sha256Verified !== false) ||
        record.modelsReady === true;
      if (record.sha256Verified === false) modelsReady = false;
    } else {
      modelsReady = isNeuralTtsModelReady(info);
    }
    if (!modelsReady) return getStatus();
    if (crashLoop) return getStatus();
    if (state === KOKORO_UTILITY_CLIENT_STATE.DEGRADED) {
      // Explicit notification is a controlled recovery attempt.
      degradedReason = null;
    }
    try {
      await startWorker();
    } catch (err) {
      markDegraded(KOKORO_UTILITY_DEGRADED_REASONS.FORK_FAILED, errorDetail(err));
    }
    return getStatus();
  }

  /**
   * Explicit refresh: re-sync status with a live worker, or re-fork a degraded
   * one when models are ready and the crash-loop guard has not tripped.
   */
  async function refreshStatus() {
    if (disposed) return getStatus();
    if (modelsReady && !(initialized && workerAlive) && !crashLoop && !activeSpeak) {
      if (state === KOKORO_UTILITY_CLIENT_STATE.DEGRADED) degradedReason = null;
      try {
        await startWorker();
      } catch (err) {
        markDegraded(KOKORO_UTILITY_DEGRADED_REASONS.FORK_FAILED, errorDetail(err));
      }
    } else if (workerAlive && initialized) {
      postToWorker({ type: KOKORO_UTILITY_COMMANDS.STATUS, requestId: 'status-' + ++seq });
    }
    return getStatus();
  }

  async function dispose() {
    if (disposed) return;
    if (activeSpeak) {
      const entry = activeSpeak;
      entry.cancelled = true;
      stopPlaybackQuietly();
      settleSpeak(entry, { ok: false, phase: 'error', error: 'disposed', fallback: true }, 'cancelled');
    }
    if (workerAlive) {
      postToWorker({ type: KOKORO_UTILITY_COMMANDS.DISPOSE, requestId: 'dispose-' + ++seq });
    }
    settleInit(false, { error: 'disposed' });
    disposed = true;
    killWorkerQuietly();
    state = KOKORO_UTILITY_CLIENT_STATE.DISPOSED;
  }

  if (modelsReady) {
    // Optional eager start; failures are recorded, never thrown.
    void notifyModelsReady(modelInfo ?? true).catch(() => {});
  }

  return {
    isReady,
    getStatus,
    speak,
    stop,
    dispose,
    notifyModelsReady,
    refreshStatus
  };
}
