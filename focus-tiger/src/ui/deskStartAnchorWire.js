/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T70 dedicated runtime wire helper (keeps main.js within B1 line cap).
 */

import { getLocalDateKey } from '../utils/localDate.js';
import {
  evaluateDeskStartInvite,
  markDeskStartInviteShownForDate
} from '../core/deskStartPreference.js';
import {
  INVITE_OUTCOME_KINDS,
  INVITE_OUTCOME_VALUES
} from '../core/inviteOutcomeStore.js';
import {
  OVERLAY_SLOT_KIND,
  OVERLAY_SOURCES
} from '../core/overlaySlotContractRegistry.js';
import { requestOverlaySlot } from '../core/overlaySlotArbitration.js';
import { isInviteKindAdaptationPaused } from '../core/yinAdaptationStore.js';
import { DeskStartPreferenceUI } from './DeskStartPreferenceUI.js';
import { DeskStartInviteUI } from './DeskStartInviteUI.js';

/**
 * @param {object} deps
 * @param {HTMLElement} deps.mountRoot
 * @param {HTMLElement} deps.overlayRoot
 * @param {() => Date} deps.reminderNow
 * @param {() => boolean} deps.isFocusing
 * @param {(overrides?: object) => object} deps.buildLiveOverlaySnapshot
 * @param {(snapshot: object) => boolean} deps.deriveReminderBusySessionTarget
 * @param {(kind: string) => void} deps.trackShownInviteOutcomeKind
 * @param {(outcome: string) => void} deps.settlePendingInviteOutcome
 * @param {() => void} [deps.onAcceptSit]
 * @param {() => void} [deps.onPreferenceChange]
 */
export function createDeskStartAnchorRuntime(deps) {
  let slotHeld = false;
  /** @type {DeskStartPreferenceUI | null} */
  let preferenceUI = null;
  /** @type {DeskStartInviteUI | null} */
  let inviteUI = null;

  function requestSlot() {
    const decision = requestOverlaySlot({
      source: OVERLAY_SOURCES.DESK_START_INVITE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: deps.buildLiveOverlaySnapshot({ deskStartInviteOpen: false })
    });
    if (!decision.canShow) return false;
    slotHeld = true;
    return true;
  }

  function releaseSlot() {
    if (!slotHeld) return;
    slotHeld = false;
  }

  function sync() {
    preferenceUI?.refresh?.();
    if (!inviteUI) return;
    const candidate = evaluateDeskStartInvite({
      now: deps.reminderNow,
      focusing: deps.isFocusing(),
      sessionBusy: deps.deriveReminderBusySessionTarget(
        deps.buildLiveOverlaySnapshot()
      ),
      inviteVisible: inviteUI.isVisible(),
      adaptationPaused: isInviteKindAdaptationPaused(
        INVITE_OUTCOME_KINDS.DESK_START
      )
    });
    if (!candidate.shouldShow) {
      if (inviteUI.isVisible()) {
        inviteUI.hide({ immediate: true });
      }
      return;
    }
    const shown = inviteUI.tryShow();
    if (!shown) return;
    deps.trackShownInviteOutcomeKind(INVITE_OUTCOME_KINDS.DESK_START);
    markDeskStartInviteShownForDate(getLocalDateKey(deps.reminderNow()));
  }

  preferenceUI = new DeskStartPreferenceUI(deps.mountRoot, {
    onPreferenceChange: () => {
      sync();
      deps.onPreferenceChange?.();
    },
    onClose: () => {
      document.body.classList.remove('ft-narrow-stage-desk-start');
      document.body.classList.remove('ft-wide-stage-desk-start');
    },
    now: deps.reminderNow
  });

  inviteUI = new DeskStartInviteUI(deps.overlayRoot, {
    requestSlot,
    releaseSlot,
    now: deps.reminderNow,
    onAccept: () => {
      deps.settlePendingInviteOutcome(INVITE_OUTCOME_VALUES.ACCEPTED);
      if (deps.onAcceptSit) {
        deps.onAcceptSit();
      } else {
        document.getElementById('btn-focus')?.click?.();
      }
    },
    onDismiss: (reason) => {
      deps.settlePendingInviteOutcome(
        reason === 'timeout'
          ? INVITE_OUTCOME_VALUES.IGNORED
          : INVITE_OUTCOME_VALUES.DISMISSED
      );
    }
  });

  if (typeof window !== 'undefined') {
    window.__deskStartInvite = {
      sync: () => sync(),
      isVisible: () => inviteUI?.isVisible?.() === true,
      settings: preferenceUI
    };
  }

  return {
    preferenceUI,
    inviteUI,
    sync,
    openPanel: () => preferenceUI?.openPanel?.(),
    closePanel: () => preferenceUI?.closePanel?.(),
    setVisible: (v) => preferenceUI?.setVisible?.(v),
    hideInvite: (opts) => inviteUI?.hide?.(opts),
    isInviteOpen: () => slotHeld || inviteUI?.isVisible?.() === true
  };
}
