/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Idle chrome orchestration (responsive Task 3 · phase 1).
 * Shared stage / shell projection / secondary entry list for NarrowIdleShell
 * and WideIdleMoreMenu. Presentation (drawer vs ⋯) stays in the shells;
 * business decisions live here so the two files cannot drift.
 *
 * @see docs/task-briefs/task-responsive-single-chrome-line.md
 * @see docs/SHARED_RESOURCES.md §6
 */

import { shouldOfferLanguagePicker } from '../locales/localePreference.js';
import { listRitualConfigs } from './RitualFlow.js';
import { isEntitled } from './entitlement/entitlementGate.js';
import { isConfideUserVisible } from './confide/confideUserVisibilityGate.js';
import { isFocusCoinsAwardEnabled } from './focusCoinsAwardGate.js';
import { contemplativeArchiveSealIdFromProxy } from './memorialSealDirectory.js';
import { isContemplativeInquiryMenuVisible } from './contemplativeInquiryMemory.js';
import { isGuidedMeditationAvailable } from './guidedMeditationScriptCatalog.js';
import { resolveUpdateChannel } from './desktopUpdaterChannel.js';
import { practiceBackupCloudEnabled } from './practiceBackup/practiceBackupCloudEnabled.js';
import { isEmailJourneyCloudUiAllowedForChannel } from './practiceBackup/emailJourneyRestoreStatus.js';
import { maskEmailForAccount } from './practiceBackup/maskEmailForAccount.js';
import { isHomeSanctuaryNavEnabled } from './homeSanctuaryNavEnabled.js';
import {
  flattenPreferenceCenterEntries,
  listPreferenceCenterSubgroups
} from './preferencesCenterCatalog.js';


/** @typedef {'narrow' | 'wide'} IdleChromeViewport */

/**
 * Coarse chrome stage for role visibility (contract-level, not DOM).
 * @typedef {'idle' | 'arrival' | 'focusing' | 'overlay-suppress' | 'bridge'} IdleChromeStage
 */

/**
 * @typedef {object} ShellChromeFlags
 * @property {boolean} idle
 * @property {boolean} suppressed
 * @property {boolean} [keepQuickStart]
 * @property {boolean} [honestyBridgeActive]
 */

/**
 * @typedef {object} ShellChromeProjection
 * @property {ShellChromeFlags} narrow
 * @property {ShellChromeFlags} wide
 */

/**
 * @typedef {object} SecondaryEntryVisibility
 * @property {boolean} microRitualVisible
 * @property {boolean} companionVisible
 * @property {boolean} [companionEnabled]
 * @property {boolean} reminderAvailable
 * @property {boolean} [workEndAvailable]
 * @property {boolean} [newsletterSubmitted]
 * @property {boolean} [scenesEntitled] override; default = isEntitled(ritual.morning.access)
 * @property {boolean} [confideUserVisible] override; default = isConfideUserVisible()
 * @property {boolean} [companionGeneration] Electron wide L1 only; ignored on narrow-drawer
 * @property {boolean} [mustardSeedSealUnlocked] memorial seal menu after score unlock
 * @property {boolean} [contemplativeInquiryVisible] T79 Sit-with-a-question; default = not globally off
 * @property {Array<{ proxy: string, labelKey: string }>} [contemplativeArchiveSealMenus]
 * @property {boolean} [yinCoinVisible] override; default = isFocusCoinsAwardEnabled()
 * @property {boolean} [systemTtsAvailable] macOS Electron wide System TTS menu row
 * @property {boolean} [alwaysOnTopAvailable] Electron Keep-in-front preference row
 * @property {boolean} [windowLayoutAvailable] Electron companion-window / fullscreen-sit row
 * @property {boolean} [globalSitHotkeyAvailable] Electron global sit shortcut (T101)
 * @property {boolean} [trayTodaySatAvailable] Electron tray today-sat minutes (T102)
 * @property {boolean} [inputRhythmAvailable] Electron Mac Focus rhythm preference row
 * @property {boolean} [emailJourneyCloudUi] false hides Sign in (store / test)
 * @property {string} [signedInEmail] bound practice-backup email; menu shows a mask
 */

/**
 * @typedef {object} SecondaryChromeEntry
 * @property {string} [proxy]
 * @property {string} [handler]
 * @property {string} labelKey
 * @property {'item' | 'group-label' | 'sub-group-label'} [kind]
 * @property {string} [featureKey]
 * @property {boolean} [locked]
 * @property {boolean} [interactive] false = visible confirmation row, not clickable
 * @property {'beige-cta'} [emphasis]
 * @property {string} [testId]
 * @property {string} [hoverTipKey] glass hover subtitle on menu row (wide ⋯ / narrow drawer)
 * @property {string} [labelText] literal label (masked email); wins over labelKey
 * @property {boolean} [pinToMenuTop] keep above groups / favorites (T93 D6 Sign in)
 */

