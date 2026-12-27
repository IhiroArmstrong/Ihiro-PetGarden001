/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Guard for the pure porcelain keepsake catalog (59 approved assets, #2741).
// Disk checks read public/ui/collection-objects the same way
// collectionObjectsAssets.test.js does; bundle:pack links sparse-excluded
// public/ui from the main repo before running smoke.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  PORCELAIN_COLLECTION_OBJECTS,
  PORCELAIN_COLLECTION_SERIES,
  getPorcelainCollectionObjectById,
  listPorcelainCollectionObjects,
  listPorcelainCollectionObjectsBySeries,
  listPorcelainCollectionSeries
} from './porcelainCollectionCatalog.js';
import { FOCUS_COIN_CATALOG } from './focusCoinsLedger.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, '../../public/ui/collection-objects');
const SLICE = path.resolve(HERE, '../locales/slices/porcelain-collection-catalog.json');

const ORIGINAL_25 = [
  'blue-white-dragon-handle-gui.png',
  'blue-white-scholar-jar.png',
  'blue-white-taotie-ding.png',
  'bronze-gilt-hunting-stem-bowl.png',
  'bronze-gilt-pear-vase.png',
  'celadon-beast-foot-pan.png',
  'celadon-cong-vessel.png',
  'celadon-dragon-handle-he.png',
  'celadon-flared-gu.png',
  'celadon-garlic-mouth-vase.png',
  'cizhou-brown-taotie-ding.png',
  'ge-crackle-beast-gui.png',
  'ge-crackle-jue.png',
  'ge-crackle-lion-basin.png',
  'ge-crackle-three-peak-censer.png',
  'ge-crackle-tripod-ding.png',
  'gold-dragon-ewer.png',
  'jun-glaze-saddled-horse.png',
  'jun-splashed-dagger-axe.png',
  'silver-gilt-beast-box.png',
  'silver-gilt-bird-zun.png',
  'silver-gilt-boshan-mountain-censer.png',
  'silver-gilt-openwork-lotus-censer.png',
  'tixi-style-dragon-handle-gui.png',
  'tixi-style-taotie-gui.png'
];

const EXPECTED_SERIES_COUNTS = {
  'blue-white': 5,
  'blue-white-underglaze-red': 4,
  celadon: 21,
  'jun-kiln-flambe': 2,
  'langyao-red': 3,
  qingbai: 1,
  'red-glaze': 4,
  'tixi-carved': 10,
  'white-porcelain': 4,
  'wucai-polychrome': 5
};

const RELIGIOUS_EN =
  /\b(zen|buddhist|buddhists|buddha|buddhas|monk|monks|temple|temples|prayer|prayers|sutra|sutras|karma|enlightenment|dharma|shrine|shrines|incense|offering|offerings|ritual|rituals|sacred|worship)\b/i;

function readSlice() {
  return JSON.parse(readFileSync(SLICE, 'utf8'));
}

test('catalog lists exactly the 59 approved porcelain files, each once', () => {
  assert.equal(PORCELAIN_COLLECTION_OBJECTS.length, 59);
  const files = PORCELAIN_COLLECTION_OBJECTS.map((item) => item.file);
  assert.equal(new Set(files).size, 59);
  const ids = PORCELAIN_COLLECTION_OBJECTS.map((item) => item.id);
  assert.equal(new Set(ids).size, 59);
  for (const file of ORIGINAL_25) {
    assert.ok(!files.includes(file), 'catalog must not reuse original asset ' + file);
  }
});

test('every catalog PNG exists on disk and matches the 59 new files beside the original 25', () => {
  assert.ok(existsSync(DIR), 'missing ' + DIR);
  const present = readdirSync(DIR).filter((f) => f.toLowerCase().endsWith('.png'));
  for (const item of PORCELAIN_COLLECTION_OBJECTS) {
    assert.ok(present.includes(item.file), 'missing ' + item.file);
  }
  const expectedNew = present.filter((f) => !ORIGINAL_25.includes(f)).sort();
  const catalogFiles = PORCELAIN_COLLECTION_OBJECTS.map((item) => item.file).sort();
  assert.deepEqual(catalogFiles, expectedNew);
  assert.equal(expectedNew.length, 59);
});

test('paths point at /ui/collection-objects/ and display stays original colour', () => {
  for (const item of PORCELAIN_COLLECTION_OBJECTS) {
    assert.ok(item.src.startsWith('/ui/collection-objects/'), item.id);
    assert.equal(item.src, '/ui/collection-objects/' + item.file);
    assert.equal(item.display.originalColor, true, item.id);
    assert.equal(item.display.filter, 'none', item.id);
  }
});

