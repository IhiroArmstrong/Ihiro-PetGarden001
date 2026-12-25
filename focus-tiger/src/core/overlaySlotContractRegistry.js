/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Overlay slot arbitration — machine-readable contract registry (SSOT).
 *
 * Tap / enter-sleep occupancy: `overlaySlotArbitration.js` derive* + `main.js`
 * `buildLiveOverlaySnapshot`. UI occupancy file ↔ id scan + O-04 surface:
 * `scripts/overlay-contract-ui-check.js` / `overlayUiSurfaceContract.js`.
 *
 * @see docs/DOC_CODE_CONTRACT.md
 * @see overlaySlotArbitration.js
 */

export const OVERLAY_SOURCES = Object.freeze({
  ARRIVAL: 'arrival',
  REFLECTION: 'reflection',
  HONESTY_PANEL: 'honesty-panel',
  HONESTY_BRIDGE: 'honesty-bridge',
  HONESTY_PROMPT: 'honesty-prompt',
  MICRO_RITUAL: 'micro-ritual',
  CUSTOM_RITUAL: 'custom-ritual',
  RITUAL_FLOW: 'ritual-flow',
  FOCUS_DURATION_PICKER: 'focus-duration-picker',
  COMPANION_PICKER: 'companion-picker',
  GROWTH_COMPASS: 'growth-compass',
  GROUND_EXERCISE_CHOICE: 'ground-exercise-choice',
  GUIDED_MEDITATION: 'guided-meditation',
  GROWTH_MUSTARD_SEED: 'growth-mustard-seed',
  GROWTH_PRACTICE_IMPRINT: 'growth-practice-imprint',
  GROWTH_CO_PRACTICE_GIFT_ART: 'growth-co-practice-gift-art',
  REMINDER_BANNER: 'reminder-banner',
  TODAY_DIRECTION_OPTIONS_BANNER: 'today-direction-options-banner',
  TEA_BUBBLE: 'tea-bubble',
  FLOWER_WELCOME: 'flower-welcome',
  MOMENT_WHISPER: 'moment-whisper',
  FOCUS_AWARENESS: 'focus-awareness',
  AWAKEN_INVITE: 'awaken-invite',
  AWAKEN_CHECK_IN: 'awaken-check-in',
  WORK_END_INVITE: 'work-end-invite',
  DESK_START_INVITE: 'desk-start-invite',
  PRACTICE_STUDY_FIRST_SIT_INVITE: 'practice-study-first-sit-invite',
  EMAIL_JOURNEY_SIT_PROMPT: 'email-journey-sit-complete-prompt',
  CALM_ACTION_RECOVER: 'calm-action-recover',
  CALM_ACTION_ARRIVE: 'calm-action-arrive',
  TRANSITION_MOMENT: 'transition-moment',
  RECOVER_RESET_PRACTICE: 'recover-reset-practice',
  ONBOARDING_HINT: 'onboarding-hint',
  WELLNESS_FIRST: 'wellness-first',
  COLD_START_GOAL: 'cold-start-goal',
  SOFT_UPDATE: 'soft-update',
  SEASONAL_WHISPER: 'seasonal-whisper',
  CONFIDE: 'confide',
  DAILY_NOTICING: 'daily-noticing',
  PRIVACY_SHEET: 'privacy-sheet',
  PURPOSE_CARD: 'purpose-card',
  JOURNEY_LOG: 'journey-log',
  HELP_CENTER: 'help-center',
  GROWTH_JOURNEY_DETAIL: 'growth-journey-detail',
  YIN_COIN: 'yin-coin',
  DAILY_QUOTE: 'daily-quote',
  CONTEMPLATIVE_INQUIRY: 'contemplative-inquiry',
  WALLPAPERS: 'wallpapers',
  ART_COLLECTION: 'art-collection',
  ZEN_CINEMA: 'zen-cinema',
  NEWSLETTER: 'newsletter',
  PRESENCE_SIGNALS: 'presence-signals',
  PRACTICE_MARKS: 'practice-marks',
  MY_PRACTICES_LIBRARY: 'my-practices-library',
  FOCUS_CIRCLE_WITNESS_LEAVE: 'focus-circle-witness-leave',
  FOCUS_CIRCLE_WITNESS_RESPOND: 'focus-circle-witness-respond',
  LANGUAGE_PREF: 'language-pref',
  SUPPORT_MODAL: 'support-modal',
  TIP_JAR: 'tip-jar',
  SANCTUARY: 'sanctuary',
  MEMBERSHIP: 'membership',
  IN_APP_NOTIFICATIONS: 'in-app-notifications'
});

