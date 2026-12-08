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
 */
export function noteLotusPracticeMinutesWithNotifications(
  service,
  runtime,
  durationMinutes,
  storage
) {
  const prevStage = readGrowthJourneyStageFloor(storage ?? null);
  const result = runtime.notePracticeMinutes(durationMinutes);
  wireLotusBloomNotification(service ?? null, result.newBloomIndices);
  const nextStage = noteGrowthJourneyEligibleMinutes(
    storage ?? null,
    runtime.store.getScoreEligibleLifetimeMinutes()
  );
  wireGrowthStageNotification(service ?? null, prevStage, nextStage);
  return result;
}