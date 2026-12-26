/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T120-K2 (Armstrong approved): Mac widescreen (>=900px) Idle full zen-space recede state machine.
 *
 * Hard Red Lines:
 * 1. First frame fully visible; recedes only after 20000ms continuous idle;
 *    pointermove/keydown activity wakes immediately (160ms ease-out CSS transition).
 *    While receded, chrome (rails, journey strip, topbar, peripheral floats, and the
 *    center Begin Practice dock #ft-wide-home-ctas) fades fully to opacity: 0 over
 *    850ms ease-out, leaving only the zen background and Yin.
 *    T120-K2b: the Polaroid outer frame and gray inner frame (#ft-home-v2-center-stage,
 *    a sibling before #sprite-overlay in #app, holding the face and zen-lighting layer)
 *    fade to opacity: 0 too, leaving only Yin on the cushion and the full-screen background.
 * 2. 5 hard-lock categories prevent recede (overlays/menus, peripheral focus,
 *    peripheral hover, initial 20s showcase window, non-Idle states).
 * 3. Opacity-only visual fade — never display:none, visibility:hidden, or unmount.
 * 4. Respects prefers-reduced-motion: reduce (disables auto-recede).
 * 5. Active only on >=900px AND body.ft-home-layout-v2; zero new config switches.
 */

if (import.meta.env) {
  void import('../styles/home-idle-recede.css');
}

export const HOME_IDLE_RECEDE_BODY_CLASS = 'ft-home-idle-receded';
export const HOME_IDLE_RECEDE_DELAY_MS = 20000;
export const HOME_IDLE_RECEDE_WIDE_MQ = '(min-width: 900px)';
export const HOME_IDLE_RECEDE_REDUCED_MOTION_MQ = '(prefers-reduced-motion: reduce)';

export const PERIPHERAL_ZONE_SELECTORS = Object.freeze([
  '#ft-home-v2-left',
  '#ft-home-v2-right',
  '#ft-home-v2-journey',
  '#ft-home-v2-skeleton-topbar',
  '.ft-wide-more',
  // T120-K2: newly faded chrome. Hover/focus inside it must also hold off recede.
  '#ft-wide-home-ctas',
  '.ambient-soundscape__fab',
  '#in-app-reminder-banner',
  '.onboarding-hint-bubble'
]);

const OVERLAY_BODY_CLASSES = Object.freeze([
  'ft-wide-more-open',
  'ft-wide-more-radial-open',
  'ft-home-v2-inbox-open',
  'ft-wide-stage-sound',
  'ft-wide-stage-companion',
  'ft-wide-stage-local-backup',
  'ft-wide-stage-email-journey',
  'ft-wide-stage-co-practice-contract'
]);

const OVERLAY_ELEMENT_SELECTORS = Object.freeze([
  '[aria-modal="true"]',
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="menu"]',
  '.ft-wide-more__menu',
  '.ft-home-v2-journey-menu',
  '#why-samatia-deck',
  '#cold-start-goal-card',
  '#focus-duration-picker',
  '#companion-mode-picker',
  '#confide-to-yin-modal',
  '#support-yin-modal',
  '#help-center-modal',
  '#journey-log-modal',
  '#growth-journey-detail-modal',
  '#language-preference-modal',
  '#honesty-check-in',
  '#daily-noticing-card'
]);

const NON_IDLE_ELEMENT_SELECTORS = Object.freeze([
  '#arrival-practice',
  '#ritual-flow',
  '#tiger-reflection-moment',
  '#focus-sit-adjust'
]);

const PROD_WINDOW_OVERLAY_OPEN_KEYS = Object.freeze([
  '__coldStartOpeningStage',
  '__whySamatiaDeck',
  '__coldStartGoalCard',
  '__confideToYin',
  '__supportYin',
  '__helpCenter',
  '__journeyLog',
  '__growthJourneyDetail',
  '__languagePreference',
  '__focusDurationPicker',
  '__companionModePicker',
  '__fiveMomentsCompass',
  '__dailyNoticingCard',
  '__tipJar',
  '__sanctuaryUnlock',
  '__membershipUnlock',
  '__yinCoinPanel',
  '__dailyZenQuoteCard',
  '__contemplativeInquiryCard',
  '__digitalWallpapersCard',
  '__artCollectionPanel',
  '__zenCinemaCard',
  '__newsletterCapture',
  '__presenceSignalsPanel',
  '__guidedMeditation',
  '__customRitualsLibraryPanel',
  '__customRitualPlayback',
  '__microRitualUI',
  '__ritualFlowUI',
  '__arrivalPractice',
  '__reflectionMoment'
]);

/**
 * @param {Element | null | undefined} el
 * @param {Window | null | undefined} [win]
 * @returns {boolean}
 */
function isElementVisible(el, win) {
  if (!el) return false;
  if (/** @type {HTMLElement} */ (el).hidden === true) return false;
  if (typeof el.getAttribute === 'function') {
    if (el.getAttribute('hidden') !== null) return false;
    if (el.getAttribute('aria-hidden') === 'true') return false;
  }
  if (typeof el.closest === 'function') {
    try {
      if (el.closest('[hidden], [aria-hidden="true"]')) return false;
    } catch {
      // Ignore selector errors in minimal test DOMs.
    }
  }
  const style = /** @type {HTMLElement} */ (el).style;
  if (style && (style.display === 'none' || style.visibility === 'hidden')) {
    return false;
  }
  if (win && typeof win.getComputedStyle === 'function') {
    try {
      const cs = win.getComputedStyle(el);
      if (
        cs &&
        (cs.display === 'none' ||
          cs.visibility === 'hidden' ||
          cs.opacity === '0')
      ) {
        return false;
      }
    } catch {
      // Ignore computed-style errors on detached or stub elements.
    }
    if (typeof el.getBoundingClientRect === 'function') {
      try {
        const rect = el.getBoundingClientRect();
        if (rect && rect.width === 0 && rect.height === 0) {
          return false;
        }
      } catch {
        // Ignore layout errors in stub elements.
      }
    }
  }
  return true;
}

/**
 * @param {Document} doc
 * @param {string} selector
 * @returns {Element[]}
 */
function queryAll(doc, selector) {
  if (!doc || typeof doc.querySelectorAll !== 'function') return [];
  try {
    return Array.from(doc.querySelectorAll(selector));
  } catch {
    return [];
  }
}

/**
 * @param {Document} doc
 * @returns {Element[]}
 */
function getPeripheralZones(doc, win) {
  /** @type {Element[]} */
  const zones = [];
  for (const sel of PERIPHERAL_ZONE_SELECTORS) {
    for (const el of queryAll(doc, sel)) {
      if (isElementVisible(el, win)) zones.push(el);
    }
  }
  return zones;
}

/**
 * @param {Element | EventTarget | null | undefined} target
 * @param {Document} doc
 * @returns {boolean}
 */
function isInsidePeripheralZone(target, doc, win) {
  if (!target || typeof target !== 'object') return false;
  const zones = getPeripheralZones(doc, win);
  for (const zone of zones) {
    if (zone === target) return true;
    if (typeof zone.contains === 'function' && zone.contains(/** @type {Node} */ (target))) {
      return true;
    }
  }
  if (typeof (/** @type {Element} */ (target).closest) === 'function') {
    for (const sel of PERIPHERAL_ZONE_SELECTORS) {
      if (/** @type {Element} */ (target).closest(sel)) return true;
    }
  }
  return false;
}

/**
 * @param {Document} doc
 * @param {Window & Record<string, any>} win
 * @returns {boolean}
 */
export function hasActiveOverlayHardLock(doc, win) {
  const body = doc?.body;
  if (body?.classList) {
    for (const cls of OVERLAY_BODY_CLASSES) {
      if (body.classList.contains(cls)) return true;
    }
  }

  for (const sel of OVERLAY_ELEMENT_SELECTORS) {
    const nodes = queryAll(doc, sel);
    for (const el of nodes) {
      if (isElementVisible(el, win)) return true;
    }
  }

  if (win && typeof win === 'object') {
    for (const key of PROD_WINDOW_OVERLAY_OPEN_KEYS) {
      if (win[key]?.isOpen?.() === true) return true;
    }
    if (win.__honestyBridge?.isVisible?.() === true) return true;
    if (win.__emailJourneyD4?.isSitPromptVisible?.() === true) return true;
    if (
      win.__sessionUiGate?.completionPending === true ||
      win.__sessionUiGate?.postSessionOverlayActive === true
    ) {
      return true;
    }
  }

  return false;
}

/**
 * @param {Document} doc
 * @returns {boolean}
 */
export function isNonIdleHardLock(doc, win) {
  const body = doc?.body;
  if (body?.classList) {
    if (body.classList.contains('ft-wide-show-dock-rise')) return true;
    if (body.classList.contains('ft-narrow-focusing')) return true;
    // When WideIdleMoreMenu is mounted, ft-wide-park-secondary is true strictly in wide Idle.
    const wideCtas =
      typeof doc.getElementById === 'function'
        ? doc.getElementById('ft-wide-home-ctas')
        : null;
    if (wideCtas && !body.classList.contains('ft-wide-park-secondary')) {
      return true;
    }
  }

  for (const sel of NON_IDLE_ELEMENT_SELECTORS) {
    const nodes = queryAll(doc, sel);
    for (const el of nodes) {
      if (isElementVisible(el, win)) return true;
    }
  }

  const focusingNodes = queryAll(doc, '.is-focusing');
  for (const el of focusingNodes) {
    if (isElementVisible(el, win)) return true;
  }

  return false;
}

/**
 * @param {Document} doc
 * @returns {boolean}
 */
export function hasPeripheralFocusHardLock(doc, win) {
  const active = doc?.activeElement;
  if (!active || active === doc.body || active === doc.documentElement) {
    return false;
  }
  return isInsidePeripheralZone(active, doc, win);
}

/**
 * @param {Document} doc
 * @param {boolean} pointerInPeripheral
 * @returns {boolean}
 */
export function hasPeripheralHoverHardLock(doc, pointerInPeripheral, win) {
  if (pointerInPeripheral) return true;
  for (const zone of getPeripheralZones(doc, win)) {
    try {
      if (typeof zone.matches === 'function' && zone.matches(':hover')) {
        return true;
      }
    } catch {
      // Ignore pseudo-class errors in minimal test DOMs.
    }
  }
  return false;
}

/**
 * Create a testable idle-recede controller for Mac widescreen Home v2.
 *
 * @param {{
 *   win?: Window & Record<string, any>,
 *   doc?: Document,
 *   delayMs?: number,
 *   matchMedia?: (query: string) => { matches: boolean, addEventListener?: Function, removeEventListener?: Function },
 *   setTimeout?: typeof globalThis.setTimeout,
 *   clearTimeout?: typeof globalThis.clearTimeout,
 *   MutationObserver?: typeof globalThis.MutationObserver
 * }} [options]
 */
export function createHomeLayoutV2IdleRecede(options = {}) {
  const win = options.win ?? (typeof window !== 'undefined' ? window : null);
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : null);
  const delayMs = options.delayMs ?? HOME_IDLE_RECEDE_DELAY_MS;
  const matchMediaFn =
    options.matchMedia ??
    (win && typeof win.matchMedia === 'function'
      ? (q) => win.matchMedia(q)
      : null);
  const setTimer = options.setTimeout ?? globalThis.setTimeout.bind(globalThis);
  const clearTimer =
    options.clearTimeout ?? globalThis.clearTimeout.bind(globalThis);
  const MutationObs =
    options.MutationObserver ??
    (typeof MutationObserver !== 'undefined' ? MutationObserver : null);

  let enabled = false;
  let started = false;
  let receded = false;
  let pointerInPeripheral = false;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timerId = null;
  /** @type {MutationObserver | null} */
  let observer = null;
  /** @type {{ matches: boolean, addEventListener?: Function, removeEventListener?: Function } | null} */
  let wideMql = null;
  /** @type {{ matches: boolean, addEventListener?: Function, removeEventListener?: Function } | null} */
  let reducedMotionMql = null;

  function isWideViewport() {
    if (wideMql) return Boolean(wideMql.matches);
    if (matchMediaFn) return Boolean(matchMediaFn(HOME_IDLE_RECEDE_WIDE_MQ)?.matches);
    const w = Number(win?.innerWidth);
    return Number.isFinite(w) && w >= 900;
  }

  function isReducedMotion() {
    if (reducedMotionMql) return Boolean(reducedMotionMql.matches);
    if (matchMediaFn) {
      return Boolean(matchMediaFn(HOME_IDLE_RECEDE_REDUCED_MOTION_MQ)?.matches);
    }
    return false;
  }

  function isHomeV2Active() {
    return Boolean(doc?.body?.classList?.contains('ft-home-layout-v2'));
  }

  function isHardLocked() {
    if (!enabled || !doc || !win) return true;
    if (!isHomeV2Active()) return true;
    if (!isWideViewport()) return true;
    if (isReducedMotion()) return true;
    if (isNonIdleHardLock(doc, win)) return true;
    if (hasActiveOverlayHardLock(doc, win)) return true;
    if (hasPeripheralFocusHardLock(doc, win)) return true;
    if (hasPeripheralHoverHardLock(doc, pointerInPeripheral, win)) return true;
    return false;
  }

  function clearScheduledTimer() {
    if (timerId !== null) {
      clearTimer(timerId);
      timerId = null;
    }
  }

  function setReceded(next) {
    receded = Boolean(next);
    doc?.body?.classList?.toggle(HOME_IDLE_RECEDE_BODY_CLASS, receded);
  }

  function scheduleRecede() {
    clearScheduledTimer();
    if (isHardLocked()) return;
    timerId = setTimer(() => {
      timerId = null;
      if (isHardLocked()) {
        setReceded(false);
        return;
      }
      setReceded(true);
    }, delayMs);
  }

  function wakeAndReset() {
    if (receded) setReceded(false);
    if (isHardLocked()) {
      clearScheduledTimer();
      return;
    }
    scheduleRecede();
  }

  function sync() {
    if (isHardLocked()) {
      clearScheduledTimer();
      if (receded) setReceded(false);
      return;
    }
    if (!receded && timerId === null) {
      scheduleRecede();
    }
  }

  /** @param {Event} ev */
  function onPointerMove(ev) {
    pointerInPeripheral = isInsidePeripheralZone(ev?.target, doc, win);
    wakeAndReset();
  }

  /** @param {Event} ev */
  function onPointerOver(ev) {
    if (isInsidePeripheralZone(ev?.target, doc, win)) {
      pointerInPeripheral = true;
      wakeAndReset();
    }
  }

  /** @param {Event} ev */
  function onPointerOut(ev) {
    const related = /** @type {PointerEvent} */ (ev)?.relatedTarget;
    pointerInPeripheral = isInsidePeripheralZone(related, doc, win);
    if (!pointerInPeripheral) {
      sync();
    }
  }

  function onActivity() {
    wakeAndReset();
  }

  /** @param {Event} ev */
  function onFocusIn(ev) {
    if (isInsidePeripheralZone(ev?.target, doc, win)) {
      clearScheduledTimer();
      if (receded) setReceded(false);
      return;
    }
    wakeAndReset();
  }

  function onFocusOut() {
    if (!hasPeripheralFocusHardLock(doc, win)) {
      sync();
    }
  }

  function onMediaChange() {
    sync();
  }

  function start() {
    if (started || !doc || !win) return;
    started = true;
    enabled = true;

    if (matchMediaFn) {
      wideMql = matchMediaFn(HOME_IDLE_RECEDE_WIDE_MQ);
      reducedMotionMql = matchMediaFn(HOME_IDLE_RECEDE_REDUCED_MOTION_MQ);
      wideMql?.addEventListener?.('change', onMediaChange);
      reducedMotionMql?.addEventListener?.('change', onMediaChange);
    }

    doc.addEventListener?.('pointermove', onPointerMove, { passive: true });
    doc.addEventListener?.('pointerover', onPointerOver, { passive: true });
    doc.addEventListener?.('pointerout', onPointerOut, { passive: true });
    doc.addEventListener?.('pointerdown', onActivity, { passive: true });
    doc.addEventListener?.('wheel', onActivity, { passive: true });
    doc.addEventListener?.('touchstart', onActivity, { passive: true });
    doc.addEventListener?.('keydown', onActivity);
    doc.addEventListener?.('focusin', onFocusIn);
    doc.addEventListener?.('focusout', onFocusOut);
    win.addEventListener?.('resize', onMediaChange, { passive: true });

    if (MutationObs && doc.body) {
      observer = new MutationObs(() => sync());
      observer.observe(doc.body, {
        attributes: true,
        attributeFilter: ['class', 'hidden', 'aria-hidden', 'style'],
        childList: true,
        subtree: true
      });
    }

    setReceded(false);
    scheduleRecede();
  }

  function stop() {
    if (!started) return;
    started = false;
    enabled = false;
    pointerInPeripheral = false;
    clearScheduledTimer();
    setReceded(false);

    wideMql?.removeEventListener?.('change', onMediaChange);
    reducedMotionMql?.removeEventListener?.('change', onMediaChange);
    wideMql = null;
    reducedMotionMql = null;

    doc?.removeEventListener?.('pointermove', onPointerMove);
    doc?.removeEventListener?.('pointerover', onPointerOver);
    doc?.removeEventListener?.('pointerout', onPointerOut);
    doc?.removeEventListener?.('pointerdown', onActivity);
    doc?.removeEventListener?.('wheel', onActivity);
    doc?.removeEventListener?.('touchstart', onActivity);
    doc?.removeEventListener?.('keydown', onActivity);
    doc?.removeEventListener?.('focusin', onFocusIn);
    doc?.removeEventListener?.('focusout', onFocusOut);
    win?.removeEventListener?.('resize', onMediaChange);

    observer?.disconnect?.();
    observer = null;
  }

  return {
    start,
    stop,
    sync,
    wakeAndReset,
    isReceded: () => receded,
    isHardLocked
  };
}

/** @type {ReturnType<typeof createHomeLayoutV2IdleRecede> | null} */
let singletonController = null;

/**
 * Idempotent mount/sync hook called from applyHomeLayoutV2Chrome(enabled).
 *
 * @param {boolean} enabled
 */
export function syncHomeLayoutV2IdleRecede(enabled) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (!enabled) {
    singletonController?.stop();
    singletonController = null;
    return;
  }
  if (!singletonController) {
    singletonController = createHomeLayoutV2IdleRecede();
    singletonController.start();
  } else {
    singletonController.sync();
  }
}
