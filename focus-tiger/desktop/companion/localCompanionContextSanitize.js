/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Desktop-side sanitizer for the bounded on-device companion context.
 *
 * Packaged companion runtime cannot import renderer src/. This copy keeps the
 * same defensive caps as src/core/confide/localCompanionContext.js so a
 * malformed or oversized IPC payload cannot bloat or break the L2 prompt.
 * Keep the two sanitizers in sync; localCompanionContextSanitize.test.js
 * checks parity.
 */

export const LOCAL_COMPANION_CONTEXT_MAX_LINES = 12;
export const LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS = 160;
export const LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS = 1200;

/**
 * @param {unknown} value
 * @param {number} max
 * @returns {string}
 */
function cleanLocalCompanionContextText(value, max = LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS) {
  if (typeof value !== 'string') return '';
  const cleaned = value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.length > max ? `${cleaned.slice(0, Math.max(0, max - 1)).trimEnd()}…` : cleaned;
}

/**
 * Drops non-strings and empties, strips control characters, caps line count,
 * per-line length and total length.
 * @param {unknown} raw
 * @returns {string[]}
 */
export function sanitizeLocalCompanionContextLines(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  let total = 0;
  for (const row of raw) {
    if (out.length >= LOCAL_COMPANION_CONTEXT_MAX_LINES) break;
    const text = cleanLocalCompanionContextText(row, LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS);
    if (!text) continue;
    if (total + text.length > LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS) break;
    out.push(text);
    total += text.length;
  }
  return out;
}