/** Menu / drawer row → onboarding hint id (mint dot on first visit). */
export const SECONDARY_PROXY_HINT_IDS = Object.freeze({
  honesty: 'honesty-optional',
  companion: 'how-shall-we-sit',
  reminder: 'in-app-reminder'
  // breath / micro-ritual: home left ball (quick-start), not a secondary row
  // language: no first-visit mint (always available)
  // advanced RitualFlow rows: entitlement-gated; no first-visit mint
});

/**
 * Inverse of SECONDARY_PROXY_HINT_IDS (hint → proxy key), or null.
 * @param {string} hintId
 * @returns {'honesty' | 'breath' | 'companion' | 'reminder' | null}
 */
export function secondaryProxyForHintId(hintId) {
  if (!hintId) return null;
  for (const [proxy, id] of Object.entries(SECONDARY_PROXY_HINT_IDS)) {
    if (id === hintId) {
      return /** @type {'honesty' | 'breath' | 'companion' | 'reminder'} */ (
        proxy
      );
    }
  }
  return null;
}

/**
 * Secondary Idle menu proxy → handler. Home balls / ♪ stay out (A2).
 * `close: false` keeps the sheet/menu for in-place panels (companion, language).
 *
 * @typedef {{
 *   handler: string,
 *   close?: boolean,
 *   stage?: string,
 *   prelude?: string,
 *   arg?: true
 * }} SecondaryProxyDispatchSpec
 */

export const SECONDARY_PROXY_DISPATCH = Object.freeze({
  'sanctuary-nav': { handler: 'onSanctuaryNav', close: true, arg: true },
  companion: {
    handler: 'onCompanion',
    close: false,
    stage: 'companion',
    prelude: 'onClearCompanion'
  },
  notifications: { handler: 'onNotifications', close: true, stage: 'notifications' },
  reminder: { handler: 'onReminder', close: true, stage: 'reminder' },
  'work-end': { handler: 'onWorkEnd', close: true, stage: 'workEnd' }, 'desk-start': { handler: 'onDeskStart', close: true, stage: 'deskStart' },
  language: { handler: 'onLanguage', close: false, stage: 'language' },
  sound: { handler: 'onSound', close: true, stage: 'sound' },
  'always-on-top': {
    handler: 'onAlwaysOnTop',
    close: true,
    stage: 'alwaysOnTop'
  },
  'window-layout': {
    handler: 'onWindowLayout',
    close: true,
    stage: 'windowLayout'
  },
  'global-sit-hotkey': {
    handler: 'onGlobalSitHotkey',
    close: true,
    stage: 'globalSitHotkey'
  },
  'tray-today-sat': {
    handler: 'onTrayTodaySat',
    close: true,
    stage: 'trayTodaySat'
  },
  'input-rhythm': {
    handler: 'onInputRhythm',
    close: true,
    stage: 'inputRhythm'
  },
  'mindflow-nebula': {
    handler: 'onMindflowNebula',
    close: true,
    stage: 'mindflowNebula'
  },
  'presence-field': {
    handler: 'onPresenceField',
    close: true,
    stage: 'presenceField'
  },
  'health-shortcut-log': {
    handler: 'onHealthShortcutLog',
    close: true,
    stage: 'healthShortcutLog'
  },
  'today-direction': { handler: 'onTodayDirection', close: true },
  'ground-exercise': { handler: 'onGroundExercise', close: true },
  'micro-ritual': { handler: 'onMicroRitual', close: true },
  'guided-meditation': { handler: 'onGuidedMeditation', close: true },
  'five-moments': { handler: 'onFiveMoments', close: true },
  honesty: { handler: 'onHonesty', close: true },
  'journey-log': { handler: 'onJourneyLog', close: true },
  'presence-signals': { handler: 'onPresenceSignals', close: true },
  'practice-marks': { handler: 'onPracticeMarks', close: true },
  'my-practices': { handler: 'onMyPractices', close: true },
  'yin-coin': { handler: 'onYinCoin', close: true },
  confide: { handler: 'onConfide', close: true },
  'daily-noticing': { handler: 'onDailyNoticing', close: true },
  'zen-cinema': { handler: 'onZenCinema', close: true },
  'daily-quote': { handler: 'onDailyQuote', close: true },
  'contemplative-inquiry': { handler: 'onContemplativeInquiry', close: true },
  'mustard-seed-seal': { handler: 'onMustardSeedSeal', close: true },
  wallpapers: { handler: 'onWallpapers', close: true },
  'art-collection': { handler: 'onArtCollection', close: true },
  sanctuary: { handler: 'onSanctuary', close: true },
  membership: { handler: 'onMembership', close: true },
  'tip-jar': { handler: 'onTipJar', close: true },
  newsletter: { handler: 'onNewsletter', close: true },
  community: { handler: 'onCommunity', close: true },
  'help-center': { handler: 'onHelpCenter', close: true },
  'co-practice-contract': {
    handler: 'onCoPracticeContract',
    close: true,
    stage: 'coPracticeContract'
  },
  'local-backup': {
    handler: 'onLocalBackup',
    close: true,
    stage: 'localBackup'
  },
  account: {
    handler: 'onAccount',
    close: true,
    stage: 'emailJourney'
  },
  'practice-study': {
    handler: 'onPracticeStudy',
    close: true,
    stage: 'practiceStudy'
  },
  'quiet-together': {
    handler: 'onQuietTogether',
    close: true,
    stage: 'quietTogether'
  },
  'focus-circle': {
    handler: 'onFocusCircle',
    close: true,
    stage: 'focusCircle'
  }
});

