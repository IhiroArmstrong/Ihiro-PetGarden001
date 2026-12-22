/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Desktop voice-input dictation locale whitelist.
 * The renderer passes `{ locale }` (see src/core/voiceInputBridge.js ja bundle);
 * anything that is not a supported English / Japanese tag falls back to en-US so
 * arbitrary strings never reach the Swift helper `--locale` argument.
 */

export const VOICE_INPUT_LOCALE_EN = 'en-US';
export const VOICE_INPUT_LOCALE_JA = 'ja-JP';

/**
 * Accepts `{ locale }` or a bare string.
 * en / en-US / en_US / en-* → 'en-US'; ja / ja-JP / ja_JP / ja-* → 'ja-JP';
 * empty, non-string, or unknown → 'en-US'.
 *
 * @param {unknown} input
 * @returns {'en-US' | 'ja-JP'}
 */
export function normalizeVoiceInputLocale(input) {
  const value =
    input != null && typeof input === 'object'
      ? /** @type {{ locale?: unknown }} */ (input).locale
      : input;
  if (typeof value !== 'string') return VOICE_INPUT_LOCALE_EN;
  const raw = value.trim().toLowerCase().replace(/_/g, '-');
  if (raw === 'ja' || raw.startsWith('ja-')) return VOICE_INPUT_LOCALE_JA;
  return VOICE_INPUT_LOCALE_EN;
}
