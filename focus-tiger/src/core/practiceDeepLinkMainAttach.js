/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  createPracticeDeepLinkWebHost,
  PRACTICE_DEEP_LINK_TOAST_TESTID
} from './practiceDeepLinkWebHost.js';
import { PRACTICE_DEEP_LINK_EVENT } from './practiceDeepLinkLocation.js';
import { handleSitClickWhenIdleChrome } from './sitClickWhenIdleChrome.js';
import {
  MICRO_RITUAL_DURATION_OPTIONS_MINUTES,
  microRitualMinutesToMs
} from './MicroRitual.js';

export { handleSitClickWhenIdleChrome } from './sitClickWhenIdleChrome.js';
export { takePracticeDeepLinkFocusMinutes } from './practiceDeepLinkSessionMinutes.js';

/**
 * @param {object} ctx
 */
export function productSitIdleOpts(ctx) {
  return {
    completionPending: ctx.bootSessionChrome.sessionUiGate.completionPending,
    arrivalOpen: ctx.bootHonestyCompanion.arrivalPractice.isOpen(),
    isFocusing: ctx.stateManager.state === ctx.STATES.FOCUSING,
    microRitualOpen: ctx.isMicroRitualSitLatchActive(),
    resolveSitClickWhenIdle: (ext) =>
      ctx.bootSessionChrome.sessionUiGate.resolveSitClickWhenIdle(ext),
    cancelPending: () => ctx.sessionEndFlow.cancelPending(),
    hideHonesty: () => {
      ctx.honestyBridge?.hide();
      ctx.bootHonestyCompanion.honestyCheckInUI.hide();
    },
    startArrival: () => ctx.startArrivalPracticeFromChrome(),
    beginFocusWithSelectedMode: () =>
      ctx.requestBeginFocusWithMode(
        ctx.bootHonestyCompanion.companionModePicker.getSelectedMode()
      )
  };
}

/**
 * Route `start=breathing&minutes=N` to the real MicroRitualUI product entry.
 * Uses exact duration ms when N is a valid positive integer outside preset chips.
 *
 * @param {object} ctx
 * @param {number} minutes
 * @returns {boolean}
 */
function startBreathingFromDeepLink(ctx, minutes) {
  const ui = ctx.bootHonestyCompanion?.microRitualUI;
  if (!ui || typeof ui.selectDurationAndStart !== 'function') return false;
  const durationMsOverride = MICRO_RITUAL_DURATION_OPTIONS_MINUTES.includes(minutes)
    ? undefined
    : microRitualMinutesToMs(minutes);
  ui.selectDurationAndStart(minutes, durationMsOverride);
  return true;
}

/**
 * @param {object} ctx
 */
export function attachPracticeDeepLinkWebHost(ctx) {
  const host = createPracticeDeepLinkWebHost({
    getSearch: () => ctx.location.search,
    isUiReady: () => ctx.window.__FT_APP_READY__ === true,
    isOverlayBusy: () => ctx.isSceneAnimOverlayBusy(),
    getSessionState: () => ctx.stateManager.state,
    isCompletionPending: () =>
      ctx.bootSessionChrome.sessionUiGate.completionPending === true,
    isDeferColdStart: () =>
      ctx.isWelcomeFirstPaintPlaying() ||
      ctx.coldStartGoalCardUI?.isOpen?.() === true ||
      ctx.shouldDeferForColdStartGoal?.() === true,
    isAlreadyOnSitPath: () =>
      ctx.bootHonestyCompanion.arrivalPractice.isOpen() ||
      ctx.stateManager.state === ctx.STATES.FOCUSING,
    resolveSitClickWhenIdle: () =>
      ctx.bootSessionChrome.sessionUiGate.resolveSitClickWhenIdle({
        isFocusing: ctx.stateManager.state === ctx.STATES.FOCUSING,
        microRitualOpen: ctx.isMicroRitualSitLatchActive()
      }),
    startSitArrival: () => handleSitClickWhenIdleChrome(productSitIdleOpts(ctx)),
    startBreathing: (minutes) => startBreathingFromDeepLink(ctx, minutes),
    openGrounding: () => {
      if (typeof ctx.groundExerciseChoiceUI?.open !== 'function') return false;
      ctx.groundExerciseChoiceUI.open();
      return true;
    },
    startRitualPreset: (ritualId) => {
      const panel = ctx.getCustomRitualsLibraryPanelUI?.();
      if (!panel || typeof panel.startScenePresetByKey !== 'function') return false;
      return panel.startScenePresetByKey(ritualId) === true;
    },
    openConfide: () => {
      if (typeof ctx.confideToYinUI?.open !== 'function') return false;
      ctx.confideToYinUI.open();
      return true;
    },
    showToast: (kind) => {
      ctx.mindfulToast.element.dataset.testid = PRACTICE_DEEP_LINK_TOAST_TESTID;
      ctx.mindfulToast.show(
        ctx.t(
          kind === 'busy'
            ? 'PRACTICE_DEEP_LINK_BUSY'
            : 'PRACTICE_DEEP_LINK_DISCARD'
        )
      );
    }
  });
  ctx.markAppReady(ctx.window);
  host.noteReady();
  if (typeof ctx.window?.addEventListener === 'function') {
    const onIncoming = (event) => {
      host.handleIncomingSearch(event?.detail?.search ?? ctx.location?.search ?? '');
    };
    ctx.window.addEventListener(PRACTICE_DEEP_LINK_EVENT, onIncoming);
  }
  return host;
}
