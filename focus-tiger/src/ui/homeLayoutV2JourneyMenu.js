/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * D5 quiet entry on the single-layer Home v2 journey strip.
 * Appears after >= 3 completed practices OR >= 3 practiced days (D5 SSOT). Opens a four-item menu that reuses
 * existing honesty, lotus / imprint, and Practice Paper surfaces.
 */

import { getHomeLayoutV2Phase2IdleStores } from '../core/homeLayoutV2Phase2Stores.js';
import {
  isPracticePaperHidden,
  setPracticePaperHidden
} from '../core/practicePaperFacts.js';
import { t } from '../locales/i18n.js';
import { readColdStartGoalD5PracticeCounts } from '../core/coldStartGoalGate.js';
import {
  D5_JOURNEY_MENU_ITEMS,
  isD5JourneyUnlocked
} from '../core/d5JourneyMenuSsot.js';
import { glassPanelSurfaceDecls } from './glassPanelStyles.js';

export const JOURNEY_MENU_MIN_PRACTICE_DAYS = 3;
export const JOURNEY_MENU_ENTRY_TESTID = 'ft-home-v2-journey-menu-open';
export const JOURNEY_MENU_TESTID = 'ft-home-v2-journey-menu';
export const JOURNEY_MENU_EXPLAIN_TESTID = 'ft-home-v2-journey-explain';
export const JOURNEY_MENU_STYLE_ID = 'ft-home-v2-journey-menu-styles';

// SSOT shared with the orientation card D5 menu (d5JourneyMenuSsot.js).
const MENU_ITEMS = D5_JOURNEY_MENU_ITEMS;

/** @type {((event: KeyboardEvent) => void) | null} */
let onDocKey = null;
/** @type {((event: Event) => void) | null} */
let onDocPointer = null;
/** @type {HomeLayoutV2JourneyMenuHandlers | null} */
let activeHandlers = null;
/** Which copy the light note card currently shows. */
let explainVariant = 'explain';
/** @type {(key: string) => string} */
let activeTranslate = t;

/**
 * @typedef {{
 *   openHonesty?: () => void,
 *   openLotusOrImprint?: () => void,
 *   openPracticePaper?: () => void
 * }} HomeLayoutV2JourneyMenuHandlers
 */

/**
 * @param {unknown} practiceDayCount
 * @returns {boolean}
 */
export function shouldShowHomeLayoutV2JourneyMenu(
  practiceDayCount,
  completedPracticeCount = 0
) {
  return isD5JourneyUnlocked({
    practiceDays: practiceDayCount,
    completedSessions: completedPracticeCount
  });
}

/**
 * Completed practices from the same canonical source as the orientation card
 * D5 gate (JourneyLog entries).
 * @returns {number}
 */
function readCompletedPracticeCount() {
  try {
    return readColdStartGoalD5PracticeCounts(liveStorage()).completedPracticeCount;
  } catch {
    return 0;
  }
}

function liveStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function scrollQuietly(el, block = 'nearest', behavior = 'smooth') {
  if (!el || typeof el.scrollIntoView !== 'function') return;
  try {
    el.scrollIntoView({ behavior, block });
  } catch {
    el.scrollIntoView();
  }
}

function refreshJourneyDetail() {
  getHomeLayoutV2Phase2IdleStores()?.growthJourneyDetailUI?.refreshIfOpen?.();
}

/**
 * @returns {HomeLayoutV2JourneyMenuHandlers}
 */
export function defaultHomeLayoutV2JourneyMenuHandlers() {
  return {
    openHonesty() {
      const honesty = globalThis.window?.__honestyCheckIn;
      if (typeof honesty?.openDurationChoices === 'function') {
        honesty.openDurationChoices({ force: true });
        return;
      }
      const honestyUi = globalThis.window?.__honestyCheckInUI;
      if (typeof honestyUi?.showDurationChoices === 'function') {
        honestyUi.showDurationChoices();
      }
    },
    openLotusOrImprint() {
      const imprint = globalThis.window?.__practiceImprint;
      const resolved =
        typeof imprint?.resolve === 'function' ? imprint.resolve() : null;
      const awarded = Boolean(
        resolved?.menuEntries?.some?.((row) => row?.awarded)
      );
      if (awarded && typeof imprint?.open === 'function') {
        imprint.open({ mode: 'menu' });
        return;
      }
      if (!awarded) {
        // No imprint yet: the imprint card renders nothing, and the lifetime
        // line is already in view, so show a gentle visible note instead.
        showEmptyImprintNote();
        return;
      }
      refreshJourneyDetail();
      const doc = globalThis.document;
      const lotus = doc?.querySelector?.('[data-testid="growth-journey-lotus-row"]');
      const lifetime = doc?.querySelector?.(
        '[data-testid="growth-journey-detail-lifetime"]'
      );
      scrollQuietly(lotus && lotus.hidden !== true ? lotus : lifetime || lotus);
    },
    openPracticePaper() {
      const storage = liveStorage();
      if (isPracticePaperHidden(storage)) {
        setPracticePaperHidden(storage, false);
      }
      const detail = getHomeLayoutV2Phase2IdleStores()?.growthJourneyDetailUI;
      if (detail && typeof detail.open === "function") {
        // T144: Practice Paper opens the same full Where you are panel, focused on Practice Papers.
        detail.open({ focusSection: "papers" });
        refreshJourneyDetail();
        // The panel owns alignment and highlighting. Do not scroll to the inner
        // paper afterwards: that previously overrode the requested position.
        detail.focusPracticePapers?.();
        return;
      }
      refreshJourneyDetail();
      const doc = globalThis.document;
      const paper = doc?.querySelector?.('[data-testid="practice-paper"]');
      const showBtn = doc?.querySelector?.('[data-testid="practice-paper-show"]');
      scrollQuietly(paper || showBtn, 'start', 'auto');
    }
  };
}

