/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_BLUR_SUPPRESS_MS,
  DEFAULT_POPOVER_HEIGHT,
  DEFAULT_POPOVER_MARGIN,
  DEFAULT_POPOVER_WIDTH,
  computePopoverBounds,
  createBlurGuard
} from './popoverPosition.js';
import {
  buildMenuBarActionDeepLink,
  createMenuBarPopoverStateController,
  normalizeMenuBarAction,
  normalizeMenuBarDuration
} from './popoverState.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const POPOVER_IPC_CHANNELS = Object.freeze([
  'menubar-popover:get-state',
  'menubar-popover:action',
  'menubar-popover:cycle-duration',
  'menubar-popover:set-duration',
  'menubar-popover:toggle-mute',
  'menubar-popover:toggle-pause',
  'menubar-popover:end-quietly',
  'menubar-popover:open-main',
  'menubar-popover:open-full-room',
  'menubar-popover:hotkey-presets-get',
  'menubar-popover:hotkey-preset-cycle'
]);

/**
 * Create the frameless, sandboxed macOS Menu Bar Popover runtime.
 *
 * @param {{
 *   BrowserWindow: any,
 *   ipcMain: any,
 *   screen: any,
 *   showMainWindow: () => void,
 *   navigatePractice: (deepLinkUrl: string) => void,
 *   getMainWindow?: () => any,
 *   onMuteChanged?: (muted: boolean) => void,
 *   onSessionControl?: (action: 'pause' | 'resume' | 'end-quietly', state: any) => void,
 *   initialLocale?: string
 * }} opts
 */
