/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T145-K2a — Inner Capability echo builder (Yin's 2–3 sentence response).
 *
 * Takes an earlier and a later line the user wrote themselves, plus one of the
 * five catalog capabilities, and returns a gentle echo: it quotes the user's
 * own words back, then lightly affirms the capability itself. No score, rank,
 * level, percent or lecture.
 *
 * Fail-closed: empty / non-string lines → invalid_input; either line hitting
 * isInnerMirrorCrisis → crisis_blocked; the crisis check throwing →
 * crisis_check_error; a capability outside the catalog → unknown_capability.
 * No card is produced in any of those cases.
 *
 * An optional injected Local AI callback may phrase the echo; its output is
 * validated strictly and any failure (missing, throw, timeout, invalid)
 * falls back to the built-in EN / JA / ZH templates.
 *
 * T139: when the global mute (or the cold-start Silent / pending choice) is
 * active, the echo is text only and the speak callback is never called.
 *
 * Pure: never writes innerCapabilityStore. Recording happens only when the
 * user explicitly confirms on the card (InnerCapabilityEchoCardUI).
 */

import { isInnerCapabilityId } from './innerCapabilityCatalog.js';
import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';
import { shouldAllowYinSpeech } from '../yinSpeaksWithYouPreference.js';

export const INNER_CAPABILITY_ECHO_LOCALES = Object.freeze(['en', 'ja', 'zh']);
export const INNER_CAPABILITY_ECHO_DEFAULT_AI_TIMEOUT_MS = 4000;
export const INNER_CAPABILITY_ECHO_MAX_QUOTE_CHARS = 160;

const TEMPLATES = Object.freeze({
  en: Object.freeze({
    awareness: Object.freeze([
      'Earlier you wrote, “{earlier}.” Later you wrote, “{later}.”',
      'Between those two moments, you seem to be noticing more of what is happening inside you.',
      'That quiet awareness is yours.'
    ]),
    emotional_balance: Object.freeze([
      'Earlier you wrote, “{earlier}.” Later you wrote, “{later}.”',
      'Your words suggest you are finding a steadier way to be with your feelings.',
      'That gentle balance is something you have been growing.'
    ]),
    mental_clarity: Object.freeze([
      'Earlier you wrote, “{earlier}.” Later you wrote, “{later}.”',
      'There is a clearer thread running through what you wrote this time.',
      'That clarity of mind is already part of you.'
    ]),
    self_regulation: Object.freeze([
      'Earlier you wrote, “{earlier}.” Later you wrote, “{later}.”',
      'It sounds as though you are learning to pause and come back to yourself.',
      'That ability to steady yourself is quietly taking root.'
    ]),
    presence: Object.freeze([
      'Earlier you wrote, “{earlier}.” Later you wrote, “{later}.”',
      'Your later words seem to rest a little more fully in the moment you were in.',
      'That presence is something you carry with you.'
    ])
  }),
  ja: Object.freeze({
    awareness: Object.freeze([
      '以前、あなたは「{earlier}」と書いていました。最近は「{later}」と書いています。',
      'その二つのあいだで、自分の内側で起きていることに、少しずつ気づけるようになっているようです。',
      'その静かな気づきは、あなた自身のものです。'
    ]),
    emotional_balance: Object.freeze([
      '以前、あなたは「{earlier}」と書いていました。最近は「{later}」と書いています。',
      '言葉からは、気持ちとより穏やかに向き合えるようになっている様子がうかがえます。',
      'そのやわらかなバランスは、あなたが育ててきたものです。'
    ]),
    mental_clarity: Object.freeze([
      '以前、あなたは「{earlier}」と書いていました。最近は「{later}」と書いています。',
      '今回の言葉には、以前より澄んだ筋道が感じられます。',
      'その澄んだ思考は、もうあなたの中にあります。'
    ]),
    self_regulation: Object.freeze([
      '以前、あなたは「{earlier}」と書いていました。最近は「{later}」と書いています。',
      '立ち止まって、自分のところへ戻ってくることを、少しずつ覚えてきたようです。',
      '自分を整えるその力は、静かに根づいています。'
    ]),
    presence: Object.freeze([
      '以前、あなたは「{earlier}」と書いていました。最近は「{later}」と書いています。',
      '最近の言葉は、そのときの瞬間に、もう少し深くとどまっているように感じられます。',
      '今ここにいるその感覚は、あなたが持っているものです。'
    ])
  }),
  zh: Object.freeze({
    awareness: Object.freeze([
      '早些时候，你写下「{earlier}」。最近，你写下「{later}」。',
      '在这两段之间，你似乎更能觉察到自己内心正在发生的事。',
      '这份安静的觉察，是你自己的。'
    ]),
    emotional_balance: Object.freeze([
      '早些时候，你写下「{earlier}」。最近，你写下「{later}」。',
      '从你的话里，能感到你正在用更平稳的方式陪伴自己的情绪。',
      '这份温和的平衡，是你慢慢养成的。'
    ]),
    mental_clarity: Object.freeze([
      '早些时候，你写下「{earlier}」。最近，你写下「{later}」。',
      '这一次的文字里，有一条比以前更清晰的脉络。',
      '这份清晰的思绪，本来就在你身上。'
    ]),
    self_regulation: Object.freeze([
      '早些时候，你写下「{earlier}」。最近，你写下「{later}」。',
      '听起来，你正在学会停一停，再回到自己这里。',
      '这份让自己安定下来的能力，正在静静扎根。'
    ]),
    presence: Object.freeze([
      '早些时候，你写下「{earlier}」。最近，你写下「{later}」。',
      '最近的文字，似乎更完整地停留在当时的那一刻。',
      '这份安住当下的能力，一直在你身边。'
    ])
  })
});

const SCORE_PATTERNS = Object.freeze([
  /\d+(?:\.\d+)?\s*%/,
  /[%％]/,
  /\b\d+\s*(?:\/|out of)\s*\d+\b/i,
  /\b(?:scores?|scored|scoring|points?|xp|experience points?|levels?|level[- ]?up|ranks?|ranked|ranking|grades?|graded|percent\w*|percentiles?|streaks?|badges?|leaderboards?)\b/i,
  /分数|得分|评分|积分|等级|级别|排名|排行|百分比|经验值|连续天数|徽章/,
  /スコア|点数|得点|レベル|ランク|順位|ランキング|パーセント|経験値|バッジ/
]);

const LECTURE_PATTERNS = Object.freeze([
  /\byou (?:should|must|need to|have to|ought to)\b/i,
  /\b(?:keep it up|try harder|do better|don't forget to|make sure (?:you|to))\b/i,
  /你应该|你必须|你需要|一定要|继续努力|加油|别忘了/,
  /すべき|しなければ|しなくては|頑張りましょう|頑張って|忘れずに/
]);

export function normalizeInnerCapabilityEchoLocale(locale) {
  const raw = typeof locale === 'string' ? locale.trim().toLowerCase() : '';
  if (raw.startsWith('ja')) return 'ja';
  if (raw.startsWith('zh')) return 'zh';
  return 'en';
}

function cleanLine(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function clipQuote(text) {
  if (text.length <= INNER_CAPABILITY_ECHO_MAX_QUOTE_CHARS) return text;
  return text.slice(0, INNER_CAPABILITY_ECHO_MAX_QUOTE_CHARS - 1).trimEnd() + '…';
}

function fail(reason) {
  return { ok: false, reason, card: null };
}

/**
 * Crisis check through the shared Inner Mirror safety layer. Never throws.
 * @returns {'ok' | 'hit' | 'error'}
 */
export function checkInnerCapabilityEchoCrisis(text, locale) {
  try {
    return isInnerMirrorCrisis({ text, locale }) === true ? 'hit' : 'ok';
  } catch {
    return 'error';
  }
}

/**
 * Split into sentences (EN . ! ? and CJK 。！？). Trailing quotes/brackets stay attached.
 * @param {string} text
 * @returns {string[]}
 */
export function splitInnerCapabilityEchoSentences(text) {
  const src = typeof text === 'string' ? text.trim() : '';
  if (!src) return [];
  const out = [];
  const re = /[^.!?。！？]+(?:[.!?。！？]+["'”’」』）)]*|$)/g;
  for (const m of src.matchAll(re)) {
    const s = m[0].trim();
    if (s && /[\p{L}\p{N}]/u.test(s)) out.push(s);
  }
  return out;
}

/**
 * Strict acceptance check for a Local AI echo.
 * @returns {{ ok: true, text: string, sentences: string[] } | { ok: false, reason: string }}
 */
export function validateInnerCapabilityEchoAiText(raw, locale = 'en') {
  let text = raw;
  if (raw && typeof raw === 'object') text = raw.text ?? raw.reply ?? raw.content;
  if (typeof text !== 'string') return { ok: false, reason: 'not_text' };
  text = text.replace(/\s+/g, ' ').trim();
  if (!text) return { ok: false, reason: 'empty' };
  if (text.length > 600) return { ok: false, reason: 'too_long' };
  const sentences = splitInnerCapabilityEchoSentences(text);
  if (sentences.length < 2 || sentences.length > 3) return { ok: false, reason: 'sentence_count' };
  if (SCORE_PATTERNS.some((re) => re.test(text))) return { ok: false, reason: 'score_language' };
  if (LECTURE_PATTERNS.some((re) => re.test(text))) return { ok: false, reason: 'lecture_language' };
  const crisis = checkInnerCapabilityEchoCrisis(text, locale);
  if (crisis !== 'ok') return { ok: false, reason: crisis === 'hit' ? 'crisis' : 'crisis_check_error' };
  return { ok: true, text, sentences };
}

function fillTemplate(parts, earlier, later) {
  return parts.map((p) => p.replaceAll('{earlier}', earlier).replaceAll('{later}', later));
}

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('local_ai_timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function resolveMuted(opts) {
  try {
    if (typeof opts.isGlobalMuted === 'function') return opts.isGlobalMuted() === true;
    if (typeof opts.isGlobalMuted === 'boolean') return opts.isGlobalMuted;
    return shouldAllowYinSpeech(opts.storage) !== true;
  } catch {
    return true;
  }
}

function readInput(input) {
  const src = input && typeof input === 'object' ? input : {};
  const cand = src.candidate && typeof src.candidate === 'object' ? src.candidate : null;
  const earlier = cand && cand.earlier && typeof cand.earlier === 'object' ? cand.earlier : null;
  const recent = cand && cand.recent && typeof cand.recent === 'object' ? cand.recent : null;
  return {
    src,
    candidate: cand,
    earlierRaw: src.earlierText !== undefined ? src.earlierText : earlier?.text,
    laterRaw:
      src.laterText !== undefined
        ? src.laterText
        : src.recentText !== undefined
          ? src.recentText
          : recent?.text,
    earlierAt: src.earlierAt ?? earlier?.at ?? '',
    laterAt: src.laterAt ?? src.recentAt ?? recent?.at ?? '',
    capabilityId: src.capabilityId ?? cand?.capabilityId
  };
}

/**
 * Build the echo. Async because Local AI may be injected.
 *
 * @param {{ earlierText?: string, laterText?: string, recentText?: string, earlierAt?: string, laterAt?: string, capabilityId?: string, candidate?: object, locale?: string, generateWithLocalAi?: (ctx: object) => unknown, localAiTimeoutMs?: number, isGlobalMuted?: boolean | (() => boolean), speak?: (text: string, meta: object) => unknown, storage?: object }} [input]
 * @returns {Promise<{ ok: true, source: 'local_ai' | 'template_fallback', fallbackReason: string | null, muted: boolean, shouldSpeak: boolean, spoke: boolean, card: object } | { ok: false, reason: string, card: null }>}
 */
export async function buildInnerCapabilityEcho(input = {}) {
  const { src, candidate, earlierRaw, laterRaw, earlierAt, laterAt, capabilityId } = readInput(input);
  const locale = normalizeInnerCapabilityEchoLocale(src.locale);
  const earlierText = cleanLine(earlierRaw);
  const laterText = cleanLine(laterRaw);
  if (!earlierText || !laterText) return fail('invalid_input');

  const c1 = checkInnerCapabilityEchoCrisis(earlierText, locale);
  const c2 = checkInnerCapabilityEchoCrisis(laterText, locale);
  if (c1 === 'error' || c2 === 'error') return fail('crisis_check_error');
  if (c1 === 'hit' || c2 === 'hit') return fail('crisis_blocked');

  if (!isInnerCapabilityId(capabilityId)) return fail('unknown_capability');

  const earlierQuote = clipQuote(earlierText);
  const laterQuote = clipQuote(laterText);
  let sentences = fillTemplate(TEMPLATES[locale][capabilityId], earlierQuote, laterQuote);
  let source = 'template_fallback';
  let fallbackReason = typeof src.generateWithLocalAi === 'function' ? null : 'not_provided';

  if (typeof src.generateWithLocalAi === 'function') {
    const timeoutMs =
      Number.isFinite(Number(src.localAiTimeoutMs)) && Number(src.localAiTimeoutMs) > 0
        ? Number(src.localAiTimeoutMs)
        : INNER_CAPABILITY_ECHO_DEFAULT_AI_TIMEOUT_MS;
    try {
      const ctx = Object.freeze({
        earlierText,
        laterText,
        capabilityId,
        locale,
        sentenceRange: Object.freeze([2, 3]),
        instruction:
          'Reply in 2–3 gentle sentences in the given locale. Quote the user\'s own earlier and later words, then lightly affirm the named capability. No scores, ranks, levels, percentages, comparisons or advice.'
      });
      const raw = await withTimeout(Promise.resolve().then(() => src.generateWithLocalAi(ctx)), timeoutMs);
      const verdict = validateInnerCapabilityEchoAiText(raw, locale);
      if (verdict.ok) {
        sentences = verdict.sentences;
        source = 'local_ai';
      } else {
        fallbackReason = 'invalid_output:' + verdict.reason;
      }
    } catch (err) {
      fallbackReason = err && err.message === 'local_ai_timeout' ? 'timeout' : 'error';
    }
  }

  const muted = resolveMuted(src);
  const echoText = sentences.join(locale === 'en' ? ' ' : '');
  let spoke = false;
  const shouldSpeak = !muted && typeof src.speak === 'function';
  if (shouldSpeak) {
    try {
      src.speak(echoText, { locale, capabilityId });
      spoke = true;
    } catch {
      spoke = false;
    }
  }

  const card = {
    capabilityId,
    locale,
    earlier: { text: earlierText, at: typeof earlierAt === 'string' ? earlierAt : '' },
    later: { text: laterText, at: typeof laterAt === 'string' ? laterAt : '' },
    sentences: sentences.slice(),
    echoText,
    source
  };
  if (candidate) {
    card.candidate = candidate;
    if (typeof candidate.id === 'string') card.candidateId = candidate.id;
  }
  return { ok: true, source, fallbackReason, muted, shouldSpeak, spoke, card };
}
