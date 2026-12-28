/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong Hao Hoh. All rights reserved.
 */

/**
 * Armstrong 2026-12-27 · 英文系统 UI 去宗教词防回归守卫。
 *
 * 扫描合并后的英文文案（冻结的 en.json + src/locales/slices/*.json），
 * 普通系统按钮 / 标题 / 提示 / 状态行不得出现 "Zen Space"、"Tea Sanctuary"
 * 或下列宗教 / 灵性词。Armstrong 明确允许保留的范围只按键级或短语级豁免：
 *   1. 知识库与问号帮助文章：键名以 HELP_CENTER_ 开头，或含 _KB_ 段；
 *   2. 反逻辑提问（Sit with a question）面板：CI_EX1_* / CI_KOAN_* 与阿寅导语 YIN_SCENE_CI_INTRO；
 *   3. 既有影视 / 曲目标题：逐键列出；
 *   4. 品牌名 "Yin's Sanctuary" 与免责声明 "not a zen master"（连同同一句里的
 *      "dharma transmission"）只按短语剥离，同一句里其它禁词仍会被抓到。
 * 中文 / 日文文案不在本守卫范围内，也不做改动。
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { mergeLocalePack } from './mergeLocaleSlices.js';

const here = dirname(fileURLToPath(import.meta.url));
const slicesDir = join(here, 'slices');

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function loadMerged() {
  const bases = {
    en: readJson(join(here, 'en.json')),
    zh: readJson(join(here, 'zh.json')),
    ja: readJson(join(here, 'ja.json'))
  };
  const slices = readdirSync(slicesDir)
    .filter((name) => name.endsWith('.json'))
    .map((filename) => ({ filename, data: readJson(join(slicesDir, filename)) }));
  return mergeLocalePack(bases, slices);
}

/** 明确禁止的短语（大小写不敏感）。 */
export const BANNED_PHRASES = Object.freeze([/\bzen\s+space\b/i, /\btea\s+sanctuary\b/i]);

/** 普通英文系统 UI 中不应出现的宗教 / 灵性词。 */
export const BANNED_WORDS = Object.freeze(
  /\b(zen|buddh\w*|temples?|sacred|spiritual\w*|divine|holy|sutras?|mantras?|monks?|monaster\w*|karma|nirvana|enlighten\w*|dharma|koans?|chan|tao|taoism|taoist|dao|zazen|samatha|satori|sangha|shrines?|prayers?|pray|bless\w*|worship\w*|bodhi\w*)\b/gi
);

/** 1. 知识库 / 问号帮助文章。 */
function isHelpCenterKey(key) {
  return key.startsWith('HELP_CENTER_') || /(?:^|_)KB_/.test(key);
}

/** 2. 反逻辑提问（Sit with a question）面板。 */
function isQuestionSitKey(key) {
  return /^CI_(EX1|KOAN)_/.test(key) || key === 'YIN_SCENE_CI_INTRO';
}

/** 3. 既有影视 / 曲目标题（逐键）。 */
export const ESTABLISHED_TITLE_KEYS = Object.freeze([
  'AMBIENT_TRACK_DIVINE_LIFE_SOCIETY', // 环境音曲名 Divine Life Society
  'ZEN_CINEMA_FILM_TITLE', // Mindful Theater 影片 Satori: The Flash That Changes Everything
  'ZEN_CINEMA_FILM_TITLE_WHAT_IS_ZEN', // 影片 What is Zen? Ancient Wisdom & Guided Meditation
  'ZEN_CINEMA_FILM_TITLE_HUNDRED_FOOT_POLE', // 影片 What is Zen? The "Unfair Advantage" ...
  'GUIDED_MEDITATION_LESSON_LONG_TITLE' // 引导课视频 what-is-zen-ancient-wisdom 的展示名 What is Zen (about 22 min)
]);

