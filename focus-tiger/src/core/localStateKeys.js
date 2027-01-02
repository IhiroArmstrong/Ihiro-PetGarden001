/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Focus Tiger 全部 localStorage key（一键重置用）。
 * 新增 key 时：同步本列表 + docs/SHARED_RESOURCES.md，
 * 并在同一 PR 把该 key 写入 PRACTICE_BACKUP_EXPORT_KEYS 或
 * LOCAL_BACKUP_EXCLUDE_ROWS / LOCAL_BACKUP_RESET_ONLY_KEYS
 * （`npm run audit:local-backup-coverage` 对未分类会失败）。
 * 若新 key 参与冷启动欢迎 / 吹花 / 四选卡门闩，还须改
 * `FLOWER_WELCOME_RESET_LOCAL_KEYS` / `WELCOME_DAILY_QUOTA_RESET_LOCAL_KEYS`
 * / `debugScenarioReset.js` 场景配方（残余风险：场景映射仍是人工清单）。
 */

export const FOCUS_TIGER_LOCAL_STORAGE_KEYS = Object.freeze([
  'focus-tiger.daily-completions.v1',
  'focus-tiger.focus-session-end.v1',
  'focus-tiger.practice-days.v1',
  'focus-tiger.lotus-pond.v1',
  'focus-tiger.growth-journey-stage.v1',
  'focus-tiger.growth-journey-focus-stage.v1',
  'focus-tiger.growth-state.v1',
  'focus-tiger.health-shortcut-log-enabled.v1',
  'focus-tiger.tray-today-sat-enabled.v1',
  'focus-tiger.milestone-glow.v1',
  'focus-tiger.ritual-completions.v1',
  'focus-tiger.honesty-bridge.v1',
  'focus-tiger.retention-funnel.v1',
  'focus-tiger.intentions.v1',
  'focus-tiger.reflections.v1',
  'focus-tiger.presence-signals.v1',
  'focus-tiger.presence-signals-disclosure-seen.v1',
  'focus-tiger.presence-freetext-l3-consent.v1',
  'focus-tiger.companion-mode.v1',
  'focus-tiger.cold-start-goal-seen.v1',
  'focus-tiger.cold-start-goal-options-seen.v1',
  'focus-tiger.cold-start-direct-sit-hint.v1',
  'focus-tiger.cold-start-direct-sit-pending.v1',
  'focus-tiger.cold-start-goal-choice.v1',
  'focus-tiger.cold-start-stepped-hints.v1',
  'focus-tiger.home-sanctuary-nav-seen.v1',
  'focus-tiger.collections-art-bridge-seen.v1',
  'focus-tiger.reminder-quota.v1',
  'focus-tiger.reminder-preference.v1',
  'focus-tiger.return-after-gap-welcome-shown.v1',
  'focus-tiger.ics-reminder-sequence.v1',
  'focus-tiger.work-end-preference.v1',
  'focus-tiger.work-end-invite-day.v1',
  'focus-tiger.desk-start-preference.v1',
  'focus-tiger.desk-start-invite-day.v1',
  'focus-tiger.evening-practice-facts-consent.v1',
  'focus-tiger.evening-practice-facts.v1',
  'focus-tiger.in-app-notifications.v1',
  'focus-tiger.hints-seen.v1',
  'focus-tiger.hints-discovery-idle.v1',
  'focus-tiger.ambient-nudge.seen.v1',
  'focus-tiger.ambient-pref.v1',
  'focus-tiger.awaken-check-ins.v1',
  'focus-tiger.companion-channel-recent-ids.v1',
  'focus-tiger.contemplative-inquiry-ex1.v1',
  'focus-tiger.daily-noticing.v1',
  'focus-tiger.invite-outcomes.v1',
  'focus-tiger.session-duration-offer.v1',
  'focus-tiger.pref-state-read.v1',
  'focus-tiger.co-practice-gift-art.v1',
  'focus-tiger.yin-adaptation.v1',
  'focus-tiger.adaptive-next-practice.v1',
  'focus-tiger.focus-duration-manual-anchor.v1',
  'focus-tiger.session-cues.v1',
  'focus-tiger.system-tts-pref.v1',
  'focus-tiger.yin-speaks-with-you.v1',
  'focus-tiger.locale.v1',
  'focus-tiger.locale-greeting.v1',
  'focus-tiger.scene-anim-cooldown.v1',
  'focus-tiger.scene-anim-daily.v1',
  'focus-tiger.flower-welcome.v1',
  'focus-tiger.flower-welcome-flag.v1',
  'focus-tiger.tip-jar.v1',
  'focus-tiger.contextual-tea-tip.v1',
  'focus-tiger.monetization-funnel.v1',
  'focus-tiger.monetization-funnel-opt-in.v1',
  'focus-tiger.newsletter-capture.v1',
  'focus-tiger.newsletter-digest-seen.v1',
  'focus-tiger.system-maint-seen.v1',
  'focus-tiger.open-ended-nudge.v1',
  'focus-tiger.sanctuary-entitlement.v1',
  'focus-tiger.entitlement-cache.v1',
  'focus-tiger.companion-entitlement.v1',
  'focus-tiger.entitlement-ownership.v1',
  'focus-tiger.entitlement-mock.v1',
  'focus-tiger.membership-device.v1',
  'focus-tiger.five-moments-compass-seen.v1',
  'focus-tiger.wellness-disclaimer-seen.v1',
  'focus-tiger.moment-whispers-seen.v1',
  'focus-tiger.journey-log.v1',
  'focus-tiger.companion-merch.v1',
  'focus-tiger.mindfulness-scroll.v1',
  'focus-tiger.mindflow-nebula-enabled.v1',
  'focus-tiger.presence-field-enabled.v1',
  'focus-tiger.practice-backup.v1',
  'focus-tiger.practice-paper-hidden.v1',
  'focus-tiger.stable-prefs.v1',
  'focus-tiger.menu-favorites.v1',
  'focus-tiger.daily-wisdom.v1',
  'focus-tiger.mustard-seed-seal.v1',
  'focus-tiger.contemplative-archive-seals.v1',
  'focus-tiger.daily-zen-quote-pool-v2.v1',
  'focus-tiger.idle-companion-pip.v1',
  'focus-tiger.brand-yin-way-first-reflect.v1',
  'focus-tiger.focus-coins.v1',
  'focus-tiger.focus-essence.v1',
  'focus-tiger.ype-companion-style.v1',
  'focus-tiger.ype-cloud-personalization-consent.v1',
  'focus-tiger.ype-personalization-pack.v1',
  'focus-tiger.idle-yin-tap-hint.v1',
  'focus-tiger.quiet-together.v1',
  'focus-tiger.focus-circle.v1',
  'focus-tiger.focus-circle-presence-snapshot.v1',
  'focus-tiger.focus-circle-witness-responded.v1',
  'focus-tiger.focus-circle-passive-share.v1',
  'focus-tiger.focus-circle-was-here-mark.v1',
  'focus-tiger.focus-circle-identity.v1',
  'focus-tiger.focus-circle-identity-hidden.v1',
  'focus-tiger.focus-duration-pref.v1',
  'focus-tiger.confide-observation.v1',
  'focus-tiger.confide-consent.v1',
  'focus-tiger.thought-drop-local-ai-replies.v1',
  'focus-tiger.growth-journal.v1',
  'focus-tiger.growth-journal-consent.v1',
  'focus-tiger.inner-mirror.v1',
  'focus-tiger.co-practice-research-week-ledger.v1',
  'focus-tiger.co-practice-research-consent.v1',
  'focus-tiger.co-practice-research-last-post.v1',
  'focus-tiger.co-practice-research-weekly-schedule.v1',
  'focus-tiger.co-practice-research-first-sit-prompt.v1',
  'focus-tiger.email-journey-sit-complete-prompt.v1',
  'focus-tiger.dev-co-practice-research-consent-fixture.v1',
  'focus-tiger.session-presence-ring.v1',
  'focus-tiger.t54-research-log.v1',
  'focus-tiger.t54-research-consent.v1',
  'focus-tiger.t54-research-last-post.v1',
  'focus-tiger.seasonal-whisper.v1',
  'focus-tiger.desktop-checkout-pending.v1',
  'focus-tiger.ritual-recipe.v1',
  'focus-tiger.ritual-recipe-analytics-opt-in.v1',
  'focus-tiger.custom-rituals.v1',
  'focus-tiger.custom-ritual-shares.v1',
  'focus-tiger.home-layout-v2.v1',
  'focus-tiger.home-v2-topbar-expanded.v1',
  'focus-tiger.last-home-practice.v1',
  'focus-tiger.guided-meditation-catalog.v1',
  'focus-tiger.practice-imprint.v1',
  'focus-tiger.focus-circle-beside.v1',
  'focus-tiger.zen-space-backdrop.v1',
  'focus-tiger.quiet-room-desk-ornaments.v1',
  'focus-tiger.quiet-reflection.v1',
  'focus-tiger.inner-capability.v1',
  'focus-tiger.clarity-moments.v1',
  'focus-tiger.clarity-moments-prompt-pref.v1',
  'focus-tiger.reflection-moments.v1',
  'focus-tiger.quiet-moments.v1',
  'focus-tiger.apple-focus.v1',
  'focus-tiger.quiet-wisdom-collection.v1',
  'focus-tiger.icloud-auto-backup.v1'
,
  'focus-tiger.companion-rhythm.v1'
]);

