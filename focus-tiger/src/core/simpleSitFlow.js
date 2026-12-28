/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Shared minimal five-step quiet sit (K1).
 * Pure logic only — no UI imports — so the home "Sit with Yin" entry and the
 * "silence" step of My Personal Rituals can both reuse it.
 *
 * Steps: transition → settle → awareness → let-thoughts-pass → closing.
 * Default length 3 minutes; quick picks 1 / 3 / 5 minutes; any positive
 * external length is accepted (e.g. Weekend Stillness = 600 s).
 */

export const SIMPLE_SIT_STEP_IDS = Object.freeze([
  'transition',
  'settle',
  'awareness',
  'let-thoughts-pass',
  'closing'
]);

/**
 * Step metadata. Copy lives in locale slice `simple-sit-five-step.json`.
 * `voiceKey` is set only on the opening and closing steps (Yin speaks softly).
 * `weight` splits the chosen duration across steps (weights sum to 1).
 */
export const SIMPLE_SIT_STEPS = Object.freeze([
  Object.freeze({
    id: 'transition',
    index: 0,
    titleKey: 'SIMPLE_SIT_STEP_TRANSITION_TITLE',
    bodyKey: 'SIMPLE_SIT_STEP_TRANSITION_BODY',
    voiceKey: 'SIMPLE_SIT_VOICE_OPENING',
    weight: 0.1
  }),
  Object.freeze({
    id: 'settle',
    index: 1,
    titleKey: 'SIMPLE_SIT_STEP_SETTLE_TITLE',
    bodyKey: 'SIMPLE_SIT_STEP_SETTLE_BODY',
    voiceKey: null,
    weight: 0.15
  }),
  Object.freeze({
    id: 'awareness',
    index: 2,
    titleKey: 'SIMPLE_SIT_STEP_AWARENESS_TITLE',
    bodyKey: 'SIMPLE_SIT_STEP_AWARENESS_BODY',
    voiceKey: null,
    weight: 0.3
  }),
  Object.freeze({
    id: 'let-thoughts-pass',
    index: 3,
    titleKey: 'SIMPLE_SIT_STEP_THOUGHTS_TITLE',
    bodyKey: 'SIMPLE_SIT_STEP_THOUGHTS_BODY',
    voiceKey: null,
    weight: 0.3
  }),
  Object.freeze({
    id: 'closing',
    index: 4,
    titleKey: 'SIMPLE_SIT_STEP_CLOSING_TITLE',
    bodyKey: 'SIMPLE_SIT_STEP_CLOSING_BODY',
    voiceKey: 'SIMPLE_SIT_VOICE_CLOSING',
    weight: 0.15
  })
]);

export const SIMPLE_SIT_DURATION_PRESETS_SEC = Object.freeze([60, 180, 300]);
export const SIMPLE_SIT_DEFAULT_DURATION_SEC = 180;
export const SIMPLE_SIT_MIN_DURATION_SEC = 10;
export const SIMPLE_SIT_MAX_DURATION_SEC = 4 * 60 * 60;

const LAST_INDEX = SIMPLE_SIT_STEPS.length - 1;

/**
 * Positive finite seconds within bounds; anything else falls back.
 * @param {unknown} value
 * @param {number} [fallback]
 * @returns {number}
 */
export function normalizeSimpleSitDurationSec(value, fallback = SIMPLE_SIT_DEFAULT_DURATION_SEC) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(SIMPLE_SIT_MAX_DURATION_SEC, Math.max(SIMPLE_SIT_MIN_DURATION_SEC, n));
}

/**
 * @param {unknown} step
 * @returns {number} index or -1
 */
export function resolveSimpleSitStepIndex(step) {
  if (typeof step === 'number' && Number.isInteger(step)) {
    return step >= 0 && step <= LAST_INDEX ? step : -1;
  }
  if (typeof step === 'string') return SIMPLE_SIT_STEP_IDS.indexOf(step);
  return -1;
}

/**
 * Start offset (seconds) of each step for a given duration.
 * @param {number} durationSec
 * @returns {number[]}
 */
export function simpleSitStepStartsSec(durationSec) {
  const total = normalizeSimpleSitDurationSec(durationSec);
  const starts = [];
  let acc = 0;
  for (const step of SIMPLE_SIT_STEPS) {
    starts.push(acc * total);
    acc += step.weight;
  }
  return starts;
}

/**
 * @param {{
 *   durationSec?: number,
 *   musicEnabled?: boolean,
 *   autoAdvance?: boolean,
 *   onChange?: (state: object, reason: string) => void,
 *   onComplete?: (state: object) => void,
 *   onMusicChange?: (enabled: boolean, state: object) => void,
 *   onStepChange?: (step: object, state: object) => void
 * }} [options]
 */
