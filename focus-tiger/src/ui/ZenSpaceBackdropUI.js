/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Zen Space backdrop render layer: mounts #ft-zen-space-backdrop as the first
 * child of #app and keeps it in sync with the stored selection.
 */

// Styles: ../styles/zen-space-backdrop.css is imported by zenSpaceBackdropBootstrap.js
// (kept out of this module so Node unit tests can import it).
import {
  readCustomGroundOffset,
  readFollowDaylightPreference,
  readZenSpaceBackdropSelection,
  resolveZenSpaceBackdropSource,
  subscribeZenSpaceBackdropChange
} from '../core/zenSpaceBackdrop/zenSpaceBackdropStore.js';
import {
  YIN_GROUND_OFFSET_CSS_VAR,
  resolveYinGroundOffsetY
} from '../core/zenSpaceBackdrop/zenSpaceBackdropCatalog.js';
import {
  CIRCADIAN_CHECK_INTERVAL_MS,
  resolveCircadianPeriod
} from '../core/zenSpaceBackdrop/circadianDaylight.js';

export const ZEN_SPACE_BACKDROP_ELEMENT_ID = 'ft-zen-space-backdrop';

/**
 * @typedef {{
 *   doc?: Document,
 *   resolveSource?: typeof resolveZenSpaceBackdropSource,
 *   urlApi?: { createObjectURL(blob: Blob): string, revokeObjectURL(url: string): void } | null,
 *   storeDeps?: any,
 *   now?: () => Date,
 *   setIntervalFn?: typeof setInterval,
 *   clearIntervalFn?: typeof clearInterval,
 *   checkIntervalMs?: number
 * }} ZenSpaceBackdropMountOptions
 */

function defaultUrlApi() {
  try {
    const api = globalThis.URL;
    return api && typeof api.createObjectURL === 'function' ? api : null;
  } catch {
    return null;
  }
}

export class ZenSpaceBackdropUI {
  /** @param {ZenSpaceBackdropMountOptions} [options] */
  constructor(options = {}) {
    this.doc = options.doc ?? globalThis.document ?? null;
    this.resolveSource = options.resolveSource || resolveZenSpaceBackdropSource;
    this.urlApi = 'urlApi' in options ? options.urlApi : defaultUrlApi();
    this.storeDeps = options.storeDeps || {};
    this.root = null;
    this.img = null;
    /** @type {string | null} */
    this._objectUrl = null;
    this._unsubscribe = null;
    this._token = 0;
    this._destroyed = false;
    /** @type {HTMLElement | null} */
    this.daylight = null;
    this.now = typeof options.now === 'function' ? options.now : () => new Date();
    this.setIntervalFn = options.setIntervalFn || ((fn, ms) => globalThis.setInterval(fn, ms));
    this.clearIntervalFn = options.clearIntervalFn || ((id) => globalThis.clearInterval(id));
    this.checkIntervalMs =
      Number.isFinite(options.checkIntervalMs) && options.checkIntervalMs > 0
        ? options.checkIntervalMs
        : CIRCADIAN_CHECK_INTERVAL_MS;
    this._timer = null;
  }

  /**
   * Grounding: publish the active backdrop's vertical offset as
   * --ft-yin-ground-offset-y on <html>. Uses the mode actually rendered
   * (custom falls back to the default preset when its image is missing).
   * @param {string | null | undefined} renderedMode
   */
  syncGroundOffset(renderedMode) {
    try {
      const doc = this.doc;
      const target = doc?.documentElement;
      if (!target?.style || typeof target.style.setProperty !== 'function') return;
      const storage = 'storage' in this.storeDeps ? this.storeDeps.storage : undefined;
      const mode = renderedMode || readZenSpaceBackdropSelection(storage).mode;
      const offset = resolveYinGroundOffsetY(mode, readCustomGroundOffset(storage));
      target.style.setProperty(YIN_GROUND_OFFSET_CSS_VAR, offset + 'px');
    } catch {
      // decorative only
    }
  }

  /** Create the ambient daylight layer (above the image, below the veil) if missing. */
  _ensureDaylightLayer() {
    const doc = this.doc;
    const root = this.root;
    if (!doc || !root) return;
    let daylight = root.querySelector('.ft-zen-space-backdrop__daylight');
    if (!daylight) {
      daylight = doc.createElement('div');
      daylight.className = 'ft-zen-space-backdrop__daylight';
      daylight.setAttribute('aria-hidden', 'true');
      for (const period of ['morning', 'midday', 'evening', 'night']) {
        const tone = doc.createElement('div');
        tone.className =
          'ft-zen-space-backdrop__daylight-tone ft-zen-space-backdrop__daylight-tone--' + period;
        tone.dataset.period = period;
        daylight.appendChild(tone);
      }
      const veil = root.querySelector('.ft-zen-space-backdrop__veil');
      if (veil && typeof root.insertBefore === 'function') root.insertBefore(daylight, veil);
      else root.appendChild(daylight);
    }
    this.daylight = daylight;
  }

