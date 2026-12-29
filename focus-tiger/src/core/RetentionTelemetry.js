/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 留存漏斗本地埋点占位（无第三方、无 UI）。
 * 权威节点与口径：docs/RETENTION_FUNNEL.md
 *
 * 正式分析工具选定后：只替换 trackRetentionEvent 的 sink，保持事件名稳定。
 */

import { getLocalDateKey } from '../utils/localDate.js';
import { noteMonetizationFunnelAppLaunch } from './monetizationFunnelSteps34Callsites.js';

export const RETENTION_FUNNEL_STORAGE_KEY = 'focus-tiger.retention-funnel.v1';

export const RETENTION_EVENTS = Object.freeze({
  APP_FIRST_OPEN: 'app_first_open',
  FIRST_SESSION_COMPLETE: 'first_session_complete',
  DAY1_RETURN: 'day1_return',
  DAY3_RETURN: 'day3_return',
  DAY7_RETURN: 'day7_return',
  DAY30_RETURN: 'day30_return',
  DORMANT_BRIDGE_SHOWN: 'dormant_bridge_shown',
  DORMANT_BRIDGE_ACCEPTED: 'dormant_bridge_accepted',
  DORMANT_BRIDGE_DECLINED: 'dormant_bridge_declined',
  /** 微仪式 1 分钟计时结束；仅 console 占位，不参与 first_session / 指标计算 */
  MICRO_RITUAL_COMPLETE: 'micro_ritual_complete',
  /** Advanced RitualFlow scene completed (not MicroRitual / Focus). */
  RITUAL_FLOW_COMPLETE: 'ritual_flow_complete',
  /** Local .ics export count placeholder (no third party). */
  ICS_REMINDER_EXPORT: 'ics_reminder_export'
});

/** @type {readonly number[]} */
export const RETENTION_RETURN_DAY_THRESHOLDS = Object.freeze([1, 3, 7, 30]);

/** @type {Readonly<Record<number, string>>} */
const RETURN_EVENT_BY_DAY = Object.freeze({
  1: RETENTION_EVENTS.DAY1_RETURN,
  3: RETENTION_EVENTS.DAY3_RETURN,
  7: RETENTION_EVENTS.DAY7_RETURN,
  30: RETENTION_EVENTS.DAY30_RETURN
});

/**
 * @param {string} name
 * @param {Record<string, unknown>} [props]
 * @param {{ log?: (...args: unknown[]) => void }} [options]
 */
export function trackRetentionEvent(name, props = {}, { log = console.log } = {}) {
  log('[RetentionTelemetry]', name, props);
}

/**
 * 本地自然日差（open − first）。非法键 → -1。
 * @param {string} firstOpenDateKey
 * @param {string} openDateKey
 */
export function calendarDaysBetween(firstOpenDateKey, openDateKey) {
  const parse = (key) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key ?? ''));
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const dt = new Date(y, mo - 1, d);
    if (
      dt.getFullYear() !== y ||
      dt.getMonth() !== mo - 1 ||
      dt.getDate() !== d
    ) {
      return null;
    }
    return dt.getTime();
  };
  const a = parse(firstOpenDateKey);
  const b = parse(openDateKey);
  if (a == null || b == null) return -1;
  return Math.round((b - a) / 86_400_000);
}

/** 合法 YYYY-MM-DD 本地日键（且为真实存在的日期）。 */
function isValidDateKey(key) {
  return typeof key === 'string' && calendarDaysBetween(key, key) === 0;
}

/**
 * 存量日键损坏（如 'garbage' / '2026-02-30'）时：有合法 firstOpenAt 则按其本地日重建，
 * 否则置 null 让下次 noteAppOpen 重新落首次打开，避免 dayN 回访永远算不出。
 * @param {unknown} key
 * @param {unknown} firstOpenAt
 * @returns {string | null}
 */
function normalizeStoredDateKey(key, firstOpenAt) {
  if (typeof key !== 'string') return null;
  if (isValidDateKey(key)) return key;
  if (Number.isFinite(firstOpenAt)) {
    const rebuilt = getLocalDateKey(new Date(/** @type {number} */ (firstOpenAt)));
    if (isValidDateKey(rebuilt)) return rebuilt;
  }
  return null;
}

function getDefaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @typedef {{
 *   firstOpenAt: number | null,
 *   firstOpenDateKey: string | null,
 *   firstSessionCompleteAt: number | null,
 *   modelDownloadCompleted?: boolean,
 *   emitted: {
 *     day1?: boolean,
 *     day3?: boolean,
 *     day7?: boolean,
 *     day30?: boolean,
 *     firstSession?: boolean
 *   }
 * }} RetentionFunnelState
 */

