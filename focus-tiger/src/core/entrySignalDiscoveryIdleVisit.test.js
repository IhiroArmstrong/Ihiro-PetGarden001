/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 4 — direct unit tests for
 * `entrySignalDiscoveryIdleVisit.js` (UJ-36 轻引导：额头提示、薄荷绿小点).
 *
 * The gate counts Idle "visits" so discovery dots / auto hints can yield when
 * an entry has been ignored. One visit = a transition from non-idle into idle.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createDiscoveryIdleVisitGate } from './entrySignalDiscoveryIdleVisit.js';

const STATES = Object.freeze({
  IDLE: 'idle',
  DORMANT: 'dormant',
  FOCUSING: 'focusing',
  RISING: 'rising'
});

function makeGate(initial = {}) {
  const ctx = {
    scene: { ...(initial.scene || {}) },
    state: initial.state ?? STATES.IDLE
  };
  const gate = createDiscoveryIdleVisitGate({
    getScene: initial.getScene ?? (() => ctx.scene),
    getAppState: initial.getAppState ?? (() => ctx.state),
    STATES
  });
  return { gate, ctx };
}

describe('createDiscoveryIdleVisitGate · initial and repeated idle', () => {
  it('starts at generation 0 before any bump', () => {
    const { gate } = makeGate();
    assert.equal(gate.getVisitGen(), 0);
  });

  it('first bump while Idle counts visit 1', () => {
    const { gate } = makeGate();
    assert.equal(gate.bumpBeforeHintSync(), 1);
    assert.equal(gate.getVisitGen(), 1);
  });

  it('staying Idle across many syncs does not increment again', () => {
    const { gate } = makeGate();
    gate.bumpBeforeHintSync();
    for (let i = 0; i < 10; i += 1) {
      assert.equal(gate.bumpBeforeHintSync(), 1);
    }
    assert.equal(gate.getVisitGen(), 1);
  });

  it('first bump while Dormant also counts as an idle-like visit', () => {
    const { gate } = makeGate({ state: STATES.DORMANT });
    assert.equal(gate.bumpBeforeHintSync(), 1);
  });

  it('moving between Idle and Dormant without leaving idle is the same visit', () => {
    const { gate, ctx } = makeGate();
    gate.bumpBeforeHintSync();
    ctx.state = STATES.DORMANT;
    assert.equal(gate.bumpBeforeHintSync(), 1);
    ctx.state = STATES.IDLE;
    assert.equal(gate.bumpBeforeHintSync(), 1);
  });

  it('getVisitGen is read-only and repeatable', () => {
    const { gate } = makeGate();
    gate.bumpBeforeHintSync();
    assert.equal(gate.getVisitGen(), 1);
    assert.equal(gate.getVisitGen(), 1);
  });
});

