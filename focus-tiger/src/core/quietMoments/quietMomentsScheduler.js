/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #32-K1a — quiet moment evaluator. Returns metadata only; never delivers notifications itself.
 */
import { getLocalDateKey } from '../../utils/localDate.js';
import { ReminderQuotaManager } from '../ReminderQuotaManager.js';
import { isOfficeGlobalMuteEnabled } from '../yinSpeaksWithYouPreference.js';
import {
  QUIET_MOMENTS_CATALOG,
  QUIET_MOMENT_IDS,
  QUIET_MOMENT_BOUNDARIES,
  IDLE_RESET_SECONDS,
  cloneQuietMoments,
  deepFreeze,
  isPlainObject,
  isQuietMomentId,
  matchQuietMomentWindow,
  matchesQuietMomentDay,
  toQuietMomentDate
} from './quietMomentsCatalog.js';
import { createQuietMomentsStore, normalizeQuietHours } from './quietMomentsStore.js';

/**
 * Read T139 from an explicitly supplied storage object.
 * @param {Storage | null} storage
 */
export function readQuietMomentsGlobalMute(storage) {
  if (storage === undefined) throw new TypeError('quiet_moments_mute_storage_required');
  return isOfficeGlobalMuteEnabled(storage);
}

/** @param {any} value */
function validQuotaState(value) {
  return isPlainObject(value) &&
    typeof value.dateKey === 'string' &&
    Number.isInteger(value.count) &&
    value.count >= 0;
}

/**
 * Mirror the shared quota's read rules without its lazy day-rollover write.
 * @param {any} manager
 */
function peekSharedQuota(manager) {
  let current;
  try {
    current = manager.now();
  } catch {
    current = new Date();
  }
  const today = getLocalDateKey(current);
  let state = manager._memoryState;
  if (manager.storage && !manager._persistDirty) {
    try {
      const parsed = JSON.parse(manager.storage.getItem(manager.storageKey) ?? 'null');
      if (validQuotaState(parsed)) state = parsed;
    } catch {
      // Use the manager's in-memory fallback.
    }
  }
  const used = state?.dateKey === today ? state.count : 0;
  return Math.max(0, manager.dailyLimit - used);
}

/**
 * @typedef {{ allowed: boolean, reason: string | null, remaining: number | null }} QuietMomentsQuota
 */

/**
 * Read-only quota check. The integration layer consumes quota only when it displays a trigger.
 * @param {any} [quota]
 * @returns {QuietMomentsQuota}
 */
export function checkQuietMomentsQuota(quota) {
  if (quota == null) return { allowed: true, reason: null, remaining: null };
  try {
    /** @type {any} */
    let result;
    if (quota instanceof ReminderQuotaManager) {
      result = peekSharedQuota(quota);
    } else if (typeof quota === 'function') {
      result = quota();
    } else if (typeof quota.getRemaining === 'function') {
      result = quota.getRemaining();
    } else if (typeof quota.canDeliver === 'function') {
      result = quota.canDeliver();
    } else {
      throw new Error('unsupported_quota_probe');
    }

    if (typeof result === 'number') {
      if (!Number.isFinite(result)) throw new Error('invalid_quota');
      return {
        allowed: result > 0,
        reason: result > 0 ? null : 'quota_exhausted',
        remaining: Math.max(0, result)
      };
    }
    if (typeof result === 'boolean') {
      return { allowed: result, reason: result ? null : 'quota_exhausted', remaining: null };
    }
    if (isPlainObject(result) && typeof result.allowed === 'boolean') {
      if (result.allowed) {
        return {
          allowed: true,
          reason: null,
          remaining: typeof result.remaining === 'number' ? result.remaining : null
        };
      }
      const reason = result.reason === 'dnd' || result.reason === 'global_mute'
        ? result.reason
        : result.reason === 'quota_blocked'
          ? 'quota_blocked'
          : 'quota_exhausted';
      return { allowed: false, reason, remaining: 0 };
    }
    throw new Error('invalid_quota');
  } catch {
    return { allowed: false, reason: 'quota_unavailable', remaining: null };
  }
}

