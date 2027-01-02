/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * DEV「一键重置全部本地状态」· L-logic
 *
 * 用户无法逐项核对 localStorage 是否回到新用户；本文件锁：
 * 1) 白名单与各模块 STORAGE_KEY 完全一致（防漏清）
 * 2) 脏状态 clear 后 Store 读数等同全新用户
 * 3) sessionStorage 一次性 toast / boot-idle 标记行为
 *
 * 按钮可见性（实验室有 / ?product=1 无）见 e2e/product-shell.smoke.spec.js。
 * 跑法：`npm test` 或 `npm run test:smoke`
 */

import test from 'node:test';
import { COMPANION_RHYTHM_STORAGE_KEY } from './hacp/companionRhythmStore.js';
import assert from 'node:assert/strict';

import { DailyCompletionStore, DAILY_COMPLETION_STORAGE_KEY } from './DailyCompletionStore.js';
import { HEALTH_SHORTCUT_LOG_ENABLED_KEY } from './healthShortcutLogPreference.js';
import { TRAY_TODAY_SAT_ENABLED_KEY } from './trayTodaySatPreference.js';
import {
  FocusSessionEndStore,
  FOCUS_SESSION_END_STORAGE_KEY
} from './FocusSessionEndStore.js';
import {
  PracticeDaysStore,
  PRACTICE_DAYS_STORAGE_KEY
} from './PracticeDaysStore.js';
import {
  LotusPondStore,
  LOTUS_POND_STORAGE_KEY
} from './LotusPondStore.js';
import {
  GROWTH_JOURNEY_FOCUS_STAGE_KEY,
  GROWTH_JOURNEY_STAGE_FLOOR_KEY
} from './growthJourneyStage.js';
import { IN_APP_NOTIFICATION_STORAGE_KEY } from './inAppNotificationCatalog.js';
import { GROWTH_STATE_STORAGE_KEY } from './growthState/growthStateStore.js';
import { MILESTONE_GLOW_STORAGE_KEY } from './MilestoneGlowStore.js';
import { RITUAL_COMPLETION_STORAGE_KEY } from './RitualCompletionStore.js';
import { COMPANION_MODE_STORAGE_KEY } from './FocusSession.js';
import { HonestyBridgeStore, HONESTY_BRIDGE_STORAGE_KEY } from './HonestyBridgeStore.js';
import {
  RetentionFunnelStore,
  RETENTION_FUNNEL_STORAGE_KEY
} from './RetentionTelemetry.js';
import { BRAND_YIN_WAY_FIRST_REFLECT_STORAGE_KEY } from './brandYinWayFirstReflectGate.js';
import {
  T54_RESEARCH_LOG_STORAGE_KEY,
  T54_RESEARCH_CONSENT_STORAGE_KEY
} from './t54ResearchLedger.js';
import { LAST_POST_FINGERPRINT_KEY } from './t54ResearchUpload.js';
import { CONTEMPLATIVE_INQUIRY_STORAGE_KEY } from './contemplativeInquiryMemory.js';
import { DAILY_NOTICING_STORAGE_KEY } from './dailyNoticing/dailyNoticingMemory.js';
import { INNER_MIRROR_STORAGE_KEY } from './innerMirror/innerMirrorStore.js';
import {
  createHintsSeenStore,
  HINTS_SEEN_STORAGE_KEY
} from './OnboardingHintsStore.js';
import { DISCOVERY_IDLE_PASS_STORAGE_KEY } from './entrySignalDiscoveryIdlePass.js';
import {
  ReminderQuotaManager,
  REMINDER_QUOTA_STORAGE_KEY
} from './ReminderQuotaManager.js';
import {
  getReminderPreference,
  setReminderPreference,
  REMINDER_PREFERENCE_STORAGE_KEY
} from './reminderPreference.js';
import { RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY } from './returnAfterGapWelcome.js';
import { ICS_REMINDER_SEQUENCE_STORAGE_KEY } from './icsReminderExport.js';
import {
  WORK_END_INVITE_DAY_STORAGE_KEY,
  WORK_END_PREFERENCE_STORAGE_KEY
} from './workEndPreference.js';
import {
  DESK_START_INVITE_DAY_STORAGE_KEY,
  DESK_START_PREFERENCE_STORAGE_KEY
} from './deskStartPreference.js';
import {
  EVENING_PRACTICE_FACTS_CONSENT_KEY,
  EVENING_PRACTICE_FACTS_KEY
} from './eveningPracticeFacts.js';
import { LOCALE_PREFERENCE_STORAGE_KEY } from '../locales/localePreference.js';
import { LOCALE_GREETING_STORAGE_KEY } from './localeGreeting.js';
import {
  SCENE_ANIM_COOLDOWN_STORAGE_KEY,
  SCENE_ANIM_DAILY_STORAGE_KEY
} from './sceneAnimationDispatcher.js';
import {
  FLOWER_WELCOME_FLAG_STORAGE_KEY,
  FLOWER_WELCOME_STORAGE_KEY
} from './flowerWelcomeGate.js';
import { IDLE_YIN_TAP_HINT_STORAGE_KEY } from './idleYinTapHintGate.js';
import { STORAGE_KEY as MINDFLOW_NEBULA_ENABLED_STORAGE_KEY } from './mindflowNebula/mindflowNebulaStore.js';
import { STORAGE_KEY as PRESENCE_FIELD_ENABLED_STORAGE_KEY } from '../effects/presence-field/presenceFieldStore.js';
import { INTENTION_STORAGE_KEY } from './SessionIntentionStore.js';
import { REFLECTION_STORAGE_KEY } from './SessionEndFlow.js';
import { PRESENCE_SIGNALS_STORAGE_KEY } from './presenceSignalsGate.js';
import { PRESENCE_SIGNALS_DISCLOSURE_SEEN_KEY } from './presenceSignalsDisclosureGate.js';
import { PRESENCE_FREETEXT_L3_CONSENT_KEY } from './presenceFreeTextL3Consent.js';
import { TIP_JAR_STORAGE_KEY } from './tipJarGate.js';
import { CONTEXTUAL_TEA_TIP_STORAGE_KEY } from './contextualTeaTipGate.js';
import { MONETIZATION_FUNNEL_STORAGE_KEY } from './monetizationIntentFunnel.js';
import { MONETIZATION_FUNNEL_OPT_IN_STORAGE_KEY } from './monetizationFunnelOptIn.js';
import { NEWSLETTER_CAPTURE_STORAGE_KEY } from './newsletter/newsletterCaptureGate.js';
import { NEWSLETTER_DIGEST_SEEN_STORAGE_KEY } from './newsletter/newsletterDigestSeen.js';
import { SYSTEM_MAINT_SEEN_STORAGE_KEY } from './systemMaint/systemMaintSeen.js';
import { SANCTUARY_STORAGE_KEY } from './sanctuaryEntitlementGate.js';
import { ENTITLEMENT_CACHE_STORAGE_KEY } from './entitlement/entitlementState.js';
import { COMPANION_ENTITLEMENT_STORAGE_KEY } from './companionEntitlement.js';
import { ENTITLEMENT_OWNERSHIP_STORAGE_KEY } from './entitlement/entitlementOwnership.js';
import { ENTITLEMENT_MOCK_STORAGE_KEY } from './entitlement/mockEntitlementProvider.js';
import { MEMBERSHIP_DEVICE_CREDENTIAL_KEY } from './membershipDeviceCredential.js';
import { FIVE_MOMENTS_COMPASS_SEEN_KEY } from './fiveMomentsCompassGate.js';
import { WELLNESS_DISCLAIMER_SEEN_KEY } from './wellnessDisclaimerGate.js';
import { MOMENT_WHISPERS_SEEN_KEY } from './momentWhispersGate.js';
import { JOURNEY_LOG_STORAGE_KEY } from './journeyLogGate.js';
import { COMPANION_MERCH_STORAGE_KEY } from './companionMerch.js';
import { MINDFULNESS_SCROLL_STORAGE_KEY } from './mindfulnessScroll.js';
import { DAILY_WISDOM_STORAGE_KEY } from './DailyWisdomStore.js';
import { MUSTARD_SEED_SEAL_STORAGE_KEY } from './mustardSeedSeal.js';
import { CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY } from './contemplativeArchiveSeal.js';
import { DAILY_ZEN_QUOTE_POOL_V2_STORAGE_KEY } from './dailyZenQuote.js';
import { IDLE_COMPANION_PIP_STORAGE_KEY } from './idleCompanionPipGate.js';
import { FOCUS_COINS_STORAGE_KEY, FocusCoinsStore } from './focusCoinsStore.js';
import {
  FOCUS_ESSENCE_STORAGE_KEY,
  FocusEssenceStore
} from './FocusEssenceStore.js';
import { YPE_COMPANION_STYLE_STORAGE_KEY } from './yinPersonalizationEngine.js';
import { YPE_CLOUD_PERSONALIZATION_CONSENT_STORAGE_KEY } from './ypeCloudPersonalizationConsent.js';
import { YPE_PERSONALIZATION_PACK_STORAGE_KEY } from './ypePersonalizationPack.js';
import { QUIET_TOGETHER_STORAGE_KEY } from './quietTogetherPreference.js';
import { FOCUS_CIRCLE_STORAGE_KEY } from './focusCircleMembership.js';
import { FOCUS_CIRCLE_PRESENCE_SNAPSHOT_STORAGE_KEY } from './focusCirclePresence.js';
import { FOCUS_CIRCLE_WITNESS_RESPONDED_STORAGE_KEY } from './focusCircleWitness.js';
import { FOCUS_CIRCLE_PASSIVE_SHARE_STORAGE_KEY } from './focusCirclePassiveShare.js';
import { FOCUS_CIRCLE_WAS_HERE_MARK_STORAGE_KEY } from './focusCircleWasHere.js';
import {
  FOCUS_CIRCLE_IDENTITY_DRAFT_STORAGE_KEY,
  FOCUS_CIRCLE_IDENTITY_HIDDEN_STORAGE_KEY
} from './focusCircleIdentity.js';
import { CONFIDE_OBSERVATION_STORAGE_KEY } from './confide/confideObservationTelemetry.js';
import { CONFIDE_CONSENT_STORAGE_KEY } from './confide/confideConsent.js';
import { THOUGHT_DROP_LOCAL_AI_REPLIES_STORAGE_KEY } from './confide/thoughtDropLocalAiPreference.js';
import {
  GROWTH_JOURNAL_CONSENT_KEY,
  GROWTH_JOURNAL_STORAGE_KEY
} from './growthJournal/growthJournalStore.js';
import { CO_PRACTICE_RESEARCH_WEEK_LEDGER_KEY } from './coPracticeResearchWeekLedger.js';
import {
  CO_PRACTICE_RESEARCH_CONSENT_STORAGE_KEY,
  CO_PRACTICE_RESEARCH_DEV_FIXTURE_KEY
} from './coPracticeResearchConsent.js';
import { CO_PRACTICE_RESEARCH_LAST_POST_KEY } from './coPracticeResearchUpload.js';
import { CO_PRACTICE_RESEARCH_WEEKLY_SCHEDULE_KEY } from './coPracticeResearchWeeklySchedule.js';
import { CO_PRACTICE_RESEARCH_FIRST_SIT_PROMPT_KEY } from './coPracticeResearchFirstSitPrompt.js';
import { EMAIL_JOURNEY_SIT_COMPLETE_PROMPT_KEY } from './practiceBackup/emailJourneySitCompletePrompt.js';
import { SEASONAL_WHISPER_STORAGE_KEY } from './seasonal/seasonalWhisperGate.js';
import { DESKTOP_CHECKOUT_PENDING_STORAGE_KEY } from './desktopCheckoutPending.js';
import { RITUAL_RECIPE_STORAGE_KEY } from './ritualRecipe/ritualRecipeStore.js';
import { CUSTOM_RITUAL_STORAGE_KEY } from './customRitual/customRitualStore.js';
import { CUSTOM_RITUAL_SHARE_LOCAL_STORAGE_KEY } from './customRitual/customRitualShareClient.js';
import { RITUAL_RECIPE_ANALYTICS_OPT_IN_STORAGE_KEY } from './ritualRecipe/recipeAnalytics.js';
import { FOCUS_DURATION_STORAGE_KEY } from './focusDuration.js';
import { OPEN_ENDED_NUDGE_STORAGE_KEY } from './openEndedNudgePreference.js';
import { PRACTICE_PAPER_HIDDEN_KEY } from './practicePaperFacts.js';
import { AWAKEN_CHECKIN_STORAGE_KEY, recordAwakenCheckIn } from './awakenCheckInStore.js';
import { INVITE_OUTCOME_STORAGE_KEY } from './inviteOutcomeStore.js';
import { SESSION_DURATION_OFFER_STORAGE_KEY } from './coPracticeSessionJoinLedger.js';
import { PREF_STATE_READ_STORAGE_KEY } from './prefStateResolver.js';
import { CO_PRACTICE_GIFT_ART_STORAGE_KEY } from './coPracticeGiftArtCatalog.js';
import {
  FOCUS_DURATION_MANUAL_ANCHOR_STORAGE_KEY,
  YIN_ADAPTATION_STORAGE_KEY
} from './yinAdaptationStore.js';
import { ADAPTIVE_NEXT_PRACTICE_STORAGE_KEY } from './adaptiveNextPractice.js';
import { PRACTICE_BACKUP_OPT_IN_KEY } from './practiceBackup/practiceBackupSnapshot.js';
import { STABLE_PREFS_STORAGE_KEY } from './stablePrefsStore.js';
import { MENU_FAVORITES_STORAGE_KEY } from './menuFavoritesStore.js';
import {
  COLD_START_DIRECT_SIT_HINT_KEY,
  COLD_START_DIRECT_SIT_PENDING_KEY,
  COLD_START_GOAL_CHOICE_LOCAL_KEY,
  COLD_START_GOAL_OPTIONS_SEEN_KEY,
  COLD_START_GOAL_SEEN_KEY,
  COLD_START_GOAL_SESSION_KEY
} from './coldStartGoalGate.js';
import { COLD_START_STEPPED_HINTS_KEY } from './coldStartSteppedHintsState.js';
import { HOME_SANCTUARY_NAV_SEEN_KEY } from './homeSanctuaryNavGate.js';
import { COLLECTIONS_ART_BRIDGE_SEEN_KEY } from './collectionsArtBridgeGate.js';
import { LAST_HOME_PRACTICE_STORAGE_KEY } from './lastHomePractice.js';
import { GUIDED_MEDITATION_CATALOG_STORAGE_KEY } from './guidedMeditationCatalogOverlay.js';
import { PRACTICE_IMPRINT_STORAGE_KEY } from './practiceImprint.js';
import { BESIDE_SNAPSHOT_STORAGE_KEY } from './focusCircleBeside.js';
import { ZEN_SPACE_BACKDROP_STORAGE_KEY } from './zenSpaceBackdrop/zenSpaceBackdropCatalog.js';
import { QUIET_ROOM_DESK_ORNAMENTS_STORAGE_KEY } from './quietRoomDeskOrnaments.js';
import { QUIET_REFLECTION_STORAGE_KEY } from './quietReflection/quietReflectionStore.js';
import { INNER_CAPABILITY_STORAGE_KEY } from './localStateKeys.js';
import { REFLECTION_MOMENTS_STORAGE_KEY } from './reflectionCompanion/reflectionCompanionPersistentAdapter.js';
import {
  QUIET_MOMENTS_STORAGE_KEY,
  APPLE_FOCUS_STORAGE_KEY,
  QUIET_WISDOM_COLLECTION_STORAGE_KEY,
  ICLOUD_AUTO_BACKUP_STORAGE_KEY
} from './localStateKeys.js';
import {
  CLARITY_MOMENTS_STORAGE_KEY,
  CLARITY_MOMENTS_PROMPT_PREF_STORAGE_KEY
} from './clarityMoments/clarityMomentsStore.js';
import {
  FOCUS_TIGER_LOCAL_STORAGE_KEYS,
  HOME_LAYOUT_V2_STORAGE_KEY,
  HOME_V2_TOPBAR_EXPANDED_STORAGE_KEY,
  clearAllFocusTigerLocalState,
  clearDevResetSessionState,
  markDevResetToast,
  consumeDevResetToast,
  markDevBootIdle,
  consumeDevBootIdle,
  DEV_RESET_TOAST_SESSION_KEY,
  DEV_BOOT_IDLE_SESSION_KEY,
  PAID_FEATURE_TRIAL_COUNTS_V1
} from './localStateKeys.js';
import { COMPANION_CHANNEL_RECENT_IDS_KEY } from './companionChannelCopyPicker.js';

function createMapStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    _map: map
  };
}

/**
 * AmbientSoundscapeUI 的 key（不从此处 import UI 模块，避免 node 测拖进 DOM/i18n）。
 * 须与 `AmbientSoundscapeUI.AMBIENT_NUDGE_STORAGE_KEY` / SHARED_RESOURCES 字面量一致。
 */
const AMBIENT_NUDGE_STORAGE_KEY = 'focus-tiger.ambient-nudge.seen.v1';
const AMBIENT_PREF_STORAGE_KEY = 'focus-tiger.ambient-pref.v1';
const SESSION_CUE_PREF_STORAGE_KEY = 'focus-tiger.session-cues.v1';
const SYSTEM_TTS_PREF_STORAGE_KEY = 'focus-tiger.system-tts-pref.v1';
const YIN_SPEAKS_WITH_YOU_STORAGE_KEY = 'focus-tiger.yin-speaks-with-you.v1';

/** 各模块导出的 localStorage key —— 与白名单必须集合相等。 */
const MODULE_LOCAL_STORAGE_KEYS = Object.freeze([
  DAILY_COMPLETION_STORAGE_KEY,
  FOCUS_SESSION_END_STORAGE_KEY,
  PRACTICE_DAYS_STORAGE_KEY,
  LOTUS_POND_STORAGE_KEY,
  GROWTH_JOURNEY_STAGE_FLOOR_KEY,
  GROWTH_JOURNEY_FOCUS_STAGE_KEY,
  GROWTH_STATE_STORAGE_KEY,
  MILESTONE_GLOW_STORAGE_KEY,
  RITUAL_COMPLETION_STORAGE_KEY,
  HONESTY_BRIDGE_STORAGE_KEY,
  RETENTION_FUNNEL_STORAGE_KEY,
  BRAND_YIN_WAY_FIRST_REFLECT_STORAGE_KEY,
  INTENTION_STORAGE_KEY,
  REFLECTION_STORAGE_KEY,
  PRESENCE_SIGNALS_STORAGE_KEY,
  PRESENCE_SIGNALS_DISCLOSURE_SEEN_KEY,
  PRESENCE_FREETEXT_L3_CONSENT_KEY,
  COMPANION_MODE_STORAGE_KEY,
  COLD_START_GOAL_SEEN_KEY,
  COLD_START_GOAL_OPTIONS_SEEN_KEY,
  COLD_START_DIRECT_SIT_HINT_KEY,
  COLD_START_DIRECT_SIT_PENDING_KEY,
  COLD_START_STEPPED_HINTS_KEY,
  HOME_SANCTUARY_NAV_SEEN_KEY,
  COLLECTIONS_ART_BRIDGE_SEEN_KEY,
  REMINDER_QUOTA_STORAGE_KEY,
  IN_APP_NOTIFICATION_STORAGE_KEY,
  REMINDER_PREFERENCE_STORAGE_KEY,
  RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY,
  ICS_REMINDER_SEQUENCE_STORAGE_KEY,
  WORK_END_PREFERENCE_STORAGE_KEY,
  WORK_END_INVITE_DAY_STORAGE_KEY,
  DESK_START_PREFERENCE_STORAGE_KEY,
  DESK_START_INVITE_DAY_STORAGE_KEY,
  EVENING_PRACTICE_FACTS_CONSENT_KEY,
  EVENING_PRACTICE_FACTS_KEY,
  HINTS_SEEN_STORAGE_KEY,
  DISCOVERY_IDLE_PASS_STORAGE_KEY,
  AMBIENT_NUDGE_STORAGE_KEY,
  AMBIENT_PREF_STORAGE_KEY,
  SESSION_CUE_PREF_STORAGE_KEY,
  SYSTEM_TTS_PREF_STORAGE_KEY,
  YIN_SPEAKS_WITH_YOU_STORAGE_KEY,
  LOCALE_PREFERENCE_STORAGE_KEY,
  LOCALE_GREETING_STORAGE_KEY,
  SCENE_ANIM_COOLDOWN_STORAGE_KEY,
  SCENE_ANIM_DAILY_STORAGE_KEY,
  FLOWER_WELCOME_STORAGE_KEY,
  FLOWER_WELCOME_FLAG_STORAGE_KEY,
  IDLE_YIN_TAP_HINT_STORAGE_KEY,
  MINDFLOW_NEBULA_ENABLED_STORAGE_KEY,
  PRESENCE_FIELD_ENABLED_STORAGE_KEY,
  TIP_JAR_STORAGE_KEY,
  CONTEXTUAL_TEA_TIP_STORAGE_KEY,
  MONETIZATION_FUNNEL_STORAGE_KEY,
  MONETIZATION_FUNNEL_OPT_IN_STORAGE_KEY,
  NEWSLETTER_CAPTURE_STORAGE_KEY,
  NEWSLETTER_DIGEST_SEEN_STORAGE_KEY,
  SYSTEM_MAINT_SEEN_STORAGE_KEY,
  OPEN_ENDED_NUDGE_STORAGE_KEY,
  SANCTUARY_STORAGE_KEY,
  ENTITLEMENT_CACHE_STORAGE_KEY,
  COMPANION_ENTITLEMENT_STORAGE_KEY,
  ENTITLEMENT_OWNERSHIP_STORAGE_KEY,
  ENTITLEMENT_MOCK_STORAGE_KEY,
  MEMBERSHIP_DEVICE_CREDENTIAL_KEY,
  FIVE_MOMENTS_COMPASS_SEEN_KEY,
  WELLNESS_DISCLAIMER_SEEN_KEY,
  MOMENT_WHISPERS_SEEN_KEY,
  JOURNEY_LOG_STORAGE_KEY,
  COMPANION_MERCH_STORAGE_KEY,
  MINDFULNESS_SCROLL_STORAGE_KEY,
  PRACTICE_BACKUP_OPT_IN_KEY,
  PRACTICE_PAPER_HIDDEN_KEY,
  STABLE_PREFS_STORAGE_KEY,
  MENU_FAVORITES_STORAGE_KEY,
  DAILY_WISDOM_STORAGE_KEY,
  MUSTARD_SEED_SEAL_STORAGE_KEY,
  CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY,
  DAILY_ZEN_QUOTE_POOL_V2_STORAGE_KEY,
  IDLE_COMPANION_PIP_STORAGE_KEY,
  FOCUS_COINS_STORAGE_KEY,
  FOCUS_ESSENCE_STORAGE_KEY,
  YPE_COMPANION_STYLE_STORAGE_KEY,
  YPE_CLOUD_PERSONALIZATION_CONSENT_STORAGE_KEY,
  YPE_PERSONALIZATION_PACK_STORAGE_KEY,
  QUIET_TOGETHER_STORAGE_KEY,
  FOCUS_CIRCLE_STORAGE_KEY,
  FOCUS_CIRCLE_PRESENCE_SNAPSHOT_STORAGE_KEY,
  FOCUS_CIRCLE_WITNESS_RESPONDED_STORAGE_KEY,
  FOCUS_CIRCLE_PASSIVE_SHARE_STORAGE_KEY,
  FOCUS_CIRCLE_WAS_HERE_MARK_STORAGE_KEY,
  FOCUS_CIRCLE_IDENTITY_DRAFT_STORAGE_KEY,
  FOCUS_CIRCLE_IDENTITY_HIDDEN_STORAGE_KEY,
  FOCUS_DURATION_STORAGE_KEY,
  AWAKEN_CHECKIN_STORAGE_KEY,
  INVITE_OUTCOME_STORAGE_KEY,
  SESSION_DURATION_OFFER_STORAGE_KEY,
  PREF_STATE_READ_STORAGE_KEY,
  CO_PRACTICE_GIFT_ART_STORAGE_KEY,
  YIN_ADAPTATION_STORAGE_KEY,
  ADAPTIVE_NEXT_PRACTICE_STORAGE_KEY,
  FOCUS_DURATION_MANUAL_ANCHOR_STORAGE_KEY,
  CONFIDE_OBSERVATION_STORAGE_KEY,
  THOUGHT_DROP_LOCAL_AI_REPLIES_STORAGE_KEY,
  CONFIDE_CONSENT_STORAGE_KEY,
  GROWTH_JOURNAL_STORAGE_KEY,
  GROWTH_JOURNAL_CONSENT_KEY,
  INNER_MIRROR_STORAGE_KEY,
  CO_PRACTICE_RESEARCH_WEEK_LEDGER_KEY,
  CO_PRACTICE_RESEARCH_CONSENT_STORAGE_KEY,
  CO_PRACTICE_RESEARCH_LAST_POST_KEY,
  CO_PRACTICE_RESEARCH_WEEKLY_SCHEDULE_KEY,
  CO_PRACTICE_RESEARCH_FIRST_SIT_PROMPT_KEY,
  EMAIL_JOURNEY_SIT_COMPLETE_PROMPT_KEY,
  CO_PRACTICE_RESEARCH_DEV_FIXTURE_KEY,
  'focus-tiger.session-presence-ring.v1',
  T54_RESEARCH_LOG_STORAGE_KEY,
  T54_RESEARCH_CONSENT_STORAGE_KEY,
  LAST_POST_FINGERPRINT_KEY,
  SEASONAL_WHISPER_STORAGE_KEY,
  DESKTOP_CHECKOUT_PENDING_STORAGE_KEY,
  RITUAL_RECIPE_STORAGE_KEY,
  RITUAL_RECIPE_ANALYTICS_OPT_IN_STORAGE_KEY,
  CUSTOM_RITUAL_STORAGE_KEY,
  CUSTOM_RITUAL_SHARE_LOCAL_STORAGE_KEY,
  COMPANION_CHANNEL_RECENT_IDS_KEY,
  CONTEMPLATIVE_INQUIRY_STORAGE_KEY,
  DAILY_NOTICING_STORAGE_KEY,
  HEALTH_SHORTCUT_LOG_ENABLED_KEY,
  HOME_LAYOUT_V2_STORAGE_KEY,
  HOME_V2_TOPBAR_EXPANDED_STORAGE_KEY,
  LAST_HOME_PRACTICE_STORAGE_KEY,
  GUIDED_MEDITATION_CATALOG_STORAGE_KEY,
  PRACTICE_IMPRINT_STORAGE_KEY,
  BESIDE_SNAPSHOT_STORAGE_KEY,
  ZEN_SPACE_BACKDROP_STORAGE_KEY,
  QUIET_ROOM_DESK_ORNAMENTS_STORAGE_KEY,
  QUIET_REFLECTION_STORAGE_KEY,
  INNER_CAPABILITY_STORAGE_KEY,
  CLARITY_MOMENTS_STORAGE_KEY,
  CLARITY_MOMENTS_PROMPT_PREF_STORAGE_KEY,
  REFLECTION_MOMENTS_STORAGE_KEY,
  QUIET_MOMENTS_STORAGE_KEY,
  APPLE_FOCUS_STORAGE_KEY,
  QUIET_WISDOM_COLLECTION_STORAGE_KEY,
  ICLOUD_AUTO_BACKUP_STORAGE_KEY,
  COLD_START_GOAL_CHOICE_LOCAL_KEY,
  TRAY_TODAY_SAT_ENABLED_KEY,
  COMPANION_RHYTHM_STORAGE_KEY
]);

