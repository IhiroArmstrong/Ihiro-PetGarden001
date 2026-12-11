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
 *   dailyCompletionStore: import('./DailyCompletionStore.js').DailyCompletionStore
 * }} HomeLayoutV2Phase2IdleStores
 */

/** @type {HomeLayoutV2Phase2IdleStores | null} */
let phase2IdleStores = null;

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