/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T155-K1 — output quality filters (not a safety list).
 *
 * Crisis exclusion is only done by reflectionCompanionCrisisGuard.js.
 * These filters reject clinical / diagnostic labels, cheap praise, lecturing
 * and score / ranking wording in model output, so it falls back to a
 * restrained template.
 */

const DIAGNOSIS_PATTERNS = Object.freeze([
  /\bdepress(?:ion|ive disorder)\b/i,
  /\banxiety disorder\b/i,
  /\bgeneralou?ized anxiety\b/i,
  /\badhd\b/i,
  /\badd\b/,
  /\bbipolar\b/i,
  /\bptsd\b/i,
  /\bocd\b/i,
  /\btrauma disorder\b/i,
  /\bnarcissis(?:t|tic|m)\b/i,
  /\bclinical(?:ly)? diagnos\w*/i,
  /\bdiagnos(?:is|ed|tic)\b/i,
  /\bdisorder\b/i,
  /\bpersonality disorder\b/i,
  /\bborderline\b/i,
  /\b(?:you|you're|you are)\s+(?:have|suffer from)\b/i,
  /抑郁症|焦虑症|焦虑障碍|双相|躁郁|创伤后应激|注意缺陷|多动症|强迫症|人格障碍|临床诊断|诊断为|确诊/,
  /うつ病|うつ状態|不安障害|双極性|注意欠如|強迫性障害|パーソナリティ障害|臨床診断|診断/
]);

const CHEAP_PRAISE_PATTERNS = Object.freeze([
  /\b(?:amazing|incredible|awesome|fantastic|wonderful job|great job|so proud of you|proud of you|brilliant)\b/i,
  /\byou(?:'re| are) (?:the best|perfect|a star|doing great)\b/i,
  /太棒了|真棒|了不起|你真厉害|为你骄傲|すごいですね|素晴らしい|えらい/
]);

const LECTURE_OR_SCORE_PATTERNS = Object.freeze([
  /\byou (?:should|must|need to|have to)\b/i,
  /\b(?:score|scores|rank|ranking|level up|points|streak)\b/i,
  /你应该|你必须|分数|排名|等级|すべき|しなければ|スコア|ランキング|レベル/
]);

export function reflectionCompanionOutputHasDiagnosis(text) {
  const value = typeof text === 'string' ? text : '';
  return DIAGNOSIS_PATTERNS.some((re) => re.test(value));
}

export function reflectionCompanionOutputHasCheapPraise(text) {
  const value = typeof text === 'string' ? text : '';
  return CHEAP_PRAISE_PATTERNS.some((re) => re.test(value));
}

export function reflectionCompanionOutputHasLectureOrScore(text) {
  const value = typeof text === 'string' ? text : '';
  return LECTURE_OR_SCORE_PATTERNS.some((re) => re.test(value));
}

/** Sentence count across EN / JA / ZH terminators. */
export function countReflectionCompanionSentences(text) {
  const value = typeof text === 'string' ? text.trim() : '';
  if (!value) return 0;
  const parts = value
    .split(/(?<=[.!?。！？])\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length;
}

function normalizeForMatch(text) {
  return String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * True when the output quotes at least one evidence line verbatim
 * (whitespace-insensitive). Short evidence (< 4 chars) must match fully.
 */
export function reflectionCompanionOutputCitesEvidence(output, evidenceQuotes) {
  const out = normalizeForMatch(output);
  const list = Array.isArray(evidenceQuotes) ? evidenceQuotes : [];
  return list.some((q) => {
    const text = normalizeForMatch(typeof q === 'string' ? q : q && q.text);
    if (!text) return false;
    if (out.includes(text)) return true;
    // Long lines may be partially quoted: accept a leading fragment of >= 12 chars.
    if (text.length > 24) {
      for (let len = text.length - 1; len >= 12; len -= 1) {
        if (out.includes(text.slice(0, len))) return true;
      }
    }
    return false;
  });
}
