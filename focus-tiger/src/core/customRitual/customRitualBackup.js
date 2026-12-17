/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Practice-backup helpers for custom rituals: JSON + official/user sound ids only.
 * Never serializes user-* audio file bytes.
 */

import { isUserAmbientTrackId } from '../../audio/UserAmbientLibrary.js';
import {
  createEmptyCustomRitualLibrary,
  migrateAndNormalizeLibrary
} from './customRitualSchema.js';
import { CUSTOM_RITUAL_STORAGE_KEY } from './customRitualStore.js';

const AUDIO_BYTE_FIELD_RE =
  /^(audioBytes|audioData|audioBuffer|fileBytes|fileData|bytes|byteLength|dataUrl|base64|blob|arrayBuffer|pcm|ogg|mp3)$/i;

/**
 * @param {unknown} node
 */
function stripAudioByteFields(node) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) stripAudioByteFields(item);
    return;
  }
  const rec = /** @type {Record<string, unknown>} */ (node);
  for (const key of Object.keys(rec)) {
    if (key === 'ambientSoundId') continue;
    if (AUDIO_BYTE_FIELD_RE.test(key)) {
      delete rec[key];
      continue;
    }
    stripAudioByteFields(rec[key]);
  }
}

/**
 * Normalize library JSON and drop any accidental audio payloads.
 * Keeps `ambientSoundId` including `user-*` ids.
 * @param {unknown} raw
 * @returns {{ library: import('./customRitualSchema.js').CustomRitualLibrary, warnings: string[] }}
 */
export function sanitizeCustomRitualLibraryForBackup(raw) {
  const result = migrateAndNormalizeLibrary(raw);
  const library = result.library ?? createEmptyCustomRitualLibrary();
  const clone = JSON.parse(JSON.stringify(library));
  stripAudioByteFields(clone);
  return { library: clone, warnings: result.warnings };
}

/**
 * @param {unknown} payload
 * @returns {boolean}
 */
export function backupPayloadContainsUserAudioBytes(payload) {
  const text = JSON.stringify(payload ?? '');
  if (/data:audio\//i.test(text)) return true;
  if (/"audioBytes"\s*:/i.test(text)) return true;
  if (/"audioData"\s*:/i.test(text)) return true;
  if (/"fileBytes"\s*:/i.test(text)) return true;
  return false;
}

/**
 * Missing user-* files → mute (null), never throw.
 * @param {string | null | undefined} ambientSoundId
 * @param {{ userTrackIds?: readonly string[] }} [opts]
 */
export function resolveCustomRitualAmbientForPlay(
  ambientSoundId,
  opts = {}
) {
  if (!ambientSoundId) {
    return { playId: null, muted: false, reason: null };
  }
  if (!isUserAmbientTrackId(ambientSoundId)) {
    return { playId: ambientSoundId, muted: false, reason: null };
  }
  const known = opts.userTrackIds ?? [];
  if (known.includes(ambientSoundId)) {
    return { playId: ambientSoundId, muted: false, reason: null };
  }
  return {
    playId: null,
    muted: true,
    reason: 'missing_user_audio'
  };
}

export { CUSTOM_RITUAL_STORAGE_KEY };