/** T134-K3: ⋯ / drawer "Arrival Practice" row (opens ArrivalPracticeUI via #btn-focus). */
export const ARRIVAL_PRACTICE_MENU_PROXY = 'arrival-practice';

/**
 * @param {string | null | undefined} proxy
 * @returns {{
 *   proxy: string,
 *   handler: string,
 *   close: boolean,
 *   stage?: string,
 *   prelude?: string,
 *   arg?: true | string
 * } | null}
 */
export function resolveSecondaryChromeDispatch(proxy) {
  if (typeof proxy !== 'string' || !proxy) return null;
  if (proxy === ARRIVAL_PRACTICE_MENU_PROXY) {
    // Handled directly by dispatchSecondaryChromeProxy (#btn-focus → ArrivalPracticeUI).
    return { proxy, handler: 'onArrivalPractice', close: true };
  }
  const staticSpec = Object.hasOwn(SECONDARY_PROXY_DISPATCH, proxy) ? SECONDARY_PROXY_DISPATCH[proxy] : undefined;
  if (staticSpec) {
    return {
      proxy,
      handler: staticSpec.handler,
      close: staticSpec.close !== false,
      stage: staticSpec.stage,
      prelude: staticSpec.prelude,
      arg: staticSpec.arg === true ? true : undefined
    };
  }
  for (const ritual of listRitualConfigs()) {
    if (ritual.menuProxy === proxy) {
      return {
        proxy,
        handler: 'onRitualFlow',
        close: true,
        arg: proxy
      };
    }
  }
  const sealId = contemplativeArchiveSealIdFromProxy(proxy);
  if (sealId) {
    return {
      proxy,
      handler: 'onContemplativeArchiveSeal',
      close: true,
      arg: sealId
    };
  }
  return null;
}

/**
 * @param {SecondaryChromeEntry} item
 * @returns {SecondaryChromeEntry}
 */
function attachSecondaryHandler(item) {
  if (
    !item ||
    item.kind === 'group-label' ||
    item.kind === 'sub-group-label' ||
    !item.proxy ||
    item.handler
  ) {
    return item;
  }
  const spec = resolveSecondaryChromeDispatch(item.proxy);
  if (!spec) return item;
  return { ...item, handler: spec.handler };
}

/**
 * Dev / test: missing chrome handlers must fail loudly (A4).
 * Production: log and leave the menu open.
 *
 * @param {{
 *   nodeEnv?: string,
 *   viteDev?: boolean,
 *   viteProd?: boolean,
 *   viteMode?: string
 * }} [env]
 * @returns {boolean}
 */
export function resolveHandlerStrictEnv(env = {}) {
  const nodeEnv =
    env.nodeEnv ??
    (typeof process !== 'undefined' ? process.env?.NODE_ENV : undefined);
  let viteDev = env.viteDev;
  let viteProd = env.viteProd;
  let viteMode = env.viteMode;
  if (viteDev === undefined || viteProd === undefined || viteMode === undefined) {
    try {
      if (viteDev === undefined) viteDev = import.meta.env?.DEV;
      if (viteProd === undefined) viteProd = import.meta.env?.PROD;
      if (viteMode === undefined) viteMode = import.meta.env?.MODE;
    } catch {
      /* node:test without Vite env */
    }
  }
  if (viteDev === true) return true;
  if (viteMode === 'test') return true;
  if (viteProd === true) return false;
  if (nodeEnv === 'production') return false;
  return true;
}

/**
 * Call a named chrome handler. Missing names throw in dev/test.
 *
 * @param {Record<string, unknown> | null | undefined} handlers
 * @param {string} name
 * @param {unknown[]} [args]
 * @param {{ strict?: boolean }} [opts]
 * @returns {unknown}
 */
export function invokeHandler(handlers, name, args = [], opts) {
  if (typeof name !== 'string' || !name) {
    throw new Error('[idle-chrome] invokeHandler requires a handler name');
  }
  const fn = handlers?.[name];
  if (typeof fn === 'function') return fn(...args);
  const message = `[idle-chrome] missing handler ${name}`;
  const strict = (opts ?? {}).strict ?? resolveHandlerStrictEnv();
  if (strict) throw new Error(message);
  console.error(message);
  return undefined;
}

