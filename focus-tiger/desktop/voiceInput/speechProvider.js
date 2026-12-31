/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Speak-to-type provider abstraction (Slice 0: MacosSpeechProvider only).
 */

import {
  probeMacosOnDeviceGate,
  startMacosSpeechTranscribe
} from './macosSpeechNative.js';
import { normalizeVoiceInputLocale } from './voiceInputLocale.js';

/** @typedef {'idle' | 'listening' | 'transcribing' | 'done' | 'error'} VoiceInputStatus */

const DEFAULT_RETRY_DELAY_MS = 200;
const CANCEL_PREVIOUS_DRAIN_TIMEOUT_MS = 1_500;

const TRANSIENT_SPEECH_ERRORS = new Set([
  'helper_crashed',
  'audio_engine_start_failed',
  'audio_format_invalid',
  'recognizer_unavailable',
  'helper_timeout'
]);

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isObject(value) {
  return value != null && typeof value === 'object';
}

/**
 * Whether a failure code represents a transient cold-start / audio-wake issue
 * that is safe to retry once automatically (never permission denial or cancel).
 *
 * @param {unknown} errorCode
 * @returns {boolean}
 */
export function isTransientSpeechFailure(errorCode) {
  return typeof errorCode === 'string' && TRANSIENT_SPEECH_ERRORS.has(errorCode);
}

/**
 * Compact capture stats for empty-transcript diagnosis (not product copy).
 *
 * @param {unknown} json
 * @returns {string}
 */
export function formatSpeechCaptureDiagnostics(json) {
  if (!isObject(json)) return '';
  const buffers = Number(json.bufferCount);
  const peak = Number(json.peakRms);
  const rate = Number(json.sampleRate);
  const parts = [];
  if (Number.isFinite(buffers)) parts.push(`buffers=${buffers}`);
  if (Number.isFinite(peak)) parts.push(`peak=${peak.toExponential(2)}`);
  if (Number.isFinite(rate) && rate > 0) parts.push(`${Math.round(rate)}Hz`);
  return parts.join(', ');
}

/**
 * Map a helper error code to warm, user-facing product copy.
 * Technical details (exit codes, signals, stderr) stay in main-process logs.
 *
 * @param {Record<string, unknown>} json
 * @returns {string}
 */
export function mapSpeechFailureReason(json) {
  if (!isObject(json)) json = {};
  const error = String(json.error || 'unknown');
  switch (error) {
    case 'speech_authorization_denied':
      return 'Speech recognition permission was denied. Enable it in System Settings to speak.';
    case 'microphone_authorization_denied':
      return 'Microphone permission was denied. Enable it in System Settings to speak.';
    case 'on_device_not_supported':
      return 'On-device speech recognition is not available on this Mac yet. You can type instead.';
    case 'recognizer_unavailable':
      return 'Voice input is unavailable right now. Please try again or type instead.';
    case 'platform_not_darwin':
      return 'Voice input requires macOS.';
    case 'helper_build_failed':
    case 'helper_prebuilt_missing':
      return 'Voice input is getting ready. Please try again or type instead.';
    case 'audio_format_invalid':
    case 'audio_engine_start_failed':
      return 'Could not open the microphone right now. Please try again or type instead.';
    case 'audio_tap_empty':
      return 'No audio reached the microphone. Check your mic and try again, or type instead.';
    case 'helper_timeout':
      return 'Voice input took too long to respond. Please try again or type instead.';
    case 'helper_crashed':
      return 'Voice input hit a snag. Please try again or type instead.';
    default:
      return 'Voice input didn’t work this time. Please try again or type instead.';
  }
}

/**
 * @param {string} phase
 * @param {Record<string, unknown>} details
 */
function logSpeechDiagnostic(phase, details) {
  try {
    console.warn('[voice-input]', { phase, ...details });
  } catch {
    /* ignore logging failures */
  }
}

/**
 * @param {number} ms
 */
