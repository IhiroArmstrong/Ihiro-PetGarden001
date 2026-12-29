/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #32-K1a — injectable state store. Persistence registration belongs to #32-K2.
 */
import {
  QUIET_MOMENTS_CATALOG,
  QUIET_MOMENT_IDS,
  QUIET_MOMENT_DELIVERY_MODES,
  QUIET_MOMENT_DEDUP_MODES,
  DEFAULT_LONG_STRETCH_MINUTES,
  assertLongStretchThreshold,
  cloneQuietMoments,
  formatQuietMomentTime,
  isPlainObject,
  isQuietMomentId,
  normalizeQuietMomentDays,
  parseQuietMomentTime
} from './quietMomentsCatalog.js';

/**
 * @typedef {{ read: () => any, write: (state: any) => any, clear?: () => any }} QuietMomentsStorageAdapter
 */

/** @param {string} id */
function defaultPreference(id) {
  const m = QUIET_MOMENTS_CATALOG[id];
  return {
    enabled: m.enabled,
    days: m.days,
    time: m.time,
    endTime: m.endTime,
    cooldownMinutes: m.cooldownMinutes,
    dedup: m.dedup,
    deliveryMode: m.deliveryMode
  };
}

/** @returns {any} */
export function createDefaultQuietMomentsState() {
  /** @type {Record<string, any>} */
  const moments = {};
  for (const id of QUIET_MOMENT_IDS) moments[id] = defaultPreference(id);
  return {
    version: 1,
    enabled: true,
    moments,
    longStretchThresholdMinutes: DEFAULT_LONG_STRETCH_MINUTES,
    quietHours: null,
    history: {},
    activity: { activeSeconds: 0, lastSampleAt: null, notified: false }
  };
}

/**
 * Validate one preference patch and return a new preference object.
 * @param {string} id
 * @param {any} current
 * @param {any} patch
 */
export function applyQuietMomentPatch(id, current, patch) {
  if (!isQuietMomentId(id)) throw new TypeError('quiet_moments_unknown_moment');
  if (!isPlainObject(patch)) throw new TypeError('quiet_moments_invalid_patch');
  const allowed = ['enabled', 'days', 'time', 'endTime', 'window', 'cooldownMinutes', 'dedup', 'deliveryMode'];
  for (const key of Object.keys(patch)) {
    if (!allowed.includes(key)) throw new TypeError(`quiet_moments_unknown_field:${key}`);
  }
  const next = { ...current };
  const has = (/** @type {string} */ key) => Object.prototype.hasOwnProperty.call(patch, key);

  if (has('enabled')) {
    if (typeof patch.enabled !== 'boolean') throw new TypeError('quiet_moments_invalid_enabled');
    next.enabled = patch.enabled;
  }
  if (has('days')) next.days = normalizeQuietMomentDays(patch.days);
  if (has('cooldownMinutes')) {
    if (!Number.isFinite(patch.cooldownMinutes) || patch.cooldownMinutes < 0 || patch.cooldownMinutes > 10080) {
      throw new RangeError('quiet_moments_invalid_cooldown');
    }
    next.cooldownMinutes = patch.cooldownMinutes;
  }
  if (has('dedup')) {
    if (!QUIET_MOMENT_DEDUP_MODES.includes(patch.dedup)) throw new TypeError('quiet_moments_invalid_dedup');
    if (patch.dedup === 'stretch' && id !== 'afterLongStretch') {
      throw new TypeError('quiet_moments_invalid_dedup');
    }
    next.dedup = patch.dedup;
  }
  if (has('deliveryMode')) {
    if (!QUIET_MOMENT_DELIVERY_MODES.includes(patch.deliveryMode)) {
      throw new TypeError('quiet_moments_invalid_delivery_mode');
    }
    next.deliveryMode = patch.deliveryMode;
  }

  const def = QUIET_MOMENTS_CATALOG[id];
  if (has('window')) {
    if (has('time') || has('endTime')) throw new TypeError('quiet_moments_conflicting_window');
    if (patch.window === null && def.trigger !== 'schedule') {
      next.time = null;
      next.endTime = null;
    } else {
      if (!isPlainObject(patch.window)) throw new TypeError('quiet_moments_invalid_window');
      parseQuietMomentTime(patch.window.start);
      parseQuietMomentTime(patch.window.end);
      next.time = patch.window.start;
      next.endTime = patch.window.end;
    }
  } else if (has('time') || has('endTime')) {
    if (has('time')) {
      const start = parseQuietMomentTime(patch.time);
      let duration = 60;
      if (current.time !== null && current.endTime !== null) {
        duration = (parseQuietMomentTime(current.endTime) - parseQuietMomentTime(current.time) + 1440) % 1440;
      }
      next.time = patch.time;
      next.endTime = has('endTime') ? patch.endTime : formatQuietMomentTime(start + duration);
    } else {
      next.endTime = patch.endTime;
    }
    parseQuietMomentTime(next.time);
    parseQuietMomentTime(next.endTime);
  }
  if (next.time !== null || next.endTime !== null) {
    if (parseQuietMomentTime(next.time) === parseQuietMomentTime(next.endTime)) {
      throw new RangeError('quiet_moments_empty_window');
    }
  }
  return next;
}

