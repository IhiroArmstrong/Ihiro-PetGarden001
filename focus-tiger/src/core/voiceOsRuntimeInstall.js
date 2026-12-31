/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T162-K1 · Voice OS runtime install.
 *
 * Mounts the cross-branch window contract used by K2 (UI) and K3:
 *   window.__SAMATIA_APP_COMMANDS__ = { registerExecutors, execute, getCommand, listCommands }
 *   window.__SAMATIA_VOICE_OS_ROUTER__ = { route, listCommands, execute }
 *
 * and dispatches CustomEvent('samatia:voice-os-event', { detail }) on window with
 * detail.type in: 'understood' | 'executed' | 'confirm-guided' |
 * 'maintenance-completed' | 'help-answered' | 'error'.
 *
 * Default executors only use production DOM entries / the core idle-store
 * registry (proxyMenuItem). confirm-guided commands only open the panel that
 * holds the control; they never click export / import / restore / sign-out /
 * membership buttons. Missing targets degrade to { ok: false, reason:
 * 'target-unavailable' }. No storage writes, no innerHTML.
 */

import {
  defaultAppCommandRegistry,
  COMMAND_SAFETY_CONFIRM_GUIDED,
  matchCommandAlias
} from './appCommandRegistry.js';
import { defaultVoiceOsIntentRouter } from './voiceOsIntentRouter.js';
import { getHomeLayoutV2Phase2IdleStores, getHomeLayoutV2NarrowIdleShell } from './homeLayoutV2Phase2Stores.js';
import { setLocale } from '../locales/i18n.js';

export const VOICE_OS_EVENT_NAME = 'samatia:voice-os-event';
export const APP_COMMANDS_GLOBAL = '__SAMATIA_APP_COMMANDS__';
export const VOICE_OS_ROUTER_GLOBAL = '__SAMATIA_VOICE_OS_ROUTER__';

export const VOICE_OS_EVENT_TYPES = Object.freeze([
  'understood',
  'executed',
  'confirm-guided',
  'maintenance-completed',
  'help-answered',
  'error'
]);

function resolveWindow(win) {
  if (win) return win;
  try {
    return typeof window !== 'undefined' ? window : null;
  } catch {
    return null;
  }
}

function resolveDocument(win, doc) {
  if (doc) return doc;
  try {
    if (win && win.document) return win.document;
    return typeof document !== 'undefined' ? document : null;
  } catch {
    return null;
  }
}

/**
 * Dispatch a voice OS event. Safe when window or CustomEvent is missing.
 * @returns {boolean} whether the event was dispatched
 */
export function dispatchVoiceOsEvent(detail, win) {
  const target = resolveWindow(win);
  if (!target || typeof target.dispatchEvent !== 'function') return false;
  if (!detail || !VOICE_OS_EVENT_TYPES.includes(detail.type)) return false;
  try {
    const Ctor = typeof target.CustomEvent === 'function'
      ? target.CustomEvent
      : typeof CustomEvent === 'function'
        ? CustomEvent
        : null;
    let event;
    if (Ctor) {
      event = new Ctor(VOICE_OS_EVENT_NAME, { detail });
    } else if (target.document && typeof target.document.createEvent === 'function') {
      event = target.document.createEvent('CustomEvent');
      event.initCustomEvent(VOICE_OS_EVENT_NAME, false, false, detail);
    } else {
      return false;
    }
    target.dispatchEvent(event);
    return true;
  } catch {
    return false;
  }
}

function query(doc, selector) {
  if (!doc || typeof doc.querySelector !== 'function' || !selector) return null;
  try {
    return doc.querySelector(selector);
  } catch {
    return null;
  }
}

function isUsable(el) {
  if (!el) return false;
  if (el.disabled === true) return false;
  return typeof el.click === 'function';
}

function clickEl(el) {
  if (!isUsable(el)) return false;
  try {
    el.click();
    return true;
  } catch {
    return false;
  }
}

function clickSelector(doc, selector) {
  return clickEl(query(doc, selector));
}

function wideStores() {
  try {
    const stores = getHomeLayoutV2Phase2IdleStores();
    return stores && stores.wide ? stores.wide : null;
  } catch {
    return null;
  }
}

