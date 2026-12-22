/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge guards for growth metrics sync/registry, health shortcut
// preference/URL and Help Center ask search/speak. No network, no DOM.

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import {
  GROWTH_METRICS_FROZEN_DAILY_SCORE_CAP_MINUTES,
  GROWTH_METRICS_SCHEMA_VERSION,
  getDailyScoreCapMinutes,
  isGrowthMetricsCloudConfirmed,
  resetGrowthMetricsConfigOverlayForTests
} from './growthMetricsConfigOverlay.js';
import {
  flushPendingGrowthMetricsApply,
  getGrowthMetricsStatus,
  isGrowthMetricsFetchEnabled,
  prefetchGrowthMetricsConfig,
  readGrowthMetricsQueryFlag,
  resetGrowthMetricsConfigSyncForTests
} from './growthMetricsConfigSync.js';
import {
  GROWTH_METRIC_TRACK_ROWS,
  getGrowthMetricTrack,
  listAllGrowthMetricSchemaViolations,
  listGrowthMetricSchemaViolations
} from './growthMetricsRegistry.js';
import {
  HEALTH_SHORTCUT_LOG_ENABLED_KEY,
  readHealthShortcutLogEnabled,
  writeHealthShortcutLogEnabled
} from './healthShortcutLogPreference.js';
import {
  HEALTH_SHORTCUT_FIXED_NAME,
  buildHealthShortcutRunUrl
} from './healthShortcutUrl.js';
import {
  isHelpCenterAskQuestionShape,
  matchesHelpCenterAskCrisisParaphrase,
  normalizeHelpCenterAskText,
  resolveHelpCenterArticleIdForKbId,
  resolveHelpCenterAskSubmitPolicy,
  searchHelpCenterAskCards
} from './helpCenterAskSearch.js';
import {
  buildHelpCenterClosestAnswerSpeakText,
  joinHelpCenterTitleAndBody,
  shouldSpeakHelpCenterAskSurface
} from './helpCenterAskSpeak.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const CLOUD = 'https://example.test';
const overlayPayload = (cap) => ({
  schemaVersion: GROWTH_METRICS_SCHEMA_VERSION,
  dailyScoreCapMinutes: cap
});
const freezePayload = () => ({
  schemaVersion: GROWTH_METRICS_SCHEMA_VERSION,
  dailyScoreCapMinutes: GROWTH_METRICS_FROZEN_DAILY_SCORE_CAP_MINUTES,
  lotusFirstBloomMinutes: 25,
  lotusEarlyStepMinutes: 25,
  lotusEarlyBloomLast: 5,
  lotusLaterStepMinutes: 45,
  lotusRingCapacity: 15
});

afterEach(() => {
  resetGrowthMetricsConfigSyncForTests();
  resetGrowthMetricsConfigOverlayForTests();
});

// ---------------------------------------------------------------- sync

test('query flag parsing tolerates missing ?, junk and non-string input', () => {
  assert.equal(readGrowthMetricsQueryFlag('?growthMetrics=1'), '1');
  assert.equal(readGrowthMetricsQueryFlag('growthMetrics=false'), '0');
  assert.equal(readGrowthMetricsQueryFlag('growthMetrics=maybe'), null);
  assert.equal(readGrowthMetricsQueryFlag(''), null);
  assert.equal(readGrowthMetricsQueryFlag(null), null);
  assert.equal(readGrowthMetricsQueryFlag(undefined), null);
  assert.equal(isGrowthMetricsFetchEnabled({ search: '?growthMetrics=1', cloudBaseUrl: '' }), false);
  assert.equal(isGrowthMetricsFetchEnabled({ search: '?growthMetrics=0', cloudBaseUrl: CLOUD }), false);
  assert.equal(isGrowthMetricsFetchEnabled({ search: '', cloudBaseUrl: CLOUD }), true);
});

test('prefetch disabled makes no request and leaves local freeze authoritative', async () => {
  let calls = 0;
  const res = await prefetchGrowthMetricsConfig({
    search: '?growthMetrics=0',
    cloudBaseUrl: CLOUD,
    postJson: async () => {
      calls += 1;
      return overlayPayload(240);
    }
  });
  assert.deepEqual(res, { growthMetrics: false });
  assert.equal(calls, 0);
  assert.equal(getDailyScoreCapMinutes(), GROWTH_METRICS_FROZEN_DAILY_SCORE_CAP_MINUTES);
});