test('whitelist matches every module STORAGE_KEY (no orphan / no missing)', () => {
  const whitelist = new Set(FOCUS_TIGER_LOCAL_STORAGE_KEYS);
  const modules = new Set(MODULE_LOCAL_STORAGE_KEYS);

  assert.equal(whitelist.size, FOCUS_TIGER_LOCAL_STORAGE_KEYS.length, 'whitelist has duplicates');
  assert.equal(modules.size, MODULE_LOCAL_STORAGE_KEYS.length, 'module keys have duplicates');

  for (const key of modules) {
    assert.ok(whitelist.has(key), `whitelist missing module key: ${key}`);
  }
  for (const key of whitelist) {
    assert.ok(modules.has(key), `whitelist orphan (no module export): ${key}`);
  }
});

test('FOCUS_TIGER_LOCAL_STORAGE_KEYS stays kebab focus-tiger.*.v1 style', () => {
  for (const key of FOCUS_TIGER_LOCAL_STORAGE_KEYS) {
    assert.match(key, /^focus-tiger\.[a-z0-9.-]+\.v1$/);
  }
});

test('clearAllFocusTigerLocalState clears T52 awaken check-in records', () => {
  const storage = createMapStorage();
  const original = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage
  });
  try {
    recordAwakenCheckIn('ease', {
      sessionId: 'sit-clear-test',
      phase: 'end',
      ts: Date.UTC(2026, 9, 25, 12, 0, 0)
    });
    assert.ok(storage.getItem(AWAKEN_CHECKIN_STORAGE_KEY));
    clearAllFocusTigerLocalState(storage);
    assert.equal(storage.getItem(AWAKEN_CHECKIN_STORAGE_KEY), null);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: original
    });
  }
});