test('ids do not collide with Focus Coins catalog ids or the original 25 asset names', () => {
  const skuIds = new Set(FOCUS_COIN_CATALOG.map((sku) => sku.id));
  for (const sku of FOCUS_COIN_CATALOG) {
    for (const grant of sku.grants) skuIds.add(grant);
  }
  for (const item of PORCELAIN_COLLECTION_OBJECTS) {
    assert.ok(item.id.startsWith('porcelain.'), item.id);
    assert.ok(!skuIds.has(item.id), 'id collides with Focus Coins id ' + item.id);
    assert.ok(!ORIGINAL_25.includes(item.id), item.id);
  }
});

test('series grouping covers all 59 objects with the expected counts', () => {
  const series = listPorcelainCollectionSeries();
  assert.deepEqual(
    Object.fromEntries(series.map((s) => [s.id, s.count])),
    EXPECTED_SERIES_COUNTS
  );
  assert.equal(
    series.reduce((sum, s) => sum + s.count, 0),
    59
  );
  const seriesIds = new Set(PORCELAIN_COLLECTION_SERIES.map((s) => s.id));
  for (const item of PORCELAIN_COLLECTION_OBJECTS) {
    assert.ok(seriesIds.has(item.seriesId), item.id + ' has unknown series ' + item.seriesId);
  }
  for (const s of series) {
    const members = listPorcelainCollectionObjectsBySeries(s.id);
    assert.equal(members.length, s.count, s.id);
    for (const m of members) assert.equal(m.seriesId, s.id);
  }
  assert.deepEqual(listPorcelainCollectionObjectsBySeries('no-such-series'), []);
});

test('lookup helpers return copies and unknown ids return null', () => {
  const listed = listPorcelainCollectionObjects();
  assert.equal(listed.length, 59);
  assert.notEqual(listed[0], PORCELAIN_COLLECTION_OBJECTS[0]);
  listed[0].id = 'mutated';
  listed[0].display.filter = 'grayscale';
  assert.notEqual(PORCELAIN_COLLECTION_OBJECTS[0].id, 'mutated');
  assert.equal(PORCELAIN_COLLECTION_OBJECTS[0].display.filter, 'none');

  const first = PORCELAIN_COLLECTION_OBJECTS[0];
  const found = getPorcelainCollectionObjectById(first.id);
  assert.ok(found);
  assert.equal(found.file, first.file);
  assert.notEqual(found, first);
  assert.equal(getPorcelainCollectionObjectById('porcelain.missing.0000'), null);
  assert.equal(getPorcelainCollectionObjectById(''), null);

  const seriesCopy = listPorcelainCollectionSeries();
  seriesCopy[0].id = 'mutated';
  assert.notEqual(PORCELAIN_COLLECTION_SERIES[0].id, 'mutated');
  assert.ok(Object.isFrozen(PORCELAIN_COLLECTION_OBJECTS));
  assert.ok(Object.isFrozen(PORCELAIN_COLLECTION_SERIES));
});

test('EN / ZH / JA slice names and descriptions are present, non-empty, and free of religious wording', () => {
  const slice = readSlice();
  for (const locale of ['en', 'zh', 'ja']) {
    assert.ok(slice[locale] && typeof slice[locale] === 'object', locale);
  }
  const keys = [];
  for (const s of PORCELAIN_COLLECTION_SERIES) keys.push(s.titleKey, s.descriptionKey);
  for (const item of PORCELAIN_COLLECTION_OBJECTS) keys.push(item.nameKey, item.descriptionKey);
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual(Object.keys(slice.en).sort(), [...keys].sort());

  for (const key of keys) {
    for (const locale of ['en', 'zh', 'ja']) {
      const value = slice[locale][key];
      assert.equal(typeof value, 'string', locale + '.' + key);
      assert.ok(value.trim().length > 0, locale + '.' + key + ' empty');
    }
    assert.ok(!RELIGIOUS_EN.test(slice.en[key]), 'religious wording in en.' + key + ': ' + slice.en[key]);
    assert.ok(!/\b(badge|badges)\b/i.test(slice.en[key]), 'badge wording in en.' + key);
    assert.ok(!/徽章/.test(slice.zh[key]), '徽章 in zh.' + key);
    assert.ok(!/バッジ/.test(slice.ja[key]), 'バッジ in ja.' + key);
    assert.notEqual(slice.ja[key], slice.en[key], 'ja.' + key + ' equals English');
    assert.match(slice.ja[key], /[\u3040-\u30FF\u3400-\u9FFF]/, 'ja.' + key + ' has no Japanese script');
  }

  for (const s of PORCELAIN_COLLECTION_SERIES) {
    assert.match(slice.en[s.descriptionKey], /keepsakes?/i, s.id);
    assert.match(slice.zh[s.descriptionKey], /同行珍藏/, s.id);
    assert.match(slice.ja[s.descriptionKey], /記念の品/, s.id);
  }
});
