/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Cold-start goal card — first-run seen gate + session-only choice + D1–D5 two-level SSOT.
 * Brief: docs/task-briefs/task-cold-start-goal-d1-d4-refresh.md (v1.2)
 *
 * Seen flag (localStorage) prevents re-showing; choice is persisted in
 * localStorage (same key name) so it survives refresh / next day, and is still
 * mirrored to sessionStorage for this-tab readers. A legacy session-only value
 * is migrated into localStorage on read when local has no valid choice.
 */

import { readJourneyLog } from './journeyLogGate.js';
import { PracticeDaysStore } from './PracticeDaysStore.js';
import { isD5JourneyUnlocked } from './d5JourneyMenuSsot.js';

export const COLD_START_GOAL_SEEN_KEY =
  'focus-tiger.cold-start-goal-seen.v1';

export const COLD_START_GOAL_SESSION_KEY =
  'focus-tiger.cold-start-goal-choice.v1';

/**
 * Bump ONLY when `COLD_START_GOAL_CHOICES` add/remove/replace an id —
 * NOT copy/i18n tweaks. Brief: task-cold-start-goal-d1-d4-refresh.md §5
 * v3 adds `confide` (D4) and refreshes primary D1–D4 + two-level menus.
 */
export const COLD_START_GOAL_OPTIONS_VERSION = 3;

/** Users who saw the card before T76 actually saw version 1. */
export const COLD_START_GOAL_OPTIONS_VERSION_BEFORE_T76 = 1;

export const COLD_START_DIRECT_SIT_HINT_KEY =
  'focus-tiger.cold-start-direct-sit-hint.v1';

export const COLD_START_DIRECT_SIT_PENDING_KEY =
  'focus-tiger.cold-start-direct-sit-pending.v1';

export const COLD_START_GOAL_OPTIONS_SEEN_KEY =
  'focus-tiger.cold-start-goal-options-seen.v1';

/** Persistent "already saw the orientation card". */
export const COLD_START_GOAL_RESET_LOCAL_KEYS = Object.freeze([
  COLD_START_GOAL_SEEN_KEY,
  COLD_START_GOAL_OPTIONS_SEEN_KEY,
  COLD_START_DIRECT_SIT_HINT_KEY,
  COLD_START_GOAL_SESSION_KEY
]);

/** This-tab choice mirror; DEV / scenario reset must drop it with the seen flag. */
export const COLD_START_GOAL_RESET_SESSION_KEYS = Object.freeze([
  COLD_START_GOAL_SESSION_KEY,
  COLD_START_DIRECT_SIT_PENDING_KEY
]);

/**
 * Persisted orientation choice lives in localStorage under the same key name as
 * the legacy session value. DEV / scenario reset must drop it too, otherwise the
 * next read would migrate the (cleared) choice straight back.
 */
export const COLD_START_GOAL_CHOICE_LOCAL_KEY = COLD_START_GOAL_SESSION_KEY;

/** @typedef {'study-work' | 'breath' | 'mindfulness' | 'confide' | 'browse' | 'growth-journey'} ColdStartGoalChoice */

/** Primary choices order locked by Brief v1.2 §3.1 / §5. */
export const COLD_START_GOAL_CHOICES = Object.freeze([
  'study-work',
  'breath',
  'mindfulness',
  'confide',
  'browse'
]);

/** Conditional D5 direction (shown only after practice threshold is met). */
export const COLD_START_GOAL_D5_CHOICE = 'growth-journey';

export const COLD_START_GOAL_ALL_CHOICES = Object.freeze([
  ...COLD_START_GOAL_CHOICES,
  COLD_START_GOAL_D5_CHOICE
]);

/** Removed in T76. Session-only; never a profile field. */
export const COLD_START_GOAL_LEGACY_CHOICES = Object.freeze(['focus', 'calm']);

