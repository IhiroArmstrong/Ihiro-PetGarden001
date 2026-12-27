/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  KEEPSAKE_ARTIFACT_CATALOG,
  KEEPSAKE_ARTIFACT_IMAGE_FILTER,
  KEEPSAKE_SERIES_TRACKS,
  PRACTICE_IMPRINT_KEEPSAKE_SLOTS,
  getKeepsakeArtifactById,
  getPracticeImprintKeepsakeSlot,
  keepsakeContinuationCount,
  keepsakeSeriesScore,
  listKeepsakeContinuation,
  listSanctuaryKeepsakeContinuation as listSanctuaryDirect,
  listTipKeepsakeContinuation as listTipDirect
} from './keepsakeArtifactSeries.js';
import {
  SANCTUARY_BADGE_CATALOG,
  SANCTUARY_BADGE_MAX,
  computeSanctuaryBadgeTargetCount,
  mergeSanctuaryBadgeAwards,
  listSanctuaryKeepsakeContinuation
} from './sanctuaryBadges.js';
import {
  computePracticeScore,
  listTipKeepsakeContinuation
} from './practiceBadgeAward.js';
import {
  TIP_KINDNESS_BADGE_MAX,
  computeFreePracticeBadgeTargetCount,
  computeTipBadgeTargetCount
} from './tipKindnessBadges.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const repoTop = execFileSync('git', ['-C', here, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const ASSET_DIR_REL = 'focus-tiger/public/ui/support/keepsake-artifacts';

function assetBytes(file) {
  const disk = join(root, 'public', 'ui', 'support', 'keepsake-artifacts', file);
  if (existsSync(disk)) return readFileSync(disk);
  // public/ui is sparse-excluded in lightweight worktrees: read the blob from git.
  return execFileSync('git', ['-C', repoTop, 'show', `HEAD:${ASSET_DIR_REL}/${file}`], {
    maxBuffer: 16 * 1024 * 1024
  });
}

function repoAssetNames() {
  const disk = join(root, 'public', 'ui', 'support', 'keepsake-artifacts');
  if (existsSync(disk)) return readdirSync(disk).filter((n) => n.endsWith('.png')).sort();
  return execFileSync('git', ['-C', repoTop, 'ls-tree', '--name-only', `HEAD:${ASSET_DIR_REL}`], {
    encoding: 'utf8'
  })
    .split('\n')
    .map((s) => s.trim().split('/').pop())
    .filter((s) => s.endsWith('.png'))
    .sort();
}