/** @param {string} rowLabel @param {string} lockA11y */
export function ritualMenuLockAccessibleName(rowLabel, lockA11y) {
  const label = String(rowLabel || '').trim();
  const hint = String(lockA11y || '').trim();
  if (!label) return hint;
  if (!hint) return label;
  return `${label}. ${hint}`;
}

/**
 * Visual lock + accessible name for clickable unpaid ritual rows.
 * Must stay enabled: first-knife lock opens Membership, not a disabled row.
 *
 * @param {HTMLElement} btn
 * @param {SecondaryChromeEntry} item
 * @param {(key: string) => string} translate
 * @returns {void}
 */
export function decorateSecondaryLockButton(btn, item, translate) {
  if (!btn || item?.locked !== true) return;
  btn.classList.add('is-locked');
  btn.removeAttribute('disabled');
  btn.removeAttribute('aria-disabled');
  const mark = document.createElement('span');
  mark.className = 'ft-secondary-menu-lock';
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = '🔒';
  btn.appendChild(mark);
  const rowLabel =
    typeof translate === 'function' ? translate(item.labelKey) : '';
  const hint =
    typeof translate === 'function' ? translate('RITUAL_MENU_LOCK_A11Y') : '';
  btn.setAttribute('aria-label', ritualMenuLockAccessibleName(rowLabel, hint));
  if (typeof translate === 'function') {
    btn.title = translate('ritual.menu_locked');
  }
}

/**
 * Look up proxy → handler and run chrome prep. Uses `invokeHandler`
 * (dev/test throw; production log). Does not close chrome when missing.
 * Locked ritual rows show the soft Support Yin notice (not Membership).
 * Static rows stay blocked. My Practices stays browseable when locked so unpaid
 * users can still view; create/edit/start use the same Support Yin notice.
 *
 * @param {string | null | undefined} proxy
 * @param {{
 *   handlers: Record<string, unknown>,
 *   closeFirst?: boolean,
 *   runPrelude?: boolean,
 *   clearStage?: () => void,
 *   close?: () => void,
 *   addStage?: (stage: string) => void,
 *   handlerStrict?: boolean
 * }} host
 * @param {{ locked?: boolean, interactive?: boolean }} [entryMeta]
 * @returns {'blocked' | 'missing-handler' | 'invoked' | 'unknown'}
 */
export function dispatchSecondaryChromeProxy(proxy, host, entryMeta = {}) {
  if (
    proxy === ARRIVAL_PRACTICE_MENU_PROXY &&
    entryMeta.interactive !== false
  ) {
    // Close the drawer / ⋯ first, then reuse the Sit ball's production
    // #btn-focus click, which starts the multi-step ArrivalPracticeUI.
    if (host.closeFirst) host.close?.();
    host.clearStage?.();
    if (!host.closeFirst) host.close?.();
    const el =
      typeof document !== 'undefined'
        ? document.getElementById('btn-focus')
        : null;
    if (el && !el.disabled && !el.hidden) {
      const prev = el.style.pointerEvents;
      el.style.pointerEvents = 'auto';
      el.click();
      el.style.pointerEvents = prev;
    }
    return 'invoked';
  }
  if (entryMeta.interactive === false) {
    return 'blocked';
  }
  if (entryMeta.locked === true && proxy !== 'my-practices') {
    // Soft Support Yin notice (PO 2026-12-21); keep Membership menu row separate.
    if (host.closeFirst) host.close?.();
    host.clearStage?.();
    if (!host.closeFirst) host.close?.();
    try {
      // Mounted from main.js — keeps core free of ui imports (B1 gate).
      globalThis.__showFreeUserPaidFeatureNotice?.();
    } catch {
      /* notice is best-effort */
    }
    return 'invoked';
  }
  const spec = resolveSecondaryChromeDispatch(proxy);
  if (!spec) return 'unknown';
  const strictOpt =
    host.handlerStrict === undefined
      ? undefined
      : { strict: host.handlerStrict };
  const fn = host.handlers?.[spec.handler];
  if (typeof fn !== 'function') {
    invokeHandler(host.handlers, spec.handler, [], strictOpt);
    return 'missing-handler';
  }
  if (host.closeFirst && spec.close) host.close?.();
  host.clearStage?.();
  if (!host.closeFirst && spec.close) host.close?.();
  if (spec.stage) host.addStage?.(spec.stage);
  if (spec.prelude && host.runPrelude !== false) {
    invokeHandler(host.handlers, spec.prelude, [], strictOpt);
  }
  if (spec.arg === undefined) fn();
  else fn(spec.arg);
  return 'invoked';
}

/**
 * @param {HTMLElement} btn
 * @param {boolean} show
 * @returns {void}
 */
export function syncSecondaryMenuHintDot(btn, show) {
  if (!btn) return;
  let dot = btn.querySelector(':scope > .ft-secondary-menu-hint-dot');
  if (!show) {
    dot?.remove();
    return;
  }
  if (!dot) {
    dot = document.createElement('span');
    dot.className = 'ft-secondary-menu-hint-dot';
    dot.setAttribute('aria-hidden', 'true');
    btn.appendChild(dot);
  }
}


