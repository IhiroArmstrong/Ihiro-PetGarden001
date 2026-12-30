/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Callsites for the 5-step conversion funnel steps 3–4 opt-in milestones
 * (#2645): app_first_launch, first_practice_complete, local_ai_trial_used,
 * local_ai_trial_exhausted.
 *
 * Why observers instead of editing the owning modules:
 * - main.js wires boot (RetentionFunnelStore.noteAppOpen) and the monetization
 *   store's afterRecord upload hook, but is owned by a parallel line.
 * - DailyCompletionStore.js is claimed by a pending bundle.
 * - Free local-AI trials are burned by the Electron main process writing
 *   `samatia.free-local-ai-trials.v1` straight into the renderer's
 *   localStorage (executeJavaScript), so no renderer function runs at that
 *   moment; the storage write itself is the single source of truth shared by
 *   Thought Drop (Confide) and Reflection.
 *
 * Contract kept from #2645: events are anonymous local counters (bare event
 * name + timestamp, no track / source / layout, no text). Upload stays behind
 * the Privacy funnel opt-in inside monetizationFunnelUpload.js, which builds
 * no payload and posts nothing while opt-in is off.
 *
 * Every hook is best-effort: it never throws into product flows.
 */

import {
  MONETIZATION_FUNNEL_EVENTS,
  getMonetizationFunnelStore
} from './monetizationIntentFunnel.js';
import {
  FREE_LOCAL_AI_TRIAL_LIMIT,
  FREE_LOCAL_AI_TRIAL_STORAGE_KEY,
  readFreeLocalAiTrialsUsed
} from './freeLocalAiTrialCounter.js';
import { DailyCompletionStore } from './DailyCompletionStore.js';
import { PracticeDaysStore } from './PracticeDaysStore.js';

const WRAPPED = Symbol.for('samatia.monetizationFunnelSteps34.wrapped');

function getSafeLocalStorage() {
  try {
    return typeof globalThis !== 'undefined'
      ? globalThis.localStorage ?? null
      : null;
  } catch {
    return null;
  }
}

function safeFunnelStore(store) {
  try {
    return store ?? getMonetizationFunnelStore();
  } catch {
    return null;
  }
}

/**
 * App launch (RetentionFunnelStore.noteAppOpen). Records app_first_launch at
 * most once per device, installs the practice / trial observers, and catches
 * up trial usage burned before this launch.
 *
 * @param {object} [options]
 * @param {import('./monetizationIntentFunnel.js').MonetizationFunnelStore} [options.funnelStore]
 * @param {Storage | null} [options.storage]
 */
export function noteMonetizationFunnelAppLaunch({
  funnelStore,
  storage = getSafeLocalStorage()
} = {}) {
  const store = safeFunnelStore(funnelStore);
  try {
    store?.appFirstLaunchOnce();
  } catch {
    /* never break boot */
  }
  try {
    installMonetizationFunnelPracticeCompletionObservers({ funnelStore: store });
  } catch {
    /* ignore */
  }
  backfillFirstSitComplete({ funnelStore: store });
  try {
    installMonetizationFunnelLocalAiTrialObserver({ funnelStore: store, storage });
  } catch {
    /* ignore */
  }
  syncMonetizationFunnelLocalAiTrialUsage({ funnelStore: store, storage });
}

/**
 * A practice session was recorded. Records first_practice_complete at most
 * once per device.
 *
 * @param {object} [options]
 * @param {import('./monetizationIntentFunnel.js').MonetizationFunnelStore} [options.funnelStore]
 * @returns {boolean} true when newly recorded
 */
export function noteMonetizationFunnelPracticeComplete({ funnelStore } = {}) {
  const store = safeFunnelStore(funnelStore);
  let recorded = false;
  try {
    recorded = store?.firstPracticeCompleteOnce() === true;
  } catch {
    recorded = false;
  }
  noteFirstSitCompleteOnce(store);
  return recorded;
}

/**
 * Pricing Brief stage-1 activation event first_sit_complete: same moment as
 * first_practice_complete (first recorded practice completion on this device),
 * stored once in the same local funnel store (no new storage key). Also
 * backfilled at launch for devices whose first practice was recorded before
 * this event existed. Bare name + timestamp only; upload stays behind the
 * Privacy funnel opt-in.
 *
 * @param {import('./monetizationIntentFunnel.js').MonetizationFunnelStore | null} [store]
 * @returns {boolean} true when newly recorded
 */
export function noteFirstSitCompleteOnce(store) {
  try {
    return (
      safeFunnelStore(store)?.recordMilestoneOnce(
        MONETIZATION_FUNNEL_EVENTS.FIRST_SIT_COMPLETE
      ) === true
    );
  } catch {
    return false;
  }
}

function backfillFirstSitComplete({ funnelStore } = {}) {
  try {
    const store = safeFunnelStore(funnelStore);
    const counts = store?.read().counts || {};
    if ((counts[MONETIZATION_FUNNEL_EVENTS.FIRST_PRACTICE_COMPLETE] || 0) > 0) {
      noteFirstSitCompleteOnce(store);
    }
  } catch {
    /* ignore */
  }
}

