/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T148-K2: main-process coordinator for Menu Bar background practice.
 *
 * Popover actions (Just Sit / Breathe / Ground + 2/3/5/10 min, Pause / Resume /
 * End quietly) are forwarded to the (possibly hidden) main window, which owns
 * the timer and writes the single existing local ledger. The main window pushes
 * live state back here; this module mirrors it into the popover and asks the
 * tray chrome to refresh (countdown vs trayTodaySat decided by
 * trayTodaySat/trayPracticeCountdown.js).
 *
 * Confide keeps the T148-K1 contract (reveal the main window into Confide).
 */

import {
  normalizeMenuBarAction,
  normalizeMenuBarDuration
} from './popoverState.js';
import { normalizeMenuBarPracticeState } from '../trayTodaySat/trayPracticeCountdown.js';

export const MENU_BAR_PRACTICE_COMMAND_CHANNEL = 'desktop:menubar-practice-command';
export const MENU_BAR_PRACTICE_STATE_CHANNEL = 'desktop:menubar-practice-state';
export const MENU_BAR_PRACTICE_READY_CHANNEL = 'desktop:menubar-practice-ready';
export const MENU_BAR_MUTE_SYNC_CHANNEL = 'desktop:menubar-mute-sync';
export const MENU_BAR_MUTE_CHANGED_CHANNEL = 'desktop:menubar-mute-changed';

export const BACKGROUND_PRACTICE_ACTIONS = Object.freeze(['sit', 'breathing', 'grounding']);

/**
 * @param {{
 *   ipcMain: any,
 *   popoverRuntime: any,
 *   getMainWindow: () => any,
 *   showMainWindow: () => void,
 *   navigatePractice: (url: string) => void,
 *   onTrayRefresh?: () => void,
 *   isMuteSyncEnabled?: () => boolean
 * }} deps
 */
export function createMenuBarBackgroundPracticeCoordinator(deps) {
  const { ipcMain, popoverRuntime } = deps;
  let practice = normalizeMenuBarPracticeState({ active: false });
  let rendererReady = false;
  /** @type {any[]} */
  let queued = [];
  let disposed = false;
  /** @type {boolean | null} */
  let mainWindowMuted = null;

  function muteSyncEnabled() {
    return deps.isMuteSyncEnabled ? deps.isMuteSyncEnabled() !== false : true;
  }

  function syncMuteFromMainWindow() {
    if (muteSyncEnabled() && mainWindowMuted !== null) {
      popoverRuntime?.controller?.setMuted?.(mainWindowMuted);
    }
  }

  function mainContents() {
    const win = deps.getMainWindow?.();
    if (!win || win.isDestroyed?.() || win.webContents?.isDestroyed?.()) return null;
    return win.webContents;
  }

  function isFromMainWindow(event) {
    const wc = mainContents();
    return Boolean(wc && event?.sender === wc);
  }

  function sendCommand(command) {
    const wc = mainContents();
    if (!wc || !rendererReady) {
      queued.push(command);
      return false;
    }
    try {
      wc.send(MENU_BAR_PRACTICE_COMMAND_CHANNEL, command);
      return true;
    } catch {
      queued.push(command);
      return false;
    }
  }

  function flushQueue() {
    const wc = mainContents();
    if (!wc || !rendererReady) return;
    const pending = queued;
    queued = [];
    for (const command of pending) {
      try {
        wc.send(MENU_BAR_PRACTICE_COMMAND_CHANNEL, command);
      } catch {
        /* ignore */
      }
    }
  }

  function mirrorToPopover() {
    if (!popoverRuntime) return;
    if (practice.active) {
      popoverRuntime.setSessionState({
        kind: practice.mode,
        remainingSec: practice.remainingSec,
        totalSec: practice.totalSec,
        paused: practice.paused
      });
    } else {
      popoverRuntime.setSessionState(null);
    }
  }

  function applyRendererState(raw) {
    practice = normalizeMenuBarPracticeState(raw);
    mirrorToPopover();
    try {
      deps.onTrayRefresh?.();
    } catch {
      /* ignore */
    }
    return practice;
  }

  /** Called by the popover runtime for grid actions. Returns true when handled. */
  function handlePopoverAction(action, durationMinutes) {
    const kind = normalizeMenuBarAction(action);
    if (!kind) return false;
    const minutes = normalizeMenuBarDuration(durationMinutes);
    if (kind === 'confide') {
      deps.navigatePractice('samatia://practice?start=confide');
      return true;
    }
    if (practice.active) {
      // Already running: never start a second practice on top.
      return true;
    }
    sendCommand({ type: 'start', mode: kind, durationMinutes: minutes });
    return true;
  }

  function handleSessionControl(action) {
    if (action === 'pause' || action === 'resume' || action === 'end-quietly') {
      sendCommand({ type: action });
    }
  }

  /** Popover mute toggle -> main window T139 global mute. */
  function handlePopoverMuteChanged(muted) {
    if (!muteSyncEnabled()) return;
    const wc = mainContents();
    if (!wc) return;
    try {
      wc.send(MENU_BAR_MUTE_CHANGED_CHANNEL, { muted: Boolean(muted) });
    } catch {
      /* ignore */
    }
  }

  if (ipcMain?.handle) {
    ipcMain.handle(MENU_BAR_PRACTICE_STATE_CHANNEL, (event, payload) => {
      if (!isFromMainWindow(event)) return { ok: false };
      applyRendererState(payload);
      return { ok: true };
    });
    ipcMain.handle(MENU_BAR_PRACTICE_READY_CHANNEL, (event) => {
      if (!isFromMainWindow(event)) return { ok: false };
      rendererReady = true;
      flushQueue();
      return { ok: true, practice: { ...practice } };
    });
    ipcMain.handle(MENU_BAR_MUTE_SYNC_CHANNEL, (event, payload) => {
      if (!isFromMainWindow(event)) return { ok: false };
      mainWindowMuted = payload?.muted === true;
      syncMuteFromMainWindow();
      return { ok: true };
    });
  }

  return {
    handlePopoverAction,
    handleSessionControl,
    handlePopoverMuteChanged,
    syncMuteFromMainWindow,
    applyRendererState,
    getPracticeState: () => ({ ...practice }),
    markRendererGone() {
      rendererReady = false;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (typeof ipcMain?.removeHandler === 'function') {
        for (const ch of [
          MENU_BAR_PRACTICE_STATE_CHANNEL,
          MENU_BAR_PRACTICE_READY_CHANNEL,
          MENU_BAR_MUTE_SYNC_CHANNEL
        ]) {
          try {
            ipcMain.removeHandler(ch);
          } catch {
            /* ignore */
          }
        }
      }
    }
  };
}