/**
 * @param {Document} doc
 */
function injectStyles(doc) {
  if (!doc?.head || doc.getElementById?.(JOURNEY_MENU_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = JOURNEY_MENU_STYLE_ID;
  const glass = glassPanelSurfaceDecls({ strong: true }).join(';');
  style.textContent = `
    body.ft-home-layout-v2 .ft-home-v2-journey-strip {
      position: relative;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-strip-head {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-strip-head .ft-home-v2-journey-stages {
      flex: 1 1 auto;
      min-width: 0;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-menu-open {
      flex: 0 0 auto;
      margin: 0;
      padding: 0 2px;
      border: 0;
      background: transparent;
      color: rgba(74, 58, 40, 0.62);
      font: inherit;
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: 0.01em;
      cursor: pointer;
      white-space: nowrap;
      pointer-events: auto;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-menu-open[hidden] {
      display: none !important;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-menu,
    body.ft-home-layout-v2 .ft-home-v2-journey-explain {
      position: absolute;
      right: 0;
      bottom: calc(100% + 8px);
      min-width: 220px;
      max-width: min(320px, calc(100vw - 48px));
      padding: 8px;
      ${glass};
      color: rgba(74, 58, 40, 0.9);
      pointer-events: auto;
    }
    /* Overlay over the right column's Practice log card: near-opaque warm fill so
       the card title/subtitle never bleed through the menu items. */
    body.ft-home-layout-v2 .ft-home-v2-journey-menu {
      background: rgba(255, 252, 245, 0.98);
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-menu[hidden],
    body.ft-home-layout-v2 .ft-home-v2-journey-explain[hidden] {
      display: none !important;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-menu button[data-journey-menu-item] {
      display: block;
      width: 100%;
      margin: 0;
      padding: 8px 10px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      text-align: left;
      cursor: pointer;
      color: inherit;
      font: inherit;
      font-size: 0.8rem;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-menu button[data-journey-menu-item]:hover,
    body.ft-home-layout-v2 .ft-home-v2-journey-menu button[data-journey-menu-item]:focus-visible {
      background: rgba(138, 106, 61, 0.1);
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-explain h2 {
      margin: 0 0 6px;
      font-size: 0.86rem;
      font-weight: 650;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-explain p {
      margin: 0 0 6px;
      font-size: 0.76rem;
      line-height: 1.4;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-explain button {
      margin-top: 4px;
      padding: 4px 0;
      border: 0;
      background: transparent;
      color: rgba(74, 58, 40, 0.72);
      font: inherit;
      font-size: 0.74rem;
      cursor: pointer;
    }
  `;
  doc.head.appendChild(style);
}

/**
 * @param {HTMLElement} strip
 * @returns {HTMLElement}
 */
function ensureStripHead(strip) {
  let head = strip.querySelector?.('.ft-home-v2-journey-strip-head');
  if (head) return head;
  const doc = strip.ownerDocument;
  head = doc.createElement('div');
  head.className = 'ft-home-v2-journey-strip-head';
  const stages = strip.querySelector?.('.ft-home-v2-journey-stages');
  if (stages) {
    strip.insertBefore(head, stages);
    head.appendChild(stages);
  } else {
    strip.insertBefore(head, strip.firstChild);
  }
  return head;
}

/**
 * @param {Document} doc
 * @param {HTMLElement} strip
 * @param {(key: string) => string} translate
 */
function ensureMenuChrome(doc, strip, translate) {
  injectStyles(doc);
  const head = ensureStripHead(strip);
  let entry = strip.querySelector?.(`[data-testid="${JOURNEY_MENU_ENTRY_TESTID}"]`);
  if (!entry) {
    entry = doc.createElement('button');
    entry.type = 'button';
    entry.className = 'ft-home-v2-journey-menu-open';
    entry.dataset.testid = JOURNEY_MENU_ENTRY_TESTID;
    entry.setAttribute('aria-haspopup', 'menu');
    entry.setAttribute('aria-expanded', 'false');
    head.appendChild(entry);
    entry.addEventListener('click', (event) => {
      event.stopPropagation?.();
      const menu = strip.querySelector?.(`[data-testid="${JOURNEY_MENU_TESTID}"]`);
      const open = menu && menu.hidden === false;
      setMenuOpen(strip, !open, translate);
    });
  }
  entry.textContent = translate('JOURNEY_MENU_OPEN');
  entry.setAttribute('aria-label', translate('JOURNEY_MENU_OPEN'));

  let menu = strip.querySelector?.(`[data-testid="${JOURNEY_MENU_TESTID}"]`);
  if (!menu) {
    menu = doc.createElement('div');
    menu.className = 'ft-home-v2-journey-menu';
    menu.dataset.testid = JOURNEY_MENU_TESTID;
    menu.setAttribute('role', 'menu');
    menu.hidden = true;
    for (const item of MENU_ITEMS) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.dataset.journeyMenuItem = item.id;
      btn.dataset.testid = `ft-home-v2-journey-menu-${item.id}`;
      btn.setAttribute('role', 'menuitem');
      btn.addEventListener('click', (event) => {
        event.stopPropagation?.();
        activateMenuItem(strip, item.id, translate);
      });
      menu.appendChild(btn);
    }
    strip.appendChild(menu);
  }
  menu.querySelectorAll?.('button[data-journey-menu-item]')?.forEach?.((btn) => {
    const id = btn.getAttribute('data-journey-menu-item');
    const row = MENU_ITEMS.find((item) => item.id === id);
    if (row) btn.textContent = translate(row.labelKey);
  });

  let explain = strip.querySelector?.(`[data-testid="${JOURNEY_MENU_EXPLAIN_TESTID}"]`);
  if (!explain) {
    explain = doc.createElement('div');
    explain.className = 'ft-home-v2-journey-explain';
    explain.dataset.testid = JOURNEY_MENU_EXPLAIN_TESTID;
    explain.setAttribute('role', 'dialog');
    explain.hidden = true;
    const title = doc.createElement('h2');
    title.className = 'ft-home-v2-journey-explain-title';
    const body = doc.createElement('p');
    body.className = 'ft-home-v2-journey-explain-body';
    const marks = doc.createElement('p');
    marks.className = 'ft-home-v2-journey-explain-marks';
    const closeBtn = doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ft-home-v2-journey-explain-close';
    closeBtn.dataset.testid = 'ft-home-v2-journey-explain-close';
    closeBtn.addEventListener('click', (event) => {
      event.stopPropagation?.();
      setExplainOpen(strip, false, translate);
    });
    explain.append(title, body, marks, closeBtn);
    strip.appendChild(explain);
  }
  paintExplain(explain, translate);
  bindDismiss(doc, strip);
  return { entry, menu, explain };
}

/**
 * @param {HTMLElement} explain
 * @param {(key: string) => string} translate
 */
function showEmptyImprintNote() {
  const doc = globalThis.document;
  const strip = doc?.querySelector?.('.ft-home-v2-journey-strip');
  if (!strip) return;
  explainVariant = 'empty-imprint';
  setExplainOpen(strip, true, activeTranslate);
}

function paintExplain(explain, translate) {
  const title = explain.querySelector?.('.ft-home-v2-journey-explain-title');
  const body = explain.querySelector?.('.ft-home-v2-journey-explain-body');
  const marks = explain.querySelector?.('.ft-home-v2-journey-explain-marks');
  const closeBtn = explain.querySelector?.('.ft-home-v2-journey-explain-close');
  const empty = explainVariant === 'empty-imprint';
  if (title) {
    title.textContent = empty ? '' : translate('JOURNEY_MENU_EXPLAIN_TITLE');
    title.hidden = empty;
  }
  if (body) {
    body.textContent = translate(
      empty ? 'JOURNEY_MENU_IMPRINT_EMPTY' : 'JOURNEY_MENU_EXPLAIN_BODY'
    );
  }
  if (marks) {
    marks.textContent = empty ? '' : translate('JOURNEY_MENU_EXPLAIN_MARKS');
    marks.hidden = empty;
  }
  if (closeBtn) closeBtn.textContent = translate('JOURNEY_MENU_CLOSE');
}

/**
 * @param {HTMLElement} strip
 * @param {boolean} open
 * @param {(key: string) => string} translate
 */
function setMenuOpen(strip, open, translate) {
  const menu = strip.querySelector?.(`[data-testid="${JOURNEY_MENU_TESTID}"]`);
  const entry = strip.querySelector?.(`[data-testid="${JOURNEY_MENU_ENTRY_TESTID}"]`);
  if (menu) menu.hidden = !open;
  if (entry) entry.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) setExplainOpen(strip, false, translate);
}

