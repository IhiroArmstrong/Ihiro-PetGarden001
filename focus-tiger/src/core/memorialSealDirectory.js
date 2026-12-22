/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Memorial Seal directory — machine-readable SSOT for Contemplative Archive seals.
 * Content spec + candidate table: `docs/CONTEMPLATIVE_ARCHIVE.md`.
 *
 * New seal on screen = append one enabled record (no trigger/UI code change).
 */

import { CONTEMPLATIVE_ARCHIVE_CATALOG_ENTRIES } from './memorialSealCatalogCa.js';
import { PRACTICE_SCORE_21_THRESHOLD } from './MILESTONE_CATALOG.js';

/** @typedef {'stillness' | 'smallness-vastness' | 'time-continuity' | 'imperfection-return'} MemorialSealToneTag */

/**
 * @typedef {{
 *   catalogId?: string,
 *   id: string,
 *   sealSceneId: string,
 *   scoreThreshold: number,
 *   poemZh?: readonly string[],
 *   poemJa?: readonly string[],
 *   poemEn: readonly string[],
 *   poemEnExpanded?: readonly string[],
 *   attributionZh: string,
 *   attributionEn: string,
 *   attributionJa?: string,
 *   menuLabelKey?: string,
 *   cardTitleKey?: string,
 *   badgeDir: string,
 *   badgeAsset: string,
 *   toneTag: MemorialSealToneTag,
 *   enabled: boolean
 * }} MemorialSealEntry
 */

export const MEMORIAL_SEAL_BADGE_PUBLIC_DIR =
  '/ui/support/mustard-seed-seal';

export const MEMORIAL_SEAL_DEFAULT_BADGE_FILE =
  'yin-badge-square-gold-on-silver-alt.png';

/** Mustard Seed · Sumeru scene (three verse cases, same card). */
export const MEMORIAL_SEAL_SCENE_MUSTARD_SEED = 'mustard-seed-sumeru';

export const MEMORIAL_SEAL_ENTRY_MUSTARD_SEED_SUMERU = 'mustard-seed-sumeru';
export const MEMORIAL_SEAL_ENTRY_HERO = 'hero-not-pond';
export const MEMORIAL_SEAL_ENTRY_NO_TRACE = 'no-trace-might';
export const MEMORIAL_SEAL_ENTRY_HUNDRED_FOOT_POLE = 'hundred-foot-pole';
export const MEMORIAL_SEAL_ENTRY_GOOD_SEASON_ON_EARTH = 'good-season-on-earth';

export const CONTEMPLATIVE_ARCHIVE_SEAL_PROXY_PREFIX =
  'contemplative-archive-seal:';

