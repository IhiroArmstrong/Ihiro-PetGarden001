/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CONTEMPLATIVE_ARCHIVE_CATALOG_ENTRIES
} from './memorialSealCatalogCa.js';
import { PRACTICE_SCORE_21_THRESHOLD } from './MILESTONE_CATALOG.js';
import {
  MEMORIAL_SEAL_DIRECTORY,
  MEMORIAL_SEAL_SCENE_MUSTARD_SEED,
  getMemorialSealEntry,
  listEnabledContemplativeArchiveSealEntries,
  listMemorialSealEntriesForScene,
  memorialSealSceneUnlockThreshold
} from './memorialSealDirectory.js';

describe('memorialSealDirectory', () => {
  it('mustard-seed scene has five enabled entries at catalog score threshold', () => {
    const scene = listMemorialSealEntriesForScene(MEMORIAL_SEAL_SCENE_MUSTARD_SEED);
    assert.equal(scene.length, 5);
    assert.ok(
      scene.every((entry) => entry.scoreThreshold === PRACTICE_SCORE_21_THRESHOLD)
    );
    assert.equal(
      memorialSealSceneUnlockThreshold(MEMORIAL_SEAL_SCENE_MUSTARD_SEED),
      PRACTICE_SCORE_21_THRESHOLD
    );
  });

  it('catalog has twelve CA candidates plus five mustard cases', () => {
    assert.equal(CONTEMPLATIVE_ARCHIVE_CATALOG_ENTRIES.length, 12);
    assert.equal(MEMORIAL_SEAL_DIRECTORY.length, 17);
  });

  it('MS-04 hundred-foot pole keeps Jingcen verse in traditional Chinese', () => {
    const entry = getMemorialSealEntry('hundred-foot-pole');
    assert.equal(entry?.catalogId, 'MS-04');
    assert.deepEqual(entry?.poemZh, [
      '百尺竿頭不動人，',
      '雖然得入未為真；',
      '百尺竿頭須進步，',
      '十方世界現全身。'
    ]);
    assert.equal(entry?.attributionZh, '長沙景岑禪師');
    assert.match(entry?.poemEn?.[0] ?? '', /hundred-foot pole/i);
  });

  it('MS-05 good season on earth keeps Wumen Huikai verse in traditional Chinese', () => {
    const entry = getMemorialSealEntry('good-season-on-earth');
    assert.equal(entry?.catalogId, 'MS-05');
    assert.deepEqual(entry?.poemZh, [
      '春有百花秋有月，',
      '夏有涼風冬有雪。',
      '若無閒事掛心頭，',
      '便是人間好時節。'
    ]);
    assert.equal(entry?.attributionZh, '無門慧開禪師');
    assert.match(entry?.poemEn?.[3] ?? '', /good season on earth/i);
  });

  it('all twelve CA entries are enabled in the archive catalog', () => {
    const enabled = listEnabledContemplativeArchiveSealEntries();
    assert.equal(enabled.length, 12);
    assert.equal(enabled[0].id, 'ca-01-old-pond');
    assert.equal(enabled[0].scoreThreshold, 30);
    assert.ok(enabled.every((entry) => entry.enabled));
    const oldPond = getMemorialSealEntry('ca-01-old-pond');
    assert.ok(oldPond?.poemJa?.[0]?.includes('古池'));
  });

  it('CA-02 cherry blossoms keeps excerpt threshold and expanded copy', () => {
    const cherry = getMemorialSealEntry('ca-02-cherry-blossoms');
    assert.equal(cherry?.enabled, true);
    assert.equal(cherry?.scoreThreshold, 60);
    assert.ok(cherry?.poemEnExpanded?.length);
    assert.ok(cherry?.poemJa?.length);
  });

  it('CA-02 through CA-12 expose poemJa for Japanese primary copy', () => {
    const ids = [
      'ca-02-cherry-blossoms',
      'ca-03-morning-field',
      'ca-04-empty-room',
      'ca-05-bird-has-flown',
      'ca-06-spring-water',
      'ca-07-distant-mountain',
      'ca-08-moonlight',
      'ca-09-still-tree',
      'ca-10-sound-after-bell',
      'ca-11-falling-leaf',
      'ca-12-cypress-old-lane'
    ];
    for (const id of ids) {
      const entry = getMemorialSealEntry(id);
      assert.ok(entry?.poemJa?.length, id);
    }
  });
});
