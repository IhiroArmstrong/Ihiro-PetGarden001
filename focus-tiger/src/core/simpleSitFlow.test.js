/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  SIMPLE_SIT_DEFAULT_DURATION_SEC,
  SIMPLE_SIT_DURATION_PRESETS_SEC,
  SIMPLE_SIT_STEPS,
  SIMPLE_SIT_STEP_IDS,
  createSimpleSitFlow,
  normalizeSimpleSitDurationSec,
  simpleSitStepStartsSec
} from './simpleSitFlow.js';

describe('simpleSitFlow five-step core', () => {
  it('defines the five steps in order with copy keys and voice only at opening / closing', () => {
    assert.deepEqual([...SIMPLE_SIT_STEP_IDS], [
      'transition',
      'settle',
      'awareness',
      'let-thoughts-pass',
      'closing'
    ]);
    assert.equal(SIMPLE_SIT_STEPS.length, 5);
    SIMPLE_SIT_STEPS.forEach((step, i) => {
      assert.equal(step.index, i);
      assert.equal(step.id, SIMPLE_SIT_STEP_IDS[i]);
      assert.match(step.titleKey, /^SIMPLE_SIT_STEP_/);
      assert.match(step.bodyKey, /^SIMPLE_SIT_STEP_/);
      assert.ok(Object.isFrozen(step));
    });
    assert.equal(SIMPLE_SIT_STEPS[0].voiceKey, 'SIMPLE_SIT_VOICE_OPENING');
    assert.equal(SIMPLE_SIT_STEPS[4].voiceKey, 'SIMPLE_SIT_VOICE_CLOSING');
    for (const step of SIMPLE_SIT_STEPS.slice(1, 4)) assert.equal(step.voiceKey, null);
    const weightSum = SIMPLE_SIT_STEPS.reduce((a, s) => a + s.weight, 0);
    assert.ok(Math.abs(weightSum - 1) < 1e-9);
  });

  it('defaults to 180 s and offers 1 / 3 / 5 minute presets', () => {
    assert.equal(SIMPLE_SIT_DEFAULT_DURATION_SEC, 180);
    assert.deepEqual([...SIMPLE_SIT_DURATION_PRESETS_SEC], [60, 180, 300]);
    const s = createSimpleSitFlow().getState();
    assert.equal(s.durationSec, 180);
    assert.equal(s.durationMinutes, 3);
    assert.equal(s.isPresetDuration, true);
    assert.equal(s.stepId, 'transition');
    assert.equal(s.status, 'idle');
    assert.equal(s.musicEnabled, false);
  });

  it('accepts any positive external duration such as Weekend Stillness 600 s', () => {
    const flow = createSimpleSitFlow({ durationSec: 600 });
    assert.equal(flow.getState().durationSec, 600);
    assert.equal(flow.getState().durationMinutes, 10);
    assert.equal(flow.getState().isPresetDuration, false);
    assert.equal(createSimpleSitFlow({ durationSec: 90 }).getState().durationSec, 90);
    for (const bad of [0, -5, NaN, Infinity, 'abc', null, undefined, {}]) {
      assert.equal(normalizeSimpleSitDurationSec(bad), 180, String(bad));
    }
    assert.equal(normalizeSimpleSitDurationSec('300'), 300);
  });

  it('switches duration at runtime and keeps an invalid value unchanged', () => {
    const flow = createSimpleSitFlow();
    for (const sec of SIMPLE_SIT_DURATION_PRESETS_SEC) {
      assert.equal(flow.setDuration(sec).durationSec, sec);
    }
    assert.equal(flow.setDuration(600).durationSec, 600);
    assert.equal(flow.setDuration(-1).durationSec, 600);
  });

  it('toggles optional background music and notifies listeners', () => {
    const calls = [];
    const flow = createSimpleSitFlow({ onMusicChange: (on) => calls.push(on) });
    assert.equal(flow.getState().musicEnabled, false);
    assert.equal(flow.setMusicEnabled(true).musicEnabled, true);
    assert.equal(flow.toggleMusic().musicEnabled, false);
    assert.equal(flow.setMusicEnabled('yes').musicEnabled, false);
    assert.deepEqual(calls, [true, false]);
    assert.equal(createSimpleSitFlow({ musicEnabled: true }).getState().musicEnabled, true);
  });

  it('advances manually, goes back, and jumps to a named step', () => {
    const steps = [];
    const flow = createSimpleSitFlow({ onStepChange: (step) => steps.push(step.id) });
    flow.start();
    assert.equal(flow.next().stepId, 'settle');
    assert.equal(flow.next().stepId, 'awareness');
    assert.equal(flow.prev().stepId, 'settle');
    assert.equal(flow.goTo('let-thoughts-pass').stepId, 'let-thoughts-pass');
    assert.equal(flow.goTo(4).stepId, 'closing');
    assert.equal(flow.goTo('nope').stepId, 'closing');
    assert.equal(flow.goTo(99).stepId, 'closing');
    assert.equal(flow.prev().stepId, 'let-thoughts-pass');
    flow.goTo('transition');
    assert.equal(flow.prev().stepId, 'transition');
    assert.deepEqual(steps, [
      'settle',
      'awareness',
      'settle',
      'let-thoughts-pass',
      'closing',
      'let-thoughts-pass',
      'transition'
    ]);
  });

  it('advances naturally with elapsed time and completes at the end', () => {
    const completed = [];
    const flow = createSimpleSitFlow({ durationSec: 100, onComplete: (s) => completed.push(s.stepId) });
    const starts = simpleSitStepStartsSec(100);
    assert.equal(starts.length, 5);
    assert.equal(starts[0], 0);
    flow.tick(50);
    assert.equal(flow.getState().stepId, 'transition', 'idle does not advance');
    flow.start();
    const seen = ['transition'];
    for (let i = 0; i < 100; i += 1) {
      const s = flow.tick(1);
      if (seen[seen.length - 1] !== s.stepId) seen.push(s.stepId);
    }
    assert.deepEqual(seen, [...SIMPLE_SIT_STEP_IDS]);
    const end = flow.getState();
    assert.equal(end.status, 'completed');
    assert.equal(end.completed, true);
    assert.equal(end.progress, 1);
    assert.deepEqual(completed, ['closing']);
    flow.tick(10);
    assert.equal(completed.length, 1, 'completion fires once');
  });

  it('manual next from closing completes; reset keeps duration and music', () => {
    let completed = 0;
    const flow = createSimpleSitFlow({ durationSec: 300, musicEnabled: true, onComplete: () => (completed += 1) });
    flow.start();
    flow.goTo('closing');
    assert.equal(flow.getState().isLastStep, true);
    const done = flow.next();
    assert.equal(done.completed, true);
    assert.equal(completed, 1);
    assert.equal(flow.next().completed, true);
    assert.equal(completed, 1);
    const r = flow.reset();
    assert.equal(r.stepId, 'transition');
    assert.equal(r.status, 'idle');
    assert.equal(r.elapsedSec, 0);
    assert.equal(r.durationSec, 300);
    assert.equal(r.musicEnabled, true);
    flow.start();
    flow.goTo('closing');
    flow.next();
    assert.equal(completed, 2, 'completion can fire again after reset');
    const all = flow.resetAll();
    assert.equal(all.durationSec, 300);
  });

  it('manual forward is not pulled back by the natural clock', () => {
    const flow = createSimpleSitFlow({ durationSec: 180 });
    flow.start();
    flow.goTo('awareness');
    flow.prev();
    flow.next();
    flow.tick(1);
    assert.equal(flow.getState().stepId, 'awareness');
  });

  it('autoAdvance false keeps steps manual', () => {
    const flow = createSimpleSitFlow({ autoAdvance: false });
    flow.start();
    flow.tick(1000);
    assert.equal(flow.getState().stepId, 'transition');
    assert.equal(flow.getState().completed, false);
  });

  it('snapshots are frozen and core never imports UI', () => {
    const flow = createSimpleSitFlow();
    assert.ok(Object.isFrozen(flow.getState()));
    const reasons = [];
    const off = flow.onChange((_s, reason) => reasons.push(reason));
    flow.start();
    off();
    flow.pause();
    assert.deepEqual(reasons, ['start']);
    const src = readFileSync(new URL('./simpleSitFlow.js', import.meta.url), 'utf8');
    assert.doesNotMatch(src, /from\s+['"][^'"]*\/ui\//);
  });
});