/** @type {readonly MemorialSealEntry[]} */
const MUSTARD_SEED_DIRECTORY_ENTRIES = Object.freeze([
  Object.freeze({
    catalogId: 'MS-01',
    id: MEMORIAL_SEAL_ENTRY_MUSTARD_SEED_SUMERU,
    sealSceneId: MEMORIAL_SEAL_SCENE_MUSTARD_SEED,
    scoreThreshold: PRACTICE_SCORE_21_THRESHOLD,
    poemZh: Object.freeze([
      '大鵬展翅九萬里，',
      '十方世界共菩提。',
      '誰言我心不無量，',
      '芥子亦足納須彌。'
    ]),
    poemEn: Object.freeze([
      'A roc spreads its wings for ninety thousand miles;',
      'In every direction, the worlds share one Bodhi.',
      'Who says this heart is not immeasurable?',
      'A mustard seed can hold Mount Sumeru.'
    ]),
    poemJa: Object.freeze([
      '大鵬は九万里に翅を広げ、',
      '十方の世界はひとつの菩提を分かつ。',
      '誰がこの心を無量でないと言うだろう、',
      '芥子もまた須弥を納め足りる。'
    ]),
    attributionZh: '樂五齋詩稿',
    attributionEn: 'Verses of Le Wu Zhai',
    attributionJa: '楽五斎詩稿',
    badgeDir: MEMORIAL_SEAL_BADGE_PUBLIC_DIR,
    badgeAsset: MEMORIAL_SEAL_DEFAULT_BADGE_FILE,
    toneTag: 'smallness-vastness',
    enabled: true
  }),
  Object.freeze({
    catalogId: 'MS-02',
    id: MEMORIAL_SEAL_ENTRY_HERO,
    sealSceneId: MEMORIAL_SEAL_SCENE_MUSTARD_SEED,
    scoreThreshold: PRACTICE_SCORE_21_THRESHOLD,
    poemZh: Object.freeze([
      '山海奇雲風幡舞，',
      '紅塵如電亦如露。',
      '芥子無量納須彌，',
      '英雄豈是池中物。'
    ]),
    poemEn: Object.freeze([
      'Strange clouds over mountains and seas; wind-banners dance.',
      'Red dust is like lightning, and like dew.',
      'Immeasurable, a mustard seed holds Mount Sumeru.',
      'How could a hero remain a creature of the pond?'
    ]),
    poemJa: Object.freeze([
      '山海に奇雲、風幡は舞う、',
      '紅塵は電のごとく露のごとし。',
      '無量の芥子、須弥を納む、',
      '英雄は豈（いずくんぞ）池中の物ならん。'
    ]),
    attributionZh: '樂五齋七言歌行',
    attributionEn: 'Song Verse of Le Wu Zhai',
    attributionJa: '楽五斎七言歌行',
    badgeDir: MEMORIAL_SEAL_BADGE_PUBLIC_DIR,
    badgeAsset: MEMORIAL_SEAL_DEFAULT_BADGE_FILE,
    toneTag: 'smallness-vastness',
    enabled: true
  }),
  Object.freeze({
    catalogId: 'MS-03',
    id: MEMORIAL_SEAL_ENTRY_NO_TRACE,
    sealSceneId: MEMORIAL_SEAL_SCENE_MUSTARD_SEED,
    scoreThreshold: PRACTICE_SCORE_21_THRESHOLD,
    poemZh: Object.freeze([
      '乾坤縱橫九萬里，',
      '芥子唯微納須彌。',
      '英雄何需青龍手，',
      '所向無痕皆披靡。'
    ]),
    poemEn: Object.freeze([
      'Heaven and earth span ninety thousand miles;',
      'Minute as a mustard seed, it still holds Mount Sumeru.',
      "Why would a hero need the Azure Dragon's hand?",
      'Wherever one goes, unmarked, all yield.'
    ]),
    poemJa: Object.freeze([
      '乾坤は縦横九万里、',
      '芥子は微にして須弥を納む。',
      '英雄何ぞ青龍の手を要らん、',
      '所向に痕なし、皆靡く。'
    ]),
    attributionZh: '樂五齋詩稿',
    attributionEn: 'Verses of Le Wu Zhai · 0902',
    attributionJa: '楽五斎詩稿・0902',
    badgeDir: MEMORIAL_SEAL_BADGE_PUBLIC_DIR,
    badgeAsset: MEMORIAL_SEAL_DEFAULT_BADGE_FILE,
    toneTag: 'smallness-vastness',
    enabled: true
  }),
  Object.freeze({
    catalogId: 'MS-04',
    id: MEMORIAL_SEAL_ENTRY_HUNDRED_FOOT_POLE,
    sealSceneId: MEMORIAL_SEAL_SCENE_MUSTARD_SEED,
    scoreThreshold: PRACTICE_SCORE_21_THRESHOLD,
    poemZh: Object.freeze([
      '百尺竿頭不動人，',
      '雖然得入未為真；',
      '百尺竿頭須進步，',
      '十方世界現全身。'
    ]),
    poemEn: Object.freeze([
      'At the hundred-foot pole, you do not stir;',
      'Though you have entered, it is not yet real.',
      'At the hundred-foot pole, you must take one step forward;',
      'Then the ten directions reveal the whole body.'
    ]),
    poemJa: Object.freeze([
      '百尺竿頭に動かず、',
      '雖入っても未だ真ならず；',
      '百尺竿頭さらに一歩進むべし、',
      '十方世界全身を現す。'
    ]),
    attributionZh: '長沙景岑禪師',
    attributionEn: 'Chan Master Jingcen of Changsha · Song China',
    attributionJa: '長沙景岑禅師・宋',
    badgeDir: MEMORIAL_SEAL_BADGE_PUBLIC_DIR,
    badgeAsset: MEMORIAL_SEAL_DEFAULT_BADGE_FILE,
    toneTag: 'imperfection-return',
    enabled: true
  }),
  Object.freeze({
    catalogId: 'MS-05',
    id: MEMORIAL_SEAL_ENTRY_GOOD_SEASON_ON_EARTH,
    sealSceneId: MEMORIAL_SEAL_SCENE_MUSTARD_SEED,
    scoreThreshold: PRACTICE_SCORE_21_THRESHOLD,
    poemZh: Object.freeze([
      '春有百花秋有月，',
      '夏有涼風冬有雪。',
      '若無閒事掛心頭，',
      '便是人間好時節。'
    ]),
    poemEn: Object.freeze([
      'Spring brings a hundred flowers; autumn, the moon;',
      'Summer offers cool breezes; winter, its snow.',
      'If no idle cares cling to the heart,',
      'Then every season is a good season on earth.'
    ]),
    poemJa: Object.freeze([
      '春は百花、秋は月、',
      '夏は涼風、冬は雪。',
      '閑事を心に掛けず、',
      'いつも人間の好時節。'
    ]),
    attributionZh: '無門慧開禪師',
    attributionEn: 'Chan Master Wumen Huikai · Song China',
    attributionJa: '無門慧開禅師・宋',
    badgeDir: MEMORIAL_SEAL_BADGE_PUBLIC_DIR,
    badgeAsset: MEMORIAL_SEAL_DEFAULT_BADGE_FILE,
    toneTag: 'stillness',
    enabled: true
  })
]);

