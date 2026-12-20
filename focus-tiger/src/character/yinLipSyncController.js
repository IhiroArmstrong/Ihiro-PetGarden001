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
import { getSystemTtsBridge } from '../core/systemTtsBridge.js';
import {
  DEFAULT_PAUSE_CLOSE_MS,
  DEFAULT_RANGE_DEBOUNCE_MS,
  MOUTH_SHAPES,
  mapSpeakRangeToMouthShape,
  parseSpeakRangeLine,
  shouldAcceptRangeEvent
} from './yinLipSyncRange.js';

export const LIP_SYNC_FRAME_SHAPES = Object.freeze([
  MOUTH_SHAPES.CLOSED,
  MOUTH_SHAPES.SLIGHT,
  MOUTH_SHAPES.HALF
]);

export const LIP_SYNC_ACTIVE_STAGE_CLASS = 'ft-yin-lip-sync-active';
export const LIP_SYNC_STYLE_ID = 'ft-yin-lip-sync-style';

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
 *   framePaths?: { closed: string, slight: string, half: string }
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

  function enterSpeaking() {
    preloadFrames();
    clearPauseTimer();
    speaking = true;
    lastAcceptedRangeMs = null;
    mouthShape = MOUTH_SHAPES.CLOSED;
    mountOverlay();
    applyShape(MOUTH_SHAPES.CLOSED);
  }

  function exitSpeaking() {
    clearPauseTimer();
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
      enterSpeaking();
      return;
    }
    if (SPEAKING_END_STATUSES.has(status)) {
      exitSpeaking();
    }
  }

  /** @param {any} payload */
  function handleRange(payload) {
    // Never animate when silent / TTS not speaking.
    if (!speaking) return;

    // Respect prefers-reduced-motion: hold static eyes-open closed frame.
    if (checkReducedMotion()) {
      clearPauseTimer();
      applyShape(MOUTH_SHAPES.CLOSED);
      return;
    }

    const parsed = parseSpeakRangeLine(payload);
    if (!parsed) return;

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
    unsubStatus = null;
    unsubRange = null;
    overlayImg = null;
    started = false;
    hasBridge = false;
    hasRangeChannel = false;
  }

  const api = {
    start,
    dispose,
    stop: exitSpeaking,
    handleStatus,
    handleRange,
    getState() {
      return {
        started,
        speaking,
        mouthShape,
        hasBridge,
        hasRangeChannel,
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