function isEmailJourneyMenuInteractive(visibility = {}) {
  if (visibility.emailJourneyCloudUi === false) return false;
  if (!practiceBackupCloudEnabled) return false;
  const env = typeof process !== 'undefined' && process.env ? process.env : {};
  return isEmailJourneyCloudUiAllowedForChannel(resolveUpdateChannel(env));
}

/**
 * Top-of-menu Sign in / masked email. Hidden on invite-gate and store builds.
 * @param {SecondaryEntryVisibility} visibility
 * @returns {SecondaryChromeEntry | null}
 */
function buildEmailJourneyAccountMenuRow(visibility = {}) {
  if (!isEmailJourneyMenuInteractive(visibility)) return null;
  const email =
    typeof visibility.signedInEmail === 'string'
      ? visibility.signedInEmail.trim()
      : '';
  if (email) {
    return {
      proxy: 'account',
      labelKey: 'EMAIL_JOURNEY_MENU_SIGN_IN',
      labelText: maskEmailForAccount(email),
      testId: 'idle-account-email-restore',
      kind: 'action',
      pinToMenuTop: true
    };
  }
  return {
    proxy: 'account',
    labelKey: 'EMAIL_JOURNEY_MENU_SIGN_IN',
    testId: 'idle-account-email-restore',
    kind: 'action',
    pinToMenuTop: true
  };
}

/** Narrow park / stage body classes (single spelling). */
export const NARROW_STAGE_CLASS = Object.freeze({
  companion: 'ft-narrow-stage-companion',
  notifications: 'ft-narrow-stage-notifications',
  reminder: 'ft-narrow-stage-reminder',
  workEnd: 'ft-narrow-stage-work-end',
  sound: 'ft-narrow-stage-sound',
  language: 'ft-narrow-stage-language',
  coPracticeContract: 'ft-narrow-stage-co-practice-contract',
  localBackup: 'ft-narrow-stage-local-backup',
  emailJourney: 'ft-narrow-stage-email-journey',
  practiceStudy: 'ft-narrow-stage-practice-study',
  quietTogether: 'ft-narrow-stage-quiet-together',
  focusCircle: 'ft-narrow-stage-focus-circle',
  alwaysOnTop: 'ft-narrow-stage-always-on-top',
  windowLayout: 'ft-narrow-stage-window-layout',
  globalSitHotkey: 'ft-narrow-stage-global-sit-hotkey',
  trayTodaySat: 'ft-narrow-stage-tray-today-sat',
  inputRhythm: 'ft-narrow-stage-input-rhythm',
  mindflowNebula: 'ft-narrow-stage-mindflow-nebula',
  presenceField: 'ft-narrow-stage-presence-field',
  healthShortcutLog: 'ft-narrow-stage-health-shortcut-log'
});

/** Wide park / stage body classes (single spelling). */
export const WIDE_STAGE_CLASS = Object.freeze({
  companion: 'ft-wide-stage-companion',
  notifications: 'ft-wide-stage-notifications',
  reminder: 'ft-wide-stage-reminder',
  workEnd: 'ft-wide-stage-work-end',
  sound: 'ft-wide-stage-sound',
  language: 'ft-wide-stage-language',
  systemTts: 'ft-wide-stage-system-tts',
  alwaysOnTop: 'ft-wide-stage-always-on-top',
  windowLayout: 'ft-wide-stage-window-layout',
  globalSitHotkey: 'ft-wide-stage-global-sit-hotkey',
  trayTodaySat: 'ft-wide-stage-tray-today-sat',
  inputRhythm: 'ft-wide-stage-input-rhythm',
  mindflowNebula: 'ft-wide-stage-mindflow-nebula',
  presenceField: 'ft-wide-stage-presence-field',
  healthShortcutLog: 'ft-wide-stage-health-shortcut-log',
  coPracticeContract: 'ft-wide-stage-co-practice-contract',
  localBackup: 'ft-wide-stage-local-backup',
  emailJourney: 'ft-wide-stage-email-journey',
  practiceStudy: 'ft-wide-stage-practice-study',
  quietTogether: 'ft-wide-stage-quiet-together',
  focusCircle: 'ft-wide-stage-focus-circle'
});

/**
 * Resolve coarse stage from the same inputs `resyncSessionChrome` uses.
 *
 * @param {{
 *   focusing: boolean,
 *   arrivalOpen: boolean,
 *   overlayActive: boolean,
 *   honestyBusy: boolean,
 *   bridgeVisible: boolean,
 *   companionExpanded?: boolean,
 *   postChoosePending?: boolean
 * }} input
 * @returns {IdleChromeStage}
 */