/** @param {unknown} value @returns {value is number} */
function validIdle(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * Advance the continuous-use counter from a read-only idle-seconds sample.
 * @param {{activeSeconds: number, lastSampleAt: number | null, notified: boolean}} activity
 * @param {number} idleSeconds
 * @param {Date} date
 */
export function advanceQuietMomentsActivity(activity, idleSeconds, date) {
  const next = { ...activity };
  const now = date.getTime();
  if (!validIdle(idleSeconds)) return next;
  if (idleSeconds >= IDLE_RESET_SECONDS) {
    return { activeSeconds: 0, lastSampleAt: now, notified: false };
  }
  if (next.lastSampleAt !== null) {
    const elapsed = (now - next.lastSampleAt) / 1000;
    if (elapsed > 0) next.activeSeconds += elapsed;
  }
  next.lastSampleAt = now;
  return next;
}

/** @param {any} value */
function resolveFlag(value) {
  return typeof value === 'function' ? value() : value;
}

/**
 * @param {{
 *   storage?: import('./quietMomentsStore.js').QuietMomentsStorageAdapter | null,
 *   store?: ReturnType<typeof createQuietMomentsStore>,
 *   now?: () => Date | number | string,
 *   quotaManager?: any,
 *   quotaProbe?: any,
 *   getDndState?: () => boolean,
 *   getGlobalMute?: () => boolean
 * }} [options]
 */
export function createQuietMomentsScheduler(options = {}) {
  const store = options.store ?? createQuietMomentsStore(options.storage);
  const clock = options.now ?? (() => new Date());
  const quota = options.quotaProbe ?? options.quotaManager ?? null;

  /** @param {any} context */
  function dateFor(context) {
    return toQuietMomentDate(context.now !== undefined ? context.now : clock());
  }

  /** @param {any} state @param {Date} date @param {any} context @returns {string | null} */
  function suppression(state, date, context) {
    try {
      if (
        resolveFlag(context.isDndActive) === true ||
        (options.getDndState && options.getDndState() === true)
      ) return 'dnd';
      if (state.quietHours && matchQuietMomentWindow(date, state.quietHours)) return 'dnd';
      const quietHours = normalizeQuietHours(context.quietHours);
      if (quietHours && matchQuietMomentWindow(date, quietHours)) return 'dnd';
    } catch {
      return 'dnd';
    }
    try {
      if (
        resolveFlag(context.isGlobalMuted) === true ||
        resolveFlag(context.officeGlobalMute) === true ||
        (options.getGlobalMute && options.getGlobalMute() === true)
      ) return 'global_mute';
    } catch {
      return 'global_mute';
    }
    return null;
  }

  /**
   * Sample only when the caller supplies idleSeconds from the desktop idle reader.
   * No timers are started here.
   * @param {{idleSeconds: number, now?: Date | number | string}} input
   */
  function sampleActivity(input) {
    if (!isPlainObject(input) || !validIdle(input.idleSeconds)) {
      throw new TypeError('quiet_moments_invalid_idle_seconds');
    }
    const date = dateFor(input);
    const result = store.update((/** @type {any} */ draft) => {
      draft.activity = advanceQuietMomentsActivity(draft.activity, input.idleSeconds, date);
    });
    return { ...result.state.activity, persisted: result.persisted };
  }

  /** Call after a desktop suspend/resume boundary detected by the integration layer. */
  function resetActivity() {
    return store.update((/** @type {any} */ draft) => {
      draft.activity = { activeSeconds: 0, lastSampleAt: null, notified: false };
    });
  }

  /**
   * @param {{
   *   now?: Date | number | string,
   *   idleSeconds?: number,
   *   meetingEnded?: boolean,
   *   isDndActive?: boolean | (() => boolean),
   *   quietHours?: {start: string, end: string} | null,
   *   isGlobalMuted?: boolean | (() => boolean),
   *   officeGlobalMute?: boolean | (() => boolean),
   *   momentId?: string,
   *   commit?: boolean
   * }} [context]
   */
  function evaluate(context = {}) {
    if (!isPlainObject(context)) throw new TypeError('quiet_moments_invalid_context');
    if (context.momentId !== undefined && !isQuietMomentId(context.momentId)) {
      throw new TypeError('quiet_moments_unknown_moment');
    }
    const date = dateFor(context);
    const state = store.getState();
    const before = JSON.stringify(state);

    if (context.idleSeconds !== undefined) {
      if (validIdle(context.idleSeconds)) {
        state.activity = advanceQuietMomentsActivity(state.activity, context.idleSeconds, date);
      }
    }

    const today = getLocalDateKey(date);
    const globalSuppression = suppression(state, date, context);
    /** @type {QuietMomentsQuota | null} */
    let quotaResult = null;
    /** @type {any[]} */
    const triggers = [];
    /** @type {{momentId: string, reason: string}[]} */
    const suppressed = [];

    // A caller-provided meeting event is timely, so it takes priority over scheduled moments.
    const ordered = context.meetingEnded === true
      ? ['afterMeeting', ...QUIET_MOMENT_IDS.filter((id) => id !== 'afterMeeting')]
      : QUIET_MOMENT_IDS;

    for (const id of ordered) {
      if (context.momentId !== undefined && context.momentId !== id) continue;
      const def = QUIET_MOMENTS_CATALOG[id];
      const pref = state.moments[id];
      /** @param {string} reason */
      const skip = (reason) => { suppressed.push({ momentId: id, reason }); };

      if (!state.enabled || !pref.enabled) { skip('disabled'); continue; }

      let occurrence = today;
      let scheduleDate = date;
      if (pref.time !== null && pref.endTime !== null) {
        const match = matchQuietMomentWindow(date, { start: pref.time, end: pref.endTime });
        if (!match) { skip('not_due'); continue; }
        occurrence = `${match.dateKey}T${pref.time}-${pref.endTime}`;
        scheduleDate = match.startDate;
      }
      if (!matchesQuietMomentDay(scheduleDate, pref.days)) { skip('not_due'); continue; }

      if (def.trigger === 'meeting' && context.meetingEnded !== true) {
        skip('not_due');
        continue;
      }
      if (def.trigger === 'continuous') {
        if (context.idleSeconds !== undefined && !validIdle(context.idleSeconds)) {
          skip('invalid_idle_seconds');
          continue;
        }
        if (validIdle(context.idleSeconds) && /** @type {number} */ (context.idleSeconds) >= IDLE_RESET_SECONDS) {
          skip('not_due');
          continue;
        }
        if (state.activity.activeSeconds < state.longStretchThresholdMinutes * 60) {
          skip('not_due');
          continue;
        }
        if (state.activity.notified) {
          skip('already_triggered');
          continue;
        }
      }

      const history = state.history[id];
      if (history) {
        if (
          (pref.dedup === 'daily' && history.dateKey === today) ||
          (pref.dedup === 'daily' && def.trigger === 'schedule' &&
            pref.time !== null && history.occurrenceKey === occurrence) ||
          (pref.dedup === 'window' && history.occurrenceKey === occurrence)
        ) {
          skip('already_triggered');
          continue;
        }
        if (
          pref.cooldownMinutes > 0 &&
          date.getTime() - history.lastTriggeredAt < pref.cooldownMinutes * 60 * 1000
        ) {
          skip('cooldown');
          continue;
        }
      }

      if (globalSuppression) { skip(globalSuppression); continue; }
      if (triggers.length > 0) { skip('deferred'); continue; }

      if (!quotaResult) quotaResult = checkQuietMomentsQuota(quota);
      if (!quotaResult.allowed) {
        skip(quotaResult.reason || 'quota_exhausted');
        continue;
      }

      /** @type {any} */
      const payload = {
        momentId: id,
        deliveryMode: pref.deliveryMode,
        ...QUIET_MOMENT_BOUNDARIES,
        i18nKeys: { ...def.i18nKeys },
        triggeredAt: date.getTime(),
        dateKey: today,
        occurrenceKey: occurrence
      };
      if (def.deepLinkUrl) payload.deepLinkUrl = def.deepLinkUrl;
      if (def.icsBridge) payload.icsBridge = cloneQuietMoments(def.icsBridge);
      if (def.shortcuts) payload.shortcuts = cloneQuietMoments(def.shortcuts);
      if (def.trigger === 'continuous') {
        payload.thresholdMinutes = state.longStretchThresholdMinutes;
        payload.activeSeconds = state.activity.activeSeconds;
        state.activity.notified = true;
      }
      triggers.push(payload);
      state.history[id] = {
        lastTriggeredAt: date.getTime(),
        dateKey: today,
        occurrenceKey: occurrence
      };
    }

    const commit = context.commit !== false;
    let persisted = true;
    if (commit && JSON.stringify(state) !== before) persisted = store.save(state);

    return deepFreeze({
      trigger: triggers[0] ?? null,
      triggers,
      reason: triggers.length > 0 ? 'triggered' : (suppressed[0]?.reason ?? 'not_due'),
      suppressed,
      persisted
    });
  }

  return {
    store,
    evaluate,
    /** Read-only preview: neither activity samples nor delivery history are saved. */
    preview(/** @type {Parameters<typeof evaluate>[0]} */ context = {}) {
      return evaluate({ ...context, commit: false });
    },
    /** Invoke only when the user or their own shortcut signals that a meeting ended. */
    notifyMeetingEnded(/** @type {Parameters<typeof evaluate>[0]} */ context = {}) {
      return evaluate({ ...context, meetingEnded: true, momentId: 'afterMeeting' });
    },
    sampleActivity,
    resetActivity,
    getState: () => store.getState(),
    updateMoment: (/** @type {string} */ id, /** @type {any} */ patch) => store.updateMoment(id, patch)
  };
}
