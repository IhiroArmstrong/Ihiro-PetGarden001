/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { createSpriteOpeningMediaAdapter } from '../core/coldStartOpeningStageConfig.js';
import {
  markColdStartGoalSeen,
  shouldOfferColdStartGoalCard
} from '../core/coldStartGoalGate.js';
import {
  ColdStartOpeningStageUI,
  COLD_START_OPENING_PENDING_BODY_CLASS
} from './ColdStartOpeningStageUI.js';

/**
 * Practice / ritual surfaces that only exist (or are only un-hidden) while the
 * user is inside that practice. If any of them shows up, the user has already
 * started a ritual or practice, so the first-run opening stage must not cover
 * home when they come back.
 *
 * - `#ritual-flow`: Morning / emotional-reset / work-transition RitualFlow
 *   (created on open, removed on leave / done).
 * - `#micro-ritual`, `#arrival-practice`: created on open, removed on close.
 * - `[data-testid="guided-meditation"]`, `#focus-sit-adjust`: mounted hidden,
 *   un-hidden while the guided meditation / sit session is running.
 */
export const PRACTICE_STARTED_SURFACE_SELECTORS = Object.freeze([
  '#ritual-flow',
  '#micro-ritual',
  '#arrival-practice',
  '[data-testid="guided-meditation"]',
  '#focus-sit-adjust'
]);

function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function matchesPracticeSurface(el) {
  if (!el || el.nodeType !== 1 || typeof el.matches !== 'function') return false;
  for (const selector of PRACTICE_STARTED_SURFACE_SELECTORS) {
    try {
      if (el.matches(selector)) return true;
    } catch {
      /* ignore */
    }
  }
  return false;
}

/**
 * A ritual opened and closed within the same frame is already detached when the
 * observer callback runs, so also look at nodes that were added.
 */
function recordsShowPracticeSurface(records) {
  for (const record of Array.from(records ?? [])) {
    if (!record) continue;
    if (record.type === 'attributes') {
      if (matchesPracticeSurface(record.target) && isShown(record.target)) {
        return true;
      }
      continue;
    }
    for (const node of Array.from(record.addedNodes ?? [])) {
      if (node?.nodeType !== 1) continue;
      if (matchesPracticeSurface(node) && isShown(node)) return true;
      if (typeof node.querySelectorAll === 'function') {
        for (const selector of PRACTICE_STARTED_SURFACE_SELECTORS) {
          let inner = [];
          try {
            inner = Array.from(node.querySelectorAll(selector));
          } catch {
            inner = [];
          }
          if (inner.some((el) => isShown(el))) return true;
        }
      }
    }
  }
  return false;
}

function isShown(el) {
  if (!el) return false;
  if (el.hidden === true) return false;
  if (typeof el.hasAttribute === 'function' && el.hasAttribute('hidden')) {
    return false;
  }
  return true;
}

/**
 * @param {Document | null | undefined} doc
 * @returns {boolean} true when a ritual / practice surface is currently shown.
 */
export function isPracticeSurfaceShown(doc) {
  if (!doc || typeof doc.querySelectorAll !== 'function') return false;
  for (const selector of PRACTICE_STARTED_SURFACE_SELECTORS) {
    let nodes;
    try {
      nodes = doc.querySelectorAll(selector);
    } catch {
      continue;
    }
    for (const node of Array.from(nodes ?? [])) {
      if (isShown(node)) return true;
    }
  }
  return false;
}

/**
 * Watch the document for ritual / practice surfaces. The first time one is
 * shown, persist the cold-start "seen" flag (same flag Skip / finishing the
 * opening writes) so returning home — or reloading later — never re-offers the
 * first-run opening stage. Manual replay from the "?" menu is unaffected.
 *
 * @param {{
 *   doc?: Document | null,
 *   storage?: Storage | null,
 *   MutationObserver?: typeof MutationObserver
 * }} [options]
 * @returns {{ started: boolean, check: () => boolean, disconnect: () => void }}
 */
