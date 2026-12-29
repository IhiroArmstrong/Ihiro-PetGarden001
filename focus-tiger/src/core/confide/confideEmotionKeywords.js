/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Confide · emotion keyword tables (rule-only; no scoring).
 */

import { CONFIDE_ROUTE } from './confideRoutes.js';

/** @type {Readonly<Record<string, readonly string[]>>} */
export const EMOTION_PHRASES = Object.freeze({
  [CONFIDE_ROUTE.ANXIOUS]: Object.freeze([
    'anxious',
    'anxiety',
    'panic',
    'worried',
    'nervous',
    '焦虑',
    '焦慮',
    '慌',
    '紧张',
    '緊張',
    '心配',
    '不安'
  ]),
  [CONFIDE_ROUTE.TIRED]: Object.freeze([
    'tired',
    'exhausted',
    'burned out',
    'burnt out',
    '累',
    '疲惫',
    '疲憊',
    '撑不住',
    '撐不住',
    '疲れた',
    '疲れ'
  ]),
  [CONFIDE_ROUTE.STUCK]: Object.freeze([
    'stuck',
    'no idea',
    'blocked',
    '卡住',
    '没思路',
    '沒思路',
    '走不动',
    '走不動',
    '行き詰',
    '詰まった'
  ]),
  [CONFIDE_ROUTE.SAD]: Object.freeze([
    'sad',
    'sadness',
    'heartbroken',
    'depressed',
    'depression',
    '难过',
    '難過',
    '不高兴',
    '不開心',
    '失落',
    '心里沉',
    '心裡沉',
    '抑郁',
    '忧郁',
    '憂鬱',
    '沮丧',
    '沮喪',
    '悲しい',
    '落ち込み',
    '落ち込ん'
  ]),
  [CONFIDE_ROUTE.SCATTERED]: Object.freeze([
    'scattered',
    'distracted',
    'racing thoughts',
    '心乱',
    '心亂',
    '静不下来',
    '靜不下來',
    '东想西想',
    '東想西想',
    '落ち着かない',
    '雑念'
  ]),
  [CONFIDE_ROUTE.LONELY]: Object.freeze([
    'lonely',
    'lonelier',
    'loneliest',
    'loneliness',
    'lonesome',
    'alone',
    'isolated',
    'isolation',
    'left out',
    'no one to talk to',
    'nobody to talk to',
    'no friends',
    '寂し',
    'さびし',
    'さみし',
    'サビシ',
    'サミシ',
    '孤独',
    '孤獨',
    'ひとりぼっち',
    'ひとりっぼっち',
    '一人ぼっち',
    '独りぼっち',
    '孤立している',
    '孤立感',
    '誰とも話せない',
    '誰も話を聞いてくれない',
    '孤单',
    '孤單',
    '孤零零',
    '孤身一人',
    '形单影只',
    '形單影隻',
    '寂寞',
    '一个人',
    '一個人',
    '独自一人',
    '獨自一人',
    '没人陪',
    '沒人陪',
    '没有人陪',
    '沒有人陪',
    '没人理解我',
    '沒人理解我',
    '没有人理解我',
    '沒有人理解我',
    '没人可说话',
    '沒人可說話',
    '被孤立',
    '无人倾诉',
    '無人傾訴',
  ]),
});

/**
 * @param {string} text
 * @param {readonly string[]} phrases
 * @returns {boolean}
 */
export function textMatchesAnyPhrase(text, phrases) {
  const raw = typeof text === 'string' ? text : '';
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return false;
  for (const phrase of phrases) {
    const p = String(phrase || '').trim();
    if (!p) continue;
    const needle = /[a-z]/i.test(p) ? p.toLowerCase() : p;
    const hay = /[a-z]/i.test(p) ? normalized : raw;
    if (hay.includes(needle)) return true;
  }
  return false;
}

/** Idioms, negated feelings and counting expressions are not loneliness. */
const LONELY_EXCLUDED_SPANS = Object.freeze([
  /\blet\s+alone\b/gi,
  /\b(?:leave|leaves|leaving|left)\s+(?:me|him|her|us|them|it|that|this|those|these|you)\s+alone\b/gi,
  /\b(?:not|no\s+longer|don't|do\s+not|doesn't|didn't|isn't|wasn't|aren't|won't)\s+(?:(?:be|feel|feeling|felt|so|very|too|really|that|a\s+bit|any)\s+){0,3}(?:left\s+alone|lonely|lonesome|alone|isolated)\b/gi,
  /\b(?:enjoy|enjoys|enjoying|love|loves|like|likes|prefer|prefers)\s+(?:(?:to\s+be|being|some|my|a\s+little)\s+){1,2}alone(?:\s+time)?\b/gi,
  /\balone\s+time\b/gi,
  /\bisolated\s+(?:incidents?|cases?|events?|errors?|networks?|systems?|environments?|tests?|mode)\b/gi,
  /\b(?:network|browser|process|test)\s+isolation\b/gi,
  /(?:不再|并不|並不|一点也不|一點也不|不太|不会|不會|没有感到|沒有感到|不)(?:再)?(?:感到|感觉|感覺|觉得|覺得)?(?:很|太)?(?:孤单|孤單|孤独|孤獨|寂寞)/g,
  /(?:喜欢|喜歡|享受)一[个個]人/g,
  /(?:第|每|另|上|下|前|后|後|这|這|那|还有|還有|再来|再來|其中)一[个個]人/g,
  /(?<!再)(?:不再是|不是)一[个個]人/g,
  /(?:寂し|さびし|さみし|サビシ|サミシ)(?:くない|くなかった|くありません|くはない)/g,
  /(?:孤独|孤獨|ひとりぼっち|一人ぼっち)(?:では|じゃ)(?:ない|なかった|ありません|ありませんでした)/g
]);

/**
 * Dedicated loneliness matcher. Safety classification always runs before this.
 * @param {string} text
 * @returns {boolean}
 */
export function matchesConfideLoneliness(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  let normalized = text
    .normalize('NFKC')
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
    .toLowerCase();
  // Keep the boundary request "leave me alone" out of loneliness, except when
  // the user describes being left alone: "I was left alone" still counts.
  normalized = normalized.replace(/\b(?:i\s+was|i'm|i\s+am|i've\s+been|i\s+have\s+been|been|being)\s+left\s+alone\b/g, ' lonely ');
  for (const re of LONELY_EXCLUDED_SPANS) {
    normalized = normalized.replace(re, ' | ');
  }
  for (const phrase of EMOTION_PHRASES[CONFIDE_ROUTE.LONELY]) {
    if (/[a-z]/i.test(phrase)) {
      const escaped = phrase
        .replace(/[^a-z0-9 ]/g, '\\$&')
        .replace(/\s+/g, '\\s+');
      if (new RegExp('(^|[^a-z0-9_])' + escaped + '($|[^a-z0-9_])', 'i').test(normalized)) {
        return true;
      }
    } else if (normalized.includes(phrase)) {
      return true;
    }
  }
  return false;
}
