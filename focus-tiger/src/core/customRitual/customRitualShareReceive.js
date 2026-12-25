/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T119 knife 2c: parse share links/codes, fetch+validate preview, save as a new
 * library row. Production path — not gated on DEV-only hooks.
 */

import { CUSTOM_RITUAL_REJECT } from './customRitualSchema.js';
import { createCustomRitual } from './customRitualStore.js';
import {
  CUSTOM_RITUAL_SHARE_COLLECTION_PATH,
  classifyCustomRitualShareError,
  fetchCustomRitualCloudShare
} from './customRitualShareClient.js';
import {
  CUSTOM_RITUAL_SHARE_ID_RE,
  CUSTOM_RITUAL_SHARE_QUERY_PARAM,
  isCustomRitualShareId,
  validateCustomRitualSharePayload
} from './customRitualSharePayload.js';

export { CUSTOM_RITUAL_SHARE_ID_RE, isCustomRitualShareId };

/**
 * Parse a full `https://…/?product=1&practiceShare=`, `focus-tiger://app/?practiceShare=`,
 * query string, or bare base62 share code (10–32).
 *
 * @param {unknown} raw
 * @returns {{ ok: true, shareId: string } | { ok: false, reason: string }}
 */
export function parseCustomRitualShareInput(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return { ok: false, reason: 'empty' };
  if (isCustomRitualShareId(text)) return { ok: true, shareId: text };

  // Copied share text may carry an extra line (e.g. the website backlink).
  // Try the whole text first; if that fails, try each non-empty line on its own.
  if (/[\r\n]/.test(text)) {
    const whole = parseCustomRitualShareSingleLine(text);
    if (whole.ok) return whole;
    for (const line of text.split(/\r?\n/)) {
      const piece = line.trim();
      if (!piece) continue;
      if (isCustomRitualShareId(piece)) return { ok: true, shareId: piece };
      const parsedLine = parseCustomRitualShareSingleLine(piece);
      if (parsedLine.ok) return parsedLine;
    }
    return { ok: false, reason: 'invalid' };
  }
  return parseCustomRitualShareSingleLine(text);
}

/**
 * @param {string} text single-line share link, query, or code
 * @returns {{ ok: true, shareId: string } | { ok: false, reason: string }}
 */
function parseCustomRitualShareSingleLine(text) {

  let params = null;
  try {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(text)) {
      params = new URL(text).searchParams;
    } else if (
      text.includes(`${CUSTOM_RITUAL_SHARE_QUERY_PARAM}=`) ||
      text.startsWith('?') ||
      text.includes('/?')
    ) {
      const qIndex = text.indexOf('?');
      const query = qIndex >= 0 ? text.slice(qIndex + 1) : text;
      params = new URLSearchParams(query);
    }
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  const id = String(params?.get(CUSTOM_RITUAL_SHARE_QUERY_PARAM) || '').trim();
  if (isCustomRitualShareId(id)) return { ok: true, shareId: id };
  return { ok: false, reason: 'invalid' };
}

/**
 * GET + client-side validate. Never writes localStorage.
 *
 * @param {object} opts
 * @param {unknown} [opts.rawInput]
 * @param {string} [opts.shareId]
 * @param {Function} [opts.getJson]
 */
export async function loadCustomRitualSharePreview(opts = {}) {
  const parsed = opts.shareId
    ? isCustomRitualShareId(opts.shareId)
      ? { ok: true, shareId: opts.shareId }
      : { ok: false, reason: 'invalid' }
    : parseCustomRitualShareInput(opts.rawInput);
  if (!parsed.ok) {
    return {
      ok: false,
      errorKind: 'invalid',
      reason: parsed.reason || 'invalid',
      payload: null,
      warnings: [],
      shareId: null
    };
  }
  const fetched = await fetchCustomRitualCloudShare({
    shareId: parsed.shareId,
    getJson: opts.getJson
  });
  if (!fetched.ok) {
    return {
      ok: false,
      errorKind: fetched.errorKind || 'generic',
      reason: fetched.reason || fetched.errorKind || 'generic',
      payload: null,
      warnings: [],
      shareId: parsed.shareId,
      status: fetched.status ?? null
    };
  }
  const validated = validateCustomRitualSharePayload(fetched.data);
  if (!validated.ok || !validated.payload) {
    return {
      ok: false,
      errorKind: 'invalid',
      reason: validated.reason || 'invalid',
      payload: null,
      warnings: validated.warnings || [],
      shareId: parsed.shareId
    };
  }
  return {
    ok: true,
    errorKind: null,
    reason: null,
    payload: validated.payload,
    warnings: validated.warnings,
    strippedUserAmbient: validated.strippedUserAmbient,
    shareId: parsed.shareId
  };
}

/**
 * Explicit save only. Always a new `origin: 'user'` row — never overwrites.
 *
 * @param {unknown} payload
 * @param {Storage | null | undefined} storage
 */
export function saveCustomRitualShareToLibrary(payload, storage) {
  const ritual = payload?.ritual;
  if (!ritual || typeof ritual !== 'object') {
    return {
      ok: false,
      reason: CUSTOM_RITUAL_REJECT.STRUCTURE,
      ritual: null,
      warnings: []
    };
  }
  return createCustomRitual(
    {
      title: ritual.title,
      locale: ritual.locale,
      ambientSoundId: ritual.ambientSoundId ?? null,
      steps: ritual.steps,
      origin: 'user'
    },
    storage
  );
}

export {
  CUSTOM_RITUAL_SHARE_COLLECTION_PATH,
  CUSTOM_RITUAL_SHARE_QUERY_PARAM,
  classifyCustomRitualShareError
};