test('clearAllFocusTigerLocalState removes every known Focus Tiger key', () => {
  const storage = createMapStorage();
  for (const key of FOCUS_TIGER_LOCAL_STORAGE_KEYS) {
    storage.setItem(key, 'dirty');
  }
  storage.setItem('unrelated.app.v1', 'keep');

  const cleared = clearAllFocusTigerLocalState(storage);
  assert.equal(cleared.length, FOCUS_TIGER_LOCAL_STORAGE_KEYS.length);
  for (const key of FOCUS_TIGER_LOCAL_STORAGE_KEYS) {
    assert.equal(storage.getItem(key), null);
  }
  assert.equal(storage.getItem('unrelated.app.v1'), 'keep');
});

test('clearAllFocusTigerLocalState → stores read as new user (zero / unseen)', () => {
  const storage = createMapStorage();

  const dirtyCompletions = new DailyCompletionStore({ storage });
  dirtyCompletions.recordCompletion(20);
  assert.equal(dirtyCompletions.hasCompletedToday(), true);

  const dirtyPractice = new PracticeDaysStore({ storage });
  dirtyPractice.markToday();
  assert.ok(dirtyPractice.getRecentStreakDays() >= 1);

  const dirtyLotus = new LotusPondStore({ storage });
  dirtyLotus.addMinutes(25);
  assert.equal(dirtyLotus.getVisibleBloomCount(), 1);

  const dirtyCoins = new FocusCoinsStore({ storage });
  dirtyCoins.commitGrant({ points: 5 });
  assert.equal(dirtyCoins.getBalance(), 5);

  const dirtyEssence = new FocusEssenceStore({ storage });
  dirtyEssence.commitGrant({ points: 7 });
  assert.equal(dirtyEssence.getTotal(), 7);

  const dirtyBridge = new HonestyBridgeStore({ storage });
  dirtyBridge.markShown();
  assert.equal(dirtyBridge.hasShownToday(), true);

  const dirtyRetention = new RetentionFunnelStore({
    storage,
    track: () => {}
  });
  dirtyRetention.noteAppOpen();
  assert.ok(dirtyRetention.getState().firstOpenAt != null);

  const dirtyQuota = new ReminderQuotaManager({ storage, dailyLimit: 3 });
  assert.equal(dirtyQuota.tryConsume(), true);
  assert.equal(dirtyQuota.tryConsume(), true);
  assert.equal(dirtyQuota.tryConsume(), true);
  assert.equal(dirtyQuota.tryConsume(), false);

  assert.equal(
    setReminderPreference({ hour: 18, minute: 0 }, { storage }),
    true
  );
  assert.deepEqual(getReminderPreference({ storage }), {
    hour: 18,
    minute: 0
  });

  storage.setItem(COMPANION_MODE_STORAGE_KEY, 'stay');
  storage.setItem(INTENTION_STORAGE_KEY, JSON.stringify([{ text: 'x' }]));
  storage.setItem(REFLECTION_STORAGE_KEY, JSON.stringify([{ text: 'y' }]));
  storage.setItem(AMBIENT_NUDGE_STORAGE_KEY, '1');
  storage.setItem(
    AMBIENT_PREF_STORAGE_KEY,
    JSON.stringify({ enabled: false, trackId: 'rain' })
  );
  storage.setItem(
    SESSION_CUE_PREF_STORAGE_KEY,
    JSON.stringify({
      sessionStartBellEnabled: false,
      sessionEndBellEnabled: false
    })
  );

  const hintsBag = {
    getItem: (k) => storage.getItem(k),
    setItem: (k, v) => storage.setItem(k, v),
    removeItem: (k) => storage.removeItem(k)
  };
  const dirtyHints = createHintsSeenStore(
    () => JSON.parse(hintsBag.getItem(HINTS_SEEN_STORAGE_KEY) || '{}'),
    (value) => hintsBag.setItem(HINTS_SEEN_STORAGE_KEY, JSON.stringify(value))
  );
  dirtyHints.markSeen('sit-button');
  assert.equal(dirtyHints.isSeen('sit-button'), true);

  clearAllFocusTigerLocalState(storage);

  // 新实例 = 刷新后的新用户（内存缓存不会自动失效）
  const freshCompletions = new DailyCompletionStore({ storage });
  assert.equal(freshCompletions.hasCompletedToday(), false);
  assert.deepEqual(freshCompletions.getTodaySessions(), []);

  const freshPractice = new PracticeDaysStore({ storage });
  assert.equal(freshPractice.getRecentStreakDays(), 0);
  assert.equal(freshPractice.getRingFilled(7), 0);

  const freshLotus = new LotusPondStore({ storage });
  assert.equal(freshLotus.getLifetimeMinutes(), 0);
  assert.equal(freshLotus.getVisibleBloomCount(), 0);

  const freshCoins = new FocusCoinsStore({ storage });
  assert.equal(freshCoins.getBalance(), 0);
  assert.deepEqual(freshCoins.getSnapshot().ownedIds, []);
  assert.equal(freshCoins.getSnapshot().equippedTitle, null);

  const freshEssence = new FocusEssenceStore({ storage });
  assert.equal(freshEssence.getTotal(), 0);

  const freshBridge = new HonestyBridgeStore({ storage });
  assert.equal(freshBridge.hasShownToday(), false);

  const freshRetention = new RetentionFunnelStore({ storage });
  assert.equal(freshRetention.getState().firstOpenAt, null);

  const freshQuota = new ReminderQuotaManager({ storage, dailyLimit: 3 });
  assert.equal(freshQuota.tryConsume(), true);

  assert.equal(getReminderPreference({ storage }), null);

  assert.equal(storage.getItem(COMPANION_MODE_STORAGE_KEY), null);
  assert.equal(storage.getItem(INTENTION_STORAGE_KEY), null);
  assert.equal(storage.getItem(REFLECTION_STORAGE_KEY), null);
  assert.equal(storage.getItem(AMBIENT_NUDGE_STORAGE_KEY), null);
  assert.equal(storage.getItem(AMBIENT_PREF_STORAGE_KEY), null);
  assert.equal(storage.getItem(SESSION_CUE_PREF_STORAGE_KEY), null);

  const freshHints = createHintsSeenStore(
    () => JSON.parse(storage.getItem(HINTS_SEEN_STORAGE_KEY) || '{}'),
    (value) => storage.setItem(HINTS_SEEN_STORAGE_KEY, JSON.stringify(value))
  );
  assert.equal(freshHints.isSeen('sit-button'), false);
});

