/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * SC-03: the home center stage no longer renders desk keepsake medallions,
 * empty slots, or the desk keepsakes visibility toggle.
 * Saved keepsakes remain untouched and available in the user's collections.
 */

import {
  CIRCADIAN_CHECK_INTERVAL_MS
} from '../core/zenSpaceBackdrop/circadianDaylight.js';
import { QUIET_ROOM_DESK_ORNAMENTS_TESTID } from './QuietRoomDeskOrnamentsUI.js';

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

/** Document-level refresh signals retained for existing callers. */
export const QUIET_ROOM_DESK_ORNAMENTS_EARNED_REFRESH_DOCUMENT_EVENTS = Object.freeze([
  'visibilitychange',
  'focusin',
  'click',
  'keyup'
]);

/**
 * Keep the home center stage clear. Removes any previously mounted desk overlay
 * without changing stored keepsake data.
 *
 * @param {object} [options]
 * @returns {{ mounted: boolean, getElement: () => Element | null, refresh: () => void, destroy: () => void }}
 */
export function bootstrapQuietRoomDeskOrnaments(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const doc = resolveDocument(opts);

  function clear() {
    if (!doc) return;
    const active = doc[ACTIVE];
    if (active) {
      try {
        active.handle?.destroy?.();
      } catch {
        // Continue removing leftover DOM below.
      }
      delete doc[ACTIVE];
    }
    const leftovers = new Set();
    const selectors = [
      '[data-testid="' + QUIET_ROOM_DESK_ORNAMENTS_TESTID + '"]',
      '[data-testid="quiet-room-desk-ornaments-picker"]'
    ];
    for (const host of [doc, opts.container]) {
      if (host && typeof host.querySelectorAll === 'function') {
        for (const selector of selectors) {
          for (const node of Array.from(host.querySelectorAll(selector))) leftovers.add(node);
        }
      }
    }
    if (!leftovers.size) {
      const hosts = [
        opts.container,
        byId(doc, QUIET_ROOM_DESK_ORNAMENTS_STAGE_ID),
        byId(doc, QUIET_ROOM_DESK_ORNAMENTS_FALLBACK_HOST_ID)
      ];
      for (const host of hosts) {
        for (const child of Array.from(host?.childNodes || [])) {
          if (child?.getAttribute?.('data-testid') === QUIET_ROOM_DESK_ORNAMENTS_TESTID) {
            leftovers.add(child);
          }
        }
      }
    }
    const controllerKey = Symbol.for('focusTiger.quietRoomDeskOrnaments.controller');
    for (const node of leftovers) {
      try {
        node[controllerKey]?.destroy?.();
      } catch {
        // Remove the element even if its controller cannot finish cleanup.
      }
      if (node.parentNode) node.parentNode.removeChild(node);
    }
  }

  clear();
  return {
    mounted: false,
    getElement: () => null,
    refresh: clear,
    destroy: clear
  };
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
