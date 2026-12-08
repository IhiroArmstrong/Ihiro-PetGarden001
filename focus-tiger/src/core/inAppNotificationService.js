/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  IN_APP_NOTIFICATION_BODY_KEYS,
  isInAppNotificationDeliveryEnabled
} from './inAppNotificationCatalog.js';
import {
  dailyCapDecision,
  dedupeComposite,
  isDedupeWindowOpen
} from './inAppNotificationRateLimit.js';
import { isReminderBusySession } from './InAppReminderBannerController.js';

let _idSeq = 0;

/**
 * @param {Date} [now]
 * @returns {string}
 */
export function inAppNotificationDayKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function nextItemId() {
  _idSeq += 1;
  return `in-${Date.now().toString(36)}-${_idSeq}`;
}

/**
 * @typedef {{
 *   onStoreChanged?: () => void,
 *   onUnreadDotChanged?: (visible: boolean) => void,
 *   showToast?: (bodyKey: string, bodyParams?: Record<string, string>) => void,
 *   getBusyContext?: () => {
 *     state?: string,
 *     arrivalOpen?: boolean,
 *     reflectionOpen?: boolean,
 *     microRitualOpen?: boolean
 *   }
 * }} InAppNotificationServiceHooks
 */

export class InAppNotificationService {
  /**
   * @param {import('./inAppNotificationStore.js').InAppNotificationStore} store
   * @param {InAppNotificationServiceHooks} [hooks]
   */
  constructor(store, hooks = {}) {
    this.store = store;
    this.hooks = hooks;
    /** @type {Set<string>} digest event ids queued for today when cap hit */
    this._digestPending = new Set();
  }

  /**
   * @param {string} eventId
   * @param {{
   *   dedupeKey?: string,
   *   bodyParams?: Record<string, string>,
   *   important?: boolean,
   *   now?: Date
   * }} [opts]
   * @returns {import('./inAppNotificationStore.js').InAppNotificationItem | null}
   */
  enqueue(eventId, opts = {}) {
    const now = opts.now ?? new Date();
    const muted = this.store.getMutedEventIds();
    if (!isInAppNotificationDeliveryEnabled(eventId, muted)) return null;

    const bodyKey = IN_APP_NOTIFICATION_BODY_KEYS[eventId];
    if (!bodyKey) return null;

    const composite = dedupeComposite(eventId, opts.dedupeKey ?? 'default');
    const prevIso = this.store.getDedupeMarkIso(composite);
    if (!isDedupeWindowOpen(prevIso, now)) return null;

    const dayKey = inAppNotificationDayKey(now);
    const count = this.store.getDailyCount(dayKey);
    const cap = dailyCapDecision(count);

    if (cap === 'digest') {
      this._digestPending.add(eventId);
      this._maybeFlushDigest(dayKey, now);
      return null;
    }

    const item = {
      id: nextItemId(),
      eventId,
      dedupeKey: opts.dedupeKey ?? 'default',
      bodyKey,
      bodyParams: opts.bodyParams,
      createdAt: now.toISOString(),
      readAt: null,
      important: Boolean(opts.important)
    };
    this.store.appendItem(item, {
      dayKey,
      dedupeComposite: composite,
      dedupeIso: now.toISOString(),
      dailyCountAfter: count + 1
    });
    this._notifyAfterEnqueue(item);
    return item;
  }

  /**
   * @param {string} dayKey
   * @param {Date} now
   */
  _maybeFlushDigest(dayKey, now) {
    if (this._digestPending.size === 0) return;
    const digestKey = `digest:${dayKey}`;
    const composite = dedupeComposite('DAILY-DIGEST', digestKey);
    const prevIso = this.store.getDedupeMarkIso(composite);
    if (!isDedupeWindowOpen(prevIso, now)) return;

    const count = this.store.getDailyCount(dayKey);
    if (count >= 3) return;

    const item = {
      id: nextItemId(),
      eventId: 'DAILY-DIGEST',
      dedupeKey: digestKey,
      bodyKey: IN_APP_NOTIFICATION_BODY_KEYS['DAILY-DIGEST'],
      bodyParams: { count: String(this._digestPending.size) },
      createdAt: now.toISOString(),
      readAt: null
    };
    this.store.appendItem(item, {
      dayKey,
      dedupeComposite: composite,
      dedupeIso: now.toISOString(),
      dailyCountAfter: count + 1
    });
    this._digestPending.clear();
    this._notifyAfterEnqueue(item);
  }

  /**
   * @param {import('./inAppNotificationStore.js').InAppNotificationItem} item
   */
  _notifyAfterEnqueue(item) {
    this.hooks.onStoreChanged?.();
    const dot = this.store.hasUnreadDot();
    this.hooks.onUnreadDotChanged?.(dot);

    const ctx = this.hooks.getBusyContext?.() ?? {};
    if (isReminderBusySession(ctx)) return;
    this.hooks.showToast?.(item.bodyKey, item.bodyParams);
  }

  markRead(id) {
    const ok = this.store.markRead(id);
    if (ok) {
      this.hooks.onStoreChanged?.();
      this.hooks.onUnreadDotChanged?.(this.store.hasUnreadDot());
    }
    return ok;
  }

  markAllRead() {
    const ok = this.store.markAllRead();
    if (ok) {
      this.hooks.onStoreChanged?.();
      this.hooks.onUnreadDotChanged?.(false);
    }
    return ok;
  }

  setEventMuted(eventId, muted) {
    this.store.setEventMuted(eventId, muted);
    this.hooks.onStoreChanged?.();
  }
}