/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T107 — pick the next practice from a closed catalog after T52 end check-in.
 * Deterministic. No model. Never auto-starts.
 */

import { getStorage, setStorage } from '../utils/Storage.js';

export const ADAPTIVE_NEXT_PRACTICE_STORAGE_KEY =
  'focus-tiger.adaptive-next-practice.v1';

export const ADAPTIVE_NEXT_INVITE_KIND = 'next-practice';

export const ADAPTIVE_NEXT_HOURLY_MS = 60 * 60 * 1000;

export const ADAPTIVE_NEXT_PRACTICE_IDS = Object.freeze({
  SAME_DURATION: 'same_duration',
  SHORTER_DURATION: 'shorter_duration',
  CONTINUE_SLOT: 'continue_slot',
  PAUSE_FIRST: 'pause_first',
  GROUND: 'ground',
  SIT_WITH_QUESTION: 'sit_with_question',
  DESK_ANCHOR: 'desk_anchor'
});

const EASE_INVITE_IDS = new Set([
  ADAPTIVE_NEXT_PRACTICE_IDS.CONTINUE_SLOT,
  ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION
]);

const VALID_PRACTICE_IDS = new Set(Object.values(ADAPTIVE_NEXT_PRACTICE_IDS));

function toPositiveFiniteMinutes(value) {
  if (value == null || value === '' || typeof value === 'boolean') return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * @param {unknown} raw
 * @returns {{ lastOfferId: string | null, lastOfferTs: number, lastLabel: string | null, lastMinutes: number | null, pendingSitMinutes: number | null }}
 */
export function normalizeAdaptiveNextPracticeState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      lastOfferId: null,
      lastOfferTs: 0,
      lastLabel: null,
      lastMinutes: null,
      pendingSitMinutes: null
    };
  }
  const id =
    typeof raw.lastOfferId === 'string' && VALID_PRACTICE_IDS.has(raw.lastOfferId)
      ? raw.lastOfferId
      : null;
  const ts = Number(raw.lastOfferTs);
  return {
    lastOfferId: id,
    lastOfferTs: Number.isFinite(ts) && ts > 0 ? ts : 0,
    lastLabel: typeof raw.lastLabel === 'string' ? raw.lastLabel : null,
    lastMinutes: toPositiveFiniteMinutes(raw.lastMinutes),
    pendingSitMinutes: toPositiveFiniteMinutes(raw.pendingSitMinutes)
  };
}

/**
 * @param {string} [key]
 */
export function readAdaptiveNextPracticeState(
  key = ADAPTIVE_NEXT_PRACTICE_STORAGE_KEY
) {
  return normalizeAdaptiveNextPracticeState(getStorage(key, null));
}

/**
 * One-shot sit length for the next `FocusSession.start` (suggestion, not a manual pick).
 * @param {number | null} minutes
 * @param {string} [key]
 */
/** Keys whose one-shot pending minutes were consumed but could not be cleared in storage. */
const consumedPendingKeys = new Set();

export function queueAdaptiveNextSitMinutes(
  minutes,
  key = ADAPTIVE_NEXT_PRACTICE_STORAGE_KEY
) {
  consumedPendingKeys.delete(key);
  const n = Number(minutes);
  writeAdaptiveNextPracticeState(
    { pendingSitMinutes: Number.isFinite(n) && n > 0 ? n : null },
    key
  );
}

/**
 * @param {string} [key]
 * @returns {number | null}
 */
export function consumeAdaptiveNextSitMinutes(
  key = ADAPTIVE_NEXT_PRACTICE_STORAGE_KEY
) {
  if (consumedPendingKeys.has(key)) return null;
  const state = readAdaptiveNextPracticeState(key);
  const n = Number(state.pendingSitMinutes);
  writeAdaptiveNextPracticeState({ pendingSitMinutes: null }, key);
  const result = Number.isFinite(n) && n > 0 ? n : null;
  if (result != null && readAdaptiveNextPracticeState(key).pendingSitMinutes != null) {
    // Clear did not persist (quota / storage unavailable): still one-shot in this session.
    consumedPendingKeys.add(key);
  }
  return result;
}

export function writeAdaptiveNextPracticeState(
  patch,
  key = ADAPTIVE_NEXT_PRACTICE_STORAGE_KEY
) {
  const next = {
    ...readAdaptiveNextPracticeState(key),
    ...patch
  };
  try {
    return Boolean(setStorage(key, next));
  } catch {
    return false;
  }
}

/**
 * @param {object} input
 * @param {boolean} input.adaptationEnabled
 * @param {boolean} input.invitePaused
 * @param {boolean} input.hourlyInviteUsed
 * @param {'ease' | 'restless' | 'tired' | null} input.endLabel
 * @param {'pick' | 'dismiss' | 'timeout'} input.reason
 * @param {{ continueSlot?: boolean, sameDurationMinutes?: number | null, shorterMinutes?: number | null, pauseFirst?: boolean, ground?: boolean, sitWithQuestion?: boolean, deskAnchor?: boolean }} input.catalog
 * @param {{ lastOfferId?: string | null, lastMinutes?: number | null }} [input.lastOffer]
 * @returns {{ practiceId: string, minutes: number | null, invite: boolean } | null}
 */
