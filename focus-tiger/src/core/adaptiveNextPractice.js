/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T107 — pick the next practice from a closed catalog after T52 end check-in.
 * Wired to T108 (`readGrowthStateV1`), Your Focus, local journal / Inner Mirror notes,
 * T70 desk-start preference, and T85 local helpfulness feedback.
 * Deterministic. No model. Never auto-starts.
 */

import { getStorage, setStorage } from '../utils/Storage.js';
import { getDeskStartPreference } from './deskStartPreference.js';
import { growthJourneyLocalNotesModel } from './growthJourneyLocalNotes.js';
import { readGrowthJourneyFocusStage } from './growthJourneyStage.js';
import { readGrowthStateV1 } from './growthState/growthStateV1.js';
import {
  isLowLocalHelpfulness,
  readLocalHelpfulness
} from './localHelpfulnessStore.js';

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

const VALID_FOCUS_STAGES = new Set([
  'begin',
  'notice',
  'practice',
  'steady',
  'integrated'
]);

const GROUND_HINT_RE =
  /\b(ground|grounding|body|breathe?|steady|calm|settle|anchor)\b|接地|落地|呼吸|身体|稳|安定|落ち着|グラウンディング|地面/i;
const QUESTION_HINT_RE =
  /\b(question|inquir|reflect|notice|noticing|wonder|curious|meaning)\b|问题|觉察|反思|追问|观察|問い|気づき|内省/i;
const DESK_HINT_RE =
  /\b(desk|work|morning|start|study|deep\s+work)\b|开桌|伏案|工作|学习|上班|早晨|仕事|机|デスク|朝/i;

const BACKREF_GOAL_MAX_LEN = 48;

/**
 * #2606 persisted cold-start orientation (same key/raw-string contract as
 * coldStartGoalGate.js). Read directly and read-only, so no migration side
 * effect and no new import edge.
 */
export const ADAPTIVE_ORIENTATION_STORAGE_KEY =
  'focus-tiger.cold-start-goal-choice.v1';

/**
 * D1–D4 → existing localized orientation label key. `browse` and D5
 * `growth-journey` are intentionally absent.
 */
export const ADAPTIVE_ORIENTATION_LABEL_KEYS = Object.freeze({
  'study-work': 'COLD_START_ORIENT_D1_LABEL',
  breath: 'COLD_START_ORIENT_D2_LABEL',
  mindfulness: 'COLD_START_ORIENT_D3_LABEL',
  confide: 'COLD_START_ORIENT_D4_LABEL'
});

/**
 * @param {unknown} storage
 * @returns {'study-work' | 'breath' | 'mindfulness' | 'confide' | null}
 */
export function readAdaptiveOrientationChoice(storage) {
  try {
    const raw = storage?.getItem?.(ADAPTIVE_ORIENTATION_STORAGE_KEY);
    if (typeof raw !== 'string') return null;
    const id = raw.trim();
    return Object.prototype.hasOwnProperty.call(ADAPTIVE_ORIENTATION_LABEL_KEYS, id)
      ? id
      : null;
  } catch {
    return null;
  }
}

function toPositiveFiniteMinutes(value) {
  if (value == null || value === '' || typeof value === 'boolean') return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function truncateGoalForBackRef(text) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= BACKREF_GOAL_MAX_LEN) return clean;
  return `${clean.slice(0, BACKREF_GOAL_MAX_LEN - 1).trimEnd()}…`;
}

/**
 * Read local co-practice signals (T108 growth-state.v1, Your Focus, local journal /
 * Inner Mirror notes, T70 desk-start anchor, T85 local helpfulness) without any consent popup.
 * @param {{ storage?: Storage | null, now?: Date }} [opts]
 */
