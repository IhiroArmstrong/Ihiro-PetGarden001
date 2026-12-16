/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Map product locale id → BCP-47 tag for Intl date/time.
 * Never pass `undefined` (that follows the OS language).
 * Ready product locales are en + ja; zh stays draft and should not be chosen
 * from the picker, but keep a mapping for defensive callers.
 * @param {string} [localeId]
 * @returns {'en-US' | 'ja-JP' | 'zh-CN'}
 */
export function intlLocaleFromProductLocale(localeId = 'en') {
  const id = String(localeId || 'en').trim().toLowerCase();
  if (id === 'ja' || id.startsWith('ja-')) return 'ja-JP';
  if (id === 'zh' || id.startsWith('zh-')) return 'zh-CN';
  return 'en-US';
}
