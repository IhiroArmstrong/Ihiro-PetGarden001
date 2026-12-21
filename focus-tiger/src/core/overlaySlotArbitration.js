/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Unified overlay slot arbitration: callers report intent; this module decides
 * who may occupy the screen. Sprite-channel occupancy stays in
 * `spriteChannelArbitration.js`.
 *
 * PR-1: snapshot + legacy derive helpers (equivalent to main.js inline OR lists)
 * + target `requestOverlaySlot` matrix. main.js wiring lands in PR-2+.
 *
 * @see docs/SHARED_RESOURCES.md §4 (target)
 * @see overlaySlotContractRegistry.js
 */

import {
  getInAppNotificationCenterPanelRef
} from './inAppNotificationPanelRef.js';
import { isAnyActiveUserSurfaceOpen } from './firstCardActiveSurfaceYield.js';
import { computePostSessionOverlayActive } from './SessionUiGate.js';
import { STATES } from './StateManager.js';
import { isHonestyPhaseBusy, isHonestyUiBusy } from './sessionChromeSync.js';
import {
  FIRST_CARD_DEFER_PRIORITY,
  OVERLAY_SLOT_KIND,
  OVERLAY_SOURCES,
  OVERLAY_SOURCE_CONTRACTS
} from './overlaySlotContractRegistry.js';

export { OVERLAY_SOURCES, OVERLAY_SLOT_KIND } from './overlaySlotContractRegistry.js';

/**
 * Defer 原因：冷启动第一幕序列仍在播（≠ 气泡还开着）。不是 overlay source，
 * 只作 `mustYieldTo` / `reason` 里的可读原因，便于分辨「等气泡」与「等序列」。
 */
export const WELCOME_SEQUENCE_BLOCKER = 'welcome-sequence-playing';

/**
 * @typedef {object} OverlaySnapshotInput
 * @property {string} [sessionState]
 * @property {boolean} [completionPending]
 * @property {string|null} [honestyPhase]
 * @property {boolean} [honestyBridgeVisible]
 * @property {boolean} [arrivalOpen]
 * @property {boolean} [reflectionOpen]
 * @property {boolean} [microRitualOpen]
 * @property {boolean} [ritualFlowOpen]
 * @property {boolean} [focusDurationPickerOpen]
 * @property {boolean} [companionPickerOpen]
 * @property {boolean} [postSessionOverlayActive] Gate field (may include mustard bypass)
 * @property {boolean} [compassOpen]
 * @property {boolean} [groundExerciseChoiceOpen]
 * @property {boolean} [guidedMeditationOpen]
 * @property {boolean} [customRitualsLibraryOpen]
 * @property {boolean} [customRitualOpen]
 * @property {boolean} [coldStartGoalOpen]
 * @property {boolean} [mustardSeedOpen]
 * @property {boolean} [giftArtOpen]
 * @property {boolean} [tipJarOpen]
 * @property {boolean} [supportModalOpen]
 * @property {boolean} [sanctuaryOpen]
 * @property {boolean} [membershipOpen]
 * @property {boolean} [flowerWelcomeVisible]
 * @property {boolean} [welcomeSequencePlaying] 冷启动第一幕序列未播完（气泡可能已收）
 * @property {boolean} [secondaryMenuOpen]
 * @property {boolean} [confideOpen]
 * @property {boolean} [dailyNoticingOpen]
 * @property {boolean} [journeyOpen]
 * @property {boolean} [helpCenterOpen]
 * @property {boolean} [growthJourneyDetailOpen]
 * @property {boolean} [coinPanelOpen]
 * @property {boolean} [quoteOpen]
 * @property {boolean} [contemplativeInquiryOpen]
 * @property {boolean} [wallpapersOpen]
 * @property {boolean} [artCollectionOpen]
 * @property {boolean} [cinemaOpen]
 * @property {boolean} [newsletterOpen]
 * @property {boolean} [presenceOpen]
 * @property {boolean} [languageOpen]
 * @property {boolean} [purposeCardOpen]
 * @property {boolean} [privacySheetOpen]
 * @property {boolean} [focusCircleWitnessLeaveVisible]
 * @property {boolean} [focusCircleWitnessRespondOpen]
 * @property {boolean} [focusAwarenessOpen]
 * @property {boolean} [awakenInviteOpen]
 * @property {boolean} [awakenCheckInOpen]
 * @property {boolean} [workEndInviteOpen]
 * @property {boolean} [deskStartInviteOpen]
 * @property {boolean} [practiceStudyFirstSitInviteOpen]
 * @property {boolean|null} [practiceStudyFirstSitInviteImminent]
 * @property {boolean} [todayDirectionOptionsBannerOpen]
 * @property {boolean} [emailJourneySitPromptOpen]
 * @property {boolean} [recoverResetPracticeOpen]
 * @property {boolean} [transitionMomentOpen]
 */

