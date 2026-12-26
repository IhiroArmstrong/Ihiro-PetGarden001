/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { getLocalDateKey } from '../utils/localDate.js';
import { getSharedDailyReminderLimit } from './growthMetricsConfigOverlay.js';

export { getLocalDateKey };

/** Local freeze default; runtime value via getSharedDailyReminderLimit(). */
export const SHARED_DAILY_REMINDER_LIMIT = 3;

/** Runtime shared daily reminder limit (remote overlay → local freeze fallback). */
export { getSharedDailyReminderLimit };

/** 与 `localStateKeys.js` 白名单同步；新增 key 时两边一起改。 */
export const REMINDER_QUOTA_STORAGE_KEY = 'focus-tiger.reminder-quota.v1';

function getDefaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export class ReminderQuotaManager {
  /**
   * @param {object} [options]
   * @param {number} [options.dailyLimit]
   * @param {Storage | null} [options.storage]
   * @param {string} [options.storageKey]
   * @param {() => Date} [options.now]
   */
  constructor(options = {}) {
    const opts = options && typeof options === 'object' ? options : {};
    const {
      storage = getDefaultStorage(),
      storageKey = REMINDER_QUOTA_STORAGE_KEY,
      now
    } = opts;
    // 显式传入 dailyLimit 时固定使用该值（沿用原有清洗规则）；
    // 未传入时跟随远程 overlay（growth-metrics-config），无远程值则回落本地冻结 3。
    this._explicitDailyLimit = null;
    if (Object.prototype.hasOwnProperty.call(opts, 'dailyLimit')) {
      const limit = Number(opts.dailyLimit);
      this._explicitDailyLimit =
        Number.isFinite(limit) && limit >= 0
          ? Math.floor(limit)
          : SHARED_DAILY_REMINDER_LIMIT;
    }
    this.storage = storage;
    this.storageKey = storageKey;
    this.now = typeof now === 'function' ? now : () => new Date();
    this._memoryState = { dateKey: getLocalDateKey(this._readNow()), count: 0 };
    /** @type {boolean} */
    this._persistDirty = false;
  }

  /**
   * 读取注入时钟；抛错时回落到当前时间，避免打断首页或静坐流程。
   * @returns {Date | number | string}
   */
  _readNow() {
    try {
      return this.now();
    } catch {
      return new Date();
    }
  }

  /** @returns {number} */
  get dailyLimit() {
    return this._explicitDailyLimit ?? getSharedDailyReminderLimit();
  }

  /**
   * 三类提醒共用此入口。额度只在返回 true 时扣减。
   * @returns {boolean}
   */
  tryConsume() {
    const state = this._getTodayState();
    if (state.count >= this.dailyLimit) return false;

    const next = { ...state, count: state.count + 1 };
    this._writeState(next);
    return true;
  }

  /** @returns {number} */
  getRemaining() {
    return Math.max(0, this.dailyLimit - this._getTodayState().count);
  }

  /** @returns {{dateKey: string, count: number}} */
  getState() {
    return { ...this._getTodayState() };
  }

  _getTodayState() {
    const today = getLocalDateKey(this._readNow());
    const stored = this._readState();
    if (stored.dateKey === today) return stored;

    const reset = { dateKey: today, count: 0 };
    this._writeState(reset);
    return reset;
  }

  _readState() {
    if (!this.storage || this._persistDirty) return this._memoryState;

    try {
      const parsed = JSON.parse(this.storage.getItem(this.storageKey) ?? 'null');
      if (
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed) &&
        typeof parsed.dateKey === 'string' &&
        Number.isInteger(parsed.count) &&
        parsed.count >= 0
      ) {
        this._memoryState = {
          dateKey: parsed.dateKey,
          count: parsed.count
        };
      }
    } catch {
      // localStorage 被禁用、配额异常或数据损坏时，回退到当前进程内存。
    }
    return this._memoryState;
  }

  _writeState(state) {
    this._memoryState = state;
    if (!this.storage) return;

    try {
      this.storage.setItem(this.storageKey, JSON.stringify(state));
      this._persistDirty = false;
    } catch {
      // 持久化不可用时仍保留本次运行期的额度约束，避免下次读回旧存储覆盖内存。
      this._persistDirty = true;
    }
  }
}
