/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t } from '../locales/i18n.js';
import {
  IN_APP_NOTIFICATION_DEFAULT_ON,
  IN_APP_NOTIFICATION_EVENT_IDS
} from './inAppNotificationCatalog.js';
import { normalizeInAppNotificationState } from './inAppNotificationState.js';
import { companionRhythmLabelKey } from './growthJourneyHomeLine.js';
import {
  companionRhythmMilestoneFromStageFloor,
  laterCompanionRhythmMilestone,
  normalizeCompanionRhythmMilestone
} from './growthJourneyStage.js';

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 * @param {string | null} previousStage
 * @param {string | null} nextStage
 */
export function wireGrowthStageNotification(service, previousStage, nextStage) {
  if (!service) return;
  const prev =
    normalizeCompanionRhythmMilestone(previousStage) ||
    companionRhythmMilestoneFromStageFloor(previousStage);
  const next =
    normalizeCompanionRhythmMilestone(nextStage) ||
    companionRhythmMilestoneFromStageFloor(nextStage);
  if (!next) return;
  const advanced =
    !prev ||
    (laterCompanionRhythmMilestone(prev, next) === next && prev !== next);
  if (!advanced) return;
  const stageLabel = t(companionRhythmLabelKey(next));
  service.enqueue('GROWTH-STAGE', {
    dedupeKey: `rhythm:${next}`,
    bodyParams: { stage: stageLabel }
  });
}

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 * @param {number[]} newBloomIndices
 */
export function wireLotusBloomNotification(service, newBloomIndices) {
  if (!service || !Array.isArray(newBloomIndices) || newBloomIndices.length === 0) {
    return;
  }
  const day = new Date().toISOString().slice(0, 10);
  service.enqueue('LOTUS-BLOOM', {
    dedupeKey: `lotus:${day}`,
    bodyParams: { count: String(newBloomIndices.length) }
  });
}

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 * @param {string} memoryKey
 */
export function wireJourneyMemoryNotification(service, memoryKey) {
  if (!service || !memoryKey) return;
  service.enqueue('JOURNEY-MEMORY', { dedupeKey: `memory:${memoryKey}` });
}

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 */
export function wireBreathMicroNotification(service) {
  if (!service) return;
  const week = isoWeekKey(new Date());
  service.enqueue('BREATH-MICRO', { dedupeKey: `week:${week}` });
}

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 * @param {string} lessonId
 */
export function wireGuidedMedNewNotification(service, lessonId) {
  if (!service || !lessonId) return;
  service.enqueue('GUIDED-MED-NEW', { dedupeKey: `lesson:${lessonId}` });
}

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 */
export function wireInnerMirrorNotification(service) {
  if (!service) return;
  service.enqueue('INNER-MIRROR', { dedupeKey: 'mirror:leave' });
}

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 * @param {string} sealId
 */
export function wireSealUnlockNotification(service, sealId) {
  if (!service) return;
  const day = new Date().toISOString().slice(0, 10);
  service.enqueue('SEAL-UNLOCK', {
    dedupeKey: `seal:${day}`,
    bodyParams: { seal: sealId }
  });
}

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 * @param {string} version
 */
export function wireProductReleaseNotification(service, version) {
  if (!service || !version) return;
  service.enqueue('PRODUCT-RELEASE', {
    dedupeKey: `version:${version}`,
    bodyParams: { version }
  });
}

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 * @param {string} noteId
 * @param {{ important?: boolean, bodyParams?: Record<string, string> }} [opts]
 * @returns {import('./inAppNotificationStore.js').InAppNotificationItem | null}
 */
export function wireSystemMaintNotification(service, noteId, opts = {}) {
  if (!service || !noteId) return null;
  return service.enqueue('SYSTEM-MAINT', {
    dedupeKey: `maint:${noteId}`,
    important: Boolean(opts.important),
    bodyParams: opts.bodyParams
  });
}

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 * @param {string} digestId
 */
export function wireNewsletterDigestNotification(service, digestId, bodyParams) {
  if (!service || !digestId) return null;
  return service.enqueue('NEWSLETTER-DIGEST', {
    dedupeKey: `digest:${digestId}`,
    bodyParams
  });
}

