/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T145-K1 — Inner Capability fixed catalog.
 *
 * Five capabilities, named only. No XP, score, level, progress, percent,
 * points, streak or badge: a capability is something the user recognises in
 * their own words, never a number the app awards.
 *
 * Each capability gently echoes one existing Growth Journey stage
 * (Begin → Notice → Practice → Steady → Integrated). The echo is context for
 * wording only; it never unlocks, gates or measures anything.
 */

import { GROWTH_JOURNEY_STAGES } from '../growthJourneyStage.js';

export const INNER_CAPABILITY_IDS = Object.freeze([
  'awareness',
  'emotional_balance',
  'mental_clarity',
  'self_regulation',
  'presence'
]);

const NAMES = Object.freeze({
  awareness: 'Awareness',
  emotional_balance: 'Emotional Balance',
  mental_clarity: 'Mental Clarity',
  self_regulation: 'Self-Regulation',
  presence: 'Presence'
});

/**
 * @typedef {{ id: string, name: string, stageEcho: string }} InnerCapability
 */

/** @type {readonly InnerCapability[]} */
export const INNER_CAPABILITY_CATALOG = Object.freeze(
  INNER_CAPABILITY_IDS.map((id, index) =>
    Object.freeze({
      id,
      name: NAMES[id],
      stageEcho: GROWTH_JOURNEY_STAGES[index]
    })
  )
);

/**
 * @param {unknown} id
 * @returns {boolean}
 */
export function isInnerCapabilityId(id) {
  return typeof id === 'string' && INNER_CAPABILITY_IDS.includes(id);
}

/**
 * @param {unknown} id
 * @returns {InnerCapability | null}
 */
export function getInnerCapability(id) {
  return INNER_CAPABILITY_CATALOG.find((row) => row.id === id) ?? null;
}