test('network rejection, non-object and unknown-schema payloads fall back silently', async () => {
  for (const postJson of [
    async () => {
      throw new Error('offline');
    },
    async () => 'not json object',
    async () => null,
    async () => [overlayPayload(240)],
    async () => ({ schemaVersion: 999, dailyScoreCapMinutes: 240 }),
    async () => ({ schemaVersion: GROWTH_METRICS_SCHEMA_VERSION, dailyScoreCapMinutes: 'lots' }),
    async () => ({ schemaVersion: GROWTH_METRICS_SCHEMA_VERSION, dailyScoreCapMinutes: NaN })
  ]) {
    const res = await prefetchGrowthMetricsConfig({ cloudBaseUrl: CLOUD, postJson });
    assert.equal(res.growthMetrics, false);
    assert.equal(getDailyScoreCapMinutes(), GROWTH_METRICS_FROZEN_DAILY_SCORE_CAP_MINUTES);
    assert.equal(isGrowthMetricsCloudConfirmed(), false);
  }
});

test('non-finite timeout values fall back to default instead of hanging or instant-failing', async () => {
  const res = await prefetchGrowthMetricsConfig({
    cloudBaseUrl: CLOUD,
    timeoutMs: NaN,
    postJson: async () => overlayPayload(240)
  });
  assert.equal(res.growthMetrics, true);
  assert.equal(getDailyScoreCapMinutes(), 240);
});

test('late response from a superseded prefetch does not overwrite the newer config', async () => {
  let resolveOld;
  const old = prefetchGrowthMetricsConfig({
    cloudBaseUrl: CLOUD,
    postJson: () => new Promise((resolve) => (resolveOld = resolve))
  });
  await sleep(5);
  await prefetchGrowthMetricsConfig({
    cloudBaseUrl: CLOUD,
    postJson: async () => overlayPayload(240)
  });
  resolveOld(overlayPayload(200));
  assert.deepEqual(await old, { growthMetrics: false });
  assert.equal(getDailyScoreCapMinutes(), 240);
});

test('deferred older overlay never overwrites a newer applied config (P2 regression)', async () => {
  let busy = true;
  const canApply = () => !busy;
  await prefetchGrowthMetricsConfig({
    cloudBaseUrl: CLOUD,
    canApply,
    waitApplyMs: 0,
    postJson: async () => overlayPayload(200)
  });
  assert.equal(getDailyScoreCapMinutes(), GROWTH_METRICS_FROZEN_DAILY_SCORE_CAP_MINUTES);
  busy = false;
  await prefetchGrowthMetricsConfig({
    cloudBaseUrl: CLOUD,
    canApply,
    waitApplyMs: 0,
    postJson: async () => overlayPayload(240)
  });
  assert.equal(getDailyScoreCapMinutes(), 240);
  await sleep(1200);
  assert.equal(getDailyScoreCapMinutes(), 240);
  assert.equal(flushPendingGrowthMetricsApply(canApply), false);
});

test('deferred older overlay never overrides a newer freeze-identical confirmation', async () => {
  let busy = true;
  const canApply = () => !busy;
  await prefetchGrowthMetricsConfig({
    cloudBaseUrl: CLOUD,
    canApply,
    waitApplyMs: 0,
    postJson: async () => overlayPayload(200)
  });
  busy = false;
  await prefetchGrowthMetricsConfig({
    cloudBaseUrl: CLOUD,
    canApply,
    waitApplyMs: 0,
    postJson: async () => freezePayload()
  });
  await sleep(1200);
  assert.equal(getDailyScoreCapMinutes(), GROWTH_METRICS_FROZEN_DAILY_SCORE_CAP_MINUTES);
});

