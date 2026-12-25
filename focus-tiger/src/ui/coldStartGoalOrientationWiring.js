/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Cold-start orientation card (D1–D5) secondary-item wiring.
 * Brief: docs/task-briefs/task-cold-start-goal-d1-d4-refresh.md (v1.2 §4)
 *
 * Kept out of main.js so the B1 entry-file line cap and the entry-signal
 * line baseline stay unchanged. Reaches existing product entries through
 * production-safe handles only (module registries, non-DEV window handles,
 * the registered wide menu proxy dispatcher) — no DEV-only hooks.
 */

import { dispatchColdStartGoalSecondaryItem } from '../core/coldStartGoalSecondaryActions.js';
import { getColdStartGoalSessionRuntime } from '../core/coldStartGoalSessionRuntime.js';
import { getHomeLayoutV2Phase2IdleStores } from '../core/homeLayoutV2Phase2Stores.js';
import { isDesktopShellRuntime } from '../core/desktopShell.js';
import { markColdStartGoalOptionsVersionSeen } from '../core/coldStartGoalGate.js';
import { openThoughtDropMemoryPanel } from './openThoughtDropMemoryPanel.js';
import { getActiveFocusDurationPicker } from './FocusDurationPickerUI.js';
import { activateHomeLayoutV2JourneyMenuItem } from './homeLayoutV2JourneyMenu.js';
import { mountPathStepGuideForSecondaryItem } from './PathStepGuideDisclosure.js';

function win() {
  return typeof window !== 'undefined' ? window : null;
}

function idleStores() {
  try {
    return getHomeLayoutV2Phase2IdleStores() ?? null;
  } catch {
    return null;
  }
}

function closeGrowthCards(opts) {
  try {
    idleStores()?.closeGrowthOverlayCards?.(opts);
  } catch {
    // ignore
  }
}

/** Route through the existing wide menu proxy dispatcher (same handlers as a menu click). */
function proxyMenu(key) {
  const wide = idleStores()?.wide;
  if (typeof wide?.proxyMenuItem !== 'function') return false;
  wide.proxyMenuItem(key);
  return true;
}

function syncOptionsBanner() {
  try {
    win()?.__todayDirectionOptionsBanner?.sync?.();
  } catch {
    // ignore
  }
}

/**
 * D5 flow "five themes and My Practices": open the left-column Your Focus
 * picker (five themes) if it is closed. Uses the existing summary button so
 * the picker's own open / reveal behaviour stays intact.
 * @param {Document | null} doc
 * @returns {boolean}
 */
export function openHomeYourFocusPicker(doc) {
  const root = doc?.getElementById?.('ft-home-v2-your-focus');
  if (!root) return false;
  const summary = root.querySelector?.('.ft-your-focus-summary');
  if (!summary || typeof summary.click !== 'function') return false;
  if (summary.getAttribute?.('aria-expanded') !== 'true') summary.click();
  try {
    root.scrollIntoView?.({ block: 'nearest' });
  } catch {
    // ignore
  }
  return true;
}

/**
 * Secondary destination chosen on the standalone card or Why Samatia P5.
 * @param {string} itemId
 * @param {string} direction
 * @returns {boolean}
 */
