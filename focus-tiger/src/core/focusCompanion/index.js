/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T150-K1a — Apple Focus companion core. Mount point for T150-K1b. */

export {
  FOCUS_COMPANION_MODES,
  FOCUS_COMPANION_DEFAULT_MODE,
  isFocusCompanionMode,
  normalizeFocusCompanionMode
} from './focusCompanionModes.js';

export {
  FOCUS_COMPANION_SUGGESTIONS,
  getFocusCompanionSuggestions,
  getFocusCompanionSuppressionFlags
} from './focusCompanionSuggestions.js';

export {
  FOCUS_COMPANION_STATE_VERSION,
  FOCUS_COMPANION_WORK_TO_OFF_MESSAGE,
  FOCUS_COMPANION_WORK_TO_OFF_MESSAGE_KEY,
  FOCUS_COMPANION_WORK_TO_OFF_COOLDOWN_MS,
  createDefaultFocusCompanionState,
  normalizeFocusCompanionState,
  createMemoryFocusCompanionAdapter,
  createFocusCompanionStore
} from './focusCompanionState.js';
