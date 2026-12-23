/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * across-tools 宽松 idle 兜底：仅在连续无指针/键盘活动达到阈值后回调一次。
 * 不把标签页切换当作分心；阈值默认 30 分钟（可调常量）。
 */

import { ACROSS_TOOLS_IDLE_THRESHOLD_MS } from './FocusSession.js';

export class AcrossToolsIdleGuard {
  /**
   * @param {object} [options]
   * @param {number} [options.thresholdMs]
   * @param {() => number} [options.now]
   * @param {Document | EventTarget} [options.documentRef]
   * @param {Window | EventTarget} [options.windowRef]
   */
  constructor({
    thresholdMs = ACROSS_TOOLS_IDLE_THRESHOLD_MS,
    now = () => Date.now(),
    documentRef = globalThis.document,
    windowRef = globalThis.window
  } = {}) {
    this.thresholdMs =
      Number.isFinite(thresholdMs) && thresholdMs > 0
        ? thresholdMs
        : ACROSS_TOOLS_IDLE_THRESHOLD_MS;
    this.now = typeof now === 'function' ? now : () => Date.now();
    this.documentRef = documentRef;
    this.windowRef = windowRef;
    this._active = false;
    this._fired = false;
    /** @type {number | null} */
    this._lastActivityAt = null;
    /** @type {ReturnType<typeof setInterval> | null} */
    this._timer = null;
    /** @type {null | (() => void)} */
    this._onIdle = null;

    this._onActivity = () => {
      if (!this._active) return;
      const ts = this.now();
      if (Number.isFinite(ts)) {
        this._lastActivityAt = ts;
      }
    };
  }

  /**
   * @param {{ onIdle: () => void }} options
   */
  start({ onIdle } = {}) {
    this.stop();
    this._active = true;
    this._fired = false;
    this._onIdle = typeof onIdle === 'function' ? onIdle : null;
    const ts = this.now();
    this._lastActivityAt = Number.isFinite(ts) ? ts : null;

    const doc = this.documentRef;
    const win = this.windowRef;
    doc?.addEventListener?.('mousemove', this._onActivity, { passive: true });
    doc?.addEventListener?.('keydown', this._onActivity, { passive: true });
    doc?.addEventListener?.('pointerdown', this._onActivity, { passive: true });
    doc?.addEventListener?.('touchstart', this._onActivity, { passive: true });
    win?.addEventListener?.('scroll', this._onActivity, { passive: true });

    this._timer = setInterval(() => this._tick(), 5_000);
  }

  stop() {
    this._active = false;
    this._onIdle = null;
    if (this._timer != null) {
      clearInterval(this._timer);
      this._timer = null;
    }
    const doc = this.documentRef;
    const win = this.windowRef;
    doc?.removeEventListener?.('mousemove', this._onActivity);
    doc?.removeEventListener?.('keydown', this._onActivity);
    doc?.removeEventListener?.('pointerdown', this._onActivity);
    doc?.removeEventListener?.('touchstart', this._onActivity);
    win?.removeEventListener?.('scroll', this._onActivity);
  }

  _tick() {
    if (!this._active || this._fired) return;
    const now = this.now();
    if (!Number.isFinite(now)) return;
    if (this._lastActivityAt == null || !Number.isFinite(this._lastActivityAt)) {
      this._lastActivityAt = now;
      return;
    }
    if (now < this._lastActivityAt) {
      this._lastActivityAt = now;
      return;
    }
    if (now - this._lastActivityAt < this.thresholdMs) return;
    this._fired = true;
    this._onIdle?.();
  }
}