describe('createDiscoveryIdleVisitGate · leave and re-enter idle', () => {
  it('leaving idle via app state and returning starts a new visit', () => {
    const { gate, ctx } = makeGate();
    assert.equal(gate.bumpBeforeHintSync(), 1);
    ctx.state = STATES.FOCUSING;
    assert.equal(gate.bumpBeforeHintSync(), 1, 'non-idle bump keeps the count');
    ctx.state = STATES.IDLE;
    assert.equal(gate.bumpBeforeHintSync(), 2);
  });

  it('first bump while non-idle does not count, entering idle later counts 1', () => {
    const { gate, ctx } = makeGate({ state: STATES.FOCUSING });
    assert.equal(gate.bumpBeforeHintSync(), 0);
    ctx.state = STATES.IDLE;
    assert.equal(gate.bumpBeforeHintSync(), 1);
  });

  it('counts one visit per leave/return cycle', () => {
    const { gate, ctx } = makeGate();
    for (let cycle = 1; cycle <= 5; cycle += 1) {
      assert.equal(gate.bumpBeforeHintSync(), cycle);
      ctx.state = STATES.RISING;
      gate.bumpBeforeHintSync();
      ctx.state = STATES.IDLE;
    }
    assert.equal(gate.bumpBeforeHintSync(), 6);
  });

  const blockers = [
    'isFocusing',
    'reflectionOpen',
    'arrivalOpen',
    'microRitualOpen',
    'honestyBridgeVisible'
  ];

  for (const key of blockers) {
    it(`scene.${key} = true ends the idle visit; clearing it starts a new one`, () => {
      const { gate, ctx } = makeGate();
      assert.equal(gate.bumpBeforeHintSync(), 1);
      ctx.scene[key] = true;
      assert.equal(gate.bumpBeforeHintSync(), 1);
      ctx.scene[key] = false;
      assert.equal(gate.bumpBeforeHintSync(), 2);
    });
  }

  it('several blockers at once still count as one non-idle stretch', () => {
    const { gate, ctx } = makeGate();
    gate.bumpBeforeHintSync();
    ctx.scene.isFocusing = true;
    gate.bumpBeforeHintSync();
    ctx.scene.reflectionOpen = true;
    ctx.scene.isFocusing = false;
    gate.bumpBeforeHintSync();
    ctx.scene.reflectionOpen = false;
    assert.equal(gate.bumpBeforeHintSync(), 2);
  });

  it('a blocker flag together with DORMANT is not idle', () => {
    const { gate, ctx } = makeGate({ state: STATES.DORMANT });
    ctx.scene.arrivalOpen = true;
    assert.equal(gate.bumpBeforeHintSync(), 0);
  });

  it('truthy non-boolean blocker values also end idle', () => {
    const { gate, ctx } = makeGate();
    gate.bumpBeforeHintSync();
    ctx.scene.microRitualOpen = 1;
    assert.equal(gate.bumpBeforeHintSync(), 1);
    ctx.scene.microRitualOpen = 0;
    assert.equal(gate.bumpBeforeHintSync(), 2);
  });

  it('unrelated scene fields do not affect idle detection', () => {
    const { gate, ctx } = makeGate({ scene: { somethingElse: true } });
    assert.equal(gate.bumpBeforeHintSync(), 1);
    ctx.scene.another = 'x';
    assert.equal(gate.bumpBeforeHintSync(), 1);
  });
});

describe('createDiscoveryIdleVisitGate · malformed scene / state', () => {
  it('null or undefined scene is treated as an empty (idle-like) scene', () => {
    for (const scene of [null, undefined]) {
      const gate = createDiscoveryIdleVisitGate({
        getScene: () => scene,
        getAppState: () => STATES.IDLE,
        STATES
      });
      assert.equal(gate.bumpBeforeHintSync(), 1);
    }
  });

  it('missing getScene falls back to an empty scene', () => {
    const gate = createDiscoveryIdleVisitGate({
      getAppState: () => STATES.IDLE,
      STATES
    });
    assert.equal(gate.bumpBeforeHintSync(), 1);
  });

  it('unknown, empty or non-string app states are never idle', () => {
    for (const state of ['', 'unknown', undefined, null, 0, 'IDLE']) {
      const gate = createDiscoveryIdleVisitGate({
        getScene: () => ({}),
        getAppState: () => state,
        STATES
      });
      assert.equal(gate.bumpBeforeHintSync(), 0, String(state));
      assert.equal(gate.getVisitGen(), 0);
    }
  });

  it('independent gates keep independent counters', () => {
    const a = makeGate();
    const b = makeGate({ state: STATES.FOCUSING });
    a.gate.bumpBeforeHintSync();
    a.ctx.state = STATES.FOCUSING;
    a.gate.bumpBeforeHintSync();
    a.ctx.state = STATES.IDLE;
    a.gate.bumpBeforeHintSync();
    assert.equal(a.gate.getVisitGen(), 2);
    assert.equal(b.gate.getVisitGen(), 0);
  });
});
