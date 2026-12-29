/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Mount the Mac menu bar settings card inside the Preferences sheet.
 * Closing the sheet removes the card; opening it again restores current settings.
 */
import {
  createMacMenuBarSettingsCardUI,
  normalizeMacMenuBarPreferences,
  normalizeMacMenuBarSettingsLocale,
  MAC_MENUBAR_DEFAULT_PREFERENCES
} from './MacMenuBarSettingsCardUI.js';

export const PREFERENCES_MAC_MENUBAR_TESTID = 'settings-mac-menubar';

/** @type {WeakMap<object, any>} */
const handles = new WeakMap();

function safe(fn, fallback = undefined) {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

function ownObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * @param {{
 *   container?: any,
 *   before?: any,
 *   doc?: any,
 *   locale?: string | (() => string),
 *   windowObj?: any,
 *   desktopShell?: any,
 *   createCard?: Function
 * }} [options]
 */
export function mountPreferencesMacMenuBar(options = {}) {
  try {
    const container = options?.container;
    if (!container) return null;
    const doc = options.doc || container.ownerDocument || globalThis.document;
    if (!doc || typeof doc.createElement !== 'function') return null;

    const existing = handles.get(container);
    if (existing && !existing.destroyed) {
      existing.open();
      return existing;
    }

    let localeSource = options.locale;
    /** @type {any} */
    let cached = { ...MAC_MENUBAR_DEFAULT_PREFERENCES };
    /** @type {any} */
    let group = null;
    /** @type {any} */
    let card = null;
    let generation = 0;
    let readSequence = 0;
    let edited = false;
    let writes = 0;

    const resolveLocale = () => normalizeMacMenuBarSettingsLocale(
      (typeof localeSource === 'function' ? safe(() => localeSource(), undefined) : localeSource)
      || safe(() => doc.documentElement?.lang, undefined)
      || 'en'
    );

    const getBridge = () => safe(() => {
      if (Object.hasOwn(options, 'desktopShell')) return options.desktopShell ?? null;
      const win = options.windowObj
        ?? (typeof window !== 'undefined' ? window : doc.defaultView);
      return win?.desktopShell ?? null;
    }, null);

    const remember = (value) => {
      if (ownObject(value)) cached = normalizeMacMenuBarPreferences(value, cached);
    };

    async function write(bridge, payload) {
      writes += 1;
      readSequence += 1;
      try {
        const result = await bridge.updateMenuBarPreferences(payload);
        if (!ownObject(result)) return { ok: false, status: 'failed', errorCode: 'apply_failed' };
        if (result.ok === true) {
          remember(ownObject(result.preferences) ? result.preferences : payload);
          edited = false;
          return { ok: true, saved: result.saved !== false };
        }
        if (result.status === 'unavailable' || result.available === false) {
          return { ok: false, status: 'unavailable', available: false, errorCode: 'unavailable' };
        }
        return { ok: false, status: 'failed', errorCode: 'apply_failed' };
      } catch {
        return { ok: false, status: 'failed', errorCode: 'apply_failed' };
      } finally {
        writes -= 1;
      }
    }

    // Dynamic lookup lets the card degrade gently when no desktop bridge exists.
    const cardWindow = {
      get desktopShell() {
        const bridge = getBridge();
        if (typeof safe(() => bridge?.updateMenuBarPreferences) !== 'function') return null;
        return { updateMenuBarPreferences: (payload) => write(bridge, payload) };
      }
    };

    function load() {
      try {
        const bridge = getBridge();
        if (!card || typeof bridge?.getMenuBarPreferences !== 'function') return;
        const started = generation;
        const sequence = ++readSequence;
        Promise.resolve(bridge.getMenuBarPreferences()).then((result) => {
          try {
            if (handle.destroyed || started !== generation || sequence !== readSequence || !card) return;
            if (!ownObject(result) || result.ok !== true || !ownObject(result.preferences)) return;
            remember(result.preferences);
            if (!edited && writes === 0) card.refresh({ ...cached });
          } catch {
            /* keep the current form */
          }
        }).catch(() => {});
      } catch {
        /* keep the current form */
      }
    }

    function close() {
      generation += 1;
      readSequence += 1;
      const previousCard = card;
      const previousGroup = group;
      card = null;
      group = null;
      edited = false;
      if (previousCard) safe(() => previousCard.destroy());
      if (previousGroup) safe(() => previousGroup.remove());
    }

    function open() {
      if (handle.destroyed) return;
      try {
        if (card && group?.parentNode === container) {
          safe(() => card.setLocale(resolveLocale()));
          load();
          return;
        }
        close();
        const stale = safe(() => container.querySelectorAll?.('[data-testid="' + PREFERENCES_MAC_MENUBAR_TESTID + '"]'), []) || [];
        for (const node of Array.from(stale)) safe(() => node.remove());

        const next = doc.createElement('div');
        next.className = 'settings-mac-menubar';
        next.setAttribute('data-testid', PREFERENCES_MAC_MENUBAR_TESTID);
        next.style.minWidth = '0';
        next.style.maxWidth = '100%';
        group = next;
        const before = options.before ?? null;
        if (before && before.parentNode === container && typeof container.insertBefore === 'function') {
          container.insertBefore(next, before);
        } else {
          container.appendChild(next);
        }
        const markEdited = (event) => {
          try {
            const target = event?.target;
            const id = safe(() => target?.closest?.('[data-testid]')?.getAttribute?.('data-testid'), null)
              ?? safe(() => target?.getAttribute?.('data-testid'), null);
            if (id === 'mac-menubar-settings-card-countdown'
              || id === 'mac-menubar-settings-card-mute-sync'
              || id === 'mac-menubar-settings-card-shortcut'
              || id === 'mac-menubar-settings-card-reset') {
              edited = true;
            }
          } catch {
            edited = true;
          }
        };
        // Capture phase records edits before the card handles them.
        next.addEventListener('click', markEdited, true);
        next.addEventListener('change', markEdited, true);
        const create = options.createCard || createMacMenuBarSettingsCardUI;
        card = create({
          container: next,
          doc,
          locale: resolveLocale(),
          preferences: { ...cached },
          windowObj: cardWindow
        });
        if (!card) throw new Error('menu bar card unavailable');
        load();
      } catch {
        close();
      }
    }

    const handle = {
      destroyed: false,
      get element() { return group; },
      getCard() { return card; },
      open,
      close,
      refresh() {
        if (handle.destroyed) return;
        open();
      },
      setLocale(nextLocale) {
        if (handle.destroyed) return;
        safe(() => {
          if (nextLocale !== undefined && nextLocale !== null) localeSource = nextLocale;
          card?.setLocale(resolveLocale());
        });
      },
      destroy() {
        if (handle.destroyed) return;
        handle.destroyed = true;
        close();
        safe(() => {
          if (handles.get(container) === handle) handles.delete(container);
        });
      }
    };
    handles.set(container, handle);
    open();
    return handle;
  } catch {
    return null;
  }
}
