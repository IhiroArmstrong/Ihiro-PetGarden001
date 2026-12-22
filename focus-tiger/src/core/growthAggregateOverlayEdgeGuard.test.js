/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard: growth metrics registry, practice aggregate consumer registry and
// overlay slot contract registry integrity boundaries. Offline, read-only.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  GROWTH_METRIC_TRACK_ROWS,
  GROWTH_METRIC_REQUIRED_FIELDS,
  listGrowthMetricSchemaViolations,
  listAllGrowthMetricSchemaViolations,
  getGrowthMetricTrack
} from './growthMetricsRegistry.js';
import {
  PRACTICE_AGGREGATE_CONSUMER_ROWS,
  PRACTICE_BASELINE_SOURCE_IDS,
  listPracticeAggregateCoverageGateRows
} from './practiceAggregateConsumerRegistry.js';
import {
  OVERLAY_SOURCES,
  OVERLAY_SLOT_KIND,
  OVERLAY_OUTSIDE_DISMISS,
  OVERLAY_DORMANT_WAKE,
  OVERLAY_SOURCE_CONTRACTS,
  FIRST_CARD_DEFER_PRIORITY,
  OVERLAY_UI_FILE_SOURCES,
  OVERLAY_UI_POINTER_HIT_TEST_REQUIRED
} from './overlaySlotContractRegistry.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function validGrowthRow(extra = {}) {
  return {
    id: 'x',
    displayName: 'X',
    purpose: 'unlock-gate',
    inputSources: ['a'],
    aggregationWindow: 'lifetime',
    dailyCapPolicy: 'none',
    formulaVersion: 'v1',
    formulaSummary: 'sum',
    formulaModule: 'src/core/x.js',
    authoritativeConsumers: ['c'],
    relatedPersonas: ['p'],
    ...extra
  };
}

describe('growthMetricsRegistry edge guard', () => {
  it('shipped tracks have unique ids and no schema violations', () => {
    assert.deepEqual(listAllGrowthMetricSchemaViolations(), []);
    const ids = GROWTH_METRIC_TRACK_ROWS.map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(Object.isFrozen(GROWTH_METRIC_TRACK_ROWS));
    assert.ok(GROWTH_METRIC_TRACK_ROWS.every(Object.isFrozen));
  });

  it('every formulaModule points at an existing file', () => {
    for (const row of GROWTH_METRIC_TRACK_ROWS) {
      assert.ok(existsSync(path.join(ROOT, row.formulaModule)), row.id + ' -> ' + row.formulaModule);
    }
  });

  it('purpose and window values stay inside the declared enums', () => {
    const purposes = new Set(['unlock-gate', 'presentation-feedback', 'currency', 'session-feedback']);
    const windows = new Set(['lifetime', 'rolling-90d', 'consecutive-streak', 'session', 'event-driven', 'mixed']);
    for (const row of GROWTH_METRIC_TRACK_ROWS) {
      assert.ok(purposes.has(row.purpose), row.id);
      assert.ok(windows.has(row.aggregationWindow), row.id);
    }
  });

  it('getGrowthMetricTrack returns the row for known ids and undefined otherwise', () => {
    const first = GROWTH_METRIC_TRACK_ROWS[0];
    assert.equal(getGrowthMetricTrack(first.id), first);
    for (const bad of ['', 'nope', undefined, null, 1, first.id.toUpperCase(), { toString: () => first.id }]) {
      assert.equal(getGrowthMetricTrack(bad), undefined);
    }
  });

  it('schema check reports each missing / null required field', () => {
    assert.deepEqual(listGrowthMetricSchemaViolations(validGrowthRow()), []);
    for (const key of GROWTH_METRIC_REQUIRED_FIELDS) {
      const row = validGrowthRow();
      delete row[key];
      assert.ok(listGrowthMetricSchemaViolations(row).includes('missing ' + key), key);
      assert.ok(listGrowthMetricSchemaViolations(validGrowthRow({ [key]: null })).includes('missing ' + key), key);
    }
  });

  it('schema check rejects blank strings and empty / non-array lists', () => {
    assert.ok(listGrowthMetricSchemaViolations(validGrowthRow({ displayName: '   ' })).includes('displayName must be non-empty'));
    assert.ok(listGrowthMetricSchemaViolations(validGrowthRow({ inputSources: [] })).includes('inputSources must be a non-empty array'));
    assert.ok(listGrowthMetricSchemaViolations(validGrowthRow({ inputSources: 'a' })).includes('inputSources must be a non-empty array'));
    assert.ok(listGrowthMetricSchemaViolations(validGrowthRow({ authoritativeConsumers: [] })).includes('authoritativeConsumers must be a non-empty array'));
  });

  it('currency / session-feedback may leave consumer and persona lists empty, but not inputSources', () => {
    for (const purpose of ['currency', 'session-feedback']) {
      assert.deepEqual(listGrowthMetricSchemaViolations(validGrowthRow({ purpose, authoritativeConsumers: [], relatedPersonas: [] })), []);
      assert.ok(listGrowthMetricSchemaViolations(validGrowthRow({ purpose, inputSources: [] })).length > 0);
    }
  });
});

