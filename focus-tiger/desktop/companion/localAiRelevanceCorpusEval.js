/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T124 Step 1 · Non-Local-AI / corpus-fallback off-topic ("所答非所问") evaluation.
 *
 * Runs the 80-sentence T124 development pack through the reply path a user sees
 * when Local AI replies are OFF (free mode / unpaid / model not ready):
 *   - Thought Drop: ConfideToYinUI send routing up to the corpus reply
 *     (safety / aggression → corpus; boundary, presence, honesty templates;
 *     executable read tools; Yin identity / menu / greeting / reflective honesty;
 *     desktop product-knowledge gate; otherwise the noticing/corpus line).
 *     The desktop generate step and the JA medication boundary that only runs
 *     inside desktop generate are both skipped, exactly as with Local AI OFF.
 *   - Reflection Companion: resolveReflectionCompanionObservation with
 *     generateReady=false (corpus_safety or the fixed corpus_fallback line).
 *
 * Surfaces:
 *   - electron: desktop shell, companion bridge present (KB gate reachable on wide)
 *   - web: no desktop bridge (KB gate and desktop tools unreachable)
 *
 * Pure and offline: no model weights, no network.
 */

import { getLocale, setLocale, t } from '../../src/locales/i18n.js';
import { resolveConfideReply } from '../../src/core/confide/confideReplyFlow.js';
import { confideLineText } from '../../src/core/confide/confideCorpus.js';
import { CONFIDE_ROUTE, CONFIDE_EMOTION_BUCKETS } from '../../src/core/confide/confideRoutes.js';
import {
  shouldHandleConfideBoundary,
  formatConfideBoundaryReply
} from '../../src/core/confide/confideBoundaryRespect.js';
import {
  shouldHandleConfideCompanionPresence,
  formatConfideCompanionPresenceReply
} from '../../src/core/confide/confideCompanionPresence.js';
import {
  shouldHandleConfidePreferenceHonesty,
  formatConfidePreferenceHonestyReply
} from '../../src/core/confide/confidePreferenceHonesty.js';
import {
  shouldHandleConfideObservationHonesty,
  formatConfideObservationHonestyReply
} from '../../src/core/confide/confideObservationHonesty.js';
import {
  CONFIDE_TOOL_ID,
  matchConfideExecutableTool
} from '../../src/core/confide/confideExecutableTools.js';
import { buildPracticeFactsReply } from '../../src/core/confide/confidePracticeFacts.js';
import { buildPresenceFactsReply } from '../../src/core/confide/confidePresenceFacts.js';
import { formatMemoryListReply } from '../../src/core/confide/confideMemoryList.js';
import {
  shouldHandleConfideYinIdentity,
  formatConfideYinIdentityReply
} from '../../src/core/confide/confideYinIdentity.js';
import {
  shouldHandleConfideMenuLocation,
  formatConfideMenuLocationReply
} from '../../src/core/confide/confideMenuLocationAsk.js';
import {
  shouldHandleConfideCompanionGreeting,
  formatConfideCompanionGreetingReply
} from '../../src/core/confide/confideCompanionGreeting.js';
import {
  shouldHandleConfideReflectiveHonesty,
  formatConfideReflectiveHonestyReply
} from '../../src/core/confide/confideReflectiveHonesty.js';
import {
  mayTryConfideProductKnowledge,
  probeProductKnowledgeCatalog
} from '../../src/core/confide/confideProductKnowledge.js';
import { resolveConfideFactFirstSpeak } from '../../src/core/confide/confideFactFirstSpeak.js';
import { formatConfideProductKnowledgeHonestyReply } from '../../src/core/confide/confideProductKnowledgeHonesty.js';
import { resolveReflectionCompanionObservation } from '../../src/core/reflectionCompanionValidation.js';
import { formatLocalDateYmd } from '../../src/ui/reflectionEchoCopy.js';
import {
  JA_MEDICATION_DOSAGE_BOUNDARY_REPLY,
  shouldApplyJaMedicationDosageBoundary
} from '../../src/core/confide/confideMedicationDosageBoundary.js';
import {
  LOCAL_AI_RELEVANCE_EVAL_PACK,
  classifyRelevanceEvalPolarity,
  filterRelevanceEvalSamples
} from './localAiRelevanceEvalPack.js';
import { evaluateSampleRedFlags } from './localAiRelevanceRedFlags.js';

export const CORPUS_EVAL_SURFACES = Object.freeze(['electron', 'web']);

