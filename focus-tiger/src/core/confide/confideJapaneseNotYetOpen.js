/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T36 · after safety / aggression, kana-bearing Confide input is not yet open
 * on zh UI only (PO 2026-12-21 opened en + ja generate).
 * Detector is the same Hiragana/Katakana rule as semantic-crisis skip.
 * Kanji-only Japanese is a known miss; Chinese is not hard-blocked.
 */

import { looksLikeJapaneseConfideText } from './confideSemanticCrisisLayer.js';
import { confideBrowserSafeEnv } from './confideSemanticRoutingConfig.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';

export const CONFIDE_JA_NOT_YET_OPEN_ENV = 'FT_CONFIDE_JA_NOT_YET_OPEN';

export const CONFIDE_JA_NOT_YET_OPEN_LINE_ID = 'language-not-yet-open-01';

/** English notice. Never “cannot be used”. */
export const CONFIDE_JA_NOT_YET_OPEN_EN =
  'This interface does not offer this kind of conversation just yet. You can switch to the English or Japanese interface to use it.';

export const CONFIDE_JA_NOT_YET_OPEN_ZH =
  '这个界面暂时还不提供这类对话生成。你可以切换到英文或日语界面使用。';

export const CONFIDE_JA_NOT_YET_OPEN_JA =
  'この画面では、この種類の会話はまだご利用いただけません。英語または日本語の画面に切り替えてご利用いただけます。';

/**
 * @param {NodeJS.ProcessEnv | null | undefined} [env]
 * @returns {boolean}
 */
export function isConfideJapaneseNotYetOpenEnabled(env) {
  const raw = String(
    confideBrowserSafeEnv(env)[CONFIDE_JA_NOT_YET_OPEN_ENV] || 'on'
  )
    .trim()
    .toLowerCase();
  return raw !== 'off' && raw !== '0' && raw !== 'false';
}

/**
 * @param {string} text
 * @param {NodeJS.ProcessEnv | null | undefined} [env]
 * @param {string} [uiLocale] product UI locale; en / ja UI skips T36 on kana input
 *   (PO 2026-12-21: generate open for en + ja). zh UI keeps T36. Callers that
 *   pass no locale (offline evaluators) keep the legacy kana backstop.
 * @returns {boolean}
 */
export function shouldApplyJapaneseConfideNotYetOpen(text, env, uiLocale) {
  const locale = String(uiLocale || '').toLowerCase();
  if (locale === 'ja' || locale === 'en') return false;
  return (
    isConfideJapaneseNotYetOpenEnabled(env) && looksLikeJapaneseConfideText(text)
  );
}

/**
 * PO 2026-12-21: Local AI generate is open on the en / ja UI and closed on the
 * zh UI. The notice says this interface does not offer this conversation yet
 * and that the English or Japanese interface can be used. It never says
 * Japanese is not open, and no Japanese companion line is appended.
 * Only the zh UI reaches it in the product (T36 kana route, or the output
 * gate for an uncovered user locale).
 * @param {string} [locale]
 * @returns {string}
 */
export function formatConfideJapaneseNotYetOpenReply(locale = 'en') {
  if (locale === 'zh') return CONFIDE_JA_NOT_YET_OPEN_ZH;
  if (locale === 'ja') return CONFIDE_JA_NOT_YET_OPEN_JA;
  return CONFIDE_JA_NOT_YET_OPEN_EN;
}

/**
 * Corpus-shaped line so retrieve helpers can show the notice without a pool.
 * @returns {{
 *   id: string,
 *   route: string,
 *   en: string,
 *   zh: string,
 *   ja: string
 * }}
 */
export function buildJapaneseConfideNotYetOpenLine() {
  return {
    id: CONFIDE_JA_NOT_YET_OPEN_LINE_ID,
    route: CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN,
    en: formatConfideJapaneseNotYetOpenReply('en'),
    zh: formatConfideJapaneseNotYetOpenReply('zh'),
    ja: formatConfideJapaneseNotYetOpenReply('ja')
  };
}