function waitMs(ms) {
  if (!(ms > 0)) return Promise.resolve();
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * @param {{
 *   allowCloudStt?: boolean,
 *   locale?: string,
 *   platform?: NodeJS.Platform,
 *   gateRunner?: typeof probeMacosOnDeviceGate,
 *   transcribeStarter?: typeof startMacosSpeechTranscribe,
 *   onLevel?: (rms: number) => void,
 *   onStatusChange?: (snapshot: Record<string, unknown>) => void,
 *   retryDelayMs?: number
 * }} [opts]
 */
export function createSpeechProvider(opts = {}) {
  if (!isObject(opts)) opts = {};
  const allowCloudStt = opts.allowCloudStt === true;
  // Construction-time default; a per-call locale (normalized upstream) overrides it.
  let locale = opts.locale || 'en-US';

  /**
   * Per-call locale: when a locale is supplied it is normalized against the
   * en-US / ja-JP whitelist and becomes the active locale; undefined / null /
   * no argument keeps the current one (backward compatible).
   * @param {unknown} requested
   * @returns {string}
   */
  function resolveCallLocale(requested) {
    if (requested !== undefined && requested !== null) {
      locale = normalizeVoiceInputLocale(requested);
    }
    return locale;
  }
  const platform = opts.platform || process.platform;
  const gateRunner = opts.gateRunner || probeMacosOnDeviceGate;
  const transcribeStarter = opts.transcribeStarter || startMacosSpeechTranscribe;
  const onLevel = typeof opts.onLevel === 'function' ? opts.onLevel : null;
  const onStatusChange = typeof opts.onStatusChange === 'function' ? opts.onStatusChange : null;
  const retryDelayMs =
    typeof opts.retryDelayMs === 'number' && Number.isFinite(opts.retryDelayMs) && opts.retryDelayMs >= 0
      ? opts.retryDelayMs
      : DEFAULT_RETRY_DELAY_MS;

  if (allowCloudStt) {
    throw new Error('cloud_stt_not_implemented_in_slice0');
  }
  if (platform !== 'darwin') {
    return {
      allowCloudStt: false,
      locale,
      platform,
      status: /** @type {VoiceInputStatus} */ ('error'),
      async probeOnDeviceGate(requestedLocale) {
        resolveCallLocale(requestedLocale);
        return {
          ok: false,
          gatePassed: false,
          json: { ok: false, error: 'platform_not_darwin' },
          stderr: 'platform_not_darwin',
          exitCode: 1
        };
      },
      async startListening(requestedLocale) {
        resolveCallLocale(requestedLocale);
        return {
          ok: false,
          status: 'error',
          userMessage: mapSpeechFailureReason({ error: 'platform_not_darwin' })
        };
      },
      async stopListening() {
        return { ok: false, status: 'error', userMessage: 'Not listening.' };
      },
      snapshot() {
        return { status: 'error', locale, allowCloudStt: false };
      }
    };
  }

  /** @type {VoiceInputStatus} */
  let status = 'idle';
  /** @type {import('node:child_process').ChildProcess | null} */
  let activeChild = null;
  /** @type {Promise<{ ok: boolean, json: Record<string, unknown> | null, stderr: string, exitCode: number | null }> | null} */
  let activeFinished = null;
  /** @type {(() => void) | null} */
  let activeCancel = null;
  let activeSessionToken = 0;
  let lastTranscript = '';
  let lastError = '';
  let listeningStartedAt = 0;
  /** True while startListening is awaiting the gate / helper spawn. */
  let startInFlight = false;
  /** Set when stopListening arrives while startListening still awaits the gate. */
  let cancelPendingStart = false;

  function buildSnapshot() {
    return {
      status,
      locale,
      allowCloudStt: false,
      transcript: lastTranscript,
      error: lastError || null,
      listeningStartedAt: listeningStartedAt || null
    };
  }

  function notifyStatusChange() {
    if (!onStatusChange) return;
    try {
      onStatusChange(buildSnapshot());
    } catch {
      /* ignore listener errors */
    }
  }

  function cancelledStartResult() {
    status = 'idle';
    return { ok: false, status: 'idle', userMessage: 'Not listening.' };
  }

  /**
   * Attach a rejection handler immediately so a helper failure while still
   * "listening" never surfaces as an unhandled rejection, and normalize a
   * rejection into the same shape as a failed helper result.
   * @param {Promise<any> | null | undefined} finished
   */
  function settleFinished(finished) {
    return Promise.resolve(finished).then(
      (result) => result || { ok: false, json: null, stderr: '', exitCode: null },
      (err) => ({
        ok: false,
        json: { ok: false, error: 'helper_crashed', detail: err instanceof Error ? err.message : String(err) },
        stderr: '',
        exitCode: null
      })
    );
  }

  /**
   * Send "stop" to the helper without throwing on a broken pipe.
   * @param {import('node:child_process').ChildProcess | null} child
   */
  function signalStop(child) {
    const stdin = child && child.stdin;
    if (!stdin) return;
    if (typeof stdin.on === 'function' && !stdin.__ftSpeechStopErrorGuard) {
      try {
        stdin.on('error', () => {});
        stdin.__ftSpeechStopErrorGuard = true;
      } catch {
        /* ignore */
      }
    }
    if (stdin.destroyed || stdin.writableEnded) return;
    try {
      stdin.write('stop\n');
      stdin.end();
    } catch {
      /* EPIPE / destroyed stream: finished still settles via close/error */
    }
  }

  /**
   * Cleanly cancel and drain any previously active listening session before
   * starting a new one so two helpers never contend for AVAudioEngine.
   */
  async function cancelActiveListeningSession() {
    const prevChild = activeChild;
    const prevFinished = activeFinished;
    const prevCancel = activeCancel;
    activeSessionToken += 1;
    activeChild = null;
    activeFinished = null;
    activeCancel = null;
    status = 'idle';
    if (prevCancel) {
      try {
        prevCancel();
      } catch {
        /* ignore */
      }
    } else if (prevChild) {
      signalStop(prevChild);
      try {
        prevChild.kill?.('SIGTERM');
      } catch {
        /* ignore */
      }
    }
    if (prevFinished) {
      await Promise.race([prevFinished, waitMs(CANCEL_PREVIOUS_DRAIN_TIMEOUT_MS)]);
    }
  }

  /**
   * Run on-device gate with 1 automatic retry on transient cold-start failure.
   * @param {string} callLocale
   */
  async function runGateWithRetry(callLocale) {
    let lastGate = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const gate = await gateRunner(callLocale);
        if (cancelPendingStart) return { cancelled: true, gate: null };
        if (gate && gate.gatePassed) {
          return { cancelled: false, gate };
        }
        lastGate = gate;
        const errCode = gate && isObject(gate.json) ? gate.json.error : 'on_device_not_supported';
        if (attempt === 0 && isTransientSpeechFailure(errCode)) {
          logSpeechDiagnostic('gate_transient_retry', {
            locale: callLocale,
            error: errCode,
            detail: gate?.json?.detail ?? null,
            exitCode: gate?.exitCode ?? null
          });
          await waitMs(retryDelayMs);
          if (cancelPendingStart) return { cancelled: true, gate: null };
          continue;
        }
        return { cancelled: false, gate: lastGate };
      } catch (err) {
        if (cancelPendingStart) return { cancelled: true, gate: null };
        const detail = err instanceof Error ? err.message : String(err);
        if (attempt === 0) {
          logSpeechDiagnostic('gate_exception_retry', { locale: callLocale, detail });
          await waitMs(retryDelayMs);
          if (cancelPendingStart) return { cancelled: true, gate: null };
          continue;
        }
        logSpeechDiagnostic('gate_exception_failed', { locale: callLocale, detail });
        return {
          cancelled: false,
          gate: {
            ok: false,
            gatePassed: false,
            json: { error: 'recognizer_unavailable', detail }
          }
        };
      }
    }
    return { cancelled: false, gate: lastGate };
  }

  /**
   * Spawn transcribe helper and verify cold-start readiness (when `session.ready`
   * is provided by the native starter), retrying once on transient crash.
   * @param {string} callLocale
   */
  async function spawnTranscribeWithRetry(callLocale) {
    /** @type {Record<string, unknown>} */
    let lastErrorJson = { error: 'helper_build_failed' };
    for (let attempt = 0; attempt < 2; attempt += 1) {
      let session = null;
      let syncError = null;
      try {
        session = transcribeStarter(callLocale, 45, {
          onLevel: (rms) => {
            if (status === 'listening' && onLevel) onLevel(rms);
          }
        });
      } catch (err) {
        syncError = err instanceof Error ? err.message : String(err);
        lastErrorJson = { error: 'helper_crashed', detail: syncError };
      }

      if (syncError) {
        if (attempt === 0 && !cancelPendingStart) {
          logSpeechDiagnostic('transcribe_spawn_throw_retry', {
            locale: callLocale,
            detail: syncError
          });
          await waitMs(retryDelayMs);
          if (cancelPendingStart) return { cancelled: true, session: null, finished: null, errorJson: null };
          continue;
        }
        logSpeechDiagnostic('transcribe_spawn_throw_failed', {
          locale: callLocale,
          detail: syncError
        });
        return { cancelled: false, session: null, finished: null, errorJson: lastErrorJson };
      }

      if (!session || !session.child) {
        if (session) {
          const pending = await settleFinished(session.finished);
          lastErrorJson = isObject(pending.json) ? pending.json : { error: 'helper_build_failed' };
        }
        if (attempt === 0 && !cancelPendingStart && isTransientSpeechFailure(lastErrorJson.error)) {
          logSpeechDiagnostic('transcribe_no_child_retry', {
            locale: callLocale,
            error: lastErrorJson.error,
            detail: lastErrorJson.detail ?? null
          });
          await waitMs(retryDelayMs);
          if (cancelPendingStart) return { cancelled: true, session: null, finished: null, errorJson: null };
          continue;
        }
        return { cancelled: false, session: null, finished: null, errorJson: lastErrorJson };
      }

      const settledFin = settleFinished(session.finished);

      // If the starter exposes a cold-start `ready` promise, await it so we can
      // catch immediate AVAudioEngine / helper crashes and auto-retry once.
      if (session.ready && typeof session.ready.then === 'function') {
        const readyOutcome = await Promise.resolve(session.ready).catch(() => ({ ready: false, result: null }));
        if (cancelPendingStart) {
          if (typeof session.cancel === 'function') {
            session.cancel();
          } else {
            signalStop(session.child);
          }
          return { cancelled: true, session: null, finished: null, errorJson: null };
        }
        if (readyOutcome && readyOutcome.ready === false) {
          const failedRes = readyOutcome.result || (await settledFin);
          lastErrorJson = isObject(failedRes?.json) ? failedRes.json : { error: 'helper_crashed' };
          if (attempt === 0 && isTransientSpeechFailure(lastErrorJson.error)) {
            logSpeechDiagnostic('transcribe_cold_start_retry', {
              locale: callLocale,
              error: lastErrorJson.error,
              detail: lastErrorJson.detail ?? null,
              exitCode: failedRes?.exitCode ?? null
            });
            await waitMs(retryDelayMs);
            if (cancelPendingStart) return { cancelled: true, session: null, finished: null, errorJson: null };
            continue;
          }
          logSpeechDiagnostic('transcribe_cold_start_failed', {
            locale: callLocale,
            error: lastErrorJson.error,
            detail: lastErrorJson.detail ?? null,
            exitCode: failedRes?.exitCode ?? null
          });
          return { cancelled: false, session: null, finished: null, errorJson: lastErrorJson };
        }
      }

      return { cancelled: false, session, finished: settledFin, errorJson: null };
    }
    return { cancelled: false, session: null, finished: null, errorJson: lastErrorJson };
  }

  return {
    allowCloudStt: false,
    locale,
    platform,
    get status() {
      return status;
    },
    async probeOnDeviceGate(requestedLocale) {
      return gateRunner(resolveCallLocale(requestedLocale));
    },
    async startListening(requestedLocale) {
      const callLocale = resolveCallLocale(requestedLocale);
      if (startInFlight || status === 'transcribing') {
        return { ok: false, status, userMessage: 'Already listening.' };
      }
      startInFlight = true;
      cancelPendingStart = false;
      try {
        // Single-instance serialization: if another surface left an active
        // listening session open, cleanly cancel and drain it first.
        if (status === 'listening' && activeChild) {
          await cancelActiveListeningSession();
          if (cancelPendingStart) return cancelledStartResult();
        }

        const gateOutcome = await runGateWithRetry(callLocale);
        if (gateOutcome.cancelled || cancelPendingStart) {
          // Stop was requested while the on-device gate was still probing:
          // never spawn the microphone helper after the user cancelled.
          return cancelledStartResult();
        }
        const gate = gateOutcome.gate;
        if (!gate || !gate.gatePassed) {
          const errJson = gate && isObject(gate.json) ? gate.json : { error: 'on_device_not_supported' };
          logSpeechDiagnostic('gate_failed', {
            locale: callLocale,
            error: errJson.error ?? null,
            detail: errJson.detail ?? null,
            exitCode: gate?.exitCode ?? null
          });
          status = 'error';
          lastError = mapSpeechFailureReason(errJson);
          return { ok: false, status: 'error', userMessage: lastError, gate };
        }

        status = 'listening';
        listeningStartedAt = Date.now();
        lastTranscript = '';
        lastError = '';

        const spawnOutcome = await spawnTranscribeWithRetry(callLocale);
        if (spawnOutcome.cancelled || cancelPendingStart) {
          return cancelledStartResult();
        }
        if (!spawnOutcome.session || !spawnOutcome.session.child || !spawnOutcome.finished) {
          status = 'error';
          lastError = mapSpeechFailureReason(spawnOutcome.errorJson || { error: 'helper_build_failed' });
          return { ok: false, status: 'error', userMessage: lastError, gate };
        }

        const sessionToken = ++activeSessionToken;
        activeChild = spawnOutcome.session.child;
        activeFinished = spawnOutcome.finished;
        activeCancel =
          typeof spawnOutcome.session.cancel === 'function' ? spawnOutcome.session.cancel : null;

        // Watch for unexpected helper crash while still listening so UI never
        // stays stuck in "listening" or poisons the next surface's start.
        activeFinished.then((result) => {
          if (sessionToken !== activeSessionToken) return;
          if (status !== 'listening') return;
          if (result && result.ok === true && isObject(result.json) && result.json.ok === true) {
            return;
          }
          const errJson = isObject(result?.json) ? result.json : { error: 'helper_crashed' };
          logSpeechDiagnostic('unexpected_helper_exit', {
            locale: callLocale,
            error: errJson.error ?? 'helper_crashed',
            detail: errJson.detail ?? null,
            exitCode: result?.exitCode ?? null
          });
          activeChild = null;
          activeFinished = null;
          activeCancel = null;
          status = 'error';
          lastError = mapSpeechFailureReason(errJson);
          notifyStatusChange();
        });

        if (cancelPendingStart) {
          await cancelActiveListeningSession();
          return cancelledStartResult();
        }
        return { ok: true, status: 'listening', gate };
      } finally {
        startInFlight = false;
      }
    },
    async stopListening() {
      if (startInFlight && status !== 'listening') {
        cancelPendingStart = true;
        return { ok: false, status: 'idle', userMessage: 'Not listening.' };
      }
      if (status !== 'listening' || !activeChild || !activeFinished) {
        return {
          ok: false,
          status,
          userMessage: status === 'idle' ? 'Tap Speak first.' : lastError || 'Not listening.'
        };
      }
      status = 'transcribing';
      activeSessionToken += 1;
      const childToStop = activeChild;
      const finishedToAwait = activeFinished;
      activeChild = null;
      activeFinished = null;
      activeCancel = null;
      signalStop(childToStop);
      const result = await finishedToAwait;
      if (!result.ok || !isObject(result.json) || result.json.ok !== true) {
        const errJson = isObject(result.json) ? result.json : { error: 'recognition_failed' };
        logSpeechDiagnostic('stop_failed', {
          locale,
          error: errJson.error ?? 'recognition_failed',
          detail: errJson.detail ?? null,
          exitCode: result?.exitCode ?? null
        });
        status = 'error';
        lastError = mapSpeechFailureReason(errJson);
        return {
          ok: false,
          status: 'error',
          userMessage: lastError,
          result,
          listeningMs: Date.now() - listeningStartedAt
        };
      }
      lastTranscript = String(result.json.transcript || '');
      status = 'done';
      const captureDiagnostics = formatSpeechCaptureDiagnostics(result.json);
      return {
        ok: true,
        status: 'done',
        transcript: lastTranscript,
        hypothesisShrunk: result.json.hypothesisShrunk === true,
        latencyMs: Number(result.json.latencyMs || 0),
        listeningMs: Date.now() - listeningStartedAt,
        bufferCount: Number(result.json.bufferCount),
        peakRms: Number(result.json.peakRms),
        sampleRate: Number(result.json.sampleRate),
        captureDiagnostics,
        result
      };
    },
    snapshot() {
      return buildSnapshot();
    }
  };
}

/**
 * Confide path guard — construction-time, not a user toggle.
 *
 * @param {{ allowCloudStt?: boolean }} opts
 */
export function assertConfideSpeechProvider(opts = {}) {
  if (!isObject(opts)) opts = {};
  if (opts.allowCloudStt === true) {
    throw new Error('confide_cloud_stt_forbidden');
  }
}