test('clearDevResetSessionState removes cold-start goal session choice', () => {
  const session = createMapStorage({
    [COLD_START_GOAL_SESSION_KEY]: 'focus'
  });
  clearDevResetSessionState(session);
  assert.equal(session.getItem(COLD_START_GOAL_SESSION_KEY), null);
});

test('dev session flags are one-shot consume (sessionStorage, not wiped by clear)', () => {
  const session = createMapStorage();
  const local = createMapStorage({
    [DAILY_COMPLETION_STORAGE_KEY]: '{"sessions":[]}'
  });

  markDevResetToast(session);
  markDevBootIdle(session);
  clearAllFocusTigerLocalState(local);

  // clear 只动 localStorage；session 标记仍在，供刷新后 toast / idle boot
  assert.equal(session.getItem(DEV_RESET_TOAST_SESSION_KEY), '1');
  assert.equal(session.getItem(DEV_BOOT_IDLE_SESSION_KEY), '1');
  assert.equal(local.getItem(DAILY_COMPLETION_STORAGE_KEY), null);

  assert.equal(consumeDevResetToast(session), true);
  assert.equal(consumeDevResetToast(session), false);
  assert.equal(consumeDevBootIdle(session), true);
  assert.equal(consumeDevBootIdle(session), false);
});