export function readAdaptiveCoPracticeContext(opts = {}) {
  const storage = opts.storage ?? null;
  let growthState = null;
  try {
    growthState = readGrowthStateV1({ storage, now: opts.now });
  } catch {
    growthState = null;
  }

  const activeGoals = Array.isArray(growthState?.authorizedGoals)
    ? growthState.authorizedGoals.filter(
        (g) => g && g.status === 'active' && typeof g.text === 'string' && g.text.trim()
      )
    : [];
  const primaryGoal = activeGoals.length > 0 ? activeGoals[0].text.trim() : null;
  const recentEndLabels = Array.isArray(growthState?.arrivalMood?.recentEndLabels)
    ? growthState.arrivalMood.recentEndLabels.filter(
        (l) => l === 'ease' || l === 'restless' || l === 'tired'
      )
    : [];

  let focusStage = null;
  try {
    const rawStage = readGrowthJourneyFocusStage(storage);
    focusStage = VALID_FOCUS_STAGES.has(rawStage) ? rawStage : null;
  } catch {
    focusStage = null;
  }

  let recentDiaryCount = 0;
  let latestDiaryText = null;
  let recentChangeCount = 0;
  let latestChangeText = null;
  try {
    const notes = growthJourneyLocalNotesModel(storage, { diaryLimit: 3 });
    recentDiaryCount = notes.diary.length;
    latestDiaryText = notes.diary[0]?.text ?? null;
    recentChangeCount = notes.changes.length;
    latestChangeText = notes.changes[0]?.text ?? null;
  } catch {
    /* ignore */
  }

  let hasDeskStartAnchor = false;
  try {
    hasDeskStartAnchor = Boolean(getDeskStartPreference({ storage }));
  } catch {
    hasDeskStartAnchor = false;
  }

  let helpfulnessRecord = null;
  try {
    helpfulnessRecord = readLocalHelpfulness(storage);
  } catch {
    helpfulnessRecord = null;
  }

  return {
    primaryGoal,
    activeGoalCount: activeGoals.length,
    focusStage,
    recentEndLabels,
    recentDiaryCount,
    latestDiaryText,
    recentChangeCount,
    latestChangeText,
    hasDeskStartAnchor,
    helpfulnessScore: helpfulnessRecord?.score ?? null,
    lowHelpfulness: isLowLocalHelpfulness(helpfulnessRecord),
    adaptationSuppressed:
      growthState !== null && growthState.adaptationSummary === null,
    orientation: readAdaptiveOrientationChoice(storage)
  };
}

/**
 * @param {unknown} raw
 * @returns {{
 *   primaryGoal: string | null,
 *   focusStage: string | null,
 *   recentEndLabels: string[],
 *   recentDiaryCount: number,
 *   latestDiaryText: string | null,
 *   recentChangeCount: number,
 *   latestChangeText: string | null,
 *   hasDeskStartAnchor: boolean,
 *   helpfulnessScore: number | null,
 *   lowHelpfulness: boolean,
 *   adaptationSuppressed: boolean
 * }}
 */
function normalizeCoPracticeContext(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      primaryGoal: null,
      focusStage: null,
      recentEndLabels: [],
      recentDiaryCount: 0,
      latestDiaryText: null,
      recentChangeCount: 0,
      latestChangeText: null,
      hasDeskStartAnchor: false,
      helpfulnessScore: null,
      lowHelpfulness: false,
      adaptationSuppressed: false,
      orientation: null
    };
  }
  const obj = /** @type {Record<string, unknown>} */ (raw);
  const primaryGoal =
    typeof obj.primaryGoal === 'string' && obj.primaryGoal.trim()
      ? obj.primaryGoal.trim()
      : null;
  const focusStage =
    typeof obj.focusStage === 'string' && VALID_FOCUS_STAGES.has(obj.focusStage)
      ? obj.focusStage
      : null;
  const recentEndLabels = Array.isArray(obj.recentEndLabels)
    ? obj.recentEndLabels.filter(
        (l) => l === 'ease' || l === 'restless' || l === 'tired'
      )
    : [];
  const helpfulnessScore =
    typeof obj.helpfulnessScore === 'number' &&
    Number.isInteger(obj.helpfulnessScore) &&
    obj.helpfulnessScore >= 1 &&
    obj.helpfulnessScore <= 5
      ? obj.helpfulnessScore
      : null;
  return {
    primaryGoal,
    focusStage,
    recentEndLabels,
    recentDiaryCount: Math.max(0, Number(obj.recentDiaryCount) || 0),
    latestDiaryText:
      typeof obj.latestDiaryText === 'string' && obj.latestDiaryText.trim()
        ? obj.latestDiaryText.trim()
        : null,
    recentChangeCount: Math.max(0, Number(obj.recentChangeCount) || 0),
    latestChangeText:
      typeof obj.latestChangeText === 'string' && obj.latestChangeText.trim()
        ? obj.latestChangeText.trim()
        : null,
    hasDeskStartAnchor: obj.hasDeskStartAnchor === true,
    helpfulnessScore,
    lowHelpfulness:
      obj.lowHelpfulness === true ||
      (helpfulnessScore !== null && helpfulnessScore <= 2),
    adaptationSuppressed: obj.adaptationSuppressed === true,
    orientation:
      typeof obj.orientation === 'string' &&
      Object.prototype.hasOwnProperty.call(ADAPTIVE_ORIENTATION_LABEL_KEYS, obj.orientation)
        ? obj.orientation
        : null
  };
}

