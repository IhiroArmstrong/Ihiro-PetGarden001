/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * YPE signal layer reads T108 `readGrowthStateV1` as local-only anonymized
 * structured growth signals (sibling of the H.3 V1 five-key `signals`).
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildYpeGrowthSignals,
  buildYpePersonalizationSignals,
  emptyYpeGrowthSignals
} from './ypePersonalizationSignals.js';
import { GROWTH_STATE_STORAGE_KEY } from './growthState/growthStateStore.js';
import { LOTUS_POND_STORAGE_KEY } from './LotusPondStore.js';
import {
  validatePersonalizationStatePack,
  YPE_PACK_SCHEMA_VERSION
} from './ypePersonalizationPack.js';

const FOCUS_KEY = 'focus-tiger.growth-journey-focus-stage.v1';
const ORIENT_KEY = 'focus-tiger.cold-start-goal-choice.v1';
const now = () => new Date(2026, 11, 26, 12, 0, 0);

const FIVE_KEYS = [
  'companion_style_preference',
  'focus_return_rate',
  'intervention_preference',
  'practice_day_count_window',
  'reflection_frequency'
];

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    writes: 0,
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      this.writes += 1;
      map.set(k, String(v));
    },
    removeItem(k) {
      this.writes += 1;
      map.delete(k);
    }
  };
}

function growthState({ consent = true, goals = [] } = {}) {
  return JSON.stringify({
    v: 1,
    goalsConsentAt: consent ? 1700000000000 : null,
    goals,
    derivedSuppress: { adaptation: false }
  });
}

const SECRET_GOAL = 'SECRET-GOAL-finish-thesis-by-March';
const SECRET_GOAL_2 = 'SECRET-GOAL-call-mom-weekly';
const SECRET_REFLECTION = 'SECRET-REFLECTION-private-note';
const SECRET_ID = 'goal-uuid-SECRETID';