test('paid-feature trial key is registered but stays outside the focus-tiger.*.v1 reset whitelist', () => {
  assert.equal(PAID_FEATURE_TRIAL_COUNTS_V1, 'samatia.paid-feature-trials.v1');
  assert.equal(/^focus-tiger\.[a-z0-9.-]+\.v1$/.test(PAID_FEATURE_TRIAL_COUNTS_V1), false);
  assert.equal(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(PAID_FEATURE_TRIAL_COUNTS_V1), false);
  const storage = createMapStorage();
  storage.setItem(PAID_FEATURE_TRIAL_COUNTS_V1, '{"personal_rituals":2}');
  clearAllFocusTigerLocalState(storage);
  assert.equal(storage.getItem(PAID_FEATURE_TRIAL_COUNTS_V1), '{"personal_rituals":2}');
});

test('reflection moments key is registered for reset and classified in local backup registry', async () => {
  const { LOCAL_BACKUP_EXCLUDE_ROWS, PRACTICE_BACKUP_EXPORT_KEYS } = await import(
    './practiceBackup/localBackupStorageRegistry.js'
  );
  assert.equal(REFLECTION_MOMENTS_STORAGE_KEY, 'focus-tiger.reflection-moments.v1');
  assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(REFLECTION_MOMENTS_STORAGE_KEY));
  const rows = LOCAL_BACKUP_EXCLUDE_ROWS.filter((row) => row.key === REFLECTION_MOMENTS_STORAGE_KEY);
  assert.equal(rows.length, 0);
  assert.equal(PRACTICE_BACKUP_EXPORT_KEYS.filter((key) => key === REFLECTION_MOMENTS_STORAGE_KEY).length, 1);

  const storage = createMapStorage({
    [REFLECTION_MOMENTS_STORAGE_KEY]: '{"moments":[]}',
    unrelated: 'keep'
  });
  clearAllFocusTigerLocalState(storage);
  assert.equal(storage.getItem(REFLECTION_MOMENTS_STORAGE_KEY), null);
  assert.equal(storage.getItem('unrelated'), 'keep');
});