/** D5 visibility threshold (OR semantics): >= 3 completed practices OR >= 3 practice days. */
export const COLD_START_GOAL_D5_MIN_COMPLETED_PRACTICES = 3;
export const COLD_START_GOAL_D5_MIN_PRACTICE_DAYS = 3;

/** SSOT locale keys for primary choices (shared by ColdStartGoalCardUI and WhySamatiaDeckUI P5). */
export const COLD_START_GOAL_PRIMARY_COPY_KEYS = Object.freeze({
  'study-work': Object.freeze({
    labelKey: 'COLD_START_ORIENT_D1_LABEL',
    subtitleKey: 'COLD_START_ORIENT_D1_SUB'
  }),
  breath: Object.freeze({
    labelKey: 'COLD_START_ORIENT_D2_LABEL',
    subtitleKey: 'COLD_START_ORIENT_D2_SUB'
  }),
  mindfulness: Object.freeze({
    labelKey: 'COLD_START_ORIENT_D3_LABEL',
    subtitleKey: 'COLD_START_ORIENT_D3_SUB'
  }),
  confide: Object.freeze({
    labelKey: 'COLD_START_ORIENT_D4_LABEL',
    subtitleKey: 'COLD_START_ORIENT_D4_SUB'
  }),
  browse: Object.freeze({
    labelKey: 'COLD_START_ORIENT_BROWSE_LABEL',
    subtitleKey: null
  }),
  [COLD_START_GOAL_D5_CHOICE]: Object.freeze({
    labelKey: 'COLD_START_ORIENT_D5_LABEL',
    subtitleKey: 'COLD_START_ORIENT_D5_SUB'
  })
});

/**
 * SSOT secondary menus for D1–D5 (Brief v1.2 §4).
 * - D1 & D4: 'primary-plus-secondary' (item 1 is primary CTA, rest secondary).
 * - D2, D3, D5: 'equal' (4 equal-weight items, no highlighted primary CTA).
 */
