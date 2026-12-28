/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PORCELAIN_COLLECTION_OBJECTS } from './porcelainCollectionCatalog.js';
import { SANCTUARY_BADGE_CATALOG } from './sanctuaryBadges.js';
import { TIP_KINDNESS_BADGE_CATALOG } from './tipKindnessBadges.js';
import { PRACTICE_IMPRINT_CATALOG_IDS } from './practiceImprint.js';
import {
  QUIET_ROOM_EARNED_FOCUS_COINS_KEY,
  QUIET_ROOM_EARNED_IMPRINT_KEY,
  QUIET_ROOM_EARNED_SANCTUARY_KEY,
  QUIET_ROOM_EARNED_TIP_JAR_KEY,
  listEarnedKeepsakeTokens,
  listQuietRoomEarnedDeskArtifactIds,
  mapEarnedKeepsakesToDeskArtifacts
} from './quietRoomEarnedKeepsakes.js';

const CATALOG = PORCELAIN_COLLECTION_OBJECTS.map((item) => item.id);

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const calls = { writes: 0 };
  return {
    calls,
    map,
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      calls.writes += 1;
      map.set(key, String(value));
    },
    removeItem(key) {
      calls.writes += 1;
      map.delete(key);
    }
  };
}

describe('quietRoomEarnedKeepsakes (read-only earned → desk mapping)', () => {
  it('returns [] for a new user with no storage, empty storage or no earned keepsakes', () => {
    assert.deepEqual(listQuietRoomEarnedDeskArtifactIds(null), []);
    assert.deepEqual(listQuietRoomEarnedDeskArtifactIds(memoryStorage()), []);
    assert.deepEqual(
      listQuietRoomEarnedDeskArtifactIds(
        memoryStorage({
          [QUIET_ROOM_EARNED_FOCUS_COINS_KEY]: JSON.stringify({ ownedIds: [] }),
          [QUIET_ROOM_EARNED_SANCTUARY_KEY]: JSON.stringify({ badgeIds: [] })
        })
      ),
      []
    );
  });

  it('maps a bonded Yin\'s Collections curio onto the first placeable desk keepsake', () => {
    const storage = memoryStorage({
      [QUIET_ROOM_EARNED_FOCUS_COINS_KEY]: JSON.stringify({
        ownedIds: ['collection.porcelain.qing-vase']
      })
    });
    assert.deepEqual(listQuietRoomEarnedDeskArtifactIds(storage), [CATALOG[0]]);
  });

  it('ignores companion titles and the wave gesture as desk keepsakes', () => {
    const storage = memoryStorage({
      [QUIET_ROOM_EARNED_FOCUS_COINS_KEY]: JSON.stringify({
        ownedIds: ['title.sits-with-yin', 'title.returned-gently', 'title.long-sitter', 'gesture.wave-hello']
      })
    });
    assert.deepEqual(listQuietRoomEarnedDeskArtifactIds(storage), []);
  });

  it('counts Sanctuary badges, kindness badges and practice imprints across sources, deduplicated', () => {
    const storage = memoryStorage({
      [QUIET_ROOM_EARNED_SANCTUARY_KEY]: JSON.stringify({
        badgeIds: [SANCTUARY_BADGE_CATALOG[0].id, SANCTUARY_BADGE_CATALOG[1].id, SANCTUARY_BADGE_CATALOG[0].id]
      }),
      [QUIET_ROOM_EARNED_TIP_JAR_KEY]: JSON.stringify({ badgeIds: [TIP_KINDNESS_BADGE_CATALOG[0].id] }),
      [QUIET_ROOM_EARNED_IMPRINT_KEY]: JSON.stringify({ awardedIds: [PRACTICE_IMPRINT_CATALOG_IDS[0]] })
    });
    const tokens = listEarnedKeepsakeTokens(storage);
    assert.equal(tokens.length, 4);
    assert.deepEqual(listQuietRoomEarnedDeskArtifactIds(storage), CATALOG.slice(0, 4));
  });

  it('keeps earned ids that already are porcelain catalog ids', () => {
    const storage = memoryStorage({
      [QUIET_ROOM_EARNED_FOCUS_COINS_KEY]: JSON.stringify({ ownedIds: [CATALOG[5]] })
    });
    assert.deepEqual(listQuietRoomEarnedDeskArtifactIds(storage), [CATALOG[5]]);
  });

  it('filters unknown, malformed and out-of-bounds ids and survives corrupt JSON', () => {
    const storage = memoryStorage({
      [QUIET_ROOM_EARNED_FOCUS_COINS_KEY]: '{not json',
      [QUIET_ROOM_EARNED_SANCTUARY_KEY]: JSON.stringify({
        badgeIds: ['nope', 42, null, {}, 'porcelain.unknown.0000', SANCTUARY_BADGE_CATALOG[2].id]
      }),
      [QUIET_ROOM_EARNED_TIP_JAR_KEY]: JSON.stringify(['array-root']),
      [QUIET_ROOM_EARNED_IMPRINT_KEY]: JSON.stringify({ awardedIds: 'imprint-minutes-600' })
    });
    assert.deepEqual(listQuietRoomEarnedDeskArtifactIds(storage), [CATALOG[0]]);
    assert.deepEqual(mapEarnedKeepsakesToDeskArtifacts(null), []);
    assert.deepEqual(mapEarnedKeepsakesToDeskArtifacts('x'), []);
    assert.deepEqual(mapEarnedKeepsakesToDeskArtifacts([1, {}, '', 'unknown']), []);
    assert.deepEqual(mapEarnedKeepsakesToDeskArtifacts({ weird: true }), []);
  });

  it('caps the mapped list at the desk catalog size and returns catalog order', () => {
    const recognized = [
      ...SANCTUARY_BADGE_CATALOG.map((b) => 'sanctuary:' + b.id),
      ...TIP_KINDNESS_BADGE_CATALOG.map((b) => 'tip:' + b.id),
      ...PRACTICE_IMPRINT_CATALOG_IDS.map((id) => 'imprint:' + id)
    ];
    const mapped = mapEarnedKeepsakesToDeskArtifacts([...recognized, ...recognized, CATALOG[3]]);
    assert.equal(mapped.length, Math.min(CATALOG.length, new Set(recognized).size + 1));
    const all = mapEarnedKeepsakesToDeskArtifacts([...CATALOG, ...recognized]);
    assert.equal(all.length, CATALOG.length);
    assert.deepEqual(all, CATALOG);
  });

  it('never writes storage and tolerates a throwing storage', () => {
    const storage = memoryStorage({
      [QUIET_ROOM_EARNED_TIP_JAR_KEY]: JSON.stringify({ badgeIds: [TIP_KINDNESS_BADGE_CATALOG[1].id] })
    });
    listQuietRoomEarnedDeskArtifactIds(storage);
    assert.equal(storage.calls.writes, 0);
    const throwing = {
      getItem() {
        throw new Error('SecurityError');
      }
    };
    assert.deepEqual(listQuietRoomEarnedDeskArtifactIds(throwing), []);
  });
});
