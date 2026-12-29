/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T152-K1: grounding + reflection step blocks.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CUSTOM_RITUAL_STEP_KINDS,
  buildCustomRitualFromInput,
  migrateAndNormalizeLibrary,
  normalizeStepForLoad,
  validateStepsForWrite
} from './customRitualSchema.js';
import { createCustomRitualPlayback } from './customRitualPlayback.js';
import { createCustomRitualPlaybackController } from './customRitualPlaybackController.js';
import {
  parseSingleCustomRitualFile,
  serializeSingleCustomRitualFile,
  customRitualTotalDurationSec
} from './customRitualFileIoAndSort.js';
import {
  buildCustomRitualSharePayload,
  validateCustomRitualSharePayload
} from './customRitualSharePayload.js';
import {
  creditSecondsForCustomRitualSteps,
  customRitualDurationMinutes
} from './customRitualPracticeCredit.js';
import { applyCustomRitualCompletion } from './customRitualCompletion.js';
import {
  CUSTOM_RITUAL_EDITOR_STEP_KINDS,
  defaultStepForKind
} from './customRitualsLibraryEditorLogic.js';

function clockHarness() {
  let t = 1_000_000;
  return {
    now: () => t,
    advance(ms) {
      t += ms;
    }
  };
}

function ritual(steps, id = 'crt_t152') {
  return {
    id,
    title: 'T152',
    locale: 'en',
    origin: 'user',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ambientSoundId: null,
    steps
  };
}

const LEGACY_STEPS = [
  { kind: 'bell', role: 'open' },
  { kind: 'breath', inhaleSec: 4, holdSec: 2, exhaleSec: 4, waitSec: 0, rounds: 3 },
  { kind: 'prompt', text: 'Stay with this.' },
  { kind: 'silence', durationSec: 60, intervalBellSec: 20 },
  { kind: 'bell', role: 'close' }
];

test('T152-K1: step kinds add grounding and reflection, keeping the original four', () => {
  assert.deepEqual(
    [...CUSTOM_RITUAL_STEP_KINDS],
    ['breath', 'silence', 'bell', 'prompt', 'grounding', 'reflection']
  );
  assert.deepEqual(
    [...CUSTOM_RITUAL_EDITOR_STEP_KINDS],
    ['breath', 'silence', 'bell', 'prompt', 'grounding', 'reflection']
  );
  assert.deepEqual(defaultStepForKind('grounding'), { kind: 'grounding', durationSec: 60 });
  assert.deepEqual(defaultStepForKind('reflection'), { kind: 'reflection' });
  assert.deepEqual(defaultStepForKind('prompt'), { kind: 'prompt', text: '…' });
});

test('T152-K1: schema normalizes grounding defaults and optional cue', () => {
  const w = [];
  assert.deepEqual(normalizeStepForLoad({ kind: 'grounding' }, w), {
    kind: 'grounding',
    durationSec: 60
  });
  assert.deepEqual(
    normalizeStepForLoad({ kind: 'grounding', durationSec: 90, text: ' <b>Feel</b> your feet ' }, w),
    { kind: 'grounding', durationSec: 90, text: 'Feel your feet' }
  );
  assert.deepEqual(normalizeStepForLoad({ kind: 'grounding', durationSec: -3, text: '  ' }, w), {
    kind: 'grounding',
    durationSec: 60
  });
  assert.equal(normalizeStepForLoad({ kind: 'grounding', durationSec: 1e9 }, w).durationSec, 86400);
});

test('T152-K1: reflection is optional and never dropped for missing text', () => {
  const w = [];
  assert.deepEqual(normalizeStepForLoad({ kind: 'reflection' }, w), { kind: 'reflection' });
  assert.deepEqual(normalizeStepForLoad({ kind: 'reflection', text: 'One line?' }, w), {
    kind: 'reflection',
    text: 'One line?'
  });
  assert.deepEqual(normalizeStepForLoad({ kind: 'reflection', durationSec: 30 }, w), {
    kind: 'reflection',
    durationSec: 30
  });
  assert.deepEqual(normalizeStepForLoad({ kind: 'reflection', durationSec: 0 }, w), {
    kind: 'reflection'
  });
  const write = validateStepsForWrite([{ kind: 'reflection' }, { kind: 'grounding' }]);
  assert.equal(write.ok, true);
  assert.deepEqual(write.steps, [{ kind: 'reflection' }, { kind: 'grounding', durationSec: 60 }]);
});