export function watchPracticeStartedForOpeningStage(options = {}) {
  const doc =
    options.doc !== undefined
      ? options.doc
      : typeof document !== 'undefined'
        ? document
        : null;
  const storage =
    options.storage !== undefined ? options.storage : defaultStorage();
  const Observer =
    options.MutationObserver !== undefined
      ? options.MutationObserver
      : typeof MutationObserver !== 'undefined'
        ? MutationObserver
        : null;

  const state = {
    started: false,
    check(records) {
      if (state.started) return true;
      if (!isPracticeSurfaceShown(doc) && !recordsShowPracticeSurface(records)) {
        return false;
      }
      state.started = true;
      markColdStartGoalSeen(storage);
      state.disconnect();
      return true;
    },
    disconnect() {
      observer?.disconnect?.();
      observer = null;
    }
  };

  /** @type {MutationObserver | null} */
  let observer = null;
  if (doc?.body && typeof Observer === 'function') {
    try {
      observer = new Observer((records) => {
        state.check(records);
      });
      observer.observe(doc.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['hidden']
      });
    } catch {
      observer = null;
    }
  }
  state.check();
  return state;
}

/**
 * Delayed first-run opening stage vs. panels the user already opened.
 *
 * main.js offers the opening stage from maybeOfferColdStartGoalCard():
 *   closeGrowthOverlayCards();   // closes every open glass card first
 *   coldStartOpeningStageUI?.open();
 * so by the time the wrapped open() runs, a panel the user opened (Why
 * Samatia from the top bar "?", Help Center, Sign in, Support, ...) has
 * already been closed by the offer itself. The guard therefore
 * 1. holds back close() / closePanel() on user-openable panels while the
 *    first-run opening is still pending, and
 * 2. when the non-manual open() runs in the same synchronous turn, checks
 *    whether a user panel is visible (or was about to be closed by the offer).
 *    If so the opening stage yields (does not open, does not mark seen) and
 *    the held closes are dropped, so the user's panel stays open. Otherwise
 *    the held closes run unchanged in a microtask.
 * Manual "?" replay ({ manual: true }) is never guarded.
 */

/** Window globals of panels a user can open before the opening stage appears. */
export const OPENING_STAGE_USER_PANEL_GLOBALS = Object.freeze([
  '__whySamatiaDeck',
  '__helpCenter',
  '__supportYin',
  '__emailJourneyRestorePanel',
  '__localPracticeDataPanel',
  '__coldStartGoalCard',
  '__coPracticeContractPanel',
  '__focusCirclePanel',
  '__quietTogetherPanel',
  '__practiceStudyConsentPanel',
  '__yinPersonalMemory',
  '__practiceMarksPanel',
  '__practiceImprintCard',
  '__customRitualsLibraryPanel',
  '__journeyLog',
  '__presenceSignalsPanel',
  '__yinCoinPanel',
  '__confideToYin',
  '__dailyNoticingCard',
  '__zenCinemaCard',
  '__dailyZenQuoteCard',
  '__contemplativeInquiryCard',
  '__mustardSeedCard',
  '__digitalWallpapersCard',
  '__artCollectionPanel',
  '__sanctuaryUnlock',
  '__membershipUnlock',
  '__tipJar',
  '__newsletterCapture',
  '__languagePreference',
  '__growthJourneyDetail',
  '__fiveMomentsCompass',
  '__groundExerciseChoice',
  '__guidedMeditation'
]);

const PANEL_CLOSE_METHODS = Object.freeze(['close', 'closePanel']);

/** Dialog / modal / menu surfaces that count as a user-opened panel. */
export const OPENING_STAGE_USER_PANEL_SELECTOR = [
  '[role="dialog"]',
  '[aria-modal="true"]',
  '#why-samatia-deck-card',
  '#help-center',
  '#yin-support-modal',
  '#email-journey-restore-panel',
  '#ft-wide-more-menu'
].join(',');

/**
 * Panels that show / hide only through hidden (they never carry
 * .is-visible / .open), so a missing visibility class is not "closed".
 */
const HIDDEN_ATTRIBUTE_ONLY_PANEL_IDS = Object.freeze([
  'help-center',
  'email-journey-restore-panel',
  'local-practice-data-panel',
  'ft-wide-more-menu'
]);