/** @type {readonly MemorialSealEntry[]} */
export const MEMORIAL_SEAL_DIRECTORY = Object.freeze([
  ...MUSTARD_SEED_DIRECTORY_ENTRIES,
  ...CONTEMPLATIVE_ARCHIVE_CATALOG_ENTRIES
]);

/**
 * @param {string | null | undefined} id
 * @returns {MemorialSealEntry | null}
 */
export function getMemorialSealEntry(id) {
  if (typeof id !== 'string' || !id) return null;
  return MEMORIAL_SEAL_DIRECTORY.find((entry) => entry.id === id) ?? null;
}

/**
 * @param {string} sealSceneId
 * @returns {readonly MemorialSealEntry[]}
 */
export function listMemorialSealEntriesForScene(sealSceneId) {
  return MEMORIAL_SEAL_DIRECTORY.filter(
    (entry) => entry.sealSceneId === sealSceneId && entry.enabled
  );
}

/**
 * Enabled standalone Contemplative Archive seals (not mustard-seed multi-case scene).
 * @returns {readonly MemorialSealEntry[]}
 */
export function listEnabledContemplativeArchiveSealEntries() {
  return MEMORIAL_SEAL_DIRECTORY.filter(
    (entry) =>
      entry.sealSceneId !== MEMORIAL_SEAL_SCENE_MUSTARD_SEED && entry.enabled
  );
}

/**
 * @param {MemorialSealEntry} entry
 * @returns {boolean}
 */
export function isContemplativeArchiveSealEntry(entry) {
  return entry.sealSceneId !== MEMORIAL_SEAL_SCENE_MUSTARD_SEED;
}

/**
 * @param {string} proxy
 * @returns {string | null}
 */
export function contemplativeArchiveSealIdFromProxy(proxy) {
  if (
    typeof proxy !== 'string' ||
    !proxy.startsWith(CONTEMPLATIVE_ARCHIVE_SEAL_PROXY_PREFIX)
  ) {
    return null;
  }
  const id = proxy.slice(CONTEMPLATIVE_ARCHIVE_SEAL_PROXY_PREFIX.length);
  const entry = getMemorialSealEntry(id);
  return entry && isContemplativeArchiveSealEntry(entry) ? id : null;
}

/**
 * Lowest score gate among enabled entries in a scene.
 * @param {string} sealSceneId
 * @returns {number | null}
 */
export function memorialSealSceneUnlockThreshold(sealSceneId) {
  const enabled = listMemorialSealEntriesForScene(sealSceneId);
  if (enabled.length === 0) return null;
  return enabled.reduce(
    (min, entry) => Math.min(min, entry.scoreThreshold),
    enabled[0].scoreThreshold
  );
}

/**
 * First enabled entry in directory order that meets score and is not yet revealed.
 * @param {readonly MemorialSealEntry[]} entries
 * @param {ReadonlySet<string> | readonly string[]} revealedIds
 * @param {number} score
 * @returns {MemorialSealEntry | null}
 */
export function nextUnrevealedMemorialSealEntry(entries, revealedIds, score) {
  const revealed = revealedIds instanceof Set
    ? revealedIds
    : new Set(revealedIds);
  return (
    entries.find(
      (entry) =>
        entry.enabled &&
        score >= entry.scoreThreshold &&
        !revealed.has(entry.id)
    ) ?? null
  );
}

/**
 * Map directory entry → mustard-seed card verse case shape.
 * @param {MemorialSealEntry} entry
 */
export function memorialSealEntryToVerseCase(entry) {
  return {
    id: entry.id,
    poemZh: entry.poemZh ?? [],
    poemJa: entry.poemJa ?? [],
    poemEn: entry.poemEn,
    attributionZh: entry.attributionZh,
    attributionEn: entry.attributionEn,
    attributionJa: entry.attributionJa ?? ''
  };
}

/**
 * @param {MemorialSealEntry} entry
 * @returns {string}
 */
export function memorialSealBadgeSrcForEntry(entry) {
  const dir = entry.badgeDir || MEMORIAL_SEAL_BADGE_PUBLIC_DIR;
  const file = entry.badgeAsset || MEMORIAL_SEAL_DEFAULT_BADGE_FILE;
  return `${dir}/${file}`;
}

/**
 * @param {string} [locale]
 * @returns {boolean}
 */
export function memorialSealLocaleIsJapanese(locale) {
  return (
    String(locale ?? '')
      .toLowerCase()
      .split(/[-_]/)[0] === 'ja'
  );
}

/**
 * Without a locale (or for en / zh) the line stays as before: Chinese · English.
 * For ja / ja-* the Japanese attribution is used when the entry has one.
 * @param {MemorialSealEntry} entry
 * @param {string} [locale]
 * @returns {string}
 */
export function formatMemorialSealAttribution(entry, locale) {
  const zh = entry.attributionZh?.trim();
  const en = entry.attributionEn?.trim();
  const ja = entry.attributionJa?.trim();
  if (locale !== undefined && memorialSealLocaleIsJapanese(locale) && ja) {
    return ja;
  }
  if (zh && en) return `${zh} · ${en}`;
  return en || zh || '';
}
