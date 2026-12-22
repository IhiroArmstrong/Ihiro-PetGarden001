/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T10 address latch. Compares the name slot to the raw transcript,
 * before Speak-to-type homophone correction (Ian / Ean / Iain → Yin).
 */

import { isConfideBoundaryIntent } from './confide/confideBoundaryRespect.js';
import { matchesSafetyRedirect } from './confide/confideSafetyKeywords.js';
import { applyVoiceProductLexicon } from './voiceProductLexicon.js';

/** B-tier confirm listen window. Starts only after the recap finishes. */
export const YIN_VOICE_BACKUP_CONFIRM_LISTEN_MS = 10_000;

/** A-tier language undo. Starts when the switch happens. */
export const YIN_VOICE_LANGUAGE_UNDO_MS = 5_000;

export const YIN_VOICE_PUSH_TO_TALK_ACCELERATOR = 'Control+Shift+Y';

export const YIN_VOICE_BACKUP_MISSED_KEY = 'YIN_VOICE_BACKUP_MISSED';

/**
 * @param {unknown} text
 * @returns {string}
 */
export function normalizeYinVoiceUtterance(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ADDRESS_RE =
  /^(?:hi|hey|ok) yin\b\s*(?:please|can you|could you)\b\s*(.*)$/;

/** Operating filler only. Extra rest after a closed verb stays off the command channel. */
const CLOSED_OPERATING_FILLER = new Set([
  'please',
  'now',
  'all',
  'the',
  'app',
  'data',
  'for',
  'me',
  'my',
  'files',
  'file',
  'a',
  'an',
  'to',
  'do',
  'it',
  'yin',
  'back',
  'up',
  'backup',
  'forget',
  'everything',
  'switch',
  'change',
  'language',
  'english',
  'journey',
  'log'
]);

/**
 * @param {string} rest already passed through normalizeYinVoiceUtterance
 * @returns {boolean}
 */
function restIsClosedOperatingPhrase(rest) {
  const tokens = String(rest || '')
    .split(/\s+/)
    .filter(Boolean);
  return tokens.length > 0 && tokens.every((token) => CLOSED_OPERATING_FILLER.has(token));
}

/**
 * Closed S2 set shared by T10 (after address) and Help Center (optional address).
 * Do not add Help Center-only verbs here.
 * A command verb buried in extra rest is not a closed command.
 * @param {string} rest already passed through normalizeYinVoiceUtterance
 * @returns {{ command: string, tier: 'A' | 'B' | 'C', execute: boolean, targetLocale?: string | null } | null}
 */
export function matchClosedOperatingCommand(rest) {
  const text = String(rest || '');
  if (!text) return null;
  if (!restIsClosedOperatingPhrase(text)) return null;
  if (/\bforget everything\b/.test(text) || /\bforget all\b/.test(text)) {
    return { command: 'forget_all', tier: 'C', execute: false };
  }
  if (/\bbackup\b/.test(text) || /\bback up\b/.test(text)) {
    return { command: 'backup', tier: 'B', execute: false };
  }
  if (/\bjourney log\b/.test(text)) {
    return { command: 'open_journey_log', tier: 'A', execute: true };
  }
  if (
    /\b(?:switch|change)\b/.test(text) &&
    /\b(?:back\s+to|to)\s+english\b/.test(text)
  ) {
    return {
      command: 'switch_language',
      tier: 'A',
      execute: true,
      targetLocale: 'en'
    };
  }
  if (/\b(?:switch|change)\b/.test(text) && /\blanguage\b/.test(text)) {
    return {
      command: 'switch_language',
      tier: 'A',
      execute: true,
      targetLocale: null
    };
  }
  return null;
}

/**
 * Help Center ask box: same closed set, address optional. Safety still first.
 * Question-shaped asks are filtered by Help Center policy before this runs.
 * @param {unknown} rawTranscript
 */
export function classifyHelpCenterOperatingCommand(rawTranscript) {
  const raw = String(rawTranscript ?? '');
  const display = applyVoiceProductLexicon(raw);
  if (matchesSafetyRedirect(raw) || isConfideBoundaryIntent(raw)) {
    return {
      channel: 'safety',
      reason: 'safety_first',
      execute: false,
      raw,
      display
    };
  }
  const normalized = normalizeYinVoiceUtterance(raw);
  const address = normalized.match(ADDRESS_RE);
  const rest = address ? address[1] || '' : normalized;
  const hit = matchClosedOperatingCommand(rest);
  if (!hit) {
    return { channel: 'ask_search', raw, display };
  }
  return { channel: 'command', ...hit, raw, display };
}

/**
 * @param {unknown} rawTranscript
 * @param {{ enabled?: boolean }} [opts]
 */
export function classifyYinVoiceEntry(rawTranscript, { enabled = true } = {}) {
  const raw = String(rawTranscript ?? '');
  const display = applyVoiceProductLexicon(raw);
  if (!enabled) {
    return { channel: 'confide', reason: 'gate_closed', raw, display };
  }
  if (matchesSafetyRedirect(raw) || isConfideBoundaryIntent(raw)) {
    return { channel: 'confide', reason: 'safety_first', raw, display };
  }

  const normalized = normalizeYinVoiceUtterance(raw);
  const address = normalized.match(ADDRESS_RE);
  if (!address) {
    return { channel: 'confide', reason: 'no_address', raw, display };
  }

  const rest = address[1] || '';
  const hit = matchClosedOperatingCommand(rest);
  if (hit) {
    return { channel: 'command', ...hit, raw, display };
  }
  return {
    channel: 'confide',
    reason: 'address_without_command',
    raw,
    display
  };
}

/**
 * Reply inside an already-open confirm window. Not an address latch.
 * @param {unknown} transcript
 * @returns {'yes' | 'no' | 'forget_confirm' | 'empty' | 'unrecognized'}
 */
export function classifyYinVoiceConfirmReply(transcript) {
  const normalized = normalizeYinVoiceUtterance(transcript);
  if (!normalized) return 'empty';
  if (normalized === 'yes forget everything') return 'forget_confirm';
  if (/^yes(?: please)?$/.test(normalized)) return 'yes';
  if (/^(?:yeah|yep|sure)$/.test(normalized)) return 'yes';
  if (/^(?:ok|okay)(?: please)?$/.test(normalized)) return 'yes';
  if (/^(?:please do it|go ahead)$/.test(normalized)) return 'yes';
  if (/^(?:no|cancel|stop|never mind)$/.test(normalized)) return 'no';
  return 'unrecognized';
}

/**
 * @param {unknown} heard
 * @returns {{ transcript: string, captureDiagnostics: string }}
 */
export function normalizeYinVoiceListenResult(heard) {
  if (heard && typeof heard === 'object' && !Array.isArray(heard)) {
    const transcript = String(heard.transcript ?? '').trim();
    const captureDiagnostics = String(heard.captureDiagnostics ?? '').trim();
    return { transcript, captureDiagnostics };
  }
  return { transcript: String(heard ?? '').trim(), captureDiagnostics: '' };
}

/**
 * @param {number | null | undefined} speechEndedAt
 * @param {number | null | undefined} now
 */
export function backupConfirmWindow(speechEndedAt, now) {
  if (speechEndedAt == null || now == null) {
    return { open: false, timedOut: false };
  }
  if (!Number.isFinite(Number(speechEndedAt)) || !Number.isFinite(Number(now))) {
    return { open: false, timedOut: false };
  }
  const elapsed = now - speechEndedAt;
  if (elapsed < 0) return { open: false, timedOut: false };
  return {
    open: elapsed < YIN_VOICE_BACKUP_CONFIRM_LISTEN_MS,
    timedOut: elapsed >= YIN_VOICE_BACKUP_CONFIRM_LISTEN_MS
  };
}

/**
 * @param {string} current
 * @param {readonly string[]} ids
 * @returns {string | null}
 */
export function nextPickerLocaleId(current, ids) {
  const list = (ids || []).filter(Boolean);
  const index = list.indexOf(current);
  if (list.length < 2 || index < 0) return null;
  return list[(index + 1) % list.length];
}
