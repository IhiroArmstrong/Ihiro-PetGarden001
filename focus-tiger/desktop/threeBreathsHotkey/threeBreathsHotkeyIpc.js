/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { T10_VOICE_PTT_ACCELERATOR } from '../../src/core/globalSitHotkeyPolicy.js';
import { loadGlobalSitHotkeyPrefs } from '../globalSitHotkey/globalSitHotkeyPrefs.js';
import {
  THREE_BREATHS_HOTKEY_GET_CHANNEL,
  THREE_BREATHS_HOTKEY_SET_CHANNEL,
  THREE_BREATHS_TRIGGER_CHANNEL,
  THREE_BREATHS_YIELD_FOCUS_CHANNEL,
  acceleratorsEqual,
  resolveThreeBreathsAccelerator,
  validateThreeBreathsAccelerator
} from './threeBreathsHotkeyPolicy.js';
import { loadVoiceOsHotkeyPrefs } from '../voiceOsHotkey/voiceOsHotkeyPrefs.js';
import { conflictsWithVoiceOsHotkey } from '../voiceOsHotkey/voiceOsHotkeyPolicy.js';
import {
  loadThreeBreathsHotkeyPrefs,
  saveThreeBreathsHotkeyPrefs
} from './threeBreathsHotkeyPrefs.js';

/**
 * Quietly hand focus back to the app the user was working in.
 * macOS: app.hide() deactivates Samatia so the previous app becomes active.
 * Other desktop platforms: hide the window (tray keeps the process).
 *
 * @param {{ platform?: string, app?: { hide?: Function }, hideWindow?: Function }} deps
 * @returns {{ ok: boolean, mode: 'app-hide' | 'window-hide' | 'noop' }}
 */
export function yieldFocusAfterThreeBreaths(deps = {}) {
  const platform = deps.platform || process.platform;
  if (platform === 'darwin' && typeof deps.app?.hide === 'function') {
    try {
      deps.app.hide();
      return { ok: true, mode: 'app-hide' };
    } catch {
      /* fall through to window hide */
    }
  }
  if (typeof deps.hideWindow === 'function') {
    try {
      deps.hideWindow();
      return { ok: true, mode: 'window-hide' };
    } catch {
      /* ignore */
    }
  }
  return { ok: false, mode: 'noop' };
}

/**
 * Register (or move) the Three Breaths shortcut. Never unregisters before the
 * new binding succeeds, and never unregisters the T10 push-to-talk binding.
 */
function registerThreeBreaths(globalShortcut, previous, accelerator, onFire) {
  let ok = false;
  try {
    ok = globalShortcut.register(accelerator, onFire) === true;
  } catch {
    ok = false;
  }
  if (!ok) return false;
  if (previous && previous !== accelerator && previous !== T10_VOICE_PTT_ACCELERATOR) {
    try {
      globalShortcut.unregister(previous);
    } catch {
      /* never registered */
    }
  }
  return true;
}

function unregisterThreeBreaths(globalShortcut, accelerator) {
  const acc = String(accelerator || '').trim();
  if (!acc || acc === T10_VOICE_PTT_ACCELERATOR) return;
  try {
    globalShortcut.unregister(acc);
  } catch {
    /* ignore */
  }
}

/**
 * @param {object} deps
 * @param {{ getPath: Function, on: Function, hide?: Function }} deps.app
 * @param {{ handle: Function }} deps.ipcMain
 * @param {{ register: Function, unregister: Function }} deps.globalShortcut
 * @param {() => void} deps.showMainWindow
 * @param {() => void} [deps.hideWindow]
 * @param {() => ({ isDestroyed?: Function, webContents?: any } | null)} deps.getMainWindow
 * @param {string} [deps.platform]
 */