/**
 * Count inbox rows that appear only on the cloud snapshot (by id).
 * @param {unknown} localBefore
 * @param {unknown} cloudVal
 * @returns {number}
 */
export function countInboxItemsImportedFromCloud(localBefore, cloudVal) {
  const local = normalizeInAppNotificationState(localBefore);
  const cloud = normalizeInAppNotificationState(cloudVal);
  const localIds = new Set(local.items.map((row) => row.id));
  let n = 0;
  for (const item of cloud.items) {
    if (item.id && !localIds.has(item.id)) n += 1;
  }
  return n;
}

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 * @param {number} importedCount
 * @param {Date} [now]
 */
export function wireBackupInboxSyncNotification(service, importedCount, now = new Date()) {
  if (!service || !importedCount || importedCount < 1) return;
  const dayKey = now.toISOString().slice(0, 10);
  service.enqueue('BACKUP-INBOX-SYNC', { dedupeKey: `inbox-sync:${dayKey}` });
}

export function wireEmailRestoreNotification(service) {
  if (!service) return;
  const stamp = new Date().toISOString();
  service.enqueue('EMAIL-RESTORE', { dedupeKey: `restore:${stamp}` });
}

/**
 * @param {Date} date
 * @returns {string}
 */
function isoWeekKey(date) {
  const d = new Date(date.getTime());
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const week1 = new Date(d.getFullYear(), 0, 4);
  const week =
    1 +
    Math.round(
      ((d.getTime() - week1.getTime()) / 86400000 -
        3 +
        ((week1.getDay() + 6) % 7)) /
        7
    );
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function listDefaultOnEventIdsForPrefs() {
  return IN_APP_NOTIFICATION_EVENT_IDS.filter((id) =>
    IN_APP_NOTIFICATION_DEFAULT_ON.has(id)
  );
}

/**
 * Brief forbids STREAK in the inbox; Come Back + non-streak milestones may notify.
 * @param {{ kind?: string, id?: string } | null | undefined} memory
 * @returns {boolean}
 */
export function isNotifiableJourneyMemory(memory) {
  if (!memory || typeof memory !== 'object') return false;
  if (memory.kind === 'come-back') return true;
  if (memory.kind !== 'milestone') return false;
  const id = typeof memory.id === 'string' ? memory.id : '';
  if (!id || id.startsWith('streak-')) return false;
  return true;
}

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 * @param {Array<{ kind?: string, id?: string, at?: string, dateKey?: string }>} memories
 */
export function wireJourneyMemoriesFromSync(service, memories) {
  if (!service || !Array.isArray(memories)) return;
  for (const memory of memories) {
    if (!isNotifiableJourneyMemory(memory)) continue;
    const key =
      memory.kind === 'come-back'
        ? `come-back:${memory.dateKey || memory.at || 'date'}`
        : `milestone:${memory.id}`;
    wireJourneyMemoryNotification(service, key);
  }
}

/**
 * @param {{ nextEntry?: { id?: string }, nextCase?: { id?: string }, unlocked?: boolean } | null | undefined} snap
 * @returns {string | null}
 */
function sealPendingId(snap) {
  if (!snap) return null;
  const fromEntry = snap.nextEntry?.id;
  if (typeof fromEntry === 'string' && fromEntry) return fromEntry;
  const fromCase = snap.nextCase?.id;
  if (typeof fromCase === 'string' && fromCase) return fromCase;
  return null;
}

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 * @param {{ nextEntry?: { id?: string }, nextCase?: { id?: string }, unlocked?: boolean } | null | undefined} before
 * @param {{ nextEntry?: { id?: string }, nextCase?: { id?: string }, unlocked?: boolean } | null | undefined} after
 */
export function wireSealUnlockIfCrossed(service, before, after) {
  if (!service || !after) return;
  const afterId = sealPendingId(after);
  const beforeId = sealPendingId(before);
  const unlockedFlip = before?.unlocked === false && after.unlocked === true;
  const pendingChanged = Boolean(afterId) && afterId !== beforeId;
  if (!unlockedFlip && !pendingChanged) return;
  wireSealUnlockNotification(service, afterId || 'seal');
}