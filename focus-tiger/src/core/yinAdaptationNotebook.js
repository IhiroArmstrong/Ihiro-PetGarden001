/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { FOCUS_DURATION_STORAGE_KEY } from './focusDuration.js';
import { AWAKEN_CHECKIN_STORAGE_KEY, normalizeCheckInRows } from './awakenCheckInStore.js';
import {
  YIN_ADAPTATION_RULE_IDS,
  isAnyInviteKindAdaptationPaused,
  isYinAdaptationEnabled,
  readYinAdaptationState,
  shouldSuggestLowerFocusDuration
} from './yinAdaptationStore.js';
import { getEveningPracticePaperFact } from './eveningPracticeFacts.js';
import { getLocalDateKey } from '../utils/localDate.js';
import { resolvePrefStateReadModel } from './prefStateResolver.js';
import {
  STABLE_FOCUS_NOTEBOOK_LINE_ID,
  resolveStableFocusL2Fact
} from './stablePrefsStore.js';
import {
  STABLE_BREATH_NOTEBOOK_LINE_ID,
  STABLE_COMPANION_NOTEBOOK_LINE_ID,
  resolveStableBreathL2Fact,
  resolveStableCompanionL2Fact
} from './stableBreathCompanionPrefs.js';

export const PREF_NOTEBOOK_LINE_IDS = Object.freeze({
  EVENING_SLOT: 'pref-evening-slot',
  HABITUAL_SEEN: 'pref-habitual-seen',
  HABITUAL_CONFIRM: 'pref-habitual-confirm'
});

function hasFocusDurationPref(storage) {
  if (!storage) return false;
  try {
    return Boolean(storage.getItem(FOCUS_DURATION_STORAGE_KEY));
  } catch {
    return false;
  }
}

function lastEndCheckInLabel(storage) {
  if (!storage) return null;
  let rows = [];
  try {
    const raw = storage.getItem(AWAKEN_CHECKIN_STORAGE_KEY);
    rows = normalizeCheckInRows(raw ? JSON.parse(raw) : []);
  } catch {
    return null;
  }
  const end = rows.filter((row) => row.phase === 'end' && row.label).at(-1);
  if (!end) return null;
  return { label: end.label };
}

export function buildYinAdaptationNotebookLines(opts = {}) {
  const safeOpts = opts && typeof opts === 'object' ? opts : {};
  const storage = safeOpts.storage ?? null;
  const rawNow = safeOpts.now;
  const parsedNow =
    rawNow !== null && rawNow !== '' && typeof rawNow !== 'boolean'
      ? Number(rawNow)
      : Number.NaN;
  const now = Number.isFinite(parsedNow) && parsedNow > 0 ? parsedNow : Date.now();
  const todayKey =
    typeof safeOpts.todayKey === 'string' && safeOpts.todayKey
      ? safeOpts.todayKey
      : getLocalDateKey(new Date(now));
  const state = readYinAdaptationState();
  const lines = [];
  const pref = resolvePrefStateReadModel(storage);

  if (
    !state.hiddenLines[YIN_ADAPTATION_RULE_IDS.REMEMBER_DURATION] &&
    hasFocusDurationPref(storage)
  ) {
    lines.push({
      id: YIN_ADAPTATION_RULE_IDS.REMEMBER_DURATION,
      textKey: 'YIN_ADAPTATION_REMEMBER_DURATION',
      suspended: Boolean(state.suspendedRules[YIN_ADAPTATION_RULE_IDS.REMEMBER_DURATION])
    });
  }

  if (
    lastEndCheckInLabel(storage) &&
    !state.hiddenLines[YIN_ADAPTATION_RULE_IDS.REMEMBER_CHECKIN]
  ) {
    lines.push({
      id: YIN_ADAPTATION_RULE_IDS.REMEMBER_CHECKIN,
      textKey: 'YIN_ADAPTATION_REMEMBER_CHECKIN',
      suspended: Boolean(state.suspendedRules[YIN_ADAPTATION_RULE_IDS.REMEMBER_CHECKIN])
    });
  }

  if (
    isYinAdaptationEnabled() &&
    !state.suspendedRules[YIN_ADAPTATION_RULE_IDS.INVITE_PAUSE] &&
    !state.hiddenLines[YIN_ADAPTATION_RULE_IDS.INVITE_PAUSE] &&
    isAnyInviteKindAdaptationPaused(now)
  ) {
    lines.push({
      id: YIN_ADAPTATION_RULE_IDS.INVITE_PAUSE,
      textKey: 'YIN_ADAPTATION_INVITE_PAUSE'
    });
  }

  if (
    isYinAdaptationEnabled() &&
    !state.hiddenLines[YIN_ADAPTATION_RULE_IDS.DURATION_SUGGEST] &&
    shouldSuggestLowerFocusDuration(storage)
  ) {
    lines.push({
      id: YIN_ADAPTATION_RULE_IDS.DURATION_SUGGEST,
      textKey: 'YIN_ADAPTATION_DURATION_SUGGEST',
      suspended: Boolean(state.suspendedRules[YIN_ADAPTATION_RULE_IDS.DURATION_SUGGEST])
    });
  }

  const eveningFact = getEveningPracticePaperFact(storage, todayKey);
  if (eveningFact?.show) {
    lines.push({
      id: PREF_NOTEBOOK_LINE_IDS.EVENING_SLOT,
      textKey: eveningFact.localeKey,
      textParams: { n: String(eveningFact.count) },
      kind: 'fact'
    });
  }

  if (pref.habitualFocusMinutes != null) {
    lines.push({
      id: PREF_NOTEBOOK_LINE_IDS.HABITUAL_SEEN,
      textKey: 'PREF_HABITUAL_SEEN',
      textParams: { n: String(pref.habitualFocusMinutes) },
      kind: 'fact'
    });
  }

  if (pref.needsHabitualConfirm && pref.habitualFocusMinutes != null) {
    lines.push({
      id: PREF_NOTEBOOK_LINE_IDS.HABITUAL_CONFIRM,
      textKey: 'PREF_HABITUAL_CONFIRM',
      textParams: { n: String(pref.habitualFocusMinutes) },
      kind: 'confirm'
    });
  }

  const stableFact = resolveStableFocusL2Fact(storage, now);
  if (
    stableFact &&
    isYinAdaptationEnabled() &&
    !state.hiddenLines[STABLE_FOCUS_NOTEBOOK_LINE_ID]
  ) {
    lines.push({
      id: STABLE_FOCUS_NOTEBOOK_LINE_ID,
      textKey: 'STABLE_FOCUS_L2_FACT',
      textParams: { n: String(stableFact.minutes) },
      kind: 'fact'
    });
  }

  return lines;
}

export function yinAdaptationNotebookHasContent(storage) {
  return buildYinAdaptationNotebookLines({ storage }).length > 0;
}