/**
 * @param {number} threshold
 * @returns {'day1'|'day3'|'day7'|'day30'|null}
 */
function returnEmittedFlag(threshold) {
  if (threshold === 1) return 'day1';
  if (threshold === 3) return 'day3';
  if (threshold === 7) return 'day7';
  if (threshold === 30) return 'day30';
  return null;
}

export class RetentionFunnelStore {
  /**
   * @param {object} [options]
   * @param {Storage | null} [options.storage]
   * @param {string} [options.storageKey]
   * @param {() => Date} [options.now]
   * @param {(name: string, props?: Record<string, unknown>) => void} [options.track]
   */
  constructor({
    storage = getDefaultStorage(),
    storageKey = RETENTION_FUNNEL_STORAGE_KEY,
    now = () => new Date(),
    track = (name, props) => trackRetentionEvent(name, props)
  } = {}) {
    this.storage = storage;
    this.storageKey = storageKey;
    this.now = now;
    this.track = track;
    /** @type {RetentionFunnelState} */
    this._memoryState = {
      firstOpenAt: null,
      firstOpenDateKey: null,
      firstSessionCompleteAt: null,
      emitted: {},
      bridge: { shown: 0, accepted: 0, declined: 0 }
    };
  }

  /**
   * App 冷/热启动：首次打开 + dayN 回访判定。
   * @returns {{ firstOpen: boolean, returnEvents: string[] }}
   */
  noteAppOpen() {
    // Funnel steps 3-4: app_first_launch (once) + practice / local-AI trial
    // observers. Best-effort; never affects retention bookkeeping.
    try {
      noteMonetizationFunnelAppLaunch({ storage: this.storage });
    } catch {
      /* ignore */
    }
    const state = this._read();
    const nowDate = this._readClock();
    const openAt = nowDate.getTime();
    const openDateKey = getLocalDateKey(nowDate);
    /** @type {string[]} */
    const returnEvents = [];

    if (state.firstOpenAt == null || !state.firstOpenDateKey) {
      const next = {
        ...state,
        firstOpenAt: openAt,
        firstOpenDateKey: openDateKey
      };
      this._write(next);
      this.track(RETENTION_EVENTS.APP_FIRST_OPEN, { firstOpenAt: openAt });
      return { firstOpen: true, returnEvents };
    }

    const daysSince = calendarDaysBetween(state.firstOpenDateKey, openDateKey);
    if (daysSince < 0) {
      return { firstOpen: false, returnEvents };
    }

    const emitted = { ...state.emitted };
    let dirty = false;
    for (const threshold of RETENTION_RETURN_DAY_THRESHOLDS) {
      const flag = returnEmittedFlag(threshold);
      const eventName = RETURN_EVENT_BY_DAY[threshold];
      if (!flag || !eventName) continue;
      if (emitted[flag]) continue;
      if (daysSince < threshold) continue;
      emitted[flag] = true;
      dirty = true;
      this.track(eventName, {
        daysSinceFirstOpen: daysSince,
        firstOpenDateKey: state.firstOpenDateKey,
        openDateKey
      });
      returnEvents.push(eventName);
    }

    if (dirty) {
      this._write({ ...state, emitted });
    }
    return { firstOpen: false, returnEvents };
  }

  /**
   * 生平首次完成（计时或 Honesty）。
   * @param {{ durationMinutes: number }} detail
   * @returns {boolean} 是否实际打出事件
   */
  noteSessionComplete(detail) {
    const minutes = Number(detail?.durationMinutes);
    if (!Number.isFinite(minutes) || minutes <= 0) return false;

    const state = this._read();
    if (state.emitted.firstSession || state.firstSessionCompleteAt != null) {
      return false;
    }

    const nowDate = this._readClock();
    const completeAt = nowDate.getTime();
    // 若尚未记首次打开（极端：完成早于 noteAppOpen），补戳以免 seconds 无意义
    let firstOpenAt = state.firstOpenAt;
    let firstOpenDateKey = state.firstOpenDateKey;
    if (firstOpenAt == null) {
      firstOpenAt = completeAt;
      firstOpenDateKey = getLocalDateKey(nowDate);
    }

    const secondsSinceFirstOpen = Math.max(
      0,
      Math.floor((completeAt - firstOpenAt) / 1000)
    );

    this._write({
      ...downloadFlag(state.modelDownloadCompleted),
      firstOpenAt,
      firstOpenDateKey,
      firstSessionCompleteAt: completeAt,
      emitted: { ...state.emitted, firstSession: true },
      bridge: normalizeBridgeCounts(state.bridge)
    });
    this.track(RETENTION_EVENTS.FIRST_SESSION_COMPLETE, {
      secondsSinceFirstOpen,
      durationMinutes: minutes
    });
    return true;
  }