const OPENING_STAGE_ROOT_ID = 'cold-start-opening-stage';

function classTokens(el) {
  const raw =
    typeof el.className === 'string'
      ? el.className
      : (el.className?.baseVal ?? el.getAttribute?.('class') ?? '');
  return String(raw || '')
    .split(/\s+/)
    .filter(Boolean);
}

function panelIdentity(el) {
  const ids = [el.id, el.dataset?.testid, el.getAttribute?.('data-testid')];
  return ids.filter(Boolean).map(String);
}

function isOpeningStageNode(el) {
  if (panelIdentity(el).includes(OPENING_STAGE_ROOT_ID)) return true;
  try {
    return Boolean(el.closest?.('#' + OPENING_STAGE_ROOT_ID));
  } catch {
    return false;
  }
}

/**
 * Visible = connected, not the opening stage itself, no hidden /
 * aria-hidden="true" / inline or computed display:none / visibility:hidden /
 * opacity:0 on itself or an ancestor, and — unless the panel only uses
 * hidden — carrying .is-visible or .open.
 * @param {Element} el
 */
export function isUserPanelElementVisible(el) {
  if (!el || el.nodeType !== 1 || el.isConnected === false) return false;
  if (isOpeningStageNode(el)) return false;
  const view = el.ownerDocument?.defaultView;
  let node = el;
  while (node && node.nodeType === 1) {
    if (node.hidden === true) return false;
    if (typeof node.hasAttribute === 'function' && node.hasAttribute('hidden')) {
      return false;
    }
    if (node.getAttribute?.('aria-hidden') === 'true') return false;
    const inline = node.style;
    if (
      inline &&
      (inline.display === 'none' ||
        inline.visibility === 'hidden' ||
        (inline.opacity !== '' &&
          inline.opacity != null &&
          Number(inline.opacity) === 0))
    ) {
      return false;
    }
    if (view && typeof view.getComputedStyle === 'function') {
      try {
        const cs = view.getComputedStyle(node);
        if (cs) {
          if (cs.display === 'none' || cs.visibility === 'hidden') return false;
          if (
            cs.opacity !== '' &&
            cs.opacity != null &&
            Number(cs.opacity) === 0
          ) {
            return false;
          }
        }
      } catch {
        /* ignore */
      }
    }
    node = node.parentElement;
  }
  const tokens = classTokens(el);
  if (tokens.includes('is-visible') || tokens.includes('open')) return true;
  const identity = panelIdentity(el);
  return identity.some((id) => HIDDEN_ATTRIBUTE_ONLY_PANEL_IDS.includes(id));
}

/**
 * @param {Document | null | undefined} doc
 * @returns {boolean} true when a user-opened panel / modal / menu is visible.
 */
export function isAnyUserPanelVisible(doc) {
  if (!doc || typeof doc.querySelectorAll !== 'function') return false;
  let nodes = [];
  try {
    nodes = Array.from(
      doc.querySelectorAll(OPENING_STAGE_USER_PANEL_SELECTOR)
    );
  } catch {
    nodes = [];
  }
  if (nodes.some((el) => isUserPanelElementVisible(el))) return true;
  const classes = doc.body?.classList;
  if (
    classes &&
    typeof classes.contains === 'function' &&
    (classes.contains('ft-wide-more-open') ||
      classes.contains('ft-pref-sheet-embed'))
  ) {
    return true;
  }
  if (typeof doc.querySelector === 'function') {
    try {
      if (doc.querySelector('.ft-narrow-idle-shell.is-sheet-open')) return true;
    } catch {
      /* ignore */
    }
  }
  return false;
}

function panelIsOpen(ui) {
  for (const key of ['isOpen', 'isPanelOpen']) {
    const fn = ui?.[key];
    if (typeof fn === 'function') {
      try {
        if (fn.call(ui) === true) return true;
      } catch {
        /* treat as closed */
      }
    }
  }
  return false;
}

/**
 * Hold back programmatic closes of user panels while the first-run opening
 * stage is still pending, so the wrapped open() can decide whether the offer
 * that closed them must yield.
 */
