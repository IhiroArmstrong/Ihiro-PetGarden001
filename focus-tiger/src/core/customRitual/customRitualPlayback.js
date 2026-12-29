/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * P1c sequencer: run a saved custom ritual in order.
 * Completion writes live in customRitualCompletion.js (P1d); this file does not.
 */

export const CUSTOM_RITUAL_START_REJECT = Object.freeze({
  MISSING: 'missing',
  UNSAVED: 'unsaved',
  EMPTY_STEPS: 'empty_steps'
});

/**
 * @param {import('./customRitualSchema.js').CustomRitual | null | undefined} ritual
 * @param {{ draft?: boolean }} [opts]
 * @returns {{ ok: true } | { ok: false, reason: string }}
 */
export function evaluateCustomRitualStart(ritual, opts = {}) {
  if (!ritual || typeof ritual !== 'object') {
    return { ok: false, reason: CUSTOM_RITUAL_START_REJECT.MISSING };
  }
  if (opts.draft === true || typeof ritual.id !== 'string' || !ritual.id.trim()) {
    return { ok: false, reason: CUSTOM_RITUAL_START_REJECT.UNSAVED };
  }
  if (!Array.isArray(ritual.steps) || ritual.steps.length === 0) {
    return { ok: false, reason: CUSTOM_RITUAL_START_REJECT.EMPTY_STEPS };
  }
  return { ok: true };
}

/**
 * @param {import('./customRitualSchema.js').CustomRitualBreathStep} step
 * @returns {{ phase: 'inhale' | 'hold' | 'exhale' | 'wait', sec: number }[]}
 */
function safeNonNegInt(value, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
}

function safePositiveInt(value, fallback = 1) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.floor(n);
}

/**
 * Playback safety ceiling for breath rounds. Saved / imported rituals are not
 * upper-bounded by the schema, and every round expands into phase objects, so an
 * absurd finite value (e.g. 5e7) exhausted memory and crashed the renderer.
 * 10,000 rounds is far beyond any real practice.
 */
export const CUSTOM_RITUAL_PLAYBACK_MAX_BREATH_ROUNDS = 10_000;

/** Upper bound on interval bells replayed by a single tick (catch-up after a jump). */
const MAX_INTERVAL_BELLS_PER_TICK = 3;

export function expandBreathPhases(step) {
  const rounds = Math.min(
    safePositiveInt(step?.rounds, 1),
    CUSTOM_RITUAL_PLAYBACK_MAX_BREATH_ROUNDS
  );
  /** @type {{ phase: 'inhale' | 'hold' | 'exhale' | 'wait', sec: number }[]} */
  const phases = [];
  for (let i = 0; i < rounds; i += 1) {
    const inhaleSec = safeNonNegInt(step?.inhaleSec, 0);
    const holdSec = safeNonNegInt(step?.holdSec, 0);
    const exhaleSec = safeNonNegInt(step?.exhaleSec, 0);
    const waitSec = safeNonNegInt(step?.waitSec, 0);
    if (inhaleSec > 0) phases.push({ phase: 'inhale', sec: inhaleSec });
    if (holdSec > 0) phases.push({ phase: 'hold', sec: holdSec });
    if (exhaleSec > 0) phases.push({ phase: 'exhale', sec: exhaleSec });
    if (waitSec > 0) phases.push({ phase: 'wait', sec: waitSec });
  }
  return phases;
}

/**
 * @typedef {object} CustomRitualPlaybackView
 * @property {string} ritualId
 * @property {string} title
 * @property {number} stepIndex
 * @property {number} stepCount
 * @property {string | null} kind
 * @property {string | null} breathPhase
 * @property {number} breathRound
 * @property {number} breathRounds
 * @property {string | null} promptText
 * @property {string | null} bellRole
 * @property {number} remainingSec
 * @property {boolean} awaitingPromptContinue
 * @property {boolean} completed
 * @property {boolean} leftEarly
 * @property {string | null} ambientSoundId
 */