export const COLD_START_GOAL_SECONDARY_MENUS = Object.freeze({
  'study-work': Object.freeze({
    direction: 'study-work',
    layout: 'primary-plus-secondary',
    titleKey: 'COLD_START_ORIENT_D1_LABEL',
    items: Object.freeze([
      Object.freeze({
        id: 'd1-full-sit',
        labelKey: 'COLD_START_FLOW_D1_FULL_SIT_LABEL',
        subtitleKey: 'COLD_START_FLOW_D1_FULL_SIT_SUB',
        primary: true,
        electronOnly: false,
        action: Object.freeze({ type: 'companion-mode' })
      }),
      Object.freeze({
        id: 'd1-direct-sit',
        labelKey: 'COLD_START_FLOW_D1_DIRECT_25_LABEL',
        subtitleKey: 'COLD_START_FLOW_D1_DIRECT_25_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'direct-sit', mode: 'acrossTools', minutes: 25 })
      }),
      Object.freeze({
        id: 'd1-focus-space',
        labelKey: 'COLD_START_FLOW_D1_FOCUS_SPACE_LABEL',
        subtitleKey: 'COLD_START_FLOW_D1_FOCUS_SPACE_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'focus-space-preferences' })
      }),
      Object.freeze({
        id: 'd1-desktop-shortcuts',
        labelKey: 'COLD_START_FLOW_D1_DESKTOP_SHORTCUTS_LABEL',
        subtitleKey: 'COLD_START_FLOW_D1_DESKTOP_SHORTCUTS_SUB',
        primary: false,
        electronOnly: true,
        action: Object.freeze({ type: 'desktop-shortcuts' })
      })
    ])
  }),
  breath: Object.freeze({
    direction: 'breath',
    layout: 'equal',
    titleKey: 'COLD_START_ORIENT_D2_LABEL',
    items: Object.freeze([
      Object.freeze({
        id: 'd2-micro-ritual',
        labelKey: 'COLD_START_FLOW_D2_BREATH_RESET_LABEL',
        subtitleKey: 'COLD_START_FLOW_D2_BREATH_RESET_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'micro-ritual', minutes: 1 })
      }),
      Object.freeze({
        id: 'd2-grounding',
        labelKey: 'COLD_START_FLOW_D2_GROUNDING_LABEL',
        subtitleKey: 'COLD_START_FLOW_D2_GROUNDING_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'ground-exercise' })
      }),
      Object.freeze({
        id: 'd2-transition-ritual',
        labelKey: 'COLD_START_FLOW_D2_TRANSITION_RITUAL_LABEL',
        subtitleKey: 'COLD_START_FLOW_D2_TRANSITION_RITUAL_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'transition-ritual' })
      }),
      Object.freeze({
        id: 'd2-five-moments',
        labelKey: 'COLD_START_FLOW_D2_FIVE_MOMENTS_LABEL',
        subtitleKey: 'COLD_START_FLOW_D2_FIVE_MOMENTS_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'five-moments' })
      }),
      Object.freeze({
        id: 'd2-my-practices',
        labelKey: 'COLD_START_FLOW_D2_MY_PRACTICES_LABEL',
        subtitleKey: 'COLD_START_FLOW_D2_MY_PRACTICES_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'my-practices' })
      })
    ])
  }),
  mindfulness: Object.freeze({
    direction: 'mindfulness',
    layout: 'equal',
    titleKey: 'COLD_START_ORIENT_D3_LABEL',
    items: Object.freeze([
      Object.freeze({
        id: 'd3-arrival',
        labelKey: 'COLD_START_FLOW_D3_ARRIVAL_LABEL',
        subtitleKey: 'COLD_START_FLOW_D3_ARRIVAL_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'arrival' })
      }),
      Object.freeze({
        id: 'd3-guided-meditation',
        labelKey: 'COLD_START_FLOW_D3_GUIDED_MEDITATION_LABEL',
        subtitleKey: 'COLD_START_FLOW_D3_GUIDED_MEDITATION_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'guided-meditation' })
      }),
      Object.freeze({
        id: 'd3-inquiry',
        labelKey: 'COLD_START_FLOW_D3_INQUIRY_LABEL',
        subtitleKey: 'COLD_START_FLOW_D3_INQUIRY_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'contemplative-inquiry' })
      }),
      Object.freeze({
        id: 'd3-daily-noticing',
        labelKey: 'COLD_START_FLOW_D3_DAILY_NOTICING_LABEL',
        subtitleKey: 'COLD_START_FLOW_D3_DAILY_NOTICING_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'daily-noticing' })
      }),
      Object.freeze({
        id: 'd3-zen-gifts',
        labelKey: 'COLD_START_FLOW_D3_ZEN_GIFTS_LABEL',
        subtitleKey: 'COLD_START_FLOW_D3_ZEN_GIFTS_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'zen-gifts' })
      })
    ])
  }),
  confide: Object.freeze({
    direction: 'confide',
    layout: 'primary-plus-secondary',
    titleKey: 'COLD_START_ORIENT_D4_LABEL',
    electronOnly: true,
    items: Object.freeze([
      Object.freeze({
        id: 'd4-thought-drop',
        labelKey: 'COLD_START_FLOW_D4_CONFIDE_LABEL',
        subtitleKey: 'COLD_START_FLOW_D4_CONFIDE_SUB',
        waitingLabelKey: 'COLD_START_ORIENT_D4_ITEM_1_WAITING',
        primary: true,
        electronOnly: true,
        action: Object.freeze({ type: 'confide' })
      }),
      Object.freeze({
        id: 'd4-inner-mirror',
        labelKey: 'COLD_START_FLOW_D4_INNER_MIRROR_LABEL',
        subtitleKey: 'COLD_START_FLOW_D4_INNER_MIRROR_SUB',
        primary: false,
        electronOnly: true,
        action: Object.freeze({ type: 'inner-mirror' })
      }),
      Object.freeze({
        id: 'd4-yin-memory',
        labelKey: 'COLD_START_FLOW_D4_YIN_MEMORY_LABEL',
        subtitleKey: 'COLD_START_FLOW_D4_YIN_MEMORY_SUB',
        primary: false,
        electronOnly: true,
        action: Object.freeze({ type: 'yin-memory' })
      }),
      Object.freeze({
        id: 'd4-quiet-together',
        labelKey: 'COLD_START_FLOW_D4_QUIET_TOGETHER_LABEL',
        subtitleKey: 'COLD_START_FLOW_D4_QUIET_TOGETHER_SUB',
        primary: false,
        electronOnly: true,
        action: Object.freeze({ type: 'quiet-together' })
      }),
      Object.freeze({
        id: 'd4-co-practice',
        labelKey: 'COLD_START_FLOW_D4_CO_PRACTICE_LABEL',
        subtitleKey: 'COLD_START_FLOW_D4_CO_PRACTICE_SUB',
        primary: false,
        electronOnly: true,
        action: Object.freeze({ type: 'co-practice-contract' })
      })
    ])
  }),
  [COLD_START_GOAL_D5_CHOICE]: Object.freeze({
    direction: COLD_START_GOAL_D5_CHOICE,
    layout: 'equal',
    titleKey: 'COLD_START_ORIENT_D5_LABEL',
    // Flow-oriented D5 menu (Plan A, 2026-12-24). The bottom journey-strip menu
    // keeps its own four feature items from d5JourneyMenuSsot.js; only the
    // shared unlock threshold (>= 3 practices OR >= 3 practice days) is reused.
    items: Object.freeze([
      Object.freeze({
        id: 'd5-marks-and-lotus',
        journeyItemId: 'explain',
        labelKey: 'COLD_START_FLOW_D5_MARKS_LOTUS_LABEL',
        subtitleKey: 'COLD_START_FLOW_D5_MARKS_LOTUS_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'd5-journey-item', item: 'explain' })
      }),
      Object.freeze({
        id: 'd5-seven-day-paper',
        journeyItemId: 'paper',
        labelKey: 'COLD_START_FLOW_D5_SEVEN_DAY_PAPER_LABEL',
        subtitleKey: 'COLD_START_FLOW_D5_SEVEN_DAY_PAPER_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'd5-journey-item', item: 'paper' })
      }),
      Object.freeze({
        id: 'd5-log-elsewhere',
        journeyItemId: 'honesty',
        labelKey: 'COLD_START_FLOW_D5_LOG_ELSEWHERE_LABEL',
        subtitleKey: 'COLD_START_FLOW_D5_LOG_ELSEWHERE_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'd5-journey-item', item: 'honesty' })
      }),
      Object.freeze({
        id: 'd5-five-themes',
        labelKey: 'COLD_START_FLOW_D5_FIVE_THEMES_LABEL',
        subtitleKey: 'COLD_START_FLOW_D5_FIVE_THEMES_SUB',
        primary: false,
        electronOnly: false,
        action: Object.freeze({ type: 'your-focus' })
      })
    ])
  })
});

