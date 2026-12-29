/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #32-K2d + T150-K1f — mount the merged Your Quiet Moments settings card (#32-K2a)
 * and the Apple Focus settings card (T150-K1d) together inside the Settings sheet.
 *
 * Both cards keep their own state in the already-merged in-memory core stores.
 * No new storage key is registered and no browser storage is touched here.
 *
 * #32-K2g + T150-K1i: by default both cards now use the shared device-local
 * persistent stores (core/quietMomentsAndFocusSharedStores.js), which the
 * runtime bridges also use. Explicitly injected stores still win.
 */

import { createQuietMomentsStore } from '../core/quietMoments/quietMomentsStore.js';
import { createFocusCompanionStore } from '../core/focusCompanion/focusCompanionState.js';
import {
  getSharedQuietMomentsStore,
  getSharedFocusCompanionStore
} from '../core/quietMomentsAndFocusSharedStores.js';
import { createQuietMomentsPreferenceUI } from './QuietMomentsPreferenceUI.js';
import { createAppleFocusCompanionPreferenceUI } from './AppleFocusCompanionPreferenceUI.js';

export const PREFERENCES_QUIET_FOCUS_GROUP_TESTID = 'settings-quiet-moments-mac-focus-group';
export const PREFERENCES_QUIET_FOCUS_SLOT_QUIET = 'quiet-moments';
export const PREFERENCES_QUIET_FOCUS_SLOT_FOCUS = 'mac-focus';

/** Session-scoped stores shared by every Settings sheet instance (memory adapters only). */
let sessionQuietMomentsStore = null;
let sessionFocusCompanionStore = null;

export function getPreferencesQuietMomentsStore() {
  if (!sessionQuietMomentsStore) {
    try {
      sessionQuietMomentsStore = getSharedQuietMomentsStore();
    } catch {
      sessionQuietMomentsStore = createQuietMomentsStore();
    }
  }
  return sessionQuietMomentsStore;
}

export function getPreferencesFocusCompanionStore() {
  if (!sessionFocusCompanionStore) {
    try {
      // Shared persistent store: missing data already reads back as Off.
      sessionFocusCompanionStore = getSharedFocusCompanionStore();
    } catch {
      sessionFocusCompanionStore = createFocusCompanionStore();
      // The settings card is designed to start Off; align the fresh in-memory store with it.
      try {
        sessionFocusCompanionStore.setEnabled(false);
      } catch {
        // Keep going with whatever the store reports.
      }
    }
  }
  return sessionFocusCompanionStore;
}

/** @type {WeakMap<object, any>} */
const handlesByContainer = new WeakMap();

