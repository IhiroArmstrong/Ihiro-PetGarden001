/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Menu bar settings card -> live tray countdown, mute sync and global sit hotkey.
 * Responses contain only fixed error codes, never OS or Electron error details.
 */
import defaultFs from 'node:fs';
import path from 'node:path';
import { types } from 'node:util';
import {
  GLOBAL_SIT_HOTKEY_PRESETS,
  presetIdForAccelerator
} from './globalSitHotkey/globalSitHotkeyPresets.js';

export const MENU_BAR_PREFERENCES_CHANNELS = Object.freeze({
  update: 'desktop:menubar-preferences-update',
  get: 'desktop:menubar-preferences-get'
});

export const MENU_BAR_PREFERENCES_FILE = 'menubar-preferences.json';

const FIELDS = ['showTrayCountdown', 'syncMute', 'presetId', 'accelerator'];

/** @type {Map<string, string>} */
const OS_ERRORS = new Map([
  ['EACCES', 'permission_denied'],
  ['EPERM', 'permission_denied']
]);

/** @param {string} errorCode */
function failure(errorCode) {
  return { ok: false, status: 'failed', errorCode };
}

function unavailable() {
  return { ok: false, status: 'unavailable', available: false, errorCode: 'unavailable' };
}

/** @param {any} error @param {string} fallback */
function codeOf(error, fallback) {
  try {
    return (error && OS_ERRORS.get(error.code)) || fallback;
  } catch {
    return fallback;
  }
}

/**
 * Strict validation of the exact payload sent by MacMenuBarSettingsCardUI.
 * @param {any} payload
 * @returns {{showTrayCountdown: boolean, syncMute: boolean, presetId: string, accelerator: string} | null}
 */