describe('practiceAggregateConsumerRegistry edge guard', () => {
  it('rows have unique ids, valid priority / status and frozen shape', () => {
    const ids = PRACTICE_AGGREGATE_CONSUMER_ROWS.map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(Object.isFrozen(PRACTICE_AGGREGATE_CONSUMER_ROWS));
    for (const row of PRACTICE_AGGREGATE_CONSUMER_ROWS) {
      assert.ok(Object.isFrozen(row), row.id);
      assert.ok(['P0', 'P1', 'P2'].includes(row.priority), row.id);
      assert.ok(['ok', 'wire-only', 'intentional-exclude'].includes(row.coverageStatus), row.id);
      assert.ok(Array.isArray(row.codeAnchors) && row.codeAnchors.length > 0, row.id);
    }
  });

  it('every consumer module exists and still contains its declared code anchors', () => {
    for (const row of PRACTICE_AGGREGATE_CONSUMER_ROWS) {
      const file = path.join(ROOT, row.moduleRelPath);
      assert.ok(existsSync(file), row.id + ' -> ' + row.moduleRelPath);
      const src = readFileSync(file, 'utf8');
      for (const anchor of row.codeAnchors) {
        assert.ok(src.includes(anchor), row.id + ' missing anchor ' + anchor);
      }
    }
  });

  it('coverage gate rows are exactly ok + P0/P1 and reflect every baseline source', () => {
    const gate = listPracticeAggregateCoverageGateRows();
    assert.deepEqual(
      gate.map((r) => r.id),
      PRACTICE_AGGREGATE_CONSUMER_ROWS.filter((r) => r.coverageStatus === 'ok' && (r.priority === 'P0' || r.priority === 'P1')).map((r) => r.id)
    );
    assert.ok(gate.length > 0);
    for (const row of gate) {
      assert.ok(Array.isArray(row.reflectedSources), row.id);
      for (const src of PRACTICE_BASELINE_SOURCE_IDS) {
        assert.ok(row.reflectedSources.includes(src), row.id + ' missing ' + src);
      }
    }
    gate.length = 0;
    assert.ok(listPracticeAggregateCoverageGateRows().length > 0, 'returned array is a fresh copy');
  });

  it('baseline source ids are unique non-empty strings', () => {
    assert.ok(PRACTICE_BASELINE_SOURCE_IDS.length > 0);
    assert.equal(new Set(PRACTICE_BASELINE_SOURCE_IDS).size, PRACTICE_BASELINE_SOURCE_IDS.length);
    assert.ok(PRACTICE_BASELINE_SOURCE_IDS.every((s) => typeof s === 'string' && s.length > 0));
  });
});

describe('overlaySlotContractRegistry edge guard', () => {
  const sourceIds = Object.values(OVERLAY_SOURCES);
  const contractIds = OVERLAY_SOURCE_CONTRACTS.map((r) => r.id);

  it('source ids and contract ids are unique', () => {
    assert.equal(new Set(sourceIds).size, sourceIds.length);
    assert.equal(new Set(contractIds).size, contractIds.length);
    for (const id of contractIds) assert.ok(sourceIds.includes(id), id);
  });

  it('contracts are frozen and use declared kind / dismiss / wake enums with finite tiers', () => {
    const kinds = new Set(Object.values(OVERLAY_SLOT_KIND));
    const dismiss = new Set(Object.values(OVERLAY_OUTSIDE_DISMISS));
    const wake = new Set(Object.values(OVERLAY_DORMANT_WAKE));
    assert.ok(Object.isFrozen(OVERLAY_SOURCE_CONTRACTS));
    for (const row of OVERLAY_SOURCE_CONTRACTS) {
      assert.ok(Object.isFrozen(row), row.id);
      assert.ok(kinds.has(row.kind), row.id + ' kind ' + row.kind);
      assert.ok(dismiss.has(row.outsideDismiss), row.id + ' dismiss ' + row.outsideDismiss);
      assert.ok(wake.has(row.dormantWakeOnOpen), row.id + ' wake ' + row.dormantWakeOnOpen);
      assert.ok(Number.isFinite(row.tier), row.id);
      assert.equal(typeof row.blocksIdleYinTap, 'boolean', row.id);
      assert.equal(typeof row.blocksEnterSleep, 'boolean', row.id);
      if (row.outsideDismiss !== OVERLAY_OUTSIDE_DISMISS.NONE) {
        assert.ok(typeof row.dismissRoot === 'string' && row.dismissRoot.length > 0, row.id + ' needs dismissRoot');
      }
    }
  });

  it('first-card defer priority is unique and references contracted sources', () => {
    assert.equal(new Set(FIRST_CARD_DEFER_PRIORITY).size, FIRST_CARD_DEFER_PRIORITY.length);
    for (const id of FIRST_CARD_DEFER_PRIORITY) assert.ok(contractIds.includes(id), id);
  });

  it('UI file map only references known sources and lists each UI file once per source', () => {
    for (const [file, ids] of Object.entries(OVERLAY_UI_FILE_SOURCES)) {
      assert.match(file, /\.js$/);
      assert.ok(Array.isArray(ids) && ids.length > 0, file);
      assert.equal(new Set(ids).size, ids.length, file);
      for (const id of ids) assert.ok(sourceIds.includes(id), file + ' -> ' + id);
    }
    assert.equal(new Set(OVERLAY_UI_POINTER_HIT_TEST_REQUIRED).size, OVERLAY_UI_POINTER_HIT_TEST_REQUIRED.length);
  });

  it('only the known non-slot sources lack a contract row', () => {
    const missing = sourceIds.filter((s) => !contractIds.includes(s)).sort();
    assert.deepEqual(missing, ['seasonal-whisper', 'soft-update']);
  });
});
