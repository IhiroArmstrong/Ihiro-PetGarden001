/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T127-K2 daily light-surprise scenes — pure decision helpers + thin controller
 * on top of K1's createYinSceneLineSpeech (no parallel TTS pipeline).
 *
 * Scenes:
 * - 60-second starter: one welcome / companion line when the starter sit begins.
 * - Daily Quiet Line card: click-to-listen only (never auto-reads on open).
 * - Breathing micro-ritual: gentle lead-in on the first two beats only
 *   (inhale at start, exhale at the second beat), then silence. Does not touch
 *   the retired maybeSpeakBreathPhaseCue (T27).
 * - New collection piece (practice imprint auto-reveal, collection redeem):
 *   1–2 short lines, once per object per app session (in-memory dedupe).
 * - Monthly review opened: 1–2 short lines, once per open.
 *
 * Guardrails: "Yin speaks with you" gate, EN/JA only, desktop bridge only and
 * lip-sync lifecycle all come from yinSceneLineSpeech.js. Deep focus suppresses
 * every K2 scene except the starter welcome, which is the opening line of the
 * starter sit itself. A line never starts while another utterance (e.g. a
 * Confide reply) is active, so K2 never cuts someone else's line.
 */

import k2Slice from '../locales/slices/t127-k2-yin-voice-daily-scenes.json' with { type: 'json' };
import { getLocale } from '../locales/i18n.js';
import { createYinSceneLineSpeech } from './yinSceneLineSpeech.js';
import { getActiveSystemTtsUtteranceId } from './systemTtsBridge.js';
import { MICRO_RITUAL_BREATH_PHASE_MS } from './MicroRitual.js';

export const YIN_K2_BREATH_LEAD_IN_BEATS = 2;
export const YIN_K2_SEQUENCE_PAUSE_MS = 600;

/** Copy lookup that reads the K2 slice directly (localeSliceModules.js untouched). */
export function tYinK2Copy(key, localeOverride) {
  let locale = localeOverride;
  if (!locale) {
    try {
      locale = getLocale() || 'en';
    } catch {
      locale = 'en';
    }
  }
  const dict = k2Slice?.[locale] ?? k2Slice?.[String(locale).slice(0, 2)];
  if (dict && typeof dict[key] === 'string') return dict[key];
  const en = k2Slice?.en;
  return en && typeof en[key] === 'string' ? en[key] : key;
}

export const YIN_K2_SLICE = k2Slice;

/**
 * Lead-in cues for the breathing micro-ritual: beat 0 (inhale) at 0 ms and
 * beat 1 (exhale) one phase later. Never more than the first two beats.
 *
 * @param {{ phaseMs?: number, getText?: (key: string) => string }} [opts]
 * @returns {{ beat: number, atMs: number, key: string, text: string }[]}
 */
export function planBreathLeadInCues(opts = {}) {
  const phaseMs =
    Number.isFinite(opts.phaseMs) && opts.phaseMs > 0
      ? opts.phaseMs
      : MICRO_RITUAL_BREATH_PHASE_MS;
  const getText = typeof opts.getText === 'function' ? opts.getText : tYinK2Copy;
  return [
    { beat: 0, atMs: 0, key: 'YIN_K2_BREATH_INHALE', text: getText('YIN_K2_BREATH_INHALE') },
    { beat: 1, atMs: phaseMs, key: 'YIN_K2_BREATH_EXHALE', text: getText('YIN_K2_BREATH_EXHALE') }
  ].slice(0, YIN_K2_BREATH_LEAD_IN_BEATS);
}

/** Deep-focus signal published by FocusHUD on .ft-hud (data-focusing="1"). */
export function isDeepFocusActive(doc = globalThis.document) {
  try {
    const hud = doc?.querySelector?.('.ft-hud[data-focusing]');
    return hud?.dataset?.focusing === '1';
  } catch {
    return false;
  }
}

function nodeHiddenInTree(node) {
  let cur = node;
  while (cur) {
    if (cur.hidden === true) return true;
    cur = cur.parentNode ?? cur.parentElement ?? null;
  }
  return false;
}

/** Another utterance (Confide reply, required line, K1 scene) is speaking. */
export function isOtherUtteranceActive(getActiveId = getActiveSystemTtsUtteranceId) {
  try {
    return getActiveId?.() != null;
  } catch {
    return false;
  }
}

// ---- 60-second starter marker -------------------------------------------
// The starter reuses the 1-minute breath micro-ritual, so the micro-ritual
// start hook needs to know the breath it is about to see belongs to the
// starter (welcome line) rather than a plain breathing micro-ritual.
let starterPendingAt = 0;
export const YIN_K2_STARTER_MARK_TTL_MS = 4000;

export function markSixtySecondStarterVoicePending(now = Date.now()) {
  starterPendingAt = now || 1;
}

export function clearSixtySecondStarterVoicePending() {
  starterPendingAt = 0;
}

/** Consumes the marker; true when a starter start happened within the TTL. */
export function consumeSixtySecondStarterVoicePending(now = Date.now()) {
  if (!starterPendingAt) return false;
  const fresh = now - starterPendingAt <= YIN_K2_STARTER_MARK_TTL_MS;
  starterPendingAt = 0;
  return fresh;
}

/**
 * Controller shared by all K2 scenes. Owns one K1 scene-speech instance.
 *
 * @param {{
 *   speech?: ReturnType<typeof createYinSceneLineSpeech>,
 *   getText?: (key: string) => string,
 *   isFocusActive?: () => boolean,
 *   isOtherSpeaking?: () => boolean,
 *   setTimer?: (fn: () => void, ms: number) => unknown,
 *   clearTimer?: (id: unknown) => void,
 *   phaseMs?: number,
 *   storage?: Storage | null,
 *   globalObj?: object
 * }} [options]
 */