/**
 * @param {import('./customRitualSchema.js').CustomRitual} ritual
 * @param {{
 *   now?: () => number,
 *   onBell?: (role: 'open' | 'interval' | 'close') => void,
 *   onAdvance?: (view: CustomRitualPlaybackView) => void,
 *   onComplete?: (view: CustomRitualPlaybackView) => void,
 *   onLeave?: (view: CustomRitualPlaybackView) => void
 * }} [hooks]
 */
export function createCustomRitualPlayback(ritual, hooks = {}) {
  const now = hooks.now || (() => Date.now());
  const steps = Array.isArray(ritual.steps) ? ritual.steps : [];
  let stepIndex = 0;
  let leftEarly = false;
  let completed = false;
  let breathPhaseIndex = 0;
  let stepStartedAt = now();
  let silenceBellsFired = 0;
  let promptWaiting = false;
  /** @type {ReturnType<typeof expandBreathPhases>} */
  let breathPhases = [];
  // T152-K1: pause freezes the clock for timed steps; reflection waits for the user.
  let paused = false;
  let pausedAt = 0;
  let reflectionWaiting = false;

  function clock() {
    return paused ? pausedAt : now();
  }

  function currentStep() {
    return steps[stepIndex] ?? null;
  }

  function breathRoundFromPhaseIndex() {
    const step = currentStep();
    if (!step || step.kind !== 'breath' || breathPhases.length === 0) return 1;
    const perRound = expandBreathPhases({ ...step, rounds: 1 }).length || 1;
    return Math.min(step.rounds, Math.floor(breathPhaseIndex / perRound) + 1);
  }

  function remainingForTimed() {
    const step = currentStep();
    if (!step || leftEarly || completed) return 0;
    const elapsed = Math.max(0, clock() - stepStartedAt) / 1000;
    if (step.kind === 'grounding') {
      const durationSec = safeNonNegInt(step.durationSec, 0);
      return Math.max(0, durationSec - elapsed);
    }
    if (step.kind === 'reflection') {
      const durationSec = safeNonNegInt(step.durationSec, 0);
      if (durationSec <= 0) return 0;
      return Math.max(0, durationSec - elapsed);
    }
    if (step.kind === 'silence') {
      const durationSec = safeNonNegInt(step.durationSec, 0);
      return Math.max(0, durationSec - elapsed);
    }
    if (step.kind === 'breath') {
      const phase = breathPhases[breathPhaseIndex];
      if (!phase) return 0;
      return Math.max(0, phase.sec - elapsed);
    }
    return 0;
  }

  /**
   * @returns {CustomRitualPlaybackView}
   */
  function snapshot() {
    const step = currentStep();
    const breathPhase = step?.kind === 'breath'
      ? breathPhases[breathPhaseIndex]?.phase ?? null
      : null;
    return {
      ritualId: ritual.id,
      title: ritual.title,
      stepIndex,
      stepCount: steps.length,
      kind: step?.kind ?? null,
      breathPhase,
      breathRound: step?.kind === 'breath' ? breathRoundFromPhaseIndex() : 0,
      breathRounds: step?.kind === 'breath' ? step.rounds : 0,
      promptText: step?.kind === 'prompt' ? step.text : null,
      cueText:
        (step?.kind === 'grounding' || step?.kind === 'reflection') &&
        typeof step.text === 'string' &&
        step.text
          ? step.text
          : null,
      paused: paused && !leftEarly && !completed,
      awaitingReflection: reflectionWaiting,
      bellRole: step?.kind === 'bell' ? step.role : null,
      remainingSec: remainingForTimed(),
      awaitingPromptContinue: promptWaiting,
      completed,
      leftEarly,
      ambientSoundId: ritual.ambientSoundId
    };
  }

  function enterStep() {
    const step = currentStep();
    stepStartedAt = now();
    silenceBellsFired = 0;
    promptWaiting = false;
    reflectionWaiting = false;
    breathPhaseIndex = 0;
    breathPhases = [];
    if (!step) {
      completed = true;
      hooks.onComplete?.(snapshot());
      return snapshot();
    }
    if (step.kind === 'bell') {
      try {
        hooks.onBell?.(step.role);
      } catch {
        // missing sound → silent
      }
      stepIndex += 1;
      return enterStep();
    }
    if (step.kind === 'prompt') {
      promptWaiting = true;
      const view = snapshot();
      hooks.onAdvance?.(view);
      return view;
    }
    if (step.kind === 'reflection') {
      reflectionWaiting = true;
      const view = snapshot();
      hooks.onAdvance?.(view);
      return view;
    }
    if (step.kind === 'breath') {
      breathPhases = expandBreathPhases(step);
      if (breathPhases.length === 0) {
        stepIndex += 1;
        return enterStep();
      }
      const view = snapshot();
      hooks.onAdvance?.(view);
      return view;
    }
    // silence
    const view = snapshot();
    hooks.onAdvance?.(view);
    return view;
  }

  function finishBreathPhase() {
    breathPhaseIndex += 1;
    stepStartedAt = now();
    if (breathPhaseIndex >= breathPhases.length) {
      stepIndex += 1;
      return enterStep();
    }
    const view = snapshot();
    hooks.onAdvance?.(view);
    return view;
  }

  function tickGrounding() {
    const step = currentStep();
    if (!step || step.kind !== 'grounding') return snapshot();
    const durationSec = safeNonNegInt(step.durationSec, 0);
    const elapsedSec = Math.max(0, clock() - stepStartedAt) / 1000;
    if (elapsedSec >= durationSec) {
      stepIndex += 1;
      return enterStep();
    }
    const view = snapshot();
    hooks.onAdvance?.(view);
    return view;
  }

  /**
   * @param {string} text
   * @param {boolean} skipped
   */
  function emitReflection(text, skipped) {
    if (typeof hooks.onReflectionSubmit !== 'function') return;
    const step = currentStep();
    try {
      hooks.onReflectionSubmit({
        text,
        step: step ? { ...step } : null,
        stepIndex,
        ritualId: ritual.id,
        skipped,
        completedAt: new Date(clock()).toISOString()
      });
    } catch {
      // a listener must never break playback or completion
    }
  }

  function cleanReflectionText(value) {
    return String(value ?? '')
      .replace(/<[^>]*>/g, '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .trim()
      .slice(0, 280);
  }

  function finishReflection(text, skipped) {
    reflectionWaiting = false;
    emitReflection(text, skipped);
    stepIndex += 1;
    return enterStep();
  }

  function tickReflection() {
    const step = currentStep();
    if (!step || step.kind !== 'reflection' || !reflectionWaiting) return snapshot();
    const durationSec = safeNonNegInt(step.durationSec, 0);
    if (durationSec > 0) {
      const elapsedSec = Math.max(0, clock() - stepStartedAt) / 1000;
      if (elapsedSec >= durationSec) return finishReflection('', true);
    }
    const view = snapshot();
    hooks.onAdvance?.(view);
    return view;
  }

  function tickSilence() {
    const step = currentStep();
    if (!step || step.kind !== 'silence') return snapshot();
    const durationSec = safeNonNegInt(step.durationSec, 0);
    const elapsedSec = Math.max(0, clock() - stepStartedAt) / 1000;
    const rawInterval = Number(step.intervalBellSec);
    const interval = Number.isFinite(rawInterval) && rawInterval > 0 ? rawInterval : 0;
    if (interval > 0 && durationSec > 0) {
      const due = Math.floor(elapsedSec / interval);
      // Interval bells only ring at k * interval strictly before the step end.
      const lastRingIndex = Math.ceil(durationSec / interval) - 1;
      const target = Math.min(due, lastRingIndex);
      if (Number.isFinite(target) && target > silenceBellsFired) {
        // Jump the counter instead of looping: a tiny fractional interval or a
        // huge saved duration made this loop run billions of times and froze.
        const missed = target - silenceBellsFired;
        const rings = Math.min(missed, MAX_INTERVAL_BELLS_PER_TICK);
        silenceBellsFired = target;
        for (let i = 0; i < rings; i += 1) {
          try {
            hooks.onBell?.('interval');
          } catch {
            // silent
          }
        }
      } else if (!Number.isFinite(target) && due > silenceBellsFired) {
        silenceBellsFired = due;
      }
    }
    if (elapsedSec >= durationSec) {
      stepIndex += 1;
      return enterStep();
    }
    const view = snapshot();
    hooks.onAdvance?.(view);
    return view;
  }

  const session = {
    snapshot,
    start() {
      if (leftEarly || completed) {
        return snapshot();
      }
      return enterStep();
    },
    tick() {
      if (leftEarly || completed) return snapshot();
      const step = currentStep();
      if (!step) return enterStep();
      if (paused) return snapshot();
      if (step.kind === 'prompt') return snapshot();
      if (step.kind === 'reflection') return tickReflection();
      if (step.kind === 'grounding') return tickGrounding();
      if (step.kind === 'silence') return tickSilence();
      if (step.kind === 'breath') {
        const phase = breathPhases[breathPhaseIndex];
        if (!phase) return finishBreathPhase();
        const elapsedSec = Math.max(0, clock() - stepStartedAt) / 1000;
        if (elapsedSec >= phase.sec) return finishBreathPhase();
        const view = snapshot();
        hooks.onAdvance?.(view);
        return view;
      }
      return snapshot();
    },
    continuePrompt() {
      if (leftEarly || completed) return snapshot();
      const step = currentStep();
      if (!step || step.kind !== 'prompt' || !promptWaiting) return snapshot();
      promptWaiting = false;
      stepIndex += 1;
      return enterStep();
    },
    /**
     * T152-K1 pause / resume. Only timed steps pause (breath, silence,
     * grounding, reflection with a countdown). Waiting steps are unaffected.
     */
    pause() {
      if (leftEarly || completed || paused) return snapshot();
      const step = currentStep();
      if (!step || step.kind === 'prompt' || step.kind === 'bell') return snapshot();
      paused = true;
      pausedAt = now();
      const view = snapshot();
      hooks.onAdvance?.(view);
      return view;
    },
    resume() {
      if (!paused) return snapshot();
      const shift = Math.max(0, now() - pausedAt);
      stepStartedAt += shift;
      paused = false;
      const view = snapshot();
      hooks.onAdvance?.(view);
      return view;
    },
    isPaused() {
      return paused;
    },
    /**
     * T152-K1: skip the current grounding step (advances; never leaves early).
     * Other kinds are unchanged by skip.
     */
    skipStep() {
      if (leftEarly || completed) return snapshot();
      const step = currentStep();
      if (!step || step.kind !== 'grounding') return snapshot();
      paused = false;
      stepIndex += 1;
      return enterStep();
    },
    /**
     * T152-K1: submit the one-line reflection. Empty text counts as a skip.
     * @param {unknown} text
     */
    submitReflection(text) {
      if (leftEarly || completed) return snapshot();
      const step = currentStep();
      if (!step || step.kind !== 'reflection' || !reflectionWaiting) return snapshot();
      paused = false;
      const clean = cleanReflectionText(text);
      return finishReflection(clean, clean.length === 0);
    },
    /** T152-K1: one-tap skip of the optional reflection; ritual still completes. */
    skipReflection() {
      if (leftEarly || completed) return snapshot();
      const step = currentStep();
      if (!step || step.kind !== 'reflection' || !reflectionWaiting) return snapshot();
      paused = false;
      return finishReflection('', true);
    },
    leave() {
      if (completed || leftEarly) return snapshot();
      leftEarly = true;
      promptWaiting = false;
      reflectionWaiting = false;
      paused = false;
      const view = snapshot();
      hooks.onLeave?.(view);
      return view;
    },
    canResume() {
      return false;
    }
  };
  return session;
}
