/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * System TTS provider abstraction (Slice 0: macOS AVSpeechSynthesizer only).
 */

import {
  probeMacosTtsGate,
  startMacosSpeechSpeak,
  stopMacosSpeechSpeak
} from '../voiceInput/macosSpeechNative.js';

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
 *   onStatus?: (snapshot: { status: SystemTtsStatus, locale: string, error: string | null, startLatencyMs: number | null }) => void
 * }} [opts]
 */
export function createTtsProvider(opts = {}) {
  const defaultLocale = opts.locale || 'en-US';
  const startSpeakFn = opts.startSpeak || startMacosSpeechSpeak;
  const stopSpeakFn = opts.stopSpeak || stopMacosSpeechSpeak;
  const probeGateFn = opts.probeGate || probeMacosTtsGate;
  const onRangeFn = typeof opts.onRange === 'function' ? opts.onRange : null;
  const onStatusFn = typeof opts.onStatus === 'function' ? opts.onStatus : null;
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
      if (status === 'speaking' && activeChild) {
        stopChildQuietly(activeChild);
        activeChild = null;
        activeFinished = null;
        status = 'idle';
      }
      const seq = ++sessionSeq;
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
    },

    async stop() {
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
