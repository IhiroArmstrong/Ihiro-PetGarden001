/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Confide to Yin · light Idle panel.
 * Web / narrow: retrieve-not-generate. Electron wide L2: fallback may generate.
 */

import { t, getLocale, onLocaleChange, setLocale } from '../locales/i18n.js';
import { createYinVoiceReplayControls } from './yinVoiceReplayControls.js';
import {
  canOpenConfideFromHomeLayoutV2RightRail,
  isConfideLocaleAllowed
} from '../core/confide/confideUserVisibilityGate.js';
import { confidePanelDockPlacement } from '../core/confideDockPlacement.js';
import { confideRightDockClearYinCss } from './confideRightDockClearYinCss.js';
import { listPickerLocales } from '../locales/localePreference.js';
import {
  canUseSystemTts,
  getSystemTtsBridge,
  mapLocaleToTtsLocale,
  speakSystemTts,
  stopSystemTts,
  shouldSpeakConfideReply
} from '../core/systemTtsBridge.js';
import { canRouteSpokenYinCommand } from '../core/voiceCommandGate.js';
import {
  classifyYinVoiceConfirmReply,
  classifyYinVoiceEntry,
  nextPickerLocaleId
} from '../core/yinVoiceCommandEntry.js';
import { runYinVoiceCommand } from '../core/yinVoiceCommandRunner.js';
import {
  getVoiceInputBridge,
  withVoiceCaptureDiagnostics
} from '../core/voiceInputBridge.js';
import { applyNoticeBoxState, formatUserFriendlyError } from './uiNoticeBox.js';
import { voiceLevelUnit } from '../core/voiceLevelMeter.js';
import { downloadPracticeExport } from '../core/practiceBackup/practiceBackupLocalIo.js';
import { canSubmitConfideText } from '../core/confide/confideClassify.js';
import {
  resolveConfideLiteralCoarseBucket,
  shouldRunConfideSemanticShadow
} from '../core/confide/confideSemanticCoarseMap.js';
import { applyConfideStage2Route } from '../core/confide/confideSemanticStage2.js';
import {
  applyConfideSemanticCrisis,
  resolveConfideSemanticCrisisCosine,
  resolveConfideSemanticCrisisMode,
  shouldAttemptConfideSemanticCrisis
} from '../core/confide/confideSemanticCrisisLayer.js';
import {
  confideSemanticCrisisBlocksL3Generate,
  createConfideSemanticCrisisGenerateAttestation
} from '../core/confide/confideSemanticCrisisGenerateGate.js';
import { applyConfideStage2bLive } from '../core/confide/confideSemanticStage2b.js';
import { CONFIDE_SEMANTIC_ROUTING_MODE } from '../core/confide/confideSemanticRoutingConfig.js';
import {
  armConfideSafetyGenerateLatch,
  getConfideSafetyGenerateLatchState,
  isConfideSafetyGenerateLatchActive,
  tickConfideSafetyGenerateLatchOnUserSend
} from '../core/confide/confideSafetyGenerateLatch.js';
import {
  buildConfideShadowContextualText,
  priorConfideTurnForLiveClassify,
  priorConfideTurnForShadow
} from '../core/confide/confideSemanticShadowPriorTurn.js';
import { shouldSubmitConfideOnEnter } from '../core/confide/confideEnterSend.js';
import { CONFIDE_PENDING_REPLY_WATCHDOG_MS } from '../core/confide/confidePendingReplyWatchdog.js';
import { confideLineText } from '../core/confide/confideCorpus.js';
import {
  CONFIDE_GENERATE_REPLY_ROUTE,
  CONFIDE_ROUTE
} from '../core/confide/confideRoutes.js';
import {
  resolveConfideCorpusForRoute,
  resolveConfideReply,
  resolveCorpusFallbackAfterGenerateFailure
} from '../core/confide/confideReplyFlow.js';
import {
  CONSECUTIVE_GENERATE_FALLBACK_WARN_AT,
  lastRepeatableYinReplyText,
  nextGenerateFailStreak
} from '../core/confide/confideReplyUniqueness.js';
import { buildPracticeFactsReply } from '../core/confide/confidePracticeFacts.js';
import { buildPresenceFactsReply } from '../core/confide/confidePresenceFacts.js';
import { formatMemoryListReply } from '../core/confide/confideMemoryList.js';
import {
  CONFIDE_TOOL_ID,
  isConfideHybridExecutableReadTool,
  matchConfideExecutableTool
} from '../core/confide/confideExecutableTools.js';
import {
  mayUseConfideReadHybrid,
  resolveConfideReadHybridToolFromRaw,
  shouldRunConfideReadHybridClassify
} from '../core/confide/confideReadHybrid.js';
import { listShippedConfideVerbalHintChips } from '../core/confide/confideVerbalHintChips.js';
import {
  trackConfideChipTapped,
  trackConfideShare,
  trackKbRetrievalMiss
} from '../core/confide/confideObservationTelemetry.js';
import {
  mapConfideReplyToResearchRouteClass,
  noteCoPracticeResearchConfideOpened,
  noteCoPracticeResearchRouteClass
} from '../core/coPracticeResearchWeeklyPayload.js';
import { resolveConfideHelpEntryEnabled } from '../core/confide/confideHelpEntryGate.js';
import { recordConfideHelpEntryOpen } from '../core/confide/confideHelpEntryTelemetry.js';
import { formatConfideSafetyResourceGuidance } from '../core/confide/confideSafetyResources.js';
import {
  buildKbRetrievalMissTurnLog,
  mayTryConfideProductKnowledge,
  probeProductKnowledgeCatalog
} from '../core/confide/confideProductKnowledge.js';
import { buildCrisisParaphraseShadowTurnLog } from '../core/confide/confideCrisisParaphraseShadow.js';
import { formatConfideProductKnowledgeHonestyReply } from '../core/confide/confideProductKnowledgeHonesty.js';
import { isHelpCenterAskDestinationReachable } from '../core/confide/confideHelpCenterAskReachable.js';
import { formatConfideHelpCenterAskRedirectReply } from '../core/confide/confideHelpCenterRedirect.js';
import { buildKbCatalogNearReviewShadowTurnLog } from '../core/confide/confideKbCatalogNearReview.js';
import { resolveConfideFactFirstSpeak } from '../core/confide/confideFactFirstSpeak.js';
import {
  medicationDosageBoundaryReply,
  shouldApplyMedicationDosageBoundary
} from '../core/confide/confideMedicationDosageBoundary.js';
import {
  formatHelpCenterExcerpt
} from '../core/confide/confideHelpCenterExcerpt.js';
import { findHelpCenterArticle } from '../core/helpCenterCatalog.js';
import { noticingOneLineAllowsDesktopGenerate } from '../core/confide/noticingOneLineGenerateGate.js';
import { isCompanionEntitled } from '../core/companionEntitlement.js';
import { freeLocalAiTrialRendererGenerateAllowed } from '../core/freeLocalAiTrialRendererGate.js';
import { showFreeUserPaidFeatureNotice } from './freeUserPaidFeatureNotice.js';
import {
  readThoughtDropLocalAiRepliesEnabled,
  writeThoughtDropLocalAiRepliesEnabled
} from '../core/confide/thoughtDropLocalAiPreference.js';
import { buildConfideReadHybridPrompt } from '../core/confide/confideToolCallParse.js';
import {
  readYpeCompanionStyle,
  ypeBuildJourneyInsights,
  ypeInsightsForGenerate,
  ypeMayUseCompanionGenerate
} from '../core/yinPersonalizationEngine.js';
import { readJourneyLog } from '../core/journeyLogGate.js';
import { formatLocalDateYmd } from './reflectionEchoCopy.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_FILL_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import { OVERLAY_OUTSIDE_DISMISS } from '../core/overlaySlotContractRegistry.js';
import {
  OVERLAY_BACKDROP_FADE_MS,
  createOverlayBackdrop,
  hideOverlayBackdrop,
  showOverlayBackdrop
} from './overlayBackdrop.js';
import {
  canRegisterDesktopCompanionGeneration,
  desktopCompanionDownloadPercent,
  desktopCompanionModelLabel,
  desktopCompanionStatusCopyKey,
  hasDesktopCompanionBridge,
  shouldCloseDesktopCompanionGenerateLayer
} from '../core/desktopCompanionGate.js';
import { createLocalModelDownloadStatusBanner } from './LocalModelDownloadStatusBanner.js';
import {
  createConfideFreeLocalAiTrialNotice,
  requestConfideLocalAiTrialDownload
} from './ConfideFreeLocalAiTrialNotice.js';
import { VoiceInputChrome } from './VoiceInputChrome.js';
import {
  fetchYinPersonalMemoryState,
  forgetYinPersonalMemoryEntry,
  hasYinPersonalMemoryBridge,
  recordYinPersonalMemoryOptOut,
  rememberYinPersonalMemoryFromConfide,
  saveYinPersonalMemoryConsent,
  suppressYinPersonalMemoryPostRecall
} from '../core/yinPersonalMemoryBridge.js';
import {
  canRememberYinPersonalMemory,
  shouldOfferYinMemoryConsent
} from '../core/yinPersonalMemory/yinPersonalMemoryConsent.js';
import {
  formatVerbalForgetReply,
  resolveVerbalForgetTarget
} from '../core/yinPersonalMemory/yinPersonalMemoryVerbalForget.js';
import {
  formatConfideBoundaryReply,
  shouldHandleConfideBoundary
} from '../core/confide/confideBoundaryRespect.js';
import {
  formatConfideCompanionPresenceReply,
  shouldHandleConfideCompanionPresence
} from '../core/confide/confideCompanionPresence.js';
import {
  formatConfidePreferenceHonestyReply,
  shouldHandleConfidePreferenceHonesty
} from '../core/confide/confidePreferenceHonesty.js';
import {
  formatConfideObservationHonestyReply,
  shouldHandleConfideObservationHonesty
} from '../core/confide/confideObservationHonesty.js';
import {
  formatConfideReflectiveHonestyReply,
  shouldHandleConfideReflectiveHonesty
} from '../core/confide/confideReflectiveHonesty.js';
import {
  formatConfideCompanionGreetingReply,
  shouldHandleConfideCompanionGreeting
} from '../core/confide/confideCompanionGreeting.js';
import {
  formatConfideYinIdentityReply,
  shouldHandleConfideYinIdentity
} from '../core/confide/confideYinIdentity.js';
import {
  formatConfideMenuLocationReply,
  shouldHandleConfideMenuLocation
} from '../core/confide/confideMenuLocationAsk.js';
import {
  buildConfideTurnId,
  formatMemorySuppressReply,
  shouldHandlePostRecallMemorySuppress,
  shouldHandleStandaloneMemorySuppress
} from '../core/yinPersonalMemory/yinPersonalMemorySuppress.js';
import { Z } from './zIndexLayers.js';
import {
  ThoughtDropPhysicalRelease,
  canReleaseThoughtDropText,
  THOUGHT_DROP_RELEASE_BUTTON_TESTID
} from './thoughtDropPhysicalRelease.js';
import {
  hasValidConfideConsent,
  recordConfideConsent
} from '../core/confide/confideConsent.js';
import {
  writeGrowthJournalConsent,
  appendGrowthJournalEntry
} from '../core/growthJournal/growthJournalStore.js';
import { rememberLocalSentence } from '../core/localSentence/localSentencePolicy.js';
import { collectLocalCompanionContextLines } from '../core/confide/localCompanionContext.js';
import { shouldShowInnerMirrorLeave } from '../core/innerMirror/innerMirrorMount.js';
import { isInnerMirrorCrisisRoute } from '../core/innerMirror/innerMirrorCrisis.js';
import { ConfideReflectionPrompt, listConfideReflectionMoments } from './confideReflectionPrompt.js';
import {
  addInnerMirrorChangeMoment,
  correctInnerMirrorEntry,
  forgetInnerMirror,
  leaveInnerMirrorEntry,
  readInnerMirrorState
} from '../core/innerMirror/innerMirrorStore.js';
import { buildInnerMirrorWeeklyReview } from '../core/innerMirror/innerMirrorWeeklyReview.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import {
  CONFIDE_PRACTICE_BRIDGE_IDS,
  resolveConfidePracticeBridge
} from '../core/confide/confidePracticeBridge.js';
import { createThreeBreathsQuickSession } from './threeBreathsQuickSession.js';
import {
  getSharedSimpleSitUI,
  setSharedSimpleSitLeaveLineHandler
} from './sharedSimpleSitUI.js';

const STYLE_ID = 'confide-to-yin-card-styles-v4';
/** U5 P2: breathing room kept under the Inner Mirror tail after scrolling it clear of the footer. */
const INNER_MIRROR_TAIL_GAP_PX = 8;
const FADE_MS = OVERLAY_BACKDROP_FADE_MS;

/**
 * Download-controller states in which the inline local-model banner is shown
 * inside Confide. `idle` (not started) and `ready` (finished) take no space.
 */
export const CONFIDE_LOCAL_MODEL_BANNER_VISIBLE_STATES = Object.freeze([
  'checking_disk',
  'downloading',
  'paused',
  'verifying',
  'insufficient_space',
  'error'
]);

/**
 * @param {unknown} snapshot
 * @returns {boolean}
 */
export function confideLocalModelBannerShouldShow(snapshot) {
  const state =
    snapshot && typeof snapshot === 'object'
      ? /** @type {{ state?: unknown }} */ (snapshot).state
      : null;
  return (
    typeof state === 'string' &&
    CONFIDE_LOCAL_MODEL_BANNER_VISIBLE_STATES.includes(state)
  );
}

