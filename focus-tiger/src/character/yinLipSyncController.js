/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Yin 3-frame isomorphic lip-sync overlay controller.
 *
 * Subscribes to getSystemTtsBridge() (onStatus + optional onRange) and
 * mounts a 1:1 aligned overlay inside #sprite-stage whenever Yin is actively
 * speaking via System TTS. Gracefully degrades when onRange is unavailable
 * (e.g. before native IPC channel merges) and strictly honors mute/idle states
 * and prefers-reduced-motion: reduce.
 */

import { getActiveAppearance } from './CharacterConfig.js';
import { Z } from '../ui/zIndexLayers.js';
import { getSystemTtsBridge, subscribeSystemTtsLifecycle } from '../core/systemTtsBridge.js';
import {
  DEFAULT_PAUSE_CLOSE_MS,
  DEFAULT_RANGE_DEBOUNCE_MS,
  MOUTH_SHAPES,
  mapSpeakRangeToMouthShape,
  parseSpeakRangeLine,
  shouldAcceptRangeEvent
} from './yinLipSyncRange.js';
import {
  buildYinLipSyncEnvelope,
  planYinLipSyncEnvelopeCues,
  sampleYinLipSyncEnvelopeAtMs
} from './yinLipSyncEnvelope.js';

export const LIP_SYNC_FRAME_SHAPES = Object.freeze([
  MOUTH_SHAPES.CLOSED,
  MOUTH_SHAPES.SLIGHT,
  MOUTH_SHAPES.HALF
]);

export const LIP_SYNC_ACTIVE_STAGE_CLASS = 'ft-yin-lip-sync-active';
export const LIP_SYNC_STYLE_ID = 'ft-yin-lip-sync-style';

/** No `onRange` within this window after speaking starts → cadence fallback. */
export const LIP_SYNC_FALLBACK_ARM_MS = 380;
/** Cadence fallback alternation interval (slight ↔ half). */
export const LIP_SYNC_FALLBACK_CADENCE_MS = 210;
/** `onRange` silent for this long mid-utterance → cadence fallback resumes. */
export const LIP_SYNC_RANGE_STALL_MS = 900;

const SPEAKING_START_STATUSES = new Set(['speaking', 'started']);
const SPEAKING_END_STATUSES = new Set([
  'done',
  'finished',
  'error',
  'idle',
  'stop',
  'stopped',
  'cancelled',
  'canceled'
]);

/**
 * Build runtime sprite URLs for the 3 isomorphic lip-sync frames.
 *
 * @param {{ characterId?: string, outfitId?: string }} [overrides]
 * @returns {{ closed: string, slight: string, half: string }}
 */
export function getYinLipSyncFramePaths(overrides = {}) {
  const active = getActiveAppearance();
  const characterId = overrides.characterId ?? active.characterId;
  const outfitId = overrides.outfitId ?? active.outfitId;
  const base = '/sprites/' + characterId + '/' + outfitId + '/speak-lip-sync';
  return {
    closed: base + '/closed.png',
    slight: base + '/slight.png',
    half: base + '/half.png'
  };
}

/**
 * @param {object} [globalObj]
 * @returns {boolean}
 */
export function isReducedMotionPreferred(globalObj = globalThis) {
  try {
    return Boolean(
      globalObj &&
        typeof globalObj.matchMedia === 'function' &&
        globalObj.matchMedia('(prefers-reduced-motion: reduce)')?.matches
    );
  } catch {
    return false;
  }
}

/**
 * Ensure the lightweight stage helper stylesheet is injected once so the base
 * sprite <img> underneath is hidden while the transparent speaking overlay
 * is visible (prevents double-silhouette bleed during sleep/night or blink).
 *
 * @param {Document | null | undefined} doc
 */
