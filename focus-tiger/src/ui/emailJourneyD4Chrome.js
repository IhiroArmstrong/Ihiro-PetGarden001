/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T93 D4 wiring kept out of main.js (architecture line cap).
 */

import { isDesktopShellRuntime } from '../core/desktopShell.js';
import { resolveUpdateChannel } from '../core/desktopUpdaterChannel.js';
import {
  OVERLAY_SLOT_KIND,
  OVERLAY_SOURCES
} from '../core/overlaySlotContractRegistry.js';
import { evaluateEmailJourneyEmptyLibraryChip } from '../core/practiceBackup/emailJourneyEmptyLibrary.js';
import {
  evaluateEmailJourneySitCompletePrompt,
  recordEmailJourneySitCompletePromptDismiss
} from '../core/practiceBackup/emailJourneySitCompletePrompt.js';
import { EmailJourneyEmptyLibraryChipUI } from './EmailJourneyEmptyLibraryChipUI.js';
import { EmailJourneySitCompletePromptUI } from './EmailJourneySitCompletePromptUI.js';

/**
 * @param {object} deps
 * @param {HTMLElement} deps.overlayRoot
 * @param {typeof import('../core/overlaySlotArbitration.js').requestOverlaySlot} deps.requestOverlaySlot
 * @param {(overrides?: object) => object} deps.buildLiveOverlaySnapshot
 * @param {() => void} deps.onOpenRestore
 * @param {() => number} deps.getPracticedDateCount
 * @param {{ state: string }} deps.stateManager
 * @param {{ FOCUSING: string }} deps.STATES
 * @param {(snapshot: object) => boolean} deps.deriveReminderBusySessionTarget
 * @param {() => boolean} [deps.isPracticeStudyInviteVisible]
 */
export function mountEmailJourneyD4Chrome(deps) {
  let sitPromptSlotHeld = false;
  const storage = () => {
    // Restricted contexts throw SecurityError on the localStorage getter.
    try {
      return typeof localStorage !== 'undefined' ? localStorage : null;
    } catch {
      return null;
    }
  };

  function requestEmailJourneySitPromptOverlaySlot() {
    const decision = deps.requestOverlaySlot({
      source: OVERLAY_SOURCES.EMAIL_JOURNEY_SIT_PROMPT,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: deps.buildLiveOverlaySnapshot({
        emailJourneySitPromptOpen: false
      })
    });
    if (!decision.canShow) return false;
    sitPromptSlotHeld = true;
    return true;
  }

  function releaseEmailJourneySitPromptOverlaySlot() {
    sitPromptSlotHeld = false;
  }

  const sitPromptUI = new EmailJourneySitCompletePromptUI(deps.overlayRoot, {
    requestSlot: requestEmailJourneySitPromptOverlaySlot,
    releaseSlot: releaseEmailJourneySitPromptOverlaySlot,
    onSave: () => {
      recordEmailJourneySitCompletePromptDismiss(storage());
      deps.onOpenRestore();
    },
    onDismiss: () => {
      recordEmailJourneySitCompletePromptDismiss(storage());
    }
  });

  const emptyChipUI = new EmailJourneyEmptyLibraryChipUI(deps.overlayRoot, {
    onRestore: () => deps.onOpenRestore()
  });

  function isSitPromptVisible() {
    return sitPromptSlotHeld || sitPromptUI.isVisible();
  }

  /**
   * Practice selection / session panels that cover the idle home. While any is
   * open the empty-library chip must yield (it otherwise sits on the breath
   * duration card title on wide home).
   */
  function isPracticeFlowOpen(snapshot) {
    if (
      snapshot.microRitualOpen === true ||
      snapshot.companionPickerOpen === true ||
      snapshot.focusDurationPickerOpen === true ||
      snapshot.arrivalOpen === true ||
      snapshot.ritualFlowOpen === true
    ) {
      return true;
    }
    // The micro-ritual panel (duration picker / breath) is mounted only while open.
    return (
      typeof document !== 'undefined' &&
      Boolean(document.getElementById?.('micro-ritual'))
    );
  }

  function sync() {
    const snapshot = deps.buildLiveOverlaySnapshot();
    const channel = resolveUpdateChannel(
      typeof process !== 'undefined' ? process.env : {}
    );
    const sit = evaluateEmailJourneySitCompletePrompt({
      storage: storage(),
      hasQualifiedPractice: deps.getPracticedDateCount() >= 1,
      focusing: deps.stateManager.state === deps.STATES.FOCUSING,
      sessionBusy: deps.deriveReminderBusySessionTarget(snapshot),
      otherPostSitInviteVisible: deps.isPracticeStudyInviteVisible?.() === true,
      coldStartGoalOpen: snapshot.coldStartGoalOpen,
      postSessionOverlayActive: snapshot.postSessionOverlayActive,
      completionPending: snapshot.completionPending,
      supportModalOpen: snapshot.supportModalOpen,
      sessionState: snapshot.sessionState,
      channel
    });
    if (sit.shouldShow) {
      if (!sitPromptUI.isVisible()) sitPromptUI.tryShow();
    } else if (sitPromptUI.isVisible()) {
      sitPromptUI.hide({ immediate: true });
    }

    const empty = evaluateEmailJourneyEmptyLibraryChip({
      storage: storage(),
      isDesktop: isDesktopShellRuntime(),
      firstSceneOpen: snapshot.coldStartGoalOpen === true,
      welcomeSequencePlaying: snapshot.welcomeSequencePlaying === true,
      focusing: deps.stateManager.state === deps.STATES.FOCUSING,
      sessionState: snapshot.sessionState,
      practiceFlowOpen: isPracticeFlowOpen(snapshot),
      channel
    });
    emptyChipUI.setVisible(empty.shouldShow);
  }

  // Opening / closing the micro-ritual duration card does not always re-run the
  // reminder sync chain, so watch the panel mount/unmount and re-sync the chip.
  if (
    typeof document !== 'undefined' &&
    typeof MutationObserver === 'function' &&
    document.body
  ) {
    let microRitualMounted = Boolean(document.getElementById?.('micro-ritual'));
    const observer = new MutationObserver(() => {
      const mounted = Boolean(document.getElementById?.('micro-ritual'));
      if (mounted === microRitualMounted) return;
      microRitualMounted = mounted;
      sync();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  const api = {
    sync,
    isSitPromptVisible,
    requestOverlaySlot: deps.requestOverlaySlot
  };
  if (typeof window !== 'undefined') {
    window.__emailJourneyD4 = api;
  }
  return api;
}
