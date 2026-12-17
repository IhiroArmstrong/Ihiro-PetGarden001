/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Shared completion write for custom rituals.
 * Same stores as main.js onPracticeDay + DailyCompletionStore.recordCompletion.
 * Does not open Reflection or extra ceremony UI (P1d minimum Journey hook).
 */

import { LotusPondStore } from '../LotusPondStore.js';
import { PracticeDaysStore } from '../PracticeDaysStore.js';
import { DailyCompletionStore } from '../DailyCompletionStore.js';
import { syncJourneyPracticeMemories } from '../journeyPracticeMemory.js';
import {
  CUSTOM_RITUAL_SOURCE_ID,
  customRitualDurationMinutes
} from './customRitualPracticeCredit.js';

/**
 * @param {object} [deps]
 * @returns {{
 *   dailyCompletionStore: import('../DailyCompletionStore.js').DailyCompletionStore | null | undefined,
 *   practiceDaysStore: import('../PracticeDaysStore.js').PracticeDaysStore | null | undefined,
 *   lotusPondStore: import('../LotusPondStore.js').LotusPondStore | null | undefined,
 *   storage: Storage | null | undefined,
 *   now: () => Date
 * }}
 */
function resolveWriteDeps(deps = {}) {
  const now = deps.now || (() => new Date());
  let storage = deps.storage;
  if (storage === undefined) {
    try {
      storage =
        typeof globalThis.localStorage !== 'undefined'
          ? globalThis.localStorage
          : null;
    } catch {
      storage = null;
    }
  }
  return {
    dailyCompletionStore:
      deps.dailyCompletionStore ??
      (storage ? new DailyCompletionStore({ storage, now }) : null),
    practiceDaysStore:
      deps.practiceDaysStore ??
      (storage ? new PracticeDaysStore({ storage, now }) : null),
    lotusPondStore:
      deps.lotusPondStore ??
      (storage ? new LotusPondStore({ storage, now }) : null),
    storage,
    now
  };
}

/**
 * Write lotus / practice-days / today completion for a finished custom ritual.
 * leftEarly never writes. 0 credited minutes: lotus and daily sessions no-op;
 * practice-days still mark today with +0 (existing store contract).
 *
 * @param {{
 *   view?: { completed?: boolean, leftEarly?: boolean },
 *   ritual?: { steps?: unknown[] },
 *   onPracticeDay?: (payload: { durationMinutes: number, sourceId: string }) => void,
 *   dailyCompletionStore?: import('../DailyCompletionStore.js').DailyCompletionStore | null,
 *   practiceDaysStore?: import('../PracticeDaysStore.js').PracticeDaysStore | null,
 *   lotusPondStore?: import('../LotusPondStore.js').LotusPondStore | null,
 *   storage?: Storage | null,
 *   now?: () => Date
 * }} input
 * @returns {{ recorded: boolean, durationMinutes: number, sourceId: string }}
 */
export function applyCustomRitualCompletion(input = {}) {
  const view = input.view || {};
  const sourceId = CUSTOM_RITUAL_SOURCE_ID;
  if (view.completed !== true || view.leftEarly === true) {
    return { recorded: false, durationMinutes: 0, sourceId };
  }

  const durationMinutes = customRitualDurationMinutes(input.ritual?.steps);
  const stores = resolveWriteDeps(input);

  stores.dailyCompletionStore?.recordCompletion(durationMinutes);

  if (typeof input.onPracticeDay === 'function') {
    input.onPracticeDay({ durationMinutes, sourceId: 'custom-ritual' });
  } else {
    stores.practiceDaysStore?.markToday(durationMinutes);
    stores.lotusPondStore?.addMinutes(durationMinutes);
    syncJourneyPracticeMemories(stores.storage, {
      sourceId: 'custom-ritual',
      practiceDaysStore: stores.practiceDaysStore,
      lotusPondStore: stores.lotusPondStore,
      now: stores.now
    });
  }

  return { recorded: true, durationMinutes, sourceId };
}
