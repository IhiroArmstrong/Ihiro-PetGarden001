/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Shared optional 3–5 step guide disclosure ("See the steps along this path")
 * rendered inline on D1–D5 landing surfaces.
 *
 * Design rules:
 * - Collapsed by default and NEVER auto-opens.
 * - Inline inside the landing surface container (no backdrop mask, no spotlight,
 *   no arrow tour, no Help Center detour, no new Z_INDEX.md entry).
 * - Plain user language only; zero internal UJ IDs.
 */

import { onLocaleChange } from '../locales/i18n.js';
import { tColdStartFlowCopy } from './coldStartFlowMenuCopy.js';

const STYLE_ID = 'ft-path-step-guide-styles-v1';

/**
 * SSOT mapping every D1–D5 flow-menu itemId to its landing-surface host IDs
 * and 3–5 plain-language step keys.
 */
export const PATH_STEP_GUIDE_CATALOG = Object.freeze({
  // D1 Focus without the noise (4 flows)
  'd1-full-sit': Object.freeze({
    direction: 'study-work',
    // The sit chooser ("How Shall We Sit?") is the panel inside #session-start-dock.
    // 'companion-mode-picker' is only an Escape-layer id, never a DOM id.
    targetIds: Object.freeze(['session-start-dock']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D1_FULL_SIT_1',
      'PATH_STEP_GUIDE_D1_FULL_SIT_2',
      'PATH_STEP_GUIDE_D1_FULL_SIT_3'
    ])
  }),
  'd1-direct-sit': Object.freeze({
    direction: 'study-work',
    // Direct sit starts the session at once and lands on the focusing overlay.
    // ('focus-controls' / 'session-status-bar' never existed as DOM ids.)
    targetIds: Object.freeze(['ui-overlay']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D1_DIRECT_25_1',
      'PATH_STEP_GUIDE_D1_DIRECT_25_2',
      'PATH_STEP_GUIDE_D1_DIRECT_25_3'
    ])
  }),
  'd1-focus-space': Object.freeze({
    direction: 'study-work',
    targetIds: Object.freeze(['ft-wide-more-menu']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D1_FOCUS_SPACE_1',
      'PATH_STEP_GUIDE_D1_FOCUS_SPACE_2',
      'PATH_STEP_GUIDE_D1_FOCUS_SPACE_3'
    ])
  }),
  'd1-desktop-shortcuts': Object.freeze({
    direction: 'study-work',
    targetIds: Object.freeze(['ft-wide-more-menu']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D1_DESKTOP_SHORTCUTS_1',
      'PATH_STEP_GUIDE_D1_DESKTOP_SHORTCUTS_2',
      'PATH_STEP_GUIDE_D1_DESKTOP_SHORTCUTS_3'
    ])
  }),

  // D2 Reset between moments (5 flows)
  'd2-micro-ritual': Object.freeze({
    direction: 'breath',
    targetIds: Object.freeze(['micro-ritual']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D2_BREATH_RESET_1',
      'PATH_STEP_GUIDE_D2_BREATH_RESET_2',
      'PATH_STEP_GUIDE_D2_BREATH_RESET_3'
    ])
  }),
  'd2-grounding': Object.freeze({
    direction: 'breath',
    targetIds: Object.freeze(['ground-exercise-choice']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D2_GROUNDING_1',
      'PATH_STEP_GUIDE_D2_GROUNDING_2',
      'PATH_STEP_GUIDE_D2_GROUNDING_3'
    ])
  }),
  'd2-transition-ritual': Object.freeze({
    direction: 'breath',
    targetIds: Object.freeze(['ritual-flow']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D2_TRANSITION_RITUAL_1',
      'PATH_STEP_GUIDE_D2_TRANSITION_RITUAL_2',
      'PATH_STEP_GUIDE_D2_TRANSITION_RITUAL_3'
    ])
  }),
  'd2-five-moments': Object.freeze({
    direction: 'breath',
    targetIds: Object.freeze(['five-moments-compass']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D2_FIVE_MOMENTS_1',
      'PATH_STEP_GUIDE_D2_FIVE_MOMENTS_2',
      'PATH_STEP_GUIDE_D2_FIVE_MOMENTS_3'
    ])
  }),
  'd2-my-practices': Object.freeze({
    direction: 'breath',
    targetIds: Object.freeze(['custom-rituals-library-panel']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D2_MY_PRACTICES_1',
      'PATH_STEP_GUIDE_D2_MY_PRACTICES_2',
      'PATH_STEP_GUIDE_D2_MY_PRACTICES_3'
    ])
  }),

  // D3 Go deeper into stillness (5 flows)
  'd3-arrival': Object.freeze({
    direction: 'mindfulness',
    targetIds: Object.freeze(['arrival-practice']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D3_ARRIVAL_1',
      'PATH_STEP_GUIDE_D3_ARRIVAL_2',
      'PATH_STEP_GUIDE_D3_ARRIVAL_3'
    ])
  }),
  'd3-guided-meditation': Object.freeze({
    direction: 'mindfulness',
    targetIds: Object.freeze(['guided-meditation']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D3_GUIDED_MEDITATION_1',
      'PATH_STEP_GUIDE_D3_GUIDED_MEDITATION_2',
      'PATH_STEP_GUIDE_D3_GUIDED_MEDITATION_3'
    ])
  }),
  'd3-inquiry': Object.freeze({
    direction: 'mindfulness',
    targetIds: Object.freeze(['contemplative-inquiry-card']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D3_INQUIRY_1',
      'PATH_STEP_GUIDE_D3_INQUIRY_2',
      'PATH_STEP_GUIDE_D3_INQUIRY_3'
    ])
  }),
  'd3-daily-noticing': Object.freeze({
    direction: 'mindfulness',
    targetIds: Object.freeze(['daily-noticing-card']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D3_DAILY_NOTICING_1',
      'PATH_STEP_GUIDE_D3_DAILY_NOTICING_2',
      'PATH_STEP_GUIDE_D3_DAILY_NOTICING_3'
    ])
  }),
  'd3-zen-gifts': Object.freeze({
    direction: 'mindfulness',
    targetIds: Object.freeze(['ft-wide-more-menu', 'daily-zen-quote-card']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D3_ZEN_GIFTS_1',
      'PATH_STEP_GUIDE_D3_ZEN_GIFTS_2',
      'PATH_STEP_GUIDE_D3_ZEN_GIFTS_3'
    ])
  }),

  // D4 A quiet place for my thoughts (5 flows)
  'd4-thought-drop': Object.freeze({
    direction: 'confide',
    targetIds: Object.freeze(['confide-to-yin-card']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D4_CONFIDE_1',
      'PATH_STEP_GUIDE_D4_CONFIDE_2',
      'PATH_STEP_GUIDE_D4_CONFIDE_3'
    ])
  }),
  'd4-inner-mirror': Object.freeze({
    direction: 'confide',
    targetIds: Object.freeze(['yin-personal-memory', 'confide-to-yin-card']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D4_INNER_MIRROR_1',
      'PATH_STEP_GUIDE_D4_INNER_MIRROR_2',
      'PATH_STEP_GUIDE_D4_INNER_MIRROR_3'
    ])
  }),
  'd4-yin-memory': Object.freeze({
    direction: 'confide',
    targetIds: Object.freeze(['yin-personal-memory']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D4_YIN_MEMORY_1',
      'PATH_STEP_GUIDE_D4_YIN_MEMORY_2',
      'PATH_STEP_GUIDE_D4_YIN_MEMORY_3'
    ])
  }),
  'd4-quiet-together': Object.freeze({
    direction: 'confide',
    targetIds: Object.freeze(['quiet-together-panel', 'focus-circle-panel']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D4_QUIET_TOGETHER_1',
      'PATH_STEP_GUIDE_D4_QUIET_TOGETHER_2',
      'PATH_STEP_GUIDE_D4_QUIET_TOGETHER_3'
    ])
  }),
  'd4-co-practice': Object.freeze({
    direction: 'confide',
    targetIds: Object.freeze(['co-practice-contract-panel']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D4_CO_PRACTICE_1',
      'PATH_STEP_GUIDE_D4_CO_PRACTICE_2',
      'PATH_STEP_GUIDE_D4_CO_PRACTICE_3'
    ])
  }),

  // D5 Your Focus (4 flows)
  'd5-marks-and-lotus': Object.freeze({
    direction: 'growth-journey',
    targetIds: Object.freeze([
      'ft-home-v2-journey-explain',
      'practice-imprint-card',
      'growth-journey-detail',
      'ft-home-v2-journey-strip'
    ]),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D5_MARKS_LOTUS_1',
      'PATH_STEP_GUIDE_D5_MARKS_LOTUS_2',
      'PATH_STEP_GUIDE_D5_MARKS_LOTUS_3'
    ])
  }),
  'd5-seven-day-paper': Object.freeze({
    direction: 'growth-journey',
    targetIds: Object.freeze(['growth-journey-detail', 'ft-home-v2-journey-strip']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D5_SEVEN_DAY_PAPER_1',
      'PATH_STEP_GUIDE_D5_SEVEN_DAY_PAPER_2',
      'PATH_STEP_GUIDE_D5_SEVEN_DAY_PAPER_3'
    ])
  }),
  'd5-log-elsewhere': Object.freeze({
    direction: 'growth-journey',
    targetIds: Object.freeze(['honesty-check-in', 'ft-home-v2-journey-strip']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D5_LOG_ELSEWHERE_1',
      'PATH_STEP_GUIDE_D5_LOG_ELSEWHERE_2',
      'PATH_STEP_GUIDE_D5_LOG_ELSEWHERE_3'
    ])
  }),
  'd5-five-themes': Object.freeze({
    direction: 'growth-journey',
    targetIds: Object.freeze(['ft-home-v2-your-focus']),
    stepKeys: Object.freeze([
      'PATH_STEP_GUIDE_D5_FIVE_THEMES_1',
      'PATH_STEP_GUIDE_D5_FIVE_THEMES_2',
      'PATH_STEP_GUIDE_D5_FIVE_THEMES_3'
    ])
  })
});

