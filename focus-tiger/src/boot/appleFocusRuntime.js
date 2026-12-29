/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T150-K1g — renderer runtime bridge for the Apple Focus companion.
 *
 * Consumes Focus modes that the desktop shell already validated (#T150-K1e):
 * - on startup, pulls a mode queued during cold start via
 *   `window.desktopShell?.takePendingFocusDeepLink?.()`
 *   → `{ ok: true, mode }` or `{ ok: false, mode: null }`;
 * - subscribes to later links via `window.desktopShell?.onFocusDeepLink?.(cb)`,
 *   which calls `cb({ mode })` and returns an unsubscribe function.
 *
 * Every payload is re-checked against the strict 4-mode whitelist
 * (work | personal | dnd | off) before it reaches the T150-K1a state machine
 * (`createFocusCompanionStore().setMode`). A raw canonical URL string is also
 * accepted and passed through the T150-K1c parser. Anything else is ignored.
 *
 * Downstream UI can read `getSnapshot()` and `subscribe(listener)`, or listen
 * for the `focus-tiger:apple-focus-mode` window event. The runtime renders no
 * UI, performs no privileged action, and touches no storage.
 *
 * Missing `desktopShell`, older preloads, rejected promises and unexpected
 * shapes degrade silently.
 */

import { createFocusCompanionStore } from '../core/focusCompanion/focusCompanionState.js';
import { isFocusCompanionMode } from '../core/focusCompanion/focusCompanionModes.js';
import { parseFocusDeepLink } from '../core/focusCompanion/focusDeepLinkParse.js';

export const APPLE_FOCUS_MODE_EVENT = 'focus-tiger:apple-focus-mode';

/**
 * Extract a whitelisted mode from a desktop payload, or null.
 * Accepts `'work'`, `{ mode }`, `{ ok: true, mode }`, or a canonical
 * `samatia://focus?mode=...` URL.
 * @param {unknown} payload
 * @returns {'work'|'personal'|'dnd'|'off' | null}
 */
export function readFocusModeFromPayload(payload) {
  try {
    if (typeof payload === 'string') {
      if (isFocusCompanionMode(payload)) return /** @type {any} */ (payload);
      const parsed = parseFocusDeepLink(payload);
      return parsed && parsed.ok === true && isFocusCompanionMode(parsed.mode) ? parsed.mode : null;
    }
    if (!payload || typeof payload !== 'object') return null;
    const p = /** @type {{ ok?: unknown, mode?: unknown, url?: unknown }} */ (payload);
    if (p.ok === false) return null;
    if (isFocusCompanionMode(p.mode)) return /** @type {any} */ (p.mode);
    if (p.mode === undefined && typeof p.url === 'string') {
      const parsed = parseFocusDeepLink(p.url);
      return parsed && parsed.ok === true && isFocusCompanionMode(parsed.mode) ? parsed.mode : null;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * @param {{
 *   window?: any,
 *   store?: ReturnType<typeof createFocusCompanionStore>,
 *   now?: () => (number | Date | string),
 *   onChange?: (snapshot: any, change: any) => void,
 *   autoStart?: boolean
 * }} [options]
 */
export function createAppleFocusRuntime(options = {}) {
  const win = options.window ?? (typeof globalThis !== 'undefined' ? globalThis.window : undefined) ?? null;
  const store = options.store ?? createFocusCompanionStore({ now: options.now });
  let destroyed = false;
  let started = false;
  let generation = 0;
  /** @type {null | (() => void)} */
  let unsubscribeShell = null;
  let desktopBridgeAvailable = false;
  /** @type {any} */
  let lastChange = null;
  /** @type {Set<(snapshot: any, change: any) => void>} */
  const listeners = new Set();
  if (typeof options.onChange === 'function') listeners.add(options.onChange);

  function desktopShell() {
    try {
      return win?.desktopShell ?? null;
    } catch {
      return null;
    }
  }

  function getSnapshot() {
    let state = null;
    let suggestions = null;
    let suppressionFlags = null;
    let workToOffPrompt = null;
    try {
      state = store.getState();
      suggestions = store.getSuggestions();
      suppressionFlags = store.getSuppressionFlags();
      workToOffPrompt = store.getWorkToOffPrompt();
    } catch {
      // Leave nulls; never throw to callers.
    }
    return { state, suggestions, suppressionFlags, workToOffPrompt, lastChange };
  }

  function notify(change) {
    lastChange = change;
    const snapshot = getSnapshot();
    try {
      if (win && typeof win.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        win.dispatchEvent(new CustomEvent(APPLE_FOCUS_MODE_EVENT, { detail: { snapshot, change } }));
      }
    } catch {
      // best effort
    }
    for (const listener of [...listeners]) {
      try {
        listener(snapshot, change);
      } catch {
        // A faulty listener must not break others.
      }
    }
  }

  /**
   * Validate and apply one payload. Returns a small result; never throws.
   * @param {unknown} payload
   * @param {'pending' | 'event' | 'manual'} [source]
   */
  function applyPayload(payload, source = 'manual') {
    if (destroyed) return { ok: false, applied: false, reason: 'destroyed', mode: null };
    const mode = readFocusModeFromPayload(payload);
    if (!mode) return { ok: false, applied: false, reason: 'rejected', mode: null };
    let result;
    try {
      result = store.setMode(mode);
    } catch {
      return { ok: false, applied: false, reason: 'store_failed', mode };
    }
    if (!result || result.ok !== true) {
      return { ok: false, applied: false, reason: result?.reason ?? 'rejected', mode };
    }
    const change = {
      mode,
      source,
      changed: result.changed === true,
      promptRaised: result.promptRaised === true
    };
    if (change.changed) notify(change);
    return { ok: true, applied: change.changed, reason: result.reason ?? null, mode, change };
  }

  function subscribeShell() {
    const shell = desktopShell();
    let on;
    try {
      on = shell?.onFocusDeepLink;
    } catch {
      on = null;
    }
    if (typeof on !== 'function') return;
    desktopBridgeAvailable = true;
    try {
      const off = on.call(shell, (payload) => {
        if (destroyed) return;
        applyPayload(payload, 'event');
      });
      unsubscribeShell = typeof off === 'function' ? off : null;
    } catch {
      unsubscribeShell = null;
    }
  }

  async function takePending(gen) {
    const shell = desktopShell();
    let take;
    try {
      take = shell?.takePendingFocusDeepLink;
    } catch {
      take = null;
    }
    if (typeof take !== 'function') return null;
    desktopBridgeAvailable = true;
    let result;
    try {
      result = await take.call(shell);
    } catch {
      return null;
    }
    if (destroyed || gen !== generation) return null;
    if (!result || typeof result !== 'object' || result.ok !== true) return null;
    return applyPayload(result, 'pending');
  }

  function start() {
    if (destroyed || started) return api;
    started = true;
    generation += 1;
    subscribeShell();
    void takePending(generation);
    return api;
  }

  function stop() {
    generation += 1;
    started = false;
    if (unsubscribeShell) {
      try {
        unsubscribeShell();
      } catch {
        // ignore
      }
      unsubscribeShell = null;
    }
    return api;
  }

  function destroy() {
    stop();
    destroyed = true;
    listeners.clear();
    return api;
  }

  /** @param {(snapshot: any, change: any) => void} listener */
  function subscribe(listener) {
    if (destroyed || typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  const api = {
    store,
    start,
    stop,
    destroy,
    subscribe,
    applyPayload,
    getSnapshot,
    getState: () => {
      try {
        return store.getState();
      } catch {
        return null;
      }
    },
    isStarted: () => started && !destroyed,
    isDestroyed: () => destroyed,
    getStatus: () => ({ started, destroyed, desktopBridgeAvailable, subscribed: unsubscribeShell !== null })
  };

  if (options.autoStart !== false) start();
  return api;
}
