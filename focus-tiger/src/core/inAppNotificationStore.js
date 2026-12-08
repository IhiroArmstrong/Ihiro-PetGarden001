/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { IN_APP_NOTIFICATION_STORAGE_KEY } from './inAppNotificationCatalog.js';

/**
 * @typedef {{
 *   id: string,
 *   eventId: string,
 *   dedupeKey: string,
 *   bodyKey: string,
 *   bodyParams?: Record<string, string>,
 *   createdAt: string,
 *   readAt: string | null,
 *   important?: boolean
 * }} InAppNotificationItem
 *
 * @typedef {{
 *   version: 1,
 *   items: InAppNotificationItem[],
 *   mutedEventIds: string[],
 *   dailyEnqueueCounts: Record<string, number>,
 *   dedupeMarks: Record<string, string>
 * }} InAppNotificationState
 */

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function emptyState() {
  return {
    version: 1,
    items: [],
    mutedEventIds: [],
    dailyEnqueueCounts: {},
    dedupeMarks: {}
  };
}

/**
 * @param {unknown} raw
 * @returns {InAppNotificationState}
 */
export function normalizeInAppNotificationState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return emptyState();
  const o = /** @type {Record<string, unknown>} */ (raw);
  const items = Array.isArray(o.items)
    ? o.items
        .filter((row) => row && typeof row === 'object')
        .map((row) => {
          const r = /** @type {Record<string, unknown>} */ (row);
          return {
            id: String(r.id ?? ''),
            eventId: String(r.eventId ?? ''),
            dedupeKey: String(r.dedupeKey ?? ''),
            bodyKey: String(r.bodyKey ?? ''),
            bodyParams:
              r.bodyParams && typeof r.bodyParams === 'object'
                ? /** @type {Record<string, string>} */ (r.bodyParams)
                : undefined,
            createdAt: String(r.createdAt ?? ''),
            readAt: r.readAt == null ? null : String(r.readAt),
            important: Boolean(r.important)
          };
        })
        .filter((row) => row.id && row.eventId && row.bodyKey && row.createdAt)
    : [];
  const mutedEventIds = Array.isArray(o.mutedEventIds)
    ? o.mutedEventIds.map((x) => String(x)).filter(Boolean)
    : [];
  const dailyEnqueueCounts =
    o.dailyEnqueueCounts && typeof o.dailyEnqueueCounts === 'object'
      ? /** @type {Record<string, number>} */ (o.dailyEnqueueCounts)
      : {};
  const dedupeMarks =
    o.dedupeMarks && typeof o.dedupeMarks === 'object'
      ? /** @type {Record<string, string>} */ (o.dedupeMarks)
      : {};
  return {
    version: 1,
    items,
    mutedEventIds,
    dailyEnqueueCounts,
    dedupeMarks
  };
}

export class InAppNotificationStore {
  /**
   * @param {{ storage?: Storage | null, storageKey?: string }} [opts]
   */
  constructor(opts = {}) {
    this.storage =
      opts.storage === undefined ? defaultStorage() : opts.storage;
    this.storageKey = opts.storageKey ?? IN_APP_NOTIFICATION_STORAGE_KEY;
    /** @type {InAppNotificationState} */
    this._memory = emptyState();
    this._read();
  }

  getState() {
    return this._read();
  }

  /** @returns {ReadonlySet<string>} */
  getMutedEventIds() {
    return new Set(this._read().mutedEventIds);
  }

  listItems() {
    return [...this._read().items].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  hasUnreadDot() {
    return this._read().items.some((row) => !row.readAt);
  }

  /**
   * @param {InAppNotificationItem} item
   * @param {{ dayKey: string, dedupeComposite: string, dedupeIso: string, dailyCountAfter: number }} meta
   */
  appendItem(item, meta) {
    const state = this._read();
    state.items.unshift(item);
    if (state.items.length > 200) state.items.length = 200;
    state.dailyEnqueueCounts[meta.dayKey] = meta.dailyCountAfter;
    state.dedupeMarks[meta.dedupeComposite] = meta.dedupeIso;
    this._write(state);
    return item;
  }

  /**
   * @param {string} id
   */
  markRead(id) {
    const state = this._read();
    const row = state.items.find((x) => x.id === id);
    if (!row || row.readAt) return false;
    row.readAt = new Date().toISOString();
    this._write(state);
    return true;
  }

  markAllRead() {
    const state = this._read();
    const now = new Date().toISOString();
    let changed = false;
    for (const row of state.items) {
      if (!row.readAt) {
        row.readAt = now;
        changed = true;
      }
    }
    if (changed) this._write(state);
    return changed;
  }

  /**
   * @param {string} eventId
   * @param {boolean} muted
   */
  setEventMuted(eventId, muted) {
    const state = this._read();
    const set = new Set(state.mutedEventIds);
    if (muted) set.add(eventId);
    else set.delete(eventId);
    state.mutedEventIds = [...set];
    this._write(state);
  }

  getDailyCount(dayKey) {
    const n = this._read().dailyEnqueueCounts[dayKey];
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  /**
   * @param {string} composite dedupeKey = eventId + ':' + userKey
   */
  getDedupeMarkIso(composite) {
    return this._read().dedupeMarks[composite] ?? null;
  }

  _read() {
    if (!this.storage) return this._memory;
    try {
      const parsed = JSON.parse(
        this.storage.getItem(this.storageKey) ?? 'null'
      );
      this._memory = normalizeInAppNotificationState(parsed);
    } catch {
      // keep memory
    }
    return this._memory;
  }

  /** @param {InAppNotificationState} state */
  _write(state) {
    this._memory = normalizeInAppNotificationState(state);
    if (!this.storage) return;
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this._memory));
    } catch {
      // ignore quota
    }
  }
}