describe('keepsake artifact series (#27)', () => {
  it('catalog lists all 45 staged artifacts, unique and matching the repo exactly', () => {
    assert.equal(KEEPSAKE_ARTIFACT_CATALOG.length, 45);
    const files = KEEPSAKE_ARTIFACT_CATALOG.map((a) => a.file);
    const ids = KEEPSAKE_ARTIFACT_CATALOG.map((a) => a.id);
    assert.equal(new Set(files).size, 45);
    assert.equal(new Set(ids).size, 45);
    assert.deepEqual([...files].sort(), repoAssetNames());
    KEEPSAKE_ARTIFACT_CATALOG.forEach((a, i) => {
      assert.equal(a.index, i + 1);
      assert.match(a.file, new RegExp(`^keepsake-artifact-${String(i + 1).padStart(2, '0')}-\\d{4}\\.png$`));
      assert.equal(a.src, `/ui/support/keepsake-artifacts/${a.file}`);
      assert.equal(a.filter, 'none');
      assert.equal(getKeepsakeArtifactById(a.id), a);
    });
    assert.equal(KEEPSAKE_ARTIFACT_IMAGE_FILTER, 'none');
    assert.equal(getKeepsakeArtifactById('nope'), null);
  });

  it('every catalog asset exists and is a PNG', () => {
    for (const a of KEEPSAKE_ARTIFACT_CATALOG) {
      const buf = assetBytes(a.file);
      assert.ok(buf.length > 1000, a.file);
      assert.equal(buf.subarray(1, 4).toString('ascii'), 'PNG', a.file);
    }
  });

  it('reserves three distinct imprint slots (600 / 3000 / 10800) outside both continuation pools', () => {
    assert.deepEqual(
      PRACTICE_IMPRINT_KEEPSAKE_SLOTS.map((s) => [s.minutes, s.catalogId, s.artifactIndex]),
      [
        [600, 'imprint-minutes-600', 43],
        [3000, 'imprint-minutes-3000', 44],
        [10800, 'imprint-minutes-10800', 45]
      ]
    );
    const reserved = new Set(PRACTICE_IMPRINT_KEEPSAKE_SLOTS.map((s) => s.artifactId));
    assert.equal(reserved.size, 3);
    for (const s of PRACTICE_IMPRINT_KEEPSAKE_SLOTS) {
      assert.equal(s.filter, 'none');
      assert.ok(assetBytes(s.file).length > 1000);
      assert.equal(getPracticeImprintKeepsakeSlot(s.minutes), s);
    }
    assert.equal(getPracticeImprintKeepsakeSlot(601), null);
    assert.equal(getPracticeImprintKeepsakeSlot(NaN), null);
    const sanctuaryPool = KEEPSAKE_ARTIFACT_CATALOG.slice(0, 21).map((a) => a.id);
    const tipPool = KEEPSAKE_ARTIFACT_CATALOG.slice(21, 42).map((a) => a.id);
    for (const id of [...sanctuaryPool, ...tipPool]) assert.equal(reserved.has(id), false);
    assert.equal(sanctuaryPool.filter((id) => tipPool.includes(id)).length, 0);
    assert.equal(sanctuaryPool.length + tipPool.length + reserved.size, 45);
  });

  it('existing ceilings: sanctuary reaches 17 at score 42; tip reaches 9 at score 18 / 24', () => {
    assert.equal(SANCTUARY_BADGE_MAX, 17);
    assert.equal(SANCTUARY_BADGE_CATALOG.length, 17);
    assert.equal(computeSanctuaryBadgeTargetCount({ practiceDayCount: 42, lifetimeMinutes: 0 }), 17);
    assert.equal(computeSanctuaryBadgeTargetCount({ practiceDayCount: 41, lifetimeMinutes: 0 }), 16);
    assert.equal(TIP_KINDNESS_BADGE_MAX, 9);
    assert.equal(computeTipBadgeTargetCount({ practiceDayCount: 18, lifetimeMinutes: 0 }), 9);
    assert.equal(computeFreePracticeBadgeTargetCount({ practiceDayCount: 24, lifetimeMinutes: 0 }), 9);
    assert.equal(KEEPSAKE_SERIES_TRACKS.sanctuary.ceilingScore, 42);
    assert.equal(KEEPSAKE_SERIES_TRACKS.tipPaid.ceilingScore, 18);
    assert.equal(KEEPSAKE_SERIES_TRACKS.tipFree.ceilingScore, 24);
  });

  it('awards nothing new at or below each ceiling', () => {
    for (const score of [0, 10, 41, 42]) {
      assert.equal(keepsakeContinuationCount('sanctuary', score), 0, `sanctuary ${score}`);
    }
    for (const score of [0, 17, 18]) assert.equal(keepsakeContinuationCount('tipPaid', score), 0);
    for (const score of [0, 23, 24]) assert.equal(keepsakeContinuationCount('tipFree', score), 0);
    assert.equal(listSanctuaryKeepsakeContinuation({ practiceDayCount: 42 }).count, 0);
  });

  it('continues past the sanctuary ceiling (score 42) one keepsake per 3 score, no duplicates', () => {
    assert.equal(keepsakeContinuationCount('sanctuary', 44), 0);
    assert.equal(keepsakeContinuationCount('sanctuary', 45), 1);
    assert.equal(keepsakeContinuationCount('sanctuary', 48), 2);
    const seen = [];
    let prev = 0;
    for (let score = 42; score <= 42 + 3 * 21 + 30; score += 1) {
      const out = listSanctuaryKeepsakeContinuation({ practiceDayCount: score });
      assert.ok(out.count >= prev);
      assert.ok(out.count - prev <= 1);
      prev = out.count;
      for (const id of out.ids) if (!seen.includes(id)) seen.push(id);
    }
    assert.equal(seen.length, 21);
    assert.equal(new Set(seen).size, 21);
    assert.deepEqual(seen, KEEPSAKE_ARTIFACT_CATALOG.slice(0, 21).map((a) => a.id));
    assert.equal(listSanctuaryKeepsakeContinuation({ practiceDayCount: 1000 }).exhausted, true);
  });

  it('continues past the tip ceilings (score 18 paid / 24 free) on the separate 22–42 pool', () => {
    assert.equal(keepsakeContinuationCount('tipPaid', 21), 1);
    assert.equal(keepsakeContinuationCount('tipFree', 27), 1);
    assert.equal(keepsakeContinuationCount('tipFree', 26), 0);
    const paid = listTipKeepsakeContinuation({ practiceDayCount: 21 }, { mode: 'paid' });
    assert.deepEqual(paid.ids, ['keepsake-artifact-22']);
    const free = listTipKeepsakeContinuation({ practiceDayCount: 30 }, { mode: 'free' });
    assert.deepEqual(free.ids, ['keepsake-artifact-22', 'keepsake-artifact-23']);
    const full = listTipKeepsakeContinuation({ practiceDayCount: 18 + 3 * 21 });
    assert.equal(full.count, 21);
    assert.equal(full.ids[20], 'keepsake-artifact-42');
    assert.equal(full.exhausted, true);
    const sanctuaryIds = listSanctuaryKeepsakeContinuation({ practiceDayCount: 500 }).ids;
    assert.equal(full.ids.filter((id) => sanctuaryIds.includes(id)).length, 0);
  });

  it('score mirrors computePracticeScore and uses eligible minutes when present', () => {
    const cases = [
      { practiceDayCount: 3, lifetimeMinutes: 125 },
      { practiceDayCount: 10, lifetimeMinutes: 5000, scoreEligibleLifetimeMinutes: 600 },
      { practiceDayCount: 0, lifetimeMinutes: 59 }
    ];
    for (const c of cases) assert.equal(keepsakeSeriesScore(c), computePracticeScore(c));
  });

  it('never throws and awards nothing for huge, NaN, negative or malformed input', () => {
    for (const bad of [undefined, null, 'x', 7, {}, { practiceDayCount: NaN }, { practiceDayCount: -5, lifetimeMinutes: -100 }, { lifetimeMinutes: Infinity }, { lifetimeMinutes: 'abc' }]) {
      const s = listSanctuaryKeepsakeContinuation(bad);
      assert.equal(s.count, 0);
      assert.deepEqual(s.ids, []);
      assert.equal(listTipKeepsakeContinuation(bad).count, 0);
    }
    const huge = listSanctuaryKeepsakeContinuation({ practiceDayCount: 1e12, lifetimeMinutes: 1e15 });
    assert.equal(huge.count, 21);
    assert.equal(listTipKeepsakeContinuation({ practiceDayCount: Number.MAX_VALUE }).count, 21);
    assert.equal(keepsakeContinuationCount('sanctuary', Infinity), 0);
    assert.equal(keepsakeContinuationCount('unknown-track', 999), 0);
    assert.equal(listKeepsakeContinuation('unknown-track', { practiceDayCount: 999 }).count, 0);
  });

  it('thin hooks re-export the same functions and existing awards stay unchanged', () => {
    assert.equal(listSanctuaryKeepsakeContinuation, listSanctuaryDirect);
    assert.equal(listTipKeepsakeContinuation, listTipDirect);
    const all = mergeSanctuaryBadgeAwards([], 17);
    assert.deepEqual(all.badgeIds, SANCTUARY_BADGE_CATALOG.map((b) => b.id));
    const beyond = mergeSanctuaryBadgeAwards(all.badgeIds, 99);
    assert.equal(beyond.badgeIds.length, 17);
    assert.deepEqual(beyond.newlyAddedIds, []);
    for (const id of beyond.badgeIds) assert.doesNotMatch(id, /^keepsake-artifact-/);
  });

  it('trilingual copy uses Keepsake wording with no religious terms in EN', () => {
    const slice = JSON.parse(
      readFileSync(join(here, '..', 'locales', 'slices', 'keepsake-artifact-series.json'), 'utf8')
    );
    for (const v of Object.values(slice.en)) assert.match(v, /Keepsakes?/);
    for (const v of Object.values(slice.en)) {
      assert.doesNotMatch(v, /\b(zen|buddh\w*|sacred|spiritual|temple|pray\w*|meditat\w*|sanctuary|dharma|karma|sutra|monk)\b/i);
      assert.doesNotMatch(v, /\bbadges?\b/i);
    }
    for (const v of Object.values(slice.zh)) assert.match(v, /同行珍藏|成长珍藏/);
    for (const v of Object.values(slice.ja)) {
      assert.match(v, /記念の品/);
      assert.match(v, /[\u3040-\u30ff\u4e00-\u9fff]/);
    }
    assert.deepEqual(Object.keys(slice.en).sort(), Object.keys(slice.zh).sort());
    assert.deepEqual(Object.keys(slice.en).sort(), Object.keys(slice.ja).sort());
  });
});