export function createYinDailySceneVoice(options = {}) {
  const speech =
    options.speech ??
    createYinSceneLineSpeech({ storage: options.storage, globalObj: options.globalObj });
  const getText = typeof options.getText === 'function' ? options.getText : tYinK2Copy;
  const isFocusActive =
    typeof options.isFocusActive === 'function' ? options.isFocusActive : () => isDeepFocusActive();
  const isOtherSpeaking =
    typeof options.isOtherSpeaking === 'function'
      ? options.isOtherSpeaking
      : () => isOtherUtteranceActive();
  const schedule =
    typeof options.setTimer === 'function' ? options.setTimer : (fn, ms) => setTimeout(fn, ms);
  const cancel =
    typeof options.clearTimer === 'function' ? options.clearTimer : (id) => clearTimeout(id);

  /** @type {string | null} */
  let owner = null;
  /** @type {unknown[]} */
  let breathTimers = [];
  const spokenCollections = new Set();
  let zenReading = false;

  function clearBreathTimers() {
    for (const id of breathTimers) {
      try {
        cancel(id);
      } catch {
        /* silent */
      }
    }
    breathTimers = [];
  }

  function ownsActive() {
    if (!owner) return false;
    if (speech.isActive?.() === true) return true;
    // Sequence finished naturally.
    return false;
  }

  function stopOwner(scene) {
    if (scene && owner !== scene) return false;
    clearBreathTimers();
    const had = owner != null;
    owner = null;
    zenReading = false;
    if (had) {
      try {
        speech.stop?.();
      } catch {
        /* silent */
      }
    }
    return had;
  }

  function blocked({ allowDuringFocus = false } = {}) {
    if (!allowDuringFocus && isFocusActive()) return true;
    // Our own previous K2 line may still be finishing; anything else speaking blocks.
    if (!ownsActive() && isOtherSpeaking()) return true;
    return false;
  }

  function speakLines(scene, lines, opts = {}) {
    if (blocked(opts)) return false;
    clearBreathTimers();
    const clean = lines.map((s) => String(s || '').trim()).filter(Boolean);
    if (!clean.length) return false;
    let ok = false;
    try {
      ok =
        clean.length === 1
          ? speech.start(clean[0]) === true
          : speech.startSequence(clean, { pauseMs: YIN_K2_SEQUENCE_PAUSE_MS }) === true;
    } catch {
      ok = false;
    }
    owner = ok ? scene : null;
    if (!ok) zenReading = false;
    return ok;
  }

  return {
    /** 60-second starter welcome. Allowed as the opening line of the starter sit. */
    speakStarterWelcome() {
      return speakLines('starter', [getText('YIN_K2_STARTER_WELCOME')], {
        allowDuringFocus: true
      });
    },

    /**
     * Daily Quiet Line: toggle. Click while reading stops; otherwise reads the
     * on-screen quote text only.
     * @param {string} quoteText
     * @returns {'started' | 'stopped' | 'silent'}
     */
    toggleDailyQuote(quoteText) {
      if (owner === 'zen' && zenReading && speech.isActive?.() === true) {
        stopOwner('zen');
        return 'stopped';
      }
      const ok = speakLines('zen', [quoteText]);
      zenReading = ok;
      return ok ? 'started' : 'silent';
    },

    isDailyQuoteReading() {
      return owner === 'zen' && zenReading && speech.isActive?.() === true;
    },

    /** Breathing micro-ritual: inhale now, exhale at beat 2, then silence. */
    startBreathLeadIn() {
      const cues = planBreathLeadInCues({ phaseMs: options.phaseMs, getText });
      clearBreathTimers();
      const first = speakLines('breath', [cues[0].text], { allowDuringFocus: true });
      if (!first) return false;
      if (cues[1]) {
        const id = schedule(() => {
          breathTimers = breathTimers.filter((x) => x !== id);
          if (owner !== 'breath') return;
          // Do not cut across another line that started meanwhile.
          if (speech.isActive?.() !== true && isOtherSpeaking()) {
            owner = null;
            return;
          }
          let ok = false;
          try {
            ok = speech.start(cues[1].text) === true;
          } catch {
            ok = false;
          }
          if (!ok) owner = null;
        }, cues[1].atMs);
        breathTimers.push(id);
      }
      return true;
    },

    /**
     * New collection piece. Once per object id per app session.
     * @param {string} objectId
     */
    speakCollectionAcquired(objectId) {
      const id = String(objectId || '').trim();
      if (!id || spokenCollections.has(id)) return false;
      if (blocked()) return false;
      spokenCollections.add(id);
      return speakLines('collection', [
        getText('YIN_K2_COLLECTION_LINE_1'),
        getText('YIN_K2_COLLECTION_LINE_2')
      ]);
    },

    hasSpokenCollection(objectId) {
      return spokenCollections.has(String(objectId || '').trim());
    },

    /** Monthly review opened (caller guards once-per-open). */
    speakMonthlyReviewOpened() {
      return speakLines('monthly', [
        getText('YIN_K2_MONTHLY_LINE_1'),
        getText('YIN_K2_MONTHLY_LINE_2')
      ]);
    },

    /** Stop the given scene's line (or any K2 line when scene omitted). */
    stop(scene) {
      return stopOwner(scene);
    },

    currentScene() {
      return ownsActive() || breathTimers.length ? owner : null;
    },

    destroy() {
      stopOwner();
      try {
        speech.destroy?.();
      } catch {
        /* silent */
      }
    }
  };
}

export { nodeHiddenInTree as isNodeHiddenInTree };