/**
 * @typedef {Required<Pick<OverlaySnapshotInput,
 *   'sessionState' | 'completionPending' | 'honestyPhase' | 'honestyBridgeVisible' |
 *   'arrivalOpen' | 'reflectionOpen' | 'microRitualOpen' | 'ritualFlowOpen' |
 *   'focusDurationPickerOpen' | 'companionPickerOpen' | 'postSessionOverlayActive' |
 *   'compassOpen' | 'coldStartGoalOpen' | 'mustardSeedOpen' | 'giftArtOpen' | 'tipJarOpen' | 'supportModalOpen' |
 *   'sanctuaryOpen' | 'membershipOpen' | 'flowerWelcomeVisible' |
 *   'welcomeSequencePlaying' | 'secondaryMenuOpen' |
 *   'confideOpen' | 'journeyOpen' | 'helpCenterOpen' | 'growthJourneyDetailOpen' | 'coinPanelOpen' | 'quoteOpen' | 'contemplativeInquiryOpen' | 'wallpapersOpen' | 'artCollectionOpen' |
 *   'cinemaOpen' | 'newsletterOpen' | 'presenceOpen' | 'languageOpen' |
 *   'purposeCardOpen' | 'privacySheetOpen' | 'focusCircleWitnessLeaveVisible' |
 *   'focusCircleWitnessRespondOpen' | 'focusAwarenessOpen' |
 *   'awakenInviteOpen' | 'awakenCheckInOpen' | 'recoverResetPracticeOpen' | 'transitionMomentOpen'
 * >>} OverlaySnapshot
 */

/**
 * Normalize raw UI flags into a snapshot (no DOM).
 *
 * @param {OverlaySnapshotInput} [input]
 * @returns {OverlaySnapshot}
 */
export function buildOverlaySnapshot(input = {}) {
  return {
    sessionState: input.sessionState ?? STATES.IDLE,
    completionPending: Boolean(input.completionPending),
    honestyPhase:
      typeof input.honestyPhase === 'string' ? input.honestyPhase : 'hidden',
    honestyBridgeVisible: Boolean(input.honestyBridgeVisible),
    arrivalOpen: Boolean(input.arrivalOpen),
    reflectionOpen: Boolean(input.reflectionOpen),
    microRitualOpen: Boolean(input.microRitualOpen),
    ritualFlowOpen: Boolean(input.ritualFlowOpen),
    focusDurationPickerOpen: Boolean(input.focusDurationPickerOpen),
    companionPickerOpen: Boolean(input.companionPickerOpen),
    postSessionOverlayActive: Boolean(input.postSessionOverlayActive),
    compassOpen: Boolean(input.compassOpen),
    groundExerciseChoiceOpen: Boolean(input.groundExerciseChoiceOpen),
    guidedMeditationOpen: Boolean(input.guidedMeditationOpen),
    customRitualsLibraryOpen: Boolean(input.customRitualsLibraryOpen),
    customRitualOpen: Boolean(input.customRitualOpen),
    coldStartGoalOpen: Boolean(input.coldStartGoalOpen),
    mustardSeedOpen: Boolean(input.mustardSeedOpen),
    giftArtOpen: Boolean(input.giftArtOpen),
    tipJarOpen: Boolean(input.tipJarOpen),
    supportModalOpen: Boolean(input.supportModalOpen),
    sanctuaryOpen: Boolean(input.sanctuaryOpen),
    membershipOpen: Boolean(input.membershipOpen),
    flowerWelcomeVisible: Boolean(input.flowerWelcomeVisible),
    welcomeSequencePlaying: Boolean(input.welcomeSequencePlaying),
    secondaryMenuOpen: Boolean(input.secondaryMenuOpen),
    confideOpen: Boolean(input.confideOpen),
    dailyNoticingOpen: Boolean(input.dailyNoticingOpen),
    journeyOpen: Boolean(input.journeyOpen),
    helpCenterOpen: Boolean(input.helpCenterOpen),
    growthJourneyDetailOpen: Boolean(input.growthJourneyDetailOpen),
    coinPanelOpen: Boolean(input.coinPanelOpen),
    quoteOpen: Boolean(input.quoteOpen),
    contemplativeInquiryOpen: Boolean(input.contemplativeInquiryOpen),
    wallpapersOpen: Boolean(input.wallpapersOpen),
    artCollectionOpen: Boolean(input.artCollectionOpen),
    cinemaOpen: Boolean(input.cinemaOpen),
    newsletterOpen: Boolean(input.newsletterOpen),
    presenceOpen: Boolean(input.presenceOpen),
    languageOpen: Boolean(input.languageOpen),
    purposeCardOpen: Boolean(input.purposeCardOpen),
    privacySheetOpen: Boolean(input.privacySheetOpen),
    focusCircleWitnessLeaveVisible: Boolean(input.focusCircleWitnessLeaveVisible),
    focusCircleWitnessRespondOpen: Boolean(input.focusCircleWitnessRespondOpen),
    focusAwarenessOpen: Boolean(input.focusAwarenessOpen),
    awakenInviteOpen: Boolean(input.awakenInviteOpen),
    awakenCheckInOpen: Boolean(input.awakenCheckInOpen),
    workEndInviteOpen: Boolean(input.workEndInviteOpen),
    deskStartInviteOpen: Boolean(input.deskStartInviteOpen),
    practiceStudyFirstSitInviteOpen: Boolean(
      input.practiceStudyFirstSitInviteOpen
    ),
    practiceStudyFirstSitInviteImminent:
      input.practiceStudyFirstSitInviteImminent === true
        ? true
        : input.practiceStudyFirstSitInviteImminent === false
          ? false
          : null,
    todayDirectionOptionsBannerOpen: Boolean(
      input.todayDirectionOptionsBannerOpen
    ),
    emailJourneySitPromptOpen: Boolean(input.emailJourneySitPromptOpen),
    recoverResetPracticeOpen: Boolean(input.recoverResetPracticeOpen),
    transitionMomentOpen: Boolean(input.transitionMomentOpen),
    // User-opened panels missing from the snapshot + Preferences / ⋯ menu.
    activeUserSurfaceOpen:
      input.activeUserSurfaceOpen === true ||
      (input.activeUserSurfaceOpen !== false &&
        isAnyActiveUserSurfaceOpen(globalThis, {
          getNotificationCenter: getInAppNotificationCenterPanelRef
        }))
  };
}