function safe(fn, fallback = undefined) {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

function makeSlot(doc, name) {
  const slot = doc.createElement('div');
  slot.className = 'settings-quiet-focus-group__slot';
  slot.setAttribute('data-settings-card-slot', name);
  slot.style.marginTop = '12px';
  slot.style.minWidth = '0';
  return slot;
}

/**
 * @param {{
 *   container: any,
 *   before?: any,
 *   doc?: any,
 *   locale?: string | (() => string),
 *   quietMomentsStore?: any,
 *   focusCompanionStore?: any,
 *   factories?: { quietMoments?: Function, appleFocus?: Function }
 * }} options
 */
export function mountQuietNudgeAndMacFocusCards(options = {}) {
  const container = options.container;
  if (!container) return null;
  const doc = options.doc || container.ownerDocument || globalThis.document;
  if (!doc || typeof doc.createElement !== 'function') return null;

  const existing = handlesByContainer.get(container);
  if (existing && !existing.destroyed && existing.element?.parentNode === container) {
    existing.setLocale(typeof options.locale === 'function' ? safe(() => options.locale(), undefined) : options.locale);
    existing.refresh();
    return existing;
  }
  // Drop a stale group left behind by an earlier handle.
  const stale = safe(() => container.querySelector?.('[data-testid="' + PREFERENCES_QUIET_FOCUS_GROUP_TESTID + '"]'), null);
  if (stale) safe(() => stale.remove());

  const quietStore = options.quietMomentsStore || safe(() => getPreferencesQuietMomentsStore(), null);
  const focusStore = options.focusCompanionStore || safe(() => getPreferencesFocusCompanionStore(), null);
  const createQuiet = options.factories?.quietMoments || createQuietMomentsPreferenceUI;
  const createFocus = options.factories?.appleFocus || createAppleFocusCompanionPreferenceUI;

  let localeSource = options.locale;
  const resolveLocale = () => {
    if (typeof localeSource === 'function') return safe(() => localeSource(), undefined);
    return localeSource;
  };

  const group = doc.createElement('section');
  group.className = 'settings-quiet-focus-group';
  group.setAttribute('data-testid', PREFERENCES_QUIET_FOCUS_GROUP_TESTID);
  group.style.display = 'flex';
  group.style.flexDirection = 'column';
  group.style.minWidth = '0';

  const quietSlot = makeSlot(doc, PREFERENCES_QUIET_FOCUS_SLOT_QUIET);
  const focusSlot = makeSlot(doc, PREFERENCES_QUIET_FOCUS_SLOT_FOCUS);
  group.appendChild(quietSlot);
  group.appendChild(focusSlot);

  const before = options.before ?? null;
  if (before && before.parentNode === container && typeof container.insertBefore === 'function') {
    container.insertBefore(group, before);
  } else {
    container.appendChild(group);
  }

  let quietCard = null;
  let focusCard = null;
  const failures = { quietMoments: false, appleFocus: false };

  const mountQuiet = () => {
    if (quietCard) return;
    try {
      const initialState = quietStore ? safe(() => quietStore.getState(), undefined) : undefined;
      quietCard = createQuiet(quietSlot, {
        document: doc,
        locale: () => resolveLocale() ?? doc.documentElement?.getAttribute?.('lang') ?? 'en',
        initialState,
        onChange(_preferences, change) {
          if (!quietStore || !change) return undefined;
          let result;
          if (change.type === 'moment') result = quietStore.updateMoment(change.id, change.patch);
          else if (change.type === 'longStretchThreshold') result = quietStore.setLongStretchThreshold(change.minutes);
          if (result && result.persisted === false) return false;
          return undefined;
        }
      });
      failures.quietMoments = false;
    } catch {
      quietCard = null;
      failures.quietMoments = true;
      safe(() => { quietSlot.textContent = ''; });
      quietSlot.hidden = true;
    }
  };

  const mountFocus = () => {
    if (focusCard) return;
    try {
      const state = focusStore ? safe(() => focusStore.getState(), null) : null;
      const prompt = focusStore ? safe(() => focusStore.getWorkToOffPrompt(), null) : null;
      focusCard = createFocus({
        container: focusSlot,
        doc,
        locale: resolveLocale(),
        enabled: state ? state.enabled === true : false,
        workToOffPromptVisible: Boolean(prompt && prompt.pending === true),
        onEnabledChange(enabled) {
          if (!focusStore) return;
          safe(() => focusStore.setEnabled(enabled === true));
        },
        onDismissWorkToOffPrompt() {
          if (!focusStore) return;
          safe(() => {
            const current = focusStore.getWorkToOffPrompt();
            focusStore.dismissWorkToOffPrompt(current?.promptId);
          });
        }
      });
      failures.appleFocus = false;
    } catch {
      focusCard = null;
      failures.appleFocus = true;
      safe(() => { focusSlot.textContent = ''; });
      focusSlot.hidden = true;
    }
  };

  mountQuiet();
  mountFocus();

  const handle = {
    element: group,
    destroyed: false,
    getFailures() {
      return { ...failures };
    },
    getCards() {
      return { quietMoments: quietCard, appleFocus: focusCard };
    },
    setLocale(nextLocale) {
      if (handle.destroyed) return;
      if (nextLocale !== undefined && nextLocale !== null) localeSource = nextLocale;
      const locale = resolveLocale();
      if (quietCard) safe(() => quietCard.setLocale(() => resolveLocale() ?? 'en'));
      if (focusCard && locale) safe(() => focusCard.setLocale(locale));
      else if (focusCard) safe(() => focusCard.setLocale(doc.documentElement?.getAttribute?.('lang') || 'en'));
    },
    refresh() {
      if (handle.destroyed) return;
      // Retry a card that failed earlier, without duplicating a live one.
      if (!quietCard && failures.quietMoments) {
        quietSlot.hidden = false;
        mountQuiet();
      }
      if (!focusCard && failures.appleFocus) {
        focusSlot.hidden = false;
        mountFocus();
      }
      if (quietCard && quietStore) {
        const state = safe(() => quietStore.getState(), undefined);
        if (state) safe(() => quietCard.update(state));
      }
      if (focusCard && focusStore) {
        const state = safe(() => focusStore.getState(), null);
        if (state) safe(() => focusCard.setEnabled(state.enabled === true));
        const prompt = safe(() => focusStore.getWorkToOffPrompt(), null);
        if (prompt && prompt.pending === true) safe(() => focusCard.showWorkToOffPrompt());
        else safe(() => focusCard.hideWorkToOffPrompt());
      }
      handle.setLocale(undefined);
    },
    destroy() {
      if (handle.destroyed) return;
      handle.destroyed = true;
      if (quietCard) safe(() => quietCard.destroy());
      if (focusCard) safe(() => focusCard.destroy());
      quietCard = null;
      focusCard = null;
      safe(() => group.remove());
      if (handlesByContainer.get(container) === handle) handlesByContainer.delete(container);
    }
  };
  handlesByContainer.set(container, handle);
  return handle;
}
