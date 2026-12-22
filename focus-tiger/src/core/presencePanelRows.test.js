/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// First-pack core coverage wave 2 — presencePanelRows.js
// Mapping: USER_JOURNEY_4LAYER_MAPPING.md UJ-29 (练习记录：Records → Presence signals, F-081 / F-080)
// Test-only: no production code changes.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { listPresencePanelRows } from './presencePanelRows.js';
import { PRESENCE_SIGNALS_STORAGE_KEY } from './presenceSignalsGate.js';
import { REFLECTION_STORAGE_KEY } from './SessionEndFlow.js';
import { LEGACY_REFLECTION_MATCH_MS } from './presenceSignalsDelete.js';

const HOUR = 60 * 60 * 1000;
// Fixtures stay relative to now: reflection bundles / free text are pruned by a calendar window.
const NOW = Date.now() - HOUR;

function mockStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem(k) {
      return k in data ? data[k] : null;
    },
    setItem(k, v) {
      data[k] = String(v);
    }
  };
}

function seed({ signals = [], bundles = [] } = {}) {
  return mockStorage({
    [PRESENCE_SIGNALS_STORAGE_KEY]: JSON.stringify({ entries: signals }),
    [REFLECTION_STORAGE_KEY]: JSON.stringify(bundles)
  });
}

const iso = (ms) => new Date(ms).toISOString();

function signal(id, atMs, extra = {}) {
  return { id, at: iso(atMs), source: 'reflection_q1', emotionTag: 'calm', ...extra };
}

describe('listPresencePanelRows — empty / corrupt inputs', () => {
  it('returns [] for missing storage', () => {
    assert.deepEqual(listPresencePanelRows(null), []);
    assert.deepEqual(listPresencePanelRows(undefined), []);
  });

  it('returns [] for empty storage', () => {
    assert.deepEqual(listPresencePanelRows(mockStorage()), []);
  });

  it('returns [] when stored JSON is corrupt', () => {
    const storage = mockStorage({
      [PRESENCE_SIGNALS_STORAGE_KEY]: '{not json',
      [REFLECTION_STORAGE_KEY]: '[[[',
    });
    assert.deepEqual(listPresencePanelRows(storage), []);
  });

  it('returns [] when stored JSON has the wrong shape', () => {
    const storage = mockStorage({
      [PRESENCE_SIGNALS_STORAGE_KEY]: JSON.stringify([1, 2]),
      [REFLECTION_STORAGE_KEY]: JSON.stringify({ nope: true })
    });
    assert.deepEqual(listPresencePanelRows(storage), []);
  });

  it('does not write to storage (read-only projection)', () => {
    const storage = seed({ signals: [signal('s1', NOW, { source: 'arrival_notice' })] });
    const before = JSON.stringify([
      storage.getItem(PRESENCE_SIGNALS_STORAGE_KEY),
      storage.getItem(REFLECTION_STORAGE_KEY)
    ]);
    listPresencePanelRows(storage);
    const after = JSON.stringify([
      storage.getItem(PRESENCE_SIGNALS_STORAGE_KEY),
      storage.getItem(REFLECTION_STORAGE_KEY)
    ]);
    assert.equal(after, before);
  });
});

describe('listPresencePanelRows — reflection sessions', () => {
  it('groups signals sharing a presenceSessionId into one reflection_session row', () => {
    const sid = 'sess-1';
    const rows = listPresencePanelRows(
      seed({
        bundles: [{ createdAt: NOW, presenceSessionId: sid }],
        signals: [
          signal('q1', NOW, { presenceSessionId: sid, freeText: 'wind', emotionTag: undefined }),
          signal('q2', NOW + 10, { presenceSessionId: sid, source: 'reflection_q2', emotionTag: 'okay' })
        ]
      })
    );
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], {
      kind: 'reflection_session',
      id: 'session-' + sid,
      sortAt: NOW,
      legacy: false,
      presenceSessionId: sid,
      bundleCreatedAt: NOW,
      preview: 'wind · okay'
    });
  });

  it('keeps a session bundle with no linked signals as a row with empty preview', () => {
    const rows = listPresencePanelRows(
      seed({ bundles: [{ createdAt: NOW, presenceSessionId: 'lonely' }] })
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].kind, 'reflection_session');
    assert.equal(rows[0].preview, '');
  });

  it('truncates free-text previews to 120 characters', () => {
    const sid = 'sess-long';
    const rows = listPresencePanelRows(
      seed({
        bundles: [{ createdAt: NOW, presenceSessionId: sid }],
        signals: [
          signal('q1', NOW, {
            presenceSessionId: sid,
            freeText: 'x'.repeat(300),
            emotionTag: undefined
          })
        ]
      })
    );
    assert.equal(rows[0].preview.length, 120);
  });

  it('matches legacy bundles (no presenceSessionId) to reflection signals within the legacy window', () => {
    const rows = listPresencePanelRows(
      seed({
        bundles: [{ createdAt: NOW, notice: 'legacy' }],
        signals: [
          signal('lq1', NOW + 500, { freeText: 'old note', emotionTag: undefined }),
          signal('far', NOW + LEGACY_REFLECTION_MATCH_MS + 5000, { source: 'arrival_notice' })
        ]
      })
    );
    const legacy = rows.find((r) => r.kind === 'legacy_reflection');
    assert.ok(legacy);
    assert.equal(legacy.id, 'legacy-refl-' + NOW);
    assert.equal(legacy.legacy, true);
    assert.equal(legacy.presenceSessionId, undefined);
    assert.equal(legacy.preview, 'old note');
    // the unrelated arrival signal stays standalone
    assert.deepEqual(
      rows.filter((r) => r.kind === 'standalone_signal').map((r) => r.signalId),
      ['far']
    );
  });

  it('does not fold non-reflection sources into a legacy bundle even inside the window', () => {
    const rows = listPresencePanelRows(
      seed({
        bundles: [{ createdAt: NOW }],
        signals: [signal('arr', NOW + 100, { source: 'arrival_choose' })]
      })
    );
    const legacy = rows.find((r) => r.kind === 'legacy_reflection');
    assert.equal(legacy.preview, '');
    assert.ok(rows.some((r) => r.kind === 'standalone_signal' && r.signalId === 'arr'));
  });
});

