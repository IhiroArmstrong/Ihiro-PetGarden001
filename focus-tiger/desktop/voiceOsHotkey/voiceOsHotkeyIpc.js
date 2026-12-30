/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { T10_VOICE_PTT_ACCELERATOR } from '../../src/core/globalSitHotkeyPolicy.js';
import { loadGlobalSitHotkeyPrefs } from '../globalSitHotkey/globalSitHotkeyPrefs.js';
import { loadThreeBreathsHotkeyPrefs } from '../threeBreathsHotkey/threeBreathsHotkeyPrefs.js';
import {
  DEFAULT_VOICE_OS_ACCELERATOR,
  VOICE_OS_HOTKEY_GET_CHANNEL,
  VOICE_OS_HOTKEY_SET_CHANNEL,
  VOICE_OS_TRIGGER_CHANNEL,
  resolveVoiceOsAccelerator,
  validateVoiceOsAccelerator,
  voiceOsAcceleratorsEqual
} from './voiceOsHotkeyPolicy.js';
import {
  loadVoiceOsHotkeyPrefs,
  saveVoiceOsHotkeyPrefs
} from './voiceOsHotkeyPrefs.js';

/**
 * Register (or move) the Voice OS shortcut. Never unregisters before the new
 * binding succeeds, and never unregisters the T10 push-to-talk binding.
 */
function registerVoiceOs(globalShortcut, previous, accelerator, onFire) {
  let ok = false;
  try {
    ok = globalShortcut.register(accelerator, onFire) === true;
  } catch {
    ok = false;
  }
  if (!ok) return false;
  if (
    previous &&
    !voiceOsAcceleratorsEqual(previous, accelerator) &&
    previous !== T10_VOICE_PTT_ACCELERATOR
  ) {
    try {
      globalShortcut.unregister(previous);
    } catch {
      /* never registered */
    }
  }
  return true;
}

function unregisterVoiceOs(globalShortcut, accelerator) {
  const acc = String(accelerator || '').trim();
  if (!acc || acc === T10_VOICE_PTT_ACCELERATOR) return;
  try {
    globalShortcut.unregister(acc);
  } catch {
    /* ignore */
  }
}

/**
 * T163: system-wide shortcut that brings Samatia forward and summons the
 * Voice OS command bar. Registers an OS hotkey only — it never opens the
 * microphone, so macOS shows no orange privacy indicator while idle.
 *
 * @param {object} deps
 * @param {{ getPath: Function, on: Function }} deps.app
 * @param {{ handle: Function }} deps.ipcMain
 * @param {{ register: Function, unregister: Function }} deps.globalShortcut
 * @param {() => void} deps.showMainWindow
 * @param {() => ({ isDestroyed?: Function, webContents?: any } | null)} deps.getMainWindow
 * @param {string} [deps.platform]
 */