function createPanelCloseHold({ scope, storage }) {
  /** @type {Array<() => void>} */
  let held = [];
  let flushScheduled = false;
  let yielding = false;
  const wrapped = new WeakSet();

  const firstRunPending = () => {
    try {
      return shouldOfferColdStartGoalCard(storage);
    } catch {
      return false;
    }
  };

  const flush = () => {
    flushScheduled = false;
    const pending = held;
    held = [];
    const drop = yielding;
    yielding = false;
    if (drop) return;
    for (const run of pending) {
      try {
        run();
      } catch {
        /* a panel close failing must not break others */
      }
    }
  };

  const scheduleFlush = () => {
    if (flushScheduled) return;
    flushScheduled = true;
    queueMicrotask(flush);
  };

  const wrapPanel = (ui) => {
    if (!ui || (typeof ui !== 'object' && typeof ui !== 'function')) return;
    for (const method of PANEL_CLOSE_METHODS) {
      const original = ui[method];
      if (typeof original !== 'function' || wrapped.has(original)) continue;
      const replacement = function (...args) {
        if (!yielding && panelIsOpen(ui) && firstRunPending()) {
          held.push(() => original.apply(this, args));
          scheduleFlush();
          return undefined;
        }
        return original.apply(this, args);
      };
      wrapped.add(replacement);
      try {
        ui[method] = replacement;
      } catch {
        /* frozen instance: fall back to visible-panel detection only */
      }
    }
  };

  const install = () => {
    if (!scope) return;
    for (const key of OPENING_STAGE_USER_PANEL_GLOBALS) {
      try {
        wrapPanel(scope[key]);
      } catch {
        /* ignore */
      }
    }
  };

  return {
    install,
    heldCount: () => held.length,
    /** Non-manual opening refused: keep the held panels open. */
    dropHeldCloses() {
      if (held.length) yielding = true;
    }
  };
}


/** Reasons that end a first-run opening and hand off to the orientation card. */
export const OPENING_STAGE_HANDOFF_REASONS = Object.freeze([
  'completed',
  'skip-button',
  'escape',
  'backdrop'
]);

/**
 * After a first-run opening stage ends naturally or is skipped, open the
 * cold-start orientation card when it is still owed (not seen, no practice
 * started). Returns true when the card was opened.
 * @param {{ manual?: boolean, reason?: string } | undefined} info
 * @param {{
 *   storage?: Storage | null,
 *   practiceStarted?: () => boolean,
 *   getGoalCard?: () => { open?: (o?: object) => unknown, isOpen?: () => boolean } | null
 * }} [options]
 * @returns {boolean}
 */
export function offerOrientationCardAfterOpeningStage(info, options = {}) {
  if (!info || info.manual) return false;
  if (!OPENING_STAGE_HANDOFF_REASONS.includes(info.reason)) return false;
  try {
    if (options.practiceStarted?.() === true) return false;
    if (!shouldOfferColdStartGoalCard(options.storage)) return false;
    const card = options.getGoalCard?.();
    if (!card || typeof card.open !== 'function') return false;
    if (card.isOpen?.() === true) return false;
    return card.open() !== false;
  } catch {
    return false;
  }
}


/** Home chrome the opening stage hides. Kept inert until that stage opens. */
export const OPENING_STAGE_PENDING_CHROME_SELECTOR = [
  '#ui-overlay',
  '#ft-home-v2-skeleton-topbar',
  '#ft-home-v2-left',
  '#ft-home-v2-right',
  '#ft-home-v2-skeleton-journey-ghost',
  '#ft-home-v2-journey',
  '.ft-home-v2-journey-strip',
  '#ft-home-v2-skeleton-center-markers',
  '#ft-home-v2-center-stage',
  '.ft-home-v2-center-stage__face',
  '.ft-home-v2-center-stage__dock',
  '.ft-home-v2-design-card',
  '.ft-home-v2-topbar',
  '.ft-home-v2-left-col',
  '.ft-home-v2-right-col',
  '.ft-home-v2-rail',
  '.ft-home-v2-dock',
  '.ft-home-v2-side-col',
  '.ft-wide-more-wrap',
  '.ft-wide-stage-controls',
  '.narrow-idle-shell',
  '.onboarding-hint-chip',
  '.onboarding-hint-bubble',
  '.home-yin-greeting-banner',
  '.in-app-reminder-banner',
  '.ambient-sound-fab',
  '.reminder-pref',
  '.work-end-pref',
  '.desk-start-pref',
  '[data-testid="home-v2-topbar"]',
  '[data-testid="home-v2-left-column"]',
  '[data-testid="home-v2-right-column"]',
  '[data-testid="home-v2-bottom-dock"]'
].join(',');