test('quiet moments and apple focus keys are registered for reset and exported in local backup', async () => {
  const { LOCAL_BACKUP_EXCLUDE_ROWS, PRACTICE_BACKUP_EXPORT_KEYS } = await import(
    './practiceBackup/localBackupStorageRegistry.js'
  );
  const { QUIET_MOMENTS_STORAGE_KEY, APPLE_FOCUS_STORAGE_KEY } = await import('./localStateKeys.js');
  assert.equal(QUIET_MOMENTS_STORAGE_KEY, 'focus-tiger.quiet-moments.v1');
  assert.equal(APPLE_FOCUS_STORAGE_KEY, 'focus-tiger.apple-focus.v1');
  for (const key of [QUIET_MOMENTS_STORAGE_KEY, APPLE_FOCUS_STORAGE_KEY]) {
    assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(key), key);
    assert.equal(LOCAL_BACKUP_EXCLUDE_ROWS.filter((row) => row.key === key).length, 0, key);
    assert.equal(PRACTICE_BACKUP_EXPORT_KEYS.filter((k) => k === key).length, 1, key);
  }

  const storage = createMapStorage({
    [QUIET_MOMENTS_STORAGE_KEY]: '{"version":1}',
    [APPLE_FOCUS_STORAGE_KEY]: '{"version":1}',
    unrelated: 'keep'
  });
  clearAllFocusTigerLocalState(storage);
  assert.equal(storage.getItem(QUIET_MOMENTS_STORAGE_KEY), null);
  assert.equal(storage.getItem(APPLE_FOCUS_STORAGE_KEY), null);
  assert.equal(storage.getItem('unrelated'), 'keep');
});