  trackBridgeShown() {
    this.track(RETENTION_EVENTS.DORMANT_BRIDGE_SHOWN, {});
    this._countBridge('shown');
  }

  trackBridgeAccepted() {
    this.track(RETENTION_EVENTS.DORMANT_BRIDGE_ACCEPTED, {});
    this._countBridge('accepted');
  }

  trackBridgeDeclined() {
    this.track(RETENTION_EVENTS.DORMANT_BRIDGE_DECLINED, {});
    this._countBridge('declined');
  }

  /**
   * T142: keep a local aggregate count of dormant-bridge (action bridge)
   * events so the sanitized export can report the bridge click rate. Counts
   * only; no text, no identifiers.
   * @param {'shown'|'accepted'|'declined'} kind
   */
  _countBridge(kind) {
    try {
      const state = this._read();
      const bridge = { ...normalizeBridgeCounts(state.bridge) };
      bridge[kind] = Math.min(bridge[kind] + 1, 1_000_000);
      this._write({ ...state, bridge });
    } catch {
      /* counting never breaks the bridge */
    }
  }

  /**
   * T142: persist an independent local model download completion flag inside
   * the existing retention funnel key. The flag is sticky and idempotent.
   * @returns {boolean} whether the flag is now persisted (or held in memory
   *   when no storage is available)
   */
  noteModelDownloadCompleted() {
    try {
      const state = this._read();
      if (state.modelDownloadCompleted === true) {
        if (!this.storage) return true;
        const stored = safeReadJson(this.storage, this.storageKey);
        if (stored && stored.modelDownloadCompleted === true) return true;
      }
      this._write({ ...state, modelDownloadCompleted: true });
      if (!this.storage) return true;
      const stored = safeReadJson(this.storage, this.storageKey);
      return Boolean(stored && stored.modelDownloadCompleted === true);
    } catch {
      return false;
    }
  }

  /**
   * 读取注入时钟；抛错 / 非 Date / Invalid Date 一律回退到当前本地时刻，
   * 避免写出 NaN 时间戳（落盘成 null 后下次启动重复打 app_first_open）或让启动流程抛错。
   * @returns {Date}
   */
  _readClock() {
    let value;
    try {
      value = this.now();
    } catch {
      value = null;
    }
    if (value instanceof Date && Number.isFinite(value.getTime())) return value;
    return new Date();
  }

  /** @returns {RetentionFunnelState} */
  getState() {
    const state = this._read();
    return {
      ...downloadFlag(state.modelDownloadCompleted),
      firstOpenAt: state.firstOpenAt,
      firstOpenDateKey: state.firstOpenDateKey,
      firstSessionCompleteAt: state.firstSessionCompleteAt,
      emitted: { ...state.emitted },
      bridge: normalizeBridgeCounts(state.bridge)
    };
  }

  _read() {
    if (!this.storage) return this._memoryState;
    try {
      const parsed = JSON.parse(this.storage.getItem(this.storageKey) ?? 'null');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const rawEmitted =
          parsed.emitted &&
          typeof parsed.emitted === 'object' &&
          !Array.isArray(parsed.emitted)
            ? parsed.emitted
            : {};
        /** @type {RetentionFunnelState['emitted']} */
        const cleanEmitted = {};
        for (const k of ['day1', 'day3', 'day7', 'day30', 'firstSession']) {
          if (rawEmitted[k] === true) cleanEmitted[k] = true;
        }
        this._memoryState = {
          ...downloadFlag(parsed.modelDownloadCompleted),
          firstOpenAt:
            Number.isFinite(parsed.firstOpenAt) ? parsed.firstOpenAt : null,
          firstOpenDateKey: normalizeStoredDateKey(
            parsed.firstOpenDateKey,
            parsed.firstOpenAt
          ),
          firstSessionCompleteAt: Number.isFinite(parsed.firstSessionCompleteAt)
            ? parsed.firstSessionCompleteAt
            : null,
          emitted: cleanEmitted,
          bridge: normalizeBridgeCounts(parsed.bridge)
        };
      }
    } catch {
      // keep memory
    }
    return this._memoryState;
  }

  /** @param {RetentionFunnelState} state */
  _write(state) {
    this._memoryState = {
      ...downloadFlag(state.modelDownloadCompleted),
      firstOpenAt: state.firstOpenAt,
      firstOpenDateKey: state.firstOpenDateKey,
      firstSessionCompleteAt: state.firstSessionCompleteAt,
      emitted: { ...state.emitted },
      bridge: normalizeBridgeCounts(state.bridge)
    };
    if (!this.storage) return;
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this._memoryState));
    } catch {
      // ignore
    }
  }
}

