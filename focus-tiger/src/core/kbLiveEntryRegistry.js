/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * KB scaled production · static live-entry registry (Step 1).
 * SSOT for which product surfaces are live, gated, or need PO confirmation.
 * Does NOT write catalog entries — only grounds the production pipeline.
 *
 * @see docs/task-briefs/task-kb-scaled-production.md
 * @see docs/kb-live-entry-registry.md
 */

import { listRitualConfigs } from './RitualFlow.js';
import {
  CONTEMPLATIVE_ARCHIVE_SEAL_PROXY_PREFIX,
  listEnabledContemplativeArchiveSealEntries
} from './memorialSealDirectory.js';

/** Approved catalog ids for entitlement-gated RitualFlow menu proxies. */
const RITUAL_CATALOG_KB_IDS = Object.freeze({
  morning: 'KB-FUNC-0024',
  'emotional-reset': 'KB-FUNC-0025',
  'work-transition': 'KB-FUNC-0026'
});

/**
 * @typedef {'home-ball' | 'menu' | 'hud' | 'ritual'} KbLiveSurface
 */

/**
 * @typedef {'live' | 'gated-default-on' | 'gated-default-off' | 'conditional' | 'entitlement-gated' | 'needs-product-confirmation'} KbLiveStatus
 */

/**
 * @typedef {object} KbLiveGate
 * @property {string} moduleRelPath
 * @property {string} anchor
 * @property {string} [queryParam]
 * @property {string} [queryOffValue]
 * @property {string} [note]
 */

/**
 * @typedef {object} KbLiveEntryRow
 * @property {string} id
 * @property {KbLiveSurface} surface
 * @property {string} [proxy]
 * @property {readonly string[]} labelKeys
 * @property {string} menuPath
 * @property {KbLiveStatus} liveStatus
 * @property {KbLiveGate} [gate]
 * @property {readonly string[]} codeAnchors
 * @property {readonly string[]} authoritativeSources
 * @property {readonly string[]} [catalogKbIds]
 */

