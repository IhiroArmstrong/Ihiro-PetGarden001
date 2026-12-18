/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Phase 1b: record last-home-practice without growing main.js.
 */

import {
  consumePendingLastHomePracticeWrite,
  writeLastHomePracticeKind
} from './lastHomePractice.js';
import { registerHomeLayoutV2Phase2IdleStores } from './homeLayoutV2Phase2Stores.js';

export {
  registerHomeLayoutV2GrowthJourneyDetailUI,
  registerHomeLayoutV2WhereControls,
  resolveHomeLayoutV2Phase2EligibleMinutes
} from './homeLayoutV2Phase2Stores.js';

/** @param {Parameters<typeof registerHomeLayoutV2Phase2IdleStores>[0]} deps */
export function registerHomeLayoutV2Phase2Stores(deps) {
  registerHomeLayoutV2Phase2IdleStores(deps);
}

/**
 * @param {Storage | null | undefined} storage
 */
export function recordLastHomePracticeOnFocusBegin(storage) {
  writeLastHomePracticeKind(
    consumePendingLastHomePracticeWrite('sit'),
    storage
  );
}

/**
 * One-line idle handler factory for main.js (B1 cap).
 * @param {Parameters<typeof createHomeLayoutV2MicroRitualHandler>[0]} deps
 */
export function bindHomeLayoutV2MicroRitualFromMain(deps) {
  return createHomeLayoutV2MicroRitualHandler(deps);
}

/**
 * @param {Storage | null} storage
 */
export function recordLastHomePracticeOnBreathBegin(storage) {
  writeLastHomePracticeKind(
    consumePendingLastHomePracticeWrite('micro-ritual'),
    storage
  );
}

/**
 * @param {Storage | null} storage
 */
export function recordLastHomePracticeOnFiveMoments(storage) {
  writeLastHomePracticeKind(
    consumePendingLastHomePracticeWrite('five-moments'),
    storage
  );
}

/**
 * @param {Storage | null} storage
 */
export function recordLastHomePracticeOnGroundSelect(storage) {
  writeLastHomePracticeKind(
    consumePendingLastHomePracticeWrite('ground-exercise'),
    storage
  );
}

/**
 * @param {{
 *   stateManager: { state: string },
 *   STATES: { FOCUSING: string, CELEBRATE: string },
 *   bootAmbientHints: { onboardingHints?: { markSeen: (id: string) => void } },
 *   beginMicroRitualChrome: () => void,
 *   microRitualUI: () => { openDurationPicker: () => void } | null | undefined,
 *   resyncSessionChrome: () => void,
 *   syncOnboardingAutoHints: () => void
 * }} deps
 */
export function createHomeLayoutV2MicroRitualHandler(deps) {
  return () => {
    if (
      deps.stateManager.state === deps.STATES.FOCUSING ||
      deps.stateManager.state === deps.STATES.CELEBRATE
    ) {
      return;
    }
    deps.bootAmbientHints.onboardingHints?.markSeen('micro-ritual');
    deps.beginMicroRitualChrome();
    deps.microRitualUI()?.openDurationPicker();
    deps.resyncSessionChrome();
    deps.syncOnboardingAutoHints();
  };
}

function safeDefaultLocalStorage() {
  try {
    return typeof globalThis !== 'undefined' ? globalThis.localStorage ?? null : null;
  } catch {
    return null;
  }
}

export function recordLastHomePracticeFromDefaultStorage(kind) {
  const storage = safeDefaultLocalStorage();
  if (kind === 'five-moments') return recordLastHomePracticeOnFiveMoments(storage);
  if (kind === 'ground-exercise') return recordLastHomePracticeOnGroundSelect(storage);
}

/** @param {(route: unknown) => void} onSelect */
export function wrapGroundExerciseOnSelect(onSelect) {
  return (route) => {
    recordLastHomePracticeFromDefaultStorage('ground-exercise');
    onSelect(route);
  };
}

/** @param {{ open: (o?: object) => void }} ui */
export function openFiveMomentsWithLastPractice(ui) {
  recordLastHomePracticeFromDefaultStorage('five-moments');
  ui.open({ markSeenOnOpen: true });
}
