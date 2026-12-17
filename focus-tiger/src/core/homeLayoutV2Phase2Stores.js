/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { resolvePracticeAggregate } from './practiceAggregate.js';

/**
 * @typedef {{
 *   wide?: {
 *     openMenuGroup?: (key: string) => void,
 *     openPreferencesCatalog?: () => void,
 *     openFullMoreMenu?: () => void,
 *     openMenu?: (opts?: object) => void,
 *     proxyMenuItem?: (key: string) => void,
 *     handlers?: { onLanguage?: () => void }
 *   },
 *   lotusPondStore: import('./LotusPondStore.js').LotusPondStore,
 *   practiceDaysStore: import('./PracticeDaysStore.js').PracticeDaysStore,
 *   dailyCompletionStore: import('./DailyCompletionStore.js').DailyCompletionStore,
 *   growthJourneyDetailUI?: { mountIntoHomeV2Where: (host: HTMLElement) => void, refreshIfOpen: () => void } | null,
 *   whereControls?: {
 *     beforeActivate?: () => void,
 *     onPurposeHelp?: () => void,
 *     onHelpCenter?: () => void
 *   },
 *   openThoughtDropFromHomeV2RightRail?: () => void,
 *   closeGrowthOverlayCards?: (opts?: { except?: string }) => void
 * }} HomeLayoutV2Phase2IdleStores
 */

/** @type {HomeLayoutV2Phase2IdleStores | null} */
let phase2IdleStores = null;

/** @type {{ openSheetToPreferencesGroup?: () => void } | null} */
let narrowIdleShell = null;

/**
 * Narrow Sit options drawer adapter, so the v2 top-bar gear can reach
 * Preferences on phone widths (the wide ⋯ menu refuses to open there).
 * @param {{ openSheetToPreferencesGroup?: () => void } | null} shell
 */
export function registerHomeLayoutV2NarrowIdleShell(shell) {
  narrowIdleShell = shell ?? null;
}

/** @returns {{ openSheetToPreferencesGroup?: () => void } | null} */
export function getHomeLayoutV2NarrowIdleShell() {
  return narrowIdleShell;
}

/**
 * @param {HomeLayoutV2Phase2IdleStores} deps
 */
export function registerHomeLayoutV2Phase2IdleStores(deps) {
  phase2IdleStores = deps;
}

/** @returns {HomeLayoutV2Phase2IdleStores | null} */
export function getHomeLayoutV2Phase2IdleStores() {
  return phase2IdleStores;
}

/**
 * @param {HomeLayoutV2Phase2IdleStores['whereControls']} whereControls
 */
export function registerHomeLayoutV2WhereControls(whereControls) {
  if (!phase2IdleStores || !whereControls) return;
  phase2IdleStores.whereControls = whereControls;
}

/**
 * @param {object | null} ui
 */
export function registerHomeLayoutV2GrowthJourneyDetailUI(ui) {
  if (!phase2IdleStores) return;
  phase2IdleStores.growthJourneyDetailUI = ui ?? null;
}

/**
 * @returns {number | null}
 */
export function resolveHomeLayoutV2Phase2EligibleMinutes() {
  if (!phase2IdleStores) return null;
  return resolvePracticeAggregate({
    lotusPondStore: phase2IdleStores.lotusPondStore,
    practiceDaysStore: phase2IdleStores.practiceDaysStore,
    dailyCompletionStore: phase2IdleStores.dailyCompletionStore
  }).scoreEligibleLifetimeMinutes;
}