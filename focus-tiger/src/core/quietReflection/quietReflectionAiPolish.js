/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T136-K2 — explicit, opt-in local AI polish for one Quiet Reflection line
 * (Relates to #639).
 *
 * - Never runs on open or while typing: `requestQuietReflectionPolish` only
 *   calls the local AI when `explicitClick === true`.
 * - Returns a draft only. Nothing is written until the user clicks
 *   "Confirm & save" (`confirmQuietReflectionPolishDraft`).
 * - Offline, no desktop bridge, model not ready, refused or failed: a gentle
 *   `unavailable` result with a locale key. No raw errors, no stack traces,
 *   never rejects.
 * - Crisis / safety wording fails closed: no polish, no save, no companion
 *   share.
 *
 * The real bridge is `window.desktopShell.companion` (same bridge Confide and
 * the reflection companion use). The desktop prompt builders live in
 * `focus-tiger/desktop` and are not changed here, so the polished draft is
 * Yin's short line about the user's own words, shown for the user to edit.
 */

import { getDesktopCompanionBridge } from '../desktopCompanionGate.js';
import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';
import {
  confirmQuietReflectionPolishedLine,
  normalizeQuietReflectionLine
} from './quietReflectionStore.js';

export const QUIET_REFLECTION_POLISH_UNAVAILABLE_KEY = 'QUIET_REFLECTION_K2_POLISH_UNAVAILABLE';
export const QUIET_REFLECTION_POLISH_CRISIS_KEY = 'QUIET_REFLECTION_K2_POLISH_CRISIS';
export const QUIET_REFLECTION_POLISH_EMPTY_KEY = 'QUIET_REFLECTION_K2_POLISH_EMPTY';

/** Fail closed: a crisis check that cannot run counts as crisis. */
export function quietReflectionTextIsCrisis(text, locale) {
  const value = typeof text === 'string' ? text.trim() : '';
  if (!value) return false;
  try {
    return isInnerMirrorCrisis({ text: value, locale: typeof locale === 'string' ? locale : 'en' }) === true;
  } catch {
    return true;
  }
}

function isOffline(globalObj) {
  try {
    return globalObj?.navigator?.onLine === false;
  } catch {
    return false;
  }
}

function cleanDraft(value) {
  if (typeof value !== 'string') return '';
  let text = value.replace(/\s+/g, ' ').trim();
  text = text.replace(/^(?:Yin|寅)\s*[:：]\s*/i, '').trim();
  text = text.replace(/^["“「『]+/, '').replace(/["”」』]+$/, '').trim();
  return normalizeQuietReflectionLine(text);
}

/**
 * Default local AI polish through the real desktop companion bridge.
 * Resolves `{ ok: true, text }` or `{ ok: false }`; never rejects.
 * @param {string} text
 * @param {{ locale?: string, bridge?: object | null, globalObj?: object }} [opts]
 */
export async function polishQuietReflectionWithDesktopLocalAi(text, opts = {}) {
  try {
    const globalObj = opts.globalObj || globalThis;
    if (isOffline(globalObj)) return { ok: false, reason: 'offline' };
    const bridge = opts.bridge !== undefined ? opts.bridge : getDesktopCompanionBridge(globalObj);
    if (!bridge || typeof bridge.generate !== 'function') return { ok: false, reason: 'no-bridge' };
    if (typeof bridge.getStatus === 'function') {
      let status = null;
      try {
        status = await bridge.getStatus();
      } catch {
        status = null;
      }
      if (status?.focusing === true) return { ok: false, reason: 'focusing' };
      if (status?.phase !== 'ready' && typeof bridge.ensureReady === 'function') {
        try {
          await bridge.ensureReady();
        } catch {
          /* re-check below */
        }
        try {
          status = await bridge.getStatus();
        } catch {
          status = null;
        }
      }
      if (status?.phase !== 'ready' || status?.focusing === true) {
        return { ok: false, reason: 'not-ready' };
      }
    }
    const result = await bridge.generate({
      purpose: 'reflection_companion',
      reflectionAnswers: { notice: text },
      locale: typeof opts.locale === 'string' ? opts.locale : 'en'
    });
    if (!result || result.ok !== true || typeof result.text !== 'string') {
      return { ok: false, reason: 'not-ok' };
    }
    if (result.verdict === 'late_crisis' || result.triggersGenerationLock === true) {
      return { ok: false, reason: 'crisis', crisis: true };
    }
    const draft = cleanDraft(result.text);
    return draft ? { ok: true, text: draft } : { ok: false, reason: 'empty' };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

/**
 * Ask the local AI for a polished draft. Only an explicit user click may call it.
 *
 * @param {{
 *   text?: unknown,
 *   explicitClick?: boolean,
 *   locale?: string,
 *   polishWithLocalAi?: (text: string, opts: object) => Promise<object> | object,
 *   bridge?: object | null,
 *   globalObj?: object
 * }} [input]
 * @returns {Promise<
 *   | { status: 'draft', draftText: string, originalText: string, saved: false }
 *   | { status: 'skipped' | 'empty' | 'crisis' | 'unavailable', messageKey: string, saved: false }
 * >}
 */
export async function requestQuietReflectionPolish(input = {}) {
  const src = input && typeof input === 'object' ? input : {};
  if (src.explicitClick !== true) {
    return { status: 'skipped', messageKey: '', saved: false };
  }
  const text = normalizeQuietReflectionLine(src.text);
  if (!text) {
    return { status: 'empty', messageKey: QUIET_REFLECTION_POLISH_EMPTY_KEY, saved: false };
  }
  if (quietReflectionTextIsCrisis(text, src.locale)) {
    return { status: 'crisis', messageKey: QUIET_REFLECTION_POLISH_CRISIS_KEY, saved: false };
  }
  const polish =
    typeof src.polishWithLocalAi === 'function'
      ? src.polishWithLocalAi
      : polishQuietReflectionWithDesktopLocalAi;
  let out = null;
  try {
    out = await polish(text, { locale: src.locale, bridge: src.bridge, globalObj: src.globalObj });
  } catch {
    out = null;
  }
  if (out?.crisis === true) {
    return { status: 'crisis', messageKey: QUIET_REFLECTION_POLISH_CRISIS_KEY, saved: false };
  }
  const draftText = out && out.ok === true ? cleanDraft(out.text) : '';
  if (!draftText) {
    return { status: 'unavailable', messageKey: QUIET_REFLECTION_POLISH_UNAVAILABLE_KEY, saved: false };
  }
  if (quietReflectionTextIsCrisis(draftText, src.locale)) {
    return { status: 'crisis', messageKey: QUIET_REFLECTION_POLISH_CRISIS_KEY, saved: false };
  }
  return { status: 'draft', draftText, originalText: text, saved: false };
}

/**
 * Second confirmation. Saves only when `confirmed === true` (the user clicked
 * "Confirm & save"). Crisis wording refuses the save and the companion share.
 *
 * @param {Storage | null | undefined} storage
 * @param {{ draftText?: unknown, confirmed?: boolean, shareWithCompanion?: boolean, locale?: string }} input
 * @param {{ now?: Date | number | string, weekKey?: string }} [opts]
 */
export function confirmQuietReflectionPolishDraft(storage, input = {}, opts = {}) {
  const src = input && typeof input === 'object' ? input : {};
  if (src.confirmed !== true) return { ok: false, reason: 'not-confirmed' };
  const text = normalizeQuietReflectionLine(src.draftText);
  if (!text) return { ok: false, reason: 'empty' };
  if (quietReflectionTextIsCrisis(text, src.locale)) return { ok: false, reason: 'crisis' };
  try {
    return confirmQuietReflectionPolishedLine(
      storage,
      { text, shareWithCompanion: src.shareWithCompanion === true },
      opts
    );
  } catch {
    return { ok: false, reason: 'write-failed' };
  }
}