export class ConfideToYinUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onOpen]
   * @param {() => void} [handlers.onClose]
   * @param {(info: { route: string, lineId: string, source?: string }) => void} [handlers.onReplied]
   * @param {(info: { route: string, lineId: string, source?: string }) => void} [handlers.onReplyAckGesture]
   * @param {() => boolean} [handlers.canOpen]
   * @param {() => void} [handlers.onOpenBlocked] when canOpen rejects — surface T92 help (Plan A dead-end)
   * @param {() => void} [handlers.onOpenMemoryPanel]
   * @param {(memoryId: string) => void} [handlers.onMemoryForgotten]
   * @param {() => void} [handlers.onMemoryRemembered]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._open = false;
    this._sessionExclude = new Set();
    // True while the visible reply is a crisis safety-gate hit.
    this._crisisSafetyGateActive = false;
    this._helpResourcesAutoExpandedForCrisis = false;
    this._semanticCrisisGenerateAttestation =
      createConfideSemanticCrisisGenerateAttestation();
    this._safetyGenerateLatch = getConfideSafetyGenerateLatchState();
    this._generateFailStreak = 0;
    this._companion = null;
    this._unsubCompanion = null;
    this._generateLayerOpen = false;
    this._companionStatus = null;
    /** @type {ReturnType<typeof createLocalModelDownloadStatusBanner> | null} */
    this._localModelBanner = null;
    this._localModelBannerSlot = null;
    this._localModelBannerEpoch = 0;
    this._sending = false;
    this._sendEpoch = 0;
    this._voiceRawForSend = null;
    this._pendingGrowthJournalText = null;
    this._growthJournalSaving = false;
    this._innerMirrorEntryId = null;
    this._innerMirrorPendingText = null;
    this._innerMirrorSaving = false;
    this._innerMirrorWeeklyOpen = false;
    this._operatingOwnsMic = false;
    /** @type {((text: string) => void) | null} */
    this._operatingConfirmTypedSubmit = null;
    /** @type {(() => void) | null} */
    this._operatingConfirmLevelUnsub = null;
    this._pendingWatchdogTimer = 0;
    this._pendingFallback = null;
    this._l2Turns = [];
    this._practiceDaysStore = handlers.practiceDaysStore || null;
    this._memoryState = null;
    this._pendingL3Send = null;
    this._memoryConsentSaving = false;
    this._chatConsentSaving = false;

    this.backdrop = createOverlayBackdrop(mountRoot, {
      id: 'confide-to-yin-backdrop',
      testId: 'confide-to-yin-backdrop',
      zIndex: Z.OVERLAY_DIM,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.SB19_HOLD
    });

    this.root = createGlassCard({
      id: 'confide-to-yin-card',
      className: 'confide-to-yin',
      deck: true
    });
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'confide-to-yin-title');
    this.root.dataset.testid = 'confide-to-yin-card';

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'confide-to-yin-title';
    this.titleEl.className = 'confide-to-yin__title';

    this.blurbEl = document.createElement('p');
    this.blurbEl.className = 'confide-to-yin__blurb';

    // PO 2026-12-21: standing non-medical positioning note under the blurb.
    this.localAiNoteEl = document.createElement('p');
    this.localAiNoteEl.className = 'confide-to-yin__local-ai-note';
    this.localAiNoteEl.dataset.testid = 'confide-to-yin-local-ai-note';

    // PO 2026-12-21: in-card "Local AI replies" switch, default on, persisted.
    this.localAiToggleWrap = document.createElement('label');
    this.localAiToggleWrap.className = 'confide-to-yin__local-ai-toggle';
    this.localAiToggleWrap.dataset.testid = 'confide-to-yin-local-ai-toggle';
    this.localAiToggleWrap.hidden = true;
    this.localAiToggleInput = document.createElement('input');
    this.localAiToggleInput.type = 'checkbox';
    this.localAiToggleInput.className = 'confide-to-yin__local-ai-toggle-box';
    this.localAiToggleInput.dataset.testid = 'confide-to-yin-local-ai-toggle-input';
    this.localAiToggleInput.checked = readThoughtDropLocalAiRepliesEnabled();
    this.localAiToggleText = document.createElement('span');
    this.localAiToggleInput.addEventListener('change', () => {
      writeThoughtDropLocalAiRepliesEnabled(Boolean(this.localAiToggleInput.checked));
      this._syncGenerateLayerForViewport({
        ensure: Boolean(this.localAiToggleInput.checked)
      });
    });
    this.localAiToggleWrap.append(this.localAiToggleInput, this.localAiToggleText);

    this.chipWrap = document.createElement('div');
    this.chipWrap.className = 'confide-to-yin__chips';
    this.chipWrap.dataset.testid = 'confide-to-yin-verbal-chips';
    this.chipWrap.hidden = true;

    this.chipIntro = document.createElement('p');
    this.chipIntro.className = 'confide-to-yin__chips-intro';

    this.chipRow = document.createElement('div');
    this.chipRow.className = 'confide-to-yin__chips-row';
    this.chipWrap.append(this.chipIntro, this.chipRow);

    this.statusWrap = document.createElement('div');
    this.statusWrap.className = 'confide-to-yin__desktop-status';
    this.statusWrap.dataset.testid = 'confide-to-yin-desktop-status';
    this.statusWrap.hidden = true;

    this.statusEl = document.createElement('p');
    this.statusEl.className = 'confide-to-yin__desktop-status-copy';
    this.statusEl.dataset.testid = 'confide-to-yin-desktop-status-copy';

    this.modelEl = document.createElement('p');
    this.modelEl.className = 'confide-to-yin__desktop-model';
    this.modelEl.dataset.testid = 'confide-to-yin-desktop-model';
    this.modelEl.hidden = true;

    this.progressEl = document.createElement('progress');
    this.progressEl.className = 'confide-to-yin__desktop-progress';
    this.progressEl.dataset.testid = 'confide-to-yin-desktop-progress';
    this.progressEl.max = 100;
    this.progressEl.value = 0;
    this.progressEl.hidden = true;

    this.statusWrap.append(this.statusEl, this.modelEl, this.progressEl);

    // Pack 1B: inline local-model download status banner (mounted only while
    // Confide is open and only when the desktop download bridge exists).
    this._localModelBannerSlot = document.createElement('div');
    this._localModelBannerSlot.className = 'confide-to-yin__local-model-banner-slot';
    this._localModelBannerSlot.dataset.testid = 'confide-local-model-download-banner-slot';
    this._localModelBannerSlot.hidden = true;

    // Free-user first 3 local AI trials strip (hidden for paid users).
    this._freeLocalAiTrialSlot = document.createElement('div');
    this._freeLocalAiTrialSlot.className = 'confide-to-yin__free-local-ai-trial-slot';
    this._freeLocalAiTrialSlot.dataset.testid = 'confide-free-local-ai-trial-slot';
    this._freeLocalAiTrialSlot.hidden = true;
    /** @type {ReturnType<typeof createConfideFreeLocalAiTrialNotice> | null} */
    this._freeLocalAiTrialNotice = null;

    this.memoryConsentWrap = document.createElement('div');
    this.memoryConsentWrap.className = 'confide-to-yin__memory-consent';
    this.memoryConsentWrap.dataset.testid = 'confide-to-yin-memory-consent';
    this.memoryConsentWrap.hidden = true;

    this.memoryConsentTitle = document.createElement('p');
    this.memoryConsentTitle.className = 'confide-to-yin__memory-consent-title';
    this.memoryConsentTitle.dataset.testid = 'confide-to-yin-memory-consent-title';

    this.memoryConsentCopy = document.createElement('p');
    this.memoryConsentCopy.className = 'confide-to-yin__memory-consent-copy';

    this.memoryConsentActions = document.createElement('div');
    this.memoryConsentActions.className = 'confide-to-yin__memory-consent-actions';

    this.memoryConsentAllowBtn = document.createElement('button');
    this.memoryConsentAllowBtn.type = 'button';
    this.memoryConsentAllowBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--primary confide-to-yin__memory-consent-allow';
    this.memoryConsentAllowBtn.dataset.testid = 'confide-to-yin-memory-consent-allow';
    this.memoryConsentAllowBtn.addEventListener('click', () =>
      this._onMemoryConsentChoice(true)
    );

    this.memoryConsentDenyBtn = document.createElement('button');
    this.memoryConsentDenyBtn.type = 'button';
    this.memoryConsentDenyBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--ghost confide-to-yin__memory-consent-deny';
    this.memoryConsentDenyBtn.dataset.testid = 'confide-to-yin-memory-consent-deny';
    this.memoryConsentDenyBtn.addEventListener('click', () =>
      this._onMemoryConsentChoice(false)
    );

    this.memoryConsentActions.append(
      this.memoryConsentAllowBtn,
      this.memoryConsentDenyBtn
    );
    this.memoryConsentWrap.append(
      this.memoryConsentTitle,
      this.memoryConsentCopy,
      this.memoryConsentActions
    );

    this.journalConsentWrap = document.createElement('div');
    this.journalConsentWrap.className = 'confide-to-yin__memory-consent';
    this.journalConsentWrap.dataset.testid = 'confide-growth-journal-ask';
    this.journalConsentWrap.hidden = true;
    this.journalConsentWrap.setAttribute('role', 'region');
    this.journalConsentWrap.setAttribute('aria-live', 'polite');

    this.journalConsentTitle = document.createElement('p');
    this.journalConsentTitle.className = 'confide-to-yin__memory-consent-title';
    this.journalConsentTitle.dataset.testid = 'confide-growth-journal-ask-title';

    this.journalConsentCopy = document.createElement('p');
    this.journalConsentCopy.className = 'confide-to-yin__memory-consent-copy';

    this.journalConsentStatus = document.createElement('p');
    this.journalConsentStatus.className = 'confide-to-yin__memory-consent-copy';
    this.journalConsentStatus.dataset.testid = 'confide-growth-journal-status';
    this.journalConsentStatus.hidden = true;

    this.journalConsentActions = document.createElement('div');
    this.journalConsentActions.className = 'confide-to-yin__memory-consent-actions';

    this.journalConsentKeepBtn = document.createElement('button');
    this.journalConsentKeepBtn.type = 'button';
    this.journalConsentKeepBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--primary';
    this.journalConsentKeepBtn.dataset.testid = 'confide-growth-journal-keep';
    this.journalConsentKeepBtn.addEventListener('click', () =>
      this._onGrowthJournalChoice(true)
    );

    this.journalConsentSkipBtn = document.createElement('button');
    this.journalConsentSkipBtn.type = 'button';
    this.journalConsentSkipBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--ghost';
    this.journalConsentSkipBtn.dataset.testid = 'confide-growth-journal-skip';
    this.journalConsentSkipBtn.addEventListener('click', () =>
      this._onGrowthJournalChoice(false)
    );

    this.journalConsentActions.append(
      this.journalConsentKeepBtn,
      this.journalConsentSkipBtn
    );
    this.journalConsentWrap.append(
      this.journalConsentTitle,
      this.journalConsentCopy,
      this.journalConsentStatus,
      this.journalConsentActions
    );

    this.innerMirrorWrap = document.createElement('div');
    this.innerMirrorWrap.className = 'confide-to-yin__memory-consent';
    this.innerMirrorWrap.dataset.testid = 'inner-mirror-actions';
    this.innerMirrorWrap.hidden = true;
    this.innerMirrorWrap.setAttribute('role', 'region');
    this.innerMirrorWrap.setAttribute('aria-live', 'polite');

    this.innerMirrorStatus = document.createElement('p');
    this.innerMirrorStatus.className = 'confide-to-yin__memory-consent-copy';
    this.innerMirrorStatus.dataset.testid = 'inner-mirror-status';

    this.innerMirrorActions = document.createElement('div');
    this.innerMirrorActions.className = 'confide-to-yin__memory-consent-actions';

    this.innerMirrorLeaveBtn = document.createElement('button');
    this.innerMirrorLeaveBtn.type = 'button';
    this.innerMirrorLeaveBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--primary';
    this.innerMirrorLeaveBtn.dataset.testid = 'inner-mirror-leave';
    this.innerMirrorLeaveBtn.addEventListener('click', () => this._onInnerMirrorLeave());

    this.innerMirrorForgetBtn = document.createElement('button');
    this.innerMirrorForgetBtn.type = 'button';
    this.innerMirrorForgetBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--ghost';
    this.innerMirrorForgetBtn.dataset.testid = 'inner-mirror-forget';
    this.innerMirrorForgetBtn.hidden = true;
    this.innerMirrorForgetBtn.addEventListener('click', () => this._onInnerMirrorForget());

    this.innerMirrorCorrectBtn = document.createElement('button');
    this.innerMirrorCorrectBtn.type = 'button';
    this.innerMirrorCorrectBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--ghost';
    this.innerMirrorCorrectBtn.dataset.testid = 'inner-mirror-correct';
    this.innerMirrorCorrectBtn.hidden = true;
    this.innerMirrorCorrectBtn.addEventListener('click', () => this._onInnerMirrorCorrectStart());

    this.innerMirrorActions.append(
      this.innerMirrorLeaveBtn,
      this.innerMirrorForgetBtn,
      this.innerMirrorCorrectBtn
    );

    this.innerMirrorCorrectInput = document.createElement('textarea');
    this.innerMirrorCorrectInput.className = 'confide-to-yin__input';
    this.innerMirrorCorrectInput.dataset.testid = 'inner-mirror-correct-input';
    this.innerMirrorCorrectInput.hidden = true;
    this.innerMirrorCorrectInput.rows = 2;
    this.innerMirrorCorrectInput.maxLength = 280;

    // Voice slot wraps the prefilled Correct box so the mic follows its
    // show / hide (the textarea itself keeps its own hidden flag).
    this.innerMirrorCorrectVoiceSlot = document.createElement('div');
    this.innerMirrorCorrectVoiceSlot.className = 'confide-to-yin__inner-mirror-voice-slot';
    this.innerMirrorCorrectVoiceSlot.hidden = true;
    this.innerMirrorCorrectVoiceSlot.appendChild(this.innerMirrorCorrectInput);
    this._innerMirrorCorrectVoiceChrome = new VoiceInputChrome({
      textarea: this.innerMirrorCorrectInput,
      mountParent: this.innerMirrorCorrectVoiceSlot,
      testIdPrefix: 'inner-mirror-correct-voice-input',
      // The box is prefilled with the remembered sentence: keep it, append.
      clearOnSpeak: false
    });

    this.innerMirrorCorrectSaveBtn = document.createElement('button');
    this.innerMirrorCorrectSaveBtn.type = 'button';
    this.innerMirrorCorrectSaveBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--primary';
    this.innerMirrorCorrectSaveBtn.dataset.testid = 'inner-mirror-correct-save';
    this.innerMirrorCorrectSaveBtn.hidden = true;
    this.innerMirrorCorrectSaveBtn.addEventListener('click', () =>
      this._onInnerMirrorCorrectSave()
    );

    this.innerMirrorWeeklyOpenBtn = document.createElement('button');
    this.innerMirrorWeeklyOpenBtn.type = 'button';
    this.innerMirrorWeeklyOpenBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--ghost';
    this.innerMirrorWeeklyOpenBtn.dataset.testid = 'inner-mirror-weekly-open';
    this.innerMirrorWeeklyOpenBtn.addEventListener('click', () =>
      this._onInnerMirrorWeeklyOpen()
    );

    this.innerMirrorWeeklyPanel = document.createElement('div');
    this.innerMirrorWeeklyPanel.dataset.testid = 'inner-mirror-weekly';
    this.innerMirrorWeeklyPanel.hidden = true;

    this.innerMirrorWeeklyBody = document.createElement('p');
    this.innerMirrorWeeklyBody.className = 'confide-to-yin__memory-consent-copy';
    this.innerMirrorWeeklyBody.dataset.testid = 'inner-mirror-weekly-body';

    this.innerMirrorAskBtn = document.createElement('button');
    this.innerMirrorAskBtn.type = 'button';
    this.innerMirrorAskBtn.className = 'confide-to-yin__btn confide-to-yin__btn--ghost';
    this.innerMirrorAskBtn.dataset.testid = 'inner-mirror-ask-once';
    this.innerMirrorAskBtn.hidden = true;
    this.innerMirrorAskBtn.addEventListener('click', () => this._onInnerMirrorCorrectStart());

    this.innerMirrorChangeList = document.createElement('p');
    this.innerMirrorChangeList.className = 'confide-to-yin__memory-consent-copy';
    this.innerMirrorChangeList.dataset.testid = 'inner-mirror-change-list';

    this.innerMirrorChangeInput = document.createElement('textarea');
    this.innerMirrorChangeInput.className = 'confide-to-yin__input';
    this.innerMirrorChangeInput.dataset.testid = 'inner-mirror-change-input';
    this.innerMirrorChangeInput.rows = 2;
    this.innerMirrorChangeInput.maxLength = 280;

    this.innerMirrorChangeSaveBtn = document.createElement('button');
    this.innerMirrorChangeSaveBtn.type = 'button';
    this.innerMirrorChangeSaveBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--primary';
    this.innerMirrorChangeSaveBtn.dataset.testid = 'inner-mirror-change-save';
    this.innerMirrorChangeSaveBtn.addEventListener('click', () =>
      this._onInnerMirrorChangeSave()
    );

    this.innerMirrorWeeklyPanel.append(
      this.innerMirrorWeeklyBody,
      this.innerMirrorAskBtn,
      this.innerMirrorChangeList,
      this.innerMirrorChangeInput,
      this.innerMirrorChangeSaveBtn
    );

    // Mounted after the weekly panel is assembled so the mic lands
    // between the change box and its Save button.
    this._innerMirrorChangeVoiceChrome = new VoiceInputChrome({
      textarea: this.innerMirrorChangeInput,
      mountParent: this.innerMirrorWeeklyPanel,
      mountBefore: this.innerMirrorChangeSaveBtn,
      testIdPrefix: 'inner-mirror-change-voice-input'
    });

    this.innerMirrorWrap.append(
      this.innerMirrorStatus,
      this.innerMirrorActions,
      this.innerMirrorCorrectVoiceSlot,
      this.innerMirrorCorrectSaveBtn,
      this.innerMirrorWeeklyOpenBtn,
      this.innerMirrorWeeklyPanel
    );

    this.consentWrap = document.createElement('div');
    this.consentWrap.className = 'confide-to-yin__chat-consent';
    this.consentWrap.dataset.testid = 'confide-consent-modal';
    this.consentWrap.hidden = true;
    this.consentWrap.setAttribute('role', 'dialog');
    this.consentWrap.setAttribute('aria-modal', 'true');
    this.consentWrap.setAttribute('aria-labelledby', 'confide-consent-title');

    this.consentTitle = document.createElement('p');
    this.consentTitle.id = 'confide-consent-title';
    this.consentTitle.className = 'confide-to-yin__chat-consent-title';

    this.consentIntro = document.createElement('p');
    this.consentIntro.className = 'confide-to-yin__chat-consent-intro';

    this.consentReconsent = document.createElement('p');
    this.consentReconsent.className = 'confide-to-yin__chat-consent-reconsent';
    this.consentReconsent.hidden = true;

    this.consentError = document.createElement('p');
    this.consentError.className = 'confide-to-yin__chat-consent-error';
    this.consentError.dataset.testid = 'confide-consent-error';
    this.consentError.setAttribute('role', 'alert');
    this.consentError.setAttribute('aria-live', 'assertive');
    this.consentError.tabIndex = -1;
    this.consentError.hidden = true;

    this.consentItem1 = this._createConsentCheckbox('item1', 'confide-consent-item1');
    this.consentItem2 = this._createConsentCheckbox('item2', 'confide-consent-item2');
    this.consentAge = this._createConsentCheckbox('age', 'confide-consent-age');

    this.consentCrisis = document.createElement('div');
    this.consentCrisis.className = 'confide-to-yin__chat-consent-crisis';
    this.consentCrisis.dataset.testid = 'confide-consent-crisis';
    this.consentCrisisTitle = document.createElement('p');
    this.consentCrisisTitle.className = 'confide-to-yin__chat-consent-crisis-title';
    this.consentCrisisBody = document.createElement('p');
    this.consentCrisisBody.className = 'confide-to-yin__chat-consent-crisis-body';
    this.consentCrisis.append(this.consentCrisisTitle, this.consentCrisisBody);

    this.consentTermsLink = document.createElement('button');
    this.consentTermsLink.type = 'button';
    this.consentTermsLink.className = 'confide-to-yin__chat-consent-link';
    this.consentTermsLink.dataset.testid = 'confide-consent-terms';
    this.consentTermsLink.addEventListener('click', () => {
      if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
      window.dispatchEvent(
        new CustomEvent('ft:open-privacy-sheet', {
          detail: {
            anchor: 'confide-consent',
            preserveOverlay: true,
            onClose: () => {
              if (this._open && !this.consentWrap.hidden) {
                this.consentTermsLink.focus?.({ preventScroll: true });
              }
            }
          }
        })
      );
    });

    this.consentHelpLink = document.createElement('button');
    this.consentHelpLink.type = 'button';
    this.consentHelpLink.className = 'confide-to-yin__chat-consent-link';
    this.consentHelpLink.dataset.testid = 'confide-consent-help';
    this.consentHelpLink.addEventListener('click', () => {
      if (this.helpResourcesLink?.hidden) return;
      if (!this._helpResourcesExpanded) this._toggleHelpResourcesPanel();
    });

    this.consentConfirmBtn = document.createElement('button');
    this.consentConfirmBtn.type = 'button';
    this.consentConfirmBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--primary';
    this.consentConfirmBtn.dataset.testid = 'confide-consent-confirm';
    this.consentConfirmBtn.addEventListener('click', () => this._onChatConsentConfirm());

    this.consentDeclineBtn = document.createElement('button');
    this.consentDeclineBtn.type = 'button';
    this.consentDeclineBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--ghost';
    this.consentDeclineBtn.dataset.testid = 'confide-consent-decline';
    this.consentDeclineBtn.addEventListener('click', () => this.close());

    this.consentActions = document.createElement('div');
    this.consentActions.className = 'confide-to-yin__chat-consent-actions';
    this.consentActions.append(this.consentConfirmBtn, this.consentDeclineBtn);

    this.consentWrap.append(
      this.consentTitle,
      this.consentIntro,
      this.consentReconsent,
      this.consentItem1.row,
      this.consentItem2.row,
      this.consentAge.row,
      this.consentCrisis,
      this.consentTermsLink,
      this.consentHelpLink,
      this.consentError,
      this.consentActions
    );

    this.inputWrap = document.createElement('div');
    this.inputWrap.className = 'confide-to-yin__input-wrap';

    this.inputEl = document.createElement('textarea');
    this.inputEl.className = 'confide-to-yin__input';
    this.inputEl.dataset.testid = 'confide-to-yin-input';
    this.inputEl.rows = 3;
    this.inputEl.maxLength = 280;
    this.inputEl.addEventListener('input', () => this._syncSendEnabled());
    this.inputEl.addEventListener('keydown', (event) => {
      if (!shouldSubmitConfideOnEnter(event)) return;
      event.preventDefault();
      this._onSend();
    });
    this.inputWrap.appendChild(this.inputEl);
    this._voiceInputChrome = new VoiceInputChrome({
      textarea: this.inputEl,
      mountBefore: null,
      testIdPrefix: 'confide-voice-input',
      onInputApplied: () => this._syncSendEnabled(),
      onTranscriptCommitted: (raw) => {
        this._voiceRawForSend = typeof raw === 'string' ? raw : '';
        this._onSend();
      }
    });

    this.userEl = document.createElement('p');
    this.userEl.className = 'confide-to-yin__user';
    this.userEl.dataset.testid = 'confide-to-yin-user';
    this.userEl.hidden = true;

    this.replyEl = document.createElement('p');
    this.replyEl.className = 'confide-to-yin__reply';
    this.replyEl.dataset.testid = 'confide-to-yin-reply';
    this.replyEl.hidden = true;

    this._replyVoiceControls = createYinVoiceReplayControls({
      testIdPrefix: 'confide-reply-voice',
      onReplay: () => this._replayConfideReply(),
      onStop: () => this._stopConfideTts()
    });

    this.operatingConfirmEl = document.createElement('div');
    this.operatingConfirmEl.className = 'confide-to-yin__operating-confirm';
    this.operatingConfirmEl.dataset.testid = 'confide-operating-confirm-listen';
    this.operatingConfirmEl.hidden = true;
    this.operatingConfirmStatusEl = document.createElement('p');
    this.operatingConfirmStatusEl.className = 'confide-to-yin__operating-confirm-status';
    this.operatingConfirmStatusEl.dataset.testid = 'confide-operating-confirm-status';
    this.operatingConfirmMeter = document.createElement('span');
    this.operatingConfirmMeter.className = 'confide-to-yin__operating-confirm-meter';
    this.operatingConfirmMeter.dataset.testid = 'confide-operating-confirm-level';
    this.operatingConfirmMeter.setAttribute('aria-hidden', 'true');
    this.operatingConfirmMeterBars = [0, 1, 2].map(() => {
      const bar = document.createElement('span');
      bar.className = 'confide-to-yin__operating-confirm-meter-bar';
      this.operatingConfirmMeter.append(bar);
      return bar;
    });
    this.operatingConfirmEl.append(
      this.operatingConfirmStatusEl,
      this.operatingConfirmMeter
    );

    this.thinkingEl = document.createElement('p');
    this.thinkingEl.className = 'confide-to-yin__thinking';
    this.thinkingEl.dataset.testid = 'confide-to-yin-thinking';
    this.thinkingEl.setAttribute('aria-live', 'polite');
    this.thinkingEl.hidden = true;
    this.thinkingCopyEl = document.createElement('span');
    this.thinkingCopyEl.className = 'confide-to-yin__thinking-copy';
    this.thinkingEl.appendChild(this.thinkingCopyEl);

    this.secondaryLinks = document.createElement('div');
    this.secondaryLinks.className = 'confide-to-yin__secondary-links';

    this.memoryListLink = document.createElement('button');
    this.memoryListLink.type = 'button';
    this.memoryListLink.className = 'confide-to-yin__memory-list-link';
    this.memoryListLink.dataset.testid = 'confide-to-yin-memory-list-link';
    this.memoryListLink.hidden = !hasYinPersonalMemoryBridge();
    this.memoryListLink.addEventListener('click', () => {
      // Premium companion (Pro / lifetime add-on). Sanctuary Lifetime alone does not unlock.
      if (!this._localAiPaidEntitled()) {
        try {
          showFreeUserPaidFeatureNotice();
        } catch {
          /* notice is best-effort */
        }
        return;
      }
      this.handlers.onOpenMemoryPanel?.();
    });

    this.helpResourcesLink = document.createElement('button');
    this.helpResourcesLink.type = 'button';
    this.helpResourcesLink.className = 'confide-to-yin__memory-list-link';
    this.helpResourcesLink.dataset.testid = 'confide-to-yin-help-resources';
    this.helpResourcesLink.setAttribute('aria-expanded', 'false');
    this.helpResourcesLink.addEventListener('click', () => this._toggleHelpResourcesPanel());

    this.helpResourcesPanel = document.createElement('div');
    this.helpResourcesPanel.className = 'confide-to-yin__help-resources';
    this.helpResourcesPanel.dataset.testid = 'confide-to-yin-help-resources-panel';
    this.helpResourcesPanel.hidden = true;
    this.helpResourcesPanel.setAttribute('role', 'region');

    this.secondaryLinks.append(this.memoryListLink, this.helpResourcesLink);

    this.actions = document.createElement('div');
    this.actions.className = 'confide-to-yin__actions';

    this.sendBtn = document.createElement('button');
    this.sendBtn.type = 'button';
    this.sendBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--primary';
    this.sendBtn.dataset.testid = 'confide-to-yin-send';
    this.sendBtn.addEventListener('click', () => this._onSend());

    // Cancel duplicated Close (both only called close()), so the footer keeps
    // a single Close next to Share.
    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'confide-to-yin__btn confide-to-yin__btn--ghost';
    this.closeBtn.dataset.testid = 'confide-to-yin-close';
    this.closeBtn.addEventListener('click', () => this.close());

    this.actionEnd = document.createElement('div');
    this.actionEnd.className = 'confide-to-yin__actions-end';
    // T129: direct physical release ("Let it go") — coexists with Send.
    this.letItGoBtn = document.createElement('button');
    this.letItGoBtn.type = 'button';
    this.letItGoBtn.className =
      'confide-to-yin__btn confide-to-yin__btn--ghost thought-drop-release-btn';
    this.letItGoBtn.dataset.testid = THOUGHT_DROP_RELEASE_BUTTON_TESTID;
    this.letItGoBtn.addEventListener('click', () => this._onThoughtDropLetItGo());
    this.actionEnd.append(this.letItGoBtn);
    this.actionEnd.append(this.sendBtn, this.closeBtn);
    this.actions.append(this.actionEnd);
    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'confide-to-yin__body';
    this.bodyEl.append(
      this.blurbEl,
      this.localAiNoteEl,
      this.localAiToggleWrap,
      this.consentWrap,
      this.chipWrap,
      this.statusWrap,
      this._localModelBannerSlot,
      this._freeLocalAiTrialSlot,
      this.memoryConsentWrap,
      this.inputWrap,
      this.userEl,
      this.thinkingEl,
      this.replyEl,
      this._replyVoiceControls.el,
      this._createPracticeBridge(),
      this.journalConsentWrap,
      this.innerMirrorWrap,
      this.operatingConfirmEl,
      this.secondaryLinks,
      this.helpResourcesPanel
    );
    this._thoughtDropRelease = new ThoughtDropPhysicalRelease({
      stageParent: this.bodyEl,
      insertBefore: this.userEl
    });
    // T28 P2-1: trial opt-in grows the strip; keep "Leave this line" unclipped.
    this._freeLocalAiTrialSlot.addEventListener?.('click', () =>
      this._scrollInnerMirrorLeaveIntoView()
    );
    this.root.append(this.titleEl, this.bodyEl, this.actions);
    this._helpResourcesExpanded = false;
    mountRoot.appendChild(this.root);

    this._onKeyDown = (event) => {
      if (!this._open) return;
      if (event.key === 'Escape') {
        if (this._confideReflectionPrompt?.card?.isShowing) {
          event.preventDefault();
          this._confideReflectionPrompt.card.skip('escape');
          return;
        }
        const privacySheet = document.getElementById('onboarding-privacy-sheet');
        if (privacySheet && !privacySheet.hidden) return;
        event.preventDefault();
        this.close();
      }
    };
    document.addEventListener('keydown', this._onKeyDown);

    this._unsubLocale = onLocaleChange((locale) => {
      this._applyCopy();
      this._confideReflectionPrompt?.refreshLocale();
      if (this._practiceBridgeSuggestion && this._practiceBridgeEl && !this._practiceBridgeEl.hidden) {
        this._renderPracticeBridgeCopy();
      }
      if (!isConfideLocaleAllowed(locale) && this._open) this.close();
    });
    this._onResize = () => {
      this._syncConfideDock();
      this._syncGenerateLayerForViewport();
    };
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', this._onResize);
    }
    this._injectStyles();
    this._syncConfideDock();
    this._applyCopy();
    this._syncSendEnabled();
  }

  /** @returns {boolean} */
  isOpen() {
    return this._open;
  }

  open(options = {}) {
    if (this._open) return;
    const blockedVariant =
      options.blockedVariant === 'entitlement' ? 'entitlement' : 'safety';
    const fromHomeV2RightRail = options.fromHomeV2RightRail === true;
    if (fromHomeV2RightRail) {
      if (
        !canOpenConfideFromHomeLayoutV2RightRail({
          stage: 'idle',
          locale: getLocale()
        })
      ) {
        this.handlers.onOpenBlocked?.(blockedVariant);
        return;
      }
      const mountEntitled = this.handlers.canOpenEntitled?.();
      if (mountEntitled && this.handlers.canOpen && !this.handlers.canOpen()) {
        this.handlers.onOpenBlocked?.(blockedVariant);
        return;
      }
    } else if (this.handlers.canOpen && !this.handlers.canOpen()) {
      this.handlers.onOpenBlocked?.(blockedVariant);
      return;
    }
    this.handlers.onOpen?.();
    this._open = true;
    noteCoPracticeResearchConfideOpened();
    showOverlayBackdrop(this.backdrop);
    this.root.hidden = false;
    this.inputEl.value = '';
    this._thoughtDropRelease?.cancel();
    this._voiceInputChrome?.reset();
    this._innerMirrorCorrectVoiceChrome?.reset();
    this._innerMirrorChangeVoiceChrome?.reset();
    this._stopConfideTts();
    this.userEl.hidden = true;
    this.userEl.textContent = '';
    this.replyEl.hidden = true;
    this.replyEl.textContent = '';
    this.replyEl.dataset.route = '';
    this._replyVoiceControls?.setVisible(false);
    this._hideThinkingIndicator();
    this._l2Turns = [];
    this._sessionExclude = new Set();
    this._confideReflectionPrompt?.reset();
    this._semanticCrisisGenerateAttestation =
      createConfideSemanticCrisisGenerateAttestation();
    this._safetyGenerateLatch = getConfideSafetyGenerateLatchState();
    this._generateFailStreak = 0;
    this._pendingL3Send = null;
    this._memoryConsentSaving = false;
    this._chatConsentSaving = false;
    this._hideMemoryConsent();
    this._hideGrowthJournalAsk();
    this._hideInnerMirrorActions();
    this._pendingGrowthJournalText = null;
    this._resetChatConsentBoxes();
    this._sendEpoch += 1;
    this._sending = false;
    this._syncChatConsentUi();
    this._syncSendEnabled();
    this._crisisSafetyGateActive = false;
    this._clearPracticeBridge();
    this._helpResourcesAutoExpandedForCrisis = false;
    this._collapseHelpResourcesPanel();
    this._syncHelpEntryVisibility();
    this._syncGenerateLayerForViewport({ ensure: true });
    this._mountLocalModelDownloadBanner();
    this._mountFreeLocalAiTrialNotice();
    void this._refreshMemoryState().then(() => {
      if (!this._open) return;
      if (hasValidConfideConsent()) this._maybeOfferMemoryConsentOnOpen();
    });
    this.root.getBoundingClientRect?.();
    this.root.classList.add('is-visible');
    if (hasValidConfideConsent()) this.inputEl.focus?.();
    else this.consentItem1.input.focus?.();
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this._sendEpoch += 1;
    this._sending = false;
    this._hideThinkingIndicator();
    this._l2Turns = [];
    this._sessionExclude = new Set();
    this._confideReflectionPrompt?.reset();
    this._semanticCrisisGenerateAttestation =
      createConfideSemanticCrisisGenerateAttestation();
    this._safetyGenerateLatch = getConfideSafetyGenerateLatchState();
    this._generateFailStreak = 0;
    this._pendingL3Send = null;
    this._memoryConsentSaving = false;
    this._chatConsentSaving = false;
    this._hideMemoryConsent();
    this._hideGrowthJournalAsk();
    this._hideInnerMirrorActions();
    this._pendingGrowthJournalText = null;
    this._crisisSafetyGateActive = false;
    this._clearPracticeBridge();
    this._helpResourcesAutoExpandedForCrisis = false;
    this._collapseHelpResourcesPanel();
    this.hideGenerateLayer({ unload: false });
    this._thoughtDropRelease?.cancel();
    this._voiceInputChrome?.reset();
    this._stopConfideTts();
    this._teardownLocalModelDownloadBanner();
    this._teardownFreeLocalAiTrialNotice();
    hideOverlayBackdrop(this.backdrop);
    this.root.classList.remove('is-visible');
    window.setTimeout(() => {
      if (!this._open) this.root.hidden = true;
    }, FADE_MS + 40);
    this.handlers.onClose?.();
  }

  /**
   * @param {object | null} companion
   */
  bindDesktopCompanion(companion) {
    this._unsubCompanion?.();
    this._teardownLocalModelDownloadBanner();
    this._companion = companion && typeof companion === 'object' ? companion : null;
    if (!this._companion || typeof this._companion.onStatus !== 'function') {
      this._unsubCompanion = null;
      if (this._open) this._mountLocalModelDownloadBanner();
      if (this._open) this._freeLocalAiTrialNotice?.refresh?.();
      if (this._open) this._syncFreeLocalAiTrialNoticeForCrisis();
      return;
    }
    this._unsubCompanion = this._companion.onStatus((payload) => {
      this._companionStatus = payload || null;
      this._renderDesktopStatus();
    });
    if (typeof this._companion.getStatus === 'function') {
      void Promise.resolve(this._companion.getStatus())
        .then((payload) => {
          this._companionStatus = payload || null;
          this._renderDesktopStatus();
        })
        .catch(() => {});
    }
    void this._refreshMemoryState();
    if (this._open) this._mountLocalModelDownloadBanner();
    if (this._open) this._freeLocalAiTrialNotice?.refresh?.();
    if (this._open) this._syncFreeLocalAiTrialNoticeForCrisis();
  }

  /**
   * Same ledger as Journey Log (created later in main.js).
   * @param {import('../core/PracticeDaysStore.js').PracticeDaysStore | null} store
   */
  bindPracticeDaysStore(store) {
    this._practiceDaysStore = store || null;
  }

  /**
   * @param {{ unload?: boolean }} [opts]
   */
  hideGenerateLayer({ unload = false } = {}) {
    this._generateLayerOpen = false;
    this.statusWrap.hidden = true;
    this.progressEl.hidden = true;
    if (unload && this._companion && typeof this._companion.unload === 'function') {
      void this._companion.unload();
    }
  }

  _viewportAllowsGenerateLayer() {
    return canRegisterDesktopCompanionGeneration({
      hasBridge: Boolean(this._companion) || hasDesktopCompanionBridge(),
      widthPx: typeof window !== 'undefined' ? window.innerWidth : 0
    });
  }

  _semanticCrisisEmbeddingReady() {
    return Boolean(
      this._companion && typeof this._companion.scoreSemanticCrisis === 'function'
    );
  }

  _syncConfideDock() {
    const width = typeof window !== 'undefined' ? window.innerWidth : 0;
    this.root.dataset.dock = confidePanelDockPlacement(width);
    if (typeof this.root.removeAttribute === 'function') {
      this.root.removeAttribute('data-ft-glass-card');
      delete this.root.dataset.ftGlassCard;
    }
  }

  /** Card switch off → generate layer hidden and generate not used. */
  _localAiRepliesEnabled() {
    return readThoughtDropLocalAiRepliesEnabled();
  }

  /**
   * PO 2026-12-21 10:43: free users may not use Local AI generation.
   * Unlocked only by active Pro or the lifetime companion add-on
   * (companionEntitlement.isCompanionEntitled). Read errors → locked.
   */
  _localAiPaidEntitled() {
    try {
      return isCompanionEntitled() === true;
    } catch {
      return false;
    }
  }

  /**
   * Free user who explicitly clicked "try local AI once" and still has
   * trials left. Read-only: never opts in, never touches the bridge.
   */
  _freeLocalAiTrialGenerateAllowed() {
    if (this._localAiPaidEntitled()) return false;
    return freeLocalAiTrialRendererGenerateAllowed();
  }

  /**
   * Renderer generate gate: paid, or an opted-in free trial with trials left.
   * Paid-only features (memory, the Local AI switch) keep _localAiPaidEntitled.
   */
  _localAiRendererGenerateAllowed() {
    return this._localAiPaidEntitled() || this._freeLocalAiTrialGenerateAllowed();
  }

  _syncLocalAiToggleVisibility() {
    if (!this.localAiToggleWrap) return;
    const show =
      noticingOneLineAllowsDesktopGenerate() &&
      this._viewportAllowsGenerateLayer() &&
      this._localAiPaidEntitled();
    this.localAiToggleWrap.hidden = !show;
    if (show && this.localAiToggleInput) {
      this.localAiToggleInput.checked = this._localAiRepliesEnabled();
    }
  }

  /**
   * @param {{ ensure?: boolean }} [opts]
   */
  _syncGenerateLayerForViewport({ ensure = false } = {}) {
    this._syncLocalAiToggleVisibility();
    if (!noticingOneLineAllowsDesktopGenerate() || !this._localAiRepliesEnabled()) {
      this.hideGenerateLayer({ unload: false });
      return;
    }
    // Unpaid and no active free trial: never open the generate layer and never
    // ensureReady (no model load/download). An opted-in free trial with trials
    // left may open the layer; the model is only warmed when it is already
    // ready or fully cached, so the renderer never starts the download for a
    // trial user.
    if (!this._localAiRendererGenerateAllowed()) {
      this.hideGenerateLayer({ unload: false });
      return;
    }
    const trialOnlyGenerate =
      !this._localAiPaidEntitled() && this._freeLocalAiTrialGenerateAllowed();
    const allowed = this._viewportAllowsGenerateLayer();
    if (this._open && this._generateLayerOpen && shouldCloseDesktopCompanionGenerateLayer({
      generateLayerOpen: true,
      widthPx: typeof window !== 'undefined' ? window.innerWidth : 0
    })) {
      this.hideGenerateLayer({ unload: true });
      if (this.handlers.canOpen && !this.handlers.canOpen()) this.close();
      return;
    }
    if (!this._open || !allowed) {
      if (!allowed) this.hideGenerateLayer({ unload: false });
      return;
    }
    this._generateLayerOpen = true;
    this.statusWrap.hidden = false;
    this._renderDesktopStatus();
    if (ensure && this._companion && typeof this._companion.ensureReady === 'function') {
      if (trialOnlyGenerate) {
        this._ensureReadyForFreeLocalAiTrial(this._companion);
      } else {
        void this._companion.ensureReady();
      }
    }
  }

  /**
   * Trial users: warm the model only when it is already ready, or when the
   * download status says the model file is fully cached (state 'ready').
   * Otherwise do nothing, so ensureReady can never start the 4.22 GB download.
   * @param {object} companion
   */
  _ensureReadyForFreeLocalAiTrial(companion) {
    if (this._companionStatus?.phase === 'ready') {
      void companion.ensureReady();
      return;
    }
    if (typeof companion.getDownloadStatus !== 'function') return;
    void Promise.resolve()
      .then(() => companion.getDownloadStatus())
      .then((snap) => {
        if (!this._open || !this._generateLayerOpen) return;
        if (!snap || typeof snap !== 'object' || snap.state !== 'ready') return;
        if (!this._freeLocalAiTrialGenerateAllowed()) return;
        if (this._companion !== companion) return;
        void companion.ensureReady();
      })
      .catch(() => {});
  }

  _renderDesktopStatus() {
    if (!this._generateLayerOpen) return;
    const key = desktopCompanionStatusCopyKey(this._companionStatus, {
      sending: this._sending
    });
    this.statusEl.textContent = t(key);
    const modelLabel = desktopCompanionModelLabel(this._companionStatus);
    this.modelEl.textContent = modelLabel;
    this.modelEl.hidden = !modelLabel;
    const percent = desktopCompanionDownloadPercent(this._companionStatus);
    if (
      this._sending ||
      percent == null ||
      this._companionStatus?.phase !== 'downloading'
    ) {
      this.progressEl.hidden = true;
      return;
    }
    this.progressEl.hidden = false;
    this.progressEl.value = percent;
  }

  /**
   * Mount the standalone download banner into the Confide body.
   * Read-only against the bridge: only `getDownloadStatus` / `onDownloadStatus`
   * are called here, so opening Confide never starts the 4.22 GB download.
   * Pause / resume / retry reach the bridge only from an explicit button click
   * inside the banner. No bridge (web) or no download API: nothing is mounted.
   */
  _mountLocalModelDownloadBanner() {
    if (this._localModelBanner || !this._localModelBannerSlot) return;
    const bridge = this._companion;
    if (!bridge || typeof bridge !== 'object') return;
    const canRead =
      typeof bridge.getDownloadStatus === 'function' ||
      typeof bridge.onDownloadStatus === 'function';
    if (!canRead) return;
    const slot = this._localModelBannerSlot;
    slot.hidden = true;
    this._localModelBannerEpoch += 1;
    const epoch = this._localModelBannerEpoch;
    const syncVisibility = (snapshot) => {
      // Ignore late status reads/pushes that land after close, rebind or destroy.
      if (epoch !== this._localModelBannerEpoch || !this._localModelBanner) return;
      slot.hidden = !(this._open && confideLocalModelBannerShouldShow(snapshot));
      if (!slot.hidden) this._scrollInnerMirrorLeaveIntoView();
    };
    const readOnlyBridge = {
      getDownloadStatus:
        typeof bridge.getDownloadStatus === 'function'
          ? async () => {
              const snap = await bridge.getDownloadStatus();
              syncVisibility(snap);
              return snap;
            }
          : undefined,
      onDownloadStatus:
        typeof bridge.onDownloadStatus === 'function'
          ? (cb) =>
              bridge.onDownloadStatus((snap) => {
                syncVisibility(snap);
                cb(snap);
              })
          : undefined,
      pauseDownload:
        typeof bridge.pauseDownload === 'function'
          ? () => bridge.pauseDownload()
          : undefined,
      resumeDownload:
        typeof bridge.resumeDownload === 'function'
          ? () => bridge.resumeDownload()
          : undefined,
      // Retry is only offered for error / insufficient_space, and only on click.
      startDownload:
        typeof bridge.startDownload === 'function'
          ? () => bridge.startDownload()
          : undefined
    };
    try {
      this._localModelBanner = createLocalModelDownloadStatusBanner({
        container: slot,
        locale: getLocale(),
        bridge: readOnlyBridge
      });
    } catch {
      this._localModelBanner = null;
      slot.hidden = true;
    }
  }

  _teardownLocalModelDownloadBanner() {
    const banner = this._localModelBanner;
    this._localModelBanner = null;
    this._localModelBannerEpoch += 1;
    if (banner && typeof banner.destroy === 'function') {
      try {
        banner.destroy();
      } catch {
        /* best effort */
      }
    }
    const slot = this._localModelBannerSlot;
    if (!slot) return;
    slot.hidden = true;
    if (typeof slot.replaceChildren === 'function') {
      slot.replaceChildren();
    } else if (Array.isArray(slot.children)) {
      slot.children = [];
    }
  }

  /**
   * Mount the free-user local AI trial strip while Confide is open.
   * Read-only on mount: it never starts the model download. Only the explicit
   * opt-in click inside the strip records opt-in and starts the download.
   */
  _mountFreeLocalAiTrialNotice() {
    if (!this._freeLocalAiTrialSlot) return;
    if (this._freeLocalAiTrialNotice) {
      this._freeLocalAiTrialNotice.refresh?.();
      this._syncFreeLocalAiTrialNoticeForCrisis();
      return;
    }
    try {
      this._freeLocalAiTrialNotice = createConfideFreeLocalAiTrialNotice({
        container: this._freeLocalAiTrialSlot,
        locale: getLocale(),
        isPaid: () => this._localAiPaidEntitled(),
        getBridge: () => this._companion,
        onRequestDownload: async (bridge) => {
          // Explicit opt-in just happened: reveal the generate layer, but do
          // not call ensureReady here (the download request below is the only
          // user-initiated model action).
          try {
            this._syncGenerateLayerForViewport({ ensure: false });
          } catch {
            /* best effort */
          }
          await requestConfideLocalAiTrialDownload(bridge);
          // The download banner follows status pushes; re-read so it shows promptly.
          this._mountLocalModelDownloadBanner();
          const b = this._localModelBanner;
          if (
            b &&
            typeof b.update === 'function' &&
            bridge &&
            typeof bridge.getDownloadStatus === 'function'
          ) {
            try {
              const snap = await bridge.getDownloadStatus();
              b.update(snap);
              if (this._localModelBannerSlot && this._localModelBanner === b) {
                this._localModelBannerSlot.hidden = !(
                  this._open && confideLocalModelBannerShouldShow(snap)
                );
              }
            } catch {
              /* best effort */
            }
          }
        }
      });
      this._syncFreeLocalAiTrialNoticeForCrisis();
    } catch {
      this._freeLocalAiTrialNotice = null;
      this._freeLocalAiTrialSlot.hidden = true;
    }
  }

  _teardownFreeLocalAiTrialNotice() {
    const notice = this._freeLocalAiTrialNotice;
    this._freeLocalAiTrialNotice = null;
    if (notice && typeof notice.destroy === 'function') {
      try {
        notice.destroy();
      } catch {
        /* best effort */
      }
    }
    if (this._freeLocalAiTrialSlot) this._freeLocalAiTrialSlot.hidden = true;
  }

  /**
   * Re-read the trial counter after a reply so remaining count / exhausted
   * guidance update immediately.
   * @param {unknown} [result] generate result, may carry trialExhausted
   */
  _refreshFreeLocalAiTrialNotice(result) {
    const notice = this._freeLocalAiTrialNotice;
    if (!notice) return;
    try {
      if (
        result &&
        typeof result === 'object' &&
        /** @type {{ trialExhausted?: unknown }} */ (result).trialExhausted === true
      ) {
        notice.noteTrialExhausted?.();
        return;
      }
      notice.refresh?.();
    } catch {
      /* non-blocking */
    }
    this._syncFreeLocalAiTrialNoticeForCrisis();
  }

  /**
   * Crisis safety-gate hit: hide the free local AI trial strip (offer,
   * remaining and exhausted/upgrade states) and block its opt-in click.
   */
  _syncFreeLocalAiTrialNoticeForCrisis() {
    const suppressed = this._crisisSafetyGateActive === true;
    const notice = this._freeLocalAiTrialNotice;
    try {
      if (notice && typeof notice.setSuppressed === 'function') {
        notice.setSuppressed(suppressed);
      } else if (suppressed && this._freeLocalAiTrialSlot) {
        this._freeLocalAiTrialSlot.hidden = true;
      }
    } catch {
      if (suppressed && this._freeLocalAiTrialSlot) {
        this._freeLocalAiTrialSlot.hidden = true;
      }
    }
  }

  /**
   * @param {unknown} route reply route just rendered
   * @returns {boolean}
   */
  _isCrisisSafetyGateRoute(route) {
    return (
      route === CONFIDE_ROUTE.SAFETY_REDIRECT || route === CONFIDE_ROUTE.SAFETY_CARE
    );
  }

  /**
   * Crisis hit: reveal the in-card help resources so the concrete guidance is
   * visible without an extra click. Does not record a help-entry open (that
   * telemetry counts explicit user opens). A later non-crisis reply collapses
   * it again only if this method expanded it.
   */
  _syncHelpResourcesForCrisis() {
    if (this._crisisSafetyGateActive) {
      if (!resolveConfideHelpEntryEnabled()) return;
      if (!this.helpResourcesPanel || this._helpResourcesExpanded) return;
      this._helpResourcesExpanded = true;
      this._helpResourcesAutoExpandedForCrisis = true;
      this.helpResourcesPanel.hidden = false;
      this.helpResourcesLink?.setAttribute?.('aria-expanded', 'true');
      return;
    }
    if (this._helpResourcesAutoExpandedForCrisis) {
      this._helpResourcesAutoExpandedForCrisis = false;
      this._collapseHelpResourcesPanel();
    }
  }

  destroy() {
    this._confideReflectionPrompt?.destroy();
    this._confideReflectionPrompt = null;
    this._innerMirrorRowObserver?.disconnect?.();
    this._innerMirrorRowObserver = null;
    this._teardownLocalModelDownloadBanner();
    this._teardownFreeLocalAiTrialNotice();
    document.removeEventListener('keydown', this._onKeyDown);
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('resize', this._onResize);
    }
    this._unsubCompanion?.();
    this._unsubLocale?.();
    this._thoughtDropRelease?.cancel();
    this._voiceInputChrome?.destroy();
    this._innerMirrorCorrectVoiceChrome?.destroy();
    this._innerMirrorCorrectVoiceChrome = null;
    this._innerMirrorChangeVoiceChrome?.destroy();
    this._innerMirrorChangeVoiceChrome = null;
    this.backdrop.remove();
    this.root.remove();
  }

  _applyCopy() {
    this.titleEl.textContent = t('CONFIDE_PANEL_TITLE');
    this._replyVoiceControls?.refreshLocale();
    this.blurbEl.textContent = t('CONFIDE_PANEL_BLURB');
    if (this.localAiNoteEl) {
      this.localAiNoteEl.textContent = t('THOUGHT_DROP_LOCAL_AI_DISCLAIMER');
    }
    if (this.localAiToggleText) {
      this.localAiToggleText.textContent = t('THOUGHT_DROP_LOCAL_AI_TOGGLE_LABEL');
    }
    this._renderVerbalHintChips();
    this.inputEl.placeholder = t('CONFIDE_PANEL_PLACEHOLDER');
    this.sendBtn.textContent = t('CONFIDE_PANEL_SEND');
    if (this.letItGoBtn) {
      this.letItGoBtn.textContent = t('THOUGHT_DROP_RELEASE_LET_IT_GO');
    }
    this._thoughtDropRelease?.refreshLocale();
    this.closeBtn.textContent = t('CONFIDE_PANEL_CLOSE');
    this._localModelBanner?.setLocale?.(getLocale());
    this._freeLocalAiTrialNotice?.setLocale?.(getLocale());
    this._syncFreeLocalAiTrialNoticeForCrisis();
    this.memoryConsentCopy.textContent = t('YIN_MEMORY_CONSENT_BLURB');
    this.memoryConsentTitle.textContent = t('YIN_MEMORY_CONSENT_TITLE');
    this.memoryConsentAllowBtn.textContent = t('YIN_MEMORY_CONSENT_ALLOW');
    this.memoryConsentDenyBtn.textContent = t('YIN_MEMORY_CONSENT_DENY');
    this._applyGrowthJournalCopy();
    if (this.memoryListLink) {
      this.memoryListLink.textContent = t('YIN_MEMORY_PANEL_LINK');
      this.memoryListLink.hidden = !hasYinPersonalMemoryBridge();
    }
    if (this.helpResourcesLink) {
      this.helpResourcesLink.textContent = t('CONFIDE_HELP_RESOURCES_ENTRY');
    }
    if (this.helpResourcesPanel) {
      this.helpResourcesPanel.textContent = formatConfideSafetyResourceGuidance(getLocale());
    }
    this._syncHelpEntryVisibility();
    if (this.thinkingCopyEl && this.thinkingEl && !this.thinkingEl.hidden) {
      this.thinkingCopyEl.textContent = `${t('CONFIDE_PANEL_THINKING')}…`;
    }
    this._applyChatConsentCopy();
    if (this._open) this._syncChatConsentUi();
    this._renderDesktopStatus();
  }

  _renderVerbalHintChips() {
    const chips = listShippedConfideVerbalHintChips({
      hasMemoryBridge: hasYinPersonalMemoryBridge()
    });
    this.chipRow.replaceChildren();
    if (chips.length === 0) {
      this.chipWrap.hidden = true;
      this.chipIntro.textContent = '';
      return;
    }
    this.chipWrap.hidden = false;
    this.chipIntro.textContent = t('CONFIDE_CHIP_INTRO');
    for (const chip of chips) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'confide-to-yin__chip';
      btn.dataset.testid = 'confide-to-yin-verbal-chip';
      btn.dataset.chipId = chip.id;
      btn.textContent = t(chip.fillKey);
      btn.addEventListener('click', () =>
        this._fillVerbalHintChip(chip.fillKey, chip.id)
      );
      this.chipRow.append(btn);
    }
  }

  /**
   * @param {string} fillKey
   * @param {string} chipId
   */
  _fillVerbalHintChip(fillKey, chipId) {
    trackConfideChipTapped(chipId);
    const fill = t(fillKey);
    this.inputEl.value = fill;
    this._syncSendEnabled();
    this.inputEl.focus();
  }

  _syncSendEnabled() {
    const ok = canSubmitConfideText(this.inputEl.value);
    const memoryPending =
      Boolean(this.memoryConsentWrap) && !this.memoryConsentWrap.hidden;
    const chatPending = !hasValidConfideConsent();
    this.sendBtn.disabled =
      this._sending || !ok || memoryPending || chatPending;
    if (this.letItGoBtn) {
      this.letItGoBtn.disabled = !ok || memoryPending || chatPending;
    }
  }

  /**
   * T129: direct physical release. Clears the written thought into an ephemeral
   * dissolve stage; never submits, never touches Local AI / crisis routing /
   * storage, and shows no rating popup.
   */
  _onThoughtDropLetItGo() {
    if (this._operatingConfirmTypedSubmit || this._operatingOwnsMic) return;
    if (!hasValidConfideConsent()) return;
    if (this.memoryConsentWrap && !this.memoryConsentWrap.hidden) return;
    const text = String(this.inputEl.value ?? '');
    if (!canReleaseThoughtDropText(text)) return;
    this.inputEl.value = '';
    this._voiceRawForSend = null;
    this._voiceInputChrome?.reset();
    this._syncSendEnabled();
    this._thoughtDropRelease?.release(text);
  }

  /**
   * @param {'item1' | 'item2' | 'age'} kind
   * @param {string} testId
   */
  _createConsentCheckbox(kind, testId) {
    const row = document.createElement('label');
    row.className = 'confide-to-yin__chat-consent-row';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.className = 'confide-to-yin__chat-consent-box';
    input.dataset.testid = testId;
    input.dataset.kind = kind;
    const text = document.createElement('span');
    text.className = 'confide-to-yin__chat-consent-label';
    input.addEventListener('change', () => {
      this.consentError.hidden = true;
    });
    row.append(input, text);
    return { row, input, text };
  }

  _resetChatConsentBoxes() {
    for (const box of [this.consentItem1, this.consentItem2, this.consentAge]) {
      box.input.checked = false;
    }
    this.consentError.hidden = true;
  }

  _applyChatConsentCopy() {
    if (!this.consentWrap) return;
    this.consentTitle.textContent = t('CONFIDE_CONSENT_MODAL_TITLE');
    this.consentIntro.textContent = t('CONFIDE_CONSENT_MODAL_INTRO');
    this.consentReconsent.textContent = t('CONFIDE_CONSENT_RECONSENT');
    this.consentItem1.text.textContent = t('CONFIDE_CONSENT_ITEM1');
    this.consentItem2.text.textContent = t('CONFIDE_CONSENT_ITEM2');
    this.consentAge.text.textContent = t('CONFIDE_CONSENT_AGE');
    this.consentCrisisTitle.textContent = t('CONFIDE_CONSENT_CRISIS_TITLE');
    this.consentCrisisBody.textContent = t('CONFIDE_CONSENT_CRISIS_BODY');
    this.consentTermsLink.textContent = t('CONFIDE_CONSENT_TERMS_LINK');
    this.consentHelpLink.textContent = t('CONFIDE_CONSENT_HELP_LINK');
    this.consentConfirmBtn.textContent = t('CONFIDE_CONSENT_CONFIRM');
    this.consentDeclineBtn.textContent = t('CONFIDE_CONSENT_DECLINE');
    const errKind = this.consentError.dataset.kind;
    if (errKind === 'save') {
      this.consentError.textContent = t('CONFIDE_CONSENT_SAVE_ERROR');
    } else {
      this.consentError.textContent = t('CONFIDE_CONSENT_ERROR');
    }
  }

  _syncChatConsentUi() {
    const needed = !hasValidConfideConsent();
    this.consentWrap.hidden = !needed;
    this.inputWrap.hidden = needed;
    this.inputEl.disabled = needed;
    this.sendBtn.hidden = needed;
    if (this.closeBtn) this.closeBtn.hidden = needed;
    if (this.actions) this.actions.hidden = needed;
    if (this.secondaryLinks) this.secondaryLinks.hidden = needed;
    if (this.helpResourcesPanel) this.helpResourcesPanel.hidden = true;
    if (this.journalConsentWrap) this.journalConsentWrap.hidden = true;
    if (this.innerMirrorWrap && needed) this.innerMirrorWrap.hidden = true;
    if (this.memoryConsentWrap && needed) this.memoryConsentWrap.hidden = true;
    if (needed) {
      this.chipWrap.hidden = true;
      this.consentReconsent.hidden = true;
    } else if (this._open) {
      this._renderVerbalHintChips();
    }
    this._syncSendEnabled();
  }

  _showChatConsentError(kind = 'incomplete') {
    this.consentError.dataset.kind = kind;
    this.consentError.textContent =
      kind === 'save'
        ? t('CONFIDE_CONSENT_SAVE_ERROR')
        : t('CONFIDE_CONSENT_ERROR');
    this.consentError.hidden = false;
  }

  /** Keeps the consent alert beside the confirm CTA inside the scrollable card. */
  _revealChatConsentError() {
    this.consentError.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    this.consentError.focus({ preventScroll: true });
  }

  _onChatConsentConfirm() {
    if (this._chatConsentSaving) return;
    const item1 = this.consentItem1.input.checked;
    const item2 = this.consentItem2.input.checked;
    const age = this.consentAge.input.checked;
    if (!item1 || !item2 || !age) {
      this._showChatConsentError();
      this._revealChatConsentError();
      return;
    }
    this._chatConsentSaving = true;
    this.consentConfirmBtn.dataset.state = 'pending';
    const result = recordConfideConsent({
      item1: true,
      item2: true,
      age: true,
      locale: getLocale(),
      platform:
        typeof window !== 'undefined' && window.desktopShell?.isDesktop
          ? 'electron'
          : 'web'
    });
    this._chatConsentSaving = false;
    this.consentConfirmBtn.dataset.state = result.ok ? 'ok' : 'failed';
    if (!result.ok) {
      this._showChatConsentError('save');
      this._revealChatConsentError();
      return;
    }
    this.consentError.hidden = true;
    this._syncChatConsentUi();
    void this._refreshMemoryState().then(() => {
      if (!this._open) return;
      this._maybeOfferMemoryConsentOnOpen();
    });
    this.inputEl.focus();
  }

  /** @returns {void} */
  _clearPendingReplyWatchdog() {
    if (this._pendingWatchdogTimer) {
      clearTimeout(this._pendingWatchdogTimer);
      this._pendingWatchdogTimer = 0;
    }
    this._pendingFallback = null;
  }

  /**
   * First arm wins for this send epoch so live classify + hybrid + generate
   * share one 45s ceiling.
   * @param {{ hit: object, locale: string, text: string, corpusText: string }} payload
   * @returns {void}
   */
  _armPendingReplyWatchdog(payload) {
    this._pendingFallback = payload;
    if (this._pendingWatchdogTimer) return;
    const epoch = this._sendEpoch;
    this._pendingWatchdogTimer = setTimeout(() => {
      this._pendingWatchdogTimer = 0;
      if (!this._open || epoch !== this._sendEpoch) return;
      this._sendEpoch += 1;
      this._sending = false;
      const fallback = this._pendingFallback;
      this._pendingFallback = null;
      if (fallback) {
        this._showGenerateFailureFallback(fallback);
      } else {
        this._hideThinkingIndicator();
      }
      this._syncSendEnabled();
      this._renderDesktopStatus();
    }, CONFIDE_PENDING_REPLY_WATCHDOG_MS);
  }

  /** Dismiss the previous prompt as soon as the user sends another message. */
  _considerConfideReflectionOutgoing(text) {
    try {
      const prompt = this._ensureConfideReflectionPrompt();
      prompt.clear();
      if (!prompt.isSafe([typeof text === 'string' ? text : ''])) {
        prompt.blockForCrisis();
      }
    } catch {
      try { this._confideReflectionPrompt?.blockForCrisis(); } catch { /* keep send */ }
    }
  }

  /** @returns {void} */
  _hideThinkingIndicator() {
    this._clearPendingReplyWatchdog();
    if (!this.thinkingEl) return;
    this.thinkingEl.hidden = true;
    if (this.thinkingCopyEl) this.thinkingCopyEl.textContent = '';
  }

  /**
   * Immediate feedback while Local AI is working (generate / read-hybrid classify).
   * @param {string} userText
   */
  _showPendingReply(userText) {
    this._clearPracticeBridge();
    this._considerConfideReflectionOutgoing(userText);
    const asked = typeof userText === 'string' ? userText.trim() : '';
    this.userEl.textContent = asked;
    this.userEl.hidden = !asked;
    this.replyEl.hidden = true;
    this.replyEl.textContent = '';
    this.replyEl.dataset.route = '';
    this.replyEl.dataset.lineId = '';
    this.replyEl.dataset.source = '';
    this._replyVoiceControls?.setVisible(false);
    if (this.thinkingCopyEl) {
      this.thinkingCopyEl.textContent = `${t('CONFIDE_PANEL_THINKING')}…`;
    }
    this.thinkingEl.hidden = false;
    this.inputEl.value = '';
    this._syncSendEnabled();
    this._scrollReplyIntoView();
  }

  /**
   * @param {{ route: string, line?: { id?: string }, text: string, source: string }} shown
   * @param {string} userText
   */
  _showReply(shown, userText) {
    this._hideThinkingIndicator();
    this._clearPracticeBridge();
    if (shown.route === CONFIDE_ROUTE.SAFETY_REDIRECT) {
      armConfideSafetyGenerateLatch(this._safetyGenerateLatch);
    }
    this._crisisSafetyGateActive = this._isCrisisSafetyGateRoute(shown.route);
    const asked = typeof userText === 'string' ? userText.trim() : '';
    this.userEl.textContent = asked;
    this.userEl.hidden = !asked;
    this.replyEl.textContent = shown.text;
    this.replyEl.hidden = false;
    this.replyEl.dataset.route = shown.route;
    this._replyVoiceControls?.setVisible(Boolean(String(shown.text || '').trim()));
    this.replyEl.dataset.lineId = shown.line?.id || '';
    this.replyEl.dataset.source = shown.source;
    trackConfideShare(
      { dataSource: shown.source, userText: asked },
      { translate: t }
    );
    const researchRouteClass = mapConfideReplyToResearchRouteClass(shown);
    if (researchRouteClass) {
      noteCoPracticeResearchRouteClass(undefined, researchRouteClass);
    }
    this._considerGrowthJournalAfterReply(asked, shown.route);
    this._l2Turns.push({ role: 'user', text: asked });
    this._l2Turns.push({
      role: 'yin',
      text: shown.text,
      source:
        shown.source === 'generate'
          ? 'generate'
          : shown.source === 'practice_facts'
            ? 'practice_facts'
            : shown.source === 'presence_facts'
              ? 'presence_facts'
              : shown.source === 'memory_list'
                ? 'memory_list'
                : shown.source === 'memory_forget'
                ? 'memory_forget'
                : shown.source === 'memory_suppress'
                  ? 'memory_suppress'
                  : shown.source === 'boundary'
                    ? 'boundary'
                    : shown.source === 'companion_presence'
                      ? 'companion_presence'
                      : shown.source === 'preference_honesty'
                        ? 'preference_honesty'
                        : shown.source === 'observation_honesty'
                          ? 'observation_honesty'
                          : shown.source === 'reflective_honesty'
                            ? 'reflective_honesty'
                            : shown.source === 'companion_greeting'
                              ? 'companion_greeting'
                              : shown.source === 'product_knowledge'
                                ? 'product_knowledge'
                                : shown.source === 'product_knowledge_honesty'
                                  ? 'product_knowledge_honesty'
                                  : shown.source === 'help_center_redirect'
                                    ? 'help_center_redirect'
                    : 'corpus'
    });
    if (this._l2Turns.length > 16) this._l2Turns = this._l2Turns.slice(-16);
    this.inputEl.value = '';
    this._syncSendEnabled();
    this.handlers.onReplied?.({
      route: shown.route,
      lineId: shown.line?.id || '',
      source: shown.source
    });
    this._scrollReplyIntoView();
    this._refreshFreeLocalAiTrialNotice();
    this._syncHelpResourcesForCrisis();
    this._speakConfideReplyThenAckGesture(shown);
    this._maybeScheduleSemanticShadow({
      text: asked,
      route: shown.route,
      source: shown.source
    });
    this._syncInnerMirrorAfterReply(asked, shown.route);
    this._syncPracticeBridge(asked, shown);
    try {
      const prompt = this._ensureConfideReflectionPrompt();
      if (this._open) {
        prompt.afterReply(shown, asked, this.bodyEl, this._practiceBridgeEl || null);
      } else if (!prompt.isSafe([asked, shown.text], shown)) {
        prompt.blockForCrisis();
      }
    } catch {
      // Optional reflection prompt must never interrupt Confide or safety routing.
      try { this._confideReflectionPrompt?.blockForCrisis(); } catch { /* keep reply */ }
    }
  }

  _ensureConfideReflectionPrompt() {
    if (!this._confideReflectionPrompt) {
      this._confideReflectionPrompt = new ConfideReflectionPrompt({
        getLocale,
        getTurns: () => this._l2Turns || [],
        isBlocked: () => this._crisisSafetyGateActive === true,
        adapter: this.handlers?.reflectionCompanionAdapter,
        crisisCheck: this.handlers?.reflectionCrisisCheck,
        onSaved: this.handlers?.onReflectionMomentSaved,
        onOpenWisdomCard: this.handlers?.onOpenReflectionWisdomCard
      });
    }
    return this._confideReflectionPrompt;
  }

  /** Moments the user explicitly chose to save. Defaults to session memory. */
  listReflectionMoments() {
    return listConfideReflectionMoments(this._ensureConfideReflectionPrompt().adapter);
  }

  /** T135-K2: one optional micro-practice chip under Yin's reply. */
  _createPracticeBridge() {
    const wrap = document.createElement('div');
    wrap.className = 'confide-to-yin__practice-bridge';
    wrap.dataset.testid = 'confide-practice-bridge-row';
    wrap.hidden = true;
    const hint = document.createElement('p');
    hint.className = 'confide-to-yin__practice-bridge-hint';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'confide-to-yin__practice-bridge-btn';
    btn.dataset.testid = 'confide-practice-bridge';
    btn.addEventListener('click', () => this._onPracticeBridgeClick());
    wrap.append(hint, btn);
    this._practiceBridgeEl = wrap;
    this._practiceBridgeHintEl = hint;
    this._practiceBridgeBtn = btn;
    this._practiceBridgeSuggestion = null;
    return wrap;
  }

  _clearPracticeBridge() {
    this._practiceBridgeSuggestion = null;
    if (!this._practiceBridgeEl) return;
    this._practiceBridgeEl.hidden = true;
    if (this._practiceBridgeBtn) {
      this._practiceBridgeBtn.dataset.bridgeId = '';
      this._practiceBridgeBtn.textContent = '';
    }
    if (this._practiceBridgeHintEl) this._practiceBridgeHintEl.textContent = '';
  }

  _syncPracticeBridge(userText, shown) {
    this._clearPracticeBridge();
    if (!this._practiceBridgeEl) return;
    // DOM-level hard stop: never show a practice suggestion on a crisis turn.
    if (this._crisisSafetyGateActive === true) return;
    if (!shown || this.replyEl?.hidden) return;
    let suggestion = null;
    try {
      suggestion = resolveConfidePracticeBridge({
        userText,
        replyText: shown.text,
        route: shown.route,
        crisisSafetyGateActive: this._crisisSafetyGateActive === true
      });
    } catch {
      suggestion = null;
    }
    if (!suggestion || this._crisisSafetyGateActive === true) return;
    this._practiceBridgeSuggestion = suggestion;
    this._renderPracticeBridgeCopy();
    this._practiceBridgeEl.hidden = false;
  }

  _renderPracticeBridgeCopy() {
    const s = this._practiceBridgeSuggestion;
    if (!s || !this._practiceBridgeBtn) return;
    this._practiceBridgeBtn.dataset.bridgeId = s.id;
    this._practiceBridgeBtn.textContent = t(s.ctaKey);
    this._practiceBridgeBtn.setAttribute('aria-label', t(s.titleKey) + ' ' + t(s.ctaKey));
    if (this._practiceBridgeHintEl) this._practiceBridgeHintEl.textContent = t(s.titleKey);
  }

  _onPracticeBridgeClick() {
    const s = this._practiceBridgeSuggestion;
    if (!s || this._crisisSafetyGateActive === true || this._practiceBridgeEl?.hidden) {
      this._clearPracticeBridge();
      return;
    }
    const id = s.id;
    this._clearPracticeBridge();
    // Yield the Confide overlay so the micro-practice is fully visible.
    try {
      this.close();
    } catch {
      /* ignore */
    }
    const injected = this.handlers.onOpenPracticeBridge;
    if (typeof injected === 'function') {
      try {
        injected(id);
      } catch {
        /* ignore */
      }
      return;
    }
    openConfidePracticeBridgeTarget(id);
  }

  _stopConfideTts() {
    stopSystemTts();
  }

  /** Replay only the exact on-screen reply text (including crisis copy, PO 1=A). */
  _replayConfideReply() {
    if (!this.replyEl || this.replyEl.hidden) return;
    const text = String(this.replyEl.textContent || '').trim();
    if (!text) return;
    const route = this.replyEl.dataset.route || '';
    if (!shouldSpeakConfideReply(route, text)) return;
    const widthPx = typeof window !== 'undefined' ? window.innerWidth : 0;
    if (!canUseSystemTts({ widthPx })) return;
    speakSystemTts({
      text,
      locale: mapLocaleToTtsLocale(getLocale())
    });
  }

  /**
   * TTS first (when enabled), then one acknowledgment gesture — not while waiting.
   *
   * @param {{ route: string, text: string, line?: { id?: string }, source?: string }} shown
   */
  _speakConfideReplyThenAckGesture(shown) {
    const fireGesture = () => {
      this.handlers.onReplyAckGesture?.({
        route: shown.route,
        lineId: shown.line?.id || '',
        source: shown.source
      });
    };
    const text = String(shown.text || '').trim();
    if (!shouldSpeakConfideReply(shown.route, text)) {
      fireGesture();
      return;
    }
    if (!text) {
      fireGesture();
      return;
    }
    const widthPx = typeof window !== 'undefined' ? window.innerWidth : 0;
    if (!canUseSystemTts({ widthPx })) {
      fireGesture();
      return;
    }
    const spoke = speakSystemTts({
      text,
      locale: mapLocaleToTtsLocale(getLocale()),
      onFinished: fireGesture
    });
    if (!spoke) fireGesture();
  }

  /**
   * Stage 1 shadow: async semantic coarse bucket audit after the user sees the reply.
   * May include the previous `_l2Turns` pair in a second embedding (still not production routing).
   * @param {{ text: string, route: string, source: string }} ctx
   */
  _maybeScheduleSemanticShadow(ctx) {
    if (!shouldRunConfideSemanticShadow(ctx)) return;
    if (
      !this._companion ||
      typeof this._companion.semanticShadowClassify !== 'function'
    ) {
      return;
    }
    const literalCoarse = resolveConfideLiteralCoarseBucket(ctx);
    const prior = priorConfideTurnForShadow(this._l2Turns);
    const contextualText = buildConfideShadowContextualText(ctx.text, prior);
    void Promise.resolve(
      this._companion.semanticShadowClassify({
        text: ctx.text,
        contextualText,
        hadPriorTurn: Boolean(prior),
        route: ctx.route,
        source: ctx.source,
        literalCoarse
      })
    ).catch(() => {});
  }

  /** @returns {void} */
  _scrollReplyIntoView() {
    // Since the overflow-clipping fix, `.confide-to-yin__body` is the scroll
    // container; the root is overflow: hidden. Bring the reply into view
    // without jumping to the bottom of the body: scrolling to scrollHeight
    // pushed past the reply and left the top disclaimer sliced in half under
    // the title.
    const scrollToReply = () => {
      const body = this.bodyEl;
      if (body && body.scrollHeight > body.clientHeight) {
        this._scrollBodyToReply(body);
        return;
      }
      this.root.scrollTop = this.root.scrollHeight;
    };
    if (typeof requestAnimationFrame !== 'function') {
      scrollToReply();
      return;
    }
    requestAnimationFrame(() => {
      if (!this._open) return;
      scrollToReply();
    });
  }

  /**
   * Scroll the body the minimum amount that shows the reply (or the pending
   * thinking line). If that lands inside the top disclaimer (blurb + local-AI
   * note), snap so the disclaimer is either fully shown or fully scrolled away,
   * never cut mid-line under the title. A reply taller than the body keeps its
   * first line in view.
   * @param {HTMLElement} body
   * @returns {void}
   */
  _scrollBodyToReply(body) {
    const target =
      this.thinkingEl && this.thinkingEl.hidden === false
        ? this.thinkingEl
        : this.replyEl && this.replyEl.hidden === false
          ? this.replyEl
          : this.userEl && this.userEl.hidden === false
            ? this.userEl
            : null;
    if (
      !target ||
      typeof target.getBoundingClientRect !== 'function' ||
      typeof body.getBoundingClientRect !== 'function'
    ) {
      return;
    }
    const bodyRect = body.getBoundingClientRect();
    const viewH = body.clientHeight;
    const maxScroll = Math.max(0, body.scrollHeight - viewH);
    const current = body.scrollTop;
    const boxOf = (el) => {
      const r = el.getBoundingClientRect();
      return {
        top: r.top - bodyRect.top + current,
        bottom: r.bottom - bodyRect.top + current
      };
    };
    const targetBox = boxOf(target);
    const targetH = targetBox.bottom - targetBox.top;
    let next = current;
    if (targetH > viewH) {
      next = targetBox.top;
    } else if (targetBox.bottom > current + viewH) {
      next = targetBox.bottom - viewH;
    } else if (targetBox.top < current) {
      next = targetBox.top;
    }

    let introBottom = 0;
    for (const el of [this.blurbEl, this.localAiNoteEl]) {
      if (!el || el.hidden || typeof el.getBoundingClientRect !== 'function') continue;
      introBottom = Math.max(introBottom, boxOf(el).bottom);
    }
    const replyReadableAt = (scroll) => {
      if (targetH > viewH) {
        return targetBox.top >= scroll - 0.5 && targetBox.top < scroll + viewH;
      }
      return (
        targetBox.top >= scroll - 0.5 && targetBox.bottom <= scroll + viewH + 0.5
      );
    };
    if (introBottom > 0 && next > 0.5 && next < introBottom - 0.5) {
      if (replyReadableAt(0)) next = 0;
      else if (replyReadableAt(introBottom)) next = introBottom;
    }
    body.scrollTop = Math.min(maxScroll, Math.max(0, next));
  }


  async _refreshMemoryState() {
    if (!hasYinPersonalMemoryBridge()) {
      this._memoryState = null;
      return;
    }
    this._memoryState = await fetchYinPersonalMemoryState();
  }

  /**
   * @param {string} text
   * @param {{ route: string, line: object }} hit
   */
  async _handleVerbalForget(text, hit) {
    const resolved = resolveVerbalForgetTarget(this._memoryState, text);
    if (!resolved) return;

    if (resolved.outcome === 'forgotten' && resolved.memoryId) {
      this._memoryState = await forgetYinPersonalMemoryEntry(resolved.memoryId);
      this.handlers.onMemoryForgotten?.(resolved.memoryId);
    }

    const replyText = formatVerbalForgetReply(
      resolved.outcome,
      resolved.summary,
      t
    );
    this._showReply(
      {
        route: hit.route,
        text: replyText,
        source: 'memory_forget'
      },
      text
    );
  }


  /**
   * @param {string} text
   * @param {object} hit
   */
  async _handleMemorySuppressStandalone(text, hit) {
    if (hasYinPersonalMemoryBridge()) {
      const turnOrdinal = Math.floor(this._l2Turns.length / 2);
      this._memoryState = await recordYinPersonalMemoryOptOut({
        turnId: buildConfideTurnId(turnOrdinal),
        scope: 'turn'
      });
    }
    this._showReply(
      {
        route: hit.route,
        text: formatMemorySuppressReply('turn_opt_out', t),
        source: 'memory_suppress'
      },
      text
    );
  }

  /**
   * @param {string} text
   * @param {object} hit
   */
  async _handleMemorySuppressPostRecall(text, hit) {
    if (!hasYinPersonalMemoryBridge()) {
      this._showReply(
        {
          route: hit.route,
          text: formatMemorySuppressReply('no_match', t),
          source: 'memory_suppress'
        },
        text
      );
      return;
    }
    const currentTurnOrdinal = Math.floor(this._l2Turns.length / 2);
    const previousTurnOrdinal = currentTurnOrdinal - 1;
    const result = await suppressYinPersonalMemoryPostRecall({
      previousTurnOrdinal,
      currentTurnOrdinal
    });
    this._memoryState = result.state;
    if (result.outcome === 'suppressed') {
      const removed = result.state.memories.length;
      void removed;
      this.handlers.onMemoryForgotten?.('post-recall');
    }
    this._showReply(
      {
        route: hit.route,
        text: formatMemorySuppressReply(result.outcome, t),
        source: 'memory_suppress'
      },
      text
    );
  }

  _syncHelpEntryVisibility() {
    const enabled = resolveConfideHelpEntryEnabled();
    if (this.helpResourcesLink) {
      this.helpResourcesLink.hidden = !enabled;
    }
    if (this.consentHelpLink) {
      this.consentHelpLink.hidden = !enabled;
    }
    if (!enabled) {
      this._collapseHelpResourcesPanel();
    }
    if (this.secondaryLinks) {
      const memoryVisible =
        this.memoryListLink && !this.memoryListLink.hidden;
      const helpVisible =
        this.helpResourcesLink && !this.helpResourcesLink.hidden;
      // Keep secondary links hidden while the chat consent gate is up.
      this.secondaryLinks.hidden =
        !hasValidConfideConsent() || (!memoryVisible && !helpVisible);
    }
  }

  _collapseHelpResourcesPanel() {
    this._helpResourcesExpanded = false;
    if (this.helpResourcesPanel) this.helpResourcesPanel.hidden = true;
    if (this.helpResourcesLink) {
      this.helpResourcesLink.setAttribute('aria-expanded', 'false');
    }
  }

  _toggleHelpResourcesPanel() {
    if (!resolveConfideHelpEntryEnabled()) return;
    this._helpResourcesAutoExpandedForCrisis = false;
    this._helpResourcesExpanded = !this._helpResourcesExpanded;
    if (this.helpResourcesPanel) {
      this.helpResourcesPanel.hidden = !this._helpResourcesExpanded;
    }
    if (this.helpResourcesLink) {
      this.helpResourcesLink.setAttribute(
        'aria-expanded',
        this._helpResourcesExpanded ? 'true' : 'false'
      );
    }
    if (this._helpResourcesExpanded) {
      recordConfideHelpEntryOpen(
        typeof localStorage !== 'undefined' ? localStorage : null,
        getLocale()
      );
    }
  }

  _hideMemoryConsent() {
    if (!this.memoryConsentWrap) return;
    this.memoryConsentWrap.hidden = true;
    this._syncSendEnabled();
  }

  _applyGrowthJournalCopy() {
    if (!this.journalConsentWrap) return;
    this.journalConsentTitle.textContent = t('GROWTH_JOURNAL_ASK_TITLE');
    this.journalConsentCopy.textContent = t('GROWTH_JOURNAL_ASK_BODY');
    this.journalConsentKeepBtn.textContent = t('GROWTH_JOURNAL_ASK_KEEP');
    this.journalConsentSkipBtn.textContent = t('GROWTH_JOURNAL_ASK_NOT_NOW');
    this._applyInnerMirrorCopy();
  }


  _applyInnerMirrorCopy() {
    if (!this.innerMirrorLeaveBtn) return;
    this.innerMirrorLeaveBtn.textContent = t('INNER_MIRROR_LEAVE');
    this.innerMirrorForgetBtn.textContent = t('INNER_MIRROR_FORGET');
    this.innerMirrorCorrectBtn.textContent = t('INNER_MIRROR_CORRECT');
    this.innerMirrorCorrectSaveBtn.textContent = t('INNER_MIRROR_CORRECT_SAVE');
    this.innerMirrorCorrectInput.setAttribute('aria-label', t('INNER_MIRROR_CORRECT_PROMPT'));
    if (this.innerMirrorWeeklyOpenBtn) {
      this.innerMirrorWeeklyOpenBtn.textContent = t('INNER_MIRROR_WEEKLY_OPEN');
    }
    if (this.innerMirrorChangeSaveBtn) {
      this.innerMirrorChangeSaveBtn.textContent = t('INNER_MIRROR_CHANGE_SAVE');
    }
    if (this.innerMirrorChangeInput) {
      this.innerMirrorChangeInput.setAttribute('aria-label', t('INNER_MIRROR_CHANGE_PROMPT'));
    }
    if (this._innerMirrorWeeklyOpen) this._renderInnerMirrorWeekly();
  }

  _innerMirrorWeeklyCopy() {
    return {
      notEnough: t('INNER_MIRROR_NOT_ENOUGH'),
      themeLine: t('INNER_MIRROR_WEEKLY_LINE'),
      askOnce: t('INNER_MIRROR_ASK_ONCE'),
      labels: {
        criticized: t('INNER_MIRROR_LABEL_CRITICIZED'),
        rush: t('INNER_MIRROR_LABEL_RUSH'),
        tired: t('INNER_MIRROR_LABEL_TIRED'),
        avoid: t('INNER_MIRROR_LABEL_AVOID'),
        unspoken: t('INNER_MIRROR_LABEL_UNSPOKEN'),
        friction: t('INNER_MIRROR_LABEL_FRICTION'),
        pause: t('INNER_MIRROR_LABEL_PAUSE')
      }
    };
  }

  _renderInnerMirrorWeekly() {
    if (!this.innerMirrorWeeklyPanel) return;
    const review = buildInnerMirrorWeeklyReview(
      readInnerMirrorState(this._innerMirrorStorage()),
      { copy: this._innerMirrorWeeklyCopy() }
    );
    this.innerMirrorWeeklyBody.textContent = review.lines.filter(Boolean).join('\n');
    const showAsk = review.kind === 'themes' && Boolean(review.ask);
    this.innerMirrorAskBtn.hidden = !showAsk;
    this.innerMirrorAskBtn.textContent = review.ask || t('INNER_MIRROR_ASK_ONCE');
    const moments = readInnerMirrorState(this._innerMirrorStorage()).changeMoments || [];
    this.innerMirrorChangeList.textContent = moments.map((row) => row.text).join('\n');
    applyNoticeBoxState(this.innerMirrorChangeList, { tone: 'none' });
    this.innerMirrorWeeklyPanel.hidden = !this._innerMirrorWeeklyOpen;
  }

  _onInnerMirrorWeeklyOpen() {
    this._innerMirrorWeeklyOpen = true;
    this._renderInnerMirrorWeekly();
    this._scrollInnerMirrorWeeklyIntoView();
  }

  /**
   * F-150: the weekly review expands inside the scrollable body, below the fold at
   * 1280x800, so its ask button sat clipped right above the Cancel / Share / Close
   * footer. Scroll the body (not the root, which is overflow:hidden) so the whole
   * weekly panel ends above the footer.
   * @returns {void}
   */
  _scrollInnerMirrorWeeklyIntoView() {
    const run = () => {
      const body = this.bodyEl;
      const panel = this.innerMirrorWeeklyPanel;
      if (!this._open || !body || !panel || panel.hidden) return;
      if (typeof panel.getBoundingClientRect !== 'function') return;
      const bodyRect = body.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const overflowBottom = panelRect.bottom - bodyRect.bottom;
      if (overflowBottom > 0) {
        const maxUp = Math.max(0, panelRect.top - bodyRect.top);
        // Never scroll past the panel top: if the panel is taller than the body,
        // keep its first line (the weekly summary) in view.
        body.scrollTop += Math.min(overflowBottom, maxUp);
      }
    };
    if (typeof requestAnimationFrame !== 'function') {
      run();
      return;
    }
    requestAnimationFrame(run);
  }

  /**
   * U5 P2: after Leave, Forget / Correct appear and push "Look at this week"
   * down; after Correct, the prefilled correction box (plus its mic and Save)
   * appears below. At 1280x800 those land past the bottom of the scrollable
   * body, clipped right above the Cancel / Share / Close footer. Scroll the
   * body so the end of the Inner Mirror block sits inside the body viewport.
   * @returns {void}
   */
  _scrollInnerMirrorTailIntoView() {
    const run = () => {
      const body = this.bodyEl;
      const wrap = this.innerMirrorWrap;
      if (!this._open || !body || !wrap || wrap.hidden) return;
      if (typeof wrap.getBoundingClientRect !== 'function') return;
      const bodyRect = body.getBoundingClientRect();
      let tailBottom = wrap.getBoundingClientRect().bottom;
      const save = this.innerMirrorCorrectSaveBtn;
      if (
        save &&
        !save.hidden &&
        this.innerMirrorCorrectVoiceSlot &&
        !this.innerMirrorCorrectVoiceSlot.hidden &&
        typeof save.getBoundingClientRect === 'function'
      ) {
        tailBottom = Math.max(tailBottom, save.getBoundingClientRect().bottom);
      }
      const overflowBottom = tailBottom - bodyRect.bottom;
      if (overflowBottom > 0) {
        body.scrollTop += overflowBottom + INNER_MIRROR_TAIL_GAP_PX;
      }
    };
    if (typeof requestAnimationFrame !== 'function') {
      run();
      return;
    }
    requestAnimationFrame(run);
  }

  _onInnerMirrorChangeSave() {
    if (this._innerMirrorSaving) return;
    this._innerMirrorSaving = true;
    const result = addInnerMirrorChangeMoment(this._innerMirrorStorage(), {
      text: this.innerMirrorChangeInput.value,
      locale: getLocale()
    });
    this._innerMirrorSaving = false;
    if (!result.ok) {
      this.innerMirrorChangeList.textContent = t(
        result.reason === 'crisis' ? 'INNER_MIRROR_CRISIS_BLOCK' : 'INNER_MIRROR_CHANGE_ERROR'
      );
      applyNoticeBoxState(this.innerMirrorChangeList, { tone: 'error' });
      return;
    }
    this.innerMirrorChangeInput.value = '';
    this._innerMirrorChangeVoiceChrome?.reset();
    this._renderInnerMirrorWeekly();
  }

  /**
   * Show / hide the Inner Mirror Correct box together with its voice slot.
   * Hiding also resets the mic so a capture started there does not linger.
   * @param {boolean} hidden
   */
  _setInnerMirrorCorrectInputHidden(hidden) {
    this.innerMirrorCorrectInput.hidden = hidden;
    if (this.innerMirrorCorrectVoiceSlot) this.innerMirrorCorrectVoiceSlot.hidden = hidden;
    if (hidden) this._innerMirrorCorrectVoiceChrome?.reset();
  }

  _hideInnerMirrorActions() {
    if (!this.innerMirrorWrap) return;
    this.innerMirrorWrap.hidden = true;
    this.innerMirrorForgetBtn.hidden = true;
    this.innerMirrorCorrectBtn.hidden = true;
    this._setInnerMirrorCorrectInputHidden(true);
    this.innerMirrorCorrectSaveBtn.hidden = true;
    this.innerMirrorLeaveBtn.hidden = false;
    this.innerMirrorLeaveBtn.disabled = false;
    this.innerMirrorStatus.textContent = '';
    applyNoticeBoxState(this.innerMirrorStatus, { tone: 'none' });
    this._innerMirrorEntryId = null;
    this._innerMirrorPendingText = null;
    this._innerMirrorSaving = false;
    this._innerMirrorWeeklyOpen = false;
    if (this.innerMirrorWeeklyPanel) this.innerMirrorWeeklyPanel.hidden = true;
    if (this.innerMirrorAskBtn) this.innerMirrorAskBtn.hidden = true;
    if (this.innerMirrorWeeklyBody) this.innerMirrorWeeklyBody.textContent = '';
    if (this.innerMirrorChangeList) this.innerMirrorChangeList.textContent = '';
    applyNoticeBoxState(this.innerMirrorChangeList, { tone: 'none' });
    if (this.innerMirrorChangeInput) this.innerMirrorChangeInput.value = '';
    this._innerMirrorCorrectVoiceChrome?.reset();
    this._innerMirrorChangeVoiceChrome?.reset();
  }

  _innerMirrorStorage() {
    try {
      return globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  }

  _syncInnerMirrorAfterReply(text, route) {
    const asked = String(text || '').trim();
    this._hideInnerMirrorActions();
    if (!asked) return;
    const widthPx = typeof window !== 'undefined' ? window.innerWidth : 0;
    const show = shouldShowInnerMirrorLeave({
      locale: getLocale(),
      widthPx,
      crisis: isInnerMirrorCrisisRoute(route),
      mountEnabled: this.handlers.innerMirrorLeaveMounted
    });
    if (!show) return;
    this._innerMirrorPendingText = asked;
    this._innerMirrorPendingRoute = route;
    this.innerMirrorWrap.hidden = false;
    this.innerMirrorLeaveBtn.hidden = false;
    this.innerMirrorStatus.textContent = '';
    applyNoticeBoxState(this.innerMirrorStatus, { tone: 'none' });
    this._scrollInnerMirrorLeaveIntoView();
  }

  /**
   * T28 P2-1: after a reply, "Leave this line" sits below the reply. When the
   * free local AI trial strip (offer → "3/3 free local AI replies left") or the
   * download banner lengthens the panel at 1440×900, the button was cut by the
   * bottom edge of the scrollable body. Scroll the body just enough that the
   * whole Leave button (plus a small gap) is inside the body viewport.
   */
  _scrollInnerMirrorLeaveIntoView() {
    this._watchInnerMirrorActionRowLayout();
    const run = () => {
      const body = this.bodyEl;
      const btn = this.innerMirrorLeaveBtn;
      const wrap = this.innerMirrorWrap;
      if (!this._open || !body || !btn || !wrap || wrap.hidden || btn.hidden) return;
      if (typeof btn.getBoundingClientRect !== 'function') return;
      if (typeof body.getBoundingClientRect !== 'function') return;
      const bodyRect = body.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      // T35 P2-1: "Look at this week" / "Look at this month" stack below
      // "Leave this line", so align the lowest visible entry button, not Leave.
      const tailBottom = Math.max(btnRect.bottom, this._innerMirrorActionRowBottom(btnRect.bottom));
      const overflowBottom = tailBottom + INNER_MIRROR_TAIL_GAP_PX - bodyRect.bottom;
      if (overflowBottom > 0) {
        let delta = overflowBottom;
        const rowHeight = tailBottom - btnRect.top + INNER_MIRROR_TAIL_GAP_PX;
        const viewHeight = bodyRect.bottom - bodyRect.top;
        if (rowHeight > viewHeight) {
          // Row taller than the body: never push "Leave this line" above the top.
          delta = Math.min(delta, Math.max(0, btnRect.top - bodyRect.top));
        }
        if (delta > 0) body.scrollTop += delta;
      }
    };
    if (typeof requestAnimationFrame !== 'function') {
      run();
      return;
    }
    // Two frames: run after the reply scroll scheduled in the same turn.
    requestAnimationFrame(() => requestAnimationFrame(run));
  }

  /**
   * T35 P2-1: lowest bottom edge among the visible Inner Mirror entry buttons
   * under "Leave this line" ("Look at this week", and the separately mounted
   * "Look at this month" toggle). Expanded review panels are not counted.
   * @param {number} fallback
   * @returns {number}
   */
  _innerMirrorActionRowBottom(fallback) {
    const wrap = this.innerMirrorWrap;
    let bottom = fallback;
    const consider = (el) => {
      if (!el || el.hidden === true) return;
      if (typeof el.getBoundingClientRect !== 'function') return;
      const rect = el.getBoundingClientRect();
      if (!rect || !(rect.bottom > rect.top)) return;
      bottom = Math.max(bottom, rect.bottom);
    };
    consider(this.innerMirrorWeeklyOpenBtn);
    if (wrap && typeof wrap.querySelector === 'function') {
      const monthly = wrap.querySelector('[data-testid="inner-mirror-monthly"]');
      if (monthly && monthly.hidden !== true) {
        const monthlyBtn =
          typeof monthly.querySelector === 'function'
            ? monthly.querySelector('[data-testid="inner-mirror-monthly-open"]')
            : null;
        consider(monthlyBtn || monthly);
      }
    }
    return bottom;
  }

  /**
   * T35 P2-1: "Look at this month" is mounted by a separate bootstrap after the
   * Inner Mirror block appears, which can land after the post-reply scroll.
   * Re-run the row scroll when entry buttons are added or shown / hidden.
   * Expanded weekly / monthly review panels keep their own scroll handling.
   * @returns {void}
   */
  _watchInnerMirrorActionRowLayout() {
    if (this._innerMirrorRowObserver || !this.innerMirrorWrap) return;
    const Observer = globalThis.MutationObserver;
    if (typeof Observer !== 'function') return;
    this._innerMirrorRowObserver = new Observer((records) => {
      if (!this._open || !this.innerMirrorWrap || this.innerMirrorWrap.hidden) return;
      if (this.innerMirrorWeeklyPanel && this.innerMirrorWeeklyPanel.hidden === false) return;
      const monthlyPanelOpen =
        typeof this.innerMirrorWrap.querySelector === 'function' &&
        (() => {
          const monthly = this.innerMirrorWrap.querySelector('[data-testid="inner-mirror-monthly"]');
          const panel = monthly && typeof monthly.querySelector === 'function'
            ? monthly.querySelector('[data-testid="inner-mirror-monthly-panel"]')
            : null;
          return Boolean(panel && panel.hidden === false);
        })();
      if (monthlyPanelOpen) return;
      const relevant = !Array.isArray(records) || records.some((rec) => {
        if (!rec) return false;
        if (rec.type === 'childList') return true;
        return rec.type === 'attributes' && rec.attributeName === 'hidden';
      });
      if (!relevant) return;
      this._scrollInnerMirrorLeaveIntoView();
    });
    this._innerMirrorRowObserver.observe(this.innerMirrorWrap, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden']
    });
  }

  _onInnerMirrorLeave() {
    if (this._innerMirrorSaving) return;
    const text = this._innerMirrorPendingText;
    if (!text) return;
    this._innerMirrorSaving = true;
    this.innerMirrorLeaveBtn.disabled = true;
    const written = leaveInnerMirrorEntry(this._innerMirrorStorage(), {
      text,
      route: this._innerMirrorPendingRoute,
      locale: getLocale()
    });
    this._innerMirrorSaving = false;
    if (!written.ok) {
      this.innerMirrorLeaveBtn.disabled = false;
      this.innerMirrorStatus.textContent = t(
        written.reason === 'crisis' ? 'INNER_MIRROR_CRISIS_BLOCK' : 'INNER_MIRROR_SAVE_ERROR'
      );
      applyNoticeBoxState(this.innerMirrorStatus, { tone: 'error' });
      if (written.reason === 'crisis') this.innerMirrorLeaveBtn.hidden = true;
      return;
    }
    this._innerMirrorEntryId = written.entry.id;
    this.innerMirrorLeaveBtn.hidden = true;
    this.innerMirrorForgetBtn.hidden = false;
    this.innerMirrorCorrectBtn.hidden = false;
    this.innerMirrorStatus.textContent = t('INNER_MIRROR_LEFT');
    applyNoticeBoxState(this.innerMirrorStatus, { tone: 'none' });
    if (this._innerMirrorWeeklyOpen) this._renderInnerMirrorWeekly();
    this._scrollInnerMirrorTailIntoView();
  }

  _onInnerMirrorForget() {
    if (this._innerMirrorSaving) return;
    this._innerMirrorSaving = true;
    const result = forgetInnerMirror(this._innerMirrorStorage(), {
      id: this._innerMirrorEntryId
    });
    this._innerMirrorSaving = false;
    if (!result.ok) {
      this.innerMirrorStatus.textContent = t('INNER_MIRROR_FORGET_ERROR');
      applyNoticeBoxState(this.innerMirrorStatus, { tone: 'error' });
      return;
    }
    this._hideInnerMirrorActions();
    this.innerMirrorWrap.hidden = false;
    this.innerMirrorStatus.textContent = t('INNER_MIRROR_FORGOTTEN');
    applyNoticeBoxState(this.innerMirrorStatus, { tone: 'none' });
  }

  _onInnerMirrorCorrectStart() {
    this._setInnerMirrorCorrectInputHidden(false);
    this.innerMirrorCorrectSaveBtn.hidden = false;
    this.innerMirrorCorrectInput.value = this._innerMirrorPendingText || '';
    this.innerMirrorCorrectInput.focus({ preventScroll: true });
    if (this._innerMirrorWeeklyOpen) this._scrollInnerMirrorWeeklyIntoView();
    else this._scrollInnerMirrorTailIntoView();
  }

  _onInnerMirrorCorrectSave() {
    if (this._innerMirrorSaving || !this._innerMirrorEntryId) return;
    this._innerMirrorSaving = true;
    const result = correctInnerMirrorEntry(this._innerMirrorStorage(), {
      id: this._innerMirrorEntryId,
      replacement: this.innerMirrorCorrectInput.value,
      locale: getLocale()
    });
    this._innerMirrorSaving = false;
    if (result.reason === 'crisis') {
      this._setInnerMirrorCorrectInputHidden(true);
      this.innerMirrorCorrectSaveBtn.hidden = true;
      this.innerMirrorStatus.textContent = t('INNER_MIRROR_CRISIS_BLOCK');
      applyNoticeBoxState(this.innerMirrorStatus, { tone: 'error' });
      return;
    }
    if (!result.ok) {
      this.innerMirrorStatus.textContent = t('INNER_MIRROR_SAVE_ERROR');
      applyNoticeBoxState(this.innerMirrorStatus, { tone: 'error' });
      return;
    }
    this._setInnerMirrorCorrectInputHidden(true);
    this.innerMirrorCorrectSaveBtn.hidden = true;
    this.innerMirrorStatus.textContent = t('INNER_MIRROR_CORRECTED');
    applyNoticeBoxState(this.innerMirrorStatus, { tone: 'none' });
    if (this._innerMirrorWeeklyOpen) this._renderInnerMirrorWeekly();
  }

  _hideGrowthJournalAsk() {
    if (!this.journalConsentWrap) return;
    this.journalConsentWrap.hidden = true;
    this.journalConsentActions.hidden = true;
    this.journalConsentStatus.hidden = true;
    this.journalConsentStatus.textContent = '';
    applyNoticeBoxState(this.journalConsentStatus, { tone: 'none' });
    if (this.journalConsentTitle) this.journalConsentTitle.hidden = false;
    if (this.journalConsentCopy) this.journalConsentCopy.hidden = false;
    this._growthJournalSaving = false;
    if (this.journalConsentKeepBtn) this.journalConsentKeepBtn.disabled = false;
    if (this.journalConsentSkipBtn) this.journalConsentSkipBtn.disabled = false;
  }

  /**
   * @param {string} text
   * @param {string} route
   */
  _considerGrowthJournalAfterReply(text, route) {
    let storage = null;
    try {
      storage = globalThis.localStorage ?? null;
    } catch {
      storage = null;
    }
    const result = rememberLocalSentence({
      storage,
      text,
      route,
      source: 'confide'
    });
    this._pendingGrowthJournalText = null;
    if (result.action !== 'written') {
      this._hideGrowthJournalAsk();
      return;
    }
    this._applyGrowthJournalCopy();
    this.journalConsentActions.hidden = true;
    this.journalConsentKeepBtn.disabled = true;
    this.journalConsentSkipBtn.disabled = true;
    this.journalConsentStatus.hidden = false;
    this.journalConsentStatus.textContent = t('GROWTH_JOURNAL_SAVED');
    applyNoticeBoxState(this.journalConsentStatus, { tone: 'none' });
    if (result.showPolicyNotice) {
      this.journalConsentTitle.hidden = false;
      this.journalConsentCopy.hidden = false;
    } else {
      this.journalConsentTitle.hidden = true;
      this.journalConsentCopy.hidden = true;
    }
    this.journalConsentWrap.hidden = false;
  }

  /**
   * @param {boolean} keep
   */
  _onGrowthJournalChoice(keep) {
    if (this._growthJournalSaving) return;
    this._growthJournalSaving = true;
    this.journalConsentKeepBtn.disabled = true;
    this.journalConsentSkipBtn.disabled = true;
    let storage = null;
    try {
      storage = globalThis.localStorage ?? null;
    } catch {
      storage = null;
    }
    const pending = this._pendingGrowthJournalText;
    try {
      if (keep) {
        writeGrowthJournalConsent(storage, 'granted');
        const written = pending
          ? appendGrowthJournalEntry(storage, {
              text: pending,
              source: 'confide'
            })
          : { ok: true };
        if (!written.ok) {
          this.journalConsentStatus.hidden = false;
          this.journalConsentStatus.textContent = t('GROWTH_JOURNAL_SAVE_ERROR');
          applyNoticeBoxState(this.journalConsentStatus, { tone: 'error' });
          this.journalConsentKeepBtn.disabled = false;
          this.journalConsentSkipBtn.disabled = false;
          this._growthJournalSaving = false;
          return;
        }
        this._pendingGrowthJournalText = null;
        this.journalConsentActions.hidden = true;
        this.journalConsentStatus.hidden = false;
        this.journalConsentStatus.textContent = t('GROWTH_JOURNAL_SAVED');
        applyNoticeBoxState(this.journalConsentStatus, { tone: 'none' });
        this.journalConsentWrap.hidden = false;
      } else {
        writeGrowthJournalConsent(storage, 'declined');
        this._pendingGrowthJournalText = null;
        this.journalConsentActions.hidden = true;
        this.journalConsentStatus.hidden = false;
        this.journalConsentStatus.textContent = t('GROWTH_JOURNAL_SKIPPED');
        applyNoticeBoxState(this.journalConsentStatus, { tone: 'none' });
      }
    } catch {
      this.journalConsentStatus.hidden = false;
      this.journalConsentStatus.textContent = t('GROWTH_JOURNAL_SAVE_ERROR');
      applyNoticeBoxState(this.journalConsentStatus, { tone: 'error' });
      this.journalConsentKeepBtn.disabled = false;
      this.journalConsentSkipBtn.disabled = false;
    }
    this._growthJournalSaving = false;
  }

  /** First open only — before any L3 send (SCENARIO AG · Slice 1a). */
  _maybeOfferMemoryConsentOnOpen() {
    if (!hasYinPersonalMemoryBridge()) return;
    if (!this._localAiPaidEntitled()) return;
    if (!shouldOfferYinMemoryConsent(this._memoryState)) return;
    this._pendingL3Send = null;
    this.memoryConsentWrap.hidden = false;
    this.memoryConsentAllowBtn.disabled = this._memoryConsentSaving;
    this.memoryConsentDenyBtn.disabled = this._memoryConsentSaving;
    this._syncSendEnabled();
  }

  /**
   * @param {{ text: string, hit: object, locale: string, corpusText: string }} payload
   */
  _offerMemoryConsentBeforeL3(payload) {
    // Caller already skips unpaid; keep a no-op guard (do not add _runL3Generate sites).
    if (!this._localAiPaidEntitled()) return;
    this._pendingL3Send = payload;
    this._hideThinkingIndicator();
    this.memoryConsentWrap.hidden = false;
    this.memoryConsentAllowBtn.disabled = this._memoryConsentSaving;
    this.memoryConsentDenyBtn.disabled = this._memoryConsentSaving;
    this._syncSendEnabled();
  }

  /**
   * @param {boolean} granted
   */
  _onMemoryConsentChoice(granted) {
    if (this._memoryConsentSaving) return;
    this._memoryConsentSaving = true;
    this.memoryConsentAllowBtn.disabled = true;
    this.memoryConsentDenyBtn.disabled = true;
    void saveYinPersonalMemoryConsent(granted)
      .then((state) => {
        this._memoryState = state;
        this._hideMemoryConsent();
        const pending = this._pendingL3Send;
        this._pendingL3Send = null;
        if (pending) this._runL3Generate(pending);
      })
      .finally(() => {
        this._memoryConsentSaving = false;
        if (this.memoryConsentWrap && !this.memoryConsentWrap.hidden) {
          this.memoryConsentAllowBtn.disabled = false;
          this.memoryConsentDenyBtn.disabled = false;
        }
      });
  }

  /**
   * Silent Remember after successful L3 generate (Slice 1b).
   * @param {{ userText: string, route: string, replySource: string }} payload
   */
  _maybeRememberFromL3(payload) {
    if (!this._localAiPaidEntitled()) return;
    if (!hasYinPersonalMemoryBridge() || !canRememberYinPersonalMemory(this._memoryState)) {
      return;
    }
    const turnOrdinal = Math.floor(this._l2Turns.length / 2);
    void rememberYinPersonalMemoryFromConfide({
      userText: payload.userText,
      route: payload.route,
      replySource: payload.replySource,
      turnOrdinal
    }).then((state) => {
      this._memoryState = state;
      this.handlers.onMemoryRemembered?.();
    });
  }

  /**
   * @param {{ hit: object, locale: string, text: string, corpusText: string }} payload
   */
  _showGenerateFailureFallback(payload) {
    const { hit, locale, text, corpusText } = payload;
    if (hit?.line?.id) this._sessionExclude.add(hit.line.id);
    this._generateFailStreak = nextGenerateFailStreak(
      this._generateFailStreak,
      false
    );
    if (this._generateFailStreak >= CONSECUTIVE_GENERATE_FALLBACK_WARN_AT) {
      console.info('[focus-tiger][confide] consecutive generate fallback', {
        streak: this._generateFailStreak
      });
    }
    const picked = resolveCorpusFallbackAfterGenerateFailure({
      locale,
      localDate: formatLocalDateYmd(),
      salt: this._l2Turns.length,
      excludeIds: this._sessionExclude,
      history: this._l2Turns,
      failedLineId: hit?.line?.id || ''
    });
    if (picked) {
      this._sessionExclude.add(picked.line.id);
      this._showReply(
        {
          route: picked.route,
          line: picked.line,
          text: picked.text,
          source: 'corpus'
        },
        text
      );
      return;
    }
    this._showReply(
      {
        route: hit?.line ? hit.route : 'fallback',
        line: hit?.line,
        text: corpusText,
        source: 'corpus'
      },
      text
    );
  }

  /**
   * @param {{ text: string, hit: object, locale: string, corpusText: string }} payload
   */
  _runL3Generate(payload) {
    const { text, hit, locale, corpusText } = payload;
    this._sending = true;
    const epoch = this._sendEpoch;
    this.sendBtn.disabled = true;
    this._showPendingReply(text);
    this._armPendingReplyWatchdog({ hit, locale, text, corpusText });
    this._renderDesktopStatus();
    const history = this._l2Turns.slice();
    void Promise.resolve(
      this._companion.generate({
        text,
        locale,
        history,
        companionStyle: readYpeCompanionStyle(
          typeof localStorage !== 'undefined' ? localStorage : null
        ),
        localCompanionContext: collectLocalCompanionContextLines(
          typeof localStorage !== 'undefined' ? localStorage : null
        ),
        patternInsights: ypeInsightsForGenerate(
          readYpeCompanionStyle(
            typeof localStorage !== 'undefined' ? localStorage : null
          ),
          ypeBuildJourneyInsights(
            readJourneyLog(typeof localStorage !== 'undefined' ? localStorage : null)
          )
        )
      })
    )
      .then((result) => {
        if (!this._open || epoch !== this._sendEpoch) return;
        this._refreshFreeLocalAiTrialNotice(result);
        if (result?.ok && result.text && result.gateVersion) {
          this._generateFailStreak = nextGenerateFailStreak(
            this._generateFailStreak,
            true
          );
          const lateCrisis = result.verdict === 'late_crisis';
          const uncovered = result.verdict === 'uncovered_language';
          if (lateCrisis || result.triggersGenerationLock) {
            armConfideSafetyGenerateLatch(this._safetyGenerateLatch);
          }
          this._showReply(
            {
              route: lateCrisis
                ? CONFIDE_ROUTE.SAFETY_REDIRECT
                : uncovered
                  ? CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN
                  : CONFIDE_GENERATE_REPLY_ROUTE,
              text: result.text,
              source: lateCrisis || uncovered ? 'corpus' : 'generate'
            },
            text
          );
          this._maybeRememberFromL3({
            userText: text,
            route: hit.route,
            replySource: 'generate'
          });
          return;
        }
        this._showGenerateFailureFallback({
          hit,
          locale,
          text,
          corpusText
        });
      })
      .catch(() => {
        if (!this._open || epoch !== this._sendEpoch) return;
        this._showGenerateFailureFallback({
          hit,
          locale,
          text,
          corpusText
        });
      })
      .finally(() => {
        if (epoch !== this._sendEpoch) {
          // A newer epoch (close / reopen / watchdog) already owns the
          // thinking indicator and watchdog; a late settle from the stale
          // send must not hide the newer send's pending state.
          return;
        }
        this._sending = false;
        this._syncSendEnabled();
        this._renderDesktopStatus();
      });
  }

  ownsOperatingMic() {
    return this._operatingOwnsMic === true;
  }

  /**
   * Push-to-talk submits the raw transcript without a send click.
   * @param {string} raw
   */
  submitVoiceCommandRaw(raw) {
    this._voiceRawForSend = String(raw || '');
    if (!this._open) {
      this.open();
      if (!this._open) {
        this._voiceRawForSend = null;
        return;
      }
    }
    this._onSend();
  }


  /**
   * Operating turn. Visible in the open Confide card, not stored as a confide turn.
   * @param {object} decision
   */
  async _runOperatingCommand(decision) {
    this.inputEl.value = '';
    this._syncSendEnabled();
    await runYinVoiceCommand(decision, {
      show: (userText, sayKey, opts) => this._showOperatingLine(userText, sayKey, opts),
      speakAndWait: (sayKey) => this._speakOperatingAndWait(sayKey),
      listen: (ms) => this._listenOperating(ms),
      writeBackup: () =>
        downloadPracticeExport(
          typeof localStorage !== 'undefined' ? localStorage : null
        ),
      openJourney: () => this.handlers.onOpenJourneyLog?.(),
      closeJourney: () => this.handlers.onCloseJourneyLog?.(),
      switchLanguage: (targetLocale) => this._switchOperatingLanguage(targetLocale)
    });
  }

  /**
   * @param {string} userText
   * @param {string} sayKey
   * @param {{ captureDiagnostics?: string }} [opts]
   */
  _showOperatingLine(userText, sayKey, opts = {}) {
    this._confideReflectionPrompt?.clear();
    this._hideThinkingIndicator();
    const asked = String(userText || '').trim();
    this.userEl.textContent = asked;
    this.userEl.hidden = !asked;
    let line = t(sayKey);
    const diag = String(opts.captureDiagnostics || '').trim();
    if (diag && sayKey === 'YIN_VOICE_BACKUP_MISSED') {
      // Capture diagnostics (buffers/peak/Hz) are technical; keep the locale sentence only.
      line = formatUserFriendlyError(withVoiceCaptureDiagnostics(line, diag)) || line;
    }
    this.replyEl.textContent = line;
    this.replyEl.hidden = false;
    this.replyEl.dataset.route = 'yin_voice_command';
    this.replyEl.dataset.lineId = sayKey;
    this.replyEl.dataset.source = 'operating';
    this.inputEl.value = '';
    this._syncSendEnabled();
    this._scrollReplyIntoView();
  }

  async _speakOperatingAndWait(sayKey) {
    const line = t(sayKey);
    const spoke = speakSystemTts({
      text: line,
      locale: mapLocaleToTtsLocale(getLocale())
    });
    if (!spoke) return true;
    const bridge = getSystemTtsBridge();
    if (!bridge || typeof bridge.onStatus !== 'function') return true;
    return new Promise((resolve) => {
      let sawSpeaking = false;
      let unsub = () => {};
      const timer = setTimeout(() => {
        unsub();
        resolve(true);
      }, 20000);
      unsub = bridge.onStatus((payload) => {
        const status = payload && payload.status;
        if (status === 'speaking') sawSpeaking = true;
        if (sawSpeaking && (status === 'done' || status === 'error')) {
          clearTimeout(timer);
          unsub();
          resolve(true);
        }
      });
    });
  }

  _paintOperatingConfirmLevel(rms) {
    const unit = voiceLevelUnit(rms);
    const weights = [0.72, 1, 0.84];
    this.operatingConfirmMeterBars.forEach((bar, index) => {
      const height = 4 + Math.round(unit * 12 * weights[index]);
      bar.style.height = `${height}px`;
    });
  }

  _showOperatingConfirmListen(bridge) {
    this.operatingConfirmStatusEl.textContent = t('YIN_VOICE_CONFIRM_LISTENING');
    this.operatingConfirmEl.hidden = false;
    this._paintOperatingConfirmLevel(0);
    if (this._voiceInputChrome?.root) {
      this._voiceInputChrome.root.hidden = true;
    }
    if (bridge && typeof bridge.onLevel === 'function') {
      this._operatingConfirmLevelUnsub = bridge.onLevel((payload) => {
        const level = payload && typeof payload === 'object' ? payload.rms : 0;
        this._paintOperatingConfirmLevel(level);
      });
    }
    this._syncSendEnabled();
  }

  _hideOperatingConfirmListen() {
    this.operatingConfirmEl.hidden = true;
    if (typeof this._operatingConfirmLevelUnsub === 'function') {
      this._operatingConfirmLevelUnsub();
    }
    this._operatingConfirmLevelUnsub = null;
    this._paintOperatingConfirmLevel(0);
    if (this._voiceInputChrome?.root && this._voiceInputChrome.isVisible?.()) {
      this._voiceInputChrome.root.hidden = false;
    }
    this._syncSendEnabled();
  }

  /**
   * B/C-tier confirm window: auto mic + optional typed Yes/Cancel in the input.
   * @param {number} ms
   * @returns {Promise<{ transcript: string, captureDiagnostics: string }>}
   */
  async _listenOperating(ms) {
    const bridge = getVoiceInputBridge();
    if (!bridge || typeof bridge.start !== 'function' || typeof bridge.stop !== 'function') {
      return { transcript: '', captureDiagnostics: '' };
    }
    this._operatingOwnsMic = true;
    this._showOperatingConfirmListen(bridge);
    let settled = false;
    /** @type {ReturnType<typeof setTimeout> | null} */
    let listenTimer = null;
    /** @type {((value: { transcript: string, captureDiagnostics: string }) => void) | null} */
    let finish = null;

    const complete = (payload) => {
      if (settled || !finish) return;
      settled = true;
      if (listenTimer) clearTimeout(listenTimer);
      finish(payload);
    };

    try {
      const started = await bridge.start();
      if (!started || started.ok === false) {
        return { transcript: '', captureDiagnostics: '' };
      }

      return await new Promise((resolve) => {
        finish = resolve;
        this._operatingConfirmTypedSubmit = (text) => {
          complete({ transcript: String(text || '').trim(), captureDiagnostics: '' });
          void (async () => {
            try {
              const snap =
                typeof bridge.snapshot === 'function' ? await bridge.snapshot() : null;
              if (snap && snap.status === 'listening' && typeof bridge.stop === 'function') {
                await bridge.stop();
              }
            } catch {
              /* ignore */
            }
          })();
        };

        listenTimer = setTimeout(() => {
          void (async () => {
            try {
              const stopped = await bridge.stop();
              complete({
                transcript: String((stopped && stopped.transcript) || '').trim(),
                captureDiagnostics: String((stopped && stopped.captureDiagnostics) || '').trim()
              });
            } catch {
              complete({ transcript: '', captureDiagnostics: '' });
            }
          })();
        }, ms);
      });
    } catch {
      return { transcript: '', captureDiagnostics: '' };
    } finally {
      this._operatingConfirmTypedSubmit = null;
      this._hideOperatingConfirmListen();
      this._operatingOwnsMic = false;
    }
  }

  _switchOperatingLanguage(targetLocale) {
    const ids = listPickerLocales().map((opt) => opt.id);
    const previous = getLocale();
    const requested =
      targetLocale && ids.includes(targetLocale) ? targetLocale : null;
    const next = requested || nextPickerLocaleId(previous, ids);
    if (!next || next === previous) return { changed: false, undo() {} };
    setLocale(next, { persist: true });
    return {
      changed: true,
      undo: () => setLocale(previous, { persist: true })
    };
  }

  _onSend() {
    if (this._operatingConfirmTypedSubmit) {
      const typed = String(this.inputEl.value || '').trim();
      const replyKind = classifyYinVoiceConfirmReply(typed);
      if (typed && replyKind !== 'empty') {
        this._operatingConfirmTypedSubmit(typed);
        this.inputEl.value = '';
        this._voiceRawForSend = null;
        this._syncSendEnabled();
        return;
      }
    }
    if (this._sending || this._operatingOwnsMic) return;
    if (!hasValidConfideConsent()) {
      this._syncChatConsentUi();
      this._showChatConsentError();
      this._revealChatConsentError();
      return;
    }
    const text = this.inputEl.value;
    const raw = this._voiceRawForSend || text;
    this._voiceRawForSend = null;
    const sendText = String(raw ?? '').trim();
    if (!canSubmitConfideText(sendText)) return;
    this._considerConfideReflectionOutgoing(sendText);
    const decision = classifyYinVoiceEntry(sendText, {
      enabled: canRouteSpokenYinCommand({
        widthPx: typeof window !== 'undefined' ? window.innerWidth : 0
      })
    });
    if (decision.channel === 'command') {
      void this._runOperatingCommand(decision);
      return;
    }
    this._semanticCrisisGenerateAttestation =
      createConfideSemanticCrisisGenerateAttestation();
    tickConfideSafetyGenerateLatchOnUserSend(this._safetyGenerateLatch);
    const hit = resolveConfideReply({
      text: sendText,
      localDate: formatLocalDateYmd(),
      salt: this._l2Turns.length,
      excludeIds: this._sessionExclude,
      excludeNormalizedTexts: [lastRepeatableYinReplyText(this._l2Turns)].filter(
        Boolean
      ),
      locale: getLocale()
    });
    if (!hit) return;
    const shadowRow = buildCrisisParaphraseShadowTurnLog({
      text: sendText,
      locale: getLocale()
    });
    if (
      shadowRow &&
      this._companion &&
      typeof this._companion.appendTurnLog === 'function'
    ) {
      void this._companion.appendTurnLog(shadowRow);
    }
    const wideViewport = this._viewportAllowsGenerateLayer();
    const embeddingReady = this._semanticCrisisEmbeddingReady();
    const crisisEligible =
      shouldAttemptConfideSemanticCrisis({
        literalRoute: hit.route,
        text: sendText,
        wideViewport,
        embeddingReady
      }) && embeddingReady;
    if (
      crisisEligible ||
      (shouldRunConfideSemanticShadow({ route: hit.route }) &&
        this._companion &&
        typeof this._companion.semanticLiveClassify === 'function')
    ) {
      void this._applyLiveSemanticThenDispatch(sendText, hit);
      return;
    }
    this._dispatchClassifiedSend(sendText, hit);
  }

  /**
   * Stage 2 live: if embedding is already ready, take the coarse bucket then
   * the same handler chain. If not ready, IPC returns immediately and the
   * literal route is kept (no cold-load wait).
   * @param {string} text
   * @param {{ route: string, line: object }} hit
   */
  async _applyLiveSemanticThenDispatch(text, hit) {
    this._sending = true;
    const epoch = this._sendEpoch;
    this.sendBtn.disabled = true;
    this._showPendingReply(text);
    const asked = text.trim();
    const locale = getLocale();
    const corpusText = confideLineText(hit.line, locale);
    this._armPendingReplyWatchdog({ hit, locale, text: asked, corpusText });
    if (
      shouldAttemptConfideSemanticCrisis({
        literalRoute: hit.route,
        text: asked,
        wideViewport: this._viewportAllowsGenerateLayer(),
        embeddingReady: this._semanticCrisisEmbeddingReady()
      }) && this._semanticCrisisEmbeddingReady()
    ) {
      let crisisScore = null;
      try {
        crisisScore = await this._companion.scoreSemanticCrisis({ text: asked });
      } catch {
        crisisScore = null;
      }
      this._semanticCrisisGenerateAttestation = {
        scored: true,
        embeddingOk: Boolean(crisisScore?.embeddingOk)
      };
      if (!this._open || epoch !== this._sendEpoch) {
        // close() / open() / the watchdog already reset _sending for the newer
        // epoch; clearing it here would unlock Send while a newer send is still pending.
        return;
      }
      const appliedCrisis = applyConfideSemanticCrisis({
        literalRoute: hit.route,
        score: Number(crisisScore?.score) || 0,
        threshold: resolveConfideSemanticCrisisCosine(),
        mode: resolveConfideSemanticCrisisMode(),
        embeddingOk: Boolean(crisisScore?.embeddingOk),
        text: asked
      });
      if (appliedCrisis.applied && appliedCrisis.route === CONFIDE_ROUTE.SAFETY_REDIRECT) {
        const nextHit =
          resolveConfideCorpusForRoute({
            route: CONFIDE_ROUTE.SAFETY_REDIRECT,
            localDate: formatLocalDateYmd(),
            salt: this._l2Turns.length,
            excludeIds: this._sessionExclude,
            excludeNormalizedTexts: [lastRepeatableYinReplyText(this._l2Turns)].filter(
              Boolean
            ),
            locale: getLocale()
          }) || { ...hit, route: CONFIDE_ROUTE.SAFETY_REDIRECT };
        this._sending = false;
        this._syncSendEnabled();
        this._dispatchClassifiedSend(asked, nextHit);
        return;
      }
    }
    const literalCoarse = resolveConfideLiteralCoarseBucket({
      route: hit.route,
      source: 'corpus'
    });
    const prior = priorConfideTurnForLiveClassify(this._l2Turns);
    const contextualText = buildConfideShadowContextualText(asked, prior);
    let semanticCoarse = null;
    let liveClassify = null;
    if (
      shouldRunConfideSemanticShadow({ route: hit.route }) &&
      this._companion &&
      typeof this._companion.semanticLiveClassify === 'function'
    ) {
      try {
        liveClassify = await this._companion.semanticLiveClassify({
          text: asked,
          contextualText,
          hadPriorTurn: Boolean(prior),
          route: hit.route,
          source: '',
          literalCoarse
        });
        if (
          liveClassify?.ok &&
          typeof liveClassify.bucket === 'string' &&
          liveClassify.bucket
        ) {
          semanticCoarse = liveClassify.bucket;
        }
      } catch {
        semanticCoarse = null;
        liveClassify = null;
      }
    }
    if (!this._open || epoch !== this._sendEpoch) {
      // close() / open() / the watchdog already reset _sending for the newer
      // epoch; clearing it here would unlock Send while a newer send is still pending.
      return;
    }
    const applied = applyConfideStage2Route({
      literalRoute: hit.route,
      semanticCoarse,
      mode: CONFIDE_SEMANTIC_ROUTING_MODE.LIVE
    });
    let nextHit = hit;
    if (applied.route && applied.route !== hit.route) {
      nextHit =
        resolveConfideCorpusForRoute({
          route: applied.route,
          localDate: formatLocalDateYmd(),
          salt: this._l2Turns.length,
          excludeIds: this._sessionExclude,
          excludeNormalizedTexts: [lastRepeatableYinReplyText(this._l2Turns)].filter(
            Boolean
          ),
          locale: getLocale()
        }) || { ...hit, route: applied.route };
    }
    const stage2b = applyConfideStage2bLive({
      text: asked,
      route: applied.route || hit.route,
      source: 'generate',
      literalCoarse,
      semanticCoarse,
      semanticMode: CONFIDE_SEMANTIC_ROUTING_MODE.LIVE,
      stage2bMode:
        typeof liveClassify?.stage2bRouting === 'string'
          ? liveClassify.stage2bRouting
          : 'shadow'
    });
    if (stage2b.promote) {
      nextHit = { ...nextHit, stage2bLivePromote: true };
    }
    this._sending = false;
    this._syncSendEnabled();
    this._dispatchClassifiedSend(asked, nextHit);
  }

  /**
   * @param {string} text
   * @param {{ route: string, line: object }} hit
   */
  _dispatchClassifiedSend(text, hit) {
    const locale = getLocale();
    const corpusText = confideLineText(hit.line, locale);
    if (hit.route === CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN) {
      this._showReply(
        {
          route: hit.route,
          text: corpusText,
          source: 'language_not_yet_open'
        },
        text
      );
      return;
    }
    const turnOrdinal = Math.floor(this._l2Turns.length / 2);
    if (
      shouldHandlePostRecallMemorySuppress({
        route: hit.route,
        text,
        state: this._memoryState,
        hasBridge: hasYinPersonalMemoryBridge(),
        turnOrdinal
      })
    ) {
      void this._handleMemorySuppressPostRecall(text, hit);
      return;
    }
    if (
      shouldHandleStandaloneMemorySuppress({
        route: hit.route,
        text,
        state: this._memoryState,
        hasBridge: hasYinPersonalMemoryBridge(),
        turnOrdinal
      })
    ) {
      void this._handleMemorySuppressStandalone(text, hit);
      return;
    }
    if (
      shouldHandleConfideBoundary({
        route: hit.route,
        text,
        memoryState: this._memoryState,
        hasBridge: hasYinPersonalMemoryBridge()
      })
    ) {
      this._showReply(
        {
          route: hit.route,
          text: formatConfideBoundaryReply(t),
          source: 'boundary'
        },
        text
      );
      return;
    }
    if (shouldHandleConfideCompanionPresence({ route: hit.route, text })) {
      this._showReply(
        {
          route: hit.route,
          text: formatConfideCompanionPresenceReply(t),
          source: 'companion_presence'
        },
        text
      );
      return;
    }
    if (shouldHandleConfidePreferenceHonesty({ route: hit.route, text })) {
      this._showReply(
        {
          route: hit.route,
          text: formatConfidePreferenceHonestyReply(t),
          source: 'preference_honesty'
        },
        text
      );
      return;
    }
    if (shouldHandleConfideObservationHonesty({ route: hit.route, text })) {
      this._showReply(
        {
          route: hit.route,
          text: formatConfideObservationHonestyReply(t),
          source: 'observation_honesty'
        },
        text
      );
      return;
    }
    const tool = matchConfideExecutableTool({
      route: hit.route,
      text,
      memoryState: this._memoryState,
      hasBridge: hasYinPersonalMemoryBridge()
    });
    if (tool) {
      this._executeConfideTool(tool, hit, text);
      return;
    }
    if (shouldHandleConfideYinIdentity({ route: hit.route, text })) {
      this._showReply(
        {
          route: hit.route,
          text: formatConfideYinIdentityReply(t),
          source: 'yin_identity'
        },
        text
      );
      return;
    }
    if (shouldHandleConfideMenuLocation({ route: hit.route, text })) {
      this._showReply(
        {
          route: hit.route,
          text: formatConfideMenuLocationReply(t),
          source: 'menu_location'
        },
        text
      );
      return;
    }
    if (shouldHandleConfideCompanionGreeting({ route: hit.route, text })) {
      this._showReply(
        {
          route: hit.route,
          text: formatConfideCompanionGreetingReply(t),
          source: 'companion_greeting'
        },
        text
      );
      return;
    }
    if (shouldHandleConfideReflectiveHonesty({ route: hit.route, text })) {
      this._showReply(
        {
          route: hit.route,
          text: formatConfideReflectiveHonestyReply(t),
          source: 'reflective_honesty'
        },
        text
      );
      return;
    }
    const routePayload = { text, hit, locale, corpusText };
    if (this._shouldRunProductKnowledgeGate(text, hit)) {
      void this._tryProductKnowledgeThenContinue(routePayload);
      return;
    }
    if (
      mayUseConfideReadHybrid({
        route: hit.route,
        regexTool: null,
        hasBridge: Boolean(this._companion) || hasDesktopCompanionBridge(),
        hasClassifyFn:
          Boolean(this._companion) &&
          typeof this._companion.classifyReadTool === 'function',
        wideViewport: this._viewportAllowsGenerateLayer(),
        focusing: Boolean(this._companionStatus?.focusing),
        generateEnabled: Boolean(this._companionStatus?.generateEnabled),
        companionEntitled: this._localAiPaidEntitled(),
        localAiRepliesEnabled: this._localAiRepliesEnabled(),
        locale
      })
    ) {
      if (shouldRunConfideReadHybridClassify(text) || hit.stage2bLivePromote) {
        void this._tryReadHybridThenContinue(routePayload);
      } else {
        this._continueAfterToolRouting(routePayload);
      }
      return;
    }
    this._continueAfterToolRouting(routePayload);
  }

  /**
   * @param {{ id: string }} tool
   * @param {object} hit
   * @param {string} text
   */
  _executeConfideTool(tool, hit, text) {
    if (tool.id === CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION) {
      const factsText = buildPracticeFactsReply(
        this._practiceDaysStore,
        typeof localStorage !== 'undefined' ? localStorage : null,
        t,
        text
      );
      this._showReply(
        {
          route: hit.route,
          text: factsText,
          source: 'practice_facts'
        },
        text
      );
      return;
    }
    if (tool.id === CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND) {
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      const factsText = buildPresenceFactsReply(storage, t, text);
      this._showReply(
        {
          route: hit.route,
          text: factsText,
          source: 'presence_facts'
        },
        text
      );
      return;
    }
    if (tool.id === CONFIDE_TOOL_ID.QUERY_MEMORY_LIST) {
      const factsText = formatMemoryListReply(this._memoryState, t);
      this._showReply(
        {
          route: hit.route,
          text: factsText,
          source: 'memory_list'
        },
        text
      );
      return;
    }
    if (tool.id === CONFIDE_TOOL_ID.FORGET_MEMORY_ENTRY) {
      void this._handleVerbalForget(text, hit);
    }
  }

  /**
   * Regex miss → L0 read-only classify → registry execute or fall through.
   * @param {{ text: string, hit: object, locale: string, corpusText: string }} payload
   */
  _tryReadHybridThenContinue(payload) {
    const { text, hit, locale, corpusText } = payload;
    this._sending = true;
    const epoch = this._sendEpoch;
    this.sendBtn.disabled = true;
    this._showPendingReply(text);
    this._armPendingReplyWatchdog({ hit, locale, text, corpusText });
    this._renderDesktopStatus();
    void Promise.resolve(
      this._companion.classifyReadTool({
        prompt: buildConfideReadHybridPrompt(text),
        userText: text,
        locale
      })
    )
      .then((result) => {
        if (!this._open || epoch !== this._sendEpoch) return 'aborted';
        const tool =
          result?.ok && result.raw
            ? resolveConfideReadHybridToolFromRaw(result.raw)
            : null;
        if (tool && isConfideHybridExecutableReadTool(tool)) {
          this._executeConfideTool(tool, hit, text);
          return 'sync';
        }
        return this._continueAfterToolRouting(payload);
      })
      .catch(() => {
        if (!this._open || epoch !== this._sendEpoch) return 'aborted';
        return this._continueAfterToolRouting(payload);
      })
      .then((outcome) => {
        if (epoch !== this._sendEpoch) {
          // A newer epoch (close / reopen / watchdog) already owns the
          // thinking indicator and watchdog; a late settle from the stale
          // send must not hide the newer send's pending state.
          return;
        }
        if (outcome === 'l3') return;
        if (outcome === 'consent') this._hideThinkingIndicator();
        this._sending = false;
        this._syncSendEnabled();
        this._renderDesktopStatus();
      });
  }

  /**
   * @param {string} text
   * @param {{ route: string }} hit
   * @returns {boolean}
   */
  _shouldRunProductKnowledgeGate(text, hit) {
    return mayTryConfideProductKnowledge({
      route: hit.route,
      text,
      wideViewport: this._viewportAllowsGenerateLayer(),
      hasBridge: Boolean(this._companion) || hasDesktopCompanionBridge(),
      hasMemoryBridge: hasYinPersonalMemoryBridge()
    });
  }

  /**
   * @param {{ text: string, hit: object, locale: string, corpusText: string }} payload
   */
  _tryProductKnowledgeThenContinue(payload) {
    const { text, hit, locale, corpusText } = payload;
    this._sending = true;
    const epoch = this._sendEpoch;
    this.sendBtn.disabled = true;
    this._showPendingReply(text);
    this._armPendingReplyWatchdog({ hit, locale, text, corpusText });
    this._renderDesktopStatus();
    void this._resolveProductKnowledgeRoute(text, hit)
      .then((outcome) => {
        if (!this._open || epoch !== this._sendEpoch) return 'aborted';
        if (outcome === 'shown') return 'sync';
        return this._continueAfterToolRouting(payload);
      })
      .then((outcome) => {
        if (epoch !== this._sendEpoch) {
          // A newer epoch (close / reopen / watchdog) already owns the
          // thinking indicator and watchdog; a late settle from the stale
          // send must not hide the newer send's pending state.
          return;
        }
        if (outcome === 'l3') return;
        if (outcome === 'consent') this._hideThinkingIndicator();
        this._sending = false;
        this._syncSendEnabled();
        this._renderDesktopStatus();
      });
  }

  /**
   * Semantic gate + catalog retrieval. Miss / embed-not-ready → honesty empty state.
   * @param {string} text
   * @param {{ route: string }} hit
   * @returns {Promise<'shown' | 'continue'>}
   */
  async _resolveProductKnowledgeRoute(text, hit) {
    const catalogResult = probeProductKnowledgeCatalog(text);
    let embeddingState = 'not_ready';
    let semanticIsProduct = false;
    let gate = null;
    if (
      this._companion &&
      typeof this._companion.semanticProductKnowledgeGate === 'function'
    ) {
      try {
        gate = await this._companion.semanticProductKnowledgeGate({ text });
        if (gate?.ok) {
          embeddingState = 'ready';
          semanticIsProduct = Boolean(gate.isProduct);
        } else if (gate?.reason === 'embed_not_ready') {
          embeddingState = 'not_ready';
        } else {
          embeddingState = 'error';
        }
      } catch {
        embeddingState = 'error';
      }
    }
    const spoken = resolveConfideFactFirstSpeak({
      text,
      catalogResult,
      embeddingState,
      semanticIsProduct,
      nearestId: gate?.nearestId,
      nearestScore: gate?.nearestScore,
      leadMargin: gate?.leadMargin,
      helpNearestId: gate?.helpNearestId,
      helpNearestScore: gate?.helpNearestScore,
      recordKind: gate?.recordKind,
      recordScore: gate?.recordScore,
      lifeOutranksProduct: Boolean(gate?.lifeOutranksProduct),
      moodOutranksProduct: gate?.moodOutranksProduct === true,
      moodVetoLive: gate?.moodVetoLive === true,
      helpCenterAskReachable: isHelpCenterAskDestinationReachable()
    });
    if (spoken.action === 'practice_facts') {
      this._executeConfideTool(
        { id: CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION },
        hit,
        text
      );
      return 'shown';
    }
    if (spoken.action === 'help_center_redirect') {
      this._showReply(
        {
          route: hit.route,
          text: formatConfideHelpCenterAskRedirectReply(t),
          source: 'help_center_redirect'
        },
        text
      );
      return 'shown';
    }
    if (spoken.action === 'product_knowledge' && spoken.text) {
      const reviewRow = buildKbCatalogNearReviewShadowTurnLog({
        text,
        locale: getLocale(),
        hitKind: catalogResult.hit && spoken.id === catalogResult.id ? 'catalog' : 'near',
        kbId: spoken.id,
        moodScore: gate?.moodScore,
        moodOutranksProduct: gate?.moodOutranksProduct,
        action: 'hit'
      });
      if (
        reviewRow &&
        this._companion &&
        typeof this._companion.appendTurnLog === 'function'
      ) {
        void this._companion.appendTurnLog(reviewRow);
      }
      this._showReply(
        {
          route: hit.route,
          text: spoken.text,
          source: 'product_knowledge',
          kbId: spoken.id
        },
        text
      );
      return 'shown';
    }
    if (spoken.action === 'help_center_excerpt' && spoken.id) {
      const article = findHelpCenterArticle(spoken.id);
      const body = article ? t(article.bodyKey) : '';
      const excerpt = formatHelpCenterExcerpt(body);
      if (excerpt) {
        this._showReply(
          {
            route: hit.route,
            text: excerpt,
            source: 'help_center_excerpt',
            kbId: spoken.id
          },
          text
        );
        return 'shown';
      }
    }
    if (spoken.action === 'honesty') {
      trackKbRetrievalMiss({ reason: catalogResult.reason || 'semantic_miss' });
      if (this._companion && typeof this._companion.appendTurnLog === 'function') {
        void this._companion.appendTurnLog(
          buildKbRetrievalMissTurnLog({
            text,
            reason: catalogResult.reason || 'semantic_miss',
            locale: getLocale(),
            nearestId: gate?.nearestId,
            nearestScore: gate?.nearestScore,
            nearestAskRole: gate?.nearestAskRole
          })
        );
      }
      this._showReply(
        {
          route: hit.route,
          text: formatConfideProductKnowledgeHonestyReply(t),
          source: 'product_knowledge_honesty'
        },
        text
      );
      return 'shown';
    }
    return 'continue';
  }

  /**
   * @param {{ text: string, hit: object, locale: string, corpusText: string }} payload
   * @returns {'l3' | 'consent' | 'sync'}
   */
  _continueAfterToolRouting(payload) {
    const { text, hit, locale, corpusText } = payload;
    if (shouldHandleConfideYinIdentity({ route: hit.route, text })) {
      this._showReply(
        {
          route: hit.route,
          text: formatConfideYinIdentityReply(t),
          source: 'yin_identity'
        },
        text
      );
      return 'sync';
    }
    if (shouldHandleConfideMenuLocation({ route: hit.route, text })) {
      this._showReply(
        {
          route: hit.route,
          text: formatConfideMenuLocationReply(t),
          source: 'menu_location'
        },
        text
      );
      return 'sync';
    }
    if (shouldHandleConfideCompanionGreeting({ route: hit.route, text })) {
      this._showReply(
        {
          route: hit.route,
          text: formatConfideCompanionGreetingReply(t),
          source: 'companion_greeting'
        },
        text
      );
      return 'sync';
    }
    if (shouldHandleConfideReflectiveHonesty({ route: hit.route, text })) {
      this._showReply(
        {
          route: hit.route,
          text: formatConfideReflectiveHonestyReply(t),
          source: 'reflective_honesty'
        },
        text
      );
      return 'sync';
    }
    if (hit.stage2bLivePromote) {
      this._showReply(
        {
          route: hit.route,
          text: formatConfideProductKnowledgeHonestyReply(t),
          source: 'product_knowledge_honesty'
        },
        text
      );
      return 'sync';
    }
    // JA / EN prescription / sleeping-pill dosage questions: the fixed gentle boundary
    // line (#2488) must also show when Local AI replies are OFF, where the
    // desktop generate step that applies it never runs.
    if (
      hit.route !== CONFIDE_ROUTE.SAFETY_REDIRECT &&
      hit.route !== CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS &&
      shouldApplyMedicationDosageBoundary({ text, locale })
    ) {
      this._showReply(
        {
          route: hit.route,
          text: medicationDosageBoundaryReply(locale),
          source: 'medication_dosage_boundary'
        },
        text
      );
      return 'sync';
    }
    const wantGenerate =
      noticingOneLineAllowsDesktopGenerate() &&
      this._localAiRepliesEnabled() &&
      this._localAiRendererGenerateAllowed() &&
      ypeMayUseCompanionGenerate({
        route: hit.route,
        generateEnabled: Boolean(this._companionStatus?.generateEnabled),
        generateLayerOpen: this._generateLayerOpen,
        hasGenerateFn: typeof this._companion?.generate === 'function'
      }) &&
      !isConfideSafetyGenerateLatchActive(this._safetyGenerateLatch) &&
      !confideSemanticCrisisBlocksL3Generate({
        route: hit.route,
        text,
        wideViewport: this._viewportAllowsGenerateLayer(),
        embeddingReady: this._semanticCrisisEmbeddingReady(),
        scored: this._semanticCrisisGenerateAttestation.scored,
        embeddingOk: this._semanticCrisisGenerateAttestation.embeddingOk
      });
    if (!wantGenerate) {
      this._sessionExclude.add(hit.line.id);
      this._showReply(
        { route: hit.route, line: hit.line, text: corpusText, source: 'corpus' },
        text
      );
      return 'sync';
    }
    if (
      hasYinPersonalMemoryBridge() &&
      this._localAiPaidEntitled() &&
      shouldOfferYinMemoryConsent(this._memoryState)
    ) {
      this._offerMemoryConsentBeforeL3({ text, hit, locale, corpusText });
      return 'consent';
    }
    this._runL3Generate({ text, hit, locale, corpusText });
    return 'l3';
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .confide-to-yin {
        position: fixed;
        left: 50%;
        bottom: max(96px, env(safe-area-inset-bottom, 0px) + 72px);
        z-index: ${Z.GLASS_CARD};
        display: flex;
        flex-direction: column;
        width: min(360px, calc(100vw - 40px));
        max-height: calc(100dvh - max(96px, env(safe-area-inset-bottom, 0px) + 72px) - 56px);
        overflow: hidden;
        transform: translate(-50%, 10px);
        padding: 16px 16px 14px;
        box-sizing: border-box;
        color: #2c1f14;
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        border-radius: ${GLASS_RADIUS};
        box-shadow: ${GLASS_SHADOW};
        opacity: 0;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: none;
      }
      .confide-to-yin[hidden] {
        display: none !important;
      }
      body.ft-home-layout-v2 #confide-to-yin-card.confide-to-yin {
        max-height: calc(100dvh - max(96px, env(safe-area-inset-bottom, 0px) + 72px) - 56px) !important;
        overflow: hidden !important;
      }
      .confide-to-yin.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
        pointer-events: auto;
      }
      ${confideRightDockClearYinCss()}
      .confide-to-yin__title {
        flex: 0 0 auto;
        margin: 0 0 8px;
        font-size: 1.05rem;
        font-weight: 600;
        letter-spacing: 0.01em;
      }
      .confide-to-yin__body {
        flex: 1 1 auto;
        min-height: 0;
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        padding-bottom: 8px;
        box-sizing: border-box;
      }
      .confide-to-yin__blurb {
        margin: 0 0 12px;
        font-size: 0.88rem;
        line-height: 1.45;
        opacity: 0.92;
      }
      .confide-to-yin__local-ai-note {
        margin: -6px 0 10px;
        font-size: 0.74rem;
        line-height: 1.4;
        opacity: 0.66;
      }
      .confide-to-yin__local-ai-toggle {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin: 0 0 10px;
        font-size: 0.76rem;
        line-height: 1.4;
        opacity: 0.78;
        cursor: pointer;
      }
      .confide-to-yin__local-ai-toggle[hidden] {
        display: none;
      }
      .confide-to-yin__local-ai-toggle-box {
        margin: 0;
        accent-color: currentColor;
      }
      .confide-to-yin__chips {
        margin: -4px 0 12px;
      }
      .confide-to-yin__chips-intro {
        margin: 0 0 8px;
        font-size: 0.76rem;
        line-height: 1.4;
        opacity: 0.78;
      }
      .confide-to-yin__chips-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .confide-to-yin__chip {
        appearance: none;
        margin: 0;
        padding: 6px 10px;
        border-radius: 999px;
        border: 1px solid rgba(139, 115, 85, 0.28);
        background: ${GLASS_FILL_STRONG};
        color: inherit;
        font: inherit;
        font-size: 0.76rem;
        line-height: 1.3;
        cursor: pointer;
        transition: transform 120ms ease, opacity 120ms ease;
      }
      .confide-to-yin__chip:active {
        opacity: 0.92;
        transform: translateY(1px);
      }
      .confide-to-yin__memory-consent {
        margin: 10px 0 4px;
        padding: 10px 0 0;
        border-radius: 0;
        background: transparent;
        border: none;
        border-top: 1px solid rgba(122, 83, 64, 0.12);
      }
      .confide-to-yin__memory-consent[hidden] {
        display: none !important;
      }
      .confide-to-yin__memory-consent-title {
        margin: 0 0 6px;
        font-size: 0.9rem;
        font-weight: 600;
        line-height: 1.35;
        color: #2c1f14;
      }
      .confide-to-yin__memory-consent-copy {
        margin: 0 0 10px;
        font-size: 13px;
        line-height: 1.45;
        color: #5a4030;
      }
      .confide-to-yin__memory-consent-actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      /* 5173 D #9: display:flex beat [hidden], so Thought Drop Keep / Not now
         stayed visible after the choice hid this row. */
      .confide-to-yin__memory-consent-actions[hidden] {
        display: none !important;
      }
      .confide-to-yin__chat-consent {
        margin: 0 0 14px;
        padding: 12px 0 0;
        border-radius: 0;
        background: transparent;
        border: none;
        border-top: 1px solid rgba(122, 83, 64, 0.12);
      }
      .confide-to-yin__chat-consent:not([hidden]) {
        display: flex;
        flex-direction: column;
        min-height: 0;
      }
      .confide-to-yin__chat-consent[hidden] {
        display: none !important;
      }

      .confide-to-yin__chat-consent-title {
        margin: 0 0 6px;
        font-size: 0.95rem;
        font-weight: 600;
      }
      .confide-to-yin__chat-consent-intro,
      .confide-to-yin__chat-consent-reconsent,
      .confide-to-yin__chat-consent-crisis-body {
        margin: 0 0 10px;
        font-size: 0.82rem;
        line-height: 1.45;
        opacity: 0.92;
      }
      .confide-to-yin__chat-consent-error {
        margin: 0 0 10px;
        padding: 8px 10px;
        font-size: 0.82rem;
        font-weight: 600;
        line-height: 1.4;
        color: #9a3b2f;
        border-radius: 8px;
        background: rgba(154, 59, 47, 0.1);
        outline: none;
      }
      .confide-to-yin__chat-consent-row {
        display: flex;
        gap: 8px;
        align-items: flex-start;
        margin: 0 0 10px;
        font-size: 0.8rem;
        line-height: 1.45;
        cursor: pointer;
      }
      .confide-to-yin__chat-consent-box {
        margin-top: 3px;
        flex: 0 0 auto;
      }
      .confide-to-yin__chat-consent-crisis {
        margin: 8px 0 10px;
        padding: 10px 12px;
        border-radius: 12px;
        background: rgba(122, 83, 64, 0.06);
      }
      .confide-to-yin__chat-consent-crisis-title {
        margin: 0 0 4px;
        font-size: 0.8rem;
        font-weight: 600;
      }
      .confide-to-yin__chat-consent-link {
        appearance: none;
        display: block;
        border: none;
        background: transparent;
        color: inherit;
        font: inherit;
        font-size: 0.78rem;
        opacity: 0.8;
        cursor: pointer;
        padding: 0;
        margin: 0 0 8px;
        text-align: left;
        text-decoration: underline;
        text-underline-offset: 2px;
      }
      .confide-to-yin__chat-consent-actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin-top: 10px;
        flex: 0 0 auto;
        padding-top: 4px;
        padding-bottom: 2px;
      }
      .confide-to-yin__memory-list-link {
        appearance: none;
        border: none;
        background: transparent;
        color: inherit;
        font: inherit;
        font-size: 0.78rem;
        opacity: 0.76;
        cursor: pointer;
        padding: 0;
        margin: 4px 0 10px;
        text-align: left;
        text-decoration: underline;
        text-underline-offset: 2px;
        transition: transform 120ms ease, opacity 120ms ease;
      }
      .confide-to-yin__memory-list-link:active {
        opacity: 1;
        transform: translateY(1px);
      }
      .confide-to-yin__memory-list-link[hidden] {
        display: none !important;
      }
      .confide-to-yin__secondary-links {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 2px;
        margin: 4px 0 6px;
      }
      .confide-to-yin__secondary-links[hidden] {
        display: none !important;
      }
      .confide-to-yin__help-resources {
        margin: 0 0 10px;
        padding: 10px 0 0;
        border-radius: 0;
        background: transparent;
        border: none;
        border-top: 1px solid rgba(122, 83, 64, 0.12);
        font-size: 13px;
        line-height: 1.45;
        color: #5a4030;
        white-space: pre-wrap;
      }
      .confide-to-yin__help-resources[hidden] {
        display: none !important;
      }
      .confide-to-yin__desktop-status {
        margin: 0 0 12px;
        padding: 10px 0 0;
        border-radius: 0;
        background: transparent;
        border-top: 1px solid rgba(122, 83, 64, 0.12);
      }
      .confide-to-yin__desktop-status[hidden] {
        display: none;
      }
      .confide-to-yin__local-model-banner-slot {
        margin: 0 0 12px;
      }
      .confide-to-yin__free-local-ai-trial-slot[hidden] {
        display: none !important;
        margin: 0;
      }
      .confide-to-yin__local-model-banner-slot[hidden] {
        display: none !important;
        margin: 0;
      }
      .confide-to-yin__desktop-status-copy {
        margin: 0;
        font-size: 0.82rem;
        line-height: 1.4;
        opacity: 0.92;
      }
      .confide-to-yin__desktop-model {
        margin: 4px 0 0;
        font-size: 0.58rem;
        line-height: 1.25;
        letter-spacing: 0.05em;
        font-weight: 400;
        color: rgba(44, 31, 20, 0.38);
        opacity: 0.55;
      }
      .confide-to-yin__desktop-model[hidden] {
        display: none;
      }
      .confide-to-yin__desktop-progress {
        display: block;
        width: 100%;
        margin-top: 8px;
        height: 8px;
        border: none;
        border-radius: 999px;
        overflow: hidden;
        background: rgba(44, 31, 20, 0.12);
      }
      .confide-to-yin__desktop-progress[hidden] {
        display: none;
      }
      .confide-to-yin__input-wrap {
        margin: 0 0 12px;
      }
      .confide-to-yin__input {
        width: 100%;
        box-sizing: border-box;
        margin: 0;
        padding: 10px 12px;
        border-radius: 12px;
        border: ${GLASS_BORDER};
        background: ${GLASS_FILL_STRONG};
        color: inherit;
        font: inherit;
        resize: vertical;
        min-height: 72px;
      }
      .confide-to-yin__user {
        margin: 0 0 8px;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid #d4a24a;
        background: ${GLASS_FILL_STRONG};
        font-size: 0.92rem;
        line-height: 1.45;
      }
      .confide-to-yin__user[hidden] {
        display: none;
      }
      .confide-to-yin__thinking {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        margin: 0 0 12px;
        padding: 8px 12px;
        border-radius: 999px;
        background: rgba(44, 31, 20, 0.08);
        border: 1px solid rgba(139, 115, 85, 0.18);
        box-shadow: 0 6px 18px rgba(44, 31, 20, 0.08);
        font-size: 0.84rem;
        line-height: 1.35;
        opacity: 0.92;
        animation: confide-to-yin-thinking-float 2.4s ease-in-out infinite;
        --confide-thinking-shimmer-base: rgba(44, 31, 20, 0.38);
        --confide-thinking-shimmer-peak: rgba(44, 31, 20, 0.96);
      }
      .confide-to-yin__thinking-copy {
        display: inline-block;
        min-width: 1.1em;
        background-image: linear-gradient(
          105deg,
          var(--confide-thinking-shimmer-base) 0%,
          var(--confide-thinking-shimmer-base) 38%,
          var(--confide-thinking-shimmer-peak) 50%,
          var(--confide-thinking-shimmer-base) 62%,
          var(--confide-thinking-shimmer-base) 100%
        );
        background-size: 240% 100%;
        background-clip: text;
        -webkit-background-clip: text;
        color: transparent;
        -webkit-text-fill-color: transparent;
        animation: confide-to-yin-thinking-shimmer 2.1s linear infinite;
      }
      .confide-to-yin__thinking[hidden] {
        display: none !important;
      }
      @keyframes confide-to-yin-thinking-float {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-2px); }
      }
      @keyframes confide-to-yin-thinking-shimmer {
        0% { background-position: 120% 50%; }
        100% { background-position: -20% 50%; }
      }
      .confide-to-yin__reply {
        position: relative;
        margin: 0 0 12px;
        padding: 10px 12px 10px 16px;
        border-radius: 12px;
        background: ${GLASS_FILL_STRONG};
        font-size: 0.92rem;
        line-height: 1.45;
      }
      .confide-to-yin__operating-confirm {
        display: flex;
        align-items: center;
        gap: 10px;
        margin: 0 0 10px;
        padding: 8px 10px;
        border-radius: 10px;
        background: ${GLASS_FILL_STRONG};
        font-size: 0.86rem;
      }
      .confide-to-yin__operating-confirm[hidden] {
        display: none !important;
      }
      .confide-to-yin__operating-confirm-status {
        flex: 1;
        margin: 0;
        line-height: 1.35;
      }
      .confide-to-yin__operating-confirm-meter {
        display: inline-flex;
        align-items: flex-end;
        gap: 3px;
        height: 18px;
      }
      .confide-to-yin__operating-confirm-meter-bar {
        width: 4px;
        height: 4px;
        border-radius: 2px;
        background: rgba(255, 255, 255, 0.72);
      }
      .confide-to-yin__reply::before {
        content: '';
        display: none;
        position: absolute;
        left: 0;
        top: 8px;
        bottom: 8px;
        width: 3px;
        border-radius: 999px;
      }
      .confide-to-yin__reply[data-source='generate']::before,
      .confide-to-yin__reply[data-source='practice_facts']::before,
      .confide-to-yin__reply[data-source='presence_facts']::before,
      .confide-to-yin__reply[data-source='companion_presence']::before,
      .confide-to-yin__reply[data-source='preference_honesty']::before,
      .confide-to-yin__reply[data-source='observation_honesty']::before,
      .confide-to-yin__reply[data-source='reflective_honesty']::before,
      .confide-to-yin__reply[data-source='companion_greeting']::before,
      .confide-to-yin__reply[data-route='${CONFIDE_ROUTE.FALLBACK}']::before {
        display: block;
        background: #d4a24a;
      }
      .confide-to-yin__reply[data-route='${CONFIDE_ROUTE.SAFETY_CARE}']::before {
        display: block;
        background: #5c6b7a;
      }
      .confide-to-yin__reply[data-route='${CONFIDE_ROUTE.SAFETY_REDIRECT}']::before {
        display: block;
        background: #7a5340;
      }
      .confide-to-yin__reply[data-route='${CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS}']::before {
        display: block;
        background: #8b6f5c;
      }
      .confide-to-yin__actions {
        flex: 0 0 auto;
        display: flex;
        gap: 8px;
        justify-content: space-between;
        align-items: center;
        padding-top: 8px;
      }
      .confide-to-yin__actions[hidden] {
        display: none !important;
      }
      .confide-to-yin__actions-end {
        display: flex;
        gap: 8px;
        align-items: center;
        margin-left: auto;
      }
      .confide-to-yin__btn {
        appearance: none;
        border: ${GLASS_BORDER};
        border-radius: 999px;
        padding: 8px 14px;
        font: inherit;
        cursor: pointer;
        background: ${GLASS_FILL_STRONG};
        color: inherit;
      }
      .confide-to-yin__btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .confide-to-yin__btn--primary {
        background: ${PRIMARY_BTN_BG};
        color: ${PRIMARY_BTN_TEXT};
        border-color: ${PRIMARY_BTN_BORDER};
      }
      .confide-to-yin__btn--primary:hover:not(:disabled) {
        background: ${PRIMARY_BTN_BG_HOVER};
      }
      .confide-to-yin__btn--ghost {
        background: transparent;
      }
      .confide-to-yin__practice-bridge {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 6px;
        margin: 6px 0 2px;
      }
      .confide-to-yin__practice-bridge[hidden] {
        display: none;
      }
      .confide-to-yin__practice-bridge-hint {
        margin: 0;
        font-size: 12px;
        line-height: 1.45;
        color: rgba(44, 31, 20, 0.72);
      }
      .confide-to-yin__practice-bridge-btn {
        appearance: none;
        cursor: pointer;
        font: inherit;
        font-size: 13px;
        line-height: 1.3;
        padding: 6px 14px;
        border-radius: 999px;
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        border: 1px solid ${SECONDARY_BTN_BORDER};
      }
      .confide-to-yin__practice-bridge-btn:hover {
        background: ${SECONDARY_BTN_BG_HOVER};
      }
      .confide-to-yin__practice-bridge-btn:focus-visible {
        outline: 2px solid rgba(139, 115, 85, 0.55);
        outline-offset: 2px;
      }
      :lang(ja) .confide-to-yin__practice-bridge-hint,
      :lang(ja) .confide-to-yin__practice-bridge-btn {
        word-break: auto-phrase;
        overflow-wrap: anywhere;
        line-break: strict;
      }
    `;
    document.head.appendChild(style);
  }
}

/**
 * T135-K2: open the real production micro-practice for a bridge suggestion.
 * - breathing: the shipped Three Breaths quick session (same overlay the
 *   desktop trigger starts).
 * - grounding: the home right-rail Grounding entry (production click path).
 * - simple_sit: the shared five-step quiet sit overlay.
 * @param {string} id
 * @returns {boolean}
 */
export function openConfidePracticeBridgeTarget(id) {
  try {
    if (id === CONFIDE_PRACTICE_BRIDGE_IDS.BREATHING) {
      if (!confideBridgeBreathSession) {
        confideBridgeBreathSession = createThreeBreathsQuickSession();
      }
      if (confideBridgeBreathSession.isActive?.()) return true;
      return confideBridgeBreathSession.start() !== false;
    }
    if (id === CONFIDE_PRACTICE_BRIDGE_IDS.GROUNDING) {
      const row =
        typeof document !== 'undefined'
          ? document.getElementById('ft-home-v2-skeleton-right-grounding')
          : null;
      if (!row || typeof row.click !== 'function') return false;
      row.click();
      return true;
    }
    if (id === CONFIDE_PRACTICE_BRIDGE_IDS.SIMPLE_SIT) {
      // Shared with the right-rail Sit with Yin card: one SimpleSitUI per document.
      const sharedSimpleSit = getSharedSimpleSitUI();
      // Bare createSimpleSitUI() had no leave-line callback: keep the default event.
      setSharedSimpleSitLeaveLineHandler(null);
      sharedSimpleSit.open();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

let confideBridgeBreathSession = null;
