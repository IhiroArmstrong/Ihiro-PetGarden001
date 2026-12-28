/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Quiet Room desk ornaments — real earned keepsakes provider (read-only).
 *
 * #2811 left the homepage mount with an empty owned list because nothing
 * recorded "bonded desk keepsakes". This helper reads the keepsakes the user
 * has genuinely earned or bonded from the existing product records and maps
 * them onto placeable ids of the desk catalog (porcelainCollectionCatalog):
 *
 *   - Yin's Collections curios bonded with Focus Coins
 *     (`focus-tiger.focus-coins.v1` → ownedIds, physical curios only;
 *     companion titles and the wave gesture are not desk objects)
 *   - Sanctuary prestige badges (`focus-tiger.sanctuary-entitlement.v1` → badgeIds)
 *   - Tea / free kindness badges (`focus-tiger.tip-jar.v1` → badgeIds)
 *   - Practice imprint tiers (`focus-tiger.practice-imprint.v1` → awardedIds)
 *
 * The desk catalog has no per-piece ownership ledger, so each distinct earned
 * keepsake unlocks one placeable porcelain keepsake in catalog order (capped at
 * the catalog size). An earned id that already is a porcelain catalog id is
 * kept as-is. A new user with 0 earned keepsakes gets [] so #2811 keeps the
 * empty slots and the toggle hidden.
 *
 * Pure read-only: only Storage#getItem is used, no new storage keys, never
 * throws. Missing storage, empty records or corrupt JSON yield [].
 */

import { PORCELAIN_COLLECTION_OBJECTS } from './porcelainCollectionCatalog.js';
import { SANCTUARY_BADGE_CATALOG } from './sanctuaryBadges.js';
import { TIP_KINDNESS_BADGE_CATALOG } from './tipKindnessBadges.js';
import { PRACTICE_IMPRINT_CATALOG_IDS } from './practiceImprint.js';

export const QUIET_ROOM_EARNED_FOCUS_COINS_KEY = 'focus-tiger.focus-coins.v1';
export const QUIET_ROOM_EARNED_SANCTUARY_KEY = 'focus-tiger.sanctuary-entitlement.v1';
export const QUIET_ROOM_EARNED_TIP_JAR_KEY = 'focus-tiger.tip-jar.v1';
export const QUIET_ROOM_EARNED_IMPRINT_KEY = 'focus-tiger.practice-imprint.v1';

/** Storage keys read (never written) by the earned keepsakes provider. */
export const QUIET_ROOM_EARNED_STORAGE_KEYS = Object.freeze([
  QUIET_ROOM_EARNED_FOCUS_COINS_KEY,
  QUIET_ROOM_EARNED_SANCTUARY_KEY,
  QUIET_ROOM_EARNED_TIP_JAR_KEY,
  QUIET_ROOM_EARNED_IMPRINT_KEY
]);

/**
 * Physical Yin's Collections curios that can sit on a desk.
 * Companion titles (title.*) and the wave gesture are excluded.
 */
export const QUIET_ROOM_BONDED_CURIO_IDS = Object.freeze([
  'space.incense-tint-warm',
  'space.lotus-dew',
  'space.sumeru-cushion',
  'yin-accent.wood-beads',
  'yin-accent.folded-cloak',
  'badge.rare.quiet-pebble',
  'bundle.sumeru-seat',
  'collection.porcelain.qing-vase',
  'collection.bronze.ritual-vessel'
]);

const PLACEABLE_IDS = Object.freeze(PORCELAIN_COLLECTION_OBJECTS.map((item) => item.id));
const PLACEABLE_SET = new Set(PLACEABLE_IDS);
const CURIO_SET = new Set(QUIET_ROOM_BONDED_CURIO_IDS);
const SANCTUARY_SET = new Set(SANCTUARY_BADGE_CATALOG.map((b) => b.id));
const TIP_SET = new Set(TIP_KINDNESS_BADGE_CATALOG.map((b) => b.id));
const IMPRINT_SET = new Set(PRACTICE_IMPRINT_CATALOG_IDS);