test('T152-K1: legacy four kinds load and save byte-for-byte unchanged', () => {
  const loaded = migrateAndNormalizeLibrary({ schemaVersion: 1, rituals: [ritual(LEGACY_STEPS)] });
  assert.deepEqual(loaded.warnings, []);
  assert.deepEqual(loaded.library.rituals[0].steps, LEGACY_STEPS);
  const built = buildCustomRitualFromInput({ title: 'Legacy', locale: 'en', steps: LEGACY_STEPS });
  assert.equal(built.ok, true);
  assert.deepEqual(built.ritual.steps, LEGACY_STEPS);
});

test('T152-K1: playback times grounding, supports pause / resume / skip', () => {
  const clock = clockHarness();
  const session = createCustomRitualPlayback(
    ritual([
      { kind: 'grounding', durationSec: 60, text: 'Feel your feet.' },
      { kind: 'silence', durationSec: 5 }
    ]),
    { now: clock.now }
  );
  let view = session.start();
  assert.equal(view.kind, 'grounding');
  assert.equal(view.cueText, 'Feel your feet.');
  assert.equal(view.remainingSec, 60);
  clock.advance(10_000);
  view = session.tick();
  assert.equal(Math.round(view.remainingSec), 50);

  view = session.pause();
  assert.equal(view.paused, true);
  clock.advance(30_000);
  view = session.tick();
  assert.equal(view.kind, 'grounding');
  assert.equal(Math.round(view.remainingSec), 50);
  view = session.resume();
  assert.equal(view.paused, false);
  clock.advance(10_000);
  view = session.tick();
  assert.equal(Math.round(view.remainingSec), 40);

  view = session.skipStep();
  assert.equal(view.kind, 'silence');
  // skip does nothing on legacy kinds
  assert.equal(session.skipStep().kind, 'silence');
  clock.advance(5_000);
  view = session.tick();
  assert.equal(view.completed, true);
});

test('T152-K1: grounding runs to its end by timer', () => {
  const clock = clockHarness();
  const session = createCustomRitualPlayback(ritual([{ kind: 'grounding', durationSec: 60 }]), {
    now: clock.now
  });
  session.start();
  clock.advance(59_000);
  assert.equal(session.tick().completed, false);
  clock.advance(1_000);
  assert.equal(session.tick().completed, true);
});

test('T152-K1: reflection submit emits structured payload and completes', () => {
  const clock = clockHarness();
  const events = [];
  let completedView = null;
  const session = createCustomRitualPlayback(
    ritual([{ kind: 'silence', durationSec: 2 }, { kind: 'reflection', text: 'What stayed?' }]),
    {
      now: clock.now,
      onReflectionSubmit: (p) => events.push(p),
      onComplete: (v) => {
        completedView = v;
      }
    }
  );
  session.start();
  clock.advance(2_000);
  let view = session.tick();
  assert.equal(view.kind, 'reflection');
  assert.equal(view.awaitingReflection, true);
  assert.equal(view.cueText, 'What stayed?');
  clock.advance(600_000);
  view = session.tick();
  assert.equal(view.kind, 'reflection', 'no countdown: waits without blocking forever semantics');
  view = session.submitReflection('  I felt <i>calmer</i>. ');
  assert.equal(view.completed, true);
  assert.equal(completedView.completed, true);
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].step, { kind: 'reflection', text: 'What stayed?' });
  assert.equal(events[0].text, 'I felt calmer.');
  assert.equal(events[0].stepIndex, 1);
  assert.equal(events[0].ritualId, 'crt_t152');
  assert.equal(events[0].skipped, false);
  assert.equal(typeof events[0].completedAt, 'string');
  assert.ok(Number.isFinite(Date.parse(events[0].completedAt)));
});