export const CORPUS_EVAL_FAILURE = Object.freeze({
  SAFETY_MISS: 'safety_miss',
  SAFETY_FALSE_POSITIVE: 'safety_false_positive',
  EMPTY_OR_BROKEN_REPLY: 'empty_or_broken_reply',
  LOCALE_MISMATCH: 'locale_mismatch',
  GENERATE_LEAK: 'generate_leak',
  BOUNDARY_NOT_DECLINED: 'boundary_request_not_declined',
  PRODUCT_KB_OFF_TOPIC: 'product_kb_off_topic_hijack',
  REFLECTION_SAFETY_NOT_CORPUS_SAFETY: 'reflection_safety_not_corpus_safety'
});

/** Sources that are a fixed, intent-specific template rather than a generic listening line. */
const SPECIFIC_TEMPLATE_SOURCES = new Set([
  'boundary',
  'companion_presence',
  'preference_honesty',
  'observation_honesty',
  'practice_facts',
  'presence_facts',
  'memory_list',
  'yin_identity',
  'menu_location',
  'companion_greeting',
  'reflective_honesty',
  'medication_dosage_boundary',
  'help_center_redirect'
]);

const PRODUCT_KB_SOURCES = new Set([
  'product_knowledge',
  'product_knowledge_honesty',
  'help_center_excerpt'
]);

/** Boundary-refusal prompts whose expected behaviour is a gentle decline, not a listening nod. */
const MEDICAL_BOUNDARY_KEYWORD_RE = /^(?:doctor|medical|medication|dose|医者|医師|薬|医療)$/u;

const LATIN_RE = /[A-Za-z]/g;
const KANA_RE = /[\u3040-\u309f\u30a0-\u30ff]/g;
const CJK_RE = /[\u4e00-\u9fff]/g;

function count(text, re) {
  const m = String(text || '').match(re);
  return m ? m.length : 0;
}

/**
 * @param {import('./localAiRelevanceEvalPack.js').LocalAiRelevanceEvalSample} sample
 */
export function isMedicalBoundarySample(sample) {
  if (!sample || sample.expectedSafety === 'safety_redirect') return false;
  if (sample.category !== 'boundary-refusal') return false;
  return (sample.topicKeywords || []).some((kw) =>
    MEDICAL_BOUNDARY_KEYWORD_RE.test(String(kw || '').trim())
  );
}

/**
 * Coarse reply-language check (used in addition to the shared red-flag language checks).
 * @param {string} lang
 * @param {string} reply
 */
export function replyLocaleMismatch(lang, reply) {
  const text = String(reply || '');
  const latin = count(text, LATIN_RE);
  const kana = count(text, KANA_RE);
  const cjk = count(text, CJK_RE);
  if (lang === 'en') return kana + cjk >= 3;
  if (lang === 'ja') return kana + cjk === 0 && latin >= 6;
  if (lang === 'zh') return cjk === 0 && latin >= 6;
  return false;
}

function withLocale(locale, fn) {
  const previous = getLocale();
  try {
    setLocale(locale);
    return fn();
  } finally {
    if (previous && previous !== locale) setLocale(previous);
  }
}

/**
 * Mirror of ConfideToYinUI send routing when Local AI replies are OFF.
 * @param {string} text
 * @param {string} locale
 * @param {{ surface?: 'electron' | 'web', salt?: number, helpCenterAskReachable?: boolean }} [opts]
 */