/** @param {any} value */
export function normalizeQuietHours(value) {
  if (value == null) return null;
  if (!isPlainObject(value)) throw new TypeError('quiet_moments_invalid_quiet_hours');
  const start = parseQuietMomentTime(value.start);
  const end = parseQuietMomentTime(value.end);
  if (start === end) throw new RangeError('quiet_moments_empty_window');
  return { start: value.start, end: value.end };
}

/** @param {any} n */
function finiteNonNegative(n) {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0;
}

/**
 * Decode and sanitize stored state. Returns null for unusable whole-state data.
 * @param {any} raw
 * @returns {any | null}
 */
export function normalizeQuietMomentsState(raw) {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!isPlainObject(value) || (value.version !== undefined && value.version !== 1)) return null;
  const state = createDefaultQuietMomentsState();
  if (typeof value.enabled === 'boolean') state.enabled = value.enabled;

  if (isPlainObject(value.moments)) {
    for (const id of QUIET_MOMENT_IDS) {
      const saved = value.moments[id];
      if (!isPlainObject(saved)) continue;
      for (const key of ['enabled', 'days', 'cooldownMinutes', 'dedup', 'deliveryMode']) {
        if (!Object.prototype.hasOwnProperty.call(saved, key)) continue;
        try {
          state.moments[id] = applyQuietMomentPatch(id, state.moments[id], { [key]: saved[key] });
        } catch {
          // Keep the default for this field.
        }
      }
      if (saved.time === null && saved.endTime === null && QUIET_MOMENTS_CATALOG[id].trigger !== 'schedule') {
        state.moments[id].time = null;
        state.moments[id].endTime = null;
      } else if (saved.time !== undefined || saved.endTime !== undefined) {
        try {
          state.moments[id] = applyQuietMomentPatch(id, state.moments[id], {
            window: { start: saved.time, end: saved.endTime }
          });
        } catch {
          // Keep the default window.
        }
      }
    }
  }

  if (value.longStretchThresholdMinutes !== undefined) {
    try {
      state.longStretchThresholdMinutes = assertLongStretchThreshold(value.longStretchThresholdMinutes);
    } catch {
      // Keep the default threshold.
    }
  }
  try {
    state.quietHours = normalizeQuietHours(value.quietHours);
  } catch {
    // Keep quiet hours unset.
  }

  if (isPlainObject(value.history)) {
    for (const id of QUIET_MOMENT_IDS) {
      const h = value.history[id];
      if (
        isPlainObject(h) &&
        finiteNonNegative(h.lastTriggeredAt) &&
        Number.isFinite(new Date(h.lastTriggeredAt).getTime()) &&
        typeof h.dateKey === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(h.dateKey) &&
        typeof h.occurrenceKey === 'string'
      ) {
        state.history[id] = {
          lastTriggeredAt: h.lastTriggeredAt,
          dateKey: h.dateKey,
          occurrenceKey: h.occurrenceKey
        };
      }
    }
  }

  if (isPlainObject(value.activity)) {
    const a = value.activity;
    if (
      finiteNonNegative(a.activeSeconds) &&
      (a.lastSampleAt === null || finiteNonNegative(a.lastSampleAt)) &&
      typeof a.notified === 'boolean'
    ) {
      state.activity = {
        activeSeconds: a.activeSeconds,
        lastSampleAt: a.lastSampleAt,
        notified: a.notified
      };
    }
  }
  return state;
}

