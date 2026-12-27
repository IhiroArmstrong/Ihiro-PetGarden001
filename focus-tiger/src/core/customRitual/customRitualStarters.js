/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Three slim starter rituals (P1e): chips removed; welcome/end as prompt + breath + bells.
 */

import {
  CUSTOM_RITUAL_MAX_STEPS,
  CUSTOM_RITUAL_STEP_KINDS,
  buildCustomRitualFromInput
} from './customRitualSchema.js';
import {
  readCustomRitualLibrary,
  writeCustomRitualLibrary
} from './customRitualStore.js';

export const CUSTOM_RITUAL_STARTER_IDS = Object.freeze({
  morning: 'crt_starter_morning',
  'emotional-reset': 'crt_starter_emotional_reset',
  'work-transition': 'crt_starter_work_transition'
});

export const CUSTOM_RITUAL_STARTER_COPY_KEYS = Object.freeze({
  morning: {
    title: 'CUSTOM_RITUALS_STARTER_MORNING_TITLE',
    welcome: 'CUSTOM_RITUALS_STARTER_MORNING_WELCOME',
    end: 'CUSTOM_RITUALS_STARTER_MORNING_END'
  },
  'emotional-reset': {
    title: 'CUSTOM_RITUALS_STARTER_EMOTIONAL_RESET_TITLE',
    welcome: 'CUSTOM_RITUALS_STARTER_EMOTIONAL_RESET_WELCOME',
    end: 'CUSTOM_RITUALS_STARTER_EMOTIONAL_RESET_END'
  },
  'work-transition': {
    title: 'CUSTOM_RITUALS_STARTER_WORK_TRANSITION_TITLE',
    welcome: 'CUSTOM_RITUALS_STARTER_WORK_TRANSITION_WELCOME',
    end: 'CUSTOM_RITUALS_STARTER_WORK_TRANSITION_END'
  }
});

/**
 * @param {number} totalSec
 */
function breathForDurationSec(totalSec) {
  const cycle = 10;
  const rounds = Math.max(1, Math.round(totalSec / cycle));
  return {
    kind: 'breath',
    inhaleSec: 4,
    holdSec: 0,
    exhaleSec: 6,
    waitSec: 0,
    rounds
  };
}

/**
 * @param {{ title: string, welcome: string, end: string }} copy
 * @param {string} id
 * @param {'en' | 'ja'} locale
 * @param {number} breathSec
 * @param {string} createdAt
 */
function buildOneStarter(copy, id, locale, breathSec, createdAt) {
  const built = buildCustomRitualFromInput(
    {
      id,
      title: copy.title,
      locale,
      origin: 'starter',
      ambientSoundId: null,
      steps: [
        { kind: 'bell', role: 'open' },
        { kind: 'prompt', text: copy.welcome },
        breathForDurationSec(breathSec),
        { kind: 'prompt', text: copy.end },
        { kind: 'bell', role: 'close' }
      ]
    },
    { id, createdAt }
  );
  if (built.ritual) {
    built.ritual.createdAt = createdAt;
    built.ritual.updatedAt = createdAt;
  }
  return built.ritual;
}

/**
 * @param {(key: string) => string} tFn
 * @param {'en' | 'ja'} locale
 */
export function buildSlimStarterRituals(tFn, locale = 'en') {
  const createdAt = new Date(0).toISOString();
  const morning = buildOneStarter(
    {
      title: tFn(CUSTOM_RITUAL_STARTER_COPY_KEYS.morning.title),
      welcome: tFn(CUSTOM_RITUAL_STARTER_COPY_KEYS.morning.welcome),
      end: tFn(CUSTOM_RITUAL_STARTER_COPY_KEYS.morning.end)
    },
    CUSTOM_RITUAL_STARTER_IDS.morning,
    locale,
    30,
    createdAt
  );
  const emotional = buildOneStarter(
    {
      title: tFn(CUSTOM_RITUAL_STARTER_COPY_KEYS['emotional-reset'].title),
      welcome: tFn(CUSTOM_RITUAL_STARTER_COPY_KEYS['emotional-reset'].welcome),
      end: tFn(CUSTOM_RITUAL_STARTER_COPY_KEYS['emotional-reset'].end)
    },
    CUSTOM_RITUAL_STARTER_IDS['emotional-reset'],
    locale,
    60,
    createdAt
  );
  const work = buildOneStarter(
    {
      title: tFn(CUSTOM_RITUAL_STARTER_COPY_KEYS['work-transition'].title),
      welcome: tFn(CUSTOM_RITUAL_STARTER_COPY_KEYS['work-transition'].welcome),
      end: tFn(CUSTOM_RITUAL_STARTER_COPY_KEYS['work-transition'].end)
    },
    CUSTOM_RITUAL_STARTER_IDS['work-transition'],
    locale,
    30,
    createdAt
  );
  return [morning, emotional, work].filter(Boolean);
}

/**
 * @param {import('./customRitualSchema.js').CustomRitual} ritual
 */
export function assertSlimStarterShape(ritual) {
  if (!ritual || ritual.origin !== 'starter') return false;
  if (!ritual.steps || ritual.steps.length > CUSTOM_RITUAL_MAX_STEPS) return false;
  for (const step of ritual.steps) {
    if (step.kind === 'ambient') return false;
    if (step.kind === 'chips') return false;
    if (!CUSTOM_RITUAL_STEP_KINDS.includes(step.kind)) return false;
  }
  return true;
}

/**
 * Idempotent seed: insert missing starter ids; refresh copy on origin:starter only;
 * never overwrite origin:user (including copies).
 * @param {Storage | null | undefined} storage
 * @param {(key: string) => string} tFn
 * @param {'en' | 'ja'} [locale]
 */
export function ensureCustomRitualStarters(storage, tFn, locale = 'en') {
  const library = readCustomRitualLibrary(storage);
  const starters = buildSlimStarterRituals(tFn, locale);
  const byId = new Map(library.rituals.map((r) => [r.id, r]));
  let changed = false;
  for (const starter of starters) {
    if (!starter) continue;
    const existing = byId.get(starter.id);
    if (!existing) {
      library.rituals.push(starter);
      byId.set(starter.id, starter);
      changed = true;
      continue;
    }
    if (existing.origin !== 'starter') continue;
    const existingTitle = existing['title'];
    const starterTitle = starter['title'];
    const same =
      existingTitle === starterTitle &&
      existing.locale === starter.locale &&
      JSON.stringify(existing.steps) === JSON.stringify(starter.steps) &&
      existing.ambientSoundId === starter.ambientSoundId;
    if (same) continue;
    const idx = library.rituals.findIndex((r) => r.id === starter.id);
    if (idx < 0) continue;
    library.rituals[idx] = {
      ...starter,
      createdAt: existing.createdAt,
      updatedAt: existing.updatedAt
    };
    if (typeof existing.useCount === 'number') {
      library.rituals[idx].useCount = existing.useCount;
    }
    if (typeof existing.lastUsedAt === 'string') {
      library.rituals[idx].lastUsedAt = existing.lastUsedAt;
    }
    changed = true;
  }
  if (changed) writeCustomRitualLibrary(library, storage);
  return readCustomRitualLibrary(storage);
}
