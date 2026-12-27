/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Shared clearance above Idle/Dormant home balls for bottom-anchored copy.
 *
 * Narrow `#ft-narrow-home-ctas`: bottom ≈ 64px, Sit ≈ 83px → top ≈ 147px.
 * Soft toasts / light panels that sit in the lower third must clear that band
 * (plus a small gap). Do not invent a second magic `bottom:NNpx` per surface.
 *
 * Top-anchored copy (e.g. flower welcome bubble) must clear the narrow ActionBar
 * (time / Calm pill) — same formula as FocusHUD under focusing chrome.
 *
 * @see NarrowIdleShell.js `.ft-narrow-home-ctas` / `.ft-narrow-action-bar`
 * @see MindfulAcknowledgeToast.js bottom placement
 */

export const HOME_CHROME_NARROW_MQ = '(max-width: 479px)';

/** Matches NarrowIdleShell ActionBar `top: max(10px, safe-area)`. */
export const NARROW_ACTION_BAR_TOP_PAD_PX = 10;

/** Matches NarrowIdleShell `.ft-narrow-action-bar { height: 48px }`. */
export const NARROW_ACTION_BAR_HEIGHT_PX = 48;

/** Air between ActionBar bottom and top-anchored copy. */
export const NARROW_COPY_BELOW_ACTION_BAR_GAP_PX = 8;

/** Matches NarrowIdleShell home CTA `bottom: max(64px, …)`. */
export const NARROW_HOME_CTA_BOTTOM_PX = 64;

/** Matches NarrowIdleShell `HOME_SIT_PX` (72 × 1.155). */
export const NARROW_HOME_SIT_PX = Math.round(72 * 1.155);

/** H6: greeting line + Begin Practice + two stack gaps above the Sit row. */
export const NARROW_HOME_GREETING_PX = 24;
export const NARROW_HOME_BEGIN_PX = 40;
export const NARROW_HOME_STACK_GAP_PX = 8;
export const NARROW_HOME_GREETING_STACK_PX =
  NARROW_HOME_GREETING_PX +
  NARROW_HOME_BEGIN_PX +
  NARROW_HOME_STACK_GAP_PX * 2;

/** Air between Sit ball top and copy bottom edge. */
export const NARROW_COPY_ABOVE_HOME_GAP_PX = 16;

/** Matches wide `#session-start-dock` `bottom: max(36px, …)`. */
export const WIDE_HOME_CTA_BOTTOM_PX = 36;

/** Matches WideIdleMoreMenu `HOME_SIT_PX` (72 × 1.155). */
export const WIDE_HOME_SIT_PX = Math.round(72 * 1.155);

/** Air between Sit ball top and copy bottom edge (wide). */
export const WIDE_COPY_ABOVE_HOME_GAP_PX = 16;

/**
 * Wide / default bottom toast offset — must clear Sit ball
 * (36 + ~83 + 16 ≈ 135). Pre–three-ball 104px overlapped the dock.
 */
export const WIDE_COPY_BOTTOM_PX =
  WIDE_HOME_CTA_BOTTOM_PX + WIDE_HOME_SIT_PX + WIDE_COPY_ABOVE_HOME_GAP_PX;

/**
 * Wide desktop home layout v2 (>=900px) places Begin Practice inside the centre
 * stage, near its lower edge: top = stage top + 0.873 * stage height. The shared
 * wide bottom (135px, sized for the old Sit ball dock) lands inside that button,
 * so the late-night resting toast overlapped Begin Practice at 1440x900.
 * Mirrors HOME_V2_CENTER_BUTTON_TOP_RATIO in homeLayoutV2DesignFreezeSkeleton.js.
 */
export const WIDE_V2_BEGIN_PRACTICE_TOP_RATIO = 0.873;

/** Air between the Begin Practice top edge and the bottom toast's bottom edge. */
export const WIDE_V2_TOAST_ABOVE_BEGIN_GAP_PX = 12;

const WIDE_V2_DESKTOP_TOAST_STYLE_ID = 'ft-mindful-toast-wide-begin-clearance';

/**
 * Distance from the viewport bottom to the top edge of wide-desktop Begin Practice,
 * plus a gap. Stage top = --ft-v2-top, stage bottom inset = --ft-v2-bottom.
 */
export const WIDE_V2_BOTTOM_TOAST_ABOVE_BEGIN_CSS = `calc(100vh - var(--ft-v2-top, 56px) - (100vh - var(--ft-v2-top, 56px) - var(--ft-v2-bottom, 88px)) * ${WIDE_V2_BEGIN_PRACTICE_TOP_RATIO} + ${WIDE_V2_TOAST_ABOVE_BEGIN_GAP_PX}px)`;

/**
 * Wide desktop only. Tablet / phone keep their existing offsets, and the inline
 * bottom from homeClearanceBottomCss() stays the default everywhere else.
 * Only bottom placement is moved; centre acknowledgements are untouched.
 */
export const MINDFUL_TOAST_WIDE_BEGIN_CLEARANCE_CSS = `
body.ft-home-layout-v2.ft-home-v2-desktop:not(.ft-narrow-shell) #mindful-acknowledge-toast[data-placement="bottom"] {
  bottom: ${WIDE_V2_BOTTOM_TOAST_ABOVE_BEGIN_CSS} !important;
}
`;

export function ensureWideBeginClearanceStyles(
  doc = typeof document !== 'undefined' ? document : null
) {
  if (!doc?.head || typeof doc.createElement !== 'function') return false;
  if (doc.getElementById(WIDE_V2_DESKTOP_TOAST_STYLE_ID)) return true;
  const style = doc.createElement('style');
  style.id = WIDE_V2_DESKTOP_TOAST_STYLE_ID;
  style.textContent = MINDFUL_TOAST_WIDE_BEGIN_CLEARANCE_CSS;
  doc.head.appendChild(style);
  return true;
}

