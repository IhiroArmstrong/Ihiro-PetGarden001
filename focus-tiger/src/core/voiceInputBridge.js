/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Renderer bridge for Electron Speak-to-type (macOS on-device STT).
 * Web builds have no bridge; helpers must no-op.
 */

import { getDesktopShellBridge, isDesktopShellRuntime } from './desktopShell.js';
import {
  DESKTOP_COMPANION_WIDE_MIN_PX,
  isDesktopCompanionViewportAllowed
} from './desktopCompanionGate.js';
import { applyVoiceProductLexicon } from './voiceProductLexicon.js';

/**
 * @param {object} [globalObj]
 * @returns {null | {
 *   getGate?: () => Promise<unknown>,
 *   start?: () => Promise<unknown>,
 *   stop?: () => Promise<unknown>,
 *   snapshot?: () => Promise<unknown>,
 *   onStatus?: (cb: (payload: object) => void) => () => void
 * }}
 */
export function getVoiceInputBridge(globalObj = globalThis) {
  const shell = getDesktopShellBridge(globalObj);
  const voiceInput = shell && shell.voiceInput;
  return voiceInput && typeof voiceInput === 'object' ? voiceInput : null;
}

/**
 * @param {object} [globalObj]
 * @returns {boolean}
 */
export function hasVoiceInputBridge(globalObj = globalThis) {
  return getVoiceInputBridge(globalObj) != null;
}

/**
 * Product chrome: Electron macOS wide viewport only (Brief task-voice-input-v1).
 *
 * @param {{ widthPx?: number, globalObj?: object }} [opts]
 * @returns {boolean}
 */
export function canShowVoiceInputChrome({ widthPx = 0, globalObj = globalThis } = {}) {
  if (!isDesktopShellRuntime(globalObj)) return false;
  if (!hasVoiceInputBridge(globalObj)) return false;
  return isDesktopCompanionViewportAllowed(widthPx);
}

export { DESKTOP_COMPANION_WIDE_MIN_PX };

/**
 * Keep the locale sentence; append helper capture stats in parentheses.
 *
 * @param {string} baseCopy
 * @param {unknown} diagnostics
 * @returns {string}
 */
export function withVoiceCaptureDiagnostics(baseCopy, diagnostics) {
  const diag = String(diagnostics || '').trim();
  const base = String(baseCopy || '').trim();
  if (!diag) return base;
  return `${base} (${diag})`;
}

/** Previous hypothesis must be at least this long before a short replacement counts as a drop. */
export const VOICE_HYPOTHESIS_SHRINK_MIN_PREV_CHARS = 40;

/** Incoming text at or under this fraction of the previous hypothesis is "much shorter". */
export const VOICE_HYPOTHESIS_SHRINK_MAX_RATIO = 0.6;

/**
 * Keep the longer on-device hypothesis when a later result is only a short tail.
 * Normal growth and similar-length corrections still replace.
 * Swift `foldVoiceRecognitionHypothesis` must stay in lockstep.
 *
 * @param {string} previous
 * @param {string} incoming
 * @returns {{ text: string, shrunk: boolean }}
 */
export function foldVoiceRecognitionHypothesis(previous, incoming) {
  const prev = String(previous || '').trim();
  const next = String(incoming || '').trim();
  if (!next) return { text: prev, shrunk: false };
  if (!prev) return { text: next, shrunk: false };
  if (next.startsWith(prev)) return { text: next, shrunk: false };
  const muchShorter =
    prev.length >= VOICE_HYPOTHESIS_SHRINK_MIN_PREV_CHARS &&
    next.length <= prev.length * VOICE_HYPOTHESIS_SHRINK_MAX_RATIO;
  if (muchShorter) return { text: prev, shrunk: true };
  return { text: next, shrunk: false };
}

/**
 * Amber truncation line: field hit 280, or a later hypothesis dropped the front.
 *
 * @param {{ truncated?: boolean, hypothesisShrunk?: boolean }} input
 * @returns {boolean}
 */
export function voiceTranscriptNeedsTruncationNotice({
  truncated = false,
  hypothesisShrunk = false
} = {}) {
  return truncated === true || hypothesisShrunk === true;
}

/**
 * Set transcript text on a textarea-like control (Speak-to-type replaces field content).
 *
 * @param {HTMLTextAreaElement | HTMLInputElement} el
 * @param {string} transcript
 * @param {number} [maxLength]
 * @returns {{ truncated: boolean }}
 */