export function attachVoiceOsHotkey(deps) {
  const platform = deps.platform || process.platform;
  const userDataDir = deps.app.getPath('userData');
  const others = () => {
    let sitAccelerator = '';
    let threeBreathsAccelerator = '';
    try {
      sitAccelerator = loadGlobalSitHotkeyPrefs(userDataDir).accelerator;
    } catch {
      /* ignore */
    }
    try {
      threeBreathsAccelerator = loadThreeBreathsHotkeyPrefs(userDataDir).accelerator;
    } catch {
      /* ignore */
    }
    return { sitAccelerator, threeBreathsAccelerator };
  };

  const stored = loadVoiceOsHotkeyPrefs(userDataDir);
  let current = resolveVoiceOsAccelerator(stored.accelerator, others());
  let enabled = stored.enabled !== false;
  let registered = false;
  let pendingTrigger = false;

  const sendTrigger = (win) => {
    try {
      if (!win || win.isDestroyed?.() || win.webContents?.isDestroyed?.()) return;
      win.webContents.send(VOICE_OS_TRIGGER_CHANNEL, {
        source: 'global-shortcut',
        autoListen: true
      });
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

  const fire = () => {
    // Runs inside the OS shortcut callback: never let an exception escape.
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
  };

  const conflictReason = () => {
    if (!current) {
      const probe = validateVoiceOsAccelerator(stored.accelerator, others());
      if (!probe.ok && String(probe.reason).endsWith('-conflict')) return probe.reason;
      const fallback = validateVoiceOsAccelerator(DEFAULT_VOICE_OS_ACCELERATOR, others());
      return fallback.ok ? 'sit-hotkey-conflict' : fallback.reason;
    }
    const checked = validateVoiceOsAccelerator(current, others());
    return checked.ok ? '' : checked.reason;
  };

  const tryRegister = (previous) => {
    if (platform !== 'darwin') {
      registered = false;
      return { registered: false, reason: 'unavailable' };
    }
    if (!enabled) {
      if (previous) unregisterVoiceOs(deps.globalShortcut, previous);
      registered = false;
      return { registered: false, reason: 'disabled' };
    }
    const conflict = conflictReason();
    if (conflict) {
      registered = false;
      return { registered: false, reason: conflict };
    }
    const ok = registerVoiceOs(deps.globalShortcut, previous, current, fire);
    registered = ok;
    return { registered: ok, reason: ok ? 'ok' : 'register-failed' };
  };

  tryRegister('');

  const snapshot = () => ({
    accelerator: current || DEFAULT_VOICE_OS_ACCELERATOR,
    defaultAccelerator: DEFAULT_VOICE_OS_ACCELERATOR,
    enabled,
    registered,
    available: platform === 'darwin'
  });

  deps.ipcMain.handle(VOICE_OS_HOTKEY_GET_CHANNEL, () => ({
    ...snapshot(),
    reason: !enabled ? 'disabled' : registered ? 'ok' : conflictReason() || 'register-failed'
  }));

  /**
   * Payload: accelerator string, or { accelerator?, enabled? }.
   * Conflicts with the sit / Three Breaths shortcuts (current or default)
   * are refused and nothing is saved. Registration is register-before-commit:
   * on failure the previous binding is restored.
   */
  deps.ipcMain.handle(VOICE_OS_HOTKEY_SET_CHANNEL, (_event, payload) => {
    const available = platform === 'darwin';
    const body = payload && typeof payload === 'object' ? payload : { accelerator: payload };
    const fail = (reason) => ({ ok: false, ...snapshot(), reason, saved: false, available });
    const ctx = others();
    const nextEnabled = body.enabled === undefined ? enabled : body.enabled !== false;
    let nextAccelerator = current;
    if (body.accelerator !== undefined) {
      const checked = validateVoiceOsAccelerator(body.accelerator, ctx);
      if (!checked.ok) return fail(checked.reason);
      nextAccelerator = checked.accelerator;
    }
    if (!available) return fail('unavailable');

    const previous = { current, enabled, registered };
    if (registered) {
      unregisterVoiceOs(deps.globalShortcut, current);
      registered = false;
    }
    current = nextAccelerator || previous.current;
    enabled = nextEnabled;
    const result = tryRegister('');
    if (enabled && !result.registered) {
      if (registered) unregisterVoiceOs(deps.globalShortcut, current);
      current = previous.current;
      enabled = previous.enabled;
      registered = false;
      if (previous.registered) tryRegister('');
      return fail(result.reason);
    }
    const saved = saveVoiceOsHotkeyPrefs(userDataDir, { accelerator: current, enabled }, ctx);
    const persisted = saved.ok === true && saved.saved === true;
    return {
      ok: true,
      ...snapshot(),
      reason: !enabled ? 'disabled' : persisted ? 'ok' : saved.reason || 'ok',
      saved: persisted,
      available
    };
  });

  deps.app.on('will-quit', () => {
    if (registered) unregisterVoiceOs(deps.globalShortcut, current);
  });

  return {
    snapshot
  };
}
