/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T155-K1 — Reflection Companion core. Mount point for T155-K2. */

export {
  REFLECTION_COMPANION_CRISIS_BLOCKED,
  REFLECTION_COMPANION_CRISIS_CHECK_ERROR,
  checkReflectionCompanionCrisis
} from './reflectionCompanionCrisisGuard.js';

export {
  REFLECTION_COMPANION_LOCALES,
  normalizeReflectionCompanionLocale,
  reflectionCompanionCopy,
  reflectionCompanionSlice
} from './reflectionCompanionCopy.js';

export {
  reflectionCompanionOutputHasDiagnosis,
  reflectionCompanionOutputHasCheapPraise,
  reflectionCompanionOutputHasLectureOrScore,
  reflectionCompanionOutputCitesEvidence,
  countReflectionCompanionSentences
} from './reflectionCompanionOutputQuality.js';

export {
  REFLECTION_COMPANION_MODES,
  REFLECTION_COMPANION_TARGET_MODEL,
  buildReflectionCompanionPrompt,
  validateAndFallbackReflectionOutput
} from './reflectionCompanionPrompt.js';

export {
  REFLECTION_COMPANION_SHORT_WINDOW_MIN_HOURS,
  REFLECTION_COMPANION_SHORT_WINDOW_MAX_HOURS,
  findShortWindowProgress
} from './reflectionCompanionShortWindow.js';

export {
  REFLECTION_COMPANION_OBSERVATION_STATUSES,
  REFLECTION_COMPANION_MAX_OBSERVATIONS,
  defaultReflectionCompanionState,
  normalizeReflectionCompanionState,
  createMemoryReflectionCompanionAdapter,
  readReflectionCompanionState,
  writeReflectionCompanionState
} from './reflectionCompanionStore.js';

export {
  REFLECTION_COMPANION_MIN_PATTERN_EVIDENCE,
  getPatternOptIn,
  setPatternOptIn,
  proposePatternObservation,
  confirmPatternObservation,
  correctPatternObservation,
  declinePatternObservation,
  deletePatternObservation,
  clearAllObservations,
  listPatternObservations,
  exportReflectionMomentPayload,
  listReflectionMomentPayloads
} from './reflectionCompanionPatterns.js';