function isKnownEarnedToken(token) {
  const sep = token.indexOf(':');
  if (sep <= 0) return false;
  const prefix = token.slice(0, sep);
  const id = token.slice(sep + 1);
  if (prefix === 'curio') return CURIO_SET.has(id);
  if (prefix === 'sanctuary') return SANCTUARY_SET.has(id);
  if (prefix === 'tip') return TIP_SET.has(id);
  if (prefix === 'imprint') return IMPRINT_SET.has(id);
  return false;
}

function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function readJson(storage, key) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    const raw = storage.getItem(key);
    if (typeof raw !== 'string' || !raw.trim()) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function stringList(value) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const entry of value) {
    if (typeof entry !== 'string') continue;
    const id = entry.trim();
    if (id) out.push(id);
  }
  return out;
}

/**
 * Distinct keepsakes the user has genuinely earned or bonded, as
 * `source:id` tokens (direct porcelain catalog ids are returned bare).
 *
 * @param {Storage | null | undefined} [storage]
 * @returns {string[]}
 */
export function listEarnedKeepsakeTokens(storage) {
  const store = storage === undefined ? defaultStorage() : storage;
  const tokens = new Set();
  const direct = new Set();
  if (!store) return [];

  const add = (prefix, ids, known) => {
    for (const id of ids) {
      if (PLACEABLE_SET.has(id)) {
        direct.add(id);
        continue;
      }
      if (known.has(id)) tokens.add(prefix + ':' + id);
    }
  };

  try {
    const coins = readJson(store, QUIET_ROOM_EARNED_FOCUS_COINS_KEY);
    if (coins) add('curio', stringList(coins.ownedIds), CURIO_SET);
  } catch {
    // ignore this source
  }
  try {
    const sanctuary = readJson(store, QUIET_ROOM_EARNED_SANCTUARY_KEY);
    if (sanctuary) add('sanctuary', stringList(sanctuary.badgeIds), SANCTUARY_SET);
  } catch {
    // ignore this source
  }
  try {
    const tip = readJson(store, QUIET_ROOM_EARNED_TIP_JAR_KEY);
    if (tip) add('tip', stringList(tip.badgeIds), TIP_SET);
  } catch {
    // ignore this source
  }
  try {
    const imprint = readJson(store, QUIET_ROOM_EARNED_IMPRINT_KEY);
    if (imprint) add('imprint', stringList(imprint.awardedIds), IMPRINT_SET);
  } catch {
    // ignore this source
  }

  return [...direct, ...tokens];
}

/**
 * Map earned tokens onto placeable desk catalog ids.
 * Unknown / malformed ids are dropped; output is deduplicated and catalog ordered.
 *
 * @param {unknown} earned
 * @returns {string[]}
 */
export function mapEarnedKeepsakesToDeskArtifacts(earned) {
  let list = [];
  try {
    if (earned instanceof Set) list = [...earned];
    else if (Array.isArray(earned)) list = earned;
    else if (earned && typeof earned[Symbol.iterator] === 'function' && typeof earned !== 'string') {
      list = [...earned];
    }
  } catch {
    return [];
  }
  const direct = new Set();
  const others = new Set();
  for (const entry of list) {
    if (typeof entry !== 'string') continue;
    const id = entry.trim();
    if (!id) continue;
    if (PLACEABLE_SET.has(id)) direct.add(id);
    else others.add(id);
  }
  for (const token of [...others]) {
    if (!isKnownEarnedToken(token)) others.delete(token);
  }
  const target = Math.min(PLACEABLE_IDS.length, direct.size + others.size);
  const chosen = new Set(direct);
  for (const id of PLACEABLE_IDS) {
    if (chosen.size >= target) break;
    chosen.add(id);
  }
  return PLACEABLE_IDS.filter((id) => chosen.has(id));
}

/**
 * Placeable Quiet Room desk keepsake ids unlocked by the user's real earned
 * keepsakes. 0 earned → [].
 *
 * @param {Storage | null | undefined} [storage]
 * @returns {string[]}
 */
export function listQuietRoomEarnedDeskArtifactIds(storage) {
  try {
    return mapEarnedKeepsakesToDeskArtifacts(listEarnedKeepsakeTokens(storage));
  } catch {
    return [];
  }
}