export function handleColdStartGoalOrientationSecondary(itemId, direction) {
  if (direction && direction !== 'browse') {
    markColdStartGoalOptionsVersionSeen(
      typeof localStorage !== 'undefined' ? localStorage : null
    );
    syncOptionsBanner();
  }
  const w = win();
  const session = getColdStartGoalSessionRuntime();
  const dispatched = dispatchColdStartGoalSecondaryItem(itemId, {
    isElectron: () => isDesktopShellRuntime(),
    beginDirectSit: (mode, minutes) => session?.beginDirectSit(mode, minutes),
    beginMicroRitualMinutes: (minutes) =>
      session?.beginMicroRitualMinutes(minutes),
    openCompanionModePicker: () => {
      closeGrowthCards();
      w?.__companionModePicker?.open?.();
    },
    openDurationPicker: () => {
      closeGrowthCards();
      getActiveFocusDurationPicker()?.open?.();
    },
    openFocusSpacePreferences: () => {
      closeGrowthCards();
      const wide = idleStores()?.wide;
      if (typeof wide?.openPreferencesCatalog === 'function') {
        wide.openPreferencesCatalog();
      } else if (typeof wide?.openMenuGroup === 'function') {
        wide.openMenuGroup('MENU_GROUP_PREFERENCES');
      } else if (typeof wide?.openFullMoreMenu === 'function') {
        wide.openFullMoreMenu();
      } else {
        wide?.openMenu?.({ homeRailListOnly: false });
      }
    },
    openDesktopShortcuts: () => {
      closeGrowthCards();
      const wide = idleStores()?.wide;
      if (typeof wide?.openFullMoreMenu === 'function') wide.openFullMoreMenu();
      else wide?.openMenu?.({ homeRailListOnly: false });
    },
    openGroundExercise: () => {
      closeGrowthCards({ except: 'ground-exercise' });
      w?.__groundExerciseChoice?.open?.();
    },
    openTransitionRitual: () => proxyMenu('ritual-work-transition'),
    openFiveMomentsCompass: () => {
      closeGrowthCards();
      w?.__fiveMomentsCompass?.open?.();
    },
    openMyPractices: () => proxyMenu('my-practices'),
    openArrivalPractice: () => proxyMenu('sit'),
    openGuidedMeditation: () => {
      closeGrowthCards({ except: 'guided-meditation' });
      w?.__guidedMeditation?.open?.();
    },
    openContemplativeInquiry: () => {
      closeGrowthCards({ except: 'contemplative-inquiry' });
      w?.__contemplativeInquiryCard?.open?.();
    },
    openDailyNoticing: () => {
      closeGrowthCards({ except: 'daily-noticing' });
      w?.__dailyNoticingCard?.open?.();
    },
    openZenGifts: () => {
      closeGrowthCards();
      const wide = idleStores()?.wide;
      if (typeof wide?.openMenuGroup === 'function') {
        wide.openMenuGroup('MENU_GROUP_INSPIRATION');
      } else {
        proxyMenu('quote');
      }
    },
    openConfide: () => {
      closeGrowthCards({ except: 'confide' });
      w?.__confideToYin?.open?.();
    },
    openQuietTogether: () => {
      closeGrowthCards({ except: 'quiet-together' });
      const panel = w?.__quietTogetherPanel;
      if (typeof panel?.openPanel === 'function') panel.openPanel();
      else panel?.open?.();
    },
    openInnerMirror: () =>
      openThoughtDropMemoryPanel({
        closeOthers: () => closeGrowthCards({ except: 'yin-memory' }),
        memoryUi: w?.__yinPersonalMemory
      }),
    openYinMemory: () =>
      openThoughtDropMemoryPanel({
        closeOthers: () => closeGrowthCards({ except: 'yin-memory' }),
        memoryUi: w?.__yinPersonalMemory
      }),
    openCoPracticeContract: () => proxyMenu('co-practice-contract'),
    openGrowthJourneyDetail: () => {
      closeGrowthCards({ except: 'growth-journey' });
      w?.__growthJourneyDetail?.open?.();
    },
    openJourneyLog: () => {
      closeGrowthCards({ except: 'journey' });
      w?.__journeyLog?.open?.();
    },
    openPracticeMarks: () => proxyMenu('practice-marks'),
    activateD5JourneyItem: (journeyItemId) => {
      // D5 flow "seven-day look and Practice Paper": the paper lives inside the
      // growth journey detail, so open that detail first, then reveal the paper.
      if (journeyItemId === 'paper') {
        closeGrowthCards({ except: 'growth-journey' });
        w?.__growthJourneyDetail?.open?.();
      }
      activateHomeLayoutV2JourneyMenuItem(journeyItemId);
    },
    openYourFocus: () => {
      closeGrowthCards();
      openHomeYourFocusPicker(w?.document ?? null);
    }
  });

  if (dispatched) {
    try {
      mountPathStepGuideForSecondaryItem(itemId);
    } catch {
      // Non-fatal: landing surface may not be mounted in headless/unit tests
    }
  }
  return dispatched;
}