/**
 * Keep the field absent for legacy records so they still fall back to trial
 * usage. Only booleans are retained.
 * @param {unknown} value
 * @returns {{ modelDownloadCompleted?: boolean }}
 */
function downloadFlag(value) {
  return typeof value === 'boolean' ? { modelDownloadCompleted: value } : {};
}

/**
 * @param {unknown} raw
 * @returns {{ shown: number, accepted: number, declined: number }}
 */
function normalizeBridgeCounts(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const n = (v) => (Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), 1_000_000) : 0);
  return { shown: n(src.shown), accepted: n(src.accepted), declined: n(src.declined) };
}

/* -------------------------------------------------------------------------
 * T142 · Local sanitized funnel JSON export (seed-camp Day-7 manual return).
 *
 * Pure local and read-only. Builds a small aggregate JSON from counters that
 * already live in localStorage and hands it to a local file download only when
 * the user explicitly clicks the export button. Never uploads, never calls the
 * network, and never copies free text: only whitelisted numbers / booleans /
 * fixed enum strings are written, so journal, Confide, Thought Drop, Quiet
 * Reflection or custom-ritual text and any identifier cannot leak.
 * ---------------------------------------------------------------------- */

export const RETENTION_TELEMETRY_EXPORT_SCHEMA = 'samatia.retention-telemetry.sanitized.v1';
export const RETENTION_TELEMETRY_EXPORT_PRIVACY = 'local-only-no-pii-no-text';

/** Read-only keys owned by other modules (never written here). */
const T142_MONETIZATION_FUNNEL_STORAGE_KEY = 'focus-tiger.monetization-funnel.v1';
const T142_FREE_LOCAL_AI_TRIAL_STORAGE_KEY = 'samatia.free-local-ai-trials.v1';