describe('ypePersonalizationSignals growth-state wiring', () => {
  it('reads consented goal counts, growth stage, Your Focus and orientation as structured ids', () => {
    const s = memoryStorage({
      [GROWTH_STATE_STORAGE_KEY]: growthState({
        goals: [
          { id: 'g1', text: 'a goal', status: 'active', createdAt: 1 },
          { id: 'g2', text: 'b goal', status: 'done', createdAt: 1, completedAt: 2 },
          { id: 'g3', text: 'c goal', status: 'active', createdAt: 1 }
        ]
      }),
      [FOCUS_KEY]: JSON.stringify({ focusStage: 'steady', reflection: 'note' }),
      [ORIENT_KEY]: 'mindfulness',
      [LOTUS_POND_STORAGE_KEY]: JSON.stringify({ scoreEligibleLifetimeMinutes: 5000 })
    });
    const r = buildYpePersonalizationSignals(s, now);
    assert.deepEqual(r.growthSignals, {
      authorized_goals_consented: true,
      authorized_goal_count: 3,
      authorized_goal_active_count: 2,
      authorized_goal_done_count: 1,
      growth_stage_id: 'integrated',
      your_focus_stage_id: 'steady',
      orientation_id: 'mindfulness'
    });
    assert.equal(s.writes, 0);
  });

  it('maps each D1–D5 / browse orientation id and drops unknown or legacy values', () => {
    for (const id of ['study-work', 'breath', 'mindfulness', 'confide', 'browse', 'growth-journey']) {
      const s = memoryStorage({ [ORIENT_KEY]: id });
      assert.equal(buildYpePersonalizationSignals(s, now).growthSignals.orientation_id, id);
    }
    for (const bad of ['focus', 'calm', 'My custom orientation', '', '{"x":1}', '__proto__']) {
      const s = memoryStorage({ [ORIENT_KEY]: bad });
      assert.equal(buildYpePersonalizationSignals(s, now).growthSignals.orientation_id, null);
    }
  });

  it('reads Your Focus stored as plain stage string and rejects unknown stages', () => {
    assert.equal(
      buildYpeGrowthSignals(memoryStorage({ [FOCUS_KEY]: 'notice' })).your_focus_stage_id,
      'notice'
    );
    assert.equal(
      buildYpeGrowthSignals(memoryStorage({ [FOCUS_KEY]: JSON.stringify('practice') })).your_focus_stage_id,
      'practice'
    );
    for (const bad of ['{bad', JSON.stringify({ focusStage: 'legend' }), JSON.stringify({ reflection: 'x' }), 'null', '[]']) {
      assert.equal(buildYpeGrowthSignals(memoryStorage({ [FOCUS_KEY]: bad })).your_focus_stage_id, null);
    }
  });

  it('growth stage follows eligible minutes and stays a known enum', () => {
    const fresh = buildYpeGrowthSignals(memoryStorage({}), now());
    assert.equal(fresh.growth_stage_id, 'begin');
  });

  it('does not count goals when consent was never granted', () => {
    const s = memoryStorage({
      [GROWTH_STATE_STORAGE_KEY]: growthState({
        consent: false,
        goals: [{ id: 'g1', text: SECRET_GOAL, status: 'active', createdAt: 1 }]
      })
    });
    const g = buildYpePersonalizationSignals(s, now).growthSignals;
    assert.equal(g.authorized_goals_consented, false);
    assert.equal(g.authorized_goal_count, 0);
    assert.equal(g.authorized_goal_active_count, 0);
  });

  it('never leaks raw user free text, goal ids or reflection text', () => {
    const s = memoryStorage({
      [GROWTH_STATE_STORAGE_KEY]: growthState({
        goals: [
          { id: SECRET_ID, text: SECRET_GOAL, status: 'active', createdAt: 1 },
          { id: 'g2', text: SECRET_GOAL_2, status: 'done', createdAt: 1 }
        ]
      }),
      [FOCUS_KEY]: JSON.stringify({ focusStage: 'practice', reflection: SECRET_REFLECTION }),
      [ORIENT_KEY]: 'confide',
      'focus-tiger.journey-log.v1': JSON.stringify({
        entries: [{ at: '2026-12-26T08:00:00', minutes: 10, reflect: true, note: 'SECRET-DIARY' }]
      })
    });
    const r = buildYpePersonalizationSignals(s, now);
    const serialized = JSON.stringify(r);
    for (const secret of [SECRET_GOAL, SECRET_GOAL_2, SECRET_REFLECTION, SECRET_ID, 'SECRET-DIARY']) {
      assert.equal(serialized.includes(secret), false, secret);
    }
    assert.equal(r.growthSignals.authorized_goal_count, 2);
    for (const v of Object.values(r.growthSignals)) {
      assert.ok(
        v === null || typeof v === 'boolean' || typeof v === 'number' ||
          ['begin', 'notice', 'practice', 'steady', 'integrated', 'study-work', 'breath', 'mindfulness', 'confide', 'browse', 'growth-journey'].includes(v)
      );
    }
  });

  it('falls back cleanly on missing, empty, corrupt or throwing storage', () => {
    assert.deepEqual(buildYpePersonalizationSignals(null, now).growthSignals, emptyYpeGrowthSignals());
    assert.deepEqual(buildYpePersonalizationSignals(undefined, now).growthSignals, emptyYpeGrowthSignals());
    assert.deepEqual(buildYpePersonalizationSignals({}, now).growthSignals, emptyYpeGrowthSignals());

    const throwing = {
      getItem() {
        throw new Error('storage blocked');
      }
    };
    const t = buildYpePersonalizationSignals(throwing, now);
    assert.equal(t.growthSignals.authorized_goal_count, 0);
    assert.equal(t.growthSignals.your_focus_stage_id, null);
    assert.equal(t.growthSignals.orientation_id, null);

    const corrupt = memoryStorage({
      [GROWTH_STATE_STORAGE_KEY]: '{corrupt',
      [FOCUS_KEY]: '{corrupt',
      [ORIENT_KEY]: '{corrupt',
      [LOTUS_POND_STORAGE_KEY]: '{corrupt',
      'focus-tiger.practice-days.v1': '{corrupt'
    });
    const c = buildYpePersonalizationSignals(corrupt, now).growthSignals;
    assert.equal(c.authorized_goals_consented, false);
    assert.equal(c.authorized_goal_count, 0);
    assert.equal(c.growth_stage_id, 'begin');
    assert.equal(c.your_focus_stage_id, null);
    assert.equal(c.orientation_id, null);
  });

  it('keeps the uploaded H.3 V1 five-key signals and fingerprint unchanged', () => {
    const base = {
      'focus-tiger.journey-log.v1': JSON.stringify({
        entries: [{ at: '2026-12-26T08:00:00', minutes: 10, reflect: true }]
      })
    };
    const without = buildYpePersonalizationSignals(memoryStorage(base), now);
    const withGrowth = buildYpePersonalizationSignals(
      memoryStorage({
        ...base,
        [GROWTH_STATE_STORAGE_KEY]: growthState({
          goals: [{ id: 'g1', text: SECRET_GOAL, status: 'active', createdAt: 1 }]
        }),
        [FOCUS_KEY]: JSON.stringify({ focusStage: 'steady' }),
        [ORIENT_KEY]: 'study-work'
      }),
      now
    );
    assert.deepEqual(Object.keys(withGrowth.signals).sort(), FIVE_KEYS);
    assert.deepEqual(withGrowth.signals, without.signals);
    assert.equal(withGrowth.fingerprint, without.fingerprint);
    assert.equal(withGrowth.fingerprint.includes('growth'), false);
    assert.equal(withGrowth.growthSignals.orientation_id, 'study-work');
  });

  it('does not affect PersonalizationStatePack validation', () => {
    const pack = {
      schemaVersion: YPE_PACK_SCHEMA_VERSION,
      packVersion: 1,
      issuedAt: new Date(Date.now() - 1000).toISOString(),
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
      companionStyle: 'default',
      patternInsights: ['returns_often']
    };
    assert.equal(validatePersonalizationStatePack(pack).ok, true);
    const r = buildYpePersonalizationSignals(memoryStorage({}), now);
    assert.equal(validatePersonalizationStatePack({ ...pack, growthSignals: r.growthSignals }).ok, false);
  });
});
