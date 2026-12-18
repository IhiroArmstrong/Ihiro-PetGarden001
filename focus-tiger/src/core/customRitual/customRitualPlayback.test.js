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
import {
  AmbientSoundscapeController,
  DEFAULT_AMBIENT_TRACK_ID
} from '../../audio/AmbientSoundscapeController.js';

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

test('playback controller mutes missing user ambient without throwing', async () => {
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  const audio = {
    loop: false,
    src: '',
    paused: true,
    muted: false,
    volume: 1,
    currentTime: 0,
    addEventListener() {},
    removeEventListener() {},
    async play() {
      this.paused = false;
    },
    pause() {
      this.paused = true;
    },
    load() {},
    removeAttribute(name) {
      if (name === 'src') this.src = '';
    }
  };
  const ambient = new AmbientSoundscapeController({
    audio,
    storage: {
      getItem() {
        return null;
      },
      setItem() {}
    },
    mountToDocument: false,
    userLibrary: {
      async listMeta() {
        return [];
      },
      async resolveSrc() {
        return null;
      }
    }
  });
  const ephemeralCalls = [];
  const originalEphemeral = ambient.playTrackEphemeral.bind(ambient);
  ambient.playTrackEphemeral = async (trackId) => {
    ephemeralCalls.push(trackId);
    return originalEphemeral(trackId);
  };
  globalThis.window = { __ftAmbientSoundscape: ambient };
  globalThis.document = {
    getElementById() {
      return null;
    }
  };
  const hud = {
    show() {},
    hide() {},
    isOpen() {
      return true;
    }
  };
  const controller = createCustomRitualPlaybackController({ hud });
  try {
    assert.equal(typeof ambient.listKnownUserTrackIds, 'function');
    assert.deepEqual(await ambient.listKnownUserTrackIds(), []);
    const started = controller.start({
      id: 'crt_play_mute_user',
      steps: [{ kind: 'prompt', text: 'Stay with this.' }],
      ambientSoundId: 'user-missing-track'
    });
    assert.equal(started.ok, true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(ephemeralCalls, []);
    assert.equal(audio.src, '');
    assert.notEqual(audio.src, DEFAULT_AMBIENT_TRACK_ID);
    controller.leave();
  } finally {
    controller.leave();
    globalThis.window = previousWindow;
    globalThis.document = previousDocument;
  }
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

test('repeated leave() fires onLeave at most once and non-finite step fields do not stall', () => {
  let leaves = 0;
  let clock = 1000;
  const session = createCustomRitualPlayback(
    {
      id: 'crt_repeat_leave',
      title: 'Guard',
      ambientSoundId: null,
      steps: [{ kind: 'silence', durationSec: Number.NaN }]
    },
    {
      now: () => clock,
      onLeave: () => {
        leaves += 1;
      }
    }
  );
  session.start();
  clock += 1000;
  const afterTick = session.tick();
  assert.equal(afterTick.completed, true);

  const session2 = createCustomRitualPlayback(
    {
      id: 'crt_repeat_leave_2',
      title: 'Leave twice',
      ambientSoundId: null,
      steps: [{ kind: 'prompt', text: 'Hold' }]
    },
    {
      now: () => clock,
      onLeave: () => {
        leaves += 1;
      }
    }
  );
  session2.start();
  session2.leave();
  session2.leave();
  assert.equal(leaves, 1);

  const phases = expandBreathPhases({
    kind: 'breath',
    inhaleSec: 4,
    holdSec: 0,
    exhaleSec: 4,
    waitSec: 0,
    rounds: Number.POSITIVE_INFINITY
  });
  assert.equal(phases.length, 2);
});

test('controller does not re-show HUD or leak interval on synchronous bell-only completion', () => {
  let showCalls = 0;
  let hideCalls = 0;
  let open = false;
  const origSetInterval = globalThis.setInterval;
  const origClearInterval = globalThis.clearInterval;
  const leaked = new Set();
  globalThis.setInterval = (...args) => {
    const id = origSetInterval(...args);
    leaked.add(id);
    return id;
  };
  globalThis.clearInterval = (id) => {
    leaked.delete(id);
    return origClearInterval(id);
  };
  try {
    const controller = createCustomRitualPlaybackController({
      hud: {
        show: () => {
          showCalls += 1;
          open = true;
        },
        hide: () => {
          hideCalls += 1;
          open = false;
        },
        isOpen: () => open
      },
      storage: null
    });
    const res = controller.start({
      id: 'crt_bell_only',
      title: 'Bell Only',
      ambientSoundId: null,
      steps: [{ kind: 'bell', role: 'open' }]
    });
    assert.equal(res.ok, true);
    assert.equal(open, false);
    assert.equal(showCalls, 0);
    assert.equal(hideCalls, 1);
    assert.equal(leaked.size, 0);
  } finally {
    for (const id of leaked) origClearInterval(id);
    globalThis.setInterval = origSetInterval;
    globalThis.clearInterval = origClearInterval;
  }
});

test('controller cancels late async startAmbient when user leaves before track list resolves', async () => {
  let resolveIds;
  const played = [];
  let stopped = 0;
  const prevWin = globalThis.window;
  globalThis.window = {
    __ftAmbientSoundscape: {
      listKnownUserTrackIds: () =>
        new Promise((resolve) => {
          resolveIds = resolve;
        }),
      playTrackEphemeral: async (id) => {
        played.push(id);
      },
      stopPlaybackEphemeral: () => {
        stopped += 1;
      }
    }
  };
  try {
    const controller = createCustomRitualPlaybackController({
      hud: { show: () => {}, hide: () => {}, isOpen: () => false },
      storage: null
    });
    controller.start({
      id: 'crt_ambient_race',
      title: 'Race',
      ambientSoundId: 'user-track-1',
      steps: [{ kind: 'prompt', text: 'Stay' }]
    });
    controller.leave();
    resolveIds(['user-track-1']);
    await new Promise((r) => setTimeout(r, 10));
    assert.deepEqual(played, []);
    assert.ok(stopped >= 1);
  } finally {
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
  }
});
