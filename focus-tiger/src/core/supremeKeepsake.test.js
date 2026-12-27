/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  SUPREME_KEEPSAKE_ASSETS,
  SUPREME_KEEPSAKE_MIN_MINUTES,
  SUPREME_KEEPSAKE_REQUIRED_STAGE,
  evaluateSupremeKeepsake,
  resolveSupremeKeepsake
} from './supremeKeepsake.js';
import {
  PRACTICE_IMPRINT_STORAGE_KEY,
  evaluateSupremeKeepsake as evaluateFromImprintHook,
  readPracticeImprintState
} from './practiceImprint.js';
import { LOTUS_POND_STORAGE_KEY } from './LotusPondStore.js';
import { GROWTH_JOURNEY_STAGE_FLOOR_KEY } from './growthJourneyStage.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');

function memoryStorage(seed = {}) {
  const map = { ...seed };
  return {
    map,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : null;
    },
    setItem(key, value) {
      map[key] = String(value);
    },
    removeItem(key) {
      delete map[key];
    }
  };
}

describe('supreme keepsake (#26)', () => {
  it('uses 10800 minutes and the integrated stage', () => {
    assert.equal(SUPREME_KEEPSAKE_MIN_MINUTES, 10800);
    assert.equal(SUPREME_KEEPSAKE_REQUIRED_STAGE, 'integrated');
  });

  it('boundary: 10799 + integrated is not earned; 10800 + integrated is earned', () => {
    assert.equal(
      evaluateSupremeKeepsake({ totalPracticeMinutes: 10799, companionStage: 'integrated' }).goldEarned,
      false
    );
    assert.equal(
      evaluateSupremeKeepsake({ totalPracticeMinutes: 10800, companionStage: 'integrated' }).goldEarned,
      true
    );
  });

  it('stage gate: enough minutes without integrated is not earned', () => {
    for (const stage of ['begin', 'notice', 'practice', 'steady', 'warming', null, undefined, 42]) {
      for (const minutes of [10800, 20000]) {
        const out = evaluateSupremeKeepsake({ totalPracticeMinutes: minutes, companionStage: stage });
        assert.equal(out.goldEarned, false, `${minutes} / ${String(stage)}`);
      }
    }
  });

  it('ignores streak days entirely', () => {
    for (const streakDays of [0, 1, 365, -3, NaN, undefined]) {
      const out = evaluateSupremeKeepsake({
        totalPracticeMinutes: 10800,
        companionStage: 'integrated',
        streakDays
      });
      assert.equal(out.goldEarned, true);
    }
    assert.equal(
      evaluateSupremeKeepsake({
        totalPracticeMinutes: 10799,
        companionStage: 'integrated',
        streakDays: 9999
      }).goldEarned,
      false
    );
  });

  it('never throws on missing or invalid input', () => {
    for (const input of [undefined, null, {}, { totalPracticeMinutes: NaN }, { totalPracticeMinutes: 'x', companionStage: {} }, 'str', 7]) {
      const out = evaluateSupremeKeepsake(input);
      assert.equal(out.goldEarned, false);
      assert.equal(out.totalPracticeMinutes, 0);
    }
  });

  it('silver counterpart is presented at the integrated stage, before gold', () => {
    const ladder = evaluateSupremeKeepsake({ totalPracticeMinutes: 3000, companionStage: 'integrated' });
    assert.equal(ladder.silverPresented, true);
    assert.equal(ladder.goldEarned, false);
    const early = evaluateSupremeKeepsake({ totalPracticeMinutes: 3000, companionStage: 'steady' });
    assert.equal(early.silverPresented, false);
    const both = evaluateSupremeKeepsake({ totalPracticeMinutes: 10800, companionStage: 'integrated' });
    assert.equal(both.silverPresented, true);
    assert.equal(both.goldEarned, true);
  });

  it('reports gentle progress toward 10800', () => {
    const out = evaluateSupremeKeepsake({ totalPracticeMinutes: 2700, companionStage: 'steady' });
    assert.equal(out.minutesRemaining, 8100);
    assert.equal(out.progressRatio, 0.25);
  });

  it('points at the supreme gold and silver artwork on disk', () => {
    assert.equal(SUPREME_KEEPSAKE_ASSETS.gold, '/ui/support/yin-badges/yin-medallion-supreme-gold.png');
    assert.equal(SUPREME_KEEPSAKE_ASSETS.silver, '/ui/support/yin-badges/yin-medallion-supreme-silver.png');
    for (const src of Object.values(SUPREME_KEEPSAKE_ASSETS)) {
      // public/ui is sparse-excluded in lightweight worktrees: read the blob from git.
      const rel = `focus-tiger/public${src}`;
      const file = join(root, 'public', src.replace(/^\//, ''));
      const buf = existsSync(file)
        ? readFileSync(file)
        : execFileSync('git', ['-C', root, 'show', `HEAD:${rel}`], { maxBuffer: 16 * 1024 * 1024 });
      assert.ok(buf.length > 1000, rel);
      assert.equal(buf.subarray(1, 4).toString('ascii'), 'PNG');
    }
  });

  it('practice imprint hook re-exports the same evaluation', () => {
    assert.equal(evaluateFromImprintHook, evaluateSupremeKeepsake);
  });

  it('derives from storage without writing and leaves imprint state intact', () => {
    const storage = memoryStorage({
      [LOTUS_POND_STORAGE_KEY]: JSON.stringify({
        lifetimeMinutes: 10800,
        scoreEligibleLifetimeMinutes: 3000
      }),
      [GROWTH_JOURNEY_STAGE_FLOOR_KEY]: JSON.stringify({ highestStage: 'integrated' }),
      [PRACTICE_IMPRINT_STORAGE_KEY]: JSON.stringify({
        awardedIds: ['imprint-minutes-600'],
        revealedIds: ['imprint-minutes-600'],
        awardedAt: { 'imprint-minutes-600': '2026-12-01T00:00:00.000Z' }
      })
    });
    const before = JSON.stringify(storage.map);
    const imprintBefore = readPracticeImprintState(storage);
    const out = resolveSupremeKeepsake(storage);
    assert.equal(out.totalPracticeMinutes, 10800);
    assert.equal(out.companionStage, 'integrated');
    assert.equal(out.goldEarned, true);
    assert.deepEqual(readPracticeImprintState(storage), imprintBefore);
    assert.equal(JSON.stringify(storage.map), before);
    assert.equal(PRACTICE_IMPRINT_STORAGE_KEY, 'focus-tiger.practice-imprint.v1');
  });

  it('storage stage gate: 10800 lifetime minutes but stage below integrated is not earned', () => {
    const storage = memoryStorage({
      [LOTUS_POND_STORAGE_KEY]: JSON.stringify({
        lifetimeMinutes: 20000,
        scoreEligibleLifetimeMinutes: 100
      })
    });
    const out = resolveSupremeKeepsake(storage);
    assert.equal(out.totalPracticeMinutes, 20000);
    assert.notEqual(out.companionStage, 'integrated');
    assert.equal(out.goldEarned, false);
  });

  it('resolve never throws without storage', () => {
    assert.equal(resolveSupremeKeepsake(null).goldEarned, false);
    assert.equal(resolveSupremeKeepsake(undefined).goldEarned, false);
  });

  it('trilingual copy uses Keepsake wording', () => {
    const slice = JSON.parse(
      readFileSync(join(here, '..', 'locales', 'slices', 'supreme-keepsake.json'), 'utf8')
    );
    assert.match(slice.en.SUPREME_KEEPSAKE_SECTION_TITLE, /Keepsakes/);
    assert.match(slice.en.SUPREME_KEEPSAKE_GOLD_NAME, /Keepsake/);
    assert.match(slice.en.SUPREME_KEEPSAKE_SILVER_NAME, /Keepsake/);
    for (const value of Object.values(slice.en)) {
      assert.doesNotMatch(value, /\b(zen|buddh\w*|sacred|spiritual|temple|pray\w*|meditat\w*|sanctuary)\b/i);
    }
    assert.match(slice.zh.SUPREME_KEEPSAKE_GOLD_NAME, /同行珍藏/);
    assert.match(slice.zh.SUPREME_KEEPSAKE_SILVER_NAME, /成长珍藏/);
    for (const value of Object.values(slice.ja)) {
      assert.match(value, /[\u3040-\u30ff\u4e00-\u9fff]/);
    }
    assert.deepEqual(Object.keys(slice.en).sort(), Object.keys(slice.zh).sort());
    assert.deepEqual(Object.keys(slice.en).sort(), Object.keys(slice.ja).sort());
  });
});
