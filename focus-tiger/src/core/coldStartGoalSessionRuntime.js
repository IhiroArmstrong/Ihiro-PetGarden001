/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { markColdStartDirectSitPending } from './coldStartGoalGate.js';

/** @type {ReturnType<typeof createColdStartGoalSessionRuntime> | null} */
let activeColdStartGoalSessionRuntime = null;

/** Latest runtime created by main.js (lets UI modules reuse direct-sit / micro-ritual without growing main.js). */
export function getColdStartGoalSessionRuntime() {
  return activeColdStartGoalSessionRuntime;
}

export function createColdStartGoalSessionRuntime(deps) {
  const runtime = buildColdStartGoalSessionRuntime(deps);
  activeColdStartGoalSessionRuntime = runtime;
  return runtime;
}

/**
 * @param {object} deps
 * @returns {{
 *   beginDirectSit: (mode: 'stay' | 'acrossTools', minutes: number) => void,
 *   beginMicroRitualMinutes: (minutes: number) => void
 * }}
 */
function buildColdStartGoalSessionRuntime(deps) {
  const directSitBlocked = () =>
    deps.reflectionMoment?.isOpen?.() ||
    deps.bootHonestyCompanion.microRitualUI?.isOpen?.() ||
    deps.focusDurationPicker?.isOpen?.() ||
    deps.honestyBridge?.isVisible?.() ||
    deps.bootHonestyCompanion.arrivalPractice?.isOpen?.();

  const microBlocked = () =>
    deps.reflectionMoment?.isOpen?.() ||
    deps.bootHonestyCompanion.microRitualUI?.isOpen?.() ||
    deps.focusDurationPicker?.isOpen?.() ||
    deps.honestyBridge?.isVisible?.();

  return {
    beginDirectSit(mode, minutes) {
      if (mode !== 'stay' && mode !== 'acrossTools') return;
      if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
        return;
      }
      if (directSitBlocked()) {
        deps.mindfulToast.show(deps.t('COMPANION_SELECT_BLOCKED'));
        return;
      }
      deps.closeGrowthOverlayCards();
      deps.sessionEndFlow.cancelPending();
      deps.honestyBridge?.hide();
      deps.bootHonestyCompanion.honestyCheckInUI.hide();
      deps.bootHonestyCompanion.companionModePicker.hide();
      deps.focusDurationPicker?.hide();
      deps.setPendingFocusDurationMode(null);
      deps.bootHonestyCompanion.companionModePicker.commitStoredMode(mode);
      deps.focusSession.setTargetMinutes(minutes);
      deps.setFocusStableAwaitingVoteExplicit(true, deps.localStorage);
      deps.bootSessionChrome.syncArrivalGateReady(true);
      markColdStartDirectSitPending(deps.sessionStorage);
      deps.beginFocusWithMode(mode);
      deps.resyncSessionChrome();
      deps.syncOnboardingAutoHints();
    },
    beginMicroRitualMinutes(minutes) {
      if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
        return;
      }
      if (microBlocked()) return;
      if (deps.bootHonestyCompanion.arrivalPractice?.isOpen?.()) {
        deps.bootHonestyCompanion.arrivalPractice.hide();
        deps.bootSessionChrome.pendingAutoStartMode = null;
        deps.bootSessionChrome.arrivalChoseThisRun = false;
        deps.bootSessionChrome.suppressCompanionOpenAfterNod = false;
        deps.bootAmbientHints.pendingChoose = null;
        deps.bootSessionChrome.postChooseChrome.pending = false;
        deps.bootSessionChrome.syncArrivalGateReady(false);
      }
      deps.sessionEndFlow.cancelPending();
      deps.honestyBridge?.hide();
      deps.bootHonestyCompanion.honestyCheckInUI.hide();
      deps.bootHonestyCompanion.companionModePicker.hide();
      deps.focusDurationPicker?.hide();
      deps.setPendingFocusDurationMode(null);
      deps.bootAmbientHints.onboardingHints?.markSeen('quick-start');
      deps.bootAmbientHints.onboardingHints?.markSeen('micro-ritual');
      deps.beginMicroRitualChrome();
      deps.bootHonestyCompanion.microRitualUI.selectDurationAndStart(minutes);
      deps.resyncSessionChrome();
      deps.syncOnboardingAutoHints();
    }
  };
}