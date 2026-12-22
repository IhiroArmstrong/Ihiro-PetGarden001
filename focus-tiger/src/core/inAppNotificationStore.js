/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { IN_APP_NOTIFICATION_STORAGE_KEY } from './inAppNotificationCatalog.js';
import { normalizeInAppNotificationState } from './inAppNotificationState.js';

export { normalizeInAppNotificationState };

/**
 * @typedef {import('./inAppNotificationState.js').InAppNotificationItem} InAppNotificationItem
 * @typedef {import('./inAppNotificationState.js').InAppNotificationState} InAppNotificationState
 */

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function emptyState() {
  return normalizeInAppNotificationState(null);
}

/** Stored queue cap (same as appendItem / cloud merge). */
const IN_APP_NOTIFICATION_MAX_ITEMS = 200;

function isPlainRecord(value) {
  return (
    Boolean(value) && typeof value === 'object' && !Array.isArray(value)
  );
}

/**
 * Repair shapes that normalize passes through untouched:
 * - array / non-object dedupeMarks or dailyEnqueueCounts (marks written onto an
 *   array are dropped by JSON.stringify, so dedupe silently stops working);
 * - duplicate item ids (markRead only reaches the first copy, leaving a twin unread);
 * - queues longer than the cap (e.g. restored from an older / foreign payload).
 * @param {InAppNotificationState} state
 * @returns {InAppNotificationState}
 */
function repairInAppNotificationState(state) {
  if (!isPlainRecord(state.dailyEnqueueCounts)) state.dailyEnqueueCounts = {};
  if (!isPlainRecord(state.dedupeMarks)) state.dedupeMarks = {};
  /** @type {Map<string, InAppNotificationItem>} */
  const byId = new Map();
  const items = [];
  for (const row of state.items) {
    const prev = byId.get(row.id);
    if (!prev) {
      byId.set(row.id, row);
      items.push(row);
      continue;
    }
    if (!prev.readAt && row.readAt) prev.readAt = row.readAt;
  }
  state.items =
    items.length > IN_APP_NOTIFICATION_MAX_ITEMS
      ? items
          .slice()
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, IN_APP_NOTIFICATION_MAX_ITEMS)
      : items;
  return state;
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
    /** True while the latest write failed (quota / SecurityError): reads keep memory. */
    this._persistDirty = false;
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
    return [...this._read().items].sort((a, b) => {
      const ai = a.important ? 1 : 0;
      const bi = b.important ? 1 : 0;
      if (bi !== ai) return bi - ai;
      return b.createdAt.localeCompare(a.createdAt);
    });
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
    if (!this.storage) return repairInAppNotificationState(this._memory);
    if (this._persistDirty) return repairInAppNotificationState(this._memory);
    try {
      const parsed = JSON.parse(
        this.storage.getItem(this.storageKey) ?? 'null'
      );
      this._memory = normalizeInAppNotificationState(parsed);
    } catch {
      // keep memory
    }
    return repairInAppNotificationState(this._memory);
  }

  /** @param {InAppNotificationState} state */
  _write(state) {
    this._memory = repairInAppNotificationState(
      normalizeInAppNotificationState(state)
    );
    if (!this.storage) return;
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this._memory));
      this._persistDirty = false;
    } catch {
      // quota / SecurityError: keep the newer in-memory state for this session
      this._persistDirty = true;
    }
  }
}