/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T157-K2: day / night backdrop crossfade for the 3 default Zen Space presets.
 *
 * The base image (.ft-zen-space-backdrop__image) keeps showing the daytime
 * window-light preset (or the user's custom upload) exactly as before. This
 * module adds one night overlay image (.ft-zen-space-backdrop__night) inside the
 * existing ambient daylight layer, above the base image and below the veil.
 *
 * It follows the attributes ZenSpaceBackdropUI already writes on
 * #ft-zen-space-backdrop:
 *   - data-circadian-period = morning | midday | evening | night
 *   - data-follow-daylight  = true | false
 *   - data-mode             = preset-1 | preset-2 | preset-3 | custom
 * evening / night fade the night overlay in (opacity 0 -> 1); morning / midday
 * fade it out. A custom upload, or Follow daylight turned OFF, always keeps the
 * night overlay hidden, so those cases look exactly as before.
 *
 * Decorative only: never throws, never writes storage, never touches main.js.
 */

import {
  ZEN_SPACE_BACKDROP_CUSTOM_MODE,
  getZenSpaceBackdropNightSrc,
  getZenSpaceBackdropPreset,
  resolveZenSpaceBackdropPhase
} from '../core/zenSpaceBackdrop/zenSpaceBackdropCatalog.js';

export const ZEN_SPACE_BACKDROP_ROOT_ID = 'ft-zen-space-backdrop';
export const ZEN_SPACE_BACKDROP_NIGHT_CLASS = 'ft-zen-space-backdrop__night';
export const ZEN_SPACE_BACKDROP_NIGHT_ATTR = 'data-night-backdrop';
export const ZEN_SPACE_BACKDROP_AUTO_NIGHT_DIM_ATTR = 'data-auto-night-dim';

/**
 * Soft auto night dim for system presets that ship only a daytime image (no
 * dedicated nightSrc), e.g. the 0101V presets. Returns the circadian period to
 * dim for ('evening' | 'night'), or null when no dim should apply:
 *   - custom uploads and unknown modes are never dimmed;
 *   - presets with a dedicated nightSrc keep their night overlay instead;
 *   - Follow daylight OFF keeps the plain daytime image;
 *   - morning / midday (and unknown periods) stay daytime.
 * @param {{ mode?: unknown, period?: unknown, followDaylight?: unknown }} state
 * @returns {'evening' | 'night' | null}
 */
export function resolveZenSpaceAutoNightDim(state = {}) {
  const mode = state.mode;
  if (typeof mode !== 'string' || mode === ZEN_SPACE_BACKDROP_CUSTOM_MODE) return null;
  if (!getZenSpaceBackdropPreset(mode)) return null;
  if (getZenSpaceBackdropNightSrc(mode)) return null;
  if (state.followDaylight === 'false' || state.followDaylight === false) return null;
  if (resolveZenSpaceBackdropPhase(state.period) !== 'night') return null;
  return state.period === 'evening' ? 'evening' : 'night';
}

/**
 * Write or clear data-auto-night-dim on the backdrop root.
 * @param {HTMLElement} root
 * @returns {'evening' | 'night' | null}
 */
function syncZenSpaceAutoNightDim(root) {
  const dim = resolveZenSpaceAutoNightDim({
    mode: root.getAttribute('data-mode'),
    period: root.getAttribute('data-circadian-period'),
    followDaylight: root.getAttribute('data-follow-daylight')
  });
  if (dim) root.setAttribute(ZEN_SPACE_BACKDROP_AUTO_NIGHT_DIM_ATTR, dim);
  else if (typeof root.removeAttribute === 'function') {
    root.removeAttribute(ZEN_SPACE_BACKDROP_AUTO_NIGHT_DIM_ATTR);
  }
  return dim;
}

const OBSERVED_ATTRS = ['data-circadian-period', 'data-follow-daylight', 'data-mode'];

/**
 * Decide whether the night overlay should be visible.
 * @param {{ mode?: unknown, period?: unknown, followDaylight?: unknown }} state
 * @returns {boolean}
 */
export function shouldShowZenSpaceNightBackdrop(state = {}) {
  const mode = state.mode;
  if (mode === ZEN_SPACE_BACKDROP_CUSTOM_MODE) return false;
  if (!getZenSpaceBackdropNightSrc(mode)) return false;
  if (state.followDaylight === 'false' || state.followDaylight === false) return false;
  return resolveZenSpaceBackdropPhase(state.period) === 'night';
}

/**
 * Create the night overlay once, inside the daylight layer when present
 * (so the root child order image / daylight / veil is unchanged).
 * @param {Document} doc
 * @param {HTMLElement} root
 * @returns {HTMLElement | null}
 */
export function ensureZenSpaceNightLayer(doc, root) {
  if (!doc || !root || typeof root.querySelector !== 'function') return null;
  let night = root.querySelector('.' + ZEN_SPACE_BACKDROP_NIGHT_CLASS);
  if (night) return night;
  night = doc.createElement('img');
  night.className = ZEN_SPACE_BACKDROP_NIGHT_CLASS;
  night.alt = '';
  night.decoding = 'async';
  night.draggable = false;
  night.setAttribute('aria-hidden', 'true');
  const daylight = root.querySelector('.ft-zen-space-backdrop__daylight');
  if (daylight && typeof daylight.insertBefore === 'function') {
    daylight.insertBefore(night, daylight.firstChild ?? null);
  } else {
    const veil = root.querySelector('.ft-zen-space-backdrop__veil');
    if (veil && typeof root.insertBefore === 'function') root.insertBefore(night, veil);
    else root.appendChild(night);
  }
  return night;
}

/**
 * Sync the night overlay with the root attributes.
 * @param {HTMLElement | null} root
 * @returns {boolean} whether the night overlay is active
 */
export function syncZenSpaceNightBackdrop(root) {
  if (!root || typeof root.getAttribute !== 'function') return false;
  const doc = root.ownerDocument;
  if (!doc) return false;
  try {
    syncZenSpaceAutoNightDim(root);
  } catch {
    // decorative only
  }
  const mode = root.getAttribute('data-mode');
  const nightSrc = getZenSpaceBackdropNightSrc(mode);
  const night = ensureZenSpaceNightLayer(doc, root);
  if (!night) return false;
  if (nightSrc) {
    if (night.getAttribute('src') !== nightSrc) night.setAttribute('src', nightSrc);
  }
  const show =
    Boolean(nightSrc) &&
    shouldShowZenSpaceNightBackdrop({
      mode,
      period: root.getAttribute('data-circadian-period'),
      followDaylight: root.getAttribute('data-follow-daylight')
    });
  if (!nightSrc) night.removeAttribute?.('src');
  root.setAttribute(ZEN_SPACE_BACKDROP_NIGHT_ATTR, show ? 'true' : 'false');
  return show;
}

/**
 * Wire the crossfade: sync now and whenever the observed attributes change.
 * @param {{ doc?: Document, MutationObserverCtor?: typeof MutationObserver | null }} [options]
 * @returns {{ root: HTMLElement, sync: () => boolean, disconnect: () => void } | null}
 */
export function wireZenSpaceDayNightBackdrop(options = {}) {
  try {
    const doc = options.doc ?? globalThis.document ?? null;
    if (!doc || typeof doc.getElementById !== 'function') return null;
    const root = doc.getElementById(ZEN_SPACE_BACKDROP_ROOT_ID);
    if (!root) return null;
    const sync = () => {
      try {
        return syncZenSpaceNightBackdrop(root);
      } catch {
        return false;
      }
    };
    sync();
    const Ctor =
      'MutationObserverCtor' in options
        ? options.MutationObserverCtor
        : typeof globalThis.MutationObserver === 'function'
          ? globalThis.MutationObserver
          : null;
    let observer = null;
    if (typeof Ctor === 'function') {
      observer = new Ctor(() => {
        sync();
      });
      observer.observe(root, { attributes: true, attributeFilter: OBSERVED_ATTRS });
    }
    return {
      root,
      sync,
      disconnect: () => {
        try {
          observer?.disconnect?.();
        } catch {
          // ignore
        }
      }
    };
  } catch {
    return null;
  }
}