/**
 * Evaluate D5 unlock threshold (strict OR semantics):
 * completedPracticeCount >= 3 OR distinctPracticeDays >= 3.
 *
 * @param {{ completedPracticeCount?: number, distinctPracticeDays?: number }} [counts]
 * @returns {boolean}
 */
export function isColdStartGoalD5Unlocked(counts = {}) {
  return isD5JourneyUnlocked(counts);
}

/**
 * Read canonical practice counts for D5 gate from JourneyLog + PracticeDaysStore.
 *
 * @param {Storage | null | undefined} storage
 * @returns {{ completedPracticeCount: number, distinctPracticeDays: number }}
 */
export function readColdStartGoalD5PracticeCounts(storage) {
  if (!storage) {
    return { completedPracticeCount: 0, distinctPracticeDays: 0 };
  }
  let completedPracticeCount = 0;
  let distinctPracticeDays = 0;
  try {
    const log = readJourneyLog(storage);
    completedPracticeCount = Array.isArray(log?.entries) ? log.entries.length : 0;
  } catch {
    completedPracticeCount = 0;
  }
  try {
    const store = new PracticeDaysStore({ storage });
    distinctPracticeDays = store.getPracticedDateKeys().length;
  } catch {
    distinctPracticeDays = 0;
  }
  return { completedPracticeCount, distinctPracticeDays };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {{ completedPracticeCount?: number, distinctPracticeDays?: number } | null} [overrideCounts]
 * @returns {boolean}
 */
export function shouldShowColdStartGoalD5(storage, overrideCounts = null) {
  const counts = overrideCounts ?? readColdStartGoalD5PracticeCounts(storage);
  return isColdStartGoalD5Unlocked(counts);
}

/**
 * Build visible primary options list for both ColdStartGoalCardUI and WhySamatiaDeckUI P5.
 * - New Electron user: 5 items (D1–D4 + browse), no D5.
 * - Unlocked Electron user (>=3 practices OR >=3 practice days): 6 items (D1–D4 + browse + D5).
 * - Web shell: hides entire D4 ('confide').
 *
 * @param {{ isElectron?: boolean, d5Unlocked?: boolean }} [options]
 * @returns {ColdStartGoalChoice[]}
 */
export function buildColdStartGoalPrimaryChoices(options = {}) {
  const isElectron = options?.isElectron !== false;
  const d5Unlocked = Boolean(options?.d5Unlocked);
  /** @type {ColdStartGoalChoice[]} */
  const list = ['study-work', 'breath', 'mindfulness'];
  if (isElectron) list.push('confide');
  list.push('browse');
  if (d5Unlocked) list.push(COLD_START_GOAL_D5_CHOICE);
  return list;
}

/**
 * Resolve secondary menu definition for a primary direction choice.
 * Returns null for 'browse', unknown choices, or 'confide' on Web.
 *
 * @param {string} choice
 * @param {{ isElectron?: boolean }} [options]
 */
export function getColdStartGoalSecondaryMenu(choice, options = {}) {
  const isElectron = options?.isElectron !== false;
  if (
    typeof choice !== 'string' ||
    !Object.prototype.hasOwnProperty.call(COLD_START_GOAL_SECONDARY_MENUS, choice)
  ) {
    return null;
  }
  const menu = COLD_START_GOAL_SECONDARY_MENUS[choice];
  if (!menu) return null;
  if (menu.electronOnly && !isElectron) return null;
  const items = menu.items.filter((item) => isElectron || !item.electronOnly);
  return {
    direction: menu.direction,
    layout: menu.layout,
    titleKey: menu.titleKey,
    items
  };
}

/**
 * Seen flag / options version whose last persist failed (quota / private mode /
 * silent no-op), keyed by storage object. Reads use them until storage catches up.
 * @type {WeakMap<object, { seen?: true, optionsVersion?: number }>}
 */
const unsavedColdStartGoal = new WeakMap();

/** Direct-sit hints consumed when storage.setItem failed (quota / private mode). */
const unsavedDirectSitHintShown = new WeakSet();

function isKeyableColdStartStorage(storage) {
  return Boolean(storage) && (typeof storage === 'object' || typeof storage === 'function');
}

function coldStartPending(storage) {
  return isKeyableColdStartStorage(storage) ? unsavedColdStartGoal.get(storage) : undefined;
}

function setColdStartPending(storage, patch) {
  if (!isKeyableColdStartStorage(storage)) return;
  const prev = unsavedColdStartGoal.get(storage) || {};
  unsavedColdStartGoal.set(storage, { ...prev, ...patch });
}

function clearColdStartPending(storage, field) {
  if (!isKeyableColdStartStorage(storage)) return;
  const prev = unsavedColdStartGoal.get(storage);
  if (!prev) return;
  const next = { ...prev };
  delete next[field];
  if (next.seen === undefined && next.optionsVersion === undefined) {
    unsavedColdStartGoal.delete(storage);
  } else {
    unsavedColdStartGoal.set(storage, next);
  }
}

function storedColdStartSeen(storage) {
  return storage.getItem(COLD_START_GOAL_SEEN_KEY) === '1';
}

function storedColdStartOptionsVersion(storage) {
  const raw = storage.getItem(COLD_START_GOAL_OPTIONS_SEEN_KEY);
  if (raw == null || raw === '') return 0;
  const parsed = Number.parseInt(String(raw), 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function hasSeenColdStartGoalCard(storage) {
  if (!storage?.getItem) return false;
  const pending = coldStartPending(storage);
  try {
    const seen = storedColdStartSeen(storage);
    if (seen) {
      clearColdStartPending(storage, 'seen');
      return true;
    }
    return pending?.seen === true;
  } catch {
    if (pending?.seen === true) return true;
    return false;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {void}
 */
export function markColdStartGoalSeen(storage) {
  if (!storage?.setItem) return;
  let persisted = false;
  try {
    storage.setItem(COLD_START_GOAL_SEEN_KEY, '1');
    try {
      persisted = storedColdStartSeen(storage);
    } catch {
      persisted = false;
    }
  } catch {
    persisted = false;
  }
  if (persisted) clearColdStartPending(storage, 'seen');
  // quota / private mode: remember the flag for this session
  else setColdStartPending(storage, { seen: true });
  markColdStartGoalOptionsVersionSeen(storage);
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {number}
 */
export function getSeenColdStartGoalOptionsVersion(storage) {
  if (!storage?.getItem) return 0;
  const pending = coldStartPending(storage);
  const unsaved = pending?.optionsVersion;
  try {
    const stored = storedColdStartOptionsVersion(storage);
    if (unsaved !== undefined) {
      if (stored >= unsaved) {
        clearColdStartPending(storage, 'optionsVersion');
        return stored;
      }
      return unsaved;
    }
    return stored;
  } catch {
    return unsaved !== undefined ? unsaved : 0;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {number} [version]
 * @returns {void}
 */
export function markColdStartGoalOptionsVersionSeen(
  storage,
  version = COLD_START_GOAL_OPTIONS_VERSION
) {
  if (!storage?.setItem) return;
  const parsedVersion = Number.parseInt(String(version), 10);
  if (!Number.isFinite(parsedVersion) || parsedVersion < 0) return;
  const payload = String(parsedVersion);
  let persisted = false;
  try {
    storage.setItem(COLD_START_GOAL_OPTIONS_SEEN_KEY, payload);
    try {
      persisted = storage.getItem(COLD_START_GOAL_OPTIONS_SEEN_KEY) === payload;
    } catch {
      persisted = false;
    }
  } catch {
    persisted = false;
  }
  if (!isKeyableColdStartStorage(storage)) return;
  if (persisted) {
    clearColdStartPending(storage, 'optionsVersion');
    return;
  }
  // quota / private mode: remember the highest unsaved version for this session
  const v = Number.parseInt(payload, 10);
  if (!Number.isFinite(v) || v < 0) return;
  const prev = coldStartPending(storage)?.optionsVersion;
  setColdStartPending(storage, {
    optionsVersion: prev !== undefined ? Math.max(prev, v) : v
  });
}

/**
 * One-time: users who saw the card before options-version shipped already
 * saw v1 choices — do not show a false-positive refresh banner on deploy.
 * @param {Storage | null | undefined} storage
 * @returns {void}
 */
export function migrateColdStartGoalOptionsSeen(storage) {
  if (!hasSeenColdStartGoalCard(storage)) return;
  if (!storage?.getItem) return;
  try {
    if (storage.getItem(COLD_START_GOAL_OPTIONS_SEEN_KEY) != null) return;
    markColdStartGoalOptionsVersionSeen(
      storage,
      COLD_START_GOAL_OPTIONS_VERSION_BEFORE_T76
    );
  } catch {
    // ignore
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {boolean}
 */
export function shouldOfferColdStartGoalOptionsRefresh(storage) {
  if (!hasSeenColdStartGoalCard(storage)) return false;
  return (
    getSeenColdStartGoalOptionsVersion(storage) <
    COLD_START_GOAL_OPTIONS_VERSION
  );
}

/**
 * First-run card offer: product shell Idle, not yet seen.
 * @param {Storage | null | undefined} storage
 * @returns {boolean}
 */
export function shouldOfferColdStartGoalCard(storage) {
  return !hasSeenColdStartGoalCard(storage);
}

/**
 * Record the orientation choice: mirrored to sessionStorage (this tab) and,
 * when a localStorage is given, persisted so it survives refresh / next day.
 * Invalid choices are ignored and never overwrite a stored choice.
 *
 * @param {Storage | null | undefined} sessionStorage
 * @param {ColdStartGoalChoice} choice
 * @param {Storage | null | undefined} [localStorage] persistent store (optional)
 * @returns {void}
 */
export function setColdStartGoalSessionChoice(sessionStorage, choice, localStorage) {
  if (!COLD_START_GOAL_ALL_CHOICES.includes(choice)) return;
  if (sessionStorage?.setItem) {
    try {
      sessionStorage.setItem(COLD_START_GOAL_SESSION_KEY, choice);
    } catch {
      // ignore
    }
  }
  if (localStorage?.setItem) {
    try {
      localStorage.setItem(COLD_START_GOAL_CHOICE_LOCAL_KEY, choice);
    } catch {
      // quota / private mode: session mirror still holds the choice for this tab
    }
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} key
 * @returns {{ ok: boolean, raw: string | null }}
 */
function safeReadChoiceRaw(storage, key) {
  if (!storage?.getItem) return { ok: false, raw: null };
  try {
    const raw = storage.getItem(key);
    return { ok: true, raw: typeof raw === 'string' ? raw : null };
  } catch {
    return { ok: false, raw: null };
  }
}

function safeRemoveChoice(storage, key) {
  try {
    storage?.removeItem?.(key);
  } catch {
    // ignore
  }
}

/**
 * Read the orientation choice.
 *
 * Without `localStorage` (legacy call shape): session-only read, unchanged.
 * With `localStorage`:
 * 1. a valid persisted local choice wins (a stale session value never overwrites it);
 * 2. otherwise a valid legacy session value is returned and migrated into localStorage;
 * 3. legacy `focus` / `calm` and corrupt values are dropped and read as null.
 * Never throws.
 *
 * @param {Storage | null | undefined} sessionStorage
 * @param {Storage | null | undefined} [localStorage]
 * @returns {ColdStartGoalChoice | null}
 */
export function getColdStartGoalSessionChoice(sessionStorage, localStorage) {
  const session = safeReadChoiceRaw(sessionStorage, COLD_START_GOAL_SESSION_KEY);
  const sessionValid = COLD_START_GOAL_ALL_CHOICES.includes(session.raw);
  if (session.ok && COLD_START_GOAL_LEGACY_CHOICES.includes(session.raw)) {
    safeRemoveChoice(sessionStorage, COLD_START_GOAL_SESSION_KEY);
  }

  if (!localStorage?.getItem) {
    return sessionValid ? session.raw : null;
  }

  const local = safeReadChoiceRaw(localStorage, COLD_START_GOAL_CHOICE_LOCAL_KEY);
  if (local.ok && COLD_START_GOAL_ALL_CHOICES.includes(local.raw)) {
    return local.raw;
  }
  if (
    local.ok &&
    local.raw != null &&
    local.raw !== '' &&
    !sessionValid
  ) {
    // corrupt / legacy local value with nothing valid to migrate: drop it
    safeRemoveChoice(localStorage, COLD_START_GOAL_CHOICE_LOCAL_KEY);
  }
  if (!sessionValid) return null;
  if (local.ok && localStorage?.setItem) {
    // migrate legacy session-only choice (also replaces a corrupt local value)
    try {
      localStorage.setItem(COLD_START_GOAL_CHOICE_LOCAL_KEY, session.raw);
    } catch {
      // ignore: still return the session value for this read
    }
  }
  return session.raw;
}

/**
 * Remember that the sitting which just started came from the orientation card.
 * @param {Storage | null | undefined} sessionStorage
 * @returns {void}
 */
export function markColdStartDirectSitPending(sessionStorage) {
  if (!sessionStorage?.setItem) return;
  try {
    sessionStorage.setItem(COLD_START_DIRECT_SIT_PENDING_KEY, '1');
  } catch {
    // ignore
  }
}

/**
 * One lifetime toast after a direct-sit started from the orientation card.
 * @param {Storage | null | undefined} storage
 * @param {Storage | null | undefined} sessionStorage
 * @returns {boolean}
 */
export function consumeColdStartDirectSitHint(storage, sessionStorage) {
  let pending = false;
  try {
    pending = sessionStorage?.getItem?.(COLD_START_DIRECT_SIT_PENDING_KEY) === '1';
  } catch {
    pending = false;
  }
  if (!pending) return false;
  try {
    sessionStorage.removeItem(COLD_START_DIRECT_SIT_PENDING_KEY);
  } catch {
    // ignore
  }
  if (isKeyableColdStartStorage(storage) && unsavedDirectSitHintShown.has(storage)) {
    return false;
  }
  try {
    if (storage?.getItem?.(COLD_START_DIRECT_SIT_HINT_KEY) === '1') return false;
  } catch {
    return false;
  }
  let persisted = false;
  try {
    storage?.setItem?.(COLD_START_DIRECT_SIT_HINT_KEY, '1');
    try {
      persisted = storage?.getItem?.(COLD_START_DIRECT_SIT_HINT_KEY) === '1';
    } catch {
      persisted = false;
    }
  } catch {
    persisted = false;
  }
  if (!persisted && isKeyableColdStartStorage(storage)) {
    unsavedDirectSitHintShown.add(storage);
  }
  return true;
}

/**
 * Primary level choice resolution (Brief v1.2 §5):
 * - 'browse' closes directly to home without a submenu.
 * - D1–D5 open their in-place secondary menu (never navigate directly at level 1).
 * - Legacy focus/calm and unknown values return null.
 *
 * @param {string} choice
 * @returns {
 *   | { type: 'submenu', direction: 'study-work' | 'breath' | 'mindfulness' | 'confide' | 'growth-journey' }
 *   | { type: 'browse' }
 *   | null
 * }
 */
export function resolveColdStartGoalAction(choice) {
  switch (choice) {
    case 'study-work':
    case 'breath':
    case 'mindfulness':
    case 'confide':
    case COLD_START_GOAL_D5_CHOICE:
      return { type: 'submenu', direction: choice };
    case 'browse':
      return { type: 'browse' };
    default:
      return null;
  }
}

/**
 * Resolve a secondary menu item id to its existing product surface action.
 * Respects Electron-only boundaries (e.g. Confide / desktop shortcuts).
 *
 * @param {string} itemId
 * @param {{ isElectron?: boolean }} [options]
 */
export function resolveColdStartGoalSecondaryAction(itemId, options = {}) {
  const isElectron = options?.isElectron !== false;
  for (const menu of Object.values(COLD_START_GOAL_SECONDARY_MENUS)) {
    if (menu.electronOnly && !isElectron) continue;
    for (const item of menu.items) {
      if (item.id !== itemId) continue;
      if (item.electronOnly && !isElectron) return null;
      return item.action;
    }
  }
  return null;
}
