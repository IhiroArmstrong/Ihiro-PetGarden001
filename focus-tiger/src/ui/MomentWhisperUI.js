/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Moment Whisper — soft observational line near Yin (Task A′).
 * Not a top Banner; not Hint auto spray.
 */

import { t, onLocaleChange, getLocale } from '../locales/i18n.js';
import { formatCompanionChannelLine } from '../core/companionChannelCopyDisplay.js';
import { markMomentWhisperSeen } from '../core/momentWhispersGate.js';
import { ypeMayShowMomentWhisper } from '../core/yinPersonalizationEngine.js';
import { homeClearanceTopCss } from './homeChromeClearance.js';
import { Z } from './zIndexLayers.js';
import {
  HOME_V2_TOPBAR_ID,
  HOME_V2_TOPBAR_HEIGHT_PX,
  HOME_V2_TOPBAR_BELOW_GAP_PX
} from './homeLayoutV2TopBar.js';

const ROOT_ID = 'moment-whisper';
const STYLE_ID = 'moment-whisper-styles-v1';
const HOLD_MS = 3500;
const FADE_MS = 380;

/** @type {Record<string, string>} */
const COPY_KEYS = {
  arrive: 'MOMENT_WHISPER_ARRIVE',
  focus: 'MOMENT_WHISPER_FOCUS',
  recover: 'MOMENT_WHISPER_RECOVER',
  transition: 'MOMENT_WHISPER_TRANSITION',
  reflect: 'MOMENT_WHISPER_REFLECT'
};

/** Yin welcome (flower-blow) speech bubble — read-only lookup, never modified here. */
export const WELCOME_BUBBLE_ID = 'flower-blow-welcome-bubble';

/** Air between the welcome bubble (incl. its 6px tail) and the whisper capsule. */
export const WHISPER_BELOW_BUBBLE_GAP_PX = 8;

/** Cold-start stepped hint strip. Read-only; owned by ColdStartSteppedHintStrip.js. */
export const STEPPED_HINT_STRIP_SELECTOR = '.ft-cold-start-stepped-hint';

/** Air between the stepped hint strip and the whisper capsule. */
export const WHISPER_BELOW_STEPPED_HINT_GAP_PX = 8;

/** Formal-sit D1 Rise hint. Read-only; the strip itself is not moved. */
export const D1_RISE_HINT_ID = 'd1-rise';

/** Inset from the center stage's left edge when the capsule steps aside. */
export const WHISPER_D1_SIDE_INSET_PX = 18;

/** Center stage that holds Yin during a formal sit. Read-only lookup. */
export const CENTER_STAGE_ID = 'ft-home-v2-center-stage';

/** Tail of the welcome bubble sticks out below its border box. */
const WELCOME_BUBBLE_TAIL_PX = 6;

const EPSILON_PX = 0.5;

/**
 * Pure placement rule (viewport px).
 *
 * 1. Never sit inside the home v2 top bar: top >= topBarBottom + gap.
 * 2. While the welcome speech bubble is visible and the capsule would overlap
 *    it (including its tail), move the capsule just below the bubble.
 * 3. While the cold-start stepped hint strip is visible and the capsule would
 *    overlap it (Arrival notice: "Don't show again" sits in that strip), move
 *    the capsule just below the strip. Read-only lookup; the strip is not moved.
 *
 * @param {{
 *   baseTop: number,
 *   height: number,
 *   left: number,
 *   right: number,
 *   topBarBottom?: number | null,
 *   bubble?: { top: number, bottom: number, left: number, right: number } | null,
 *   steppedHint?: { top: number, bottom: number, left: number, right: number } | null
 * }} input
 * @returns {{ top: number, shiftedBelowBubble: boolean }}
 */