export function createMenuBarPopoverRuntime(opts) {
  const {
    BrowserWindow,
    ipcMain,
    screen,
    showMainWindow,
    navigatePractice,
    getMainWindow,
    onMuteChanged,
    onSessionControl,
    onBackgroundPractice,
    backgroundOwnsSession = false,
    getHotkeyPresets,
    setHotkeyPreset,
    initialLocale = 'en'
  } = opts;

  const controller = createMenuBarPopoverStateController({ locale: initialLocale });
  const blurGuard = createBlurGuard({ suppressMs: DEFAULT_BLUR_SUPPRESS_MS });

  /** @type {any | null} */
  let popoverWin = null;
  let ipcAttached = false;
  let disposed = false;

  function broadcastState(state) {
    if (!popoverWin || popoverWin.isDestroyed() || popoverWin.webContents.isDestroyed()) return;
    try {
      popoverWin.webContents.send('menubar-popover:state-changed', state);
    } catch {
      /* ignore */
    }
  }

  const unsubscribeController = controller.subscribe(broadcastState);

  function ensureWindow() {
    if (popoverWin && !popoverWin.isDestroyed()) return popoverWin;
    popoverWin = new BrowserWindow({
      width: DEFAULT_POPOVER_WIDTH,
      height: DEFAULT_POPOVER_HEIGHT,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: true,
      show: false,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: path.join(__dirname, 'popoverPreload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });

    if (typeof popoverWin.setVisibleOnAllWorkspaces === 'function') {
      popoverWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    }

    popoverWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    const blockNavigation = (event) => {
      event.preventDefault();
    };
    popoverWin.webContents.on('will-navigate', blockNavigation);
    popoverWin.webContents.on('will-redirect', blockNavigation);

    popoverWin.on('blur', () => {
      hide({ fromBlur: true });
    });

    popoverWin.on('closed', () => {
      popoverWin = null;
    });

    popoverWin.webContents.once('did-finish-load', () => {
      broadcastState(controller.getState());
    });

    void popoverWin.loadFile(path.join(__dirname, 'popover.html'));
    return popoverWin;
  }

  function hide(options = {}) {
    if (!popoverWin || popoverWin.isDestroyed()) return;
    if (popoverWin.isVisible()) {
      if (options.fromBlur) {
        blurGuard.markBlurHidden();
      }
      popoverWin.hide();
    }
  }

  function showForTray(tray) {
    if (disposed) return;
    const win = ensureWindow();
    const trayBounds = typeof tray?.getBounds === 'function' ? tray.getBounds() : null;
    const display =
      trayBounds && typeof screen?.getDisplayMatching === 'function'
        ? screen.getDisplayMatching(trayBounds)
        : screen?.getPrimaryDisplay?.();
    const workArea = display?.workArea ?? { x: 0, y: 25, width: 1440, height: 875 };
    const bounds = computePopoverBounds({
      trayBounds,
      workArea,
      popoverSize: { width: DEFAULT_POPOVER_WIDTH, height: DEFAULT_POPOVER_HEIGHT },
      margin: DEFAULT_POPOVER_MARGIN
    });
    win.setBounds(bounds, false);
    if (typeof win.setVisibleOnAllWorkspaces === 'function') {
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    }
    broadcastState(controller.getState());
    win.show();
    win.focus();
  }

  function toggleFromTray(tray) {
    if (disposed) return;
    if (popoverWin && !popoverWin.isDestroyed() && popoverWin.isVisible()) {
      hide({ fromBlur: false });
      return;
    }
    if (blurGuard.shouldSuppressToggleOpen()) {
      return;
    }
    showForTray(tray);
  }

  function isFromPopover(event) {
    return Boolean(popoverWin && !popoverWin.isDestroyed() && event?.sender === popoverWin.webContents);
  }

  function attachIpc() {
    if (ipcAttached || !ipcMain) return;
    ipcAttached = true;

    ipcMain.handle('menubar-popover:get-state', (event) => {
      if (!isFromPopover(event)) return null;
      return controller.getState();
    });

    ipcMain.handle('menubar-popover:action', (event, rawAction) => {
      if (!isFromPopover(event)) return false;
      const action = normalizeMenuBarAction(rawAction);
      if (!action) return false;
      const state = controller.getState();
      const deepLink = buildMenuBarActionDeepLink(action, state.durationMinutes);
      if (!deepLink) return false;
      hide({ fromBlur: false });
      // T148-K2: Just Sit / Breathe / Ground start in the background (main
      // window stays hidden). Confide keeps the T148-K1 reveal contract.
      if (typeof onBackgroundPractice === 'function' && action !== 'confide') {
        onBackgroundPractice(action, state.durationMinutes);
        return true;
      }
      navigatePractice(deepLink);
      return true;
    });

    ipcMain.handle('menubar-popover:cycle-duration', (event) => {
      if (!isFromPopover(event)) return null;
      return controller.cycleDurationMinutes();
    });

    ipcMain.handle('menubar-popover:set-duration', (event, minutes) => {
      if (!isFromPopover(event)) return null;
      return controller.setDurationMinutes(normalizeMenuBarDuration(minutes));
    });

    ipcMain.handle('menubar-popover:toggle-mute', (event) => {
      if (!isFromPopover(event)) return null;
      const next = controller.toggleMuted();
      if (typeof opts.isMuteSyncEnabled === 'function' && opts.isMuteSyncEnabled() === false) {
        return next;
      }
      try {
        onMuteChanged?.(next.muted);
      } catch {
        /* ignore */
      }
      const mainWin = getMainWindow?.();
      if (mainWin && !mainWin.isDestroyed() && !mainWin.webContents.isDestroyed()) {
        try {
          mainWin.webContents.send('desktop:menubar-mute-changed', { muted: next.muted });
        } catch {
          /* ignore */
        }
      }
      return next;
    });

    ipcMain.handle('menubar-popover:toggle-pause', (event) => {
      if (!isFromPopover(event)) return null;
      if (backgroundOwnsSession) {
        // T148-K2: the main window owns the timer; it reports back the new state.
        const current = controller.getState();
        if (!current.session) return current;
        try {
          onSessionControl?.(current.session.paused ? 'resume' : 'pause', current);
        } catch {
          /* ignore */
        }
        return controller.getState();
      }
      const next = controller.togglePauseSession();
      try {
        onSessionControl?.(next.session?.paused ? 'pause' : 'resume', next);
      } catch {
        /* ignore */
      }
      return next;
    });

    ipcMain.handle('menubar-popover:end-quietly', (event) => {
      if (!isFromPopover(event)) return null;
      if (backgroundOwnsSession) {
        const current = controller.getState();
        try {
          onSessionControl?.('end-quietly', current);
        } catch {
          /* ignore */
        }
        return controller.getState();
      }
      const next = controller.endSessionQuietly();
      try {
        onSessionControl?.('end-quietly', next);
      } catch {
        /* ignore */
      }
      return next;
    });

    ipcMain.handle('menubar-popover:hotkey-presets-get', async (event) => {
      if (!isFromPopover(event)) return null;
      if (typeof getHotkeyPresets !== 'function') return null;
      try {
        return await getHotkeyPresets();
      } catch {
        return null;
      }
    });

    ipcMain.handle('menubar-popover:hotkey-preset-cycle', async (event) => {
      if (!isFromPopover(event)) return null;
      if (typeof getHotkeyPresets !== 'function' || typeof setHotkeyPreset !== 'function') return null;
      try {
        const info = await getHotkeyPresets();
        const nextId = info?.presetId === 'default' ? 'option-shift' : 'default';
        return await setHotkeyPreset(nextId);
      } catch {
        return null;
      }
    });

    ipcMain.handle('menubar-popover:open-main', (event) => {
      if (!isFromPopover(event)) return false;
      hide({ fromBlur: false });
      showMainWindow();
      return true;
    });

    ipcMain.handle('menubar-popover:open-full-room', (event) => {
      if (!isFromPopover(event)) return false;
      hide({ fromBlur: false });
      showMainWindow();
      return true;
    });
  }

  attachIpc();

  return {
    controller,
    toggleFromTray,
    showForTray,
    hide,
    setLocale(locale) {
      return controller.setLocale(locale);
    },
    setSessionState(sessionOrNull) {
      return controller.setSessionState(sessionOrNull);
    },
    getWindow() {
      return popoverWin;
    },
    dispose() {
      disposed = true;
      unsubscribeController();
      if (ipcAttached && ipcMain && typeof ipcMain.removeHandler === 'function') {
        for (const ch of POPOVER_IPC_CHANNELS) {
          try {
            ipcMain.removeHandler(ch);
          } catch {
            /* ignore */
          }
        }
      }
      ipcAttached = false;
      if (popoverWin && !popoverWin.isDestroyed()) {
        try {
          popoverWin.destroy();
        } catch {
          /* ignore */
        }
      }
      popoverWin = null;
    }
  };
}