/**
 * Per-feature paid trial counts (K2 generic 3-trial counter).
 * Same family as `samatia.free-local-ai-trials.v1`: deliberately NOT on the
 * `focus-tiger.*.v1` DEV reset whitelist above, and not practice-backup export
 * (see `LOCAL_BACKUP_OUTSIDE_RESET_DEVICE_TRIAL_KEYS`).
 */
export const PAID_FEATURE_TRIAL_COUNTS_V1 = 'samatia.paid-feature-trials.v1';

/** sessionStorage：重置后首屏 toast（不写入 localStorage，避免被清空逻辑误伤）。 */
/** T136-K1a A Quiet Reflection: per-week user notes (device-local). */
export const QUIET_REFLECTION_STORAGE_KEY = 'focus-tiger.quiet-reflection.v1';

/** T145-K1 Inner Capability: user-confirmed moments + cooldown clock (device-local). */
export const INNER_CAPABILITY_STORAGE_KEY = 'focus-tiger.inner-capability.v1';

/** T146-K1 Clarity Moments: local Before & After reflection lines (device-local). */
export const CLARITY_MOMENTS_STORAGE_KEY = 'focus-tiger.clarity-moments.v1';

/** T146-K1 Clarity Moments: Before & After prompt auto-ask preference, default on (device-local). */
export const CLARITY_MOMENTS_PROMPT_PREF_STORAGE_KEY =
  'focus-tiger.clarity-moments-prompt-pref.v1';

