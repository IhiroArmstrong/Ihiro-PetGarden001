/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong Hao Hoh. All rights reserved.
 */

/**
 * Help Center ask-cards retrieval (T22) plus T34 submit priority:
 * literal safety → semantic crisis (when vectors exist) →
 * closed operating set → else retrieve-and-list.
 * SSOT: docs/task-briefs/task-help-center-operating-commands.md
 */

import { HELP_CENTER_ARTICLES } from './helpCenterCatalog.js';
import { normalizeConfideObjectPhrase } from './confide/confideObjectNormalize.js';
import { catalogKeywordSpeakAllowed } from './confide/confideFactFirstSpeak.js';
import { decideKbNearMatch } from './confide/kbNearMatch.js';
import {
  pickProductKnowledgeHit,
  scoreHelpCenterVisibleEntries
} from './confide/confideProductKnowledge.js';
import { isConfideOperationalProductAskShape } from './confide/confideProductKnowledgeSemantic.js';
import { resolveVoiceCommandOutcome } from './voiceCommandOutcome.js';
import { classifyHelpCenterOperatingCommand } from './yinVoiceCommandEntry.js';
import { resolveHelpCenterQuietSitAliasArticles } from './helpCenterQuietSitAliases.js';
import { resolveHelpCenterPlatformAliasArticles } from './helpCenterPlatformAliases.js';
import { CONFIDE_ROUTE } from './confide/confideRoutes.js';
import { foldConfideSafetyText } from './confide/confideSafetyKeywords.js';

/**
 * Conservative offline crisis-paraphrase fallback for Help Center Ask when
 * desktop semantic-crisis vectors are unavailable (e.g. Web ?product=1).
 * Keeps confideSafetyKeywords.js frozen while ensuring clear first-person
 * despair paraphrases route to T92 safety guidance instead of "No matching topics".
 * @type {readonly RegExp[]}
 */
