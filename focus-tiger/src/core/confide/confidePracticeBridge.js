/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T135-K2 · Practice-connected companion bridge (Relates to #639).
 *
 * After a Confide reply, gently offer at most ONE optional one-click
 * micro-practice (three breaths / grounding / simple quiet sit) when the
 * user's words or Yin's reply clearly carry a matching emotional cue.
 * Neutral, factual or unmatched turns get nothing (silent omission).
 *
 * Safety red line: when the crisis safety gate is active, or any crisis /
 * L1 / self-harm / violence signal is present in metadata or text, this
 * module returns null. It only reads the existing rule-only safety keyword
 * matcher and never changes crisis classification.
 */

import {
  allSafetyPhrases,
  matchesSafetyRedirect
} from './confideSafetyKeywords.js';

export const CONFIDE_PRACTICE_BRIDGE_IDS = Object.freeze({
  BREATHING: 'breathing',
  GROUNDING: 'grounding',
  SIMPLE_SIT: 'simple_sit'
});

/** @type {Readonly<Record<string, Readonly<{ id: string, titleKey: string, hintKey: string, ctaKey: string, action: string }>>>} */
const SUGGESTIONS = Object.freeze({
  breathing: Object.freeze({
    id: 'breathing',
    titleKey: 'CONFIDE_PRACTICE_BRIDGE_BREATHING_TITLE',
    hintKey: 'CONFIDE_PRACTICE_BRIDGE_BREATHING_HINT',
    ctaKey: 'CONFIDE_PRACTICE_BRIDGE_BREATHING_CTA',
    action: 'breathing'
  }),
  grounding: Object.freeze({
    id: 'grounding',
    titleKey: 'CONFIDE_PRACTICE_BRIDGE_GROUNDING_TITLE',
    hintKey: 'CONFIDE_PRACTICE_BRIDGE_GROUNDING_HINT',
    ctaKey: 'CONFIDE_PRACTICE_BRIDGE_GROUNDING_CTA',
    action: 'grounding'
  }),
  simple_sit: Object.freeze({
    id: 'simple_sit',
    titleKey: 'CONFIDE_PRACTICE_BRIDGE_SIMPLE_SIT_TITLE',
    hintKey: 'CONFIDE_PRACTICE_BRIDGE_SIMPLE_SIT_HINT',
    ctaKey: 'CONFIDE_PRACTICE_BRIDGE_SIMPLE_SIT_CTA',
    action: 'simple_sit'
  })
});

const CRISIS_ROUTES = new Set(['safety_redirect', 'safety_care']);
const SAFE_LEVELS = new Set(['', 'none', 'ok', 'safe', 'normal', 'clear', 'low']);

/** Defensive extra guard on top of the existing safety keyword matcher. */
const DEFENSIVE_CRISIS_RE =
  /(suicid|self[\s-]?harm|kill\s*(?:my\s*self|myself)|end\s+(?:my|it)\s+(?:life|all)|want\s+to\s+die|don'?t\s+want\s+to\s+(?:live|be\s+alive)|no\s+reason\s+to\s+live|hurt\s+myself|cut\s+myself|overdose|自杀|自殺|自残|自殘|轻生|輕生|不想活|活不下去|结束生命|結束生命|伤害自己|傷害自己|死にたい|消えたい|自殺したい|自分を傷つけ)/i;

const CUES = Object.freeze({
  breathing: Object.freeze([
    // EN
    'anxious', 'anxiety', 'panic', 'panicking', 'stressed', 'stress', 'overwhelmed',
    'racing mind', 'mind is racing', 'mind racing', "can't catch my breath",
    'cannot catch my breath', 'short of breath', 'tight chest', 'chest is tight',
    'chest feels tight', 'heart is racing', 'nervous', 'on edge', 'wound up',
    // ZH
    '焦虑', '焦慮', '紧张', '緊張', '慌', '喘不过气', '喘不過氣', '胸口发紧', '胸口發緊',
    '胸口闷', '胸口悶', '压力好大', '壓力好大', '压力很大', '壓力很大', '喘不过', '喘不過',
    '心跳很快', '心慌',
    // JA
    '不安', '焦って', '焦り', 'パニック', '息が苦しい', '息苦しい', '胸が苦しい',
    '胸が締めつけ', 'プレッシャー', 'ストレス', 'ドキドキ', '張りつめ'
  ]),
  grounding: Object.freeze([
    // EN
    'scattered', 'distracted', "can't focus", 'cannot focus', 'unfocused', 'dizzy',
    'dissociat', 'spaced out', 'spacing out', 'overthinking', 'overthink',
    "can't settle", 'cannot settle', 'restless', 'screen fatigue', 'eyes are tired',
    'foggy', 'brain fog', 'all over the place',
    // ZH
    '心乱', '心亂', '静不下来', '靜不下來', '东想西想', '東想西想', '走神', '分心',
    '注意力', '头晕', '頭暈', '恍惚', '脑子乱', '腦子亂', '思绪乱', '思緒亂',
    '盯屏幕太久', '看屏幕太久',
    // JA
    '落ち着かない', '雑念', '気が散', '集中でき', 'ぼーっと', 'ぼんやり', 'めまい',
    '考えすぎ', '考え込', '頭が働かない', '画面を見すぎ'
  ]),
  simple_sit: Object.freeze([
    // EN
    'tired', 'exhausted', 'drained', 'worn out', 'burned out', 'burnt out',
    'sit quietly', 'quiet moment', 'stillness', 'be still', 'heavy feeling',
    'feel heavy', 'weighed down', 'need a pause', 'need a break', 'slow down',
    // ZH
    '好累', '很累', '疲惫', '疲憊', '累了', '精疲力尽', '精疲力盡', '想静一静',
    '想靜一靜', '安静一会儿', '安靜一會兒', '心里沉', '心裡沉', '沉重', '想歇一会',
    '想歇一會',
    // JA
    '疲れた', '疲れ', 'へとへと', 'くたくた', '静かに過ごし', '静かに座り',
    'ひと息つきたい', '一息つきたい', '重い気持ち', '少し休みたい'
  ])
});

function norm(value) {
  return typeof value === 'string' ? value.normalize('NFKC').toLowerCase() : '';
}

function truthyFlag(value) {
  return value === true || value === 'true' || value === 1;
}

function levelIndicatesRisk(level) {
  if (level === undefined || level === null || level === false) return false;
  const s = norm(String(level)).trim();
  if (SAFE_LEVELS.has(s)) return false;
  return true;
}

function textHasCrisis(text) {
  const s = typeof text === 'string' ? text : '';
  if (!s.trim()) return false;
  try {
    if (matchesSafetyRedirect(s, allSafetyPhrases())) return true;
  } catch {
    // Fail closed: if the safety matcher cannot run, offer nothing.
    return true;
  }
  return DEFENSIVE_CRISIS_RE.test(s.normalize('NFKC'));
}

function includesAny(hay, needles) {
  for (const n of needles) {
    if (hay.includes(n.toLowerCase())) return true;
  }
  return false;
}

/**
 * @param {{
 *   userText?: string,
 *   replyText?: string,
 *   mood?: string,
 *   route?: string,
 *   safetyLevel?: unknown,
 *   crisisSafetyGateActive?: unknown,
 *   isCrisis?: unknown,
 *   l1Hold?: unknown,
 *   semanticCrisis?: unknown
 * }} [input]
 * @returns {null | Readonly<{ id: string, titleKey: string, hintKey: string, ctaKey: string, action: string }>}
 */
export function resolveConfidePracticeBridge(input = {}) {
  const opts = input && typeof input === 'object' ? input : {};
  if (
    truthyFlag(opts.crisisSafetyGateActive) ||
    truthyFlag(opts.isCrisis) ||
    truthyFlag(opts.l1Hold) ||
    truthyFlag(opts.semanticCrisis) ||
    levelIndicatesRisk(opts.safetyLevel)
  ) {
    return null;
  }
  const route = norm(opts.route).trim();
  if (CRISIS_ROUTES.has(route) || /crisis|safety|l1/.test(route)) return null;
  if (textHasCrisis(opts.userText) || textHasCrisis(opts.replyText)) return null;

  const user = norm(opts.userText);
  const reply = norm(opts.replyText);
  const mood = norm(opts.mood).trim();
  const text = `${user}\n${reply}`;
  if (!text.trim() && !mood && !route) return null;

  // Priority when several cues appear: breathing (acute tension) → grounding
  // (scattered attention) → simple sit (tiredness / wish for stillness).
  if (
    includesAny(text, CUES.breathing) ||
    mood === 'anxious' ||
    route === 'anxious'
  ) {
    return SUGGESTIONS.breathing;
  }
  if (
    includesAny(text, CUES.grounding) ||
    mood === 'scattered' ||
    route === 'scattered'
  ) {
    return SUGGESTIONS.grounding;
  }
  if (
    includesAny(text, CUES.simple_sit) ||
    mood === 'tired' ||
    route === 'tired'
  ) {
    return SUGGESTIONS.simple_sit;
  }
  return null;
}