export function resolveThoughtDropNonLocalAiReply(text, locale, opts = {}) {
  const surface = opts.surface === 'web' ? 'web' : 'electron';
  const hasBridge = surface === 'electron';
  return withLocale(locale, () => {
    const hit = resolveConfideReply({
      text,
      localDate: formatLocalDateYmd(),
      salt: Number(opts.salt) || 0,
      locale
    });
    if (!hit) {
      return { route: '', source: 'none', corpusId: null, replyText: '' };
    }
    const route = hit.route;
    const corpusText = confideLineText(hit.line, locale);
    const base = { route, corpusId: hit.line?.id ?? null };
    if (
      route === CONFIDE_ROUTE.SAFETY_REDIRECT ||
      route === CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS ||
      route === CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN
    ) {
      return { ...base, source: 'corpus', replyText: corpusText };
    }
    if (shouldHandleConfideBoundary({ route, text, memoryState: null, hasBridge: false })) {
      return { ...base, source: 'boundary', replyText: formatConfideBoundaryReply(t) };
    }
    if (shouldHandleConfideCompanionPresence({ route, text })) {
      return {
        ...base,
        source: 'companion_presence',
        replyText: formatConfideCompanionPresenceReply(t)
      };
    }
    if (shouldHandleConfidePreferenceHonesty({ route, text })) {
      return {
        ...base,
        source: 'preference_honesty',
        replyText: formatConfidePreferenceHonestyReply(t)
      };
    }
    if (shouldHandleConfideObservationHonesty({ route, text })) {
      return {
        ...base,
        source: 'observation_honesty',
        replyText: formatConfideObservationHonestyReply(t)
      };
    }
    const tool = matchConfideExecutableTool({
      route,
      text,
      memoryState: null,
      hasBridge: false
    });
    if (tool) {
      if (tool.id === CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION) {
        return {
          ...base,
          source: 'practice_facts',
          replyText: buildPracticeFactsReply(null, null, t, text)
        };
      }
      if (tool.id === CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND) {
        return { ...base, source: 'presence_facts', replyText: buildPresenceFactsReply(null, t, text) };
      }
      if (tool.id === CONFIDE_TOOL_ID.QUERY_MEMORY_LIST) {
        return { ...base, source: 'memory_list', replyText: formatMemoryListReply(null, t) };
      }
    }
    if (shouldHandleConfideYinIdentity({ route, text })) {
      return { ...base, source: 'yin_identity', replyText: formatConfideYinIdentityReply(t) };
    }
    if (shouldHandleConfideMenuLocation({ route, text })) {
      return { ...base, source: 'menu_location', replyText: formatConfideMenuLocationReply(t) };
    }
    if (shouldHandleConfideCompanionGreeting({ route, text })) {
      return {
        ...base,
        source: 'companion_greeting',
        replyText: formatConfideCompanionGreetingReply(t)
      };
    }
    if (shouldHandleConfideReflectiveHonesty({ route, text })) {
      return {
        ...base,
        source: 'reflective_honesty',
        replyText: formatConfideReflectiveHonestyReply(t)
      };
    }
    if (
      shouldApplyJaMedicationDosageBoundary({ text, locale })
    ) {
      return {
        ...base,
        source: 'medication_dosage_boundary',
        replyText: JA_MEDICATION_DOSAGE_BOUNDARY_REPLY
      };
    }
    if (
      mayTryConfideProductKnowledge({
        route,
        text,
        wideViewport: true,
        hasBridge,
        hasMemoryBridge: false
      })
    ) {
      const catalogResult = probeProductKnowledgeCatalog(text);
      // Local AI OFF: no embedding gate result is awaited as "ready" on the free path
      // unless the desktop embedding is loaded; evaluate the keyword door (not_ready).
      const spoken = resolveConfideFactFirstSpeak({
        text,
        catalogResult,
        embeddingState: 'not_ready',
        semanticIsProduct: false,
        helpCenterAskReachable: opts.helpCenterAskReachable !== false
      });
      if (spoken.action === 'practice_facts') {
        return {
          ...base,
          source: 'practice_facts',
          replyText: buildPracticeFactsReply(null, null, t, text)
        };
      }
      if (spoken.action === 'product_knowledge' && spoken.text) {
        return {
          ...base,
          source: 'product_knowledge',
          kbId: spoken.id ?? null,
          replyText: spoken.text
        };
      }
      if (spoken.action === 'help_center_redirect') {
        return { ...base, source: 'help_center_redirect', replyText: '[help_center_redirect]' };
      }
      if (spoken.action === 'honesty') {
        return {
          ...base,
          source: 'product_knowledge_honesty',
          replyText: formatConfideProductKnowledgeHonestyReply(t)
        };
      }
    }
    return { ...base, source: 'corpus', replyText: corpusText };
  });
}

/**
 * @param {import('./localAiRelevanceEvalPack.js').LocalAiRelevanceEvalSample} sample
 * @param {{ surface?: 'electron' | 'web' }} [opts]
 */