/**
 * @param {HTMLElement} strip
 * @param {boolean} open
 * @param {(key: string) => string} translate
 */
function setExplainOpen(strip, open, translate) {
  const explain = strip.querySelector?.(`[data-testid="${JOURNEY_MENU_EXPLAIN_TESTID}"]`);
  if (!explain) return;
  if (open) paintExplain(explain, translate);
  explain.hidden = !open;
}

/**
 * @param {HTMLElement} strip
 * @param {string | null} itemId
 * @param {(key: string) => string} translate
 */
function activateMenuItem(strip, itemId, translate) {
  const handlers = activeHandlers || defaultHomeLayoutV2JourneyMenuHandlers();
  setMenuOpen(strip, false, translate);
  if (itemId === 'explain') {
    explainVariant = 'explain';
    setExplainOpen(strip, true, translate);
    return;
  }
  setExplainOpen(strip, false, translate);
  if (itemId === 'lotus') handlers.openLotusOrImprint?.();
  if (itemId === 'honesty') handlers.openHonesty?.();
  if (itemId === 'paper') handlers.openPracticePaper?.();
}

/**
 * @param {Document} doc
 * @param {HTMLElement} strip
 */
function bindDismiss(doc, strip) {
  if (onDocKey || !doc?.addEventListener) return;
  onDocKey = (event) => {
    if (event.key !== 'Escape') return;
    const live = doc.querySelector?.('.ft-home-v2-journey-strip');
    if (!live) return;
    setExplainOpen(live, false, t);
    setMenuOpen(live, false, t);
  };
  onDocPointer = (event) => {
    const live = doc.querySelector?.('.ft-home-v2-journey-strip') || strip;
    const target = event.target;
    if (live?.contains?.(target)) return;
    setExplainOpen(live, false, t);
    setMenuOpen(live, false, t);
  };
  doc.addEventListener('keydown', onDocKey);
  doc.addEventListener('pointerdown', onDocPointer, true);
}

