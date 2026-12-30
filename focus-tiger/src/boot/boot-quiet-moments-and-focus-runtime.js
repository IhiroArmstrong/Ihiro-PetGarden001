/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #32-K2e + T150-K1g — lightweight startup mount for the Quiet Moments runtime
 * and the Apple Focus runtime.
 *
 * Loaded as its own module from index.html, following the existing standalone
 * bootstrap pattern, so src/main.js stays untouched (B1 main.js line cap).
 *
 * Both runtimes read optional `window.desktopShell` methods through optional
 * chaining. On the web build, an older preload, or in headless tests where
 * `desktopShell` is absent, the mount succeeds silently and does nothing
 * beyond keeping in-memory state.
 *
 * Re-mounting destroys the previous instances first (idempotent). `beforeunload`
 * tears everything down. The active mount is exposed read-only-ish on
 * `window.__focusTigerQuietMomentsFocusRuntime` for downstream UI wiring.
 *
 * No UI is rendered and no storage key is registered.
 *
 * #32-K2g + T150-K1i: unless a store is injected, both runtimes use the shared
 * persistent stores that the Preferences cards write to.
 */

import { createQuietMomentsRuntime } from './quietMomentsRuntime.js';
import { installVoiceOsRuntime } from '../core/voiceOsRuntimeInstall.js';
import { createAppleFocusRuntime } from './appleFocusRuntime.js';
import {
  getSharedQuietMomentsStore,
  getSharedFocusCompanionStore
} from '../core/quietMomentsAndFocusSharedStores.js';

export const QUIET_MOMENTS_FOCUS_RUNTIME_GLOBAL = '__focusTigerQuietMomentsFocusRuntime';

const ACTIVE = Symbol.for('focusTiger.quietMomentsFocusRuntime.bootstrap');

function resolveWindow(options) {
  if (options && options.window) return options.window;
  try {
    return typeof window !== 'undefined' ? window : null;
  } catch {
    return null;
  }
}

/** Shared persistent store, or undefined so the runtime falls back to its memory store. */
function sharedStore(getter) {
  try {
    return getter();
  } catch {
    return undefined;
  }
}

function safeDestroy(runtime) {
  try {
    runtime?.destroy?.();
  } catch {
    // ignore
  }
}

/**
 * @param {{
 *   window?: any,
 *   quietMoments?: Record<string, any>,
 *   appleFocus?: Record<string, any>,
 *   factories?: { quietMoments?: Function, appleFocus?: Function }
 * }} [options]
 */
export function mountQuietMomentsAndFocusRuntime(options = {}) {
  const win = resolveWindow(options);
  if (!win) return null;

  const previous = win[ACTIVE];
  if (previous) {
    try {
      previous.destroy();
    } catch {
      // ignore
    }
  }

  const createQuiet = options.factories?.quietMoments || createQuietMomentsRuntime;
  const createFocus = options.factories?.appleFocus || createAppleFocusRuntime;

  let quietMoments = null;
  let appleFocus = null;
  try {
    quietMoments = createQuiet({ window: win, store: sharedStore(getSharedQuietMomentsStore), ...(options.quietMoments || {}) });
  } catch {
    quietMoments = null;
  }
  try {
    appleFocus = createFocus({ window: win, store: sharedStore(getSharedFocusCompanionStore), ...(options.appleFocus || {}) });
  } catch {
    appleFocus = null;
  }

  let destroyed = false;
  const onBeforeUnload = () => handle.destroy();

  const handle = {
    quietMoments,
    appleFocus,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      safeDestroy(quietMoments);
      safeDestroy(appleFocus);
      try {
        win.removeEventListener?.('beforeunload', onBeforeUnload);
      } catch {
        // ignore
      }
      if (win[ACTIVE] === handle) {
        try {
          delete win[ACTIVE];
        } catch {
          win[ACTIVE] = null;
        }
      }
      try {
        if (win[QUIET_MOMENTS_FOCUS_RUNTIME_GLOBAL] === handle) delete win[QUIET_MOMENTS_FOCUS_RUNTIME_GLOBAL];
      } catch {
        // ignore
      }
    },
    isDestroyed: () => destroyed
  };

  win[ACTIVE] = handle;
  try {
    win[QUIET_MOMENTS_FOCUS_RUNTIME_GLOBAL] = handle;
  } catch {
    // ignore
  }
  try {
    win.addEventListener?.('beforeunload', onBeforeUnload);
  } catch {
    // ignore
  }
  return handle;
}

function autoBoot() {
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    mountQuietMomentsAndFocusRuntime();
    try { installVoiceOsRuntime(); } catch { /* Voice OS mount must never break boot. */ }
  } catch {
    // Never break app boot.
  }
}

autoBoot();