export function resolveIdleChromeStage(input) {
  const {
    focusing,
    arrivalOpen,
    overlayActive,
    honestyBusy,
    bridgeVisible
  } = input;
  if (focusing) return 'focusing';
  // Arrival / Companion / Honesty / Choose→nod: Quick-only chrome.
  if (
    arrivalOpen ||
    input.companionExpanded ||
    honestyBusy ||
    input.postChoosePending
  ) {
    return 'arrival';
  }
  // Reflection / micro-ritual / other post-session overlays (not honesty busy).
  if (overlayActive) return 'overlay-suppress';
  if (bridgeVisible) return 'bridge';
  return 'idle';
}

/**
 * When true: hide Sit / Honesty / ⋯ (or grabber), keep Quick Start ball.
 * Arrival, Honesty check-in UI, Companion picker, and the Choose→nod gap
 * before Companion expands (`postChoosePending`).
 * Companion still uses this latch so Honesty does not snap back and so
 * `clearStage` does not dismiss the trio. The Breath/Quick home ball is
 * hidden separately while the trio is open (`ft-wide-stage-companion`).
 *
 * @param {{
 *   arrivalOpen?: boolean,
 *   honestyBusy?: boolean,
 *   companionExpanded?: boolean,
 *   postChoosePending?: boolean
 * }} input
 * @returns {boolean}
 */
export function shouldKeepQuickStartOnly(input) {
  return Boolean(
    input.arrivalOpen ||
      input.honestyBusy ||
      input.companionExpanded ||
      input.postChoosePending
  );
}

/**
 * Narrow / wide shell flags — must match `sessionChromeSync.resyncSessionChrome`
 * and the wide suppress half of `syncHonestyIdleEntry`.
 *
 * @param {{
 *   focusing: boolean,
 *   overlayActive: boolean,
 *   honestyBusy: boolean,
 *   arrivalOpen: boolean,
 *   bridgeVisible: boolean,
 *   companionExpanded?: boolean,
 *   postChoosePending?: boolean
 * }} input
 * @returns {ShellChromeProjection}
 */
export function resolveShellChromeProjection(input) {
  const {
    focusing,
    overlayActive,
    honestyBusy,
    arrivalOpen,
    bridgeVisible,
    companionExpanded = false,
    postChoosePending = false
  } = input;
  const keepQuickStart = shouldKeepQuickStartOnly({
    arrivalOpen,
    honestyBusy,
    companionExpanded,
    postChoosePending
  });
  // Arrival / Honesty / Companion / post-Choose: suppress secondary, keep Quick.
  // Reflection / micro-ritual overlay without keepQuickStart: full suppress.
  const chromeSuppressed = Boolean(
    overlayActive || honestyBusy || companionExpanded || postChoosePending
  );
  return {
    narrow: {
      idle: !focusing,
      // Narrow home balls (z30) sit above bridge CTA (z18 in #ui-overlay) —
      // must full-suppress on bridge so Yes/No are not covered. ActionBar stays
      // (setSuppressed + !keepQuickStart → is-suppressed; ActionBar exempt).
      suppressed: Boolean(chromeSuppressed || bridgeVisible),
      keepQuickStart,
      honestyBridgeActive: bridgeVisible
    },
    wide: {
      idle: !focusing,
      // Wide ⋯ also suppresses on Honesty bridge (narrow ActionBar stays).
      suppressed: Boolean(chromeSuppressed || bridgeVisible),
      keepQuickStart,
      honestyBridgeActive: bridgeVisible
    }
  };
}

/** Pointer / touch hit strip for T47 edge-recall ⋯ / grabber (px). */
export const EDGE_RECALL_HIT_PX = 24;

/**
 * Map narrow/wide shell flags to orchestration stage (mirrors sessionChromeSync inputs).
 *
 * @param {{
 *   idle: boolean,
 *   suppressed: boolean,
 *   keepQuickStart?: boolean,
 *   honestyBridgeActive?: boolean
 * }} flags
 * @returns {IdleChromeStage}
 */
export function resolveIdleChromeStageForShellFlags(flags) {
  const {
    idle,
    suppressed,
    keepQuickStart = false,
    honestyBridgeActive = false
  } = flags;
  if (!idle) return 'focusing';
  if (honestyBridgeActive) return 'bridge';
  if (suppressed && keepQuickStart) return 'arrival';
  if (suppressed) return 'overlay-suppress';
  return 'idle';
}

/**
 * Contract-level role visibility for Sit / Quick Start / Honesty / More(⋯) /
 * Grabber. Aligns with SHARED_RESOURCES §6 narrative (not a third SSOT —
 * registry selectors remain the lock).
 *
 * @param {{ stage: IdleChromeStage, viewport: IdleChromeViewport }} input
 * @returns {{
 *   sit: 'visible' | 'hidden' | 'disabled',
 *   quickStart: 'visible' | 'hidden',
 *   honesty: 'visible' | 'hidden' | 'in-menu',
 *   moreOrGrabber: 'visible' | 'hidden' | 'na' | 'edge-recall',
 *   actionBar: 'visible' | 'na'
 * }}
 */