export function validateMenuBarPreferences(payload) {
  try {
    if (payload === null || typeof payload !== 'object' || types.isProxy(payload) || Array.isArray(payload)) return null;
    const proto = Object.getPrototypeOf(payload);
    if (proto !== Object.prototype && proto !== null) return null;
    const keys = Reflect.ownKeys(payload);
    if (keys.length !== FIELDS.length) return null;
    /** @type {Record<string, any>} */
    const values = {};
    for (const key of keys) {
      if (typeof key !== 'string' || !FIELDS.includes(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(payload, key);
      if (!descriptor || !('value' in descriptor)) return null;
      values[key] = descriptor.value;
    }
    if (typeof values.showTrayCountdown !== 'boolean' || typeof values.syncMute !== 'boolean') return null;
    if (typeof values.presetId !== 'string' || typeof values.accelerator !== 'string') return null;
    const preset = GLOBAL_SIT_HOTKEY_PRESETS.find((p) => p.id === values.presetId);
    if (!preset || preset.accelerator !== values.accelerator) return null;
    return {
      showTrayCountdown: values.showTrayCountdown,
      syncMute: values.syncMute,
      presetId: preset.id,
      accelerator: preset.accelerator
    };
  } catch {
    return null;
  }
}

/** @param {any} deps */
export function attachMenuBarPreferencesIpc(deps) {
  const {
    ipcMain,
    isTrustedSender,
    getUserDataDir,
    getHotkeyRuntime,
    applyPreferences,
    platform = process.platform,
    fs = defaultFs
  } = deps;

  const filePath = () => path.join(getUserDataDir(), MENU_BAR_PREFERENCES_FILE);
  let state = { showTrayCountdown: true, syncMute: true };

  try {
    const file = filePath();
    if (fs.existsSync(file)) {
      const stat = fs.lstatSync(file);
      if (stat.isFile() && !stat.isSymbolicLink() && stat.size <= 4096) {
        const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (saved && typeof saved.showTrayCountdown === 'boolean' && typeof saved.syncMute === 'boolean') {
          state = { showTrayCountdown: saved.showTrayCountdown, syncMute: saved.syncMute };
        }
      }
    }
  } catch {
    // A missing or unreadable device setting falls back to the existing defaults.
  }

  function current() {
    const hotkey = getHotkeyRuntime?.();
    const accelerator = hotkey?.snapshot?.()?.accelerator;
    const matched = accelerator ? presetIdForAccelerator(accelerator) : null;
    const preset = GLOBAL_SIT_HOTKEY_PRESETS.find((p) => p.id === matched) ?? GLOBAL_SIT_HOTKEY_PRESETS[0];
    return {
      showTrayCountdown: state.showTrayCountdown,
      syncMute: state.syncMute,
      presetId: preset.id,
      accelerator: preset.accelerator
    };
  }

  /** @param {any} event @param {(e: any) => boolean} [guard] */
  function trusted(event) {
    try {
      return typeof isTrustedSender === 'function' && isTrustedSender(event) === true;
    } catch {
      return false;
    }
  }

  /** @type {Promise<any>} */
  let queue = Promise.resolve();

  /** @param {NonNullable<ReturnType<typeof validateMenuBarPreferences>>} next */
  async function update(next) {
    const hotkey = getHotkeyRuntime?.();
    if (platform !== 'darwin') return unavailable();
    if (!hotkey || typeof hotkey.setAccelerator !== 'function') return unavailable();

    const previous = { ...state };
    const previousAccelerator = hotkey.snapshot?.()?.accelerator;
    let hotkeyResult;
    try {
      hotkeyResult = await hotkey.setAccelerator(next.accelerator);
    } catch (error) {
      const code = codeOf(error, 'hotkey_failed');
      return failure(code);
    }
    if (!hotkeyResult || hotkeyResult.ok !== true) return failure('hotkey_failed');

    state = { showTrayCountdown: next.showTrayCountdown, syncMute: next.syncMute };
    try {
      await applyPreferences?.({ ...next });
    } catch (error) {
      state = previous;
      try {
        await applyPreferences?.(current());
      } catch {
        /* best effort rollback */
      }
      if (previousAccelerator && previousAccelerator !== next.accelerator) {
        try {
          await hotkey.setAccelerator(previousAccelerator);
        } catch {
          /* best effort rollback */
        }
      }
      return failure(codeOf(error, 'apply_failed'));
    }

    let saved = hotkeyResult.saved === true;
    try {
      fs.mkdirSync(getUserDataDir(), { recursive: true });
      const file = filePath();
      const temp = file + '.tmp';
      fs.writeFileSync(temp, JSON.stringify(state) + '\n');
      fs.renameSync(temp, file);
    } catch {
      saved = false;
      try {
        fs.unlinkSync(filePath() + '.tmp');
      } catch {
        /* ignore */
      }
    }
    return { ok: true, status: 'applied', saved, preferences: { ...next } };
  }

  ipcMain.handle(MENU_BAR_PREFERENCES_CHANNELS.update, (/** @type {any} */ event, /** @type {any[]} */ ...args) => {
    try {
      if (!trusted(event)) return failure('forbidden');
      if (args.length !== 1) return failure('invalid_payload');
      const next = validateMenuBarPreferences(args[0]);
      if (!next) return failure('invalid_payload');
      const run = queue.then(async () => {
        try {
          if (!trusted(event)) return failure('forbidden');
          return await update(next);
        } catch (error) {
          return failure(codeOf(error, 'apply_failed'));
        }
      });
      queue = run.catch(() => undefined);
      return run;
    } catch (error) {
      return failure(codeOf(error, 'apply_failed'));
    }
  });

  ipcMain.handle(MENU_BAR_PREFERENCES_CHANNELS.get, async (/** @type {any} */ event, /** @type {any[]} */ ...args) => {
    try {
      if (!trusted(event)) return failure('forbidden');
      if (args.length !== 0) return failure('invalid_payload');
      if (platform !== 'darwin') return unavailable();
      await queue;
      if (!trusted(event)) return failure('forbidden');
      return { ok: true, preferences: current() };
    } catch (error) {
      return failure(codeOf(error, 'read_failed'));
    }
  });

  return {
    getPreferences: () => ({ ...state }),
    isMuteSyncEnabled: () => state.syncMute
  };
}
