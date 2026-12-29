/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Confide to Yin · route ids (classify output).
 * `safety_redirect` is NOT an emotion bucket — priority layer only.
 */

export const CONFIDE_ROUTE = Object.freeze({
  SAFETY_REDIRECT: 'safety_redirect',
  /** Mid-tier care (CR-46); placeholder copy until professional review. */
  SAFETY_CARE: 'safety_care',
  AGGRESSION_TOWARD_OTHERS: 'aggression_toward_others',
  ANXIOUS: 'anxious',
  TIRED: 'tired',
  LONELY: 'lonely',
  STUCK: 'stuck',
  SAD: 'sad',
  SCATTERED: 'scattered',
  FALLBACK: 'fallback',
  /** T36: kana after safety — static not-yet-open; not mood / generate. */
  LANGUAGE_NOT_YET_OPEN: 'language_not_yet_open'
});

/**
 * Reply route id the local-AI branch stamps on a generated reply
 * (`ConfideToYinUI._showReply`). Not a classify output, so it is not part of
 * `CONFIDE_ROUTE` — but consumers that switch on route id must still know it.
 */
export const CONFIDE_GENERATE_REPLY_ROUTE = 'generate';

/**
 * Speak-only Help Center redirect stamp (`ConfideToYinUI` `data-source`).
 * Not a classify output.
 */
export const CONFIDE_HELP_CENTER_REDIRECT_REPLY_ROUTE = 'help_center_redirect';

/** Emotion buckets only (excludes safety + fallback). */
export const CONFIDE_EMOTION_BUCKETS = Object.freeze([
  CONFIDE_ROUTE.ANXIOUS,
  CONFIDE_ROUTE.TIRED,
  CONFIDE_ROUTE.STUCK,
  CONFIDE_ROUTE.LONELY,
  CONFIDE_ROUTE.SAD,
  CONFIDE_ROUTE.SCATTERED
]);

/**
 * Explicit multi-hit priority (highest first). Not fuzzy scoring.
 * @type {readonly string[]}
 */
export const CONFIDE_EMOTION_PRIORITY = Object.freeze([
  CONFIDE_ROUTE.ANXIOUS,
  CONFIDE_ROUTE.STUCK,
  CONFIDE_ROUTE.LONELY,
  CONFIDE_ROUTE.SAD,
  CONFIDE_ROUTE.TIRED,
  CONFIDE_ROUTE.SCATTERED
]);