/** 4. 品牌名与免责声明短语：只剥离短语本身。 */
export const ALLOWED_PHRASES = Object.freeze([
  /Yin['’]s Sanctuary/g,
  /not a zen master,? and does not give dharma transmission/gi,
  /not a zen master/gi
]);

function stripAllowedPhrases(value) {
  let out = value;
  for (const phrase of ALLOWED_PHRASES) out = out.replace(phrase, ' ');
  return out;
}

export function findBannedHits(value) {
  const text = stripAllowedPhrases(String(value));
  const hits = [];
  for (const phrase of BANNED_PHRASES) {
    const m = text.match(phrase);
    if (m) hits.push(m[0]);
  }
  for (const m of text.matchAll(BANNED_WORDS)) hits.push(m[0]);
  return [...new Set(hits.map((h) => h.toLowerCase()))];
}

function isAllowlistedKey(key) {
  return isHelpCenterKey(key) || isQuestionSitKey(key) || ESTABLISHED_TITLE_KEYS.includes(key);
}

const merged = loadMerged();
const en = merged.dictionaries.en;

test('locale slices merge cleanly before scanning English copy', () => {
  assert.deepEqual(merged.errors, []);
  assert.ok(Object.keys(en).length > 1000, 'merged English dictionary looks too small');
});

test('ordinary English system UI copy has no Zen Space / Tea Sanctuary / religious words', () => {
  const offenders = [];
  for (const [key, value] of Object.entries(en)) {
    if (isAllowlistedKey(key)) continue;
    const hits = findBannedHits(value);
    if (hits.length > 0) offenders.push(`${key}: [${hits.join(', ')}] ${value}`);
  }
  assert.deepEqual(offenders, [], 'religious wording regressed in ordinary English system UI copy');
});

test('Zen Space drawer title and second preset stay neutral in English', () => {
  assert.equal(en.ZEN_SPACE_BACKDROP_TITLE, 'Quiet Space');
  assert.equal(en.ZEN_SPACE_BACKDROP_PRESET_2, 'Tea Room');
});

test('every explicitly allowlisted key still exists in merged English copy', () => {
  const explicit = [...ESTABLISHED_TITLE_KEYS, 'YIN_SCENE_CI_INTRO', 'HINT_APP_PURPOSE_WELLNESS_BODY'];
  for (const key of explicit) {
    assert.equal(typeof en[key], 'string', `stale allowlist key: ${key}`);
  }
  assert.ok(Object.keys(en).some(isHelpCenterKey), 'no Help Center keys found; allowlist scope is stale');
  assert.ok(Object.keys(en).some((key) => /^CI_(EX1|KOAN)_/.test(key)), 'no Question Sit keys found; allowlist scope is stale');
});

test('allowlisted established titles still carry the wording they were exempted for', () => {
  for (const key of ESTABLISHED_TITLE_KEYS) {
    assert.ok(findBannedHits(en[key]).length > 0, `${key} no longer needs a title exemption; remove it`);
  }
});

test('disclaimer exemption only covers the approved phrase', () => {
  const body = en.HINT_APP_PURPOSE_WELLNESS_BODY;
  assert.match(body, /not a zen master/i);
  assert.deepEqual(findBannedHits(body), []);
  assert.deepEqual(findBannedHits(body + ' Visit the Zen Space.'), ['zen space', 'zen']);
  assert.deepEqual(findBannedHits("Yin's Sanctuary and Tea Sanctuary"), ['tea sanctuary']);
});

test('scanner catches banned wording and ignores substrings', () => {
  assert.deepEqual(findBannedHits('Zen Space'), ['zen space', 'zen']);
  assert.deepEqual(findBannedHits('Tea Sanctuary'), ['tea sanctuary']);
  assert.deepEqual(findBannedHits('A Buddhist temple'), ['buddhist', 'temple']);
  assert.deepEqual(findBannedHits('Frozen in Love'), []);
  assert.deepEqual(findBannedHits('Blue-and-white taotie ding'), []);
  assert.deepEqual(findBannedHits('Quiet Space'), []);
});