test('quiet wisdom collection key is registered for reset and exported in local backup', async () => {
  const { LOCAL_BACKUP_EXCLUDE_ROWS, PRACTICE_BACKUP_EXPORT_KEYS } = await import(
    './practiceBackup/localBackupStorageRegistry.js'
  );
  const { QUIET_WISDOM_COLLECTION_STORAGE_KEY } = await import('./localStateKeys.js');
  assert.equal(QUIET_WISDOM_COLLECTION_STORAGE_KEY, 'focus-tiger.quiet-wisdom-collection.v1');
  assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(QUIET_WISDOM_COLLECTION_STORAGE_KEY));
  assert.equal(
    LOCAL_BACKUP_EXCLUDE_ROWS.filter((row) => row.key === QUIET_WISDOM_COLLECTION_STORAGE_KEY).length,
    0
  );
  assert.equal(
    PRACTICE_BACKUP_EXPORT_KEYS.filter((k) => k === QUIET_WISDOM_COLLECTION_STORAGE_KEY).length,
    1
  );

  const storage = createMapStorage({
    [QUIET_WISDOM_COLLECTION_STORAGE_KEY]: '[]',
    unrelated: 'keep'
  });
  clearAllFocusTigerLocalState(storage);
  assert.equal(storage.getItem(QUIET_WISDOM_COLLECTION_STORAGE_KEY), null);
  assert.equal(storage.getItem('unrelated'), 'keep');
});