/**
 * @param {OverlaySnapshot} snapshot
 * @param {'blocksIdleYinTap'|'blocksEnterSleep'} flag
 * @returns {boolean}
 */
function anyContractSnapshotFlag(snapshot, flag) {
  for (const row of OVERLAY_SOURCE_CONTRACTS) {
    if (!row[flag]) continue;
    const field = row.snapshotField;
    if (field && snapshot[field] === true) return true;
  }
  return false;
}

// ── Legacy derive (Phase A equivalence — mirrors main.js inline OR lists) ──

/**
 * `main.isSceneAnimOverlayBusy()` equivalent (pre-PR-2).
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function deriveSceneAnimOverlayBusy(snapshot) {
  if (snapshot.honestyPhase && snapshot.honestyPhase !== 'hidden') {
    return true;
  }
  return anyContractSnapshotFlag(snapshot, 'blocksEnterSleep');
}

/** @deprecated alias for sprite channel consumers */
export const deriveOverlayBusyForSprite = deriveSceneAnimOverlayBusy;

/**
 * `sessionChromeSync.getPostSessionOverlaySources()` OR aggregate (pre-PR-2;
 * mustard-seed NOT in sources — C1 gap preserved until PR-2).
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function derivePostSessionOverlayFromSources(snapshot) {
  return computePostSessionOverlayActive([
    snapshot.arrivalOpen,
    snapshot.reflectionOpen,
    snapshot.microRitualOpen,
    snapshot.ritualFlowOpen,
    snapshot.focusDurationPickerOpen
  ]);
}

/**
 * `InAppReminderBannerController.isReminderBusySession` equivalent (pre-PR-2).
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function deriveReminderBusySession(snapshot) {
  if (
    snapshot.arrivalOpen ||
    snapshot.reflectionOpen ||
    snapshot.microRitualOpen
  ) {
    return true;
  }
  return (
    snapshot.sessionState === STATES.FOCUSING ||
    snapshot.sessionState === STATES.CELEBRATE
  );
}

/**
 * Contextual tea bubble `isBusy` in main.js (pre-PR-2).
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function deriveTeaBubbleBusy(snapshot) {
  return (
    snapshot.tipJarOpen ||
    snapshot.supportModalOpen ||
    snapshot.sanctuaryOpen ||
    snapshot.membershipOpen ||
    snapshot.mustardSeedOpen ||
    snapshot.giftArtOpen ||
    snapshot.reflectionOpen ||
    snapshot.arrivalOpen ||
    snapshot.compassOpen ||
    snapshot.coldStartGoalOpen
  );
}

/**
 * `main.isMomentWhisperBusy(forKey)` equivalent.
 *
 * @param {OverlaySnapshot} snapshot
 * @param {string} [forKey]
 * @returns {boolean}
 */
export function deriveMomentWhisperBusy(snapshot, forKey = '') {
  if (snapshot.compassOpen || snapshot.coldStartGoalOpen) return true;
  if (snapshot.sessionState === STATES.CELEBRATE) return true;
  if (snapshot.microRitualOpen) return true;
  if (
    forKey !== 'arrive' &&
    snapshot.honestyPhase &&
    snapshot.honestyPhase !== 'hidden'
  ) {
    return true;
  }
  if (snapshot.companionPickerOpen) return true;
  if (forKey !== 'arrive' && snapshot.arrivalOpen) return true;
  if (forKey !== 'reflect' && snapshot.reflectionOpen) return true;
  if (snapshot.transitionMomentOpen) return true;
  return false;
}

/**
 * Focusing soft cards (awareness + Reset offer/practice) mutual exclusion +
 * shared blockers. `main.isFocusAwarenessCardBusy()` equivalent.
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function deriveFocusingSoftCardBusy(snapshot) {
  if (snapshot.recoverResetPracticeOpen) return true;
  if (snapshot.contemplativeInquiryOpen) return true;
  if (snapshot.dailyNoticingOpen) return true;
  if (snapshot.guidedMeditationOpen) return true;
  if (snapshot.customRitualOpen) return true;
  if (snapshot.customRitualsLibraryOpen) return true;
  if (snapshot.focusAwarenessOpen) return true;
  if (snapshot.awakenInviteOpen) return true;
  if (snapshot.awakenCheckInOpen) return true;
  if (snapshot.compassOpen || snapshot.coldStartGoalOpen) return true;
  if (snapshot.mustardSeedOpen) return true;
  if (snapshot.giftArtOpen) return true;
  if (snapshot.sessionState === STATES.CELEBRATE) return true;
  if (snapshot.microRitualOpen) return true;
  if (snapshot.ritualFlowOpen) return true;
  if (snapshot.honestyPhase && snapshot.honestyPhase !== 'hidden') return true;
  if (snapshot.companionPickerOpen) return true;
  if (snapshot.arrivalOpen) return true;
  if (snapshot.reflectionOpen) return true;
  if (snapshot.focusDurationPickerOpen) return true;
  return false;
}

/**
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function deriveFocusAwarenessCardBusy(snapshot) {
  return deriveFocusingSoftCardBusy(snapshot);
}

/**
 * `main.isIdleYinTapOverlayBusy()` equivalent.
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function deriveIdleYinTapOverlayBusy(snapshot) {
  if (snapshot.postSessionOverlayActive === true) return true;
  if (
    snapshot.honestyPhase === 'duration' ||
    snapshot.honestyPhase === 'breath' ||
    snapshot.honestyPhase === 'thanks'
  ) {
    return true;
  }
  return anyContractSnapshotFlag(snapshot, 'blocksIdleYinTap');
}

/**
 * `setPracticeBackupBusyProbe` callback equivalent.
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {{ busy: boolean, retry: boolean }}
 */
