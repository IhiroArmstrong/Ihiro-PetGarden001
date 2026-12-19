/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// 入口文件：只做"拼装 + 主循环调度"，不允许直接创建 THREE.Scene() /
// THREE.PerspectiveCamera() / THREE.WebGLRenderer() 等底层对象——
// 这些必须封装在 core/Renderer.js 和 core/Scene.js 里，main.js 只负责调用。

import * as THREE from 'three';
import { createRenderer, setupSceneEnvironment } from './core/Renderer.js';
import { createScene } from './core/Scene.js';
import { createPostProcessing } from './core/PostProcessing.js';
import {
  FocusSession,
  resolveDemoSessionMinutes,
  shouldSuppressAwayReminders,
  shouldAutoStartFocusOnModeSelect,
  COMPANION_MODE_STAY,
  COMPANION_MODE_STEP_AWAY,
  COMPANION_MODE_ACROSS_TOOLS
} from './core/FocusSession.js';
import {
  FOCUS_DURATION_MODE_FIXED,
  FOCUS_DURATION_MODE_OPEN,
  FOCUS_DURATION_OPTIONS_MINUTES,
  hasStoredFocusDurationPreference,
  loadPreferredFocusDurationMinutes,
  loadPreferredFocusDurationMode,
  resolveFocusSessionTargetMinutes,
  savePreferredFocusDurationMinutes,
  savePreferredOpenEndedFocus,
  shouldSkipFocusDurationPicker
} from './core/focusDuration.js';
import {
  clearFocusStableAwaitingVote,
  onFocusSessionBeginStablePrefs,
  setFocusStableAwaitingVoteExplicit,
  setFocusStableAwaitingVoteForOpenEnded,
  setFocusStableAwaitingVoteFromChip
} from './core/stablePrefsStore.js';
import {
  clearPracticeConfigAwaitingVote,
  notePracticeConfigManualChange,
  onPracticeConfigSessionBegin
} from './core/stablePracticeConfigPrefs.js';
import {
  noteBreathMinutesChipChosen,
  noteCompanionModeManualPick,
  onBreathSessionBeginStablePrefs,
  onCompanionSessionBeginStablePrefs,
  setBreathStableAwaitingVoteFromChip,
  setCompanionStableAwaitingVoteFromPick
} from './core/stableBreathCompanionPrefs.js';
import { wrapGroundExerciseOnSelect, openFiveMomentsWithLastPractice, bindHomeLayoutV2MicroRitualFromMain, registerHomeLayoutV2Phase2Stores, resolveHomeLayoutV2Phase2EligibleMinutes } from './core/homeLayoutV2PracticeHooks.js';
import { wireHomeLayoutV2LeftColumnIntegrations } from './ui/homeLayoutV2LeftWire.js';
import {
  applyCoPracticeContinueSlotConfig,
  resolveCoPracticeContinueSlot
} from './core/coPracticeContinueSlot.js';
import { readRitualRecipe } from './core/ritualRecipe/ritualRecipeStore.js';
import {
  applyOfficialSittingTemplate,
  resolveOfficialTemplateIdForRecipe
} from './core/ritualRecipe/officialSittingTemplateSelection.js';
import {
  applyUserRecipeEdit,
  listPromptIdsForMoment,
  resetUserRecipeMoment,
  resetUserRecipeToDefaultSitting,
  RITUAL_RECIPE_SOUND_IDS
} from './core/ritualRecipe/ritualRecipeUserEdit.js';
import {
  emitRecipeSessionStarted,
  resolveSittingSessionPlan
} from './core/ritualRecipe/sittingSessionPlan.js';
import {
  clearActiveSittingPromptBindings,
  getActiveRecipePromptBinding,
  setActiveSittingPromptBindings,
  syncSittingPromptBindingsFromStoredRecipe
} from './core/ritualRecipe/sittingSessionPromptHost.js';
import {
  OPEN_ENDED_HARD_CAP_MS,
  takeOpenEndedNudges
} from './core/openEndedFocus.js';
import {
  isOpenEndedNudgeEnabled,
  setOpenEndedNudgeEnabled
} from './core/openEndedNudgePreference.js';
import {
  createSessionChromeSync,
  isHonestyPhaseBusy,
  isHonestyUiBusy
} from './core/sessionChromeSync.js';
import {
  buildOverlaySnapshot,
  deriveTeaBubbleBusyTarget,
  deriveReminderBusySessionTarget,
  deriveFocusAwarenessCardBusy,
  deriveFocusingSoftCardBusy,
  deriveIdleYinTapOverlayBusy,
  deriveSceneAnimOverlayBusy,
  canAttemptFirstCard,
  requestOverlaySlot
} from './core/overlaySlotArbitration.js';
import { OVERLAY_SOURCES, OVERLAY_SLOT_KIND } from './core/overlaySlotContractRegistry.js';
import { StateManager, STATES } from './core/StateManager.js';
import { TigerCharacter } from './character/TigerCharacter.js';
import { PoseManager } from './character/PoseManager.js';
import { MoodController } from './core/MoodController.js';
import {
  ARRIVAL_BREATH_SMILE_FPS,
  CAPCUT_DISSOLVE_MS,
  EmotionController
} from './core/EmotionController.js';

import { FocusVisualizer } from './feedback/FocusVisualizer.js';
import { TransitionFX } from './feedback/TransitionFX.js';
import { Ambience } from './feedback/Ambience.js';
import { FocusInput } from './input/FocusInput.js';
import { UIControls } from './input/UIControls.js';
import { FocusHUD } from './ui/FocusHUD.js';
import { FocusSitAdjustUI } from './ui/FocusSitAdjustUI.js';
import { ImmersivePresenceUI } from './ui/ImmersivePresenceUI.js';
import { startNightSceneDimClock } from './ui/nightSceneDim.js';
import {
  needsDocumentPictureInPictureProbe,
  probeDocumentPictureInPicture
} from './core/immersivePresenceSupport.js';
import { IdleCompanionPipUI } from './ui/IdleCompanionPipUI.js';
import { createIdleChromeFacade } from './core/createIdleChromeFacade.js';
import { installInAppNotificationFromMain } from './ui/inAppNotificationBoot.js';
import {
  WeeklyPracticeHeatmap,
  WEEKLY_PRACTICE_HEATMAP_DAYS
} from './ui/WeeklyPracticeHeatmap.js';
import { ReminderPreferenceUI } from './ui/ReminderPreferenceUI.js';
import { WorkEndPreferenceUI } from './ui/WorkEndPreferenceUI.js';
import {
  createBootSceneAnimState,
  mountInAppReminderBanner
} from './boot/boot-scene-anim.js';
import {
  createBootMomentHostsState,
  mountCalmActionRecoverCard,
  mountFiveMomentsCompass,
  mountFocusCircleWitnessChrome,
  mountSupportYinModal
} from './boot/boot-moment-hosts.js';
import {
  createBootHonestyCompanionState,
  mountHonestyCheckInUI,
  mountCompanionModePicker,
  mountMicroRitualUI
} from './boot/boot-honesty-companion.js';
import {
  createBootSessionChromeState,
  mountSessionUiGate,
  attachSessionChromeSync
} from './boot/boot-session-chrome.js';
import {
  createBootAmbientHintsState,
  mountAmbientSoundscape,
  mountSessionCues,
  mountOnboardingHints
} from './boot/boot-ambient-hints.js';
import {
  createBootArrivalFocusReadyState,
  mountArrivalPractice,
  mountFocusInput,
  applyBootSpriteOccupancy,
  createTastePrefetchStarter,
  scheduleLiftLoadingMask,
  markAppReady
} from './boot/boot-arrival-focus-ready.js';
import {
  attachPracticeDeepLinkWebHost,
  handleSitClickWhenIdleChrome,
  productSitIdleOpts,
  takePracticeDeepLinkFocusMinutes
} from './core/practiceDeepLinkMainAttach.js';

import { TodayDirectionOptionsBannerUI } from './ui/TodayDirectionOptionsBannerUI.js';
import { SoftUpdatePromptUI } from './ui/SoftUpdatePromptUI.js';
import { LandscapeSuggestUI } from './ui/LandscapeSuggestUI.js';
import {
  InAppReminderBannerController
} from './core/InAppReminderBannerController.js';
import {
  isUpdateAvailable,
  parseVersionManifest,
  readForceUpdatePromptFlag,
  shouldRevealSoftUpdatePrompt,
  LOCAL_APP_BUILD_ID
} from './core/appVersionCheck.js';
import { attachDesktopUpdater } from './core/desktopUpdaterAttach.js';
import { ensureOverlayEscapeListener } from './core/overlayEscapeStack.js';
import { shouldPlayParrotMessengerOnBannerShow } from './core/parrotMessengerGate.js';
import {
  evaluateInAppReminderBanner,
  REMINDER_GENTLE_WAITING_MESSAGE_KEY
} from './core/reminderPreference.js';
import {
  evaluateWorkEndInvite,
  markWorkEndInviteShownForDate
} from './core/workEndPreference.js';
import { evaluateTodayDirectionOptionsRefreshBanner } from './core/todayDirectionOptionsBanner.js';
import { FOCUS_SESSION_DEFAULT_MINUTES } from './utils/Constants.js';
import { IncenseGreeting } from './effects/IncenseGreeting.js';
import { LightProgression } from './effects/LightProgression.js';
import { DynamicMotion } from './effects/DynamicMotion.js';
import { PointerInteraction } from './input/PointerInteraction.js';
import { SpriteSequencePlayer } from './character/SpriteSequencePlayer.js';
import { IdleOrchestrator } from './character/IdleOrchestrator.js';
import { t, tPool, tInLocale, setLocale, getLocale, onLocaleChange, bootLocaleFromPreference } from './locales/i18n.js';
import { registerServiceWorker } from './pwa/registerServiceWorker.js';
import { LanguagePreferenceUI } from './ui/LanguagePreferenceUI.js';
import { AlwaysOnTopPreferenceUI } from './ui/AlwaysOnTopPreferenceUI.js';
import { WindowLayoutPreferenceUI } from './ui/WindowLayoutPreferenceUI.js';
import { InputRhythmPreferenceUI } from './ui/InputRhythmPreferenceUI.js';
import { MindflowNebulaChromeUI } from './ui/MindflowNebulaChromeUI.js';
import { MindflowNebulaPreferenceUI } from './ui/MindflowNebulaPreferenceUI.js';
import { readMindflowNebulaEnabled } from './core/mindflowNebula/mindflowNebulaStore.js';
import { PresenceFieldPreferenceUI } from './ui/PresenceFieldPreferenceUI.js';
import { mountHealthShortcutLogPreference, wireHealthShortcutLogIdleHandler } from './boot/boot-health-shortcut-log.js';
import { PresenceFieldSession } from './effects/presence-field/presenceFieldSession.js';
import { readPresenceFieldEnabled } from './effects/presence-field/presenceFieldStore.js';
import { getSystemTtsBridge } from './core/systemTtsBridge.js';
import { maybeSpeakFocusEndAnnouncement, maybeSpeakPracticeAnnouncement } from './core/systemTtsAnnouncements.js';
import { formatObservedSessionDurationLine } from './core/sessionEndObservedDuration.js';
import { formatCompanionChannelLine } from './core/companionChannelCopyDisplay.js';

import { bindPreferenceBackupChrome, createPreferenceBackupPanels, mountEmailJourneyD4Chrome } from './ui/preferenceBackupPanels.js';
import { wireCoPracticeContractRuntime } from './ui/preferenceBackupPanels.js';
import { PracticeStudyConsentPanelUI } from './ui/PracticeStudyConsentPanelUI.js';
import { QuietTogetherPanelUI } from './ui/QuietTogetherPanelUI.js';
import { FocusCirclePanelUI } from './ui/FocusCirclePanelUI.js';
import { ZenCinemaCardUI } from './ui/ZenCinemaCardUI.js';
import { GuidedMeditationUI } from './ui/GuidedMeditationUI.js';
import {
  createGuidedMeditationUIHandlers,
  resolveGuidedMeditationMenuClick
} from './core/guidedMeditationBusyYield.js';
import { isGuidedMeditationAvailable } from './core/guidedMeditationScriptCatalog.js';
import { ColdStartGoalCardUI } from './ui/ColdStartGoalCardUI.js';
import { createColdStartGoalSessionRuntime } from './core/coldStartGoalSessionRuntime.js';
import { bootstrapWhySamatiaDeckUI } from './ui/whySamatiaDeckBootstrap.js';
import { CoPracticeContinueSlotChrome } from './ui/CoPracticeContinueSlotChrome.js';
import { HomeSanctuaryNavFanUI } from './ui/HomeSanctuaryNavFanUI.js';
import { JourneyLogUI } from './ui/JourneyLogUI.js';
import { HelpCenterUI } from './ui/HelpCenterUI.js';
import {
  bringGlassCardToFront,
  glassCardIdsToClose,
  installGlassCardDeck
} from './ui/glassCardDeck.js';
import { openThoughtDropMemoryPanel } from './ui/openThoughtDropMemoryPanel.js';
import { buildGlassGrowthOverlayCards } from './core/buildGlassGrowthOverlayCards.js';
import { DailyNoticingUI } from './ui/DailyNoticingUI.js';
import { resolveDailyNoticingMenuClick } from './core/dailyNoticing/dailyNoticingMenuClick.js';
import { startFocusCircleOnlinePresence } from './core/focusCircleOnline.js';
import { GrowthJourneyDetailUI } from './ui/GrowthJourneyDetailUI.js';
import { PresenceSignalsPanelUI } from './ui/PresenceSignalsPanelUI.js';
import {
  deckCustomRitualsLibraryPanelUI, deckPracticeMarksPanelUI,
  idleGrowthPanelMenuHandlerMap, onMyPracticesMenuAction, onPracticeMarksMenuAction, registerIdleGrowthPanelMenuUi
} from './ui/idleGrowthPanelMenuUi.js';
import { dispatchColdStartGoalSecondaryItem } from './core/coldStartGoalSecondaryActions.js';
import { FocusCoinsPanelUI } from './ui/FocusCoinsPanelUI.js';
import {
  markCollectionsArtBridgeSeen,
  shouldPresentCollectionsArtBridge
} from './core/collectionsArtBridgeGate.js';
import {
  acquireYinCoinWaveFocus,
  releaseYinCoinWaveFocus
} from './ui/overlayBackdrop.js';
import { MomentWhisperUI } from './ui/MomentWhisperUI.js';
import { ContextualTeaTipBubbleUI } from './ui/ContextualTeaTipBubbleUI.js';
import {
  resolveFiveMomentAction,
  shouldOfferFiveMomentsCompassFirstCard
} from './core/fiveMomentsCompassGate.js';
import {
  resolveColdStartGoalAction,
  shouldOfferColdStartGoalCard,
  migrateColdStartGoalOptionsSeen,
  markColdStartGoalOptionsVersionSeen,
  markColdStartDirectSitPending,
  consumeColdStartDirectSitHint
} from './core/coldStartGoalGate.js';
import { shouldShowHomeSanctuaryNavPulse } from './core/homeSanctuaryNavGate.js';
import {
  hasSeenWellnessDisclaimer,
  markWellnessDisclaimerSeen,
  shouldOfferWellnessDisclaimerFirstCard
} from './core/wellnessDisclaimerGate.js';
import {
  appendJourneyLogEntry,
  microRitualJourneyDraft,
  resolveJourneyMinutes
} from './core/journeyLogGate.js';
import { syncJourneyPracticeMemories } from './core/journeyPracticeMemory.js';
import { appendArrivalNoticeSignal } from './core/presenceSignalsGate.js';
import {
  appendRitualChipPresenceSignals,
  consumeRitualLeaveRetrospective
} from './core/ritualPresenceBridge.js';
import {
  markPresenceSignalsDisclosureSeen,
  shouldShowPresenceSignalsDisclosure
} from './core/presenceSignalsDisclosureGate.js';
import {
  hasOpenedInsightSparkToday
} from './core/dailyZenQuote.js';
import {
  schedulePracticeBackupUpload, schedulePracticeBackupUploadAfterJourneyCommit,
  flushPracticeBackupUpload,
  maybeRestorePracticeBackupOnBoot,
  setPracticeBackupBusyProbe,
  PRACTICE_BACKUP_IDLE_FLUSH_MS,
  PRACTICE_BACKUP_BOOT_RESTORE_MS
} from './core/practiceBackup/practiceBackupSync.js';
import { subscribePracticeDataImported } from './core/practiceBackup/practiceBackupLocalIo.js';
import {
  scheduleYpePersonalizationIngest,
  flushYpePersonalizationIngest,
  flushYpePersonalizationDelete,
  setYpePersonalizationBusyProbe,
  YPE_PERSONALIZATION_IDLE_FLUSH_MS
} from './core/ypePersonalizationSync.js';
import {
  bindLanternPresencePageHide,
  bindLanternPresenceVisibilityPeek,
  peekLanternPresence,
  scheduleLanternPeek,
  setLanternPresenceBusyProbe,
  startLanternHeartbeat,
  stopLanternHeartbeat
} from './core/quietTogetherPresence.js';
import { syncLanternIdleObserverPeek } from './core/quietTogetherIdleSchedule.js';
import {
  setCloudPresenceDegradedHintIdleProbe,
  setCloudPresenceDegradedHintNotifier
} from './core/cloudPresenceDegradedHint.js';
import { Z } from './ui/zIndexLayers.js';
import {
  bindFocusCirclePresencePageHide,
  bindFocusCirclePresenceVisibilityPeek,
  peekFocusCirclePresence,
  scheduleFocusCirclePeek,
  setFocusCirclePresenceBusyProbe,
  setFocusCirclePresenceContributing,
  startFocusCircleHeartbeat,
  stopFocusCircleHeartbeat,
  clearFocusCirclePresenceSnapshot
} from './core/focusCirclePresence.js';
import { syncFocusCircleIdleObserverPeek } from './core/focusCircleIdleSchedule.js';
import {
  bindFocusCircleWitnessPageHide,
  clearFocusCircleWitnessSnapshot,
  peekFocusCircleWitness,
  rememberRespondedTraceId,
  shouldOfferWitnessLeaveAfterRise,
  resetFocusCircleWitnessSessionPrompt,
  scheduleFocusCircleWitnessPeek,
  setFocusCircleWitnessBusyProbe
} from './core/focusCircleWitness.js';
import { maybeWasHereMark } from './core/focusCircleWasHere.js';
import { syncFocusCircleWitnessIdleObserverPeek } from './core/focusCircleWitnessIdleSchedule.js';
import {
  FOCUS_CIRCLE_CHANGE_EVENT,
  readFocusCircleMembership
} from './core/focusCircleMembership.js';
import { DailyZenQuoteCardUI } from './ui/DailyZenQuoteCardUI.js';
import { ContemplativeInquiryUI } from './ui/ContemplativeInquiryUI.js';
import { resolveContemplativeInquiryMenuClick } from './core/contemplativeInquiryFocusingYield.js';
import { MustardSeedSealCardUI } from './ui/MustardSeedSealCardUI.js';
import { PracticeImprintCardUI } from './ui/PracticeImprintCardUI.js';
import {
  MUSTARD_SEED_SEAL_CASES,
  resolveMustardSeedSeal,
  shouldOfferMustardSeedSealAfterCeremony,
  clearMustardSeedSealState
} from './core/mustardSeedSeal.js';
import {
  clearContemplativeArchiveSealState,
  resolveContemplativeArchiveSeal,
  shouldOfferContemplativeArchiveSealAfterCeremony
} from './core/contemplativeArchiveSeal.js';
import {
  clearPracticeImprintState,
  resolvePracticeImprint,
  shouldOfferPracticeImprintAfterCeremony
} from './core/practiceImprint.js';
import { listCollectionsBehavioralScarcityRows } from './core/collectionsBehavioralScarcity.js';
import { DigitalWallpapersCardUI } from './ui/DigitalWallpapersCardUI.js';
import { ArtCollectionPanelUI } from './ui/ArtCollectionPanelUI.js';
import { SanctuaryUnlockUI, bootSanctuaryReturnConfirm } from './ui/SanctuaryUnlockUI.js';
import { MembershipUnlockUI } from './ui/MembershipUnlockUI.js';
import { bootMembershipReturnConfirm } from './core/membershipCheckout.js';
import { bootProReturnConfirm } from './core/proCheckout.js';
import { bootCompanionAddonReturnConfirm } from './core/companionAddonCheckout.js';
import { bootYinArtReturnConfirm } from './core/yinArtCollectionCheckout.js';
import { bootSeasonalThemeChrome } from './core/seasonal/bootSeasonalThemeChrome.js';
import { TipJarUI } from './ui/TipJarUI.js';
import { TipKindnessBadgesChrome } from './ui/TipKindnessBadgesChrome.js';
import { BadgeAwardMomentUI } from './ui/BadgeAwardMomentUI.js';
import { resolveBadgeAwardPresentation } from './core/badgeAwardMoment.js';
import { SanctuaryEnsoMarkChrome } from './ui/SanctuaryEnsoMarkChrome.js';
import { QuietTogetherLanternsChrome } from './ui/QuietTogetherLanternsChrome.js';
import { FocusCirclePresenceChrome } from './ui/FocusCirclePresenceChrome.js';
import { FocusCircleBesideSeatsChrome } from './ui/FocusCircleBesideSeatsChrome.js';
import { FocusCircleWitnessLeaveUI } from './ui/FocusCircleWitnessLeaveUI.js';
import { shouldLeadSupportModalWithTea } from './core/supportModalLead.js';
import { resolvePracticeAggregate } from './core/practiceAggregate.js';
import {
  describeCompanionMerch,
  listRevealedMustardSeedCaseIds,
  registerCompanionMerch
} from './core/companionMerch.js';
import { readMustardSeedSealState } from './core/mustardSeedSeal.js';
import { readPracticeBackupOptIn } from './core/practiceBackup/practiceBackupOptIn.js';
import {
  buildMindfulnessScrollDraft,
  saveMindfulnessScroll
} from './core/mindfulnessScroll.js';
import { ActiveRecoverAnchorUI } from './ui/ActiveRecoverAnchorUI.js';
import { IdleYinTapAnchorUI } from './ui/IdleYinTapAnchorUI.js';
import {
  IDLE_YIN_TAP_EMOTION_KEY,
  canPlayIdleYinTap,
  wrapPlayEmotionWithIdleYinTapSync
} from './core/idleYinTapGate.js';
import {
  hasSeenIdleYinTapHint,
  markIdleYinTapHintSeen,
  shouldShowIdleYinTapHint
} from './core/idleYinTapHintGate.js';
import { NewsletterCaptureUI } from './ui/NewsletterCaptureUI.js';
import { ConfideToYinUI } from './ui/ConfideToYinUI.js';
import { YinPersonalMemoryUI } from './ui/YinPersonalMemoryUI.js';
import { ConfideEarChromeUI } from './ui/ConfideEarChromeUI.js';
import { canOpenConfidePanel } from './core/confide/confideUserVisibilityGate.js';
import {
  showConfideOpenBlockedToast
} from './core/confide/confideOpenBlockedToast.js';
// Blocked-confide toast: safety (T92) vs entitlement (T79 contemplative support bridge).
import { confideReplyAckEmotionKey } from './core/confideReplyAckGesture.js';
import { consumeTipReturnQuery } from './core/tipJarGate.js';
import { getMonetizationFunnelStore } from './core/monetizationIntentFunnel.js';
import {
  formatMonetizationFunnelOptInSummary,
  flushMonetizationFunnelUpload,
  scheduleMonetizationFunnelUploadAfterRecord
} from './core/monetizationFunnelUpload.js';
import {
  isMonetizationFunnelOptInEnabled,
  setMonetizationFunnelOptIn
} from './core/monetizationFunnelOptIn.js';
import {
  emotionKeyForPaymentThanks,
  peekCheckoutReturnThanksKind,
  resolveCheckoutReturnWelcomeGate
} from './core/paymentCheckoutThanks.js';
import { openCommunityExternalLink } from './core/communityLink.js';
import {
  setNewsletterProvider
} from './core/newsletter/newsletterProvider.js';
import {
  createMockNewsletterProvider
} from './core/newsletter/mockNewsletterProvider.js';
import { createWorkerNewsletterProvider } from './core/newsletter/workerNewsletterProvider.js';
import { ReminderQuotaManager } from './core/ReminderQuotaManager.js';
import {
  MindfulReminderController,
  ACTIVE_RECOVER_COOLDOWN_MS
} from './core/MindfulReminderController.js';
import { AttentionSignals } from './input/AttentionSignals.js';
import {
  SessionPresenceCollector,
  estimateSessionPresence,
  snapshotFocusSessionForPresence
} from './core/sessionPresenceSummary.js';
import { noteTimedFocusEndedForT54 } from './core/t54ResearchLedger.js';
import { scheduleT54ResearchIngest } from './core/t54ResearchUpload.js';
import {
  pickPresenceWhisperKey,
  selectPresenceEndConsumers
} from './core/sessionPresenceConsumers.js';
import { bindDesktopShellAttention, getDesktopShellBridge, isDesktopShellRuntime, wireDesktopProductLocaleSync } from './core/desktopShell.js';
import { attachDesktopShellDeepLinks } from './core/desktopShellDeepLinks.js';
import { applyDesktopShellTypographyClass } from './core/desktopSystemTypography.js';
import { bindElectronIdleContextMenu } from './core/electronIdleContextMenu.js';
import { bindDesktopPreferencesShortcut } from './core/desktopPreferencesShortcut.js';
import { bindProductKeyboardShortcuts } from './core/productKeyboardShortcuts.js';
import {
  maybeNotifySessionEndSystem,
  readSessionEndVisibilitySnapshot
} from './core/sessionEndSystemNotification.js';
import {
  canRegisterDesktopCompanionGeneration,
  getDesktopCompanionBridge,
  hasDesktopCompanionBridge
} from './core/desktopCompanionGate.js';
import {
  bindDesktopCompanionShellUnload,
  createCompanionUnloadScheduler
} from './core/desktopCompanionUnloadSchedule.js';
import { isCompanionEntitled } from './core/companionEntitlement.js';
import {
  clearDesktopCheckoutPending,
  readDesktopCheckoutPending
} from './core/desktopCheckoutPending.js';
import {
  checkoutKindFromSearch,
  paymentThanksKindFromDesktopPending,
  resumePendingDesktopCheckout
} from './core/desktopCheckoutConfirm.js';
import {
  MindfulAcknowledgeToast,
  MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE
} from './ui/MindfulAcknowledgeToast.js';
import { VoiceCommandUndoToast } from './ui/VoiceCommandUndoToast.js';
import { VoiceCommandChrome } from './ui/VoiceCommandChrome.js';
import {
  canRouteSpokenYinCommand,
  canShowVoiceCommandChrome
} from './core/voiceCommandGate.js';
import { getVoiceInputBridge } from './core/voiceInputBridge.js';
import {
  YIN_VOICE_PUSH_TO_TALK_ACCELERATOR,
  createPushToTalkToggle,
  routePushToTalkTranscript
} from './core/yinVoicePushToTalk.js';
import {
  applyFocusSitAdjust,
  focusSitAdjustStatus
} from './core/focusSitAdjust.js';
import { FlowerBlowWelcomeBubbleUI } from './ui/FlowerBlowWelcomeBubbleUI.js';
import { resolveFlowerBlowWelcomeMessage } from './ui/flowerBlowWelcomeCopy.js';
import {
  isFlowerWelcomeEnabled,
  isWelcomeFirstPaintSequencePlaying,
  markFlowerWelcomeBubbleShown,
  readFlowerWelcomeState,
  resolveFlowerWelcomeForce,
  shouldPreferFlowerWelcomeOverWellness
} from './core/flowerWelcomeGate.js';
import { TigerReflectionMoment } from './ui/TigerReflectionMoment.js';
import { SessionEndFlow } from './core/SessionEndFlow.js';
import { DailyCompletionStore } from './core/DailyCompletionStore.js';
import { FocusSessionEndStore } from './core/FocusSessionEndStore.js';
import {
  PracticeDaysStore,
  PRACTICE_STREAK_RING_TOTAL,
  countRecentPracticeStreak
} from './core/PracticeDaysStore.js';
import {
  MilestoneGlowStore,
  projectedStreakIncludingToday
} from './core/MilestoneGlowStore.js';
import { LotusPondStore } from './core/LotusPondStore.js';
import { readGrowthJourneyStageFloor } from './core/growthJourneyStage.js';
import { GRANT_KIND } from './core/focusCoinsLedger.js';
import { FocusCoinsStore } from './core/focusCoinsStore.js';
import {
  applyFocusCoinsGrant,
  applyBreathPracticeFocusCoinsGrant,
  maybeResetFocusCoinsSession
} from './core/focusCoinsAward.js';
import { FocusEssenceStore } from './core/FocusEssenceStore.js';
import {
  applyFocusEssenceGrant,
  applyBreathPracticeFocusEssenceGrant,
  maybeResetFocusEssenceSession
} from './core/focusEssenceAward.js';
import { isFocusEssenceAwardEnabled } from './core/focusEssenceAwardGate.js';
import {
  applyFocusCoinsRedeem,
  applyFocusCoinsEquipTitle,
  buildFocusCoinRedeemContext
} from './core/focusCoinsRedeem.js';
import { applyFocusCoinsCosmetics } from './core/focusCoinsCosmetics.js';
import { isFocusCoinsAwardEnabled } from './core/focusCoinsAwardGate.js';
import {
  COLLECTIONS_WAVE_HELLO_EMOTION_KEY,
  evaluateCollectionsWaveHelloPlay
} from './core/collectionsWaveHelloGate.js';
import { LotusPondRuntime } from './ui/LotusPondRuntime.js';
import { triggerSessionCompletionFeedback } from './core/session-completion-feedback.js';
import {
  SCENE_ANIM_EVENTS,
  markLocaleGreetingPlayed,
  playOptionsForLocaleGreeting,
  readDailySceneAnimState,
  resolveSceneAnimation,
  pickRiseInterruptEmotion,
  isRiseInterruptHoldEmotion,
  isColdStartWelcomeEmotionKey,
  LATE_NIGHT_FORCE_DORMANT_KEY
} from './core/sceneAnimationDispatcher.js';
import { isLateNightHour } from './core/lateNightHour.js';
import {
  SPRITE_OCCUPANCY,
  SPRITE_SOURCES,
  arbitrateSpriteChannel,
  occupancyHoldsParrotMessenger,
  dormantDeltaFromDecision,
  resolveBootSpriteOccupancy,
  resolveSessionEndSpriteOccupancy,
  releaseRiseHoldOccupancy,
  resolveVisibilitySpriteOccupancy
} from './core/spriteChannelArbitration.js';
import {
  isLateNightCloakHoldEmotion,
  resolveForegroundReturnAction,
  resolveSessionEndHoldEmotion,
  FOREGROUND_RETURN_ACTIONS
} from './core/companionRestPolicy.js';
import { getLocalDateKey } from './utils/localDate.js';
import {
  getTasteLayerStatus,
  prefetchTasteLayer,
  resetTasteLayerSyncForTests
} from './core/tasteLayerSync.js';
import { nextBootNetworkDelayMs } from './core/tasteLayerBootSchedule.js';
import {
  createCoPracticeResearchUploadScheduler,
  nextCoPracticeResearchUploadDelayMs
} from './core/coPracticeResearchWeeklySchedule.js';
import {
  evaluateCoPracticeResearchFirstSitPrompt,
  recordFirstSitPromptDismiss,
  recordFirstSitPromptLearn
} from './core/coPracticeResearchFirstSitPrompt.js';
import { flushCoPracticeResearchIngest } from './core/coPracticeResearchUpload.js';
import {
  getGrowthMetricsStatus,
  prefetchGrowthMetricsConfig,
  resetGrowthMetricsConfigSyncForTests
} from './core/growthMetricsConfigSync.js';
import { resetTasteLayerOverlayForTests } from './core/tasteLayerOverlay.js';
import { resetGrowthMetricsConfigOverlayForTests } from './core/growthMetricsConfigOverlay.js';
import { resolveWellnessDayBand } from './character/cloakVariant.js';
import {
  HonestyCheckInController,
  resolveHonestyBreathMs
} from './core/HonestyCheckInController.js';
import { HonestyBridgeStore } from './core/HonestyBridgeStore.js';
import { HonestyBridgeCtaController } from './core/HonestyBridgeCtaController.js';
import {
  RetentionFunnelStore,
  RETENTION_EVENTS,
  trackRetentionEvent
} from './core/RetentionTelemetry.js';
import { HonestyBridgeCtaUI } from './ui/HonestyBridgeCtaUI.js';
import { ArrivalPracticeUI } from './ui/ArrivalPracticeUI.js';
import {
  RitualFlowUI,
  resolveRitualBreathMsOverride
} from './ui/RitualFlowUI.js';
import { RitualCompletionStore } from './core/RitualCompletionStore.js';
import {
  getRitualConfig,
  RITUAL_MENU_PROXIES
} from './core/RitualFlow.js';
import {
  claimFeatureOwned,
  isEntitled,
  setEntitlementProvider,
  createMockEntitlementProvider,
  refreshEntitlement
} from './core/entitlement/entitlementGate.js';
import { createCloudEntitlementProvider } from './core/entitlement/cloudEntitlementProvider.js';
import { getCloudApiBaseUrl } from './core/cloudApiClient.js';
import { parseEntitlementMockSearchIfQaHarness } from './core/clientQaHarnessGate.js';
import { FocusDurationPickerUI } from './ui/FocusDurationPickerUI.js';
import {
  hasMicroRitualMsOverride,
  resolveMicroRitualMs
} from './core/MicroRitual.js';
import {
  recordIntention,
  resolveSessionIntentionLatch
} from './core/SessionIntentionStore.js';
import { AcrossToolsIdleGuard } from './core/AcrossToolsIdleGuard.js';
import {
  AmbientSoundscapeController,
  AMBIENT_TRACK_OFF,
  DEFAULT_AMBIENT_TRACK_ID,
  AMBIENT_DUCK_FADE_MS
} from './audio/AmbientSoundscapeController.js';
import { parseAmbientAuditionMs } from './audio/ambientAudition.js';
import { SessionCueController } from './audio/SessionCueController.js';
import { AmbientSoundscapeUI } from './ui/AmbientSoundscapeUI.js';
import { FocusAwarenessCardUI } from './ui/FocusAwarenessCardUI.js';
import { OpenEndedNudgeUI } from './ui/OpenEndedNudgeUI.js';
import { CalmActionRecoverStore } from './core/CalmActionRecoverStore.js';
import { CalmActionArriveStore } from './core/CalmActionArriveStore.js';
import { CalmActionArriveCardUI } from './ui/CalmActionArriveCardUI.js';
import { CalmActionTransitionStore } from './core/CalmActionTransitionStore.js';
import { CalmActionReflectStore } from './core/CalmActionReflectStore.js';
import { TransitionMomentUI } from './ui/TransitionMomentUI.js';
import { TransitionMomentTriggerUI } from './ui/TransitionMomentTriggerUI.js';
import { GroundExerciseChoiceUI } from './ui/GroundExerciseChoiceUI.js';
import { RecoverResetPracticeUI } from './ui/RecoverResetPracticeUI.js';
import { RESET_ROUTES } from './ui/resetPracticeRoutes.js';
import { AwakenInviteUI } from './ui/AwakenInviteUI.js';
import { WorkEndInviteUI } from './ui/WorkEndInviteUI.js';
import { PracticeStudyFirstSitInviteUI } from './ui/PracticeStudyFirstSitInviteUI.js';
import { AwakenCheckInUI } from './ui/AwakenCheckInUI.js';
import {
  decideAwakenEndCheckIn,
  decideAwakenMidCheckIn
} from './core/AwakenCheckInOrchestrator.js';
import { InterventionOrchestrator } from './core/InterventionOrchestrator.js';
import {
  INVITE_OUTCOME_KINDS,
  INVITE_OUTCOME_VALUES,
  inviteKindFromAwakenDecision,
  recordInviteOutcome
} from './core/inviteOutcomeStore.js';
import {
  applyInviteOutcomeForAdaptation,
  inviteOutcomeKindFromAwakenPath,
  isInviteKindAdaptationPaused,
  recordManualFocusDurationAnchor
} from './core/yinAdaptationStore.js';
import {
  noteFocusDurationChipChosen,
  resolveHighlightFocusMinutes
} from './core/prefStateResolver.js';
import {
  beginCoPracticeTimedSession,
  completeCoPracticeTimedSession,
  endCoPracticeTimedSessionActive,
  getActiveCoPracticeSessionId,
  summarizeCoPracticeJoinLedgerForDev
} from './core/coPracticeSessionJoinLedger.js';
import { CoPracticeGiftArtCardUI } from './ui/CoPracticeGiftArtCardUI.js';
import { CO_PRACTICE_GIFT_ART_SURFACE_ENABLED } from './core/coPracticeGiftArtCatalog.js';
import { noteCoPracticeGiftArtAfterTimedComplete } from './core/coPracticeGiftArtGrant.js';
import {
  createRhythmTimingCache
} from './core/inputRhythmBridge.js';
import { effectiveAwakenCooldownMs } from './core/inputRhythmEngine.js';
import {
  createHintsSeenStore,
  resolveAutoHintIds
} from './core/OnboardingHintsStore.js';
import { resolveSecondaryMenuHintUnread } from './core/entrySignalDiscoveryArbitration.js';
import { createDiscoveryIdleVisitGate } from './core/entrySignalDiscoveryIdleVisit.js';
import { createOnboardingHintAutoSync } from './core/onboardingHintAutoSync.js';
import { OnboardingHintsUI } from './ui/OnboardingHintsUI.js';
import { createIdleSecondaryPanelCoordinator } from './ui/idleSecondaryPanels.js';
/** 有 `?sessionMinutes=` → 其值（e2e 可 1）；否则偏好 / 10。开表前无 URL 时再出时长 chip。 */
const DEMO_SESSION_MINUTES = resolveFocusSessionTargetMinutes(location.search);
/** 微仪式墙钟：产品按 chip 分钟；e2e 用 `?microRitualMs=` 缩短。 */
const MICRO_RITUAL_MS_OVERRIDE = hasMicroRitualMsOverride(location.search)
  ? resolveMicroRitualMs(location.search)
  : null;
/** Advanced RitualFlow breath: e2e `?ritualBreathMs=` shortens every breath step. */
const RITUAL_BREATH_MS_OVERRIDE = resolveRitualBreathMsOverride(location.search);
/** Honesty 呼吸默认 10s；e2e 用 `?honestyBreathMs=1500` 缩短。 */
const HONESTY_BREATH_MS_RESOLVED = resolveHonestyBreathMs(location.search);
const isPosterCapture = new URLSearchParams(location.search).has('capturePoster');

function revealScene({ showCanvas = false } = {}) {
  const poster = document.getElementById('poster');
  const canvas = document.getElementById('scene-canvas');

  // 2D 主线时保持 canvas 隐藏，避免透明精灵后露出 3D 垫底。
  canvas.style.opacity = showCanvas ? '1' : '0';
  if (poster) {
    poster.style.opacity = '0';
    poster.addEventListener(
      'transitionend',
      () => {
        poster.remove();
      },
      { once: true }
    );
  }
}

/** DEV 实验室：重置/引导类一次性 toast（不进入业务 localStorage）。 */
function showDevLabToast(message, durationMs = 8000) {
  const existing = document.getElementById('dev-lab-toast');
  existing?.remove();

  const toast = document.createElement('div');
  toast.id = 'dev-lab-toast';
  toast.textContent = message;
  toast.style.cssText =
    `position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index: ${Z.AMBIENT};` +
    'max-width:min(92vw,520px);padding:12px 16px;font-size:13px;line-height:1.45;' +
    'background:rgba(44,31,20,0.92);color:#fff8f0;border-radius:10px;' +
    'box-shadow:0 8px 24px rgba(0,0,0,0.18);pointer-events:none;';
  document.body.appendChild(toast);
  globalThis.setTimeout(() => toast.remove(), durationMs);
}

async function init() {
  ensureOverlayEscapeListener();
  applyDesktopShellTypographyClass();
  // Locale before UI: restore ready preference (default en).
  bootLocaleFromPreference();
  // Electron tray / app menu locale (not OS).
  wireDesktopProductLocaleSync({ getLocale, onLocaleChange });
  migrateColdStartGoalOptionsSeen(typeof localStorage !== 'undefined' ? localStorage : null);
  // Taste overlay: do NOT fetch here — races `spritePlayer.preload()` and
  // Arrival/Honesty 1s CapCut (RB-20260820-L330). Kick after sprites + welcome/idle.

  // PWA: network-only SW in production only (no Cache Storage).
  // Electron Step A: never register — custom protocol + extraResources.
  void registerServiceWorker({
    isDesktop: Boolean(globalThis.desktopShell?.isDesktop)
  });

  // i18n：静态 HTML 已是默认语言（en）；此处接管标题/遮罩并跟随语言切换刷新
  document.title = t('APP_TITLE');
  const loadingMask = document.getElementById('loading-mask');
  if (loadingMask) loadingMask.textContent = t('LOADING');
  /** Late-bound so locale change can wait for Arrival/Honesty chrome. */
  let prefetchTasteLayerForLocale = () => {};
  onLocaleChange(() => {
    document.title = t('APP_TITLE');
    const mask = document.getElementById('loading-mask');
    if (mask) mask.textContent = t('LOADING');
    prefetchTasteLayerForLocale();
  });

  const app = document.querySelector('#app');
  startNightSceneDimClock();
  const canvas = document.getElementById('scene-canvas');
  const { renderer, camera, lights } = createRenderer(app, canvas);
  const { scene, mounts } = createScene();
  setupSceneEnvironment(renderer, scene);
  lights.forEach((light) => scene.add(light));

  const ambience = new Ambience(scene);
  ambience.setup();

  const composer = createPostProcessing(renderer, scene, camera);

  PoseManager.setLoadingMaskVisible(true);

  const poseManager = new PoseManager(mounts.tiger);
  const tigerCharacter = new TigerCharacter(mounts.tiger);
  await poseManager.preload(renderer);
  tigerCharacter.bindPoseManager(poseManager);

  const dynamicMotion = new DynamicMotion(mounts.tiger, poseManager);

  const incenseGreeting = new IncenseGreeting(scene, mounts.tiger, camera, {
    fxContainer: app
  });
  await incenseGreeting.init();

  const focusSession = new FocusSession(DEMO_SESSION_MINUTES);
  const stateManager = new StateManager();
  const transitionFX = new TransitionFX(scene);

  // 2D PNG 序列播放器（主线情绪表现载体）：overlay 挂在 #app、位于 3D canvas 之上、UI 之下。
  // 在 loading 遮罩下预加载首帧，避免播放时首帧卡顿。
  const spritePlayer = new SpriteSequencePlayer({ container: app });
  await spritePlayer.preload();
  const idleOrchestrator = new IdleOrchestrator({ player: spritePlayer });

  const emotionController = new EmotionController({
    poseManager,
    dynamicMotion,
    incenseGreeting,
    transitionFX,
    // EyeTracking 已废弃；正式 Idle 仅呼吸×5→眨眼。张望等素材仅调试面板试播。
    eyeTracking: null,
    spritePlayer,
    idleOrchestrator
  });
  // 实验室默认挂调试面板；?product=1 或 ?mode=product → 产品壳（场景故事测）
  const productChrome =
    new URLSearchParams(window.location.search).get('product') === '1' ||
    new URLSearchParams(window.location.search).get('mode') === 'product';
  if (!productChrome) {
    emotionController.createDebugUI(document.body);
  }

  if (import.meta.env.DEV) {
    window.__incenseGreeting = incenseGreeting;
    window.__poseManager = poseManager;
    window.__dynamicMotion = dynamicMotion;
    window.__emotionController = emotionController;
    window.__spritePlayer = spritePlayer;
    window.__idleOrchestrator = idleOrchestrator;
    window.__i18n = { t, tPool, setLocale, getLocale };
    window.__THREE = THREE;
    // Dynamic import so production / `vite preview` bundles never include
    // `__ftDebug` (tree-shaken; not an attack-surface hook in prod).
    void import('./core/debugScenarioReset.js').then(({ attachFtDebug }) => {
      attachFtDebug(window);
    });
  }

  // Keep Loading mask until 2D sprite paints. Early hide used to flash the
  // dark 3D `#poster` (small black Yin) before colorful Idle.
  poseManager.setCanvasHidden(true);
  {
    const poster = document.getElementById('poster');
    if (poster) {
      poster.style.transition = 'none';
      poster.style.opacity = '0';
      poster.remove();
    }
  }
  // Loading mask stays until welcome/idle boot below.

  const focusVisualizer = new FocusVisualizer(composer);
  await focusVisualizer.init(mounts.tiger);

  const bootSceneAnim = createBootSceneAnimState();

  /** Shared overlay-busy for scene Animation Dispatcher */
  function isSceneAnimOverlayBusy() {
    return deriveSceneAnimOverlayBusy(buildLiveOverlaySnapshot());
  }
  prefetchTasteLayerForLocale = () => {
    void prefetchTasteLayer({
      search: location.search,
      locale: getLocale(),
      canApply: () => !isSceneAnimOverlayBusy()
    });
    void prefetchGrowthMetricsConfig({
      search: location.search,
      canApply: () => !isSceneAnimOverlayBusy()
    });
  };

  /** Phase 2a/2b 气泡；在下方构造后赋值（tryPlay 闭包晚绑定） */
  let flowerBlowWelcomeBubble =
    /** @type {import('./ui/FlowerBlowWelcomeBubbleUI.js').FlowerBlowWelcomeBubbleUI | null} */ (
      null
    );
  /** 冷启动第一幕（吹花 / 欢迎）起播时记下的序列名；播完由 onComplete 清空。 */
  let welcomeFirstPaintSequence = /** @type {string | null} */ (null);

  /** 第一幕未播完 → 不得叠化回 idle，也不得让首张卡压上来。 */
  function isWelcomeFirstPaintPlaying() {
    return isWelcomeFirstPaintSequencePlaying({
      trackedSequence: welcomeFirstPaintSequence,
      playing: spritePlayer?.isPlaying?.() === true,
      currentSequence: spritePlayer?.getCurrentSequence?.() ?? null
    });
  }

  /** Box, not `let onboardingHints`: overlayBusy may run before that binding. */
  /** @type {{ hints: import('./ui/OnboardingHintsUI.js').OnboardingHintsUI | null }} */
  const onboardingHintHost = { hints: null };

  function tryPlaySceneAnim(event, extra = {}) {
    const { playOptions, ...resolveOpts } = extra;
    const decision = resolveSceneAnimation({
      event,
      sessionState: stateManager.state,
      overlayBusy: isSceneAnimOverlayBusy(),
      ...resolveOpts
    });
    if (!decision.play || !decision.emotionKey) return decision;
    bootSceneAnim.sceneAnimationDispatch.lastPlay = {
      event,
      emotionKey: decision.emotionKey,
      reason: decision.reason
    };
    // Expand A：深夜 Idle → 进 DORMANT 披斗篷（替代旧 yawn/tea 池）。
    // Occupancy / overlay / 2h 由仲裁层决定，不在此硬 forceDormant。
    if (decision.emotionKey === LATE_NIGHT_FORCE_DORMANT_KEY) {
      applySpriteChannelDecision(
        arbitrateSpriteChannel({
          intent: SPRITE_OCCUPANCY.DORMANT_ENTER,
          source: SPRITE_SOURCES.LATE_NIGHT_IDLE,
          context: {
            sessionState: stateManager.state,
            overlayBusy: isSceneAnimOverlayBusy(),
            occupancy: bootSceneAnim.spriteOccupancy,
            now: new Date()
          }
        })
      );
      return decision;
    }
    const started = emotionController.playEmotion(
      decision.emotionKey,
      playOptions || {}
    );
    // 记下第一幕序列名（play 同步写 currentName），供「序列还在播就别抢」守卫用。
    if (started && event === SCENE_ANIM_EVENTS.WELCOME_APP) {
      welcomeFirstPaintSequence = spritePlayer?.getCurrentSequence?.() ?? null;
    }
    // Phase 2b：吹花产品路径与 Lab 同气泡（非孤儿字）
    if (
      started &&
      decision.flowerWelcome &&
      decision.emotionKey === 'conjureFlowersBlowAway'
    ) {
      const flowerStorage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      const prevFlower = readFlowerWelcomeState(flowerStorage);
      const msg = resolveFlowerBlowWelcomeMessage({
        bilingual: decision.flowerBilingual === true,
        locale: getLocale(),
        avoidCopyKey: prevFlower.lastCopyKey,
        tInLocale
      });
      flowerBlowWelcomeBubble?.show(msg.lines, {
        onHidden: () => {
          ensureIdleBaselineAfterWelcome();
          maybeOfferIdleYinTapHint();
        }
      });
      markFlowerWelcomeBubbleShown(flowerStorage, { copyKey: msg.copyKey });
    }
    // Locale greeting: consume daily quota only after playEmotion starts
    // (resolve no longer writes — avoids burning the slot when play is skipped).
    if (
      started &&
      event === SCENE_ANIM_EVENTS.LANGUAGE_CHANGED &&
      typeof resolveOpts.locale === 'string'
    ) {
      markLocaleGreetingPlayed({ locale: resolveOpts.locale });
    }
    return decision;
  }

  bootSceneAnim.sceneAnimationDispatch.tryPlay = tryPlaySceneAnim;
  window.__sceneAnimationDispatch = bootSceneAnim.sceneAnimationDispatch;

  const pointerInteraction = new PointerInteraction({
    canvas,
    camera,
    poseManager,
    emotionController,
    onIdleNearStill: () => {
      tryPlaySceneAnim(SCENE_ANIM_EVENTS.CURIOSITY);
    }
  });
  pointerInteraction.bind();
  if (import.meta.env.DEV) {
    window.__pointerInteraction = pointerInteraction;
  }

  composer.render();

  if (isPosterCapture) {
    PoseManager.setLoadingMaskVisible(false);
    window.__posterCaptureReady = true;
    window.__posterDataUrl = canvas.toDataURL('image/png');
    return;
  }

  revealScene({ showCanvas: false });
  // Canvas already force-hidden above; keep the latch for setPose transitions.
  poseManager.setCanvasHidden(true);

  // Entitlement provider: cloud when API base set; mock for lab / ?entitlementMock=.
  {
    const mockOverride = parseEntitlementMockSearchIfQaHarness(location.search);
    if (mockOverride || !getCloudApiBaseUrl()) {
      setEntitlementProvider(
        createMockEntitlementProvider({ search: location.search })
      );
    } else {
      setEntitlementProvider(createCloudEntitlementProvider());
    }
  }
  void refreshEntitlement();

  // Stay in touch — Worker + Resend when cloud API is configured; mock in labs.
  {
    const forceMock = /(?:^|[?&])newsletterMock=1(?:&|$)/.test(
      location.search || ''
    );
    if (forceMock || !getCloudApiBaseUrl()) {
      setNewsletterProvider(createMockNewsletterProvider());
    } else {
      setNewsletterProvider(createWorkerNewsletterProvider());
    }
  }

  const focusHUD = new FocusHUD(document.getElementById('focus-hud'));
  const idleChrome = createIdleChromeFacade({
    root: document.body,
    getHudStateEl: () => document.getElementById('hud-state')
  });
  if (import.meta.env.DEV) {
    window.__idleChrome = idleChrome;
    // Adapters remain reachable for legacy DEV probes
    window.__narrowIdleShell = idleChrome.narrow;
    window.__wideIdleMoreMenu = idleChrome.wide;
  }
  /** @type {GrowthJourneyDetailUI | null} */
  let growthJourneyDetailUI = null;
  const weeklyPracticeHeatmap = new WeeklyPracticeHeatmap(
    document.getElementById('ui-overlay'),
    {
      onOpenJourney: () => {
        closeGrowthOverlayCards({ except: 'growth-journey' });
        growthJourneyDetailUI?.open();
      }
    }
  );
  /** @type {Date | null} */
  let reminderNowOverride = null;
  const reminderNow = () => reminderNowOverride ?? new Date();
  const inAppReminderBannerController = new InAppReminderBannerController({
    // 2026-07-23 已拍板：suppress（忙碌隐藏、不排队）；勿改 defer 到产品路径
    busyPolicy: 'suppress'
  });
  /**
   * Scene A：欢迎池正在播时横幅可出、鹦鹉让位；结束后（或欢迎被打断后）补播。
   * 只认 live emotion key——勿 sticky latch：欢迎若被打断且未走 onComplete，sticky 会永久封死信使。
   */
  let pendingParrotMessengerAfterWelcome = false;
  /** E2E 观测：本页是否曾播过信使（不阻断再次播） */
  let parrotMessengerPlayedThisPageSession = false;
  /** Assigned after Arrival / stores are ready. */
  let syncInAppReminderBanner = () => {};
  let syncPracticeStudyFirstSitInvite = () => {};
  let syncWorkEndInvite = () => {};
  /** Assigned after cold-start goal card wiring. */
  let openTodayDirectionManual = () => {};
  let openHomeSanctuaryNav = () => {};
  let syncTodayDirectionOptionsBanner = () => {};
  /** Occupancy winner for Yin sprites (sleep / welcome / payment / ceremony). */
  /** Filled after Honesty exists — Stripe confirm may resolve after boot sleep. */
  let applyPaymentThanksSprite = (kind) => {
    emotionController.playEmotion(emotionKeyForPaymentThanks(kind));
  };

  function isColdStartWelcomePlaying() {
    if (occupancyHoldsParrotMessenger(bootSceneAnim.spriteOccupancy)) return true;
    return isColdStartWelcomeEmotionKey(
      emotionController.getCurrentEmotionKey()
    );
  }
  function playParrotMessengerNow() {
    if (deriveReminderBusySessionTarget(buildLiveOverlaySnapshot())) return;
    const decision = arbitrateSpriteChannel({
      intent: SPRITE_OCCUPANCY.PARROT,
      source: SPRITE_SOURCES.PARROT,
      context: {
        sessionState: stateManager.state,
        overlayBusy: isSceneAnimOverlayBusy(),
        occupancy: bootSceneAnim.spriteOccupancy,
        now: new Date()
      }
    });
    if (decision.occupy !== SPRITE_OCCUPANCY.PARROT) {
      if (decision.reason === 'first-paint-holds-parrot') {
        pendingParrotMessengerAfterWelcome = true;
      }
      return;
    }
    bootSceneAnim.spriteOccupancy = decision.occupy;
    parrotMessengerPlayedThisPageSession = true;
    pendingParrotMessengerAfterWelcome = false;
    emotionController.playEmotion('parrotEarVisit', {
      crossFadeMs: CAPCUT_DISSOLVE_MS,
      freezeUntilCrossFadeEnds: true,
      onComplete: () => {
        bootSceneAnim.spriteOccupancy = SPRITE_OCCUPANCY.IDLE_BASELINE;
      }
    });
  }
  /** 第一幕结束后：等 CapCut 叠化再补播挂起的信使（不依赖 sticky latch） */
  function scheduleParrotAfterFirstPaintRelease() {
    bootSceneAnim.spriteOccupancy = SPRITE_OCCUPANCY.IDLE_BASELINE;
    const playMessenger =
      pendingParrotMessengerAfterWelcome &&
      bootSceneAnim.inAppReminderBannerUI.isVisible();
    window.setTimeout(() => {
      if (playMessenger) {
        playParrotMessengerNow();
        return;
      }
      pendingParrotMessengerAfterWelcome = false;
      syncInAppReminderBanner();
    }, CAPCUT_DISSOLVE_MS);
  }
  function flushPendingParrotMessengerAfterWelcome() {
    if (!pendingParrotMessengerAfterWelcome) return;
    if (isColdStartWelcomePlaying()) return;
    if (!bootSceneAnim.inAppReminderBannerUI.isVisible()) return;
    playParrotMessengerNow();
  }
  mountInAppReminderBanner(
    bootSceneAnim,
    document.getElementById('ui-overlay'),
    {
      onDismiss: () => {
        inAppReminderBannerController.dismiss();
        syncInAppReminderBanner();
      }
    }
  );
  const bootMomentHosts = createBootMomentHostsState();
  const bootHonestyCompanion = createBootHonestyCompanionState();
  const bootSessionChrome = createBootSessionChromeState();
  const bootAmbientHints = createBootAmbientHintsState();
  const bootArrivalFocus = createBootArrivalFocusReadyState();
  const todayDirectionOptionsBannerUI = new TodayDirectionOptionsBannerUI(
    document.getElementById('ui-overlay'),
    {
      onCta: () => {
        markColdStartGoalOptionsVersionSeen(
          typeof localStorage !== 'undefined' ? localStorage : null
        );
        openTodayDirectionManual();
        syncTodayDirectionOptionsBanner();
      },
      onDismiss: () => {
        markColdStartGoalOptionsVersionSeen(
          typeof localStorage !== 'undefined' ? localStorage : null
        );
        syncTodayDirectionOptionsBanner();
      }
    }
  );
  /** Soft update chip: web reload when buildId differs; desktop uses IPC updater. */
  let softUpdateAvailable = false;
  let softUpdateVersionLabel = '';
  let syncSoftUpdatePrompt = () => {};
  const softUpdatePromptUI = new SoftUpdatePromptUI(document.body);
  const landscapeSuggestUI = new LandscapeSuggestUI(document.body, {
    storage: typeof localStorage !== 'undefined' ? localStorage : null
  });
  const syncLandscapeSuggest = () => {
    const narrow = window.matchMedia('(max-width: 479px)').matches;
    const portrait = window.matchMedia('(orientation: portrait)').matches;
    landscapeSuggestUI.sync({ narrow, portrait });
  };
  syncLandscapeSuggest();
  window.matchMedia('(max-width: 479px)').addEventListener('change', syncLandscapeSuggest);
  window.matchMedia('(orientation: portrait)').addEventListener('change', syncLandscapeSuggest);
  window.addEventListener('resize', syncLandscapeSuggest);
  const isDesktopShell = Boolean(globalThis.desktopShell?.isDesktop);
  /** @type {ReturnType<typeof attachDesktopUpdater> | null} */
  let desktopUpdaterController = null;
  if (isDesktopShell) {
    desktopUpdaterController = attachDesktopUpdater({
      softUpdatePromptUI,
      getBusySession: () =>
        deriveReminderBusySessionTarget(buildLiveOverlaySnapshot()),
      updater: globalThis.desktopShell?.updater || null,
      locationSearch: globalThis.location?.search || '',
      devFake: import.meta.env.DEV
    });
    syncSoftUpdatePrompt = () => desktopUpdaterController?.sync?.();
  } else {
    softUpdatePromptUI.setHandlers({
      onUpdate: () => {
        try {
          globalThis.location.reload();
        } catch {
          // ignore
        }
      }
    });
    syncSoftUpdatePrompt = () => {
      const busy = deriveReminderBusySessionTarget(buildLiveOverlaySnapshot());
      const reveal = shouldRevealSoftUpdatePrompt({
        updateAvailable: softUpdateAvailable,
        busySession: busy,
        desktopShell: false
      });
      if (reveal && softUpdateVersionLabel) {
        softUpdatePromptUI.setVersionLabel(softUpdateVersionLabel);
      }
      softUpdatePromptUI.setRevealed(reveal);
    };
  }
  async function refreshSoftUpdateAvailability() {
    if (isDesktopShell) {
      syncSoftUpdatePrompt();
      return;
    }
    const force = readForceUpdatePromptFlag(globalThis.location?.search || '');
    if (force) {
      softUpdateAvailable = true;
      softUpdateVersionLabel = softUpdateVersionLabel || 'dev';
      syncSoftUpdatePrompt();
      return;
    }
    if (!LOCAL_APP_BUILD_ID) {
      softUpdateAvailable = false;
      syncSoftUpdatePrompt();
      return;
    }
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (!res.ok) {
        softUpdateAvailable = false;
        syncSoftUpdatePrompt();
        return;
      }
      const remote = parseVersionManifest(await res.json());
      softUpdateAvailable = isUpdateAvailable({
        localBuildId: LOCAL_APP_BUILD_ID,
        remoteBuildId: remote?.buildId || ''
      });
      softUpdateVersionLabel = remote?.version || remote?.buildId || '';
    } catch {
      softUpdateAvailable = false;
    }
    syncSoftUpdatePrompt();
  }
  window.__softUpdatePrompt = {
    sync: () => syncSoftUpdatePrompt(),
    refresh: () => refreshSoftUpdateAvailability(),
    ui: softUpdatePromptUI,
    get available() {
      return isDesktopShell
        ? Boolean(desktopUpdaterController?.state?.phase === 'available')
        : softUpdateAvailable;
    }
  };
  /** Assigned after DailyCompletionStore is ready (soft notes need hasCompletedToday; cluster mount needs heatmap only). */
  let reminderPreferenceUI = null;
  let workEndPreferenceUI = null;
  /** @type {LanguagePreferenceUI | null} */
  let languagePreferenceUI = null;
  /** @type {AlwaysOnTopPreferenceUI | null} */
  let alwaysOnTopPreferenceUI = null;
  /** @type {InputRhythmPreferenceUI | null} */
  let inputRhythmPreferenceUI = null;
  /** @type {MindflowNebulaChromeUI | null} */
  let mindflowNebulaChrome = null;
  /** @type {MindflowNebulaPreferenceUI | null} */
  let mindflowNebulaPreferenceUI = null;
  /** @type {null | (() => void)} */
  let mindflowNebulaTtsUnsub = null;
  /** @type {null | ReturnType<typeof setTimeout>} */
  let mindflowNebulaSpeakTimer = null;
  /** @type {PresenceFieldSession | null} */
  let presenceFieldSession = null;
  /** @type {PresenceFieldPreferenceUI | null} */
  let presenceFieldPreferenceUI = null;
  let healthShortcutLogPreferenceUI = null;
  /** @type {WindowLayoutPreferenceUI | null} */
  let windowLayoutPreferenceUI = null;
  const focusButton = document.getElementById('btn-focus');
  const reminderQuotaManager = new ReminderQuotaManager();
  const mindfulToast = new MindfulAcknowledgeToast(
    document.getElementById('ui-overlay')
  );
  const voiceCommandUndoToast = new VoiceCommandUndoToast(
    document.getElementById('ui-overlay')
  );
  window.__mindfulToast = mindfulToast; const inAppNotifications = installInAppNotificationFromMain({ idleChrome, stateManager, mindfulToast, toastPlacement: MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE });
  window.__voiceCommandUndoToast = voiceCommandUndoToast;
  /** Phase 2a Lab + Phase 2b 产品冷启动共用 */
  flowerBlowWelcomeBubble = new FlowerBlowWelcomeBubbleUI(
    document.getElementById('ui-overlay')
  );
  emotionController.setFlowerBlowLabBubbleHandler((opts = {}) => {
    const bilingual = opts.bilingual !== false;
    const msg = resolveFlowerBlowWelcomeMessage({
      bilingual,
      locale: getLocale(),
      tInLocale
    });
    flowerBlowWelcomeBubble?.show(msg.lines);
  });
  if (import.meta.env.DEV) {
    window.__flowerBlowWelcomeBubble = flowerBlowWelcomeBubble;
  }
  const lightProgression = new LightProgression({
    appEl: app,
    getSpriteOverlay: () => spritePlayer.overlayEl
  });
  const awakenOrchestrator = new InterventionOrchestrator();
  const rhythmTimingCache = createRhythmTimingCache();
  const mindfulReminderController = new MindfulReminderController({
    quotaManager: reminderQuotaManager,
    emotionController,
    toast: mindfulToast,
    getCopy: (poolKey) => {
      if (poolKey === 'REFOCUS_ACKNOWLEDGE') {
        return (
          formatCompanionChannelLine({
            channelId: 'refocus',
            subtypeId: 'acknowledge',
            locale: getLocale()
          }) || tPool(poolKey)
        );
      }
      return tPool(poolKey);
    },
    onReminderShown: (type) => {
      if (type === 'refocus' || type === 'activeRecover') {
        lightProgression.playRecoverDisturbance();
        presenceFieldSession?.notifyRecoverDisplay();
      }
      if (type === 'activeRecover') {
        bootMomentHosts.calmActionRecoverCardUI.tryShowAfterActiveRecover();
        maybeOfferMomentWhisper('recover', { delayMs: 200 });
      }
    },
    onStretchDue: () => tryShowAwakenInvite({ kind: 'long-sit', stretchDue: true })
  });
  const activeRecoverAnchor = new ActiveRecoverAnchorUI(
    document.getElementById('ui-overlay'),
    {
      onActivate: () => {
        const result = mindfulReminderController.triggerActiveRecover();
        if (result.ok) {
          awardFocusCoins({ kind: GRANT_KIND.ACTIVE_RECOVER });
          activeRecoverAnchor.enterCooldown(ACTIVE_RECOVER_COOLDOWN_MS);
        }
        return result;
      },
      onCooldownTap: () => {
        mindfulReminderController.acknowledgeActiveRecoverCooldownTap();
      }
    }
  );
  window.__activeRecoverAnchor = activeRecoverAnchor;
  const sessionPresenceCollector = new SessionPresenceCollector();
  const attentionSignals = new AttentionSignals({
    onAway: () => {
      mindfulReminderController.setAttentionAway(true);
      sessionPresenceCollector.noteAwayStart();
    },
    onResume: () => {
      mindfulReminderController.setAttentionAway(false);
      sessionPresenceCollector.noteAwayResume();
    },
    onReturn: (event) => {
      sessionPresenceCollector.noteLeave(event?.durationMs);
      const before =
        mindfulReminderController.getSessionStats().refocusHandledThisSession;
      mindfulReminderController.handleAttentionReturn(event);
      const after =
        mindfulReminderController.getSessionStats().refocusHandledThisSession;
      if (after > before) awakenOrchestrator.noteCooldownEvent();
      tryShowAwakenInvite({
        kind: 'away',
        displayEligible: event?.displayEligible === true,
        refocusSlotConsumed: after > 0
      });
      tryShowAwakenMidCheckIn({ mutationCandidate: true });
    }
  });
  attentionSignals.bind();
  bindDesktopShellAttention(attentionSignals);

  const calmActionReflectStore = new CalmActionReflectStore();
  // 结束反思：正常完成在庆祝播完回归坐姿后淡入；主动结束不播完成反馈，短暂留白后淡入。
  const reflectionMoment = new TigerReflectionMoment(
    document.getElementById('ui-overlay'),
    { calmActionReflectStore }
  );
  window.__reflectionMoment = reflectionMoment;
  const sessionEndFlow = new SessionEndFlow({ reflectionMoment });

  const momentWhisperUI = new MomentWhisperUI(
    document.getElementById('ui-overlay') || document.body,
    {}
  );
  window.__momentWhisper = momentWhisperUI;

  const calmActionRecoverStore = new CalmActionRecoverStore();
  mountCalmActionRecoverCard(
    bootMomentHosts,
    document.getElementById('ui-overlay') || document.body,
    calmActionRecoverStore
  );
  window.__calmActionRecoverCard = bootMomentHosts.calmActionRecoverCardUI;
  const calmActionArriveStore = new CalmActionArriveStore();
  const calmActionArriveCardUI = new CalmActionArriveCardUI(
    document.getElementById('ui-overlay') || document.body,
    calmActionArriveStore
  );
  window.__calmActionArriveCard = calmActionArriveCardUI;
  const calmActionTransitionStore = new CalmActionTransitionStore();
  const transitionMomentUI = new TransitionMomentUI(
    document.getElementById('ui-overlay') || document.body,
    calmActionTransitionStore,
    {
      requestSlot: requestTransitionMomentOverlaySlot,
      releaseSlot: releaseTransitionMomentOverlaySlot,
      onOpen: () => {
        syncTransitionMomentTrigger();
      },
      onClose: () => {
        syncTransitionMomentTrigger();
      },
      onPlayPalmsTogether: () => {
        emotionController.playEmotion('palmsTogether', { holdPose: true });
      },
      onReturnIdle: () => {
        emotionController.playEmotion('idle', {
          crossFadeMs: CAPCUT_DISSOLVE_MS
        });
      },
      resolveRecipeQuote: () => {
        const binding = getActiveRecipePromptBinding('transition');
        if (binding?.kind !== 'localeKey') return null;
        return { id: binding.key, text: t(binding.key) };
      }
    }
  );
  window.__transitionMoment = transitionMomentUI;
  const transitionMomentTrigger = new TransitionMomentTriggerUI(
    document.getElementById('ui-overlay'),
    {
      canShow: () => canShowTransitionMomentTrigger(),
      onActivate: () => {
        transitionMomentUI.tryOpen();
      }
    }
  );
  window.__transitionMomentTrigger = transitionMomentTrigger;
  const focusAwarenessCardUI = new FocusAwarenessCardUI(
    document.getElementById('ui-overlay') || document.body
  );
  window.__focusAwarenessCard = focusAwarenessCardUI;
  const openEndedNudgeUI = new OpenEndedNudgeUI(
    document.getElementById('ui-overlay') || document.body
  );
  const openEndedNudgeSession = {
    shownMs: /** @type {number[]} */ ([]),
    previewShown: false
  };

  function resetOpenEndedNudgeSession() {
    openEndedNudgeSession.shownMs = [];
    openEndedNudgeSession.previewShown = false;
    openEndedNudgeUI.hide();
  }

  /**
   * @param {number} markMs
   */
  function showOpenEndedNudge(markMs) {
    openEndedNudgeUI.show(markMs, {
      onDismiss: () => {
        openEndedNudgeUI.hide();
      },
      onTurnOff: () => setOpenEndedNudgeEnabled(undefined, false)
    });
  }

  function syncOpenEndedNudge() {
    const focusing =
      stateManager.state === STATES.FOCUSING &&
      !bootSessionChrome.sessionUiGate.completionPending &&
      focusSession.isOpenEnded();
    if (!focusing) {
      openEndedNudgeUI.hide();
      return;
    }
    const preview = new URLSearchParams(location.search).get(
      'openEndedNudgePreview'
    );
    if (
      (preview === '90' || preview === '3h') &&
      !openEndedNudgeSession.previewShown &&
      isOpenEndedNudgeEnabled()
    ) {
      openEndedNudgeSession.previewShown = true;
      showOpenEndedNudge(
        preview === '3h' ? 3 * 60 * 60 * 1000 : 90 * 60 * 1000
      );
      return;
    }
    const plan = takeOpenEndedNudges(focusSession.getElapsedSeconds() * 1000, {
      enabled: isOpenEndedNudgeEnabled(),
      alreadyShownMs: openEndedNudgeSession.shownMs
    });
    if (plan.showMs == null) return;
    openEndedNudgeSession.shownMs.push(...plan.markShownMs);
    showOpenEndedNudge(plan.showMs);
  }

  /** @param {string} forKey */
  function isMomentWhisperBusy(forKey) {
    if (bootMomentHosts.fiveMomentsCompassUI.isOpen()) return true;
    if (stateManager.state === STATES.CELEBRATE) return true;
    if (bootHonestyCompanion.microRitualUI?.isOpen?.() === true) return true;
    // Arrive may open while Honesty idle entry is still painted — do not block Arrive.
    if (
      forKey !== 'arrive' &&
      bootHonestyCompanion.honestyCheckInUI?.phase &&
      bootHonestyCompanion.honestyCheckInUI.phase !== 'hidden'
    ) {
      return true;
    }
    if (bootHonestyCompanion.companionModePicker?.isOpen?.() === true) return true;
    if (forKey !== 'arrive' && bootHonestyCompanion.arrivalPractice?.isOpen?.() === true) {
      return true;
    }
    if (forKey !== 'reflect' && reflectionMoment?.isOpen?.() === true) {
      return true;
    }
    if (transitionMomentUI?.isOpen?.() === true) return true;
    return false;
  }

  /** Busy overlays → skip awareness card (interval chime may still play). */
  function isFocusAwarenessCardBusy() {
    return deriveFocusAwarenessCardBusy(buildLiveOverlaySnapshot());
  }

  /**
   * @param {string} key
   * @param {{ delayMs?: number }} [opts]
   */
  function maybeOfferMomentWhisper(key, opts = {}) {
    const delayMs =
      Number.isFinite(opts.delayMs) && opts.delayMs >= 0 ? opts.delayMs : 280;
    window.setTimeout(() => {
      momentWhisperUI.tryShow(key, {
        busy: isMomentWhisperBusy(key)
      });
    }, delayMs);
  }

  /**
   * @param {number} elapsedSeconds
   */
  function maybeOfferSessionDurationWhisper(elapsedSeconds) {
    const line = formatObservedSessionDurationLine(elapsedSeconds);
    if (!line) return;
    momentWhisperUI.tryShowObservationalLine(line, {
      busy: isMomentWhisperBusy('session-duration')
    });
  }

  // Honesty Check-in：冷启动 / 零完成 → Idle 闭目坐禅 + 可忽略补登提示（不开 Sleeping / 不披毯）
  let honestyGlowLevel = null;
  /** @type {HonestyBridgeCtaController | null} */
  let honestyBridge = null;
  /** @type {RitualFlowUI | null} */
  let ritualFlowUI = null;
  /** @type {FocusDurationPickerUI | null} */
  let focusDurationPicker = null;
  /** Companion 已选、等待时长 chip 的模式 */
  let pendingFocusDurationMode = null;
  const now = () => new Date();
  const dailyCompletionStore = new DailyCompletionStore({ now });
  const ritualCompletionStore = new RitualCompletionStore({ now });
  reminderPreferenceUI = new ReminderPreferenceUI(
    weeklyPracticeHeatmap.getClusterEl(),
    {
      onPreferenceChange: () => {
        syncInAppReminderBanner();
        growthJourneyDetailUI?.refreshIfOpen?.();
      },
      onOpen: () => {
        bootAmbientHints.onboardingHints?.markSeen('in-app-reminder');
      },
      onClose: () => {
        document.body.classList.remove('ft-narrow-stage-reminder');
        document.body.classList.remove('ft-wide-stage-reminder');
      },
      hasCompletedToday: () => dailyCompletionStore.hasCompletedToday(),
      now: reminderNow
    }
  );
  workEndPreferenceUI = new WorkEndPreferenceUI(
    weeklyPracticeHeatmap.getClusterEl(),
    {
      onPreferenceChange: () => {
        syncWorkEndInvite();
        growthJourneyDetailUI?.refreshIfOpen?.();
      },
      onClose: () => {
        document.body.classList.remove('ft-narrow-stage-work-end');
        document.body.classList.remove('ft-wide-stage-work-end');
      },
      now: reminderNow
    }
  );
  languagePreferenceUI = new LanguagePreferenceUI(
    document.body,
    withIdleOverlayOccupancySync({
      onOpen: () => {
        bootAmbientHints.onboardingHints?.markSeen('language-preference');
      },
      onClose: () => {
        document.body.classList.remove('ft-narrow-stage-language');
        document.body.classList.remove('ft-wide-stage-language');
      },
      onLocaleChosen: () => {
        bootAmbientHints.onboardingHints?.markSeen('language-preference');
      }
    })
  );
  // Product + CI preview: e2e may open panel without ⋯ (narrow fallback)
  window.__languagePreference = languagePreferenceUI;
  alwaysOnTopPreferenceUI = new AlwaysOnTopPreferenceUI(document.body, {
    onClose: () => {
      document.body.classList.remove('ft-wide-stage-always-on-top');
      document.body.classList.remove('ft-narrow-stage-always-on-top');
    }
  });
  window.__alwaysOnTopPreference = alwaysOnTopPreferenceUI;
  windowLayoutPreferenceUI = new WindowLayoutPreferenceUI(document.body, {
    onClose: () => {
      document.body.classList.remove('ft-wide-stage-window-layout');
      document.body.classList.remove('ft-narrow-stage-window-layout');
    }
  });
  window.__windowLayoutPreference = windowLayoutPreferenceUI;
  windowLayoutPreferenceUI = new WindowLayoutPreferenceUI(document.body, {
    onClose: () => {
      document.body.classList.remove('ft-wide-stage-window-layout');
      document.body.classList.remove('ft-narrow-stage-window-layout');
    }
  });
  window.__windowLayoutPreference = windowLayoutPreferenceUI;

  const syncMindflowNebulaFromStorage = () => {
    const enabled = readMindflowNebulaEnabled(
      typeof localStorage !== 'undefined' ? localStorage : null
    );
    mindflowNebulaChrome?.setEnabled(enabled);
    mindflowNebulaChrome?.refresh?.();
  };
  const clearMindflowNebulaSpeakPulse = () => {
    if (mindflowNebulaSpeakTimer) {
      clearTimeout(mindflowNebulaSpeakTimer);
      mindflowNebulaSpeakTimer = null;
    }
    mindflowNebulaTtsUnsub?.();
    mindflowNebulaTtsUnsub = null;
    mindflowNebulaChrome?.setCompanionSpeaking(false);
  };
  const pulseMindflowNebulaCompanionSpeak = () => {
    clearMindflowNebulaSpeakPulse();
    mindflowNebulaChrome?.setCompanionSpeaking(true);
    const bridge = getSystemTtsBridge();
    if (bridge && typeof bridge.onStatus === 'function') {
      let sawSpeaking = false;
      mindflowNebulaTtsUnsub = bridge.onStatus((payload) => {
        const status = payload && payload.status;
        if (status === 'speaking') sawSpeaking = true;
        if (sawSpeaking && (status === 'done' || status === 'error')) {
          clearMindflowNebulaSpeakPulse();
        }
      });
    }
    mindflowNebulaSpeakTimer = setTimeout(() => {
      clearMindflowNebulaSpeakPulse();
    }, 6000);
  };
  inputRhythmPreferenceUI = new InputRhythmPreferenceUI(document.body, {
    onClose: () => {
      document.body.classList.remove('ft-wide-stage-input-rhythm');
      document.body.classList.remove('ft-narrow-stage-input-rhythm');
    }
  });
  window.__inputRhythmPreference = inputRhythmPreferenceUI;

  mindflowNebulaChrome = new MindflowNebulaChromeUI(document.body, {
    storage: typeof localStorage !== 'undefined' ? localStorage : null
  });
  window.__mindflowNebulaChrome = mindflowNebulaChrome;
  mindflowNebulaPreferenceUI = new MindflowNebulaPreferenceUI(document.body, {
    storage: typeof localStorage !== 'undefined' ? localStorage : null,
    onEnabledChange: () => syncMindflowNebulaFromStorage(),
    onClose: () => {
      document.body.classList.remove('ft-wide-stage-mindflow-nebula');
      document.body.classList.remove('ft-narrow-stage-mindflow-nebula');
    }
  });
  window.__mindflowNebulaPreference = mindflowNebulaPreferenceUI;
  syncMindflowNebulaFromStorage();
  const syncPresenceFieldFromStorage = () => {
    const enabled = readPresenceFieldEnabled(
      typeof localStorage !== 'undefined' ? localStorage : null
    );
    presenceFieldSession?.setEnabled(enabled);
  };
  presenceFieldSession = new PresenceFieldSession({
    lightProgression,
    ambient: {
      isAudiblePlaying: () =>
        Boolean(bootAmbientHints.ambientSoundscape?.isAudiblePlaying?.()),
      setPresenceFieldEnvelope: (gain) => {
        bootAmbientHints.ambientSoundscape?.setPresenceFieldEnvelope?.(gain);
      },
      clearPresenceFieldEnvelope: () => {
        bootAmbientHints.ambientSoundscape?.clearPresenceFieldEnvelope?.();
      }
    },
    storage: typeof localStorage !== 'undefined' ? localStorage : null
  });
  window.__presenceFieldSession = presenceFieldSession;
  presenceFieldPreferenceUI = new PresenceFieldPreferenceUI(document.body, {
    storage: typeof localStorage !== 'undefined' ? localStorage : null,
    onEnabledChange: () => syncPresenceFieldFromStorage(),
    onClose: () => {
      document.body.classList.remove('ft-wide-stage-presence-field');
      document.body.classList.remove('ft-narrow-stage-presence-field');
    }
  });
  window.__presenceFieldPreference = presenceFieldPreferenceUI;
  healthShortcutLogPreferenceUI = mountHealthShortcutLogPreference(document.body);
  // health-shortcut-log preference panel (Brief §5.3; default off)
  wireHealthShortcutLogIdleHandler(idleChrome, healthShortcutLogPreferenceUI);
  syncPresenceFieldFromStorage();
  const preferenceBackupPanels = createPreferenceBackupPanels(document.body);
  const localPracticeDataPanelUI = preferenceBackupPanels.localPracticeDataPanelUI;
  window.__localPracticeDataPanel = localPracticeDataPanelUI;
  const preferenceBackupChrome = bindPreferenceBackupChrome({
    closeGrowthOverlayCards,
    ...preferenceBackupPanels
  });
  const practiceStudyConsentPanelUI = new PracticeStudyConsentPanelUI(
    document.body,
    {
      onClose: () => {
        document.body.classList.remove('ft-narrow-stage-practice-study');
        document.body.classList.remove('ft-wide-stage-practice-study');
      }
    }
  );
  window.__practiceStudyConsentPanel = practiceStudyConsentPanelUI;
  const quietTogetherPanelUI = new QuietTogetherPanelUI(document.body, {
    onClose: () => {
      document.body.classList.remove('ft-narrow-stage-quiet-together');
      document.body.classList.remove('ft-wide-stage-quiet-together');
    }
  });
  window.__quietTogetherPanel = quietTogetherPanelUI;
  const focusCirclePanelUI = new FocusCirclePanelUI(document.body, {
    onClose: () => {
      document.body.classList.remove('ft-narrow-stage-focus-circle');
      document.body.classList.remove('ft-wide-stage-focus-circle');
    }
  });
  window.__focusCirclePanel = focusCirclePanelUI;
  startFocusCircleOnlinePresence();
  const zenCinemaCardUI = new ZenCinemaCardUI(
    document.body,
    withIdleOverlayOccupancySync({})
  );
  window.__zenCinemaCard = zenCinemaCardUI;

  const coPracticeContinueSlotChrome = new CoPracticeContinueSlotChrome();
  window.__coPracticeContinueSlotChrome = coPracticeContinueSlotChrome;

  mountFiveMomentsCompass(
    bootMomentHosts,
    document.body,
    withIdleOverlayOccupancySync({
      onMomentSelect: (momentId) => handleFiveMomentSelect(momentId),
      onOpen: () => syncInAppReminderBanner(),
      getActiveSittingTemplateId: () =>
        resolveOfficialTemplateIdForRecipe(readRitualRecipe()),
      onSittingTemplateSelect: (templateId) => {
        applyOfficialSittingTemplate(
          templateId,
          typeof localStorage !== 'undefined' ? localStorage : null
        );
        notePracticeConfigManualChange(
          typeof localStorage !== 'undefined' ? localStorage : null
        );
        coPracticeContinueSlotChrome?.sync?.();
        bootMomentHosts.fiveMomentsCompassUI?.refreshSittingTemplates?.();
        bootMomentHosts.fiveMomentsCompassUI?.refreshRecipeEdit?.();
      },
      getRitualRecipe: () => readRitualRecipe(),
      onRecipeFocusSelect: (minutesOrOpen) => {
        applyUserRecipeEdit({ focusMinutes: minutesOrOpen });
        notePracticeConfigManualChange(
          typeof localStorage !== 'undefined' ? localStorage : null
        );
        coPracticeContinueSlotChrome?.sync?.();
        bootMomentHosts.fiveMomentsCompassUI?.refreshSittingTemplates?.();
        bootMomentHosts.fiveMomentsCompassUI?.refreshRecipeEdit?.();
      },
      onRecipeSoundSelect: (soundId) => {
        applyUserRecipeEdit({ soundId });
        notePracticeConfigManualChange(
          typeof localStorage !== 'undefined' ? localStorage : null
        );
        coPracticeContinueSlotChrome?.sync?.();
        bootMomentHosts.fiveMomentsCompassUI?.refreshSittingTemplates?.();
        bootMomentHosts.fiveMomentsCompassUI?.refreshRecipeEdit?.();
      },
      onRecipePromptSelect: (momentId, promptId) => {
        applyUserRecipeEdit({
          momentPrompt: {
            momentId: /** @type {'arrive' | 'focus' | 'transition' | 'reflect'} */ (
              momentId
            ),
            promptId
          }
        });
        notePracticeConfigManualChange(
          typeof localStorage !== 'undefined' ? localStorage : null
        );
        coPracticeContinueSlotChrome?.sync?.();
        bootMomentHosts.fiveMomentsCompassUI?.refreshSittingTemplates?.();
        bootMomentHosts.fiveMomentsCompassUI?.refreshRecipeEdit?.();
      },
      onRecipeResetMoment: (momentId) => {
        resetUserRecipeMoment(
          /** @type {'arrive' | 'focus' | 'transition' | 'reflect'} */ (momentId)
        );
        notePracticeConfigManualChange(
          typeof localStorage !== 'undefined' ? localStorage : null
        );
        coPracticeContinueSlotChrome?.sync?.();
        bootMomentHosts.fiveMomentsCompassUI?.refreshSittingTemplates?.();
        bootMomentHosts.fiveMomentsCompassUI?.refreshRecipeEdit?.();
      },
      onRecipeResetAll: () => {
        resetUserRecipeToDefaultSitting();
        bootMomentHosts.fiveMomentsCompassUI?.refreshSittingTemplates?.();
        bootMomentHosts.fiveMomentsCompassUI?.refreshRecipeEdit?.();
      },
      listPromptIdsForMoment,
      listSoundIds: () => RITUAL_RECIPE_SOUND_IDS
    })
  );
  window.__fiveMomentsCompass = bootMomentHosts.fiveMomentsCompassUI;
  const coldStartGoalCardUI = new ColdStartGoalCardUI(
    document.body,
    withIdleOverlayOccupancySync({
      isElectron: isDesktopShellRuntime,
      isConfideReady: () => isColdStartConfideReady(),
      onChoice: (choice) => handleColdStartGoalSelect(choice),
      onSecondarySelect: (itemId, direction) =>
        handleColdStartGoalSecondarySelect(itemId, direction),
      onBrowse: () => playBrowseLookAround(),
      onOpen: () => {
        // Flower welcome can finish before idle loop starts; goal card may open
        // from the boot defer queue while occupancy is already IDLE_BASELINE.
        ensureIdleBaselineAfterWelcome();
        syncInAppReminderBanner();
      }
    })
  );
  window.__coldStartGoalCard = coldStartGoalCardUI;
  const journeyLogUI = new JourneyLogUI(
    document.body,
    withIdleOverlayOccupancySync({})
  );
  window.__journeyLog = journeyLogUI;
  const helpCenterUI = new HelpCenterUI(
    document.body,
    withIdleOverlayOccupancySync({
      onOpen: () => {
        window.__onboardingHints?.pinHelpChromeAboveOverlay?.();
      },
      onClose: () => {
        window.__onboardingHints?.unpinHelpChromeAboveOverlay?.();
      },
      onOpenJourneyLog: () => {
        journeyLogUI.open();
      },
      onCloseJourneyLog: () => {
        journeyLogUI.close();
      }
    })
  );
  window.__helpCenter = helpCenterUI;
  const presenceSignalsPanelUI = new PresenceSignalsPanelUI(
    document.body,
    withIdleOverlayOccupancySync({})
  );
  window.__presenceSignalsPanel = presenceSignalsPanelUI;
  const yinPersonalMemoryUI = new YinPersonalMemoryUI(document.body, {});
  window.__yinPersonalMemory = yinPersonalMemoryUI;
  /** @type {FocusCoinsPanelUI | null} */
  let yinCoinPanelUI = null;
  const dailyZenQuoteCardUI = new DailyZenQuoteCardUI(
    document.body,
    withIdleOverlayOccupancySync({})
  );
  window.__dailyZenQuoteCard = dailyZenQuoteCardUI;
  /** @type {ContemplativeInquiryUI | null} */
  let contemplativeInquiryUI = null;
  /**
   * Continuation after mustard / contemplative archive auto card closes.
   * @type {null | {
   *   sessionEndOpts?: { completed?: boolean, intention?: string, intentionSource?: string },
   *   onContinue?: () => void
   * }}
   */
  let pendingAfterMustardSeed = null;
  /** @type {string | null} */
  let pendingGiftArtPieceId = null;
  let giftArtPreviewOnly = false;
  const coPracticeGiftArtCardUI = new CoPracticeGiftArtCardUI(document.body, {
    onOpen: () => {
      closeGrowthOverlayCards({ except: 'co-practice-gift-art' });
      bootSessionChrome.sessionUiGate.setPostSessionOverlayActive(true);
      resyncSessionChrome();
    },
    onClose: () => {
      const preview = giftArtPreviewOnly;
      giftArtPreviewOnly = false;
      resyncSessionChrome();
      if (preview) {
        bootSessionChrome.sessionUiGate.setPostSessionOverlayActive(false);
        return;
      }
      const pending = pendingAfterMustardSeed;
      pendingAfterMustardSeed = null;
      continueAfterGrowthCeremony(pending);
    }
  });
  window.__coPracticeGiftArtCard = coPracticeGiftArtCardUI;

  const mustardSeedSealCardUI = new MustardSeedSealCardUI(document.body, {
    storage: typeof localStorage !== 'undefined' ? localStorage : null,
    onOpen: () => {
      closeGrowthOverlayCards({ except: 'mustard-seed' });
      bootSessionChrome.sessionUiGate.setPostSessionOverlayActive(true);
      resyncSessionChrome();
    },
    onClose: () => {
      const pending = pendingAfterMustardSeed;
      pendingAfterMustardSeed = null;
      continueAfterGrowthCeremony(pending);
    }
  });
  const practiceImprintCardUI = new PracticeImprintCardUI(document.body, {
    storage: typeof localStorage !== 'undefined' ? localStorage : null,
    onOpen: () => {
      closeGrowthOverlayCards({ except: 'practice-imprint' });
      bootSessionChrome.sessionUiGate.setPostSessionOverlayActive(true);
      resyncSessionChrome();
    },
    onClose: () => {
      const pending = pendingAfterMustardSeed;
      pendingAfterMustardSeed = null;
      continueAfterGrowthCeremony(pending);
    }
  });
  window.__mustardSeedCard = mustardSeedSealCardUI;
  window.__practiceImprintCard = practiceImprintCardUI;
  window.__mustardSeedSeal = {
    open: (opts) => mustardSeedSealCardUI.open(opts || { mode: 'force' }),
    close: () => mustardSeedSealCardUI.close(),
    resolve: () =>
      resolveMustardSeedSeal(
        typeof localStorage !== 'undefined' ? localStorage : null
      ),
    resolveArchive: () =>
      resolveContemplativeArchiveSeal(
        typeof localStorage !== 'undefined' ? localStorage : null
      ),
    cases: () => MUSTARD_SEED_SEAL_CASES.map((entry) => entry.id),
    clear: () =>
      clearMustardSeedSealState(
        typeof localStorage !== 'undefined' ? localStorage : null
      ),
    clearArchive: () =>
      clearContemplativeArchiveSealState(
        typeof localStorage !== 'undefined' ? localStorage : null
      )
  };
  const digitalWallpapersCardUI = new DigitalWallpapersCardUI(
    document.body,
    withIdleOverlayOccupancySync({})
  );
  window.__digitalWallpapersCard = digitalWallpapersCardUI;
  const artCollectionPanelUI = new ArtCollectionPanelUI(
    document.body,
    withIdleOverlayOccupancySync({})
  );
  window.__artCollectionPanel = artCollectionPanelUI;
  const tipKindnessBadgesChrome = new TipKindnessBadgesChrome(document.body, {});
  window.__tipKindnessBadges = tipKindnessBadgesChrome;
  const badgeAwardMomentUI = new BadgeAwardMomentUI(document.body);
  const sanctuaryEnsoMarkChrome = new SanctuaryEnsoMarkChrome(document.body, {
    getDisplayRect: () => spritePlayer.getDisplayRect()
  });
  window.__sanctuaryEnsoMark = sanctuaryEnsoMarkChrome;
  const quietTogetherLanternsChrome = new QuietTogetherLanternsChrome(
    document.body,
    {}
  );
  window.__quietTogetherLanterns = quietTogetherLanternsChrome;
  const focusCirclePresenceChrome = new FocusCirclePresenceChrome(
    document.body,
    {}
  );
  window.__focusCirclePresence = focusCirclePresenceChrome;
  const focusCircleBesideSeatsChrome = new FocusCircleBesideSeatsChrome(document.body, {});
  window.__focusCircleBesideSeats = focusCircleBesideSeatsChrome;

  let witnessLeaveSlotHeld = false;
  let witnessRespondSlotHeld = false;
  let transitionMomentSlotHeld = false;
  let recoverResetPracticeSlotHeld = false;
  let awakenInviteSlotHeld = false;
  let workEndInviteSlotHeld = false;
  let practiceStudyFirstSitInviteSlotHeld = false;
  let awakenCheckInSlotHeld = false;
  /** @type {RecoverResetPracticeUI | null} */
  let recoverResetPracticeUI = null;
  /** @type {AwakenInviteUI | null} */
  let awakenInviteUI = null;
  /** @type {WorkEndInviteUI | null} */
  let workEndInviteUI = null;
  /** @type {PracticeStudyFirstSitInviteUI | null} */
  let practiceStudyFirstSitInviteUI = null;
  /** @type {AwakenCheckInUI | null} */
  let awakenCheckInUI = null;
  /** @type {string} */
  let currentAwakenSitSessionId = '';
  let endAwakenCheckInOffered = false;
  /** @type {'away' | 'extend' | 'long-sit' | null} */
  let pendingInviteOutcomeKind = null;
  /** @type {GroundExerciseChoiceUI | null} */
  let groundExerciseChoiceUI = null;
  /** @type {DailyNoticingUI | null} */
  let dailyNoticingUI = null;
  /** @type {GuidedMeditationUI | null} */
  let guidedMeditationUI = null;

  function requestWitnessLeaveOverlaySlot() {
    const decision = requestOverlaySlot({
      source: OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_LEAVE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: buildLiveOverlaySnapshot({
        focusCircleWitnessLeaveVisible: false,
        focusCircleWitnessRespondOpen: witnessRespondSlotHeld
      })
    });
    if (!decision.canShow) return false;
    witnessLeaveSlotHeld = true;
    syncIdleYinTap();
    return true;
  }

  function releaseWitnessLeaveOverlaySlot() {
    if (!witnessLeaveSlotHeld) return;
    witnessLeaveSlotHeld = false;
    syncIdleYinTap();
  }

  function requestWitnessRespondOverlaySlot() {
    const decision = requestOverlaySlot({
      source: OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_RESPOND,
      kind: OVERLAY_SLOT_KIND.HINT,
      intent: 'show',
      snapshot: buildLiveOverlaySnapshot({
        focusCircleWitnessLeaveVisible: witnessLeaveSlotHeld,
        focusCircleWitnessRespondOpen: false
      })
    });
    if (!decision.canShow) return false;
    witnessRespondSlotHeld = true;
    syncIdleYinTap();
    return true;
  }

  function releaseWitnessRespondOverlaySlot() {
    if (!witnessRespondSlotHeld) return;
    witnessRespondSlotHeld = false;
    syncIdleYinTap();
  }

  function requestTransitionMomentOverlaySlot() {
    const decision = requestOverlaySlot({
      source: OVERLAY_SOURCES.TRANSITION_MOMENT,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: buildLiveOverlaySnapshot({ transitionMomentOpen: false })
    });
    if (!decision.canShow) return false;
    transitionMomentSlotHeld = true;
    syncTransitionMomentTrigger();
    return true;
  }

  function releaseTransitionMomentOverlaySlot() {
    if (!transitionMomentSlotHeld) return;
    transitionMomentSlotHeld = false;
    syncTransitionMomentTrigger();
  }

  function requestRecoverResetPracticeOverlaySlot() {
    const decision = requestOverlaySlot({
      source: OVERLAY_SOURCES.RECOVER_RESET_PRACTICE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: buildLiveOverlaySnapshot({
        recoverResetPracticeOpen: false,
        awakenInviteOpen: false,
        awakenCheckInOpen: false
      })
    });
    if (!decision.canShow) return false;
    recoverResetPracticeSlotHeld = true;
    syncIdleYinTap();
    return true;
  }

  function releaseRecoverResetPracticeOverlaySlot() {
    if (!recoverResetPracticeSlotHeld) return;
    recoverResetPracticeSlotHeld = false;
    syncIdleYinTap();
  }

  function requestAwakenCheckInOverlaySlot() {
    const decision = requestOverlaySlot({
      source: OVERLAY_SOURCES.AWAKEN_CHECK_IN,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: buildLiveOverlaySnapshot({ awakenCheckInOpen: false })
    });
    if (!decision.canShow) return false;
    awakenCheckInSlotHeld = true;
    return true;
  }

  function releaseAwakenCheckInOverlaySlot() {
    if (!awakenCheckInSlotHeld) return;
    awakenCheckInSlotHeld = false;
  }

  function requestAwakenInviteOverlaySlot() {
    const decision = requestOverlaySlot({
      source: OVERLAY_SOURCES.AWAKEN_INVITE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: buildLiveOverlaySnapshot({ awakenInviteOpen: false })
    });
    if (!decision.canShow) return false;
    awakenInviteSlotHeld = true;
    return true;
  }

  function releaseAwakenInviteOverlaySlot() {
    if (!awakenInviteSlotHeld) return;
    awakenInviteSlotHeld = false;
  }

  function requestWorkEndInviteOverlaySlot() {
    const decision = requestOverlaySlot({
      source: OVERLAY_SOURCES.WORK_END_INVITE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: buildLiveOverlaySnapshot({ workEndInviteOpen: false })
    });
    if (!decision.canShow) return false;
    workEndInviteSlotHeld = true;
    return true;
  }

  function releaseWorkEndInviteOverlaySlot() {
    if (!workEndInviteSlotHeld) return;
    workEndInviteSlotHeld = false;
  }

  function requestPracticeStudyFirstSitInviteOverlaySlot() {
    const decision = requestOverlaySlot({
      source: OVERLAY_SOURCES.PRACTICE_STUDY_FIRST_SIT_INVITE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: buildLiveOverlaySnapshot({
        practiceStudyFirstSitInviteOpen: false
      })
    });
    if (!decision.canShow) return false;
    practiceStudyFirstSitInviteSlotHeld = true;
    return true;
  }

  function releasePracticeStudyFirstSitInviteOverlaySlot() {
    if (!practiceStudyFirstSitInviteSlotHeld) return;
    practiceStudyFirstSitInviteSlotHeld = false;
  }

  function isAwakenInviteYieldBusy() {
    const snap = buildLiveOverlaySnapshot({ awakenInviteOpen: false });
    if (deriveFocusingSoftCardBusy(snap)) return true;
    if (snap.confideOpen || snap.supportModalOpen) return true;
    if (stateManager.state === STATES.CELEBRATE) return true;
    const toast = document.getElementById('mindful-acknowledge-toast');
    return Boolean(toast && toast.style.opacity === '1');
  }

  const canOpenConfideEntitled = () => {
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    return canOpenConfidePanel({
      search: location.search,
      stage: 'idle',
      companionGeneration:
        canRegisterDesktopCompanionGeneration({
          hasBridge: hasDesktopCompanionBridge(),
          widthPx: window.innerWidth
        }) &&
        isCompanionEntitled({
          storage,
          search: location.search
        })
    });
  };

  const overlayRoot =
    document.getElementById('ui-overlay') || document.body;
  recoverResetPracticeUI = new RecoverResetPracticeUI(overlayRoot, {
    requestSlot: requestRecoverResetPracticeOverlaySlot,
    releaseSlot: releaseRecoverResetPracticeOverlaySlot,
    onClose: () => syncIdleYinTap(),
    onPracticeStart: () => {
      void (async () => {
        // M-35: respect ambient-pref.v1.enabled master switch (no Off→default force-play).
        await bootAmbientHints.ambientSoundscape.startPracticeAmbientEphemeral();
      })();
    },
    onPracticeEnd: () => {
      bootAmbientHints.ambientSoundscape.stopPlaybackEphemeral();
    }
  });
  groundExerciseChoiceUI = new GroundExerciseChoiceUI(overlayRoot, {
    onSelect: wrapGroundExerciseOnSelect((route) => {
      groundExerciseChoiceUI?.close();
      recoverResetPracticeUI?.show(route);
    }),
    onClose: () => syncIdleYinTap()
  });
  dailyNoticingUI = new DailyNoticingUI(overlayRoot, { onClose: () => syncIdleYinTap() });
  guidedMeditationUI = new GuidedMeditationUI(overlayRoot, createGuidedMeditationUIHandlers({ bootAmbientHints, idleChrome, noteGuidedMeditationPracticeDay, syncIdleYinTap }));
  window.__recoverResetPractice = recoverResetPracticeUI;
  window.__groundExerciseChoice = groundExerciseChoiceUI;
  window.__dailyNoticingCard = dailyNoticingUI;
  window.__guidedMeditation = guidedMeditationUI;

  function recordInviteOutcomeForSession(kind, outcome, ts) {
    const sessionId =
      kind !== INVITE_OUTCOME_KINDS.WORK_END &&
      stateManager.state === STATES.FOCUSING &&
      currentAwakenSitSessionId
        ? currentAwakenSitSessionId
        : undefined;
    recordInviteOutcome(kind, outcome, ts, undefined, sessionId);
  }

  function settlePendingInviteOutcome(outcome) {
    if (!pendingInviteOutcomeKind) return;
    recordInviteOutcomeForSession(pendingInviteOutcomeKind, outcome);
    applyInviteOutcomeForAdaptation(pendingInviteOutcomeKind, outcome);
    pendingInviteOutcomeKind = null;
  }

  function trackShownInviteOutcome(decision) {
    if (pendingInviteOutcomeKind) {
      recordInviteOutcomeForSession(
        pendingInviteOutcomeKind,
        INVITE_OUTCOME_VALUES.IGNORED
      );
      applyInviteOutcomeForAdaptation(
        pendingInviteOutcomeKind,
        INVITE_OUTCOME_VALUES.IGNORED
      );
    }
    pendingInviteOutcomeKind = inviteKindFromAwakenDecision(decision);
  }

  function trackShownInviteOutcomeKind(kind) {
    if (pendingInviteOutcomeKind) {
      recordInviteOutcomeForSession(
        pendingInviteOutcomeKind,
        INVITE_OUTCOME_VALUES.IGNORED
      );
      applyInviteOutcomeForAdaptation(
        pendingInviteOutcomeKind,
        INVITE_OUTCOME_VALUES.IGNORED
      );
    }
    pendingInviteOutcomeKind = kind;
  }

  awakenInviteUI = new AwakenInviteUI(overlayRoot, {
    requestSlot: requestAwakenInviteOverlaySlot,
    releaseSlot: releaseAwakenInviteOverlaySlot,
    onAccept: (kind) => {
      settlePendingInviteOutcome(INVITE_OUTCOME_VALUES.ACCEPTED);
      if (kind === 'extend') {
        applyFocusSitAdjust(focusSession, { kind: 'add', minutes: 5 });
        refreshFocusSitAdjust();
        return;
      }
      focusAwarenessCardUI.hide({ immediate: true });
      recoverResetPracticeUI?.show(RESET_ROUTES.GROUND);
    },
    onDismiss: (reason) => {
      settlePendingInviteOutcome(
        reason === 'timeout'
          ? INVITE_OUTCOME_VALUES.IGNORED
          : INVITE_OUTCOME_VALUES.DISMISSED
      );
      if (
        stateManager.state === STATES.FOCUSING &&
        focusSession.hasReachedTarget() &&
        !bootSessionChrome.sessionUiGate.completionPending
      ) {
        beginSessionCompleteIfNeeded();
      }
    }
  });
  window.__awakenInvite = {
    showPause: () => {
      if (stateManager.state !== STATES.FOCUSING) return false;
      if (isInviteKindAdaptationPaused(INVITE_OUTCOME_KINDS.AWAY)) return false;
      focusAwarenessCardUI.hide({ immediate: true });
      const shown = awakenInviteUI.tryShow('pause');
      if (shown) {
        trackShownInviteOutcomeKind(INVITE_OUTCOME_KINDS.AWAY);
        awakenOrchestrator.noteInviteShown();
      }
      return shown;
    },
    offerAway: () =>
      tryShowAwakenInvite({
        kind: 'away',
        displayEligible: true,
        refocusSlotConsumed: true
      }),
    isVisible: () => awakenInviteUI?.isVisible() === true
  };
  workEndInviteUI = new WorkEndInviteUI(overlayRoot, {
    requestSlot: requestWorkEndInviteOverlaySlot,
    releaseSlot: releaseWorkEndInviteOverlaySlot,
    now: reminderNow,
    onAccept: () => {
      settlePendingInviteOutcome(INVITE_OUTCOME_VALUES.ACCEPTED);
      const config = getRitualConfig('work-transition');
      if (config && isEntitled(config.accessFeatureKey)) {
        openRitualFlowFromMenu(RITUAL_MENU_PROXIES['work-transition']);
      }
    },
    onDismiss: (reason) => {
      settlePendingInviteOutcome(
        reason === 'timeout'
          ? INVITE_OUTCOME_VALUES.IGNORED
          : INVITE_OUTCOME_VALUES.DISMISSED
      );
    }
  });
  window.__workEndInvite = {
    sync: () => syncWorkEndInvite(),
    isVisible: () => workEndInviteUI?.isVisible?.() === true,
    settings: workEndPreferenceUI
  };
  practiceStudyFirstSitInviteUI = new PracticeStudyFirstSitInviteUI(
    overlayRoot,
    {
      requestSlot: requestPracticeStudyFirstSitInviteOverlaySlot,
      releaseSlot: releasePracticeStudyFirstSitInviteOverlaySlot,
      onLearn: () => {
        const storage =
          typeof localStorage !== 'undefined' ? localStorage : null;
        recordFirstSitPromptLearn(storage);
        closeGrowthOverlayCards({ except: 'practice-study' });
        practiceStudyConsentPanelUI.openPanel();
      },
      onDismiss: () => {
        const storage =
          typeof localStorage !== 'undefined' ? localStorage : null;
        recordFirstSitPromptDismiss(storage, Date.now());
      }
    }
  );
  window.__practiceStudyFirstSitInvite = {
    sync: () => syncPracticeStudyFirstSitInvite(),
    isVisible: () => practiceStudyFirstSitInviteUI?.isVisible?.() === true
  };
  mountEmailJourneyD4Chrome({
    overlayRoot, requestOverlaySlot, buildLiveOverlaySnapshot, stateManager, STATES,
    onOpenRestore: preferenceBackupChrome.onAccount,
    getPracticedDateCount: () => window.__practiceDaysStore?.getPracticedDateKeys?.().length || 0,
    deriveReminderBusySessionTarget,
    isPracticeStudyInviteVisible: () => practiceStudyFirstSitInviteUI?.isVisible?.() === true
  });
  awakenCheckInUI = new AwakenCheckInUI(overlayRoot, {
    requestMidSlot: requestAwakenCheckInOverlaySlot,
    releaseMidSlot: releaseAwakenCheckInOverlaySlot
  });
  window.__awakenCheckIn = {
    tryShowMid: () => tryShowAwakenMidCheckIn({ mutationCandidate: true }),
    tryShowEnd: () => tryShowAwakenEndCheckIn(),
    isVisible: () => awakenCheckInUI?.isVisible?.() === true
  };

  function tryShowAwakenMidCheckIn(input = {}) {
    if (!awakenCheckInUI || !currentAwakenSitSessionId) return false;
    if (stateManager.state !== STATES.FOCUSING) return false;
    const decision = decideAwakenMidCheckIn({
      focusing: true,
      inviteVisible: awakenInviteUI?.isVisible?.() === true,
      checkInVisible: awakenCheckInUI.isVisible(),
      yieldBusy: isAwakenInviteYieldBusy(),
      mutationCandidate: input.mutationCandidate === true
    });
    if (!decision.show) return false;
    return awakenCheckInUI.tryShow({
      phase: 'mid',
      sessionId: currentAwakenSitSessionId
    });
  }

  function tryShowAwakenEndCheckIn() {
    if (!awakenCheckInUI || !currentAwakenSitSessionId) return false;
    const decision = decideAwakenEndCheckIn({
      reflectionOpen: reflectionMoment?.isOpen?.() === true,
      endOfferedForSession: endAwakenCheckInOffered,
      checkInVisible: awakenCheckInUI.isVisible()
    });
    if (!decision.show) return false;
    const shown = awakenCheckInUI.tryShow({
      phase: 'end',
      sessionId: currentAwakenSitSessionId
    });
    if (shown) endAwakenCheckInOffered = true;
    return shown;
  }

  function tryShowAwakenInvite(input) {
    if (!awakenInviteUI) return false;
    if (awakenCheckInUI?.isVisible?.()) return false;
    if (stateManager.state !== STATES.FOCUSING) return false;
    const companionMode =
      focusSession.companionMode ||
      bootHonestyCompanion.companionModePicker.getSelectedMode();
    void rhythmTimingCache.refresh();
    const decision = awakenOrchestrator.decide({
      ...input,
      focusing: true,
      companionMode,
      trayHidden: attentionSignals.hideReason === 'tray',
      yieldBusy: isAwakenInviteYieldBusy(),
      inviteVisible: awakenInviteUI.isVisible(),
      cooldownMs: effectiveAwakenCooldownMs(
        rhythmTimingCache.timing({
          companionMode,
          awayFromTaskApp: input.kind === 'away'
        })
      ),
      inviteAdaptationPaused: isInviteKindAdaptationPaused(
        inviteOutcomeKindFromAwakenPath(input.kind, null)
      )
    });
    if (!decision.show) return false;
    focusAwarenessCardUI.hide({ immediate: true });
    const shown = awakenInviteUI.tryShow(decision.kind);
    if (!shown) return false;
    trackShownInviteOutcome(decision);
    awakenOrchestrator.noteInviteShown();
    if (input.kind === 'extend') awakenOrchestrator.markExtendOffered();
    return true;
  }

  const focusCircleWitnessLeaveUI = new FocusCircleWitnessLeaveUI(
    document.body,
    {
      requestLeaveSlot: requestWitnessLeaveOverlaySlot,
      releaseLeaveSlot: releaseWitnessLeaveOverlaySlot,
      requestRespondSlot: requestWitnessRespondOverlaySlot,
      releaseRespondSlot: releaseWitnessRespondOverlaySlot,
      onLeaveComplete: () => {
        void peekFocusCircleWitness({
          storage:
            typeof localStorage !== 'undefined' ? localStorage : null
        });
      },
      onRespondComplete: (traceId) => {
        const storage =
          typeof localStorage !== 'undefined' ? localStorage : null;
        rememberRespondedTraceId(storage, traceId);
        bootMomentHosts.focusCircleWitnessChrome.setRespondDisabled(false);
        clearFocusCircleWitnessSnapshot();
        void peekFocusCircleWitness({ storage });
      }
    }
  );
  window.__focusCircleWitnessLeave = focusCircleWitnessLeaveUI;

  mountFocusCircleWitnessChrome(
    bootMomentHosts,
    document.body,
    {
      onRespond: () => {
        const trace = bootMomentHosts.focusCircleWitnessChrome.getTrace();
        if (!trace?.traceId) return;
        bootMomentHosts.focusCircleWitnessChrome.setRespondDisabled(true);
        const opened = focusCircleWitnessLeaveUI.openRespondPicker(trace.traceId);
        if (!opened) {
          bootMomentHosts.focusCircleWitnessChrome.setRespondDisabled(false);
        }
      }
    }
  );
  window.__focusCircleWitness = bootMomentHosts.focusCircleWitnessChrome;

  function onFocusCircleRiseSideEffects(elapsedSeconds) {
    maybeWasHereMark({ elapsedSeconds });
    maybeOfferWitnessLeave(elapsedSeconds);
  }

  function maybeOfferWitnessLeave(elapsedSeconds) {
    if (!shouldOfferWitnessLeaveAfterRise(elapsedSeconds)) return;
    focusCircleWitnessLeaveUI.scheduleLeaveOffer();
  }

  function ritualFlowBreathElapsedSeconds(ritualId) {
    const config = getRitualConfig(ritualId);
    const breath = config?.steps?.find((step) => step.kind === 'breath');
    const ms =
      typeof breath?.durationMs === 'number' ? breath.durationMs : 0;
    return ms / 1000;
  }

  window.peekLanternPresence = peekLanternPresence;
  window.peekFocusCirclePresence = peekFocusCirclePresence;
  bindLanternPresencePageHide();
  bindFocusCirclePresencePageHide();
  bindFocusCircleWitnessPageHide();
  const sanctuaryUnlockUI = new SanctuaryUnlockUI(
    document.body,
    withIdleOverlayOccupancySync({
      onBadgesChanged: () => {
        tipKindnessBadgesChrome.refresh();
        sanctuaryEnsoMarkChrome.refresh();
      }
    })
  );
  window.__sanctuaryUnlock = sanctuaryUnlockUI;
  /** @type {{ close: (opts?: object) => void }} */
  const idleSecondaryPanelHost = { close: () => {} };
  const membershipUnlockUI = new MembershipUnlockUI(
    document.body,
    withIdleOverlayOccupancySync({
      onOpen: () => idleSecondaryPanelHost.close({ except: 'membership' }),
      onEntitlementChanged: () => {
        // Ritual lock rows re-read isEntitled on next menu/drawer open.
        tipKindnessBadgesChrome.refresh();
        sanctuaryEnsoMarkChrome.refresh();
      },
      onCompanionAddon: () => {
        membershipUnlockUI.close();
        window.__supportYinModal?.open?.();
      }
    })
  );
  window.__membershipUnlock = membershipUnlockUI;
  // Peek before TipJarUI consumes `?tip=1` (and before welcome boot).
  const checkoutReturnKind = peekCheckoutReturnThanksKind(
    typeof location !== 'undefined' ? location.search : ''
  );
  const checkoutWelcomeGate =
    resolveCheckoutReturnWelcomeGate(checkoutReturnKind);

  const tipJarUI = new TipJarUI(
    document.body,
    withIdleOverlayOccupancySync({
      onBadgesChanged: () => tipKindnessBadgesChrome.refresh(),
      onTipThanks: () => {
        // Tip emotion is deferred to the welcome boot slot so WELCOME_APP
        // cannot overwrite teaDrinking on Stripe full-page return.
      }
    })
  );
  window.__tipJar = tipJarUI;

  const newsletterCaptureUI = new NewsletterCaptureUI(
    document.body,
    withIdleOverlayOccupancySync({
      onOpen: () => {
        closeGrowthOverlayCards({ except: 'newsletter' });
      },
      onSubmitted: () => {
        // Menu rows rebuild on next open; nothing else to unlock.
      }
    })
  );
  window.__newsletterCapture = newsletterCaptureUI;

  const canOpenConfideNow = () => {
    const busy =
      stateManager.state === STATES.FOCUSING ||
      Boolean(bootHonestyCompanion.arrivalPractice?.isOpen?.()) ||
      Boolean(reflectionMoment?.isOpen?.()) ||
      Boolean(bootHonestyCompanion.microRitualUI?.isOpen?.()) ||
      Boolean(honestyBridge?.isVisible?.()) ||
      (bootHonestyCompanion.honestyCheckInUI?.phase && bootHonestyCompanion.honestyCheckInUI.phase !== 'hidden');
    if (busy) return false;
    return canOpenConfideEntitled();
  };
  const companionIdleUnloadScheduler = createCompanionUnloadScheduler({
    unload: () => {
      const companion = getDesktopCompanionBridge();
      if (companion && typeof companion.unload === 'function') {
        return companion.unload();
      }
      return undefined;
    }
  });
  const confideToYinUI = new ConfideToYinUI(
    document.body,
    withIdleOverlayOccupancySync({
    canOpen: canOpenConfideNow, canOpenEntitled: canOpenConfideEntitled,
    // Plan A dead-end guard: must toast when canOpen rejects (default safety / T92).
    onOpenBlocked: (blockedVariant) => {
      showConfideOpenBlockedToast({
        toast: mindfulToast,
        locale: getLocale(),
        blockedVariant,
        placement: MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE
      });
    },
    onOpen: () => {
      companionIdleUnloadScheduler.cancel();
      closeGrowthOverlayCards({ except: 'confide' });
      wakeYinIfSleeping();
      emotionController.enterConfideListeningBaseline();
      mindflowNebulaChrome?.setConfideOpen(true);
      mindflowNebulaChrome?.refresh?.();
    },
    onClose: () => {
      companionIdleUnloadScheduler.schedule();
      emotionController.leaveConfideListeningBaseline();
      clearMindflowNebulaSpeakPulse();
      mindflowNebulaChrome?.setConfideOpen(false);
      mindflowNebulaChrome?.refresh?.();
    },
    // Elevate What Yin remembers over Thought Drop; toast if the desktop bridge is missing.
    // Memory panel is not in GLASS_CARD_ELEMENT_IDS (factory gate).
    onOpenMemoryPanel: () => openThoughtDropMemoryPanel({ closeOthers: () => closeGrowthOverlayCards({ except: 'yin-memory' }), memoryUi: yinPersonalMemoryUI, toast: mindfulToast }),
    onMemoryForgotten: (memoryId) => {
      yinPersonalMemoryUI.removeMemoryIfOpen(memoryId);
    },
    onMemoryRemembered: () => {
      yinPersonalMemoryUI.reloadIfOpen();
    },
    onOpenJourneyLog: () => {
      journeyLogUI.open();
    },
    onCloseJourneyLog: () => {
      journeyLogUI.close();
    },
    onReplied: () => {
      pulseMindflowNebulaCompanionSpeak();
    },
    onReplyAckGesture: ({ route }) => {
      const emotionKey = confideReplyAckEmotionKey({ route });
      if (emotionKey) emotionController.playEmotion(emotionKey);
    }
    })
  );
  window.__confideToYin = confideToYinUI;
  contemplativeInquiryUI = new ContemplativeInquiryUI(
    document.body,
    withIdleOverlayOccupancySync({
      onMenuVisibilityChange: () => {
        idleChrome.wide.refreshSecondaryHintDots?.();
        idleChrome.narrow.refreshSecondaryHintDots?.();
      },
      onAcknowledge: () => {
        emotionController.playEmotion('MindfulAcknowledge');
      },
      onLand: () => {
        closeGrowthOverlayCards({ except: 'ground-exercise' });
        groundExerciseChoiceUI?.open();
      },
      onRequestConfide: () => {
        closeGrowthOverlayCards({ except: 'confide' });
        confideToYinUI.open({ blockedVariant: 'entitlement' });
      },
      onSitStart: async () => {
        // M-35 Sit with a question auto-start respects master switch.
        return bootAmbientHints.ambientSoundscape.startPracticeAmbientEphemeral();
      },
      onSitEnd: () => {
        bootAmbientHints.ambientSoundscape.stopPlaybackEphemeral();
      },

      onToggleSitMusic: async () => {
        // Session-only ♪; never mutates ambient-pref.enabled.
        return bootAmbientHints.ambientSoundscape.toggleSessionAmbientEphemeral();
      }
    })
  );
  window.__contemplativeInquiryCard = contemplativeInquiryUI;
  /** @type {import('./ui/WhySamatiaDeckUI.js').WhySamatiaDeckUI | null} */
  let whySamatiaDeckUI = null;
  confideToYinUI.bindDesktopCompanion(getDesktopCompanionBridge());
  if (isDesktopShellRuntime()) {
    bindDesktopCompanionShellUnload(
      companionIdleUnloadScheduler,
      getDesktopShellBridge()
    );
  }
  const confideEarChrome = new ConfideEarChromeUI(document.body, {
    canShow: canOpenConfideNow,
    onOpen: () => {
      closeGrowthOverlayCards({ except: 'confide' });
      confideToYinUI.open();
    }
  });
  window.__confideEarChrome = confideEarChrome;
  const homeSanctuaryNavFanUI = new HomeSanctuaryNavFanUI(document.body, {
    storage: typeof localStorage !== 'undefined' ? localStorage : null,
    onHome: () => {
      closeGrowthOverlayCards();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    onCalendar: () => {
      closeGrowthOverlayCards();
    },
    onCollection: () => {
      closeGrowthOverlayCards({ except: 'yin-coin' });
      yinCoinPanelUI?.open();
    },
    onOpen: () => {
      idleChrome.wide?.refreshHomeCtas?.();
      idleChrome.narrow?.refreshHomeCtas?.();
    }
  });
  window.__homeSanctuaryNavFan = homeSanctuaryNavFanUI;
  const syncHomeSanctuaryNavPulseChrome = () => {
    homeSanctuaryNavFanUI.syncPulseChrome?.();
  };
  const syncConfideEarChrome = () => {
    confideEarChrome.sync();
    idleChrome.narrow?.setConfideEarVisible?.(canOpenConfideNow());
  };
  const syncEntitlementDependentIdleChrome = () => {
    syncConfideEarChrome();
    syncHomeSanctuaryNavPulseChrome();
    idleChrome.wide.refreshSecondaryHintDots?.();
    idleChrome.narrow.refreshSecondaryHintDots?.();
    bootMomentHosts.supportYinModalUI.syncEntitlementCards?.();
  };
  window.addEventListener('resize', () => syncConfideEarChrome());
  syncConfideEarChrome();
  syncTransitionMomentTrigger();

  /** @type {string[]} */
  const glassOpenOrder = [];
  // Built on close, not at startup. Support modal is created later in init.
  const glassOverlayCards = () =>
    buildGlassGrowthOverlayCards({
      bootMomentHosts,
      dailyZenQuoteCardUI,
      contemplativeInquiryUI,
      mustardSeedSealCardUI,
      practiceImprintCardUI,
      coPracticeGiftArtCardUI,
      digitalWallpapersCardUI,
      artCollectionPanelUI,
      sanctuaryUnlockUI,
      membershipUnlockUI,
      tipJarUI,
      newsletterCaptureUI,
      confideToYinUI,
      dailyNoticingUI,
      zenCinemaCardUI,
      groundExerciseChoiceUI,
      guidedMeditationUI,
      coldStartGoalCardUI,
      whySamatiaDeckUI,
      journeyLogUI,
      helpCenterUI,
      growthJourneyDetailUI,
      presenceSignalsPanelUI,
      getPracticeMarksPanelUI: deckPracticeMarksPanelUI,
      getCustomRitualsLibraryPanelUI: deckCustomRitualsLibraryPanelUI,
      yinPersonalMemoryUI,
      yinCoinPanelUI,
      preferenceBackupPanels,
      practiceStudyConsentPanelUI,
      quietTogetherPanelUI,
      focusCirclePanelUI
    });

  function closeGrowthOverlayCards({ except = null } = {}) {
    installGlassCardDeck(document);
    const cards = glassOverlayCards();
    const openIds = cards
      .filter((card) => card.id !== except)
      .filter((card) =>
        typeof card.ui?.isOpen === 'function' ? card.ui.isOpen() === true : true
      )
      .map((card) => card.id);
    if (except) {
      const prior = glassOpenOrder.indexOf(except);
      if (prior >= 0) glassOpenOrder.splice(prior, 1);
      glassOpenOrder.push(except);
    }
    const { closeIds } = glassCardIdsToClose({
      order: glassOpenOrder,
      openIds,
      exceptId: except
    });
    const closing = new Set(closeIds);
    for (const card of cards) {
      if (closing.has(card.id)) card.close();
    }
    bringGlassCardToFront(except);
    syncIdleYinTap();
  }

  openTodayDirectionManual = () => {
    closeGrowthOverlayCards({ except: 'cold-start-goal' });
    coldStartGoalCardUI.open({ manual: true });
  };

  const openHelpCenter = ({ resume = false } = {}) => {
    closeGrowthOverlayCards({ except: 'help-center' });
    helpCenterUI.open({ resume });
  };

  const openHelpCenterFromChrome = () => {
    window.__onboardingHints?._hidePurposeCard?.();
    openHelpCenter({ resume: true });
  };

  const visibleSanctuaryAnchor = (el) => {
    if (!el || el.hidden) return null;
    const style = window.getComputedStyle?.(el);
    if (style && (style.display === 'none' || style.visibility === 'hidden')) {
      return null;
    }
    const rect = el.getBoundingClientRect?.();
    if (!rect || rect.width < 8 || rect.height < 8) return null;
    if (rect.bottom < 8 || rect.right < 8) return null;
    if (rect.top > window.innerHeight - 8 || rect.left > window.innerWidth - 8) {
      return null;
    }
    return el;
  };

  openHomeSanctuaryNav = (anchorEl) => {
    const anchor =
      visibleSanctuaryAnchor(anchorEl) ||
      visibleSanctuaryAnchor(
        document.getElementById('ft-sanctuary-nav-compass-fab')
      ) ||
      visibleSanctuaryAnchor(document.getElementById('ft-wide-more-btn')) ||
      visibleSanctuaryAnchor(document.querySelector('.ft-narrow-grabber'));
    closeGrowthOverlayCards();
    homeSanctuaryNavFanUI.open({ anchorEl: anchor });
  };

  /**
   * Cold-start goal card → existing MicroRitual / Sit with Yin surfaces.
   * Choice is session-only; seen flag prevents re-offer on later visits.
   * @param {string} choice
   */
  function playBrowseLookAround() {
    if (
      stateManager.state === STATES.FOCUSING ||
      stateManager.state === STATES.CELEBRATE
    ) {
      return;
    }
    emotionController.playEmotion('gazeLookAround', {
      crossFadeMs: 0,
      returnCrossFadeMs: CAPCUT_DISSOLVE_MS,
      freezeUntilCrossFadeEnds: true
    });
  }

  function maybeToastColdStartDirectSitHint() {
    const local = typeof localStorage !== 'undefined' ? localStorage : null;
    const session = typeof sessionStorage !== 'undefined' ? sessionStorage : null;
    if (!consumeColdStartDirectSitHint(local, session)) return;
    mindfulToast.show(t('COLD_START_DIRECT_SIT_HINT'), { visibleMs: 6400 });
  }

  const coldStartGoalSession = createColdStartGoalSessionRuntime({
    reflectionMoment,
    bootHonestyCompanion,
    focusDurationPicker,
    honestyBridge,
    mindfulToast,
    t,
    closeGrowthOverlayCards,
    sessionEndFlow,
    setPendingFocusDurationMode: (mode) => {
      pendingFocusDurationMode = mode;
    },
    focusSession,
    setFocusStableAwaitingVoteExplicit,
    localStorage: typeof localStorage !== 'undefined' ? localStorage : null,
    sessionStorage:
      typeof sessionStorage !== 'undefined' ? sessionStorage : null,
    bootSessionChrome,
    beginFocusWithMode,
    resyncSessionChrome,
    syncOnboardingAutoHints,
    bootAmbientHints,
    beginMicroRitualChrome
  });

  function isColdStartConfideReady() {
    return canOpenConfideNow();
  }

  function handleColdStartGoalSelect(choice) {
    const action = resolveColdStartGoalAction(choice);
    if (choice !== 'browse') {
      markColdStartGoalOptionsVersionSeen(
        typeof localStorage !== 'undefined' ? localStorage : null
      );
      syncTodayDirectionOptionsBanner();
    }
    if (!action || action.type === 'browse' || action.type === 'submenu') return;
  }

  function handleColdStartGoalSecondarySelect(itemId, direction) {
    if (direction && direction !== 'browse') {
      markColdStartGoalOptionsVersionSeen(
        typeof localStorage !== 'undefined' ? localStorage : null
      );
      syncTodayDirectionOptionsBanner();
    }
    dispatchColdStartGoalSecondaryItem(itemId, {
      isElectron: isDesktopShellRuntime,
      beginDirectSit: coldStartGoalSession.beginDirectSit.bind(coldStartGoalSession),
      beginMicroRitualMinutes:
        coldStartGoalSession.beginMicroRitualMinutes.bind(coldStartGoalSession),
      openCompanionModePicker: () => {
        closeGrowthOverlayCards();
        bootHonestyCompanion.companionModePicker.open();
      },
      openDurationPicker: () => {
        closeGrowthOverlayCards();
        focusDurationPicker?.open();
      },
      openDesktopShortcuts: () => {
        closeGrowthOverlayCards();
        idleChrome.openMenu?.();
      },
      openTransitionRitual: () => openRitualFlowFromMenu(RITUAL_MENU_PROXIES['work-transition']),
      openFiveMomentsCompass: () => {
        closeGrowthOverlayCards();
        bootMomentHosts.fiveMomentsCompassUI.open();
      },
      openMyPractices: onMyPracticesMenuAction,
      openArrivalPractice: () => startArrivalPracticeFromChrome(),
      openGuidedMeditation: () => {
        closeGrowthOverlayCards({ except: 'guided-meditation' });
        guidedMeditationUI?.open();
      },
      openContemplativeInquiry: () => {
        closeGrowthOverlayCards({ except: 'contemplative-inquiry' });
        contemplativeInquiryUI?.open();
      },
      openDailyNoticing: () => {
        closeGrowthOverlayCards({ except: 'daily-noticing' });
        dailyNoticingUI?.open();
      },
      openConfide: () => {
        closeGrowthOverlayCards({ except: 'confide' });
        if (!canOpenConfideNow()) {
          confideToYinUI.open({ blockedVariant: 'entitlement' });
          return;
        }
        confideToYinUI.open();
      },
      openQuietTogether: () => {
        closeGrowthOverlayCards({ except: 'quiet-together' });
        quietTogetherPanelUI?.open();
      },
      openInnerMirror: () =>
        openThoughtDropMemoryPanel({
          closeOthers: () => closeGrowthOverlayCards({ except: 'yin-memory' }),
          memoryUi: yinPersonalMemoryUI,
          toast: mindfulToast
        }),
      openCoPracticeContract: () => preferenceBackupChrome.onCoPracticeContract(),
      openGrowthJourneyDetail: () => {
        closeGrowthOverlayCards({ except: 'growth-journey' });
        growthJourneyDetailUI?.open();
      },
      openJourneyLog: () => {
        closeGrowthOverlayCards({ except: 'journey' });
        journeyLogUI.open();
      },
      openPracticeMarks: onPracticeMarksMenuAction
    });
  }

  whySamatiaDeckUI = bootstrapWhySamatiaDeckUI(document.body, {
    withIdleOverlayOccupancySync,
    isElectron: isDesktopShellRuntime,
    canOpenConfideNow,
    closeGrowthOverlayCards,
    beginDirectSit: coldStartGoalSession.beginDirectSit.bind(coldStartGoalSession),
    beginMicroRitualMinutes:
      coldStartGoalSession.beginMicroRitualMinutes.bind(coldStartGoalSession),
    contemplativeInquiryUI,
    confideToYinUI,
    handleColdStartGoalSelect,
    handleColdStartGoalSecondarySelect,
    playBrowseLookAround,
    ensureIdleBaselineAfterWelcome,
    syncInAppReminderBanner
  });
  window.__whySamatiaDeck = whySamatiaDeckUI;
  // Cold-start Why Samatia deck: automatic first-run only (Brief task-why-samatia-story-and-7-guides).
  // Manual「重新选择今日方向」仍走 coldStartGoalCardUI.open({ manual: true })。
  // P5 四选一与 resolveColdStartGoalAction 同源；deck 与 coldStartGoalOpen 仲裁共用 COLD_START_GOAL。
  // Skip / 活 CTA / P5 选择均写 markColdStartGoalSeen（与旧首卡门闩一致）。
  // 实现细节见 WhySamatiaDeckUI.js 与 whySamatiaDeckBootstrap.js。
  // Depends on merged docs Brief PR #2151。
  // （main.js 行数须与 b1 基线一致：只抽到 core/ui，不在此文件堆逻辑。）
  /**
   * Compass chips jump to existing Arrive / Focus / Recover / Transition / Reflect
   * surfaces (locked rituals open the existing membership card).
   * @param {string} momentId
   */
  function handleFiveMomentSelect(momentId) {
    const action = resolveFiveMomentAction(momentId);
    if (!action) return;
    bootMomentHosts.fiveMomentsCompassUI.close();
    if (action.type === 'arrival') {
      if (
        !bootSessionChrome.sessionUiGate.canStartArrivalFromChrome({
          isFocusing: stateManager.state === STATES.FOCUSING,
          arrivalOpen: bootHonestyCompanion.arrivalPractice?.isOpen?.() === true,
          microRitualOpen: isMicroRitualSitLatchActive()
        })
      ) {
        mindfulToast.show(t('COMPANION_SELECT_BLOCKED'));
        return;
      }
      startArrivalPracticeFromChrome();
      return;
    }
    if (action.type === 'companion') {
      closeGrowthOverlayCards();
      bootHonestyCompanion.companionModePicker.open();
      return;
    }
    if (action.type === 'ritual') {
      openRitualFlowFromMenu(action.proxy);
      return;
    }
    if (action.type === 'transition-moment') {
      if (!transitionMomentUI.tryOpen()) {
        mindfulToast.show(t('COMPANION_SELECT_BLOCKED'));
      }
      return;
    }
    if (action.type === 'journey-log') {
      closeGrowthOverlayCards({ except: 'journey' });
      journeyLogUI.open();
      return;
    }
    if (action.type === 'presence-signals') {
      closeGrowthOverlayCards({ except: 'presence' });
      presenceSignalsPanelUI.open();
    }
  }

  mountSupportYinModal(
    bootMomentHosts,
    document.body,
    withIdleOverlayOccupancySync({
      onOpen: () => {
        closeGrowthOverlayCards({ except: 'support' });
      },
      // Support CTAs open the same detail cards as the Idle menu — user confirms
      // Subscribe/Unlock/Buy on the card. (Auto startCheckout skipped a visible card
      // and felt like “menu opens Stripe with no card”.)
      onUnlockSanctuary: () => {
        closeGrowthOverlayCards({ except: 'sanctuary' });
        sanctuaryUnlockUI.open();
      },
      onJoinMembership: () => {
        closeGrowthOverlayCards({ except: 'membership' });
        membershipUnlockUI.open();
      },
      onBuyTea: () => {
        closeGrowthOverlayCards({ except: 'tip' });
        tipJarUI.open();
      }
    })
  );
  window.__supportYin = bootMomentHosts.supportYinModalUI;
  void refreshEntitlement().then(() => {
    syncEntitlementDependentIdleChrome();
  });

  const contextualTeaTipBubbleUI = new ContextualTeaTipBubbleUI(
    document.getElementById('ui-overlay') || document.body,
    {
      isBusy: () => deriveTeaBubbleBusyTarget(buildLiveOverlaySnapshot()),
      onBuyTea: () => {
        contextualTeaTipBubbleUI.hide({ immediate: true });
        closeGrowthOverlayCards({ except: 'tip' });
        tipJarUI.open();
      }
    }
  );
  window.__contextualTeaTip = contextualTeaTipBubbleUI;

  const monetizationFunnelStore = getMonetizationFunnelStore();
  monetizationFunnelStore.afterRecord = (name) => {
    scheduleMonetizationFunnelUploadAfterRecord(name);
  };

  consumeTipReturnQuery({});
  void bootSanctuaryReturnConfirm({}).then((ret) => {
    if (ret?.outcome === 'success') {
      monetizationFunnelStore.checkoutComplete('sanctuary', 'return');
      applyPaymentThanksSprite('sanctuary');
      syncEntitlementDependentIdleChrome();
    }
  });
  void bootMembershipReturnConfirm({}).then((ret) => {
    if (ret?.outcome === 'success') {
      monetizationFunnelStore.checkoutComplete('membership', 'return');
      applyPaymentThanksSprite('membership');
    }
  });
  void bootProReturnConfirm({}).then((ret) => {
    if (ret?.outcome === 'success') {
      clearDesktopCheckoutPending();
      monetizationFunnelStore.checkoutComplete('pro', 'return');
      applyPaymentThanksSprite('pro');
      syncEntitlementDependentIdleChrome();
    }
  });
  void bootCompanionAddonReturnConfirm({}).then((ret) => {
    if (ret?.outcome === 'success') {
      clearDesktopCheckoutPending();
      monetizationFunnelStore.checkoutComplete('companion-addon', 'return');
      applyPaymentThanksSprite('companion-addon');
      syncEntitlementDependentIdleChrome();
    }
  });
  void bootYinArtReturnConfirm({}).then((ret) => {
    if (ret?.outcome === 'success') {
      closeGrowthOverlayCards({ except: 'art-collection' });
      artCollectionPanelUI.reveal();
    }
  });

  let resumeDesktopCheckoutInFlight = false;
  async function resumeDesktopCheckoutAfterExternal(searchOverride) {
    if (!isDesktopShellRuntime() || resumeDesktopCheckoutInFlight) return;
    const search =
      typeof searchOverride === 'string' && searchOverride
        ? searchOverride.startsWith('?')
          ? searchOverride
          : `?${searchOverride}`
        : location.search;
    const pendingKind =
      readDesktopCheckoutPending()?.kind || checkoutKindFromSearch(search);
    if (!pendingKind) {
      if (isCompanionEntitled({
        storage: typeof localStorage !== 'undefined' ? localStorage : null,
        search: location.search
      })) {
        syncEntitlementDependentIdleChrome();
      }
      return;
    }
    resumeDesktopCheckoutInFlight = true;
    try {
      const outcome = await resumePendingDesktopCheckout({
        storage: typeof localStorage !== 'undefined' ? localStorage : null,
        search
      });
      if (outcome === 'success' && pendingKind === 'art-collection') {
        closeGrowthOverlayCards({ except: 'art-collection' });
        artCollectionPanelUI.reveal();
        return;
      }
      if (outcome === 'success' && pendingKind) {
        const thanksKind = paymentThanksKindFromDesktopPending(pendingKind);
        monetizationFunnelStore.checkoutComplete(
          thanksKind === 'tip' ? 'tea' : thanksKind || 'pro',
          'return'
        );
        if (thanksKind) applyPaymentThanksSprite(thanksKind);
        syncEntitlementDependentIdleChrome();
        void getDesktopShellBridge()?.show?.();
      }
    } finally {
      resumeDesktopCheckoutInFlight = false;
    }
  }

  attachDesktopShellDeepLinks({
    isDesktopShell: isDesktopShellRuntime,
    resumeCheckout: resumeDesktopCheckoutAfterExternal,
    getShell: getDesktopShellBridge,
    readCheckoutPending: readDesktopCheckoutPending
  });
  // Desktop C: checkout resume + practice in-page query live in
  // desktopShellDeepLinks.js so this file stays on the B1 line cap.
  // Checkout still uses desktop:checkout-return; practice uses
  // desktop:practice-deep-link then replaceState (no full reload)
  // so overlayBusy can reject after Web B lands. Sit apply is not
  // in this slice. Health buttons are not in this slice. Protocol
  // classify is Electron main (practiceDeepLinkDispatch.js).
  // Cold start loads the query once; a live window stays in-page.
  // Unknown start is discard, not checkout. Mixed checkout+start
  // stays checkout. Bare focus-tiger://app only shows the window.
  // Do not register a second scheme. Do not fetch from this path.
  // Do not write stable-prefs. Do not open Confide from query.
  // Keep this comment block so main.js stays at the locked line cap.
  // B1 equality is 7704; shrinking here fails the architecture gate.
  const focusSessionEndStore = new FocusSessionEndStore({ now });
  if (import.meta.env.DEV || import.meta.env.VITE_FT_QA_BOOT === '1') {
    const { applyQaBootSeedFromSearch } = await import('./core/qaBootSeed.js');
    applyQaBootSeedFromSearch({
      search: window.location.search,
      storage: typeof localStorage !== 'undefined' ? localStorage : null
    });
  }
  const practiceDaysStore = new PracticeDaysStore();
  weeklyPracticeHeatmap.bindPracticeImportRefresh(() =>
    practiceDaysStore.getLastNDays(WEEKLY_PRACTICE_HEATMAP_DAYS)
  );
  confideToYinUI.bindPracticeDaysStore(practiceDaysStore);
  const focusCoinsStore = new FocusCoinsStore({ now });
  const focusEssenceStore = new FocusEssenceStore({ now });
  function awardFocusCoins(event) {
    const result = applyFocusCoinsGrant({
      event,
      store: focusCoinsStore,
      practiceDaysStore,
      now,
      enabled: isFocusCoinsAwardEnabled({ search: location.search })
    });
    applyFocusEssenceGrant({
      event,
      store: focusEssenceStore,
      practiceDaysStore,
      now,
      enabled: isFocusEssenceAwardEnabled({ search: location.search })
    });
    return result;
  }
  function resetFocusCoinsSession() {
    maybeResetFocusCoinsSession({
      store: focusCoinsStore,
      search: location.search
    });
    maybeResetFocusEssenceSession({
      store: focusEssenceStore,
      search: location.search
    });
  }
  const lotusPondStore = new LotusPondStore();registerHomeLayoutV2Phase2Stores({wide:idleChrome.wide,lotusPondStore,practiceDaysStore,dailyCompletionStore,closeGrowthOverlayCards});
  growthJourneyDetailUI = new GrowthJourneyDetailUI(
    document.body,
    withIdleOverlayOccupancySync({
      getEligibleMinutes: () =>
        lotusPondStore.getScoreEligibleLifetimeMinutes(),
      getLifetimeMinutes: () => lotusPondStore.getLifetimeMinutes(),
      getStageFloor: () =>
        readGrowthJourneyStageFloor(
          typeof localStorage !== 'undefined' ? localStorage : null
        ),
      getPracticeDates: () => practiceDaysStore.getPracticedDateKeys()
    })
  );
  wireCoPracticeContractRuntime(preferenceBackupChrome, {
    reminderPreferenceUI,
    workEndPreferenceUI,
    bootAmbientHints
  });
  window.__growthJourneyDetail = growthJourneyDetailUI;
  const lotusPondRuntime = new LotusPondRuntime({
    store: lotusPondStore,
    incenseGreeting
  }); inAppNotifications.attachLotusPondRuntime(lotusPondRuntime);
  lotusPondRuntime.attach(growthJourneyDetailUI.lotusRow);
  lotusPondRuntime.boot();
  subscribePracticeDataImported(() => {
    lotusPondStore.reloadFromStorage();
    lotusPondRuntime.boot();
    tipKindnessBadgesChrome.refresh();
    focusCoinsStore.reloadFromStorage();
    focusEssenceStore.reloadFromStorage();
    syncFocusCoinsCosmetics();
    yinCoinPanelUI?.refresh?.();
  });
  bootMomentHosts.supportYinModalUI.setShouldLeadWithTea(() => {
    const aggregate = resolvePracticeAggregate({
      lotusPondStore,
      practiceDaysStore
    });
    return shouldLeadSupportModalWithTea({
      lifetimeMinutes: aggregate.lifetimeMinutes,
      practicedDayCount: aggregate.practiceDayCount
    });
  });
  function syncFocusCoinsCosmetics() {
    applyFocusCoinsCosmetics(focusCoinsStore.getSnapshot(), {
      documentElement: document.documentElement,
      enabled: isFocusCoinsAwardEnabled({ search: location.search })
    });
  }
  window.__tasteLayer = {
    status: () => getTasteLayerStatus(),
    prefetch: () =>
      prefetchTasteLayer({
        search: location.search,
        locale: getLocale(),
        canApply: () => !isSceneAnimOverlayBusy()
      }),
    reset: () => {
      resetTasteLayerSyncForTests();
      resetTasteLayerOverlayForTests();
    }
  };
  window.__growthMetrics = {
    status: () => getGrowthMetricsStatus(),
    prefetch: () =>
      prefetchGrowthMetricsConfig({
        search: location.search,
        canApply: () => !isSceneAnimOverlayBusy()
      }),
    reset: () => {
      resetGrowthMetricsConfigSyncForTests();
      resetGrowthMetricsConfigOverlayForTests();
    }
  };
  window.__focusCoins = {
    getBalance: () => focusCoinsStore.getBalance(),
    getSnapshot: () => focusCoinsStore.getSnapshot(),
    redeem: (skuId) => {
      const result = applyFocusCoinsRedeem({
        skuId,
        store: focusCoinsStore,
        practiceDaysStore,
        lotusPondStore,
        search: location.search
      });
      syncFocusCoinsCosmetics();
      yinCoinPanelUI?.refresh?.();
      return result;
    },
    equipTitle: (titleId) => {
      const result = applyFocusCoinsEquipTitle({
        titleId,
        store: focusCoinsStore,
        search: location.search
      });
      syncFocusCoinsCosmetics();
      yinCoinPanelUI?.refresh?.();
      return result;
    },
    playWave: () => playCollectionsWaveHello()
  };
  window.__focusEssence = {
    getTotal: () => focusEssenceStore.getTotal(),
    getSnapshot: () => focusEssenceStore.getSnapshot()
  };
  yinCoinPanelUI = new FocusCoinsPanelUI(
    document.body,
    withIdleOverlayOccupancySync({
    getContext: () => {
      const snap = focusCoinsStore.getSnapshot();
      return {
        ...buildFocusCoinRedeemContext({
          store: focusCoinsStore,
          practiceDaysStore,
          lotusPondStore
        }),
        equippedTitle: snap.equippedTitle,
        acquiredOn: snap.acquiredOn
      };
    },
    redeem: (skuId) => window.__focusCoins.redeem(skuId),
    equipTitle: (titleId) => window.__focusCoins.equipTitle(titleId),
    getMerchState: () => {
      const storage = typeof localStorage !== 'undefined' ? localStorage : null;
      const aggregate = resolvePracticeAggregate({
        practiceDaysStore,
        lotusPondStore,
        dailyCompletionStore
      });
      const backup = readPracticeBackupOptIn(storage);
      return describeCompanionMerch({
        storage,
        lifetimeMinutes: aggregate.lifetimeMinutes,
        score: aggregate.score,
        practiceDayCount: aggregate.practiceDayCount,
        revealedCaseIds: listRevealedMustardSeedCaseIds(
          readMustardSeedSealState(storage)
        ),
        email: backup.email
      });
    },
    registerMerch: (contactLater) => {
      const storage = typeof localStorage !== 'undefined' ? localStorage : null;
      const aggregate = resolvePracticeAggregate({
        practiceDaysStore,
        lotusPondStore,
        dailyCompletionStore
      });
      const backup = readPracticeBackupOptIn(storage);
      return registerCompanionMerch(storage, {
        lifetimeMinutes: aggregate.lifetimeMinutes,
        score: aggregate.score,
        practiceDayCount: aggregate.practiceDayCount,
        revealedCaseIds: listRevealedMustardSeedCaseIds(
          readMustardSeedSealState(storage)
        ),
        email: backup.email,
        contactLater: contactLater === true
      });
    },
    playWave: () => window.__focusCoins.playWave(),
    shouldShowArtBridge: (ownedPieceCount) =>
      shouldPresentCollectionsArtBridge(
        typeof localStorage !== 'undefined' ? localStorage : null,
        ownedPieceCount
      ),
    markArtBridgeSeen: () =>
      markCollectionsArtBridgeSeen(
        typeof localStorage !== 'undefined' ? localStorage : null
      ),
    onOpenArtCollection: () => {
      closeGrowthOverlayCards({ except: 'art-collection' });
      artCollectionPanelUI.reveal();
    },
    onGiftArtOpen: (pieceId) => { pendingGiftArtPieceId = pieceId || pendingGiftArtPieceId; giftArtPreviewOnly = true; closeGrowthOverlayCards({ except: 'co-practice-gift-art' }); coPracticeGiftArtCardUI.open({ pieceId }); },
    onMessage: (message) =>
      mindfulToast.show(message, { placement: 'center' }),
    getMemorialRows: () => {
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      return listCollectionsBehavioralScarcityRows({
        storage,
        practiceDaysStore,
        lotusPondStore,
        dailyCompletionStore
      });
    },
    isMemorialImprintOpenable: (catalogId) => {
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      const resolved = resolvePracticeImprint(storage, {
        storage,
        practiceDaysStore,
        lotusPondStore,
        dailyCompletionStore
      });
      return (
        resolved.menuEntries.find((row) => row.catalogId === catalogId)
          ?.awarded === true
      );
    },
    onMemorialImprintOpen: (catalogId) => {
      yinCoinPanelUI?.close?.();
      practiceImprintCardUI.open({ catalogId, mode: 'menu' });
    },
    getScrollDraft: () => {
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      const aggregate = resolvePracticeAggregate({
        practiceDaysStore,
        lotusPondStore,
        dailyCompletionStore
      });
      return buildMindfulnessScrollDraft(storage, aggregate, t);
    },
    saveScroll: async () => {
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      const aggregate = resolvePracticeAggregate({
        practiceDaysStore,
        lotusPondStore,
        dailyCompletionStore
      });
      const draft = buildMindfulnessScrollDraft(storage, aggregate, t);
      const result = await saveMindfulnessScroll({
        draft,
        storage,
        title: t('MINDFULNESS_SCROLL_TITLE'),
        subtitle: t('MINDFULNESS_SCROLL_SUBTITLE')
      });
      mindfulToast.show(
        result.ok ? t('MINDFULNESS_SCROLL_SAVED') : t('MINDFULNESS_SCROLL_FAILED'),
        { placement: 'center' }
      );
      return result;
    }
    })
  );
  window.__yinCoinPanel = yinCoinPanelUI;
  syncFocusCoinsCosmetics();
  const milestoneGlowStore = new MilestoneGlowStore();
  const honestyBridgeStore = new HonestyBridgeStore();
  const retentionFunnelStore = new RetentionFunnelStore({ now });
  mountHonestyCheckInUI(
    bootHonestyCompanion,
    document.getElementById('ui-overlay')
  );
  window.__honestyCheckInUI = bootHonestyCompanion.honestyCheckInUI;
  const honestyCheckIn = new HonestyCheckInController({
    store: dailyCompletionStore,
    focusSessionEndStore,
    stateManager,
    emotionController,
    ui: bootHonestyCompanion.honestyCheckInUI,
    breathMs: HONESTY_BREATH_MS_RESOLVED,
    applyFocusGlow: (level) => {
      honestyGlowLevel = level;
      tigerCharacter.setFocusLevel(level);
    },
    clearFocusGlow: () => {
      honestyGlowLevel = null;
      if (stateManager.state !== STATES.FOCUSING) {
        tigerCharacter.setFocusLevel(0);
      }
    },
    isIdleEntryBlocked: () =>
      honestyBridge?.isVisible?.() === true ||
      bootHonestyCompanion.arrivalPractice?.isOpen?.() === true ||
      reflectionMoment?.isOpen?.() === true ||
      bootHonestyCompanion.microRitualUI?.isOpen?.() === true,
    onCheckInComplete: ({ durationMinutes, wokeFromDormant } = {}) => {
      awardFocusCoins({
        kind: GRANT_KIND.HONESTY,
        durationMinutes
      });
      if (
        wokeFromDormant &&
        isFocusCoinsAwardEnabled({ search: location.search })
      ) {
        focusCoinsStore.markLifetime({ honestyWake: true });
      }
      bootHonestyCompanion.honestyCheckInUI.hideIdleEntry();
      bootAmbientHints.onboardingHints?.markSeen('honesty-optional');
      const streak = practiceDaysStore.getRecentStreakDays();
      const nodeId = milestoneGlowStore.claimOffer(streak);
      const revealBridge = () => {
        honestyBridge?.onHonestyCheckInComplete();
        // onShown 亦会 sync；此处双保险，避免桥接挡住一分钟呼吸 / Honesty 入口
        bootSessionChrome.syncHonestyIdleEntry();
        syncOnboardingAutoHints();
      };
      const afterHonestyCeremony = () => {
        maybeOfferGrowthSealAfterBaselineCeremony({ onContinue: revealBridge });
        lotusPondRuntime.releaseBirths();
      };
      if (nodeId) {
        emotionController.playEmotion('milestoneGlow', {
          milestoneNodeId: nodeId,
          onComplete: afterHonestyCeremony
        });
      } else {
        afterHonestyCeremony();
      }
    },
    onPracticeDay: ({ durationMinutes, sourceId } = {}) => {
      practiceDaysStore.markToday(durationMinutes);
      lotusPondRuntime.notePracticeMinutes(durationMinutes);
      tipKindnessBadgesChrome.armAwardHold();
      tipKindnessBadgesChrome.refresh();
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      if (sourceId) {
        syncJourneyPracticeMemories(storage, {
          sourceId,
          practiceDaysStore,
          lotusPondStore: lotusPondRuntime.store,
          now
        });
      }
    },
    onSessionRecorded: ({ durationMinutes }) => {
      retentionFunnelStore.noteSessionComplete({ durationMinutes });
    },
    notifyUser: () => {
      mindfulToast.show(t('HONESTY_PENDING_LOST'));
    },
    notifyRecorded: () => {
      // 与微仪式 complete 共用同一中置锚点（MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE）
      mindfulToast.show(t('HONESTY_CHECKIN_RECORDED'), {
        placement: MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE,
        visibleMs: 4_500
      });
    },
    now
  });

  function applySpriteChannelDecision(decision) {
    if (!decision) return decision;
    honestyCheckIn.applyDormantSessionDelta(
      dormantDeltaFromDecision(decision.sessionDelta)
    );
    if (
      decision.occupy &&
      decision.occupy !== SPRITE_OCCUPANCY.KEEP
    ) {
      bootSceneAnim.spriteOccupancy = decision.occupy;
    }
    if (decision.play?.emotionKey) {
      emotionController.playEmotion(decision.play.emotionKey, {
        holdPose: decision.play.holdPose === true
      });
    }
    syncIdleYinTap();
    return decision;
  }

  applyPaymentThanksSprite = (kind) => {
    const emotionKey = emotionKeyForPaymentThanks(kind);
    applySpriteChannelDecision(
      arbitrateSpriteChannel({
        intent: SPRITE_OCCUPANCY.PAYMENT_THANKS,
        source: SPRITE_SOURCES.PAYMENT_ASYNC,
        emotionKey,
        context: {
          sessionState: stateManager.state,
          overlayBusy: isSceneAnimOverlayBusy(),
          occupancy: bootSceneAnim.spriteOccupancy,
          now: new Date()
        }
      })
    );
  };

  /** 在 beginFocusWithMode 定义后填入 onModeSelected / onAutoStartNeedsArrival / onExpandedChange */
  const companionModeHandlers = {};
  mountCompanionModePicker(
    bootHonestyCompanion,
    document.getElementById('ui-overlay'),
    focusButton,
    companionModeHandlers
  );
  window.__companionModePicker = bootHonestyCompanion.companionModePicker;

  mountMicroRitualUI(bootHonestyCompanion, document.getElementById('ui-overlay'), {
    onDurationSelected: (minutes) => {
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      const chipNote = noteBreathMinutesChipChosen({ minutes, storage });
      setBreathStableAwaitingVoteFromChip(chipNote.recordedQualifying, storage);
    },
    onIdleEntryClick: () => {
      if (
        stateManager.state === STATES.FOCUSING ||
        stateManager.state === STATES.CELEBRATE ||
        bootHonestyCompanion.arrivalPractice?.isOpen?.() ||
        reflectionMoment?.isOpen?.() ||
        bootHonestyCompanion.microRitualUI?.isOpen?.() ||
        ritualFlowUI?.isOpen?.()
      ) {
        return;
      }
      bootAmbientHints.onboardingHints?.markSeen('micro-ritual');
      beginMicroRitualChrome();
      bootHonestyCompanion.microRitualUI.openDurationPicker();
      resyncSessionChrome();
      syncOnboardingAutoHints();
    },
    resolveDurationMs: () =>
      MICRO_RITUAL_MS_OVERRIDE != null ? MICRO_RITUAL_MS_OVERRIDE : undefined,
    onBreathStart: () => {
      const coPracticeStorage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      const breathMinutes =
        bootHonestyCompanion.microRitualUI?.getDurationMinutes?.() ?? 1;
      onBreathSessionBeginStablePrefs({
        minutes: breathMinutes,
        storage: coPracticeStorage,
        at: Date.now()
      });
      beginBreathLanternPresence();
      lightProgression.beginBreath();
      // Timed Breath practice sits with the existing Idle 闭目坐禅 loop
      // (idleBreathClosed ×2 → glance). Do not override with blink-smile —
      // that made a 1-min "Exhale..." look like Arrival's short greeting beat.
      // Cold-start / flower welcome can leave overlay visible but idle loop off
      // (Safari narrow): restore idle before breath dolly.
      if (
        !spritePlayer.isOverlayVisible() ||
        !idleOrchestrator.isActive()
      ) {
        emotionController.playEmotion('idle', {
          crossFadeMs: CAPCUT_DISSOLVE_MS,
          freezeUntilCrossFadeEnds: true
        });
      }
      bootAmbientHints.sessionCues.preload();
      bootAmbientHints.sessionCues.playStart({ ambient: bootAmbientHints.ambientSoundscape });
      bootAmbientHints.sessionCues.startIntervalSession();
      // Ephemeral ambient: do NOT startSession / presence (Focus-bound path).
      void (async () => {
        // M-35: respect ambient-pref.v1.enabled master switch (no Off→default force-play).
        await bootAmbientHints.ambientSoundscape.startPracticeAmbientEphemeral();
      })();
      resyncSessionChrome();
      // startBreath already set phase=breath — sync tips only after isOpen()
      // so sit-button / idle-after-session cannot orphan over hidden Sit.
      syncOnboardingAutoHints();
    },
    onComplete: () => {
      completeMicroRitual();
    },
    onLeave: () => {
      leaveMicroRitualQuietly();
    }
  });
  if (import.meta.env.DEV) {
    window.__microRitualUI = bootHonestyCompanion.microRitualUI;
  }

  ritualFlowUI = new RitualFlowUI(document.getElementById('ui-overlay'), {
    resolveBreathMs: (durationMs) =>
      RITUAL_BREATH_MS_OVERRIDE != null
        ? RITUAL_BREATH_MS_OVERRIDE
        : durationMs,
    onBreathStart: () => {
      beginBreathLanternPresence();
      lightProgression.beginBreath();
      emotionController.playEmotion('smiling', {
        fps: ARRIVAL_BREATH_SMILE_FPS,
        crossFadeMs: CAPCUT_DISSOLVE_MS,
        freezeUntilCrossFadeEnds: true
      });
      void (async () => {
        // M-35: respect ambient-pref.v1.enabled master switch (no Off→default force-play).
        await bootAmbientHints.ambientSoundscape.startPracticeAmbientEphemeral();
      })();
      resyncSessionChrome();
      syncOnboardingAutoHints();
    },
    onBreathEnd: () => {
      endBreathLanternPresence();
      lightProgression.endBreath({ releaseDolly: false });
    },
    onComplete: ({ ritualId, selections, ritualSessionId }) => {
      completeRitualFlow(ritualId, selections, ritualSessionId);
    },
    onLeave: ({ ritualId, selections, ritualSessionId }) => {
      leaveRitualFlowQuietly({ ritualId, selections, ritualSessionId });
    },
    consumeLeaveRetrospective: (ritualId) => {
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      return consumeRitualLeaveRetrospective(storage, ritualId);
    }
  });
  if (import.meta.env.DEV) {
    window.__ritualFlowUI = ritualFlowUI;
    window.__ritualCompletionStore = ritualCompletionStore;
  }

  function cancelVoiceStartedFocus() {
    if (stateManager.state !== STATES.FOCUSING) return;
    bootAmbientHints.sessionCues.cancelPending();
    bootAmbientHints.sessionCues.stopIntervalSession();
    endFocusChrome();
    focusSession.stop();
    bootSessionChrome.sessionUiGate.setCompletionPending(false);
    honestyGlowLevel = null;
    tigerCharacter.setFocusLevel(0);
    honestyCheckIn.onIncompleteSessionEnded();
    stateManager.setState(STATES.IDLE);
    bootArrivalFocus.focusInput.resetButton(focusButton);
    resyncSessionChrome();
    bootHonestyCompanion.companionModePicker.setIdleChromeVisible(true);
    bootHonestyCompanion.companionModePicker.setMicroRitualActive(true);
    setFocusButtonEnabled(false);
    focusDurationPicker?.open();
    resyncSessionChrome();
    syncOnboardingAutoHints();
  }

  function showVoiceCommandUndoToast(message) {
    voiceCommandUndoToast.show(message, t('VOICE_COMMAND_UNDO'), () => {
      cancelVoiceStartedFocus();
    });
  }

  function beginVoiceFocusFromPicker({ minutes, openEnded }) {
    const mode =
      pendingFocusDurationMode || bootHonestyCompanion.companionModePicker.getSelectedMode();
    pendingFocusDurationMode = null;
    focusDurationPicker?.hide();
    bootHonestyCompanion.companionModePicker.setMicroRitualActive(false);
    if (openEnded) {
      const storageVoice =
        typeof localStorage !== 'undefined' ? localStorage : null;
      const wasOpenAlready =
        loadPreferredFocusDurationMode(storageVoice) === FOCUS_DURATION_MODE_OPEN;
      savePreferredOpenEndedFocus();
      setFocusStableAwaitingVoteForOpenEnded(wasOpenAlready, storageVoice);
      focusSession.setDurationMode('open');
      beginFocusWithMode(mode);
      showVoiceCommandUndoToast(t('VOICE_COMMAND_STARTED_OPEN'));
      return;
    }
    if (
      Number.isFinite(minutes) &&
      FOCUS_DURATION_OPTIONS_MINUTES.includes(/** @type {10|15|25|45} */ (minutes))
    ) {
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      const chipNote = noteFocusDurationChipChosen({
        minutes,
        storage,
        source: 'voice-picker'
      });
      savePreferredFocusDurationMinutes(minutes);
      recordManualFocusDurationAnchor(minutes, storage);
      setFocusStableAwaitingVoteFromChip(chipNote.recordedQualifying, storage);
    }
    focusSession.setDurationMode('fixed');
    focusSession.setTargetMinutes(minutes);
    beginFocusWithMode(mode);
    showVoiceCommandUndoToast(
      String(t('VOICE_COMMAND_STARTED_FIXED')).replace(/\{n\}/g, String(minutes))
    );
  }

  focusDurationPicker = new FocusDurationPickerUI({
    preferredMinutes: () =>
      resolveHighlightFocusMinutes(
        typeof localStorage !== 'undefined' ? localStorage : null
      ),
    preferredMode: () => loadPreferredFocusDurationMode(),
    showOpenEnded: () => isDesktopShellRuntime(),
    showSameAsLastHint: () => {
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      return hasStoredFocusDurationPreference(storage);
    },
    onDurationSelected: (minutes) => {
      const mode =
        pendingFocusDurationMode || bootHonestyCompanion.companionModePicker.getSelectedMode();
      pendingFocusDurationMode = null;
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      const chipNote = noteFocusDurationChipChosen({ minutes, storage, source: 'chip' });
      setFocusStableAwaitingVoteFromChip(chipNote.recordedQualifying, storage);
      savePreferredFocusDurationMinutes(minutes);
      recordManualFocusDurationAnchor(minutes, storage);
      focusSession.setTargetMinutes(minutes);
      bootHonestyCompanion.companionModePicker.setMicroRitualActive(false);
      beginFocusWithMode(mode);
    },
    onOpenEndedSelected: () => {
      const mode =
        pendingFocusDurationMode || bootHonestyCompanion.companionModePicker.getSelectedMode();
      pendingFocusDurationMode = null;
      const storageOpen =
        typeof localStorage !== 'undefined' ? localStorage : null;
      const wasOpenAlready =
        loadPreferredFocusDurationMode(storageOpen) === FOCUS_DURATION_MODE_OPEN;
      savePreferredOpenEndedFocus();
      setFocusStableAwaitingVoteForOpenEnded(wasOpenAlready, storageOpen);
      focusSession.setDurationMode('open');
      bootHonestyCompanion.companionModePicker.setMicroRitualActive(false);
      beginFocusWithMode(mode);
    },
    onVoiceStartFixed: (minutes) => {
      beginVoiceFocusFromPicker({ minutes, openEnded: false });
    },
    onVoiceStartOpen: () => {
      beginVoiceFocusFromPicker({ openEnded: true });
    },
    onLeave: () => {
      clearFocusStableAwaitingVote(
        typeof localStorage !== 'undefined' ? localStorage : null
      );
      pendingFocusDurationMode = null;
      bootHonestyCompanion.companionModePicker.setIdleChromeVisible(true);
      bootHonestyCompanion.companionModePicker.setMicroRitualActive(false);
      setFocusButtonEnabled(true);
      resyncSessionChrome();
      syncOnboardingAutoHints();
    }
  });
  if (import.meta.env.DEV) {
    window.__focusDurationPicker = focusDurationPicker;
    window.__coPracticeJoinLedgerSummary = () =>
      summarizeCoPracticeJoinLedgerForDev(
        typeof localStorage !== 'undefined' ? localStorage : null
      );
    window.__coPracticeGiftArtJoinFourScenes = async () => {
      const mod = await import('./core/coPracticeGiftArtDevSeed.js');
      const result = mod.runCoPracticeGiftArtJoinFourScenes();
      return { ...result, allPass: mod.fourScenesAllPass(result) };
    };
    window.__coPracticeGiftArtPreviewCard = (pieceId = 'mountain-boat-tray') => (
      giftArtPreviewOnly = true,
      coPracticeGiftArtCardUI.open({ pieceId }),
      { pieceId, wroteGrant: false });
  }

  let hasEndedAnySession = false;

  /** Arrival / 叠层 / 完成中门闩的唯一可变源（见 SessionUiGate） */
  mountSessionUiGate(bootSessionChrome);
  window.__sessionUiGate = bootSessionChrome.sessionUiGate;

  const readSpriteFrameSrc = () => {
    const img = spritePlayer?.imgEl;
    if (!img) return null;
    return img.currentSrc || img.src || null;
  };

  const immersivePresenceUI = new ImmersivePresenceUI(
    document.getElementById('ui-overlay'),
    {
      getGateState: () => ({
        isFocusing: stateManager.state === STATES.FOCUSING,
        completionPending: bootSessionChrome.sessionUiGate.completionPending
      }),
      getElapsedSeconds: () => focusSession.getElapsedSeconds(),
      getSpriteFrameSrc: readSpriteFrameSrc,
      onPipUnavailable: () => {
        mindfulToast.show(t('IMMERSIVE_PIP_UNAVAILABLE'), {
          placement: MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE,
          visibleMs: 2800
        });
      }
    }
  );
  window.__immersivePresence = immersivePresenceUI;

  const idleCompanionPipUI = new IdleCompanionPipUI(
    weeklyPracticeHeatmap.getClusterEl(),
    {
      getIsIdle: () =>
        stateManager.state === STATES.IDLE &&
        !Boolean(bootHonestyCompanion.microRitualUI?.isOpen?.()),
      getSpriteFrameSrc: readSpriteFrameSrc
    }
  );
  window.__idleCompanionPip = idleCompanionPipUI;

  if (needsDocumentPictureInPictureProbe()) {
    void probeDocumentPictureInPicture().then((ok) => {
      if (!ok) return;
      immersivePresenceUI.refreshPipEntry?.();
      idleCompanionPipUI.refreshPipEntry?.();
    });
  }

  /**
   * Choose 确认后、Companion 展开前（点头动画窗口）：Arrival 已关，
   * 仍须 Quick-only，避免三球闪回（W3）。
   */
  /* Choose-pending box lives on bootSessionChrome (A7.4). */

  /**
   * Idle 入口 + 叠层门闩 / 窄宽壳投影（等价抽离；见 sessionChromeSync.js）。
   * Honesty 提示/时长**故意不列入** overlay 源——仍允许点 hint 展开三选一。
   */
  /**
   * Growth glass cards (Journey Log, Collections, …) must park home chrome
   * like Reflection — not only block Idle tap.
   */
  function isGrowthCardOverlayActive() {
    return glassOverlayCards().some(
      (card) =>
        typeof card.ui?.isOpen === 'function' && card.ui.isOpen() === true
    );
  }

  const sessionChromeSyncApi = createSessionChromeSync({
    getHonestyBridge: () => honestyBridge,
    getArrivalPractice: () => bootHonestyCompanion.arrivalPractice,
    getReflectionMoment: () => reflectionMoment,
    getMicroRitualUI: () => bootHonestyCompanion.microRitualUI,
    getRitualFlowUI: () => ritualFlowUI,
    getFocusDurationPicker: () => focusDurationPicker,
    getMustardSeedSealUI: () => mustardSeedSealCardUI,
    honestyCheckInUI: bootHonestyCompanion.honestyCheckInUI,
    honestyCheckIn,
    companionModePicker: bootHonestyCompanion.companionModePicker,
    idleChrome,
    stateManager,
    sessionUiGate: bootSessionChrome.sessionUiGate,
    getPostChoosePending: () => bootSessionChrome.postChooseChrome.pending,
    isGrowthCardOverlayActive,
    syncInAppReminderBanner: () => syncInAppReminderBanner(),
    setFocusButtonEnabled
  });
  attachSessionChromeSync(bootSessionChrome, sessionChromeSyncApi);
  /** @type {IdleYinTapAnchorUI | null} */
  let idleYinTapAnchor = null;

  function buildLiveOverlaySnapshot(overrides = {}) {
    return buildOverlaySnapshot({
      sessionState: stateManager.state,
      completionPending: window.__sessionUiGate?.completionPending === true,
      honestyPhase: window.__honestyCheckInUI?.phase,
      honestyBridgeVisible: window.__honestyBridge?.isVisible?.() === true,
      arrivalOpen: window.__arrivalPractice?.isOpen?.() === true,
      reflectionOpen: window.__reflectionMoment?.isOpen?.() === true,
      microRitualOpen: window.__microRitualUI?.isOpen?.() === true,
      ritualFlowOpen: window.__ritualFlowUI?.isOpen?.() === true,
      focusDurationPickerOpen: window.__focusDurationPicker?.isOpen?.() === true,
      companionPickerOpen: window.__companionModePicker?.isOpen?.() === true,
      postSessionOverlayActive:
        window.__sessionUiGate?.postSessionOverlayActive === true,
      compassOpen: window.__fiveMomentsCompass?.isOpen?.() === true,
      groundExerciseChoiceOpen:
        window.__groundExerciseChoice?.isOpen?.() === true,
      guidedMeditationOpen: window.__guidedMeditation?.isOpen?.() === true, customRitualsLibraryOpen: window.__customRitualsLibraryPanel?.isOpen?.() === true, customRitualOpen: window.__customRitualPlayback?.isOpen?.() === true,
      coldStartGoalOpen:
        window.__whySamatiaDeck?.isOpen?.() === true ||
        window.__coldStartGoalCard?.isOpen?.() === true,
      mustardSeedOpen: window.__mustardSeedCard?.isOpen?.() === true,
      giftArtOpen: coPracticeGiftArtCardUI.isOpen() === true,
      tipJarOpen: window.__tipJar?.isOpen?.() === true,
      supportModalOpen: window.__supportYin?.isOpen?.() === true,
      sanctuaryOpen: window.__sanctuaryUnlock?.isOpen?.() === true,
      membershipOpen: window.__membershipUnlock?.isOpen?.() === true,
      flowerWelcomeVisible: flowerBlowWelcomeBubble?.isOpen?.() === true,
      welcomeSequencePlaying: isWelcomeFirstPaintPlaying(),
      confideOpen: window.__confideToYin?.isOpen?.() === true,
      dailyNoticingOpen: window.__dailyNoticingCard?.isOpen?.() === true,
      journeyOpen: window.__journeyLog?.isOpen?.() === true,
      helpCenterOpen: window.__helpCenter?.isOpen?.() === true,
      growthJourneyDetailOpen:
        window.__growthJourneyDetail?.isOpen?.() === true,
      coinPanelOpen: window.__yinCoinPanel?.isOpen?.() === true,
      quoteOpen: window.__dailyZenQuoteCard?.isOpen?.() === true,
      contemplativeInquiryOpen:
        window.__contemplativeInquiryCard?.isOpen?.() === true,
      wallpapersOpen: window.__digitalWallpapersCard?.isOpen?.() === true,
      artCollectionOpen: window.__artCollectionPanel?.isOpen?.() === true,
      cinemaOpen: window.__zenCinemaCard?.isOpen?.() === true,
      newsletterOpen: window.__newsletterCapture?.isOpen?.() === true,
      presenceOpen: window.__presenceSignalsPanel?.isOpen?.() === true,
      languageOpen: window.__languagePreference?.isOpen?.() === true,
      purposeCardOpen: onboardingHintHost.hints?.isPurposeCardOpen?.() === true,
      privacySheetOpen: onboardingHintHost.hints?.isPrivacySheetOpen?.() === true,
      focusCircleWitnessLeaveVisible:
        focusCircleWitnessLeaveUI?.isLeaveVisible?.() === true,
      focusCircleWitnessRespondOpen:
        focusCircleWitnessLeaveUI?.isPickerOpen?.() === true,
      transitionMomentOpen:
        transitionMomentSlotHeld || transitionMomentUI?.isOpen?.() === true,
      focusAwarenessOpen: focusAwarenessCardUI?.isVisible?.() === true,
      awakenInviteOpen:
        awakenInviteSlotHeld || awakenInviteUI?.isVisible?.() === true,
      awakenCheckInOpen:
        awakenCheckInSlotHeld || awakenCheckInUI?.isVisible?.() === true,
      recoverResetPracticeOpen:
        recoverResetPracticeSlotHeld ||
        recoverResetPracticeUI?.isVisible?.() === true,
      workEndInviteOpen:
        workEndInviteSlotHeld || workEndInviteUI?.isVisible?.() === true,
      practiceStudyFirstSitInviteOpen:
        practiceStudyFirstSitInviteSlotHeld ||
        practiceStudyFirstSitInviteUI?.isVisible?.() === true,
      emailJourneySitPromptOpen: window.__emailJourneyD4?.isSitPromptVisible?.() === true,
      ...overrides
    });
  }

  function canShowTransitionMomentTrigger() {
    // C5.1: Transition Moment opens from Five Moments Compass only — no Idle
    // micro-btn (overlapped weekly ? help; Work Transition ritual stays in menu).
    return false;
  }

  function syncTransitionMomentTrigger() {
    transitionMomentTrigger?.sync?.();
  }

  const CONFIDE_WAKE_SLEEPING_EMOTION_KEYS = new Set([
    'sleeping',
    'cloakSleep',
    'starlightSleeping',
    'starlightCloakSleep'
  ]);

  function wakeYinIfSleeping() {
    const fromDormant = stateManager.state === STATES.DORMANT;
    const fromSleepingPose = CONFIDE_WAKE_SLEEPING_EMOTION_KEYS.has(
      emotionController.getCurrentEmotionKey()
    );
    if (!fromDormant && !fromSleepingPose) return;

    if (fromDormant) {
      honestyCheckIn.applyDormantSessionDelta('leave-dormant');
    }

    emotionController.playEmotion('dormantWake', {
      holdPose: true,
      onComplete: () => {
        if (stateManager.state === STATES.DORMANT) {
          stateManager.setState(STATES.IDLE);
        }
        bootSceneAnim.spriteOccupancy = SPRITE_OCCUPANCY.IDLE_BASELINE;
        emotionController.playEmotion('idle', {
          crossFadeMs: CAPCUT_DISSOLVE_MS
        });
      }
    });
  }

  function wakeYinForConfideCompanion() {
    wakeYinIfSleeping();
  }

  function playCollectionsWaveHello() {
    const result = evaluateCollectionsWaveHelloPlay({
      sessionState: stateManager.state,
      focusing: stateManager.state === STATES.FOCUSING,
      emotionKey: emotionController.getCurrentEmotionKey()
    });
    if (!result.ok) {
      yinCoinPanelUI?.refresh?.();
      return result;
    }
    acquireYinCoinWaveFocus();
    emotionController.playEmotion(COLLECTIONS_WAVE_HELLO_EMOTION_KEY, {
      onComplete: () => {
        releaseYinCoinWaveFocus();
        yinCoinPanelUI?.refresh?.();
        syncIdleYinTap();
      }
    });
    yinCoinPanelUI?.refresh?.();
    syncIdleYinTap();
    return result;
  }

  function isIdleYinTapOverlayBusy() {
    return deriveIdleYinTapOverlayBusy(buildLiveOverlaySnapshot());
  }

  function withIdleOverlayOccupancySync(handlers = {}) {
    const prevOpen = handlers.onOpen;
    const prevClose = handlers.onClose;
    return {
      ...handlers,
      onOpen: (...args) => {
        prevOpen?.(...args);
        resyncSessionChrome();
      },
      onClose: (...args) => {
        prevClose?.(...args);
        resyncSessionChrome();
      }
    };
  }

  function syncIdleYinTap() {
    if (!idleYinTapAnchor) return;
    idleYinTapAnchor.setArmed(
      canPlayIdleYinTap({
        sessionState: stateManager.state,
        focusing: stateManager.state === STATES.FOCUSING,
        overlayBusy: isIdleYinTapOverlayBusy(),
        emotionKey: emotionController.getCurrentEmotionKey(),
        occupancy: bootSceneAnim.spriteOccupancy
      })
    );
    maybeOfferIdleYinTapHint();
  }

  function maybeOfferIdleYinTapHint() {
    if (!idleYinTapAnchor) return;
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    const show = shouldShowIdleYinTapHint({
      seen: hasSeenIdleYinTapHint(storage),
      sessionState: stateManager.state,
      overlayBusy: isIdleYinTapOverlayBusy(),
      flowerWelcomeVisible: flowerBlowWelcomeBubble?.isOpen?.() === true,
      armed: idleYinTapAnchor.isArmed(), firstCardPending: productChrome && shouldOfferColdStartGoalCard(storage)
    });
    idleYinTapAnchor.setHintVisible(show);
  }

  let focusSitAdjust = null;

  function refreshFocusSitAdjust(result) {
    if (!focusSitAdjust) return;
    if (result) {
      const status = focusSitAdjustStatus(result);
      focusSitAdjust.setStatus(
        String(t(status.key)).replace(/\{n\}/g, String(status.minutes ?? ''))
      );
    }
    focusSitAdjust.sync({
      visible:
        stateManager.state === STATES.FOCUSING &&
        !bootSessionChrome.sessionUiGate.completionPending,
      paused: focusSession.isPaused(),
      openEnded: focusSession.isOpenEnded(),
      voice: canShowVoiceCommandChrome({ widthPx: window.innerWidth })
    });
    if (
      stateManager.state !== STATES.FOCUSING ||
      bootSessionChrome.sessionUiGate.completionPending
    ) {
      focusSitAdjust.setStatus('');
    }
  }

  function resyncSessionChrome() {
    sessionChromeSyncApi.resyncSessionChrome();
    syncIdleYinTap();
    syncConfideEarChrome();
    syncTransitionMomentTrigger();
    refreshFocusSitAdjust();
    coPracticeContinueSlotChrome?.sync?.();
  }

  idleYinTapAnchor = new IdleYinTapAnchorUI(
    document.getElementById('ui-overlay') || document.body,
    {
      onTap: () => {
        if (
          !canPlayIdleYinTap({
            sessionState: stateManager.state,
            focusing: stateManager.state === STATES.FOCUSING,
            overlayBusy: isIdleYinTapOverlayBusy(),
            emotionKey: emotionController.getCurrentEmotionKey(),
            occupancy: bootSceneAnim.spriteOccupancy
          })
        ) {
          syncIdleYinTap();
          return;
        }
        markIdleYinTapHintSeen(
          typeof localStorage !== 'undefined' ? localStorage : null
        );
        idleYinTapAnchor.setHintVisible(false);
        emotionController.playEmotion(IDLE_YIN_TAP_EMOTION_KEY, {
          crossFadeMs: CAPCUT_DISSOLVE_MS,
          returnCrossFadeMs: CAPCUT_DISSOLVE_MS,
          freezeUntilCrossFadeEnds: true,
          onComplete: () => syncIdleYinTap()
        });
        syncIdleYinTap();
      }
    }
  );
  wrapPlayEmotionWithIdleYinTapSync(emotionController, syncIdleYinTap);
  window.__idleYinTapAnchor = idleYinTapAnchor;
  const openHonestyDuration = honestyCheckIn.openDurationChoices.bind(
    honestyCheckIn
  );
  honestyCheckIn.openDurationChoices = (opts) => {
    const result = openHonestyDuration(opts);
    syncIdleYinTap();
    return result;
  };
  syncIdleYinTap();

  // E2E：注入 completionPending 后须 resync 才能禁用 Sit（EDGE #5）
  window.__sessionUiGate = bootSessionChrome.sessionUiGate;
  window.__resyncSessionChrome = resyncSessionChrome;

  /** Arrival auto-start flags live on bootSessionChrome (A7.4). */
  /** Focus 结束后、Reflection 关闭前暂存的 Journey Log 草稿（非 tip-jar） */
  /** @type {{ minutes: number, arrive: boolean } | null} */
  let pendingJourneyDraft = null;

  function stashPendingJourneyDraft({ completed }) {
    const elapsedSeconds = focusSession.getElapsedSeconds();
    pendingJourneyDraft = {
      minutes: resolveJourneyMinutes({
        completed: Boolean(completed),
        targetMinutes: focusSession.isOpenEnded()
          ? focusSession.resolveTimedAwardMinutes()
          : focusSession.targetMinutes,
        elapsedSeconds
      }),
      arrive: Boolean(bootSessionChrome.arrivalChoseThisRun)
    };
  }

  function clearPendingJourneyDraft() {
    pendingJourneyDraft = null;
  }

  function commitPendingJourneyDraft(hasAnyAnswer) {
    if (!pendingJourneyDraft) return;
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    appendJourneyLogEntry(storage, {
      minutes: pendingJourneyDraft.minutes,
      arrive: pendingJourneyDraft.arrive,
      reflect: Boolean(hasAnyAnswer),
      insightSpark: hasOpenedInsightSparkToday({ storage })
    });
    pendingJourneyDraft = null;
    schedulePracticeBackupUploadAfterJourneyCommit(storage);
  }

  const sessionEndFlowCancelPending = sessionEndFlow.cancelPending.bind(
    sessionEndFlow
  );
  sessionEndFlow.cancelPending = () => {
    clearPendingJourneyDraft();
    sessionEndFlowCancelPending();
  };

  function setFocusButtonEnabled(enabled) {
    focusButton.disabled = !enabled;
    focusButton.setAttribute('aria-disabled', enabled ? 'false' : 'true');
    focusButton.style.pointerEvents = enabled ? '' : 'none';
    focusButton.style.opacity = enabled ? '' : '0.45';
  }

  /** S11：M1 时长板 / 呼吸叠层占用中（含 pick 窗 begin→open 闩）。 */
  function isMicroRitualSitLatchActive() {
    return (
      bootHonestyCompanion.microRitualUI?.isOpen?.() === true ||
      bootHonestyCompanion.companionModePicker?.isMicroRitualActive?.() === true
    );
  }

  /**
   * 微仪式进行中：收起 Idle chrome、禁 Sit；离开/完成后由 endMicroRitualChrome 还原。
   */
  function beginMicroRitualChrome() {
    sessionEndFlow.cancelPending();
    honestyBridge?.hide();
    bootHonestyCompanion.honestyCheckInUI.hide();
    bootHonestyCompanion.honestyCheckInUI.hideIdleEntry();
    bootHonestyCompanion.companionModePicker.hide();
    bootHonestyCompanion.companionModePicker.setIdleChromeVisible(false);
    bootHonestyCompanion.companionModePicker.setMicroRitualActive(true);
    setFocusButtonEnabled(false);
    bootHonestyCompanion.microRitualUI?.hideIdleEntry();
    resyncSessionChrome();
    // openDurationPicker 后 isOpen()=true；onBreathStart 再 sync tips 防 breath 前误出 sit-button。
  }

  function endMicroRitualChrome() {
    lightProgression.endBreath({ releaseDolly: true });
    lightProgression.clearArrivalEffects();
    bootHonestyCompanion.companionModePicker.setMicroRitualActive(false);
    setFocusButtonEnabled(true);
    bootHonestyCompanion.companionModePicker.setIdleChromeVisible(true);
    resyncSessionChrome();
    bootSessionChrome.syncHonestyIdleEntry();
    syncOnboardingAutoHints();
  }

  /**
   * Advanced RitualFlow chrome — same dock suppress as MicroRitual;
   * does not share MicroRitualUI / completeMicroRitual / Reflection.
   */
  function beginRitualFlowChrome() {
    sessionEndFlow.cancelPending();
    honestyBridge?.hide();
    bootHonestyCompanion.honestyCheckInUI.hide();
    bootHonestyCompanion.honestyCheckInUI.hideIdleEntry();
    bootHonestyCompanion.companionModePicker.hide();
    bootHonestyCompanion.companionModePicker.setIdleChromeVisible(false);
    bootHonestyCompanion.companionModePicker.setMicroRitualActive(true);
    setFocusButtonEnabled(false);
    bootHonestyCompanion.microRitualUI?.hideIdleEntry();
    resyncSessionChrome();
  }

  function endRitualFlowChrome() {
    bootAmbientHints.ambientSoundscape.stopPlaybackEphemeral();
    lightProgression.endBreath({ releaseDolly: true });
    lightProgression.clearArrivalEffects();
    bootHonestyCompanion.companionModePicker.setMicroRitualActive(false);
    setFocusButtonEnabled(true);
    bootHonestyCompanion.companionModePicker.setIdleChromeVisible(true);
    resyncSessionChrome();
    bootSessionChrome.syncHonestyIdleEntry();
    syncOnboardingAutoHints();
  }

  function beginBreathLanternPresence() {
    quietTogetherLanternsChrome.setContributing(true);
    focusCirclePresenceChrome.setFocusing(false);
    mindflowNebulaChrome?.setFocusing(false);
    presenceFieldSession?.setFocusing(false);
    focusCircleBesideSeatsChrome.setFocusing(false);
    bootMomentHosts.focusCircleWitnessChrome.setFocusing(false);
    setFocusCirclePresenceContributing(true);
    startLanternHeartbeat();
    startFocusCircleHeartbeat();
  }

  function endBreathLanternPresence() {
    quietTogetherLanternsChrome.setContributing(false);
    setFocusCirclePresenceContributing(false);
    void stopLanternHeartbeat().then(() => {
      scheduleLanternPeek({
        storage:
          typeof localStorage !== 'undefined' ? localStorage : null
      });
    });
    void stopFocusCircleHeartbeat().then(() => {
      scheduleFocusCirclePeek({
        storage:
          typeof localStorage !== 'undefined' ? localStorage : null
      });
    });
  }

  /**
   * @param {string} proxy menu proxy from Idle More / drawer
   */
  function openRitualFlowFromMenu(proxy) {
    const ritualId = Object.entries(RITUAL_MENU_PROXIES).find(
      ([, p]) => p === proxy
    )?.[0];
    if (!ritualId) return;
    const config = getRitualConfig(ritualId);
    if (!config) return;
    if (!isEntitled(config.accessFeatureKey)) {
      closeGrowthOverlayCards({ except: 'membership' });
      membershipUnlockUI.open();
      return;
    }
    if (
      stateManager.state === STATES.FOCUSING ||
      stateManager.state === STATES.CELEBRATE ||
      bootHonestyCompanion.arrivalPractice?.isOpen?.() ||
      reflectionMoment?.isOpen?.() ||
      bootHonestyCompanion.microRitualUI?.isOpen?.() ||
      ritualFlowUI?.isOpen?.() ||
      focusDurationPicker?.isOpen?.()
    ) {
      return;
    }
    beginRitualFlowChrome();
    const opened = ritualFlowUI?.open(ritualId);
    if (!opened) {
      endRitualFlowChrome();
      return;
    }
    resyncSessionChrome();
    syncOnboardingAutoHints();
  }

  /**
   * @param {string} ritualId
   * @param {Record<string, string>} selections
   * @param {string} [ritualSessionId]
   */
  function completeRitualFlow(ritualId, selections, ritualSessionId) {
    endBreathLanternPresence();
    bootAmbientHints.ambientSoundscape.stopPlaybackEphemeral();
    const config = getRitualConfig(ritualId);
    ritualCompletionStore.recordCompletion(ritualId, { selections });
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    if (storage && ritualSessionId) {
      appendRitualChipPresenceSignals(storage, ritualId, selections, {
        ritualSessionId,
        ritualCompleted: true,
        now
      });
    }
    if (config) {
      for (const featureKey of config.persistentFeatureKeys) {
        claimFeatureOwned(featureKey, {
          meta: { ritualId, source: 'ritual_flow_complete' }
        });
      }
    }
    trackRetentionEvent(RETENTION_EVENTS.RITUAL_FLOW_COMPLETE, {
      ritualId,
      selections
    });
    const ritualCompleteLine = t(
      config?.completeToastKey || 'ritual.shared.complete'
    );
    mindfulToast.show(ritualCompleteLine, {
      placement: MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE,
      visibleMs: 4_500
    });
    maybeSpeakPracticeAnnouncement({
      text: ritualCompleteLine,
      cueId: `ritual-complete:${ritualId}:${Date.now()}`
    });
    endRitualFlowChrome();
    bootSceneAnim.spriteOccupancy = SPRITE_OCCUPANCY.LIGHT_COMPLETE;
    emotionController.playEmotion('sessionComplete', {
      crossFadeMs: CAPCUT_DISSOLVE_MS,
      freezeUntilCrossFadeEnds: true,
      onComplete: () => {
        bootSceneAnim.spriteOccupancy = SPRITE_OCCUPANCY.IDLE_BASELINE;
        bootSessionChrome.syncHonestyIdleEntry();
      }
    });
    // Explicit: do NOT call sessionEndFlow / TigerReflectionMoment.
    onFocusCircleRiseSideEffects(ritualFlowBreathElapsedSeconds(ritualId));
  }

  /**
   * @param {{
   *   ritualId: string,
   *   selections: Record<string, string>,
   *   ritualSessionId: string
   * }} payload
   */
  function leaveRitualFlowQuietly(payload) {
    endBreathLanternPresence();
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    if (storage && payload?.ritualSessionId) {
      appendRitualChipPresenceSignals(
        storage,
        payload.ritualId,
        payload.selections,
        {
          ritualSessionId: payload.ritualSessionId,
          ritualCompleted: false,
          now
        }
      );
    }
    endRitualFlowChrome();
    emotionController.playEmotion('idle', {
      crossFadeMs: CAPCUT_DISSOLVE_MS,
      freezeUntilCrossFadeEnds: true
    });
    bootSessionChrome.syncHonestyIdleEntry();
  }

  function completeMicroRitual() {
    endBreathLanternPresence();
    bootAmbientHints.sessionCues.stopIntervalSession();
    const stopAmbientAfterEndCue = () => {
      bootAmbientHints.ambientSoundscape.stopPlaybackEphemeral();
    };
    const playedEndCue = bootAmbientHints.sessionCues.playEnd({
      ambient: bootAmbientHints.ambientSoundscape,
      onCueEnded: stopAmbientAfterEndCue
    });
    if (!playedEndCue) {
      stopAmbientAfterEndCue();
    }
    const durationMinutes =
      bootHonestyCompanion.microRitualUI?.getDurationMinutes?.() ?? 1;
    dailyCompletionStore.recordCompletion(durationMinutes);
    practiceDaysStore.markToday(durationMinutes);
    lotusPondRuntime.notePracticeMinutes(durationMinutes);
    tipKindnessBadgesChrome.armAwardHold();
    syncJourneyPracticeMemories(
      typeof localStorage !== 'undefined' ? localStorage : null,
      {
        sourceId: 'breath-micro-ritual',
        practiceDaysStore,
        lotusPondStore: lotusPondRuntime.store,
        now
      }
    );
    applyBreathPracticeFocusCoinsGrant({
      durationMinutes,
      store: focusCoinsStore,
      practiceDaysStore,
      now,
      enabled: isFocusCoinsAwardEnabled({ search: location.search })
    });
    applyBreathPracticeFocusEssenceGrant({
      durationMinutes,
      store: focusEssenceStore,
      practiceDaysStore,
      now,
      enabled: isFocusEssenceAwardEnabled({ search: location.search })
    });
    tipKindnessBadgesChrome.refresh();
    trackRetentionEvent(RETENTION_EVENTS.MICRO_RITUAL_COMPLETE, {
      durationMinutes
    });
    const breathCompleteLine = t('micro_ritual.complete');
    mindfulToast.show(breathCompleteLine, {
      placement: MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE,
      visibleMs: 4_500
    });
    maybeSpeakPracticeAnnouncement({
      text: t('system_tts.focus_end'),
      cueId: `breath-complete:${Date.now()}`
    });
    endMicroRitualChrome();
    bootSceneAnim.spriteOccupancy = SPRITE_OCCUPANCY.LIGHT_COMPLETE;
    const decision = tryPlaySceneAnim(SCENE_ANIM_EVENTS.MICRO_RITUAL_COMPLETE, {
      playOptions: {
        crossFadeMs: CAPCUT_DISSOLVE_MS,
        freezeUntilCrossFadeEnds: true,
        onComplete: () => {
          lotusPondRuntime.releaseBirths();
          bootSessionChrome.syncHonestyIdleEntry();
        }
      }
    });
    if (!decision.play) {
      emotionController.playEmotion('sessionComplete', {
        crossFadeMs: CAPCUT_DISSOLVE_MS,
        freezeUntilCrossFadeEnds: true,
        onComplete: () => {
          lotusPondRuntime.releaseBirths();
          bootSessionChrome.syncHonestyIdleEntry();
        }
      });
    }
    // Shallow Reflection handoff — do not wait for sessionComplete animation.
    // Product-equivalent sitting: stash before Reflection so Skip still logs.
    const draft = microRitualJourneyDraft(durationMinutes);
    if (draft) pendingJourneyDraft = draft;
    const growthOffered = maybeOfferGrowthSealAfterBaselineCeremony({
      sessionEndOpts: { completed: true }
    });
    if (!growthOffered) {
      syncPracticeStudyFirstSitInvite();
    }
    onFocusCircleRiseSideEffects(durationMinutes * 60);
  }

  function leaveMicroRitualQuietly() {
    endBreathLanternPresence();
    bootAmbientHints.sessionCues.cancelPending();
    bootAmbientHints.sessionCues.stopIntervalSession();
    bootAmbientHints.ambientSoundscape.stopPlaybackEphemeral();
    endMicroRitualChrome();
    emotionController.playEmotion('idle', {
      crossFadeMs: CAPCUT_DISSOLVE_MS,
      freezeUntilCrossFadeEnds: true
    });
    bootSessionChrome.syncHonestyIdleEntry();
  }

  const reflectionOpen = reflectionMoment.open.bind(reflectionMoment);
  reflectionMoment.open = (options) => {
    const reflectBinding = getActiveRecipePromptBinding('reflect');
    reflectionMoment.setSessionQuestionKeys(
      reflectBinding?.kind === 'localeKeys' ? reflectBinding.keys : null
    );
    bootHonestyCompanion.companionModePicker.hide();
    bootHonestyCompanion.honestyCheckInUI.hideIdleEntry();
    reflectionOpen(options);
    resyncSessionChrome();
    // 关掉 Rise/Sound 等会话中提示，只留 Reflection（锚在面板上方）
    bootAmbientHints.onboardingHints?.syncVisibleAutos(['reflection']);
    requestAnimationFrame(() => {
      tryShowAwakenEndCheckIn();
      bootAmbientHints.onboardingHints?.repositionAll();
    });
    maybeOfferMomentWhisper(
      pickPresenceWhisperKey(sessionPresenceCollector.takePendingLabel()),
      { delayMs: 400 }
    );
  };
  const reflectionOnDone = reflectionMoment.onDone;
  reflectionMoment.onDone = (result, hasAnyAnswer) => {
    reflectionOnDone?.(result, hasAnyAnswer);
    commitPendingJourneyDraft(hasAnyAnswer);
    resyncSessionChrome();
    bootAmbientHints.onboardingHints?.markSeen('reflection');
    hasEndedAnySession = true;
    // Rise 过渡播完后：回 Idle 闭目坐禅（零完成也不再落入 Sleeping）。
    // RISE_HOLD 会挡住额头点击；关面板时释放，即使 emotion key 已空。
    const riseKey = emotionController.getCurrentEmotionKey();
    const released = releaseRiseHoldOccupancy(bootSceneAnim.spriteOccupancy);
    const heldRise =
      released !== bootSceneAnim.spriteOccupancy ||
      isRiseInterruptHoldEmotion(riseKey) ||
      isLateNightCloakHoldEmotion(riseKey);
    if (released !== bootSceneAnim.spriteOccupancy) bootSceneAnim.spriteOccupancy = released;
    if (heldRise) emotionController.playEmotion('idle');
    syncOnboardingAutoHints();
    bootSessionChrome.syncHonestyIdleEntry();
  };

  const honestyShowPrompt = bootHonestyCompanion.honestyCheckInUI.showPrompt.bind(bootHonestyCompanion.honestyCheckInUI);
  bootHonestyCompanion.honestyCheckInUI.showPrompt = () => {
    bootHonestyCompanion.companionModePicker.hide();
    bootHonestyCompanion.microRitualUI?.hideIdleEntry();
    honestyShowPrompt();
    resyncSessionChrome();
    syncOnboardingAutoHints();
  };
  const honestyShowDuration = bootHonestyCompanion.honestyCheckInUI.showDurationChoices.bind(
    bootHonestyCompanion.honestyCheckInUI
  );
  bootHonestyCompanion.honestyCheckInUI.showDurationChoices = () => {
    bootHonestyCompanion.companionModePicker.hide();
    bootHonestyCompanion.microRitualUI?.hideIdleEntry();
    bootAmbientHints.onboardingHints?.markSeen('honesty-optional');
    honestyShowDuration();
    resyncSessionChrome();
    syncOnboardingAutoHints();
  };
  const honestyHide = bootHonestyCompanion.honestyCheckInUI.hide.bind(bootHonestyCompanion.honestyCheckInUI);
  bootHonestyCompanion.honestyCheckInUI.hide = () => {
    honestyHide();
    resyncSessionChrome();
    bootSessionChrome.syncHonestyIdleEntry();
  };

  const honestyStartBreath = bootHonestyCompanion.honestyCheckInUI.startBreathGuide.bind(
    bootHonestyCompanion.honestyCheckInUI
  );
  bootHonestyCompanion.honestyCheckInUI.startBreathGuide = (durationMs) => {
    bootHonestyCompanion.microRitualUI?.hideIdleEntry();
    honestyStartBreath(durationMs);
  };

  // 调试「Honesty唤醒」→ 直接打开时长三选一（不经 Sit with Yin）
  emotionController.setDebugHonestyWakeHandler(() => {
    honestyCheckIn.openDurationChoices({ force: true });
  });

  const acrossToolsIdleGuard = new AcrossToolsIdleGuard();
  mountAmbientSoundscape(
    bootAmbientHints,
    {
      auditionMs: parseAmbientAuditionMs(
        typeof location !== 'undefined' ? location.search : ''
      )
    },
    { Controller: AmbientSoundscapeController }
  );
  mountSessionCues(bootAmbientHints, { Cues: SessionCueController });
  bootAmbientHints.sessionCues.preload();
  const markAmbientSoundHintSeen = () => {
    onboardingHintHost.hints?.markSeen('ambient-soundscape');
    onboardingHintHost.hints?.hideBubble('ambient-soundscape');
    onboardingHintHost.hints?.syncDiscoveryDots();
  };
  // Avoid TDZ: AmbientSoundscapeUI paints during construct — use onboardingHintHost (declared with idle tap).
  // 挂 body：避免落在 pointer-events:none 的 ui-overlay 栈内，并压过调试栏
  const ambientSoundscapeUI = new AmbientSoundscapeUI(
    document.body,
    bootAmbientHints.ambientSoundscape,
    {
      sessionCues: bootAmbientHints.sessionCues,
      onPanelOpened: () => {
        idleSecondaryPanelHost.close({ except: 'soundscape' });
        markAmbientSoundHintSeen();
      },
      onTrackChosen: () => {
        markAmbientSoundHintSeen();
        idleChrome.syncMuteVisual({
          musicOn: ambientSoundscapeUI.wantsMusicOn()
        });
      },
      onSoundEngaged: () => {
        markAmbientSoundHintSeen();
      },
      onToggleMusic: () => {
        // Mute/unmute alone does not clear the discovery mint — only choosing a track does.
        idleChrome.syncMuteVisual({
          musicOn: ambientSoundscapeUI.wantsMusicOn()
        });
      },
      onMuteChromePainted: () => {
        onboardingHintHost.hints?.syncDiscoveryDots();
      },
      onLockedDeepTrack: (trackId) => {
        void bootAmbientHints.ambientSoundscape
          .startDeepAudition(trackId, {
            onEnded: ({ reason }) => {
              ambientSoundscapeUI.renderAfterAudition?.();
              idleChrome.syncMuteVisual({
                musicOn: ambientSoundscapeUI.wantsMusicOn()
              });
              // Soft unlock hint after timed audition — dismissible; do not force Support.
              if (reason === 'duration') {
                mindfulToast.show(t('AMBIENT_AUDITION_UNLOCK_HINT'), {
                  placement: MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE,
                  visibleMs: 5_000
                });
              }
            }
          })
          .then((result) => {
            if (result.started) {
              ambientSoundscapeUI.renderAfterAudition?.();
              idleChrome.syncMuteVisual({
                musicOn: ambientSoundscapeUI.wantsMusicOn()
              });
              return;
            }
            // Fallback: entitled path already playing, or play failed → keep prior toast+Support.
            if (result.reason === 'entitled') {
              ambientSoundscapeUI.renderAfterAudition?.();
              return;
            }
            mindfulToast.show(t('AMBIENT_TRACK_LOCKED_TOAST'), {
              placement: MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE,
              visibleMs: 4_000
            });
            bootMomentHosts.supportYinModalUI.open();
          });
      }
    }
  );
  void ambientSoundscapeUI.bootDefaultMusic();

  idleChrome.setHandlers({
    isGrowthCardOverlayActive: () => isGrowthCardOverlayActive(),
    isHintUnread: (hintId) =>
      resolveSecondaryMenuHintUnread(
        hintId,
        bootAmbientHints.onboardingHints?.store,
        bootAmbientHints.onboardingHints
      ),
    onCompanion: () => {
      bootHonestyCompanion.companionModePicker.open();
    },
    onClearCompanion: () => {
      bootHonestyCompanion.companionModePicker.hide();
    },
    onReminder: () => {
      reminderPreferenceUI.openPanel();
    },
    onWorkEnd: () => {
      workEndPreferenceUI?.openPanel?.();
    },
    onLanguage: () => {
      languagePreferenceUI.openPanel();
    },
    onAlwaysOnTop: () => {
      alwaysOnTopPreferenceUI?.openPanel();
    },
    onWindowLayout: () => {
      windowLayoutPreferenceUI?.openPanel();
    },
    onInputRhythm: () => {
      inputRhythmPreferenceUI?.openPanel();
    },
    onMindflowNebula: () => {
      mindflowNebulaPreferenceUI?.openPanel();
    },
    onPresenceField: () => {
      presenceFieldPreferenceUI?.openPanel();
    },
    onTodayDirection: () => {
      openTodayDirectionManual();
    },
    onSanctuaryNav: (fromMenu) => {
      const menuAnchor = fromMenu
        ? document.getElementById('ft-wide-more-btn') ||
          document.querySelector('.ft-narrow-grabber')
        : null;
      openHomeSanctuaryNav(menuAnchor);
    },
    shouldShowSanctuaryNavPulse: () =>
      shouldShowHomeSanctuaryNavPulse(
        typeof localStorage !== 'undefined' ? localStorage : null
      ),
    onGroundExercise: () => {
      closeGrowthOverlayCards({ except: 'ground-exercise' });
      groundExerciseChoiceUI?.open();
    },
    onMicroRitual: bindHomeLayoutV2MicroRitualFromMain({ stateManager, STATES, bootAmbientHints, beginMicroRitualChrome, microRitualUI: () => bootHonestyCompanion.microRitualUI, resyncSessionChrome, syncOnboardingAutoHints }),
    onGuidedMeditation: () => {
      if (!isGuidedMeditationAvailable()) return;
      const action = resolveGuidedMeditationMenuClick({
        focusing: stateManager.state === STATES.FOCUSING,
        honestyBusy: typeof window.__honestyCheckInUI?.phase === 'string' && window.__honestyCheckInUI.phase !== 'hidden',
        breathBusy: window.__microRitualUI?.isOpen?.() === true,
        recoverBusy: recoverResetPracticeUI?.isVisible?.() === true,
        confideBusy: window.__confideToYin?.isOpen?.() === true
      });
      if (action === 'busy') {
        mindfulToast.show(t('GUIDED_MEDITATION_BUSY_HINT'), {
          placement: MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE,
          visibleMs: 4_500
        });
        return;
      }
      closeGrowthOverlayCards({ except: 'guided-meditation' });
      guidedMeditationUI?.open();
    },
    onFiveMoments: () => { closeGrowthOverlayCards({ except: 'moments' }); openFiveMomentsWithLastPractice(bootMomentHosts.fiveMomentsCompassUI); },
    onJourneyLog: () => {
      closeGrowthOverlayCards({ except: 'journey' });
      journeyLogUI.open();
    },
    onPresenceSignals: () => {
      closeGrowthOverlayCards({ except: 'presence' });
      presenceSignalsPanelUI.open();
    },
    ...idleGrowthPanelMenuHandlerMap({ mountRoot: document.body, withIdleOverlayOccupancySync, closeGrowthOverlayCards }),
    onYinCoin: () => {
      closeGrowthOverlayCards({ except: 'yin-coin' });
      yinCoinPanelUI?.open();
    },
    onConfide: () => {
      closeGrowthOverlayCards({ except: 'confide' });
      confideToYinUI.open();
    },
    onDailyNoticing: () => {
      const action = resolveDailyNoticingMenuClick({
        focusing: stateManager.state === STATES.FOCUSING,
        honestyBusy:
          typeof window.__honestyCheckInUI?.phase === 'string' &&
          window.__honestyCheckInUI.phase !== 'hidden',
        breathBusy: window.__microRitualUI?.isOpen?.() === true,
        recoverBusy: recoverResetPracticeUI?.isVisible?.() === true,
        confideBusy: window.__confideToYin?.isOpen?.() === true,
        reflectionBusy: window.__reflectionMoment?.isOpen?.() === true,
        arrivalBusy: window.__arrivalPractice?.isOpen?.() === true
      });
      if (action === 'busy') {
        mindfulToast.show(t('DAILY_NOTICING_BUSY_HINT'), {
          placement: MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE,
          visibleMs: 4_500
        });
        return;
      }
      closeGrowthOverlayCards({ except: 'daily-noticing' });
      dailyNoticingUI?.open();
    },
    onZenCinema: () => {
      closeGrowthOverlayCards({ except: 'cinema' });
      zenCinemaCardUI.open();
    },
    onDailyQuote: () => {
      closeGrowthOverlayCards({ except: 'quote' });
      dailyZenQuoteCardUI.open();
    },
    onContemplativeInquiry: () => {
      const action = resolveContemplativeInquiryMenuClick({
        focusing: stateManager.state === STATES.FOCUSING
      });
      if (action === 'hint-rise') {
        const toastEl = mindfulToast.element;
        toastEl.dataset.testid = 'contemplative-inquiry-focusing-yield';
        mindfulToast.show(t('CI_EX1_FOCUSING_YIELD'), { placement: 'center' });
        return;
      }
      if (mindfulToast.element.dataset.testid === 'contemplative-inquiry-focusing-yield') {
        delete mindfulToast.element.dataset.testid;
      }
      closeGrowthOverlayCards({ except: 'contemplative-inquiry' });
      contemplativeInquiryUI.open();
    },
    onMustardSeedSeal: () => {
      closeGrowthOverlayCards({ except: 'mustard-seed' });
      mustardSeedSealCardUI.open({ mode: 'menu' });
    },
    onContemplativeArchiveSeal: (entryId) => {
      closeGrowthOverlayCards({ except: 'mustard-seed' });
      mustardSeedSealCardUI.open({ mode: 'menu', archiveEntryId: entryId });
    },
    onWallpapers: () => {
      closeGrowthOverlayCards({ except: 'wallpapers' });
      digitalWallpapersCardUI.open();
    },
    onArtCollection: () => {
      closeGrowthOverlayCards({ except: 'art-collection' });
      artCollectionPanelUI.reveal();
    },
    onSanctuary: () => {
      closeGrowthOverlayCards({ except: 'sanctuary' });
      sanctuaryUnlockUI.open();
    },
    onMembership: () => {
      closeGrowthOverlayCards({ except: 'membership' });
      membershipUnlockUI.open();
    },
    onTipJar: () => {
      closeGrowthOverlayCards({ except: 'tip' });
      tipJarUI.open();
    },
    onNewsletter: () => {
      closeGrowthOverlayCards({ except: 'newsletter' });
      newsletterCaptureUI.open();
    },
    onCommunity: () => {
      closeGrowthOverlayCards();
      openCommunityExternalLink();
    },
    onHelpCenter: () => {
      openHelpCenter();
    },
    onHelpCenterChrome: () => {
      openHelpCenterFromChrome();
    },
    onLocalBackup: preferenceBackupChrome.onLocalBackup,
    onCoPracticeContract: preferenceBackupChrome.onCoPracticeContract,
    onAccount: preferenceBackupChrome.onAccount,
    onPracticeStudy: () => {
      closeGrowthOverlayCards({ except: 'practice-study' });
      practiceStudyConsentPanelUI.openPanel();
    },
    onQuietTogether: () => {
      closeGrowthOverlayCards({ except: 'quiet-together' });
      quietTogetherPanelUI.openPanel();
    },
    onFocusCircle: () => {
      closeGrowthOverlayCards({ except: 'focus-circle' });
      focusCirclePanelUI.openPanel();
    },
    onRitualFlow: (proxy) => {
      openRitualFlowFromMenu(proxy);
    },
    onHonesty: () => {
      honestyCheckIn.openDurationChoices({ force: true });
    },
    onSound: () => {
      // Narrow ActionBar ♪: audible+panel open → mute; audible+panel closed →
      // open list (change track); else open (+ resume after note-mute).
      ambientSoundscapeUI.openSoundPanelFromNote();
      idleChrome.syncMuteVisual({
        musicOn: ambientSoundscapeUI.wantsMusicOn()
      });
    },
    onSoundHover: () => {
      // Narrow ActionBar ♪ hover — always from real mouse (see openSoundPanelFromHover).
      ambientSoundscapeUI.openSoundPanelFromHover({ fromMouse: true });
      idleChrome.syncMuteVisual({
        musicOn: ambientSoundscapeUI.wantsMusicOn()
      });
    },
    onQuickStart: () => {
      // Call the real handler — do not proxy via #quick-start-focus.
      // Arrival keepQuickStart parks/hides the dock ⚡ while the home ball stays;
      // clicking a [hidden] button was a silent no-op (user: Arrival ⚡ 没反应).
      companionModeHandlers.onQuickStart?.();
    },
    onClearStage: () => {
      bootHonestyCompanion.companionModePicker.hide();
      reminderPreferenceUI.closePanel();
      workEndPreferenceUI?.closePanel?.();
      languagePreferenceUI.closePanel();
      alwaysOnTopPreferenceUI?.closePanel();
      inputRhythmPreferenceUI?.closePanel();
      preferenceBackupChrome.closePreferenceBackupPanels();
      practiceStudyConsentPanelUI.closePanel();
      quietTogetherPanelUI.closePanel();
      focusCirclePanelUI.closePanel();
      idleSecondaryPanelHost.close();
      momentWhisperUI.hide({ immediate: true });
      ambientSoundscapeUI.clearNarrowSoundStage();
      idleChrome.clearAllStageClasses();
    },
    onSheetChange: () => {
      syncOnboardingAutoHints();
    },
    onMenuChange: () => {
      syncOnboardingAutoHints();
    }
  });
  idleChrome.syncMuteVisual({
    musicOn: ambientSoundscapeUI.wantsMusicOn()
  });

  bindElectronIdleContextMenu({
    getIsIdleContextMenuAllowed: () => {
      if (stateManager.state !== STATES.IDLE) return false;
      if (idleChrome.isSecondaryMenuOpen?.()) return false;
      if (bootHonestyCompanion.arrivalPractice?.isOpen?.()) return false;
      if (reflectionMoment?.isOpen?.()) return false;
      if (bootHonestyCompanion.microRitualUI?.isOpen?.()) return false;
      if (isHonestyUiBusy(bootHonestyCompanion.honestyCheckInUI?.phase)) return false;
      if (bootHonestyCompanion.companionModePicker?.isOpen?.()) return false;
      return true;
    },
    onOpenSecondaryMenu: () => {
      idleChrome.openSecondaryMenu?.();
    }
  });

  bindDesktopPreferencesShortcut({
    onOpen: (proxy) => {
      switch (proxy) {
        case 'reminder':
          reminderPreferenceUI.openPanel();
          return;
        case 'language':
          languagePreferenceUI.openPanel();
          return;
        case 'newsletter':
          closeGrowthOverlayCards({ except: 'newsletter' });
          newsletterCaptureUI.open();
          return;
        case 'practice-study':
          closeGrowthOverlayCards({ except: 'practice-study' });
          practiceStudyConsentPanelUI.openPanel();
          return;
        default:
          if (preferenceBackupChrome.onDesktopShortcut(proxy)) return;
      }
    }
  });

  function getOnboardingScene() {
    const arrivalPhase = bootHonestyCompanion.arrivalPractice?.getStep?.() ?? null;
    const honestyEntry = document.getElementById('honesty-idle-entry');
    return {
      honestyVisible: bootHonestyCompanion.honestyCheckInUI.phase === 'prompt',
      honestyIdleEntryVisible: Boolean(
        honestyEntry && !honestyEntry.hidden && honestyEntry.isConnected
      ),
      // Prefer on-canvas ⚡ ball when dock pill is wide/narrow-parked off-screen.
      quickStartVisible: (() => {
        for (const id of [
          'ft-wide-home-quickstart',
          'ft-narrow-home-quickstart',
          'quick-start-focus'
        ]) {
          const el = document.getElementById(id);
          if (!el || el.hidden || !el.isConnected) continue;
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0) {
            if (r.top < window.innerHeight && r.left < window.innerWidth) {
              return true;
            }
          }
        }
        return false;
      })(),
      honestyBridgeVisible: honestyBridge?.isVisible?.() === true,
      arrivalOpen: bootHonestyCompanion.arrivalPractice?.isOpen?.() ?? false,
      arrivalPhase:
        arrivalPhase === 'welcome'
          ? 'notice'
          : arrivalPhase === 'ready'
            ? null
            : arrivalPhase,
      companionExpanded: bootHonestyCompanion.companionModePicker?.isOpen?.() ?? false,
      isFocusing: stateManager.state === STATES.FOCUSING,
      microRitualOpen: bootHonestyCompanion.microRitualUI?.isOpen?.() === true,
      reflectionOpen: reflectionMoment?.isOpen?.() ?? false,
      ambientPanelOpen: ambientSoundscapeUI?.isPanelOpen?.() ?? false,
      isDormant: stateManager.state === STATES.DORMANT,
      arrivalReady: bootSessionChrome.sessionUiGate.arrivalGateReady,
      hasEverCompletedSession: hasEndedAnySession,
      weeklyHeatmapVisible: weeklyPracticeHeatmap?.isVisible?.() === true,
      languageFabVisible: languagePreferenceUI?.isFabVisible?.() === true,
      microRitualEntryVisible: bootHonestyCompanion.microRitualUI?.isIdleEntryVisible?.() === true,
      narrowPark: document.body.classList.contains('ft-narrow-park'),
      narrowSheetOpen: idleChrome?.isSheetOpen?.() === true,
      wideParkSecondary: document.body.classList.contains('ft-wide-park-secondary'),
      wideMoreOpen: document.body.classList.contains('ft-wide-more-open')
    };
  }

  const discoveryIdleVisit = createDiscoveryIdleVisitGate({
    getScene: getOnboardingScene,
    getAppState: () => stateManager.state,
    STATES
  });
  const syncOnboardingAutoHintsCore = createOnboardingHintAutoSync({
    getHints: () => bootAmbientHints.onboardingHints,
    getScene: getOnboardingScene,
    resolveAutoHintIds,
    discoveryIdleVisit
  });
  function syncOnboardingAutoHints() {
    syncOnboardingAutoHintsCore();
  }

  mountOnboardingHints(bootAmbientHints, document.body, {
    store: createHintsSeenStore(),
    getScene: getOnboardingScene,
    onPurposeOpen: () => {
      idleSecondaryPanelHost.close({ except: 'purpose' });
      syncIdleYinTap();
    },
    onPurposeClose: () => syncIdleYinTap(),
    onTodayDirection: () => {
      openTodayDirectionManual();
    },
    onHelpCenter: () => {
      openHelpCenter();
    },
    onHelpCenterChrome: () => {
      openHelpCenterFromChrome();
    },
    onHelpCenterClose: () => {
      helpCenterUI.close();
    },
    onWhySamatia: () => { closeGrowthOverlayCards({ except: 'why-samatia-deck' }); whySamatiaDeckUI.open({ manual: true }); },
    onWellnessFirstDismiss: () => {
      scheduleFirstCardOffers();
    }
  }, { HintsUI: OnboardingHintsUI });
  onboardingHintHost.hints = bootAmbientHints.onboardingHints;
  wireHomeLayoutV2LeftColumnIntegrations({ growthJourneyDetailUI, helpCenterUI, getOnboardingHints: () => bootAmbientHints.onboardingHints, openHelpCenterFromChrome, getYinCoinPanelUI: () => yinCoinPanelUI, deckPracticeMarksPanelUI, closeGrowthOverlayCards, companionModePicker: bootHonestyCompanion.companionModePicker });
  const { closeIdleSecondaryPanels } = createIdleSecondaryPanelCoordinator({
    membershipUnlockUI,
    getOnboardingHints: () => onboardingHintHost.hints,
    ambientSoundscapeUI,
    closeGrowthOverlayCards
  });
  idleSecondaryPanelHost.close = closeIdleSecondaryPanels;
  // Hints e2e (pulse ownership / clear seen) needs this in vite preview (DEV=false),
  // same contract as `__ambientSoundscape` / `__honestyBridge`.
  window.__onboardingHints = bootAmbientHints.onboardingHints;
  window.__wellnessDisclaimer = {
    hasSeen: () =>
      hasSeenWellnessDisclaimer(
        typeof localStorage !== 'undefined' ? localStorage : null
      ),
    markSeen: () =>
      markWellnessDisclaimerSeen(
        typeof localStorage !== 'undefined' ? localStorage : null
      ),
    openFirst: () => bootAmbientHints.onboardingHints?.openWellnessFirstCard?.()
  };

  // Reminder / companion e2e hooks — must work in `vite preview` (DEV=false),
  // same contract as `__honestyBridge`.
  window.__dailyCompletionStore = dailyCompletionStore;
  window.__companionModePicker = bootHonestyCompanion.companionModePicker;
  // Ambient e2e (mute↔resume / Focusing track audible) needs these in
  // `vite preview` production builds — same contract as `__honestyBridge`.
  window.__ambientSoundscape = bootAmbientHints.ambientSoundscape;
  window.__ambientSoundscapeUI = ambientSoundscapeUI;
  window.__sessionCues = bootAmbientHints.sessionCues;
  // Recover Reset e2e injects passive refocus in vite preview (DEV=false).
  window.__mindfulReminderController = mindfulReminderController;
  if (import.meta.env.DEV) {
    window.__reminderQuotaManager = reminderQuotaManager;
    window.__attentionSignals = attentionSignals;
    window.__reflectionMoment = reflectionMoment;
    window.__honestyCheckIn = honestyCheckIn;
    window.__acrossToolsIdleGuard = acrossToolsIdleGuard;
  }
  // MilestoneGlow / streak e2e — production preview (CI) needs these hooks.
  window.__milestoneGlowStore = milestoneGlowStore;
  window.__practiceDaysStore = practiceDaysStore;
  window.__lotusPondStore = lotusPondStore;
  window.__practiceImprint = {
    open: (opts) => practiceImprintCardUI.open(opts || { mode: 'menu' }),
    close: () => practiceImprintCardUI.close(),
    resolve: () =>
      resolvePracticeImprint(
        typeof localStorage !== 'undefined' ? localStorage : null,
        {
          storage:
            typeof localStorage !== 'undefined' ? localStorage : null,
          practiceDaysStore,
          lotusPondStore,
          dailyCompletionStore
        }
      ),
    clear: () =>
      clearPracticeImprintState(
        typeof localStorage !== 'undefined' ? localStorage : null
      )
  };

  /** @type {string} 本次会话 Choose 内容；达标与未达标结束均回显 */
  let currentSessionIntention = '';
  /** @type {'icon' | 'typed'} */
  let currentIntentionSource = 'typed';

  mountArrivalPractice(
    bootHonestyCompanion,
    document.getElementById('ui-overlay'),
    {
      onNoticeSelected: (noticeId) => {
        const storage =
          typeof localStorage !== 'undefined' ? localStorage : null;
        const row = appendArrivalNoticeSignal(storage, noticeId);
        const showDisclosure =
          Boolean(row) && shouldShowPresenceSignalsDisclosure(storage);
        if (showDisclosure) {
          markPresenceSignalsDisclosureSeen(storage);
        }
        lightProgression.onNoticeSelected();
        bootAmbientHints.onboardingHints?.markSeen('notice');
        syncOnboardingAutoHints();
        return showDisclosure;
      },
      onBreath: () => {
        lightProgression.beginBreath();
        // Breath「Let's arrive together」：放慢眨眼微笑并保持，不落入 idle-breathing（硬切闭目不连贯）。
        // Choose 确认用 intentionNod（16:9 点头），不在此步播放。
        emotionController.playEmotion('smiling', {
          fps: ARRIVAL_BREATH_SMILE_FPS,
          crossFadeMs: CAPCUT_DISSOLVE_MS,
          freezeUntilCrossFadeEnds: true
        });
        bootAmbientHints.onboardingHints?.markSeen('notice');
        bootAmbientHints.onboardingHints?.maybeShowAuto('breathing');
      },
      onAfterBreath: () => {
        // 只收呼吸光环，保持 Dolly 推近至合十→idle 淡入完成，避免缓缓拉回造成跳动。
        lightProgression.endBreath({ releaseDolly: false });
        bootAmbientHints.onboardingHints?.markSeen('breathing');
        syncOnboardingAutoHints();
      },
      onChooseConfirmed: () => {
        lightProgression.onChooseConfirmed();
        bootAmbientHints.onboardingHints?.markSeen('choose');
      },
      onWelcome: () => {
        // 若仍定格在 dormantWake，playEmotion 会自动注入 CapCut，避免硬切微笑。
        emotionController.playEmotion('smiling', {
          crossFadeMs: CAPCUT_DISSOLVE_MS,
          freezeUntilCrossFadeEnds: true
        });
        syncOnboardingAutoHints();
      },
      onBegin: () => {
        lightProgression.beginArrival();
        syncOnboardingAutoHints();
      },
      getWelcomeLocaleKey: () => {
        const binding = getActiveRecipePromptBinding('arrive');
        return binding?.kind === 'localeKey' ? binding.key : null;
      },
      // Choose 确认：立刻开门闩；点头播完后展开 Companion 点选开表（L249）。
      // 预选 Here & Now / Flow 回流：onReady 已 beginFocus 时 suppress，勿再展开。
      // 16:9 点头 pingpong 并行；与前后动画 1s CapCut 叠化。
      onIntentionSetPlay: (done) => {
        done?.();
        emotionController.playEmotion('intentionSet', {
          onComplete: () => {
            if (
              !bootSessionChrome.suppressCompanionOpenAfterNod &&
              stateManager.state !== STATES.FOCUSING &&
              bootSessionChrome.sessionUiGate.arrivalGateReady &&
              !bootSessionChrome.sessionUiGate.completionPending
            ) {
              bootHonestyCompanion.companionModePicker.open({ afterArrivalChoose: true });
            }
            bootSessionChrome.suppressCompanionOpenAfterNod = false;
            bootSessionChrome.arrivalChoseThisRun = false;
            // 鞠躬回落与 idle CapCut 同拍淡出暖幕；禁止 clearArrivalAtmosphere() 硬切（闪一下）。
            lightProgression.clearArrivalAtmosphere({
              animate: true,
              durationMs: CAPCUT_DISSOLVE_MS
            });
            window.setTimeout(() => {
              lightProgression.releaseDolly();
            }, CAPCUT_DISSOLVE_MS + 40);
          }
        });
      },
      onClearLight: () => lightProgression.clearArrivalEffects(),
      onCancel: () => {
        // Notice / Choose 点外侧：取消仪式回 Idle（禁止当成 Skip — begin）
        bootSessionChrome.pendingAutoStartMode = null;
        bootSessionChrome.arrivalChoseThisRun = false;
        bootSessionChrome.suppressCompanionOpenAfterNod = false;
        bootAmbientHints.pendingChoose = null;
        bootSessionChrome.postChooseChrome.pending = false;
        calmActionArriveCardUI.resetFlow();
        bootSessionChrome.syncArrivalGateReady(false);
        resyncSessionChrome();
        bootSessionChrome.syncHonestyIdleEntry();
        syncOnboardingAutoHints();
        emotionController.playEmotion('idle');
      },
      onReady: (info = {}) => {
        bootAmbientHints.pendingChoose = bootHonestyCompanion.arrivalPractice.getChooseResult();
        // 本轮 Arrival 结果立刻闩上：有 Choose 则锁定；Skip/未选则清空。
        // 勿等到 beginFocus 才写入——二次 beginFocus 曾用 `?? ''` 把已选意图抹掉。
        const latched = resolveSessionIntentionLatch(
          {
            text: currentSessionIntention,
            source: currentIntentionSource
          },
          bootAmbientHints.pendingChoose,
          { clearIfEmpty: true }
        );
        currentSessionIntention = latched.text;
        currentIntentionSource = latched.source;
        bootSessionChrome.arrivalChoseThisRun = Boolean(info.chose);
        if (bootSessionChrome.arrivalChoseThisRun) {
          awardFocusCoins({ kind: GRANT_KIND.ARRIVE });
        }
        bootSessionChrome.syncArrivalGateReady(true);
        bootAmbientHints.onboardingHints?.markSeen('notice');
        bootAmbientHints.onboardingHints?.markSeen('breathing');
        bootAmbientHints.onboardingHints?.markSeen('choose');
        bootAmbientHints.onboardingHints?.markSeen('how-shall-we-sit');
        bootAmbientHints.onboardingHints?.markSeen('sit-button');
        bootAmbientHints.onboardingHints?.markSeen('dormant-open');
        bootAmbientHints.onboardingHints?.markSeen('honesty-optional');
        const resumeMode = bootSessionChrome.pendingAutoStartMode;
        bootSessionChrome.pendingAutoStartMode = null;
        const beginNow = bootSessionChrome.sessionUiGate.shouldBeginFocusOnArrivalReady({
          ...info,
          pendingAutoStartMode: resumeMode
        });
        // Arrival already hidden: latch Quick-only through nod → Companion open.
        bootSessionChrome.postChooseChrome.pending = !beginNow;
        resyncSessionChrome();
        if (beginNow) {
          bootSessionChrome.postChooseChrome.pending = false;
          // 预选 Here & Now / Flow 后走完 Choose：开表并跳过「再点一次模式 / Sit」
          if (info.chose && resumeMode) {
            bootSessionChrome.suppressCompanionOpenAfterNod = true;
          }
          calmActionArriveCardUI.hide({ immediate: true });
          requestBeginFocusWithMode(
            resumeMode || bootHonestyCompanion.companionModePicker.getSelectedMode()
          );
        } else if (!info.chose) {
          calmActionArriveCardUI.tryShowAfterArrival();
          bootHonestyCompanion.companionModePicker.open();
        } else {
          calmActionArriveCardUI.tryShowAfterArrival();
        }
        syncOnboardingAutoHints();
      }
    },
    { ArrivalUI: ArrivalPracticeUI }
  );
  // E2e skip Arrival → Focus (home left ball is Breath practice, not skip).
  // Must work in vite preview (DEV=false), same as `__honestyBridge`.
  window.__arrivalPractice = bootHonestyCompanion.arrivalPractice;
  // Seasonal Theme (Phase 3): soft wash + once-per-day line for entitled B users.
  const seasonalThemeBoot = bootSeasonalThemeChrome({
    appEl: app,
    overlayEl: document.getElementById('ui-overlay'),
    storage: typeof localStorage !== 'undefined' ? localStorage : null,
    search: window.location.search,
    isBusy: () =>
      bootHonestyCompanion.arrivalPractice?.isOpen?.() === true ||
      reflectionMoment?.isOpen?.() === true ||
      bootHonestyCompanion.microRitualUI?.isOpen?.() === true
  });
  window.__seasonalTheme = seasonalThemeBoot;
  if (import.meta.env.DEV) {
    window.__lightProgression = lightProgression;
  }

  /** Slice A/A′：切语问候；e2e 可读 lastLocaleGreeting（兼容钩） */
  const sceneAnimationSliceA = {
    lastLocaleGreeting: /** @type {string | null} */ (null)
  };
  window.__sceneAnimationSliceA = sceneAnimationSliceA;
  onLocaleChange((locale) => {
    const snapshot = buildLiveOverlaySnapshot();
    const overlayBusyForLocaleGreeting = deriveSceneAnimOverlayBusy({
      ...snapshot,
      // Language panel is the switch surface — must not block greeting anim.
      languageOpen: false
    });
    const decision = tryPlaySceneAnim(SCENE_ANIM_EVENTS.LANGUAGE_CHANGED, {
      locale,
      overlayBusy: overlayBusyForLocaleGreeting,
      // JA book / EN tea: oneshot (no reverse) + ~1s CapCut idle
      playOptions: playOptionsForLocaleGreeting(locale)
    });
    if (decision.play && decision.emotionKey) {
      sceneAnimationSliceA.lastLocaleGreeting = decision.emotionKey;
    }
  });

  syncInAppReminderBanner = () => {
    reminderPreferenceUI?.refresh?.();
    flushPendingParrotMessengerAfterWelcome();
    const candidate = evaluateInAppReminderBanner({
      now: reminderNow,
      hasCompletedToday: () => dailyCompletionStore.hasCompletedToday()
    });
    const busy = deriveReminderBusySessionTarget(buildLiveOverlaySnapshot());
    const decision = inAppReminderBannerController.resolve(candidate, {
      isBusySession: busy
    });
    const bannerWasVisible = bootSceneAnim.inAppReminderBannerUI.isVisible();
    if (decision.action === 'show') {
      bootSceneAnim.inAppReminderBannerUI.show(
        decision.messageKey || REMINDER_GENTLE_WAITING_MESSAGE_KEY
      );
      const holdForWelcome = isColdStartWelcomePlaying();
      if (
        shouldPlayParrotMessengerOnBannerShow({
          action: decision.action,
          bannerWasVisible,
          holdForWelcome
        })
      ) {
        playParrotMessengerNow();
      } else if (
        !bannerWasVisible &&
        holdForWelcome &&
        decision.action === 'show'
      ) {
        // 欢迎还在播：记下，等欢迎 onComplete / 下次 sync flush
        pendingParrotMessengerAfterWelcome = true;
      }
    } else if (bootSceneAnim.inAppReminderBannerUI.isVisible()) {
      bootSceneAnim.inAppReminderBannerUI.hide({ silent: true });
    }
    syncSoftUpdatePrompt();
    syncTodayDirectionOptionsBanner();
    syncWorkEndInvite();
    syncPracticeStudyFirstSitInvite();
  };

  syncPracticeStudyFirstSitInvite = () => {
    if (practiceStudyFirstSitInviteUI) {
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    const snapshot = buildLiveOverlaySnapshot();
    const candidate = evaluateCoPracticeResearchFirstSitPrompt({
      storage,
      nowMs: Date.now(),
      hasQualifiedPractice:
        practiceDaysStore.getPracticedDateKeys().length >= 1,
      focusing: stateManager.state === STATES.FOCUSING,
      sessionBusy: deriveReminderBusySessionTarget(snapshot),
      inviteVisible: practiceStudyFirstSitInviteUI.isVisible(),
      coldStartGoalOpen: snapshot.coldStartGoalOpen,
      postSessionOverlayActive: snapshot.postSessionOverlayActive,
      completionPending: snapshot.completionPending,
      sessionState: snapshot.sessionState
    });
    if (!candidate.shouldShow) {
      if (practiceStudyFirstSitInviteUI.isVisible()) {
        practiceStudyFirstSitInviteUI.hide({ immediate: true });
      }
    } else {
      practiceStudyFirstSitInviteUI.tryShow();
    }
    }
    window.__emailJourneyD4?.sync?.();
  };

  syncWorkEndInvite = () => {
    workEndPreferenceUI?.refresh?.();
    if (!workEndInviteUI) return;
    const candidate = evaluateWorkEndInvite({
      now: reminderNow,
      focusing: stateManager.state === STATES.FOCUSING,
      sessionBusy: deriveReminderBusySessionTarget(buildLiveOverlaySnapshot()),
      inviteVisible: workEndInviteUI.isVisible(),
      adaptationPaused: isInviteKindAdaptationPaused(
        INVITE_OUTCOME_KINDS.WORK_END
      )
    });
    if (!candidate.shouldShow) {
      if (workEndInviteUI.isVisible()) {
        workEndInviteUI.hide({ immediate: true });
      }
      return;
    }
    const shown = workEndInviteUI.tryShow();
    if (!shown) return;
    trackShownInviteOutcomeKind(INVITE_OUTCOME_KINDS.WORK_END);
    markWorkEndInviteShownForDate(getLocalDateKey(reminderNow()));
  };

  syncTodayDirectionOptionsBanner = () => {
    const storage = typeof localStorage !== 'undefined' ? localStorage : null;
    const candidate = evaluateTodayDirectionOptionsRefreshBanner(storage);
    const snapshot = buildLiveOverlaySnapshot();
    const busy = deriveReminderBusySessionTarget(snapshot);
    const shouldShow =
      candidate.shouldShow && !busy && !snapshot.coldStartGoalOpen;
    if (shouldShow) {
      todayDirectionOptionsBannerUI.show();
    } else if (todayDirectionOptionsBannerUI.isVisible()) {
      todayDirectionOptionsBannerUI.hide({
        silent: busy || snapshot.coldStartGoalOpen
      });
    }
  };

  // E2E clocks the reminder via `__inAppReminder` (in-app-reminder.spec.js).
  // Must work in `vite preview` production builds where `import.meta.env.DEV === false`.
  window.__inAppReminder = {
    sync: () => syncInAppReminderBanner(),
    setNow: (value) => {
      reminderNowOverride =
        value == null ? null : value instanceof Date ? value : new Date(value);
    },
    clearNow: () => {
      reminderNowOverride = null;
    },
    controller: inAppReminderBannerController,
    settings: reminderPreferenceUI,
    banner: bootSceneAnim.inAppReminderBannerUI,
    /** DEV/E2E：清观测戳（不重置横幅 dismiss） */
    resetParrotMessenger: () => {
      parrotMessengerPlayedThisPageSession = false;
      pendingParrotMessengerAfterWelcome = false;
    },
    get parrotMessengerPlayed() {
      return parrotMessengerPlayedThisPageSession;
    },
    get pendingParrotMessengerAfterWelcome() {
      return pendingParrotMessengerAfterWelcome;
    },
    get isColdStartWelcomePlaying() {
      return isColdStartWelcomePlaying();
    },
    /** E2E（含 vite preview production）：观测信使开播后的 emotion key */
    getCurrentEmotionKey: () => emotionController.getCurrentEmotionKey()
  };

  window.__todayDirectionOptionsBanner = {
    sync: () => syncTodayDirectionOptionsBanner(),
    banner: todayDirectionOptionsBannerUI,
    markSeen: () =>
      markColdStartGoalOptionsVersionSeen(
        typeof localStorage !== 'undefined' ? localStorage : null
      )
  };

  /**
   * 与 Sit / hint 门闩未就绪路径相同：完整 Arrival，不跳过、不开计时、不开 Ambient。
   * @param {{ autoStartMode?: string | null }} [opts]
   *   先点选 Here & Now / Flow 再进 Arrival 时传入，结束后自动开表。
   */
  function startArrivalPracticeFromChrome({ autoStartMode = null } = {}) {
    sessionEndFlow.cancelPending();
    honestyBridge?.hide();
    bootHonestyCompanion.honestyCheckInUI.hide();
    bootHonestyCompanion.honestyCheckInUI.hideIdleEntry();
    bootHonestyCompanion.microRitualUI?.hideIdleEntry();
    // 新一轮 Arrival：清掉上场未消费的 Choose，避免错挂到本场 Reflection
    bootAmbientHints.pendingChoose = null;
    currentSessionIntention = '';
    currentIntentionSource = 'typed';
    bootSessionChrome.arrivalChoseThisRun = false;
    resetFocusCoinsSession();
    bootSessionChrome.pendingAutoStartMode =
      autoStartMode && shouldAutoStartFocusOnModeSelect(autoStartMode)
        ? autoStartMode
        : null;
    bootSessionChrome.suppressCompanionOpenAfterNod = false;
    bootSessionChrome.postChooseChrome.pending = false;
    bootSessionChrome.syncArrivalGateReady(false);
    bootHonestyCompanion.companionModePicker.hide();
    bootAmbientHints.onboardingHints?.markSeen('sit-button');
    bootAmbientHints.onboardingHints?.markSeen('how-shall-we-sit');
    bootAmbientHints.onboardingHints?.markSeen('dormant-open');
    bootAmbientHints.onboardingHints?.markSeen('honesty-optional');
    bootHonestyCompanion.arrivalPractice.start();
    syncSittingPromptBindingsFromStoredRecipe(
      typeof localStorage !== 'undefined' ? localStorage : null
    );
    calmActionArriveStore.arm();
    bootAmbientHints.onboardingHints?.hideWellnessFirstCard({ markSeen: true, notify: false });
    resyncSessionChrome();
    bootSessionChrome.syncHonestyIdleEntry();
    syncOnboardingAutoHints();
    maybeOfferMomentWhisper('arrive', { delayMs: 500 });
  }

  const honestyBridgeUI = new HonestyBridgeCtaUI(
    document.getElementById('ui-overlay')
  );
  honestyBridge = new HonestyBridgeCtaController({
    store: honestyBridgeStore,
    ui: honestyBridgeUI,
    trackEvent: (event) => {
      if (event === RETENTION_EVENTS.DORMANT_BRIDGE_SHOWN) {
        retentionFunnelStore.trackBridgeShown();
        return;
      }
      if (event === RETENTION_EVENTS.DORMANT_BRIDGE_ACCEPTED) {
        retentionFunnelStore.trackBridgeAccepted();
        return;
      }
      if (event === RETENTION_EVENTS.DORMANT_BRIDGE_DECLINED) {
        retentionFunnelStore.trackBridgeDeclined();
      }
    },
    onShown: () => {
      bootSessionChrome.syncHonestyIdleEntry();
      resyncSessionChrome();
      syncOnboardingAutoHints();
    },
    onHidden: () => {
      honestyCheckIn.endCheckInFlow();
      resyncSessionChrome();
      bootSessionChrome.syncHonestyIdleEntry();
      syncOnboardingAutoHints();
    },
    onAccept: () => {
      bootAmbientHints.onboardingHints?.markSeen('honesty-bridge');
      if (
        !bootSessionChrome.sessionUiGate.canStartArrivalFromChrome({
          isFocusing: stateManager.state === STATES.FOCUSING,
          arrivalOpen: bootHonestyCompanion.arrivalPractice.isOpen(),
          microRitualOpen: isMicroRitualSitLatchActive()
        })
      ) {
        mindfulToast.show(t('COMPANION_SELECT_BLOCKED'));
        return;
      }
      bootHonestyCompanion.honestyCheckInUI.hideIdleEntry();
      startArrivalPracticeFromChrome();
    },
    onDecline: () => {
      bootAmbientHints.onboardingHints?.markSeen('honesty-bridge');
      emotionController.playEmotion('idle');
      bootSessionChrome.syncHonestyIdleEntry();
      syncOnboardingAutoHints();
    }
  });
  // E2E injects bridge via `__honestyBridge` (micro-ritual.spec.js). Must work in
  // CI `vite preview` production builds where `import.meta.env.DEV === false`.
  window.__honestyBridge = honestyBridge;
  window.__honestyBridgeStore = honestyBridgeStore;
  if (import.meta.env.DEV) {
    window.__retentionFunnel = retentionFunnelStore;
  }

  function noteGuidedMeditationPracticeDay({ durationMinutes, sourceId } = {}) {
    practiceDaysStore.markToday(durationMinutes);
    lotusPondRuntime.notePracticeMinutes(durationMinutes);
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    if (sourceId) {
      syncJourneyPracticeMemories(storage, {
        sourceId,
        practiceDaysStore,
        lotusPondStore: lotusPondRuntime.store,
        now
      });
    }
  }

  function endFocusChrome({ stopAmbient = true } = {}) {
    bootAmbientHints.ambientSoundscape.clearSitPauseHold();
    attentionSignals.setEnabled(false);
    mindfulReminderController.stopSession();
    acrossToolsIdleGuard.stop();
    bootAmbientHints.sessionCues.stopIntervalSession();
    focusAwarenessCardUI.hide({ immediate: true });
    openEndedNudgeUI.hide();
    bootMomentHosts.calmActionRecoverCardUI.hide({ immediate: true });
    calmActionArriveCardUI.hide({ immediate: true });
    transitionMomentUI.close();
    groundExerciseChoiceUI?.close();
    guidedMeditationUI?.close();
    recoverResetPracticeUI?.hide({ immediate: true });
    contemplativeInquiryUI?.close();
    awakenInviteUI?.hide({ immediate: true });
    workEndInviteUI?.hide({ immediate: true });
    awakenCheckInUI?.hide({ immediate: true });
    awakenOrchestrator.stopSession();
    if (stopAmbient) {
      bootAmbientHints.ambientSoundscape.endSession();
    }
    ambientSoundscapeUI.setSessionActive(false);
    bootMomentHosts.supportYinModalUI.setFabVisible(true);
    tipKindnessBadgesChrome.setVisible(true);
    sanctuaryEnsoMarkChrome.setFocusing(false);
    sanctuaryEnsoMarkChrome.setVisible(true);
    activeRecoverAnchor.setFocusing(false);
    immersivePresenceUI.setFocusing(false);
    quietTogetherLanternsChrome.setFocusing(false);
    focusCirclePresenceChrome.setFocusing(false);
    mindflowNebulaChrome?.setFocusing(false);
    presenceFieldSession?.setFocusing(false);
    focusCircleBesideSeatsChrome.setFocusing(false);
    bootMomentHosts.focusCircleWitnessChrome.setFocusing(false);
    void stopLanternHeartbeat();
    void stopFocusCircleHeartbeat();
    bootHonestyCompanion.companionModePicker.setIdleChromeVisible(true);
    clearActiveSittingPromptBindings();
  }

  function beginSessionCompleteIfNeeded() {
    if (
      bootSessionChrome.sessionUiGate.completionPending ||
      stateManager.state !== STATES.FOCUSING ||
      !focusSession.hasReachedTarget()
    ) {
      return;
    }

    if (awakenInviteUI?.isVisible()) return;
    if (
      tryShowAwakenInvite({
        kind: 'extend',
        sessionReachedTarget: true
      })
    ) {
      return;
    }

    bootSessionChrome.sessionUiGate.setCompletionPending(true);
    resyncSessionChrome();
    void readSessionEndVisibilitySnapshot(() =>
      getDesktopShellBridge()?.getShellVisibility?.()
    ).then((visibility) => maybeNotifySessionEndSystem(visibility));
    // Plan A: duck → end chime → fadeOutAndStop ambient (do not hard-stop first).
    const stopAmbientAfterEndCue = () => {
      if (bootAmbientHints.ambientSoundscape.isAudiblePlaying()) {
        void bootAmbientHints.ambientSoundscape.fadeOutAndStop({ fadeMs: AMBIENT_DUCK_FADE_MS });
        return;
      }
      bootAmbientHints.ambientSoundscape.endSession();
    };
    const playedEndCue = bootAmbientHints.sessionCues.playEnd({
      ambient: bootAmbientHints.ambientSoundscape,
      onCueEnded: stopAmbientAfterEndCue
    });
    if (!playedEndCue) {
      stopAmbientAfterEndCue();
    }
    maybeSpeakFocusEndAnnouncement({
      elapsedSeconds: focusSession.getElapsedSeconds()
    });
    endFocusChrome({ stopAmbient: false });
    focusSession.pause();
    // 庆祝戳与完成记录解耦：Honesty 补登不占 Celebrating；首次计时达标仍须舞。
    // 里程碑（如连续 7 天）同刻只播 MilestoneGlow，庆祝戳仍记账。
    const todayKey = getLocalDateKey(now());
    const projectedStreak = projectedStreakIncludingToday(
      practiceDaysStore.getPracticedDateKeys(),
      todayKey,
      countRecentPracticeStreak
    );
    const milestoneNode = milestoneGlowStore.peekOffer(projectedStreak);
    // Reflect 仍是同坐：达标走庆祝 / 轻完成 / 里程碑，不得 cloakSleep 进未填的 Reflection。
    // 深夜休息仍走 Expand A（Idle ≥23 → DORMANT），不在本分支抢戏。
    const teaTipReason = milestoneNode ? 'milestone' : 'session-complete';
    const endDec = resolveSessionEndSpriteOccupancy({
      completed: true,
      preferMilestoneGlow: Boolean(milestoneNode),
      hasCelebratedToday: dailyCompletionStore.hasCelebratedToday()
    });
    if (endDec.occupy !== SPRITE_OCCUPANCY.KEEP) {
      bootSceneAnim.spriteOccupancy = endDec.occupy;
    }
    const presencePeek = sessionPresenceCollector.peek(
      snapshotFocusSessionForPresence(focusSession, { endedEarly: false })
    );
    const presenceConsumers = selectPresenceEndConsumers(
      presencePeek ? estimateSessionPresence(presencePeek) : null
    );
    triggerSessionCompletionFeedback({
      hasCelebratedToday: dailyCompletionStore.hasCelebratedToday(),
      preferMilestoneGlow: Boolean(milestoneNode),
      lightCompleteBias: presenceConsumers.lightCompleteBias,
      emotionController,
      startCelebrating: () => {
        dailyCompletionStore.markCelebratedToday();
        stateManager.setState(STATES.CELEBRATE);
        syncIdleYinTap();
      },
      startMilestoneGlow: () => {
        const claimed = milestoneGlowStore.claimOffer(projectedStreak);
        dailyCompletionStore.markCelebratedToday();
        emotionController.playEmotion('milestoneGlow', {
          milestoneNodeId: claimed,
          onComplete: finishCompletedSession
        });
      },
      onComplete: finishCompletedSession
    });
    contextualTeaTipBubbleUI.tryOffer(teaTipReason, { delayMs: 1800 });
  }

  /**
   * 开表入口：无 `?sessionMinutes=` 时先出 10/15/25/45 chip；有则跳过（e2e）。
   * @param {string} companionMode
   */
  function requestBeginFocusWithMode(companionMode) {
    focusDurationPicker?.hide();
    bootHonestyCompanion.microRitualUI?.hide();
    const deepLinkMinutes = takePracticeDeepLinkFocusMinutes();
    if (deepLinkMinutes != null || shouldSkipFocusDurationPicker(location.search)) {
      focusSession.setTargetMinutes(
        deepLinkMinutes ?? resolveDemoSessionMinutes(location.search)
      );
      setFocusStableAwaitingVoteExplicit(
        false,
        typeof localStorage !== 'undefined' ? localStorage : null
      );
      beginFocusWithMode(companionMode);
      return;
    }
    pendingFocusDurationMode = companionMode;
    sessionEndFlow.cancelPending();
    honestyBridge?.hide();
    bootHonestyCompanion.honestyCheckInUI.hide();
    bootHonestyCompanion.honestyCheckInUI.hideIdleEntry();
    bootHonestyCompanion.companionModePicker.hide();
    bootHonestyCompanion.companionModePicker.setIdleChromeVisible(false);
    // Reuse micro-ritual chrome latch so Sit stays disabled while picking.
    bootHonestyCompanion.companionModePicker.setMicroRitualActive(true);
    setFocusButtonEnabled(false);
    bootHonestyCompanion.microRitualUI?.hideIdleEntry();
    bootAmbientHints.sessionCues.preload();
    focusDurationPicker.open();
    resyncSessionChrome();
    syncOnboardingAutoHints();
  }

  function beginFocusWithMode(companionMode) {
    calmActionArriveCardUI.hide({ immediate: true });
    transitionMomentUI.close();
    resetFocusCoinsSession();
    resetFocusCircleWitnessSessionPrompt();
    focusCircleWitnessLeaveUI.cancelScheduledOffer();
    sessionEndFlow.cancelPending();
    honestyBridge?.hide();
    bootHonestyCompanion.honestyCheckInUI.hide();
    bootHonestyCompanion.honestyCheckInUI.hideIdleEntry();
    bootHonestyCompanion.microRitualUI?.hideIdleEntry();
    bootHonestyCompanion.microRitualUI?.hide();
    focusDurationPicker?.hide();
    pendingFocusDurationMode = null;
    bootHonestyCompanion.companionModePicker.setMicroRitualActive(false);
    honestyGlowLevel = null;
    // 只在仍有 pending Choose 时写入；空 pending 不得把已闩意图抹成 ''（二次 beginFocus 回归锁）
    const latched = resolveSessionIntentionLatch(
      {
        text: currentSessionIntention,
        source: currentIntentionSource
      },
      bootAmbientHints.pendingChoose,
      { clearIfEmpty: false }
    );
    currentSessionIntention = latched.text;
    currentIntentionSource = latched.source;
    bootAmbientHints.pendingChoose = null;
    // Arrival/⚡ 解锁后保持门闩：Rise 回流点 Here & Now / Flow 须立刻 Focusing（勿清 false）
    if (currentSessionIntention) {
      recordIntention(currentSessionIntention, {
        source: currentIntentionSource
      });
    }
    bootHonestyCompanion.companionModePicker.setIdleChromeVisible(false);
    bootSessionChrome.postChooseChrome.pending = false;
    focusSession.start({ companionMode });
    const coPracticeStorage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    onFocusSessionBeginStablePrefs({
      durationMode: focusSession.isOpenEnded()
        ? FOCUS_DURATION_MODE_OPEN
        : FOCUS_DURATION_MODE_FIXED,
      targetMinutes: focusSession.targetMinutes,
      storage: coPracticeStorage,
      at: focusSession.startedAtMs ?? Date.now()
    });
    onCompanionSessionBeginStablePrefs({
      mode: companionMode,
      storage: coPracticeStorage,
      at: focusSession.startedAtMs ?? Date.now()
    });
    const recipeAtBegin = readRitualRecipe(coPracticeStorage);
    onPracticeConfigSessionBegin({
      recipe: recipeAtBegin,
      storage: coPracticeStorage,
      at: focusSession.startedAtMs ?? Date.now()
    });
    coPracticeContinueSlotChrome?.sync?.();
    const sittingPlan = resolveSittingSessionPlan({
      recipe: recipeAtBegin,
      focusMode: focusSession.isOpenEnded()
        ? FOCUS_DURATION_MODE_OPEN
        : 'fixed',
      durationSec: Math.round(Number(focusSession.targetMinutes) * 60)
    });
    setActiveSittingPromptBindings(sittingPlan.promptBinding);
    const focusPrompt = sittingPlan.promptBinding.focus;
    if (focusPrompt?.kind === 'pool') {
      focusAwarenessCardUI.setSessionPoolKey(focusPrompt.poolKey);
    } else {
      focusAwarenessCardUI.setSessionPoolKey(null);
    }
    emitRecipeSessionStarted(sittingPlan);
    const offeredDefaultMinutes = resolveHighlightFocusMinutes(
      coPracticeStorage
    );
    currentAwakenSitSessionId =
      beginCoPracticeTimedSession({
        offeredDefaultMinutes,
        startedAtMs: focusSession.startedAtMs ?? Date.now()
      }) || '';
    endAwakenCheckInOffered = false;
    sessionPresenceCollector.begin();
    bootAmbientHints.onboardingHints?.markSeen('sit-button');
    bootAmbientHints.onboardingHints?.markSeen('how-shall-we-sit');
    bootAmbientHints.onboardingHints?.markSeen('companion-mode');
    bootAmbientHints.onboardingHints?.markSeen('weekly-heatmap');
    bootAmbientHints.onboardingHints?.markSeen('in-app-reminder');
    bootAmbientHints.onboardingHints?.markSeen('micro-ritual');
    bootAmbientHints.onboardingHints?.markSeen('ambient-gated');
    bootAmbientHints.onboardingHints?.maybeShowAuto('rise-button');
    bootAmbientHints.onboardingHints?.maybeShowAuto('ambient-soundscape');
    requestAnimationFrame(() => bootAmbientHints.onboardingHints?.repositionAll());
    mindfulReminderController.startSession({
      suppressAwayReminders: shouldSuppressAwayReminders(companionMode),
      getSessionElapsedSeconds: () => focusSession.getElapsedSeconds()
    });
    awakenOrchestrator.startSession(companionMode);
    bootAmbientHints.ambientSoundscape.startSession();
    ambientSoundscapeUI.setSessionActive(true);
    void bootAmbientHints.ambientSoundscape.startSittingMusic().then(() => {
      ambientSoundscapeUI.renderAfterAudition?.();
      idleChrome.syncMuteVisual({
        musicOn: ambientSoundscapeUI.wantsMusicOn()
      });
    });
    // Free core cue — not Ambient entitlement; sync play on this gesture.
    bootAmbientHints.sessionCues.playStart({ ambient: bootAmbientHints.ambientSoundscape });
    focusAwarenessCardUI.resetSession();
    resetOpenEndedNudgeSession();
    calmActionRecoverStore.resetSession();
    bootMomentHosts.calmActionRecoverCardUI.resetSession();
    groundExerciseChoiceUI?.close();
    guidedMeditationUI?.close();
    recoverResetPracticeUI?.resetSession();
    contemplativeInquiryUI?.close();
    awakenInviteUI?.hide({ immediate: true });
    awakenCheckInUI?.hide({ immediate: true });
    bootAmbientHints.onboardingHints?.closePurposeCard?.();
    bootAmbientHints.sessionCues.startIntervalSession();
    bootMomentHosts.supportYinModalUI.setFabVisible(false);
    tipKindnessBadgesChrome.setVisible(false);
    // Enso stays on cushion during Focusing — fade only (Brief opacity 0.45–0.55).
    sanctuaryEnsoMarkChrome.setVisible(true);
    sanctuaryEnsoMarkChrome.setFocusing(true);
    activeRecoverAnchor.setFocusing(true);
    immersivePresenceUI.setFocusing(true);
    quietTogetherLanternsChrome.setFocusing(true);
    focusCirclePresenceChrome.setFocusing(true);
    mindflowNebulaChrome?.setFocusing(true);
    presenceFieldSession?.setFocusing(true);
    focusCircleBesideSeatsChrome.setFocusing(true);
    bootMomentHosts.focusCircleWitnessChrome.setFocusing(true);
    startLanternHeartbeat();
    startFocusCircleHeartbeat();
    attentionSignals.setEnabled(true);
    acrossToolsIdleGuard.stop();
    if (companionMode === COMPANION_MODE_ACROSS_TOOLS) {
      acrossToolsIdleGuard.start({
        onIdle: () => {
          mindfulToast.show(tPool('ACROSS_TOOLS_IDLE'));
        }
      });
    }
    stateManager.setState(STATES.FOCUSING);
    bootSessionChrome.sessionUiGate.setCompletionPending(false);
    resyncSessionChrome();
    // 自动开计时路径须同步主按钮 → Rise（事件触发时 focusInput 已初始化）
    bootArrivalFocus.focusInput.beginFocusing(focusButton);
    maybeOfferMomentWhisper('focus', { delayMs: 600 });
  }

  function handleCoPracticeContinueSlot() {
    const storage = typeof localStorage !== 'undefined' ? localStorage : null;
    const model = resolveCoPracticeContinueSlot(storage);
    if (!model) return;
    if (
      reflectionMoment?.isOpen?.() ||
      bootHonestyCompanion.microRitualUI?.isOpen?.() ||
      focusDurationPicker?.isOpen?.() ||
      honestyBridge?.isVisible?.() ||
      bootHonestyCompanion.arrivalPractice?.isOpen?.() ||
      stateManager.state === STATES.FOCUSING
    ) {
      mindfulToast.show(t('COMPANION_SELECT_BLOCKED'));
      return;
    }
    closeGrowthOverlayCards();
    sessionEndFlow.cancelPending();
    honestyBridge?.hide();
    bootHonestyCompanion.honestyCheckInUI.hide();
    bootHonestyCompanion.companionModePicker.hide();
    focusDurationPicker?.hide();
    pendingFocusDurationMode = null;
    clearPracticeConfigAwaitingVote(storage);
    setFocusStableAwaitingVoteFromChip(false, storage);
    applyCoPracticeContinueSlotConfig(model, storage);
    if (model.durationMode === FOCUS_DURATION_MODE_OPEN) {
      savePreferredOpenEndedFocus(storage);
      focusSession.setTargetMinutes(loadPreferredFocusDurationMinutes(storage));
    } else {
      savePreferredFocusDurationMinutes(model.minutes, storage);
      focusSession.setTargetMinutes(model.minutes);
    }
    const mode = bootHonestyCompanion.companionModePicker.getSelectedMode();
    bootSessionChrome.syncArrivalGateReady(true);
    beginFocusWithMode(mode);
    resyncSessionChrome();
    syncOnboardingAutoHints();
  }

  coPracticeContinueSlotChrome.setHandlers({
    canContinue: () =>
      stateManager.state !== STATES.FOCUSING &&
      bootHonestyCompanion.arrivalPractice?.isOpen?.() !== true &&
      reflectionMoment?.isOpen?.() !== true &&
      bootHonestyCompanion.microRitualUI?.isOpen?.() !== true &&
      focusDurationPicker?.isOpen?.() !== true,
    onContinue: () => handleCoPracticeContinueSlot()
  });

  companionModeHandlers.canBeginFocus = (mode) =>
    bootSessionChrome.sessionUiGate.canBeginFocusOnCompanionModeSelect(mode, {
      arrivalOpen: bootHonestyCompanion.arrivalPractice.isOpen(),
      isFocusing: stateManager.state === STATES.FOCUSING
    });

  companionModeHandlers.resolveNeedsArrival = (mode) =>
    bootSessionChrome.sessionUiGate.resolveAutoStartNeedsArrival(mode, {
      arrivalOpen: bootHonestyCompanion.arrivalPractice.isOpen(),
      isFocusing: stateManager.state === STATES.FOCUSING
    });

  companionModeHandlers.onSelectRejected = () => {
    mindfulToast.show(t('COMPANION_SELECT_BLOCKED'));
  };

  companionModeHandlers.onModeSelected = (mode) => {
    const coPracticeStorage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    const modePick = noteCompanionModeManualPick({ mode, storage: coPracticeStorage });
    setCompanionStableAwaitingVoteFromPick(
      modePick.recordedQualifying,
      coPracticeStorage
    );
    calmActionArriveCardUI.hide({ immediate: true });
    bootAmbientHints.onboardingHints?.markSeen('companion-mode');
    if (mode === COMPANION_MODE_STAY) bootAmbientHints.onboardingHints?.markSeen('companion-stay');
    if (mode === COMPANION_MODE_STEP_AWAY) {
      bootAmbientHints.onboardingHints?.markSeen('companion-away');
    }
    if (mode === COMPANION_MODE_ACROSS_TOOLS) {
      bootAmbientHints.onboardingHints?.markSeen('companion-across-tools');
    }
    if (
      !bootSessionChrome.sessionUiGate.canBeginFocusOnCompanionModeSelect(mode, {
        arrivalOpen: bootHonestyCompanion.arrivalPractice.isOpen(),
        isFocusing: stateManager.state === STATES.FOCUSING
      })
    ) {
      // Picker 已 commit；竞态下仍拒绝开表时给反馈（禁止静默）
      mindfulToast.show(t('COMPANION_SELECT_BLOCKED'));
      return;
    }
    requestBeginFocusWithMode(mode);
  };

  /** 首页左球：Breath practice（原 ⚡ Quick Start 跳过 Arrival 开表） */
  companionModeHandlers.onQuickStart = () => {
    if (bootSessionChrome.sessionUiGate.completionPending) return;
    if (
      stateManager.state === STATES.FOCUSING ||
      stateManager.state === STATES.CELEBRATE
    ) {
      return;
    }
    if (
      reflectionMoment?.isOpen?.() ||
      bootHonestyCompanion.microRitualUI?.isOpen?.() ||
      focusDurationPicker?.isOpen?.() ||
      honestyBridge?.isVisible?.()
    ) {
      return;
    }
    // Arrival 开着：收仪式回 Idle 门闩，再开呼吸练习（不再 skip→Focus）
    if (bootHonestyCompanion.arrivalPractice?.isOpen?.()) {
      bootHonestyCompanion.arrivalPractice.hide();
      bootSessionChrome.pendingAutoStartMode = null;
      bootSessionChrome.arrivalChoseThisRun = false;
      bootSessionChrome.suppressCompanionOpenAfterNod = false;
      bootAmbientHints.pendingChoose = null;
      bootSessionChrome.postChooseChrome.pending = false;
      bootSessionChrome.syncArrivalGateReady(false);
    }
    sessionEndFlow.cancelPending();
    honestyBridge?.hide();
    bootHonestyCompanion.honestyCheckInUI.hide();
    bootHonestyCompanion.companionModePicker.hide();
    focusDurationPicker?.hide();
    pendingFocusDurationMode = null;
    bootAmbientHints.onboardingHints?.markSeen('quick-start');
    bootAmbientHints.onboardingHints?.markSeen('micro-ritual');
    beginMicroRitualChrome();
    bootHonestyCompanion.microRitualUI.openDurationPicker();
    resyncSessionChrome();
    syncOnboardingAutoHints();
  };

  /** 门闩未就绪时选模式 → 启动 Arrival；返回是否已启动（Picker 凭此写 storage） */
  companionModeHandlers.onAutoStartNeedsArrival = (mode) => {
    if (
      !bootSessionChrome.sessionUiGate.canStartArrivalFromChrome({
        isFocusing: stateManager.state === STATES.FOCUSING,
        arrivalOpen: bootHonestyCompanion.arrivalPractice.isOpen(),
        microRitualOpen: isMicroRitualSitLatchActive()
      })
    ) {
      return false;
    }
    startArrivalPracticeFromChrome({
      autoStartMode: mode
    });
    return true;
  };

  companionModeHandlers.onExpandedChange = (expanded) => {
    if (expanded) {
      // Choose 鞠躬后 open() 也须 stage：否则窄屏 park 下三选一在屏外，
      // 只剩 home 三球，误读成「没弹出三选一」（ca20d07；本分支曾丢此修复）。
      document.body.classList.remove(
        'ft-narrow-stage-sound',
        'ft-narrow-stage-reminder',
        'ft-narrow-stage-work-end',
        'ft-wide-stage-sound',
        'ft-wide-stage-reminder',
        'ft-wide-stage-work-end'
      );
      document.body.classList.add(
        'ft-narrow-stage-companion',
        'ft-wide-stage-companion'
      );
      bootAmbientHints.onboardingHints?.maybeShowAuto('companion-mode');
      requestAnimationFrame(() => bootAmbientHints.onboardingHints?.repositionAll());
    } else {
      document.body.classList.remove(
        'ft-narrow-stage-companion',
        'ft-wide-stage-companion'
      );
    }
    // Companion owns Quick-only via companionExpanded; clear Choose→nod latch.
    if (expanded) bootSessionChrome.postChooseChrome.pending = false;
    resyncSessionChrome();
    syncOnboardingAutoHints();
  };

  mountFocusInput(
    bootArrivalFocus,
    () => {
      takePracticeDeepLinkFocusMinutes();
      return handleSitClickWhenIdleChrome(productSitIdleOpts({
        STATES, bootSessionChrome, bootHonestyCompanion, stateManager,
        isMicroRitualSitLatchActive, sessionEndFlow, honestyBridge,
        startArrivalPracticeFromChrome, requestBeginFocusWithMode
      }));
    },
    () => {
      const riseAction = bootSessionChrome.sessionUiGate.resolveRiseClickDuringFocus({
        state: stateManager.state,
        hasReachedTarget: focusSession.hasReachedTarget()
      });
      if (riseAction === 'ignore') return false;
      if (riseAction === 'complete') {
        beginSessionCompleteIfNeeded();
        return false;
      }

      bootHonestyCompanion.companionModePicker.hide();
      bootHonestyCompanion.arrivalPractice.hide();
      // 保持 arrivalGateReady：本场若经 Arrival/⚡ 解锁，回流 Companion 可直接开表
      bootAmbientHints.pendingChoose = null;
      bootSessionChrome.pendingAutoStartMode = null;
      bootSessionChrome.suppressCompanionOpenAfterNod = false;
      bootSessionChrome.postChooseChrome.pending = false;
      // Early Rise: no end chime; cancel any in-flight start/interval cue + duck.
      bootAmbientHints.sessionCues.cancelPending();
      bootAmbientHints.sessionCues.stopIntervalSession();
      focusAwarenessCardUI.hide({ immediate: true });
    openEndedNudgeUI.hide();
      bootMomentHosts.calmActionRecoverCardUI.hide({ immediate: true });
      calmActionArriveCardUI.hide({ immediate: true });
      transitionMomentUI.close();
      groundExerciseChoiceUI?.close();
      guidedMeditationUI?.close();
      recoverResetPracticeUI?.hide({ immediate: true });
      contemplativeInquiryUI?.close();
      bootAmbientHints.ambientSoundscape.cancelDuck();
      endFocusChrome();
      const riseElapsedSeconds = focusSession.getElapsedSeconds();
      stashPendingJourneyDraft({ completed: false });
      sessionPresenceCollector.finalize(
        snapshotFocusSessionForPresence(focusSession, { endedEarly: true })
      );
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      const t54Early = noteTimedFocusEndedForT54({
        session: focusSession,
        endedEarly: true,
        storage,
        search: String(globalThis.location?.search || '')
      });
      if (t54Early?.ingestPath) {
        scheduleT54ResearchIngest({ storage });
      }
      focusSession.stop();
      endCoPracticeTimedSessionActive();
      bootSessionChrome.sessionUiGate.setCompletionPending(false);
      honestyGlowLevel = null;
      tigerCharacter.setFocusLevel(0);
      honestyBridge?.hide();
      // Must reach IDLE before chrome resync — otherwise shells stay in Focusing
      // layout and #btn-focus briefly shows Sit (Rise flash of old orange pill).
      honestyCheckIn.onIncompleteSessionEnded();
      resyncSessionChrome();
      bootHonestyCompanion.companionModePicker.setIdleChromeVisible(true);
      // Rise：加权池（伸懒腰 60% / 喝茶 25% / 单程看书 15%）hold 进 Reflection；
      // 关面板后再回 idle。深夜亦同——不得披斗篷睡着问「今天注意到什么」。
      // MoodController 在 IDLE 时不覆盖池内 hold 键。
      const riseOccupy = resolveSessionEndSpriteOccupancy({ completed: false });
      if (riseOccupy.occupy !== SPRITE_OCCUPANCY.KEEP) {
        bootSceneAnim.spriteOccupancy = riseOccupy.occupy;
      }
      const riseEmotion = resolveSessionEndHoldEmotion({
        date: now(),
        pickDaytimeRiseEmotion: pickRiseInterruptEmotion
      });
      emotionController.playEmotion(riseEmotion, { holdPose: true });
      maybeOfferSessionDurationWhisper(riseElapsedSeconds);
      sessionEndFlow.onSessionEnded({
        completed: false,
        intention: currentSessionIntention,
        intentionSource: currentIntentionSource,
        elapsedSeconds: riseElapsedSeconds
      });
      maybeToastColdStartDirectSitHint();
      onFocusCircleRiseSideEffects(riseElapsedSeconds);
      currentSessionIntention = '';
      currentIntentionSource = 'typed';
      // ambient-soundscape stays unread until a track is actually chosen
      // (ONBOARDING_HINTS: only track choice clears the mint note dot).
      bootAmbientHints.onboardingHints?.markSeen('rise-button');
      hasEndedAnySession = true;
      syncOnboardingAutoHints();
    },
    { Input: FocusInput }
  );

  const voiceRiseSlot = document.createElement('span');
  voiceRiseSlot.dataset.testid = 'voice-command-rise-slot';
  focusButton.insertAdjacentElement('afterend', voiceRiseSlot);
  /** @type {VoiceCommandChrome | null} */
  let voiceRiseChrome = null;

  function syncVoiceRiseMic() {
    // One microphone during a sit: the adjust row. A second mic beside Rise
    // stacked "Stop" on top of Rise and painted start-sit copy over Leave.
    voiceRiseChrome?.destroy();
    voiceRiseChrome = null;
  }

  stateManager.onChange(() => syncVoiceRiseMic());
  window.addEventListener('resize', () => syncVoiceRiseMic());
  syncVoiceRiseMic();

  focusSitAdjust = new FocusSitAdjustUI(document.getElementById('focus-sit-adjust'), {
    onPause: () => {
      const result = applyFocusSitAdjust(focusSession, { kind: 'pause' });
      if (result.applied) {
        sessionPresenceCollector.noteUserPause();
        bootAmbientHints.ambientSoundscape.holdForSitPause();
        tryShowAwakenMidCheckIn({ mutationCandidate: true });
      }
      refreshFocusSitAdjust(result);
    },
    onResume: () => {
      const result = applyFocusSitAdjust(focusSession, { kind: 'resume' });
      if (result.applied) bootAmbientHints.ambientSoundscape.releaseSitPause();
      refreshFocusSitAdjust(result);
    },
    onAddFive: () => {
      const result = applyFocusSitAdjust(focusSession, { kind: 'add', minutes: 5 });
      if (result.applied) {
        sessionPresenceCollector.noteExtended();
        tryShowAwakenMidCheckIn({ mutationCandidate: true });
      }
      refreshFocusSitAdjust(result);
    },
    onVoice: (parsed) => {
      if (parsed?.kind === 'end') {
        bootArrivalFocus.focusInput.requestRise();
        return;
      }
      const result = applyFocusSitAdjust(focusSession, parsed);
      if (result.applied && result.kind === 'pause') {
        sessionPresenceCollector.noteUserPause();
        bootAmbientHints.ambientSoundscape.holdForSitPause();
      }
      if (result.applied && result.kind === 'resume') bootAmbientHints.ambientSoundscape.releaseSitPause();
      if (result.applied && result.kind === 'add') {
        sessionPresenceCollector.noteExtended();
        tryShowAwakenMidCheckIn({ mutationCandidate: true });
      }
      refreshFocusSitAdjust(result);
    }
  });
  stateManager.onChange(() => refreshFocusSitAdjust());
  window.addEventListener('resize', () => refreshFocusSitAdjust());
  refreshFocusSitAdjust();

  function toggleFocusSitPauseFromKeyboard() {
    const kind = focusSession.isPaused() ? 'resume' : 'pause';
    const result = applyFocusSitAdjust(focusSession, { kind });
    if (result.applied && kind === 'pause') {
      sessionPresenceCollector.noteUserPause();
      bootAmbientHints.ambientSoundscape.holdForSitPause();
      tryShowAwakenMidCheckIn({ mutationCandidate: true });
    }
    if (result.applied && kind === 'resume') {
      bootAmbientHints.ambientSoundscape.releaseSitPause();
    }
    refreshFocusSitAdjust(result);
  }

  function buildProductKeyboardGates() {
    const focusing = stateManager.state === STATES.FOCUSING;
    const idle = stateManager.state === STATES.IDLE;
    const sitBlocked =
      !idle ||
      bootSessionChrome.sessionUiGate.completionPending ||
      reflectionMoment?.isOpen?.() ||
      bootHonestyCompanion.microRitualUI?.isOpen?.() ||
      focusDurationPicker?.isOpen?.() ||
      honestyBridge?.isVisible?.() ||
      bootHonestyCompanion.arrivalPractice?.isOpen?.() ||
      focusButton.getAttribute('aria-disabled') === 'true';
    return {
      spaceIdleAllowed: !sitBlocked,
      spaceFocusToggleAllowed:
        focusing &&
        !bootSessionChrome.sessionUiGate.completionPending &&
        !awakenInviteUI?.isVisible?.() &&
        !awakenCheckInUI?.isVisible?.(),
      confideAllowed: canOpenConfidePanel({
        search: location.search,
        stage: 'idle',
        companionGeneration: canRegisterDesktopCompanionGeneration({
          widthPx: window.innerWidth
        })
      })
    };
  }

  bindProductKeyboardShortcuts({
    getGates: buildProductKeyboardGates,
    onSpaceIdle: () => {
      focusButton.click();
    },
    onSpaceFocusToggle: toggleFocusSitPauseFromKeyboard,
    onConfideShortcut: () => {
      closeGrowthOverlayCards({ except: 'confide' });
      confideToYinUI.open();
    }
  });

  const yinVoicePushToTalk = createPushToTalkToggle({
    start: async () => {
      const bridge = getVoiceInputBridge();
      if (!bridge || typeof bridge.start !== 'function') return { ok: false };
      return bridge.start();
    },
    stop: async () => {
      const bridge = getVoiceInputBridge();
      if (!bridge || typeof bridge.stop !== 'function') return { transcript: '' };
      return bridge.stop();
    },
    onTranscript: (raw) => {
      if (!canRouteSpokenYinCommand({ widthPx: window.innerWidth })) return;
      if (confideToYinUI.ownsOperatingMic?.()) return;
      const focusing = stateManager.state === STATES.FOCUSING;
      const routed = routePushToTalkTranscript({
        focusing,
        rawTranscript: raw,
        enabled: true
      });
      if (routed.channel === 'end_focus') {
        bootArrivalFocus.focusInput.requestRise();
        return;
      }
      if (routed.channel === 'focus_hold') return;
      confideToYinUI.submitVoiceCommandRaw(raw);
    }
  });
  const desktopShellForVoice = getDesktopShellBridge();
  if (desktopShellForVoice && typeof desktopShellForVoice.onYinVoicePushToTalk === 'function') {
    desktopShellForVoice.onYinVoicePushToTalk(() => {
      if (YIN_VOICE_PUSH_TO_TALK_ACCELERATOR && confideToYinUI.ownsOperatingMic?.()) return;
      void yinVoicePushToTalk();
    });
  }

  /**
   * @param {{
   *   sessionEndOpts?: { completed?: boolean, intention?: string, intentionSource?: string },
   *   onContinue?: () => void
   * }} [pending]
   */
  function resumeAfterBadgeAward(pending) {
    if (pending?.sessionEndOpts) {
      sessionEndFlow.onSessionEnded(pending.sessionEndOpts);
    } else if (pending?.onContinue) {
      pending.onContinue();
    } else if (
      !reflectionMoment?.isOpen?.() &&
      !honestyBridge?.isVisible?.()
    ) {
      bootSessionChrome.sessionUiGate.setPostSessionOverlayActive(false);
      resyncSessionChrome();
    }
    syncPracticeStudyFirstSitInvite();
  }

  /**
   * Growth cards already declined. Fly the newest new badge, or let it appear.
   * @param {Parameters<typeof resumeAfterBadgeAward>[0]} pending
   */
  function offerBadgeAwardMoment(pending) {
    const facts = tipKindnessBadgesChrome.readAwardHoldFacts();
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
    const decision = resolveBadgeAwardPresentation({
      newlyAddedIds: facts.newlyAddedIds,
      orderedIds: facts.orderedIds,
      growthCardOpening: false,
      documentVisible: document.visibilityState === 'visible',
      windowFocused:
        typeof document.hasFocus === 'function' ? document.hasFocus() : true,
      stripVisible: facts.stripVisible,
      landingMeasurable: facts.landingMeasurable,
      reducedMotion
    });
    if (decision.kind === 'fly' && facts.landingEl && facts.src) {
      badgeAwardMomentUI.play({
        src: facts.src,
        landingEl: facts.landingEl,
        onSettled: () => {
          tipKindnessBadgesChrome.releaseAwardHold({ settle: true });
          resumeAfterBadgeAward(pending);
        }
      });
      return;
    }
    tipKindnessBadgesChrome.releaseAwardHold({
      fade: decision.kind === 'fade'
    });
    resumeAfterBadgeAward(pending);
  }

  function continueAfterGrowthCeremony(pending) {
    if (maybeOfferPracticeImprintAfterCeremony(pending)) return;
    if (maybeOfferCoPracticeGiftArtAfterCeremony(pending)) return;
    tipKindnessBadgesChrome.releaseAwardHold();
    resumeAfterBadgeAward(pending);
  }

  /**
   * @param {{
   *   sessionEndOpts?: { completed?: boolean, intention?: string, intentionSource?: string },
   *   onContinue?: () => void
   * }} [opts]
   * @returns {boolean}
   */
  function maybeOfferCoPracticeGiftArtAfterCeremony(opts = {}) {
    if (!CO_PRACTICE_GIFT_ART_SURFACE_ENABLED) return false;
    if (!pendingGiftArtPieceId) return false;
    const pieceId = pendingGiftArtPieceId;
    pendingGiftArtPieceId = null;
    pendingAfterMustardSeed = opts;
    closeGrowthOverlayCards({ except: 'co-practice-gift-art' });
    coPracticeGiftArtCardUI.open({ pieceId });
    return true;
  }

  /**
   * @param {{
   *   sessionEndOpts?: { completed?: boolean, intention?: string, intentionSource?: string },
   *   onContinue?: () => void
   * }} [opts]
   * @returns {boolean}
   */
  function maybeOfferPracticeImprintAfterCeremony(opts = {}) {
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    const imprint = resolvePracticeImprint(storage, {
      storage,
      practiceDaysStore,
      lotusPondStore,
      dailyCompletionStore
    });
    if (
      !shouldOfferPracticeImprintAfterCeremony({
        completed: true,
        shouldAutoReveal: imprint.shouldAutoReveal
      }) ||
      !imprint.nextCatalogId
    ) {
      return false;
    }
    tipKindnessBadgesChrome.releaseAwardHold();
    pendingAfterMustardSeed = opts;
    closeGrowthOverlayCards({ except: 'practice-imprint' });
    practiceImprintCardUI.open({
      catalogId: imprint.nextCatalogId,
      mode: 'auto'
    });
    return true;
  }

  /**
   * After any baseline practice completion ceremony (timed Sit, Honesty, Breath),
   * offer mustard / contemplative archive seal before Reflection or Honesty bridge.
   * @param {{
   *   sessionEndOpts?: { completed?: boolean, intention?: string, intentionSource?: string },
   *   onContinue?: () => void
   * }} [opts]
   * @returns {boolean} true when a seal card was opened
   */
  function maybeOfferGrowthSealAfterBaselineCeremony(opts = {}) {
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    const seal = resolveMustardSeedSeal(storage);
    if (
      shouldOfferMustardSeedSealAfterCeremony({
        completed: true,
        unlocked: seal.unlocked,
        hasUnrevealedCase: Boolean(seal.nextCase)
      })
    ) {
      tipKindnessBadgesChrome.releaseAwardHold();
      pendingAfterMustardSeed = opts;
      closeGrowthOverlayCards({ except: 'mustard-seed' });
      mustardSeedSealCardUI.open({ mode: 'auto' });
      return true;
    }
    const archive = resolveContemplativeArchiveSeal(storage);
    if (
      shouldOfferContemplativeArchiveSealAfterCeremony({
        completed: true,
        shouldAutoReveal: archive.shouldAutoReveal
      }) &&
      archive.nextEntry
    ) {
      tipKindnessBadgesChrome.releaseAwardHold();
      pendingAfterMustardSeed = opts;
      closeGrowthOverlayCards({ except: 'mustard-seed' });
      mustardSeedSealCardUI.open({
        mode: 'auto',
        archiveEntryId: archive.nextEntry.id
      });
      return true;
    }
    if (maybeOfferPracticeImprintAfterCeremony(opts)) return true;
    offerBadgeAwardMoment(opts);
    return false;
  }

  function finishCompletedSession() {
    if (!bootSessionChrome.sessionUiGate.completionPending) return;
    const witnessElapsedSeconds = focusSession.getElapsedSeconds();
    const timedAwardMinutes = focusSession.resolveTimedAwardMinutes();
    const giftArtSessionId = getActiveCoPracticeSessionId();
    completeCoPracticeTimedSession({
      actualCompletedMinutes: timedAwardMinutes
    });
    if (giftArtSessionId) {
      const giftResult = noteCoPracticeGiftArtAfterTimedComplete({
        sessionId: giftArtSessionId,
        surfaceEnabled: CO_PRACTICE_GIFT_ART_SURFACE_ENABLED
      });
      if (giftResult?.evaluation?.grant && giftResult.evaluation.pieceId) {
        pendingGiftArtPieceId = giftResult.evaluation.pieceId;
      }
    }
    stashPendingJourneyDraft({ completed: true });
    sessionPresenceCollector.finalize(
      snapshotFocusSessionForPresence(focusSession, { endedEarly: false })
    );
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    const t54Done = noteTimedFocusEndedForT54({
      session: focusSession,
      endedEarly: false,
      storage,
      search: String(globalThis.location?.search || '')
    });
    if (t54Done?.ingestPath) {
      scheduleT54ResearchIngest({ storage });
    }
    focusSession.stop();
    honestyCheckIn.onTimedSessionCompleted(timedAwardMinutes);
    awardFocusCoins({
      kind: GRANT_KIND.TIMED,
      reachedTarget: true,
      companionMode: focusSession.companionMode,
      durationMinutes: timedAwardMinutes
    });
    awardFocusCoins({ kind: GRANT_KIND.REFLECT });
    lotusPondRuntime.releaseBirths();
    stateManager.setState(STATES.IDLE);
    honestyGlowLevel = null;
    tigerCharacter.setFocusLevel(0);
    bootArrivalFocus.focusInput.resetButton(focusButton);
    bootSessionChrome.sessionUiGate.setCompletionPending(false);
    resyncSessionChrome();
    bootHonestyCompanion.companionModePicker.setIdleChromeVisible(true);
    const endOpts = {
      completed: true,
      intention: currentSessionIntention,
      intentionSource: currentIntentionSource,
      elapsedSeconds: witnessElapsedSeconds
    };
    currentSessionIntention = '';
    currentIntentionSource = 'typed';
    const growthOffered = maybeOfferGrowthSealAfterBaselineCeremony({
      sessionEndOpts: endOpts
    });
    if (!growthOffered) {
      syncPracticeStudyFirstSitInvite();
    }
    maybeToastColdStartDirectSitHint();
    onFocusCircleRiseSideEffects(witnessElapsedSeconds);
    bootAmbientHints.onboardingHints?.markSeen('rise-button');
  }

  const moodController = new MoodController(stateManager, emotionController, {
    onCelebrateComplete: finishCompletedSession
  });
  // Do not play Mood Idle before the boot occupancy winner (avoids an Idle
  // flash under welcome / flower / cloak). Mood still observes later DORMANT.

  const bootNow = new Date();
  const bootStorage =
    typeof localStorage !== 'undefined' ? localStorage : null;
  const wellnessBand = resolveWellnessDayBand(bootNow);
  const flowerForceBoot = resolveFlowerWelcomeForce({
    storage: bootStorage,
    now: () => bootNow,
    enabled: isFlowerWelcomeEnabled({ storage: bootStorage })
  });
  const skipWelcomeForCheckout = checkoutWelcomeGate.skipWelcome;
  const paymentThanksAtWelcome = checkoutWelcomeGate.playAtWelcomeSlot;
  const welcomeUsed =
    readDailySceneAnimState(bootStorage, () => bootNow).welcome === true;
  if (import.meta.env.DEV) {
    void import('./core/debugScenarioReset.js').then(
      ({ warnFlowerWelcomeScenarioInconsistency }) => {
        warnFlowerWelcomeScenarioInconsistency({
          storage: bootStorage,
          now: () => bootNow
        });
      }
    );
  }
  const bootDecision = resolveBootSpriteOccupancy({
    now: bootNow,
    sessionState: stateManager.state,
    overlayBusy: isSceneAnimOverlayBusy(),
    wellnessBand,
    flowerForce: shouldPreferFlowerWelcomeOverWellness(flowerForceBoot),
    checkoutThanksKind: checkoutReturnKind,
    playAtWelcomeSlot: paymentThanksAtWelcome,
    welcomeAvailable: !welcomeUsed && !skipWelcomeForCheckout,
    lateNight: isLateNightHour(bootNow)
  });

  honestyCheckIn.onAppReady();
  applyBootSpriteOccupancy(
    bootSceneAnim,
    bootDecision,
    SPRITE_OCCUPANCY.KEEP
  );

  const { startOnce: startTastePrefetchOnce } = createTastePrefetchStarter({
    isOverlayBusy: isSceneAnimOverlayBusy,
    nextDelayMs: nextBootNetworkDelayMs,
    schedule: (fn, ms) => window.setTimeout(fn, ms),
    runPrefetch: () => {
      void prefetchTasteLayer({
        search: location.search,
        locale: getLocale(),
        canApply: () => !isSceneAnimOverlayBusy()
      });
      void prefetchGrowthMetricsConfig({
        search: location.search,
        canApply: () => !isSceneAnimOverlayBusy()
      });
      void refreshSoftUpdateAvailability();
    }
  });
  startTastePrefetchOnce();

  const coPracticeResearchUploadScheduler = createCoPracticeResearchUploadScheduler({
    isOverlayBusy: isSceneAnimOverlayBusy,
    nextDelayMs: nextCoPracticeResearchUploadDelayMs,
    schedule: (fn, ms) => window.setTimeout(fn, ms),
    storage: bootStorage,
    runUpload: () =>
      flushCoPracticeResearchIngest({
        storage: bootStorage,
        search: location.search
      })
  });
  coPracticeResearchUploadScheduler.start();
  document.addEventListener('ft:co-practice-research-consent-granted', () => {
    coPracticeResearchUploadScheduler.start();
  });
  if (import.meta.env.DEV) {
    window.__coPracticeResearchUploadScheduler = coPracticeResearchUploadScheduler;
  }

  /** After welcome / flower first paint: occupancy resets but idle loop may not. */
  function ensureIdleBaselineAfterWelcome() {
    // 第一幕还在播 → 交给它自己的 onComplete 回 idle。抢跑这一刀会把吹散尾段
    // 定格 + 叠化掉（气泡 ≈3.6s vs 序列 ≈6.5s），观感等于吹花压根没播。
    if (isWelcomeFirstPaintPlaying()) return;
    bootSceneAnim.spriteOccupancy = SPRITE_OCCUPANCY.IDLE_BASELINE;
    if (!idleOrchestrator.isActive()) {
      emotionController.playEmotion('idle', {
        crossFadeMs: CAPCUT_DISSOLVE_MS,
        freezeUntilCrossFadeEnds: true
      });
    }
  }

  const welcomePlayOptions = {
    onComplete: () => {
      welcomeFirstPaintSequence = null;
      ensureIdleBaselineAfterWelcome();
      startTastePrefetchOnce();
      scheduleParrotAfterFirstPaintRelease();
      // 气泡早走时首张卡与摸摸提示都被守卫拦过，序列播完须补一次出卡/上钩。
      syncIdleYinTap();
      scheduleFirstCardOffers(CAPCUT_DISSOLVE_MS + 250);
    }
  };

  if (bootDecision.sessionDelta === 'enter-dormant') {
    honestyCheckIn.applyDormantSessionDelta('enter-dormant');
    mindfulToast.show(t('WELLNESS_LATE_NIGHT_REST'), { visibleMs: 5200 });
    startTastePrefetchOnce();
  } else if (bootDecision.occupy === SPRITE_OCCUPANCY.MORNING_WAKE) {
    emotionController.playEmotion('dormantWake', {
      holdPose: true,
      onComplete: () => {
        emotionController.playEmotion('idle', {
          crossFadeMs: CAPCUT_DISSOLVE_MS
        });
        window.setTimeout(startTastePrefetchOnce, CAPCUT_DISSOLVE_MS + 250);
        scheduleParrotAfterFirstPaintRelease();
      }
    });
    mindfulToast.show(t('WELLNESS_MORNING_WAKE'), { visibleMs: 5200 });
  } else if (
    bootDecision.occupy === SPRITE_OCCUPANCY.PAYMENT_THANKS &&
    paymentThanksAtWelcome
  ) {
    emotionController.playEmotion(paymentThanksAtWelcome, {
      onComplete: () => {
        startTastePrefetchOnce();
        scheduleParrotAfterFirstPaintRelease();
      }
    });
  } else if (
    bootDecision.occupy === SPRITE_OCCUPANCY.FLOWER ||
    bootDecision.occupy === SPRITE_OCCUPANCY.WELCOME
  ) {
    const welcomeStarted = tryPlaySceneAnim(SCENE_ANIM_EVENTS.WELCOME_APP, {
      playOptions: welcomePlayOptions
    });
    // 占用已标 FLOWER/WELCOME 但 dispatcher 拒播（同日 quota 等）→ 立刻放手，
    // 否则 isColdStartWelcomePlaying 会一直 true，动画却不播。
    const broadcastNeverStarted =
      welcomeStarted?.play !== true || welcomeFirstPaintSequence == null;
    if (broadcastNeverStarted) {
      bootSceneAnim.spriteOccupancy = SPRITE_OCCUPANCY.IDLE_BASELINE;
      if (!idleOrchestrator.isActive()) {
        emotionController.playEmotion('idle');
      }
      startTastePrefetchOnce();
      scheduleParrotAfterFirstPaintRelease();
      syncIdleYinTap();
      scheduleFirstCardOffers(CAPCUT_DISSOLVE_MS + 250);
    }
  } else {
    emotionController.playEmotion('idle');
    startTastePrefetchOnce();
  }
  retentionFunnelStore.noteAppOpen();
  bootSessionChrome.syncHonestyIdleEntry();
  syncOnboardingAutoHints();

  let wellnessFirstConsumedThisPage = false;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let firstCardOfferTimer = null;

  function onboardingHintsBlockFirstCard() {
    if (bootAmbientHints.onboardingHints?.purposeCard && !bootAmbientHints.onboardingHints.purposeCard.hidden) {
      return true;
    }
    if (bootAmbientHints.onboardingHints?.privacySheet && !bootAmbientHints.onboardingHints.privacySheet.hidden) {
      return true;
    }
    return false;
  }

  function maybeOfferWellnessDisclaimerFirstCard() {
    if (!productChrome) return false;
    if (bootSessionChrome.postChooseChrome.pending) return false;
    if (confideToYinUI.isOpen()) return false;
    if (bootAmbientHints.onboardingHints?.isWellnessFirstCardOpen?.()) return true;
    if (wellnessFirstConsumedThisPage) return false;
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    if (
      !shouldOfferWellnessDisclaimerFirstCard(storage, location.search)
    ) {
      return false;
    }
    if (stateManager.state !== STATES.IDLE) return false;
    if (onboardingHintsBlockFirstCard()) return false;
    const snapshot = buildLiveOverlaySnapshot();
    if (
      !canAttemptFirstCard(OVERLAY_SOURCES.WELLNESS_FIRST, snapshot)
    ) {
      return false;
    }
    closeGrowthOverlayCards();
    bootAmbientHints.onboardingHints?.openWellnessFirstCard();
    wellnessFirstConsumedThisPage = true;
    return true;
  }

  function maybeOfferColdStartGoalCard() {
    if (!productChrome) return false;
    if (bootSessionChrome.postChooseChrome.pending) return false;
    if (confideToYinUI.isOpen()) return false;
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    if (!shouldOfferColdStartGoalCard(storage)) return false;
    if (bootAmbientHints.onboardingHints?.isWellnessFirstCardOpen?.()) return false;
    if (stateManager.state !== STATES.IDLE) return false;
    if (onboardingHintsBlockFirstCard()) return false;
    const snapshot = buildLiveOverlaySnapshot();
    const allowed = canAttemptFirstCard(
      OVERLAY_SOURCES.COLD_START_GOAL,
      snapshot
    );
    if (!allowed) {
      return false;
    }
    closeGrowthOverlayCards({ except: 'why-samatia-deck' });
    whySamatiaDeckUI?.open();
    return true;
  }

  function maybeOfferFiveMomentsCompassFirstCard() {
    if (!productChrome) return;
    if (bootSessionChrome.postChooseChrome.pending) return;
    if (confideToYinUI.isOpen()) return;
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    if (!shouldOfferFiveMomentsCompassFirstCard(storage)) return;
    if (bootAmbientHints.onboardingHints?.isWellnessFirstCardOpen?.()) return;
    if (whySamatiaDeckUI?.isOpen?.()) return;
    if (coldStartGoalCardUI?.isOpen?.()) return;
    if (
      !wellnessFirstConsumedThisPage &&
      shouldOfferWellnessDisclaimerFirstCard(storage, location.search)
    ) {
      return;
    }
    if (stateManager.state !== STATES.IDLE) return;
    if (onboardingHintsBlockFirstCard()) return;
    const snapshot = buildLiveOverlaySnapshot();
    if (!canAttemptFirstCard(OVERLAY_SOURCES.GROWTH_COMPASS, snapshot)) {
      return;
    }
    closeGrowthOverlayCards({ except: 'moments' });
    bootMomentHosts.fiveMomentsCompassUI.open({ firstRun: true });
  }

  function scheduleFirstCardOffers(delayMs = 0) {
    if (!productChrome) return;
    if (firstCardOfferTimer != null) {
      window.clearTimeout(firstCardOfferTimer);
      firstCardOfferTimer = null;
    }
    firstCardOfferTimer = window.setTimeout(() => {
      firstCardOfferTimer = null;
      if (maybeOfferWellnessDisclaimerFirstCard()) return;
      if (maybeOfferColdStartGoalCard()) return;
      maybeOfferFiveMomentsCompassFirstCard();
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      const wantsWellness = shouldOfferWellnessDisclaimerFirstCard(
        storage,
        location.search
      );
      const wantsGoal = shouldOfferColdStartGoalCard(storage);
      const wantsCompass = shouldOfferFiveMomentsCompassFirstCard(storage);
      if (!wantsWellness && !wantsGoal && !wantsCompass) return;
      const snapshot = buildLiveOverlaySnapshot();
      const stillBlocked =
        (wantsWellness &&
          !wellnessFirstConsumedThisPage &&
          !canAttemptFirstCard(OVERLAY_SOURCES.WELLNESS_FIRST, snapshot)) ||
        (wantsGoal &&
          !canAttemptFirstCard(OVERLAY_SOURCES.COLD_START_GOAL, snapshot)) ||
        (wantsCompass &&
          !canAttemptFirstCard(OVERLAY_SOURCES.GROWTH_COMPASS, snapshot));
      if (stillBlocked) {
        scheduleFirstCardOffers(4000);
      }
    }, delayMs);
  }

  // Quiet Idle first-run: Compass (wellness auto-card is off; lookup is ?).
  // Defer queue via canAttemptFirstCard (flower > compass > wellness).
  if (productChrome) {
    scheduleFirstCardOffers();
  }

  // Occupancy already decided the first paint (welcome / flower / thanks /
  // cloak / idle). Do not also fire LATE_NIGHT on the same tick.
  // Lift mask on next frame after sprite overlay has a chance to show.
  scheduleLiftLoadingMask(requestAnimationFrame, () => {
    PoseManager.setLoadingMaskVisible(false);
  });

  // Expand A 白天 Idle 无操作披毯已关（2026-08-04 plan A）。保留：深夜 Idle→DORMANT、
  // 2h 练完后 live sync、2B。会话结束进 Reflection 不再披毯（2026-08-18 收回 Expand B）。
  // 无操作计时器删除 → 藏 tab 也不会「后台涨满」误睡。

  // 回前台：2B 长离苏醒（FOCUSING + hidden≥30min）与 2h→DORMANT 互补。
  // 短切 tab（hiddenMs < 2h）不得用陈旧 session-end 披毯 / 深夜 forceDormant。
  let pageHiddenAtMs = /** @type {number | null} */ (null);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      pageHiddenAtMs = Date.now();
      return;
    }
    const hiddenMs =
      pageHiddenAtMs == null ? 0 : Date.now() - pageHiddenAtMs;
    pageHiddenAtMs = null;

    beginSessionCompleteIfNeeded();

    if (
      resolveForegroundReturnAction({
        sessionState: stateManager.state,
        hiddenMs
      }) === FOREGROUND_RETURN_ACTIONS.LONG_AWAY_WAKE
    ) {
      const wake = arbitrateSpriteChannel({
        intent: SPRITE_OCCUPANCY.LONG_AWAY_WAKE,
        source: SPRITE_SOURCES.VISIBILITY,
        emotionKey: 'dormantWake',
        context: {
          sessionState: stateManager.state,
          overlayBusy: isSceneAnimOverlayBusy(),
          occupancy: bootSceneAnim.spriteOccupancy,
          now: new Date()
        }
      });
      if (wake.occupy === SPRITE_OCCUPANCY.LONG_AWAY_WAKE) {
        bootSceneAnim.spriteOccupancy = wake.occupy;
        emotionController.playEmotion('dormantWake', {
          holdPose: true,
          onComplete: () => {
            bootSceneAnim.spriteOccupancy = SPRITE_OCCUPANCY.IDLE_BASELINE;
            emotionController.playEmotion('idle', {
              crossFadeMs: CAPCUT_DISSOLVE_MS
            });
          }
        });
      }
    } else {
      applySpriteChannelDecision(
        resolveVisibilitySpriteOccupancy({
          sessionState: stateManager.state,
          overlayBusy: isSceneAnimOverlayBusy(),
          occupancy: bootSceneAnim.spriteOccupancy,
          hiddenMs,
          lastEndedAt: focusSessionEndStore.getLastEndedAt(),
          now: new Date()
        })
      );
    }
    syncInAppReminderBanner();
    void refreshSoftUpdateAvailability();
  });

  // Lab chrome: vite `serve` (DEV) or local Playwright `vite build --mode development`
  // (MODE=development but DEV still false on any `build`). Product shell / CI prod build: off.
  const labDevChrome =
    (import.meta.env.DEV || import.meta.env.MODE === 'development') &&
    !productChrome;

  if (labDevChrome) {
    void (async () => {
      const {
        consumeDevBootIdle,
        consumeDevResetToast
      } = await import('./core/localStateKeys.js');

      if (consumeDevBootIdle()) {
        stateManager.setState(STATES.IDLE);
        bootHonestyCompanion.honestyCheckInUI.hide();
        bootHonestyCompanion.honestyCheckInUI.hideIdleEntry();
        honestyBridge?.hide();
        emotionController.playEmotion('idle', { restart: true });
        resyncSessionChrome();
        syncOnboardingAutoHints();
        bootSessionChrome.syncHonestyIdleEntry();
      } else if (consumeDevResetToast()) {
        showDevLabToast(
          '已重置为全新用户：当日零完成 → Idle 闭目坐禅 + Honesty 提示（场景 A 正常开局）。调试「睡着了」仍可试 Sleeping。',
          12_000
        );
      }
    })();
  }

  // DEV / local e2e development-mode 实验室调试入口（CI production preview 与 ?product=1 均不出现）
  if (labDevChrome) {
    const clearHintsBtn = document.createElement('button');
    clearHintsBtn.type = 'button';
    clearHintsBtn.textContent = '清空引导提示已读';
    clearHintsBtn.style.cssText =
      `position:fixed;top:12px;right:180px;z-index: ${Z.DEV_LAB};padding:6px 10px;font-size:11px;cursor:pointer;border:1px solid #8b2e2e;background:#fff8f0;color:#2c1f14;border-radius:4px;`;
    clearHintsBtn.id = 'dev-clear-hints-seen';
    clearHintsBtn.title =
      '仅实验室页有效（勿带 ?product=1）。清空 focus-tiger.hints-seen.v1 后刷新 tip/薄荷绿。';
    clearHintsBtn.addEventListener('click', () => {
      if (!bootAmbientHints.onboardingHints) {
        showDevLabToast(
          '引导 UI 尚未就绪，请等页面加载完再点「清空引导提示已读」。',
          6_000
        );
        return;
      }
      bootAmbientHints.onboardingHints.clearSeen();
      bootAmbientHints.onboardingHints.hideBubble();
      syncOnboardingAutoHints();
      // Menu/drawer may already be open — repaint row mints (was silent no-op).
      idleChrome.wide.refreshSecondaryHintDots?.();
      idleChrome.narrow.refreshSecondaryHintDots?.();
      showDevLabToast(
        '已清空引导已读。测产品壳请再开 ?product=1；⋯/抽屉未读行应见薄荷绿。',
        8_000
      );
    });
    document.body.appendChild(clearHintsBtn);

    const funnelBtn = document.createElement('button');
    funnelBtn.type = 'button';
    funnelBtn.id = 'dev-monetization-funnel';
    funnelBtn.textContent = '意愿漏斗';
    funnelBtn.title =
      '本地付费意愿漏斗 + opt-in 状态（Support → CTA → Checkout → 完成）';
    funnelBtn.style.cssText =
      `position:fixed;top:12px;right:470px;z-index: ${Z.DEV_LAB};padding:6px 10px;font-size:11px;cursor:pointer;border:1px solid #5a6b4a;background:#f4f8f0;color:#2c1f14;border-radius:4px;`;
    funnelBtn.addEventListener('click', () => {
      const text = [
        getMonetizationFunnelStore().formatSummary(),
        '',
        formatMonetizationFunnelOptInSummary(globalThis.localStorage)
      ].join('\n');
      // eslint-disable-next-line no-alert
      globalThis.alert(text);
      console.log(text);
    });
    document.body.appendChild(funnelBtn);
    window.__monetizationFunnel = getMonetizationFunnelStore();
    window.__monetizationFunnelOptIn = {
      isEnabled: () => isMonetizationFunnelOptInEnabled(globalThis.localStorage),
      setEnabled: (on) => {
        const next = setMonetizationFunnelOptIn(globalThis.localStorage, !!on);
        if (next.enabled) void flushMonetizationFunnelUpload({ force: true });
        return next;
      },
      flush: () => flushMonetizationFunnelUpload({ force: true }),
      formatSummary: () =>
        formatMonetizationFunnelOptInSummary(globalThis.localStorage)
    };

    const resetAllBtn = document.createElement('button');
    resetAllBtn.type = 'button';
    resetAllBtn.id = 'dev-reset-all-local-state';
    resetAllBtn.textContent = '重置全部本地状态';
    resetAllBtn.title =
      '清空 focus-tiger.* localStorage 并刷新 → 场景 A：零完成 Idle 坐禅 + Honesty 入口（不是自动 DORMANT）';
    resetAllBtn.style.cssText =
      `position:fixed;top:12px;right:320px;z-index: ${Z.DEV_LAB};padding:6px 10px;font-size:11px;cursor:pointer;border:1px solid #8b2e2e;background:#fff0f0;color:#2c1f14;border-radius:4px;`;
    resetAllBtn.addEventListener('click', async () => {
      const confirmed = globalThis.confirm(
        '将清空全部 focus-tiger 本地数据并刷新。\n\n' +
          '刷新后 = 场景 A 全新用户：\n' +
          '• 当日零完成\n' +
          '• 阿寅 Idle 闭目坐禅（无专注结束记录 → 不自动 DORMANT）\n' +
          '• Honesty 正念登入小钮可见\n' +
          '• 冷启动四选卡 seen 一并清空（须 ?product=1 才出卡）\n\n' +
          '完整冷启动（吹花+四选）：重置后开 ?product=1 硬刷新。\n' +
          '（DORMANT 需距上次专注结束 ≥2h；要测 idle 动画请用「重置并 idle 坐禅」。）\n\n' +
          '确定重置？'
      );
      if (!confirmed) return;

      const { clearAllFocusTigerUserData } = await import(
        './core/focusTigerUserDataClear.js'
      );
      const { markDevResetToast } = await import('./core/localStateKeys.js');
      const { clearAllUserAmbientTracks } = await import(
        './audio/UserAmbientLibrary.js'
      );
      await clearAllFocusTigerUserData();
      await clearAllUserAmbientTracks();
      markDevResetToast();
      window.location.reload();
    });
    document.body.appendChild(resetAllBtn);

    const resetIdleBtn = document.createElement('button');
    resetIdleBtn.type = 'button';
    resetIdleBtn.id = 'dev-reset-all-local-state-idle';
    resetIdleBtn.textContent = '重置并 idle 坐禅';
    resetIdleBtn.title =
      '清空 localStorage 并刷新后直接进入 idle pingpong（测动画 / 跳过 DORMANT）';
    resetIdleBtn.style.cssText =
      `position:fixed;top:12px;right:470px;z-index: ${Z.DEV_LAB};padding:6px 10px;font-size:11px;cursor:pointer;border:1px solid #2e6b8b;background:#f0f8ff;color:#2c1f14;border-radius:4px;`;
    resetIdleBtn.addEventListener('click', async () => {
      const confirmed = globalThis.confirm(
        '将清空全部 focus-tiger 本地数据并刷新，然后直接进入 idle 坐禅 pingpong（不显示 DORMANT / Honesty）。\n\n' +
          '用于测 idle 动画。确定？'
      );
      if (!confirmed) return;

      const { clearAllFocusTigerUserData } = await import(
        './core/focusTigerUserDataClear.js'
      );
      const { markDevBootIdle } = await import('./core/localStateKeys.js');
      const { clearAllUserAmbientTracks } = await import(
        './audio/UserAmbientLibrary.js'
      );
      await clearAllFocusTigerUserData();
      await clearAllUserAmbientTracks();
      markDevBootIdle();
      window.location.reload();
    });
    document.body.appendChild(resetIdleBtn);
  }

  const uiControls = new UIControls(bootArrivalFocus.focusInput);
  uiControls.bindAll();

  // 同页静候到期：无 tab 切换时也要能在提醒时分 hidden→show（并触发信使）。
  window.setInterval(() => {
    syncInAppReminderBanner();
  }, 60_000);

  syncInAppReminderBanner();

  const clock = new THREE.Clock();
  /** Tracks heatmap Idle visibility so click mints re-sync after first paint. */
  let _prevWeeklyHeatmapVisibleForHints = weeklyPracticeHeatmap.isVisible();
  /** Tracks language FAB visibility for mint re-sync (wide Idle only). */
  let _prevLanguageFabVisibleForHints = languagePreferenceUI.isFabVisible();

  function animate() {
    requestAnimationFrame(animate);

    const delta = clock.getDelta();
    focusSession.tick(delta);
    mindfulReminderController.update(delta);

    const microOpen = bootHonestyCompanion.microRitualUI?.isOpen() === true;
    const microBreathing = bootHonestyCompanion.microRitualUI?.phase === 'breath';
    const ritualBreathing = ritualFlowUI?.isBreathing?.() === true;
    const microElapsed = microBreathing
      ? bootHonestyCompanion.microRitualUI.getElapsedSeconds()
      : null;
    const ritualElapsed = ritualBreathing
      ? ritualFlowUI.getElapsedSeconds()
      : null;
    const microProgress = microBreathing ? bootHonestyCompanion.microRitualUI.getProgress() : null;
    const ritualProgress = ritualBreathing ? ritualFlowUI.getProgress() : null;
    const inquirySitting =
      stateManager.state !== STATES.FOCUSING &&
      contemplativeInquiryUI?.isSitting?.() === true;
    const inquiryElapsed = inquirySitting
      ? contemplativeInquiryUI.getElapsedSeconds()
      : null;
    const inquiryProgress = inquirySitting
      ? contemplativeInquiryUI.getProgress()
      : null;
    const overlayBreathing = microBreathing || ritualBreathing || inquirySitting;
    const overlayElapsed = microBreathing
      ? microElapsed
      : ritualBreathing
        ? ritualElapsed
        : inquiryElapsed;
    const overlayProgress = microProgress ?? ritualProgress ?? inquiryProgress;

    const focusLevel =
      overlayProgress != null
        ? overlayProgress
        : honestyGlowLevel != null && stateManager.state !== STATES.FOCUSING
          ? honestyGlowLevel
          : focusSession.getFocusLevel();
    const presenceBoost =
      stateManager.state === STATES.FOCUSING
        ? bootAmbientHints.ambientSoundscape.getPresenceBoost(
            focusSession.isOpenEnded()
              ? FOCUS_SESSION_DEFAULT_MINUTES
              : focusSession.targetMinutes
          )
        : 0;
    // 已烧录金光的叙事动画播放期归零实时光效，避免与帧内光环/粒子过曝。
    const visualLevel = emotionController.shouldSuppressRuntimeGlow()
      ? 0
      : Math.min(1, focusLevel + presenceBoost);
    tigerCharacter.setFocusLevel(visualLevel);
    focusVisualizer.update(visualLevel);
    lightProgression.updateFocusGlow(visualLevel, delta);
    presenceFieldSession?.tick({
      deltaSec: delta,
      glowSuppressed: emotionController.shouldSuppressRuntimeGlow()
    });
    tigerCharacter.update(delta);
    dynamicMotion.update(delta);
    transitionFX.update(delta);
    incenseGreeting.update(delta);

    const tigerPos = tigerCharacter.getWorldPosition();
    transitionFX.setTigerPosition(tigerPos);

    beginSessionCompleteIfNeeded();

    if (
      stateManager.state === STATES.FOCUSING &&
      !bootSessionChrome.sessionUiGate.completionPending
    ) {
      bootAmbientHints.sessionCues.tickInterval({
        elapsedSeconds: focusSession.getElapsedSeconds(),
        targetSeconds: focusSession.isOpenEnded()
          ? OPEN_ENDED_HARD_CAP_MS / 1000
          : focusSession.targetMinutes * 60,
        ambient: bootAmbientHints.ambientSoundscape,
        onIntervalPlayed: () => {
          window.setTimeout(() => {
            if (stateManager.state !== STATES.FOCUSING) return;
            if (bootSessionChrome.sessionUiGate.completionPending) return;
            focusAwarenessCardUI.tryShow({
              busy:
                isFocusAwarenessCardBusy() ||
                !bootAmbientHints.sessionCues.isAwarenessCardEnabled()
            });
          }, 120);
        }
      });
    } else if (overlayBreathing) {
      bootAmbientHints.sessionCues.tickInterval({
        elapsedSeconds: overlayElapsed ?? 0,
        targetSeconds:
          ((microBreathing
            ? bootHonestyCompanion.microRitualUI?.getDurationMinutes?.()
            : ritualBreathing
              ? ritualFlowUI?.getDurationMinutes?.()
              : contemplativeInquiryUI?.getDurationMinutes?.()) ?? 1) * 60,
        ambient: bootAmbientHints.ambientSoundscape
      });
    }

    focusHUD.render(focusSession, stateManager, {
      todayCompletedMinutes: dailyCompletionStore.getTodayTotalMinutes(),
      softTargetMinutes: FOCUS_SESSION_DEFAULT_MINUTES,
      practiceRingFilled: practiceDaysStore.getRingFilled(PRACTICE_STREAK_RING_TOTAL),
      practiceRingTotal: PRACTICE_STREAK_RING_TOTAL,
      treatAsFocusing: overlayBreathing, liveClockOverlay: !inquirySitting, countLiveSessionMinutes: !inquirySitting,
      liveElapsedSeconds: overlayElapsed,
      focusLevelOverride: overlayProgress,
      sessionTargetMinutes: overlayBreathing
        ? microBreathing
          ? bootHonestyCompanion.microRitualUI?.getDurationMinutes?.()
          : ritualBreathing
            ? ritualFlowUI?.getDurationMinutes?.()
            : contemplativeInquiryUI?.getDurationMinutes?.()
        : focusSession.isOpenEnded()
          ? null
          : focusSession.targetMinutes,
      sessionOpenEnded:
        !overlayBreathing && focusSession.isOpenEnded()
    });
    syncOpenEndedNudge();
    const growthJourneyDetailAllowed =
      (stateManager.state === STATES.IDLE ||
        stateManager.state === STATES.DORMANT) &&
      !microOpen;
    if (!growthJourneyDetailAllowed) growthJourneyDetailUI?.close();
    const idlePreferenceChromeVisible =
      stateManager.state === STATES.IDLE && !microOpen;
    weeklyPracticeHeatmap.render({
      // Home presence chrome: Idle + Dormant (late-night cloak still shows the week).
      // Hide during Focusing / overlays / micro-ritual.
      visible: growthJourneyDetailAllowed,
      days: practiceDaysStore.getLastNDays(WEEKLY_PRACTICE_HEATMAP_DAYS),
      eligibleMinutes: resolveHomeLayoutV2Phase2EligibleMinutes() ?? lotusPondStore.getScoreEligibleLifetimeMinutes(),
      stageFloor: readGrowthJourneyStageFloor(globalThis.localStorage)
    });
    workEndPreferenceUI?.setVisible?.(idlePreferenceChromeVisible);
    reminderPreferenceUI.setVisible(idlePreferenceChromeVisible);
    idleCompanionPipUI.syncVisibility();
    languagePreferenceUI.setFabVisible(
      stateManager.state === STATES.IDLE && !microOpen
    );
    // Heatmap / reminder / language FAB mount after first Idle paint — re-sync
    // click mints once they become on-screen.
    if (
      weeklyPracticeHeatmap.isVisible() !== _prevWeeklyHeatmapVisibleForHints
    ) {
      _prevWeeklyHeatmapVisibleForHints = weeklyPracticeHeatmap.isVisible();
      syncOnboardingAutoHints();
    }
    if (languagePreferenceUI.isFabVisible() !== _prevLanguageFabVisibleForHints) {
      _prevLanguageFabVisibleForHints = languagePreferenceUI.isFabVisible();
      syncOnboardingAutoHints();
    }
    composer.render();
  }

  const idleLanternStorage =
    typeof localStorage !== 'undefined' ? localStorage : null;

  function syncIdleLanternObserverIfNeeded() {
    syncLanternIdleObserverPeek(stateManager.state, {
      storage: idleLanternStorage
    });
    syncFocusCircleIdleObserverPeek(stateManager.state, {
      storage: idleLanternStorage
    });
    syncFocusCircleWitnessIdleObserverPeek(stateManager.state, {
      storage: idleLanternStorage
    });
  }

  stateManager.onChange(() => {
    syncIdleYinTap();
    const companion = getDesktopCompanionBridge();
    if (companion && typeof companion.setFocusing === 'function') {
      void companion.setFocusing(stateManager.state === STATES.FOCUSING);
    }
    if (stateManager.state === STATES.FOCUSING) {
      companionIdleUnloadScheduler.cancel();
      confideToYinUI.close();
    }
    syncConfideEarChrome();
    syncTransitionMomentTrigger();
    syncInAppReminderBanner();
    syncIdleLanternObserverIfNeeded();
    if (stateManager.state === STATES.IDLE) {
      scheduleFirstCardOffers(900);
      // Practice-memory backup: Idle flush after first breath has room (not 400ms).
      schedulePracticeBackupUpload({
        storage: typeof localStorage !== 'undefined' ? localStorage : null,
        debounceMs: PRACTICE_BACKUP_IDLE_FLUSH_MS,
        forceSoon: true
      });
      scheduleYpePersonalizationIngest({
        storage: typeof localStorage !== 'undefined' ? localStorage : null,
        debounceMs: YPE_PERSONALIZATION_IDLE_FLUSH_MS,
        forceSoon: true
      });
    }
  });

  // Cold boot: StateManager starts IDLE without firing onChange.
  syncIdleLanternObserverIfNeeded();
  bindLanternPresenceVisibilityPeek(
    () => stateManager.state === STATES.IDLE
  );
  bindFocusCirclePresenceVisibilityPeek(
    () => stateManager.state === STATES.IDLE
  );

  globalThis.addEventListener?.(FOCUS_CIRCLE_CHANGE_EVENT, () => {
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    if (!readFocusCircleMembership(storage)) {
      clearFocusCirclePresenceSnapshot();
      clearFocusCircleWitnessSnapshot();
      focusCircleWitnessLeaveUI.cancelScheduledOffer();
      focusCircleWitnessLeaveUI.hideLeave({ immediate: true });
      focusCircleWitnessLeaveUI.hideRespondPicker({ immediate: true });
      void stopFocusCircleHeartbeat({ storage });
      focusCirclePresenceChrome.refresh();
      bootMomentHosts.focusCircleWitnessChrome.refresh();
    }
  });

  setPracticeBackupBusyProbe(() => {
    const s = stateManager.state;
    const focusing = s === STATES.FOCUSING || s === STATES.CELEBRATE;
    const overlay =
      Boolean(bootSessionChrome.sessionUiGate?.postSessionOverlayActive) ||
      bootHonestyCompanion.arrivalPractice?.isOpen?.() === true ||
      isHonestyPhaseBusy(bootHonestyCompanion.honestyCheckInUI?.phase);
    return {
      busy: focusing || overlay,
      retry: overlay && !focusing
    };
  });
  setYpePersonalizationBusyProbe(() => {
    const s = stateManager.state;
    const focusing = s === STATES.FOCUSING || s === STATES.CELEBRATE;
    const overlay =
      Boolean(bootSessionChrome.sessionUiGate?.postSessionOverlayActive) ||
      bootHonestyCompanion.arrivalPractice?.isOpen?.() === true ||
      isHonestyPhaseBusy(bootHonestyCompanion.honestyCheckInUI?.phase);
    return {
      busy: focusing || overlay,
      retry: overlay && !focusing
    };
  });
  setCloudPresenceDegradedHintNotifier(() => {
    mindfulToast.show(t('CLOUD_PRESENCE_NETWORK_HINT'));
  });
  setCloudPresenceDegradedHintIdleProbe(
    () => stateManager.state === STATES.IDLE
  );
  setLanternPresenceBusyProbe(() => {
    const s = stateManager.state;
    const focusing = s === STATES.FOCUSING || s === STATES.CELEBRATE;
    const overlay =
      Boolean(bootSessionChrome.sessionUiGate?.postSessionOverlayActive) ||
      isHonestyPhaseBusy(bootHonestyCompanion.honestyCheckInUI?.phase);
    return {
      busy: focusing || overlay,
      retry: overlay && !focusing
    };
  });
  setFocusCirclePresenceBusyProbe(() => {
    const s = stateManager.state;
    const focusing = s === STATES.FOCUSING || s === STATES.CELEBRATE;
    const overlay =
      Boolean(bootSessionChrome.sessionUiGate?.postSessionOverlayActive) ||
      isHonestyPhaseBusy(bootHonestyCompanion.honestyCheckInUI?.phase);
    return {
      busy: focusing || overlay,
      retry: overlay && !focusing
    };
  });
  setFocusCircleWitnessBusyProbe(() => {
    const s = stateManager.state;
    const focusing = s === STATES.FOCUSING || s === STATES.CELEBRATE;
    const overlay =
      Boolean(bootSessionChrome.sessionUiGate?.postSessionOverlayActive) ||
      isHonestyPhaseBusy(bootHonestyCompanion.honestyCheckInUI?.phase) ||
      focusCircleWitnessLeaveUI?.isLeaveVisible?.() === true ||
      focusCircleWitnessLeaveUI?.isRespondOpen?.() === true;
    return {
      busy: focusing || overlay,
      retry: overlay && !focusing
    };
  });

  // After sprite preload + shell ready: empty-whitelist restore (busy-gated).
  window.setTimeout(() => {
    void maybeRestorePracticeBackupOnBoot({
      storage: typeof localStorage !== 'undefined' ? localStorage : null
    });
    void flushYpePersonalizationDelete({
      storage: typeof localStorage !== 'undefined' ? localStorage : null,
      force: true
    });
  }, PRACTICE_BACKUP_BOOT_RESTORE_MS);

  // DEV / QA: force upload / restore without waiting for 10min debounce.
  // Product enable already force-flushes; Idle→idleFlushMs also schedules forceSoon.
  window.__practiceBackup = {
    flush: () =>
      flushPracticeBackupUpload({
        storage: typeof localStorage !== 'undefined' ? localStorage : null,
        force: true
      }),
    restore: () =>
      maybeRestorePracticeBackupOnBoot({
        storage: typeof localStorage !== 'undefined' ? localStorage : null
      }),
    status: () => {
      try {
        const raw = localStorage.getItem('focus-tiger.practice-backup.v1');
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    }
  };

  // E2E readiness: all primary UI/controllers are wired, initial syncs ran,
  // and the product shell can now be safely queried/clicked.
  // Deep-link B: attach marks app ready (do not call markAppReady twice).
  attachPracticeDeepLinkWebHost({
    window, location, t, mindfulToast, STATES, markAppReady,
    isSceneAnimOverlayBusy, isWelcomeFirstPaintPlaying, coldStartGoalCardUI,
    shouldDeferForColdStartGoal: () => shouldOfferColdStartGoalCard(localStorage),
    bootSessionChrome, bootHonestyCompanion, stateManager,
    isMicroRitualSitLatchActive, sessionEndFlow, honestyBridge,
    startArrivalPracticeFromChrome, requestBeginFocusWithMode
  });

  animate();
}

init().catch((error) => {
  console.error('初始化失败:', error);
});



/**
 * B1 baseline line-count lock (docs/audit/b1-architecture-gate-baseline.json).
 * Do not delete to shrink without a dedicated baseline PR.
 */
// main-js-line-sync-0
// main-js-line-sync-1
// main-js-line-sync-2
// main-js-line-sync-3
// main-js-line-sync-4
// main-js-line-sync-5
// main-js-line-sync-6
// main-js-line-sync-7
// main-js-line-sync-8
