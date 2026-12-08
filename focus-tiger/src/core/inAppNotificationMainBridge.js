/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  noteGrowthJourneyEligibleMinutes,
  readGrowthJourneyStageFloor
} from './growthJourneyStage.js';
import {
  wireGrowthStageNotification,
  wireLotusBloomNotification
} from './inAppNotificationWiring.js';

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null | undefined} service
 * @param {{ notePracticeMinutes: (n: number) => { newBloomIndices?: number[] }, store: { getScoreEligibleLifetimeMinutes: () => number } }} runtime
 * @param {number} durationMinutes
 * @param {Storage | null | undefined} storage
 * @param {(minutes: number) => { newBloomIndices?: number[] }} [notePracticeMinutesImpl]
 *   Pass the unwrapped pond `notePracticeMinutes` when the runtime method is patched.
 */
export function noteLotusPracticeMinutesWithNotifications(
  service,
  runtime,
  durationMinutes,
  storage,
  notePracticeMinutesImpl
) {
  const applyMinutes =
    typeof notePracticeMinutesImpl === 'function'
      ? notePracticeMinutesImpl
      : (mins) => runtime.notePracticeMinutes(mins);
  const prevStage = readGrowthJourneyStageFloor(storage ?? null);
  const result = applyMinutes(durationMinutes);
  wireLotusBloomNotification(service ?? null, result.newBloomIndices);
  const nextStage = noteGrowthJourneyEligibleMinutes(
    storage ?? null,
    runtime.store.getScoreEligibleLifetimeMinutes()
  );
  wireGrowthStageNotification(service ?? null, prevStage, nextStage);
  return result;
}