export function derivePracticeBackupBusy(snapshot) {
  const focusing =
    snapshot.sessionState === STATES.FOCUSING ||
    snapshot.sessionState === STATES.CELEBRATE;
  const overlay =
    Boolean(snapshot.postSessionOverlayActive) ||
    snapshot.arrivalOpen ||
    isHonestyPhaseBusy(snapshot.honestyPhase);
  return {
    busy: focusing || overlay,
    retry: overlay && !focusing
  };
}

/**
 * `main.canOpenConfideNow` busy half (before entitlement gate).
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function deriveConfideOpenBlocked(snapshot) {
  return (
    snapshot.sessionState === STATES.FOCUSING ||
    snapshot.arrivalOpen ||
    snapshot.reflectionOpen ||
    snapshot.microRitualOpen ||
    snapshot.honestyBridgeVisible ||
    Boolean(snapshot.honestyPhase && snapshot.honestyPhase !== 'hidden')
  );
}

/**
 * `bootSeasonalThemeChrome.isBusy` equivalent.
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function deriveSeasonalThemeBusy(snapshot) {
  return (
    snapshot.arrivalOpen ||
    snapshot.reflectionOpen ||
    snapshot.microRitualOpen
  );
}

/**
 * `bindElectronIdleContextMenu.getIsIdleContextMenuAllowed` negated.
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function deriveElectronIdleContextMenuBlocked(snapshot) {
  if (snapshot.sessionState !== STATES.IDLE) return true;
  if (snapshot.secondaryMenuOpen) return true;
  if (snapshot.arrivalOpen) return true;
  if (snapshot.reflectionOpen) return true;
  if (snapshot.microRitualOpen) return true;
  if (isHonestyUiBusy(snapshot.honestyPhase)) return true;
  if (snapshot.companionPickerOpen) return true;
  return false;
}

/**
 * `sessionChromeSync.syncHonestyIdleEntry` blocked predicate.
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function deriveHonestyIdleEntryBlocked(snapshot) {
  return (
    snapshot.arrivalOpen ||
    snapshot.honestyBridgeVisible ||
    snapshot.reflectionOpen ||
    snapshot.microRitualOpen ||
    snapshot.ritualFlowOpen ||
    snapshot.focusDurationPickerOpen ||
    snapshot.sessionState === STATES.FOCUSING ||
    snapshot.sessionState === STATES.CELEBRATE
  );
}

// ── Target derive (PR-2 wiring) ──

/**
 * postSessionOverlayActive from sources — target includes mustard-seed (C1 fix).
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function derivePostSessionOverlayActiveTarget(snapshot) {
  return computePostSessionOverlayActive([
    snapshot.arrivalOpen,
    snapshot.reflectionOpen,
    snapshot.microRitualOpen,
    snapshot.ritualFlowOpen,
    snapshot.focusDurationPickerOpen,
    snapshot.mustardSeedOpen,
    snapshot.giftArtOpen
  ]);
}

function isLiveOverlayElementOpen(elementId) {
  try {
    const el = globalThis.document?.getElementById?.(elementId);
    if (!el || el.hidden) return false;
    return el.classList?.contains('is-visible') === true;
  } catch {
    return false;
  }
}

/**
 * Reminder busy — target extends legacy with compass / mustard / honesty panel.
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function deriveReminderBusySessionTarget(snapshot) {
  if (deriveReminderBusySession(snapshot)) return true;
  if (snapshot.compassOpen) return true;
  if (snapshot.mustardSeedOpen) return true;
  if (snapshot.giftArtOpen) return true;
  if (isHonestyUiBusy(snapshot.honestyPhase)) return true;
  if (snapshot.companionPickerOpen) return true;
  if (snapshot.ritualFlowOpen) return true;
  if (snapshot.customRitualOpen) return true;
  if (snapshot.customRitualsLibraryOpen) return true;
  if (snapshot.focusDurationPickerOpen) return true;
  if (snapshot.flowerWelcomeVisible) return true;
  if (snapshot.welcomeSequencePlaying) return true;
  if (snapshot.coldStartGoalOpen) return true;
  if (snapshot.practiceStudyFirstSitInviteOpen) return true;
  if (snapshot.practiceStudyFirstSitInviteImminent === true) return true;
  if (isLiveOverlayElementOpen('practice-study-first-sit-invite')) return true;
  if (snapshot.emailJourneySitPromptOpen) return true;
  if (isLiveOverlayElementOpen('email-journey-sit-complete-prompt')) return true;
  if (snapshot.todayDirectionOptionsBannerOpen) return true;
  if (isLiveOverlayElementOpen('today-direction-options-banner')) return true;
  return false;
}

/**
 * Tea bubble busy — target adds honesty panel/prompt + micro/ritual/companion.
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function deriveTeaBubbleBusyTarget(snapshot) {
  if (deriveTeaBubbleBusy(snapshot)) return true;
  if (isHonestyUiBusy(snapshot.honestyPhase)) return true;
  if (snapshot.microRitualOpen) return true;
  if (snapshot.ritualFlowOpen) return true;
  if (snapshot.customRitualOpen) return true;
  if (snapshot.customRitualsLibraryOpen) return true;
  if (snapshot.companionPickerOpen) return true;
  return false;
}

// ── Snapshot occupancy helpers (target matrix) ──

/**
 * @param {OverlaySnapshot} snapshot
 * @returns {string|null}
 */