function safeReadJson(storage, key) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    const raw = storage.getItem(key);
    if (typeof raw !== 'string' || !raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function countOf(counts, prefix) {
  if (!counts || typeof counts !== 'object') return 0;
  let total = 0;
  for (const [k, v] of Object.entries(counts)) {
    if (k !== prefix) continue;
    if (Number.isFinite(v) && v > 0) total += Math.floor(v);
  }
  return Math.min(total, 1_000_000);
}

function ratio(numerator, denominator) {
  if (!Number.isFinite(denominator) || denominator <= 0) return null;
  return Math.round((numerator / denominator) * 1000) / 1000;
}

function utcDay(date) {
  try {
    return date.toISOString().slice(0, 10);
  } catch {
    return null;
  }
}

/**
 * Build the sanitized export object (no download, no writes).
 *
 * Five Day-7 seed-camp dimensions:
 *  1. firstPracticeCompletion — first session completed (RetentionTelemetry)
 *  2. modelDownloadCompletion — independent modelDownloadCompleted flag,
 *     recorded when the shared download banner sees state `ready`. Legacy
 *     records without that flag fall back to local AI trial usage.
 *  3. retention — D1 / D3 / D7 / D30 return flags
 *  4. actionBridge — dormant bridge shown / accepted rate
 *  5. paywallTrigger — support / checkout funnel counts (local intent funnel)
 *
 * @param {Storage | null} [storage]
 * @param {{ now?: () => Date }} [opts]
 */
export function buildSanitizedRetentionTelemetryExport(storage, opts = {}) {
  let store = null;
  try {
    store = storage === undefined ? getDefaultStorage() : storage;
  } catch {
    store = null;
  }
  const funnel = safeReadJson(store, RETENTION_FUNNEL_STORAGE_KEY) || {};
  const emittedRaw =
    funnel.emitted && typeof funnel.emitted === 'object' && !Array.isArray(funnel.emitted)
      ? funnel.emitted
      : {};
  const bridge = normalizeBridgeCounts(funnel.bridge);
  const monet = safeReadJson(store, T142_MONETIZATION_FUNNEL_STORAGE_KEY) || {};
  const counts = monet.counts && typeof monet.counts === 'object' ? monet.counts : {};
  const trialRaw = safeReadJson(store, T142_FREE_LOCAL_AI_TRIAL_STORAGE_KEY);
  let trialsUsed = 0;
  if (trialRaw && typeof trialRaw === 'object') {
    const v = Number(trialRaw.used ?? trialRaw.count ?? trialRaw.trialsUsed);
    if (Number.isFinite(v) && v > 0) trialsUsed = Math.min(Math.floor(v), 1000);
  } else if (store && typeof store.getItem === 'function') {
    try {
      const v = Number(store.getItem(T142_FREE_LOCAL_AI_TRIAL_STORAGE_KEY));
      if (Number.isFinite(v) && v > 0) trialsUsed = Math.min(Math.floor(v), 1000);
    } catch {
      trialsUsed = 0;
    }
  }
  const trialEvents = countOf(counts, 'local_ai_trial_used');

  let nowDate;
  try {
    nowDate = typeof opts.now === 'function' ? opts.now() : new Date();
  } catch {
    nowDate = new Date();
  }
  if (!(nowDate instanceof Date) || !Number.isFinite(nowDate.getTime())) nowDate = new Date();

  const firstOpened = Number.isFinite(funnel.firstOpenAt) || funnel.firstOpenDateKey != null;
  const firstSessionCompleted =
    emittedRaw.firstSession === true || Number.isFinite(funnel.firstSessionCompleteAt);
  const supportOpen = countOf(counts, 'support_open');
  const checkoutStart = countOf(counts, 'checkout_start');

  return {
    schema: RETENTION_TELEMETRY_EXPORT_SCHEMA,
    exportedOnUtc: utcDay(nowDate),
    privacy: RETENTION_TELEMETRY_EXPORT_PRIVACY,
    dimensions: {
      firstPracticeCompletion: {
        appFirstOpened: Boolean(firstOpened),
        firstSessionCompleted
      },
      modelDownloadCompletion: {
        completed:
          !Array.isArray(funnel) && typeof funnel.modelDownloadCompleted === 'boolean'
            ? funnel.modelDownloadCompleted
            : trialsUsed > 0 || trialEvents > 0,
        localAiTrialUsed: trialsUsed > 0 || trialEvents > 0,
        localAiTrialsUsed: trialsUsed,
        localAiTrialExhausted: countOf(counts, 'local_ai_trial_exhausted') > 0
      },
      retention: {
        day1Return: emittedRaw.day1 === true,
        day3Return: emittedRaw.day3 === true,
        day7Return: emittedRaw.day7 === true,
        day30Return: emittedRaw.day30 === true
      },
      actionBridge: {
        shown: bridge.shown,
        accepted: bridge.accepted,
        declined: bridge.declined,
        acceptRate: ratio(bridge.accepted, bridge.shown)
      },
      paywallTrigger: {
        supportOpened: supportOpen,
        checkoutStarted: checkoutStart,
        checkoutCompleted: countOf(counts, 'checkout_complete'),
        checkoutCancelled: countOf(counts, 'checkout_cancel')
      }
    }
  };
}

/** @returns {string} pretty JSON of the sanitized export */
export function buildSanitizedRetentionTelemetryExportJson(storage, opts = {}) {
  return JSON.stringify(buildSanitizedRetentionTelemetryExport(storage, opts), null, 2);
}

/**
 * Trigger a local .json download. Call only from an explicit user click.
 * @returns {{ ok: boolean, filename: string }}
 */
export function exportSanitizedRetentionTelemetryJson(storage, opts = {}) {
  const filename = 'samatia-practice-stats-anonymized.json';
  try {
    const doc = opts.document ?? globalThis.document;
    const urlApi = opts.URL ?? globalThis.URL;
    if (!doc || !urlApi || typeof urlApi.createObjectURL !== 'function') {
      return { ok: false, filename };
    }
    const json = buildSanitizedRetentionTelemetryExportJson(storage, opts);
    const blob = new Blob([json], { type: 'application/json' });
    const url = urlApi.createObjectURL(blob);
    const a = doc.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    doc.body.appendChild(a);
    a.click();
    a.remove();
    urlApi.revokeObjectURL(url);
    return { ok: true, filename };
  } catch {
    return { ok: false, filename };
  }
}