  /**
   * Sync data-follow-daylight / data-circadian-period with the stored preference
   * and the local clock, and arm or pause the 10-minute silent check.
   */
  syncCircadian() {
    if (this._destroyed || !this.root) return;
    let follow = true;
    try {
      follow = readFollowDaylightPreference(
        'storage' in this.storeDeps ? this.storeDeps.storage : undefined
      );
    } catch {
      follow = true;
    }
    this.root.setAttribute('data-follow-daylight', follow ? 'true' : 'false');
    let period;
    try {
      period = resolveCircadianPeriod(this.now());
    } catch {
      period = resolveCircadianPeriod(new Date());
    }
    if (this.root.getAttribute('data-circadian-period') !== period) {
      this.root.setAttribute('data-circadian-period', period);
    }
    if (follow) this._armTimer();
    else this._clearTimer();
  }

  _armTimer() {
    if (this._timer !== null || this._destroyed) return;
    try {
      const id = this.setIntervalFn(() => {
        this.syncCircadian();
      }, this.checkIntervalMs);
      if (id && typeof id === 'object' && typeof id.unref === 'function') id.unref();
      this._timer = id ?? null;
    } catch {
      this._timer = null;
    }
  }

  _clearTimer() {
    if (this._timer === null) return;
    try {
      this.clearIntervalFn(this._timer);
    } catch {
      // ignore
    }
    this._timer = null;
  }

  /** @returns {HTMLElement | null} */
  mount() {
    const doc = this.doc;
    if (!doc || typeof doc.getElementById !== 'function') return null;
    const app = doc.getElementById('app');
    if (!app) return null;
    let root = doc.getElementById(ZEN_SPACE_BACKDROP_ELEMENT_ID);
    if (!root) {
      root = doc.createElement('div');
      root.id = ZEN_SPACE_BACKDROP_ELEMENT_ID;
      root.className = 'ft-zen-space-backdrop';
      root.setAttribute('aria-hidden', 'true');
      const img = doc.createElement('img');
      img.className = 'ft-zen-space-backdrop__image';
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      const veil = doc.createElement('div');
      veil.className = 'ft-zen-space-backdrop__veil';
      root.append(img, veil);
    }
    if (app.firstChild !== root) {
      app.insertBefore(root, app.firstChild ?? null);
    }
    this.root = root;
    this.img = root.querySelector('.ft-zen-space-backdrop__image');
    this._ensureDaylightLayer();
    if (!this._unsubscribe) {
      this._unsubscribe = subscribeZenSpaceBackdropChange(() => {
        this.syncCircadian();
        void this.refresh();
      });
    }
    this.syncCircadian();
    this.syncGroundOffset(null);
    void this.refresh();
    return root;
  }

  _revokeObjectUrl() {
    if (this._objectUrl && this.urlApi && typeof this.urlApi.revokeObjectURL === 'function') {
      try {
        this.urlApi.revokeObjectURL(this._objectUrl);
      } catch {
        // ignore
      }
    }
    this._objectUrl = null;
  }

  /** @returns {Promise<void>} */
  async refresh() {
    if (this._destroyed || !this.img) return;
    const token = ++this._token;
    let source;
    try {
      source = await this.resolveSource(this.storeDeps);
    } catch {
      source = null;
    }
    if (this._destroyed || token !== this._token || !this.img) return;
    let nextSrc = '';
    let nextObjectUrl = null;
    if (source?.kind === 'custom' && source.blob && this.urlApi) {
      try {
        nextObjectUrl = this.urlApi.createObjectURL(source.blob);
        nextSrc = nextObjectUrl;
      } catch {
        nextObjectUrl = null;
      }
    } else if (source?.kind === 'preset' && source.src) {
      nextSrc = source.src;
    }
    const previousObjectUrl = this._objectUrl;
    this._objectUrl = nextObjectUrl;
    if (nextSrc) {
      this.img.src = nextSrc;
      this.img.classList?.add('is-ready');
      this.root?.setAttribute('data-mode', source.mode);
      this.syncGroundOffset(source.mode);
    } else {
      this.img.removeAttribute?.('src');
      this.img.classList?.remove('is-ready');
    }
    if (previousObjectUrl && previousObjectUrl !== nextObjectUrl && this.urlApi) {
      try {
        this.urlApi.revokeObjectURL(previousObjectUrl);
      } catch {
        // ignore
      }
    }
  }

  destroy() {
    this._destroyed = true;
    this._clearTimer();
    this._token += 1;
    this._unsubscribe?.();
    this._unsubscribe = null;
    this._revokeObjectUrl();
    this.root?.remove?.();
    this.root = null;
    this.img = null;
    this.daylight = null;
  }
}

/** @type {ZenSpaceBackdropUI | null} */
let singleton = null;

/**
 * @param {ZenSpaceBackdropMountOptions} [options]
 * @returns {ZenSpaceBackdropUI | null}
 */
export function mountZenSpaceBackdrop(options = {}) {
  try {
    if (singleton) return singleton;
    const ui = new ZenSpaceBackdropUI(options);
    if (!ui.mount()) return null;
    singleton = ui;
    return ui;
  } catch {
    return null;
  }
}

export function unmountZenSpaceBackdrop() {
  singleton?.destroy();
  singleton = null;
}