export const OVERLAY_SLOT_KIND = Object.freeze({
  VISUAL_PRIMARY: 'visual-primary',
  VISUAL_SECONDARY: 'visual-secondary',
  GROWTH_CARD: 'growth-card',
  HINT: 'hint',
  BUSY_ONLY: 'busy-only',
  EPHEMERAL: 'ephemeral'
});

export const OVERLAY_OUTSIDE_DISMISS = Object.freeze({
  BLANK_CLOSES: 'blank-closes',
  SB19_HOLD: 'sb19-hold',
  BACKDROP_ONLY: 'backdrop-only',
  NONE: 'none'
});

export const OVERLAY_DORMANT_WAKE = Object.freeze({
  REQUIRED: 'required',
  NOT_NEEDED: 'not-needed'
});

/**
 * @typedef {object} OverlaySourceContract
 * @property {string} id
 * @property {string} kind
 * @property {number} tier
 * @property {string} readers
 * @property {boolean} blocksIdleYinTap
 * @property {boolean} blocksEnterSleep
 * @property {string} outsideDismiss `OVERLAY_OUTSIDE_DISMISS.*`
 * @property {string} dismissRoot CSS id / node the outside-dismiss contains() must use
 * @property {string} dormantWakeOnOpen `OVERLAY_DORMANT_WAKE.*`
 * @property {string|null} snapshotField `OverlaySnapshot` boolean field
 */

/**
 * @param {OverlaySourceContract} row
 * @returns {OverlaySourceContract}
 */
function contract(row) {
  return Object.freeze({
    blocksIdleYinTap: false,
    blocksEnterSleep: false,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.NONE,
    dismissRoot: '',
    dormantWakeOnOpen: OVERLAY_DORMANT_WAKE.NOT_NEEDED,
    snapshotField: null,
    ...row
  });
}

