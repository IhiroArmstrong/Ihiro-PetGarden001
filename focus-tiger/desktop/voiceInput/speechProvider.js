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

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isObject(value) {
  return value != null && typeof value === 'object';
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
 * @param {Record<string, unknown>} json
 * @returns {string}
 */
export function mapSpeechFailureReason(json) {
  if (!isObject(json)) json = {};
  const error = String(json.error || 'unknown');
  switch (error) {
    case 'speech_authorization_denied':
      return 'Speech recognition permission was denied.';
    case 'microphone_authorization_denied':
      return 'Microphone permission was denied.';
    case 'on_device_not_supported':
      return 'On-device English speech recognition is not available on this Mac.';
    case 'recognizer_unavailable':
      return 'Speech recognition is unavailable right now.';
    case 'platform_not_darwin':
      return 'Voice Input probe requires macOS.';
    case 'helper_build_failed':
      return 'Could not build the macOS speech helper.';
    case 'audio_format_invalid':
      return 'The microphone audio format could not be opened.';
    case 'audio_tap_empty':
      return 'The microphone opened, but no audio reached speech recognition.';
    case 'audio_engine_start_failed':
      // Low-level `detail` stays diagnostic-only; never shown to the user.
      return 'The microphone engine could not start.';
    case 'helper_crashed':
      return 'Speech helper crashed before returning text.';
    default:
      return 'Speech input failed. Please try again.';
  }
}

/**
 * @param {{
 *   allowCloudStt?: boolean,
 *   locale?: string,
 *   platform?: NodeJS.Platform,
 *   gateRunner?: typeof probeMacosOnDeviceGate,
 *   transcribeStarter?: typeof startMacosSpeechTranscribe,
 *   onLevel?: (rms: number) => void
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
  let lastTranscript = '';
  let lastError = '';
  let listeningStartedAt = 0;
  /** True while startListening is awaiting the gate / helper spawn. */
  let startInFlight = false;
  /** Set when stopListening arrives while startListening still awaits the gate. */
  let cancelPendingStart = false;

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
      if (status === 'listening') {
        return { ok: true, status: 'listening', userMessage: 'Already listening.' };
      }
      if (startInFlight || status === 'transcribing') {
        return { ok: false, status, userMessage: 'Already listening.' };
      }
      startInFlight = true;
      cancelPendingStart = false;
      try {
        let gate;
        try {
          gate = await gateRunner(callLocale);
        } catch (err) {
          if (cancelPendingStart) return cancelledStartResult();
          status = 'error';
          lastError = mapSpeechFailureReason({
            error: 'recognizer_unavailable',
            detail: err instanceof Error ? err.message : String(err)
          });
          return { ok: false, status: 'error', userMessage: lastError };
        }
        if (cancelPendingStart) {
          // Stop was requested while the on-device gate was still probing:
          // never spawn the microphone helper after the user cancelled.
          return cancelledStartResult();
        }
        if (!gate || !gate.gatePassed) {
          status = 'error';
          lastError = mapSpeechFailureReason(
            gate && isObject(gate.json) ? gate.json : { error: 'on_device_not_supported' }
          );
          return { ok: false, status: 'error', userMessage: lastError, gate };
        }

        status = 'listening';
        listeningStartedAt = Date.now();
        lastTranscript = '';
        lastError = '';
        let session;
        try {
          session = transcribeStarter(callLocale, 45, {
            onLevel: (rms) => {
              if (status === 'listening' && onLevel) onLevel(rms);
            }
          });
        } catch (err) {
          session = null;
          lastError = mapSpeechFailureReason({
            error: 'helper_crashed',
            detail: err instanceof Error ? err.message : String(err)
          });
        }
        if (!session || !session.child) {
          status = 'error';
          if (session) {
            const pending = await settleFinished(session.finished);
            lastError = mapSpeechFailureReason(
              isObject(pending.json) ? pending.json : { error: 'helper_build_failed' }
            );
          }
          return { ok: false, status: 'error', userMessage: lastError, gate };
        }

        activeChild = session.child;
        activeFinished = settleFinished(session.finished);
        if (cancelPendingStart) {
          signalStop(activeChild);
          activeChild = null;
          activeFinished = null;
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
      signalStop(activeChild);
      const result = await activeFinished;
      activeChild = null;
      activeFinished = null;
      if (!result.ok || !isObject(result.json) || result.json.ok !== true) {
        status = 'error';
        lastError = mapSpeechFailureReason(
          isObject(result.json) ? result.json : { error: 'recognition_failed' }
        );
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
      return {
        status,
        locale,
        allowCloudStt: false,
        transcript: lastTranscript,
        error: lastError || null,
        listeningStartedAt: listeningStartedAt || null
      };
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
