/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Supreme Keepsake (#26) — highest achievement keepsake.
 *
 * Rule (Armstrong 2026-12-27): earned when cumulative real practice minutes
 * (lotus pond lifetime minutes) reach `10800` (180 hours) AND the long-term
 * companion stage shown on the growth journey is `integrated`.
 * Never tied to consecutive streak days.
 *
 * Silver counterpart (`supreme_silver`): the silver tier of the same supreme
 * pair, shown as the ladder step beside gold. It is presented (not awarded)
 * once the companion stage is `integrated`, before the 10,800-minute gold
 * keepsake. Purely derived: no new storage key, no change to existing
 * practice imprint / sanctuary badge awards.
 */

import { resolvePracticeAggregateFromStorage } from './practiceAggregate.js';
import {
  displayGrowthJourneyStage,
  readGrowthJourneyStageFloor,
  stageForEligibleMinutes
} from './growthJourneyStage.js';

export const SUPREME_KEEPSAKE_MIN_MINUTES = 10800;

export const SUPREME_KEEPSAKE_REQUIRED_STAGE = 'integrated';

export const SUPREME_KEEPSAKE_GOLD_ID = 'supreme_gold';
export const SUPREME_KEEPSAKE_SILVER_ID = 'supreme_silver';

export const SUPREME_KEEPSAKE_PUBLIC_DIR = '/ui/support/yin-badges';

export const SUPREME_KEEPSAKE_ASSETS = Object.freeze({
  gold: `${SUPREME_KEEPSAKE_PUBLIC_DIR}/yin-medallion-supreme-gold.png`,
  silver: `${SUPREME_KEEPSAKE_PUBLIC_DIR}/yin-medallion-supreme-silver.png`
});

export const SUPREME_KEEPSAKE_COPY_KEYS = Object.freeze({
  sectionTitle: 'SUPREME_KEEPSAKE_SECTION_TITLE',
  goldName: 'SUPREME_KEEPSAKE_GOLD_NAME',
  silverName: 'SUPREME_KEEPSAKE_SILVER_NAME',
  goldEarned: 'SUPREME_KEEPSAKE_GOLD_EARNED',
  goldNotYet: 'SUPREME_KEEPSAKE_GOLD_NOT_YET',
  silverReached: 'SUPREME_KEEPSAKE_SILVER_REACHED',
  silverNotYet: 'SUPREME_KEEPSAKE_SILVER_NOT_YET',
  progress: 'SUPREME_KEEPSAKE_PROGRESS',
  stageNeeded: 'SUPREME_KEEPSAKE_STAGE_NEEDED'
});

/**
 * @param {unknown} value
 * @returns {number}
 */
function safeMinutes(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Pure evaluation. `streakDays` is accepted for call-site convenience and
 * deliberately ignored. Never throws.
 *
 * @param {{
 *   totalPracticeMinutes?: unknown,
 *   companionStage?: unknown,
 *   streakDays?: unknown
 * }} [input]
 * @returns {{
 *   goldEarned: boolean,
 *   silverPresented: boolean,
 *   minutesMet: boolean,
 *   stageMet: boolean,
 *   totalPracticeMinutes: number,
 *   companionStage: string | null,
 *   minutesRemaining: number,
 *   progressRatio: number,
 *   goldId: string,
 *   silverId: string,
 *   goldSrc: string,
 *   silverSrc: string
 * }}
 */
export function evaluateSupremeKeepsake(input = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const totalPracticeMinutes = safeMinutes(src.totalPracticeMinutes);
  const companionStage =
    typeof src.companionStage === 'string' ? src.companionStage : null;
  const minutesMet = totalPracticeMinutes >= SUPREME_KEEPSAKE_MIN_MINUTES;
  const stageMet = companionStage === SUPREME_KEEPSAKE_REQUIRED_STAGE;
  return {
    goldEarned: minutesMet && stageMet,
    silverPresented: stageMet,
    minutesMet,
    stageMet,
    totalPracticeMinutes,
    companionStage,
    minutesRemaining: Math.max(
      0,
      SUPREME_KEEPSAKE_MIN_MINUTES - totalPracticeMinutes
    ),
    progressRatio: Math.min(
      1,
      totalPracticeMinutes / SUPREME_KEEPSAKE_MIN_MINUTES
    ),
    goldId: SUPREME_KEEPSAKE_GOLD_ID,
    silverId: SUPREME_KEEPSAKE_SILVER_ID,
    goldSrc: SUPREME_KEEPSAKE_ASSETS.gold,
    silverSrc: SUPREME_KEEPSAKE_ASSETS.silver
  };
}

/**
 * Long-term companion stage as shown on the growth journey:
 * later of the stage computed from score-eligible minutes and the stored floor.
 * Not the user-chosen "Your Focus" preference.
 *
 * @param {Storage | null | undefined} storage
 * @param {number} scoreEligibleLifetimeMinutes
 * @returns {string}
 */
export function resolveSupremeKeepsakeCompanionStage(
  storage,
  scoreEligibleLifetimeMinutes
) {
  let floor = null;
  try {
    floor = readGrowthJourneyStageFloor(storage);
  } catch {
    floor = null;
  }
  return displayGrowthJourneyStage(
    stageForEligibleMinutes(scoreEligibleLifetimeMinutes),
    floor
  );
}

/**
 * Read-only derivation from local storage. Never writes, never throws.
 *
 * @param {Storage | null | undefined} storage
 * @returns {ReturnType<typeof evaluateSupremeKeepsake>}
 */
export function resolveSupremeKeepsake(storage) {
  let lifetimeMinutes = 0;
  let eligibleMinutes = 0;
  try {
    const aggregate = resolvePracticeAggregateFromStorage(storage ?? null);
    lifetimeMinutes = aggregate.lifetimeMinutes;
    eligibleMinutes = aggregate.scoreEligibleLifetimeMinutes;
  } catch {
    lifetimeMinutes = 0;
    eligibleMinutes = 0;
  }
  const companionStage = resolveSupremeKeepsakeCompanionStage(
    storage ?? null,
    eligibleMinutes
  );
  return evaluateSupremeKeepsake({
    totalPracticeMinutes: lifetimeMinutes,
    companionStage
  });
}
