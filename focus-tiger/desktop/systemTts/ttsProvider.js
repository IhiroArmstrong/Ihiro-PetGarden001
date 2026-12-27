/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * System TTS provider abstraction (Slice 0: macOS AVSpeechSynthesizer only).
 *
 * Slice 1a adds an optional pluggable `neuralEngine`. When it is omitted the
 * provider behaves exactly as before. When it is injected but not ready, or a
 * neural utterance fails on a session that is still current, speech falls back
 * to the existing macos-speech-helper so Yin never goes silent.
 */

import {
  probeMacosTtsGate,
  startMacosSpeechSpeak,
  stopMacosSpeechSpeak
} from '../voiceInput/macosSpeechNative.js';
import {
  isNeuralTtsModelReady,
  resolveNeuralTtsVoiceForLocale
} from './neuralTtsConfig.js';

/** @typedef {'idle' | 'speaking' | 'done' | 'error'} SystemTtsStatus */

export const SYSTEM_TTS_PROBE_SAMPLES = {
  'en-US': 'Return to a single breath.',
  'ja-JP': '一つの呼吸に戻りましょう。'
};

/**
 * @param {Record<string, unknown>} json
 * @returns {string}
 */
export function mapTtsFailureReason(json) {
  const error = String(json.error || 'unknown');
  switch (error) {
    case 'voice_unavailable':
      return 'No system voice is available for this language.';
    case 'empty_text':
      return 'Nothing to speak.';
    case 'platform_not_darwin':
      return 'System TTS probe requires macOS.';
    case 'helper_build_failed':
      return 'Could not build the macOS speech helper.';
    case 'speak_never_started':
      return 'Speech did not start within the expected window.';
    case 'helper_crashed':
      // Low-level `detail` stays diagnostic-only; never shown to the user.
      return 'Speech helper crashed before finishing.';
    default:
      return 'System TTS failed. Please try again.';
  }
}

/**
 * @param {{
 *   locale?: string,
 *   startSpeak?: typeof startMacosSpeechSpeak,
 *   stopSpeak?: typeof stopMacosSpeechSpeak,
 *   probeGate?: typeof probeMacosTtsGate,
 *   onRange?: (range: Record<string, unknown>) => void,
 *   onStatus?: (snapshot: { status: SystemTtsStatus, locale: string, error: string | null, startLatencyMs: number | null }) => void,
 *   neuralEngine?: {
 *     isReady?: () => unknown,
 *     getStatus?: () => unknown,
 *     speak: (request: { text: string, locale: string, voiceId: string, g2pLocale: string }, callbacks?: { onRange?: (range: Record<string, unknown>) => void, onDone?: (result?: unknown) => void, onError?: (error?: unknown) => void }) => unknown,
 *     stop?: () => unknown
 *   } | null
 * }} [opts]
 */