export function applyVoiceTranscriptToField(el, transcript, maxLength = Infinity) {
  const next = applyVoiceProductLexicon(String(transcript || '')).trim();
  if (!next) return { truncated: false };
  const capped =
    Number.isFinite(maxLength) && maxLength > 0 ? next.slice(0, maxLength) : next;
  const truncated = capped.length < next.length;
  el.value = capped;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return { truncated };
}

/** Dictation locale used when the UI language is not Japanese (Voice Input V1: English). */
export const VOICE_INPUT_SPEECH_LOCALE_EN = 'en-US';
/** Dictation locale for the Japanese UI (on-device SFSpeechRecognizer ja-JP). */
export const VOICE_INPUT_SPEECH_LOCALE_JA = 'ja-JP';

/**
 * Map the UI locale to the dictation locale passed to the native voice bridge.
 * ja / ja-JP / ja_JP → ja-JP; everything else (en, zh, unknown) → en-US.
 *
 * @param {unknown} uiLocale
 * @returns {'en-US' | 'ja-JP'}
 */
export function resolveVoiceInputSpeechLocale(uiLocale) {
  const raw = String(uiLocale || '').trim().toLowerCase().replace(/_/g, '-');
  if (raw === 'ja' || raw.startsWith('ja-')) return VOICE_INPUT_SPEECH_LOCALE_JA;
  return VOICE_INPUT_SPEECH_LOCALE_EN;
}

/**
 * Options object the renderer passes to bridge.getGate() / bridge.start().
 * Older desktop bridges ignore the extra argument, so this stays backward compatible.
 *
 * @param {unknown} uiLocale
 * @returns {{ locale: 'en-US' | 'ja-JP' }}
 */
export function voiceInputBridgeLocaleOptions(uiLocale) {
  return { locale: resolveVoiceInputSpeechLocale(uiLocale) };
}

const CAPTURE_DIAGNOSTICS_SUFFIX_RE = /\s*(\((?=[^)]*(?:buffers=|peak=|\d+Hz))[^)]*\))\s*$/i;

/**
 * Japanese UI: desktop bridge failures arrive as fixed English sentences.
 * Map the known ones to localized keys; any other Latin-only message falls back
 * to the generic Japanese error so English never leaks into the ja UI.
 * English / zh UI keep the desktop message unchanged.
 *
 * @param {unknown} message
 * @param {unknown} uiLocale
 * @returns {{ text: string } | { key: string, diagnostics: string }}
 */
const RAW_TECHNICAL_VOICE_ERROR_RE =
  /\b(?:speech helper crashed|helper_crashed|helper_build_failed|helper_prebuilt_missing|helper_timeout|helper_spawn_failed|helper_missing|audio_engine_start_failed|audio_format_invalid|audio_tap_empty|invalid_json|ns\w*exception|avaudioengine|sfspeechrecognizer|enoent|epipe|sigkill|sigabrt|sigsegv|sigbus|exit_\d+|signal_[a-z0-9]+)\b/i;

/**
 * Replace raw technical speech-helper diagnostics with warm, product-grade copy
 * so internal crash strings never leak into any voice surface.
 *
 * @param {unknown} message
 * @returns {string}
 */
export function sanitizeVoiceInputErrorMessage(message) {
  const text = String(message || '').trim();
  if (!text) return '';
  if (RAW_TECHNICAL_VOICE_ERROR_RE.test(text)) {
    return 'Voice input hit a snag. Please try again or type instead.';
  }
  return text;
}

export function localizeVoiceInputDesktopMessage(message, uiLocale) {
  const text = sanitizeVoiceInputErrorMessage(message);
  if (resolveVoiceInputSpeechLocale(uiLocale) !== VOICE_INPUT_SPEECH_LOCALE_JA) return { text };
  if (!text) return { key: 'VOICE_INPUT_ERROR_GENERIC', diagnostics: '' };
  if (/[\u3040-\u309F\u30A0-\u30FF\u3400-\u9FFF]/.test(text)) return { text };
  const m = text.match(CAPTURE_DIAGNOSTICS_SUFFIX_RE);
  const diagnostics = m ? m[1] : '';
  const core = m ? text.slice(0, m.index).trim() : text;
  let key = 'VOICE_INPUT_ERROR_GENERIC';
  if (/on-device .*speech recognition is not available/i.test(core)) {
    key = 'VOICE_INPUT_ERROR_ON_DEVICE_UNAVAILABLE';
  } else if (/permission was denied/i.test(core)) {
    key = 'VOICE_INPUT_ERROR_PERMISSION';
  } else if (/^no speech was heard/i.test(core)) {
    key = 'VOICE_INPUT_ERROR_NO_SPEECH';
  }
  return { key, diagnostics };
}
