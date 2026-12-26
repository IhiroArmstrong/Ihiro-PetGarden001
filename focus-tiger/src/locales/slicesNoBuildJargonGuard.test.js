/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const slicesDir = join(dirname(fileURLToPath(import.meta.url)), 'slices');

/** Developer jargon that must not appear in user-visible slice copy. */
const JARGON = [/this build/i, /此构建/, /このビルド/, /this server/i];

/**
 * Owned by the queued bundle fix/error-copy-replace-build-and-server-jargon.
 * This branch must not edit it; the remaining English "this server" line lives there.
 */
const OFF_LIMITS_SLICES = new Set([
  'leave-trace-submit-reasons.json',
  'gentle-offline-error-copy.json',
  'custom-ritual-circle-bridge.json',
  'growth-goal-add-feedback.json'
]);

function sliceFiles() {
  return readdirSync(slicesDir)
    .filter((name) => name.endsWith('.json'))
    .sort();
}

function readSlice(name) {
  return JSON.parse(readFileSync(join(slicesDir, name), 'utf8'));
}

function jargonHits(value, path, hits) {
  if (typeof value === 'string') {
    for (const re of JARGON) {
      if (re.test(value)) hits.push(`${path}: ${value}`);
    }
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      jargonHits(child, path ? `${path}.${key}` : key, hits);
    }
  }
}

test('custom ritual share unconfigured copy uses gentle product wording', () => {
  const slice = readSlice('custom-rituals-library.json');
  for (const key of [
    'CUSTOM_RITUALS_SHARE_ERR_UNCONFIGURED',
    'CUSTOM_RITUALS_SHARE_RECEIVE_ERR_UNCONFIGURED'
  ]) {
    assert.equal(
      slice.en[key],
      'Sharing is not available in this version of Samatia yet.'
    );
    assert.equal(slice.zh[key], '当前版本尚未开放分享。');
    assert.match(slice.ja[key], /この版|このバージョン/);
    for (const lang of ['en', 'zh', 'ja']) {
      for (const re of JARGON) {
        assert.equal(re.test(slice[lang][key]), false, `${lang}.${key}`);
      }
    }
  }
});

test('locale slices do not reintroduce build or server jargon', () => {
  const hits = [];
  for (const name of sliceFiles()) {
    if (OFF_LIMITS_SLICES.has(name)) continue;
    jargonHits(readSlice(name), name, hits);
  }
  assert.deepEqual(hits, []);
});
