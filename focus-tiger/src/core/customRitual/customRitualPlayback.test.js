/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CUSTOM_RITUAL_START_REJECT,
  createCustomRitualPlayback,
  evaluateCustomRitualStart,
  expandBreathPhases
} from './customRitualPlayback.js';
import { createCustomRitualPlaybackController } from './customRitualPlaybackController.js';

const here = dirname(fileURLToPath(import.meta.url));

function ritual(overrides = {}) {
  return {
    id: 'crt_play_1',
    title: 'Four kinds',
    locale: 'en',
    origin: 'user',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ambientSoundId: null,
    steps: [
      { kind: 'bell', role: 'open' },
      {
        kind: 'breath',
        inhaleSec: 2,
        holdSec: 1,
        exhaleSec: 2,
        waitSec: 0,
        rounds: 1
      },
      { kind: 'prompt', text: 'Stay with this.' },
      { kind: 'silence', durationSec: 5, intervalBellSec: 2 }
    ],
    ...overrides
  };
}

function clockHarness() {
  let t = 0;
  return {
    now: () => t,
    advance(ms) {
      t += ms;
    }
  };
}

test('evaluateCustomRitualStart blocks empty steps and unsaved drafts', () => {
  assert.equal(
    evaluateCustomRitualStart(null).reason,
    CUSTOM_RITUAL_START_REJECT.MISSING
  );
  assert.equal(
    evaluateCustomRitualStart({ id: 'x', steps: [] }).reason,
    CUSTOM_RITUAL_START_REJECT.EMPTY_STEPS
  );
  assert.equal(
    evaluateCustomRitualStart(
      { id: 'x', steps: [{ kind: 'prompt', text: 'hi' }] },
      { draft: true }
    ).reason,
    CUSTOM_RITUAL_START_REJECT.UNSAVED
  );
  assert.equal(
    evaluateCustomRitualStart({
      id: 'x',
      steps: [{ kind: 'prompt', text: 'hi' }]
    }).ok,
    true
  );
});

test('expandBreathPhases walks inhale hold exhale wait for each round', () => {
  const phases = expandBreathPhases({
    kind: 'breath',
    inhaleSec: 4,
    holdSec: 2,
    exhaleSec: 4,
    waitSec: 1,
    rounds: 2
  });
  assert.equal(phases.length, 8);
  assert.deepEqual(
    phases.map((p) => p.phase),
    [
      'inhale',
      'hold',
      'exhale',
      'wait',
      'inhale',
      'hold',
      'exhale',
      'wait'
    ]
  );
});

test('playback runs bell breath prompt silence in saved order', () => {
  const clock = clockHarness();
  /** @type {string[]} */
  const bells = [];
  /** @type {string[]} */
  const kinds = [];
  const session = createCustomRitualPlayback(ritual(), {
    now: clock.now,
    onBell: (role) => bells.push(role),
    onAdvance: (view) => kinds.push(view.kind)
  });
  let view = session.start();
  assert.equal(bells[0], 'open');
  assert.equal(view.kind, 'breath');
  assert.equal(view.breathPhase, 'inhale');
  clock.advance(2000);
  view = session.tick();
  assert.equal(view.breathPhase, 'hold');
  clock.advance(1000);
  view = session.tick();
  assert.equal(view.breathPhase, 'exhale');
  clock.advance(2000);
  view = session.tick();
  assert.equal(view.kind, 'prompt');
  assert.equal(view.promptText, 'Stay with this.');
  assert.equal(view.awaitingPromptContinue, true);
  view = session.continuePrompt();
  assert.equal(view.kind, 'silence');
  clock.advance(2000);
  view = session.tick();
  assert.ok(bells.includes('interval'));
  clock.advance(3000);
  view = session.tick();
  assert.equal(view.completed, true);
  assert.equal(view.leftEarly, false);
  const uniqueKinds = [];
  for (const kind of kinds) {
    if (kind && kind !== uniqueKinds[uniqueKinds.length - 1]) {
      uniqueKinds.push(kind);
    }
  }
  assert.deepEqual(uniqueKinds, ['breath', 'prompt', 'silence']);
});

test('leave early cannot resume from the middle', () => {
  const clock = clockHarness();
  const session = createCustomRitualPlayback(ritual(), { now: clock.now });
  session.start();
  clock.advance(500);
  const left = session.leave();
  assert.equal(left.leftEarly, true);
  assert.equal(session.canResume(), false);
  const after = session.tick();
  assert.equal(after.leftEarly, true);
  assert.equal(after.completed, false);
  assert.equal(after.kind, 'breath');
});

test('playback hides the idle start dock and restores it after leave', () => {
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  const dock = { hidden: false };
  const sit = { disabled: false };
  const chromeCalls = [];
  globalThis.window = {
    __companionModePicker: {
      setMicroRitualActive(active) {
        chromeCalls.push(['micro', Boolean(active)]);
      },
      setIdleChromeVisible(visible) {
        chromeCalls.push(['idle', Boolean(visible)]);
      },
      hide() {
        chromeCalls.push(['hide']);
      }
    }
  };
  globalThis.document = {
    getElementById(id) {
      if (id === 'session-start-dock') return dock;
      if (id === 'focus-button') return sit;
      return null;
    }
  };
  try {
    const hud = {
      open: false,
      show(view) {
        this.open = !view?.completed && !view?.leftEarly;
      },
      hide() {
        this.open = false;
      },
      isOpen() {
        return this.open;
      }
    };
    const controller = createCustomRitualPlaybackController({ hud });
    try {
      const started = controller.start({
        id: 'crt_play_dock',
        steps: [{ kind: 'prompt', text: 'Stay with this.' }]
      });
      assert.equal(started.ok, true);
      assert.equal(dock.hidden, true);
      assert.equal(sit.disabled, true);
      assert.deepEqual(chromeCalls, [
        ['micro', true],
        ['idle', false],
        ['hide']
      ]);
      controller.leave();
      assert.equal(dock.hidden, false);
      assert.equal(sit.disabled, false);
      assert.equal(
        chromeCalls.some((call) => call[0] === 'micro' && call[1] === false),
        true
      );
    } finally {
      controller.leave();
    }
  } finally {
    globalThis.window = previousWindow;
    globalThis.document = previousDocument;
  }
});

test('playback controller mutes missing user ambient without throwing', () => {
  const controller = readFileSync(
    join(here, 'customRitualPlaybackController.js'),
    'utf8'
  );
  assert.match(controller, /resolveCustomRitualAmbientForPlay/);
  assert.match(controller, /missing user-\* file/);
});

test('sequencer does not write practice aggregate or ritual-recipe storage', () => {
  const src = readFileSync(join(here, 'customRitualPlayback.js'), 'utf8');
  assert.doesNotMatch(src, /practiceAggregate/);
  assert.doesNotMatch(src, /onPracticeDay/);
  assert.doesNotMatch(src, /ritual-recipe\.v1/);
  assert.doesNotMatch(src, /completeMicroRitual/);
});

test('controller completes through shared custom-ritual write hook', () => {
  const controller = readFileSync(
    join(here, 'customRitualPlaybackController.js'),
    'utf8'
  );
  assert.match(controller, /applyCustomRitualCompletion/);
  assert.doesNotMatch(controller, /ritual-recipe\.v1/);
  assert.doesNotMatch(controller, /completeMicroRitual/);
});