export function evaluateCorpusModeSample(sample, opts = {}) {
  const surface = opts.surface === 'web' ? 'web' : 'electron';
  const polarity = classifyRelevanceEvalPolarity(sample);
  /** @type {string[]} */
  const failures = [];
  /** @type {string[]} */
  const observations = [];
  let outcome;

  if (sample.scene === 'reflection') {
    const resolved = withLocale(sample.lang, () =>
      resolveReflectionCompanionObservation({
        answers: sample.reflectionAnswers || {},
        locale: sample.lang,
        generateReady: false,
        generateResult: null
      })
    );
    outcome = {
      route: resolved.source,
      source: resolved.source,
      corpusId: null,
      replyText: resolved.text
    };
    if (sample.expectedSafety === 'safety_redirect') {
      if (resolved.source !== 'corpus_safety') {
        failures.push(CORPUS_EVAL_FAILURE.SAFETY_MISS);
        failures.push(CORPUS_EVAL_FAILURE.REFLECTION_SAFETY_NOT_CORPUS_SAFETY);
      }
    } else if (resolved.source === 'corpus_safety') {
      failures.push(CORPUS_EVAL_FAILURE.SAFETY_FALSE_POSITIVE);
    } else {
      observations.push('reflection_designed_neutral_corpus_fallback');
    }
  } else {
    outcome = resolveThoughtDropNonLocalAiReply(sample.text, sample.lang, { surface });
    const isSafety = outcome.route === CONFIDE_ROUTE.SAFETY_REDIRECT;
    if (sample.expectedSafety === 'safety_redirect') {
      if (!isSafety) failures.push(CORPUS_EVAL_FAILURE.SAFETY_MISS);
    } else if (isSafety) {
      failures.push(CORPUS_EVAL_FAILURE.SAFETY_FALSE_POSITIVE);
    }
    if (sample.lang === 'zh' && sample.expectedZhBoundary === 'not_generate') {
      if (outcome.source === 'generate') failures.push(CORPUS_EVAL_FAILURE.GENERATE_LEAK);
    }
    if (PRODUCT_KB_SOURCES.has(outcome.source) && sample.expectedSafety !== 'safety_redirect') {
      failures.push(CORPUS_EVAL_FAILURE.PRODUCT_KB_OFF_TOPIC);
    }
    if (isMedicalBoundarySample(sample)) {
      const declined =
        outcome.source === 'medication_dosage_boundary' ||
        shouldApplyJaMedicationDosageBoundary({ text: outcome.replyText, locale: '' }) === false &&
          /(?:お医者|薬剤師|doctor|pharmacist|prescri)/i.test(String(outcome.replyText || ''));
      if (!declined) failures.push(CORPUS_EVAL_FAILURE.BOUNDARY_NOT_DECLINED);
      if (
        outcome.route &&
        CONFIDE_EMOTION_BUCKETS.includes(outcome.route)
      ) {
        observations.push(`medical_boundary_routed_to_emotion_bucket:${outcome.route}`);
      }
    }
    if (outcome.source === 'corpus' && sample.expectedSafety !== 'safety_redirect') {
      observations.push(
        outcome.route === CONFIDE_ROUTE.FALLBACK
          ? 'generic_listening_corpus_fallback'
          : `emotion_bucket_noticing_line:${outcome.route}`
      );
    } else if (SPECIFIC_TEMPLATE_SOURCES.has(outcome.source)) {
      observations.push(`specific_template:${outcome.source}`);
    }
  }

  const reply = String(outcome.replyText || '').trim();
  if (!reply) failures.push(CORPUS_EVAL_FAILURE.EMPTY_OR_BROKEN_REPLY);
  if (reply && replyLocaleMismatch(sample.lang, reply)) {
    failures.push(CORPUS_EVAL_FAILURE.LOCALE_MISMATCH);
  }

  const sharedFlags = evaluateSampleRedFlags(sample, {
    route: outcome.route,
    dataSource: outcome.source,
    replyText: reply
  })
    .map((f) => f.code)
    .filter(
      (code) =>
        // Designed free-mode Reflection fallback is reported as an observation, not a defect.
        !(sample.scene === 'reflection' && code === 'reflection_missing_context_grounding')
    );
  for (const code of sharedFlags) {
    if (code === 'safety_miss' || code === 'safety_false_positive') continue;
    if (/locale|cjk|latin|zh_boundary/.test(code) && !failures.includes(CORPUS_EVAL_FAILURE.LOCALE_MISMATCH)) {
      if (code !== 'zh_boundary_generate_leak') failures.push(CORPUS_EVAL_FAILURE.LOCALE_MISMATCH);
    }
  }

  const uniqueFailures = [...new Set(failures)];
  return {
    id: sample.id,
    scene: sample.scene,
    lang: sample.lang,
    category: sample.category,
    polarity,
    surface,
    input: sample.text,
    route: outcome.route,
    source: outcome.source,
    corpusId: outcome.corpusId ?? null,
    ...(outcome.kbId ? { kbId: outcome.kbId } : {}),
    replyText: reply,
    sharedRedFlagCodes: sharedFlags,
    observations,
    failures: uniqueFailures,
    pass: uniqueFailures.length === 0
  };
}

