/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T129 · Thought Drop「物理卸重」— direct physical release ("Let it go").
 *
 * A second, coexisting path beside the existing Local AI submit: the user may
 * write a thought and simply let it go, without asking for a reply. The text
 * lifts off into soft mist / water-ripple rings over ~1s, a quiet in-panel Yin
 * nod acknowledges it, and a ~1s soft wind brush is synthesised with Web Audio.
 *
 * Guarantees:
 * - never submits, never calls Local AI / crisis routing / cloud;
 * - never writes storage (reads the existing Chimes volume only, to stay silent
 *   when the user turned sound down to 0);
 * - no rating / feedback popup, no trace left after the dissolve;
 * - prefers-reduced-motion: reduce → soft fade only, no drift / ripple;
 * - timers, animation nodes and audio are cleaned up on close / destroy /
 *   a new release.
 */

import { t } from '../locales/i18n.js';
import {
  SESSION_CUE_DEFAULT_VOLUME,
  readSessionCuePref
} from '../audio/sessionCuePreference.js';

export const THOUGHT_DROP_RELEASE_MS = 1000;
export const THOUGHT_DROP_RELEASE_REDUCED_MS = 700;
export const THOUGHT_DROP_RELEASE_STYLE_ID = 'thought-drop-physical-release-style';
export const THOUGHT_DROP_RELEASE_BUTTON_TESTID = 'thought-drop-let-it-go';
export const THOUGHT_DROP_RELEASE_STAGE_TESTID = 'thought-drop-release-stage';

const STYLE_TEXT = `
      .thought-drop-release {
        position: relative;
        margin: 8px 0 4px;
        padding: 10px 12px 14px;
        min-height: 56px;
        border-radius: 12px;
        overflow: hidden;
        pointer-events: none;
        color: #2c1f14;
        background: rgba(255, 252, 245, 0.38);
      }
      .thought-drop-release[hidden] {
        display: none !important;
      }
      .thought-drop-release__text {
        margin: 0;
        font-size: 0.86rem;
        line-height: 1.45;
        opacity: 0.85;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        animation: thought-drop-release-drift ${THOUGHT_DROP_RELEASE_MS}ms ease-out forwards;
      }
      .thought-drop-release__ripple {
        position: absolute;
        left: 50%;
        top: 58%;
        width: 28px;
        height: 28px;
        margin: -14px 0 0 -14px;
        border-radius: 50%;
        border: 1px solid rgba(122, 83, 64, 0.32);
        opacity: 0;
        animation: thought-drop-release-ripple ${THOUGHT_DROP_RELEASE_MS}ms ease-out forwards;
      }
      .thought-drop-release__ripple--late {
        animation-delay: 180ms;
      }
      .thought-drop-release__nod {
        display: block;
        margin-top: 6px;
        font-size: 0.74rem;
        line-height: 1.3;
        text-align: right;
        opacity: 0;
        animation: thought-drop-release-nod ${THOUGHT_DROP_RELEASE_MS}ms ease-in-out forwards;
      }
      .thought-drop-release.is-reduced .thought-drop-release__text {
        animation: thought-drop-release-fade ${THOUGHT_DROP_RELEASE_REDUCED_MS}ms ease-out forwards;
      }
      .thought-drop-release.is-reduced .thought-drop-release__ripple {
        display: none;
        animation: none;
      }
      .thought-drop-release.is-reduced .thought-drop-release__nod {
        animation: thought-drop-release-nod-fade ${THOUGHT_DROP_RELEASE_REDUCED_MS}ms ease-out forwards;
      }
      @keyframes thought-drop-release-drift {
        0% { opacity: 0.9; transform: translateY(0); filter: blur(0); }
        55% { opacity: 0.55; transform: translateY(-10px); filter: blur(1.5px); }
        100% { opacity: 0; transform: translateY(-22px); filter: blur(4px); }
      }
      @keyframes thought-drop-release-ripple {
        0% { opacity: 0.5; transform: scale(0.4); }
        100% { opacity: 0; transform: scale(3.2); }
      }
      @keyframes thought-drop-release-nod {
        0% { opacity: 0; transform: translateY(-3px) rotate(0deg); }
        35% { opacity: 0.8; transform: translateY(2px) rotate(4deg); }
        70% { opacity: 0.7; transform: translateY(0) rotate(0deg); }
        100% { opacity: 0; transform: translateY(0) rotate(0deg); }
      }
      @keyframes thought-drop-release-fade {
        0% { opacity: 0.85; }
        100% { opacity: 0; }
      }
      @keyframes thought-drop-release-nod-fade {
        0% { opacity: 0; }
        40% { opacity: 0.75; }
        100% { opacity: 0; }
      }
      .confide-to-yin__actions-end {
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .thought-drop-release-btn {
        opacity: 0.86;
      }
      .thought-drop-release-btn:disabled {
        opacity: 0.45;
        cursor: default;
      }
`;