/** Same product-shell test as main.js productChrome. */
export function isProductChromeSearch(search) {
  try {
    const params = new URLSearchParams(search ?? '');
    return params.get('product') === '1' || params.get('mode') === 'product';
  } catch {
    return false;
  }
}

function eventTargetInPendingChrome(target) {
  if (!target || typeof target.closest !== 'function') return false;
  try {
    return Boolean(target.closest(OPENING_STAGE_PENDING_CHROME_SELECTOR));
  } catch {
    return false;
  }
}

/**
 * The first-run opening is offered only after the welcome sequence (about
 * 6.5s) plus the idle dissolve, and a blocked offer retries every 4s. Until
 * it opens, home chrome would otherwise be visible and clickable, so the
 * later stage interrupts whatever the user started. While the opening is
 * still owed on the product shell, hide and ignore that chrome. Release when
 * the stage opens (it hides the chrome itself) or when the opening is no
 * longer owed.
 */
/**
 * Playwright smoke builds set `FT_QA_BOOT=1` (inlined as `VITE_FT_QA_BOOT`).
 * Those specs open a fresh `/?product=1` and use home chrome before the
 * delayed opening stage. Shipped desktop / production builds do not set it,
 * so a real first visit still holds the chrome.
 * `import.meta.env.X` is written without `env?.` so Vite define inlines it.
 * Node `--test` has no `import.meta.env` and is treated as a shipped build.
 */
export function isOpeningPendingHoldQaBootBuild(flag) {
  if (flag !== undefined) return flag === '1' || flag === true;
  try {
    return import.meta.env.VITE_FT_QA_BOOT === '1';
  } catch {
    return false;
  }
}