function activeVisualPrimary(snapshot) {
  if (snapshot.arrivalOpen) return OVERLAY_SOURCES.ARRIVAL;
  if (snapshot.reflectionOpen) return OVERLAY_SOURCES.REFLECTION;
  if (snapshot.ritualFlowOpen) return OVERLAY_SOURCES.RITUAL_FLOW;
  if (snapshot.microRitualOpen) return OVERLAY_SOURCES.MICRO_RITUAL;
  if (snapshot.customRitualOpen) return OVERLAY_SOURCES.CUSTOM_RITUAL;
  if (isHonestyPhaseBusy(snapshot.honestyPhase)) {
    return OVERLAY_SOURCES.HONESTY_PANEL;
  }
  if (snapshot.focusDurationPickerOpen) {
    return OVERLAY_SOURCES.FOCUS_DURATION_PICKER;
  }
  if (snapshot.companionPickerOpen) return OVERLAY_SOURCES.COMPANION_PICKER;
  if (snapshot.honestyBridgeVisible) return OVERLAY_SOURCES.HONESTY_BRIDGE;
  return null;
}

/**
 * @param {OverlaySnapshot} snapshot
 * @returns {string|null}
 */
function activeGrowthCard(snapshot) {
  if (snapshot.mustardSeedOpen) return OVERLAY_SOURCES.GROWTH_MUSTARD_SEED;
  if (snapshot.giftArtOpen) return OVERLAY_SOURCES.GROWTH_CO_PRACTICE_GIFT_ART;
  if (snapshot.coldStartGoalOpen) return OVERLAY_SOURCES.COLD_START_GOAL;
  if (snapshot.compassOpen) return OVERLAY_SOURCES.GROWTH_COMPASS;
  if (snapshot.groundExerciseChoiceOpen) {
    return OVERLAY_SOURCES.GROUND_EXERCISE_CHOICE;
  }
  if (snapshot.guidedMeditationOpen) {
    return OVERLAY_SOURCES.GUIDED_MEDITATION;
  }
  if (snapshot.customRitualsLibraryOpen) {
    return OVERLAY_SOURCES.MY_PRACTICES_LIBRARY;
  }
  if (snapshot.contemplativeInquiryOpen) {
    return OVERLAY_SOURCES.CONTEMPLATIVE_INQUIRY;
  }
  if (snapshot.dailyNoticingOpen) {
    return OVERLAY_SOURCES.DAILY_NOTICING;
  }
  return null;
}

/**
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
function isSessionHardGate(snapshot) {
  return (
    snapshot.sessionState === STATES.FOCUSING ||
    snapshot.sessionState === STATES.CELEBRATE ||
    snapshot.completionPending
  );
}

/**
 * @param {string} source
 * @returns {boolean}
 */
function isFirstCardSource(source) {
  return FIRST_CARD_DEFER_PRIORITY.includes(source);
}

/**
 * @param {OverlaySnapshot} snapshot
 * @param {string} source
 * @returns {string[]}
 */
function collectFirstCardBlockers(snapshot, source) {
  /** @type {string[]} */
  const blockers = [];
  const myIdx = FIRST_CARD_DEFER_PRIORITY.indexOf(source);
  if (myIdx < 0) return blockers;
  for (let i = 0; i < myIdx; i += 1) {
    const higher = FIRST_CARD_DEFER_PRIORITY[i];
    if (higher === OVERLAY_SOURCES.FLOWER_WELCOME && snapshot.flowerWelcomeVisible) {
      blockers.push(higher);
    }
    // 气泡（≈3.6s）比吹花序列（≈6.5s）先走：只认气泡会让毛玻璃卡压在没播完的第一幕上。
    if (
      higher === OVERLAY_SOURCES.FLOWER_WELCOME &&
      snapshot.welcomeSequencePlaying
    ) {
      blockers.push(WELCOME_SEQUENCE_BLOCKER);
    }
    if (
      higher === OVERLAY_SOURCES.COLD_START_GOAL &&
      snapshot.coldStartGoalOpen
    ) {
      blockers.push(higher);
    }
    if (
      higher === OVERLAY_SOURCES.GROWTH_COMPASS &&
      snapshot.compassOpen
    ) {
      blockers.push(higher);
    }
  }
  // Yield delayed first-card offers when the user already has a modal/panel open
  // (e.g., Yin's Art Collection, Collections, Journey Log, Support, Privacy, etc.).
  const modalBlockers = [
    ['artCollectionOpen', OVERLAY_SOURCES.ART_COLLECTION],
    ['coinPanelOpen', OVERLAY_SOURCES.YIN_COIN],
    ['journeyOpen', OVERLAY_SOURCES.JOURNEY_LOG],
    ['helpCenterOpen', OVERLAY_SOURCES.HELP_CENTER],
    ['growthJourneyDetailOpen', OVERLAY_SOURCES.GROWTH_JOURNEY_DETAIL],
    ['quoteOpen', OVERLAY_SOURCES.DAILY_QUOTE],
    ['wallpapersOpen', OVERLAY_SOURCES.WALLPAPERS],
    ['cinemaOpen', OVERLAY_SOURCES.ZEN_CINEMA],
    ['newsletterOpen', OVERLAY_SOURCES.NEWSLETTER],
    ['presenceOpen', OVERLAY_SOURCES.PRESENCE_SIGNALS],
    ['languageOpen', OVERLAY_SOURCES.LANGUAGE_PREF],
    ['purposeCardOpen', OVERLAY_SOURCES.PURPOSE_CARD],
    ['privacySheetOpen', OVERLAY_SOURCES.PRIVACY_SHEET],
    ['supportModalOpen', OVERLAY_SOURCES.SUPPORT_MODAL],
    ['sanctuaryOpen', OVERLAY_SOURCES.SANCTUARY],
    ['membershipOpen', OVERLAY_SOURCES.MEMBERSHIP],
    ['tipJarOpen', OVERLAY_SOURCES.TIP_JAR]
  ];
  for (const [field, blockerSource] of modalBlockers) {
    if (snapshot[field]) {
      blockers.push(blockerSource);
    }
  }
  return blockers;
}