export function selectAdaptiveNextPractice(input = {}) {
  const safeInput = input && typeof input === 'object' ? input : {};
  if (safeInput.adaptationEnabled !== true) return null;
  if (safeInput.invitePaused === true) return null;

  const catalog = safeInput.catalog && typeof safeInput.catalog === 'object'
    ? safeInput.catalog
    : {};
  const reason = safeInput.reason === 'pick' ? 'pick' : safeInput.reason === 'timeout' ? 'timeout' : 'dismiss';

  if (reason !== 'pick') {
    return echoLastOffer(catalog, safeInput.lastOffer);
  }

  const label = safeInput.endLabel;
  if (label === 'tired') {
    const shorter = Number(catalog.shorterMinutes);
    if (Number.isFinite(shorter) && shorter > 0) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.SHORTER_DURATION,
        minutes: shorter,
        invite: false
      };
    }
    if (catalog.pauseFirst !== false) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.PAUSE_FIRST,
        minutes: null,
        invite: false
      };
    }
    return null;
  }

  if (label === 'ease') {
    if (safeInput.hourlyInviteUsed === true) return null;
    if (catalog.continueSlot === true) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.CONTINUE_SLOT,
        minutes: toPositiveFiniteMinutes(catalog.sameDurationMinutes),
        invite: true
      };
    }
    const same = Number(catalog.sameDurationMinutes);
    if (Number.isFinite(same) && same > 0) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION,
        minutes: same,
        invite: true
      };
    }
    return null;
  }

  if (label === 'restless') {
    const same = Number(catalog.sameDurationMinutes);
    if (Number.isFinite(same) && same > 0) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION,
        minutes: same,
        invite: false
      };
    }
    return null;
  }

  return echoLastOffer(catalog, safeInput.lastOffer);
}

/**
 * @param {object} catalog
 * @param {{ lastOfferId?: string | null, lastMinutes?: number | null } | undefined} lastOffer
 */
function echoLastOffer(catalog, lastOffer) {
  const id = lastOffer?.lastOfferId;
  if (typeof id !== 'string' || !VALID_PRACTICE_IDS.has(id)) return null;
  if (id === ADAPTIVE_NEXT_PRACTICE_IDS.DESK_ANCHOR && catalog.deskAnchor !== true) {
    return null;
  }
  if (id === ADAPTIVE_NEXT_PRACTICE_IDS.CONTINUE_SLOT && catalog.continueSlot !== true) {
    return null;
  }
  if (id === ADAPTIVE_NEXT_PRACTICE_IDS.GROUND && catalog.ground === false) {
    return null;
  }
  if (
    id === ADAPTIVE_NEXT_PRACTICE_IDS.SIT_WITH_QUESTION &&
    catalog.sitWithQuestion === false
  ) {
    return null;
  }
  return {
    practiceId: id,
    minutes: toPositiveFiniteMinutes(lastOffer.lastMinutes),
    invite: false
  };
}

/**
 * @param {object} state
 * @param {number} [now]
 */
export function isAdaptiveNextHourlyInviteUsed(state, now = Date.now()) {
  if (!Number.isFinite(now)) return false;
  const snap = normalizeAdaptiveNextPracticeState(state);
  if (!snap.lastOfferId || !EASE_INVITE_IDS.has(snap.lastOfferId)) return false;
  if (snap.lastLabel !== 'ease') return false;
  if (!snap.lastOfferTs) return false;
  const elapsed = now - snap.lastOfferTs;
  return elapsed >= 0 && elapsed < ADAPTIVE_NEXT_HOURLY_MS;
}

/**
 * @param {string} practiceId
 */
export function adaptiveNextCopyKey(practiceId) {
  switch (practiceId) {
    case ADAPTIVE_NEXT_PRACTICE_IDS.SHORTER_DURATION:
      return 'ADAPTIVE_NEXT_SHORTER';
    case ADAPTIVE_NEXT_PRACTICE_IDS.CONTINUE_SLOT:
      return 'ADAPTIVE_NEXT_CONTINUE';
    case ADAPTIVE_NEXT_PRACTICE_IDS.PAUSE_FIRST:
      return 'ADAPTIVE_NEXT_PAUSE_FIRST';
    case ADAPTIVE_NEXT_PRACTICE_IDS.GROUND:
      return 'ADAPTIVE_NEXT_GROUND';
    case ADAPTIVE_NEXT_PRACTICE_IDS.SIT_WITH_QUESTION:
      return 'ADAPTIVE_NEXT_SIT_QUESTION';
    case ADAPTIVE_NEXT_PRACTICE_IDS.DESK_ANCHOR:
      return 'ADAPTIVE_NEXT_DESK_ANCHOR';
    default:
      return 'ADAPTIVE_NEXT_SAME_DURATION';
  }
}