/** @type {ReadonlyArray<OverlaySourceContract>} */
export const OVERLAY_SOURCE_CONTRACTS = Object.freeze([
  contract({
    id: OVERLAY_SOURCES.ARRIVAL,
    kind: OVERLAY_SLOT_KIND.VISUAL_PRIMARY,
    tier: 1,
    readers: 'sessionChromeSync postSession source; sceneAnim overlayBusy',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#arrival-practice',
    snapshotField: 'arrivalOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.REFLECTION,
    kind: OVERLAY_SLOT_KIND.VISUAL_PRIMARY,
    tier: 2,
    readers: 'sessionChromeSync postSession source; reminder busy',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.SB19_HOLD,
    dismissRoot: '#tiger-reflection-moment',
    snapshotField: 'reflectionOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.RITUAL_FLOW,
    kind: OVERLAY_SLOT_KIND.VISUAL_PRIMARY,
    tier: 3,
    readers: 'sessionChromeSync postSession source',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    snapshotField: 'ritualFlowOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.MICRO_RITUAL,
    kind: OVERLAY_SLOT_KIND.VISUAL_PRIMARY,
    tier: 4,
    readers: 'sessionChromeSync postSession source; reminder busy',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    snapshotField: 'microRitualOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.CUSTOM_RITUAL,
    kind: OVERLAY_SLOT_KIND.VISUAL_PRIMARY,
    tier: 4,
    readers:
      'custom ritual playback HUD; overlayBusy aligns MicroRitual / Guided Meditation',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    snapshotField: 'customRitualOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.HONESTY_PANEL,
    kind: OVERLAY_SLOT_KIND.VISUAL_PRIMARY,
    tier: 5,
    readers:
      'Honesty duration/breath/thanks tap busy; all non-hidden phases enter-sleep',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#honesty-checkin',
    dormantWakeOnOpen: OVERLAY_DORMANT_WAKE.REQUIRED,
    snapshotField: null
  }),
  contract({
    id: OVERLAY_SOURCES.FOCUS_DURATION_PICKER,
    kind: OVERLAY_SLOT_KIND.VISUAL_PRIMARY,
    tier: 6,
    readers: 'sessionChromeSync postSession source',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    snapshotField: 'focusDurationPickerOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.COMPANION_PICKER,
    kind: OVERLAY_SLOT_KIND.VISUAL_PRIMARY,
    tier: 7,
    readers: 'moment whisper / awareness busy',
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#session-start-dock',
    snapshotField: 'companionPickerOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.HONESTY_BRIDGE,
    kind: OVERLAY_SLOT_KIND.VISUAL_PRIMARY,
    tier: 8,
    readers: 'Honesty Yes/No bridge; confide gate',
    snapshotField: 'honestyBridgeVisible'
  }),
  contract({
    id: OVERLAY_SOURCES.HONESTY_PROMPT,
    kind: OVERLAY_SLOT_KIND.BUSY_ONLY,
    tier: 9,
    readers:
      'Idle Honesty entry; NOT postSessionOverlay; tea/reminder busy (target)',
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#honesty-checkin',
    snapshotField: null
  }),
  contract({
    id: OVERLAY_SOURCES.COLD_START_GOAL,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 10,
    readers: 'Cold-start goal card; first-run defer queue after flower bubble',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#why-samatia-deck-card',
    snapshotField: 'coldStartGoalOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.GROWTH_COMPASS,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 10,
    readers: 'Five Moments Compass; growth preempt family',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#five-moments-compass',
    snapshotField: 'compassOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.GROUND_EXERCISE_CHOICE,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 10,
    readers: 'GroundExerciseChoiceUI.open (Idle menu → Feel the Ground / Look Around)',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#ground-exercise-choice',
    snapshotField: 'groundExerciseChoiceOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.GUIDED_MEDITATION,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 10,
    readers: 'GuidedMeditationUI.open (Idle menu → Guided meditation)',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#guided-meditation',
    snapshotField: 'guidedMeditationOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.GROWTH_MUSTARD_SEED,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 10,
    readers: 'Mustard Seed seal card; postSession source',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#mustard-seed-seal-card',
    snapshotField: 'mustardSeedOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.GROWTH_PRACTICE_IMPRINT,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 10,
    readers: 'Practice Imprint memorial card; postSession + Collections re-read',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#practice-imprint-card',
    snapshotField: 'practiceImprintOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.GROWTH_CO_PRACTICE_GIFT_ART,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 10,
    readers: 'Co-practice gift-art card; after mustard and imprint',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#co-practice-gift-art-card',
    snapshotField: 'giftArtOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.CONFIDE,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 11,
    readers: 'Confide to Yin; idle tap + enter-sleep; dormantWake on open',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.SB19_HOLD,
    dismissRoot: '#confide-to-yin-card',
    dormantWakeOnOpen: OVERLAY_DORMANT_WAKE.REQUIRED,
    snapshotField: 'confideOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.DAILY_NOTICING,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 11,
    readers: 'T105 Daily Noticing; fixed prompts; zero generate',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#daily-noticing-card',
    snapshotField: 'dailyNoticingOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.JOURNEY_LOG,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers: 'Journey Log glass card',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#journey-log',
    snapshotField: 'journeyOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.IN_APP_NOTIFICATIONS,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers: 'In-app notification center glass card',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#in-app-notification-center-panel',
    snapshotField: 'inAppNotificationCenterOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.HELP_CENTER,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers: 'Help Center browsable topics',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#help-center',
    snapshotField: 'helpCenterOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.GROWTH_JOURNEY_DETAIL,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers: 'Growth Journey detail card opened from the home line',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#growth-journey-detail',
    snapshotField: 'growthJourneyDetailOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.YIN_COIN,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers: "Yin's Collections glass card",
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#yin-coin-panel',
    snapshotField: 'coinPanelOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.DAILY_QUOTE,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers: 'Daily Zen Quote card',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#daily-zen-quote-card',
    snapshotField: 'quoteOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.CONTEMPLATIVE_INQUIRY,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers:
      'T79 Sit-with-a-question card; overlayBusy; independent 5-minute wall clock; sit step hides backdrop so blank click does not close',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#contemplative-inquiry-card',
    snapshotField: 'contemplativeInquiryOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.WALLPAPERS,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers: 'Digital wallpapers card',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#digital-wallpapers-card',
    snapshotField: 'wallpapersOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.ART_COLLECTION,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers: "Yin's Art Collection panel",
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#art-collection-panel',
    snapshotField: 'artCollectionOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.ZEN_CINEMA,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers: 'Zen Cinema card',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#zen-cinema-card',
    snapshotField: 'cinemaOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.NEWSLETTER,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers: 'Stay in touch / newsletter capture',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.SB19_HOLD,
    dismissRoot: '#newsletter-capture-card',
    snapshotField: 'newsletterOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.PRESENCE_SIGNALS,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers: 'Presence Signals panel',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    snapshotField: 'presenceOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.PRACTICE_MARKS,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers: 'Records · Practice marks panel (idle badge pack)',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#practice-marks-panel',
    snapshotField: 'practiceMarksOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.MY_PRACTICES_LIBRARY,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 12,
    readers: 'Practice · My Practices library / editor panel',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#custom-rituals-library-panel',
    snapshotField: 'customRitualsLibraryOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.LANGUAGE_PREF,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 13,
    readers: 'Language preference panel',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#language-preference',
    snapshotField: 'languageOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.SUPPORT_MODAL,
    kind: OVERLAY_SLOT_KIND.VISUAL_PRIMARY,
    tier: 14,
    readers: 'Support Yin modal; tap + enter-sleep',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BACKDROP_ONLY,
    dismissRoot: '#yin-support-modal',
    snapshotField: 'supportModalOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.TIP_JAR,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 14,
    readers: 'Buy Yin a Tea card',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.SB19_HOLD,
    dismissRoot: '#yin-tip-jar-card',
    snapshotField: 'tipJarOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.SANCTUARY,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 14,
    readers: 'Sanctuary unlock card',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.SB19_HOLD,
    dismissRoot: '#yin-sanctuary-card',
    snapshotField: 'sanctuaryOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.MEMBERSHIP,
    kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
    tier: 14,
    readers: 'Membership unlock card',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BACKDROP_ONLY,
    dismissRoot: '#yin-membership-card',
    snapshotField: 'membershipOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.PURPOSE_CARD,
    kind: OVERLAY_SLOT_KIND.HINT,
    tier: 28,
    readers: '? product purpose card; idle tap via onboardingHintHost',
    blocksIdleYinTap: false,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#onboarding-app-purpose',
    snapshotField: 'purposeCardOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.PRIVACY_SHEET,
    kind: OVERLAY_SLOT_KIND.HINT,
    tier: 29,
    readers: 'Privacy sheet (sibling of purpose card, not a child)',
    blocksIdleYinTap: true,
    blocksEnterSleep: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
    dismissRoot: '#onboarding-privacy-sheet',
    snapshotField: 'privacySheetOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.REMINDER_BANNER,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 20,
    readers: 'InAppReminderBannerController suppress path'
  }),
  contract({
    id: OVERLAY_SOURCES.TODAY_DIRECTION_OPTIONS_BANNER,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 20,
    readers: 'Today-direction options refresh banner; suppress on busy Idle'
  }),
  contract({
    id: OVERLAY_SOURCES.TEA_BUBBLE,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 21,
    readers: 'ContextualTeaTipBubbleUI scheduleShow'
  }),
  contract({
    id: OVERLAY_SOURCES.FLOWER_WELCOME,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 22,
    readers: 'Day1 / 久别吹花 Welcome 气泡; blocks Compass/Wellness first card',
    snapshotField: 'flowerWelcomeVisible'
  }),
  contract({
    id: OVERLAY_SOURCES.MOMENT_WHISPER,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 23,
    readers: 'MomentWhisperUI.tryShow (contextKey-aware)'
  }),
  contract({
    id: OVERLAY_SOURCES.FOCUS_AWARENESS,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 24,
    readers: 'FocusAwarenessCardUI.tryShow (Focusing allowed)'
  }),
  contract({
    id: OVERLAY_SOURCES.AWAKEN_INVITE,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 24,
    readers:
      'AwakenInviteUI.tryShow (Focusing allowed; does not block Sit / Yin tap)',
    blocksIdleYinTap: false,
    blocksEnterSleep: false,
    snapshotField: 'awakenInviteOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.AWAKEN_CHECK_IN,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 24,
    readers:
      'AwakenCheckInUI mid bar (Focusing; mutex with awaken-invite; end row lives in Reflection)',
    blocksIdleYinTap: false,
    blocksEnterSleep: false,
    snapshotField: 'awakenCheckInOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.WORK_END_INVITE,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 24,
    readers: 'WorkEndInviteUI.tryShow (Idle; yields during Focusing)',
    blocksIdleYinTap: false,
    blocksEnterSleep: false,
    snapshotField: 'workEndInviteOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.DESK_START_INVITE,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 24,
    readers: 'DeskStartInviteUI.tryShow (Idle; yields during Focusing)',
    blocksIdleYinTap: false,
    blocksEnterSleep: false,
    snapshotField: 'deskStartInviteOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.PRACTICE_STUDY_FIRST_SIT_INVITE,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 24,
    readers:
      'PracticeStudyFirstSitInviteUI.tryShow (Idle; after first qualified practice)',
    blocksIdleYinTap: false,
    blocksEnterSleep: false,
    snapshotField: 'practiceStudyFirstSitInviteOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.EMAIL_JOURNEY_SIT_PROMPT,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 24,
    readers:
      'EmailJourneySitCompletePromptUI.tryShow (Idle; after first sit; yields payment/T83)',
    blocksIdleYinTap: false,
    blocksEnterSleep: false,
    snapshotField: 'emailJourneySitPromptOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.CALM_ACTION_RECOVER,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 24,
    readers: 'CalmActionRecoverCardUI.tryShowAfterActiveRecover (Active Recover only)'
  }),
  contract({
    id: OVERLAY_SOURCES.CALM_ACTION_ARRIVE,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 24,
    readers:
      'CalmActionArriveCardUI.tryShowAfterArrival (post-Arrival, pre-Focusing only)'
  }),
  contract({
    id: OVERLAY_SOURCES.TRANSITION_MOMENT,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 22,
    readers:
      'TransitionMomentUI.tryOpen (Idle CAW-T whisper; does not block Yin tap)',
    blocksIdleYinTap: false,
    blocksEnterSleep: false,
    snapshotField: 'transitionMomentOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.RECOVER_RESET_PRACTICE,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 24,
    readers:
      'RecoverResetPracticeUI.show (Idle menu → Ground exercise; blocks idle Yin tap)',
    blocksIdleYinTap: true,
    outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BACKDROP_ONLY,
    dismissRoot: '#recover-reset-practice',
    snapshotField: 'recoverResetPracticeOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.WELLNESS_FIRST,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 25,
    readers: 'Wellness disclaimer first card (off by default; ?wellnessFirst=1)'
  }),
  contract({
    id: OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_LEAVE,
    kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
    tier: 26,
    readers: 'Focus Circle Gentle Witness rise leave strip',
    blocksIdleYinTap: false,
    blocksEnterSleep: false,
    snapshotField: 'focusCircleWitnessLeaveVisible'
  }),
  contract({
    id: OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_RESPOND,
    kind: OVERLAY_SLOT_KIND.HINT,
    tier: 27,
    readers: 'Focus Circle Gentle Witness respond phrase picker',
    blocksIdleYinTap: true,
    blocksEnterSleep: false,
    snapshotField: 'focusCircleWitnessRespondOpen'
  }),
  contract({
    id: OVERLAY_SOURCES.ONBOARDING_HINT,
    kind: OVERLAY_SLOT_KIND.HINT,
    tier: 30,
    readers: 'OnboardingHintsStore auto/remedy (≤1 visible)'
  })
]);