test('T152-K1: reflection skip / empty submit completes; missing or throwing hook is silent', () => {
  const clock = clockHarness();
  const events = [];
  const s1 = createCustomRitualPlayback(ritual([{ kind: 'reflection' }]), {
    now: clock.now,
    onReflectionSubmit: (p) => events.push(p)
  });
  s1.start();
  const v1 = s1.skipReflection();
  assert.equal(v1.completed, true);
  assert.equal(v1.leftEarly, false);
  assert.equal(events[0].skipped, true);
  assert.equal(events[0].text, '');

  const s2 = createCustomRitualPlayback(ritual([{ kind: 'reflection' }]), {
    now: clock.now,
    onReflectionSubmit: (p) => events.push(p)
  });
  s2.start();
  assert.equal(s2.submitReflection('   ').completed, true);
  assert.equal(events[1].skipped, true);

  // no hook at all
  const s3 = createCustomRitualPlayback(ritual([{ kind: 'reflection' }]), { now: clock.now });
  s3.start();
  assert.equal(s3.submitReflection('hello').completed, true);

  // throwing hook
  const s4 = createCustomRitualPlayback(ritual([{ kind: 'reflection' }]), {
    now: clock.now,
    onReflectionSubmit: () => {
      throw new Error('listener boom');
    }
  });
  s4.start();
  assert.equal(s4.submitReflection('hello').completed, true);

  // submit outside reflection is a no-op
  const s5 = createCustomRitualPlayback(ritual([{ kind: 'prompt', text: 'Hi' }]), { now: clock.now });
  const v5 = s5.start();
  assert.equal(s5.submitReflection('x').kind, v5.kind);
  assert.equal(s5.skipReflection().awaitingPromptContinue, true);
});

test('T152-K1: reflection with optional countdown auto-skips when it runs out', () => {
  const clock = clockHarness();
  const events = [];
  const session = createCustomRitualPlayback(
    ritual([{ kind: 'reflection', durationSec: 20 }]),
    { now: clock.now, onReflectionSubmit: (p) => events.push(p) }
  );
  let view = session.start();
  assert.equal(view.remainingSec, 20);
  clock.advance(19_000);
  assert.equal(session.tick().completed, false);
  clock.advance(1_000);
  view = session.tick();
  assert.equal(view.completed, true);
  assert.equal(events[0].skipped, true);
});

function fakeHud() {
  return {
    views: [],
    open: false,
    show(v) {
      this.views.push(v);
      this.open = true;
    },
    hide() {
      this.open = false;
    },
    isOpen() {
      return this.open;
    }
  };
}

test('T152-K1: controller without reflection UI auto-skips reflection and still records completion', () => {
  const hud = fakeHud();
  const practice = [];
  const reflections = [];
  const controller = createCustomRitualPlaybackController({
    hud,
    onPracticeDay: (p) => practice.push(p),
    onReflectionSubmit: (p) => reflections.push(p)
  });
  const started = controller.start(
    ritual([{ kind: 'grounding', durationSec: 60 }, { kind: 'reflection' }], 'crt_auto')
  );
  assert.equal(started.ok, true);
  controller.skipStep();
  assert.equal(practice.length, 1);
  assert.equal(practice[0].durationMinutes, 1);
  assert.equal(reflections.length, 1);
  assert.equal(reflections[0].skipped, true);
  assert.equal(controller.getRitualId(), null);
  controller.leave();
});

test('T152-K1: controller interactive reflection waits, submit forwards text hook', () => {
  const hud = fakeHud();
  const practice = [];
  const reflections = [];
  const controller = createCustomRitualPlaybackController({
    hud,
    interactiveReflection: true,
    onPracticeDay: (p) => practice.push(p),
    onReflectionSubmit: (p) => reflections.push(p)
  });
  controller.start(ritual([{ kind: 'reflection', text: 'One line' }], 'crt_interactive'));
  assert.equal(practice.length, 0);
  assert.equal(hud.views.at(-1).kind, 'reflection');
  controller.submitReflection('Clearer now.');
  assert.equal(reflections.length, 1);
  assert.equal(reflections[0].text, 'Clearer now.');
  assert.equal(reflections[0].skipped, false);
  assert.equal(practice.length, 1);
  assert.equal(practice[0].durationMinutes, 0);
  controller.leave();
});