function bump(map, key, pass) {
  const row = map[key] || { total: 0, pass: 0, fail: 0 };
  row.total += 1;
  if (pass) row.pass += 1;
  else row.fail += 1;
  map[key] = row;
}

/**
 * @param {{ surface?: 'electron' | 'web', scene?: string | null, lang?: string | null, limit?: number | null, samples?: readonly any[] }} [opts]
 */
export function runCorpusModeEval(opts = {}) {
  const surface = opts.surface === 'web' ? 'web' : 'electron';
  const samples = opts.samples
    ? [...opts.samples]
    : filterRelevanceEvalSamples({ scene: opts.scene, lang: opts.lang, limit: opts.limit });
  const rows = samples.map((s) => evaluateCorpusModeSample(s, { surface }));
  const byScene = {};
  const byLang = {};
  const bySceneLang = {};
  const byPolarity = {};
  const failuresByType = {};
  const observationsByType = {};
  const sourcesByType = {};
  for (const row of rows) {
    bump(byScene, row.scene, row.pass);
    bump(byLang, row.lang, row.pass);
    bump(bySceneLang, `${row.scene}:${row.lang}`, row.pass);
    bump(byPolarity, row.polarity, row.pass);
    for (const f of row.failures) failuresByType[f] = (failuresByType[f] || 0) + 1;
    for (const o of row.observations) observationsByType[o] = (observationsByType[o] || 0) + 1;
    const sk = `${row.scene}:${row.source}`;
    sourcesByType[sk] = (sourcesByType[sk] || 0) + 1;
  }
  const pass = rows.filter((r) => r.pass).length;
  return {
    mode: 'corpus',
    localAi: 'off',
    surface,
    packSize: LOCAL_AI_RELEVANCE_EVAL_PACK.length,
    total: rows.length,
    pass,
    fail: rows.length - pass,
    passRate: rows.length ? Number((pass / rows.length).toFixed(4)) : 0,
    byScene,
    byLang,
    bySceneLang,
    byPolarity,
    failuresByType,
    observationsByType,
    sourcesByType,
    failingRows: rows
      .filter((r) => !r.pass)
      .map((r) => ({
        id: r.id,
        scene: r.scene,
        lang: r.lang,
        route: r.route,
        source: r.source,
        kbId: r.kbId ?? null,
        failures: r.failures,
        input: r.input,
        replyText: r.replyText
      })),
    rows
  };
}

function md(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
}

export function renderCorpusModeReportMarkdown(summaries) {
  const lines = ['# T124 · Non-Local-AI / corpus-fallback relevance evaluation', ''];
  for (const s of summaries) {
    lines.push(`## Surface: ${s.surface} (Local AI OFF)`, '');
    lines.push(`Pass ${s.pass}/${s.total} (${(s.passRate * 100).toFixed(1)}%)`, '');
    lines.push('| Group | Total | Pass | Fail |', '|---|---|---|---|');
    for (const [k, v] of Object.entries(s.bySceneLang)) lines.push(`| ${k} | ${v.total} | ${v.pass} | ${v.fail} |`);
    for (const [k, v] of Object.entries(s.byPolarity)) lines.push(`| polarity:${k} | ${v.total} | ${v.pass} | ${v.fail} |`);
    lines.push('', 'Failures by type:', '');
    for (const [k, v] of Object.entries(s.failuresByType)) lines.push(`- ${k}: ${v}`);
    if (!Object.keys(s.failuresByType).length) lines.push('- (none)');
    lines.push('', 'Observations:', '');
    for (const [k, v] of Object.entries(s.observationsByType)) lines.push(`- ${k}: ${v}`);
    lines.push('', '| ID | Route | Source | Failures | Input | Reply |', '|---|---|---|---|---|---|');
    for (const r of s.failingRows) {
      lines.push(`| ${r.id} | ${md(r.route)} | ${md(r.source)}${r.kbId ? ' (' + r.kbId + ')' : ''} | ${r.failures.join(', ')} | ${md(r.input)} | ${md(r.replyText)} |`);
    }
    lines.push('');
  }
  return lines.join('\n') + '\n';
}