/**
 * First-card defer queue priority (high → low). Locked by product 2026-08-25.
 * @type {ReadonlyArray<string>}
 */
export const FIRST_CARD_DEFER_PRIORITY = Object.freeze([
  OVERLAY_SOURCES.FLOWER_WELCOME,
  OVERLAY_SOURCES.COLD_START_GOAL,
  OVERLAY_SOURCES.GROWTH_COMPASS,
  OVERLAY_SOURCES.WELLNESS_FIRST
]);

/**
 * UI module basename → overlay source id(s). Scan whitelist lives in
 * `scripts/overlay-contract-ui-check.js`.
 */
/**
 * Registered overlay UI modules that mount under `#ui-overlay` (`pointer-events: none`
 * in `index.html`) and must opt interactive roots into `pointer-events: auto`.
 * Orthogonal to O-01 visibility / busy arbitration — see `DOC_CODE_CONTRACT` O-02.
 * @type {ReadonlyArray<string>}
 */
export const OVERLAY_UI_POINTER_HIT_TEST_REQUIRED = Object.freeze([
  'ArrivalPracticeUI.js',
  'TigerReflectionMoment.js',
  'RitualFlowUI.js',
  'MicroRitualUI.js',
  'HonestyCheckInUI.js',
  'FocusDurationPickerUI.js',
  'CompanionModePicker.js',
  'InAppReminderBannerUI.js',
  'TodayDirectionOptionsBannerUI.js',
  'FlowerBlowWelcomeBubbleUI.js',
  'ContextualTeaTipBubbleUI.js',
  'MomentWhisperUI.js',
  'FocusAwarenessCardUI.js',
  'AwakenInviteUI.js',
  'CalmActionRecoverCardUI.js',
  'CalmActionArriveCardUI.js',
  'TransitionMomentUI.js',
  'RecoverResetPracticeUI.js',
  'GroundExerciseChoiceUI.js',
  'FocusCircleWitnessLeaveUI.js',
  'OnboardingHintsUI.js',
  'ColdStartGoalCardUI.js',
  'WhySamatiaDeckUI.js',
  'ColdStartOpeningStageUI.js'
]);