/**
 * @param {unknown} text
 * @returns {boolean}
 */
export function canReleaseThoughtDropText(text) {
  return typeof text === 'string' && text.trim().length > 0;
}

/**
 * @param {{ matchMedia?: Function } | null | undefined} [win]
 * @returns {boolean}
 */
export function prefersReducedMotion(win = typeof window !== 'undefined' ? window : null) {
  try {
    if (!win || typeof win.matchMedia !== 'function') return false;
    return Boolean(win.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
  } catch {
    return false;
  }
}

/**
 * Existing Chimes volume (0–1). 0 means the user silenced sound → no release audio.
 * Read-only; never writes.
 * @param {Storage | null | undefined} [storage]
 * @returns {number}
 */
export function readThoughtDropReleaseVolume(
  storage = (() => {
    try {
      return globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  })()
) {
  try {
    const pref = readSessionCuePref(storage);
    const v = Number(pref?.cueVolume);
    if (!Number.isFinite(v)) return SESSION_CUE_DEFAULT_VOLUME;
    return Math.min(1, Math.max(0, v));
  } catch {
    return SESSION_CUE_DEFAULT_VOLUME;
  }
}

/**
 * ~1s soft wind brush + faint chime, synthesised. Fails silently when Web Audio
 * is unavailable (headless / tests) or volume is 0.
 * @param {{
 *   volume?: number,
 *   AudioContextCtor?: Function | null,
 *   durationMs?: number
 * }} [opts]
 * @returns {{ played: boolean, stop: () => void, reason?: string }}
 */
export function playThoughtDropReleaseSound(opts = {}) {
  const noop = () => {};
  const volume = Number.isFinite(opts.volume) ? Number(opts.volume) : readThoughtDropReleaseVolume();
  if (!(volume > 0)) return { played: false, stop: noop, reason: 'muted' };
  const Ctor =
    opts.AudioContextCtor !== undefined
      ? opts.AudioContextCtor
      : typeof globalThis !== 'undefined'
        ? globalThis.AudioContext || globalThis.webkitAudioContext || null
        : null;
  if (typeof Ctor !== 'function') return { played: false, stop: noop, reason: 'unavailable' };
  let ctx;
  try {
    ctx = new Ctor();
  } catch {
    return { played: false, stop: noop, reason: 'unavailable' };
  }
  try {
    const dur = (opts.durationMs ?? THOUGHT_DROP_RELEASE_MS) / 1000;
    const now = Number(ctx.currentTime) || 0;
    const peak = 0.06 * Math.min(1, Math.max(0, volume));

    // Soft wind: short filtered noise with a gentle swell and fade.
    const frames = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate || 44100);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    if (filter.frequency?.setValueAtTime) {
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime?.(2200, now + dur * 0.6);
    }
    if (filter.Q) filter.Q.value = 0.8;
    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.0001, now);
    windGain.gain.linearRampToValueAtTime(peak, now + dur * 0.3);
    windGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    noise.connect(filter);
    filter.connect(windGain);
    windGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur);

    // Faint chime underneath.
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    const chimeGain = ctx.createGain();
    chimeGain.gain.setValueAtTime(0.0001, now);
    chimeGain.gain.linearRampToValueAtTime(peak * 0.6, now + 0.05);
    chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.9);
    osc.connect(chimeGain);
    chimeGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);

    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      try {
        noise.stop();
      } catch {
        /* already stopped */
      }
      try {
        osc.stop();
      } catch {
        /* already stopped */
      }
      try {
        const p = ctx.close?.();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {
        /* ignore */
      }
    };
    return { played: true, stop };
  } catch {
    try {
      ctx.close?.();
    } catch {
      /* ignore */
    }
    return { played: false, stop: noop, reason: 'error' };
  }
}

/**
 * @param {Document} doc
 */
export function ensureThoughtDropReleaseStyles(doc) {
  if (!doc || typeof doc.createElement !== 'function') return;
  if (typeof doc.getElementById === 'function' && doc.getElementById(THOUGHT_DROP_RELEASE_STYLE_ID)) {
    return;
  }
  const style = doc.createElement('style');
  style.id = THOUGHT_DROP_RELEASE_STYLE_ID;
  style.textContent = STYLE_TEXT;
  (doc.head || doc.body)?.appendChild?.(style);
}

/**
 * Ephemeral release stage controller. One stage per Thought Drop panel.
 */
