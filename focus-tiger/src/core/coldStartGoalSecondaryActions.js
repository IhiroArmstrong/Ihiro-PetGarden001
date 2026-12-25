/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Dispatch secondary cold-start orientation card items to existing product entries.
 * Extracted out of main.js to keep main.js lean and unit-testable.
 * Brief: docs/task-briefs/task-cold-start-goal-d1-d4-refresh.md (v1.2 §4)
 */

import { resolveColdStartGoalSecondaryAction } from './coldStartGoalGate.js';

/**
 * @param {string} itemId
 * @param {{
 *   isElectron: () => boolean,
 *   beginDirectSit: (mode: 'stay' | 'acrossTools', minutes: number) => void,
 *   beginMicroRitualMinutes: (minutes: number) => void,
 *   openCompanionModePicker: () => void,
 *   openDurationPicker: () => void,
 *   openDesktopShortcuts: () => void,
 *   openTransitionRitual: () => void,
 *   openFiveMomentsCompass: () => void,
 *   openMyPractices: () => void,
 *   openArrivalPractice: () => void,
 *   openGuidedMeditation: () => void,
 *   openContemplativeInquiry: () => void,
 *   openDailyNoticing: () => void,
 *   openConfide: () => void,
 *   openQuietTogether: () => void,
 *   openInnerMirror: () => void,
 *   openCoPracticeContract: () => void,
 *   openGrowthJourneyDetail: () => void,
 *   openJourneyLog: () => void,
 *   openPracticeMarks: () => void,
 *   activateD5JourneyItem?: (journeyItemId: string) => void,
 *   openYourFocus?: () => void,
 * }} deps
 * @returns {boolean}
 */
export function dispatchColdStartGoalSecondaryItem(itemId, deps) {
  const isElectron = typeof deps?.isElectron === 'function' ? Boolean(deps.isElectron()) : true;
  const action = resolveColdStartGoalSecondaryAction(itemId, { isElectron });
  if (!action) return false;

  switch (action.type) {
    case 'direct-sit':
      deps.beginDirectSit?.(action.mode, action.minutes);
      return true;
    case 'companion-mode':
      deps.openCompanionModePicker?.();
      return true;
    case 'duration-picker':
      deps.openDurationPicker?.();
      return true;
    case 'focus-space-preferences':
      deps.openFocusSpacePreferences?.();
      return true;
    case 'desktop-shortcuts':
      deps.openDesktopShortcuts?.();
      return true;
    case 'micro-ritual':
      deps.beginMicroRitualMinutes?.(action.minutes);
      return true;
    case 'ground-exercise':
      deps.openGroundExercise?.();
      return true;
    case 'transition-ritual':
      deps.openTransitionRitual?.();
      return true;
    case 'five-moments':
      deps.openFiveMomentsCompass?.();
      return true;
    case 'my-practices':
      deps.openMyPractices?.();
      return true;
    case 'arrival':
      deps.openArrivalPractice?.();
      return true;
    case 'guided-meditation':
      deps.openGuidedMeditation?.();
      return true;
    case 'contemplative-inquiry':
      deps.openContemplativeInquiry?.();
      return true;
    case 'daily-noticing':
      deps.openDailyNoticing?.();
      return true;
    case 'zen-gifts':
      deps.openZenGifts?.();
      return true;
    case 'confide':
      deps.openConfide?.();
      return true;
    case 'quiet-together':
      deps.openQuietTogether?.();
      return true;
    case 'inner-mirror':
      deps.openInnerMirror?.();
      return true;
    case 'yin-memory':
      deps.openYinMemory?.();
      return true;
    case 'co-practice-contract':
      deps.openCoPracticeContract?.();
      return true;
    case 'growth-journey-detail':
      deps.openGrowthJourneyDetail?.();
      return true;
    case 'journey-log':
      deps.openJourneyLog?.();
      return true;
    case 'd5-journey-item':
      deps.activateD5JourneyItem?.(action.item);
      return true;
    case 'your-focus':
      deps.openYourFocus?.();
      return true;
    case 'practice-marks':
      deps.openPracticeMarks?.();
      return true;
    default:
      return false;
  }
}