/**
 * Bring the anonymous local_ai_trial_used count up to the trials actually
 * burned (capped at the free allowance), and record local_ai_trial_exhausted
 * once when the allowance is used up. Idempotent: re-running never inflates.
 *
 * @param {object} [options]
 * @param {import('./monetizationIntentFunnel.js').MonetizationFunnelStore} [options.funnelStore]
 * @param {Storage | null} [options.storage]
 * @returns {{ used: number, counted: number, exhausted: boolean }}
 */
export function syncMonetizationFunnelLocalAiTrialUsage({
  funnelStore,
  storage = getSafeLocalStorage()
} = {}) {
  const store = safeFunnelStore(funnelStore);
  let used = 0;
  try {
    used = readFreeLocalAiTrialsUsed(storage);
  } catch {
    used = 0;
  }
  if (!store) return { used, counted: 0, exhausted: false };
  const target = Math.min(FREE_LOCAL_AI_TRIAL_LIMIT, Math.max(0, used));
  const name = MONETIZATION_FUNNEL_EVENTS.LOCAL_AI_TRIAL_USED;
  const readCounted = () => {
    try {
      return store.read().counts[name] || 0;
    } catch {
      return 0;
    }
  };
  try {
    let counted = readCounted();
    let guard = 0;
    while (counted < target && guard < FREE_LOCAL_AI_TRIAL_LIMIT) {
      guard += 1;
      if (store.localAiTrialUsed() !== true) break;
      const next = readCounted();
      if (next <= counted) break;
      counted = next;
    }
    if (target >= FREE_LOCAL_AI_TRIAL_LIMIT) {
      store.localAiTrialExhaustedOnce();
    }
  } catch {
    /* never break companion flows */
  }
  const counted = readCounted();
  let exhausted = false;
  try {
    exhausted =
      (store.read().counts[MONETIZATION_FUNNEL_EVENTS.LOCAL_AI_TRIAL_EXHAUSTED] ||
        0) > 0;
  } catch {
    exhausted = false;
  }
  return { used, counted, exhausted };
}

/**
 * Observe writes to the free local-AI trial key on this storage object and
 * sync the funnel after each write. Wraps the instance's setItem only.
 *
 * @param {object} [options]
 * @param {import('./monetizationIntentFunnel.js').MonetizationFunnelStore} [options.funnelStore]
 * @param {Storage | null} [options.storage]
 * @returns {boolean} true when the observer is installed
 */
export function installMonetizationFunnelLocalAiTrialObserver({
  funnelStore,
  storage = getSafeLocalStorage()
} = {}) {
  try {
    if (!storage || typeof storage.setItem !== 'function') return false;
    if (storage.setItem[WRAPPED]) return true;
    const original = storage.setItem;
    const store = safeFunnelStore(funnelStore);
    function setItem(key, value) {
      const result = original.call(this, key, value);
      if (key === FREE_LOCAL_AI_TRIAL_STORAGE_KEY) {
        syncMonetizationFunnelLocalAiTrialUsage({ funnelStore: store, storage });
      }
      return result;
    }
    setItem[WRAPPED] = true;
    storage.setItem = setItem;
    return storage.setItem === setItem;
  } catch {
    return false;
  }
}

/**
 * Observe recorded practice completions on the two stores every practice
 * path writes (timed sit, Honesty check-in, micro ritual / 60-second starter,
 * custom ritual, guided meditation): DailyCompletionStore.recordCompletion and
 * PracticeDaysStore.markToday. Wraps the prototypes once; the once-only
 * milestone makes repeated completions harmless.
 *
 * @param {object} [options]
 * @param {import('./monetizationIntentFunnel.js').MonetizationFunnelStore} [options.funnelStore]
 */
export function installMonetizationFunnelPracticeCompletionObservers({
  funnelStore
} = {}) {
  const store = safeFunnelStore(funnelStore);
  wrapPrototypeMethod(
    DailyCompletionStore?.prototype,
    'recordCompletion',
    (_args, result) => {
      if (result) noteMonetizationFunnelPracticeComplete({ funnelStore: store });
    }
  );
  wrapPrototypeMethod(
    PracticeDaysStore?.prototype,
    'markToday',
    (args) => {
      const minutes = Number(args?.[0]);
      if (Number.isFinite(minutes) && minutes > 0) {
        noteMonetizationFunnelPracticeComplete({ funnelStore: store });
      }
    }
  );
}

function wrapPrototypeMethod(proto, name, after) {
  try {
    if (!proto) return;
    const original = proto[name];
    if (typeof original !== 'function' || original[WRAPPED]) return;
    function wrapped(...args) {
      const result = original.apply(this, args);
      try {
        after(args, result);
      } catch {
        /* never break practice recording */
      }
      return result;
    }
    wrapped[WRAPPED] = true;
    proto[name] = wrapped;
  } catch {
    /* ignore */
  }
}
