/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Desktop updater IPC — preload whitelist only.
 */

const UPDATER_IPC_CHANNELS = [
  'desktop:updater-get-state',
  'desktop:updater-check',
  'desktop:updater-download',
  'desktop:updater-quit-and-install',
  'desktop:updater-skip',
  'desktop:updater-fake-state'
];

/**
 * @param {{
 *   ipcMain: import('electron').IpcMain,
 *   runtime: ReturnType<import('./updaterRuntime.js').createDesktopUpdaterRuntime>,
 *   isDevMode: () => boolean
 * }} deps
 */
export function attachDesktopUpdaterIpc(deps) {
  for (const ch of UPDATER_IPC_CHANNELS) {
    deps.ipcMain.removeHandler?.(ch);
  }

  const runtime = deps.runtime;
  const unavailableSnapshot = () => ({
    enabled: false,
    phase: 'idle',
    version: '',
    progressPercent: null,
    error: '',
    skippedVersion: '',
    urgency: 'optional'
  });
  const callRuntime = (method, fallback) => {
    if (!runtime || typeof runtime[method] !== 'function') return fallback();
    return runtime[method]();
  };

  deps.ipcMain.handle('desktop:updater-get-state', () =>
    callRuntime('getSnapshot', unavailableSnapshot)
  );
  deps.ipcMain.handle('desktop:updater-check', () => callRuntime('checkForUpdates', unavailableSnapshot));
  deps.ipcMain.handle('desktop:updater-download', () =>
    callRuntime('downloadUpdate', unavailableSnapshot)
  );
  deps.ipcMain.handle('desktop:updater-quit-and-install', () =>
    callRuntime('quitAndInstall', () => false)
  );
  deps.ipcMain.handle('desktop:updater-skip', () => callRuntime('skipVersion', unavailableSnapshot));

  deps.ipcMain.handle('desktop:updater-fake-state', (_event, payload) => {
    if (!deps.isDevMode()) {
      throw new Error('updater_fake_state_dev_only');
    }
    const safePayload =
      payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : null;
    const phase =
      safePayload && typeof safePayload.phase === 'string' && safePayload.phase.trim()
        ? safePayload.phase.trim()
        : 'available';
    if (!runtime || typeof runtime.applyFakePhase !== 'function') {
      return unavailableSnapshot();
    }
    runtime.applyFakePhase(phase);
    return callRuntime('getSnapshot', unavailableSnapshot);
  });

  return () => {
    for (const ch of UPDATER_IPC_CHANNELS) {
      deps.ipcMain.removeHandler?.(ch);
    }
  };
}
