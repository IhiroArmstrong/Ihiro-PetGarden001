/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  globalSitPracticeUrl,
  validateGlobalSitAccelerator
} from '../../src/core/globalSitHotkeyPolicy.js';
import { loadVoiceOsHotkeyPrefs } from '../voiceOsHotkey/voiceOsHotkeyPrefs.js';
import { conflictsWithVoiceOsHotkey } from '../voiceOsHotkey/voiceOsHotkeyPolicy.js';
import {
  loadGlobalSitHotkeyPrefs,
  saveGlobalSitHotkeyPrefs
} from './globalSitHotkeyPrefs.js';
import {
  registerGlobalSitHotkey,
  unregisterGlobalSitHotkey
} from './globalSitHotkeyRegister.js';
import {
  describeGlobalSitHotkeyPresets,
  resolveGlobalSitHotkeyPreset
} from './globalSitHotkeyPresets.js';

/**
 * @param {object} deps
 * @param {{ getPath: Function, on: Function }} deps.app
 * @param {{ handle: Function }} deps.ipcMain
 * @param {{ register: Function, unregister: Function }} deps.globalShortcut
 * @param {() => void} deps.showMainWindow
 * @param {(url: string) => void} deps.navigatePractice
 * @param {string} [deps.platform]
 */
export function attachGlobalSitHotkey(deps) {
  const platform = deps.platform || process.platform;
  const userDataDir = deps.app.getPath('userData');
  let current = loadGlobalSitHotkeyPrefs(userDataDir).accelerator;
  let registered = false;

  const fire = () => {
    // Runs inside the OS shortcut callback: an exception here must not escape
    // into the main process, and a failing show must not skip navigation.
    try {
      deps.showMainWindow();
    } catch {
      /* ignore */
    }
    try {
      deps.navigatePractice(globalSitPracticeUrl());
    } catch {
      /* ignore */
    }
  };

  const applyRegister = (previousAccelerator) => {
    if (platform !== 'darwin') {
      registered = false;
      return { registered: false, accelerator: current, reason: 'unavailable' };
    }
    const result = registerGlobalSitHotkey({
      globalShortcut: deps.globalShortcut,
      previousAccelerator,
      accelerator: current,
      onFire: fire
    });
    if (result.registered) {
      current = result.accelerator;
      registered = true;
    }
    return result;
  };

  applyRegister('');

  deps.ipcMain.handle('desktop:global-sit-hotkey-get', () => ({
    accelerator: current,
    registered,
    available: platform === 'darwin'
  }));

  const setAccelerator = (_event, accelerator) => {
    const checked = validateGlobalSitAccelerator(accelerator);
    // T163 reverse guard: never take the Voice OS shortcut (current or default).
    if (checked.ok) {
      let voiceOsClash = false;
      try {
        voiceOsClash = conflictsWithVoiceOsHotkey(
          checked.accelerator,
          loadVoiceOsHotkeyPrefs(userDataDir)
        );
      } catch {
        voiceOsClash = false;
      }
      if (voiceOsClash) {
        return {
          ok: false,
          accelerator: current,
          registered,
          reason: 'voice-os-hotkey-conflict',
          saved: false,
          available: platform === 'darwin'
        };
      }
    }
    if (!checked.ok) {
      return {
        ok: false,
        accelerator: current,
        registered,
        reason: checked.reason,
        saved: false,
        available: platform === 'darwin'
      };
    }
    if (registered && checked.accelerator === current) {
      // Re-saving the accelerator that is already registered: registering it
      // again fails in Electron (already taken by ourselves), which used to be
      // reported as register-failed. Treat it as a no-op success.
      const resaved = saveGlobalSitHotkeyPrefs(userDataDir, {
        accelerator: current
      });
      const persisted = resaved.ok === true && resaved.saved === true;
      return {
        ok: true,
        accelerator: current,
        registered: true,
        reason: persisted ? 'ok' : resaved.reason || 'ok',
        saved: persisted,
        available: platform === 'darwin'
      };
    }
    const previous = current;
    current = checked.accelerator;
    const result = applyRegister(previous);
    if (!result.registered) {
      current = previous;
      return {
        ok: false,
        accelerator: current,
        registered,
        reason: result.reason,
        saved: false,
        available: platform === 'darwin'
      };
    }
    const saved = saveGlobalSitHotkeyPrefs(userDataDir, {
      accelerator: current
    });
    if (!saved.ok || saved.saved !== true) {
      return {
        ok: true,
        accelerator: current,
        registered: true,
        reason: saved.reason || 'ok',
        saved: false,
        available: platform === 'darwin'
      };
    }
    return {
      ok: true,
      accelerator: current,
      registered: true,
      reason: 'ok',
      saved: true,
      available: platform === 'darwin'
    };
  };

  deps.ipcMain.handle('desktop:global-sit-hotkey-set', setAccelerator);

  // T148-K2: preset listing + preset switch (Command+Control+Shift+S / Option+Shift+S).
  deps.ipcMain.handle('desktop:global-sit-hotkey-presets-get', () =>
    describeGlobalSitHotkeyPresets({
      accelerator: current,
      registered,
      available: platform === 'darwin'
    })
  );

  deps.ipcMain.handle('desktop:global-sit-hotkey-preset-set', (_event, presetId) => {
    const preset = resolveGlobalSitHotkeyPreset(presetId);
    if (!preset) {
      return {
        ok: false,
        accelerator: current,
        registered,
        reason: 'unknown-preset',
        saved: false,
        available: platform === 'darwin',
        presets: describeGlobalSitHotkeyPresets({ accelerator: current, registered, available: platform === 'darwin' })
      };
    }
    const result = setAccelerator(_event, preset.accelerator);
    return {
      ...result,
      presets: describeGlobalSitHotkeyPresets({
        accelerator: current,
        registered,
        available: platform === 'darwin'
      })
    };
  });

  deps.app.on('will-quit', () => {
    unregisterGlobalSitHotkey(deps.globalShortcut, current);
  });

  return {
    snapshot: () => ({ accelerator: current, registered }),
    setAccelerator: (accelerator) => setAccelerator(null, accelerator)
  };
}