function ensureOverlayStyle(doc) {
  if (!doc || typeof doc.getElementById !== 'function' || typeof doc.createElement !== 'function') {
    return;
  }
  if (doc.getElementById(LIP_SYNC_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = LIP_SYNC_STYLE_ID;
  style.textContent =
    '#sprite-stage.' + LIP_SYNC_ACTIVE_STAGE_CLASS + ' > img:not([data-yin-lip-sync="true"]) { visibility: hidden !important; }';
  const target = doc.head || doc.documentElement;
  if (target && typeof target.appendChild === 'function') {
    target.appendChild(style);
  }
}

/**
 * Create a Yin 3-frame lip-sync controller.
 *
 * @param {{
 *   globalObj?: any,
 *   documentObj?: any,
 *   getBridge?: () => any,
 *   getStage?: () => any,
 *   now?: () => number,
 *   setTimeoutFn?: typeof setTimeout,
 *   clearTimeoutFn?: typeof clearTimeout,
 *   debounceMs?: number,
 *   pauseCloseMs?: number,
 *   preload?: boolean,
 *   isReducedMotion?: () => boolean,
 *   framePaths?: { closed: string, slight: string, half: string },
 *   subscribeLifecycle?: (listener: (event: any) => void) => (() => void),
 *   fallbackArmMs?: number,
 *   fallbackCadenceMs?: number,
 *   rangeStallMs?: number
 * }} [options]
 */
export function createYinLipSyncController(options = {}) {
  const globalObj = options.globalObj ?? globalThis;
  const documentObj = options.documentObj ?? globalObj?.document ?? null;
  const getBridge =
    typeof options.getBridge === 'function'
      ? options.getBridge
      : () => getSystemTtsBridge(globalObj);
  const getStage =
    typeof options.getStage === 'function'
      ? options.getStage
      : () => (documentObj && typeof documentObj.getElementById === 'function'
          ? documentObj.getElementById('sprite-stage')
          : null);
  const now = typeof options.now === 'function' ? options.now : () => Date.now();
  const setTimeoutFn = options.setTimeoutFn ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimeoutFn = options.clearTimeoutFn ?? ((id) => clearTimeout(id));
  const debounceMs = options.debounceMs ?? DEFAULT_RANGE_DEBOUNCE_MS;
  const pauseCloseMs = options.pauseCloseMs ?? DEFAULT_PAUSE_CLOSE_MS;
  const shouldPreload = options.preload !== false;
  const checkReducedMotion =
    typeof options.isReducedMotion === 'function'
      ? options.isReducedMotion
      : () => isReducedMotionPreferred(globalObj);
  const framePaths = options.framePaths ?? getYinLipSyncFramePaths();
  const subscribeLifecycle =
    typeof options.subscribeLifecycle === 'function'
      ? options.subscribeLifecycle
      : subscribeSystemTtsLifecycle;
  const fallbackArmMs = options.fallbackArmMs ?? LIP_SYNC_FALLBACK_ARM_MS;
  const fallbackCadenceMs = options.fallbackCadenceMs ?? LIP_SYNC_FALLBACK_CADENCE_MS;
  const rangeStallMs = options.rangeStallMs ?? LIP_SYNC_RANGE_STALL_MS;

  /** @type {Array<any>} */
  const preloadedImages = [];
  let started = false;
  let speaking = false;
  /** @type {'closed' | 'slight' | 'half'} */
  let mouthShape = MOUTH_SHAPES.CLOSED;
  /** @type {number | null} */
  let lastAcceptedRangeMs = null;
  /** @type {any} */
  let pauseTimer = null;
  /** @type {any} */
  let overlayImg = null;
  /** @type {any} */
  let mountedStage = null;
  /** @type {(() => void) | null} */
  let unsubStatus = null;
  /** @type {(() => void) | null} */
  let unsubRange = null;
  let hasBridge = false;
  let hasRangeChannel = false;
  /** @type {(() => void) | null} */
  let unsubLifecycle = null;
  /** @type {any} */
  let fallbackArmTimer = null;
  /** @type {any} */
  let cadenceTimer = null;
  let cadenceActive = false;
  /** Lifecycle session from systemTtsBridge currently driving speech. */
  let lifecycleActive = false;
  /** @type {number | null} */
  let lifecycleUtteranceId = null;
  /** Bridge `onStatus('speaking')` seen for the current lifecycle session. */
  let bridgeSpeakingSeenForSession = false;
  let fallbackTicks = 0;
  /** Envelope (offline neural TTS RMS) playback state. */
  let envelopeActive = false;
  /** @type {any[]} */
  let envelopeTimers = [];
  /** @type {any} */
  let feedEnvelopeRef = null;
  /** @type {number | null} */
  let lastFeedEnvelopeMs = null;
  /** @type {number | null} */
  let lastFeedAcceptedMs = null;
  /**
   * Neural PCM playback owns the mouth (Kokoro renderer wiring). While set,
   * cadence / word-range / natural lifecycle end must not steal or unmount
   * the overlay. Explicit stop still releases it.
   */
  let externalMouthActive = false;

  function preloadFrames() {
    if (!shouldPreload || !globalObj || typeof globalObj.Image !== 'function') return;
    if (preloadedImages.length > 0) return;
    for (const shape of LIP_SYNC_FRAME_SHAPES) {
      try {
        const img = new globalObj.Image();
        img.decoding = 'sync';
        img.src = framePaths[shape];
        if (typeof img.decode === 'function') {
          img.decode().catch(() => {});
        }
        preloadedImages.push(img);
      } catch {
        /* preload failures are non-fatal */
      }
    }
  }

  function clearPauseTimer() {
    if (pauseTimer != null) {
      clearTimeoutFn(pauseTimer);
      pauseTimer = null;
    }
  }

  /** @param {'closed' | 'slight' | 'half'} shape */
  function applyShape(shape) {
    const next = framePaths[shape] ? shape : MOUTH_SHAPES.CLOSED;
    mouthShape = next;
    if (overlayImg) {
      const nextSrc = framePaths[next];
      if (overlayImg.getAttribute?.('src') !== nextSrc && overlayImg.src !== nextSrc) {
        overlayImg.src = nextSrc;
      }
      if (typeof overlayImg.setAttribute === 'function') {
        overlayImg.setAttribute('data-mouth-shape', next);
      }
    }
  }

  function mountOverlay() {
    const stage = getStage();
    if (!stage || !documentObj || typeof documentObj.createElement !== 'function') {
      return false;
    }
    ensureOverlayStyle(documentObj);
    if (!overlayImg) {
      const img = documentObj.createElement('img');
      img.alt = '';
      img.decoding = 'sync';
      img.draggable = false;
      if (typeof img.setAttribute === 'function') {
        img.setAttribute('data-yin-lip-sync', 'true');
        img.setAttribute('aria-hidden', 'true');
        img.setAttribute('data-mouth-shape', mouthShape);
      }
      img.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;' +
        'pointer-events:none;user-select:none;z-index:' + Z.SPRITE + ';opacity:1;';
      img.src = framePaths[mouthShape];
      overlayImg = img;
    }
    if (overlayImg.parentNode !== stage && typeof stage.appendChild === 'function') {
      stage.appendChild(overlayImg);
    }
    stage.classList?.add?.(LIP_SYNC_ACTIVE_STAGE_CLASS);
    mountedStage = stage;
    return true;
  }

  function unmountOverlay() {
    if (mountedStage) {
      mountedStage.classList?.remove?.(LIP_SYNC_ACTIVE_STAGE_CLASS);
    }
    if (overlayImg && overlayImg.parentNode && typeof overlayImg.parentNode.removeChild === 'function') {
      overlayImg.parentNode.removeChild(overlayImg);
    }
    mountedStage = null;
  }

  function clearFallbackTimers() {
    if (fallbackArmTimer != null) {
      clearTimeoutFn(fallbackArmTimer);
      fallbackArmTimer = null;
    }
    if (cadenceTimer != null) {
      clearTimeoutFn(cadenceTimer);
      cadenceTimer = null;
    }
    cadenceActive = false;
  }

  function cadenceStep() {
    cadenceTimer = null;
    if (!speaking || !cadenceActive || externalMouthActive) return;
    if (checkReducedMotion()) {
      clearFallbackTimers();
      applyShape(MOUTH_SHAPES.CLOSED);
      return;
    }
    fallbackTicks += 1;
    if (!mountedStage) mountOverlay();
    applyShape(fallbackTicks % 2 === 1 ? MOUTH_SHAPES.SLIGHT : MOUTH_SHAPES.HALF);
    cadenceTimer = setTimeoutFn(cadenceStep, fallbackCadenceMs);
  }

  function startCadence() {
    fallbackArmTimer = null;
    if (!speaking || checkReducedMotion()) return;
    clearPauseTimer();
    cadenceActive = true;
    cadenceStep();
  }

  /** Arm (or re-arm) the no-`onRange` watchdog. */
  function armFallback(delayMs) {
    if (fallbackArmTimer != null) {
      clearTimeoutFn(fallbackArmTimer);
      fallbackArmTimer = null;
    }
    if (!speaking || checkReducedMotion() || cadenceActive) return;
    fallbackArmTimer = setTimeoutFn(startCadence, delayMs);
  }

  /** @param {{ restart?: boolean }} [opts] */
  function enterSpeaking({ restart = false } = {}) {
    if (externalMouthActive) {
      // Neural playback already owns the mouth: keep its current frame and
      // do not arm the cadence fallback.
      speaking = true;
      clearPauseTimer();
      clearFallbackTimers();
      if (!mountedStage) mountOverlay();
      return;
    }
    if (speaking && !restart) {
      // Same utterance already opened (e.g. bridge `speaking` after the active
      // lifecycle start): keep the current mouth and timers.
      return;
    }
    preloadFrames();
    clearPauseTimer();
    clearFallbackTimers();
    speaking = true;
    lastAcceptedRangeMs = null;
    mouthShape = MOUTH_SHAPES.CLOSED;
    mountOverlay();
    applyShape(MOUTH_SHAPES.CLOSED);
    fallbackTicks = 0;
    armFallback(fallbackArmMs);
  }

  function clearEnvelopePlayback() {
    for (const id of envelopeTimers) {
      clearTimeoutFn(id);
    }
    envelopeTimers = [];
    envelopeActive = false;
    feedEnvelopeRef = null;
    lastFeedEnvelopeMs = null;
    lastFeedAcceptedMs = null;
  }

  function exitSpeaking() {
    externalMouthActive = false;
    clearPauseTimer();
    clearFallbackTimers();
    clearEnvelopePlayback();
    lifecycleActive = false;
    lifecycleUtteranceId = null;
    bridgeSpeakingSeenForSession = false;
    speaking = false;
    lastAcceptedRangeMs = null;
    mouthShape = MOUTH_SHAPES.CLOSED;
    unmountOverlay();
  }

  /** @param {any} payload */
  function handleStatus(payload) {
    const raw =
      typeof payload === 'string'
        ? payload
        : payload && typeof payload === 'object'
          ? payload.status ?? payload.phase ?? ''
          : '';
    const status = String(raw || '').trim().toLowerCase();
    if (!status) return;
    if (SPEAKING_START_STATUSES.has(status)) {
      if (lifecycleActive) bridgeSpeakingSeenForSession = true;
      enterSpeaking();
      return;
    }
    if (SPEAKING_END_STATUSES.has(status)) {
      // While a lifecycle session is active but the bridge has not confirmed
      // `speaking` for it, an end status is the tail of the previous
      // (stopped / preempted) utterance — ignore it.
      if (lifecycleActive && !bridgeSpeakingSeenForSession) return;
      // Neural synthesis can finish (status done) while the renderer is still
      // playing the pushed PCM. Keep the overlay until playback releases it.
      // An explicit stop / cancel still tears the mouth down.
      if (
        externalMouthActive &&
        status !== 'stop' &&
        status !== 'stopped' &&
        status !== 'cancelled' &&
        status !== 'canceled'
      ) {
        clearFallbackTimers();
        return;
      }
      exitSpeaking();
    }
  }

  /** Active lifecycle events from the system TTS bridge speak dispatch. */
  function handleLifecycle(event) {
    if (!event || typeof event !== 'object') return;
    const type = String(event.type || '').toLowerCase();
    const id = typeof event.utteranceId === 'number' ? event.utteranceId : null;
    if (type === 'speaking') {
      const restart = speaking;
      lifecycleActive = true;
      lifecycleUtteranceId = id;
      bridgeSpeakingSeenForSession = false;
      enterSpeaking({ restart });
      return;
    }
    if (type === 'done' || type === 'error' || type === 'stopped') {
      if (lifecycleUtteranceId != null && id != null && id !== lifecycleUtteranceId) return;
      if (!lifecycleActive && !speaking) return;
      if (externalMouthActive && type !== 'stopped') {
        lifecycleActive = false;
        lifecycleUtteranceId = null;
        bridgeSpeakingSeenForSession = false;
        clearFallbackTimers();
        return;
      }
      exitSpeaking();
    }
  }

  /** @param {any} payload */
  function handleRange(payload) {
    // Never animate when silent / TTS not speaking.
    if (!speaking) return;
    if (externalMouthActive) return;

    // A genuine word-range event takes the mouth back from envelope playback.
    if (envelopeActive || feedEnvelopeRef) clearEnvelopePlayback();

    // Respect prefers-reduced-motion: hold static eyes-open closed frame.
    if (checkReducedMotion()) {
      clearPauseTimer();
      applyShape(MOUTH_SHAPES.CLOSED);
      return;
    }

    const parsed = parseSpeakRangeLine(payload);
    if (!parsed) return;

    // Genuine word-level range: yield the cadence fallback and watch for stalls.
    clearFallbackTimers();
    armFallback(rangeStallMs);

    const currentMs = now();
    if (!shouldAcceptRangeEvent(currentMs, lastAcceptedRangeMs, debounceMs)) {
      return;
    }
    lastAcceptedRangeMs = currentMs;

    if (!mountedStage) {
      mountOverlay();
    }

    const nextShape = mapSpeakRangeToMouthShape(parsed, mouthShape);
    applyShape(nextShape);

    clearPauseTimer();
    if (nextShape !== MOUTH_SHAPES.CLOSED) {
      pauseTimer = setTimeoutFn(() => {
        pauseTimer = null;
        if (speaking) {
          applyShape(MOUTH_SHAPES.CLOSED);
        }
      }, pauseCloseMs);
    }
  }

  function start() {
    if (started) return api;
    started = true;
    preloadFrames();

    const bridge = getBridge();
    hasBridge = Boolean(bridge && typeof bridge === 'object');
    hasRangeChannel = Boolean(bridge && typeof bridge.onRange === 'function');

    if (bridge && typeof bridge.onStatus === 'function') {
      try {
        const unsub = bridge.onStatus((payload) => {
          handleStatus(payload);
        });
        if (typeof unsub === 'function') unsubStatus = unsub;
      } catch {
        /* ignore bridge subscribe errors */
      }
    }

    if (bridge && typeof bridge.onRange === 'function') {
      try {
        const unsub = bridge.onRange((payload) => {
          handleRange(payload);
        });
        if (typeof unsub === 'function') unsubRange = unsub;
      } catch {
        /* graceful degradation when onRange is unavailable */
      }
    }

    if (typeof subscribeLifecycle === 'function') {
      try {
        const unsub = subscribeLifecycle((event) => {
          handleLifecycle(event);
        });
        if (typeof unsub === 'function') unsubLifecycle = unsub;
      } catch {
        /* lifecycle subscription is best-effort */
      }
    }

    return api;
  }

  function dispose() {
    exitSpeaking();
    try {
      unsubStatus?.();
    } catch {
      /* ignore */
    }
    try {
      unsubRange?.();
    } catch {
      /* ignore */
    }
    try {
      unsubLifecycle?.();
    } catch {
      /* ignore */
    }
    unsubStatus = null;
    unsubRange = null;
    unsubLifecycle = null;
    overlayImg = null;
    started = false;
    hasBridge = false;
    hasRangeChannel = false;
  }

  function isEnvelopeLike(value) {
    return Boolean(value && typeof value === 'object' && Array.isArray(value.frames));
  }

  function isPcmLike(value) {
    if (!value || typeof value !== 'object') return false;
    if (ArrayBuffer.isView(value) && !(value instanceof DataView)) return true;
    return Array.isArray(value);
  }

  /** Accept a prebuilt envelope or raw PCM (built with options). */
  function resolveEnvelope(input, opts) {
    if (isEnvelopeLike(input)) return input;
    if (isPcmLike(input)) return buildYinLipSyncEnvelope(input, opts);
    return null;
  }

  /** Begin (or take over) a speaking session for envelope-driven playback. */
  function beginEnvelopeSpeaking() {
    if (!speaking) {
      enterSpeaking();
    }
    // Envelope owns the mouth: no pause-close timer, no cadence fallback.
    clearPauseTimer();
    clearFallbackTimers();
    if (!mountedStage) mountOverlay();
  }

  /**
   * Apply the envelope mouth shape at one timestamp (caller-driven clock,
   * e.g. audio currentTime). Honors the 95ms debounce and reduced motion.
   *
   * @param {any} envelope prebuilt envelope or PCM samples
   * @param {{ timeMs?: number, timeSec?: number, sampleRate?: number }} [opts]
   * @returns {'closed' | 'slight' | 'half'}
   */
  function feedEnvelope(envelope, opts = {}) {
    const options = opts && typeof opts === 'object' ? opts : {};
    const env = resolveEnvelope(envelope, options);
    let timeMs = Number(options.timeMs);
    if (!Number.isFinite(timeMs) && Number.isFinite(Number(options.timeSec))) {
      timeMs = Number(options.timeSec) * 1000;
    }
    if (!Number.isFinite(timeMs)) timeMs = 0;

    if (!env) return mouthShape;
    if (envelopeTimers.length > 0) {
      // Switching from scheduled playback to caller-driven feeding.
      for (const id of envelopeTimers) clearTimeoutFn(id);
      envelopeTimers = [];
    }
    beginEnvelopeSpeaking();
    envelopeActive = true;

    if (checkReducedMotion()) {
      applyShape(MOUTH_SHAPES.CLOSED);
      return MOUTH_SHAPES.CLOSED;
    }

    const desired = sampleYinLipSyncEnvelopeAtMs(env, timeMs);
    if (feedEnvelopeRef !== env || lastFeedEnvelopeMs == null || timeMs < lastFeedEnvelopeMs) {
      feedEnvelopeRef = env;
      lastFeedAcceptedMs = null;
    }
    lastFeedEnvelopeMs = timeMs;

    if (desired !== mouthShape) {
      if (
        lastFeedAcceptedMs == null ||
        timeMs - lastFeedAcceptedMs >= Math.max(0, Number(debounceMs) || 0)
      ) {
        applyShape(desired);
        lastFeedAcceptedMs = timeMs;
      }
    }
    return mouthShape;
  }

  /**
   * Schedule envelope playback with the controller's own timers, starting now.
   * Shape changes are pre-planned with the 95ms debounce; the mouth returns to
   * closed at the end of the audio. `stop()` / `dispose()` / end statuses
   * cancel pending cues and reset to closed.
   *
   * @param {any} envelope prebuilt envelope or PCM samples
   * @param {{ sampleRate?: number, debounceMs?: number }} [opts]
   * @returns {boolean} true when playback was scheduled (false under reduced motion or empty input)
   */
  function startEnvelopePlayback(envelope, opts = {}) {
    const options = opts && typeof opts === 'object' ? opts : {};
    const env = resolveEnvelope(envelope, options);
    clearEnvelopePlayback();
    if (!env || !Array.isArray(env.frames) || env.frames.length === 0) {
      return false;
    }
    beginEnvelopeSpeaking();

    if (checkReducedMotion()) {
      applyShape(MOUTH_SHAPES.CLOSED);
      return false;
    }

    envelopeActive = true;
    applyShape(MOUTH_SHAPES.CLOSED);
    const cues = planYinLipSyncEnvelopeCues(env, {
      debounceMs: options.debounceMs ?? debounceMs
    });
    const lastIndex = cues.length - 1;
    cues.forEach((cue, i) => {
      const delay = Math.max(0, Number(cue.atMs) || 0);
      const id = setTimeoutFn(() => {
        envelopeTimers = envelopeTimers.filter((t) => t !== id);
        if (!speaking || !envelopeActive) return;
        if (checkReducedMotion()) {
          applyShape(MOUTH_SHAPES.CLOSED);
          return;
        }
        applyShape(cue.shape);
        if (i === lastIndex) {
          envelopeActive = false;
        }
      }, delay);
      envelopeTimers.push(id);
    });
    if (cues.length === 0) envelopeActive = false;
    return true;
  }

  function stopEnvelopePlayback() {
    const wasActive = envelopeActive || envelopeTimers.length > 0 || feedEnvelopeRef != null;
    clearEnvelopePlayback();
    if (wasActive && speaking) {
      applyShape(MOUTH_SHAPES.CLOSED);
    }
    return wasActive;
  }

  /**
   * Drive the 3-frame overlay from neural PCM playback.
   * Accepts overlay shapes `closed` | `slight` | `half`, plus adapter
   * vocabulary `open` / `wide` (mapped to the widest overlay frame `half`).
   *
   * @param {unknown} shape
   * @returns {'closed' | 'slight' | 'half'}
   */
  function applyExternalMouthShape(shape) {
    let raw = shape;
    if (raw && typeof raw === 'object') {
      raw = raw.shape ?? raw.mouth ?? raw.frame ?? raw.mouthFrame;
    }
    const key = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    /** @type {'closed' | 'slight' | 'half'} */
    let next = MOUTH_SHAPES.CLOSED;
    if (key === 'slight') next = MOUTH_SHAPES.SLIGHT;
    else if (key === 'half' || key === 'open' || key === 'wide') next = MOUTH_SHAPES.HALF;

    externalMouthActive = true;
    beginEnvelopeSpeaking();
    clearFallbackTimers();
    clearPauseTimer();
    if (checkReducedMotion()) {
      applyShape(MOUTH_SHAPES.CLOSED);
      return MOUTH_SHAPES.CLOSED;
    }
    applyShape(next);
    return mouthShape;
  }

  /** Release neural mouth ownership and return to the static closed sprite. */
  function releaseExternalMouth() {
    if (!externalMouthActive && !speaking) {
      applyShape(MOUTH_SHAPES.CLOSED);
      return false;
    }
    externalMouthActive = false;
    exitSpeaking();
    return true;
  }

  const api = {
    start,
    dispose,
    stop: exitSpeaking,
    applyExternalMouthShape,
    releaseExternalMouth,
    feedEnvelope,
    startEnvelopePlayback,
    stopEnvelopePlayback,
    handleStatus,
    handleRange,
    handleLifecycle,
    getState() {
      return {
        started,
        speaking,
        mouthShape,
        hasBridge,
        hasRangeChannel,
        lifecycleActive,
        cadenceActive,
        envelopeActive,
        externalMouthActive,
        reducedMotion: checkReducedMotion(),
        mounted: Boolean(mountedStage && overlayImg && overlayImg.parentNode === mountedStage)
      };
    }
  };

  return api;
}

/** @type {ReturnType<typeof createYinLipSyncController> | null} */
let singletonController = null;

/**
 * Initialize the singleton Yin lip-sync controller for the product shell.
 *
 * @param {Parameters<typeof createYinLipSyncController>[0]} [options]
 * @returns {ReturnType<typeof createYinLipSyncController>}
 */
export function initYinLipSync(options = {}) {
  if (!singletonController) {
    singletonController = createYinLipSyncController(options);
    singletonController.start();
  }
  return singletonController;
}

export function resetYinLipSyncSingletonForTests() {
  if (singletonController) {
    singletonController.dispose();
    singletonController = null;
  }
}