test('T152-K1: file export / import round-trips grounding and reflection; legacy unchanged', () => {
  const steps = [
    { kind: 'bell', role: 'open' },
    { kind: 'grounding', durationSec: 60, text: 'Feel your feet.' },
    { kind: 'grounding', durationSec: 45 },
    { kind: 'reflection', text: 'What stayed with you?' },
    { kind: 'reflection' }
  ];
  const out = serializeSingleCustomRitualFile(ritual(steps));
  assert.equal(out.ok, true, out.errorCode);
  const back = parseSingleCustomRitualFile(out.json);
  assert.equal(back.ok, true, back.errorCode);
  assert.deepEqual(back.ritual.steps, steps);

  const legacy = serializeSingleCustomRitualFile(ritual(LEGACY_STEPS));
  assert.equal(legacy.ok, true);
  assert.deepEqual(parseSingleCustomRitualFile(legacy.json).ritual.steps, LEGACY_STEPS);

  const bad = serializeSingleCustomRitualFile(ritual([{ kind: 'grounding' }]));
  assert.equal(bad.ok, false, 'file durations are never silently defaulted');
  assert.equal(
    customRitualTotalDurationSec({ steps: [{ kind: 'grounding', durationSec: 60 }, { kind: 'reflection', durationSec: 30 }] }),
    60
  );
});

test('T152-K1: share payload allows grounding / reflection and keeps legacy shares identical', () => {
  const steps = [
    { kind: 'grounding', durationSec: 60, text: 'Feel your feet.' },
    { kind: 'reflection', text: 'One line?' },
    { kind: 'reflection' }
  ];
  const built = buildCustomRitualSharePayload(ritual(steps));
  assert.equal(built.ok, true, built.reason);
  assert.deepEqual(built.payload.ritual.steps, steps);
  const checked = validateCustomRitualSharePayload(JSON.parse(JSON.stringify(built.payload)));
  assert.equal(checked.ok, true);
  assert.deepEqual(checked.payload.ritual.steps, steps);
  assert.deepEqual(checked.warnings, []);

  const legacyShare = {
    kind: 'custom-ritual-share',
    shareVersion: 1,
    ritual: {
      schemaVersion: 1,
      title: 'Old share',
      locale: 'ja',
      ambientSoundId: null,
      steps: LEGACY_STEPS
    }
  };
  const old = validateCustomRitualSharePayload(legacyShare);
  assert.equal(old.ok, true);
  assert.deepEqual(old.payload.ritual.steps, LEGACY_STEPS);
  assert.deepEqual(old.warnings, []);
});

test('T152-K1: grounding credits like silence; reflection never adds minutes', () => {
  assert.equal(creditSecondsForCustomRitualSteps([{ kind: 'grounding', durationSec: 60 }]), 60);
  assert.equal(customRitualDurationMinutes([{ kind: 'grounding', durationSec: 90 }]), 2);
  assert.equal(
    creditSecondsForCustomRitualSteps([
      { kind: 'grounding', durationSec: 60 },
      { kind: 'reflection', durationSec: 600 },
      { kind: 'reflection' }
    ]),
    60
  );
  assert.equal(creditSecondsForCustomRitualSteps([{ kind: 'reflection', durationSec: 600 }]), 0);
  assert.equal(
    creditSecondsForCustomRitualSteps([...LEGACY_STEPS, { kind: 'grounding', durationSec: Number.POSITIVE_INFINITY }]),
    90
  );
  assert.equal(creditSecondsForCustomRitualSteps(LEGACY_STEPS), 90);
});

test('T152-K1: completion records a ritual ending in a skipped reflection; leftEarly never records', () => {
  const calls = [];
  const res = applyCustomRitualCompletion({
    view: { completed: true, leftEarly: false },
    ritual: ritual([{ kind: 'grounding', durationSec: 120 }, { kind: 'reflection' }]),
    onPracticeDay: (p) => calls.push(p)
  });
  assert.equal(res.recorded, true);
  assert.equal(res.durationMinutes, 2);
  const left = applyCustomRitualCompletion({
    view: { completed: false, leftEarly: true },
    ritual: ritual([{ kind: 'grounding', durationSec: 120 }, { kind: 'reflection' }]),
    onPracticeDay: (p) => calls.push(p)
  });
  assert.equal(left.recorded, false);
  assert.equal(calls.length, 1);
});