export function createSimpleSitFlow(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const initialDuration = normalizeSimpleSitDurationSec(opts.durationSec);
  const initialMusic = opts.musicEnabled === true;
  const autoAdvance = opts.autoAdvance !== false;

  let durationSec = initialDuration;
  let musicEnabled = initialMusic;
  let stepIndex = 0;
  let elapsedSec = 0;
  let status = 'idle'; // idle | running | paused | completed
  let completedNotified = false;

  const listeners = new Set();
  if (typeof opts.onChange === 'function') listeners.add(opts.onChange);

  function step() {
    return SIMPLE_SIT_STEPS[stepIndex];
  }

  function getState() {
    const starts = simpleSitStepStartsSec(durationSec);
    const current = step();
    return Object.freeze({
      status,
      stepIndex,
      stepId: current.id,
      stepCount: SIMPLE_SIT_STEPS.length,
      step: current,
      durationSec,
      durationMinutes: durationSec / 60,
      isPresetDuration: SIMPLE_SIT_DURATION_PRESETS_SEC.includes(durationSec),
      elapsedSec,
      progress: durationSec > 0 ? Math.min(1, elapsedSec / durationSec) : 0,
      stepStartSec: starts[stepIndex],
      musicEnabled,
      autoAdvance,
      isFirstStep: stepIndex === 0,
      isLastStep: stepIndex === LAST_INDEX,
      completed: status === 'completed'
    });
  }

  function emit(reason, prevIndex) {
    const state = getState();
    if (prevIndex !== undefined && prevIndex !== stepIndex && typeof opts.onStepChange === 'function') {
      try {
        opts.onStepChange(state.step, state);
      } catch {
        /* listener errors never break the flow */
      }
    }
    for (const fn of [...listeners]) {
      try {
        fn(state, reason);
      } catch {
        /* ignore */
      }
    }
    if (status === 'completed' && !completedNotified) {
      completedNotified = true;
      if (typeof opts.onComplete === 'function') {
        try {
          opts.onComplete(state);
        } catch {
          /* ignore */
        }
      }
    }
  }

  function complete(reason) {
    if (status === 'completed') return getState();
    const prev = stepIndex;
    stepIndex = LAST_INDEX;
    elapsedSec = durationSec;
    status = 'completed';
    emit(reason, prev);
    return getState();
  }

  function goToIndex(nextIndex, reason) {
    if (status === 'completed') return getState();
    if (nextIndex < 0 || nextIndex > LAST_INDEX || nextIndex === stepIndex) return getState();
    const prev = stepIndex;
    stepIndex = nextIndex;
    elapsedSec = simpleSitStepStartsSec(durationSec)[nextIndex];
    emit(reason, prev);
    return getState();
  }

  return {
    getState,

    start() {
      if (status === 'idle' || status === 'paused') {
        status = 'running';
        emit('start');
      }
      return getState();
    },

    pause() {
      if (status === 'running') {
        status = 'paused';
        emit('pause');
      }
      return getState();
    },

    /** Manual forward. From the closing step this completes the sit. */
    next() {
      if (status === 'completed') return getState();
      if (stepIndex === LAST_INDEX) return complete('complete');
      return goToIndex(stepIndex + 1, 'next');
    },

    prev() {
      if (status === 'completed' || stepIndex === 0) return getState();
      return goToIndex(stepIndex - 1, 'prev');
    },

    /** @param {number | string} target step index or step id */
    goTo(target) {
      const idx = resolveSimpleSitStepIndex(target);
      if (idx < 0) return getState();
      return goToIndex(idx, 'goto');
    },

    /**
     * Natural advance by elapsed seconds. Only moves while running and when
     * autoAdvance is on. Never shows a countdown; callers read progress only.
     * @param {number} deltaSec
     */
    tick(deltaSec) {
      if (status !== 'running' || !autoAdvance) return getState();
      const d = Number(deltaSec);
      if (!Number.isFinite(d) || d <= 0) return getState();
      elapsedSec = Math.min(durationSec, elapsedSec + d);
      if (elapsedSec >= durationSec) return complete('complete');
      const starts = simpleSitStepStartsSec(durationSec);
      let idx = stepIndex;
      while (idx < LAST_INDEX && elapsedSec >= starts[idx + 1]) idx += 1;
      // Manual forward may have moved ahead of the clock; never move backward.
      if (idx > stepIndex) {
        const prev = stepIndex;
        stepIndex = idx;
        emit('tick', prev);
      }
      return getState();
    },

    /** @param {number} sec any positive length; presets 60 / 180 / 300 included */
    setDuration(sec) {
      const next = normalizeSimpleSitDurationSec(sec, durationSec);
      if (next === durationSec) return getState();
      const ratio = durationSec > 0 ? elapsedSec / durationSec : 0;
      durationSec = next;
      if (status !== 'completed') {
        elapsedSec = Math.min(next, ratio * next);
        // Keep the current step anchored to the clock only if it drifts past.
        const starts = simpleSitStepStartsSec(next);
        if (elapsedSec < starts[stepIndex]) elapsedSec = starts[stepIndex];
      } else {
        elapsedSec = next;
      }
      emit('duration');
      return getState();
    },

    setMusicEnabled(enabled) {
      const next = enabled === true;
      if (next === musicEnabled) return getState();
      musicEnabled = next;
      const state = getState();
      if (typeof opts.onMusicChange === 'function') {
        try {
          opts.onMusicChange(next, state);
        } catch {
          /* ignore */
        }
      }
      emit('music');
      return getState();
    },

    toggleMusic() {
      return this.setMusicEnabled(!musicEnabled);
    },

    /** Back to the first step; keeps the chosen duration and music choice. */
    reset() {
      stepIndex = 0;
      elapsedSec = 0;
      status = 'idle';
      completedNotified = false;
      emit('reset');
      return getState();
    },

    /** Restore construction defaults, including duration and music. */
    resetAll() {
      durationSec = initialDuration;
      musicEnabled = initialMusic;
      return this.reset();
    },

    complete() {
      return complete('complete');
    },

    onChange(fn) {
      if (typeof fn !== 'function') return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
}
