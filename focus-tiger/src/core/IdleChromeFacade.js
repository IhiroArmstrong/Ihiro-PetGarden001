/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  NARROW_STAGE_CLASS,
  WIDE_STAGE_CLASS
} from './idleChromeOrchestration.js';

const NARROW_MQ = '(max-width: 479px)';

/**
 * Idle chrome facade (responsive Task 3 · phase 2).
 * One registration surface for handlers + breakpoint cleanup; presentation
 * stays in NarrowIdleShell (drawer) / WideIdleMoreMenu (⋯) adapters.
 *
 * Prefer {@link createIdleChromeFacade} from `createIdleChromeFacade.js` in
 * product code so this module stays free of shell/i18n imports (unit-testable).
 *
 * @see docs/task-briefs/task-responsive-single-chrome-line.md
 */
export class IdleChromeFacade {
  /**
   * @param {{
   *   narrow: {
   *     setHandlers: (h: object) => void,
   *     setIdle: (v: boolean) => void,
   *     setSuppressed: (v: boolean, opts?: object) => void,
   *     syncMuteVisual?: (s?: object) => void,
   *     isSheetOpen?: () => boolean,
   *     releaseInactivePresentation?: () => void,
   *     destroy?: () => void
   *   },
   *   wide: {
   *     setHandlers: (h: object) => void,
   *     setIdle: (v: boolean) => void,
   *     setSuppressed: (v: boolean, opts?: object) => void,
   *     releaseInactivePresentation?: () => void,
   *     destroy?: () => void
   *   },
   *   matchMedia?: ((query: string) => MediaQueryList) | null,
   *   resizeTarget?: { addEventListener?: Function, removeEventListener?: Function } | null
   * }} options
   */
  constructor(options) {
    if (!options?.narrow || !options?.wide) {
      throw new Error(
        'IdleChromeFacade requires { narrow, wide } adapters (use createIdleChromeFacade)'
      );
    }
    this.narrow = options.narrow;
    this.wide = options.wide;

    this._handlers = {};
    this._destroyed = false;
    const mqFactory =
      options.matchMedia ??
      (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia.bind(window)
        : null);
    this._mq = mqFactory ? mqFactory(NARROW_MQ) : null;
    this._wasNarrow = this.isNarrow();
    this._onMqChange = () => this._handleBreakpointChange();
    this._mq?.addEventListener?.('change', this._onMqChange);
    // matchMedia `change` can miss Playwright viewport flips; `.matches` is live.
    this._resizeTarget =
      options.resizeTarget ??
      (typeof window !== 'undefined' ? window : null);
    this._onResize = () => this._handleBreakpointChange();
    this._resizeTarget?.addEventListener?.('resize', this._onResize);
  }

  /** @returns {boolean} */
  isNarrow() {
    if (typeof window !== 'undefined' && Number.isFinite(window.innerWidth)) {
      return window.innerWidth <= 479;
    }
    if (this._mq) return Boolean(this._mq.matches);
    return false;
  }

  /**
   * Register shared chrome handlers once; fans out to both adapters.
   * @param {Record<string, Function | undefined>} handlers
   * @returns {void}
   */
  setHandlers(handlers) {
    this._handlers = { ...this._handlers, ...handlers };
    // Pass the whole bag. A copied name list dropped newer menu callbacks
    // (Yin's Art Collection, sanctuary nav, voice). The menu still closed,
    // then the shell called a missing function and nothing appeared.
    this.narrow.setHandlers(this._handlers);
    this.wide.setHandlers(this._handlers);
  }

  /**
   * @param {{
   *   narrow: { idle: boolean, suppressed: boolean, keepQuickStart?: boolean },
   *   wide: { idle: boolean, suppressed: boolean, keepQuickStart?: boolean }
   * }} projection
   * @returns {void}
   */
  applyShellProjection(projection) {
    const { narrow, wide } = projection;
    this.narrow.setIdle(narrow.idle);
    this.narrow.setSuppressed(narrow.suppressed, {
      keepQuickStart: Boolean(narrow.keepQuickStart),
      honestyBridgeActive: Boolean(narrow.honestyBridgeActive)
    });
    this.wide.setIdle(wide.idle);
    this.wide.setSuppressed(wide.suppressed, {
      keepQuickStart: Boolean(wide.keepQuickStart),
      honestyBridgeActive: Boolean(wide.honestyBridgeActive)
    });
  }

  /**
   * @param {{ musicOn?: boolean }} [state]
   * @returns {void}
   */
  syncMuteVisual(state) {
    this.narrow.syncMuteVisual?.(state);
  }

  /** @returns {boolean} */
  isSheetOpen() {
    return this.narrow.isSheetOpen?.() === true;
  }

  /** Open ⋯ sheet (wide) or narrow drawer — Electron blank right-click. */
  openSecondaryMenu() {
    if (this.isNarrow()) {
      this.narrow.openSheet?.();
      return;
    }
    this.wide.openMenu?.();
  }

  /** @returns {boolean} */
  isSecondaryMenuOpen() {
    if (this.isNarrow()) return this.narrow.isSheetOpen?.() === true;
    return this.wide.isMenuOpen?.() === true;
  }

  /**
   * Clear narrow + wide stage body classes without firing onClearStage.
   * @returns {void}
   */
  clearAllStageClasses() {
    if (typeof document === 'undefined' || !document.body?.classList) return;
    document.body.classList.remove(
      NARROW_STAGE_CLASS.companion,
      NARROW_STAGE_CLASS.reminder,
      NARROW_STAGE_CLASS.workEnd,
      NARROW_STAGE_CLASS.sound,
      NARROW_STAGE_CLASS.language,
      NARROW_STAGE_CLASS.localBackup,
      NARROW_STAGE_CLASS.quietTogether,
      NARROW_STAGE_CLASS.focusCircle,
      WIDE_STAGE_CLASS.companion,
      WIDE_STAGE_CLASS.reminder,
      WIDE_STAGE_CLASS.workEnd,
      WIDE_STAGE_CLASS.sound,
      WIDE_STAGE_CLASS.language,
      WIDE_STAGE_CLASS.localBackup,
      WIDE_STAGE_CLASS.quietTogether,
      WIDE_STAGE_CLASS.focusCircle
    );
  }

  /** @returns {void} */
  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    this._mq?.removeEventListener?.('change', this._onMqChange);
    this._resizeTarget?.removeEventListener?.('resize', this._onResize);
    this._mq = null;
    this._resizeTarget = null;
    this.narrow.destroy?.();
    this.wide.destroy?.();
  }

  /**
   * When crossing 479px: close inactive presentation chrome and drop its
   * stage classes **without** calling onClearStage (must not hide Companion
   * just because the user resized).
   * @returns {void}
   */
  _handleBreakpointChange() {
    if (this._destroyed) return;
    const nowNarrow = this.isNarrow();
    if (nowNarrow === this._wasNarrow) return;
    this._wasNarrow = nowNarrow;
    if (nowNarrow) {
      this.wide.releaseInactivePresentation?.();
    } else {
      this.narrow.releaseInactivePresentation?.();
    }
  }
}