/**
 * Default adapter. Each instance owns independent in-memory state.
 * @param {any} [initial]
 * @returns {QuietMomentsStorageAdapter}
 */
export function createMemoryQuietMomentsStorage(initial = null) {
  let value = cloneQuietMoments(initial);
  return {
    read() {
      return cloneQuietMoments(value);
    },
    write(state) {
      value = cloneQuietMoments(state);
    },
    clear() {
      value = null;
    }
  };
}

/** @param {QuietMomentsStorageAdapter | null} [storage] */
export function createQuietMomentsStore(storage) {
  const adapter = storage ?? createMemoryQuietMomentsStorage();
  if (typeof adapter.read !== 'function' || typeof adapter.write !== 'function') {
    throw new TypeError('quiet_moments_invalid_storage_adapter');
  }
  let cache = createDefaultQuietMomentsState();
  let dirty = false;
  /** @type {string | null} */
  let lastError = null;

  function load() {
    if (dirty) return cloneQuietMoments(cache);
    try {
      const raw = adapter.read();
      if (raw == null) {
        cache = createDefaultQuietMomentsState();
        lastError = null;
      } else {
        const normalized = normalizeQuietMomentsState(raw);
        if (normalized) {
          cache = normalized;
          lastError = null;
        } else {
          lastError = 'storage_corrupt';
        }
      }
    } catch {
      lastError = 'storage_read_failed';
    }
    return cloneQuietMoments(cache);
  }

  /** @param {any} next */
  function save(next) {
    const clean = normalizeQuietMomentsState(next);
    if (!clean) throw new TypeError('quiet_moments_invalid_state');
    cache = cloneQuietMoments(clean);
    try {
      const result = adapter.write(cloneQuietMoments(clean));
      if (result === false) throw new Error('storage_write_rejected');
      dirty = false;
      lastError = null;
      return true;
    } catch {
      dirty = true;
      lastError = 'storage_write_failed';
      return false;
    }
  }

  /** @param {(draft: any) => void} mutate */
  function update(mutate) {
    const draft = load();
    mutate(draft);
    const persisted = save(draft);
    return { persisted, state: cloneQuietMoments(cache) };
  }

  return {
    getState: load,
    save,
    update,
    getStatus() {
      return { lastError, dirty };
    },
    /** @param {boolean} enabled */
    setEnabled(enabled) {
      if (typeof enabled !== 'boolean') throw new TypeError('quiet_moments_invalid_enabled');
      return update((draft) => { draft.enabled = enabled; });
    },
    /** @param {string} id @param {any} patch */
    updateMoment(id, patch) {
      return update((draft) => {
        if (!isQuietMomentId(id)) throw new TypeError('quiet_moments_unknown_moment');
        draft.moments[id] = applyQuietMomentPatch(id, draft.moments[id], patch);
      });
    },
    /** @param {string} id @param {boolean} enabled */
    setMomentEnabled(id, enabled) {
      return this.updateMoment(id, { enabled });
    },
    /** @param {number} minutes */
    setLongStretchThreshold(minutes) {
      const threshold = assertLongStretchThreshold(minutes);
      return update((draft) => { draft.longStretchThresholdMinutes = threshold; });
    },
    /** @param {{start: string, end: string} | null} quietHours */
    setQuietHours(quietHours) {
      const normalized = normalizeQuietHours(quietHours);
      return update((draft) => { draft.quietHours = normalized; });
    },
    /** @returns {{persisted: boolean, state: any}} */
    clear() {
      cache = createDefaultQuietMomentsState();
      if (typeof adapter.clear !== 'function') {
        const persisted = save(cache);
        return { persisted, state: cloneQuietMoments(cache) };
      }
      try {
        const result = adapter.clear();
        if (result === false) throw new Error('storage_clear_rejected');
        dirty = false;
        lastError = null;
        return { persisted: true, state: cloneQuietMoments(cache) };
      } catch {
        dirty = true;
        lastError = 'storage_clear_failed';
        return { persisted: false, state: cloneQuietMoments(cache) };
      }
    }
  };
}