function collectWitnessLeaveYield(snapshot) {
  /** @type {string[]} */
  const blockers = [];
  if (snapshot.postSessionOverlayActive) blockers.push('post-session-overlay');
  if (snapshot.flowerWelcomeVisible) {
    blockers.push(OVERLAY_SOURCES.FLOWER_WELCOME);
  }
  if (snapshot.coldStartGoalOpen) {
    blockers.push(OVERLAY_SOURCES.COLD_START_GOAL);
  }
  if (snapshot.compassOpen) blockers.push(OVERLAY_SOURCES.GROWTH_COMPASS);
  if (snapshot.mustardSeedOpen) {
    blockers.push(OVERLAY_SOURCES.GROWTH_MUSTARD_SEED);
  }
  if (snapshot.giftArtOpen) {
    blockers.push(OVERLAY_SOURCES.GROWTH_CO_PRACTICE_GIFT_ART);
  }
  const primary = activeVisualPrimary(snapshot);
  if (primary) blockers.push(primary);
  const growth = activeGrowthCard(snapshot);
  if (growth) blockers.push(growth);
  if (snapshot.focusCircleWitnessRespondOpen) {
    blockers.push(OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_RESPOND);
  }
  return blockers;
}

/**
 * Shared yield targets for Reset offer / practice during Focusing.
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {string[]}
 */
/**
 * Yield targets for Transition Moment (Idle-only boundary marking).
 *
 * @param {OverlaySnapshot} snapshot
 * @returns {string[]}
 */
function collectTransitionMomentYield(snapshot) {
  /** @type {string[]} */
  const blockers = [];
  if (snapshot.sessionState !== STATES.IDLE) {
    blockers.push('session-not-idle');
  }
  if (snapshot.postSessionOverlayActive) {
    blockers.push('post-session-overlay');
  }
  if (snapshot.arrivalOpen) blockers.push(OVERLAY_SOURCES.ARRIVAL);
  if (snapshot.reflectionOpen) blockers.push(OVERLAY_SOURCES.REFLECTION);
  if (isHonestyUiBusy(snapshot.honestyPhase)) {
    blockers.push(OVERLAY_SOURCES.HONESTY_PANEL);
  }
  if (snapshot.honestyBridgeVisible) {
    blockers.push(OVERLAY_SOURCES.HONESTY_BRIDGE);
  }
  if (snapshot.microRitualOpen) blockers.push(OVERLAY_SOURCES.MICRO_RITUAL);
  if (snapshot.ritualFlowOpen) blockers.push(OVERLAY_SOURCES.RITUAL_FLOW);
  if (snapshot.companionPickerOpen) {
    blockers.push(OVERLAY_SOURCES.COMPANION_PICKER);
  }
  if (snapshot.confideOpen) blockers.push(OVERLAY_SOURCES.CONFIDE);
  if (snapshot.dailyNoticingOpen) blockers.push(OVERLAY_SOURCES.DAILY_NOTICING);
  if (snapshot.customRitualsLibraryOpen) {
    blockers.push(OVERLAY_SOURCES.MY_PRACTICES_LIBRARY);
  }
  if (snapshot.customRitualOpen) blockers.push(OVERLAY_SOURCES.CUSTOM_RITUAL);
  if (snapshot.coldStartGoalOpen) {
    blockers.push(OVERLAY_SOURCES.COLD_START_GOAL);
  }
  if (snapshot.compassOpen) blockers.push(OVERLAY_SOURCES.GROWTH_COMPASS);
  if (snapshot.journeyOpen) blockers.push(OVERLAY_SOURCES.JOURNEY_LOG);
  if (snapshot.helpCenterOpen) blockers.push(OVERLAY_SOURCES.HELP_CENTER);
  if (snapshot.recoverResetPracticeOpen) {
    blockers.push(OVERLAY_SOURCES.RECOVER_RESET_PRACTICE);
  }
  if (snapshot.contemplativeInquiryOpen) {
    blockers.push(OVERLAY_SOURCES.CONTEMPLATIVE_INQUIRY);
  }
  if (snapshot.dailyNoticingOpen) {
    blockers.push(OVERLAY_SOURCES.DAILY_NOTICING);
  }
  if (snapshot.focusDurationPickerOpen) {
    blockers.push(OVERLAY_SOURCES.FOCUS_DURATION_PICKER);
  }
  const primary = activeVisualPrimary(snapshot);
  if (primary) blockers.push(primary);
  if (snapshot.transitionMomentOpen) {
    blockers.push(OVERLAY_SOURCES.TRANSITION_MOMENT);
  }
  return blockers;
}