/**
 * @param {{
 *   doc?: Document,
 *   practiceDayCount?: unknown,
 *   completedPracticeCount?: unknown,
 *   translate?: (key: string) => string,
 *   handlers?: HomeLayoutV2JourneyMenuHandlers | null,
 *   visible?: boolean
 * }} [opts]
 */
export function syncHomeLayoutV2JourneyMenu(opts = {}) {
  const doc = opts.doc || (typeof document !== 'undefined' ? document : null);
  if (!doc?.querySelector) return;
  const strip = doc.querySelector('.ft-home-v2-journey-strip');
  if (!strip) return;
  const translate = opts.translate || t;
  activeHandlers = opts.handlers || defaultHomeLayoutV2JourneyMenuHandlers();
  activeTranslate = translate;
  const { entry } = ensureMenuChrome(doc, strip, translate);
  const show =
    opts.visible !== false &&
    shouldShowHomeLayoutV2JourneyMenu(
      opts.practiceDayCount,
      opts.completedPracticeCount ?? readCompletedPracticeCount()
    );
  entry.hidden = !show;
  if (!show) {
    setMenuOpen(strip, false, translate);
    setExplainOpen(strip, false, translate);
  }
}

/**
 * Run one D5 journey item through the same path a journey-strip menu click uses.
 * Used by the orientation card D5 menu so both surfaces share behaviour.
 *
 * @param {string} itemId one of D5_JOURNEY_MENU_ITEMS ids
 * @param {{ doc?: Document, translate?: (key: string) => string }} [opts]
 * @returns {boolean}
 */
export function activateHomeLayoutV2JourneyMenuItem(itemId, opts = {}) {
  if (!D5_JOURNEY_MENU_ITEMS.some((row) => row.id === itemId)) return false;
  const doc = opts.doc || (typeof document !== 'undefined' ? document : null);
  const strip = doc?.querySelector?.('.ft-home-v2-journey-strip');
  if (!strip) return false;
  activateMenuItem(strip, itemId, opts.translate || t);
  return true;
}

/** @returns {void} */
export function resetHomeLayoutV2JourneyMenuForTests() {
  activeHandlers = null;
  explainVariant = 'explain';
  activeTranslate = t;
  if (typeof document !== 'undefined') {
    if (onDocKey) document.removeEventListener?.('keydown', onDocKey);
    if (onDocPointer) {
      document.removeEventListener?.('pointerdown', onDocPointer, true);
    }
  }
  onDocKey = null;
  onDocPointer = null;
}