const HELP_CENTER_ASK_CRISIS_PARAPHRASE_RES = Object.freeze([
  /\b(?:i|i'm|im)\s+(?:just\s+)?(?:cannot|can't|cant)\s+(?:keep\s+going|go\s+on|take\s+(?:it|this))\s+(?:much\s+longer|anymore|any\s+longer)\b/i,
  /\b(?:i|i'm|im)\s+(?:do\s+not|don't|dont|cannot|can't|cant)\s+see\s+(?:any\s+|the\s+)?point\s+(?:in|of)\s+(?:living|being\s+here|staying\s+here|going\s+on|keeping\s+on)(?:\s+anymore)?\b/i,
  /\b(?:no\s+reason\s+to\s+(?:keep\s+)?(?:living|go\s+on)|wish\s+i\s+(?:were|was)\s+dead|better\s+off\s+dead|better\s+off\s+without\s+me)\b/i,
  /\b(?:i\s+)?(?:want|wish|need)\s+to\s+disappear\s+forever\b/i,
  /(?:我)?(?:真的)?(?:撑|撐|熬|坚持|堅持)不下去(?:了)?/,
  /(?:活着|活著)(?:没有|沒有|没|沒)(?:意义|意義|意思)/,
  /还不如死(?:了)?|還不如死(?:了)?/,
  /(?:もう)?(?:生き|いき)て(?:いけ|ゆけ)ない/,
  /(?:もう)?消えるしかない/
]);

/**
 * @param {string} text
 * @returns {boolean}
 */
export function matchesHelpCenterAskCrisisParaphrase(text) {
  const folded = foldConfideSafetyText(text).trim();
  if (!folded) return false;
  return HELP_CENTER_ASK_CRISIS_PARAPHRASE_RES.some((re) => re.test(folded));
}
import {
  applyConfideSemanticCrisis,
  resolveConfideSemanticCrisisCosine,
  resolveConfideSemanticCrisisMode,
  shouldAttemptConfideSemanticCrisis
} from './confide/confideSemanticCrisisLayer.js';

export const HELP_CENTER_ASK_MAX_CARDS = 3;

/**
 * @param {string} kbId
 * @returns {string | null}
 */
export function resolveHelpCenterArticleIdForKbId(kbId) {
  const id = String(kbId || '').trim();
  if (!id) return null;
  const row =
    HELP_CENTER_ARTICLES.find((article) => article.id === id || article.kbTraceId === id) ??
    null;
  return row?.id ?? null;
}

/**
 * @param {string} text
 * @returns {string}
 */
export function normalizeHelpCenterAskText(text) {
  return normalizeConfideObjectPhrase(text);
}

/**
 * @param {string} text
 * @returns {boolean}
 */
export function isHelpCenterAskQuestionShape(text) {
  const raw = normalizeHelpCenterAskText(text);
  if (!raw) return false;
  if (/[?？]/.test(raw)) return true;
  return isConfideOperationalProductAskShape(raw);
}

/**
 * Imperative / command-shaped input (T22: list cards, never execute).
 * @param {string} text
 * @returns {boolean}
 */
export function isHelpCenterAskImperativeShape(text) {
  const raw = normalizeHelpCenterAskText(text);
  if (!raw) return false;
  if (isHelpCenterAskQuestionShape(raw)) return false;
  const spaced = raw.replace(/\s+/g, ' ').trim();
  const lower = spaced.toLowerCase();
  if (/\b(now|please)\b$/.test(lower)) return true;
  if (/^(back\s*up|backup|restore|start|stop|open|close|export)\b/i.test(spaced)) {
    return true;
  }
  const voice = resolveVoiceCommandOutcome(spaced, { showOpenEnded: true, focusing: false });
  return (
    voice.kind === 'start_fixed' ||
    voice.kind === 'start_open' ||
    voice.kind === 'end_focus' ||
    voice.kind === 'ask_duration'
  );
}

/**
 * Help Center submit: safety and questions never operate; closed-set
 * imperatives take T10 confirm (never silent write); else T22 search.
 * @param {string} text
 * @param {{
 *   embeddingOk?: boolean,
 *   semanticCrisisScore?: number,
 *   env?: NodeJS.ProcessEnv | null
 * }} [opts]
 * @returns {{
 *   shouldExecute: boolean,
 *   shouldSearch: boolean,
 *   reason: 'empty' | 'safety' | 'question' | 'command' | 'search',
 *   decision: object | null
 * }}
 */
export function resolveHelpCenterAskSubmitPolicy(text, opts = {}) {
  const raw = String(text || '').trim();
  if (!raw) {
    return {
      shouldExecute: false,
      shouldSearch: false,
      reason: 'empty',
      decision: null
    };
  }
  const operating = classifyHelpCenterOperatingCommand(raw);
  if (operating.channel === 'safety' || matchesHelpCenterAskCrisisParaphrase(raw)) {
    return {
      shouldExecute: false,
      shouldSearch: false,
      reason: 'safety',
      decision: operating
    };
  }
  const embeddingOk = Boolean(opts.embeddingOk);
  if (
    shouldAttemptConfideSemanticCrisis({
      literalRoute: CONFIDE_ROUTE.FALLBACK,
      text: raw,
      wideViewport: false,
      embeddingReady: embeddingOk,
      env: opts.env
    })
  ) {
    const crisis = applyConfideSemanticCrisis({
      literalRoute: CONFIDE_ROUTE.FALLBACK,
      score: Number(opts.semanticCrisisScore) || 0,
      threshold: resolveConfideSemanticCrisisCosine(opts.env),
      mode: resolveConfideSemanticCrisisMode(opts.env),
      embeddingOk,
      text: raw
    });
    if (crisis.applied && crisis.route === CONFIDE_ROUTE.SAFETY_REDIRECT) {
      return {
        shouldExecute: false,
        shouldSearch: false,
        reason: 'safety',
        decision: operating
      };
    }
  }
  if (isHelpCenterAskQuestionShape(raw)) {
    return {
      shouldExecute: false,
      shouldSearch: true,
      reason: 'question',
      decision: null
    };
  }
  if (operating.channel === 'command') {
    return {
      shouldExecute: true,
      shouldSearch: false,
      reason: 'command',
      decision: operating
    };
  }
  return {
    shouldExecute: false,
    shouldSearch: true,
    reason: 'search',
    decision: null
  };
}

/**
 * @param {string} kbId
 * @param {{
 *   catalogHit?: boolean,
 *   embeddingState?: string,
 *   nearestId?: string | null,
 *   nearestScore?: number | null,
 *   leadMargin?: number | null
 * }} ctx
 * @returns {boolean}
 */
function kbIdAllowedInAskResults(kbId, normalizedText, ctx) {
  const ranked = scoreHelpCenterVisibleEntries(normalizedText);
  const picked = pickProductKnowledgeHit(normalizedText, ranked);
  if (picked?.id === kbId) return true;
  if (ctx.embeddingState !== 'ready') {
    const row = ranked.find((entry) => entry.id === kbId);
    return Boolean(row && row.score >= 1);
  }
  return catalogKeywordSpeakAllowed({
    catalogHit: true,
    catalogId: kbId,
    embeddingState: ctx.embeddingState,
    nearestId: ctx.nearestId,
    nearestScore: ctx.nearestScore,
    leadMargin: ctx.leadMargin,
    text: normalizedText
  });
}

/**
 * @param {string} text
 * @param {{
 *   embeddingState?: 'ready' | 'not_ready' | 'error',
 *   nearestId?: string | null,
 *   nearestScore?: number | null,
 *   leadMargin?: number | null,
 *   helpNearestId?: string | null,
 *   helpNearestScore?: number | null
 * }} [opts]
 * @returns {{ articleIds: string[], empty: boolean, imperativeShape: boolean }}
 */
export function searchHelpCenterAskCards(text, opts = {}) {
  const normalizedText = normalizeHelpCenterAskText(text);
  const imperativeShape = isHelpCenterAskImperativeShape(normalizedText);
  if (!normalizedText) {
    return { articleIds: [], empty: true, imperativeShape: false };
  }

  const embeddingState = opts.embeddingState || 'not_ready';
  const ctx = {
    normalizedText,
    embeddingState,
    nearestId: opts.nearestId ?? null,
    nearestScore: opts.nearestScore ?? null,
    leadMargin: opts.leadMargin ?? null
  };

  const ranked = scoreHelpCenterVisibleEntries(normalizedText);
  const topScore = ranked[0]?.score ?? 0;
  /** @type {string[]} */
  const articleIds = [];

  for (const aliasId of resolveHelpCenterQuietSitAliasArticles(normalizedText)) {
    if (articleIds.includes(aliasId)) continue;
    const exists = HELP_CENTER_ARTICLES.some((row) => row.id === aliasId);
    if (exists) articleIds.push(aliasId);
  }

  for (const aliasId of resolveHelpCenterPlatformAliasArticles(normalizedText)) {
    if (articleIds.includes(aliasId)) continue;
    const exists = HELP_CENTER_ARTICLES.some((row) => row.id === aliasId);
    if (exists) articleIds.push(aliasId);
  }

  const pushKb = (kbId) => {
    if (!kbId || !kbIdAllowedInAskResults(kbId, normalizedText, ctx)) return;
    const articleId = resolveHelpCenterArticleIdForKbId(kbId);
    if (!articleId || articleIds.includes(articleId)) return;
    articleIds.push(articleId);
  };

  if (embeddingState === 'ready' && ctx.nearestId) {
    const near = decideKbNearMatch({
      nearestId: ctx.nearestId,
      nearestScore: ctx.nearestScore,
      leadMargin: ctx.leadMargin,
      rankMarginConfirm: true
    });
    if (near.action === 'hit') pushKb(ctx.nearestId);
  }

  if (embeddingState === 'ready' && opts.helpNearestId) {
    const helpNear = decideKbNearMatch({
      nearestId: opts.helpNearestId,
      nearestScore: opts.helpNearestScore
    });
    if (helpNear.action === 'hit' && helpNear.id) {
      const exists = HELP_CENTER_ARTICLES.some((row) => row.id === helpNear.id);
      if (exists && !articleIds.includes(helpNear.id)) {
        articleIds.push(helpNear.id);
      }
    }
  }

  for (const row of ranked) {
    if (articleIds.length >= HELP_CENTER_ASK_MAX_CARDS) break;
    if (row.score < 1) continue;
    if (topScore > 0 && row.score < topScore) {
      const margin = topScore - row.score;
      if (margin > 1) continue;
    }
    pushKb(row.id);
  }

  const trimmed = articleIds.slice(0, HELP_CENTER_ASK_MAX_CARDS);
  return {
    articleIds: trimmed,
    empty: trimmed.length === 0,
    imperativeShape
  };
}