/** Open a secondary menu destination through the production proxy dispatcher. */
function proxyMenu(doc, proxy) {
  const wide = wideStores();
  if (wide && typeof wide.proxyMenuItem === 'function') {
    try {
      wide.proxyMenuItem(proxy);
      return true;
    } catch {
      // fall through to DOM
    }
  }
  const item =
    query(doc, `#ft-wide-more-menu [data-proxy="${proxy}"]`) ||
    query(doc, `#ft-narrow-options-drawer [data-proxy="${proxy}"]`) ||
    query(doc, `[data-proxy="${proxy}"]`);
  return clickEl(item);
}

const UNAVAILABLE = Object.freeze({ ok: false, reason: 'target-unavailable' });

function openPreferences(doc, win) {
  try {
    const width = win && Number.isFinite(win.innerWidth) ? win.innerWidth : null;
    if (width !== null && width <= 479) {
      const narrow = getHomeLayoutV2NarrowIdleShell();
      if (narrow && typeof narrow.openSheetToPreferencesGroup === 'function') {
        narrow.openSheetToPreferencesGroup();
        return { ok: true, via: 'narrow-preferences' };
      }
    }
  } catch {
    // fall through
  }
  if (clickSelector(doc, '[data-testid="ft-home-v2-topbar-settings"]')) return { ok: true, via: 'topbar-settings' };
  const wide = wideStores();
  if (wide && typeof wide.openPreferencesCatalog === 'function') {
    try {
      wide.openPreferencesCatalog();
      return { ok: true, via: 'preferences-catalog' };
    } catch {
      // ignore
    }
  }
  return { ...UNAVAILABLE };
}

function revealGrowthArea(doc) {
  const toggle = query(doc, '[data-testid="ft-home-v2-where-more-toggle"]');
  if (toggle && toggle.getAttribute && toggle.getAttribute('aria-expanded') === 'true') return true;
  return clickEl(toggle);
}

function isVisible(el) {
  if (!el) return false;
  if (el.hidden === true) return false;
  return true;
}

/**
 * Build default executors bound to a window / document.
 */