export function resolveRoleVisibility(input) {
  const { stage, viewport } = input;
  const narrow = viewport === 'narrow';

  if (stage === 'focusing') {
    return {
      sit: 'hidden',
      quickStart: 'hidden',
      honesty: 'hidden',
      moreOrGrabber: 'edge-recall',
      actionBar: narrow ? 'visible' : 'na'
    };
  }

  if (stage === 'arrival') {
    return {
      sit: 'hidden',
      quickStart: 'visible',
      honesty: 'hidden',
      moreOrGrabber: 'visible',
      actionBar: narrow ? 'visible' : 'na'
    };
  }

  if (stage === 'overlay-suppress') {
    return {
      sit: 'hidden',
      quickStart: 'hidden',
      honesty: 'hidden',
      moreOrGrabber: 'visible',
      actionBar: narrow ? 'visible' : 'na'
    };
  }

  if (stage === 'bridge') {
    // Narrow: hide home balls + grabber (they cover Yes/No); ActionBar stays.
    // Wide: ⋯ hidden; home balls may still show below the glass panel.
    return {
      sit: narrow ? 'hidden' : 'visible',
      quickStart: narrow ? 'hidden' : 'visible',
      honesty: narrow ? 'hidden' : 'visible',
      moreOrGrabber: 'hidden',
      actionBar: narrow ? 'visible' : 'na'
    };
  }

  // idle — both viewports: Sit / Quick / Honesty are home balls (wide ⋯ is secondary only).
  return {
    sit: 'visible',
    quickStart: 'visible',
    honesty: 'visible',
    moreOrGrabber: 'visible',
    actionBar: narrow ? 'visible' : 'na'
  };
}

/**
 * Push a section heading only when the group has at least one row.
 *
 * @param {SecondaryChromeEntry[]} out
 * @param {string} labelKey
 * @param {Array<SecondaryChromeEntry | false | null | undefined>} items
 * @returns {void}
 */
function pushLabeledGroup(out, labelKey, items) {
  const rows = [];
  for (const item of items) {
    if (item && typeof item === 'object') rows.push(item);
  }
  if (rows.length === 0) return;
  out.push({ kind: 'group-label', labelKey });
  for (const row of rows) out.push(attachSecondaryHandler(row));
}

/**
 * Secondary chrome entries for drawer (narrow) or ⋯ menu (wide).
 * Honesty check-in lives in Practice (below Five Moments). The third home ball
 * opens Five Moments Compass — never listed here.
 * Same four groups on both shells; presentation (drawer vs right sheet) stays in UI.
 *
 * @param {'narrow-drawer' | 'wide-more'} surface
 * @param {SecondaryEntryVisibility} visibility
 * @returns {SecondaryChromeEntry[]}
 */
