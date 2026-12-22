/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Day1 / 久别吹花鼓励 · 观察式文案解析（Phase 2a）。
 * 产品策略 C 见 `FLOWER_BLOW_WELCOME_DESIGN.md`；本模块不触 Dispatcher。
 */

/** 维度 B 调性（无催促、无 missed-you） */
export const FLOWER_BLOW_WELCOME_COPY_KEYS = Object.freeze([
  'FLOWER_BLOW_WELCOME_1',
  'FLOWER_BLOW_WELCOME_2',
  'FLOWER_BLOW_WELCOME_3'
]);

/**
 * 「随风喃喃」驻留带 3.0–3.5s 的下沿：文案先走，吹花序列（≈6.5s）继续演到吹散。
 * 气泡收起**不代表**第一幕演完——回 idle 与首张卡都挂在序列播完，见
 * `flowerWelcomeGate.isWelcomeFirstPaintSequencePlaying`。
 */
export const FLOWER_BLOW_BUBBLE_HOLD_MS = 3000;
export const FLOWER_BLOW_BUBBLE_FADE_MS = 600;

/**
 * @typedef {{
 *   copyKey: string,
 *   bilingual: boolean,
 *   tInLocale: (locale: string, key: string) => string
 * }} FlowerBlowWelcomeLinesMeta
 */

/**
 * 关联 `resolveFlowerBlowWelcomeMessage` 产出的 `lines` 数组与其解析元信息，
 * 供 `FlowerBlowWelcomeBubbleUI` 在气泡显示期间切语时原位刷新文案，
 * 不向数组实例挂载自有属性，也不需要改动 `main.js` 调用签名。
 * @type {WeakMap<Array<{ text: string, role: 'primary' | 'secondary' }>, FlowerBlowWelcomeLinesMeta>}
 */
const LINES_META = new WeakMap();

/**
 * @param {unknown} lines
 * @returns {FlowerBlowWelcomeLinesMeta | null}
 */
export function getFlowerBlowWelcomeLinesMeta(lines) {
  return Array.isArray(lines) ? LINES_META.get(lines) || null : null;
}

/**
 * @param {() => number | { random?: () => number, avoidKey?: string | null, pool?: readonly string[] }} [randomOrOpts]
 * @returns {string}
 */
export function pickFlowerBlowWelcomeCopyKey(randomOrOpts = Math.random) {
  const opts =
    typeof randomOrOpts === 'function'
      ? { random: randomOrOpts }
      : randomOrOpts && typeof randomOrOpts === 'object'
        ? randomOrOpts
        : {};
  const random =
    typeof opts.random === 'function' ? opts.random : Math.random;
  const avoidKey =
    typeof opts.avoidKey === 'string' && opts.avoidKey ? opts.avoidKey : null;

  const basePool =
    Array.isArray(opts.pool) && opts.pool.length
      ? opts.pool
      : FLOWER_BLOW_WELCOME_COPY_KEYS;
  const pool =
    avoidKey && basePool.length > 1
      ? basePool.filter((k) => k !== avoidKey)
      : basePool;
  const i = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[i];
}

/**
 * @param {string} [locale]
 * @returns {'en' | 'ja' | 'zh'}
 */
export function normalizeFlowerBlowLocale(locale) {
  if (locale === 'ja') return 'ja';
  if (locale === 'zh') return 'zh';
  return 'en';
}

/**
 * 气泡内按句换行：英文/日文在 `.` / `。`（及 !?！？）后断行，
 * 避免窄宽下第二行只剩一两个词的孤儿换行。
 * @param {string} text
 * @returns {string[]}
 */
export function splitFlowerBlowBubbleSentences(text) {
  const s = String(text || '').trim();
  if (!s) return [];
  // 日文/中文：。！？后即可断（常无空格）；英文：.!?\s 后断
  const parts = s
    .split(/(?<=[。！？])|(?<=[.!?])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length ? parts : [s];
}

/**
 * 回归专属文案（「Welcome back.」/「おかえりなさい。」/「欢迎回来。」）。
 * 只给已有历史访问的回归场景；首次造访（bilingual === true，即 firstBubbleDone 为 false）不得抽到。
 */
export const FLOWER_BLOW_WELCOME_RETURNING_COPY_KEY = 'FLOWER_BLOW_WELCOME_2';

/** 首次造访文案池：观察式池去掉回归专属句。 */
export const FLOWER_BLOW_WELCOME_FIRST_VISIT_COPY_KEYS = Object.freeze(
  FLOWER_BLOW_WELCOME_COPY_KEYS.filter(
    (k) => k !== FLOWER_BLOW_WELCOME_RETURNING_COPY_KEY
  )
);

/**
 * @param {object} opts
 * @param {boolean} [opts.bilingual] 首次造访（firstBubbleDone 为 false）：只用初见文案池。
 *   Phase 1 P2（2026-12-22）：不再双语文叠显，各 locale 只显示当前语言一行，
 *   取代 FLOWER_BLOW_WELCOME_DESIGN.md 旧「首次造访 EN + JA 双语叠显」策略。
 * @param {string} [opts.locale] 用户 locale（默认 en）
 * @param {string} [opts.copyKey] 可注入固定键（Lab 复测）
 * @param {string | null} [opts.avoidCopyKey] 轮换：尽量避开上次键
 * @param {() => number} [opts.random]
 * @param {(locale: string, key: string) => string} opts.tInLocale
 * @returns {{
 *   copyKey: string,
 *   bilingual: boolean,
 *   primaryLocale: 'en' | 'ja' | 'zh',
 *   lines: Array<{ text: string, role: 'primary' | 'secondary' }>
 * }}
 */
export function resolveFlowerBlowWelcomeMessage({
  bilingual = false,
  locale = 'en',
  copyKey,
  avoidCopyKey = null,
  random = Math.random,
  tInLocale
} = {}) {
  if (typeof tInLocale !== 'function') {
    throw new Error('resolveFlowerBlowWelcomeMessage: tInLocale required');
  }
  const firstVisit = bilingual === true;
  let key =
    typeof copyKey === 'string' && copyKey
      ? copyKey
      : pickFlowerBlowWelcomeCopyKey({
          random,
          avoidKey: avoidCopyKey,
          pool: firstVisit
            ? FLOWER_BLOW_WELCOME_FIRST_VISIT_COPY_KEYS
            : FLOWER_BLOW_WELCOME_COPY_KEYS
        });
  if (firstVisit && key === FLOWER_BLOW_WELCOME_RETURNING_COPY_KEY) {
    // 注入的回归句在首次造访时换成初见句
    key = pickFlowerBlowWelcomeCopyKey({
      random,
      avoidKey: avoidCopyKey,
      pool: FLOWER_BLOW_WELCOME_FIRST_VISIT_COPY_KEYS
    });
  }
  const primaryLocale = normalizeFlowerBlowLocale(locale);

  const text = tInLocale(primaryLocale, key);
  /** @type {Array<{ text: string, role: 'primary' | 'secondary' }>} */
  const lines = text ? [{ text, role: 'primary' }] : [];
  // 单语：始终只输出当前 locale 一行（首次造访也不再叠对照语言副行）。
  LINES_META.set(lines, { copyKey: key, bilingual: firstVisit, tInLocale });
  return {
    copyKey: key,
    bilingual: firstVisit,
    primaryLocale,
    lines
  };
}