export function createDefaultVoiceOsExecutors(options = {}) {
  const win = resolveWindow(options.window);
  const doc = resolveDocument(win, options.document);
  const localeSetter = typeof options.setLocale === 'function' ? options.setLocale : setLocale;

  const openBackupPanel = () => proxyMenu(doc, 'local-backup');
  const openAccountPanel = () => {
    if (clickSelector(doc, '[data-testid="ft-home-v2-topbar-sign-in"]')) return true;
    return proxyMenu(doc, 'account');
  };

  const guided = (opener, command) => () => {
    let opened = false;
    try {
      opened = Boolean(opener());
    } catch {
      opened = false;
    }
    if (!opened) return { ...UNAVAILABLE };
    return {
      ok: true,
      guided: true,
      openedPanel: true,
      panelSelector: command.panelSelector,
      targetSelector: command.targetSelector
    };
  };

  const registryCommand = (id) => defaultAppCommandRegistry.getCommand(id) || {};

  return {
    'breathing.start': (params) => {
      const ui = win ? win.__microRitualUI : null;
      const minutes = params && typeof params.minutes === 'number' ? params.minutes : null;
      if (ui) {
        try {
          if (minutes && typeof ui.startBreath === 'function') {
            ui.startBreath(minutes * 60000, { durationMinutes: minutes });
            return { ok: true, via: 'micro-ritual', minutes, started: true };
          }
          if (typeof ui.openDurationPicker === 'function') {
            ui.openDurationPicker();
            return { ok: true, via: 'micro-ritual-picker', started: false };
          }
        } catch {
          // fall through to DOM
        }
      }
      if (clickSelector(doc, '#ft-home-begin-practice')) {
        return { ok: true, via: 'begin-practice', started: false, minutes: minutes ?? undefined };
      }
      return { ...UNAVAILABLE };
    },
    'sit.start': (params) => {
      const minutes = params && typeof params.minutes === 'number' ? params.minutes : null;
      const opened =
        clickSelector(doc, '#ft-home-v2-skeleton-right-sit-yin') ||
        proxyMenu(doc, 'arrival-practice');
      if (!opened) return { ...UNAVAILABLE };
      const result = { ok: true, via: 'sit-entry', started: false };
      if (minutes) {
        result.minutes = minutes;
        const chip = query(doc, `#simple-sit-overlay [data-seconds="${minutes * 60}"]`);
        result.durationApplied = clickEl(chip);
      }
      return result;
    },
    'grounding.open': () =>
      clickSelector(doc, '#ft-home-v2-skeleton-right-grounding') || proxyMenu(doc, 'ground-exercise')
        ? { ok: true }
        : { ...UNAVAILABLE },
    'growth-journal.open': () => {
      let btn = query(doc, '[data-testid="where-you-are-growth-portfolio-open"]');
      if (!isVisible(btn)) {
        revealGrowthArea(doc);
        btn = query(doc, '[data-testid="where-you-are-growth-portfolio-open"]');
      }
      if (clickEl(btn)) return { ok: true, via: 'growth-portfolio' };
      if (proxyMenu(doc, 'journey-log')) return { ok: true, via: 'journey-log' };
      return { ...UNAVAILABLE };
    },
    'weekly-review.open': () => {
      const weekly = query(doc, '[data-testid="inner-mirror-weekly-open"]');
      if (isVisible(weekly) && clickEl(weekly)) return { ok: true, via: 'inner-mirror-weekly' };
      let btn = query(doc, '[data-testid="where-you-are-growth-portfolio-open"]');
      if (!isVisible(btn)) {
        revealGrowthArea(doc);
        btn = query(doc, '[data-testid="where-you-are-growth-portfolio-open"]');
      }
      if (clickEl(btn)) return { ok: true, via: 'growth-portfolio' };
      return { ...UNAVAILABLE };
    },
    'thought-drop.open': () =>
      clickSelector(doc, '#ft-home-v2-skeleton-right-thought-drop') ? { ok: true } : { ...UNAVAILABLE },
    'quiet-circle.open': () => {
      if (clickSelector(doc, '#ft-home-v2-left-quiet-circle [data-qc="open-circle"]')) return { ok: true, via: 'quiet-circle-card' };
      if (proxyMenu(doc, 'focus-circle')) return { ok: true, via: 'focus-circle-menu' };
      return { ...UNAVAILABLE };
    },
    'custom-rituals.open': () =>
      clickSelector(doc, '#ft-home-v2-skeleton-right-question') || proxyMenu(doc, 'my-practices')
        ? { ok: true }
        : { ...UNAVAILABLE },
    'preferences.open': () => openPreferences(doc, win),
    'help-center.open': () => {
      if (clickSelector(doc, '[data-testid="ft-home-v2-topbar-help-center"]')) return { ok: true };
      if (proxyMenu(doc, 'help-center')) return { ok: true };
      return { ...UNAVAILABLE };
    },
    'ambient-sound.open': (params) => {
      const opened =
        clickSelector(doc, '[data-testid="ft-home-v2-topbar-sound"]') ||
        clickSelector(doc, '.ambient-soundscape__fab') ||
        proxyMenu(doc, 'sound');
      if (!opened) return { ...UNAVAILABLE };
      const result = { ok: true, via: 'sound-panel' };
      if (params && params.trackId) {
        result.trackId = params.trackId;
        result.trackApplied = clickSelector(doc, `.ambient-soundscape__track[data-track-id="${params.trackId}"]`);
      }
      return result;
    },
    // T164: open the Hot Keys overview through the UI-installed window hook.
    'hot-keys.open': () => {
      try {
        const api = win ? win.__SAMATIA_HOT_KEYS__ : null;
        if (api && typeof api.open === 'function') {
          api.open();
          return { ok: true, via: 'hot-keys-overview' };
        }
        if (win && typeof win.dispatchEvent === 'function' && typeof win.CustomEvent === 'function') {
          win.dispatchEvent(new win.CustomEvent('samatia:hot-keys-open'));
          return { ok: true, via: 'hot-keys-event' };
        }
      } catch {
        // fall through
      }
      return { ...UNAVAILABLE };
    },
    'language.open': (params) => {
      const locale = params && params.locale;
      if (locale) {
        const option = query(doc, `#language-preference-panel [data-locale="${locale}"] input`);
        if (clickEl(option)) return { ok: true, locale, localeApplied: true, via: 'language-option' };
        try {
          localeSetter(locale, { persist: true });
          return { ok: true, locale, localeApplied: true, via: 'set-locale' };
        } catch {
          return { ...UNAVAILABLE };
        }
      }
      if (clickSelector(doc, '[data-testid="ft-home-v2-topbar-language"]')) return { ok: true, via: 'topbar-language' };
      if (clickSelector(doc, '#language-preference-fab')) return { ok: true, via: 'language-fab' };
      if (proxyMenu(doc, 'language')) return { ok: true, via: 'language-menu' };
      return { ...UNAVAILABLE };
    },
    'backup.local': guided(openBackupPanel, registryCommand('backup.local')),
    'backup.icloud': guided(openBackupPanel, registryCommand('backup.icloud')),
    'backup.restore': guided(openBackupPanel, registryCommand('backup.restore')),
    'account.sign-out': guided(openAccountPanel, registryCommand('account.sign-out')),
    'account.membership': guided(openAccountPanel, registryCommand('account.membership'))
  };
}

