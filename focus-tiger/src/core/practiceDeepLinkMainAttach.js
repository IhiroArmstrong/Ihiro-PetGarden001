/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  createPracticeDeepLinkWebHost,
  PRACTICE_DEEP_LINK_TOAST_TESTID
} from './practiceDeepLinkWebHost.js';
import { PRACTICE_DEEP_LINK_EVENT } from './practiceDeepLinkLocation.js';
import { applyCustomRitualPracticeDeepLink } from './practiceDeepLinkApply.js';
import { getCustomRitualById } from './customRitual/customRitualStore.js';
import { getLocale } from '../locales/i18n.js';
import customRitualDeepLinkCopy from '../locales/slices/t149-k1b-deeplink-custom-ritual-id.json' with { type: 'json' };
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
  /** @param {import('./practiceDeepLinkApply.js').PracticeDeepLinkToastKind} kind */
  const showToast = (kind) => {
    ctx.mindfulToast.element.dataset.testid = PRACTICE_DEEP_LINK_TOAST_TESTID;
    if (kind === 'custom-not-found' || kind === 'custom-unavailable') {
      const locale = getLocale();
      const copy =
        locale === 'ja'
          ? customRitualDeepLinkCopy.ja
          : locale === 'zh'
            ? customRitualDeepLinkCopy.zh
            : customRitualDeepLinkCopy.en;
      ctx.mindfulToast.show(
        kind === 'custom-not-found'
          ? copy.PRACTICE_DEEP_LINK_CUSTOM_RITUAL_NOT_FOUND
          : copy.PRACTICE_DEEP_LINK_CUSTOM_RITUAL_UNAVAILABLE
      );
      return;
    }
    ctx.mindfulToast.show(
      ctx.t(kind === 'busy' ? 'PRACTICE_DEEP_LINK_BUSY' : 'PRACTICE_DEEP_LINK_DISCARD')
    );
  };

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
    startCustomRitual: (ritualId) => {
      let panel;
      let resolvedPanel = false;
      const getPanel = () => {
        if (!resolvedPanel) {
          panel = ctx.getCustomRitualsLibraryPanelUI?.();
          resolvedPanel = true;
        }
        return panel;
      };
      return applyCustomRitualPracticeDeepLink(ritualId, {
        lookupCustomRitual: (id) => {
          if (typeof ctx.getCustomRitualById === 'function') {
            return ctx.getCustomRitualById(id);
          }
          if (ctx.customRitualStorage && typeof ctx.customRitualStorage.getItem === 'function') {
            return getCustomRitualById(id, ctx.customRitualStorage);
          }
          // Read the same storage as the existing library panel.
          return getCustomRitualById(id, getPanel()?._storage ?? undefined);
        },
        startCustomRitual: (ritual) => {
          const library = getPanel();
          if (typeof library?.startSavedRitualFromDeepLink !== 'function') return false;
          return library.startSavedRitualFromDeepLink(ritual);
        },
        showToast
      });
    },
    openConfide: () => {
      if (typeof ctx.confideToYinUI?.open !== 'function') return false;
      ctx.confideToYinUI.open();
      return true;
    },
    showToast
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
