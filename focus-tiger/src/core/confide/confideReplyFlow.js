/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pure confide send → route + line (for UI + unit tests).
 */

import { canSubmitConfideText, confideClassify } from './confideClassify.js';
import { buildJapaneseConfideNotYetOpenLine } from './confideJapaneseNotYetOpen.js';
import { confideLineText, pickConfideLine } from './confideCorpus.js';
import { lastRepeatableYinReplyText } from './confideReplyUniqueness.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';
import {
  pickNoticingFixedLine,
  shouldUseNoticingFixedLine
} from '../noticingOneLine/noticingFixedLineLibrary.js';

function pickVisibleNonCrisisLine(opts) {
  if (shouldUseNoticingFixedLine(opts.route)) {
    return pickNoticingFixedLine(opts);
  }
  return pickConfideLine(opts);
}

/**
 * @param {object} opts
 * @param {string} opts.text
 * @param {string} [opts.localDate]
 * @param {number} [opts.salt]
 * @param {ReadonlySet<string> | string[]} [opts.excludeIds]
 * @returns {{ route: string, line: import('./confideCorpus.js').ConfideLine } | null}
 */
export function resolveConfideReply({
  text,
  localDate = '',
  salt = 0,
  excludeIds = [],
  excludeNormalizedTexts = [],
  locale = 'en',
  env
} = {}) {
  if (!canSubmitConfideText(text)) return null;
  const route = confideClassify(text, env, locale);
  if (!route) return null;
  if (route === CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN) {
    return { route, line: buildJapaneseConfideNotYetOpenLine() };
  }
  const line = pickVisibleNonCrisisLine({
    route,
    localDate,
    salt,
    excludeIds,
    excludeNormalizedTexts,
    locale
  });
  if (!line) return null;
  return { route, line };
}

/**
 * Re-pick a corpus line after Stage 2 coerces the route (does not re-classify).
 * @param {object} opts
 * @param {string} opts.route
 * @returns {{ route: string, line: import('./confideCorpus.js').ConfideLine } | null}
 */
export function resolveConfideCorpusForRoute({
  route,
  localDate = '',
  salt = 0,
  excludeIds = [],
  excludeNormalizedTexts = [],
  locale = 'en'
} = {}) {
  if (!route) return null;
  const line = pickVisibleNonCrisisLine({
    route,
    localDate,
    salt,
    excludeIds,
    excludeNormalizedTexts,
    locale
  });
  if (!line) return null;
  return { route, line };
}

/**
 * After generate fails, show a fallback that is not the last visible jacket.
 * @param {object} opts
 * @param {string} [opts.locale]
 * @param {string} [opts.localDate]
 * @param {number} [opts.salt]
 * @param {ReadonlySet<string> | string[]} [opts.excludeIds]
 * @param {unknown} [opts.history]
 * @param {string} [opts.failedLineId]
 * @returns {{ route: string, line: import('./confideCorpus.js').ConfideLine, text: string } | null}
 */
export function resolveCorpusFallbackAfterGenerateFailure({
  locale = 'en',
  localDate = '',
  salt = 0,
  excludeIds = [],
  history = [],
  failedLineId = ''
} = {}) {
  const extra =
    excludeIds instanceof Set
      ? new Set(excludeIds)
      : new Set(Array.isArray(excludeIds) ? excludeIds : []);
  if (failedLineId) extra.add(failedLineId);
  const lastVisible = lastRepeatableYinReplyText(history);
  const line = pickVisibleNonCrisisLine({
    route: CONFIDE_ROUTE.FALLBACK,
    localDate,
    salt,
    excludeIds: extra,
    excludeNormalizedTexts: lastVisible ? [lastVisible] : [],
    locale
  });
  if (!line) return null;
  return {
    route: CONFIDE_ROUTE.FALLBACK,
    line,
    text: confideLineText(line, locale)
  };
}