test('deferred overlay still flushes when a newer prefetch fails or returns invalid schema', async () => {
  let busy = true;
  const canApply = () => !busy;
  await prefetchGrowthMetricsConfig({
    cloudBaseUrl: CLOUD,
    canApply,
    waitApplyMs: 0,
    postJson: async () => overlayPayload(200)
  });
  await prefetchGrowthMetricsConfig({
    cloudBaseUrl: CLOUD,
    canApply,
    waitApplyMs: 0,
    postJson: async () => {
      throw new Error('offline');
    }
  });
  await prefetchGrowthMetricsConfig({
    cloudBaseUrl: CLOUD,
    canApply,
    waitApplyMs: 0,
    postJson: async () => ({ schemaVersion: 42 })
  });
  busy = false;
  await sleep(1200);
  assert.equal(getDailyScoreCapMinutes(), 200);
});

test('two deferred overlays flush the newer one once the scene is idle', async () => {
  let busy = true;
  const canApply = () => !busy;
  await prefetchGrowthMetricsConfig({
    cloudBaseUrl: CLOUD,
    canApply,
    waitApplyMs: 0,
    postJson: async () => overlayPayload(200)
  });
  await prefetchGrowthMetricsConfig({
    cloudBaseUrl: CLOUD,
    canApply,
    waitApplyMs: 0,
    postJson: async () => overlayPayload(240)
  });
  busy = false;
  await sleep(1200);
  assert.equal(getDailyScoreCapMinutes(), 240);
});

test('reset drops a deferred overlay so it cannot apply later', async () => {
  let busy = true;
  await prefetchGrowthMetricsConfig({
    cloudBaseUrl: CLOUD,
    canApply: () => !busy,
    waitApplyMs: 0,
    postJson: async () => overlayPayload(200)
  });
  resetGrowthMetricsConfigSyncForTests();
  busy = false;
  await sleep(700);
  assert.equal(getDailyScoreCapMinutes(), GROWTH_METRICS_FROZEN_DAILY_SCORE_CAP_MINUTES);
  assert.equal(getGrowthMetricsStatus().growthMetrics, false);
});

// ---------------------------------------------------------------- registry

test('registry lookups ignore prototype keys and unknown ids', () => {
  for (const id of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf']) {
    assert.equal(getGrowthMetricTrack(id), undefined);
  }
  for (const id of ['', 'no-such-track', null, undefined, 1, {}]) {
    assert.equal(getGrowthMetricTrack(id), undefined);
  }
  assert.equal(getGrowthMetricTrack('practice-score')?.id, 'practice-score');
  assert.equal({}.polluted, undefined);
});

