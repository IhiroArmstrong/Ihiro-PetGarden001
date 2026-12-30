/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Idle / Arrive background lanterns — pointer-events none.
 * Hidden while Focusing or while this tab is contributing breath/ritual.
 * Honest blank when count is 0 or cloud is down.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  QUIET_TOGETHER_PREF_EVENT,
  isQuietTogetherEnabled
} from '../core/quietTogetherPreference.js';
import {
  IDLE_LANTERN_BOTTOM_NARROW_CSS,
  IDLE_LANTERN_BOTTOM_WIDE_CSS,
  IDLE_LANTERN_NARROW_MQ_MAX_PX, IDLE_LANTERN_WIDE_V2_BOTTOM_FLOOR_CSS, IDLE_PRESENCE_ABOVE_GREETING_BOTTOM_CSS
} from '../core/quietTogetherLanternLayout.js';
import {
  readDebugLanternsQueryFlag,
  DEBUG_LANTERNS_GLOBAL_MOCK_COUNT
} from '../core/presenceLanternDebug.js';
import {
  QUIET_TOGETHER_SITTING_EVENT,
  getLanternSittingSnapshot,
  isLanternPresenceClientEnabled
} from '../core/quietTogetherPresence.js';
import { createPresenceLanternShell } from './presenceLanternIcons.js';
import { Z } from './zIndexLayers.js';

const STYLE_ID = 'quiet-together-lanterns-chrome-v1';
const MAX_DOTS = 8;

export class QuietTogetherLanternsChrome {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {Storage | null} [handlers.storage]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      readDefaultLocalStorageOrNull();
    this._focusing = false;
    this._contributing = false;
    this._visibleAllowed = true;
    this._sitting = null;

    this.root = document.createElement('div');
    this.root.id = 'quiet-together-lanterns';
    this.root.className = 'quiet-together-lanterns';
    this.root.hidden = true;
    this.root.dataset.testid = 'quiet-together-lanterns';
    this.root.setAttribute('aria-live', 'polite');

    this.lanterns = document.createElement('div');
    this.lanterns.className = 'quiet-together-lanterns__lanterns';
    this.caption = document.createElement('p');
    this.caption.className = 'quiet-together-lanterns__caption';

    this.root.append(this.lanterns, this.caption);
    mountRoot.appendChild(this.root);
    this._injectStyles();

    this._unsubLocale = onLocaleChange(() => this.refresh());
    this._onPref = () => this.refresh();
    this._onSitting = (event) => {
      const sitting = event?.detail?.sitting;
      if (typeof sitting === 'number') this.setSitting(sitting);
      else this.refresh();
    };
    globalThis.addEventListener?.(QUIET_TOGETHER_PREF_EVENT, this._onPref);
    globalThis.addEventListener?.(QUIET_TOGETHER_SITTING_EVENT, this._onSitting);