export function attachThreeBreathsHotkey(deps) {
  const platform = deps.platform || process.platform;
  const userDataDir = deps.app.getPath('userData');
  const sitAccelerator = () => {
    try {
      return loadGlobalSitHotkeyPrefs(userDataDir).accelerator;
    } catch {
      return '';
    }
  };

  let current = resolveThreeBreathsAccelerator(
    loadThreeBreathsHotkeyPrefs(userDataDir).accelerator,
    { sitAccelerator: sitAccelerator() }
  );
  let registered = false;
  let pendingTrigger = false;

  const sendTrigger = (win) => {
    try {
      if (!win || win.isDestroyed?.() || win.webContents?.isDestroyed?.()) return;
      win.webContents.send(THREE_BREATHS_TRIGGER_CHANNEL);
    } catch {
      /* ignore */
    }
  };

  const deliverTrigger = () => {
    const win = deps.getMainWindow?.();
    if (!win || win.isDestroyed?.()) return;
    const wc = win.webContents;
    if (wc && typeof wc.isLoading === 'function' && wc.isLoading()) {
      if (pendingTrigger) return;
      pendingTrigger = true;
      wc.once?.('did-finish-load', () => {
        pendingTrigger = false;
        sendTrigger(deps.getMainWindow?.());
      });
      return;
    }
    sendTrigger(win);
  };

  const fire = (source) => {
    // Runs inside OS shortcut / tray callbacks: never let an exception escape.
    try {
      deps.showMainWindow();
    } catch {
      /* ignore */
    }
    try {
      deliverTrigger();
    } catch {
      /* ignore */
    }
    return source;
  };

  const tryRegister = (previous) => {
    if (platform !== 'darwin') {
      registered = false;
      return { registered: false, reason: 'unavailable' };
    }
    if (!current) {
      registered = false;
      return { registered: false, reason: 'sit-hotkey-conflict' };
    }
    if (acceleratorsEqual(current, sitAccelerator())) {
      registered = false;
      return { registered: false, reason: 'sit-hotkey-conflict' };
    }
    const ok = registerThreeBreaths(deps.globalShortcut, previous, current, () =>
      fire('hotkey')
    );
    registered = ok;
    return { registered: ok, reason: ok ? 'ok' : 'register-failed' };
  };

  tryRegister('');

  deps.ipcMain.handle(THREE_BREATHS_HOTKEY_GET_CHANNEL, () => ({
    accelerator: current,
    registered,
    available: platform === 'darwin'
  }));

  deps.ipcMain.handle(THREE_BREATHS_HOTKEY_SET_CHANNEL, (_event, accelerator) => {
    const available = platform === 'darwin';
    const checked = validateThreeBreathsAccelerator(accelerator, {
      sitAccelerator: sitAccelerator()
    });
    // T163 reverse guard: never take the Voice OS shortcut (current or default).
    let voiceOsClash = false;
    if (checked.ok || checked.reason === 'invalid') {
      try {
        voiceOsClash = conflictsWithVoiceOsHotkey(
          checked.ok ? checked.accelerator : accelerator,
          loadVoiceOsHotkeyPrefs(userDataDir)
        );
      } catch {
        voiceOsClash = false;
      }
    }
    if (voiceOsClash) {
      return {
        ok: false,
        accelerator: current,
        registered,
        reason: 'voice-os-hotkey-conflict',
        saved: false,
        available
      };
    }
    if (!checked.ok) {
      return {
        ok: false,
        accelerator: current,
        registered,
        reason: checked.reason,
        saved: false,
        available
      };
    }
    if (registered && checked.accelerator === current) {
      const resaved = saveThreeBreathsHotkeyPrefs(
        userDataDir,
        { accelerator: current },
        { sitAccelerator: sitAccelerator() }
      );
      const persisted = resaved.ok === true && resaved.saved === true;
      return {
        ok: true,
        accelerator: current,
        registered: true,
        reason: persisted ? 'ok' : resaved.reason || 'ok',
        saved: persisted,
        available
      };
    }
    if (!available) {
      return {
        ok: false,
        accelerator: current,
        registered,
        reason: 'unavailable',
        saved: false,
        available
      };
    }
    const previous = registered ? current : '';
    const previousCurrent = current;
    current = checked.accelerator;
    const result = tryRegister(previous);
    if (!result.registered) {
      current = previousCurrent;
      if (previous) {
        // Previous binding is still registered (register-before-unregister).
        registered = true;
      }
      return {
        ok: false,
        accelerator: current,
        registered,
        reason: result.reason,
        saved: false,
        available
      };
    }
    const saved = saveThreeBreathsHotkeyPrefs(
      userDataDir,
      { accelerator: current },
      { sitAccelerator: sitAccelerator() }
    );
    const persisted = saved.ok === true && saved.saved === true;
    return {
      ok: true,
      accelerator: current,
      registered: true,
      reason: persisted ? 'ok' : saved.reason || 'ok',
      saved: persisted,
      available
    };
  });

  deps.ipcMain.handle(THREE_BREATHS_YIELD_FOCUS_CHANNEL, () =>
    yieldFocusAfterThreeBreaths({
      platform,
      app: deps.app,
      hideWindow: deps.hideWindow
    })
  );

  deps.app.on('will-quit', () => {
    if (registered) unregisterThreeBreaths(deps.globalShortcut, current);
  });

  return {
    triggerFromTray: () => fire('tray'),
    snapshot: () => ({ accelerator: current, registered })
  };
}