export function listSecondaryChromeEntries(surface, visibility) {
  const companionOk =
    Boolean(visibility.companionVisible) &&
    (surface === 'narrow-drawer' ||
      visibility.companionEnabled !== false);

  /** @type {SecondaryChromeEntry[]} */
  const out = [];

  const accountTop = buildEmailJourneyAccountMenuRow(visibility);
  if (accountTop) out.push(attachSecondaryHandler(accountTop));

  // Breath practice is the home left ball — never list in drawer / ⋯.
  // Sound: ActionBar ♪ is primary; Preferences `sound` row is census escape hatch.

  const yinCoinVisible =
    typeof visibility.yinCoinVisible === 'boolean'
      ? visibility.yinCoinVisible
      : isFocusCoinsAwardEnabled({
          search:
            typeof location !== 'undefined' && location?.search
              ? location.search
              : ''
        });
  const confideVisible =
    typeof visibility.confideUserVisible === 'boolean'
      ? visibility.confideUserVisible
      : isConfideUserVisible();
  const contemplativeInquiryVisible =
    typeof visibility.contemplativeInquiryVisible === 'boolean'
      ? visibility.contemplativeInquiryVisible
      : isContemplativeInquiryMenuVisible();

  pushLabeledGroup(out, 'MENU_GROUP_PRACTICE', [
    isHomeSanctuaryNavEnabled()
      ? { proxy: 'sanctuary-nav', labelKey: 'SANCTUARY_NAV_MENU_LABEL' }
      : null,
    companionOk
      ? { proxy: 'companion', labelKey: 'COMPANION_MODE_HINT' }
      : null,
    // Menu entry stays top-right ⋯ / narrow grabber (MENU_CHROME_CENSUS §1 #4).
    { proxy: 'ground-exercise', labelKey: 'GROUND_EXERCISE_MENU_LABEL' },
    isGuidedMeditationAvailable()
      ? { proxy: 'guided-meditation', labelKey: 'GUIDED_MEDITATION_MENU_LABEL' }
      : null,
    { proxy: 'five-moments', labelKey: 'FIVE_MOMENTS_MENU_LABEL' },
    { proxy: 'honesty', labelKey: 'HONESTY_IDLE_ENTRY' },
    confideVisible
      ? {
          proxy: 'confide',
          labelKey: 'CONFIDE_MENU_LABEL'
        }
      : null,
    {
      proxy: 'daily-noticing',
      labelKey: 'DAILY_NOTICING_MENU_LABEL',
      testId: 'idle-daily-noticing'
    },
    contemplativeInquiryVisible
      ? {
          proxy: 'contemplative-inquiry',
          labelKey: 'CI_EX1_MENU_LABEL',
          testId: 'idle-contemplative-inquiry'
        }
      : null,
    {
      proxy: 'my-practices',
      labelKey: 'MY_PRACTICES_MENU_LABEL',
      testId: 'idle-my-practices',
      featureKey: 'ritual.custom.access',
      locked: !isEntitled('ritual.custom.access')
    },
    // T134-K3: standalone Arrival Practice → multi-step ArrivalPracticeUI
    // (same path as the Sit ball: clicks the production #btn-focus).
    {
      proxy: 'arrival-practice',
      labelKey: 'MORE_MENU_ARRIVAL_PRACTICE',
      testId: 'idle-arrival-practice'
    }
  ]);

  pushLabeledGroup(out, 'MENU_GROUP_RECORDS', [
    { proxy: 'journey-log', labelKey: 'JOURNEY_LOG_MENU_LABEL' },
    { proxy: 'presence-signals', labelKey: 'PRESENCE_SIGNALS_MENU_LABEL' },
    {
      proxy: 'practice-marks',
      labelKey: 'PRACTICE_MARKS_MENU_LABEL',
      testId: 'idle-practice-marks'
    },
    yinCoinVisible
      ? {
          proxy: 'yin-coin',
          labelKey: 'YIN_COIN_MENU_LABEL',
          testId: 'idle-yin-coin'
        }
      : null
  ]);

  pushLabeledGroup(out, 'MENU_GROUP_INSPIRATION', [
    { proxy: 'daily-quote', labelKey: 'DAILY_ZEN_QUOTE_MENU_LABEL' },
    {
      proxy: 'zen-cinema',
      labelKey: 'ZEN_CINEMA_MENU_LABEL',
      hoverTipKey: 'ZEN_CINEMA_MENU_HOVER_TIP'
    },
    visibility.mustardSeedSealUnlocked
      ? {
          proxy: 'mustard-seed-seal',
          labelKey: 'MUSTARD_SEED_SEAL_MENU_LABEL'
        }
      : null,
    ...(visibility.contemplativeArchiveSealMenus ?? []).map((row) =>
      attachSecondaryHandler({
        proxy: row.proxy,
        labelKey: row.labelKey,
        handler: 'onContemplativeArchiveSeal'
      })
    ),
    { proxy: 'wallpapers', labelKey: 'WALLPAPER_MENU_LABEL' },
    {
      proxy: 'art-collection',
      labelKey: 'ART_COLLECTION_MENU_LABEL',
      testId: 'idle-art-collection'
    }
  ]);

  pushLabeledGroup(out, 'MENU_GROUP_NOT_ALONE', [
    { proxy: 'quiet-together', labelKey: 'QUIET_TOGETHER_MENU_LABEL' },
    { proxy: 'focus-circle', labelKey: 'FOCUS_CIRCLE_MENU_LABEL' },
    { proxy: 'community', labelKey: 'COMMUNITY_MENU_LABEL' }
  ]);

  const prefEntries = flattenPreferenceCenterEntries(
    listPreferenceCenterSubgroups(visibility, {
      shouldOfferLanguagePicker
    })
  );
  pushLabeledGroup(out, 'MENU_GROUP_PREFERENCES', prefEntries);

  // Sanctuary / Tea / Membership catalog stay on the top-right Support FAB.
  // Preferences must not list Subscription or approximate prices (11/27 row 25).

  // T134-K3: the standalone RitualFlow group (ritual-morning /
  // ritual-emotional-reset / ritual-work-transition) is no longer listed in
  // the drawer / ⋯ menu, so users see one Rituals entry (Practice →
  // My Practices). RitualFlow itself and proxy dispatch stay intact for
  // cold-start / orientation deep links (resolveSecondaryChromeDispatch).

  return out;
}

/**
 * Proxies under ⋯ → Preferences (A3 desktop shortcut parity).
 *
 * @param {'narrow-drawer' | 'wide-more'} surface
 * @param {SecondaryEntryVisibility} visibility
 * @returns {string[]}
 */
export function listPreferencesGroupProxies(surface, visibility) {
  const entries = listSecondaryChromeEntries(surface, visibility);
  /** @type {string[]} */
  const proxies = [];
  let inGroup = false;
  for (const entry of entries) {
    if (entry.kind === 'group-label') {
      inGroup = entry.labelKey === 'MENU_GROUP_PREFERENCES';
      continue;
    }
    if (!inGroup || entry.kind === 'sub-group-label' || !entry.proxy) continue;
    proxies.push(entry.proxy);
  }
  return proxies;
}