/**
 * Resolve one gentle, observational back-reference sentence descriptor for the UI.
 * @param {unknown} context
 * @param {'ease' | 'restless' | 'tired' | null | undefined} endLabel
 * @returns {{ key: string, goal?: string, focusTitleKey?: string } | null}
 */
export function resolveAdaptiveObservationalBackRef(context, endLabel) {
  const ctx = normalizeCoPracticeContext(context);
  if (ctx.primaryGoal) {
    return {
      key: 'ADAPTIVE_NEXT_BACKREF_GOAL',
      goal: truncateGoalForBackRef(ctx.primaryGoal)
    };
  }
  if (ctx.focusStage) {
    return {
      key: 'ADAPTIVE_NEXT_BACKREF_FOCUS',
      focusTitleKey: `GROWTH_JOURNEY_FOCUS_TITLE_${ctx.focusStage.toUpperCase()}`
    };
  }
  if (ctx.recentDiaryCount > 0 || ctx.recentChangeCount > 0) {
    return { key: 'ADAPTIVE_NEXT_BACKREF_NOTES' };
  }
  if (endLabel === 'ease') return { key: 'ADAPTIVE_NEXT_BACKREF_EASE' };
  if (endLabel === 'restless') return { key: 'ADAPTIVE_NEXT_BACKREF_RESTLESS' };
  if (endLabel === 'tired') return { key: 'ADAPTIVE_NEXT_BACKREF_TIRED' };
  // #2606: a brand-new user with only a saved D1–D4 orientation still gets an
  // observational line tied to what they chose. Lowest priority, so every
  // existing goal / focus / notes / end-label result is unchanged.
  const orientationLabelKey =
    typeof ctx.orientation === 'string' &&
    Object.prototype.hasOwnProperty.call(ADAPTIVE_ORIENTATION_LABEL_KEYS, ctx.orientation)
      ? ADAPTIVE_ORIENTATION_LABEL_KEYS[ctx.orientation]
      : null;
  if (orientationLabelKey) {
    return { key: 'ADAPTIVE_NEXT_BACKREF_FOCUS', focusTitleKey: orientationLabelKey };
  }
  return null;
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

/** Keys whose one-shot pending minutes were consumed but could not be cleared in storage. */
const consumedPendingKeys = new Set();

/**
 * One-shot sit length for the next `FocusSession.start` (suggestion, not a manual pick).
 * @param {number | null} minutes
 * @param {string} [key]
 */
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
 * @param {ReturnType<typeof readAdaptiveCoPracticeContext>} [input.coPracticeContext]
 * @returns {{ practiceId: string, minutes: number | null, invite: boolean } | null}
 */
export function selectAdaptiveNextPractice(input = {}) {
  const safeInput = input && typeof input === 'object' ? input : {};
  if (safeInput.adaptationEnabled !== true) return null;
  if (safeInput.invitePaused === true) return null;

  const ctx = normalizeCoPracticeContext(safeInput.coPracticeContext);
  if (ctx.adaptationSuppressed === true) return null;

  const catalog = safeInput.catalog && typeof safeInput.catalog === 'object'
    ? safeInput.catalog
    : {};
  const reason = safeInput.reason === 'pick' ? 'pick' : safeInput.reason === 'timeout' ? 'timeout' : 'dismiss';

  if (reason !== 'pick') {
    return echoLastOffer(catalog, safeInput.lastOffer);
  }

  const lastOfferId =
    typeof safeInput.lastOffer?.lastOfferId === 'string'
      ? safeInput.lastOffer.lastOfferId
      : null;
  const signalText = [
    ctx.primaryGoal || '',
    ctx.latestDiaryText || '',
    ctx.latestChangeText || ''
  ]
    .filter(Boolean)
    .join(' ');
  const deskAnchorAvailable = catalog.deskAnchor === true;
  const hasLocalNotes = ctx.recentDiaryCount > 0 || ctx.recentChangeCount > 0;
  const label = safeInput.endLabel;

  if (label === 'tired') {
    if (
      ctx.lowHelpfulness &&
      lastOfferId === ADAPTIVE_NEXT_PRACTICE_IDS.SHORTER_DURATION &&
      catalog.pauseFirst !== false
    ) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.PAUSE_FIRST,
        minutes: null,
        invite: false
      };
    }
    const shorter = Number(catalog.shorterMinutes);
    if (Number.isFinite(shorter) && shorter > 0) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.SHORTER_DURATION,
        minutes: shorter,
        invite: false
      };
    }
    if (
      deskAnchorAvailable &&
      lastOfferId === ADAPTIVE_NEXT_PRACTICE_IDS.PAUSE_FIRST
    ) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.DESK_ANCHOR,
        minutes: null,
        invite: false
      };
    }
    if (
      catalog.ground !== false &&
      lastOfferId === ADAPTIVE_NEXT_PRACTICE_IDS.PAUSE_FIRST &&
      (ctx.focusStage === 'begin' ||
        ctx.focusStage === 'steady' ||
        ctx.lowHelpfulness)
    ) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.GROUND,
        minutes: null,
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

    if (
      deskAnchorAvailable &&
      (DESK_HINT_RE.test(signalText) ||
        ctx.focusStage === 'practice' ||
        lastOfferId === ADAPTIVE_NEXT_PRACTICE_IDS.CONTINUE_SLOT ||
        lastOfferId === ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION)
    ) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.DESK_ANCHOR,
        minutes: null,
        invite: false
      };
    }

    if (
      catalog.sitWithQuestion !== false &&
      (ctx.focusStage === 'notice' ||
        ctx.focusStage === 'integrated' ||
        QUESTION_HINT_RE.test(signalText) ||
        hasLocalNotes ||
        (ctx.lowHelpfulness &&
          lastOfferId === ADAPTIVE_NEXT_PRACTICE_IDS.CONTINUE_SLOT))
    ) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.SIT_WITH_QUESTION,
        minutes: null,
        invite: false
      };
    }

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
    const restlessCount = ctx.recentEndLabels.filter((l) => l === 'restless').length;
    const repeatedRestless =
      restlessCount >= 2 ||
      (ctx.recentEndLabels.length > 0 &&
        ctx.recentEndLabels[ctx.recentEndLabels.length - 1] === 'restless');
    const groundSignal =
      repeatedRestless ||
      ctx.focusStage === 'begin' ||
      ctx.focusStage === 'steady' ||
      GROUND_HINT_RE.test(signalText) ||
      ctx.lowHelpfulness;

    if (
      catalog.ground !== false &&
      groundSignal &&
      lastOfferId !== ADAPTIVE_NEXT_PRACTICE_IDS.GROUND
    ) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.GROUND,
        minutes: null,
        invite: false
      };
    }

    if (
      catalog.sitWithQuestion !== false &&
      (ctx.focusStage === 'notice' || QUESTION_HINT_RE.test(signalText)) &&
      (hasLocalNotes || Boolean(ctx.primaryGoal))
    ) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.SIT_WITH_QUESTION,
        minutes: null,
        invite: false
      };
    }

    if (deskAnchorAvailable && DESK_HINT_RE.test(signalText)) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.DESK_ANCHOR,
        minutes: null,
        invite: false
      };
    }

    const same = Number(catalog.sameDurationMinutes);
    if (Number.isFinite(same) && same > 0) {
      return {
        practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION,
        minutes: same,
        invite: false
      };
    }
    // No restless signal and no valid same-duration minutes: keep the prior
    // contract and offer nothing (edge guard expects null, not a ground fallback).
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