describe('listPresencePanelRows — standalone signals', () => {
  it('lists signals without a session as standalone rows', () => {
    const rows = listPresencePanelRows(
      seed({
        signals: [
          signal('a', NOW - 1000, { source: 'arrival_notice', emotionTag: 'busyMind' }),
          signal('r', NOW, { source: 'ritual_chip', freeText: 'tea', emotionTag: undefined })
        ]
      })
    );
    assert.equal(rows.length, 2);
    assert.deepEqual(rows[0], {
      kind: 'standalone_signal',
      id: 'signal-r',
      sortAt: NOW,
      legacy: true,
      signalId: 'r',
      source: 'ritual_chip',
      preview: 'tea'
    });
    assert.equal(rows[1].signalId, 'a');
    assert.equal(rows[1].legacy, true);
    assert.equal(rows[1].preview, 'busyMind');
  });

  it('does not duplicate a signal that belongs to a listed session bundle', () => {
    const sid = 'sess-dup';
    const rows = listPresencePanelRows(
      seed({
        bundles: [{ createdAt: NOW, presenceSessionId: sid }],
        signals: [signal('q1', NOW, { presenceSessionId: sid })]
      })
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].kind, 'reflection_session');
  });

  it('keeps an orphan session signal standalone when its bundle is missing', () => {
    const rows = listPresencePanelRows(
      seed({ signals: [signal('orphan', NOW, { presenceSessionId: 'gone' })] })
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].kind, 'standalone_signal');
    assert.equal(rows[0].legacy, false);
    assert.equal(rows[0].signalId, 'orphan');
  });

  it('prefers freeText over emotionTag for the preview', () => {
    const rows = listPresencePanelRows(
      seed({ signals: [signal('p', NOW, { source: 'arrival_notice', freeText: 'text wins' })] })
    );
    assert.equal(rows[0].preview, 'text wins');
  });
});

describe('listPresencePanelRows — ordering & invariants', () => {
  it('sorts all row kinds newest first', () => {
    const rows = listPresencePanelRows(
      seed({
        bundles: [
          { createdAt: NOW - 3 * HOUR, presenceSessionId: 'old-sess' },
          { createdAt: NOW - HOUR }
        ],
        signals: [
          signal('oldq', NOW - 3 * HOUR, { presenceSessionId: 'old-sess' }),
          signal('legacyq', NOW - HOUR + 200),
          signal('newest', NOW, { source: 'arrival_notice' }),
          signal('middle', NOW - 2 * HOUR, { source: 'ritual_chip' })
        ]
      })
    );
    assert.deepEqual(
      rows.map((r) => r.kind),
      ['standalone_signal', 'legacy_reflection', 'standalone_signal', 'reflection_session']
    );
    for (let i = 1; i < rows.length; i++) {
      assert.ok(rows[i - 1].sortAt >= rows[i].sortAt);
    }
  });

  it('gives every row a unique id', () => {
    const rows = listPresencePanelRows(
      seed({
        bundles: [
          { createdAt: NOW - HOUR, presenceSessionId: 's1' },
          { createdAt: NOW - 2 * HOUR }
        ],
        signals: [
          signal('q', NOW - HOUR, { presenceSessionId: 's1' }),
          signal('lq', NOW - 2 * HOUR + 100),
          signal('a', NOW, { source: 'arrival_notice' })
        ]
      })
    );
    const ids = rows.map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(rows.length, 3);
  });

  it('drops signals with unknown sources or missing content (storage normalization)', () => {
    const rows = listPresencePanelRows(
      seed({
        signals: [
          signal('bad-src', NOW, { source: 'unknown_source' }),
          { id: 'no-content', at: iso(NOW), source: 'arrival_notice' },
          signal('ok', NOW, { source: 'arrival_notice' })
        ]
      })
    );
    assert.deepEqual(rows.map((r) => r.signalId), ['ok']);
  });

  it('is deterministic across repeated calls', () => {
    const storage = seed({
      bundles: [{ createdAt: NOW, presenceSessionId: 's' }],
      signals: [
        signal('q', NOW, { presenceSessionId: 's' }),
        signal('a', NOW - 1000, { source: 'arrival_notice' })
      ]
    });
    assert.deepEqual(listPresencePanelRows(storage), listPresencePanelRows(storage));
  });
});
