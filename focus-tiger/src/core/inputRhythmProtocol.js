/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Helper stdout may only carry these keys. */
export const INPUT_RHYTHM_ALLOWED_KEYS = Object.freeze([
  'ok',
  't',
  'keys',
  'backs',
  'switches',
  'error'
]);

export const INPUT_RHYTHM_FORBIDDEN_KEY =
  /keycode|keyCode|chars?|character|title|text|window|appName|bundle|string|paste/i;

/**
 * @param {unknown} raw
 * @returns {{
 *   ok: boolean,
 *   t: number,
 *   keys: number,
 *   backs: number,
 *   switches: number,
 *   error: string | null
 * } | null}
 */
function finiteNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function finiteNonNegInt(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

export function sanitizeInputRhythmLine(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  for (const key of Object.keys(raw)) {
    if (INPUT_RHYTHM_FORBIDDEN_KEY.test(key)) return null;
    if (!INPUT_RHYTHM_ALLOWED_KEYS.includes(key)) return null;
  }
  const ok = raw.ok !== false;
  const error = typeof raw.error === 'string' ? raw.error : null;
  if (!ok) {
    return {
      ok: false,
      t: finiteNumber(raw.t),
      keys: 0,
      backs: 0,
      switches: 0,
      error: error || 'denied'
    };
  }
  return {
    ok: true,
    t: finiteNumber(raw.t),
    keys: finiteNonNegInt(raw.keys),
    backs: finiteNonNegInt(raw.backs),
    switches: finiteNonNegInt(raw.switches),
    error: null
  };
}

/**
 * @param {string} line
 * @returns {ReturnType<typeof sanitizeInputRhythmLine>}
 */
export function parseInputRhythmStdoutLine(line) {
  const text = String(line || '').trim();
  if (!text) return null;
  try {
    return sanitizeInputRhythmLine(JSON.parse(text));
  } catch {
    return null;
  }
}
