/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Self-contained EN / JA / ZH copy for the macOS Menu Bar Popover.
 * Kept isolated in desktop/menuBarPopover/ so frozen src/locales/*.json and
 * localeSliceModules.js remain untouched.
 *
 * Copy rules:
 * - Warm, quiet, non-clinical, non-religious English.
 * - Never uses "Focus" or "Work".
 */

export const SUPPORTED_POPOVER_LOCALES = Object.freeze(['en', 'ja', 'zh']);

/**
 * @param {unknown} raw
 * @returns {'en' | 'ja' | 'zh'}
 */
export function normalizePopoverLocale(raw) {
  const tag = String(raw || '')
    .trim()
    .toLowerCase();
  if (tag === 'ja' || tag.startsWith('ja-')) return 'ja';
  if (tag === 'zh' || tag.startsWith('zh-')) return 'zh';
  return 'en';
}

export const POPOVER_COPY = Object.freeze({
  en: Object.freeze({
    yinName: 'Yin',
    greeting: 'A little moment for yourself.',
    tooltip: 'Samatia — Yin',
    durationUnit: 'min',
    durationAria: 'Switch session length',
    actions: Object.freeze({
      sit: 'Just Sit',
      breathing: 'Breathe',
      grounding: 'Ground',
      confide: 'Confide'
    }),
    openSamatia: 'Open Samatia ↗',
    mute: 'Mute',
    muted: 'Muted',
    muteAria: 'Toggle sound',
    activeSub: 'With you quietly.',
    pausedSub: 'Paused · take your time.',
    pause: 'Pause',
    resume: 'Resume',
    endQuietly: 'End quietly',
    openFullRoom: 'Open full room ↗',
    hotkeyLabel: 'Shortcut',
    hotkeyAria: 'Switch the global sit shortcut preset',
    hotkeyConflict: 'Shortcut unavailable · tap to try the other preset.'
  }),
  ja: Object.freeze({
    yinName: '寅',
    greeting: '少しだけ、自分のための時間を。',
    tooltip: 'Samatia — 寅',
    durationUnit: '分',
    durationAria: '長さを切り替える',
    actions: Object.freeze({
      sit: '静かに座る',
      breathing: '呼吸',
      grounding: 'グラウンディング',
      confide: '打ち明ける'
    }),
    openSamatia: 'Samatia を開く ↗',
    mute: 'ミュート',
    muted: 'ミュート中',
    muteAria: '音声ミュートを切り替え',
    activeSub: '静かにそばにいます。',
    pausedSub: '一時停止中・ゆっくりどうぞ。',
    pause: '一時停止',
    resume: '続ける',
    endQuietly: '静かに終える',
    openFullRoom: 'フル画面で開く ↗',
    hotkeyLabel: 'ショートカット',
    hotkeyAria: 'グローバル静坐ショートカットのプリセットを切り替え',
    hotkeyConflict: 'ショートカットを登録できません · タップでもう一方のプリセットを試せます。'
  }),
  zh: Object.freeze({
    yinName: '阿寅',
    greeting: '给自己留一点安静的片刻。',
    tooltip: 'Samatia — 阿寅',
    durationUnit: '分钟',
    durationAria: '切换时长',
    actions: Object.freeze({
      sit: '静坐片刻',
      breathing: '呼吸',
      grounding: '落地',
      confide: '倾诉'
    }),
    openSamatia: '打开 Samatia ↗',
    mute: '静音',
    muted: '已静音',
    muteAria: '切换全局静音',
    activeSub: '安静地陪着你。',
    pausedSub: '已暂停 · 慢慢来。',
    pause: '暂停',
    resume: '继续',
    endQuietly: '安静结束',
    openFullRoom: '进入完整空间 ↗',
    hotkeyLabel: '快捷键',
    hotkeyAria: '切换全局静坐快捷键预设',
    hotkeyConflict: '快捷键暂不可用 · 点按可尝试另一个预设。'
  })
});

/**
 * @param {unknown} locale
 */
export function getPopoverCopy(locale) {
  return POPOVER_COPY[normalizePopoverLocale(locale)];
}

/**
 * @param {number} minutes
 * @param {unknown} locale
 * @returns {string}
 */
export function formatDurationPill(minutes, locale) {
  const copy = getPopoverCopy(locale);
  const loc = normalizePopoverLocale(locale);
  return loc === 'en' ? `${minutes} ${copy.durationUnit}` : `${minutes}${copy.durationUnit}`;
}