test('registry rows are deeply frozen and schema-valid with unique ids', () => {
  assert.equal(Object.isFrozen(GROWTH_METRIC_TRACK_ROWS), true);
  for (const row of GROWTH_METRIC_TRACK_ROWS) {
    assert.equal(Object.isFrozen(row), true, row.id);
    assert.equal(Object.isFrozen(row.inputSources), true, row.id);
  }
  assert.deepEqual(listAllGrowthMetricSchemaViolations(), []);
  const ids = GROWTH_METRIC_TRACK_ROWS.map((row) => row.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('schema validation reports empty strings and non-array sources', () => {
  const base = { ...GROWTH_METRIC_TRACK_ROWS[0] };
  assert.deepEqual(listGrowthMetricSchemaViolations(base), []);
  assert.ok(listGrowthMetricSchemaViolations({ ...base, displayName: '   ' }).includes('displayName must be non-empty'));
  assert.ok(listGrowthMetricSchemaViolations({ ...base, inputSources: 'x' }).includes('inputSources must be a non-empty array'));
  assert.ok(listGrowthMetricSchemaViolations({ ...base, inputSources: [] }).includes('inputSources must be a non-empty array'));
  assert.ok(listGrowthMetricSchemaViolations([]).includes('missing id'));
});

// ---------------------------------------------------------------- health preference

function memoryStorage(initial = {}, { failWrites = false, failReads = false } = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(key) {
      if (failReads) throw new Error('SecurityError');
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      if (failWrites) throw new Error('QuotaExceededError');
      map.set(key, String(value));
    },
    removeItem(key) {
      if (failWrites) throw new Error('QuotaExceededError');
      map.delete(key);
    }
  };
}

test('health shortcut preference: only the exact "1" enables; junk values read as off', () => {
  for (const v of ['0', 'true', ' 1', 'yes', '', 'TRUE']) {
    const s = memoryStorage({ [HEALTH_SHORTCUT_LOG_ENABLED_KEY]: v });
    assert.equal(readHealthShortcutLogEnabled(s), false, JSON.stringify(v));
  }
  assert.equal(readHealthShortcutLogEnabled(memoryStorage({ [HEALTH_SHORTCUT_LOG_ENABLED_KEY]: '1' })), true);
  assert.equal(readHealthShortcutLogEnabled(memoryStorage()), false);
});

test('health shortcut preference: missing storage and throwing storage degrade safely', () => {
  for (const s of [null, undefined]) {
    assert.equal(readHealthShortcutLogEnabled(s), false);
    assert.equal(writeHealthShortcutLogEnabled(s, true), false);
  }
  assert.equal(readHealthShortcutLogEnabled(memoryStorage({}, { failReads: true })), false);
});

test('health shortcut preference: quota failure reports false and keeps stored value', () => {
  const empty = memoryStorage({}, { failWrites: true });
  assert.equal(writeHealthShortcutLogEnabled(empty, true), false);
  assert.equal(empty.map.size, 0);
  const on = memoryStorage({ [HEALTH_SHORTCUT_LOG_ENABLED_KEY]: '1' }, { failWrites: true });
  assert.equal(writeHealthShortcutLogEnabled(on, false), false);
  assert.equal(readHealthShortcutLogEnabled(on), true);
});

test('health shortcut preference: enable then disable round-trips', () => {
  const s = memoryStorage();
  assert.equal(writeHealthShortcutLogEnabled(s, true), true);
  assert.equal(readHealthShortcutLogEnabled(s), true);
  assert.equal(writeHealthShortcutLogEnabled(s, false), true);
  assert.equal(readHealthShortcutLogEnabled(s), false);
  assert.equal(s.map.has(HEALTH_SHORTCUT_LOG_ENABLED_KEY), false);
});

// ---------------------------------------------------------------- health URL

test('health shortcut URL rejects non-integer, out-of-range and non-finite minutes', () => {
  for (const m of [0, -1, 121, 1.5, NaN, Infinity, -Infinity, null, undefined, {}, 'abc', '']) {
    assert.equal(buildHealthShortcutRunUrl(m), null, String(m));
  }
  assert.ok(buildHealthShortcutRunUrl(1));
  assert.ok(buildHealthShortcutRunUrl(120));
});

test('health shortcut URL encodes name and keeps sit/breath/micro payloads distinct', () => {
  const name = encodeURIComponent(HEALTH_SHORTCUT_FIXED_NAME);
  assert.equal(buildHealthShortcutRunUrl(5), `shortcuts://run-shortcut?name=${name}&input=text&text=5`);
  assert.equal(buildHealthShortcutRunUrl(5, 'sit'), buildHealthShortcutRunUrl(5));
  assert.ok(buildHealthShortcutRunUrl(5, 'breath').endsWith('text=5%2Cbreath'));
  assert.ok(buildHealthShortcutRunUrl(5, 'micro').endsWith('text=5%2Cmicro'));
});

test('health shortcut URL percent-encodes hostile kind strings so no query param is injected', () => {
  const url = buildHealthShortcutRunUrl(5, 'x&y=1#z');
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('y'), null);
  assert.equal([...parsed.searchParams.keys()].sort().join(','), 'input,name,text');
  assert.equal(parsed.hash, '');
});

// ---------------------------------------------------------------- help search

test('help ask search: empty / whitespace / non-string input returns empty without throwing', () => {
  for (const t of ['', '   ', '\n\t', null, undefined]) {
    const r = searchHelpCenterAskCards(t);
    assert.deepEqual(r.articleIds, []);
    assert.equal(r.empty, true);
  }
  assert.equal(resolveHelpCenterAskSubmitPolicy('').reason, 'empty');
  assert.equal(resolveHelpCenterAskSubmitPolicy(null).reason, 'empty');
  assert.doesNotThrow(() => normalizeHelpCenterAskText(null));
  assert.equal(isHelpCenterAskQuestionShape(''), false);
});

test('help ask search: regex metacharacters and prototype keys are treated as plain text', () => {
  for (const t of ['(', ')', '[a-', '.*', '\\', '?+*', '(?<', '__proto__', 'constructor', 'toString']) {
    const r = searchHelpCenterAskCards(t);
    assert.ok(Array.isArray(r.articleIds), t);
    assert.ok(r.articleIds.length <= 3, t);
    assert.doesNotThrow(() => resolveHelpCenterAskSubmitPolicy(t), t);
  }
  for (const id of ['__proto__', 'constructor', 'toString', null, undefined, 5]) {
    assert.equal(resolveHelpCenterArticleIdForKbId(id), null, String(id));
  }
  assert.equal({}.polluted, undefined);
});

test('help ask search: very long input completes quickly and results stay capped and unique', () => {
  const started = Date.now();
  const r = searchHelpCenterAskCards(('how do I start a sit with yin? ').repeat(700));
  assert.ok(Date.now() - started < 3000);
  assert.ok(r.articleIds.length <= 3);
  assert.equal(new Set(r.articleIds).size, r.articleIds.length);
});

test('help ask search: multilingual queries resolve and results are stable across repeats', () => {
  for (const t of ['坐禅', '瞑想', '如何备份？', 'how do I back up my data?']) {
    const a = searchHelpCenterAskCards(t);
    const b = searchHelpCenterAskCards(t);
    assert.deepEqual(a, b, t);
    assert.ok(a.articleIds.length <= 3);
  }
  assert.equal(searchHelpCenterAskCards('如何备份？').empty, false);
});

test('help ask submit policy: crisis paraphrase wins over command/search shapes', () => {
  assert.equal(matchesHelpCenterAskCrisisParaphrase(''), false);
  assert.equal(matchesHelpCenterAskCrisisParaphrase(null), false);
  const p = resolveHelpCenterAskSubmitPolicy('I wish I were dead');
  assert.equal(p.reason, 'safety');
  assert.equal(p.shouldExecute, false);
});

// ---------------------------------------------------------------- help speak

test('help speak: blank / nullish surface text is not spoken', () => {
  for (const t of ['', '   ', null, undefined]) {
    assert.equal(shouldSpeakHelpCenterAskSurface(t), false);
  }
  assert.equal(shouldSpeakHelpCenterAskSurface('answer'), true);
});

test('help speak: join handles nullish title/body and trims', () => {
  assert.equal(joinHelpCenterTitleAndBody(null, undefined), '');
  assert.equal(joinHelpCenterTitleAndBody('  T ', ''), 'T');
  assert.equal(joinHelpCenterTitleAndBody('', ' B '), 'B');
  assert.equal(joinHelpCenterTitleAndBody('T', 'B'), 'T. B');
});

test('help speak: prototype-key or malformed article ids never resolve to catalog rows', () => {
  for (const ids of [['__proto__'], ['constructor'], ['toString'], [null], [undefined], [{}], ['']]) {
    assert.equal(
      buildHelpCenterClosestAnswerSpeakText({ articleIds: ids, translate: (k) => k, emptyText: 'none' }),
      '',
      JSON.stringify(ids)
    );
  }
  for (const ids of ['abc', null, undefined, {}]) {
    assert.equal(
      buildHelpCenterClosestAnswerSpeakText({ articleIds: ids, empty: true, emptyText: ' none ' }),
      'none'
    );
  }
});

test('help speak: safety text wins, missing translate falls back to empty line', () => {
  assert.equal(
    buildHelpCenterClosestAnswerSpeakText({ safetyText: ' safety ', articleIds: ['KB-FUNC-0001'], translate: (k) => k }),
    'safety'
  );
  assert.equal(
    buildHelpCenterClosestAnswerSpeakText({ articleIds: ['KB-FUNC-0001'], emptyText: 'nothing' }),
    ''
  );
  assert.equal(buildHelpCenterClosestAnswerSpeakText(), '');
});

test('help speak: a throwing translate propagates to the caller (no silent wrong utterance)', () => {
  assert.throws(() =>
    buildHelpCenterClosestAnswerSpeakText({
      articleIds: ['KB-FUNC-0001'],
      translate: () => {
        throw new Error('missing locale');
      }
    })
  );
});
