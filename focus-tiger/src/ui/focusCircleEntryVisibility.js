/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Queue #14 (final piece): modest Focus Circle entry visibility.
 *
 * Focus Circle ("My circle") stays inside ⋯ → You are not alone. New users
 * should still see it without first opening that group:
 * - flat ⋯ accordion (short windows): You are not alone starts expanded;
 * - wide labeled side nav (1440×900): one quiet "My circle" row sits right
 *   under the You are not alone group row and opens the same panel.
 *
 * No new copy: the row reuses the existing FOCUS_CIRCLE_MENU_LABEL.
 */

export const FOCUS_CIRCLE_ENTRY_PROXY = 'focus-circle';
export const FOCUS_CIRCLE_ENTRY_GROUP = 'MENU_GROUP_NOT_ALONE';
export const FOCUS_CIRCLE_ENTRY_LABEL_KEY = 'FOCUS_CIRCLE_MENU_LABEL';

/** Distinct from `.ft-wide-more-radial__icon` so the five group rows stay five. */
export const FOCUS_CIRCLE_SIDE_NAV_SHORTCUT_CLASS =
  'ft-wide-more-sidenav__circle-entry';
export const FOCUS_CIRCLE_SIDE_NAV_SHORTCUT_TESTID =
  'wide-more-sidenav-focus-circle';

/** Flat ⋯ accordion groups expanded on first open (session memory may change it). */
export const DEFAULT_EXPANDED_FLAT_MENU_GROUPS = Object.freeze([
  'MENU_GROUP_PRACTICE',
  'MENU_GROUP_RECORDS',
  FOCUS_CIRCLE_ENTRY_GROUP
]);

/**
 * The quiet side-nav row belongs to the labeled side nav only. The flat
 * accordion has no side nav (its group is expanded instead), and the
 * Preferences-only / home-rail sheets hide the side nav.
 *
 * @param {{ menuFlat?: boolean, homeRailListOnly?: boolean }} [state]
 * @returns {boolean}
 */
export function shouldRenderFocusCircleSideNavShortcut(state = {}) {
  if (state.menuFlat === true) return false;
  if (state.homeRailListOnly === true) return false;
  return true;
}

/**
 * Group row the quiet shortcut is nested under.
 *
 * @param {string | null | undefined} groupKey
 * @returns {boolean}
 */
export function isFocusCircleSideNavAnchorGroup(groupKey) {
  return groupKey === FOCUS_CIRCLE_ENTRY_GROUP;
}
