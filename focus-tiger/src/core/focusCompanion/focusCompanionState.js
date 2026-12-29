/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T150-K1a — Apple Focus companion state machine with an injectable storage adapter.
 *
 * Default adapter is in-memory. T150-K1b will register a localStorage key and
 * pass a persistent adapter; this module deliberately contains no storage key.
 *
 * Adapter contract: { read(): State | null, write(state: State): void, clear?(): void }
 */

import {
  FOCUS_COMPANION_DEFAULT_MODE,
  isFocusCompanionMode,
  normalizeFocusCompanionMode
} from './focusCompanionModes.js';
import {
  getFocusCompanionSuggestions,
  getFocusCompanionSuppressionFlags
} from './focusCompanionSuggestions.js';

export const FOCUS_COMPANION_STATE_VERSION = 1;

export const FOCUS_COMPANION_WORK_TO_OFF_MESSAGE = 'Work can wait. Take a moment for yourself.';
export const FOCUS_COMPANION_WORK_TO_OFF_MESSAGE_KEY = 'FOCUS_COMPANION_WORK_TO_OFF_PROMPT';

/** Short-burst guard: a new work → off within this window does not raise another prompt. */
export const FOCUS_COMPANION_WORK_TO_OFF_COOLDOWN_MS = 10 * 60 * 1000;