/** T155-K2c Reflection moments: only moments the user explicitly confirmed (device-local). */
export const REFLECTION_MOMENTS_STORAGE_KEY = 'focus-tiger.reflection-moments.v1';

/** #32-K2f Your Quiet Moments: reminder preferences kept on this device. */
export const QUIET_MOMENTS_STORAGE_KEY = 'focus-tiger.quiet-moments.v1';

/** T150-K1h Apple Focus companion: mode and switch kept on this device. */
export const APPLE_FOCUS_STORAGE_KEY = 'focus-tiger.apple-focus.v1';

/** T153-K2f Quiet Wisdom Cards collection: only cards the user explicitly saved (device-local). */
export const QUIET_WISDOM_COLLECTION_STORAGE_KEY = 'focus-tiger.quiet-wisdom-collection.v1';

/** T159 iCloud Drive auto-backup preference & last-run metadata (device-local). */
export const ICLOUD_AUTO_BACKUP_STORAGE_KEY = 'focus-tiger.icloud-auto-backup.v1';

export const HOME_LAYOUT_V2_STORAGE_KEY = 'focus-tiger.home-layout-v2.v1';
export const HOME_V2_TOPBAR_EXPANDED_STORAGE_KEY =
  'focus-tiger.home-v2-topbar-expanded.v1';
export const LAST_HOME_PRACTICE_STORAGE_KEY =
  'focus-tiger.last-home-practice.v1';

export const DEV_RESET_TOAST_SESSION_KEY = 'focus-tiger.dev-reset-toast.v1';

/** sessionStorage：DEV 重置后直接进入 idle 坐禅（测动画用）。 */
export const DEV_BOOT_IDLE_SESSION_KEY = 'focus-tiger.dev-boot-idle.v1';

/** sessionStorage：DEV 一键重置须清掉的会话 key（与 local 白名单分开维护）。 */
export const DEV_RESET_SESSION_KEYS = Object.freeze([
  'focus-tiger.cold-start-goal-choice.v1',
  'focus-tiger.cold-start-direct-sit-pending.v1'
]);

function getLocalStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function getSessionStorage() {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} storage
 */
export function markDevResetToast(storage = getSessionStorage()) {
  try {
    storage?.setItem(DEV_RESET_TOAST_SESSION_KEY, '1');
  } catch {
    // ignore
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {boolean}
 */
export function consumeDevResetToast(storage = getSessionStorage()) {
  try {
    if (storage?.getItem(DEV_RESET_TOAST_SESSION_KEY) !== '1') return false;
    storage.removeItem(DEV_RESET_TOAST_SESSION_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {Storage | null | undefined} storage
 */
export function markDevBootIdle(storage = getSessionStorage()) {
  try {
    storage?.setItem(DEV_BOOT_IDLE_SESSION_KEY, '1');
  } catch {
    // ignore
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {boolean}
 */
export function consumeDevBootIdle(storage = getSessionStorage()) {
  try {
    if (storage?.getItem(DEV_BOOT_IDLE_SESSION_KEY) !== '1') return false;
    storage.removeItem(DEV_BOOT_IDLE_SESSION_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * 清空本项目相关 localStorage（仅 focus-tiger.* 白名单）。
 * @param {Storage | { removeItem(key: string): void, getItem?: Function }} [storage]
 * @returns {string[]} 实际尝试清除的 key 列表
 */
export function clearAllFocusTigerLocalState(
  storage = getLocalStorage()
) {
  if (!storage?.removeItem) return [];
  for (const key of FOCUS_TIGER_LOCAL_STORAGE_KEYS) {
    try {
      storage.removeItem(key);
    } catch {
      // 隐私模式等：忽略单 key 失败
    }
  }
  return [...FOCUS_TIGER_LOCAL_STORAGE_KEYS];
}

/**
 * 清空 DEV 重置须一并丢弃的 sessionStorage（四选当次选择等）。
 * @param {Storage | { removeItem(key: string): void }} [storage]
 * @returns {string[]}
 */
export function clearDevResetSessionState(
  storage = getSessionStorage()
) {
  if (!storage?.removeItem) return [];
  for (const key of DEV_RESET_SESSION_KEYS) {
    try {
      storage.removeItem(key);
    } catch {
      // ignore
    }
  }
  return [...DEV_RESET_SESSION_KEYS];
}
