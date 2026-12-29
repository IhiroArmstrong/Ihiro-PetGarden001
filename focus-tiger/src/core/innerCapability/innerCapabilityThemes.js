/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T145-K1 — gentle capability theme cues (EN / ZH / JA).
 *
 * These cues only group the user's own lines under one of the five
 * capabilities so an earlier line and a later line can be shown side by side.
 * They are not a safety list: crisis exclusion is done only by
 * innerMirrorCrisis.js before any cue is checked. A line that matches no cue
 * simply takes no part in pairing.
 */

import { INNER_CAPABILITY_IDS } from './innerCapabilityCatalog.js';

export const INNER_CAPABILITY_THEME_CUES = Object.freeze({
  awareness: Object.freeze([
    'noticed', 'notice', 'aware', 'awareness', 'realized', 'realised',
    '觉察', '注意到', '发现自己', '意识到',
    '気づい', '気付い', '気づき', '気がつい'
  ]),
  emotional_balance: Object.freeze([
    'calmer', 'calm', 'settled', 'less reactive', 'steadier', 'balanced', 'balance',
    '平静', '平稳', '情绪稳', '不那么烦躁', '安定',
    '落ち着', '穏やか', '平静'
  ]),
  mental_clarity: Object.freeze([
    'clearer', 'clarity', 'clear-headed', 'clear headed', 'less foggy', 'see clearly',
    '清晰', '清醒', '头脑清楚', '思路清楚',
    '明晰', '澄ん', 'はっきり', '頭が冴え'
  ]),
  self_regulation: Object.freeze([
    'paused', 'took a breath', 'slowed down', 'stepped back', 'chose to', 'let it pass',
    '停下来', '缓一缓', '慢下来', '先停', '退后一步',
    '立ち止', 'ひと呼吸', '一呼吸', 'ゆっくりし', '距離を置'
  ]),
  presence: Object.freeze([
    'present', 'presence', 'here and now', 'being here', 'in the moment',
    '当下', '此时此刻', '在这里', '专注于此刻',
    '今ここ', 'いまここ', 'この瞬間', '今に'
  ])
});

/**
 * Capability ids whose cues appear in the line (catalog order).
 * @param {unknown} text
 * @returns {string[]}
 */
export function matchInnerCapabilityThemes(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const lower = text.toLowerCase();
  const hits = [];
  for (const id of INNER_CAPABILITY_IDS) {
    const cues = INNER_CAPABILITY_THEME_CUES[id] || [];
    if (cues.some((cue) => lower.includes(cue.toLowerCase()))) hits.push(id);
  }
  return hits;
}