/**
 * Install the runtime on a window. Idempotent.
 * @param {{ window?: any, document?: any, registerDefaults?: boolean, classifyWithLocalAi?: Function }} [options]
 */
export function installVoiceOsRuntime(options = {}) {
  const win = resolveWindow(options.window);
  if (!win) return null;
  if (win[APP_COMMANDS_GLOBAL] && win[VOICE_OS_ROUTER_GLOBAL] && win[APP_COMMANDS_GLOBAL].__installed) {
    return { commands: win[APP_COMMANDS_GLOBAL], router: win[VOICE_OS_ROUTER_GLOBAL] };
  }

  const registry = defaultAppCommandRegistry;
  if (options.registerDefaults !== false) {
    registry.registerExecutors(createDefaultVoiceOsExecutors({ window: win, document: options.document }));
  }
  const router = defaultVoiceOsIntentRouter;

  const emit = (detail) => dispatchVoiceOsEvent(detail, win);

  async function execute(commandId, params, context) {
    const result = await registry.execute(commandId, params, context);
    if (!result.ok) {
      emit({ type: 'error', commandId: result.commandId ?? null, reason: result.reason, result });
    } else if (result.safety === COMMAND_SAFETY_CONFIRM_GUIDED) {
      emit({
        type: 'confirm-guided',
        commandId: result.commandId,
        targetSelector: result.targetSelector,
        panelSelector: result.panelSelector ?? null,
        params: result.params,
        result
      });
    } else {
      emit({ type: 'executed', commandId: result.commandId, params: result.params, result });
    }
    return result;
  }

  async function route(utterance, opts) {
    // T164: registry aliases (e.g. "Show hot keys", "What are the shortcuts")
    // resolve before the router, so voiceOsIntentRouter.js stays unchanged.
    const aliasId = matchCommandAlias(utterance);
    const aliasDef = aliasId ? registry.getCommand(aliasId) : null;
    if (aliasDef) {
      const aliasRouted = {
        tier: 'rule',
        kind: 'command',
        commandId: aliasDef.id,
        params: {},
        safety: aliasDef.safety,
        confidence: 0.95
      };
      emit({
        type: 'understood',
        tier: 'rule',
        commandId: aliasRouted.commandId,
        params: {},
        safety: aliasRouted.safety,
        confidence: aliasRouted.confidence,
        utterance: String(utterance ?? '')
      });
      return aliasRouted;
    }
    const routed = await router.route(utterance, {
      ...(options.classifyWithLocalAi ? { classifyWithLocalAi: options.classifyWithLocalAi } : {}),
      ...(opts && typeof opts === 'object' ? opts : {})
    });
    if (routed && routed.kind === 'command') {
      const detail = {
        type: 'understood',
        tier: routed.tier,
        commandId: routed.commandId,
        params: routed.params,
        safety: routed.safety,
        confidence: routed.confidence,
        utterance: String(utterance ?? '')
      };
      if (routed.targetSelector) detail.targetSelector = routed.targetSelector;
      emit(detail);
    } else {
      emit({
        type: 'help-answered',
        tier: 'help',
        answerText: routed ? routed.answerText : '',
        actionCommandId: routed ? routed.actionCommandId : undefined,
        matched: Boolean(routed && routed.matched),
        utterance: String(utterance ?? '')
      });
    }
    return routed;
  }

  /** K2 / K3 call this after the user finishes a guided maintenance action. */
  function notifyMaintenanceCompleted(commandId, extra = {}) {
    const detail = {
      type: 'maintenance-completed',
      commandId: typeof commandId === 'string' ? commandId : null,
      ...(extra && typeof extra === 'object' ? extra : {})
    };
    return emit(detail);
  }

  const commandsApi = {
    __installed: true,
    registerExecutors: (map) => registry.registerExecutors(map),
    execute,
    getCommand: (id) => registry.getCommand(id),
    listCommands: () => registry.listCommands()
  };
  const routerApi = {
    route,
    execute,
    listCommands: () => registry.listCommands(),
    notifyMaintenanceCompleted
  };

  try {
    win[APP_COMMANDS_GLOBAL] = commandsApi;
    win[VOICE_OS_ROUTER_GLOBAL] = routerApi;
  } catch {
    return null;
  }
  return { commands: commandsApi, router: routerApi };
}