function collectRecoverResetBaseYield(snapshot) {
  /** @type {string[]} */
  const blockers = [];
  if (snapshot.sessionState === STATES.CELEBRATE) {
    blockers.push('session-celebrate');
  }
  if (snapshot.arrivalOpen) blockers.push(OVERLAY_SOURCES.ARRIVAL);
  if (snapshot.reflectionOpen) blockers.push(OVERLAY_SOURCES.REFLECTION);
  if (snapshot.microRitualOpen) blockers.push(OVERLAY_SOURCES.MICRO_RITUAL);
  if (isHonestyUiBusy(snapshot.honestyPhase)) {
    blockers.push(OVERLAY_SOURCES.HONESTY_PANEL);
  }
  if (snapshot.coldStartGoalOpen) {
    blockers.push(OVERLAY_SOURCES.COLD_START_GOAL);
  }
  if (snapshot.compassOpen) blockers.push(OVERLAY_SOURCES.GROWTH_COMPASS);
  if (snapshot.groundExerciseChoiceOpen) {
    blockers.push(OVERLAY_SOURCES.GROUND_EXERCISE_CHOICE);
  }
  if (snapshot.guidedMeditationOpen) {
    blockers.push(OVERLAY_SOURCES.GUIDED_MEDITATION);
  }
  if (snapshot.customRitualsLibraryOpen) {
    blockers.push(OVERLAY_SOURCES.MY_PRACTICES_LIBRARY);
  }
  if (snapshot.customRitualOpen) {
    blockers.push(OVERLAY_SOURCES.CUSTOM_RITUAL);
  }
  if (snapshot.contemplativeInquiryOpen) {
    blockers.push(OVERLAY_SOURCES.CONTEMPLATIVE_INQUIRY);
  }
  if (snapshot.dailyNoticingOpen) {
    blockers.push(OVERLAY_SOURCES.DAILY_NOTICING);
  }
  if (snapshot.mustardSeedOpen) {
    blockers.push(OVERLAY_SOURCES.GROWTH_MUSTARD_SEED);
  }
  if (snapshot.giftArtOpen) {
    blockers.push(OVERLAY_SOURCES.GROWTH_CO_PRACTICE_GIFT_ART);
  }
  if (snapshot.flowerWelcomeVisible) {
    blockers.push(OVERLAY_SOURCES.FLOWER_WELCOME);
  }
  if (snapshot.focusCircleWitnessLeaveVisible) {
    blockers.push(OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_LEAVE);
  }
  if (snapshot.focusCircleWitnessRespondOpen) {
    blockers.push(OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_RESPOND);
  }
  return blockers;
}

/**
 * @param {object} req
 * @param {string} req.source
 * @param {string} [req.kind]
 * @param {'show' | 'occupy-busy' | 'hide'} req.intent
 * @param {string} [req.contextKey] moment-whisper key
 * @param {OverlaySnapshot} req.snapshot
 * @returns {{
 *   canShow: boolean,
 *   mustYieldTo: string[],
 *   reason: string,
 *   preempt?: string[]
 * }}
 */