/** @type {readonly KbLiveEntryRow[]} */
export const KB_LIVE_ENTRY_ROWS = Object.freeze([
  Object.freeze({
    id: 'kb-live-sit',
    surface: 'home-ball',
    labelKeys: Object.freeze(['BTN_FOCUS_START']),
    menuPath: 'Idle bottom primary · Sit with Yin',
    liveStatus: 'live',
    codeAnchors: Object.freeze(['BTN_FOCUS_START']),
    authoritativeSources: Object.freeze([
      'src/ui/NarrowIdleShell.js',
      'src/locales/en.json',
      'docs/MENU_CHROME_CENSUS.md'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0001'])
  }),
  Object.freeze({
    id: 'kb-live-pomodoro',
    surface: 'home-ball',
    labelKeys: Object.freeze(['BTN_FOCUS_START']),
    menuPath: 'Sit with Yin → 25 minutes (voice: Start a pomodoro)',
    liveStatus: 'live',
    codeAnchors: Object.freeze(['POMODORO_MINUTES']),
    authoritativeSources: Object.freeze([
      'src/core/voiceCommandDuration.js',
      'src/locales/en.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0034'])
  }),
  Object.freeze({
    id: 'kb-live-rise',
    surface: 'home-ball',
    labelKeys: Object.freeze(['BTN_FOCUS_STOP']),
    menuPath: 'During sit · Rise (end session)',
    liveStatus: 'live',
    codeAnchors: Object.freeze(['BTN_FOCUS_STOP']),
    authoritativeSources: Object.freeze(['src/locales/en.json']),
    catalogKbIds: Object.freeze(['KB-FUNC-0007'])
  }),
  Object.freeze({
    id: 'kb-live-breath',
    surface: 'home-ball',
    labelKeys: Object.freeze([
      'QUICK_START_ARIA',
      'micro_ritual.pick_duration',
      'micro_ritual.leave'
    ]),
    menuPath: 'Idle left orb · Breath practice (not in ⋯ menu)',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      'micro-ritual-idle-entry',
      'QUICK_START_ARIA'
    ]),
    authoritativeSources: Object.freeze([
      'src/ui/WideIdleMoreMenu.js',
      'src/locales/en.json',
      'docs/MICRO_RITUAL_PLAN.md'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0011'])
  }),
  Object.freeze({
    id: 'kb-live-companion',
    surface: 'menu',
    proxy: 'companion',
    labelKeys: Object.freeze(['COMPANION_MODE_HINT', 'COMPANION_MODE_TITLE']),
    menuPath: '⋯ → Practice → How shall we sit?',
    liveStatus: 'conditional',
    codeAnchors: Object.freeze([
      "proxy: 'companion'",
      'COMPANION_MODE_HINT'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/locales/en.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0008'])
  }),
  Object.freeze({
    id: 'kb-live-ground',
    surface: 'menu',
    proxy: 'ground-exercise',
    labelKeys: Object.freeze(['GROUND_EXERCISE_MENU_LABEL']),
    menuPath: '⋯ → Practice → Ground exercise',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'ground-exercise'",
      'GROUND_EXERCISE_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/locales/en.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0002'])
  }),
  Object.freeze({
    id: 'kb-live-guided-meditation',
    surface: 'menu',
    proxy: 'guided-meditation',
    labelKeys: Object.freeze(['GUIDED_MEDITATION_MENU_LABEL']),
    menuPath: '⋯ → Practice → Guided meditation',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'guided-meditation'",
      'GUIDED_MEDITATION_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/locales/slices/guided-meditation.json'
    ]),
    catalogKbIds: Object.freeze(['KB-EDU-0003'])
  }),
  Object.freeze({
    id: 'kb-live-five-moments',
    surface: 'menu',
    proxy: 'five-moments',
    labelKeys: Object.freeze(['FIVE_MOMENTS_MENU_LABEL']),
    menuPath: '⋯ → Practice → Five Moments',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'five-moments'",
      'FIVE_MOMENTS_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/locales/en.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0019'])
  }),
  Object.freeze({
    id: 'kb-live-honesty',
    surface: 'menu',
    proxy: 'honesty',
    labelKeys: Object.freeze(['HONESTY_IDLE_ENTRY']),
    menuPath: '⋯ → Practice & moments → Honesty Check-in',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'honesty'",
      'HONESTY_IDLE_ENTRY'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/locales/en.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0020'])
  }),
  Object.freeze({
    id: 'kb-live-journey-log',
    surface: 'menu',
    proxy: 'journey-log',
    labelKeys: Object.freeze(['JOURNEY_LOG_MENU_LABEL']),
    menuPath: '⋯ → Practice → Journey log',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'journey-log'",
      'JOURNEY_LOG_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/locales/en.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0012'])
  }),
  Object.freeze({
    id: 'kb-live-presence-signals',
    surface: 'menu',
    proxy: 'presence-signals',
    labelKeys: Object.freeze(['PRESENCE_SIGNALS_MENU_LABEL']),
    menuPath: '⋯ → Practice → Presence signals',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'presence-signals'",
      'PRESENCE_SIGNALS_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/locales/en.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0013'])
  }),
  Object.freeze({
    id: 'kb-live-my-practices',
    surface: 'menu',
    proxy: 'my-practices',
    labelKeys: Object.freeze(['MY_PRACTICES_MENU_LABEL']),
    menuPath: '⋯ → Practice & moments → My Practices',
    liveStatus: 'live',
    codeAnchors: Object.freeze(['idle-my-practices', 'custom-rituals-library-panel']),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/ui/CustomRitualsLibraryPanelUI.js',
      'src/locales/slices/custom-rituals-library.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0056'])
  }),
  Object.freeze({
    // T134-K3: standalone ⋯ / drawer "Arrival Practice" → multi-step ArrivalPracticeUI.
    id: 'kb-live-arrival-practice',
    surface: 'menu',
    proxy: 'arrival-practice',
    labelKeys: Object.freeze(['MORE_MENU_ARRIVAL_PRACTICE']),
    menuPath: '⋯ → Practice → Arrival Practice',
    liveStatus: 'live',
    codeAnchors: Object.freeze(['idle-arrival-practice', 'arrival-practice']),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/ui/ArrivalPracticeUI.js',
      'src/locales/slices/ritual-menu-dedup-and-arrival-practice-rename.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0001'])
  }),
  Object.freeze({
    id: 'kb-live-practice-marks',
    surface: 'menu',
    proxy: 'practice-marks',
    labelKeys: Object.freeze(['PRACTICE_MARKS_MENU_LABEL']),
    menuPath: '⋯ → Records → Practice marks',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'practice-marks'",
      'PRACTICE_MARKS_MENU_LABEL',
      'syncAndReadIdleBadgePack'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/ui/PracticeMarksPanelUI.js',
      'src/locales/en.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0013'])
  }),
  Object.freeze({
    id: 'kb-live-yin-coin',
    surface: 'menu',
    proxy: 'yin-coin',
    labelKeys: Object.freeze(['YIN_COIN_MENU_LABEL']),
    menuPath: '⋯ → Practice → Yin Coin',
    liveStatus: 'gated-default-on',
    gate: Object.freeze({
      moduleRelPath: 'src/core/focusCoinsAwardGate.js',
      anchor: 'FOCUS_COINS_AWARD_ENABLED = true',
      queryParam: 'focusCoins',
      queryOffValue: '0',
      note: 'Default on; ?focusCoins=0 hides row and disables award writes'
    }),
    codeAnchors: Object.freeze([
      "proxy: 'yin-coin'",
      'YIN_COIN_MENU_LABEL',
      'isFocusCoinsAwardEnabled'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/core/focusCoinsLedger.js',
      'src/core/focusCoinsAwardGate.js',
      'docs/FOCUS_COINS.md'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0018'])
  }),
  Object.freeze({
    id: 'kb-live-confide',
    surface: 'menu',
    proxy: 'confide',
    labelKeys: Object.freeze(['CONFIDE_MENU_LABEL']),
    menuPath: '⋯ → Practice → Thought Drop (wide ear shortcut)',
    liveStatus: 'conditional',
    gate: Object.freeze({
      moduleRelPath: 'src/core/confide/confideUserVisibilityGate.js',
      anchor: 'resolveConfideProductMountEnabled · Electron on · Web off',
      queryParam: 'confide',
      queryOffValue: null,
      note: 'PO 2026-12-12 FIX-CONFIDE: Electron first pack Thought Drop on; Web ?product=1 off; ?confide=1 corpus harness. locale === ja hides.'
    }),
    codeAnchors: Object.freeze([
      "proxy: 'confide'",
      'CONFIDE_MENU_LABEL',
      'isConfideUserVisible'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/core/confide/confideUserVisibilityGate.js',
      'src/locales/en.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0005', 'KB-FUNC-0010', 'KB-FUNC-0039'])
  }),
  Object.freeze({
    id: 'kb-live-daily-noticing',
    surface: 'menu',
    proxy: 'daily-noticing',
    labelKeys: Object.freeze(['DAILY_NOTICING_MENU_LABEL']),
    menuPath: '⋯ → Practice → Daily noticing',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'daily-noticing'",
      'DAILY_NOTICING_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/locales/slices/daily-noticing.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0057'])
  }),
  Object.freeze({
    id: 'kb-live-daily-quote',
    surface: 'menu',
    proxy: 'daily-quote',
    labelKeys: Object.freeze(['DAILY_ZEN_QUOTE_MENU_LABEL']),
    menuPath: '⋯ → Inspiration → Daily quote',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'daily-quote'",
      'DAILY_ZEN_QUOTE_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze(['src/core/idleChromeOrchestration.js']),
    catalogKbIds: Object.freeze(['KB-FUNC-0021'])
  }),
  Object.freeze({
    id: 'kb-live-contemplative-inquiry',
    surface: 'menu',
    proxy: 'contemplative-inquiry',
    labelKeys: Object.freeze(['CI_EX1_MENU_LABEL']),
    menuPath: '⋯ → Practice & moments → Sit with a question',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'contemplative-inquiry'",
      'CI_EX1_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/locales/slices/contemplative-inquiry-ex1.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0040'])
  }),
  Object.freeze({
    id: 'kb-live-zen-cinema',
    surface: 'menu',
    proxy: 'zen-cinema',
    labelKeys: Object.freeze(['ZEN_CINEMA_MENU_LABEL']),
    menuPath: '⋯ → Inspiration → Mindful Theater',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'zen-cinema'",
      'ZEN_CINEMA_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze(['src/core/idleChromeOrchestration.js']),
    catalogKbIds: Object.freeze(['KB-FUNC-0022'])
  }),
  Object.freeze({
    id: 'kb-live-mustard-seed-seal',
    surface: 'menu',
    proxy: 'mustard-seed-seal',
    labelKeys: Object.freeze(['MUSTARD_SEED_SEAL_MENU_LABEL']),
    menuPath: '⋯ → Inspiration → Mustard Seed · Sumeru (after unlock)',
    liveStatus: 'entitlement-gated',
    codeAnchors: Object.freeze([
      "proxy: 'mustard-seed-seal'",
      'MUSTARD_SEED_SEAL_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0064'])
  }),
  Object.freeze({
    id: 'kb-live-wallpapers',
    surface: 'menu',
    proxy: 'wallpapers',
    labelKeys: Object.freeze(['WALLPAPER_MENU_LABEL']),
    menuPath: '⋯ → Inspiration → Wallpapers',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'wallpapers'",
      'WALLPAPER_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze(['src/core/idleChromeOrchestration.js']),
    catalogKbIds: Object.freeze(['KB-FUNC-0023'])
  }),
  Object.freeze({
    id: 'kb-live-art-collection',
    surface: 'menu',
    proxy: 'art-collection',
    labelKeys: Object.freeze(['ART_COLLECTION_MENU_LABEL']),
    menuPath: '⋯ → Inspiration → Yin\'s Art Collection',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'art-collection'",
      'idle-art-collection'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0050'])
  }),
  Object.freeze({
    id: 'kb-live-quiet-together',
    surface: 'menu',
    proxy: 'quiet-together',
    labelKeys: Object.freeze(['QUIET_TOGETHER_MENU_LABEL']),
    menuPath: '⋯ → Not alone → Quiet together',
    liveStatus: 'gated-default-on',
    gate: Object.freeze({
      moduleRelPath: 'src/core/quietTogetherPresence.js',
      anchor: 'QUIET_TOGETHER_QUERY_PARAM',
      queryParam: 'quietTogether',
      queryOffValue: '0',
      note: 'Requires cloud base URL; ?quietTogether=0 disables client'
    }),
    codeAnchors: Object.freeze([
      "proxy: 'quiet-together'",
      'QUIET_TOGETHER_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/core/quietTogetherPresence.js',
      'src/core/quietTogetherPreference.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0027'])
  }),
  Object.freeze({
    id: 'kb-live-focus-circle',
    surface: 'menu',
    proxy: 'focus-circle',
    labelKeys: Object.freeze(['FOCUS_CIRCLE_MENU_LABEL']),
    menuPath: '⋯ → Not alone → Focus circle',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'focus-circle'",
      'FOCUS_CIRCLE_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/core/focusCircleMembership.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0028', 'KB-FUNC-0069'])
  }),
  Object.freeze({
    id: 'kb-live-reminder',
    surface: 'menu',
    proxy: 'reminder',
    labelKeys: Object.freeze(['reminder.setting_title']),
    menuPath: '⋯ → Preferences → Reminder',
    liveStatus: 'conditional',
    codeAnchors: Object.freeze([
      "proxy: 'reminder'",
      'reminder.setting_title'
    ]),
    authoritativeSources: Object.freeze(['src/core/idleChromeOrchestration.js']),
    catalogKbIds: Object.freeze(['KB-FUNC-0033'])
  }),
  Object.freeze({
    id: 'kb-live-notifications',
    surface: 'menu',
    proxy: 'notifications',
    labelKeys: Object.freeze(['PREF_CENTER_NOTIFICATIONS_LABEL']),
    menuPath: '⋯ → Preferences → Messages',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'notifications'",
      'PREF_CENTER_NOTIFICATIONS_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/locales/slices/in-app-notifications.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0058'])
  }),
  Object.freeze({
    id: 'kb-live-menu-my-favorites',
    surface: 'menu',
    labelKeys: Object.freeze(['MENU_GROUP_MY_FAVORITES']),
    menuPath: '⋯ menu → My Favorites (pinned rows at top)',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      'MENU_GROUP_MY_FAVORITES',
      'ft-menu-favorite-btn',
      'injectMenuFavoritesSection'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/menuFavoritesStore.js',
      'src/ui/secondaryMenuFavoriteHeart.js',
      'src/locales/slices/menu-my-favorites.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0059'])
  }),

  Object.freeze({
    id: 'kb-live-work-end',
    surface: 'menu',
    proxy: 'work-end',
    labelKeys: Object.freeze(['WORK_END_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Wrap-up time',
    liveStatus: 'conditional',
    codeAnchors: Object.freeze(["proxy: 'work-end'", 'idle-work-end']),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0044'])
  }),
  Object.freeze({
    id: 'kb-live-language',
    surface: 'menu',
    proxy: 'language',
    labelKeys: Object.freeze(['LANGUAGE_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Language',
    liveStatus: 'conditional',
    codeAnchors: Object.freeze([
      "proxy: 'language'",
      'shouldOfferLanguagePicker'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/locales/localePreference.js'
    ])
  }),
  Object.freeze({
    id: 'kb-live-sound',
    surface: 'menu',
    proxy: 'sound',
    labelKeys: Object.freeze(['SOUND_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Sound',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'sound'",
      'SOUND_MENU_LABEL',
      '.ambient-soundscape__panel'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/ui/AmbientSoundscapeUI.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0037'])
  }),
  Object.freeze({
    id: 'kb-live-always-on-top',
    surface: 'menu',
    proxy: 'always-on-top',
    labelKeys: Object.freeze(['ALWAYS_ON_TOP_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Keep in front (Electron)',
    liveStatus: 'conditional',
    codeAnchors: Object.freeze([
      "proxy: 'always-on-top'",
      'idle-always-on-top'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0045'])
  }),
  Object.freeze({
    id: 'kb-live-window-layout',
    surface: 'menu',
    proxy: 'window-layout',
    labelKeys: Object.freeze(['WINDOW_LAYOUT_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Window (Electron)',
    liveStatus: 'conditional',
    codeAnchors: Object.freeze([
      "proxy: 'window-layout'",
      'idle-window-layout'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0046'])
  }),
  Object.freeze({
    id: 'kb-live-global-sit-hotkey',
    surface: 'menu',
    proxy: 'global-sit-hotkey',
    labelKeys: Object.freeze(['GLOBAL_SIT_HOTKEY_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Sit shortcut (Electron Mac)',
    liveStatus: 'conditional',
    codeAnchors: Object.freeze([
      "proxy: 'global-sit-hotkey'",
      'idle-global-sit-hotkey'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0051'])
  }),
  Object.freeze({
    id: 'kb-live-tray-today-sat',
    surface: 'menu',
    proxy: 'tray-today-sat',
    labelKeys: Object.freeze(['TRAY_TODAY_SAT_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Menu bar today sat (Electron)',
    liveStatus: 'conditional',
    codeAnchors: Object.freeze([
      "proxy: 'tray-today-sat'",
      'idle-tray-today-sat'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js'
    ]),
    catalogKbIds: Object.freeze([])
  }),
  Object.freeze({
    id: 'kb-live-input-rhythm',
    surface: 'menu',
    proxy: 'input-rhythm',
    labelKeys: Object.freeze(['INPUT_RHYTHM_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Focus rhythm (Electron)',
    liveStatus: 'conditional',
    codeAnchors: Object.freeze([
      "proxy: 'input-rhythm'",
      'idle-input-rhythm'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0047'])
  }),

  Object.freeze({
    id: 'kb-live-mindflow-nebula',
    surface: 'menu',
    proxy: 'mindflow-nebula',
    labelKeys: Object.freeze(['MINDFLOW_NEBULA_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Mindflow nebula',
    liveStatus: 'gated-default-off',
    gate: Object.freeze({
      moduleRelPath: 'src/core/mindflowNebula/mindflowNebulaStore.js',
      anchor: 'MINDFLOW_NEBULA_CHROME_SUSPENDED = true'
    }),
    codeAnchors: Object.freeze([
      "proxy: 'mindflow-nebula'",
      'MINDFLOW_NEBULA_MENU_LABEL',
      'mindflow-nebula-preference'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/ui/MindflowNebulaPreferenceUI.js'
    ])
  }),
  Object.freeze({
    id: 'kb-live-presence-field',
    surface: 'menu',
    proxy: 'presence-field',
    labelKeys: Object.freeze(['PRESENCE_FIELD_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Presence Field',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'presence-field'",
      'PRESENCE_FIELD_MENU_LABEL',
      'presence-field-preference'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/ui/PresenceFieldPreferenceUI.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0041'])
  }),
  Object.freeze({
    id: 'kb-live-co-practice-contract',
    surface: 'menu',
    proxy: 'co-practice-contract',
    labelKeys: Object.freeze(['CO_PRACTICE_CONTRACT_MENU_LABEL']),
    menuPath: '⋯ → Preferences → How Yin may speak',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'co-practice-contract'",
      'CO_PRACTICE_CONTRACT_MENU_LABEL',
      'co-practice-contract-panel'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/ui/CoPracticeContractPanelUI.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0054'])
  }),
  Object.freeze({
    id: 'kb-live-health-shortcut-log',
    surface: 'menu',
    proxy: 'health-shortcut-log',
    labelKeys: Object.freeze(['HEALTH_SHORTCUT_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Log to Health (Shortcuts)',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'health-shortcut-log'",
      'HEALTH_SHORTCUT_MENU_LABEL',
      'health-shortcut-log-preference'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/ui/HealthShortcutLogPreferenceUI.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0048'])
  }),
  Object.freeze({
    id: 'kb-live-today-direction',
    surface: 'menu',
    proxy: 'today-direction',
    labelKeys: Object.freeze(['TODAY_DIRECTION_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Choose today\'s direction again',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'today-direction'",
      'TODAY_DIRECTION_MENU_LABEL',
      'open({ manual: true })'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/ui/ColdStartGoalCardUI.js',
      'src/main.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0029'])
  }),
  Object.freeze({
    id: 'kb-live-sanctuary-nav',
    surface: 'menu',
    proxy: 'sanctuary-nav',
    labelKeys: Object.freeze(['SANCTUARY_NAV_MENU_LABEL']),
    menuPath: '⋯ → Practice → Navigate sanctuary (wide home compass ball shortcut)',
    liveStatus: 'gated-default-off',
    gate: Object.freeze({
      moduleRelPath: 'src/core/homeSanctuaryNavEnabled.js',
      anchor: 'HOME_SANCTUARY_NAV_ENABLED = false'
    }),
    codeAnchors: Object.freeze([
      "proxy: 'sanctuary-nav'",
      'SANCTUARY_NAV_MENU_LABEL',
      'HomeSanctuaryNavFanUI'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/ui/HomeSanctuaryNavFanUI.js',
      'src/main.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0030'])
  }),
  Object.freeze({
    id: 'kb-live-newsletter',
    surface: 'menu',
    proxy: 'newsletter',
    labelKeys: Object.freeze([
      'NEWSLETTER_MENU_LABEL',
      'NEWSLETTER_MENU_CONFIRMED'
    ]),
    menuPath: '⋯ → Preferences → Stay in touch',
    liveStatus: 'live',
    codeAnchors: Object.freeze(["proxy: 'newsletter'", 'NEWSLETTER_MENU_LABEL']),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0049'])
  }),
  Object.freeze({
    id: 'kb-live-account',
    surface: 'menu',
    proxy: 'account',
    labelKeys: Object.freeze([
      'EMAIL_JOURNEY_MENU_SIGN_IN',
      'EMAIL_JOURNEY_MENU_LABEL',
      'ACCOUNT_MENU_PLACEHOLDER',
      'EMAIL_JOURNEY_MENU_STORE_OFF'
    ]),
    menuPath: 'Home v2 top bar → Sign in / 登录',
    liveStatus: 'conditional',
    codeAnchors: Object.freeze([
      "proxy: 'account'",
      'idle-account-email-restore',
      'homeLayoutV2TopBar'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/ui/homeLayoutV2TopBar.js',
      'src/ui/EmailJourneyRestorePanelUI.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0055'])
  }),
  Object.freeze({
    id: 'kb-live-help-center',
    surface: 'menu',
    proxy: 'help-center',
    labelKeys: Object.freeze(['HELP_CENTER_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Help Center',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'help-center'",
      'HELP_CENTER_MENU_LABEL',
      'idle-help-center'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/core/helpCenterCatalog.js',
      'src/ui/HelpCenterUI.js',
      'docs/task-briefs/task-user-help-center.md'
    ]),
    catalogKbIds: Object.freeze([
      'KB-EDU-0001',
      'KB-EDU-0002',
      'KB-EDU-0003',
      'KB-EDU-0004',
      'KB-EDU-0005',
      'KB-EDU-0006',
      'KB-FUNC-0001',
      'KB-FUNC-0002',
      'KB-FUNC-0003',
      'KB-FUNC-0004',
      'KB-FUNC-0005',
      'KB-FUNC-0006',
      'KB-FUNC-0007',
      'KB-FUNC-0008',
      'KB-FUNC-0010',
      'KB-FUNC-0011',
      'KB-FUNC-0012',
      'KB-FUNC-0013',
      'KB-FUNC-0014',
      'KB-FUNC-0015',
      'KB-FUNC-0016',
      'KB-FUNC-0017',
      'KB-FUNC-0018',
      'KB-FUNC-0019',
      'KB-FUNC-0020',
      'KB-FUNC-0021',
      'KB-FUNC-0022',
      'KB-FUNC-0023',
      'KB-FUNC-0024',
      'KB-FUNC-0025',
      'KB-FUNC-0026',
      'KB-FUNC-0027',
      'KB-FUNC-0028',
      'KB-FUNC-0029',
      'KB-FUNC-0030',
      'KB-FUNC-0031',
      'KB-FUNC-0032',
      'KB-FUNC-0033',
      'KB-FUNC-0034',
      'KB-FUNC-0035',
      'KB-FUNC-0036',
      'KB-FUNC-0037',
      'KB-FUNC-0038',
      'KB-FUNC-0039',
      'KB-FUNC-0040',
      'KB-FUNC-0041'
    ])
  }),
  Object.freeze({
    id: 'kb-live-local-backup',
    surface: 'menu',
    proxy: 'local-backup',
    labelKeys: Object.freeze(['LOCAL_BACKUP_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Backup & restore',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'local-backup'",
      'LOCAL_BACKUP_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/core/practiceBackup/localBackupStorageRegistry.js',
      'docs/local-backup-storage-registry.md'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0003', 'KB-FUNC-0015'])
  }),
  Object.freeze({
    id: 'kb-live-practice-study',
    surface: 'menu',
    proxy: 'practice-study',
    labelKeys: Object.freeze(['PRACTICE_STUDY_MENU_LABEL']),
    menuPath: '⋯ → Preferences → Practice Study',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'practice-study'",
      'PRACTICE_STUDY_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'docs/task-briefs/task-co-practice-research-consent-ui.md'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0067'])
  }),
  Object.freeze({
    id: 'kb-live-community',
    surface: 'menu',
    proxy: 'community',
    labelKeys: Object.freeze(['COMMUNITY_MENU_LABEL']),
    menuPath: '⋯ → You are not alone → Community',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'community'",
      'COMMUNITY_MENU_LABEL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/idleChromeOrchestration.js',
      'src/core/communityLink.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0031'])
  }),
  Object.freeze({
    id: 'kb-live-membership',
    surface: 'menu',
    labelKeys: Object.freeze([
      'SUPPORT_MEMBERSHIP_CTA',
      'MEMBERSHIP_CARD_BLURB'
    ]),
    menuPath: 'Idle top-right Support FAB → Membership card',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      'yin-support-membership-cta',
      'yin-support-membership-card'
    ]),
    authoritativeSources: Object.freeze(['src/ui/SupportYinModalUI.js']),
    catalogKbIds: Object.freeze(['KB-FUNC-0032'])
  }),
  Object.freeze({
    id: 'kb-live-hud-progress',
    surface: 'hud',
    labelKeys: Object.freeze(['HUD_PROGRESS_SHARED_SITTING']),
    menuPath: 'Top-left HUD · Today shared sitting',
    liveStatus: 'live',
    codeAnchors: Object.freeze(['HUD_PROGRESS_SHARED_SITTING']),
    authoritativeSources: Object.freeze(['src/locales/en.json']),
    catalogKbIds: Object.freeze(['KB-FUNC-0004'])
  }),
  Object.freeze({
    id: 'kb-live-home-v2-today-card',
    surface: 'hud',
    labelKeys: Object.freeze(['HOME_V2_CARD_TODAY']),
    menuPath: 'Home v2 left column · Today card',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      'ft-home-v2-skeleton-left-today',
      'panel-hover-help-home-v2-today'
    ]),
    authoritativeSources: Object.freeze([
      'src/ui/homeLayoutV2TodayPanelHelp.js',
      'src/ui/featurePanelHoverHelp.js',
      'src/core/PracticeDaysStore.js',
      'src/core/practiceAggregate.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0052'])
  }),
  Object.freeze({
    id: 'kb-live-home-v2-calm-card',
    surface: 'hud',
    labelKeys: Object.freeze(['HOME_V2_CARD_CALM']),
    menuPath: 'Home v2 left column · Calm card',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      'ft-home-v2-skeleton-left-calm',
      'panel-hover-help-calm-card',
      'focus-hud-streak'
    ]),
    authoritativeSources: Object.freeze([
      'src/ui/homeLayoutV2CalmPanelHelp.js',
      'src/ui/featurePanelHoverHelp.js',
      'src/ui/FocusHUD.js',
      'src/core/PracticeDaysStore.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0053'])
  }),
  Object.freeze({
    id: 'kb-live-companion-mode-panel',
    surface: 'hud',
    labelKeys: Object.freeze(['COMPANION_MODE_TITLE']),
    menuPath: 'Home · How shall we sit panel',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      'session-start-dock',
      'panel-hover-help-companion-mode',
      'session-start-dock-panel-title'
    ]),
    authoritativeSources: Object.freeze([
      'src/ui/companionModePanelHelpIds.js',
      'src/ui/companionModePanelHoverHelp.js',
      'src/ui/CompanionModePicker.js',
      'src/core/FocusSession.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0008'])
  }),
  Object.freeze({
    id: 'kb-live-quiet-together-panel',
    surface: 'hud',
    labelKeys: Object.freeze(['QUIET_TOGETHER_PANEL_TITLE']),
    menuPath: '⋯ → You are not alone → Quiet together panel',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      'quiet-together-panel',
      'panel-hover-help-quiet-together-panel',
      'quiet-together-panel__title'
    ]),
    authoritativeSources: Object.freeze([
      'src/ui/QuietTogetherPanelUI.js',
      'src/ui/quietTogetherPanelHoverHelp.js',
      'src/ui/featurePanelHoverHelp.js',
      'src/core/quietTogetherPresence.js',
      'src/core/quietTogetherPreference.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0027'])
  }),
  Object.freeze({
    id: 'kb-live-focus-circle-panel',
    surface: 'hud',
    labelKeys: Object.freeze(['FOCUS_CIRCLE_PANEL_TITLE']),
    menuPath: '⋯ → You are not alone → My circle panel',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      'focus-circle-panel',
      'panel-hover-help-focus-circle-panel',
      'focus-circle-panel__title'
    ]),
    authoritativeSources: Object.freeze([
      'src/ui/FocusCirclePanelUI.js',
      'src/ui/focusCirclePanelHoverHelp.js',
      'src/ui/featurePanelHoverHelp.js',
      'src/ui/FocusCircleControlsUI.js',
      'src/core/focusCircleMembership.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0028'])
  }),
  Object.freeze({
    id: 'kb-live-honesty-check-in-panel',
    surface: 'hud',
    labelKeys: Object.freeze(['HONESTY_FEATURE_TITLE', 'HONESTY_DURATION_TITLE']),
    menuPath: '⋯ → Practice & moments → Honesty Check-in (duration step)',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      'honesty-check-in',
      'panel-hover-help-honesty-check-in',
      'honesty-check-in__title'
    ]),
    authoritativeSources: Object.freeze([
      'src/ui/HonestyCheckInUI.js',
      'src/ui/honestyCheckInPanelHoverHelp.js',
      'src/ui/featurePanelHoverHelp.js',
      'src/core/HonestyCheckInController.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0020'])
  }),
  Object.freeze({
    id: 'kb-live-co-practice-contract-panel',
    surface: 'hud',
    labelKeys: Object.freeze(['CO_PRACTICE_CONTRACT_MENU_LABEL']),
    menuPath: '⋯ → Preferences → 01 · Your Experience → How Yin may speak (panel)',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      'co-practice-contract-panel',
      'panel-hover-help-co-practice-contract-panel'
    ]),
    authoritativeSources: Object.freeze([
      'src/ui/CoPracticeContractPanelUI.js',
      'src/ui/coPracticeContractPanelHoverHelp.js',
      'src/ui/coPracticeContractMount.js',
      'src/ui/featurePanelHoverHelp.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0054'])
  }),
  Object.freeze({
    id: 'kb-live-email-journey-restore-panel',
    surface: 'hud',
    labelKeys: Object.freeze([
      'EMAIL_JOURNEY_PANEL_TITLE',
      'EMAIL_JOURNEY_ACCOUNT_TITLE'
    ]),
    menuPath: 'Home v2 top bar → Sign in → email journey panel',
    liveStatus: 'conditional',
    codeAnchors: Object.freeze([
      'email-journey-restore-panel',
      'panel-hover-help-email-journey-restore-panel',
      'email-journey-restore-panel__title'
    ]),
    authoritativeSources: Object.freeze([
      'src/ui/EmailJourneyRestorePanelUI.js',
      'src/ui/emailJourneyRestorePanelHoverHelp.js',
      'src/ui/featurePanelHoverHelp.js',
      'src/ui/homeLayoutV2LeftWire.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0055'])
  }),
  Object.freeze({
    id: 'kb-live-my-practices-panel',
    surface: 'hud',
    labelKeys: Object.freeze(['CUSTOM_RITUALS_PANEL_TITLE']),
    menuPath: '⋯ → Practice & moments → My Practices (panel)',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      'custom-rituals-library-panel',
      'panel-hover-help-custom-rituals-library-panel',
      'custom-rituals-library-panel__title'
    ]),
    authoritativeSources: Object.freeze([
      'src/ui/CustomRitualsLibraryPanelUI.js',
      'src/ui/customRitualsLibraryPanelHoverHelp.js',
      'src/ui/featurePanelHoverHelp.js',
      'src/ui/homeLayoutV2LeftWire.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0056'])
  }),
  Object.freeze({
    id: 'kb-live-growth-journal',
    surface: 'hud',
    labelKeys: Object.freeze([
      'GROWTH_JOURNAL_ASK_TITLE',
      'PRIVACY_SHEET_SEC_JOURNAL_TITLE'
    ]),
    menuPath:
      'Thought Drop → on-device notice · Home purpose → Privacy → On-device growth journal',
    liveStatus: 'conditional',
    gate: Object.freeze({
      moduleRelPath: 'src/core/growthJournal/growthJournalStore.js',
      anchor: 'considerGrowthJournalAfterSend',
      note: 'Default local save after Thought Drop send; Privacy clear section'
    }),
    codeAnchors: Object.freeze([
      'confide-growth-journal-ask',
      'privacy-growth-journal-clear',
      'PRIVACY_SHEET_GROWTH_JOURNAL'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/growthJournal/growthJournalStore.js',
      'src/ui/ConfideToYinUI.js',
      'src/ui/OnboardingHintsUI.js',
      'src/locales/slices/growth-journal.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0061'])
  }),
  Object.freeze({
    id: 'kb-live-practice-paper',
    surface: 'hud',
    labelKeys: Object.freeze(['PRACTICE_PAPER_TITLE', 'PRACTICE_PAPER_CARD_TITLE']),
    menuPath: 'Home → growth journey line → detail card → Practice Paper',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      'growth-journey-detail',
      'practice-paper-sit-breath',
      'practice-paper-section-title'
    ]),
    authoritativeSources: Object.freeze([
      'src/ui/GrowthJourneyDetailUI.js',
      'src/core/practicePaperFacts.js',
      'src/locales/slices/practice-paper.json',
      'docs/PRACTICE_PAPER.md'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0062'])
  }),
  Object.freeze({
    id: 'kb-live-practice-imprint',
    surface: 'menu',
    proxy: 'yin-coin',
    labelKeys: Object.freeze([
      'YIN_COIN_TAB_IMPRINTS',
      'PRACTICE_IMPRINT_CARD_BLURB'
    ]),
    menuPath: "⋯ → Records → Yin's Collections → Practice Imprint",
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      "proxy: 'yin-coin'",
      "imprints: 'YIN_COIN_TAB_IMPRINTS'",
      'practice-imprint-card'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/practiceImprint.js',
      'src/ui/PracticeImprintCardUI.js',
      'src/ui/FocusCoinsPanelUI.js',
      'src/core/idleChromeOrchestration.js'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0063'])
  }),
  Object.freeze({
    id: 'kb-live-adaptive-next-practice',
    surface: 'hud',
    labelKeys: Object.freeze(['ADAPTIVE_NEXT_PROMPT', 'ADAPTIVE_NEXT_NOT_NOW']),
    menuPath: 'After end check-in → Reflection → next-step chips',
    liveStatus: 'conditional',
    gate: Object.freeze({
      moduleRelPath: 'src/core/adaptiveNextPractice.js',
      anchor: 'selectAdaptiveNextPractice',
      note: 'Requires Let Yin go a little quieter (co-practice adaptation on)'
    }),
    codeAnchors: Object.freeze([
      'adaptive-next-practice',
      'adaptive-next-practice-chip',
      'adaptive-next-practice-not-now'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/adaptiveNextPractice.js',
      'src/ui/AdaptiveNextPracticeUI.js',
      'src/locales/slices/adaptive-next-practice.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0065'])
  }),
  Object.freeze({
    id: 'kb-live-co-practice-gift-art',
    surface: 'menu',
    proxy: 'yin-coin',
    labelKeys: Object.freeze([
      'CO_PRACTICE_GIFT_ART_RECEIVED_TITLE',
      'CO_PRACTICE_GIFT_ART_RECEIVED_EMPTY'
    ]),
    menuPath: "⋯ → Records → Yin's Collections → Pieces we walked with",
    liveStatus: 'conditional',
    gate: Object.freeze({
      moduleRelPath: 'src/core/coPracticeGiftArtCatalog.js',
      anchor: 'CO_PRACTICE_GIFT_ART_SURFACE_ENABLED',
      note: 'Read-only gift-art block in collections when surface is on'
    }),
    codeAnchors: Object.freeze([
      'yin-coin-gift-art-list',
      'co-practice-gift-art-card',
      'CO_PRACTICE_GIFT_ART_RECEIVED_TITLE'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/coPracticeGiftArtGrant.js',
      'src/core/coPracticeGiftArtCatalog.js',
      'src/ui/FocusCoinsPanelUI.js',
      'src/ui/CoPracticeGiftArtCardUI.js',
      'src/locales/slices/co-practice-gift-art.json'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0066'])
  }),
  Object.freeze({
    id: 'kb-live-product-keyboard-shortcuts',
    surface: 'hud',
    labelKeys: Object.freeze([
      'SESSION_END_NOTIFICATION_TITLE',
      'SESSION_END_NOTIFICATION_BODY'
    ]),
    menuPath:
      'App-wide keys (Space, Cmd/Ctrl+E) · OS notification when a timed sit ends hidden',
    liveStatus: 'live',
    codeAnchors: Object.freeze([
      'bindProductKeyboardShortcuts',
      'CONFIDE_KEYBOARD_SHORTCUT',
      'SESSION_END_NOTIFICATION_TITLE'
    ]),
    authoritativeSources: Object.freeze([
      'src/core/productKeyboardShortcuts.js',
      'src/core/sessionEndSystemNotification.js',
      'src/locales/slices/session-end-notification.json',
      'docs/task-briefs/task-keyboard-shortcuts-system-notification.md'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0068'])
  }),
  Object.freeze({
    id: 'kb-live-inner-mirror',
    surface: 'hud',
    labelKeys: Object.freeze(['INNER_MIRROR_LEAVE', 'INNER_MIRROR_WEEKLY_OPEN']),
    menuPath: 'Thought Drop / Confide → Leave · Forget · Correct · Look at this week',
    liveStatus: 'conditional',
    gate: Object.freeze({
      moduleRelPath: 'src/core/innerMirror/innerMirrorMount.js',
      anchor: 'INNER_MIRROR_LEAVE_MOUNTED',
      note: 'Wide desktop, non-crisis; Leave and weekly review chrome'
    }),
    codeAnchors: Object.freeze([
      'inner-mirror-actions',
      'inner-mirror-status',
      'shouldShowInnerMirrorLeave'
    ]),
    authoritativeSources: Object.freeze([
      'src/ui/ConfideToYinUI.js',
      'src/core/innerMirror/innerMirrorStore.js',
      'src/core/innerMirror/innerMirrorWeeklyReview.js',
      'src/locales/slices/inner-mirror.json',
      'docs/INNER_MIRROR.md'
    ]),
    catalogKbIds: Object.freeze(['KB-FUNC-0060'])
  })
]);

/**
 * Contemplative Archive menu proxies derived from the enabled CA directory.
 * @returns {readonly KbLiveEntryRow[]}
 */
export function listKbLiveArchiveSealEntryRows() {
  return listEnabledContemplativeArchiveSealEntries().map((entry) =>
    Object.freeze({
      id: `kb-live-archive-seal-${entry.id}`,
      surface: 'menu',
      proxy: `${CONTEMPLATIVE_ARCHIVE_SEAL_PROXY_PREFIX}${entry.id}`,
      labelKeys: Object.freeze([
        entry.menuLabelKey || entry.cardTitleKey || entry.id
      ]),
      menuPath: `⋯ → Inspiration → Contemplative Archive (${entry.catalogId})`,
      liveStatus: 'entitlement-gated',
      gate: Object.freeze({
        moduleRelPath: 'src/core/memorialSealCatalogCa.js',
        anchor: entry.id,
        note: 'Menu after score unlock / reveal'
      }),
      codeAnchors: Object.freeze([
        CONTEMPLATIVE_ARCHIVE_SEAL_PROXY_PREFIX,
        entry.menuLabelKey || entry.id
      ]),
      authoritativeSources: Object.freeze([
        'src/core/memorialSealDirectory.js',
        'src/core/memorialSealCatalogCa.js',
        'src/core/idleChromeOrchestration.js'
      ]),
      catalogKbIds: Object.freeze(['KB-FUNC-0064'])
    })
  );
}

/**
 * RitualFlow rows derived from code SSOT (entitlement-gated menu proxies).
 * @returns {readonly KbLiveEntryRow[]}
 */
export function listKbLiveRitualEntryRows() {
  return listRitualConfigs().map((ritual) =>
    Object.freeze({
      id: `kb-live-ritual-${ritual.id}`,
      surface: 'ritual',
      proxy: ritual.menuProxy,
      labelKeys: Object.freeze([ritual.menuLabelKey]),
      menuPath: `⋯ → Rituals → ${ritual.menuLabelKey}`,
      liveStatus: 'entitlement-gated',
      gate: Object.freeze({
        moduleRelPath: 'src/core/RitualFlow.js',
        anchor: ritual.accessFeatureKey,
        note: 'Locked until entitlement unlocks ritual access'
      }),
      codeAnchors: Object.freeze([
        `menuLabelKey: '${ritual.menuLabelKey}'`,
        ritual.menuLabelKey
      ]),
      authoritativeSources: Object.freeze([
        'src/core/RitualFlow.js',
        'src/core/idleChromeOrchestration.js'
      ]),
      catalogKbIds: Object.freeze([RITUAL_CATALOG_KB_IDS[ritual.id]])
    })
  );
}

/**
 * Static + ritual rows for audits and markdown export.
 * @returns {readonly KbLiveEntryRow[]}
 */
export function listAllKbLiveEntryRows() {
  return Object.freeze([
    ...KB_LIVE_ENTRY_ROWS,
    ...listKbLiveArchiveSealEntryRows(),
    ...listKbLiveRitualEntryRows()
  ]);
}

/**
 * Menu-proxy rows only (for cross-check against listSecondaryChromeEntries).
 * @returns {readonly KbLiveEntryRow[]}
 */
export function listKbLiveMenuProxyRows() {
  return listAllKbLiveEntryRows().filter(
    (row) => row.surface === 'menu' || row.surface === 'ritual'
  );
}