/**
 * @param {string} itemId
 */
export function getPathStepGuideDefinition(itemId) {
  if (!itemId || !Object.prototype.hasOwnProperty.call(PATH_STEP_GUIDE_CATALOG, itemId)) {
    return null;
  }
  return PATH_STEP_GUIDE_CATALOG[itemId];
}

/** @type {PathStepGuideDisclosure | null} */
let activeMountedGuide = null;

function injectStyles(doc) {
  if (!doc?.head || doc.getElementById?.(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .ft-path-step-guide {
      margin: 10px 0 2px;
      padding: 8px 10px;
      border-radius: 10px;
      border: 1px solid rgba(44, 31, 20, 0.12);
      background: rgba(255, 252, 246, 0.56);
      color: #2c1f14;
      font-size: 0.84rem;
      line-height: 1.45;
      box-sizing: border-box;
    }
    .ft-path-step-guide__toggle {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 2px 4px;
      border: none;
      border-radius: 6px;
      background: transparent;
      color: inherit;
      font: inherit;
      font-weight: 500;
      cursor: pointer;
      opacity: 0.84;
      transition: opacity 140ms ease, background 140ms ease;
    }
    .ft-path-step-guide__toggle:hover,
    .ft-path-step-guide__toggle:focus-visible {
      opacity: 1;
      background: rgba(44, 31, 20, 0.06);
      outline: none;
    }
    .ft-path-step-guide__list {
      margin: 8px 0 2px;
      padding-left: 18px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .ft-path-step-guide__list[hidden] {
      display: none;
    }
    .ft-path-step-guide__item {
      opacity: 0.88;
    }
    /* Inside the sit chooser card: full card width, tucked under the options. */
    .session-start-dock__panel > .ft-path-step-guide {
      width: 100%;
      margin: 0;
    }
  `;
  doc.head.appendChild(style);
}

/**
 * Lightweight, inline, collapsed-by-default 3–5 step disclosure component.
 */
export class PathStepGuideDisclosure {
  /**
   * @param {HTMLElement} host
   * @param {{ itemId: string, doc?: Document }} options
   */
  constructor(host, options) {
    const def = getPathStepGuideDefinition(options?.itemId);
    if (!host || !def) {
      throw new Error(`Invalid PathStepGuideDisclosure options for itemId: ${options?.itemId}`);
    }
    this._host = host;
    this._doc = options?.doc || host.ownerDocument || (typeof document !== 'undefined' ? document : null);
    this._itemId = options.itemId;
    this._def = def;
    this._expanded = false;

    injectStyles(this._doc);

    this.root = this._doc.createElement('section');
    this.root.className = 'ft-path-step-guide';
    this.root.dataset.testid = 'path-step-guide';
    this.root.dataset.pathId = this._itemId;
    this.root.dataset.expanded = 'false';

    this.toggleBtn = this._doc.createElement('button');
    this.toggleBtn.type = 'button';
    this.toggleBtn.className = 'ft-path-step-guide__toggle';
    this.toggleBtn.dataset.testid = 'path-step-guide-toggle';
    this.toggleBtn.setAttribute('aria-expanded', 'false');
    this.toggleBtn.addEventListener('click', () => this.toggle());

    this.listEl = this._doc.createElement('ol');
    this.listEl.className = 'ft-path-step-guide__list';
    this.listEl.dataset.testid = 'path-step-guide-steps';
    this.listEl.hidden = true;

    this.root.appendChild(this.toggleBtn);
    this.root.appendChild(this.listEl);
    this._host.appendChild(this.root);

    this._refreshTexts();
    this._unsubLocale = onLocaleChange(() => this._refreshTexts());
    this._destroyed = false;
    this._panelObserver = null;
    this._keepInsideSitPanel();
  }

  /**
   * The sit chooser panel rebuilds its children (replaceChildren) on locale
   * change or option-state updates, which would silently drop an inline guide.
   * While the chooser stays open, put the same guide node back (keeping its
   * expanded / collapsed state). Once the chooser is closed (panel hidden) or
   * the guide is destroyed, do not re-attach, so closing cleans up for good.
   */
  _keepInsideSitPanel() {
    const host = this._host;
    const Observer = this._doc?.defaultView?.MutationObserver
      || (typeof MutationObserver === 'function' ? MutationObserver : null);
    if (!Observer || typeof host?.classList?.contains !== 'function') return;
    if (!host.classList.contains('session-start-dock__panel')) return;
    if (typeof host.nodeType !== 'number') return;
    this._panelObserver = new Observer(() => {
      if (this._destroyed) return;
      if (this.root.parentNode === host) return;
      if (host.hidden || host.isConnected === false) return;
      host.appendChild(this.root);
    });
    this._panelObserver.observe(host, { childList: true });
  }

  /** @returns {boolean} */
  isExpanded() {
    return this._expanded;
  }

  /** @returns {void} */
  expand() {
    if (this._expanded) return;
    this._expanded = true;
    this._syncExpanded();
  }

  /** @returns {void} */
  collapse() {
    if (!this._expanded) return;
    this._expanded = false;
    this._syncExpanded();
  }

  /** @returns {boolean} */
  toggle() {
    this._expanded = !this._expanded;
    this._syncExpanded();
    return this._expanded;
  }

  _syncExpanded() {
    this.root.dataset.expanded = this._expanded ? 'true' : 'false';
    this.toggleBtn.setAttribute('aria-expanded', this._expanded ? 'true' : 'false');
    this.listEl.hidden = !this._expanded;
    this._refreshToggleLabel();
  }

  _refreshToggleLabel() {
    const labelKey = this._expanded
      ? 'PATH_STEP_GUIDE_TOGGLE_CLOSE'
      : 'PATH_STEP_GUIDE_TOGGLE_OPEN';
    const chevron = this._expanded ? '▾' : '▸';
    this.toggleBtn.textContent = `${chevron} ${tColdStartFlowCopy(labelKey)}`;
  }

  _refreshTexts() {
    this.root.setAttribute('aria-label', tColdStartFlowCopy('PATH_STEP_GUIDE_ARIA'));
    this._refreshToggleLabel();
    this.listEl.innerHTML = '';
    for (const stepKey of this._def.stepKeys) {
      const li = this._doc.createElement('li');
      li.className = 'ft-path-step-guide__item';
      li.textContent = tColdStartFlowCopy(stepKey);
      this.listEl.appendChild(li);
    }
  }

  destroy() {
    this._destroyed = true;
    this._panelObserver?.disconnect?.();
    this._panelObserver = null;
    this._unsubLocale?.();
    this._unsubLocale = null;
    this.root.remove();
    if (activeMountedGuide === this) {
      activeMountedGuide = null;
    }
  }
}


/** Dock whose inner chooser panel hosts the D1 full-sit step guide. */
export const SESSION_START_DOCK_ID = 'session-start-dock';
const SESSION_START_DOCK_PANEL_SELECTOR = '.session-start-dock__panel';

/**
 * Some landing surfaces are wrappers around the actual card. The sit chooser
 * lives in the panel inside the session start dock; mounting on the dock
 * wrapper would drop the guide below the Sit / hint buttons and keep it
 * visible after the chooser closes. Prefer the inner panel so the guide sits
 * inside the card and hides together with it.
 *
 * @param {HTMLElement} host
 * @returns {HTMLElement}
 */
export function resolvePathStepGuideMountHost(host) {
  if (host?.id !== SESSION_START_DOCK_ID) return host;
  const panel = host.querySelector?.(SESSION_START_DOCK_PANEL_SELECTOR) || null;
  return panel || host;
}

/**
 * Remove any currently mounted landing-surface step guide.
 */
export function clearMountedPathStepGuide() {
  if (activeMountedGuide) {
    activeMountedGuide.destroy();
    activeMountedGuide = null;
  }
}

/**
 * Mount a collapsed-by-default step guide disclosure inline onto the landing
 * surface corresponding to a D1–D5 secondary menu item.
 *
 * @param {string} itemId
 * @param {{ doc?: Document, host?: HTMLElement | null }} [opts]
 * @returns {PathStepGuideDisclosure | null}
 */
export function mountPathStepGuideForSecondaryItem(itemId, opts = {}) {
  const def = getPathStepGuideDefinition(itemId);
  if (!def) return null;

  const doc = opts.doc || (typeof document !== 'undefined' ? document : null);
  let host = opts.host || null;
  if (!host && doc?.getElementById) {
    for (const id of def.targetIds) {
      // Some landing surfaces (e.g. the journey-strip note card) only carry a
      // data-testid, so fall back to that when no element has the id.
      const candidate =
        doc.getElementById(id) ||
        doc.querySelector?.('[data-testid="' + id + '"]') ||
        null;
      if (candidate) {
        host = candidate;
        break;
      }
    }
  }
  if (!host) return null;
  host = resolvePathStepGuideMountHost(host);

  clearMountedPathStepGuide();
  // Also remove any stale disclosure node inside the same host
  const existing = host.querySelector?.('[data-testid="path-step-guide"]');
  existing?.remove?.();

  activeMountedGuide = new PathStepGuideDisclosure(host, { itemId, doc });
  return activeMountedGuide;
}