function installOpeningPendingHold({ ui, doc, storage, search, practiceWatch, qaBoot }) {
  const body = doc?.body;
  const noop = { release() {}, sync() {}, active: () => false };
  if (!body?.classList) return noop;
  if (!isProductChromeSearch(search)) return noop;
  if (isOpeningPendingHoldQaBootBuild(qaBoot)) return noop;

  let timer = null;
  let listening = false;

  const owed = () => {
    try {
      if (practiceWatch?.started === true) return false;
      return shouldOfferColdStartGoalCard(storage);
    } catch {
      return false;
    }
  };

  const stageOpen = () => {
    try {
      return ui?.isOpen?.() === true;
    } catch {
      return false;
    }
  };

  const onEvent = (event) => {
    if (!body.classList.contains(COLD_START_OPENING_PENDING_BODY_CLASS)) return;
    if (!eventTargetInPendingChrome(event?.target)) return;
    event.preventDefault?.();
    event.stopPropagation?.();
    event.stopImmediatePropagation?.();
  };

  const stopListening = () => {
    if (!listening || typeof doc.removeEventListener !== 'function') return;
    for (const type of ['click', 'pointerdown', 'keydown']) {
      doc.removeEventListener(type, onEvent, true);
    }
    listening = false;
  };

  const release = () => {
    body.classList.remove(COLD_START_OPENING_PENDING_BODY_CLASS);
    stopListening();
    if (timer != null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const sync = () => {
    if (stageOpen() || !owed()) {
      release();
      return;
    }
    body.classList.add(COLD_START_OPENING_PENDING_BODY_CLASS);
  };

  if (!owed() || stageOpen()) return { release, sync, active: () => false };

  sync();
  if (typeof doc.addEventListener === 'function') {
    for (const type of ['click', 'pointerdown', 'keydown']) {
      doc.addEventListener(type, onEvent, true);
    }
    listening = true;
  }
  timer = setInterval(sync, 400);
  timer?.unref?.();

  return {
    release,
    sync,
    active: () => body.classList.contains(COLD_START_OPENING_PENDING_BODY_CLASS)
  };
}

/**
 * @param {HTMLElement} mountRoot
 * @param {object} deps
 * @returns {ColdStartOpeningStageUI}
 */
export function bootstrapColdStartOpeningStageUI(mountRoot, deps) {
  const mediaAdapter =
    deps.mediaAdapter ??
    createSpriteOpeningMediaAdapter(deps.emotionController ?? null);
  const ui = new ColdStartOpeningStageUI(
    mountRoot,
    deps.withIdleOverlayOccupancySync({
      mediaAdapter,
      onOpen: () => {
        deps.ensureIdleBaselineAfterWelcome?.();
        deps.syncInAppReminderBanner?.();
      },
      onClose: () => {
        deps.ensureIdleBaselineAfterWelcome?.();
        deps.syncInAppReminderBanner?.();
      }
    })
  );

  const practiceWatch = watchPracticeStartedForOpeningStage({
    doc: deps.document,
    storage: deps.storage
  });
  const panelScope =
    deps.window !== undefined
      ? deps.window
      : typeof window !== 'undefined'
        ? window
        : typeof globalThis !== 'undefined'
          ? globalThis
          : null;
  const panelDoc = () =>
    deps.document ??
    mountRoot?.ownerDocument ??
    (typeof document !== 'undefined' ? document : null);
  const closeHold = createPanelCloseHold({
    scope: panelScope,
    storage: deps.storage !== undefined ? deps.storage : defaultStorage()
  });
  closeHold.install();
  // Panels created after this bootstrap (e.g. Support) are wrapped before any
  // user interaction or delayed first-card offer can run.
  queueMicrotask(() => closeHold.install());

  const originalOpen = ui.open.bind(ui);
  ui.open = (options = {}) => {
    closeHold.install();
    // First-run offer only: never cover home after a ritual / practice started.
    // "?" menu replay passes { manual: true } and stays available.
    if (!options?.manual && practiceWatch.check()) {
      closeHold.dropHeldCloses();
      return;
    }
    // First-run offer only: never close / cover a panel the user already
    // opened (Why Samatia, Help Center, Preferences, Sign in, Support, ...).
    // Not marked seen, so the opening can still be offered after it closes.
    if (
      !options?.manual &&
      (closeHold.heldCount() > 0 || isAnyUserPanelVisible(panelDoc()))
    ) {
      closeHold.dropHeldCloses();
      return;
    }
    return originalOpen(options);
  };
  ui.practiceStartedWatch = practiceWatch;

  // First run: once the opening stage finishes or is skipped, offer the 4-way
  // orientation card. Seen is written by that card (selection or dismissal),
  // not by the opening stage. Manual "?" replay never chains into the card.
  const previousOnClose = ui.handlers?.onClose;
  if (ui.handlers) {
    ui.handlers.onClose = (info) => {
      previousOnClose?.(info);
      offerOrientationCardAfterOpeningStage(info, {
        storage: deps.storage !== undefined ? deps.storage : defaultStorage(),
        practiceStarted: () => practiceWatch.started === true,
        getGoalCard:
          deps.getColdStartGoalCard ??
          (() =>
            (panelScope && panelScope.__coldStartGoalCard) ||
            (typeof globalThis !== 'undefined'
              ? globalThis.__coldStartGoalCard
              : null))
      });
    };
  }
  const pendingSearch =
    deps.search !== undefined
      ? deps.search
      : (panelScope && panelScope.location && panelScope.location.search) ||
        (typeof location !== 'undefined' ? location.search : '');
  const pendingHold = installOpeningPendingHold({
    ui,
    doc: panelDoc(),
    storage: deps.storage !== undefined ? deps.storage : defaultStorage(),
    search: pendingSearch,
    practiceWatch,
    qaBoot: deps.qaBoot
  });
  const openBeforePendingSync = ui.open;
  ui.open = (options = {}) => {
    const result = openBeforePendingSync(options);
    pendingHold.sync?.();
    return result;
  };
  ui.openingPendingHold = pendingHold;
  return ui;
}