function toMs(now) {
  if (now instanceof Date) return now.getTime();
  if (typeof now === 'number' && Number.isFinite(now)) return now;
  if (typeof now === 'string') {
    const parsed = Date.parse(now);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Date.now();
}

function isoOrEmpty(value) {
  if (typeof value !== 'string' || !value) return '';
  return Number.isFinite(Date.parse(value)) ? value : '';
}

function emptyPrompt() {
  return {
    pending: false,
    promptId: '',
    message: FOCUS_COMPANION_WORK_TO_OFF_MESSAGE,
    messageKey: FOCUS_COMPANION_WORK_TO_OFF_MESSAGE_KEY,
    dismissed: false,
    raisedAt: '',
    suppressedByCooldown: false
  };
}

export function createDefaultFocusCompanionState() {
  return {
    version: FOCUS_COMPANION_STATE_VERSION,
    enabled: true,
    mode: FOCUS_COMPANION_DEFAULT_MODE,
    previousMode: null,
    updatedAt: '',
    workToOffPrompt: emptyPrompt(),
    workToOffHistory: {
      lastRaisedAt: '',
      lastDismissedPromptId: '',
      raisedCount: 0,
      sequence: 0
    }
  };
}

function normalizePrompt(raw) {
  const out = emptyPrompt();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  out.promptId = typeof raw.promptId === 'string' ? raw.promptId.slice(0, 80) : '';
  out.dismissed = raw.dismissed === true;
  out.pending = raw.pending === true && !out.dismissed && Boolean(out.promptId);
  out.raisedAt = isoOrEmpty(raw.raisedAt);
  out.suppressedByCooldown = raw.suppressedByCooldown === true;
  return out;
}

/**
 * Corrupt or partial data degrades field by field to defaults.
 * @param {unknown} raw
 */
export function normalizeFocusCompanionState(raw) {
  const out = createDefaultFocusCompanionState();
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return out;
    }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  out.enabled = raw.enabled !== false;
  if (isFocusCompanionMode(raw.mode)) out.mode = raw.mode;
  if (isFocusCompanionMode(raw.previousMode)) out.previousMode = raw.previousMode;
  out.updatedAt = isoOrEmpty(raw.updatedAt);
  out.workToOffPrompt = normalizePrompt(raw.workToOffPrompt);
  const h = raw.workToOffHistory;
  if (h && typeof h === 'object' && !Array.isArray(h)) {
    out.workToOffHistory.lastRaisedAt = isoOrEmpty(h.lastRaisedAt);
    out.workToOffHistory.lastDismissedPromptId =
      typeof h.lastDismissedPromptId === 'string' ? h.lastDismissedPromptId.slice(0, 80) : '';
    out.workToOffHistory.raisedCount =
      Number.isInteger(h.raisedCount) && h.raisedCount >= 0 ? h.raisedCount : 0;
    out.workToOffHistory.sequence =
      Number.isInteger(h.sequence) && h.sequence >= 0 ? h.sequence : 0;
  }
  if (!out.enabled) out.workToOffPrompt.pending = false;
  return out;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

/**
 * In-memory adapter (default). Keeps its own copy; tolerates corrupt writes.
 * @param {unknown} [initial]
 */
export function createMemoryFocusCompanionAdapter(initial = null) {
  let stored = initial == null ? null : cloneSafe(initial);
  return {
    read() {
      return stored == null ? null : cloneSafe(stored);
    },
    write(next) {
      stored = cloneSafe(next);
    },
    clear() {
      stored = null;
    }
  };
}

function cloneSafe(value) {
  try {
    return clone(value);
  } catch {
    return null;
  }
}

function safeRead(adapter) {
  try {
    return normalizeFocusCompanionState(adapter.read());
  } catch {
    return createDefaultFocusCompanionState();
  }
}

/**
 * @param {{ adapter?: { read: Function, write: Function, clear?: Function }, now?: () => (number|Date|string), cooldownMs?: number }} [options]
 */
export function createFocusCompanionStore(options = {}) {
  const adapter =
    options.adapter && typeof options.adapter.read === 'function' && typeof options.adapter.write === 'function'
      ? options.adapter
      : createMemoryFocusCompanionAdapter();
  const clock = typeof options.now === 'function' ? options.now : () => Date.now();
  const cooldownMs =
    Number.isFinite(options.cooldownMs) && options.cooldownMs >= 0
      ? options.cooldownMs
      : FOCUS_COMPANION_WORK_TO_OFF_COOLDOWN_MS;
  const listeners = new Set();

  function persist(state) {
    try {
      adapter.write(clone(state));
    } catch {
      // Storage failure must never break the companion.
    }
    const snapshot = clone(state);
    for (const listener of [...listeners]) {
      try {
        listener(clone(snapshot));
      } catch {
        // A faulty listener must not break others.
      }
    }
    return snapshot;
  }

  function getState() {
    return safeRead(adapter);
  }

  function setMode(nextMode, opts = {}) {
    const norm = normalizeFocusCompanionMode(nextMode);
    const state = getState();
    if (!norm.ok) {
      return { ok: false, changed: false, reason: norm.reason, promptRaised: false, state };
    }
    const next = norm.mode;
    if (next === state.mode) {
      return { ok: true, changed: false, reason: 'unchanged', promptRaised: false, state };
    }
    const at = new Date(toMs(opts.now ?? clock())).toISOString();
    const from = state.mode;
    state.previousMode = from;
    state.mode = next;
    state.updatedAt = at;

    let promptRaised = false;
    const isWorkToOff = from === 'work' && next === 'off';
    if (isWorkToOff && state.enabled) {
      const last = Date.parse(state.workToOffHistory.lastRaisedAt);
      const inCooldown =
        Number.isFinite(last) && Date.parse(at) - last < cooldownMs && Date.parse(at) >= last;
      if (inCooldown) {
        state.workToOffPrompt = { ...emptyPrompt(), suppressedByCooldown: true };
      } else {
        state.workToOffHistory.sequence += 1;
        state.workToOffHistory.raisedCount += 1;
        state.workToOffHistory.lastRaisedAt = at;
        state.workToOffPrompt = {
          ...emptyPrompt(),
          pending: true,
          promptId: `work-to-off-${state.workToOffHistory.sequence}`,
          raisedAt: at
        };
        promptRaised = true;
      }
    } else if (next !== 'off' || !isWorkToOff) {
      // Leaving the round, or arriving at off from personal / dnd: no prompt.
      state.workToOffPrompt = emptyPrompt();
    }
    return { ok: true, changed: true, reason: null, promptRaised, state: persist(state) };
  }

  function dismissWorkToOffPrompt(promptId) {
    const state = getState();
    const prompt = state.workToOffPrompt;
    if (!prompt.promptId) return { ok: false, dismissed: false, reason: 'no_prompt', state };
    if (typeof promptId === 'string' && promptId && promptId !== prompt.promptId) {
      return { ok: false, dismissed: false, reason: 'prompt_mismatch', state };
    }
    if (prompt.dismissed) return { ok: true, dismissed: false, reason: 'already_dismissed', state };
    prompt.pending = false;
    prompt.dismissed = true;
    state.workToOffHistory.lastDismissedPromptId = prompt.promptId;
    return { ok: true, dismissed: true, reason: null, state: persist(state) };
  }

  function setEnabled(enabled) {
    const state = getState();
    const nextEnabled = enabled !== false && Boolean(enabled);
    state.enabled = nextEnabled;
    if (!nextEnabled) state.workToOffPrompt = emptyPrompt();
    return persist(state);
  }

  function getSuggestions() {
    const state = getState();
    return getFocusCompanionSuggestions(state.mode, { enabled: state.enabled });
  }

  function getSuppressionFlags() {
    const state = getState();
    if (!state.enabled) return { suppressReminders: false, suppressWeekendTrayDot: false };
    return { ...getFocusCompanionSuppressionFlags(state.mode) };
  }

  function getWorkToOffPrompt() {
    const state = getState();
    return state.enabled ? clone(state.workToOffPrompt) : emptyPrompt();
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function reset() {
    try {
      if (typeof adapter.clear === 'function') adapter.clear();
      else adapter.write(createDefaultFocusCompanionState());
    } catch {
      // ignore
    }
    const fresh = createDefaultFocusCompanionState();
    for (const listener of [...listeners]) {
      try {
        listener(clone(fresh));
      } catch {
        // ignore
      }
    }
    return fresh;
  }

  return {
    getState,
    setMode,
    setEnabled,
    dismissWorkToOffPrompt,
    getWorkToOffPrompt,
    getSuggestions,
    getSuppressionFlags,
    subscribe,
    reset
  };
}