    this.refresh();
  }

  /**
   * @param {boolean} visible
   */
  setVisible(visible) {
    this._visibleAllowed = Boolean(visible);
    this.refresh();
  }

  /**
   * First cut does not draw inside Focusing.
   * @param {boolean} focusing
   */
  setFocusing(focusing) {
    this._focusing = Boolean(focusing);
    this.root.classList.toggle('is-focusing', this._focusing);
    this.refresh();
  }

  /**
   * Breath / ritual practice on this tab — contribute heartbeat but hide lanterns.
   * @param {boolean} contributing
   */
  setContributing(contributing) {
    this._contributing = Boolean(contributing);
    this.refresh();
  }

  /**
   * @param {number | null} sitting
   */
  setSitting(sitting) {
    const next =
      sitting == null || !Number.isFinite(sitting)
        ? null
        : Math.max(0, Math.floor(sitting));
    if (next === this._sitting) return;
    this._sitting = next;
    this.refresh();
  }

  refresh() {
    const search =
      typeof globalThis.location?.search === 'string'
        ? globalThis.location.search
        : '';
    const debugLanterns = readDebugLanternsQueryFlag(search);
    const enabled =
      debugLanterns ||
      (isQuietTogetherEnabled(this._storage) &&
        isLanternPresenceClientEnabled({
          storage: this._storage,
          search
        }));
    const snapshot = getLanternSittingSnapshot();
    let sitting = snapshot != null ? snapshot : this._sitting;
    if (debugLanterns && (sitting == null || sitting <= 0)) {
      sitting = DEBUG_LANTERNS_GLOBAL_MOCK_COUNT;
    }
    const show =
      this._visibleAllowed &&
      enabled &&
      !this._focusing &&
      (debugLanterns ||
        (!this._contributing && sitting != null && sitting > 0));

    this.root.hidden = !show;
    this.root.dataset.debugLanterns = debugLanterns ? 'true' : 'false';
    this.root.setAttribute('aria-hidden', show ? 'false' : 'true');
    if (!show) {
      this.caption.textContent = '';
      this.root.removeAttribute('title');
      this.lanterns.replaceChildren();
      return;
    }

    const n = Math.min(sitting, MAX_DOTS);
    if (this.lanterns.childElementCount !== n) {
      this.lanterns.replaceChildren();
      for (let i = 0; i < n; i += 1) {
        this.lanterns.appendChild(createPresenceLanternShell(document, 'global', i));
      }
    }
    const caption =
      sitting === 1
        ? t('QUIET_TOGETHER_LANTERNS_ONE')
        : t('QUIET_TOGETHER_LANTERNS_MANY').replace('{n}', String(sitting));
    const ariaLabel =
      sitting === 1
        ? t('QUIET_TOGETHER_LANTERNS_ARIA_ONE')
        : t('QUIET_TOGETHER_LANTERNS_ARIA_MANY').replace('{n}', String(sitting));
    this.caption.textContent = caption;
    this.root.setAttribute('aria-label', ariaLabel);
    this.root.setAttribute('title', ariaLabel);
    this._scheduleOverlapGuard();
  }

  /**
   * #41: the gold lantern stack + "Someone is sitting quietly." caption is
   * position: fixed. Whenever it would land on left-rail text (or on a
   * transient card such as the arrival / post-sit prompt), yield by hiding
   * until the overlap clears. Re-checked on the next frame, on resize and
   * shortly after, so late layout shifts are caught too.
   */
  _scheduleOverlapGuard() {
    if (typeof document === 'undefined') return;
    this._ensureOverlapWatch();
    const run = () => {
      this._overlapFrame = 0;
      this._applyOverlapGuard();
    };
    if (typeof globalThis.requestAnimationFrame === 'function') {
      if (this._overlapFrame) return;
      this._overlapFrame = globalThis.requestAnimationFrame(run);
    } else {
      run();
    }
    clearTimeout(this._overlapTimer);
    this._overlapTimer = setTimeout(() => this._applyOverlapGuard(), 400);
    clearTimeout(this._overlapLateTimer);
    this._overlapLateTimer = setTimeout(() => this._applyOverlapGuard(), 1200);
  }

  /** Lazily watch resize + DOM/layout changes (kept out of the constructor). */
  _ensureOverlapWatch() {
    if (this._overlapWatchReady || this._destroyed) return;
    this._overlapWatchReady = true;
    this._overlapFrame = 0;
    this._onOverlapRecheck = () => this._scheduleOverlapGuard();
    globalThis.addEventListener?.('resize', this._onOverlapRecheck);
    if (typeof globalThis.MutationObserver === 'function' && document.body) {
      // Cards mount / unmount and classes flip after refresh(); re-measure then.
      this._overlapObserver = new globalThis.MutationObserver(this._onOverlapRecheck);
      this._overlapObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'hidden', 'style', 'aria-hidden']
      });
    }
  }

  _applyOverlapGuard() {
    if (!this.root || this.root.hidden) {
      this._setOverlapYield(false);
      return;
    }
    // Measure the natural box: lift our own yield for the measurement only.
    const wasYielding = this._overlapYield;
    if (wasYielding) this.root.classList.remove(LANTERN_OVERLAP_YIELD_CLASS);
    const overlaps = lanternStackOverlapsObstacles(this.root, document);
    this._setOverlapYield(overlaps);
  }

  _setOverlapYield(on) {
    this._overlapYield = Boolean(on);
    const list = this.root?.classList;
    // Only write when it changes, so the layout observer is not re-triggered.
    if (list && list.contains(LANTERN_OVERLAP_YIELD_CLASS) !== Boolean(on)) {
      list.toggle(LANTERN_OVERLAP_YIELD_CLASS, Boolean(on));
    }
    if (this.root?.dataset) {
      if (on) this.root.dataset.overlapYield = 'true';
      else delete this.root.dataset.overlapYield;
    }
  }

  destroy() {
    this._destroyed = true;
    this._unsubLocale?.();
    globalThis.removeEventListener?.(QUIET_TOGETHER_PREF_EVENT, this._onPref);
    globalThis.removeEventListener?.(QUIET_TOGETHER_SITTING_EVENT, this._onSitting);
    globalThis.removeEventListener?.('resize', this._onOverlapRecheck);
    this._overlapObserver?.disconnect();
    this._overlapObserver = null;
    clearTimeout(this._overlapTimer);
    clearTimeout(this._overlapLateTimer);
    if (this._overlapFrame && typeof globalThis.cancelAnimationFrame === 'function') {
      globalThis.cancelAnimationFrame(this._overlapFrame);
    }
    this.root.remove();
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .quiet-together-lanterns {
        position: fixed;
        left: 18px;
        bottom: ${IDLE_LANTERN_BOTTOM_WIDE_CSS};
        z-index: ${Z.CLUSTER};
        pointer-events: none;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 6px;
        max-width: 42vw;
        opacity: 0.94;
        transition: opacity 280ms ease;
      }
      .quiet-together-lanterns.is-focusing,
      .quiet-together-lanterns[hidden] {
        opacity: 0;
      }
      .quiet-together-lanterns__lanterns {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: flex-end;
      }
      .quiet-together-lanterns__lantern {
        display: inline-flex;
        line-height: 0;
      }
      .quiet-together-lanterns__lantern svg {
        display: block;
        filter: drop-shadow(0 0 6px rgba(232, 196, 110, 0.6));
      }
      .quiet-together-lanterns__caption {
        margin: 0;
        padding: 3px 8px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 500;
        letter-spacing: 0.01em;
        color: rgba(58, 46, 34, 0.88);
        background: rgba(255, 252, 245, 0.72);
        text-shadow: none;
      }
      /* Wide Home v2: keep the caption above the idle greeting at any height. */
      body.ft-home-layout-v2.ft-home-v2-desktop #quiet-together-lanterns.quiet-together-lanterns,
      body.ft-home-layout-v2.ft-home-v2-tablet #quiet-together-lanterns.quiet-together-lanterns {
        bottom: max(
          ${IDLE_LANTERN_WIDE_V2_BOTTOM_FLOOR_CSS},
          ${IDLE_PRESENCE_ABOVE_GREETING_BOTTOM_CSS}
        ) !important;
      }
      @media (max-width: ${IDLE_LANTERN_NARROW_MQ_MAX_PX}px) {
        .quiet-together-lanterns {
          left: 12px;
          bottom: ${IDLE_LANTERN_BOTTOM_NARROW_CSS};
        }
      }
      /* Reflection open: the co-practice caption ("Someone is sitting quietly.")
         otherwise peeks out half-covered at the card's lower-left corner.
         Yield while #tiger-reflection-moment is mounted (it is removed from
         the DOM on close, so the caption returns afterwards). */
      body:has(#tiger-reflection-moment) #quiet-together-lanterns.quiet-together-lanterns {
        visibility: hidden !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }
      /* #41: yield while the stack would overlap left-rail text or a
         transient card (measured by the overlap guard). */
      #quiet-together-lanterns.quiet-together-lanterns.is-overlap-yield {
        visibility: hidden !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }
    `;
    document.head.appendChild(style);
  }
}

/** Class set while the lantern stack yields to overlapping left-rail / card text. */
export const LANTERN_OVERLAP_YIELD_CLASS = 'is-overlap-yield';

/** Left rail + transient cards whose text the lantern caption must never cover. */
export const LANTERN_OVERLAP_OBSTACLE_SELECTOR = [
  '#ft-home-v2-left',
  '#ft-home-v2-skeleton-left-where',
  '#tiger-reflection-moment',
  '#calm-action-arrive-card',
  '#ft-before-after-reflection-prompt',
  '#moment-whisper',
  '#session-start-dock'
].join(', ');

const OVERLAP_EPSILON_PX = 1;

/**
 * Axis-aligned overlap test (pure; exported for unit tests).
 * @param {{ left: number, top: number, right: number, bottom: number } | null | undefined} a
 * @param {{ left: number, top: number, right: number, bottom: number } | null | undefined} b
 * @returns {boolean}
 */
export function lanternRectsOverlap(a, b) {
  if (!a || !b) return false;
  if (a.right - a.left <= 0 || a.bottom - a.top <= 0) return false;
  if (b.right - b.left <= 0 || b.bottom - b.top <= 0) return false;
  return (
    a.left < b.right - OVERLAP_EPSILON_PX &&
    a.right > b.left + OVERLAP_EPSILON_PX &&
    a.top < b.bottom - OVERLAP_EPSILON_PX &&
    a.bottom > b.top + OVERLAP_EPSILON_PX
  );
}

function isRenderedObstacle(el) {
  if (!el || el.hidden) return false;
  const view = el.ownerDocument?.defaultView;
  const cs = view?.getComputedStyle?.(el);
  if (!cs) return true;
  return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) !== 0;
}

/**
 * Visible text-node rects inside an obstacle (falls back to the element box
 * when ranges are unavailable, e.g. non-DOM test stubs).
 * @param {Element} el
 * @returns {Array<{ left: number, top: number, right: number, bottom: number }>}
 */
function obstacleTextRects(el) {
  const doc = el.ownerDocument;
  const rects = [];
  try {
    if (doc?.createTreeWalker && typeof doc.createRange === 'function') {
      const walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */);
      let node = walker.nextNode();
      while (node) {
        if (node.textContent && node.textContent.trim() && isRenderedObstacle(node.parentElement)) {
          const range = doc.createRange();
          range.selectNodeContents(node);
          for (const r of range.getClientRects()) rects.push(r);
        }
        node = walker.nextNode();
      }
      // Cards / pills with a painted box but no text still count as obstacles
      // only for the left rail, which is handled by the caller.
      return rects;
    }
  } catch {
    // fall through to element box
  }
  return [el.getBoundingClientRect()];
}

/**
 * Whether the visible lantern stack overlaps left-rail text or a transient
 * card (Reflection, arrival, post-sit prompt, duration dock).
 * @param {HTMLElement} root
 * @param {Document} doc
 * @returns {boolean}
 */
export function lanternStackOverlapsObstacles(root, doc) {
  if (!root || !doc || typeof root.getBoundingClientRect !== 'function') return false;
  const stack = root.getBoundingClientRect();
  if (!stack || stack.width <= 0 || stack.height <= 0) return false;
  let obstacles = [];
  try {
    obstacles = Array.from(doc.querySelectorAll(LANTERN_OVERLAP_OBSTACLE_SELECTOR));
  } catch {
    return false;
  }
  for (const el of obstacles) {
    if (el === root || root.contains(el) || el.contains(root)) continue;
    if (!isRenderedObstacle(el)) continue;
    const isLeftRail =
      el.id === 'ft-home-v2-left' || el.id === 'ft-home-v2-skeleton-left-where';
    if (isLeftRail) {
      // Left rail: the whole rail box is reserved, so the gold lanterns never
      // sit on the rail even where its text happens to be short.
      if (lanternRectsOverlap(stack, el.getBoundingClientRect())) return true;
      continue;
    }
    for (const r of obstacleTextRects(el)) {
      if (lanternRectsOverlap(stack, r)) return true;
    }
  }
  return false;
}

/**
 * Default storage that degrades to null when the browser blocks site data
 * (reading `localStorage` itself throws SecurityError there).
 * @returns {Storage | null}
 */
function readDefaultLocalStorageOrNull() {
  try {
    return typeof globalThis !== 'undefined'
      ? globalThis.localStorage ?? null
      : null;
  } catch {
    return null;
  }
}