export const OVERLAY_UI_FILE_SOURCES = Object.freeze({
  'ArrivalPracticeUI.js': [OVERLAY_SOURCES.ARRIVAL],
  'TigerReflectionMoment.js': [OVERLAY_SOURCES.REFLECTION],
  'RitualFlowUI.js': [OVERLAY_SOURCES.RITUAL_FLOW],
  'MicroRitualUI.js': [OVERLAY_SOURCES.MICRO_RITUAL],
  'HonestyCheckInUI.js': [
    OVERLAY_SOURCES.HONESTY_PANEL,
    OVERLAY_SOURCES.HONESTY_PROMPT
  ],
  'FocusDurationPickerUI.js': [OVERLAY_SOURCES.FOCUS_DURATION_PICKER],
  'CompanionModePicker.js': [OVERLAY_SOURCES.COMPANION_PICKER],
  'ColdStartGoalCardUI.js': [OVERLAY_SOURCES.COLD_START_GOAL],
  'WhySamatiaDeckUI.js': [OVERLAY_SOURCES.COLD_START_GOAL],
  'ColdStartOpeningStageUI.js': [OVERLAY_SOURCES.COLD_START_GOAL],
  'FiveMomentsCompassUI.js': [OVERLAY_SOURCES.GROWTH_COMPASS],
  'GroundExerciseChoiceUI.js': [OVERLAY_SOURCES.GROUND_EXERCISE_CHOICE],
  'GuidedMeditationUI.js': [OVERLAY_SOURCES.GUIDED_MEDITATION],
  'MustardSeedSealCardUI.js': [OVERLAY_SOURCES.GROWTH_MUSTARD_SEED],
  'PracticeImprintCardUI.js': [OVERLAY_SOURCES.GROWTH_PRACTICE_IMPRINT],
  'CoPracticeGiftArtCardUI.js': [OVERLAY_SOURCES.GROWTH_CO_PRACTICE_GIFT_ART],
  'ConfideToYinUI.js': [OVERLAY_SOURCES.CONFIDE],
  'JourneyLogUI.js': [OVERLAY_SOURCES.JOURNEY_LOG],
  'HelpCenterUI.js': [OVERLAY_SOURCES.HELP_CENTER],
  'GrowthJourneyDetailUI.js': [OVERLAY_SOURCES.GROWTH_JOURNEY_DETAIL],
  'FocusCoinsPanelUI.js': [OVERLAY_SOURCES.YIN_COIN],
  'DailyZenQuoteCardUI.js': [OVERLAY_SOURCES.DAILY_QUOTE],
  'ContemplativeInquiryUI.js': [OVERLAY_SOURCES.CONTEMPLATIVE_INQUIRY],
  'DailyNoticingUI.js': [OVERLAY_SOURCES.DAILY_NOTICING],
  'DigitalWallpapersCardUI.js': [OVERLAY_SOURCES.WALLPAPERS],
  'ArtCollectionPanelUI.js': [OVERLAY_SOURCES.ART_COLLECTION],
  'ZenCinemaCardUI.js': [OVERLAY_SOURCES.ZEN_CINEMA],
  'NewsletterCaptureUI.js': [OVERLAY_SOURCES.NEWSLETTER],
  'PresenceSignalsPanelUI.js': [OVERLAY_SOURCES.PRESENCE_SIGNALS],
  'PracticeMarksPanelUI.js': [OVERLAY_SOURCES.PRACTICE_MARKS],
  'CustomRitualsLibraryPanelUI.js': [
    OVERLAY_SOURCES.MY_PRACTICES_LIBRARY,
    OVERLAY_SOURCES.CUSTOM_RITUAL
  ],
  'LanguagePreferenceUI.js': [OVERLAY_SOURCES.LANGUAGE_PREF],
  'SupportYinModalUI.js': [OVERLAY_SOURCES.SUPPORT_MODAL],
  'TipJarUI.js': [OVERLAY_SOURCES.TIP_JAR],
  'SanctuaryUnlockUI.js': [OVERLAY_SOURCES.SANCTUARY],
  'MembershipUnlockUI.js': [OVERLAY_SOURCES.MEMBERSHIP],
  'OnboardingHintsUI.js': [
    OVERLAY_SOURCES.PURPOSE_CARD,
    OVERLAY_SOURCES.PRIVACY_SHEET,
    OVERLAY_SOURCES.WELLNESS_FIRST,
    OVERLAY_SOURCES.ONBOARDING_HINT
  ],
  'FlowerBlowWelcomeBubbleUI.js': [OVERLAY_SOURCES.FLOWER_WELCOME],
  'InAppReminderBannerUI.js': [OVERLAY_SOURCES.REMINDER_BANNER],
  'TodayDirectionOptionsBannerUI.js': [
    OVERLAY_SOURCES.TODAY_DIRECTION_OPTIONS_BANNER
  ],
  'ContextualTeaTipBubbleUI.js': [OVERLAY_SOURCES.TEA_BUBBLE],
  'MomentWhisperUI.js': [OVERLAY_SOURCES.MOMENT_WHISPER],
  'FocusAwarenessCardUI.js': [OVERLAY_SOURCES.FOCUS_AWARENESS],
  'AwakenInviteUI.js': [OVERLAY_SOURCES.AWAKEN_INVITE],
  'AwakenCheckInUI.js': [OVERLAY_SOURCES.AWAKEN_CHECK_IN],
  'WorkEndInviteUI.js': [OVERLAY_SOURCES.WORK_END_INVITE],
  'DeskStartInviteUI.js': [OVERLAY_SOURCES.DESK_START_INVITE],
  'PracticeStudyFirstSitInviteUI.js': [
    OVERLAY_SOURCES.PRACTICE_STUDY_FIRST_SIT_INVITE
  ],
  'EmailJourneySitCompletePromptUI.js': [
    OVERLAY_SOURCES.EMAIL_JOURNEY_SIT_PROMPT
  ],
  'CalmActionRecoverCardUI.js': [OVERLAY_SOURCES.CALM_ACTION_RECOVER],
  'CalmActionArriveCardUI.js': [OVERLAY_SOURCES.CALM_ACTION_ARRIVE],
  'TransitionMomentUI.js': [OVERLAY_SOURCES.TRANSITION_MOMENT],
  'RecoverResetPracticeUI.js': [OVERLAY_SOURCES.RECOVER_RESET_PRACTICE],
  'InAppNotificationCenterUI.js': [OVERLAY_SOURCES.IN_APP_NOTIFICATIONS],
  'FocusCircleWitnessLeaveUI.js': [
    OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_LEAVE,
    OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_RESPOND
  ]
});