export function resolveMomentWhisperTop(input) {
  const baseTop = Number.isFinite(input.baseTop) ? input.baseTop : 0;
  let top = baseTop;
  if (Number.isFinite(input.topBarBottom)) {
    top = Math.max(
      top,
      /** @type {number} */ (input.topBarBottom) + HOME_V2_TOPBAR_BELOW_GAP_PX
    );
  }
  let shiftedBelowBubble = false;
  const bubble = input.bubble;
  if (bubble) {
    const bubbleBottom = bubble.bottom + WELCOME_BUBBLE_TAIL_PX;
    const height = Number.isFinite(input.height) ? input.height : 0;
    const overlapsX =
      input.right > bubble.left + EPSILON_PX &&
      input.left < bubble.right - EPSILON_PX;
    const overlapsY =
      top + height > bubble.top + EPSILON_PX &&
      top < bubbleBottom - EPSILON_PX;
    if (overlapsX && overlapsY) {
      top = Math.max(top, bubbleBottom + WHISPER_BELOW_BUBBLE_GAP_PX);
      shiftedBelowBubble = true;
    }
  }
  const hint = input.steppedHint;
  if (hint) {
    const height = Number.isFinite(input.height) ? input.height : 0;
    const overlapsX =
      input.right > hint.left + EPSILON_PX &&
      input.left < hint.right - EPSILON_PX;
    const overlapsY =
      top + height > hint.top + EPSILON_PX &&
      top < hint.bottom - EPSILON_PX;
    if (overlapsX && overlapsY) {
      top = Math.max(top, hint.bottom + WHISPER_BELOW_STEPPED_HINT_GAP_PX);
    }
  }
  return { top, shiftedBelowBubble };
}

/**
 * Formal sit, wide/tablet: SC-04 pins #moment-whisper with an !important top
 * of topbar + 56px, which is the same band the D1 Rise hint is translated into.
 * resolveMomentWhisperTop still computes a top below the hint, but a normal
 * inline top cannot override that !important rule, so the capsule stays on the
 * hint sentence.
 *
 * Moving the capsule straight down would land on Yin's ears (the hint already
 * sits just above them). While the D1 Rise hint is visible and the capsule's
 * base box overlaps it, park the capsule on the left side of the center stage,
 * just below the hint, clear of both the sentence and the ears.
 *
 * @param {{
 *   hintId?: string | null,
 *   hint?: { top: number, bottom: number, left: number, right: number } | null,
 *   baseTop: number,
 *   height: number,
 *   left: number,
 *   right: number,
 *   stageLeft?: number | null
 * }} input
 * @returns {{ top: number, left: number } | null}
 */
export function resolveMomentWhisperD1SidePlacement(input) {
  if (input.hintId !== D1_RISE_HINT_ID) return null;
  const hint = input.hint;
  if (!hint) return null;
  const height = Number.isFinite(input.height) ? input.height : 0;
  const baseTop = Number.isFinite(input.baseTop) ? input.baseTop : 0;
  const overlapsX =
    input.right > hint.left + EPSILON_PX &&
    input.left < hint.right - EPSILON_PX;
  const overlapsY =
    baseTop + height > hint.top + EPSILON_PX &&
    baseTop < hint.bottom - EPSILON_PX;
  if (!overlapsX || !overlapsY) return null;
  const width = Math.max(0, input.right - input.left);
  const stageLeft = Number.isFinite(input.stageLeft) ? input.stageLeft : hint.left;
  const left = stageLeft + WHISPER_D1_SIDE_INSET_PX;
  // Stay left of the centered capsule so the side park cannot slide back onto it.
  if (left + width > input.left - WHISPER_BELOW_STEPPED_HINT_GAP_PX) return null;
  return {
    top: hint.bottom + WHISPER_BELOW_STEPPED_HINT_GAP_PX,
    left
  };
}

/**
 * Current translateY from the entrance transform (matrix ty), 0 when settled.
 * @param {Element} el
 * @returns {number}
 */
function styleLeftSafe(styleLeft) {
  return Number.isFinite(styleLeft) ? styleLeft : 0;
}

function entranceShiftPx(el) {
  if (typeof getComputedStyle !== 'function') return 0;
  const tr = getComputedStyle(el).transform;
  const m = tr && tr.startsWith('matrix(') ? tr.slice(7, -1).split(',') : null;
  const ty = m && m.length === 6 ? Number.parseFloat(m[5]) : 0;
  return Number.isFinite(ty) ? ty : 0;
}

/**
 * @param {Element | null} el
 * @returns {boolean}
 */