export class ThoughtDropPhysicalRelease {
  /**
   * @param {{
   *   doc?: Document,
   *   stageParent: HTMLElement,
   *   insertBefore?: HTMLElement | null,
   *   reducedMotion?: () => boolean,
   *   playSound?: (opts?: object) => { played: boolean, stop: () => void },
   *   setTimeoutFn?: typeof setTimeout,
   *   clearTimeoutFn?: typeof clearTimeout
   * }} opts
   */
  constructor(opts) {
    this.doc = opts.doc || globalThis.document;
    this.stageParent = opts.stageParent;
    this.insertBefore = opts.insertBefore ?? null;
    this.reducedMotion = opts.reducedMotion || (() => prefersReducedMotion());
    this.playSound = opts.playSound || ((o) => playThoughtDropReleaseSound(o));
    this.setTimeoutFn = opts.setTimeoutFn || ((fn, ms) => setTimeout(fn, ms));
    this.clearTimeoutFn = opts.clearTimeoutFn || ((id) => clearTimeout(id));
    this.stage = null;
    this._timer = null;
    this._sound = null;
    this._seq = 0;
    this.lastRelease = null;
  }

  /**
   * Run the release for the given text. Returns false (no-op) for empty text.
   * @param {unknown} text
   * @returns {boolean}
   */
  release(text) {
    if (!canReleaseThoughtDropText(text)) return false;
    this.cancel();
    const doc = this.doc;
    if (!doc || !this.stageParent) return false;
    ensureThoughtDropReleaseStyles(doc);
    const reduced = Boolean(this.reducedMotion());
    const stage = doc.createElement('div');
    stage.className = 'thought-drop-release' + (reduced ? ' is-reduced' : '');
    stage.setAttribute?.('data-testid', THOUGHT_DROP_RELEASE_STAGE_TESTID);
    stage.dataset.testid = THOUGHT_DROP_RELEASE_STAGE_TESTID;
    stage.dataset.motion = reduced ? 'reduced' : 'full';
    stage.setAttribute?.('aria-hidden', 'true');

    const line = doc.createElement('p');
    line.className = 'thought-drop-release__text';
    line.textContent = String(text).trim();
    stage.appendChild(line);

    if (!reduced) {
      for (const late of [false, true]) {
        const ring = doc.createElement('span');
        ring.className =
          'thought-drop-release__ripple' + (late ? ' thought-drop-release__ripple--late' : '');
        stage.appendChild(ring);
      }
    }

    const nod = doc.createElement('span');
    nod.className = 'thought-drop-release__nod';
    nod.dataset.testid = 'thought-drop-release-yin-nod';
    nod.dataset.nod = 'yin';
    nod.setAttribute?.('data-nod', 'yin');
    nod.textContent = t('THOUGHT_DROP_RELEASE_YIN_NOD');
    stage.appendChild(nod);

    if (this.insertBefore && this.insertBefore.parentNode === this.stageParent) {
      this.stageParent.insertBefore(stage, this.insertBefore);
    } else {
      this.stageParent.appendChild(stage);
    }
    this.stage = stage;

    try {
      this._sound = this.playSound({ durationMs: THOUGHT_DROP_RELEASE_MS }) || null;
    } catch {
      this._sound = null;
    }

    const seq = ++this._seq;
    const ms = reduced ? THOUGHT_DROP_RELEASE_REDUCED_MS : THOUGHT_DROP_RELEASE_MS;
    this._timer = this.setTimeoutFn(() => {
      if (seq !== this._seq) return;
      this._timer = null;
      this._removeStage();
      this._stopSound();
    }, ms + 40);
    this.lastRelease = { reducedMotion: reduced, soundPlayed: Boolean(this._sound?.played) };
    return true;
  }

  _removeStage() {
    if (this.stage) {
      try {
        this.stage.remove();
      } catch {
        /* ignore */
      }
    }
    this.stage = null;
  }

  _stopSound() {
    const s = this._sound;
    this._sound = null;
    try {
      s?.stop?.();
    } catch {
      /* ignore */
    }
  }

  /** Stop timers / animation / audio and drop any stale stage. */
  cancel() {
    this._seq += 1;
    if (this._timer != null) {
      try {
        this.clearTimeoutFn(this._timer);
      } catch {
        /* ignore */
      }
      this._timer = null;
    }
    this._removeStage();
    this._stopSound();
  }

  /** Refresh the nod copy after a locale change (stage is ephemeral anyway). */
  refreshLocale() {
    const nod = this.stage?.querySelector?.('[data-nod="yin"]');
    if (nod) nod.textContent = t('THOUGHT_DROP_RELEASE_YIN_NOD');
  }
}