/**
 * @returns {number} CSS px for `bottom` on narrow when home balls are visible
 */
export function narrowHomeCopyClearanceBottomPx() {
  return (
    NARROW_HOME_CTA_BOTTOM_PX +
    NARROW_HOME_SIT_PX +
    NARROW_HOME_GREETING_STACK_PX +
    NARROW_COPY_ABOVE_HOME_GAP_PX
  );
}

/**
 * @param {Window | { matchMedia?: Function }} [win]
 * @returns {boolean}
 */
export function isNarrowHomeChromeViewport(win = globalThis) {
  return (
    typeof win?.matchMedia === 'function' &&
    win.matchMedia(HOME_CHROME_NARROW_MQ).matches
  );
}

/**
 * CSS `bottom` value for soft bottom-anchored copy above home balls.
 * @param {Window | { matchMedia?: Function }} [win]
 * @returns {string}
 */
export function homeClearanceBottomCss(win = globalThis) {
  if (isNarrowHomeChromeViewport(win)) {
    const px = narrowHomeCopyClearanceBottomPx();
    return `max(${px}px, calc(${NARROW_HOME_CTA_BOTTOM_PX}px + ${NARROW_HOME_SIT_PX}px + ${NARROW_HOME_GREETING_STACK_PX}px + ${NARROW_COPY_ABOVE_HOME_GAP_PX}px + env(safe-area-inset-bottom, 0px)))`;
  }
  return `${WIDE_COPY_BOTTOM_PX}px`;
}

/**
 * Fallback px when safe-area is 0 (matches FocusHUD narrow focusing top).
 * @returns {number}
 */
export function narrowActionBarCopyClearanceTopPx() {
  return (
    NARROW_ACTION_BAR_TOP_PAD_PX +
    NARROW_ACTION_BAR_HEIGHT_PX +
    NARROW_COPY_BELOW_ACTION_BAR_GAP_PX
  );
}

/**
 * CSS `top` for top-anchored copy below narrow ActionBar (time / Calm).
 * Wide: light safe-area pad only (no ActionBar pill).
 * @param {Window | { matchMedia?: Function }} [win]
 * @returns {string}
 */
export function homeClearanceTopCss(win = globalThis) {
  if (isNarrowHomeChromeViewport(win)) {
    const px = narrowActionBarCopyClearanceTopPx();
    return `max(${px}px, calc(${NARROW_ACTION_BAR_TOP_PAD_PX}px + env(safe-area-inset-top, 0px) + ${NARROW_ACTION_BAR_HEIGHT_PX}px + ${NARROW_COPY_BELOW_ACTION_BAR_GAP_PX}px))`;
  }
  return 'max(12px, calc(env(safe-area-inset-top, 0px) + 10px))';
}

/**
 * Inventory of bottom-anchored copy surfaces that must clear home balls
 * (or hide balls) on narrow Idle/Dormant. Keep in sync when adding toasts.
 * Used by unit tests + docs — not a runtime scanner.
 */
export const BOTTOM_COPY_CLEARANCE_SURFACES = Object.freeze([
  {
    id: 'contextual-tea-tip-bubble',
    selector: '#contextual-tea-tip-bubble',
    owner: 'ContextualTeaTipBubbleUI.js',
    usesSharedClearance: true,
    notes: 'A-track soft tip after session-complete / milestone; clears home balls'
  },
  {
    id: 'mindful-acknowledge-toast-bottom',
    selector: '#mindful-acknowledge-toast[data-placement="bottom"]',
    owner: 'MindfulAcknowledgeToast.js + NarrowIdleShell clearance belt',
    usesSharedClearance: true,
    notes: 'WELLNESS_LATE_NIGHT_REST / morning wake / blocked / lost — default bottom'
  },
  {
    id: 'honesty-bridge-cta',
    selector: '#honesty-bridge-cta',
    owner: 'HonestyBridgeCtaUI.js + NarrowIdleShell clearance belt',
    usesSharedClearance: true,
    notes: 'narrow CSS belt lifts bottom; home balls should also suppress while bridge visible'
  },
  {
    id: 'arrival-practice-panel',
    selector: '#arrival-practice',
    owner: 'ArrivalPracticeUI.js + NarrowIdleShell clearance belt',
    usesSharedClearance: true,
    notes: 'Arrival keepQuickStart hides Sit/Honesty; belt still clears Quick ball'
  },
  {
    id: 'honesty-check-in-panel',
    selector: '#honesty-check-in',
    owner: 'HonestyCheckInUI.js + NarrowIdleShell clearance belt',
    usesSharedClearance: true,
    notes: 'busy chrome path; belt replaces fragile per-panel bottom magic'
  },
  {
    id: 'micro-ritual-panel',
    selector: '#micro-ritual',
    owner: 'MicroRitualUI.js + NarrowIdleShell clearance belt',
    usesSharedClearance: true,
    notes: 'Sit unavailable while open; belt clears remaining Quick ball'
  },
  {
    id: 'ritual-flow-panel',
    selector: '#ritual-flow',
    owner: 'RitualFlowUI.js + NarrowIdleShell clearance belt',
    usesSharedClearance: true,
    notes: 'advanced RitualFlow overlay; mutual exclusion with MicroRitual'
  },
  {
    id: 'tiger-reflection-moment',
    selector: '#tiger-reflection-moment',
    owner: 'TigerReflectionMoment.js + NarrowIdleShell clearance belt',
    usesSharedClearance: true,
    notes: 'post-session copy; shared bottom + 176px side inset clears home balls and globe'
  }
]);