function isRendered(el) {
  if (!el || !el.isConnected) return false;
  const cs = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
  if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

export class MomentWhisperUI {
  /**
   * @param {HTMLElement} container typically `#ui-overlay`
   * @param {object} [handlers]
   * @param {Storage | null} [handlers.storage]
   * @param {() => boolean} [handlers.isBusy] busy for *current* key (set via tryShow)
   */
  constructor(container, handlers = {}) {
    this.container = container;
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      (typeof localStorage !== 'undefined' ? localStorage : null);
    /** @type {HTMLElement | null} */
    this.root = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._holdTimer = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._fadeTimer = null;
    /** @type {HTMLElement | null} Node still in the DOM while its fade-out runs. */
    this._fadingRoot = null;
    this._visible = false;
    /** @type {string | null} */
    this._baseTopCss = null;
    /** @type {MutationObserver | null} */
    this._bubbleObserver = null;
    /** @type {(() => void) | null} */
    this._onViewportChange = null;
    /** @type {string | null} */
    this._activeKey = null;
    /** @type {string | null} */
    this._activeObservationalText = null;
    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => {
      if (this._visible && this.root && this._activeObservationalText) {
        this.root.textContent = this._activeObservationalText;
      } else if (this._visible && this.root && this._activeKey) {
        this.root.textContent = t(COPY_KEYS[this._activeKey] || '');
      }
    });
  }

  /** @returns {boolean} */
  isVisible() {
    return this._visible;
  }

  /**
   * @param {string} key
   * @param {{ busy?: boolean }} [opts]
   * @returns {boolean} true if shown
   */
  tryShow(key, opts = {}) {
    const busy =
      typeof opts.busy === 'boolean'
        ? opts.busy
        : Boolean(this.handlers.isBusy?.());
    if (!ypeMayShowMomentWhisper(this._storage, key, { busy })) {
      return false;
    }
    this.hide({ immediate: true });

    const copyKey = COPY_KEYS[key];
    if (!copyKey) return false;
    let text = t(copyKey);
    if (key === 'arrive') {
      text =
        formatCompanionChannelLine({
          channelId: 'moment-whisper',
          subtypeId: 'arrive',
          locale: getLocale()
        }) || text;
    }
    if (!text) return false;

    const root = document.createElement('button');
    root.type = 'button';
    root.id = ROOT_ID;
    root.className = 'moment-whisper';
    root.dataset.testid = 'moment-whisper';
    root.dataset.moment = key;
    root.setAttribute('aria-live', 'polite');
    root.textContent = text;
    root.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this.hide();
    });

    root.style.top = homeClearanceTopCss();

    this.container.appendChild(root);
    this.root = root;
    this._visible = true;
    this._activeKey = key;
    markMomentWhisperSeen(this._storage, key);

    root.getBoundingClientRect();
    root.classList.add('is-visible');
    this._startPlacementWatch();

    this._holdTimer = window.setTimeout(() => this.hide(), HOLD_MS);
    return true;
  }

  /**
   * Repeatable observational line (session duration, etc.). Does not mark Five Moments seen.
   *
   * @param {string} text
   * @param {{ busy?: boolean }} [opts]
   * @returns {boolean}
   */
  tryShowObservationalLine(text, opts = {}) {
    const body = String(text || '').trim();
    if (!body) return false;
    const busy =
      typeof opts.busy === 'boolean'
        ? opts.busy
        : Boolean(this.handlers.isBusy?.());
    if (busy) return false;
    this.hide({ immediate: true });

    const root = document.createElement('button');
    root.type = 'button';
    root.id = ROOT_ID;
    root.className = 'moment-whisper';
    root.dataset.testid = 'moment-whisper';
    root.dataset.moment = 'session-duration';
    root.setAttribute('aria-live', 'polite');
    root.textContent = body;
    root.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this.hide();
    });

    root.style.top = homeClearanceTopCss();

    this.container.appendChild(root);
    this.root = root;
    this._visible = true;
    this._activeKey = null;
    this._activeObservationalText = body;

    root.getBoundingClientRect();
    root.classList.add('is-visible');
    this._startPlacementWatch();

    this._holdTimer = window.setTimeout(() => this.hide(), HOLD_MS);
    return true;
  }

  /**
   * @param {{ immediate?: boolean }} [opts]
   */
  hide(opts = {}) {
    if (this._holdTimer) {
      clearTimeout(this._holdTimer);
      this._holdTimer = null;
    }
    this._stopPlacementWatch();
    const root = this.root;
    this.root = null;
    this._visible = false;
    this._activeKey = null;
    this._activeObservationalText = null;
    if (!root) {
      // A previous hide() is still fading its node out. A plain hide() lets that
      // fade finish; an immediate hide() (e.g. a new session starting) must not
      // cancel the removal and strand the faded capsule in the DOM.
      if (opts.immediate) this._finishFade();
      return;
    }
    this._finishFade();
    if (opts.immediate) {
      root.remove();
      return;
    }
    root.classList.remove('is-visible');
    this._fadingRoot = root;
    this._fadeTimer = window.setTimeout(() => {
      this._fadeTimer = null;
      this._fadingRoot = null;
      root.remove();
    }, FADE_MS + 40);
  }

  /** Remove a node left fading out by an earlier hide(), and cancel its timer. */
  _finishFade() {
    if (this._fadeTimer) {
      clearTimeout(this._fadeTimer);
      this._fadeTimer = null;
    }
    this._fadingRoot?.remove();
    this._fadingRoot = null;
  }

  /**
   * Keep the capsule clear of the 48px home v2 top bar and of the visible
   * welcome speech bubble. Re-runs when the bubble mounts / unmounts or the
   * viewport changes, and restores the base top once the bubble is gone.
   */
  _applyPlacement() {
    if (this._placing) return;
    this._placing = true;
    // Own style writes must not retrigger the attribute observer.
    this._bubbleObserver?.disconnect();
    try {
      this._applyPlacementNow();
    } finally {
      if (this._bubbleObserver && typeof document !== 'undefined' && document.body) {
        this._bubbleObserver.observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['style', 'class', 'hidden', 'data-hint-id']
        });
      }
      this._placing = false;
    }
  }

  _applyPlacementNow() {
    const root = this.root;
    if (!root || !root.isConnected || typeof document === 'undefined') return;
    if (this._baseTopCss == null) this._baseTopCss = root.style.top || '';
    // Drop a previous !important top / side park before measuring the base box.
    root.style.removeProperty('top');
    root.style.top = this._baseTopCss;
    this._clearD1SidePark(root);
    const rect = root.getBoundingClientRect();
    if (!(rect.height > 0)) return;
    // Layout top ignores the entrance translateY(8px) transform.
    const parent = root.offsetParent;
    const parentRect = parent ? parent.getBoundingClientRect() : null;
    const parentBorderTop = parent ? parent.clientTop || 0 : 0;
    // Computed top resolves the base max()/calc() expression to px.
    const styleTop = Number.parseFloat(
      typeof getComputedStyle === 'function'
        ? getComputedStyle(root).top
        : root.style.top
    );
    const layoutTop =
      parentRect && Number.isFinite(styleTop)
        ? parentRect.top + parentBorderTop + styleTop
        : rect.top - entranceShiftPx(root);

    const bar = document.getElementById(HOME_V2_TOPBAR_ID);
    let topBarBottom = null;
    if (
      isRendered(bar) &&
      document.body?.classList?.contains('ft-home-layout-v2')
    ) {
      const br = /** @type {Element} */ (bar).getBoundingClientRect();
      topBarBottom = Math.max(br.bottom, br.top + HOME_V2_TOPBAR_HEIGHT_PX);
    }

    const bubbleEl = document.getElementById(WELCOME_BUBBLE_ID);
    const bubble = isRendered(bubbleEl)
      ? /** @type {Element} */ (bubbleEl).getBoundingClientRect()
      : null;

    const hintEl = document.querySelector(STEPPED_HINT_STRIP_SELECTOR);
    const steppedHint = isRendered(hintEl)
      ? /** @type {Element} */ (hintEl).getBoundingClientRect()
      : null;

    const { top, shiftedBelowBubble } = resolveMomentWhisperTop({
      baseTop: layoutTop,
      height: rect.height,
      left: rect.left,
      right: rect.right,
      topBarBottom,
      bubble,
      steppedHint
    });
    const hintId = hintEl && hintEl.dataset ? hintEl.dataset.hintId || null : null;
    const stageEl = document.getElementById(CENTER_STAGE_ID);
    const stageLeft = isRendered(stageEl)
      ? /** @type {Element} */ (stageEl).getBoundingClientRect().left
      : null;
    const side = resolveMomentWhisperD1SidePlacement({
      hintId,
      hint: steppedHint,
      baseTop: layoutTop,
      height: rect.height,
      left: rect.left,
      right: rect.right,
      stageLeft
    });
    const baseStyleTop = Number.isFinite(styleTop) ? styleTop : 0;
    if (side) {
      const nextTop = Math.round((baseStyleTop + (side.top - layoutTop)) * 10) / 10;
      // SC-04 sets top with !important on wide/tablet Focusing. Inline !important
      // is the only way this placement can win without editing that stylesheet.
      root.style.setProperty('top', nextTop + 'px', 'important');
      const parentBorderLeft = parent ? parent.clientLeft || 0 : 0;
      const styleLeft = Number.parseFloat(
        typeof getComputedStyle === 'function' ? getComputedStyle(root).left : ''
      );
      const layoutLeft =
        parentRect && Number.isFinite(styleLeft)
          ? parentRect.left + parentBorderLeft + styleLeft
          : rect.left;
      // left is the border-box left once the centering translateX(-50%) is cleared.
      const nextLeft = Math.round((styleLeftSafe(styleLeft) + (side.left - layoutLeft)) * 10) / 10;
      root.style.left = nextLeft + 'px';
      // Style mutations elsewhere restart the transform transition, which can
      // leave it parked at currentTime 0 (translate(-50%, 8px)). Skip it.
      root.style.transition = 'none';
      root.style.setProperty('transform', 'none', 'important');
      root.dataset.d1RiseSidePark = '1';
    } else if (Math.abs(top - layoutTop) > EPSILON_PX) {
      const next = Math.round((baseStyleTop + (top - layoutTop)) * 10) / 10;
      root.style.top = next + 'px';
    }
    if (shiftedBelowBubble) root.dataset.belowWelcomeBubble = '1';
    else delete root.dataset.belowWelcomeBubble;
  }

  /** @param {HTMLElement} root */
  _clearD1SidePark(root) {
    if (!root || root.dataset?.d1RiseSidePark !== '1') return;
    root.style.removeProperty('left');
    root.style.removeProperty('transform');
    root.style.removeProperty('transition');
    delete root.dataset.d1RiseSidePark;
  }

  _startPlacementWatch() {
    this._stopPlacementWatch();
    this._baseTopCss = this.root ? this.root.style.top || '' : null;
    this._applyPlacement();
    if (typeof MutationObserver === 'function' && document.body) {
      this._bubbleObserver = new MutationObserver(() => this._applyPlacement());
      this._bubbleObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['style', 'class', 'hidden', 'data-hint-id']
      });
    }
    if (
      typeof window !== 'undefined' &&
      typeof window.addEventListener === 'function'
    ) {
      this._onViewportChange = () => this._applyPlacement();
      window.addEventListener('resize', this._onViewportChange);
    }
  }

  _stopPlacementWatch() {
    this._bubbleObserver?.disconnect();
    this._bubbleObserver = null;
    if (this._onViewportChange && typeof window !== 'undefined') {
      window.removeEventListener?.('resize', this._onViewportChange);
    }
    this._onViewportChange = null;
    this._baseTopCss = null;
  }

  destroy() {
    this._unsubLocale?.();
    this.hide({ immediate: true });
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .moment-whisper {
        position: absolute;
        left: 50%;
        top: max(12px, env(safe-area-inset-top, 0px));
        bottom: auto;
        z-index: ${Z.OVERLAY_DIM};
        max-width: min(280px, calc(100vw - 56px));
        margin: 0;
        padding: 8px 14px;
        border: 1px solid rgba(196, 165, 116, 0.35);
        border-radius: 999px;
        background: rgba(255, 252, 245, 0.82);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        color: #3a2e22;
        font: inherit;
        font-size: 0.82rem;
        font-weight: 500;
        letter-spacing: 0.01em;
        line-height: 1.35;
        text-align: center;
        cursor: pointer;
        opacity: 0;
        transform: translate(-50%, 8px);
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: auto;
        box-shadow: none;
      }
      .moment-whisper.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
      }
    `;
    document.head.appendChild(style);
  }
}