export function createTtsProvider(opts = {}) {
  const defaultLocale = opts.locale || 'en-US';
  const startSpeakFn = opts.startSpeak || startMacosSpeechSpeak;
  const stopSpeakFn = opts.stopSpeak || stopMacosSpeechSpeak;
  const probeGateFn = opts.probeGate || probeMacosTtsGate;
  const onRangeFn = typeof opts.onRange === 'function' ? opts.onRange : null;
  const onStatusFn = typeof opts.onStatus === 'function' ? opts.onStatus : null;
  const neuralEngine =
    opts.neuralEngine && typeof opts.neuralEngine === 'object' ? opts.neuralEngine : null;
  /** @type {SystemTtsStatus} */
  let status = 'idle';
  let activeLocale = defaultLocale;
  let lastError = '';
  let startLatencyMs = null;
  /** @type {import('node:child_process').ChildProcess | null} */
  let activeChild = null;
  /** @type {Promise<any> | null} */
  let activeFinished = null;
  /**
   * Monotonic session id. A speak/stop continuation only mutates provider state
   * while it still owns the current session, so a superseded (interrupted)
   * utterance finishing late cannot clear the newer one.
   */
  let sessionSeq = 0;
  /**
   * Range forwarding is armed for the session that owns `sessionSeq` while it
   * is actively speaking. `stop()` disarms it without bumping `sessionSeq`,
   * so a stop keeps its own result semantics while late ranges are dropped.
   */
  let rangeForwardSeq = 0;
  /** Last status pushed via onStatus, so one transition is not pushed twice. */
  let lastNotifiedStatus = null;
  /** True while the current session is owned by the injected neural engine. */
  let neuralActive = false;
  /**
   * Session id for which `stop()` was requested on the neural engine.
   * `stop()` does not bump `sessionSeq` (same as the helper path), so a late
   * neural error must consult this flag before falling back.
   */
  let neuralStopRequestedSeq = 0;
  /** @type {Promise<any> | null} */
  let activeNeuralFinished = null;
  /** @type {(() => void) | null} */
  let releaseNeuralStopWait = null;

  /** @param {import('node:child_process').ChildProcess | null} child */
  function stopChildQuietly(child) {
    if (!child) return;
    const stdin = child.stdin;
    if (stdin && typeof stdin.on === 'function' && !stdin.__ftTtsStopErrorGuard) {
      try {
        stdin.on('error', () => {});
        stdin.__ftTtsStopErrorGuard = true;
      } catch {
        /* ignore */
      }
    }
    try {
      stopSpeakFn(child);
    } catch {
      /* EPIPE / destroyed stdin: the helper is already gone */
    }
  }

  /**
   * @param {Promise<any> | null | undefined} promise
   * @param {any} fallback
   */
  function settle(promise, fallback) {
    return Promise.resolve(promise).then(
      (value) => (value == null ? fallback : value),
      (err) => ({
        ...fallback,
        detail: err instanceof Error ? err.message : String(err)
      })
    );
  }

  function snapshot() {
    return {
      status,
      locale: activeLocale,
      error: lastError || null,
      startLatencyMs
    };
  }

  /**
   * Notify the optional status consumer after a status transition of the
   * current session. Consumer errors are isolated from speech.
   */
  function notifyStatus() {
    if (!onStatusFn) return;
    if (status === lastNotifiedStatus) return;
    lastNotifiedStatus = status;
    try {
      onStatusFn(snapshot());
    } catch {
      /* status consumer errors must not break speech */
    }
  }

  function supersededResult() {
    return {
      ok: false,
      status,
      superseded: true,
      userMessage: '',
      phase: 'stopped'
    };
  }

  function stopNeuralQuietly() {
    if (!neuralEngine || typeof neuralEngine.stop !== 'function') return;
    try {
      neuralEngine.stop();
    } catch {
      /* neural stop failures must not break the provider */
    }
  }

  function releaseNeuralWait() {
    const release = releaseNeuralStopWait;
    releaseNeuralStopWait = null;
    if (release) release();
  }

  /**
   * Readiness is sampled on every speak, so a model that finishes its silent
   * download + SHA256 check hot-switches the next utterance without recreating
   * the provider.
   *
   * @param {string} locale
   */
  function neuralReadyFor(locale) {
    if (!neuralEngine || typeof neuralEngine.speak !== 'function') return null;
    const voice = resolveNeuralTtsVoiceForLocale(locale);
    if (!voice) return null;
    try {
      if (typeof neuralEngine.isReady === 'function') {
        if (!isNeuralTtsModelReady(neuralEngine.isReady())) return null;
      } else if (typeof neuralEngine.getStatus === 'function') {
        if (!isNeuralTtsModelReady(neuralEngine.getStatus())) return null;
      }
    } catch {
      return null;
    }
    return voice;
  }

  function neuralSessionStillCurrent(seq) {
    return seq === sessionSeq && neuralStopRequestedSeq !== seq;
  }

  /**
   * @param {unknown} result
   */
  function neuralResultFailed(result) {
    if (result == null) return false;
    if (typeof result !== 'object') return false;
    const record = /** @type {Record<string, unknown>} */ (result);
    if (record.ok === false) return true;
    if (record.phase === 'error') return true;
    return false;
  }

  /**
   * @param {number} seq
   * @param {string} locale
   * @param {string} sample
   * @param {{ voiceId: string, g2pLocale: string }} voice
   * @returns {Promise<{ kind: 'ok', result: any } | { kind: 'fallback' } | { kind: 'superseded' } | { kind: 'stopped', result: any }>}
   */
  function runNeuralUtterance(seq, locale, sample, voice) {
    neuralActive = true;
    neuralStopRequestedSeq = 0;
    const request = {
      text: sample,
      locale,
      voiceId: voice.voiceId,
      g2pLocale: voice.g2pLocale
    };

    const outcome = new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      releaseNeuralStopWait = () => finish({ stoppedByProvider: true });

      const callbacks = {
        onRange: (range) => {
          if (seq !== sessionSeq || rangeForwardSeq !== seq) return;
          if (status !== 'speaking') return;
          if (!onRangeFn) return;
          try {
            onRangeFn(range);
          } catch {
            /* range consumer errors must not break speech */
          }
        },
        onDone: (result) => finish({ result: result ?? { ok: true } }),
        onError: (error) => finish({ error: error ?? true })
      };

      let returned;
      try {
        returned = neuralEngine.speak(request, callbacks);
      } catch (err) {
        finish({ error: err ?? true });
        return;
      }

      if (returned && typeof returned.then === 'function') {
        returned.then(
          (value) => finish({ result: value ?? { ok: true } }),
          (err) => finish({ error: err ?? true })
        );
        return;
      }
      if (returned && typeof returned === 'object' && returned.finished) {
        Promise.resolve(returned.finished).then(
          (value) => finish({ result: value ?? { ok: true } }),
          (err) => finish({ error: err ?? true })
        );
        return;
      }
      if (returned && typeof returned === 'object' && ('ok' in returned || 'phase' in returned)) {
        finish({ result: returned });
      }
    });

    activeNeuralFinished = outcome;

    return outcome.then((settled) => {
      if (seq !== sessionSeq) {
        return { kind: 'superseded' };
      }
      if (neuralStopRequestedSeq === seq || settled?.stoppedByProvider) {
        neuralActive = false;
        activeNeuralFinished = null;
        releaseNeuralStopWait = null;
        return { kind: 'stopped', result: settled?.result ?? { ok: true, phase: 'stopped' } };
      }
      const failed = Boolean(settled?.error) || neuralResultFailed(settled?.result);
      if (failed) {
        if (!neuralSessionStillCurrent(seq)) {
          neuralActive = false;
          activeNeuralFinished = null;
          return { kind: 'superseded' };
        }
        stopNeuralQuietly();
        neuralActive = false;
        activeNeuralFinished = null;
        releaseNeuralStopWait = null;
        return { kind: 'fallback' };
      }
      neuralActive = false;
      activeNeuralFinished = null;
      releaseNeuralStopWait = null;
      return { kind: 'ok', result: settled?.result ?? { ok: true } };
    });
  }

  /**
   * Existing macos-speech-helper path. `seq` is the session already opened by
   * `speak()`, so a neural fallback stays inside the same session.
   *
   * @param {number} seq
   * @param {string} locale
   * @param {string} sample
   */
  async function speakWithMacosHelper(seq, locale, sample) {
      let session;
      try {
        session = onRangeFn
          ? startSpeakFn(sample, locale, null, {
              onRange: (range) => {
                if (seq !== sessionSeq || rangeForwardSeq !== seq) return;
                if (status !== 'speaking') return;
                try {
                  onRangeFn(range);
                } catch {
                  /* range consumer errors must not break speech */
                }
              }
            })
          : startSpeakFn(sample, locale);
      } catch (err) {
        session = null;
        lastError = mapTtsFailureReason({
          error: 'helper_crashed',
          detail: err instanceof Error ? err.message : String(err)
        });
      }
      if (!session) {
        status = 'error';
        notifyStatus();
        return { ok: false, status, userMessage: lastError, json: { ok: false, error: 'helper_crashed' } };
      }
      activeChild = session.child;
      const finished = settle(session.finished, { ok: false, json: {} });
      activeFinished = finished;

      const started = await settle(session.started, { ok: false, error: 'speak_never_started' });
      if (seq !== sessionSeq) return supersededResult();
      if (started?.phase === 'started') {
        startLatencyMs = Number(started.startLatencyMs) || null;
      } else if (started?.ok === false) {
        rangeForwardSeq = 0;
        status = 'error';
        lastError = mapTtsFailureReason(started);
        activeChild = null;
        activeFinished = null;
        notifyStatus();
        return {
          ok: false,
          status,
          userMessage: lastError,
          json: started
        };
      }

      const result = await finished;
      if (seq !== sessionSeq) return supersededResult();
      activeChild = null;
      activeFinished = null;
      rangeForwardSeq = 0;

      if (!result.ok) {
        status = 'error';
        lastError = mapTtsFailureReason(result.json || {});
        notifyStatus();
        return {
          ok: false,
          status,
          userMessage: lastError,
          json: result.json,
          startLatencyMs
        };
      }

      status = 'done';
      notifyStatus();
      return {
        ok: true,
        status,
        locale,
        text: sample,
        startLatencyMs:
          Number(result.json?.startLatencyMs) || startLatencyMs || null,
        durationMs: Number(result.json?.durationMs) || null,
        phase: String(result.json?.phase || 'finished'),
        json: result.json
      };
  }

  return {
    async probeGate(locale = defaultLocale) {
      return probeGateFn(locale);
    },

    snapshot,

    /**
     * @param {string} [locale]
     * @param {string} [text]
     */
    async speak(locale = defaultLocale, text) {
      // Bump first so a previous neural utterance released below observes that
      // it was superseded, rather than treating the release as a user stop().
      const seq = ++sessionSeq;
      if (status === 'speaking' && (activeChild || neuralActive)) {
        if (activeChild) stopChildQuietly(activeChild);
        if (neuralActive) {
          stopNeuralQuietly();
          releaseNeuralWait();
          neuralActive = false;
          activeNeuralFinished = null;
        }
        activeChild = null;
        activeFinished = null;
        status = 'idle';
      }
      rangeForwardSeq = onRangeFn ? seq : 0;

      // Own-property lookup only: a locale like 'constructor' / '__proto__' /
      // 'toString' must not pick an inherited Object.prototype member and hand a
      // function/object to the helper as the text to speak.
      const probeSample =
        typeof locale === 'string' && Object.hasOwn(SYSTEM_TTS_PROBE_SAMPLES, locale)
          ? SYSTEM_TTS_PROBE_SAMPLES[locale]
          : undefined;
      const sample = text || probeSample || SYSTEM_TTS_PROBE_SAMPLES['en-US'];
      activeLocale = locale;
      lastError = '';
      startLatencyMs = null;
      status = 'speaking';
      lastNotifiedStatus = null;
      // Must reach the renderer before the helper can emit its first range.
      notifyStatus();

      const voice = neuralReadyFor(locale);
      if (voice) {
        const neuralOutcome = await runNeuralUtterance(seq, locale, sample, voice);
        if (neuralOutcome.kind === 'superseded') return supersededResult();
        if (neuralOutcome.kind === 'stopped') {
          if (seq !== sessionSeq) return supersededResult();
          rangeForwardSeq = 0;
          const stopped = neuralOutcome.result;
          const stoppedOk = stopped?.ok !== false;
          status = stoppedOk ? 'done' : 'error';
          if (!stoppedOk) lastError = mapTtsFailureReason(stopped?.json || {});
          notifyStatus();
          return {
            ok: stoppedOk,
            status,
            locale,
            text: sample,
            userMessage: stoppedOk ? '' : lastError,
            phase: 'stopped',
            startLatencyMs: Number(stopped?.json?.startLatencyMs) || startLatencyMs || null,
            durationMs: Number(stopped?.json?.durationMs) || null,
            json: stopped?.json || stopped || { phase: 'stopped' }
          };
        }
        if (neuralOutcome.kind === 'ok') {
          if (seq !== sessionSeq) return supersededResult();
          rangeForwardSeq = 0;
          const result = neuralOutcome.result || {};
          const json = result.json && typeof result.json === 'object' ? result.json : result;
          status = 'done';
          notifyStatus();
          return {
            ok: true,
            status,
            locale,
            text: sample,
            startLatencyMs: Number(json?.startLatencyMs) || Number(result.startLatencyMs) || null,
            durationMs: Number(json?.durationMs) || Number(result.durationMs) || null,
            phase: String(json?.phase || result.phase || 'finished'),
            json
          };
        }
        // kind === 'fallback': same session continues on macos-speech-helper.
        if (seq !== sessionSeq || neuralStopRequestedSeq === seq) {
          return supersededResult();
        }
      }

      return speakWithMacosHelper(seq, locale, sample);
    },

    async stop() {
      if (status === 'speaking' && neuralActive && !activeChild) {
        const seq = sessionSeq;
        rangeForwardSeq = 0;
        neuralStopRequestedSeq = seq;
        stopNeuralQuietly();
        releaseNeuralWait();
        const settled = await settle(activeNeuralFinished, { ok: true, json: { phase: 'stopped' } });
        if (seq !== sessionSeq) return supersededResult();
        neuralActive = false;
        activeNeuralFinished = null;
        status = 'done';
        notifyStatus();
        const json =
          settled?.result?.json && typeof settled.result.json === 'object'
            ? settled.result.json
            : { phase: 'stopped' };
        return {
          ok: true,
          status,
          userMessage: '',
          phase: 'stopped',
          startLatencyMs: Number(json?.startLatencyMs) || startLatencyMs,
          durationMs: Number(json?.durationMs) || null,
          json: { ...json, phase: 'stopped' }
        };
      }
      if (status !== 'speaking' || !activeChild) {
        return {
          ok: false,
          status,
          userMessage: 'Nothing is speaking.'
        };
      }

      const seq = sessionSeq;
      rangeForwardSeq = 0;
      stopChildQuietly(activeChild);
      const result = await settle(activeFinished, { ok: false, json: {} });
      if (seq !== sessionSeq) return supersededResult();
      activeChild = null;
      activeFinished = null;
      status = result.ok ? 'done' : 'error';
      if (!result.ok) {
        lastError = mapTtsFailureReason(result.json || {});
      }
      notifyStatus();
      return {
        ok: result.ok,
        status,
        userMessage: result.ok ? '' : lastError,
        phase: String(result.json?.phase || 'stopped'),
        startLatencyMs: Number(result.json?.startLatencyMs) || startLatencyMs,
        durationMs: Number(result.json?.durationMs) || null,
        json: result.json
      };
    }
  };
}
