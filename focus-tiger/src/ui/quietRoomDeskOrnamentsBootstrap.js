/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T130-K2 Quiet Room desk ornaments home mount.
 * Standalone bootstrap loaded as its own module from index.html (keeps src/main.js
 * untouched). Idempotently mounts the T130 overlay into the homepage stage
 * (#ft-home-v2-center-stage, falling back to #app), keeps its daylight glow in
 * sync with the T125 circadian period and the follow-daylight preference, and
 * re-labels it on language change. The overlay wrapper stays pointer-events: none
 * with a low z-index inside the stage stacking context (z1), below
 * #sprite-overlay (z3) and #ui-overlay / dock / modals (>= 10).
 */

import { t as defaultTranslate, onLocaleChange } from '../locales/i18n.js';
import {
  CIRCADIAN_CHECK_INTERVAL_MS
} from '../core/zenSpaceBackdrop/circadianDaylight.js';
import { readFollowDaylightPreference } from '../core/zenSpaceBackdrop/zenSpaceBackdropStore.js';
import { listQuietRoomEarnedDeskArtifactIds } from '../core/quietRoomEarnedKeepsakes.js';
import {
  QUIET_ROOM_DESK_ORNAMENT_COPY_KEYS,
  QUIET_ROOM_DESK_ORNAMENTS_TESTID,
  appendQuietRoomDeskOrnaments
} from './QuietRoomDeskOrnamentsUI.js';

export const QUIET_ROOM_DESK_ORNAMENTS_STAGE_ID = 'ft-home-v2-center-stage';
export const QUIET_ROOM_DESK_ORNAMENTS_FALLBACK_HOST_ID = 'app';
export const QUIET_ROOM_DESK_ORNAMENTS_BACKDROP_ID = 'ft-zen-space-backdrop';
export const QUIET_ROOM_DESK_ORNAMENTS_LAYER_Z_INDEX = '1';
/** Neutral glow used while the room is not following daylight. */
export const QUIET_ROOM_DESK_ORNAMENTS_NEUTRAL_PERIOD = 'midday';
export const QUIET_ROOM_DESK_ORNAMENTS_SYNC_INTERVAL_MS = CIRCADIAN_CHECK_INTERVAL_MS;

const ACTIVE = Symbol.for('focusTiger.quietRoomDeskOrnaments.bootstrap');

function resolveDocument(options) {
  if (options && options.document) return options.document;
  return typeof document !== 'undefined' ? document : null;
}

function byId(doc, id) {
  if (!doc || typeof doc.getElementById !== 'function') return null;
  try {
    return doc.getElementById(id) || null;
  } catch {
    return null;
  }
}

/**
 * Preferred host: the v2 center stage; fallback: #app.
 * @param {Document} doc
 * @param {Element} [explicit]
 */
export function resolveQuietRoomDeskOrnamentsHost(doc, explicit) {
  if (explicit && typeof explicit.appendChild === 'function') return explicit;
  return (
    byId(doc, QUIET_ROOM_DESK_ORNAMENTS_STAGE_ID) ||
    byId(doc, QUIET_ROOM_DESK_ORNAMENTS_FALLBACK_HOST_ID) ||
    null
  );
}

function resolveEarnedStorage(opts) {
  if (opts && Object.prototype.hasOwnProperty.call(opts, 'storage')) return opts.storage;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Same-document signals that may follow a newly earned keepsake. `storage`
 * only fires across documents, so the page becoming visible again, focus
 * moving inside the page, or finishing a click / key interaction re-reads the
 * earned list. Document-level only, so the window keeps its single `storage` listener.
 */
export const QUIET_ROOM_DESK_ORNAMENTS_EARNED_REFRESH_DOCUMENT_EVENTS = Object.freeze([
  'visibilitychange',
  'focusin',
  'click',
  'keyup'
]);

function readFollowDaylight(doc, readPreference) {
  const backdrop = byId(doc, QUIET_ROOM_DESK_ORNAMENTS_BACKDROP_ID);
  const attr =
    backdrop && typeof backdrop.getAttribute === 'function'
      ? backdrop.getAttribute('data-follow-daylight')
      : null;
  if (attr === 'true') return true;
  if (attr === 'false') return false;
  try {
    return readPreference() !== false;
  } catch {
    return true;
  }
}

/**
 * Mount (once) the Quiet Room desk ornaments on the homepage stage.
 * Repeated calls return the active handle instead of mounting again.
 *
 * @param {object} [options]
 * @returns {{ mounted: boolean, getElement: () => Element | null, refresh: () => void, destroy: () => void }}
 */
export function bootstrapQuietRoomDeskOrnaments(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const doc = resolveDocument(opts);
  if (!doc) {
    return { mounted: false, getElement: () => null, refresh() {}, destroy() {} };
  }
  const existingActive = doc[ACTIVE];
  if (existingActive && !existingActive.destroyed) {
    existingActive.ensureMounted();
    existingActive.sync();
    return existingActive.handle;
  }

  const translate = typeof opts.translate === 'function' ? opts.translate : defaultTranslate;
  const readPreference =
    typeof opts.readFollowDaylight === 'function'
      ? opts.readFollowDaylight
      : () => readFollowDaylightPreference(opts.storage);
  const now = typeof opts.now === 'function' ? opts.now : () => new Date();
  const setIntervalFn = typeof opts.setInterval === 'function' ? opts.setInterval : setInterval;
  const clearIntervalFn = typeof opts.clearInterval === 'function' ? opts.clearInterval : clearInterval;
  const ObserverCtor =
    'MutationObserver' in opts
      ? opts.MutationObserver
      : typeof MutationObserver === 'function'
        ? MutationObserver
        : null;
  const subscribeLocale = typeof opts.onLocaleChange === 'function' ? opts.onLocaleChange : onLocaleChange;
  const win = opts.window || (typeof window !== 'undefined' ? window : null);

  const state = {
    destroyed: false,
    controller: null,
    host: null,
    hostObserver: null,
    backdropObserver: null,
    timer: null,
    cleanups: [],
    syncing: false,
    handle: null
  };

  function applyLayerGuards(root) {
    if (!root) return;
    if (root.style) {
      root.style.pointerEvents = 'none';
      root.style.position = 'absolute';
      root.style.zIndex = QUIET_ROOM_DESK_ORNAMENTS_LAYER_Z_INDEX;
    }
    if (typeof root.setAttribute === 'function') {
      root.setAttribute('data-quiet-room-desk-ornaments-mounted', 'home');
      root.setAttribute('aria-label', translate(QUIET_ROOM_DESK_ORNAMENT_COPY_KEYS.regionLabel));
    }
  }

  function ensureMounted() {
    // Re-entrancy guard: creating the overlay mutates the DOM, which may notify
    // the host observer before the new controller is recorded.
    if (state.destroyed || state.mounting) return;
    state.mounting = true;
    try {
      ensureMountedInner();
    } finally {
      state.mounting = false;
    }
  }

  function ensureMountedInner() {
    if (state.destroyed) return;
    const host = resolveQuietRoomDeskOrnamentsHost(doc, opts.container);
    if (!host) {
      watchForHost();
      return;
    }
    if (state.controller && state.host === host && state.controller.element.parentNode === host) {
      stopHostWatchIfSettled(host);
      return;
    }
    // Adopt an overlay already present in the host (idempotent append).
    const overlayOptions = { ...(opts.overlayOptions || {}) };
    // The homepage passes the real earned-keepsake list (read-only provider over
    // bonded Yin's Collections curios, Sanctuary / kindness badges and practice
    // imprints, mapped onto placeable desk catalog ids). A new user with 0
    // earned keepsakes still gets [], so no empty slots and no toggle (#2811).
    // Callers may inject their own ownedArtifactIds (or a store) through
    // overlayOptions, or pass ownedArtifactIds to the bootstrap.
    if (
      !Object.prototype.hasOwnProperty.call(overlayOptions, 'ownedArtifactIds') &&
      !overlayOptions.store
    ) {
      overlayOptions.ownedArtifactIds =
        typeof opts.ownedArtifactIds !== 'undefined'
          ? opts.ownedArtifactIds
          : () => listQuietRoomEarnedDeskArtifactIds(resolveEarnedStorage(opts));
    }
    const controller = appendQuietRoomDeskOrnaments(host, {
      document: doc,
      translate,
      now,
      ...overlayOptions
    });
    if (state.controller && state.controller !== controller) {
      // Host changed (fallback #app -> stage): retire the old overlay.
      try {
        state.controller.destroy();
      } catch {
        // ignore
      }
    }
    state.controller = controller;
    state.host = host;
    applyLayerGuards(controller.element);
    stopHostWatchIfSettled(host);
    observeBackdrop();
  }

  function stopHostWatchIfSettled(host) {
    const settled = opts.container || (host && host.id === QUIET_ROOM_DESK_ORNAMENTS_STAGE_ID) ||
      (host && typeof host.getAttribute === 'function' && host.getAttribute('id') === QUIET_ROOM_DESK_ORNAMENTS_STAGE_ID);
    if (settled && state.hostObserver) {
      state.hostObserver.disconnect();
      state.hostObserver = null;
    }
  }

  function watchForHost() {
    if (state.hostObserver || state.destroyed || typeof ObserverCtor !== 'function') return;
    const target = doc.documentElement || doc.body;
    if (!target) return;
    try {
      state.hostObserver = new ObserverCtor(() => {
        if (state.destroyed) return;
        // Only react when the host is missing or a better host (the stage) appeared.
        // The overlay's own re-render mutates childList, so never refresh from here.
        const before = state.controller;
        const beforeHost = state.host;
        if (before && beforeHost && before.element.parentNode === beforeHost &&
            beforeHost.getAttribute && beforeHost.getAttribute('id') === QUIET_ROOM_DESK_ORNAMENTS_STAGE_ID) {
          return;
        }
        ensureMounted();
        if (state.controller && (state.controller !== before || state.host !== beforeHost)) sync();
      });
      state.hostObserver.observe(target, { childList: true, subtree: true });
    } catch {
      state.hostObserver = null;
    }
  }

  function observeBackdrop() {
    if (state.backdropObserver || state.destroyed || typeof ObserverCtor !== 'function') return;
    const targets = [byId(doc, QUIET_ROOM_DESK_ORNAMENTS_BACKDROP_ID), doc.documentElement, doc.body].filter(Boolean);
    if (targets.length === 0) return;
    try {
      state.backdropObserver = new ObserverCtor(() => {
        if (state.destroyed || state.syncing) return;
        ensureMounted();
        sync();
      });
      for (const target of targets) {
        state.backdropObserver.observe(target, {
          attributes: true,
          attributeFilter: ['data-circadian-period', 'data-follow-daylight']
        });
      }
    } catch {
      state.backdropObserver = null;
    }
  }

  function sync() {
    if (state.destroyed || state.syncing) return;
    state.syncing = true;
    try {
      ensureMounted();
      const controller = state.controller;
      if (!controller) return;
      applyLayerGuards(controller.element);
      const follow = readFollowDaylight(doc, readPreference);
      if (typeof controller.setDaylightPeriod === 'function') {
        // Following: clear any explicit period so the overlay reads the T125 DOM period / clock.
        // Not following: pin a neutral glow so clock changes no longer tint the pedestals.
        controller.setDaylightPeriod(follow ? null : QUIET_ROOM_DESK_ORNAMENTS_NEUTRAL_PERIOD);
      }
      if (typeof controller.refresh === 'function') controller.refresh();
      if (controller.element && typeof controller.element.setAttribute === 'function') {
        controller.element.setAttribute('data-follow-daylight', follow ? 'true' : 'false');
      }
    } finally {
      state.syncing = false;
    }
  }

  function destroy() {
    if (state.destroyed) return;
    state.destroyed = true;
    for (const cleanup of state.cleanups.splice(0)) {
      try {
        cleanup();
      } catch {
        // ignore
      }
    }
    if (state.hostObserver) {
      state.hostObserver.disconnect();
      state.hostObserver = null;
    }
    if (state.backdropObserver) {
      state.backdropObserver.disconnect();
      state.backdropObserver = null;
    }
    if (state.timer !== null) {
      try {
        clearIntervalFn(state.timer);
      } catch {
        // ignore
      }
      state.timer = null;
    }
    if (state.controller) {
      try {
        state.controller.destroy();
      } catch {
        // ignore
      }
      state.controller = null;
    }
    state.host = null;
    if (doc[ACTIVE] === state) delete doc[ACTIVE];
  }

  state.handle = {
    get mounted() {
      return Boolean(state.controller && state.controller.element && state.controller.element.parentNode);
    },
    getElement() {
      return state.controller ? state.controller.element : null;
    },
    refresh() {
      sync();
    },
    destroy
  };
  state.ensureMounted = ensureMounted;
  state.sync = sync;
  doc[ACTIVE] = state;

  try {
    const unsubscribe = subscribeLocale(() => sync());
    if (typeof unsubscribe === 'function') state.cleanups.push(unsubscribe);
  } catch {
    // ignore
  }
  if (win && typeof win.addEventListener === 'function') {
    const onStorage = () => sync();
    win.addEventListener('storage', onStorage);
    state.cleanups.push(() => win.removeEventListener && win.removeEventListener('storage', onStorage));
  }
  if (typeof doc.addEventListener === 'function') {
    for (const type of QUIET_ROOM_DESK_ORNAMENTS_EARNED_REFRESH_DOCUMENT_EVENTS) {
      const handler = () => sync();
      doc.addEventListener(type, handler);
      state.cleanups.push(() => doc.removeEventListener && doc.removeEventListener(type, handler));
    }
  }
  try {
    const id = setIntervalFn(() => sync(), opts.syncIntervalMs || QUIET_ROOM_DESK_ORNAMENTS_SYNC_INTERVAL_MS);
    if (id && typeof id === 'object' && typeof id.unref === 'function') id.unref();
    state.timer = id ?? null;
  } catch {
    state.timer = null;
  }

  ensureMounted();
  if (!state.hostObserver && !opts.container) {
    const host = state.host;
    const isStage = host && typeof host.getAttribute === 'function' && host.getAttribute('id') === QUIET_ROOM_DESK_ORNAMENTS_STAGE_ID;
    if (!isStage) watchForHost();
  }
  sync();
  return state.handle;
}

function autoBoot() {
  try {
    bootstrapQuietRoomDeskOrnaments();
  } catch {
    // Decorative layer; never break app boot.
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoBoot, { once: true });
  } else {
    autoBoot();
  }
}