export function requestOverlaySlot(req) {
  const snapshot = req.snapshot;
  const source = req.source;
  const intent = req.intent;

  if (intent === 'hide') {
    return { canShow: false, mustYieldTo: [], reason: 'hide-intent' };
  }

  if (intent === 'occupy-busy') {
    return { canShow: true, mustYieldTo: [], reason: 'busy-only-ok' };
  }

  /** @type {string[]} */
  const mustYieldTo = [];

  const primary = activeVisualPrimary(snapshot);
  if (primary && primary !== source) {
    mustYieldTo.push(primary);
  }

  const growth = activeGrowthCard(snapshot);
  if (
    growth &&
    growth !== source &&
    (req.kind === OVERLAY_SLOT_KIND.GROWTH_CARD ||
      source === OVERLAY_SOURCES.COLD_START_GOAL ||
      source === OVERLAY_SOURCES.GROWTH_COMPASS ||
      source === OVERLAY_SOURCES.GROWTH_MUSTARD_SEED)
  ) {
    mustYieldTo.push(growth);
  }

  if (isSessionHardGate(snapshot)) {
    const focusingSoftCardAllowed =
      snapshot.sessionState === STATES.FOCUSING &&
      (source === OVERLAY_SOURCES.FOCUS_AWARENESS ||
        source === OVERLAY_SOURCES.AWAKEN_INVITE ||
        source === OVERLAY_SOURCES.RECOVER_RESET_PRACTICE);
    if (!focusingSoftCardAllowed) {
      mustYieldTo.push('session-hard-gate');
    }
  }

  if (source === OVERLAY_SOURCES.REMINDER_BANNER) {
    if (deriveReminderBusySessionTarget(snapshot)) {
      mustYieldTo.push('reminder-busy-target');
    }
    if (snapshot.flowerWelcomeVisible) {
      mustYieldTo.push(OVERLAY_SOURCES.FLOWER_WELCOME);
    }
    if (snapshot.coldStartGoalOpen) {
      mustYieldTo.push(OVERLAY_SOURCES.COLD_START_GOAL);
    }
    if (snapshot.compassOpen) {
      mustYieldTo.push(OVERLAY_SOURCES.GROWTH_COMPASS);
    }
    if (snapshot.mustardSeedOpen) {
      mustYieldTo.push(OVERLAY_SOURCES.GROWTH_MUSTARD_SEED);
    }
    if (snapshot.giftArtOpen) {
      mustYieldTo.push(OVERLAY_SOURCES.GROWTH_CO_PRACTICE_GIFT_ART);
    }
  }

  if (source === OVERLAY_SOURCES.TEA_BUBBLE) {
    if (deriveTeaBubbleBusyTarget(snapshot)) {
      mustYieldTo.push('tea-busy-target');
    }
  }

  if (source === OVERLAY_SOURCES.MOMENT_WHISPER) {
    if (deriveMomentWhisperBusy(snapshot, req.contextKey || '')) {
      mustYieldTo.push('moment-whisper-busy');
    }
  }

  if (source === OVERLAY_SOURCES.FOCUS_AWARENESS) {
    if (deriveFocusingSoftCardBusy(snapshot)) {
      mustYieldTo.push('focus-awareness-busy');
    }
  }

  if (source === OVERLAY_SOURCES.AWAKEN_INVITE) {
    if (deriveFocusingSoftCardBusy(snapshot)) {
      mustYieldTo.push('focusing-soft-card-busy');
    }
    if (snapshot.confideOpen) mustYieldTo.push(OVERLAY_SOURCES.CONFIDE);
    if (snapshot.supportModalOpen) {
      mustYieldTo.push(OVERLAY_SOURCES.SUPPORT_MODAL);
    }
  }

  if (source === OVERLAY_SOURCES.EMAIL_JOURNEY_SIT_PROMPT) {
    if (snapshot.practiceStudyFirstSitInviteOpen) {
      mustYieldTo.push(OVERLAY_SOURCES.PRACTICE_STUDY_FIRST_SIT_INVITE);
    }
    if (snapshot.confideOpen) mustYieldTo.push(OVERLAY_SOURCES.CONFIDE);
    if (snapshot.supportModalOpen) {
      mustYieldTo.push(OVERLAY_SOURCES.SUPPORT_MODAL);
    }
  }

  if (source === OVERLAY_SOURCES.RECOVER_RESET_PRACTICE) {
    mustYieldTo.push(...collectRecoverResetBaseYield(snapshot));
    // Mutual exclusion vs other Focusing soft cards only. The full
    // deriveFocusingSoftCardBusy list repeats session/arrival/honesty
    // (already in collectRecoverResetBaseYield) and also treats the
    // companion dock as busy — that would swallow T51「要」→ GROUND.
    if (
      snapshot.focusAwarenessOpen ||
      snapshot.awakenInviteOpen ||
      snapshot.awakenCheckInOpen
    ) {
      mustYieldTo.push('focusing-soft-card-busy');
    }
  }

  if (source === OVERLAY_SOURCES.TRANSITION_MOMENT) {
    mustYieldTo.push(...collectTransitionMomentYield(snapshot));
  }

  if (source === OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_LEAVE) {
    mustYieldTo.push(...collectWitnessLeaveYield(snapshot));
  }

  if (source === OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_RESPOND) {
    mustYieldTo.push(...collectWitnessLeaveYield(snapshot));
    if (snapshot.focusCircleWitnessLeaveVisible) {
      mustYieldTo.push(OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_LEAVE);
    }
  }

  if (isFirstCardSource(source)) {
    mustYieldTo.push(...collectFirstCardBlockers(snapshot, source));
    if (primary) {
      mustYieldTo.push(primary);
    }
  }

  if (source === OVERLAY_SOURCES.HONESTY_PROMPT) {
    // Contract: prompt does NOT set postSessionOverlay; show is allowed alongside hint.
    return {
      canShow: true,
      mustYieldTo: [],
      reason: 'honesty-prompt-not-post-session'
    };
  }

  const uniqueYield = [...new Set(mustYieldTo)];
  const canShow = uniqueYield.length === 0;

  /** @type {string[]} */
  const preempt = [];
  if (
    canShow &&
    (source === OVERLAY_SOURCES.GROWTH_COMPASS ||
      source === OVERLAY_SOURCES.GROWTH_MUSTARD_SEED) &&
    growth &&
    growth !== source
  ) {
    preempt.push(growth);
  }

  return {
    canShow,
    mustYieldTo: uniqueYield,
    reason: canShow ? 'granted' : `yield:${uniqueYield.join(',')}`,
    ...(preempt.length ? { preempt } : {})
  };
}

/**
 * Whether a first-card source may attempt show now (defer queue head).
 *
 * @param {string} source
 * @param {OverlaySnapshot} snapshot
 * @returns {boolean}
 */
export function canAttemptFirstCard(source, snapshot) {
  if (snapshot.confideOpen) return false;
  // Yield to any user-opened panel / settings menu (never cover or close it).
  if (snapshot.activeUserSurfaceOpen) return false;
  const blockers = collectFirstCardBlockers(snapshot, source);
  if (blockers.length) return false;
  if (activeVisualPrimary(snapshot)) return false;
  return requestOverlaySlot({
    source,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    intent: 'show',
    snapshot
  }).canShow;
}
